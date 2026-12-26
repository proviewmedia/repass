import { test } from "node:test";
import assert from "node:assert/strict";
import { safeRedirectPath } from "../lib/safe-redirect.ts";

test("keeps paths on this site", () => {
  assert.equal(safeRedirectPath("/dashboard/customers"), "/dashboard/customers");
  assert.equal(safeRedirectPath("  /pricing  "), "/pricing");
});

// Regression: an open redirect after login would let a link bounce owners to
// another site that looks like Repass.
test("refuses other sites and odd values", () => {
  assert.equal(safeRedirectPath("https://evil.example"), "/dashboard");
  assert.equal(safeRedirectPath("//evil.example"), "/dashboard");
  assert.equal(safeRedirectPath("/\\evil.example"), "/dashboard");
  assert.equal(safeRedirectPath(""), "/dashboard");
  assert.equal(safeRedirectPath(undefined), "/dashboard");
  assert.equal(safeRedirectPath(42, "/login"), "/login");
});
