// A shop is live while its subscription is paid up or in its free first
// month. Stripe reports the free month as "trialing", so every place that
// opens the join page, check in, or customer actions checks this instead of
// comparing to "active" directly.
export function isLive(status: string | null | undefined): boolean {
  return status === "active" || status === "trialing";
}

/** Length of the free first month, in days. Set STRIPE_TRIAL_DAYS=0 to turn it off. */
export function trialDays(): number {
  const raw = process.env.STRIPE_TRIAL_DAYS;
  const n = raw === undefined || raw === "" ? 30 : Number(raw);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

export const PRICE_LABEL = "$24.99/mo";

// Clover keeps 30% of what its App Market charges, so the price there is higher
// to leave the same $24.99 or so. Must match the tier set in Clover's dashboard.
export const CLOVER_PRICE = "$35.99";
