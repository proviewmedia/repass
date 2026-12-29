"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { awardPoints } from "@/lib/points";
import { checkinCookieName, CHECKIN_COOLDOWN_MS } from "@/lib/checkin";
import { normalizePhone } from "@/lib/pos-matching";
import { sendWalletLinkEmail } from "@/lib/resend";
import { isLive } from "@/lib/subscription";
import { clientIp, rateLimitShared } from "@/lib/rate-limit";

export async function checkIn(slug: string, customerId: string) {
  const supabase = createAdminClient();

  const { data: business } = await supabase
    .from("businesses")
    .select("id, subscription_status")
    .eq("slug", slug)
    .single();

  if (!business || !isLive(business.subscription_status)) {
    redirect(`/checkin/${slug}?error=${encodeURIComponent("This program isn't accepting check-ins right now.")}`);
  }

  const { data: customer } = await supabase
    .from("customers")
    .select("id, last_checkin_at")
    .eq("id", customerId)
    .eq("business_id", business!.id)
    .is("removed_at", null)
    .single();

  if (!customer) {
    redirect(`/checkin/${slug}?error=${encodeURIComponent("We couldn't find your card on this phone.")}`);
  }

  // Claim today's check-in in one conditional update before awarding the
  // point. Two taps sent at the same moment can't both pass the cooldown: only
  // the request whose update matched a row goes on to earn.
  const now = new Date();
  const cutoff = new Date(now.getTime() - CHECKIN_COOLDOWN_MS).toISOString();
  const { data: claimed } = await supabase
    .from("customers")
    .update({ last_checkin_at: now.toISOString() })
    .eq("id", customer!.id)
    .eq("business_id", business!.id)
    .or(`last_checkin_at.is.null,last_checkin_at.lt."${cutoff}"`)
    .select("id");

  if (!claimed || claimed.length === 0) {
    redirect(`/checkin/${slug}?alreadyCheckedIn=1`);
  }

  const { newBalance } = await awardPoints({
    supabase,
    customerId: customer!.id,
    businessId: business!.id,
    source: "checkin",
  });

  redirect(`/checkin/${slug}?success=1&points=${newBalance}`);
}

export async function linkByPhone(slug: string, formData: FormData) {
  const phone = String(formData.get("phone") || "").trim();

  if (!phone) {
    redirect(`/checkin/${slug}?error=${encodeURIComponent("Enter the phone number you signed up with.")}`);
  }

  // Slows down anyone trying phone numbers one after another to find a card.
  const ip = clientIp(await headers());
  if (!(await rateLimitShared(`link:${slug}:${ip}`, 10, 10 * 60 * 1000)).ok) {
    redirect(`/checkin/${slug}?error=${encodeURIComponent("Too many tries. Please wait a few minutes, or ask staff for help.")}`);
  }

  const supabase = createAdminClient();
  const { data: business } = await supabase
    .from("businesses")
    .select("id, subscription_status")
    .eq("slug", slug)
    .single();

  if (!business || !isLive(business.subscription_status)) {
    redirect(`/checkin/${slug}?error=${encodeURIComponent("This program isn't accepting check-ins right now.")}`);
  }

  // Matched on the normalized number, not the raw string: a customer typing
  // "(401) 555-1234" here has no idea the business imported them from a POS as
  // "+14015551234", and an exact compare would tell them no card exists.
  const normalized = normalizePhone(phone);
  const { data: matches } = normalized
    ? await supabase
        .from("customers")
        .select("id")
        .eq("business_id", business!.id)
        .eq("phone_normalized", normalized)
        .is("removed_at", null)
        .order("created_at", { ascending: true })
    : { data: null };

  const customer = matches?.[0] ?? null;

  if (!customer) {
    redirect(
      `/checkin/${slug}?error=${encodeURIComponent("No card found with that phone number — ask staff for help, or join the program if you're new.")}`,
    );
  }

  const cookieStore = await cookies();
  cookieStore.set(checkinCookieName(business!.id), customer!.id, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });

  redirect(`/checkin/${slug}`);
}

// Self-service recovery: a customer who deleted their pass or changed phones
// gets the link emailed to themselves, without asking staff. Nothing is
// reissued, so their points are untouched.
//
// Unlike linkByPhone above, this reports the same message whether or not the
// number is enrolled. Emailing a wallet link is an action with a side effect
// on someone else's inbox, so it shouldn't double as a way for a stranger to
// test which phone numbers belong to a business's customers.
export async function emailMyCard(slug: string, formData: FormData) {
  const phone = String(formData.get("phone") || "").trim();
  const neutral = `/checkin/${slug}?emailed=1`;

  if (!phone) {
    redirect(`/checkin/${slug}?error=${encodeURIComponent("Enter the phone number you signed up with.")}`);
  }

  // Each request can send an email to a customer, so limit both the visitor
  // and the number asked about. Over the limit gets the same neutral answer,
  // so the limit doesn't reveal whether the number is enrolled.
  const ip = clientIp(await headers());
  const digits = phone.replace(/\D/g, "").slice(-10);
  if (
    !(await rateLimitShared(`email-card:${slug}:${ip}`, 5, 10 * 60 * 1000)).ok ||
    !(await rateLimitShared(`email-card-phone:${slug}:${digits}`, 3, 60 * 60 * 1000)).ok
  ) {
    redirect(neutral);
  }

  const supabase = createAdminClient();
  const { data: business } = await supabase
    .from("businesses")
    .select("id, name, subscription_status")
    .eq("slug", slug)
    .single();

  if (!business || !isLive(business.subscription_status)) {
    redirect(`/checkin/${slug}?error=${encodeURIComponent("This program isn't accepting check-ins right now.")}`);
  }

  const normalized = normalizePhone(phone);
  if (!normalized) {
    redirect(neutral);
  }

  const { data: matches } = await supabase
    .from("customers")
    .select("email, share_url, first_name, points_balance")
    .eq("business_id", business!.id)
    .eq("phone_normalized", normalized)
    .is("removed_at", null)
    .order("created_at", { ascending: true });

  const customer = matches?.[0];

  if (customer?.email && customer.share_url) {
    try {
      await sendWalletLinkEmail(customer.email, {
        businessId: business!.id,
        shareUrl: customer.share_url,
        firstName: customer.first_name,
        balance: customer.points_balance,
      });
    } catch (err) {
      console.error(`Failed to email wallet link for business ${business!.id}`, err);
    }
  }

  redirect(neutral);
}
