import type { SupabaseClient } from "@supabase/supabase-js";
import type { RewardTier } from "@/lib/wallet";

/**
 * A shop's active rewards, cheapest first. Used wherever a card is issued or
 * refreshed so the card shows the next reward from the start, not only after
 * the first points change. Returns an empty list if the read fails, so a card
 * still issues.
 */
export async function fetchActiveRewardTiers(supabase: SupabaseClient, businessId: string): Promise<RewardTier[]> {
  const { data, error } = await supabase
    .from("reward_tiers")
    .select("points_cost, label")
    .eq("business_id", businessId)
    .is("archived_at", null)
    .order("points_cost", { ascending: true });
  if (error) {
    console.error(`Failed to load reward tiers for business ${businessId}`, error);
    return [];
  }
  return (data || []).map((t) => ({ pointsCost: t.points_cost, label: t.label }));
}
