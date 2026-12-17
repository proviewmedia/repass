// Writes the Supabase Auth email templates Repass uses, from lib/emails.
import { writeFileSync } from "fs";
import { buildConfirmSignupTemplate } from "@/lib/emails/auth-confirm";

writeFileSync("supabase/templates/confirm-signup.html", buildConfirmSignupTemplate() + "\n");
console.log("Wrote supabase/templates/confirm-signup.html");
