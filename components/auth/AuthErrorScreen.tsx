"use client";

import { Brand } from "@/components/brand";
import "@/app/auth.css";

export function AuthErrorScreen({ reset, home }: { reset: () => void; home: React.ReactNode }) {
  return (
    <div className="au app-ui" style={{ gridTemplateColumns: "1fr" }}>
      <div className="au-main">
        <header className="au-top">
          <span className="brand">
            <Brand href={null} size={28} iconOnly />
            <span className="brand-word">Repass Connect</span>
          </span>
        </header>
        <main className="au-body">
          <h1 className="au-title">We couldn&apos;t reach Repass</h1>
          <p className="au-sub">
            Check your connection, then try again. Nothing you entered was saved, so you may need to type it once
            more.
          </p>
          <div className="au-content">
            <button type="button" className="au-btn" onClick={() => reset()}>
              Try again
            </button>
          </div>
          <div className="au-alt">{home}</div>
        </main>
      </div>
    </div>
  );
}
