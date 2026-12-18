// Made up shops for the marketing page. Each one runs through the same layout
// code the real Apple and Google cards are built from (appleCardLayout,
// appleLayoutFields, passColors, stampSvg), so the examples on the site look
// exactly like what a shop's customers get. The names are invented on purpose.

import QRCode from "qrcode";
import { appleCardLayout, appleLayoutFields } from "@/lib/apple-pass/layout";
import { passColors } from "@/lib/apple-pass/look";
import type { PointsDisplayStyle, RewardTier } from "@/lib/wallet";

/** Glyphs drawn on a 24 by 24 grid, stroked in the card's text color. */
const GLYPHS: Record<string, string> = {
  coffee:
    '<path d="M10 2v2"/><path d="M14 2v2"/><path d="M6 2v2"/><path d="M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1"/>',
  scissors:
    '<circle cx="6" cy="6" r="3"/><path d="M8.12 8.12 12 12"/><path d="M20 4 8.12 15.88"/><circle cx="6" cy="18" r="3"/><path d="M14.8 14.8 20 20"/>',
  croissant:
    '<path d="M10.2 18H4.774a1.5 1.5 0 0 1-1.352-.97 11 11 0 0 1 .132-6.487"/><path d="M18 10.2V4.774a1.5 1.5 0 0 0-.97-1.352 11 11 0 0 0-6.486.132"/><path d="M18 5a4 3 0 0 1 4 3 2 2 0 0 1-2 2 10 10 0 0 0-5.139 1.42"/><path d="M5 18a3 4 0 0 0 3 4 2 2 0 0 0 2-2 10 10 0 0 1 1.42-5.14"/><path d="M8.709 2.554a10 10 0 0 0-6.155 6.155 1.5 1.5 0 0 0 .676 1.626l9.807 5.42a2 2 0 0 0 2.718-2.718l-5.42-9.807a1.5 1.5 0 0 0-1.626-.676"/>',
  dumbbell:
    '<path d="M17.596 12.768a2 2 0 1 0 2.829-2.829l-1.768-1.767a2 2 0 0 0 2.828-2.829l-2.828-2.828a2 2 0 0 0-2.829 2.828l-1.767-1.768a2 2 0 1 0-2.829 2.829z"/><path d="m2.5 21.5 1.4-1.4"/><path d="m20.1 3.9 1.4-1.4"/><path d="M5.343 21.485a2 2 0 1 0 2.829-2.828l1.767 1.768a2 2 0 1 0 2.829-2.829l-6.364-6.364a2 2 0 1 0-2.829 2.829l1.768 1.767a2 2 0 0 0-2.828 2.829z"/><path d="m9.6 14.4 4.8-4.8"/>',
  bag: '<path d="M16 10a4 4 0 0 1-8 0"/><path d="M3.103 6.034h17.794"/><path d="M3.4 5.467a2 2 0 0 0-.4 1.2V20a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6.667a2 2 0 0 0-.4-1.2l-2-2.667A2 2 0 0 0 17 2H7a2 2 0 0 0-1.6.8z"/>',
  flower:
    '<path d="M12 5a3 3 0 1 1 3 3m-3-3a3 3 0 1 0-3 3m3-3v1M9 8a3 3 0 1 0 3 3M9 8h1m5 0a3 3 0 1 1-3 3m3-3h-1m-2 3v-1"/><circle cx="12" cy="8" r="2"/><path d="M12 10v12"/><path d="M12 22c4.2 0 7-1.667 7-5-4.2 0-7 1.667-7 5Z"/><path d="M12 22c-4.2 0-7-1.667-7-5 4.2 0 7 1.667 7 5Z"/>',
};

export interface SampleShop {
  id: string;
  kind: string;
  name: string;
  programName: string;
  color: string;
  /** Second color for the banner art. */
  glow: string;
  glyph: keyof typeof GLYPHS;
  style: PointsDisplayStyle;
  rewardTiers: RewardTier[];
  balance: number;
  /** One line under the card in the gallery. */
  line: string;
  /** Leave the banner off, like a shop that never uploads one. */
  noBanner?: boolean;
  details?: { address?: string; phone?: string; websiteUrl?: string; reviewUrl?: string; rewardTerms?: string };
}

