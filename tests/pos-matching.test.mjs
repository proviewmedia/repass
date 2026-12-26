import { test } from "node:test";
import assert from "node:assert/strict";
import { escapeLikePattern, normalizePhone } from "../lib/pos-matching.ts";

// Regression: POS systems report the same phone in different formats, and an
// exact compare silently awarded no points.
test("normalizePhone treats common US formats as the same number", () => {
  const expected = "4015551234";
  for (const value of ["+14015551234", "14015551234", "4015551234", "(401) 555-1234", "401.555.1234"]) {
    assert.equal(normalizePhone(value), expected, value);
  }
});

test("normalizePhone handles empty and short input", () => {
  assert.equal(normalizePhone(null), null);
  assert.equal(normalizePhone(""), null);
  assert.equal(normalizePhone("abc"), null);
  assert.equal(normalizePhone("555-12"), "55512");
});

// Regression: _ is legal in an email and is a wildcard in ilike, which could
// match a different customer.
test("escapeLikePattern makes ilike an exact match", () => {
  assert.equal(escapeLikePattern("jo_smith@example.com"), "jo\\_smith@example.com");
  assert.equal(escapeLikePattern("100%@example.com"), "100\\%@example.com");
  assert.equal(escapeLikePattern("a\\b"), "a\\\\b");
  assert.equal(escapeLikePattern("plain@example.com"), "plain@example.com");
});
