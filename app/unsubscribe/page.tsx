import type { Metadata } from "next";
import Link from "next/link";
import { AuthMessage, AuthShell } from "@/components/auth/AuthShell";
import { AuthSubmit } from "@/components/auth/AuthFields";
import { CONTACT_EMAIL } from "@/lib/contact";
import { verifyOptOutToken } from "@/lib/email-opt-out";
import { confirmUnsubscribe } from "./actions";

export const metadata: Metadata = { title: "Unsubscribe", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// Where the unsubscribe link in Repass's marketing email lands. It asks for
// one press instead of opting out on open, because some mail apps open every
// link in an email to check it for safety. Mail apps' own unsubscribe button
// skips this page and posts to /api/unsubscribe.
export default async function UnsubscribePage({
  searchParams: searchParamsPromise,
}: {
  searchParams: Promise<{ t?: string; done?: string; error?: string }>;
}) {
  const searchParams = await searchParamsPromise;
  const token = searchParams.t ?? "";
  const email = verifyOptOutToken(token);

  if (!email) {
    return (
      <AuthShell title="That link didn't work" subtitle="It may have been cut off when it was copied.">
        <p className="au-sub">
          Open the unsubscribe link from the email again, or write to <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> and
          we&apos;ll take you off by hand.
        </p>
      </AuthShell>
    );
  }

  if (searchParams.done) {
    return (
      <AuthShell
        title="You're unsubscribed"
        subtitle={
          <>
            We won&apos;t send <b>{email}</b> reminders or other marketing email again.
          </>
        }
        footer={<Link href="/">Go to the home page</Link>}
      >
        <p className="au-sub">You&apos;ll still get emails you ask for, like password resets and login codes.</p>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Unsubscribe from Repass emails"
      subtitle={
        <>
          Stop reminders and other marketing email to <b>{email}</b>.
        </>
      }
    >
      {searchParams.error && <AuthMessage tone="error">That didn&apos;t go through. Please try again in a moment.</AuthMessage>}
      <form action={confirmUnsubscribe}>
        <input type="hidden" name="t" value={token} />
        <AuthSubmit pendingText="Unsubscribing">Unsubscribe</AuthSubmit>
      </form>
    </AuthShell>
  );
}
