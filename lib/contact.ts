export const CONTACT_EMAIL = "hello@proviewmedia.co";

/**
 * The postal address printed at the bottom of marketing email. US rules
 * (CAN-SPAM) require one, so while it's empty the one week reminder doesn't
 * send (app/api/cron/unpaid-followup). A PO box or mail service address works.
 */
export const MAILING_ADDRESS = "30 N Gould Street, Suite R, Sheridan, WY 82801";

/** Registers we set up shop by shop, on request, instead of with a button. */
export function setupRequestHref(register = "Shopify, Clover, or Stripe"): string {
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(`Repass Connect setup: ${register}`)}`;
}
