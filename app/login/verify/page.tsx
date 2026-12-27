import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { signOut } from "@/app/dashboard/actions";
import { AuthField, AuthSubmit } from "@/components/auth/AuthFields";
import { AuthMessage, AuthShell } from "@/components/auth/AuthShell";
import { CONTACT_EMAIL } from "@/lib/contact";
import { authErrorMessage } from "@/lib/auth-messages";
import { safeRedirectPath } from "@/lib/safe-redirect";
import { createClient } from "@/lib/supabase/server";
import { twoStepState } from "@/lib/two-step";
import { verifyCode } from "./actions";

export const metadata: Metadata = { title: "Enter your code" };
export const dynamic = "force-dynamic";

export default async function VerifyPage({
  searchParams: searchParamsPromise,
}: {
  searchParams: Promise<{ error?: string; redirectTo?: string }>;
}) {
  const searchParams = await searchParamsPromise;
  const redirectTo = safeRedirectPath(searchParams.redirectTo);
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  if ((await twoStepState(supabase, user)) !== "needed") redirect(redirectTo);

  const error = authErrorMessage(searchParams.error);

  return (
    <AuthShell
      aside="security"
      title="Enter your code"
      subtitle="Open your authenticator app and type the 6 digit code for Repass Connect."
      footer={
        <>
          Lost your phone? Email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> from the address you log in with.
        </>
      }
    >
      {error && <AuthMessage tone="error">{error}</AuthMessage>}
      <form action={verifyCode}>
        <input type="hidden" name="redirectTo" value={redirectTo} />
        <AuthField
          label="6 digit code"
          name="code"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={7}
          required
          autoFocus
        />
        <AuthSubmit pendingText="Checking">Continue</AuthSubmit>
      </form>
      <form action={signOut}>
        <AuthSubmit variant="quiet" pendingText="Logging out">
          Use a different account
        </AuthSubmit>
      </form>
    </AuthShell>
  );
}
