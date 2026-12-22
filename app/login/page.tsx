import type { Metadata } from "next";
import Link from "next/link";
import { AuthMessage, AuthShell } from "@/components/auth/AuthShell";
import { AuthField, AuthSubmit, PasswordField } from "@/components/auth/AuthFields";
import { LinkErrorCatcher } from "@/components/auth/LinkErrorCatcher";
import { authErrorMessage, authNoticeMessage } from "@/lib/auth-messages";
import { recalledEmail } from "@/lib/pending-email";
import { safeRedirectPath } from "@/lib/safe-redirect";
import { resendConfirmation, signIn } from "./actions";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({
  searchParams: searchParamsPromise,
}: {
  searchParams: Promise<{ error?: string; notice?: string; redirectTo?: string }>;
}) {
  const searchParams = await searchParamsPromise;
  const error = authErrorMessage(searchParams.error);
  const notice = authNoticeMessage(searchParams.notice);
  const email = await recalledEmail();
  const redirectTo = safeRedirectPath(searchParams.redirectTo);
  const unconfirmed = searchParams.error === "email_not_confirmed";
  const wrongPassword = searchParams.error === "invalid_credentials";
  // Arriving from a Shopify install link: say why we're asking them to log in.
  const finishingShopify = redirectTo.startsWith("/api/shopify/connect");

  return (
    <AuthShell
      title="Log in to Repass"
      subtitle={
        finishingShopify
          ? "Log in to Repass Connect to finish connecting your Shopify store."
          : "Welcome back. Your card, customers and rewards are right where you left them."
      }
      footer={
        <>
          New to Repass? <Link href="/signup">Create an account</Link>
        </>
      }
    >
      <LinkErrorCatcher target="/login" />
      {notice && <AuthMessage tone="success">{notice}</AuthMessage>}
      {error && (
        <AuthMessage tone="error">
          {error}
          {unconfirmed && (
            <form action={resendConfirmation}>
              <input type="hidden" name="email" value={email} />
              <button type="submit" className="au-textbtn">
                Send the confirmation email again
              </button>
            </form>
          )}
          {wrongPassword && (
            <>
              {" "}
              <Link href="/forgot-password" className="au-textbtn">
                Reset password
              </Link>
            </>
          )}
        </AuthMessage>
      )}

      <form action={signIn} noValidate={false}>
        <input type="hidden" name="redirectTo" value={redirectTo} />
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
        <PasswordField
          extra={<Link href="/forgot-password">Forgot password?</Link>}
        />
        <AuthSubmit pendingText="Logging in">Log in</AuthSubmit>
      </form>
    </AuthShell>
  );
}
