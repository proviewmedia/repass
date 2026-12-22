import Link from "next/link";
import { Brand } from "@/components/brand";

/** The top bar shared by every marketing page. */
export function SiteNav() {
  return (
    <nav className="mk-nav">
      <div className="mk-wrap mk-nav-inner">
        <Link href="/" className="brand mk-nav-brand" aria-label="Repass Connect home">
          <Brand href={null} size={30} iconOnly />
          <span className="brand-word">
            Repass<span className="mk-brand-tail"> Connect</span>
          </span>
        </Link>
        <div className="mk-nav-links">
          <Link href="/#how">How it works</Link>
          <Link href="/#cards">Cards</Link>
          <Link href="/#product">Product</Link>
          <Link href="/pricing">Pricing</Link>
          <Link href="/login" className="mk-nav-quiet">
            Log in
          </Link>
          <Link href="/signup" className="mk-btn mk-btn--sm">
            Get started
          </Link>
        </div>
      </div>
    </nav>
  );
}

/** The footer shared by every marketing page. */
export function SiteFooter() {
  return (
    <footer className="mk-foot">
      <div className="mk-wrap">
        <div className="mk-foot-grid">
          <div className="mk-foot-brand">
            <Brand href={null} size={26} />
            <p>Apple Wallet and Google Wallet loyalty cards for local shops.</p>
          </div>
          <div className="mk-foot-cols">
            <div>
              <h4>Repass</h4>
              <Link href="/#how">How it works</Link>
              <Link href="/#cards">Cards</Link>
              <Link href="/#product">Product</Link>
              <Link href="/pricing">Pricing</Link>
            </div>
            <div>
              <h4>Loyalty programs</h4>
              <Link href="/loyalty-programs/coffee-shops">Coffee shops</Link>
              <Link href="/loyalty-programs/barbershops">Barbershops</Link>
              <Link href="/loyalty-programs/bakeries">Bakeries</Link>
              <Link href="/loyalty-programs">All kinds of shops</Link>
              <Link href="/digital-punch-card">Digital punch cards</Link>
              <Link href="/college-station-bryan-tx">Bryan and College Station</Link>
            </div>
            <div>
              <h4>Account</h4>
              <Link href="/signup">Get started</Link>
              <Link href="/login">Log in</Link>
              <a href="mailto:hello@proviewmedia.co">Contact</a>
            </div>
            <div>
              <h4>Legal</h4>
              <Link href="/terms">Terms of Service</Link>
              <Link href="/privacy">Privacy Notice</Link>
            </div>
          </div>
        </div>
        <div className="mk-foot-bottom">© 2026 Proview Media Co.</div>
      </div>
    </footer>
  );
}

export const arrow = (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);
