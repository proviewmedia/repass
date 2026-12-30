// Reads and records marketing email opt-outs (supabase/migrations/20261230000000_email_opt_outs.sql).

import type { SupabaseClient } from "@supabase/supabase-js";
import { normalizeEmail } from "@/lib/email-opt-out";

export async function recordOptOut(admin: SupabaseClient, email: string) {
  const { error } = await admin
    .from("email_opt_outs")
    .upsert({ email: normalizeEmail(email) }, { onConflict: "email", ignoreDuplicates: true });
  if (error) throw error;
}

/** The addresses in this list that have opted out. */
export async function optedOut(admin: SupabaseClient, emails: string[]): Promise<Set<string>> {
  const wanted = [...new Set(emails.map(normalizeEmail))];
  if (wanted.length === 0) return new Set();
  const { data, error } = await admin.from("email_opt_outs").select("email").in("email", wanted);
  if (error) throw error;
  return new Set((data ?? []).map((row) => row.email as string));
}
