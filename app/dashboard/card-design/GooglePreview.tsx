"use client";

// The Google Wallet card preview, drawn from the same pieces the real card is
// built from: googleCardTitle and googleCardFields for the title and rows,
// passColors for the color, and the same stamp circles as the Apple strip.
// Google lays the card out itself: logo and shop name on top (or the wide
// logo instead), the program title, our two rows, the QR code, then the
// picture along the bottom. Change the card in lib/google-wallet/fields.ts
// and this preview changes with it.

import type { AppleCardLayout, AppleField } from "@/lib/apple-pass/layout";
import { STRIP_PHOTO_TINT, passColors, stampSvg } from "@/lib/apple-pass/look";
import { googleCardFields, googleCardTitle } from "@/lib/google-wallet/fields";

interface Props {
  name: string;
  layout: AppleCardLayout;
  backFields: AppleField[];
  colors: ReturnType<typeof passColors>;
  logoSrc: string;
  wideLogoSrc: string | null;
  bannerSrc: string | null;
  qrSrc: string | null;
  showBack: boolean;
}

const svgDataUrl = (svg: string) => `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;

function Item({ label, value, right }: { label: string; value: string; right?: boolean }) {
  return (
    <div className={`google-preview-item${right ? " google-preview-item--right" : ""}`}>
      <span className="google-preview-label">{label}</span>
      <span className="google-preview-value">{value}</span>
    </div>
  );
}

export default function GooglePreview({ name, layout, backFields, colors, logoSrc, wideLogoSrc, bannerSrc, qrSrc, showBack }: Props) {
  const style = { background: colors.backgroundColor, color: colors.foregroundColor };
  const fields = googleCardFields(layout);

  if (showBack) {
    // Google lists the card's details under the card; the reward line and
    // the shop's details come from the same facts as the Apple back.
    return (
      <div className="google-preview google-preview--back">
        {backFields
          .filter((f) => f.key !== "notifications" && f.key !== "program" && String(f.value).trim())
          .map((f) => (
            <div key={f.key} className="google-preview-back-field">
              <span className="google-preview-back-label">{f.label}</span>
              <span style={{ whiteSpace: "pre-line" }}>{String(f.value)}</span>
            </div>
          ))}
      </div>
    );
  }

  const hero = layout.stamps ? (
    <div className="google-preview-hero">
      {bannerSrc && (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={bannerSrc} alt="" className="google-preview-hero-img" />
          <div className="google-preview-hero-img" style={{ background: colors.backgroundColor, opacity: STRIP_PHOTO_TINT }} />
        </>
      )}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={svgDataUrl(stampSvg(layout.stamps.filled, layout.stamps.total, colors.foregroundColor, colors.backgroundColor))}
        alt={`${layout.stamps.filled} of ${layout.stamps.total} stamps`}
        className="google-preview-hero-img"
      />
    </div>
  ) : bannerSrc ? (
    <div className="google-preview-hero">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={bannerSrc} alt="Banner" className="google-preview-hero-img" />
    </div>
  ) : null;

  return (
    <div className="google-preview" style={style}>
      <div className="google-preview-head">
        {wideLogoSrc ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={wideLogoSrc} alt="Wide logo" className="google-preview-wide-logo" />
        ) : (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={logoSrc} alt="Logo" className="google-preview-logo" />
            <span className="google-preview-issuer">{name}</span>
          </>
        )}
      </div>

      <div className="google-preview-title">{googleCardTitle(layout)}</div>

      <div className="google-preview-row">
        <Item label={fields.points.label} value={fields.points.value} />
        <Item label={fields.secondary.label} value={fields.secondary.value} right />
      </div>
      <div className="google-preview-row">
        <Item label={fields.reward.header} value={fields.reward.body} />
      </div>

      <div className="google-preview-barcode">
        {qrSrc && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={qrSrc} alt="QR code" />
        )}
        <span>Scan at the counter</span>
      </div>

      {hero}
    </div>
  );
}
