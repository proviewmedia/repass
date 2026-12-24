import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter, SiteNav, StartButtons } from "@/components/marketing/SiteChrome";
import { CardGallery } from "@/components/marketing/CardGallery";
import { WalletCard } from "@/components/marketing/WalletCard";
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
  pageMeta,
} from "@/components/marketing/SeoBlocks";
import "../site.css";

// The local page for the Brazos Valley. Everything here must stay true: no
// local customers, testimonials, office address, or "serving since" claims
// until they exist. It describes the product and who it is made for.

const PATH = "/college-station-bryan-tx";
const TITLE = "Customer loyalty program for College Station and Bryan, TX businesses";
const DESCRIPTION =
  "Digital punch cards for Bryan and College Station shops, in Apple Wallet and Google Wallet. Works with Square. First month free.";

export const metadata: Metadata = pageMeta({ title: TITLE, description: DESCRIPTION, path: PATH });

const FAQ = [
  {
    q: "Can a shop in Bryan or College Station sign up today?",
    a: "Yes. Setup happens online. Design your card, send it to your own phone to try it, and go live when you are ready. Your first month is free.",
  },
  {
    q: "Which registers does it work with?",
    a: "Square connects from your dashboard. For Shopify, Clover, or Stripe, contact us about setup. If your counter runs on something else, the check in code and the dashboard both work with no register connected.",
  },
  {
    q: "Do my customers need to download an app?",
    a: "No. The card goes into Apple Wallet or Google Wallet, which are already on their phone. Students, locals, and game day visitors can all join at the counter in seconds.",
  },
  {
    q: "What does it cost?",
    a: "From $24.99 a month per location, or $249 a year. No setup fee and no fees on your sales.",
  },
];

export default async function BrazosValleyPage() {
  const gallery = await Promise.all(["cafe", "barber", "bakery"].map((id) => shopCard(shopById(id))));

  const [gym, boutique, florist] = await Promise.all(["gym", "boutique", "florist"].map((id) => shopCard(shopById(id))));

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

      <main id="main">
        <header className="mk-tile mk-tile--cut">
          <div className="mk-copy">
            <p className="mk-eyebrow">Bryan, College Station, and the Brazos Valley</p>
            <h1>A loyalty card for the shops of Bryan and College Station.</h1>
            <p className="mk-lead">It lives in Apple Wallet and Google Wallet, and your register adds the stamps.</p>
            <StartButtons />
          </div>
          <div className="mk-stage mk-stage--cards" aria-hidden="true">
            <div className="mk-fan mk-fan--l">
              <WalletCard card={gym} />
            </div>
            <div className="mk-fan mk-fan--mid">
              <WalletCard card={boutique} />
            </div>
            <div className="mk-fan mk-fan--r">
              <WalletCard card={florist} />
            </div>
          </div>
        </header>

        <section className="mk-tile mk-tile--white">
          <div className="mk-copy">
            <h2>Turn first visits into regulars, every semester.</h2>
            <p className="mk-text">
              From Northgate to Downtown Bryan and Century Square, a lot of your customers are new each fall. A digital
              punch card gives the independent coffee shops, barbers, bakeries, gyms, and boutiques of Brazos County a
              way to bring them back.
            </p>
          </div>
          <div className="mk-wrap">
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
                  text: "Your longtime regulars get the same card, and you can bring them in from Square with one import.",
                },
              ]}
            />
          </div>
        </section>

        <section className="mk-tile">
          <div className="mk-copy">
            <h2>What your card could look like.</h2>
            <p className="mk-lead">Stamps, points, or money off. On iPhone and Android.</p>
          </div>
          <div className="mk-wrap">
            <CardGallery cards={gallery} />
          </div>
        </section>

        <FaqSection title="Questions from Brazos Valley shops." items={FAQ} />

        <section className="mk-tile mk-tile--white">
          <div className="mk-copy">
            <h2>See how it works for yours.</h2>
            <div className="mk-related">
              {INDUSTRIES.map((i) => (
                <Link key={i.slug} href={`/loyalty-programs/${i.slug}`} className="mk-ghost">
                  {i.label}
                </Link>
              ))}
              <Link href="/digital-punch-card" className="mk-ghost">
                How digital punch cards work
              </Link>
            </div>
          </div>
        </section>

        <ClosingCta title="Your regulars are already here." line="Give them a card they will keep." />
      </main>

      <SiteFooter />
    </div>
  );
}
