import type { Metadata } from "next";
import Link from "next/link";
import { MailCheck } from "lucide-react";
import { AuthMessage, AuthShell } from "@/components/auth/AuthShell";
import { AuthField, AuthSubmit, PasswordField } from "@/components/auth/AuthFields";
import { authErrorMessage, authNoticeMessage, MIN_PASSWORD_LENGTH } from "@/lib/auth-messages";
import { recalledEmail } from "@/lib/pending-email";
import { resendSignupEmail, signUp, startOver } from "./actions";

export const metadata: Metadata = { title: "Create your account" };

export default async function SignupPage({
  searchParams: searchParamsPromise,
}: {
  searchParams: Promise<{ error?: string; notice?: string; checkEmail?: string }>;
}) {
  const searchParams = await searchParamsPromise;
  const error = authErrorMessage(searchParams.error);
  const notice = authNoticeMessage(searchParams.notice);
  const email = await recalledEmail();

  if (searchParams.checkEmail) {
    return (
      <AuthShell
        title="Check your inbox"
        subtitle="One tap on the link in that email and you're in."
        footer={
          <>
            Already confirmed? <Link href="/login">Log in</Link>
          </>
        }
      >
        {notice && <AuthMessage tone="success">{notice}</AuthMessage>}
        {error && <AuthMessage tone="error">{error}</AuthMessage>}
        <div className="au-mail">
          <span className="au-mail-icon">
            <MailCheck className="h-5 w-5" />
          </span>
          <div>
            <p>
              We sent a confirmation link to {email ? <b>{email}</b> : "your email"}. It comes from Repass Connect and
              can take a minute to show up.
            </p>
            <p>Not there? Check your spam or promotions folder.</p>
          </div>
        </div>
        <div className="au-row">
          <form action={resendSignupEmail}>
            <AuthSubmit pendingText="Sending" variant="quiet">
              Send it again
            </AuthSubmit>
          </form>
          <form action={startOver}>
            <AuthSubmit pendingText="One sec" variant="quiet">
              Use a different email
            </AuthSubmit>
          </form>
        </div>
      </AuthShell>
    );
  }

  const exists = searchParams.error === "account_exists";

  return (
    <AuthShell
      title="Start your loyalty program"
      subtitle={
        <>
          Create your account, design your card and try it on your phone, all free. Your first month live is free
          too.
        </>
      }
      footer={
        <>
          Already have an account? <Link href="/login">Log in</Link>
        </>
      }
    >
      {error && (
        <AuthMessage tone="error">
          {error}
          {exists && (
            <>
              {" "}
              <Link href="/login" className="au-textbtn">
                Log in
              </Link>{" "}
              or{" "}
              <Link href="/forgot-password" className="au-textbtn">
                reset password
              </Link>
            </>
          )}
        </AuthMessage>
      )}
      <form action={signUp}>
        <AuthField
          label="Email"
          type="email"
          name="email"
          required
          autoComplete="email"
          inputMode="email"
          defaultValue={email}
          autoFocus={!email}
        />
        <PasswordField label="Create a password" autoComplete="new-password" showRule minLength={MIN_PASSWORD_LENGTH} />
        <AuthSubmit pendingText="Creating your account">Create account</AuthSubmit>
        <p className="au-fine">
          By creating an account, you agree to Repass Connect&apos;s <Link href="/terms">Terms of Service</Link> and{" "}
          <Link href="/privacy">Privacy Notice</Link>.
        </p>
      </form>
    </AuthShell>
  );
}
