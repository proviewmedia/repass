import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyOptOutToken } from "@/lib/email-opt-out";
import { recordOptOut } from "@/lib/email-opt-out-store";

// One-click unsubscribe (RFC 8058): Gmail and Apple Mail post here when an
// owner presses their own Unsubscribe button. The link in the email itself
// goes to the /unsubscribe page instead.
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const email = verifyOptOutToken(request.nextUrl.searchParams.get("t"));
  if (!email) return NextResponse.json({ error: "Invalid link" }, { status: 400 });
  try {
    await recordOptOut(createAdminClient(), email);
  } catch (err) {
    console.error("[unsubscribe] could not record opt-out", err);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}

// Anything that opens the link instead of posting goes to the page, so a
// link checker visiting it can't opt anyone out.
export function GET(request: NextRequest) {
  const url = request.nextUrl.clone();
  url.pathname = "/unsubscribe";
  return NextResponse.redirect(url);
}
