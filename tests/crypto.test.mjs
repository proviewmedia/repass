import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";

process.env.POS_TOKEN_ENCRYPTION_KEY = randomBytes(32).toString("base64");
process.env.SQUARE_OAUTH_STATE_SECRET = "test-state-secret";

const { decrypt, encrypt, signLinkCode, signState, verifyLinkCode, verifyState } = await import("../lib/crypto.ts");

test("POS tokens round trip and tampering is caught", () => {
  const sealed = encrypt("sq0atp-example-token");
  assert.notEqual(sealed, "sq0atp-example-token");
  assert.equal(decrypt(sealed), "sq0atp-example-token");

  const [iv, tag, body] = sealed.split(":");
  const flipped = Buffer.from(body, "base64");
  flipped[0] ^= 1;
  assert.throws(() => decrypt([iv, tag, flipped.toString("base64")].join(":")));
  assert.throws(() => decrypt("not-a-payload"));
});

test("OAuth state proves which business started the connect", () => {
  const state = signState("biz-123");
  assert.deepEqual(verifyState(state), { businessId: "biz-123" });
  assert.equal(verifyState(state.slice(0, -2) + "xx"), null);
  assert.equal(verifyState("garbage"), null);
});

test("Shopify link codes expire and can't be swapped for an OAuth state", () => {
  const now = Date.now();
  const code = signLinkCode("biz-9", now);
  assert.deepEqual(verifyLinkCode(code, now + 60_000), { businessId: "biz-9" });
  assert.equal(verifyLinkCode(code, now + 16 * 60 * 1000), null);
  assert.equal(verifyLinkCode(signState("biz-9")), null);
});
