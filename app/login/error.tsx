"use client";

import Link from "next/link";
import { AuthErrorScreen } from "@/components/auth/AuthErrorScreen";

// Shown when the form can't reach the server at all (no signal, a dropped
// connection, or Repass itself is down), instead of a blank page.
export default function AuthRouteError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <AuthErrorScreen reset={reset} home={<Link href="/">Back to the home page</Link>} />;
}
