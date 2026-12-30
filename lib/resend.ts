import { Resend } from "resend";
import { buildCustomerCardEmail, loadCustomerCardEmail } from "@/lib/emails/customer-card";
import { buildBusinessWelcomeEmail } from "@/lib/emails/business-welcome";
import { CONTACT_EMAIL } from "@/lib/contact";
import { buildUnpaidFollowupEmail } from "@/lib/emails/unpaid-followup";
import { optOutOneClickUrl, optOutPageUrl } from "@/lib/email-opt-out";

let cached: Resend | null = null;

// Lazily constructed so importing this module doesn't require
// RESEND_API_KEY at build time — only when an email actually sends.
function getResend(): Resend {
  if (!cached) {
    cached = new Resend(process.env.RESEND_API_KEY!);
  }
  return cached;
}

// resend.dev's shared sending address works without domain verification but
// is sandboxed to the account owner's own inbox — set RESEND_FROM_EMAIL to a
// verified domain address before relying on this for real customers.
const FROM_EMAIL = process.env.RESEND_FROM_EMAIL || "Repass Connect <onboarding@resend.dev>";

// The Resend SDK does NOT throw on API errors: send() resolves to
// { data, error } and leaves it to the caller to check (see
// node_modules/resend/dist/index.d.mts, `type Response<T>`). Awaiting it
// without inspecting the result swallows every failure there is — invalid
// API key, unverified sending domain, a sandboxed from-address, rate limits.
// Callers then report success to the user and no email exists. Converting
// the error into a throw is what makes those failures visible to the
// try/catch and logging the callers already have.
async function send(payload: { to: string; subject: string; html: string; text?: string; headers?: Record<string, string> }) {
  const { error } = await getResend().emails.send({ from: FROM_EMAIL, ...payload });
  if (error) {
    throw new Error(`Resend rejected the email: ${error.name}: ${error.message}`);
  }
}

export async function sendBusinessWelcomeEmail(to: string, businessName: string, dashboardUrl: string) {
  await send({ to, ...buildBusinessWelcomeEmail({ businessName, dashboardUrl }) });
}

/**
 * The customer's card email: the shop's logo, a picture of their card, the
 * add to wallet button, how it works and the rewards (lib/emails/customer-card.ts).
 */
export async function sendWalletLinkEmail(
  to: string,
  card: { businessId: string; shareUrl: string; firstName?: string | null; balance?: number },
) {
  const email = buildCustomerCardEmail(await loadCustomerCardEmail(card));
  await send({ to, ...email });
}

/** The one week reminder for owners who signed up but haven't gone live (lib/emails/unpaid-followup.ts). */
export async function sendUnpaidFollowupEmail(to: string, opts: { businessName: string | null; baseUrl: string }) {
  // List-Unsubscribe lets Gmail and Apple Mail show their own unsubscribe
  // button, which posts straight to /api/unsubscribe (RFC 8058).
  await send({
    to,
    ...buildUnpaidFollowupEmail({ email: to, ...opts, unsubscribeUrl: optOutPageUrl(opts.baseUrl, to) }),
    headers: {
      "List-Unsubscribe": `<${optOutOneClickUrl(opts.baseUrl, to)}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    },
  });
}

/** Tells us a shopper asked a Shopify store for their data. We have 30 days to answer the store. */
export async function sendPrivacyRequestEmail(shop: string, shopifyCustomerId: string) {
  const text =
    `A customer of ${shop} asked for the data the store holds about them.\n\n` +
    `Shopify customer id: ${shopifyCustomerId}\n\n` +
    `Look them up in that store's loyalty program and send the store what we hold within 30 days.`;
  await send({
    to: CONTACT_EMAIL,
    subject: `Shopify data request: ${shop}`,
    text,
    html: `<p>${text.replace(/\n\n/g, "</p><p>")}</p>`,
  });
}
