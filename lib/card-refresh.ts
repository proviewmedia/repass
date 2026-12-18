import type { SupabaseClient } from "@supabase/supabase-js";
import { BUSINESS_BRANDING_COLUMNS, toPassBusinessInput, type BusinessBrandingRow } from "@/lib/wallet";
import { refsFromRow, updatePasses } from "@/lib/passes";
import { fetchActiveRewardTiers } from "@/lib/reward-tiers";

/**
 * Rebuilds every active customer's card for one shop from what is saved now
 * (branding, rewards, shop details). Failures are logged per customer so
 * one bad card doesn't stop the rest.
 */
export async function refreshShopCards(supabase: SupabaseClient, businessId: string): Promise<void> {
  const { data: business } = await supabase
    .from("businesses")
    .select(BUSINESS_BRANDING_COLUMNS)
    .eq("id", businessId)
    .single();
  if (!business) return;

  const { data: customers } = await supabase
    .from("customers")
    .select("id, business_id, points_balance, last_notification, apple_pass_serial, google_wallet_object_id")
    .eq("business_id", businessId)
    .is("removed_at", null)
    .or("apple_pass_serial.not.is.null,google_wallet_object_id.not.is.null");

  const branding = toPassBusinessInput(
    business as unknown as BusinessBrandingRow,
    await fetchActiveRewardTiers(supabase, businessId),
  );

  for (const customer of customers || []) {
    await updatePasses(refsFromRow(customer), branding, {
      id: customer.id,
      pointsBalance: customer.points_balance,
      notification: customer.last_notification,
    }).catch((err) => console.error(`Failed to refresh pass for customer ${customer.id}`, err));
  }
}
