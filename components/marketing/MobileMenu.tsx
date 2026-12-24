"use client";

import Link from "next/link";
import { useRef } from "react";

/** The phone menu: a full screen sheet under the bar. Opens without JavaScript; the script only closes it after a tap. */
export function MobileMenu() {
  const ref = useRef<HTMLDetailsElement>(null);
  const close = () => {
    if (ref.current) ref.current.open = false;
  };
  return (
    <details
      className="mk-menu"
      ref={ref}
      onKeyDown={(e) => {
        if (e.key === "Escape") close();
      }}
    >
      <summary aria-label="Menu">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
          <path d="M4 8.5h16" />
          <path d="M4 15.5h16" />
        </svg>
      </summary>
      <div className="mk-menu-sheet" onClick={close}>
        <Link href="/#how">How it works</Link>
        <Link href="/#cards">Cards</Link>
        <Link href="/#product">Product</Link>
        <Link href="/loyalty-programs">Shops</Link>
        <Link href="/pricing">Pricing</Link>
        <Link href="/signup" className="mk-menu-small">
          Get started
        </Link>
        <Link href="/login" className="mk-menu-small">
          Log in
        </Link>
      </div>
    </details>
  );
}
