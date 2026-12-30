import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { claimFollowup, findFollowupCandidates, releaseFollowup, type FollowupCandidate } from "@/lib/followups";
import { sendUnpaidFollowupEmail } from "@/lib/resend";
import { appBaseUrl } from "@/lib/emails/shell";
import { MAILING_ADDRESS } from "@/lib/contact";

// Daily: emails owners who created an account a week ago and haven't gone
// live. Who qualifies, and why paying shops never get it, is in
// lib/followups.ts. Each owner gets it once (owner_emails).
//
// ?dryRun=1 lists who would get it today without sending or recording
// anything, for checking before turning it on.
// FOLLOWUP_EMAILS_ENABLED must be "true" for anything to send, so merging
// this doesn't start emailing until that switch is flipped in Vercel.
// It also holds every send while MAILING_ADDRESS (lib/contact.ts) is empty,
// since a marketing email without a postal address breaks US rules.
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const dryRun = request.nextUrl.searchParams.get("dryRun") === "1";
  const enabled = process.env.FOLLOWUP_EMAILS_ENABLED === "true";
  const hasAddress = MAILING_ADDRESS.trim().length > 0;
  const admin = createAdminClient();

  let candidates: FollowupCandidate[];
  try {
    candidates = await findFollowupCandidates(admin);
  } catch (err) {
    console.error("[unpaid-followup] could not list owners", err);
    return NextResponse.json({ ok: false }, { status: 500 });
  }

  if (dryRun || !enabled || !hasAddress) {
    if (!dryRun && enabled && candidates.length > 0) {
      console.error(`[unpaid-followup] held ${candidates.length} email(s): MAILING_ADDRESS in lib/contact.ts is empty`);
    }
    return NextResponse.json({
      ok: true,
      sent: 0,
      reason: dryRun ? "dry run" : !enabled ? "FOLLOWUP_EMAILS_ENABLED is not true" : "MAILING_ADDRESS is empty",
      wouldSend: candidates.map((c) => ({ email: c.email, shop: c.businessName })),
    });
  }

  const baseUrl = appBaseUrl();
  let sent = 0;
  const failed: string[] = [];
  for (const candidate of candidates) {
    try {
      if (!(await claimFollowup(admin, candidate))) continue;
    } catch (err) {
      console.error("[unpaid-followup] claim failed", candidate.userId, err);
      failed.push(candidate.userId);
      continue;
    }
    try {
      await sendUnpaidFollowupEmail(candidate.email, { businessName: candidate.businessName, baseUrl });
      sent++;
    } catch (err) {
      console.error("[unpaid-followup] send failed", candidate.userId, err);
      failed.push(candidate.userId);
      await releaseFollowup(admin, candidate).catch(() => undefined);
    }
  }

  console.info(`[unpaid-followup] sent=${sent} failed=${failed.length} candidates=${candidates.length}`);
  return NextResponse.json({ ok: failed.length === 0, sent, failed: failed.length });
}
