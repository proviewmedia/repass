// Sends Wallet's "this pass changed" push through APNs. Apple's pass update
// pushes are signed with the same Pass Type ID certificate and key that sign
// the pass, carry an empty JSON payload, and only work against production
// APNs. The device then calls our web service to fetch the new pass.
// Server-only.

import http2 from "http2";
import type { AppleWalletConfig } from "@/lib/apple-pass/config";

const APNS_HOST = "https://api.push.apple.com";

export interface PushResult {
  pushToken: string;
  status: number;
  reason?: string;
}

/** True when APNs says the token will never work again, so it should be dropped. */
export function isDeadToken(result: PushResult): boolean {
  return result.status === 410 || result.reason === "BadDeviceToken" || result.reason === "Unregistered";
}

export async function sendPassUpdatePushes(
  pushTokens: string[],
  config: AppleWalletConfig,
): Promise<PushResult[]> {
  const tokens = Array.from(new Set(pushTokens.filter(Boolean)));
  if (tokens.length === 0) return [];

  const session = http2.connect(APNS_HOST, {
    cert: config.credentials.signerCert,
    key: config.credentials.signerKey,
    passphrase: config.credentials.signerKeyPassphrase,
  });

  try {
    await new Promise<void>((resolve, reject) => {
      session.once("connect", () => resolve());
      session.once("error", reject);
    });

    return await Promise.all(
      tokens.map(
        (pushToken) =>
          new Promise<PushResult>((resolve) => {
            const req = session.request({
              ":method": "POST",
              ":path": `/3/device/${encodeURIComponent(pushToken)}`,
              "apns-topic": config.passTypeIdentifier,
              "content-type": "application/json",
            });
            let status = 0;
            let body = "";
            req.setEncoding("utf8");
            req.on("response", (headers) => {
              status = Number(headers[":status"]) || 0;
            });
            req.on("data", (chunk) => {
              body += chunk;
            });
            req.on("end", () => {
              let reason: string | undefined;
              try {
                reason = body ? JSON.parse(body).reason : undefined;
              } catch {
                reason = undefined;
              }
              resolve({ pushToken, status, reason });
            });
            req.on("error", (err) => resolve({ pushToken, status: 0, reason: err.message }));
            req.setTimeout(10_000, () => {
              req.close();
              resolve({ pushToken, status: 0, reason: "timeout" });
            });
            req.end("{}");
          }),
      ),
    );
  } finally {
    session.close();
  }
}
