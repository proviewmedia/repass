"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { BUSINESS_BRANDING_COLUMNS } from "@/lib/wallet";
import { provisionCustomerPass } from "@/lib/customer-provisioning";
import { sendWalletLinkEmail } from "@/lib/resend";
import { isLive } from "@/lib/subscription";

export async function addCustomer(formData: FormData) {
  const firstName = String(formData.get("firstName") || "").trim();
  const lastName = String(formData.get("lastName") || "").trim();
  const email = String(formData.get("email") || "").trim();
  const phone = String(formData.get("phone") || "").trim();

  if (!firstName || !lastName) {
    redirect(`/dashboard/customers?error=${encodeURIComponent("First and last name are required.")}`);
  }
  if (!email || !email.includes("@")) {
    redirect(`/dashboard/customers?error=${encodeURIComponent("A valid email is required.")}`);
  }
  if (!phone) {
    redirect(`/dashboard/customers?error=${encodeURIComponent("Phone number is required.")}`);
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?redirectTo=/dashboard/customers");
  }

  const { data: business } = await supabase
    .from("businesses")
    .select(`id, subscription_status, ${BUSINESS_BRANDING_COLUMNS}`)
    .eq("owner_user_id", user!.id)
    .single();

  if (!business) {
    redirect("/onboarding");
  }

  // Real customer cards start once the shop goes live (same rule as the join
  // page). Before that, Card design's "Preview on your phone" is the test card.
  if (!isLive(business!.subscription_status)) {
    redirect(
      `/dashboard/customers?error=${encodeURIComponent("Go live to add customers. Until then, preview your card from Card design.")}`,
    );
  }

  let provisioned;
  try {
    provisioned = await provisionCustomerPass({ supabase, business: business!, firstName, lastName, email, phone });
  } catch {
    redirect(`/dashboard/customers?error=${encodeURIComponent("Couldn't create their card right now — please try again.")}`);
  }

  await sendWalletLinkEmail(email, { businessId: business!.id, shareUrl: provisioned!.shareUrl, firstName }).catch((err) =>
    console.error("Failed to send wallet link email", err),
  );

  redirect("/dashboard/customers?added=1");
}
