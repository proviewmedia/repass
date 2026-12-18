// What a loyalty card shows, shared by Repass's own Apple card
// (lib/apple-pass) and Google card (lib/google-wallet), plus the display
// helpers the dashboard uses.
//
// Client-safe: SettingsForm.tsx (a "use client" component) imports
// renderNextRewardMessage from here, so this file must never import Node
// builtins (crypto, etc.) or a Supabase client — that pulls a large
// browser polyfill into the client bundle. Server-only helpers that need
// those (e.g. provisionCustomerPass) live in lib/customer-provisioning.ts.

export interface RewardTier {
  pointsCost: number;
  label: string;
}

export type PointsDisplayStyle = "number" | "stamps";

export interface PassBusinessInput {
  name: string;
  programName?: string | null;
  /** Either a known preset name ("dark", "blue", …) or a "#rrggbb" custom hex color — see isCustomHexColor. */
  colorPreset?: string | null;
  logoUrl?: string | null;
  wideLogoUrl?: string | null;
  iconUrl?: string | null;
  thumbnailUrl?: string | null;
  stripUrl?: string | null;
  sharingProhibited?: boolean | null;
  /** Active (non-archived) reward tiers, cheapest first. */
  rewardTiers?: RewardTier[];
  /** "number" (plain points balance) or "stamps" (a filled/empty dot row sized to the next reward). */
  pointsDisplayStyle?: PointsDisplayStyle | null;
  /**
   * Shop details for the back of the in-house Apple card, and one store
   * location for lock screen suggestions. buildPassBody ignores these; the
   * Apple layout reads them.
   */
  cardDetails?: CardDetails | null;
}

export interface CardDetails {
  websiteUrl?: string | null;
  phone?: string | null;
  rewardTerms?: string | null;
  address?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  reviewUrl?: string | null;
}

export function isCustomHexColor(value: string | null | undefined): value is string {
  return typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value);
}

// The cheapest active tier the customer hasn't reached yet — shared by the
// "next reward" message, the stamp-dot display, and the header count so all
// three always agree on which reward a customer is progressing toward.
export function cheapestUnreachedTier(pointsBalance: number, tiers: RewardTier[] | null | undefined): RewardTier | null {
  const unreached = (tiers || [])
    .filter((t) => t.pointsCost > pointsBalance)
    .sort((a, b) => a.pointsCost - b.pointsCost);
  return unreached[0] || null;
}

// "3 more points to a free coffee!" for the cheapest tier not yet reached, or a
// generic nudge once every active tier is already redeemable, or a blank line if
// the business has no active tiers at all.
export function renderNextRewardMessage(pointsBalance: number, tiers: RewardTier[] | null | undefined): string {
  const next = cheapestUnreachedTier(pointsBalance, tiers);

  if (next) {
    const remaining = next.pointsCost - pointsBalance;
    return `${remaining} more point${remaining === 1 ? "" : "s"} to ${next.label}!`;
  }

  if (tiers && tiers.length > 0) return "🎁 You have a reward available!";

  return " ";
}

const MAX_STAMP_DOTS = 20;

// Plain balance ("7") for "number" style. For "stamps", a filled/empty dot row
// sized to the next reward's points cost (e.g. "●●●○○○○○○○" for 3 of 10) — falls
// back to the plain number once there's no reward to size the row against, or
// the reward costs more points than MAX_STAMP_DOTS can render legibly.
export function renderPointsValue(
  pointsBalance: number,
  tiers: RewardTier[] | null | undefined,
  style: PointsDisplayStyle | null | undefined,
): string {
  if (style !== "stamps") return String(pointsBalance);

  const next = cheapestUnreachedTier(pointsBalance, tiers);
  if (!next || next.pointsCost > MAX_STAMP_DOTS) return String(pointsBalance);

  const filled = Math.min(pointsBalance, next.pointsCost);
  return "●".repeat(filled) + "○".repeat(next.pointsCost - filled);
}

// Compact "3/10" form for the header field (the only space still visible when
// a pass is folded in the wallet stack). Plain
// balance for "number" style, or once there's no reward to size it against.
export function renderPointsHeaderValue(
  pointsBalance: number,
  tiers: RewardTier[] | null | undefined,
  style: PointsDisplayStyle | null | undefined,
): string {
  if (style !== "stamps") return String(pointsBalance);

  const next = cheapestUnreachedTier(pointsBalance, tiers);
  if (!next || next.pointsCost > MAX_STAMP_DOTS) return String(pointsBalance);

  return `${Math.min(pointsBalance, next.pointsCost)}/${next.pointsCost}`;
}

