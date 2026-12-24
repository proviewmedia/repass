import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { PosConnectionRow } from "@/lib/clover";
import { cloverBillingEnabled, syncCloverBilling } from "@/lib/clover-billing";

// Daily: asks Clover whether each connected shop is still paid up. Clover
// doesn't promise a webhook when a payment fails or recovers, and its terms
// (section 8.4) make checking our job. Off until CLOVER_BILLING=on.
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!cloverBillingEnabled()) {
    return NextResponse.json({ ok: true, checked: 0, reason: "CLOVER_BILLING is not on" });
  }

  const admin = createAdminClient();
  const { data: connections, error } = await admin
    .from("pos_connections")
    .select("id, business_id, external_merchant_id, access_token, refresh_token, token_expires_at")
    .eq("provider", "clover")
    .is("disconnected_at", null);
  if (error) {
    console.error("[clover-billing] could not list connections", error);
    return NextResponse.json({ ok: false }, { status: 500 });
  }

  let failed = 0;
  for (const connection of (connections ?? []) as PosConnectionRow[]) {
    try {
      await syncCloverBilling(admin, connection);
    } catch (err) {
      // The shop keeps its last known status, so a Clover outage closes nobody.
      failed++;
      console.error(`[clover-billing] merchant=${connection.external_merchant_id} check failed`, err);
    }
  }
  return NextResponse.json({ ok: failed === 0, checked: (connections ?? []).length, failed });
}
