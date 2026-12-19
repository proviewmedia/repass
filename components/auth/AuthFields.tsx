"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { Eye, EyeOff, Loader2 } from "lucide-react";

/** A labelled text field in the auth style. */
export function AuthField({
  label,
  hint,
  ...input
}: React.InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: React.ReactNode }) {
  return (
    <label className="au-field">
      <span className="au-label">{label}</span>
      <input className="au-input" {...input} />
      {hint && <span className="au-hint">{hint}</span>}
    </label>
  );
}

/** A password field with a show and hide button, and an optional live length check. */
export function PasswordField({
  label = "Password",
  name = "password",
  autoComplete = "current-password",
  showRule = false,
  minLength = 8,
  extra,
}: {
  label?: string;
  name?: string;
  autoComplete?: string;
  showRule?: boolean;
  minLength?: number;
  extra?: React.ReactNode;
}) {
  const [visible, setVisible] = useState(false);
  const [value, setValue] = useState("");
  const long = value.length >= minLength;
  return (
    <div className="au-field">
      <span className="au-label-row">
        <label className="au-label" htmlFor={name}>
          {label}
        </label>
        {extra}
      </span>
      <span className="au-pass">
        <input
          id={name}
          className="au-input"
          type={visible ? "text" : "password"}
          name={name}
          required
          minLength={showRule ? minLength : undefined}
          autoComplete={autoComplete}
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
        <button
          type="button"
          className="au-eye"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
        >
          {visible ? <EyeOff className="h-[18px] w-[18px]" /> : <Eye className="h-[18px] w-[18px]" />}
        </button>
      </span>
      {showRule && (
        <span className={`au-hint${value ? (long ? " is-ok" : " is-short") : ""}`}>
          {value && long ? "Looks good." : `At least ${minLength} characters.`}
        </span>
      )}
    </div>
  );
}

/** The main button. Shows a spinner and blocks a second tap while its form is sending. */
export function AuthSubmit({
  children,
  pendingText,
  variant = "primary",
}: {
  children: React.ReactNode;
  pendingText: string;
  variant?: "primary" | "quiet";
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      className={variant === "primary" ? "au-btn" : "au-btn au-btn--quiet"}
      disabled={pending}
      aria-busy={pending}
    >
      {pending ? (
        <>
          <Loader2 className="h-4 w-4 animate-spin" /> {pendingText}
        </>
      ) : (
        children
      )}
    </button>
  );
}
