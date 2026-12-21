import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter, SiteNav, arrow } from "@/components/marketing/SiteChrome";
import { WalletCard } from "@/components/marketing/WalletCard";
import { shopById, shopCard } from "@/components/marketing/shops";
import { INDUSTRIES } from "@/components/marketing/industries";
import { ClosingCta, JsonLd, breadcrumbs } from "@/components/marketing/SeoBlocks";
import "../site.css";

const TITLE = "Loyalty programs for small businesses";
const DESCRIPTION =
  "Customer loyalty programs for coffee shops, barbershops, bakeries, gyms, boutiques, and florists. Digital punch cards in Apple Wallet and Google Wallet.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/loyalty-programs" },
  openGraph: { title: TITLE, description: DESCRIPTION, url: "/loyalty-programs", type: "website", siteName: "Repass Connect" },
};

export default async function LoyaltyProgramsPage() {
  const cards = await Promise.all(INDUSTRIES.map((i) => shopCard(shopById(i.shopId))));

  return (
    <div className="mk">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [breadcrumbs([{ name: "Loyalty programs", path: "/loyalty-programs" }])],
        }}
      />

      <SiteNav />

      <header className="mk-hero mk-hero--pricing">
        <div className="mk-wrap">
          <p className="mk-kicker">Loyalty programs</p>
          <h1 className="mk-display mk-display--sm">A loyalty program for your kind of shop.</h1>
          <p className="mk-lede">
            The paper punch card, rebuilt for the phone in every pocket. Pick yours to see how it works for a shop like
            yours.
          </p>
        </div>
      </header>

      <section className="mk-section mk-v3">
        <div className="mk-wrap">
          <ul className="mk-tiles mk-tiles--3 mk-points">
            {INDUSTRIES.map((industry, i) => (
              <li key={industry.slug} className="mk-tile">
                <div className="mk-tile-art mk-tile-art--card" aria-hidden="true">
                  <div>
                    <WalletCard card={cards[i]} />
                  </div>
                </div>
                <div className="mk-tile-copy">
                  <p className="mk-tile-text">
                    <b>{industry.label}.</b> {industry.lede}
                  </p>
                  <Link href={`/loyalty-programs/${industry.slug}`} className="mk-tile-more mk-tile-hit">
                    Loyalty program for {industry.plural} {arrow}
                  </Link>
                </div>
              </li>
            ))}
          </ul>
          <p className="mk-fine">The shops on these cards are made up for the examples.</p>
        </div>
      </section>

      <section className="mk-section mk-section--grey mk-v3">
        <div className="mk-wrap">
          <div className="mk-head">
            <p className="mk-kicker">Not on the list?</p>
            <h2 className="mk-title">If people come back, a card fits.</h2>
            <p className="mk-body">
              Salons, car washes, food trucks, pet groomers, and tea shops all run the same way: stamps or points, a
              reward they can see coming, and a card that never gets left at home. Read{" "}
              <Link href="/digital-punch-card">how digital punch cards work</Link>, or see what it costs on{" "}
              <Link href="/pricing">pricing</Link>.
            </p>
          </div>
        </div>
      </section>

      <ClosingCta line="Your regulars are already here. Give them a card they will keep." />

      <SiteFooter />
    </div>
  );
}
