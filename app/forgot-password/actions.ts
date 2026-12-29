"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { codeForAuthError, looksLikeEmail } from "@/lib/auth-messages";
import { rememberEmail } from "@/lib/pending-email";
import { requestOrigin } from "@/lib/site-url";
import { headers } from "next/headers";
import { clientIp, rateLimitShared } from "@/lib/rate-limit";

function back(params: Record<string, string>): never {
  redirect(`/forgot-password?${new URLSearchParams(params).toString()}`);
}

export async function requestReset(formData: FormData) {
  const email = String(formData.get("email") || "").trim().toLowerCase();
  if (email) await rememberEmail(email);
  if (!looksLikeEmail(email)) back({ error: "invalid_email" });

  // Each request sends an email, so limit the visitor and the address.
  const ip = clientIp(await headers());
  if (
    !(await rateLimitShared(`reset-ip:${ip}`, 5, 10 * 60 * 1000)).ok ||
    !(await rateLimitShared(`reset-email:${email}`, 3, 60 * 60 * 1000)).ok
  ) {
    back({ error: "email_rate_limit" });
  }

  const supabase = await createClient();
  let failure: string | null = null;
  try {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${await requestOrigin()}/auth/callback?next=/reset-password`,
    });
    if (error) failure = codeForAuthError(error);
  } catch {
    failure = "unavailable";
  }

  // Only speed limits and outages are worth showing. Anything else gets the
  // same "check your inbox" answer as a real account, so this form can't be
  // used to find out which emails have a Repass account.
  if (failure === "rate_limit" || failure === "email_rate_limit" || failure === "unavailable") {
    back({ error: failure });
  }
  back({ sent: "1" });
}
