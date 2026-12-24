import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getStripe } from "@/lib/stripe";
import { trialDays } from "@/lib/subscription";
import { shopifyBillingEnabled } from "@/lib/shopify-billing";
import { CLOVER_LAUNCH_COOKIE, cloverBillingEnabled, isCloverMerchantId } from "@/lib/clover-billing";

export async function GET(request: NextRequest) {
  const businessId = request.nextUrl.searchParams.get("businessId");
  if (!businessId) {
    return NextResponse.json({ error: "Missing businessId" }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.redirect(new URL("/login?redirectTo=/onboarding", request.url));
  }

  const { data: business, error } = await supabase
    .from("businesses")
    .select("id, name, stripe_customer_id, stripe_subscription_id, owner_user_id")
    .eq("id", businessId)
    .single();

  if (error || !business || business.owner_user_id !== user.id) {
    return NextResponse.json({ error: "Business not found" }, { status: 404 });
  }

  // A shop connected to Shopify pays Shopify, from inside its Shopify admin.
  if (shopifyBillingEnabled()) {
    const { data: shopify } = await supabase
      .from("pos_connections")
      .select("id")
      .eq("business_id", business.id)
      .eq("provider", "shopify")
      .is("disconnected_at", null)
      .maybeSingle();
    if (shopify) {
      return NextResponse.redirect(new URL("/dashboard/settings/billing", request.url));
    }
  }

  // A shop that came from Clover pays Clover. Never take a card here too.
  if (cloverBillingEnabled()) {
    const { data: clover } = await supabase
      .from("pos_connections")
      .select("id")
      .eq("business_id", business.id)
      .eq("provider", "clover")
      .is("disconnected_at", null)
      .maybeSingle();
    if (clover) {
      return NextResponse.redirect(new URL("/dashboard/settings/billing", request.url));
    }
    const launched = request.cookies.get(CLOVER_LAUNCH_COOKIE)?.value;
    if (isCloverMerchantId(launched)) {
      return NextResponse.redirect(new URL(`/api/clover/connect?merchant_id=${launched}`, request.url));
    }
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || request.nextUrl.origin;

  const stripe = getStripe();

  let customerId = business.stripe_customer_id as string | null;
  if (!customerId) {
    const customer = await stripe.customers.create({
      email: user.email,
      name: business.name,
      metadata: { businessId: business.id },
    });
    customerId = customer.id;
    // Billing fields are server only (see the protect_billing_fields migration).
    // Ownership was checked above.
    const { error: saveError } = await createAdminClient()
      .from("businesses")
      .update({ stripe_customer_id: customerId })
      .eq("id", business.id);
    if (saveError) console.error("Could not save the Stripe customer id", saveError);
  }

  // ?plan=year picks the yearly price when one is set up; anything else is
  // the monthly plan.
  const yearlyPrice = process.env.STRIPE_PRICE_ID_YEARLY;
  const wantsYear = request.nextUrl.searchParams.get("plan") === "year";
  const price = wantsYear && yearlyPrice ? yearlyPrice : process.env.STRIPE_PRICE_ID!;

  // The free first month is for a shop's first subscription only. A shop
  // that subscribed before (and maybe cancelled) pays from day one.
  const freeDays = business.stripe_subscription_id ? 0 : trialDays();

  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    customer: customerId,
    line_items: [{ price, quantity: 1 }],
    // Collect the card up front so the plan carries on after the free month.
    payment_method_collection: "always",
    ...(freeDays > 0 ? { subscription_data: { trial_period_days: freeDays, metadata: { businessId: business.id } } } : {}),
    success_url: `${appUrl}/dashboard?checkout=success`,
    cancel_url: `${appUrl}/dashboard?checkout=cancelled`,
    metadata: { businessId: business.id },
  });

  if (!session.url) {
    return NextResponse.json({ error: "Could not create checkout session" }, { status: 500 });
  }

  return NextResponse.redirect(session.url, { status: 303 });
}
