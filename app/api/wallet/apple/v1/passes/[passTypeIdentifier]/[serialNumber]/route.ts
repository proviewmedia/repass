// Apple Wallet web service: send the latest version of a pass. Wallet calls
// this after an update push. Honors If-Modified-Since with a 304.

import { NextResponse, type NextRequest } from "next/server";
import { getAppleWalletConfig } from "@/lib/apple-pass/config";
import { authenticatePassRequest } from "@/lib/apple-pass/store";
import { notConfigured, pkpassResponse } from "@/lib/apple-pass/respond";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Params = { params: Promise<{ passTypeIdentifier: string; serialNumber: string }> };

export async function GET(request: NextRequest, { params: paramsPromise }: Params) {
  const params = await paramsPromise;
  if (!getAppleWalletConfig()) return notConfigured();

  const pass = await authenticatePassRequest(
    params.passTypeIdentifier,
    params.serialNumber,
    request.headers.get("authorization"),
  );
  if (!pass) return new NextResponse(null, { status: 401 });

  const ifModifiedSince = request.headers.get("if-modified-since");
  if (ifModifiedSince) {
    const sinceSeconds = Math.floor(new Date(ifModifiedSince).getTime() / 1000);
    const updatedSeconds = Math.floor(new Date(pass.updated_at).getTime() / 1000);
    if (!Number.isNaN(sinceSeconds) && updatedSeconds <= sinceSeconds) {
      return new NextResponse(null, { status: 304 });
    }
  }

  try {
    return await pkpassResponse(pass);
  } catch (err) {
    console.error(`[apple-pass] could not build pass ${params.serialNumber}`, err);
    return new NextResponse(null, { status: 500 });
  }
}
