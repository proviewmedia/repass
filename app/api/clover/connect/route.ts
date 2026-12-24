import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { signState } from "@/lib/crypto";
import { buildAuthorizeUrl } from "@/lib/clover";
import { CLOVER_LAUNCH_COOKIE, isCloverMerchantId } from "@/lib/clover-billing";

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Clover hands us the merchant_id when the merchant launches the app from
  // their own dashboard; the authorize call needs it carried through.
  const launchedFrom = request.nextUrl.searchParams.get("merchant_id");
  const merchantId = isCloverMerchantId(launchedFrom) ? launchedFrom : undefined;

  // Remember the Clover shop while its owner signs up, so "Go live" later
  // finishes with Clover instead of asking for a card through Stripe.
  const remember = (response: NextResponse) => {
    if (merchantId) {
      response.cookies.set(CLOVER_LAUNCH_COOKIE, merchantId, {
        httpOnly: true,
        secure: request.nextUrl.protocol === "https:",
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 7,
      });
    }
    return response;
  };

  if (!user) {
    // Keep the merchant_id through login. The Connections page then offers
    // "Finish connecting Clover" with it.
    const next = `/dashboard/settings/connections${merchantId ? `?merchant_id=${merchantId}` : ""}`;
    const login = new URL("/login", request.url);
    login.searchParams.set("redirectTo", next);
    return remember(NextResponse.redirect(login));
  }

  const { data: business } = await supabase
    .from("businesses")
    .select("id")
    .eq("owner_user_id", user.id)
    .maybeSingle();

  // Signed in but no shop yet: set that up first. Opening Repass Connect from
  // Clover again afterwards picks up here.
  if (!business) {
    return remember(NextResponse.redirect(new URL("/onboarding", request.url)));
  }

  const origin = process.env.NEXT_PUBLIC_APP_URL || request.nextUrl.origin;

  const state = signState(business.id);
  return NextResponse.redirect(buildAuthorizeUrl(state, origin, merchantId));
}
