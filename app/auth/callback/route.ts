import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { safeRedirectPath } from "@/lib/safe-redirect";

// Where Supabase sends people back after they tap a link in a confirm or
// reset email that uses {{ .ConfirmationURL }}. By the time they get here
// Supabase has already checked the link; this swaps the one time code for a
// session so they land signed in.
//
// The swap only works in the browser that asked for the email (it needs a
// cookie set at sign up). Someone who signs up on a laptop and taps the link
// on their phone is still confirmed, so they get "you're confirmed, log in"
// instead of an error. The token_hash templates in supabase/templates go to
// /auth/confirm instead, which works on any device.
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const next = safeRedirectPath(url.searchParams.get("next"), "/onboarding");
  const isReset = next.startsWith("/reset-password");
  const code = url.searchParams.get("code");
  const errorCode = url.searchParams.get("error_code") || url.searchParams.get("error");

  const to = (path: string) => NextResponse.redirect(new URL(path, url.origin));

  if (errorCode) {
    return to(isReset ? "/forgot-password?error=link_expired" : "/login?error=link_expired");
  }

  if (!code) {
    return to(isReset ? "/forgot-password?error=link_expired" : "/login");
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (!error) return to(next);

  if (isReset) return to("/forgot-password?error=link_other_browser");
  return to("/login?notice=confirmed");
}
