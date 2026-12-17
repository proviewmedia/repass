// Talks to the Google Wallet REST API as Repass's service account: gets an
// OAuth access token, inserts and patches loyalty classes and objects, and
// signs the "Save to Google Wallet" link. Server-only (Node crypto).

import { createHash, createSign } from "crypto";
import { requireGoogleWalletConfig, type GoogleWalletConfig } from "@/lib/google-wallet/config";

const API_BASE = "https://walletobjects.googleapis.com/walletobjects/v1";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const SCOPE = "https://www.googleapis.com/auth/wallet_object.issuer";

const base64url = (input: Buffer | string) => Buffer.from(input).toString("base64url");

function signJwt(claims: Record<string, unknown>, config: GoogleWalletConfig): string {
  const header = base64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const body = base64url(JSON.stringify(claims));
  const signer = createSign("RSA-SHA256");
  signer.update(`${header}.${body}`);
  return `${header}.${body}.${signer.sign(config.privateKey).toString("base64url")}`;
}

let cachedToken: { value: string; expiresAt: number; email: string } | null = null;

async function accessToken(config: GoogleWalletConfig): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  if (cachedToken && cachedToken.email === config.clientEmail && cachedToken.expiresAt - 60 > now) {
    return cachedToken.value;
  }
  const assertion = signJwt(
    { iss: config.clientEmail, scope: SCOPE, aud: TOKEN_URL, iat: now, exp: now + 3600 },
    config,
  );
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`Google OAuth token request failed (${res.status}): ${(await res.text()).slice(0, 300)}`);
  }
  const data = (await res.json()) as { access_token: string; expires_in?: number };
  cachedToken = { value: data.access_token, expiresAt: now + (data.expires_in || 3600), email: config.clientEmail };
  return data.access_token;
}

export class GoogleWalletError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

async function call<T>(method: "GET" | "POST" | "PATCH" | "PUT", path: string, body?: unknown): Promise<T> {
  const config = requireGoogleWalletConfig();
  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${await accessToken(config)}`,
      "Content-Type": "application/json",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });
  if (!res.ok) {
    throw new GoogleWalletError(
      `Google Wallet ${method} ${path.split("/").slice(0, 2).join("/")} failed (${res.status}): ${(await res.text()).slice(0, 500)}`,
      res.status,
    );
  }
  return (await res.json()) as T;
}

type Resource = "loyaltyClass" | "loyaltyObject";

/** Inserts the resource, or patches it when it already exists. */
export async function upsertResource(resource: Resource, data: { id: string } & Record<string, unknown>) {
  try {
    await call("POST", `/${resource}`, data);
  } catch (err) {
    if (!(err instanceof GoogleWalletError) || err.status !== 409) throw err;
    await call("PATCH", `/${resource}/${encodeURIComponent(data.id)}`, data);
  }
}

export async function patchResource(resource: Resource, id: string, data: Record<string, unknown>) {
  await call("PATCH", `/${resource}/${encodeURIComponent(id)}`, data);
}

// Class changes (logo, color, rewards, shop details) apply to every card of
// the shop at once, so a refresh loop only needs to send the class once.
// Remembered per server instance by a hash of what was last sent.
const sentClassHashes = new Map<string, string>();

export async function ensureClass(loyaltyClass: { id: string } & Record<string, unknown>): Promise<void> {
  const hash = createHash("sha256").update(JSON.stringify(loyaltyClass)).digest("hex");
  if (sentClassHashes.get(loyaltyClass.id) === hash) return;
  await upsertResource("loyaltyClass", loyaltyClass);
  sentClassHashes.set(loyaltyClass.id, hash);
}

/**
 * The "Save to Google Wallet" link for an object that already exists. The
 * object is inserted through the REST API first, so the signed token only
 * names its id and stays short enough for a QR code.
 */
export function saveUrlFor(objectId: string): string {
  const config = requireGoogleWalletConfig();
  const token = signJwt(
    {
      iss: config.clientEmail,
      aud: "google",
      typ: "savetowallet",
      iat: Math.floor(Date.now() / 1000),
      origins: [config.appBaseUrl],
      payload: { loyaltyObjects: [{ id: objectId }] },
    },
    config,
  );
  return `https://pay.google.com/gp/v/save/${token}`;
}