// Column list for `.select()` calls against `businesses` wherever a pass needs to be
// built — pair with toPassBusinessInput() so a new branding field only has to be
// threaded through in one place instead of every call site.
export const BUSINESS_BRANDING_COLUMNS =
  "name, program_name, color_preset, logo_url, wide_logo_url, icon_url, thumbnail_url, strip_url, sharing_prohibited, points_display_style, card_website_url, card_phone, card_reward_terms, card_address, card_latitude, card_longitude, review_url";

export interface BusinessBrandingRow {
  name: string;
  program_name?: string | null;
  color_preset?: string | null;
  logo_url?: string | null;
  wide_logo_url?: string | null;
  icon_url?: string | null;
  thumbnail_url?: string | null;
  strip_url?: string | null;
  sharing_prohibited?: boolean | null;
  points_display_style?: string | null;
  card_website_url?: string | null;
  card_phone?: string | null;
  card_reward_terms?: string | null;
  card_address?: string | null;
  card_latitude?: number | null;
  card_longitude?: number | null;
  review_url?: string | null;
}

export function cardDetailsFromRow(row: BusinessBrandingRow): CardDetails {
  return {
    websiteUrl: row.card_website_url,
    phone: row.card_phone,
    rewardTerms: row.card_reward_terms,
    address: row.card_address,
    latitude: row.card_latitude,
    longitude: row.card_longitude,
    reviewUrl: row.review_url,
  };
}

export function toPassBusinessInput(row: BusinessBrandingRow, rewardTiers: RewardTier[] = []): PassBusinessInput {
  return {
    name: row.name,
    programName: row.program_name,
    colorPreset: row.color_preset,
    logoUrl: row.logo_url,
    wideLogoUrl: row.wide_logo_url,
    iconUrl: row.icon_url,
    thumbnailUrl: row.thumbnail_url,
    stripUrl: row.strip_url,
    sharingProhibited: row.sharing_prohibited,
    rewardTiers,
    pointsDisplayStyle: row.points_display_style === "stamps" ? "stamps" : "number",
    cardDetails: cardDetailsFromRow(row),
  };
}

export interface PassCustomerInput {
  id: string;
  pointsBalance: number;
  /**
   * The current value of the seeded "Notifications" backFields anchor.
   * Must be resent unchanged (' ' if no custom banner has been sent yet) to
   * avoid re-firing an old message — only bump it when intentionally pushing
   * a new lock-screen banner. See the "seed-then-bump" pattern in the docs.
   */
  notification: string;
}

// Single source of truth for pass field shape/order. The Apple card keeps
// backFields in this order, and the "Notifications" anchor at index 0 drives
// the reward banner, so the order must never change once cards are issued.
export function buildPassBody(business: PassBusinessInput, customer: PassCustomerInput) {
  const pointsValue = renderPointsValue(customer.pointsBalance, business.rewardTiers, business.pointsDisplayStyle);
  const headerValue = renderPointsHeaderValue(customer.pointsBalance, business.rewardTiers, business.pointsDisplayStyle);

  const body: Record<string, unknown> = {
    barcodeValue: customer.id,
    barcodeFormat: "QR",
    logoText: business.name,
    organizationName: business.name,
    primaryFields: [{ value: business.programName || business.name }],
    // Visible even when the pass is folded/stacked in Wallet — the only real
    // estate that is. A compact "3/10" in Stamps mode still fits this tiny
    // space; a full 20-dot row would not, which is why renderPointsValue's
    // (not this) dot string is reserved for the front-facing field below.
    headerFields: [
      {
        label: "POINTS",
        value: headerValue,
        changeMessage: "You now have %@ points",
      },
    ],
    secondaryFields: [
      {
        label: "POINTS",
        value: pointsValue,
        changeMessage: "You now have %@ points",
      },
      {
        label: "NEXT REWARD",
        value: renderNextRewardMessage(customer.pointsBalance, business.rewardTiers),
      },
    ],
    // Index 0 ("Notifications") is the seed-then-bump anchor for the reward-unlock
    // banner — never move it. New fields must only ever be appended after it.
    backFields: [
      { label: "Notifications", value: customer.notification, changeMessage: "%@" },
      {
        label: "Next reward",
        value: renderNextRewardMessage(customer.pointsBalance, business.rewardTiers),
      },
    ],
  };

  if (isCustomHexColor(business.colorPreset)) {
    body.color = business.colorPreset;
  } else {
    body.colorPreset = business.colorPreset || "dark";
  }

  if (business.logoUrl) {
    body.logoURL = business.logoUrl;
  }
  if (business.wideLogoUrl) {
    body.wideLogoURL = business.wideLogoUrl;
  }
  if (business.iconUrl) {
    body.iconURL = business.iconUrl;
  }
  if (business.thumbnailUrl) {
    body.thumbnailURL = business.thumbnailUrl;
  }
  if (business.stripUrl) {
    body.stripURL = business.stripUrl;
  }
  if (business.sharingProhibited != null) {
    body.sharingProhibited = business.sharingProhibited;
  }

  return body;
}
