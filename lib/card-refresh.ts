import type { SupabaseClient } from "@supabase/supabase-js";
import { BUSINESS_BRANDING_COLUMNS, toPassBusinessInput, type BusinessBrandingRow } from "@/lib/wallet";
import { refsFromRow, updatePasses } from "@/lib/passes";
import { fetchActiveRewardTiers } from "@/lib/reward-tiers";

/**
 * Rebuilds every active customer's card for one shop from what is saved now
 * (branding, rewards, shop details). `inHouseOnly` leaves WalletWallet passes
 * alone, for changes that only Repass's own Apple and Google cards show.
 * Failures are logged per customer so one bad card doesn't stop the rest.
 */
export async function refreshShopCards(
  supabase: SupabaseClient,
  businessId: string,
  options: { inHouseOnly?: boolean } = {},
): Promise<void> {
  const { data: business } = await supabase
    .from("businesses")
    .select(BUSINESS_BRANDING_COLUMNS)
    .eq("id", businessId)
    .single();
  if (!business) return;

  let query = supabase
    .from("customers")
    .select("id, business_id, points_balance, last_notification, walletwallet_serial, apple_pass_serial, google_wallet_object_id")
    .eq("business_id", businessId)
    .is("removed_at", null);
  query = options.inHouseOnly
    ? query.or("apple_pass_serial.not.is.null,google_wallet_object_id.not.is.null")
    : query.or("walletwallet_serial.not.is.null,apple_pass_serial.not.is.null,google_wallet_object_id.not.is.null");
  const { data: customers } = await query;

  const branding = toPassBusinessInput(
    business as unknown as BusinessBrandingRow,
    await fetchActiveRewardTiers(supabase, businessId),
  );

  for (const customer of customers || []) {
    const refs = refsFromRow(customer);
    if (options.inHouseOnly) refs.walletwalletSerial = null;
    await updatePasses(refs, branding, {
      id: customer.id,
      pointsBalance: customer.points_balance,
      notification: customer.last_notification,
    }).catch((err) => console.error(`Failed to refresh pass for customer ${customer.id}`, err));
  }
}
