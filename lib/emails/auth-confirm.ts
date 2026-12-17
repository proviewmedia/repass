// The "confirm your email" message a shop owner gets after signing up.
// Supabase Auth sends it, not Repass, so this builds the HTML that gets
// pasted into Supabase (Authentication, Emails, Confirm signup). The
// {{ .ConfirmationURL }} placeholder is filled in by Supabase.
// Regenerate supabase/templates/confirm-signup.html with:
//   npx tsx --tsconfig tsconfig.json scripts/write-auth-email-templates.ts

import { FONT, MUTED, button, emailShell, paragraph, section } from "@/lib/emails/shell";

export const CONFIRM_SIGNUP_SUBJECT = "Confirm your email for Repass Connect";

export function buildConfirmSignupTemplate() {
  const link = "{{ .ConfirmationURL }}";
  const rows = [
    section(
      `<h1 style="margin:0 0 12px;font-family:${FONT};font-size:26px;line-height:32px;font-weight:700;letter-spacing:-0.02em;color:#0a0a0f;">Confirm your email</h1>` +
        paragraph(
          "Thanks for signing up for Repass Connect. Tap the button to confirm this email, then sign in to set up your loyalty card. Setup and the phone preview are free.",
          "margin:0 0 24px;",
        ) +
        button(link, "Confirm my email"),
      "32px 32px 24px",
    ),
    section(
      `<p style="margin:0;font-family:${FONT};font-size:13px;line-height:19px;color:${MUTED};">If the button doesn't work, copy this link into your browser:<br><a href="${link}" style="color:${MUTED};word-break:break-all;">${link}</a></p>`,
      "0 32px 28px",
    ),
  ].join("\n");
  return emailShell({
    title: CONFIRM_SIGNUP_SUBJECT,
    preheader: "One tap to confirm your email and start setting up your loyalty card.",
    rows,
    footer: "You're getting this because someone signed up for Repass Connect with {{ .Email }}. If it wasn't you, you can ignore this email.",
  });
}
