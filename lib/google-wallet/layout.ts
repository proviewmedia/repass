// The Google Wallet loyalty card, built from the same facts as the in-house
// Apple card (lib/apple-pass/layout.ts): shop branding and details live on
// the loyalty class (one per shop, shared by every customer's card), and the
// customer's balance, next reward and stamps live on their loyalty object.

import { createHash } from "crypto";
import { isCustomHexColor, type PassBusinessInput, type PassCustomerInput } from "@/lib/wallet";
import { passColors } from "@/lib/apple-pass/look";
import { appleCardLayout } from "@/lib/apple-pass/layout";
import { googleCardFields, googleCardTitle } from "@/lib/google-wallet/fields";
import type { GoogleWalletConfig } from "@/lib/google-wallet/config";

// Google ids are "<issuer id>.<suffix>", where the suffix may use letters,
// digits, ".", "_" and "-". Business and customer ids are UUIDs, which fit.
export const classIdFor = (config: GoogleWalletConfig, businessId: string) =>
  `${config.issuerId}.repass_shop_${businessId}`;
export const objectIdFor = (config: GoogleWalletConfig, customerId: string) =>
  `${config.issuerId}.repass_card_${customerId}`;
export const previewObjectIdFor = (config: GoogleWalletConfig, businessId: string) =>
  `${config.issuerId}.repass_preview_${businessId}`;

const shortHash = (value: unknown) =>
  createHash("sha256").update(JSON.stringify(value)).digest("hex").slice(0, 12);

const localized = (value: string) => ({ defaultValue: { language: "en-US", value } });

function image(uri: string, description: string) {
  return { sourceUri: { uri }, contentDescription: localized(description) };
}

export function cardHexColor(business: PassBusinessInput): string {
  const [r, g, b] = passColors({
    color: isCustomHexColor(business.colorPreset) ? business.colorPreset : undefined,
    colorPreset: business.colorPreset || undefined,
  }).background;
  return `#${[r, g, b].map((c) => c.toString(16).padStart(2, "0")).join("")}`;
}

