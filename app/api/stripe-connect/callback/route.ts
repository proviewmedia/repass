import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyState } from "@/lib/crypto";
import { createClient } from "@/lib/supabase/server";
import { isLiveMode, isStripeAppConfigured, verifyInstallSignature } from "@/lib/stripe-connect";

export async function GET(request: NextRequest) {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || request.nextUrl.origin;
  const settingsUrl = new URL("/dashboard/settings/connections", appUrl);

  const query = request.nextUrl.searchParams;

  const fail = (message: string) => {
    settingsUrl.searchParams.set("error", message);
    return NextResponse.redirect(settingsUrl);
  };

  if (query.get("error")) return fail("Stripe wasn't connected because the request was cancelled.");
  if (!isStripeAppConfigured()) return fail("Stripe isn't available yet.");

  const state = query.get("state");
  const userId = query.get("user_id");
  const accountId = query.get("account_id");
  const signature = query.get("install_signature");

  if (!state || !userId || !accountId || !signature) {
    return fail("Stripe didn't send back everything we need. Please try connecting again.");
  }

  const verified = verifyState(state);
  if (!verified) return fail("This connection link expired or is invalid. Please try connecting again.");

  if (!verifyInstallSignature({ state, userId, accountId, signature })) {
    return fail("We couldn't confirm that with Stripe. Please try connecting again.");
  }

  if (isLiveMode() && query.get("livemode") === "false") {
    return fail("That was a Stripe test account. Please connect again and choose your live account.");
  }

  // The signature proves the Stripe account; this proves the shop. Without it,
  // someone could send an owner their own connect link and end up with that
  // owner's Stripe account linked to their shop.
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.redirect(new URL("/login?redirectTo=/dashboard/settings/connections", appUrl));

  const { data: business } = await supabase
    .from("businesses")
    .select("id")
    .eq("id", verified.businessId)
    .eq("owner_user_id", user.id)
    .maybeSingle();
  if (!business) return fail("That link was for a different shop. Please connect Stripe from this page.");

  try {
    const admin = createAdminClient();
    const { error: upsertError } = await admin.from("pos_connections").upsert(
      {
        business_id: verified.businessId,
        provider: "stripe",
        external_merchant_id: accountId,
        location_ids: [],
        // Calls use our own key plus a Stripe-Account header, so there are no
        // tokens to store.
        access_token: null,
        refresh_token: null,
        token_expires_at: null,
        connected_at: new Date().toISOString(),
        disconnected_at: null,
      },
      { onConflict: "business_id,provider" },
    );

    if (upsertError) throw new Error(upsertError.message);
  } catch (err) {
    console.error("Stripe app install callback failed", err);
    settingsUrl.searchParams.set("error", "Couldn't finish connecting to Stripe. Please try again.");
    return NextResponse.redirect(settingsUrl);
  }

  settingsUrl.searchParams.set("connected", "stripe");
  return NextResponse.redirect(settingsUrl);
}
