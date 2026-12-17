// Turns the pass spec Repass already builds for WalletWallet (see
// buildPassBody in lib/wallet.ts) into a signed Apple .pkpass. Keeping one
// spec for both providers means card design, points display and reward
// banners stay identical whichever provider issued a customer's card.
// Server-only.

import { PKPass } from "passkit-generator";
import type { AppleWalletConfig } from "@/lib/apple-pass/config";
import { solidColorPng } from "@/lib/apple-pass/png";
import { appleLayoutFields, type AppleCardLayout } from "@/lib/apple-pass/layout";
import { letterLogoPng } from "@/lib/apple-pass/letter-logo";
import { STRIP_3X, passColors, stampSvg, stripOverlaySvg } from "@/lib/apple-pass/look";

export { passColors, stampLayout } from "@/lib/apple-pass/look";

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

export async function fetchImageBytes(url: string | undefined): Promise<Buffer | null> {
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
// punch card instead of a row of text dots. The circles themselves come from
// lib/apple-pass/look.ts, which the dashboard preview draws from too.
export async function stampStripImages(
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
                stripOverlaySvg(colors.backgroundColor),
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

  // With no logo uploaded, the card shows the shop's first letter in a
  // circle, the same picture the Card design preview shows.
  const logoSource = logo || wideLogo || (await letterLogoPng(spec.logoText || spec.organizationName, spec).catch(() => null));
  const iconSource = icon || logo || wideLogo;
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
