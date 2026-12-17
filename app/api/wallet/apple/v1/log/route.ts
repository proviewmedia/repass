// Apple Wallet web service: devices post error messages here when something
// in the update flow goes wrong. They land in the server logs.

import { NextResponse, type NextRequest } from "next/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const logs: unknown[] = body && Array.isArray(body.logs) ? body.logs.slice(0, 50) : [];
  for (const line of logs) {
    console.warn("[apple-pass] device log:", String(line).slice(0, 500));
  }
  return new NextResponse(null, { status: 200 });
}
