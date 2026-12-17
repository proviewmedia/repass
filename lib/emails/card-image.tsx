// Draws the front of a shop's Apple card as a PNG for emails. Email apps
// can't draw the card with HTML and CSS the way the dashboard does, so this
// renders it from the same pieces the signed pass uses: appleCardLayout and
// appleLayoutFields for every label and value, passColors for the colors,
// the same stamp circles, banner and letter logo. The QR code is left off:
// the customer's real one lives in Wallet. Server only.

import { ImageResponse } from "next/og";
import { isCustomHexColor, toPassBusinessInput, type BusinessBrandingRow, type RewardTier } from "@/lib/wallet";
import { appleCardLayout, appleLayoutFields, type AppleField } from "@/lib/apple-pass/layout";
import { logoInitial, passColors } from "@/lib/apple-pass/look";
import { fetchImageBytes, stampStripImages } from "@/lib/apple-pass/build";

// Drawn at 2x a 340 point wide card, so it stays sharp on phones.
const S = 2;
const W = 340;
const STRIP_H = Math.round((W * 123) / 375);

const dataUrl = (png: Buffer) => `data:image/png;base64,${png.toString("base64")}`;

function withAlpha(rgb: string, alpha: number): string {
  return rgb.replace(/^rgb\((.+)\)$/, `rgba($1, ${alpha})`);
}

async function toPng(source: Buffer | null, width: number, height: number, fit: "inside" | "cover") {
  if (!source) return null;
  try {
    const sharp = (await import("sharp")).default;
    return await sharp(source, { density: 300 }).resize(width, height, { fit }).png().toBuffer();
  } catch {
    return null;
  }
}

export async function renderCardImage(row: BusinessBrandingRow, tiers: RewardTier[], balance: number): Promise<Buffer> {
  const layout = appleCardLayout(toPassBusinessInput(row, tiers), { id: "email", pointsBalance: balance, notification: " " });
  const fields = appleLayoutFields(layout, { value: " " });
  const colorSpec = isCustomHexColor(row.color_preset) ? { color: row.color_preset! } : { colorPreset: row.color_preset || "dark" };
  const colors = passColors(colorSpec);

  const [logoBytes, stripBytes] = await Promise.all([
    fetchImageBytes(row.logo_url || row.wide_logo_url || undefined),
    fetchImageBytes(row.strip_url || undefined),
  ]);
  const logo = await toPng(logoBytes, 140 * S, 44 * S, "inside");
  let strip: Buffer | null = null;
  if (layout.stamps) {
    const drawn = await stampStripImages(layout.stamps, colors, stripBytes);
    strip = drawn["strip@2x.png"] || null;
  } else {
    strip = await toPng(stripBytes, W * S, STRIP_H * S, "cover");
  }

  const label = (text: string) => (
    <div
      style={{
        display: "flex",
        fontSize: 10 * S,
        fontWeight: 600,
        letterSpacing: 0.4 * S,
        textTransform: "uppercase",
        color: colors.labelColor,
      }}
    >
      {text}
    </div>
  );

  const field = (f: AppleField, right = false) => (
    <div
      key={f.key}
      style={{ display: "flex", flexDirection: "column", alignItems: right ? "flex-end" : "flex-start", maxWidth: (W / 2) * S }}
    >
      {f.label ? label(f.label) : null}
      <div style={{ display: "flex", fontSize: 15 * S }}>{String(f.value)}</div>
    </div>
  );

  const height = (12 + 44 + 10 + STRIP_H + 10 + 36 + 18) * S;

  const image = new ImageResponse(
    (
      <div
        style={{
          width: W * S,
          height,
          display: "flex",
          flexDirection: "column",
          background: colors.backgroundColor,
          color: colors.foregroundColor,
          borderRadius: 16 * S,
          paddingTop: 12 * S,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            height: 44 * S,
            padding: `0 ${12 * S}px`,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8 * S }}>
            {logo ? (
              // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
              <img src={dataUrl(logo)} style={{ maxHeight: 44 * S, maxWidth: 140 * S, objectFit: "contain" }} />
            ) : (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: 36 * S,
                  height: 36 * S,
                  borderRadius: 18 * S,
                  background: withAlpha(colors.foregroundColor, 0.18),
                  fontSize: 19 * S,
                }}
              >
                {logoInitial(layout.businessName)}
              </div>
            )}
            <div style={{ display: "flex", fontSize: 15 * S, fontWeight: 600 }}>{layout.businessName}</div>
          </div>
          <div style={{ display: "flex", gap: 12 * S }}>{fields.headerFields.map((f) => field(f, true))}</div>
        </div>

        <div style={{ display: "flex", position: "relative", width: W * S, height: STRIP_H * S, marginTop: 10 * S }}>
          {strip ? (
            // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
            <img src={dataUrl(strip)} width={W * S} height={STRIP_H * S} style={{ position: "absolute", top: 0, left: 0 }} />
          ) : null}
          {fields.primaryFields.map((f) => (
            <div
              key={f.key}
              style={{ display: "flex", flexDirection: "column", position: "absolute", left: 12 * S, top: 10 * S }}
            >
              <div style={{ display: "flex", fontSize: 44 * S, fontWeight: 300, lineHeight: 1 }}>{String(f.value)}</div>
              {f.label ? <div style={{ display: "flex", fontSize: 13 * S, marginTop: 2 * S }}>{f.label}</div> : null}
            </div>
          ))}
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            gap: 12 * S,
            padding: `0 ${12 * S}px`,
            marginTop: 10 * S,
          }}
        >
          {fields.secondaryFields.map((f, i) => field(f, i > 0 && i === fields.secondaryFields.length - 1))}
        </div>
      </div>
    ),
    { width: W * S, height },
  );

  return Buffer.from(await image.arrayBuffer());
}
