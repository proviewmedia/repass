// Server-only configuration for Repass's in-house Apple Wallet passes.
// Every secret is read from env vars at call time; nothing is bundled or
// committed. See docs/apple-wallet.md for how each value is produced.

export interface AppleSigningCredentials {
  wwdr: string;
  signerCert: string;
  signerKey: string;
  signerKeyPassphrase?: string;
}

export interface AppleWalletConfig {
  passTypeIdentifier: string;
  teamIdentifier: string;
  webServiceURL: string;
  credentials: AppleSigningCredentials;
}

// Vercel env vars handle multi-line PEM text awkwardly, so each certificate
// or key may be given either as raw PEM (with real or "\n" escaped newlines)
// or as the base64 of the whole PEM file. `openssl pkcs12` output starts with
// "Bag Attributes" lines before the PEM block, so the block is picked out of
// the text rather than expected at the very start.
const PEM_BLOCK = /-----BEGIN ([A-Z0-9 ]+)-----[\s\S]+?-----END \1-----/;

function extractPem(text: string): string | null {
  const match = text.replace(/\\n/g, "\n").replace(/\r\n/g, "\n").match(PEM_BLOCK);
  return match ? match[0] : null;
}

function readPem(name: string): string | null {
  const raw = process.env[name];
  if (!raw || !raw.trim()) return null;
  const value = raw.trim();
  if (value.includes("-----BEGIN")) return extractPem(value);
  const decoded = Buffer.from(value.replace(/\s+/g, ""), "base64").toString("utf8");
  return extractPem(decoded);
}

function appBaseUrl(): string {
  const base = process.env.APPLE_PASS_WEB_SERVICE_BASE_URL || process.env.NEXT_PUBLIC_APP_URL || "";
  return base.replace(/\/+$/, "");
}

/** Absolute URL of the page a customer opens to add their card. */
export function hostedPassUrl(serial: string): string {
  return `${appBaseUrl()}/wallet/${encodeURIComponent(serial)}`;
}

/** Returns the full config, or null when any required piece is missing. */
export function getAppleWalletConfig(): AppleWalletConfig | null {
  const passTypeIdentifier = process.env.APPLE_PASS_TYPE_IDENTIFIER?.trim();
  const teamIdentifier = process.env.APPLE_TEAM_IDENTIFIER?.trim();
  const wwdr = readPem("APPLE_WWDR_CERT");
  const signerCert = readPem("APPLE_PASS_CERT");
  const signerKey = readPem("APPLE_PASS_KEY");
  const base = appBaseUrl();

  if (!passTypeIdentifier || !teamIdentifier || !wwdr || !signerCert || !signerKey || !base) {
    const missing = [
      !passTypeIdentifier && "APPLE_PASS_TYPE_IDENTIFIER",
      !teamIdentifier && "APPLE_TEAM_IDENTIFIER",
      !wwdr && "APPLE_WWDR_CERT",
      !signerCert && "APPLE_PASS_CERT",
      !signerKey && "APPLE_PASS_KEY",
      !base && "NEXT_PUBLIC_APP_URL",
    ].filter(Boolean);
    // Names only, never values. Shows up in the Vercel function logs.
    console.warn(`[apple-wallet] not configured, missing or unreadable: ${missing.join(", ")}`);
    return null;
  }

  return {
    passTypeIdentifier,
    teamIdentifier,
    webServiceURL: `${base}/api/wallet/apple`,
    credentials: {
      wwdr,
      signerCert,
      signerKey,
      signerKeyPassphrase: process.env.APPLE_PASS_KEY_PASSPHRASE || undefined,
    },
  };
}

export function requireAppleWalletConfig(): AppleWalletConfig {
  const config = getAppleWalletConfig();
  if (!config) {
    throw new Error(
      "Apple Wallet is not configured. Set APPLE_PASS_TYPE_IDENTIFIER, APPLE_TEAM_IDENTIFIER, APPLE_WWDR_CERT, APPLE_PASS_CERT, APPLE_PASS_KEY and NEXT_PUBLIC_APP_URL.",
    );
  }
  return config;
}

/**
 * Whether new passes for this business should be issued in house.
 *
 * WALLET_PASS_PROVIDER defaults to "walletwallet", which keeps today's
 * behavior exactly. Set it to "apple" to issue Apple passes in house. The
 * optional APPLE_PASS_PILOT_BUSINESS_IDS (comma separated business ids)
 * limits that to a few shops while testing. Passes already issued keep
 * whichever provider made them.
 */
export function usesInHouseApplePasses(businessId: string): boolean {
  if ((process.env.WALLET_PASS_PROVIDER || "walletwallet").trim().toLowerCase() !== "apple") return false;
  if (!getAppleWalletConfig()) {
    console.warn("[apple-wallet] WALLET_PASS_PROVIDER is apple but the Apple config is incomplete; issuing a WalletWallet card instead");
    return false;
  }

  const pilot = (process.env.APPLE_PASS_PILOT_BUSINESS_IDS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return pilot.length === 0 || pilot.includes(businessId);
}
