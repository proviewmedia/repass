import { NextRequest, NextResponse } from "next/server";
import { isValidShopDomain } from "@/lib/shopify";
import { embeddedAppEnabled } from "@/lib/shopify-app";

// The page Shopify opens inside its admin. A route rather than a React page
// because Shopify requires its App Bridge script to be the first one in the
// document, and because these screens share nothing with our site's layout.
// The screens themselves are in public/shopify-app.js.
export const dynamic = "force-dynamic";

const PAGES = ["", "customers", "rewards", "card", "settings"];

export async function GET(request: NextRequest, { params }: { params: Promise<{ page?: string[] }> }) {
  const page = ((await params).page ?? []).join("/");
  if (!embeddedAppEnabled() || !PAGES.includes(page)) return new NextResponse("Not found", { status: 404 });

  const shop = request.nextUrl.searchParams.get("shop")?.toLowerCase();
  const known = isValidShopDomain(shop);
  // Carried between screens so each one can name its store in the header below.
  const query = known ? `?shop=${shop}` : "";
  const clientId = (process.env.SHOPIFY_CLIENT_ID || "").replace(/[^A-Za-z0-9_-]/g, "");

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<meta name="shopify-api-key" content="${clientId}">
<script src="https://cdn.shopify.com/shopifycloud/app-bridge.js"></script>
<script src="https://cdn.shopify.com/shopifycloud/polaris-2.js"></script>
<title>Repass Connect</title>
</head>
<body data-page="${page || "home"}">
<s-app-nav>
<s-link href="/shopify${query}" rel="home">Home</s-link>
<s-link href="/shopify/customers${query}">Customers</s-link>
<s-link href="/shopify/rewards${query}">Rewards</s-link>
<s-link href="/shopify/card${query}">Card</s-link>
<s-link href="/shopify/settings${query}">Settings</s-link>
</s-app-nav>
<main id="app"></main>
<script src="/shopify-app.js"></script>
</body>
</html>`;

  return new NextResponse(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      // Only this store's own admin may show the app in a frame.
      "Content-Security-Policy": `frame-ancestors ${known ? `https://${shop} ` : ""}https://admin.shopify.com;`,
    },
  });
}
