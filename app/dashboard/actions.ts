"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { awardPoints } from "@/lib/points";

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login?notice=signed_out");
}

export async function addPoint(customerId: string) {
  const supabase = await createClient();

  const { data: customer, error: customerError } = await supabase
    .from("customers")
    .select("id, business_id")
    .eq("id", customerId)
    .single();

  if (customerError || !customer) {
    throw new Error("Customer not found");
  }

  await awardPoints({ supabase, customerId, businessId: customer.business_id, source: "manual" });

  revalidatePath("/dashboard/customers");
}

/** Marks the first time walkthrough as seen, on the owner's account, so it follows them to any device. */
export async function finishTour() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || user.user_metadata?.repass_tour_done_at) return;
  await supabase.auth.updateUser({ data: { repass_tour_done_at: new Date().toISOString() } });
}
