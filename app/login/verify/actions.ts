"use server";

import { redirect } from "next/navigation";
import { codeForAuthError } from "@/lib/auth-messages";
import { safeRedirectPath } from "@/lib/safe-redirect";
import { createClient } from "@/lib/supabase/server";
import { cleanCode } from "@/lib/two-step";
import { rateLimitShared } from "@/lib/rate-limit";

/** The second step of logging in: checks the code and upgrades this session. */
export async function verifyCode(formData: FormData) {
  const redirectTo = safeRedirectPath(formData.get("redirectTo"));
  const back = (error: string): never =>
    redirect(`/login/verify?${new URLSearchParams({ error, redirectTo }).toString()}`);

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const code = cleanCode(formData.get("code"));
  const factors = (user.factors ?? []).filter((f) => f.status === "verified" && f.factor_type === "totp");
  if (factors.length === 0) redirect(redirectTo);
  if (!code) back("wrong_code");

  // A six digit code can be guessed with enough tries, so each account gets
  // 10 tries per 10 minutes, shared by every server instance.
  if (!(await rateLimitShared(`two-step:${user!.id}`, 10, 10 * 60 * 1000)).ok) back("rate_limit");

  let failure: string | null = "wrong_code";
  try {
    // Usually one. Someone with two authenticator apps can use either.
    for (const factor of factors) {
      const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code: code! });
      failure = error ? codeForAuthError(error) : null;
      if (failure !== "wrong_code") break;
    }
  } catch {
    failure = "unavailable";
  }
  if (failure) back(failure);
  redirect(redirectTo);
}
