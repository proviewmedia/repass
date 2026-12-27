"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { codeForAuthError, looksLikeEmail } from "@/lib/auth-messages";
import { safeRedirectPath } from "@/lib/safe-redirect";
import { rememberEmail, recalledEmail } from "@/lib/pending-email";
import { requestOrigin } from "@/lib/site-url";
import { headers } from "next/headers";
import { clientIp, rateLimitShared } from "@/lib/rate-limit";
import { hasTwoStep } from "@/lib/two-step";

function back(params: Record<string, string>): never {
  const query = new URLSearchParams(params).toString();
  redirect(`/login${query ? `?${query}` : ""}`);
}

export async function signIn(formData: FormData) {
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const password = String(formData.get("password") || "");
  const redirectTo = safeRedirectPath(formData.get("redirectTo"));
  const keep: Record<string, string> = redirectTo === "/dashboard" ? {} : { redirectTo };

  if (email) await rememberEmail(email);
  if (!email || !password) back({ error: "missing_fields", ...keep });
  if (!looksLikeEmail(email)) back({ error: "invalid_email", ...keep });

  // Slows down password guessing: per visitor and per account, shared by
  // every server instance.
  const ip = clientIp(await headers());
  if (
    !(await rateLimitShared(`login-ip:${ip}`, 20, 10 * 60 * 1000)).ok ||
    !(await rateLimitShared(`login-email:${email}`, 10, 10 * 60 * 1000)).ok
  ) {
    back({ error: "rate_limit", ...keep });
  }

  const supabase = await createClient();
  let failure: string | null = null;
  let codeNeeded = false;
  try {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    codeNeeded = hasTwoStep(data.user);
    if (error) failure = codeForAuthError(error);
  } catch {
    failure = "unavailable";
  }
  if (failure) back({ error: failure, ...keep });

  // middleware.ts would send them there too, but a redirect that follows a form
  // leaves the old address in the address bar.
  if (codeNeeded) redirect(`/login/verify?${new URLSearchParams({ redirectTo }).toString()}`);
  redirect(redirectTo);
}

/** "Send it again" from the log in page, for an account that isn't confirmed yet. */
export async function resendConfirmation(formData: FormData) {
  const email = String(formData.get("email") || (await recalledEmail())).trim().toLowerCase();
  if (!looksLikeEmail(email)) back({ error: "invalid_email" });

  const supabase = await createClient();
  let failure: string | null = null;
  try {
    const { error } = await supabase.auth.resend({
      type: "signup",
      email,
      options: { emailRedirectTo: `${await requestOrigin()}/auth/callback?next=/onboarding` },
    });
    if (error) failure = codeForAuthError(error);
  } catch {
    failure = "unavailable";
  }
  await rememberEmail(email);
  if (failure) back({ error: failure === "unknown" ? "email_rate_limit" : failure });
  back({ notice: "resent" });
}
