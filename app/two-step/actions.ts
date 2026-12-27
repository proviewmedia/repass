"use server";

import { redirect } from "next/navigation";
import QRCode from "qrcode";
import { authErrorMessage, codeForAuthError } from "@/lib/auth-messages";
import { createClient } from "@/lib/supabase/server";
import { cleanCode, hasTwoStep } from "@/lib/two-step";

export interface SetupState {
  factorId?: string;
  qr?: string;
  secret?: string;
  error?: string;
}

async function signedIn() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?redirectTo=/two-step");
  return { supabase, user };
}

const wrongCode = authErrorMessage("wrong_code")!;

/** Makes a new secret and the QR code for it. Nothing changes until the first code is confirmed. */
export async function startSetup(): Promise<SetupState> {
  const { supabase, user } = await signedIn();
  if (hasTwoStep(user)) redirect("/two-step");

  // Clear any earlier try that was never finished.
  for (const factor of user.factors ?? []) {
    if (factor.status !== "verified") await supabase.auth.mfa.unenroll({ factorId: factor.id });
  }
  const { data, error } = await supabase.auth.mfa.enroll({
    factorType: "totp",
    friendlyName: "Authenticator app",
    issuer: "Repass Connect",
  });
  if (error || !data) {
    console.error("[two-step] could not start", error);
    return { error: authErrorMessage(codeForAuthError(error))! };
  }
  return {
    factorId: data.id,
    qr: await QRCode.toDataURL(data.totp.uri, { width: 400, margin: 1 }),
    secret: data.totp.secret,
  };
}

/** Turns it on, once a code shows the app was set up right. */
export async function finishSetup(state: SetupState, formData: FormData): Promise<SetupState> {
  const { supabase } = await signedIn();
  const code = cleanCode(formData.get("code"));
  if (!state.factorId || !code) return { ...state, error: wrongCode };
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: state.factorId, code });
  if (error) return { ...state, error: authErrorMessage(codeForAuthError(error))! };
  redirect("/two-step?on=1");
}

/** Turns it off. Asks for a code again, so an unlocked computer isn't enough. */
export async function turnOff(_state: SetupState, formData: FormData): Promise<SetupState> {
  const { supabase, user } = await signedIn();
  const code = cleanCode(formData.get("code"));
  const factors = (user.factors ?? []).filter((f) => f.status === "verified");
  if (!code) return { error: wrongCode };

  let failure: SetupState | null = { error: wrongCode };
  for (const factor of factors) {
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code });
    if (!error) {
      failure = null;
      break;
    }
    failure = { error: authErrorMessage(codeForAuthError(error))! };
  }
  if (failure) return failure;

  for (const factor of factors) {
    const { error } = await supabase.auth.mfa.unenroll({ factorId: factor.id });
    if (error) {
      console.error("[two-step] could not turn off", error);
      return { error: authErrorMessage(codeForAuthError(error))! };
    }
  }
  await supabase.auth.refreshSession();
  redirect("/two-step?off=1");
}
