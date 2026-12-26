import { test } from "node:test";
import assert from "node:assert/strict";
import { clientIp, rateLimit, resetRateLimits } from "../lib/rate-limit.ts";

test("allows up to the limit, then blocks until the window ends", () => {
  resetRateLimits();
  const start = 1_000_000;
  for (let i = 0; i < 3; i++) assert.equal(rateLimit("k", 3, 60_000, start).ok, true);
  const blocked = rateLimit("k", 3, 60_000, start + 1_000);
  assert.equal(blocked.ok, false);
  assert.equal(blocked.retryAfterMs, 59_000);
  assert.equal(rateLimit("k", 3, 60_000, start + 60_000).ok, true);
});

test("keys are counted separately", () => {
  resetRateLimits();
  assert.equal(rateLimit("a", 1, 60_000, 0).ok, true);
  assert.equal(rateLimit("a", 1, 60_000, 1).ok, false);
  assert.equal(rateLimit("b", 1, 60_000, 1).ok, true);
});

test("clientIp reads the first forwarded address", () => {
  const h = (values) => ({ get: (name) => values[name] ?? null });
  assert.equal(clientIp(h({ "x-forwarded-for": "203.0.113.5, 10.0.0.1" })), "203.0.113.5");
  assert.equal(clientIp(h({ "x-real-ip": "198.51.100.7" })), "198.51.100.7");
  assert.equal(clientIp(h({})), "unknown");
  // Vercel's own header wins over a forwarded list a visitor could pad.
  assert.equal(clientIp(h({ "x-real-ip": "198.51.100.7", "x-forwarded-for": "1.2.3.4" })), "198.51.100.7");
});
