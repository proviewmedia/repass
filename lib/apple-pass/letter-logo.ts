// The logo a shop gets when it uploads none: the first letter of its name in
// a soft circle, in the card's text color. Rendered with next/og (its bundled
// font works on Vercel, where sharp has no fonts for SVG text). The signed
// pass and the Card design preview both use this same picture. Server-only.

import { ImageResponse } from "next/og";
import { logoInitial, passColors } from "@/lib/apple-pass/look";

export const LETTER_LOGO_SIZE = 150; // Apple's logo slot is 50 points tall, so 150 px at 3x.

function withAlpha(rgb: string, alpha: number): string {
  return rgb.replace(/^rgb\((.+)\)$/, `rgba($1, ${alpha})`);
}

export async function letterLogoPng(
  name: string | null | undefined,
  color: { color?: string; colorPreset?: string },
  size: number = LETTER_LOGO_SIZE,
): Promise<Buffer> {
  const colors = passColors(color);
  const response = new ImageResponse(
    {
      type: "div",
      key: "logo",
      props: {
        style: {
          width: size,
          height: size,
          borderRadius: size / 2,
          background: withAlpha(colors.foregroundColor, 0.18),
          color: colors.foregroundColor,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: Math.round(size * 0.52),
        },
        children: logoInitial(name),
      },
    },
    { width: size, height: size },
  );
  return Buffer.from(await response.arrayBuffer());
}
