"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Brand } from "@/components/brand";
import "@/app/auth.css";

// Shown when a page throws while loading, instead of a blank screen. The
// error is logged so it shows up in Vercel's logs with its digest, which
// matches the server side entry for the same failure.
export default function RouteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("[page error]", error.digest ?? "", error);
  }, [error]);

  return (
    <div className="au app-ui" style={{ gridTemplateColumns: "1fr" }}>
      <div className="au-main">
        <header className="au-top">
          <span className="brand">
            <Brand href={null} size={28} iconOnly />
            <span className="brand-word">Repass Connect</span>
          </span>
        </header>
        <main className="au-body" role="alert">
          <h1 className="au-title">Something went wrong</h1>
          <p className="au-sub">
            This page didn&apos;t load. Try again, and if it keeps happening, wait a minute before trying once more.
          </p>
          <div className="au-content">
            <button type="button" className="au-btn" onClick={() => reset()}>
              Try again
            </button>
          </div>
          <div className="au-alt">
            <Link href="/">Back to the home page</Link>
          </div>
        </main>
      </div>
    </div>
  );
}
