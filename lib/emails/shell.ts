// The look every Repass email shares: a light page, one white card in the
// middle, the Repass mark on top and a short footer. Built from tables and
// inline styles, since that is all Gmail, Outlook and Apple Mail agree on.
// Colors match the site (app/globals.css): ink #0a0a0f, soft background
// #f6f6f8, borders #ebebf0, muted text #6b7280.

export const INK = "#0a0a0f";
export const MUTED = "#6b7280";
export const BORDER = "#ebebf0";
export const PAGE = "#f6f6f8";
export const FONT =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";

export function escapeHtml(value: string | null | undefined): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function appBaseUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL || "https://repassconnect.com").replace(/\/+$/, "");
}

/** A big tappable button. */
/** "rgb(27, 79, 216)" or "#1b4fd8" to "#1b4fd8". Mail apps only read hex in bgcolor. */
export function toHex(color: string): string {
  const match = color.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (!match) return color;
  return "#" + match.slice(1, 4).map((n) => Math.min(255, Number(n)).toString(16).padStart(2, "0")).join("");
}

export function button(href: string, label: string, colors: { background: string; text: string } = { background: INK, text: "#ffffff" }) {
  const background = toHex(colors.background);
  const text = toHex(colors.text);
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;"><tr><td align="center" bgcolor="${background}" style="border-radius:12px;background-color:${background};">
<a href="${escapeHtml(href)}" target="_blank" style="display:inline-block;padding:15px 28px;font-family:${FONT};font-size:16px;font-weight:600;line-height:20px;color:${text};text-decoration:none;border-radius:12px;">${escapeHtml(label)}</a>
</td></tr></table>`;
}

/** A section heading inside the card. */
export function heading(text: string) {
  return `<p style="margin:0 0 12px;font-family:${FONT};font-size:13px;font-weight:600;letter-spacing:0.06em;text-transform:uppercase;color:${MUTED};">${escapeHtml(text)}</p>`;
}

export function paragraph(html: string, extra = "") {
  return `<p style="margin:0 0 16px;font-family:${FONT};font-size:16px;line-height:24px;color:${INK};${extra}">${html}</p>`;
}

export function divider() {
  return `<tr><td style="padding:0 32px;"><div style="height:1px;background:${BORDER};line-height:1px;font-size:1px;">&nbsp;</div></td></tr>`;
}

/** One padded row of the card. */
export function section(html: string, padding = "28px 32px") {
  return `<tr><td style="padding:${padding};">${html}</td></tr>`;
}

export function emailShell(opts: { title: string; preheader: string; rows: string; footer: string }) {
  const base = appBaseUrl();
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${escapeHtml(opts.title)}</title>
</head>
<body style="margin:0;padding:0;background:${PAGE};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${PAGE};">${escapeHtml(opts.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${PAGE}" style="background:${PAGE};">
<tr><td align="center" style="padding:32px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;">
<tr><td style="padding:0 4px 20px;">
<a href="${base}" target="_blank" style="text-decoration:none;color:${INK};font-family:${FONT};font-size:15px;font-weight:600;">
<img src="${base}/email/repass-mark.png" width="28" height="28" alt="" style="vertical-align:middle;border:0;border-radius:7px;margin-right:8px;">Repass Connect</a>
</td></tr>
<tr><td>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff" style="background:#ffffff;border:1px solid ${BORDER};border-radius:20px;">
${opts.rows}
</table>
</td></tr>
<tr><td style="padding:20px 8px 0;font-family:${FONT};font-size:12px;line-height:18px;color:${MUTED};text-align:center;">
${opts.footer}
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}
