// The email a customer gets after joining a shop's rewards (and again when a
// shop resends their card link): the shop's logo, a picture of their card,
// a button to add it to their phone's wallet, a short how it works, the
// rewards and the shop's details. Server only.

import { createHash } from "crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { BUSINESS_BRANDING_COLUMNS, isCustomHexColor, toPassBusinessInput, type BusinessBrandingRow } from "@/lib/wallet";
import { fetchActiveRewardTiers } from "@/lib/reward-tiers";
import { appleCardLayout, type AppleCardLayout } from "@/lib/apple-pass/layout";
import { passColors } from "@/lib/apple-pass/look";
import {
  BORDER,
  FONT,
  INK,
  MUTED,
  appBaseUrl,
  button,
  divider,
  emailShell,
  escapeHtml,
  heading,
  paragraph,
  section,
} from "@/lib/emails/shell";

export interface CustomerCardEmailInput {
  businessId: string;
  firstName?: string | null;
  balance: number;
  shareUrl: string;
  layout: AppleCardLayout;
  /** The card color, used for the main button so the email feels like the shop's. */
  buttonColors: { background: string; text: string };
  /** Changes when the card's look changes, so email apps fetch a fresh picture. */
  version: string;
}

export async function loadCustomerCardEmail(opts: {
  businessId: string;
  shareUrl: string;
  firstName?: string | null;
  balance?: number;
}): Promise<CustomerCardEmailInput> {
  const supabase = createAdminClient();
  const { data: row, error } = await supabase
    .from("businesses")
    .select(BUSINESS_BRANDING_COLUMNS)
    .eq("id", opts.businessId)
    .single<BusinessBrandingRow>();
  if (error || !row) throw new Error(`Could not load business ${opts.businessId} for the card email`);
  const tiers = await fetchActiveRewardTiers(supabase, opts.businessId);
  const balance = Math.max(0, Math.floor(opts.balance || 0));
  const layout = appleCardLayout(toPassBusinessInput(row, tiers), { id: "email", pointsBalance: balance, notification: " " });
  const colors = passColors(
    isCustomHexColor(row.color_preset) ? { color: row.color_preset } : { colorPreset: row.color_preset || "dark" },
  );
  const version = createHash("sha256").update(JSON.stringify([row, tiers])).digest("hex").slice(0, 10);
  return {
    businessId: opts.businessId,
    firstName: opts.firstName,
    balance,
    shareUrl: opts.shareUrl,
    layout,
    buttonColors: { background: colors.backgroundColor, text: colors.foregroundColor },
    version,
  };
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

function step(number: number, title: string, body: string) {
  return `<tr>
<td valign="top" width="40" style="padding:0 0 18px;">
<div style="width:28px;height:28px;border-radius:14px;background:${INK};color:#ffffff;font-family:${FONT};font-size:14px;font-weight:600;line-height:28px;text-align:center;">${number}</div>
</td>
<td valign="top" style="padding:3px 0 18px;font-family:${FONT};">
<div style="font-size:16px;font-weight:600;line-height:22px;color:${INK};">${escapeHtml(title)}</div>
<div style="font-size:15px;line-height:22px;color:${MUTED};margin-top:2px;">${escapeHtml(body)}</div>
</td>
</tr>`;
}

export function buildCustomerCardEmail(input: CustomerCardEmailInput) {
  const { layout } = input;
  const base = appBaseUrl();
  const shop = layout.businessName;
  const program = layout.programName;
  const unit = layout.style === "stamps" ? "stamp" : "point";
  const greeting = input.firstName ? `Welcome, ${input.firstName}!` : "Welcome!";
  const first = layout.rewards[0];

  const logo = `${base}/api/wallet/google/image/${input.businessId}/logo?v=${input.version}`;
  const card = `${base}/api/email/card/${input.businessId}?b=${input.balance}&v=${input.version}`;

  const rewardRows = layout.rewards
    .map(
      (r) => `<tr>
<td style="padding:10px 0;border-bottom:1px solid ${BORDER};font-family:${FONT};font-size:15px;color:${INK};">${escapeHtml(r.label)}</td>
<td align="right" style="padding:10px 0;border-bottom:1px solid ${BORDER};font-family:${FONT};font-size:15px;color:${MUTED};white-space:nowrap;">${escapeHtml(plural(r.pointsCost, unit))}</td>
</tr>`,
    )
    .join("");

  const details = [
    layout.address ? escapeHtml(layout.address) : null,
    layout.phone ? `<a href="tel:${escapeHtml(layout.phone.replace(/[^0-9+]/g, ""))}" style="color:${INK};">${escapeHtml(layout.phone)}</a>` : null,
    layout.websiteUrl
      ? `<a href="${escapeHtml(layout.websiteUrl)}" target="_blank" style="color:${INK};">${escapeHtml(layout.websiteUrl.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, ""))}</a>`
      : null,
  ].filter(Boolean);

  const rows = [
    section(
      `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td valign="middle" style="padding-right:14px;"><img src="${logo}" width="52" height="52" alt="${escapeHtml(shop)}" style="display:block;border:0;border-radius:26px;"></td>
<td valign="middle" style="font-family:${FONT};"><div style="font-size:17px;font-weight:600;color:${INK};">${escapeHtml(shop)}</div>
<div style="font-size:14px;color:${MUTED};margin-top:2px;">${escapeHtml(program === shop ? "Rewards card" : program)}</div></td>
</tr></table>`,
      "28px 32px 8px",
    ),
    section(
      `<h1 style="margin:0 0 12px;font-family:${FONT};font-size:26px;line-height:32px;font-weight:700;letter-spacing:-0.02em;color:${INK};">${escapeHtml(greeting)}</h1>` +
        paragraph(
          `Your ${escapeHtml(shop)} rewards card is ready. It lives in your phone's wallet, right next to your other cards, so there's no app to download and nothing to carry.`,
          "margin:0;color:#33333d;",
        ),
      "16px 32px 24px",
    ),
    section(
      `<div style="text-align:center;"><img src="${card}" width="340" alt="Your ${escapeHtml(shop)} card" style="display:inline-block;width:100%;max-width:340px;height:auto;border:0;border-radius:16px;"></div>`,
      "0 32px 28px",
    ),
    section(
      button(input.shareUrl, "Add to my phone's wallet", input.buttonColors) +
        `<p style="margin:14px 0 0;font-family:${FONT};font-size:13px;line-height:19px;color:${MUTED};text-align:center;">Open this email on your phone. Works with Apple Wallet on iPhone and Google Wallet on Android.</p>`,
      "0 32px 32px",
    ),
    divider(),
    section(
      heading("How it works") +
        `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
${step(1, "Add the card", "Tap the button above once. The card stays in your wallet.")}
${step(2, `Earn ${unit}s`, `Show your card when you visit ${shop} and earn a ${unit} each visit. Your card updates on its own.`)}
${step(
  3,
  "Get your reward",
  first
    ? `At ${plural(first.pointsCost, unit)} you can claim ${first.label}. Just ask at the counter.`
    : "When you reach a reward, your card lets you know. Just ask at the counter.",
)}
</table>`,
      "28px 32px 10px",
    ),
    ...(rewardRows
      ? [divider(), section(heading("Rewards") + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${rewardRows}</table>`, "28px 32px")]
      : []),
    ...(layout.rewardTerms
      ? [section(`<p style="margin:0;font-family:${FONT};font-size:13px;line-height:19px;color:${MUTED};">${escapeHtml(layout.rewardTerms)}</p>`, "0 32px 28px")]
      : []),
    ...(details.length
      ? [
          divider(),
          section(
            heading(`Visit ${shop}`) +
              `<p style="margin:0;font-family:${FONT};font-size:15px;line-height:24px;color:${INK};">${details.join("<br>")}</p>`,
            "28px 32px",
          ),
        ]
      : []),
  ].join("\n");

  const html = emailShell({
    title: `Your ${shop} rewards card`,
    preheader: `Add your ${shop} card to your phone's wallet and start earning ${unit}s.`,
    rows,
    footer: `You're getting this because you joined ${escapeHtml(shop)}'s rewards.<br>Sent by <a href="${base}" target="_blank" style="color:${MUTED};">Repass Connect</a> for ${escapeHtml(shop)}.`,
  });

  const text = [
    greeting,
    "",
    `Your ${shop} rewards card is ready. Add it to your phone's wallet (Apple Wallet or Google Wallet):`,
    input.shareUrl,
    "",
    "How it works",
    "1. Add the card. It stays in your wallet.",
    `2. Show your card when you visit ${shop} and earn a ${unit} each visit.`,
    first ? `3. At ${plural(first.pointsCost, unit)} you can claim ${first.label}. Just ask at the counter.` : "3. When you reach a reward, just ask at the counter.",
    ...(layout.rewards.length ? ["", "Rewards", ...layout.rewards.map((r) => `${r.label}: ${plural(r.pointsCost, unit)}`)] : []),
    ...(layout.rewardTerms ? ["", layout.rewardTerms] : []),
    ...(layout.address || layout.phone || layout.websiteUrl
      ? ["", `Visit ${shop}`, ...[layout.address, layout.phone, layout.websiteUrl].filter((v): v is string => Boolean(v))]
      : []),
    "",
    `You're getting this because you joined ${shop}'s rewards. Sent by Repass Connect for ${shop}.`,
  ].join("\n");

  return { subject: `Your ${shop} rewards card is ready`, html, text };
}
