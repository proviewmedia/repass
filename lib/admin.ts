import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { twoStepState } from "@/lib/two-step";

// Whether the signed-in user is a platform admin — checked against the
// RLS-scoped client so a logged-in user can answer this about themselves
// without needing elevated access just to ask. Admin access itself is never
// self-serve: rows in `admins` are inserted directly via SQL.
export async function isCurrentUserAdmin(): Promise<boolean> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return false;

  const { data } = await supabase.from("admins").select("user_id").eq("user_id", user.id).maybeSingle();
  return !!data;
}

/**
 * Guards every admin page. These show every shop's customers, so an admin also
 * needs two-step login: without it they're sent to turn it on first.
 */
export async function requireAdmin(path: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect(`/login?redirectTo=${path}`);
  if (!(await isCurrentUserAdmin())) notFound();

  const state = await twoStepState(supabase, user);
  if (state === "off") redirect("/two-step?admin=1");
  if (state === "needed") redirect(`/login/verify?redirectTo=${path}`);
  return { supabase, user };
}
