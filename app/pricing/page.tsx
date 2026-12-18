import type { Metadata } from "next";
import Link from "next/link";
import { Check } from "lucide-react";
import { SiteFooter, SiteNav, arrow } from "@/components/marketing/SiteChrome";
import "../site.css";

export const metadata: Metadata = {
  title: "Pricing",
  description:
    "One plan for Apple Wallet and Google Wallet loyalty cards: $24.99 a month per location, or $249 a year. Your first month is free.",
  alternates: { canonical: "/pricing" },
};

// Every line here is something the product does today.
const INCLUDED = [
  "Apple Wallet and Google Wallet cards",
  "Unlimited customers",
  "Points from Square, Clover, and Stripe sales",
  "Import your customers from Square, Clover, or Stripe",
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

      <header className="mk-hero mk-hero--pricing">
        <div className="mk-wrap">
          <p className="mk-kicker">Pricing</p>
          <h1 className="mk-display mk-display--sm">One plan. Everything included.</h1>
          <p className="mk-lede">Start with a free month. No setup fee, no fees on your sales, cancel any time.</p>
        </div>
      </header>

      <section className="mk-plan-wrap">
        <div className="mk-wrap">
          <div className="mk-plan">
            <div className="mk-plan-price">
              <p className="mk-plan-name">Repass</p>
              <p className="mk-plan-amount">
                <b>$24.99</b>
                <span>a month per location</span>
              </p>
              <p className="mk-plan-alt">or $249 a year, two months free</p>
              <Link href="/signup" className="mk-btn mk-plan-btn">
                Start your free month {arrow}
              </Link>
              <p className="mk-plan-note">First month free when you go live. Payments handled by Stripe.</p>
            </div>
            <ul className="mk-plan-list">
              {INCLUDED.map((line) => (
                <li key={line}>
                  <Check className="h-4 w-4" strokeWidth={2.4} />
                  {line}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="mk-section mk-section--grey">
        <div className="mk-wrap mk-faq-grid">
          <div className="mk-head">
            <p className="mk-kicker">Questions</p>
            <h2 className="mk-title">Questions about the plan.</h2>
          </div>
          <div className="mk-faq">
            {QUESTIONS.map((item) => (
              <details key={item.q} className="mk-faq-item">
                <summary>{item.q}</summary>
                <p>{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}
