// Shared response helpers for the Apple Wallet web service routes.
// Server-only.

import { NextResponse } from "next/server";
import { getAppleWalletConfig } from "@/lib/apple-pass/config";
import { buildPkpass } from "@/lib/apple-pass/build";
import type { ApplePassRow } from "@/lib/apple-pass/store";

export const PKPASS_CONTENT_TYPE = "application/vnd.apple.pkpass";

export function notConfigured() {
  return new NextResponse(null, { status: 503 });
}

export async function pkpassResponse(pass: ApplePassRow, extraHeaders: Record<string, string> = {}) {
  const config = getAppleWalletConfig();
  if (!config) return notConfigured();

  const bytes = await buildPkpass(
    pass.spec,
    { serialNumber: pass.serial_number, authenticationToken: pass.authentication_token, voided: pass.voided },
    config,
  );

  return new NextResponse(new Uint8Array(bytes), {
    status: 200,
    headers: {
      "Content-Type": PKPASS_CONTENT_TYPE,
      "Last-Modified": new Date(pass.updated_at).toUTCString(),
      "Cache-Control": "no-store",
      ...extraHeaders,
    },
  });
}
