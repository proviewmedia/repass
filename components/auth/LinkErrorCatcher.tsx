"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

// Supabase reports a bad or expired email link in the part of the address
// after #, which never reaches the server. This reads it and shows the
// matching message instead of a page that silently ignores it.
export function LinkErrorCatcher({ target = "/login" }: { target?: string }) {
  const router = useRouter();
  useEffect(() => {
    const hash = window.location.hash.slice(1);
    if (!hash) return;
    const params = new URLSearchParams(hash);
    if (params.get("error_code") || params.get("error")) {
      router.replace(`${target}?error=link_expired`);
    }
  }, [router, target]);
  return null;
}
