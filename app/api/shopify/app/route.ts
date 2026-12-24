import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { ShopifyIdTokenRejected, verifyIdToken } from "@/lib/shopify";
import { AppError, embeddedAppEnabled, getState, runAction, type AppContext } from "@/lib/shopify-app";

// The one endpoint behind the app inside the Shopify admin (public/shopify-app.js).
// GET returns everything the screens show; POST runs one action. No cookies:
// each request proves its store with Shopify's ID token.
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// App Bridge sees this header, gets a fresh ID token and tries once more.
function unauthorized() {
  return NextResponse.json(
    { error: "Open Repass Connect from your Shopify admin." },
    { status: 401, headers: { "X-Shopify-Retry-Invalid-Session-Request": "1" } },
  );
}

async function handle(request: NextRequest, run: (ctx: AppContext) => Promise<unknown>) {
  if (!embeddedAppEnabled()) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const idToken = (request.headers.get("authorization") || "").replace(/^Bearer /, "");
  const verified = verifyIdToken(idToken);
  if (!verified) return unauthorized();
  try {
    const result = await run({
      admin: createAdminClient(),
      shop: verified.shop,
      idToken,
      origin: (process.env.NEXT_PUBLIC_APP_URL || request.nextUrl.origin).replace(/\/+$/, ""),
    });
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    if (err instanceof ShopifyIdTokenRejected) return unauthorized();
    if (err instanceof AppError) return NextResponse.json({ error: err.message }, { status: 422 });
    console.error(`[shopify-app] shop=${verified.shop} request failed`, err);
    return NextResponse.json({ error: "Something went wrong on our side. Please try again." }, { status: 500 });
  }
}

export function GET(request: NextRequest) {
  return handle(request, (ctx) => getState(ctx, { freshBilling: request.nextUrl.searchParams.has("fresh") }));
}

export function POST(request: NextRequest) {
  return handle(request, async (ctx) => {
    let body: Record<string, unknown>;
    try {
      body = (request.headers.get("content-type") || "").startsWith("multipart/form-data")
        ? Object.fromEntries(await request.formData())
        : await request.json();
    } catch {
      throw new AppError("That request couldn't be read. Please try again.");
    }
    return runAction(ctx, body?.action, body ?? {});
  });
}
