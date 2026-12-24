import type { Metadata } from "next";
import Link from "next/link";
import { setupRequestHref } from "@/lib/contact";
import { Check } from "lucide-react";
import { SiteFooter, SiteNav } from "@/components/marketing/SiteChrome";
import { ClosingCta, FaqSection } from "@/components/marketing/SeoBlocks";
import "../site.css";

export const metadata: Metadata = {
  title: "Pricing",
  description:
    "One plan for Apple Wallet and Google Wallet loyalty cards, from $24.99 a month per location, or $249 a year. Your first month is free.",
  alternates: { canonical: "/pricing" },
};

// Every line here is something the product does today.
const INCLUDED = [
  "Apple Wallet and Google Wallet cards",
  "Unlimited customers",
  "Points from Square sales",
  "Import your customers from Square",
  "Sign up and check in codes for your counter",
  "Card design with your colors, logo, and reward",
  "Lock screen updates and reward alerts",
  "Welcome email with the card inside",
  "Review link and a printable review poster",
  "No fees on your sales",
];

const QUESTIONS = [
  {
    q: "How does the free month work?",
    a: "Set up your card and try it on your own phone first. When you go live, you add a payment method and your first month is free. If you cancel before it ends, you are not charged.",
  },
  {
    q: "What does per location mean?",
    a: "Each shop location has its own card, codes, and dashboard, and its own plan.",
  },
  {
    q: "Can I pay for the year?",
    a: "Yes. The yearly plan is $249, which works out to two months free.",
  },
  {
    q: "What happens if I cancel?",
    a: "Cancel from the billing page any time. The program runs to the end of the period you have paid for, and there is no cancellation fee.",
  },
];

export default function PricingPage() {
  return (
    <div className="mk">
      <SiteNav />

      <main id="main">
        <header className="mk-tile mk-tile--white">
          <div className="mk-copy">
            <h1>One plan. Everything included.</h1>
            <p className="mk-lead">Start with a free month. No setup fee, no fees on your sales, cancel any time.</p>
          </div>
        </header>

        <div className="mk-grid">
          <section className="mk-tile mk-half mk-half--plan">
            <div className="mk-copy">
              <h2>Monthly</h2>
              <p className="mk-lead">First month free when you go live.</p>
              <div className="mk-go">
                <Link href="/signup" className="mk-btn">
                  Start your free month
                </Link>
              </div>
            </div>
            <div className="mk-art">
              <div className="mk-price">
                <b>$24.99</b>
                <span>a month per location</span>
              </div>
            </div>
          </section>
          <section className="mk-tile mk-tile--black mk-half mk-half--plan">
            <div className="mk-copy">
              <h2>Yearly</h2>
              <p className="mk-lead">Works out to two months free.</p>
              <div className="mk-go">
                <Link href="/signup" className="mk-btn">
                  Get started
                </Link>
              </div>
            </div>
            <div className="mk-art">
              <div className="mk-price">
                <b>$249</b>
                <span>a year per location</span>
              </div>
            </div>
          </section>
        </div>

        <section className="mk-tile">
          <div className="mk-copy">
            <h2>Paying through Clover?</h2>
            <p className="mk-lead">
              $35.99 a month per location, first month free. Clover adds it to your Clover bill and keeps a share of it,
              so the price is higher there. We set up Clover shops with you.
            </p>
            <div className="mk-go">
              <a href={setupRequestHref("Clover")} className="mk-btn">
                Ask about Clover
              </a>
            </div>
          </div>
        </section>

        <section className="mk-tile">
          <div className="mk-copy">
            <h2>It all comes with it.</h2>
            <p className="mk-lead">The same features on every plan.</p>
          </div>
          <div className="mk-wrap">
            <ul className="mk-list">
              {INCLUDED.map((line) => (
                <li key={line}>
                  <Check className="h-4 w-4" strokeWidth={2.4} />
                  {line}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <FaqSection title="About the plan." items={QUESTIONS} />
        <ClosingCta title="Try it on your own phone." line="Set up your card for free. Go live when you are ready." pricing={false} />
      </main>

      <SiteFooter />
    </div>
  );
}
