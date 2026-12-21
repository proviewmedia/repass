import type { Metadata } from "next";
import Link from "next/link";
import { MailCheck } from "lucide-react";
import { AuthMessage, AuthShell } from "@/components/auth/AuthShell";
import { AuthField, AuthSubmit } from "@/components/auth/AuthFields";
import { LinkErrorCatcher } from "@/components/auth/LinkErrorCatcher";
import { authErrorMessage } from "@/lib/auth-messages";
import { recalledEmail } from "@/lib/pending-email";
import { requestReset } from "./actions";

export const metadata: Metadata = { title: "Reset your password" };

const RESET_ERRORS: Record<string, string> = {
  link_expired: "That reset link has expired or was already used. Ask for a new one below.",
};

export default async function ForgotPasswordPage({ searchParams: searchParamsPromise }: { searchParams: Promise<{ error?: string; sent?: string }> }) {
  const searchParams = await searchParamsPromise;
  const email = await recalledEmail();
  const error = (searchParams.error && RESET_ERRORS[searchParams.error]) || authErrorMessage(searchParams.error);

  if (searchParams.sent) {
    return (
      <AuthShell
        title="Check your inbox"
        subtitle="If there's a Repass account for that email, a reset link is on its way."
        footer={
          <>
            Remembered it? <Link href="/login">Log in</Link>
          </>
        }
      >
        <div className="au-mail">
          <span className="au-mail-icon">
            <MailCheck className="h-5 w-5" />
          </span>
          <div>
            <p>We sent it to {email ? <b>{email}</b> : "your email"}. Open the link on this device to pick a new password.</p>
            <p>Nothing after a few minutes? Check spam, or ask again below.</p>
          </div>
        </div>
        <form action={requestReset}>
          <input type="hidden" name="email" value={email} />
          <AuthSubmit pendingText="Sending" variant="quiet">
            Send another link
          </AuthSubmit>
        </form>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Reset your password"
      subtitle="Enter the email you use for Repass and we'll send you a link to pick a new password."
      footer={
        <>
          Remembered it? <Link href="/login">Log in</Link>
        </>
      }
    >
      <LinkErrorCatcher target="/forgot-password" />
      {error && <AuthMessage tone="error">{error}</AuthMessage>}
      <form action={requestReset}>
        <AuthField
          label="Email"
          type="email"
          name="email"
          required
          autoComplete="email"
          inputMode="email"
          defaultValue={email}
          autoFocus
        />
        <AuthSubmit pendingText="Sending">Send reset link</AuthSubmit>
      </form>
    </AuthShell>
  );
}
