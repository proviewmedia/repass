// A shop's own Stripe account, linked through our Stripe App so a completed
// payment can award a loyalty point. Distinct from lib/stripe.ts, which is
// Repass Connect's own account billing shops their subscription.
//
// Why an app: Stripe only lets apps have read-only access to someone else's
// account. Connect OAuth now demands read_write, which would let us move a
// shop's money (docs.stripe.com/connect/oauth-reference, `scope`).
//
// The app uses Stripe's "platform" access type: the owner installs it from our
// install link, Stripe sends them back with their account id and a signature,
// and we then call the API with our own key plus a Stripe-Account header. No
// per-shop tokens exist, so pos_connections rows for Stripe carry null in all
// three token columns. Setup steps: docs/stripe.md.

import Stripe from "stripe";
import { getStripe } from "@/lib/stripe";

let appClient: Stripe | null = null;

// Stripe allows one published app per account, so the app may live in a
// different account from our billing. If so, that account's key goes in
// STRIPE_APP_SECRET_KEY; otherwise the billing key is the right one.
export function getAppStripe(): Stripe {
  const key = process.env.STRIPE_APP_SECRET_KEY;
  if (!key) return getStripe();
  if (!appClient) appClient = new Stripe(key);
  return appClient;
}

/** False until every setting the connection needs exists, so we never offer a button that can't work. */
export function isStripeAppConfigured(): boolean {
  return Boolean(
    process.env.STRIPE_APP_INSTALL_URL &&
      process.env.STRIPE_APP_SIGNING_SECRET &&
      process.env.STRIPE_CONNECT_WEBHOOK_SECRET,
  );
}

/** Whether our key is a live one. Test installs and test payments must not count when it is. */
export function isLiveMode(): boolean {
  return /^(sk|rk)_live_/.test(process.env.STRIPE_APP_SECRET_KEY || process.env.STRIPE_SECRET_KEY || "");
}

// STRIPE_APP_INSTALL_URL is the link copied from the app's page in Stripe
// (the external test link while testing, the public one once approved). The
// origin comes from the caller so an unset NEXT_PUBLIC_APP_URL can't produce a
// relative redirect_uri.
export function buildInstallUrl(state: string, origin: string): string {
  const url = new URL(process.env.STRIPE_APP_INSTALL_URL!);
  url.searchParams.set("redirect_uri", `${origin}/api/stripe-connect/callback`);
  url.searchParams.set("state", state);
  return url.toString();
}

/**
 * Checks that Stripe itself sent this account id back, so nobody can link a
 * Stripe account they don't control by editing the return address. The field
 * order is part of what Stripe signs.
 */
export function verifyInstallSignature(params: {
  state: string;
  userId: string;
  accountId: string;
  signature: string;
}): boolean {
  const payload = JSON.stringify({ state: params.state, user_id: params.userId, account_id: params.accountId });
  try {
    return getAppStripe().webhooks.signature!.verifyHeader(
      payload,
      params.signature,
      process.env.STRIPE_APP_SIGNING_SECRET!,
      300,
    );
  } catch {
    return false;
  }
}

// Stripe stores a single `name`; Repass Connect stores first/last separately.
function splitName(name: string | null): { firstName: string | null; lastName: string | null } {
  const trimmed = (name || "").trim();
  if (!trimmed) return { firstName: null, lastName: null };
  const parts = trimmed.split(/\s+/);
  if (parts.length === 1) return { firstName: parts[0], lastName: null };
  return { firstName: parts.slice(0, -1).join(" "), lastName: parts[parts.length - 1] };
}

export interface StripeConnectCustomer {
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  phone: string | null;
}

// Every customer in the connected account's directory, for the one-click
// import — same shape listCustomers returns in lib/square.ts and lib/clover.ts.
export async function listCustomers(accountId: string): Promise<StripeConnectCustomer[]> {
  const out: StripeConnectCustomer[] = [];

  for await (const customer of getAppStripe().customers.list({ limit: 100 }, { stripeAccount: accountId })) {
    const { firstName, lastName } = splitName(customer.name ?? null);
    out.push({ firstName, lastName, email: customer.email ?? null, phone: customer.phone ?? null });
  }

  return out;
}

export interface StripeConnectContact {
  email: string | null;
  phone: string | null;
}

// Resolves who paid, so the webhook can match them to an enrolled customer.
// Which field is actually populated depends on how the merchant collects
// payment (Checkout, Payment Links, Terminal, a custom form), so this reads
// the three plausible sources in order rather than assuming one — worth
// confirming against a real test payment once a live account is connected.
export async function fetchPaymentContact(
  accountId: string,
  paymentIntentId: string,
): Promise<StripeConnectContact> {
  const intent = await getAppStripe().paymentIntents.retrieve(
    paymentIntentId,
    { expand: ["latest_charge", "customer"] },
    { stripeAccount: accountId },
  );

  const charge = intent.latest_charge as Stripe.Charge | null;
  const customer = intent.customer as Stripe.Customer | Stripe.DeletedCustomer | null;
  const liveCustomer = customer && !customer.deleted ? (customer as Stripe.Customer) : null;

  return {
    email: intent.receipt_email || charge?.billing_details?.email || liveCustomer?.email || null,
    phone: charge?.billing_details?.phone || liveCustomer?.phone || null,
  };
}
