// Server-only configuration for Repass's in-house Google Wallet loyalty
// cards. Every secret is read from env vars at call time; nothing is bundled
// or committed. See docs/google-wallet.md for how each value is produced.

export interface GoogleWalletConfig {
  issuerId: string;
  clientEmail: string;
  privateKey: string;
  /** Absolute base URL of the app, used for image URLs and the save link origin. */
  appBaseUrl: string;
}

// The service account key is the JSON file Google Cloud downloads. Vercel can
// hold it as the raw JSON text or as the base64 of the file; both are read.
function readServiceAccountKey(): { clientEmail: string; privateKey: string } | null {
  const raw = process.env.GOOGLE_WALLET_SERVICE_ACCOUNT_KEY?.trim();
  if (!raw) return null;
  const text = raw.startsWith("{") ? raw : Buffer.from(raw.replace(/\s+/g, ""), "base64").toString("utf8");
  try {
    const parsed = JSON.parse(text) as { client_email?: unknown; private_key?: unknown };
    const clientEmail = typeof parsed.client_email === "string" ? parsed.client_email.trim() : "";
    const privateKey = typeof parsed.private_key === "string" ? parsed.private_key.replace(/\\n/g, "\n") : "";
    if (!clientEmail || !privateKey.includes("PRIVATE KEY")) return null;
    return { clientEmail, privateKey };
  } catch {
    return null;
  }
}

function appBaseUrl(): string {
  const base = process.env.APPLE_PASS_WEB_SERVICE_BASE_URL || process.env.NEXT_PUBLIC_APP_URL || "";
  return base.replace(/\/+$/, "");
}

/** Returns the full config, or null when any required piece is missing. */
export function getGoogleWalletConfig(): GoogleWalletConfig | null {
  const issuerId = process.env.GOOGLE_WALLET_ISSUER_ID?.trim();
  const key = readServiceAccountKey();
  const base = appBaseUrl();

  if (!issuerId || !/^\d+$/.test(issuerId) || !key || !base) {
    const missing = [
      (!issuerId || !/^\d+$/.test(issuerId)) && "GOOGLE_WALLET_ISSUER_ID",
      !key && "GOOGLE_WALLET_SERVICE_ACCOUNT_KEY",
      !base && "NEXT_PUBLIC_APP_URL",
    ].filter(Boolean);
    // Names only, never values. Shows up in the Vercel function logs.
    console.warn(`[google-wallet] not configured, missing or unreadable: ${missing.join(", ")}`);
    return null;
  }

  return { issuerId, clientEmail: key.clientEmail, privateKey: key.privateKey, appBaseUrl: base };
}

export function requireGoogleWalletConfig(): GoogleWalletConfig {
  const config = getGoogleWalletConfig();
  if (!config) {
    throw new Error(
      "Google Wallet is not configured. Set GOOGLE_WALLET_ISSUER_ID, GOOGLE_WALLET_SERVICE_ACCOUNT_KEY and NEXT_PUBLIC_APP_URL.",
    );
  }
  return config;
}

/**
 * Whether new cards for this business should get an in-house Google Wallet
 * card.
 *
 * Off unless GOOGLE_WALLET_ENABLED is "true", so today's behavior (Google
 * cards from WalletWallet) stays exactly as it is. The optional
 * GOOGLE_WALLET_PILOT_BUSINESS_IDS (comma separated business ids) limits it
 * to a few shops while testing. Cards already issued keep whichever provider
 * made them.
 */
export function usesInHouseGooglePasses(businessId: string): boolean {
  if ((process.env.GOOGLE_WALLET_ENABLED || "").trim().toLowerCase() !== "true") return false;
  if (!getGoogleWalletConfig()) {
    console.warn("[google-wallet] GOOGLE_WALLET_ENABLED is true but the Google config is incomplete; using WalletWallet for Google instead");
    return false;
  }

  const pilot = (process.env.GOOGLE_WALLET_PILOT_BUSINESS_IDS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return pilot.length === 0 || pilot.includes(businessId);
}
