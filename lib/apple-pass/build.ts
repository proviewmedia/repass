// Turns the pass spec Repass already builds for WalletWallet (see
// buildPassBody in lib/wallet.ts) into a signed Apple .pkpass. Keeping one
// spec for both providers means card design, points display and reward
// banners stay identical whichever provider issued a customer's card.
// Server-only.

import { PKPass } from "passkit-generator";
import type { AppleWalletConfig } from "@/lib/apple-pass/config";
import { solidColorPng } from "@/lib/apple-pass/png";
import { appleLayoutFields, type AppleCardLayout } from "@/lib/apple-pass/layout";

type SpecField = { label?: string; value: string; changeMessage?: string };

export interface PassSpec {
  barcodeValue: string;
  barcodeFormat?: string;
  logoText: string;
  organizationName: string;
  primaryFields?: SpecField[];
  headerFields?: SpecField[];
  secondaryFields?: SpecField[];
  backFields?: SpecField[];
  color?: string;
  colorPreset?: string;
  logoURL?: string;
  wideLogoURL?: string;
  iconURL?: string;
  thumbnailURL?: string;
  stripURL?: string;
  sharingProhibited?: boolean;
  /**
   * Present on specs built for the in-house Apple card (lib/passes.ts). When
   * set, the card uses Apple's store card layout from lib/apple-pass/layout.ts
   * instead of mirroring the WalletWallet fields. Passes stored before this
   * existed keep the old layout until their next update.
   */
  appleLayout?: AppleCardLayout;
}

export interface ApplePassIdentity {
  serialNumber: string;
  authenticationToken: string;
  voided?: boolean;
}

// Same hex values the dashboard shows for each WalletWallet preset
// (app/onboarding/ColorPresetField.tsx), so a card looks the same in house.
const PRESET_HEX: Record<string, string> = {
  dark: "#18181b",
  blue: "#1d4ed8",
  green: "#15803d",
  red: "#b91c1c",
  purple: "#6d28d9",
  orange: "#c2410c",
};

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  return [0, 2, 4].map((i) => parseInt(clean.slice(i, i + 2), 16)) as [number, number, number];
}

const rgbString = ([r, g, b]: [number, number, number]) => `rgb(${r}, ${g}, ${b})`;

export function passColors(spec: Pick<PassSpec, "color" | "colorPreset">) {
  const hex =
    spec.color && /^#[0-9a-fA-F]{6}$/.test(spec.color)
      ? spec.color
      : PRESET_HEX[spec.colorPreset || "dark"] || PRESET_HEX.dark;
  const background = hexToRgb(hex);
  // Relative luminance decides light or dark text, so a pale custom color
  // still gets readable fields.
  const [r, g, b] = background.map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  const light = 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.45;
  return {
    background,
    backgroundColor: rgbString(background),
    foregroundColor: light ? "rgb(17, 17, 17)" : "rgb(255, 255, 255)",
    labelColor: light ? "rgb(70, 70, 70)" : "rgb(220, 220, 220)",
  };
}

// Apple identifies fields by key, and a changeMessage only fires when the
// value under the same key changes, so these keys must never change once
// passes are out. Order mirrors buildPassBody.
const FIELD_KEYS = {
  primaryFields: ["program"],
  headerFields: ["points_header"],
  secondaryFields: ["points", "next_reward"],
  backFields: ["notifications", "next_reward_back"],
} as const;

function toAppleFields(zone: keyof typeof FIELD_KEYS, fields: SpecField[] | undefined) {
  return (fields || []).map((field, index) => {
    const out: Record<string, string> = {
      key: FIELD_KEYS[zone][index] || `${zone}_${index}`,
      value: field.value,
    };
    if (field.label) out.label = field.label;
    // The points total appears in both the header and the front; only the
    // header announces a change so a sale produces one banner, not two.
    if (field.changeMessage && !(zone === "secondaryFields" && index === 0)) {
      out.changeMessage = field.changeMessage;
    }
    return out;
  });
}

