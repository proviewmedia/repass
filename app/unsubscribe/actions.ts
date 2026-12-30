"use server";

import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyOptOutToken } from "@/lib/email-opt-out";
import { recordOptOut } from "@/lib/email-opt-out-store";

export async function confirmUnsubscribe(formData: FormData) {
  const token = String(formData.get("t") ?? "");
  const email = verifyOptOutToken(token);
  if (!email) redirect("/unsubscribe");
  try {
    await recordOptOut(createAdminClient(), email);
  } catch (err) {
    console.error("[unsubscribe] could not record opt-out", err);
    redirect(`/unsubscribe?t=${encodeURIComponent(token)}&error=1`);
  }
  redirect(`/unsubscribe?t=${encodeURIComponent(token)}&done=1`);
}
