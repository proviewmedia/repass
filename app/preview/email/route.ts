import { NextRequest, NextResponse } from "next/server";
import { buildUnpaidFollowupEmail } from "@/lib/emails/unpaid-followup";
import { appBaseUrl } from "@/lib/emails/shell";

// Shows the one week reminder email in the browser, for review on a Vercel
// preview. ?shop=0 shows the version for an owner who never named a shop.
// Never served in production.
export const dynamic = "force-dynamic";

export function GET(request: NextRequest) {
  if (process.env.VERCEL_ENV === "production") return new NextResponse("Not found", { status: 404 });
  const withShop = request.nextUrl.searchParams.get("shop") !== "0";
  const email = buildUnpaidFollowupEmail({
    email: "owner@example.com",
    businessName: withShop ? "Little Ember Coffee" : null,
    baseUrl: appBaseUrl(),
    unsubscribeUrl: `${appBaseUrl()}/unsubscribe?t=preview`,
    mailingAddress: request.nextUrl.searchParams.get("address") ?? undefined,
  });
  const subject = email.subject.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const page = email.html.replace(
    /<body([^>]*)>/,
    `<body$1><div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;padding:12px 16px;background:#fff;border-bottom:1px solid #e3e8ef;font-size:14px;color:#51607a;">Subject: <b style="color:#0b1a33;">${subject}</b></div>`,
  );
  return new NextResponse(
    page,
    { headers: { "content-type": "text/html; charset=utf-8", "x-robots-tag": "noindex" } },
  );
}
