// Writes the Supabase Auth email templates Repass uses, from lib/emails.
// Paste each file into Supabase: Authentication, Emails.
import { writeFileSync } from "fs";
import { buildConfirmSignupTemplate, buildResetPasswordTemplate } from "@/lib/emails/auth-confirm";

writeFileSync("supabase/templates/confirm-signup.html", buildConfirmSignupTemplate() + "\n");
console.log("Wrote supabase/templates/confirm-signup.html");
writeFileSync("supabase/templates/reset-password.html", buildResetPasswordTemplate() + "\n");
console.log("Wrote supabase/templates/reset-password.html");
