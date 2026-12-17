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
// or as the base64 of the whole PEM file.
function readPem(name: string): string | null {
  const raw = process.env[name];
  if (!raw || !raw.trim()) return null;
  const value = raw.trim();
  if (value.startsWith("-----BEGIN")) return value.replace(/\\n/g, "\n");
  const decoded = Buffer.from(value, "base64").toString("utf8").trim();
  return decoded.startsWith("-----BEGIN") ? decoded : null;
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
  if (!getAppleWalletConfig()) return false;

  const pilot = (process.env.APPLE_PASS_PILOT_BUSINESS_IDS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return pilot.length === 0 || pilot.includes(businessId);
}
