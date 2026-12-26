import { randomUUID } from "crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { toPassBusinessInput, type BusinessBrandingRow } from "@/lib/wallet";
import { issuePass, passColumns } from "@/lib/passes";
import { fetchActiveRewardTiers } from "@/lib/reward-tiers";
import { escapeLikePattern } from "@/lib/pos-matching";

export interface ProvisionCustomerParams {
  supabase: SupabaseClient;
  business: BusinessBrandingRow & { id: string; name: string };
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  /**
   * True for the public join form, where nobody has proven they own the
   * email. A matching dormant or removed row is still reused (so points
   * aren't stranded), but its saved name and phone are kept, and the caller
   * must only email the card link, never show it on screen.
   */
  publicJoin?: boolean;
}

export interface ProvisionCustomerResult {
  customerId: string;
  shareUrl: string;
  /** True when an existing row (and its points) was reused. */
  reclaimed: boolean;
}

// Shared by the public join flow and the dashboard's manual "Add customer"
// action: if this email matches a dormant (no-pass) row — a Stripe import,
// or a previous partial attempt — claims it instead of creating a
// duplicate, carrying over any points it already has. Otherwise inserts a
// fresh row. Either way, issues a real wallet pass. Throws on failure —
// callers keep their own try/catch and page-appropriate error redirect.
export async function provisionCustomerPass({
  supabase,
  business,
  firstName,
  lastName,
  email,
  phone,
  publicJoin = false,
}: ProvisionCustomerParams): Promise<ProvisionCustomerResult> {
  const NOT_STARTED = " ";

  // Capitals don't matter: an import saves emails in lowercase, and people type
  // their own any way they like. Missing that match would leave their points on
  // a second record that has no card.
  const sameEmail = escapeLikePattern(email);

  const { data: dormant } = await supabase
    .from("customers")
    .select("id, points_balance, first_name, last_name, phone")
    .eq("business_id", business.id)
    .ilike("email", sameEmail)
    .is("removed_at", null)
    .is("apple_pass_serial", null)
    .is("google_wallet_object_id", null)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  // A previously removed customer is reclaimed too, not just a dormant one.
  // Without this, re-adding someone who was removed by mistake inserted a
  // brand new row and silently abandoned their points: the old row still
  // held the balance but nothing pointed at it any more. Their pass was
  // revoked at removal, so a fresh one gets issued below either way.
  let existing = dormant;
  if (!existing) {
    const { data: removed } = await supabase
      .from("customers")
      .select("id, points_balance, first_name, last_name, phone")
      .eq("business_id", business.id)
      .ilike("email", sameEmail)
      .not("removed_at", "is", null)
      .order("removed_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    existing = removed;
  }

  const customerId = existing?.id ?? randomUUID();
  const startingBalance = existing?.points_balance ?? 0;

  const rewardTiers = await fetchActiveRewardTiers(supabase, business.id);
  const pass = await issuePass(business.id, toPassBusinessInput(business, rewardTiers), {
    id: customerId,
    pointsBalance: startingBalance,
    notification: NOT_STARTED,
  });

  // On the public form, someone typing another person's email must not be
  // able to replace that person's saved name or phone (the phone is how a
  // customer links their card at the counter). Blanks can still be filled in.
  const customerFields = {
    first_name: publicJoin && existing?.first_name ? existing.first_name : firstName,
    last_name: publicJoin && existing?.last_name ? existing.last_name : lastName,
    email,
    phone: publicJoin && existing?.phone ? existing.phone : phone,
    ...passColumns(pass),
    last_notification: NOT_STARTED,
    // Clears the flag when the row being claimed was a removed customer.
    removed_at: null,
  };

  const { error: writeError } = existing
    ? await supabase.from("customers").update(customerFields).eq("id", existing.id)
    : await supabase.from("customers").insert({
        id: customerId,
        business_id: business.id,
        points_balance: startingBalance,
        ...customerFields,
      });

  if (writeError) {
    throw new Error(writeError.message);
  }

  return { customerId, shareUrl: pass.shareUrl, reclaimed: Boolean(existing) };
}