// Images go through Repass's own image route, which converts uploads (PNG,
// JPEG, WebP or SVG) to PNG at Google's sizes and draws stamp circles. The
// "v" parameter changes whenever the source changes, because Google caches
// images by URL.
function imageUrl(
  config: GoogleWalletConfig,
  businessId: string,
  kind: "logo" | "hero" | "wide" | "stamps",
  version: unknown,
  extra: Record<string, string> = {},
): string {
  const params = new URLSearchParams({ ...extra, v: shortHash(version) });
  return `${config.appBaseUrl}/api/wallet/google/image/${encodeURIComponent(businessId)}/${kind}?${params}`;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

function telUri(phone: string): string | null {
  const digits = phone.replace(/[^\d+]/g, "");
  return digits.length >= 7 ? `tel:${digits}` : null;
}

/**
 * The rows under the title, laid out like the Apple card: the balance (or
 * stamp count) beside what's left, then the next reward on its own row so a
 * long reward name has room. Google hides an empty item or row.
 */
const textModule = (id: string) => ({ firstValue: { fields: [{ fieldPath: `object.textModulesData['${id}']` }] } });
const CARD_ROWS = [
  { twoItems: { startItem: textModule("balance"), endItem: textModule("to_go") } },
  { oneItem: { item: textModule("next_reward") } },
];

/** The shop's loyalty class: branding, rewards list and shop details. */
export function buildLoyaltyClass(config: GoogleWalletConfig, businessId: string, business: PassBusinessInput) {
  const layout = appleCardLayout(business, { id: "class", pointsBalance: 0, notification: " " });
  const unit = layout.style === "stamps" ? "stamp" : "point";
  const color = cardHexColor(business);
  const logoSource = business.logoUrl || business.iconUrl || business.thumbnailUrl || null;

  const textModulesData: { id: string; header: string; body: string }[] = [];
  if (layout.rewards.length > 0) {
    textModulesData.push({
      id: "rewards",
      header: "Rewards",
      body: layout.rewards.map((r) => `${r.label}: ${plural(r.pointsCost, unit)}`).join("\n"),
    });
  }
  if (layout.rewardTerms) textModulesData.push({ id: "terms", header: "Terms", body: layout.rewardTerms });
  if (layout.address) textModulesData.push({ id: "address", header: "Address", body: layout.address });

  const links: { id: string; uri: string; description: string }[] = [];
  if (layout.websiteUrl) links.push({ id: "website", uri: layout.websiteUrl, description: "Website" });
  const tel = layout.phone ? telUri(layout.phone) : null;
  if (tel) links.push({ id: "phone", uri: tel, description: `Call ${layout.phone}` });
  if (layout.reviewUrl) links.push({ id: "review", uri: layout.reviewUrl, description: "Leave us a review" });

  return {
    id: classIdFor(config, businessId),
    issuerName: layout.businessName.slice(0, 60),
    programName: googleCardTitle(layout).slice(0, 60),
    programLogo: image(
      imageUrl(config, businessId, "logo", [logoSource, color, layout.businessName]),
      `${layout.businessName} logo`,
    ),
    ...(business.wideLogoUrl
      ? { wideProgramLogo: image(imageUrl(config, businessId, "wide", [business.wideLogoUrl]), `${layout.businessName} logo`) }
      : {}),
    ...(business.stripUrl
      ? { heroImage: image(imageUrl(config, businessId, "hero", [business.stripUrl]), layout.programName) }
      : {}),
    hexBackgroundColor: color,
    classTemplateInfo: { cardTemplateOverride: { cardRowTemplateInfos: CARD_ROWS } },
    countryCode: "US",
    reviewStatus: "UNDER_REVIEW",
    multipleDevicesAndHoldersAllowedStatus: business.sharingProhibited ? "ONE_USER_ALL_DEVICES" : "MULTIPLE_HOLDERS",
    ...(layout.websiteUrl ? { homepageUri: { uri: layout.websiteUrl, description: "Website" } } : {}),
    ...(textModulesData.length ? { textModulesData } : {}),
    ...(links.length ? { linksModuleData: { uris: links } } : {}),
    ...(layout.location ? { merchantLocations: [layout.location] } : {}),
  };
}

/**
 * The customer's loyalty object: their balance (or stamp count), the next
 * reward line, the QR code staff scan (the customer id, same as the Apple
 * and WalletWallet cards), and the latest message from the shop.
 */
export function buildLoyaltyObject(
  config: GoogleWalletConfig,
  businessId: string,
  business: PassBusinessInput,
  customer: PassCustomerInput,
  options: { objectId?: string } = {},
) {
  const layout = appleCardLayout(business, customer);
  const color = cardHexColor(business);
  const notification = (customer.notification || "").trim();
  const fields = googleCardFields(layout);

  return {
    id: options.objectId || objectIdFor(config, customer.id),
    classId: classIdFor(config, businessId),
    state: "ACTIVE",
    loyaltyPoints: layout.stamps
      ? { label: fields.points.label, balance: { string: fields.points.value } }
      : { label: fields.points.label, balance: { int: layout.balance } },
    // alternateText replaces the long customer id Google would print under the code.
    barcode: { type: "QR_CODE", value: customer.id, alternateText: "Scan at the counter" },
    // The card rows above read these by id. Always all three, so a patch
    // replaces them when the customer reaches a reward.
    textModulesData: [
      { id: "balance", header: fields.points.label, body: fields.points.value },
      { id: "to_go", header: fields.secondary.label, body: fields.secondary.value },
      { id: "next_reward", header: fields.reward.header, body: fields.reward.body },
    ],
    // Stamp circles are drawn into a per-card hero image, like the Apple strip.
    ...(layout.stamps
      ? {
          heroImage: image(
            imageUrl(config, businessId, "stamps", [business.stripUrl, color], {
              f: String(layout.stamps.filled),
              t: String(layout.stamps.total),
            }),
            `${layout.stamps.filled} of ${layout.stamps.total} stamps`,
          ),
        }
      : {}),
    // A new message id makes Google show the shop's latest message as a
    // notification; resending the same one does not notify again.
    messages: notification
      ? [
          {
            id: `msg_${shortHash(notification)}`,
            header: layout.programName.slice(0, 60),
            body: notification,
            messageType: "TEXT_AND_NOTIFY",
          },
        ]
      : [],
  };
}
