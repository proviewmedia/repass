import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthMessage, AuthShell } from "@/components/auth/AuthShell";
import { isCurrentUserAdmin } from "@/lib/admin";
import { createClient } from "@/lib/supabase/server";
import { twoStepState } from "@/lib/two-step";
import { SetUpForm, TurnOffForm } from "./TwoStepForms";

export const metadata: Metadata = { title: "Two-step login" };
export const dynamic = "force-dynamic";

// Its own page, outside the dashboard, because an admin may not have a shop.
export default async function TwoStepPage({
  searchParams: searchParamsPromise,
}: {
  searchParams: Promise<{ on?: string; off?: string; admin?: string }>;
}) {
  const searchParams = await searchParamsPromise;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?redirectTo=/two-step");
  const state = await twoStepState(supabase, user);
  if (state === "needed") redirect("/login/verify?redirectTo=/two-step");

  const on = state === "passed";
  const isAdmin = await isCurrentUserAdmin();

  return (
    <AuthShell
      aside="security"
      title={on ? "Two-step login is on" : "Turn on two-step login"}
      subtitle={
        on ? (
          <>
            Logging in as <b>{user.email}</b> takes your password and a code from your phone.
          </>
        ) : (
          "After your password, you'll type a short code from an app on your phone. Someone who gets hold of your password still can't get in."
        )
      }
      footer={isAdmin && on ? <Link href="/admin">Go to admin</Link> : <Link href="/dashboard">Back to your dashboard</Link>}
    >
      {searchParams.on && on && (
        <AuthMessage tone="success">You&apos;re set. We&apos;ll ask for a code the next time you log in.</AuthMessage>
      )}
      {searchParams.off && !on && <AuthMessage tone="info">Two-step login is off. Your password is enough again.</AuthMessage>}
      {searchParams.admin && !on && (
        <AuthMessage tone="info">The admin pages show every shop&apos;s customers, so they need two-step login.</AuthMessage>
      )}
      {on ? (
        <details className="au-more">
          <summary>Turn it off</summary>
          <p>Type a code from your app to confirm.{isAdmin && " You won't be able to open the admin pages without it."}</p>
          <TurnOffForm />
        </details>
      ) : (
        <SetUpForm />
      )}
    </AuthShell>
  );
}
