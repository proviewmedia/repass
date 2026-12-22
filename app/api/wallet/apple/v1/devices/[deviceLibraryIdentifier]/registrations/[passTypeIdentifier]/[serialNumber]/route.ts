// Apple Wallet web service: a device registers (POST) or unregisters
// (DELETE) a pass for update pushes. Authenticated with the pass's
// authenticationToken in "Authorization: ApplePass <token>".

import { NextResponse, type NextRequest } from "next/server";
import { getAppleWalletConfig } from "@/lib/apple-pass/config";
import { authenticatePassRequest, registerDevice, unregisterDevice } from "@/lib/apple-pass/store";
import { notConfigured } from "@/lib/apple-pass/respond";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Params = { params: Promise<{ deviceLibraryIdentifier: string; passTypeIdentifier: string; serialNumber: string }> };

export async function POST(request: NextRequest, { params: paramsPromise }: Params) {
  const params = await paramsPromise;
  if (!getAppleWalletConfig()) return notConfigured();

  const pass = await authenticatePassRequest(
    params.passTypeIdentifier,
    params.serialNumber,
    request.headers.get("authorization"),
  );
  if (!pass) return new NextResponse(null, { status: 401 });

  const body = await request.json().catch(() => null);
  const pushToken = body && typeof body.pushToken === "string" ? body.pushToken : null;
  if (!pushToken) return new NextResponse(null, { status: 400 });

  try {
    const result = await registerDevice({
      deviceLibraryIdentifier: params.deviceLibraryIdentifier,
      pushToken,
      passTypeIdentifier: params.passTypeIdentifier,
      serial: params.serialNumber,
    });
    return new NextResponse(null, { status: result === "created" ? 201 : 200 });
  } catch (err) {
    console.error("[apple-pass] register failed", err);
    return new NextResponse(null, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params: paramsPromise }: Params) {
  const params = await paramsPromise;
  if (!getAppleWalletConfig()) return notConfigured();

  const pass = await authenticatePassRequest(
    params.passTypeIdentifier,
    params.serialNumber,
    request.headers.get("authorization"),
  );
  if (!pass) return new NextResponse(null, { status: 401 });

  try {
    await unregisterDevice({
      deviceLibraryIdentifier: params.deviceLibraryIdentifier,
      passTypeIdentifier: params.passTypeIdentifier,
      serial: params.serialNumber,
    });
    return new NextResponse(null, { status: 200 });
  } catch (err) {
    console.error("[apple-pass] unregister failed", err);
    return new NextResponse(null, { status: 500 });
  }
}
