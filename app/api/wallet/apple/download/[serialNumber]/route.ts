// Public download of a customer's Apple pass, linked from the hosted
// /wallet/<serial> page. Serials are random UUIDs, so the link works like a
// share link: whoever has it can add the card.

import { NextResponse } from "next/server";
import { getAppleWalletConfig } from "@/lib/apple-pass/config";
import { loadApplePass } from "@/lib/apple-pass/store";
import { notConfigured, pkpassResponse } from "@/lib/apple-pass/respond";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(_request: Request, { params: paramsPromise }: { params: Promise<{ serialNumber: string }> }) {
  const params = await paramsPromise;
  if (!getAppleWalletConfig()) return notConfigured();

  const pass = await loadApplePass(params.serialNumber);
  if (!pass || pass.voided) return new NextResponse("Card not found", { status: 404 });

  try {
    return await pkpassResponse(pass, { "Content-Disposition": 'inline; filename="loyalty-card.pkpass"' });
  } catch (err) {
    console.error(`[apple-pass] could not build pass ${params.serialNumber}`, err);
    return new NextResponse("Could not create the card", { status: 500 });
  }
}
