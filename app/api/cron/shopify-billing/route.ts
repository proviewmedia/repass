import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ShopifyConnectionRow } from "@/lib/shopify";
import { shopifyBillingEnabled, syncShopifyBilling } from "@/lib/shopify-billing";

// Daily: asks Shopify whether each connected store is still paid up. Shopify
// tells apps to check rather than rely on webhooks for this. Off until
// SHOPIFY_BILLING=on.
export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!shopifyBillingEnabled()) {
    return NextResponse.json({ ok: true, checked: 0, reason: "SHOPIFY_BILLING is not on" });
  }

  const admin = createAdminClient();
  const { data: connections, error } = await admin
    .from("pos_connections")
    .select("id, business_id, external_merchant_id, access_token, refresh_token, token_expires_at")
    .eq("provider", "shopify")
    .is("disconnected_at", null);
  if (error) {
    console.error("[shopify-billing] could not list connections", error);
    return NextResponse.json({ ok: false }, { status: 500 });
  }

  let failed = 0;
  for (const connection of (connections ?? []) as ShopifyConnectionRow[]) {
    try {
      await syncShopifyBilling(admin, connection);
    } catch (err) {
      // The shop keeps its last known status, so an outage at Shopify closes nobody.
      failed++;
      console.error(`[shopify-billing] shop=${connection.external_merchant_id} check failed`, err);
    }
    // Shopify allows four of these requests a second.
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  return NextResponse.json({ ok: failed === 0, checked: (connections ?? []).length, failed });
}
