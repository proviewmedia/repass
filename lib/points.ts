import type { SupabaseClient } from "@supabase/supabase-js";
import { BUSINESS_BRANDING_COLUMNS, toPassBusinessInput, type RewardTier } from "@/lib/wallet";
import { hasPass, refsFromRow, updatePasses } from "@/lib/passes";

export type PointSource = "manual" | "checkin" | "square" | "clover" | "stripe" | "shopify";

export interface AwardPointsParams {
  supabase: SupabaseClient;
  customerId: string;
  businessId: string;
  source: PointSource;
  /**
   * Signed point delta. Omit to earn the business's default points_per_action
   * (every existing earn call site keeps this default). Pass a negative
   * number to redeem a reward tier.
   */
  delta?: number;
  /** External id (e.g. a Square payment id) to dedupe retried webhook deliveries. */
  externalEventId?: string | null;
  /** Extra columns to merge into the same customers update (e.g. last_checkin_at). */
  extraCustomerFields?: Record<string, unknown>;
}

interface NewlyReachedTier {
  id: string;
  pointsCost: number;
  label: string;
}

export interface AwardPointsResult {
  status: "awarded" | "duplicate";
  newBalance: number;
  /**
   * Active reward tiers newly crossed by this event (oldBalance < cost <=
   * newBalance). Always empty for redemptions — a decreasing balance can't
   * newly cross an upward threshold.
   */
  newlyReachedTiers: NewlyReachedTier[];
}

// Shared by every point-earning/redeeming path (owner "Add a point" click,
// self-checkin QR scan, and Square webhooks): applies a signed delta to the
// balance, logs the event, and pushes the updated pass to the customer's
// wallet, firing a reward-unlock notification if the customer just crossed a
// tier. `externalEventId` makes this safe to call multiple times for the same
// real-world event — a retried webhook is a no-op.
export async function awardPoints({
  supabase,
  customerId,
  businessId,
  source,
  delta,
  externalEventId,
  extraCustomerFields,
}: AwardPointsParams): Promise<AwardPointsResult> {
  const { data: customer, error: customerError } = await supabase
    .from("customers")
    .select("id, business_id, points_balance, last_notification, apple_pass_serial, google_wallet_object_id")
    .eq("id", customerId)
    .eq("business_id", businessId)
    .single();

  if (customerError || !customer) {
    throw new Error("Customer not found");
  }

  const { data: business, error: businessError } = await supabase
    .from("businesses")
    .select(`points_per_action, ${BUSINESS_BRANDING_COLUMNS}`)
    .eq("id", businessId)
    .single();

  if (businessError || !business) {
    throw new Error("Business not found");
  }

  const { data: tierRows, error: tiersError } = await supabase
    .from("reward_tiers")
    .select("id, points_cost, label")
    .eq("business_id", businessId)
    .is("archived_at", null)
    .order("points_cost", { ascending: true });

  if (tiersError) {
    throw new Error(`Failed to load reward tiers: ${tiersError.message}`);
  }

  const tiers: RewardTier[] = (tierRows || []).map((t) => ({ pointsCost: t.points_cost, label: t.label }));

  const appliedDelta = delta ?? business.points_per_action;
  if (!Number.isInteger(appliedDelta) || appliedDelta === 0) {
    throw new Error("Point delta must be a non-zero whole number");
  }

  // The balance check, the balance change and the ledger row all happen in
  // one database call (apply_point_delta), so two requests at the same moment
  // can't both spend the same points. A duplicate externalEventId hits the
  // unique index inside that call and nothing is applied.
  const { data: applied, error: applyError } = await supabase
    .rpc("apply_point_delta", {
      p_customer_id: customerId,
      p_business_id: businessId,
      p_delta: appliedDelta,
      p_source: source,
      p_external_event_id: externalEventId ?? null,
    })
    .single<{ old_balance: number; new_balance: number; duplicate: boolean }>();

  if (applyError || !applied) {
    if (applyError?.message?.includes("insufficient_points")) {
      throw new Error("Refusing to apply a point delta that would make the balance negative");
    }
    throw new Error(`Failed to apply points: ${applyError?.message ?? "no result"}`);
  }

  if (applied.duplicate) {
    return { status: "duplicate", newBalance: applied.old_balance, newlyReachedTiers: [] };
  }

  const oldBalance = applied.old_balance;
  const newBalance = applied.new_balance;

  const newlyReachedTiers: NewlyReachedTier[] = (tierRows || [])
    .filter((t) => oldBalance < t.points_cost && t.points_cost <= newBalance)
    .sort((a, b) => a.points_cost - b.points_cost)
    .map((t) => ({ id: t.id, pointsCost: t.points_cost, label: t.label }));

  if (extraCustomerFields && Object.keys(extraCustomerFields).length > 0) {
    await supabase.from("customers").update(extraCustomerFields).eq("id", customerId);
  }

  const branding = toPassBusinessInput(business, tiers);

  const passRefs = refsFromRow(customer);
  if (hasPass(passRefs)) {
    await updatePasses(passRefs, branding, {
      id: customerId,
      pointsBalance: newBalance,
      notification: customer.last_notification,
    });

    if (newlyReachedTiers.length > 0) {
      const message = `🎉 Reward unlocked: ${newlyReachedTiers[0].label}!`;
      await updatePasses(passRefs, branding, {
        id: customerId,
        pointsBalance: newBalance,
        notification: message,
      });
      await supabase.from("customers").update({ last_notification: message }).eq("id", customerId);
    }
  }

  return { status: "awarded", newBalance, newlyReachedTiers };
}
