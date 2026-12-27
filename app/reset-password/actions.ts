"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { MIN_PASSWORD_LENGTH, codeForAuthError } from "@/lib/auth-messages";
import { twoStepState } from "@/lib/two-step";

function back(params: Record<string, string>): never {
  redirect(`/reset-password?${new URLSearchParams(params).toString()}`);
}

export async function updatePassword(formData: FormData) {
  const password = String(formData.get("password") || "");
  const confirm = String(formData.get("confirm") || "");

  if (password.length < MIN_PASSWORD_LENGTH) back({ error: "weak_password" });
  if (password !== confirm) back({ error: "password_mismatch" });

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/forgot-password?error=session_missing");

  if ((await twoStepState(supabase, user)) === "needed") redirect("/login/verify?redirectTo=/reset-password");

  let failure: string | null = null;
  try {
    const { error } = await supabase.auth.updateUser({ password });
    if (error) failure = codeForAuthError(error);
  } catch {
    failure = "unavailable";
  }
  if (failure === "session_missing") redirect("/forgot-password?error=session_missing");
  if (failure) back({ error: failure });

  redirect("/dashboard?notice=password_updated");
}