export const SHOPS: SampleShop[] = [
  {
    id: "cafe",
    kind: "Café",
    name: "Little Ember Coffee",
    programName: "Ember Regulars",
    color: "#3b2418",
    glow: "#d08a4e",
    glyph: "coffee",
    style: "stamps",
    rewardTiers: [{ label: "Free latte", pointsCost: 10 }],
    balance: 7,
    line: "A stamp with every coffee. The tenth one is on the house.",
    details: {
      address: "214 Main Street",
      phone: "(555) 014 2290",
      websiteUrl: "littleember.example",
      reviewUrl: "littleember.example/review",
      rewardTerms: "One stamp per visit. Rewards never expire.",
    },
  },
  {
    id: "barber",
    kind: "Barbershop",
    name: "Steady Hand Barbers",
    programName: "Chair Club",
    color: "#17191d",
    glow: "#6b7a90",
    glyph: "scissors",
    style: "stamps",
    rewardTiers: [{ label: "Free cut", pointsCost: 8 }],
    balance: 5,
    line: "Eight cuts in, the ninth one is free.",
  },
  {
    id: "bakery",
    kind: "Bakery",
    name: "Golden Crumb Bakery",
    programName: "Crumb Club",
    color: "#a8501b",
    glow: "#f6c177",
    glyph: "croissant",
    style: "stamps",
    rewardTiers: [{ label: "Free pastry", pointsCost: 12 }],
    balance: 9,
    line: "Every loaf and every croissant counts.",
  },
  {
    id: "gym",
    kind: "Gym",
    name: "Northside Strength",
    programName: "Northside Members",
    color: "#14306b",
    glow: "#5b8def",
    glyph: "dumbbell",
    style: "number",
    rewardTiers: [{ label: "Free month", pointsCost: 50 }],
    balance: 42,
    line: "A point for every class. Fifty earns a month free.",
  },
  {
    id: "boutique",
    kind: "Boutique",
    name: "Fern & Thread",
    programName: "Fern Friends",
    color: "#4a2340",
    glow: "#c98bb5",
    glyph: "bag",
    style: "number",
    rewardTiers: [
      { label: "$15 off", pointsCost: 20 },
      { label: "$40 off", pointsCost: 50 },
    ],
    balance: 14,
    line: "Points on every visit, money off when they add up.",
  },
  {
    id: "florist",
    kind: "Florist",
    name: "Petal Lane Flowers",
    programName: "Petal Lane",
    color: "#8a2045",
    glow: "#f29bb7",
    glyph: "flower",
    style: "stamps",
    rewardTiers: [{ label: "Free bouquet", pointsCost: 6 }],
    balance: 6,
    line: "Six bunches in, the next bouquet is theirs.",
  },
];

const svgDataUrl = (svg: string) => `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;

/** A round logo: the shop's glyph in a soft circle, like the real letter logo. */
function logoSrc(glyph: string, fg: string): string {
  return svgDataUrl(
    `<svg xmlns="http://www.w3.org/2000/svg" width="150" height="150" viewBox="0 0 150 150">` +
      `<circle cx="75" cy="75" r="75" fill="${fg}" fill-opacity="0.16"/>` +
      `<g transform="translate(39 39) scale(3)" fill="none" stroke="${fg}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${GLYPHS[glyph]}</g>` +
      `</svg>`,
  );
}

/** Soft banner art in the shop's colors, standing in for a photo of the shop. */
function bannerSrc(id: string, color: string, glow: string, glyph: string): string {
  return svgDataUrl(
    `<svg xmlns="http://www.w3.org/2000/svg" width="1125" height="369" viewBox="0 0 1125 369">` +
      `<defs>` +
      `<radialGradient id="a-${id}" cx="0.82" cy="0.2" r="0.75"><stop offset="0" stop-color="${glow}" stop-opacity="0.9"/><stop offset="1" stop-color="${glow}" stop-opacity="0"/></radialGradient>` +
      `<radialGradient id="b-${id}" cx="0.1" cy="1" r="0.7"><stop offset="0" stop-color="${glow}" stop-opacity="0.55"/><stop offset="1" stop-color="${glow}" stop-opacity="0"/></radialGradient>` +
      `<pattern id="p-${id}" width="132" height="132" patternUnits="userSpaceOnUse" patternTransform="rotate(-12)">` +
      `<g transform="translate(36 36) scale(2.5)" fill="none" stroke="#ffffff" stroke-opacity="0.22" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">${GLYPHS[glyph]}</g>` +
      `</pattern>` +
      `</defs>` +
      `<rect width="1125" height="369" fill="${color}"/>` +
      `<rect width="1125" height="369" fill="url(#a-${id})"/>` +
      `<rect width="1125" height="369" fill="url(#b-${id})"/>` +
      `<rect width="1125" height="369" fill="url(#p-${id})"/>` +
      `</svg>`,
  );
}

export interface ShopCardProps {
  shop: Pick<SampleShop, "id" | "kind" | "name" | "line">;
  apple: {
    name: string;
    layout: ReturnType<typeof appleCardLayout>;
    fields: ReturnType<typeof appleLayoutFields>;
    colors: ReturnType<typeof passColors>;
    logoSrc: string;
    bannerSrc: string | null;
    qrSrc: string | null;
  };
}

let qrCache: Promise<string> | null = null;
function sampleQr() {
  qrCache ||= QRCode.toDataURL("https://repassconnect.com", { margin: 0, width: 240 });
  return qrCache;
}

/** Everything the Apple and Google previews need for one sample shop. */
export async function shopCard(shop: SampleShop, opts: { balance?: number; banner?: boolean } = {}): Promise<ShopCardProps> {
  const balance = opts.balance ?? shop.balance;
  const layout = appleCardLayout(
    {
      name: shop.name,
      programName: shop.programName,
      rewardTiers: shop.rewardTiers,
      pointsDisplayStyle: shop.style,
      cardDetails: shop.details || {},
    },
    { id: `sample-${shop.id}`, pointsBalance: balance, notification: " " },
  );
  const colors = passColors({ color: shop.color });
  return {
    shop: { id: shop.id, kind: shop.kind, name: shop.name, line: shop.line },
    apple: {
      name: shop.name,
      layout,
      fields: appleLayoutFields(layout, { value: " " }),
      colors,
      logoSrc: logoSrc(shop.glyph, colors.foregroundColor),
      bannerSrc: opts.banner === false || shop.noBanner ? null : bannerSrc(shop.id, shop.color, shop.glow, shop.glyph),
      qrSrc: await sampleQr(),
    },
  };
}

export function shopById(id: string): SampleShop {
  const shop = SHOPS.find((s) => s.id === id);
  if (!shop) throw new Error(`No sample shop ${id}`);
  return shop;
}
