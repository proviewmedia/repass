import type { Metadata } from "next";
import Link from "next/link";
import { Brand } from "@/components/brand";
import "@/app/auth.css";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false, follow: true },
};

// Any address that doesn't match a page, and any notFound() call, lands here
// instead of the plain default page.
export default function NotFound() {
  return (
    <div className="au app-ui" style={{ gridTemplateColumns: "1fr" }}>
      <div className="au-main">
        <header className="au-top">
          <span className="brand">
            <Brand href="/" size={28} iconOnly />
            <span className="brand-word">Repass Connect</span>
          </span>
        </header>
        <main className="au-body">
          <h1 className="au-title">We couldn&apos;t find that page</h1>
          <p className="au-sub">
            The link may be old or mistyped. If you were looking for a shop&apos;s loyalty card, ask the shop for its
            sign up link or QR code.
          </p>
          <div className="au-content">
            <Link href="/" className="au-btn">
              Go to the home page
            </Link>
          </div>
          <div className="au-alt">
            Own a shop? <Link href="/login">Log in</Link> or <Link href="/signup">start free</Link>.
          </div>
        </main>
      </div>
    </div>
  );
}
