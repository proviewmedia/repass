// The unsubscribe link in Repass's marketing email (the one week reminder).
// The link carries the address and a signature, so the page knows who is
// opting out without a login, and nobody can opt out someone else by
// editing the link. It never expires: US rules want it to keep working.
//
// Signed with SQUARE_OAUTH_STATE_SECRET over its own prefix, the same way the
// Shopify link codes are (lib/crypto.ts), so neither can stand in for the other.

import { createHmac, timingSafeEqual } from "crypto";

function secret(): string {
  const value = process.env.SQUARE_OAUTH_STATE_SECRET;
  if (!value) throw new Error("SQUARE_OAUTH_STATE_SECRET is not set");
  return value;
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function signature(payload: string): string {
  return createHmac("sha256", secret()).update(`email-opt-out:${payload}`).digest("base64url");
}

export function signOptOutToken(email: string): string {
  const payload = Buffer.from(normalizeEmail(email)).toString("base64url");
  return `${payload}.${signature(payload)}`;
}

/** The address the token was made for, or null if it was changed or made up. */
export function verifyOptOutToken(token: string | null | undefined): string | null {
  const [payload, sig, extra] = String(token ?? "").trim().split(".");
  if (!payload || !sig || extra !== undefined) return null;
  const a = Buffer.from(sig);
  const b = Buffer.from(signature(payload));
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  const email = Buffer.from(payload, "base64url").toString("utf8");
  return email.includes("@") ? email : null;
}

/** The page the email links to, where the owner confirms with one press. */
export function optOutPageUrl(baseUrl: string, email: string): string {
  return `${baseUrl}/unsubscribe?t=${encodeURIComponent(signOptOutToken(email))}`;
}

/** Where mail apps send their own one-click unsubscribe (RFC 8058). */
export function optOutOneClickUrl(baseUrl: string, email: string): string {
  return `${baseUrl}/api/unsubscribe?t=${encodeURIComponent(signOptOutToken(email))}`;
}
