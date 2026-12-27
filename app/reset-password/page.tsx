import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthMessage, AuthShell } from "@/components/auth/AuthShell";
import { AuthSubmit, PasswordField } from "@/components/auth/AuthFields";
import { authErrorMessage, MIN_PASSWORD_LENGTH } from "@/lib/auth-messages";
import { createClient } from "@/lib/supabase/server";
import { twoStepState } from "@/lib/two-step";
import { updatePassword } from "./actions";

export const metadata: Metadata = { title: "Pick a new password" };
export const dynamic = "force-dynamic";

export default async function ResetPasswordPage({ searchParams: searchParamsPromise }: { searchParams: Promise<{ error?: string }> }) {
  const searchParams = await searchParamsPromise;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Only reachable from the link in a reset email, which signs the owner in
  // for this one step.
  if (!user) redirect("/forgot-password?error=session_missing");

  // Changing the password needs the code too, on accounts that use one.
  if ((await twoStepState(supabase, user)) === "needed") redirect("/login/verify?redirectTo=/reset-password");

  const error = authErrorMessage(searchParams.error);

  return (
    <AuthShell
      title="Pick a new password"
      subtitle={
        <>
          For <b>{user.email}</b>. You&apos;ll stay logged in on this device.
        </>
      }
    >
      {error && <AuthMessage tone="error">{error}</AuthMessage>}
      <form action={updatePassword}>
        <PasswordField label="New password" autoComplete="new-password" showRule minLength={MIN_PASSWORD_LENGTH} />
        <PasswordField label="Type it again" name="confirm" autoComplete="new-password" />
        <AuthSubmit pendingText="Saving">Save new password</AuthSubmit>
      </form>
    </AuthShell>
  );
}
