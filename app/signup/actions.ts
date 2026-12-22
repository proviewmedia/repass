"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { MIN_PASSWORD_LENGTH, codeForAuthError, looksLikeEmail } from "@/lib/auth-messages";
import { forgetEmail, recalledEmail, rememberEmail } from "@/lib/pending-email";
import { requestOrigin } from "@/lib/site-url";

function back(params: Record<string, string>): never {
  redirect(`/signup?${new URLSearchParams(params).toString()}`);
}

export async function signUp(formData: FormData) {
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const password = String(formData.get("password") || "");

  if (email) await rememberEmail(email);
  if (!email || !password) back({ error: "missing_fields" });
  if (!looksLikeEmail(email)) back({ error: "invalid_email" });
  if (password.length < MIN_PASSWORD_LENGTH) back({ error: "weak_password" });

  const supabase = await createClient();
  let result: Awaited<ReturnType<typeof supabase.auth.signUp>> | null = null;
  try {
    result = await supabase.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: `${await requestOrigin()}/auth/callback?next=/onboarding` },
    });
  } catch {
    back({ error: "unavailable" });
  }

  const { data, error } = result!;
  if (error) back({ error: codeForAuthError(error) });

  // With email confirmation on, Supabase doesn't say an email is taken (so
  // nobody can test which emails have accounts). It answers with a user that
  // has no identities instead, and sends no email.
  if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
    back({ error: "account_exists" });
  }

  if (!data.session) {
    // Email confirmation is on for this Supabase project: the owner finishes
    // from the link in their inbox.
    back({ checkEmail: "1" });
  }

  redirect("/onboarding");
}

export async function resendSignupEmail() {
  const email = await recalledEmail();
  if (!email) back({ error: "link_expired" });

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
  if (failure) back({ checkEmail: "1", error: failure === "unknown" ? "email_rate_limit" : failure });
  back({ checkEmail: "1", notice: "resent" });
}

/** "Use a different email" on the check your inbox screen. */
export async function startOver() {
  await forgetEmail();
  redirect("/signup");
}
