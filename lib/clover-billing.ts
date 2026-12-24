// Shops that install Repass Connect from the Clover App Market pay Clover, not
// us directly: Clover's terms (section 8.2) require every app fee to go through
// the App Market. Clover charges the shop monthly, keeps 30%, and pays us the
// rest. Our part is to ask Clover whether the shop is paid up and open or close
// the shop's loyalty program to match.
//
// Everything here is off until CLOVER_BILLING=on. Turn it on only after the
// clover_subscriptions migration has run and the app has a paid tier in Clover.

import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchBillingInfo, type CloverBillingInfo, type PosConnectionRow } from "@/lib/clover";
import { isLive } from "@/lib/subscription";

/** Remembers which Clover shop opened Repass Connect while its owner signs up. */
export const CLOVER_LAUNCH_COOKIE = "clover_merchant";

export function cloverBillingEnabled(): boolean {
  return process.env.CLOVER_BILLING === "on";
}

export function isCloverMerchantId(value: string | null | undefined): value is string {
  return !!value && /^[A-Za-z0-9]{1,32}$/.test(value);
}

// Clover doesn't bill demo and test merchants (it reports them as SUPPRESSED).
// List the ones we want open anyway, such as our own test shop or a reviewer's.
function isTestMerchant(merchantId: string): boolean {
  return (process.env.CLOVER_TEST_MERCHANTS || "")
    .split(",")
    .map((id) => id.trim())
    .includes(merchantId);
}

/** Clover's answer in the words the rest of the app uses for a subscription. */
export function statusFromClover(info: CloverBillingInfo, merchantId: string, now = Date.now()): string {
  if (isTestMerchant(merchantId)) return "active";
  if (info.status === "LAPSED") return "past_due";
  if (info.status === "INACTIVE") return "canceled";
  if (info.status !== "ACTIVE") return "unpaid";
  // On the free tier, or no tier: installed, but not paying for anything.
  if (!info.paidTier) return "incomplete";
  return info.billingStartsAt && info.billingStartsAt > now ? "trialing" : "active";
}

interface CloverSubscriptionRow {
  business_id: string;
  merchant_id: string;
  status: string;
  is_payer: boolean;
}

/**
 * Records Clover's status and, when Clover is the one being paid, sets the
 * shop's own status from it. A shop that already pays through Stripe is left
 * alone, so connecting Clover can never close it.
 */
export async function applyCloverStatus(
  admin: SupabaseClient,
  businessId: string,
  merchantId: string,
  status: string,
  billingStartsAt: number | null,
): Promise<void> {
  const [{ data: business, error: businessError }, { data: row, error: rowError }] = await Promise.all([
    admin.from("businesses").select("subscription_status").eq("id", businessId).single(),
    admin
      .from("clover_subscriptions")
      .select("business_id, merchant_id, status, is_payer")
      .eq("business_id", businessId)
      .maybeSingle<CloverSubscriptionRow>(),
  ]);
  if (businessError) throw businessError;
  if (rowError) throw rowError;

  const wasPayer = row?.is_payer ?? false;
  const paidElsewhere = !wasPayer && isLive(business!.subscription_status);
  const isPayer = isLive(status) && !paidElsewhere;

  // merchant_id is unique, so one Clover subscription can't open two shops.
  // That error is thrown before the shop's status is touched.
  const { error } = await admin.from("clover_subscriptions").upsert(
    {
      business_id: businessId,
      merchant_id: merchantId,
      status,
      is_payer: isPayer,
      billing_starts_at: billingStartsAt ? new Date(billingStartsAt).toISOString() : null,
      checked_at: new Date().toISOString(),
    },
    { onConflict: "business_id" },
  );
  if (error) throw error;

  if (wasPayer || isPayer) {
    const { error: updateError } = await admin
      .from("businesses")
      .update({ subscription_status: status })
      .eq("id", businessId);
    if (updateError) throw updateError;
  }
}

/** Asks Clover about one connected shop. Throws if Clover can't be reached, leaving the shop as it was. */
export async function syncCloverBilling(admin: SupabaseClient, connection: PosConnectionRow): Promise<void> {
  if (!cloverBillingEnabled()) return;
  const info = await fetchBillingInfo(connection);
  const status = statusFromClover(info, connection.external_merchant_id);
  await applyCloverStatus(
    admin,
    connection.business_id,
    connection.external_merchant_id,
    status,
    info.billingStartsAt,
  );
}

/** The shop removed the app in Clover, which also ends its Clover subscription. */
export async function endCloverBilling(admin: SupabaseClient, merchantId: string): Promise<void> {
  if (!cloverBillingEnabled()) return;
  const { data: row, error } = await admin
    .from("clover_subscriptions")
    .select("business_id, merchant_id, status, is_payer")
    .eq("merchant_id", merchantId)
    .maybeSingle<CloverSubscriptionRow>();
  if (error) throw error;
  if (!row) return;

  if (row.is_payer) {
    const { error: updateError } = await admin
      .from("businesses")
      .update({ subscription_status: "canceled" })
      .eq("id", row.business_id);
    if (updateError) throw updateError;
  }
  const { error: deleteError } = await admin.from("clover_subscriptions").delete().eq("business_id", row.business_id);
  if (deleteError) throw deleteError;
}
