"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { BUSINESS_BRANDING_COLUMNS } from "@/lib/wallet";
import { provisionCustomerPass } from "@/lib/customer-provisioning";
import { sendWalletLinkEmail } from "@/lib/resend";
import { checkinCookieName } from "@/lib/checkin";
import { isLive } from "@/lib/subscription";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export async function joinProgram(slug: string, formData: FormData) {
  const firstName = String(formData.get("firstName") || "").trim();
  const lastName = String(formData.get("lastName") || "").trim();
  const email = String(formData.get("email") || "").trim();
  const phone = String(formData.get("phone") || "").trim();

  // Each join sends an email, so cap how often one visitor can submit. The
  // limit is generous because a shop's customers may share its Wi-Fi.
  const ip = clientIp(await headers());
  if (!rateLimit(`join:${slug}:${ip}`, 20, 10 * 60 * 1000).ok) {
    redirect(`/join/${slug}?error=${encodeURIComponent("Too many sign ups from this connection. Please wait a few minutes and try again.")}`);
  }

  if (!firstName || !lastName) {
    redirect(`/join/${slug}?error=${encodeURIComponent("First and last name are required.")}`);
  }
  if (!email || !email.includes("@")) {
    redirect(`/join/${slug}?error=${encodeURIComponent("A valid email is required.")}`);
  }
  if (!phone) {
    redirect(`/join/${slug}?error=${encodeURIComponent("Phone number is required.")}`);
  }

  const supabase = createAdminClient();
  const { data: business } = await supabase
    .from("businesses")
    .select(`id, subscription_status, ${BUSINESS_BRANDING_COLUMNS}`)
    .eq("slug", slug)
    .single();

  if (!business || !isLive(business.subscription_status)) {
    redirect(`/join/${slug}?error=${encodeURIComponent("This program isn't accepting new members right now.")}`);
  }

  let provisioned;
  try {
    provisioned = await provisionCustomerPass({ supabase, business: business!, firstName, lastName, email, phone });
  } catch {
    redirect(`/join/${slug}?error=${encodeURIComponent("Couldn't create your card right now — please try again.")}`);
  }

  const { customerId, shareUrl } = provisioned!;

  await sendWalletLinkEmail(email, { businessId: business!.id, shareUrl, firstName }).catch((err) =>
    console.error("Failed to send wallet link email", err),
  );

  const cookieStore = await cookies();
  cookieStore.set(checkinCookieName(business!.id), customerId, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });

  redirect(`/join/${slug}/success?shareUrl=${encodeURIComponent(shareUrl)}&name=${encodeURIComponent(firstName)}`);
}
