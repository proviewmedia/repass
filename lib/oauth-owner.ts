import { createClient } from "@/lib/supabase/server";

// OAuth callbacks trust a signed `state` that names the shop. The signature
// proves we made the link, not that the person finishing it owns the shop: an
// attacker could start a connection from their own shop and send the link to
// another merchant, who would then attach their Square, Clover or Shopify
// account (and its customers) to the attacker's shop. So the callback also
// checks that the signed in user owns the shop named in the state.
export async function currentUserOwnsBusiness(businessId: string): Promise<boolean> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return false;

  const { data } = await supabase
    .from("businesses")
    .select("id")
    .eq("id", businessId)
    .eq("owner_user_id", user.id)
    .maybeSingle();
  return Boolean(data);
}
