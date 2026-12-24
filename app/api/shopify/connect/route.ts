import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { signState } from "@/lib/crypto";
import { buildAuthorizeUrl, normalizeShopDomain, shopifyAppUrl } from "@/lib/shopify";

// Two ways in, both GET:
// - The "Connect Shopify" form on the Connections page, with ?shop=<what the
//   owner typed>.
// - Shopify's App URL, when an owner installs or opens Repass from their
//   Shopify admin; Shopify adds ?shop=<domain>&hmac=... itself.
// Either way the owner must be signed in to Repass, because the connection is
// tied to their business through the signed OAuth state.
export async function GET(request: NextRequest) {
  const settingsPath = "/dashboard/settings/connections";
  const rawShop = request.nextUrl.searchParams.get("shop");
  const shop = normalizeShopDomain(rawShop);

  // Once the version inside the Shopify admin is released, that is where a
  // store connects. This route stays so old links still lead somewhere.
  const embedded = shop && shopifyAppUrl(shop);
  if (embedded) return NextResponse.redirect(embedded);

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    const back = shop ? `/api/shopify/connect?shop=${encodeURIComponent(shop)}` : settingsPath;
    return NextResponse.redirect(new URL(`/login?redirectTo=${encodeURIComponent(back)}`, request.url));
  }

  if (!shop) {
    const url = new URL(settingsPath, request.url);
    url.searchParams.set(
      "error",
      "Enter your Shopify store address, the one that ends in .myshopify.com (it's in Shopify under Settings > Domains).",
    );
    return NextResponse.redirect(url);
  }

  const { data: business, error } = await supabase
    .from("businesses")
    .select("id")
    .eq("owner_user_id", user.id)
    .single();

  if (error || !business) {
    return NextResponse.json({ error: "Business not found" }, { status: 404 });
  }

  // Opened from the Shopify admin on a shop that's already connected: no need
  // to send them through Shopify's approval again.
  const { data: existing } = await supabase
    .from("pos_connections")
    .select("external_merchant_id")
    .eq("business_id", business.id)
    .eq("provider", "shopify")
    .is("disconnected_at", null)
    .maybeSingle<{ external_merchant_id: string }>();

  if (existing?.external_merchant_id === shop && request.nextUrl.searchParams.has("hmac")) {
    return NextResponse.redirect(new URL(settingsPath, request.url));
  }

  const origin = process.env.NEXT_PUBLIC_APP_URL || request.nextUrl.origin;
  return NextResponse.redirect(buildAuthorizeUrl(shop, signState(business.id), origin));
}
