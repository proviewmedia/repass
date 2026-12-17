"use client";

// The Apple card preview, drawn from the same pieces the signed pass is built
// from: appleLayoutFields for every label and value, passColors for the
// colors, and the same stamp circles, banner tint and letter logo. Change the
// card in lib/apple-pass and this preview changes with it.

import type { AppleCardLayout, AppleField } from "@/lib/apple-pass/layout";
import { STRIP_PHOTO_TINT, passColors, stampSvg } from "@/lib/apple-pass/look";

interface Props {
  name: string;
  layout: AppleCardLayout;
  fields: {
    headerFields: AppleField[];
    primaryFields: AppleField[];
    secondaryFields: AppleField[];
    backFields: AppleField[];
  };
  colors: ReturnType<typeof passColors>;
  logoSrc: string;
  bannerSrc: string | null;
  qrSrc: string | null;
  showBack: boolean;
}

const svgDataUrl = (svg: string) => `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;

function Field({ field, colors, align }: { field: AppleField; colors: Props["colors"]; align?: "right" }) {
  const right = align === "right" || field.textAlignment === "PKTextAlignmentRight";
  return (
    <div className={`apple-preview-field${right ? " apple-preview-field--right" : ""}`}>
      {field.label && (
        <span className="apple-preview-label" style={{ color: colors.labelColor }}>
          {field.label}
        </span>
      )}
      <span className="apple-preview-value">{String(field.value)}</span>
    </div>
  );
}

export default function ApplePreview({ name, layout, fields, colors, logoSrc, bannerSrc, qrSrc, showBack }: Props) {
  const style = { background: colors.backgroundColor, color: colors.foregroundColor };

  if (showBack) {
    return (
      <div className="apple-preview apple-preview--back" style={style}>
        {fields.backFields
          .filter((f) => String(f.value).trim())
          .map((f) => (
            <div key={f.key} className="apple-preview-back-field">
              <span className="apple-preview-label" style={{ color: colors.labelColor }}>
                {f.label}
              </span>
              <span style={{ whiteSpace: "pre-line" }}>{String(f.value)}</span>
            </div>
          ))}
      </div>
    );
  }

  return (
    <div className="apple-preview" style={style}>
      <div className="apple-preview-head">
        <div className="apple-preview-head-left">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={logoSrc} alt="Logo" className="apple-preview-logo" />
          <span className="apple-preview-logo-text">{name}</span>
        </div>
        <div className="apple-preview-header-fields">
          {fields.headerFields.map((f) => (
            <Field key={f.key} field={f} colors={colors} align="right" />
          ))}
        </div>
      </div>

      <div className="apple-preview-strip">
        {bannerSrc && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={bannerSrc} alt="Banner" className="apple-preview-strip-img" />
        )}
        {layout.stamps && (
          <>
            {bannerSrc && (
              <div
                className="apple-preview-strip-img"
                style={{ background: colors.backgroundColor, opacity: STRIP_PHOTO_TINT }}
              />
            )}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={svgDataUrl(
                stampSvg(layout.stamps.filled, layout.stamps.total, colors.foregroundColor, colors.backgroundColor),
              )}
              alt={`${layout.stamps.filled} of ${layout.stamps.total} stamps`}
              className="apple-preview-strip-img"
            />
          </>
        )}
        {fields.primaryFields.map((f) => (
          <div key={f.key} className="apple-preview-primary">
            <span className="apple-preview-primary-value">{String(f.value)}</span>
            {f.label && <span className="apple-preview-primary-label">{f.label}</span>}
          </div>
        ))}
      </div>

      <div className="apple-preview-secondary">
        {fields.secondaryFields.map((f) => (
          <Field key={f.key} field={f} colors={colors} />
        ))}
      </div>

      <div className="apple-preview-barcode">
        {qrSrc && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={qrSrc} alt="QR code" />
        )}
      </div>
    </div>
  );
}
