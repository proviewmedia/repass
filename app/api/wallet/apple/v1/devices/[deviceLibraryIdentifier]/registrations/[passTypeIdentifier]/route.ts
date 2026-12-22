// Apple Wallet web service: which of this device's passes changed since the
// tag it last saw. 200 with { serialNumbers, lastUpdated }, or 204 if none.

import { NextResponse, type NextRequest } from "next/server";
import { getAppleWalletConfig } from "@/lib/apple-pass/config";
import { listUpdatedSerials } from "@/lib/apple-pass/store";
import { notConfigured } from "@/lib/apple-pass/respond";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Params = { params: Promise<{ deviceLibraryIdentifier: string; passTypeIdentifier: string }> };

export async function GET(request: NextRequest, { params: paramsPromise }: Params) {
  const params = await paramsPromise;
  if (!getAppleWalletConfig()) return notConfigured();

  const search = request.nextUrl.searchParams;
  const since = search.get("passesUpdatedSince") ?? search.get("previousLastUpdated");

  const result = await listUpdatedSerials({
    deviceLibraryIdentifier: params.deviceLibraryIdentifier,
    passTypeIdentifier: params.passTypeIdentifier,
    since,
  });

  if (!result) return new NextResponse(null, { status: 204 });
  return NextResponse.json(result);
}
