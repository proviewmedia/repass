// Every sign in, sign up and password reset outcome the owner can land on,
// in plain words. Server actions redirect with a short code (?error=... or
// ?notice=...) instead of Supabase's raw message, so the wording lives in one
// place and nothing Supabase says ever reaches the page unfiltered.

import type { AuthError } from "@supabase/supabase-js";

export type AuthErrorCode =
  | "missing_fields"
  | "invalid_email"
  | "invalid_credentials"
  | "email_not_confirmed"
  | "weak_password"
  | "leaked_password"
  | "password_mismatch"
  | "same_password"
  | "account_exists"
  | "rate_limit"
  | "email_rate_limit"
  | "signup_disabled"
  | "link_expired"
  | "link_other_browser"
  | "session_missing"
  | "wrong_code"
  | "unavailable"
  | "unknown";

export const AUTH_ERRORS: Record<AuthErrorCode, string> = {
  missing_fields: "Enter your email and password.",
  invalid_email: "That email doesn't look right. Check it and try again.",
  invalid_credentials: "That email and password don't match. Check for a typo, or reset your password.",
  email_not_confirmed: "Confirm your email first. Tap the link we sent when you signed up, or send a new one below.",
  weak_password: "Use at least 8 characters. A few words, numbers or symbols together make it stronger.",
  leaked_password: "That password has shown up in a known data leak. Pick a different one.",
  password_mismatch: "The two passwords don't match.",
  same_password: "That's your current password. Pick a new one.",
  account_exists: "There's already an account with this email. Log in instead, or reset your password.",
  rate_limit: "Too many tries in a row. Wait a minute, then try again.",
  email_rate_limit: "We've sent several emails to this address just now. Wait a few minutes, then try again.",
  signup_disabled: "New sign ups are paused right now. Try again a little later.",
  link_expired: "That link has expired or was already used. If you already confirmed your email, just log in.",
  link_other_browser: "Open the reset link in the same browser where you asked for it, or ask for a new one below.",
  session_missing: "Your reset link has run out. Ask for a new one below.",
  wrong_code: "That code didn't match. Codes change every 30 seconds, so try the one showing now.",
  unavailable: "We couldn't reach Repass just now. Check your connection and try again.",
  unknown: "Something went wrong on our side. Try again in a moment.",
};

export type AuthNoticeCode =
  | "confirmed"
  | "signed_out"
  | "password_updated"
  | "resent"
  | "reset_sent";

export const AUTH_NOTICES: Record<AuthNoticeCode, string> = {
  confirmed: "Your email is confirmed. Log in to set up your card.",
  signed_out: "You're logged out. See you soon.",
  password_updated: "Your password is updated. Log in with the new one.",
  resent: "Sent again. Check your inbox, and your spam folder just in case.",
  reset_sent: "Check your inbox for a reset link.",
};

export function authErrorMessage(code: string | undefined): string | null {
  if (!code) return null;
  return (AUTH_ERRORS as Record<string, string>)[code] ?? AUTH_ERRORS.unknown;
}

export function authNoticeMessage(code: string | undefined): string | null {
  if (!code) return null;
  return (AUTH_NOTICES as Record<string, string>)[code] ?? null;
}

/** Supabase's error codes (https://supabase.com/docs/guides/auth/debugging/error-codes) to ours. */
export function codeForAuthError(error: AuthError | null | undefined): AuthErrorCode {
  if (!error) return "unknown";
  const code = (error as AuthError & { code?: string }).code;
  const reasons = (error as AuthError & { reasons?: string[] }).reasons;
  switch (code) {
    case "invalid_credentials":
      return "invalid_credentials";
    case "email_not_confirmed":
      return "email_not_confirmed";
    case "weak_password":
      return reasons?.includes("pwned") ? "leaked_password" : "weak_password";
    case "same_password":
      return "same_password";
    case "user_already_exists":
    case "email_exists":
      return "account_exists";
    case "email_address_invalid":
    case "validation_failed":
      return "invalid_email";
    case "over_request_rate_limit":
      return "rate_limit";
    case "over_email_send_rate_limit":
      return "email_rate_limit";
    case "signup_disabled":
    case "email_provider_disabled":
      return "signup_disabled";
    case "otp_expired":
    case "flow_state_expired":
    case "flow_state_not_found":
    case "bad_code_verifier":
      return "link_expired";
    case "mfa_verification_failed":
    case "mfa_verification_rejected":
    case "mfa_challenge_expired":
      return "wrong_code";
    case "session_not_found":
    case "session_expired":
      return "session_missing";
  }
  if (error.status === 429) return "rate_limit";
  if (!error.status || error.status >= 500 || error.name === "AuthRetryableFetchError") return "unavailable";
  return "unknown";
}

/** A loose check, only to catch obvious typos before asking Supabase. */
export function looksLikeEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export const MIN_PASSWORD_LENGTH = 8;
