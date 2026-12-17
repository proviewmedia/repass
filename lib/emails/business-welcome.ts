// The email a shop owner gets once their subscription is active.

import { FONT, MUTED, button, emailShell, escapeHtml, heading, paragraph, section } from "@/lib/emails/shell";

export function buildBusinessWelcomeEmail(opts: { businessName: string; dashboardUrl: string }) {
  const shop = escapeHtml(opts.businessName);
  const step = (n: number, text: string) =>
    `<p style="margin:0 0 10px;font-family:${FONT};font-size:15px;line-height:22px;color:${MUTED};"><strong style="color:#0a0a0f;">${n}.</strong> ${text}</p>`;
  const rows = [
    section(
      `<h1 style="margin:0 0 12px;font-family:${FONT};font-size:26px;line-height:32px;font-weight:700;letter-spacing:-0.02em;color:#0a0a0f;">${shop} is live</h1>` +
        paragraph(`Your Repass Connect subscription is active, so customers can now join and get real cards.`, "margin:0 0 24px;") +
        button(opts.dashboardUrl, "Open your dashboard"),
      "32px 32px 28px",
    ),
    section(
      heading("Next steps") +
        step(1, "Print your QR code from the dashboard and put it by the counter.") +
        step(2, "Share your join link on social and with your regulars.") +
        step(3, "Add points from the dashboard when customers visit."),
      "0 32px 24px",
    ),
  ].join("\n");
  return {
    subject: `${opts.businessName} is live on Repass Connect`,
    html: emailShell({
      title: "Welcome to Repass Connect",
      preheader: `Your Repass Connect subscription for ${opts.businessName} is active.`,
      rows,
      footer: `You're getting this because you signed up ${shop} for Repass Connect.`,
    }),
    text: [
      `${opts.businessName} is live`,
      "",
      "Your Repass Connect subscription is active, so customers can now join and get real cards.",
      `Open your dashboard: ${opts.dashboardUrl}`,
      "",
      "Next steps",
      "1. Print your QR code from the dashboard and put it by the counter.",
      "2. Share your join link on social and with your regulars.",
      "3. Add points from the dashboard when customers visit.",
    ].join("\n"),
  };
}