export function specToPassJson(spec: PassSpec, identity: ApplePassIdentity, config: AppleWalletConfig) {
  const colors = passColors(spec);
  const passJson: Record<string, unknown> = {
    formatVersion: 1,
    passTypeIdentifier: config.passTypeIdentifier,
    teamIdentifier: config.teamIdentifier,
    serialNumber: identity.serialNumber,
    authenticationToken: identity.authenticationToken,
    webServiceURL: config.webServiceURL,
    organizationName: spec.organizationName,
    description: `${spec.organizationName} loyalty card`,
    logoText: spec.logoText,
    backgroundColor: colors.backgroundColor,
    foregroundColor: colors.foregroundColor,
    labelColor: colors.labelColor,
    barcodes: [
      {
        format: "PKBarcodeFormatQR",
        message: spec.barcodeValue,
        messageEncoding: "iso-8859-1",
      },
    ],
    storeCard: spec.appleLayout
      ? appleLayoutFields(spec.appleLayout, {
          value: spec.backFields?.[0]?.value ?? " ",
          changeMessage: spec.backFields?.[0]?.changeMessage,
        })
      : {
          headerFields: toAppleFields("headerFields", spec.headerFields),
          primaryFields: toAppleFields("primaryFields", spec.primaryFields),
          secondaryFields: toAppleFields("secondaryFields", spec.secondaryFields),
          backFields: toAppleFields("backFields", spec.backFields),
        },
  };
  const location = spec.appleLayout?.location;
  if (location) {
    // Wallet may suggest the card on the lock screen near the shop. iOS
    // decides when (and may show its own wording), so this is a hint.
    passJson.locations = [
      {
        latitude: location.latitude,
        longitude: location.longitude,
        relevantText: `Show your ${spec.organizationName} card`,
      },
    ];
  }
  if (spec.sharingProhibited) passJson.sharingProhibited = true;
  if (identity.voided) passJson.voided = true;
  return passJson;
}

async function fetchImageBytes(url: string | undefined): Promise<Buffer | null> {
  if (!url || !/^https:\/\//.test(url)) return null;
  try {
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) return null;
    return Buffer.from(await res.arrayBuffer());
  } catch {
    return null;
  }
}

type Slot = "icon" | "logo" | "strip";

// Apple's point sizes for a storeCard. Each image is shipped at 1x, 2x and 3x.
const SLOT_SIZES: Record<Slot, { width: number; height: number; fit: "inside" | "cover" }> = {
  icon: { width: 29, height: 29, fit: "inside" },
  logo: { width: 160, height: 50, fit: "inside" },
  strip: { width: 375, height: 123, fit: "cover" },
};

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47]);

// Wallet only renders PNG, while shops can upload PNG, JPEG, WebP or SVG.
// sharp converts and sizes each upload; if sharp can't load, a PNG upload is
// used as is and anything else is left off the card rather than failing.
async function toSlotImages(source: Buffer, slot: Slot): Promise<Record<string, Buffer>> {
  const { width, height, fit } = SLOT_SIZES[slot];
  try {
    const sharp = (await import("sharp")).default;
    const out: Record<string, Buffer> = {};
    for (const [scale, suffix] of [
      [1, ""],
      [2, "@2x"],
      [3, "@3x"],
    ] as const) {
      out[`${slot}${suffix}.png`] = await sharp(source, { density: 300 })
        .resize(width * scale, height * scale, { fit, withoutEnlargement: fit === "inside" })
        .png()
        .toBuffer();
    }
    return out;
  } catch (err) {
    if (source.subarray(0, 4).equals(PNG_SIGNATURE)) return { [`${slot}.png`]: source };
    console.error(`[apple-pass] could not convert ${slot} image`, err);
    return {};
  }
}

// Stamp circles drawn into the strip image, so a stamp card looks like a
// punch card instead of a row of text dots. Drawn at 3x (1125 by 369 px) over
// the shop's strip photo (darkened a little so the circles stand out) or over
// the card color, then scaled down for 2x and 1x.
const STRIP_3X = { width: 375 * 3, height: 123 * 3 };

export function stampLayout(total: number) {
  const rows = total > 10 ? 2 : 1;
  const perRow = Math.ceil(total / rows);
  const marginX = 60;
  const marginY = 36;
  const gapRatio = 0.35;
  const byWidth = (STRIP_3X.width - 2 * marginX) / (perRow + gapRatio * (perRow - 1));
  const byHeight = (STRIP_3X.height - 2 * marginY) / (rows + gapRatio * (rows - 1));
  const diameter = Math.min(byWidth, byHeight, 150);
  const gap = diameter * gapRatio;
  const circles: { cx: number; cy: number; r: number; index: number }[] = [];
  const blockHeight = rows * diameter + (rows - 1) * gap;
  const top = (STRIP_3X.height - blockHeight) / 2;
  for (let row = 0; row < rows; row++) {
    const count = row === rows - 1 ? total - perRow * (rows - 1) : perRow;
    const rowWidth = count * diameter + (count - 1) * gap;
    const left = (STRIP_3X.width - rowWidth) / 2;
    for (let i = 0; i < count; i++) {
      circles.push({
        cx: left + i * (diameter + gap) + diameter / 2,
        cy: top + row * (diameter + gap) + diameter / 2,
        r: diameter / 2,
        index: row * perRow + i,
      });
    }
  }
  return circles;
}

