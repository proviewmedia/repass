import { test } from "node:test";
import assert from "node:assert/strict";
import { isLive, trialDays } from "../lib/subscription.ts";

test("a shop is live while paid or in its free month", () => {
  assert.equal(isLive("active"), true);
  assert.equal(isLive("trialing"), true);
  for (const status of ["past_due", "canceled", "incomplete", "unpaid", "", null, undefined]) {
    assert.equal(isLive(status), false, String(status));
  }
});

test("trialDays defaults to 30 and can be turned off", () => {
  const saved = process.env.STRIPE_TRIAL_DAYS;
  try {
    delete process.env.STRIPE_TRIAL_DAYS;
    assert.equal(trialDays(), 30);
    process.env.STRIPE_TRIAL_DAYS = "0";
    assert.equal(trialDays(), 0);
    process.env.STRIPE_TRIAL_DAYS = "14.7";
    assert.equal(trialDays(), 14);
    process.env.STRIPE_TRIAL_DAYS = "nope";
    assert.equal(trialDays(), 0);
  } finally {
    if (saved === undefined) delete process.env.STRIPE_TRIAL_DAYS;
    else process.env.STRIPE_TRIAL_DAYS = saved;
  }
});
