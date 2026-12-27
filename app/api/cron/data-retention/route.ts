import { NextRequest, NextResponse } from "next/server";
import { logAccess } from "@/lib/access-log";
import { refsFromRow, revokePasses } from "@/lib/passes";
import { runRetention } from "@/lib/retention";
import { createAdminClient } from "@/lib/supabase/admin";

// Daily: erases customer data we no longer have a reason to keep. What goes
// and when is in lib/retention.ts.
//
// ?dryRun=1 counts what would be erased today without touching anything.
// DATA_RETENTION_ENABLED must be "true" before anything is erased, so merging
// this deletes nothing until that switch is flipped in Vercel.
export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const dryRun = request.nextUrl.searchParams.get("dryRun") === "1" || process.env.DATA_RETENTION_ENABLED !== "true";
  try {
    const result = await runRetention(createAdminClient(), {
      dryRun,
      revoke: (row) => revokePasses(refsFromRow(row)),
      onErased: (businessId, count) =>
        logAccess({ actor: "system", actorId: "data-retention", action: "customers.erase", businessId, count }),
    });
    console.info(`[data-retention] dryRun=${dryRun} ${JSON.stringify(result)}`);
    return NextResponse.json({ ok: result.postponed === 0, dryRun, ...result });
  } catch (err) {
    console.error("[data-retention] failed", err);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
