export const CONTACT_EMAIL = "hello@proviewmedia.co";

/** Registers we set up shop by shop, on request, instead of with a button. */
export function setupRequestHref(register = "Shopify, Clover, or Stripe"): string {
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(`Repass Connect setup: ${register}`)}`;
}
