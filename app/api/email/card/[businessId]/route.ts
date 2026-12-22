// A picture of a shop's Apple card for emails. Email apps can't draw the
// card with HTML and CSS the way the dashboard does, so this renders the
// front of the card as a PNG from the same pieces the signed pass uses:
// appleCardLayout and appleLayoutFields for every label and value,
// passColors for the colors, the same stamp circles, banner and letter logo.
// The QR code is left off: the customer's real one lives in Wallet.
//
// Public like the card's own images, since it only shows what the shop's
// join page and card already show. ?b= sets the points shown (0 by default).

import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { BUSINESS_BRANDING_COLUMNS, type BusinessBrandingRow } from "@/lib/wallet";
import { fetchActiveRewardTiers } from "@/lib/reward-tiers";
import { renderCardImage } from "@/lib/emails/card-image";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(request: Request, { params: paramsPromise }: { params: Promise<{ businessId: string }> }) {
  const params = await paramsPromise;
  if (!UUID.test(params.businessId)) return new NextResponse("Not found", { status: 404 });

  const balanceParam = Number(new URL(request.url).searchParams.get("b") || 0);
  const balance = Number.isInteger(balanceParam) && balanceParam >= 0 && balanceParam <= 100000 ? balanceParam : 0;

  const supabase = createAdminClient();
  const { data: row } = await supabase
    .from("businesses")
    .select(BUSINESS_BRANDING_COLUMNS)
    .eq("id", params.businessId)
    .maybeSingle<BusinessBrandingRow>();
  if (!row) return new NextResponse("Not found", { status: 404 });

  try {
    const png = await renderCardImage(row, await fetchActiveRewardTiers(supabase, params.businessId), balance);
    return new NextResponse(new Uint8Array(png), {
      headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=3600" },
    });
  } catch (err) {
    console.error(`[email] could not draw the card for ${params.businessId}`, err);
    return new NextResponse("Could not draw the card", { status: 500 });
  }
}
