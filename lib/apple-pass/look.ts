// How the in-house Apple card looks: its colors, the stamp circles drawn into
// the strip, and the letter logo a shop gets when it uploads none. Client
// safe (no Node builtins), because the Card design preview draws from these
// same functions so the preview matches the signed pass.

// Same hex values the dashboard shows for each WalletWallet preset
// (app/onboarding/ColorPresetField.tsx), so a card looks the same in house.
export const PRESET_HEX: Record<string, string> = {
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

export function passColors(spec: { color?: string; colorPreset?: string }) {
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

// Stamp circles drawn into the strip image, so a stamp card looks like a
// punch card instead of a row of text dots. Drawn at 3x (1125 by 369 px) over
// the shop's strip photo (darkened a little so the circles stand out) or over
// the card color, then scaled down for 2x and 1x.
export const STRIP_3X = { width: 375 * 3, height: 123 * 3 };

export function stampLayout(total: number) {
  const marginX = 60;
  const marginY = 36;
  const gapRatio = 0.35;
  const sizeFor = (rows: number) => {
    const perRow = Math.ceil(total / rows);
    const byWidth = (STRIP_3X.width - 2 * marginX) / (perRow + gapRatio * (perRow - 1));
    const byHeight = (STRIP_3X.height - 2 * marginY) / (rows + gapRatio * (rows - 1));
    return Math.min(byWidth, byHeight, 150);
  };
  // One row or two, whichever gives the bigger circles (10 stamps read
  // better as two rows of 5 than one thin row of 10).
  const rows = total > 1 && sizeFor(2) > sizeFor(1) ? 2 : 1;
  const perRow = Math.ceil(total / rows);
  const diameter = sizeFor(rows);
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

export function stampSvg(filled: number, total: number, foreground: string, background: string): string {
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

/** Tint laid over a shop's banner photo so the stamp circles stand out. */
export const STRIP_PHOTO_TINT = 0.45;

export function stripOverlaySvg(backgroundColor: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${STRIP_3X.width}" height="${STRIP_3X.height}"><rect width="100%" height="100%" fill="${backgroundColor}" fill-opacity="${STRIP_PHOTO_TINT}"/></svg>`;
}

/** The letter shown in the logo spot when a shop has uploaded no logo. */
export function logoInitial(name: string | null | undefined): string {
  const letter = Array.from((name || "").trim())[0] || "?";
  return letter.toLocaleUpperCase();
}