function stampSvg(filled: number, total: number, foreground: string, background: string): string {
  const circles = stampLayout(total)
    .map(({ cx, cy, r, index }) => {
      const stroke = Math.max(4, r * 0.12);
      if (index < filled) {
        // Filled stamp with a check mark cut out in the card color.
        const s = r * 0.42;
        const check = `M ${cx - s} ${cy} L ${cx - s * 0.25} ${cy + s * 0.7} L ${cx + s} ${cy - s * 0.6}`;
        return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${foreground}"/><path d="${check}" fill="none" stroke="${background}" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round"/>`;
      }
      return `<circle cx="${cx}" cy="${cy}" r="${r - stroke / 2}" fill="none" stroke="${foreground}" stroke-opacity="0.55" stroke-width="${stroke}"/>`;
    })
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${STRIP_3X.width}" height="${STRIP_3X.height}">${circles}</svg>`;
}

async function stampStripImages(
  stamps: { filled: number; total: number },
  colors: ReturnType<typeof passColors>,
  photo: Buffer | null,
): Promise<Record<string, Buffer>> {
  try {
    const sharp = (await import("sharp")).default;
    const [r, g, b] = colors.background;
    let base = photo
      ? await sharp(photo, { density: 300 })
          .resize(STRIP_3X.width, STRIP_3X.height, { fit: "cover" })
          .composite([
            {
              input: Buffer.from(
                `<svg xmlns="http://www.w3.org/2000/svg" width="${STRIP_3X.width}" height="${STRIP_3X.height}"><rect width="100%" height="100%" fill="${colors.backgroundColor}" fill-opacity="0.45"/></svg>`,
              ),
            },
          ])
          .png()
          .toBuffer()
          .catch(() => null)
      : null;
    if (!base) {
      base = await sharp({
        create: { width: STRIP_3X.width, height: STRIP_3X.height, channels: 3, background: { r, g, b } },
      })
        .png()
        .toBuffer();
    }
    const drawn = await sharp(base)
      .composite([{ input: Buffer.from(stampSvg(stamps.filled, stamps.total, colors.foregroundColor, colors.backgroundColor)) }])
      .png()
      .toBuffer();
    return {
      "strip@3x.png": drawn,
      "strip@2x.png": await sharp(drawn).resize(375 * 2, 123 * 2).png().toBuffer(),
      "strip.png": await sharp(drawn).resize(375, 123).png().toBuffer(),
    };
  } catch (err) {
    console.error("[apple-pass] could not draw the stamp strip", err);
    return photo ? toSlotImages(photo, "strip") : {};
  }
}

/** Builds and signs the .pkpass bytes for one pass. */
export async function buildPkpass(
  spec: PassSpec,
  identity: ApplePassIdentity,
  config: AppleWalletConfig,
): Promise<Buffer> {
  const passJson = specToPassJson(spec, identity, config);
  const colors = passColors(spec);

  const [icon, logo, wideLogo, strip] = await Promise.all([
    fetchImageBytes(spec.iconURL),
    fetchImageBytes(spec.logoURL),
    fetchImageBytes(spec.wideLogoURL),
    fetchImageBytes(spec.stripURL),
  ]);

  const logoSource = logo || wideLogo;
  const iconSource = icon || logoSource;
  const files: Record<string, Buffer> = {
    "pass.json": Buffer.from(JSON.stringify(passJson)),
    ...(iconSource ? await toSlotImages(iconSource, "icon") : {}),
    ...(logoSource ? await toSlotImages(logoSource, "logo") : {}),
    ...(spec.appleLayout?.stamps
      ? await stampStripImages(spec.appleLayout.stamps, colors, strip)
      : strip
        ? await toSlotImages(strip, "strip")
        : {}),
  };
  // icon.png is required by Wallet: fall back to a plain square in the card
  // color. storeCard has no thumbnail slot, so thumbnailURL is not used.
  if (!files["icon.png"]) {
    files["icon.png"] = solidColorPng(29, colors.background);
    files["icon@2x.png"] = solidColorPng(58, colors.background);
    files["icon@3x.png"] = solidColorPng(87, colors.background);
  }

  const pass = new PKPass(files, config.credentials);
  return pass.getAsBuffer();
}
