import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter, SiteNav, arrow } from "@/components/marketing/SiteChrome";
import { CardGallery } from "@/components/marketing/CardGallery";
import { shopById, shopCard } from "@/components/marketing/shops";
import { INDUSTRIES } from "@/components/marketing/industries";
import {
  ClosingCta,
  FaqSection,
  JsonLd,
  PointTiles,
  SITE_URL,
  breadcrumbs,
  faqPage,
} from "@/components/marketing/SeoBlocks";
import "../site.css";

// The local page for the Brazos Valley. Everything here must stay true: no
// local customers, testimonials, office address, or "serving since" claims
// until they exist. It describes the product and who it is made for.

const PATH = "/college-station-bryan-tx";
const TITLE = "Customer loyalty program for College Station and Bryan, TX businesses";
const DESCRIPTION =
  "Digital punch cards for Bryan and College Station shops, in Apple Wallet and Google Wallet. Works with Square, Clover, and Stripe. First month free.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: PATH },
  openGraph: { title: TITLE, description: DESCRIPTION, url: PATH, type: "website", siteName: "Repass Connect" },
};

const FAQ = [
  {
    q: "Can a shop in Bryan or College Station sign up today?",
    a: "Yes. Setup happens online. Design your card, send it to your own phone to try it, and go live when you are ready. Your first month is free.",
  },
  {
    q: "Which registers does it work with?",
    a: "Square, Clover, and Stripe. If your counter runs on something else, the check in code and the dashboard both work with no register connected.",
  },
  {
    q: "Do my customers need to download an app?",
    a: "No. The card goes into Apple Wallet or Google Wallet, which are already on their phone. Students, locals, and game day visitors can all join at the counter in seconds.",
  },
  {
    q: "What does it cost?",
    a: "$24.99 a month per location, or $249 a year. No setup fee and no fees on your sales.",
  },
];

export default async function BrazosValleyPage() {
  const gallery = await Promise.all(["cafe", "barber", "bakery"].map((id) => shopCard(shopById(id))));

  return (
    <div className="mk">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            breadcrumbs([{ name: "College Station and Bryan", path: PATH }]),
            {
              // A service offered to businesses in these places. Deliberately not
              // LocalBusiness: there is no storefront or local address to list.
              "@type": "Service",
              "@id": `${SITE_URL}${PATH}#service`,
              name: "Digital loyalty cards for local businesses",
              serviceType: "Customer loyalty program software",
              provider: { "@id": `${SITE_URL}/#organization` },
              url: `${SITE_URL}${PATH}`,
              areaServed: [
                { "@type": "City", name: "College Station", containedInPlace: { "@type": "State", name: "Texas" } },
                { "@type": "City", name: "Bryan", containedInPlace: { "@type": "State", name: "Texas" } },
                { "@type": "AdministrativeArea", name: "Brazos County, Texas" },
              ],
              offers: { "@type": "Offer", price: "24.99", priceCurrency: "USD", category: "subscription" },
            },
            faqPage(FAQ),
          ],
        }}
      />

      <SiteNav />

      <header className="mk-hero mk-hero--pricing">
        <div className="mk-wrap">
          <p className="mk-kicker">Bryan, College Station, and the Brazos Valley</p>
          <h1 className="mk-display mk-display--sm">A loyalty card for the shops of Bryan and College Station.</h1>
          <p className="mk-lede">
            A digital punch card for the independent coffee shops, barbers, bakeries, gyms, and boutiques of Brazos
            County. It lives in Apple Wallet and Google Wallet, and your register adds the stamps.
          </p>
          <div className="mk-hero-cta">
            <Link href="/signup" className="mk-btn">
              Start your free month {arrow}
            </Link>
            <Link href="/pricing" className="mk-link">
              See pricing {arrow}
            </Link>
          </div>
        </div>
      </header>

      <section className="mk-section mk-section--grey mk-v3">
        <div className="mk-wrap">
          <div className="mk-head">
            <p className="mk-kicker">Made for a college town</p>
            <h2 className="mk-title">Turn first visits into regulars, every semester.</h2>
            <p className="mk-body">
              From Northgate to Downtown Bryan and Century Square, a lot of your customers are new each fall. A card
              they add in seconds, and carry in the phone they already have, gives them a reason to come back.
            </p>
          </div>
          <PointTiles
            points={[
              {
                title: "New faces every August.",
                text: "Students scan the code by your register and your card is in their wallet before their order is up. No app, no paper card to lose by October.",
              },
              {
                title: "Game day crowds, then a quiet Tuesday.",
                text: "A stamp on a busy Saturday and a lock screen nudge when a reward is close give people a reason to come back on the slow days too.",
              },
              {
                title: "The locals who never left.",
                text: "Your longtime regulars get the same card, and you can bring them in from Square, Clover, or Stripe with one import.",
              },
            ]}
          />
        </div>
      </section>

      <section className="mk-section mk-v3">
        <div className="mk-wrap">
          <div className="mk-head">
            <p className="mk-kicker">Your colors, your logo, your reward</p>
            <h2 className="mk-title">What your card could look like.</h2>
            <p className="mk-body">Stamps, points, or money off. Switch between iPhone and Android to see each one.</p>
          </div>
          <CardGallery cards={gallery} />
          <p className="mk-fine">The shops above are made up for these examples.</p>
        </div>
      </section>

      <FaqSection title="Questions from Brazos Valley shops." items={FAQ} grey />

      <section className="mk-section mk-v3">
        <div className="mk-wrap">
          <div className="mk-head">
            <p className="mk-kicker">By kind of shop</p>
            <h2 className="mk-title">See how it works for yours.</h2>
          </div>
          <div className="mk-related">
            {INDUSTRIES.map((i) => (
              <Link key={i.slug} href={`/loyalty-programs/${i.slug}`}>
                {i.label}
              </Link>
            ))}
            <Link href="/digital-punch-card">How digital punch cards work</Link>
          </div>
        </div>
      </section>

      <ClosingCta line="Your regulars in Bryan and College Station are already here. Give them a card they will keep." />

      <SiteFooter />
    </div>
  );
}
