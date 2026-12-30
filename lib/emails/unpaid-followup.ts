// The one reminder an owner gets a week after creating an account, if they
// haven't gone live yet. Explains what Repass does and that their regulars
// are ready for it. Sent by app/api/cron/unpaid-followup, once per owner.

import { FONT, INK, MUTED, button, emailShell, escapeHtml, heading, paragraph, section } from "@/lib/emails/shell";
import { MAILING_ADDRESS } from "@/lib/contact";

export const UNPAID_FOLLOWUP_KIND = "unpaid_followup_7d";

export function buildUnpaidFollowupEmail(opts: {
  email: string;
  businessName: string | null;
  baseUrl: string;
  /** The page that opts this owner out (lib/email-opt-out.ts). */
  unsubscribeUrl: string;
  /** Postal address for the footer; defaults to MAILING_ADDRESS. */
  mailingAddress?: string;
}) {
  const address = (opts.mailingAddress ?? MAILING_ADDRESS).trim();
  const shop = opts.businessName ? escapeHtml(opts.businessName) : null;
  const hasShop = !!opts.businessName;
  const ctaUrl = `${opts.baseUrl}${hasShop ? "/dashboard" : "/onboarding"}`;
  const designUrl = `${opts.baseUrl}/dashboard/card-design`;

  const point = (title: string, body: string) =>
    `<p style="margin:0 0 14px;font-family:${FONT};font-size:15px;line-height:22px;color:${MUTED};"><strong style="color:${INK};font-weight:600;">${title}</strong> ${body}</p>`;

  const title = hasShop ? `${shop}'s card is ready when you are` : "Your loyalty card is one step away";
  const intro = hasShop
    ? `A week ago you started setting up Repass Connect for ${shop}. Here's a quick look at what it does once you go live.`
    : "A week ago you created a Repass Connect account. Here's a quick look at what it does, and it only takes a minute to set up your shop.";

  const rows = [
    section(
      `<h1 style="margin:0 0 12px;font-family:${FONT};font-size:26px;line-height:32px;font-weight:700;letter-spacing:-0.02em;color:${INK};">${title}</h1>` +
        paragraph(intro, "margin:0 0 4px;"),
      "32px 32px 20px",
    ),
    section(
      heading("What Repass does") +
        point("A card in their phone.", "Your loyalty card lives in Apple Wallet and Google Wallet. No app to download, no paper card to lose.") +
        point("Points add themselves.", "Connect Square, and every sale with a customer on it earns points on its own.") +
        point("They always know where they stand.", "The card updates on their phone after each visit and tells them when a reward is ready."),
      "4px 32px 8px",
    ),
    section(
      heading("Your customers are ready") +
        paragraph(
          "Your regulars already keep tickets and boarding passes in their phone's Wallet. Your rewards card can sit right next to them, so they never forget it and always know how close they are to the next free one. Every visit before you go live is a reward they don't get to earn.",
          "margin:0 0 24px;",
        ) +
        button(ctaUrl, hasShop ? "Go live, first month free" : "Finish setting up") +
        `<p style="margin:14px 0 0;font-family:${FONT};font-size:13px;line-height:19px;color:${MUTED};text-align:center;">First month free, then from $24.99 a month per location, or $249 a year. Cancel any time.</p>`,
      "8px 32px 28px",
    ),
    hasShop
      ? section(
          `<p style="margin:0;font-family:${FONT};font-size:14px;line-height:21px;color:${MUTED};">Haven't tried it yet? <a href="${escapeHtml(designUrl)}" style="color:#5b5bd6;font-weight:600;text-decoration:none;">Add the test card to your phone</a> from Card design first. It's free and only you get it.</p>`,
          "0 32px 28px",
        )
      : "",
  ].join("\n");

  const subject = hasShop
    ? `Your regulars are ready for ${opts.businessName}'s rewards card`
    : "Your Repass loyalty card is one step away";

  return {
    subject,
    html: emailShell({
      title: subject,
      preheader: hasShop
        ? "Go live and your regulars can add your card to their phone today. First month free."
        : "Set up your shop in a minute and try the card on your phone, free.",
      rows,
      footer:
        `You're getting this because you created a Repass Connect account with ${escapeHtml(opts.email)}. This is the only reminder we'll send.` +
        `<br><a href="${escapeHtml(opts.unsubscribeUrl)}" style="color:${MUTED};text-decoration:underline;">Unsubscribe from Repass emails like this</a>` +
        (address ? `<br>Repass Connect, ${escapeHtml(address)}` : ""),
    }),
    text: [
      hasShop ? `${opts.businessName}'s card is ready when you are` : "Your loyalty card is one step away",
      "",
      hasShop
        ? `A week ago you started setting up Repass Connect for ${opts.businessName}. Here's a quick look at what it does once you go live.`
        : "A week ago you created a Repass Connect account. Here's a quick look at what it does.",
      "",
      "What Repass does",
      "A card in their phone. Your loyalty card lives in Apple Wallet and Google Wallet. No app to download, no paper card to lose.",
      "Points add themselves. Connect Square, and every sale with a customer on it earns points on its own.",
      "They always know where they stand. The card updates on their phone after each visit and tells them when a reward is ready.",
      "",
      "Your customers are ready",
      "Your regulars already keep tickets and boarding passes in their phone's Wallet. Your rewards card can sit right next to them, so they never forget it and always know how close they are to the next free one. Every visit before you go live is a reward they don't get to earn.",
      "",
      `${hasShop ? "Go live, first month free" : "Finish setting up"}: ${ctaUrl}`,
      "First month free, then from $24.99 a month per location, or $249 a year. Cancel any time.",
      "",
      `You're getting this because you created a Repass Connect account with ${opts.email}. This is the only reminder we'll send.`,
      `Unsubscribe from Repass emails like this: ${opts.unsubscribeUrl}`,
      ...(address ? [`Repass Connect, ${address}`] : []),
    ].join("\n"),
  };
}
