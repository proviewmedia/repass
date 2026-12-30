import { test } from "node:test";
import assert from "node:assert/strict";

process.env.SQUARE_OAUTH_STATE_SECRET = "test-state-secret";

const { optOutPageUrl, signOptOutToken, verifyOptOutToken } = await import("../lib/email-opt-out.ts");
const { signLinkCode, verifyLinkCode } = await import("../lib/crypto.ts");

test("an unsubscribe link names the owner it was made for", () => {
  const token = signOptOutToken("  Owner@Example.com ");
  assert.equal(verifyOptOutToken(token), "owner@example.com");
  assert.ok(optOutPageUrl("https://repassconnect.com", "owner@example.com").startsWith("https://repassconnect.com/unsubscribe?t="));
});

test("an edited or made up link opts nobody out", () => {
  const token = signOptOutToken("owner@example.com");
  const other = Buffer.from("someone@example.com").toString("base64url");
  assert.equal(verifyOptOutToken(`${other}.${token.split(".")[1]}`), null);
  assert.equal(verifyOptOutToken(token.slice(0, -2) + "xx"), null);
  assert.equal(verifyOptOutToken(`${token}.extra`), null);
  assert.equal(verifyOptOutToken(""), null);
  assert.equal(verifyOptOutToken(null), null);
  assert.equal(verifyOptOutToken("preview"), null);
});

test("unsubscribe links and Shopify link codes can't stand in for each other", () => {
  assert.equal(verifyLinkCode(signOptOutToken("owner@example.com")), null);
  assert.equal(verifyOptOutToken(signLinkCode("biz-1")), null);
});
