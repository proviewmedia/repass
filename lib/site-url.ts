import { headers } from "next/headers";

// The address of the site that is serving this request, so links in auth
// emails come back to the same deployment (a Vercel preview comes back to the
// preview, production to repassconnect.com). Falls back to
// NEXT_PUBLIC_APP_URL when there is no request, such as in a cron job.
export async function requestOrigin(): Promise<string> {
  try {
    const h = await headers();
    const host = h.get("x-forwarded-host") || h.get("host");
    if (host) {
      const proto = h.get("x-forwarded-proto") || (host.startsWith("localhost") ? "http" : "https");
      return `${proto}://${host}`;
    }
  } catch {
    // Not inside a request.
  }
  return (process.env.NEXT_PUBLIC_APP_URL || "https://repassconnect.com").replace(/\/+$/, "");
}
