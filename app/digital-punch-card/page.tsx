import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter, SiteNav } from "@/components/marketing/SiteChrome";
import { INDUSTRIES } from "@/components/marketing/industries";
import { ClosingCta, FaqSection, JsonLd, SITE_URL, breadcrumbs, faqPage } from "@/components/marketing/SeoBlocks";
import "../site.css";

// A plain guide for the owner who is searching "digital punch card" or "how
// to start a loyalty program" before they are searching for a product. Advice
// here is general; anything stated as a Repass Connect feature must be true
// today.

const PATH = "/digital-punch-card";
const TITLE = "Digital punch cards: how to start a loyalty program at your shop";
const DESCRIPTION =
  "What a digital punch card is, why paper cards stop working, how many stamps to ask for, and how to get customers to join. A guide for small business owners.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: PATH },
  openGraph: { title: TITLE, description: DESCRIPTION, url: PATH, type: "article", siteName: "Repass Connect" },
};

const FAQ = [
  {
    q: "Is a digital punch card the same as a loyalty app?",
    a: "Not quite. A loyalty app is something customers download. A wallet punch card goes into Apple Wallet or Google Wallet, which are already on their phone, so there is nothing to install.",
  },
  {
    q: "Does a digital punch card work on Android?",
    a: "Yes. The same card goes into Apple Wallet on iPhone and Google Wallet on Android.",
  },
  {
    q: "Can I move customers over from my paper cards?",
    a: "Yes. Add them from your dashboard and give them the stamps they already have by hand, then they carry on from there.",
  },
  {
    q: "What does Repass Connect cost?",
    a: "$24.99 a month per location, or $249 a year, with your first month free when you go live.",
  },
];

export default function DigitalPunchCardGuide() {
  return (
    <div className="mk">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            breadcrumbs([{ name: "Digital punch cards", path: PATH }]),
            {
              "@type": "Article",
              "@id": `${SITE_URL}${PATH}#article`,
              headline: TITLE,
              description: DESCRIPTION,
              url: `${SITE_URL}${PATH}`,
              datePublished: "2026-12-21",
              dateModified: "2026-12-21",
              author: { "@id": `${SITE_URL}/#organization` },
              publisher: { "@id": `${SITE_URL}/#organization` },
              inLanguage: "en-US",
            },
            faqPage(FAQ),
          ],
        }}
      />

      <SiteNav />

      <header className="mk-hero mk-hero--pricing">
        <div className="mk-wrap">
          <p className="mk-kicker">Guide</p>
          <h1 className="mk-display mk-display--sm">Digital punch cards, and how to start one at your shop.</h1>
          <p className="mk-lede">
            A short guide for owners who want more of their customers to become regulars, and want a loyalty program
            that does not depend on a paper card.
          </p>
        </div>
      </header>

      <section className="mk-section mk-v3">
        <div className="mk-wrap">
          <article className="mk-prose">
            <h2>What a digital punch card is</h2>
            <p>
              It is the same idea as the paper card in a wallet: buy a few, get one free. The difference is where it
              lives. A digital punch card sits in your customer&apos;s phone, in Apple Wallet or Google Wallet, and
              updates itself when they earn a stamp.
            </p>

            <h2>Why paper punch cards stop working</h2>
            <p>Paper cards are cheap to print, but they ask a lot of both sides of the counter.</p>
            <ul>
              <li>Customers leave them at home, lose them, or end up with three half full cards.</li>
              <li>Staff have to find the stamp, remember to use it, and trust that every stamp is real.</li>
              <li>You never learn who your regulars are, so you cannot thank them or notice when they stop coming.</li>
            </ul>

            <h2>How many stamps to ask for</h2>
            <p>
              Keep the reward within reach. For something people buy often, like coffee or a pastry, 8 to 10 stamps is
              common, so a regular earns a reward every couple of weeks. For a bigger, less frequent purchase, like a
              haircut, 5 to 8 visits tends to feel fair. If you are not sure, start a little generous. You can change
              the number later.
            </p>

            <h2>Picking the reward</h2>
            <p>
              The best rewards are something customers already want from you: a free drink, a free cut, money off the
              next visit. Some shops add a second, smaller reward partway through so the card never feels far from paying
              off. Repass Connect lets you set rewards at more than one level.
            </p>

            <h2>Getting customers to join</h2>
            <p>
              Most people join a loyalty program because someone at the counter mentions it. Put a sign up code by the
              register, and say one line at checkout: scan this and your next one counts. With a wallet card there is
              no app to download, so joining takes seconds.
            </p>

            <h2>Letting the register do the counting</h2>
            <p>
              The best stamp is the one nobody has to remember. If you use Square, Clover, or Stripe, Repass Connect
              can add the point when a sale has a known customer on it. Without a connected register, customers scan a
              check in code on your counter, or you add the stamp from your dashboard.
            </p>

            <h2>Knowing it is working</h2>
            <p>
              Watch three things: how many customers carry your card, how many stamps go out each week, and how many
              rewards get earned. If people join but rarely earn a reward, the goal may be too far away.
            </p>

            <h2>See it for your kind of shop</h2>
            <p>
              {INDUSTRIES.map((i, n) => (
                <span key={i.slug}>
                  {n > 0 ? (n === INDUSTRIES.length - 1 ? ", and " : ", ") : ""}
                  <Link href={`/loyalty-programs/${i.slug}`}>{i.label.toLowerCase()}</Link>
                </span>
              ))}
              .
            </p>
          </article>
        </div>
      </section>

      <FaqSection title="Questions owners ask about digital punch cards." items={FAQ} grey />

      <ClosingCta line="Ready to retire the paper card? Start with a free month." />

      <SiteFooter />
    </div>
  );
}
