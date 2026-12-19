import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { safeRedirectPath } from "@/lib/safe-redirect";

// Where the token_hash email templates (supabase/templates) send people.
// Unlike /auth/callback this works on any device or browser, because the
// link itself carries everything needed to confirm the email or start a
// password reset.
export const dynamic = "force-dynamic";

const TYPES: EmailOtpType[] = ["signup", "email", "recovery", "invite", "magiclink", "email_change"];

export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const tokenHash = url.searchParams.get("token_hash");
  const rawType = url.searchParams.get("type") as EmailOtpType | null;
  const type = rawType && TYPES.includes(rawType) ? rawType : null;
  const isReset = type === "recovery";
  const next = safeRedirectPath(url.searchParams.get("next"), isReset ? "/reset-password" : "/onboarding");

  const to = (path: string) => NextResponse.redirect(new URL(path, url.origin));

  if (!tokenHash || !type) {
    return to(isReset ? "/forgot-password?error=link_expired" : "/login?error=link_expired");
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
  if (!error) return to(next);

  return to(isReset ? "/forgot-password?error=link_expired" : "/login?error=link_expired");
}
