import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getStripe } from "@/lib/stripe";
import { trialDays } from "@/lib/subscription";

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
    await supabase.from("businesses").update({ stripe_customer_id: customerId }).eq("id", business.id);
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
