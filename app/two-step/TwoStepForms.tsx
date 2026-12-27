"use client";

import { useActionState } from "react";
import { AuthField, AuthSubmit } from "@/components/auth/AuthFields";
import { AuthMessage } from "@/components/auth/AuthShell";
import { finishSetup, startSetup, turnOff, type SetupState } from "./actions";

function CodeField() {
  return (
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
  );
}

export function SetUpForm() {
  const [setup, start] = useActionState<SetupState>(startSetup, {});
  if (setup.factorId) return <ConfirmForm setup={setup} />;
  return (
    <form action={start}>
      {setup.error && <AuthMessage tone="error">{setup.error}</AuthMessage>}
      <AuthSubmit pendingText="Getting your code">Turn on two-step login</AuthSubmit>
    </form>
  );
}

function ConfirmForm({ setup }: { setup: SetupState }) {
  const [state, confirm] = useActionState(finishSetup, setup);
  return (
    <form action={confirm}>
      <ol className="au-setup">
        <li>Open an authenticator app on your phone, such as Google Authenticator, 1Password or Apple Passwords.</li>
        <li>Add a new account and scan this code.</li>
        <li>Type the 6 digits the app shows.</li>
      </ol>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={setup.qr} alt="QR code to scan with your authenticator app" width={200} height={200} className="au-qr" />
      <p className="au-setup-key">
        Can&apos;t scan it? Type this key into the app instead: <code>{setup.secret}</code>
      </p>
      {state.error && <AuthMessage tone="error">{state.error}</AuthMessage>}
      <CodeField />
      <AuthSubmit pendingText="Checking">Finish</AuthSubmit>
    </form>
  );
}

export function TurnOffForm() {
  const [state, action] = useActionState<SetupState, FormData>(turnOff, {});
  return (
    <form action={action}>
      {state.error && <AuthMessage tone="error">{state.error}</AuthMessage>}
      <CodeField />
      <AuthSubmit variant="quiet" pendingText="Turning off">
        Turn off two-step login
      </AuthSubmit>
    </form>
  );
}
