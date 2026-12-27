import { CONTACT_EMAIL } from "@/lib/contact";
import Link from "next/link";
import { Brand } from "@/components/brand";
import { MobileMenu } from "./MobileMenu";

/** The top bar shared by every marketing page. */
export function SiteNav() {
  return (
    <>
      <a className="mk-skip" href="#main">
        Skip to content
      </a>
      <nav className="mk-nav" aria-label="Main">
        <div className="mk-wrap mk-nav-inner">
          <Link href="/" className="brand mk-nav-brand" aria-label="Repass Connect home">
            <Brand href={null} size={24} iconOnly />
            <span className="brand-word">Repass Connect</span>
          </Link>
          <div className="mk-nav-links">
            <Link href="/#how">How it works</Link>
            <Link href="/#cards">Cards</Link>
            <Link href="/#product">Product</Link>
            <Link href="/loyalty-programs">Shops</Link>
            <Link href="/pricing">Pricing</Link>
            <Link href="/login">Log in</Link>
            <Link href="/signup" className="mk-nav-go">
              Get started
            </Link>
          </div>
          <MobileMenu />
        </div>
      </nav>
    </>
  );
}

/** The two buttons most tiles end with. */
export function StartButtons({ pricing = true }: { pricing?: boolean }) {
  return (
    <div className="mk-go">
      <Link href="/signup" className="mk-btn">
        Start your free month
      </Link>
      {pricing && (
        <Link href="/pricing" className="mk-ghost">
          See pricing
        </Link>
      )}
    </div>
  );
}

/** The footer shared by every marketing page. */
export function SiteFooter() {
  return (
    <footer className="mk-foot">
      <div className="mk-wrap">
        <div className="mk-foot-small">
          <p>First month free when you go live, then from $24.99 a month per location, or $249 a year.</p>
          <p>The shops and people shown on this site are made up for the examples.</p>
          <p>
            Apple Wallet and iPhone are trademarks of Apple Inc. Google Wallet and Android are trademarks of Google LLC.
            Square, Shopify, Clover, and Stripe are trademarks of their owners. Repass Connect is independent and is not endorsed
            by any of them.
          </p>
        </div>
        <div className="mk-foot-cols">
          <div>
            <h3>Repass Connect</h3>
            <Link href="/#how">How it works</Link>
            <Link href="/#cards">Cards</Link>
            <Link href="/#product">Product</Link>
            <Link href="/pricing">Pricing</Link>
          </div>
          <div>
            <h3>Loyalty programs</h3>
            <Link href="/loyalty-programs/coffee-shops">Coffee shops</Link>
            <Link href="/loyalty-programs/barbershops">Barbershops</Link>
            <Link href="/loyalty-programs/bakeries">Bakeries</Link>
            <Link href="/loyalty-programs">All kinds of shops</Link>
          </div>
          <div>
            <h3>Learn</h3>
            <Link href="/digital-punch-card">Digital punch cards</Link>
            <Link href="/college-station-bryan-tx">Bryan and College Station</Link>
          </div>
          <div>
            <h3>Account</h3>
            <Link href="/signup">Get started</Link>
            <Link href="/login">Log in</Link>
            <a href={`mailto:${CONTACT_EMAIL}`}>Contact</a>
          </div>
        </div>
        <div className="mk-foot-bottom">
          <span>© 2026 Proview Media Co.</span>
          <Link href="/privacy">Privacy Notice</Link>
          <Link href="/terms">Terms of Service</Link>
          <Link href="/data-agreement">Data Agreement</Link>
        </div>
      </div>
    </footer>
  );
}
