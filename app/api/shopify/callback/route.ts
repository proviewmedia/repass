import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { encrypt, verifyState } from "@/lib/crypto";
import { currentUserOwnsBusiness } from "@/lib/oauth-owner";
import { exchangeCodeForToken, isValidShopDomain, registerWebhooks, verifyQueryHmac } from "@/lib/shopify";

export async function GET(request: NextRequest) {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || request.nextUrl.origin;
  const settingsUrl = new URL("/dashboard/settings/connections", appUrl);
  const params = request.nextUrl.searchParams;

  const code = params.get("code");
  const state = params.get("state");
  const shop = params.get("shop");

  if (params.get("error")) {
    settingsUrl.searchParams.set("error", "Shopify declined the connection request.");
    return NextResponse.redirect(settingsUrl);
  }

  if (!code || !state || !isValidShopDomain(shop)) {
    settingsUrl.searchParams.set("error", "Missing code, state, or store from Shopify.");
    return NextResponse.redirect(settingsUrl);
  }

  // Proves the redirect really came from Shopify, not a crafted link.
  if (!verifyQueryHmac(params)) {
    settingsUrl.searchParams.set("error", "Shopify's response couldn't be verified. Please try connecting again.");
    return NextResponse.redirect(settingsUrl);
  }

  const verified = verifyState(state);
  if (!verified) {
    settingsUrl.searchParams.set("error", "This connection link expired or is invalid. Try connecting again.");
    return NextResponse.redirect(settingsUrl);
  }

  if (!(await currentUserOwnsBusiness(verified.businessId))) {
    settingsUrl.searchParams.set("error", "That link was for a different shop. Please connect from this page while signed in.");
    return NextResponse.redirect(settingsUrl);
  }

  const admin = createAdminClient();

  // One Shopify store feeds one Repass business. A second business claiming
  // the same store would make every sale ambiguous.
  const { data: claimed } = await admin
    .from("pos_connections")
    .select("business_id")
    .eq("provider", "shopify")
    .eq("external_merchant_id", shop)
    .is("disconnected_at", null)
    .neq("business_id", verified.businessId)
    .limit(1);

  if (claimed && claimed.length > 0) {
    settingsUrl.searchParams.set("error", "That Shopify store is already connected to another Repass Connect account.");
    return NextResponse.redirect(settingsUrl);
  }

  try {
    const { accessToken, refreshToken, expiresAt } = await exchangeCodeForToken(shop, code);

    // Registered before saving, so a store is never shown as connected while
    // nothing is listening for its sales.
    await registerWebhooks(shop, accessToken, appUrl);

    const { error: upsertError } = await admin.from("pos_connections").upsert(
      {
        business_id: verified.businessId,
        provider: "shopify",
        external_merchant_id: shop,
        location_ids: [],
        access_token: encrypt(accessToken),
        refresh_token: encrypt(refreshToken),
        token_expires_at: expiresAt,
        connected_at: new Date().toISOString(),
        disconnected_at: null,
      },
      { onConflict: "business_id,provider" },
    );

    if (upsertError) throw new Error(upsertError.message);
  } catch (err) {
    console.error("Shopify OAuth callback failed", err);
    settingsUrl.searchParams.set("error", "Couldn't finish connecting to Shopify. Please try again.");
    return NextResponse.redirect(settingsUrl);
  }

  settingsUrl.searchParams.set("connected", "shopify");
  return NextResponse.redirect(settingsUrl);
}
