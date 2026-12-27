// Two-step login: a six digit code from an authenticator app on top of the
// password. Optional for shop owners, required for the admin pages.
//
// middleware.ts sends people to /login/verify when a code is due, and the
// database refuses them until they've entered it (two_step_ok in
// supabase/migrations/20261227000000_data_protection.sql).

import type { SupabaseClient, User } from "@supabase/supabase-js";

/** Whether this account has two-step login turned on. */
export function hasTwoStep(user: Pick<User, "factors"> | null | undefined): boolean {
  return Boolean(user?.factors?.some((f) => f.status === "verified"));
}

/** Whether the code was entered for this session, read from its token. */
export function tokenPassedTwoStep(accessToken: string | null | undefined): boolean {
  try {
    const payload = accessToken!.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(payload)).aal === "aal2";
  } catch {
    return false;
  }
}

export type TwoStepState = "off" | "needed" | "passed";

/**
 * Only call this with a user that came from auth.getUser(): that call checks
 * the session's token with Supabase, which is what makes reading it here safe.
 */
export async function twoStepState(supabase: SupabaseClient, user: User): Promise<TwoStepState> {
  if (!hasTwoStep(user)) return "off";
  const { data } = await supabase.auth.getSession();
  return tokenPassedTwoStep(data.session?.access_token) ? "passed" : "needed";
}

/** The six digits out of whatever was typed or pasted, or null. */
export function cleanCode(value: unknown): string | null {
  const digits = String(value ?? "").replace(/[\s-]/g, "");
  return /^\d{6}$/.test(digits) ? digits : null;
}
