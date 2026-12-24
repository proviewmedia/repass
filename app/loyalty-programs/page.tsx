import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter, SiteNav } from "@/components/marketing/SiteChrome";
import { WalletCard } from "@/components/marketing/WalletCard";
import { shopById, shopCard } from "@/components/marketing/shops";
import { INDUSTRIES } from "@/components/marketing/industries";
import { ClosingCta, JsonLd, breadcrumbs, pageMeta } from "@/components/marketing/SeoBlocks";
import "../site.css";

const TITLE = "Loyalty programs for small businesses";
const DESCRIPTION =
  "Customer loyalty programs for coffee shops, barbershops, bakeries, gyms, boutiques, and florists. Digital punch cards in Apple Wallet and Google Wallet.";

export const metadata: Metadata = pageMeta({ title: TITLE, description: DESCRIPTION, path: "/loyalty-programs" });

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

      <main id="main">
        <header className="mk-tile mk-tile--white">
          <div className="mk-copy">
            <h1>A loyalty program for your kind of shop.</h1>
            <p className="mk-lead">The paper punch card, rebuilt for the phone in every pocket.</p>
          </div>
        </header>

        <div className="mk-grid">
          {INDUSTRIES.map((industry, i) => (
            <section key={industry.slug} className="mk-tile mk-half">
              <div className="mk-copy">
                <h2>{industry.label}</h2>
                <p className="mk-lead">{cards[i].shop.line}</p>
                <div className="mk-go">
                  <Link
                    href={`/loyalty-programs/${industry.slug}`}
                    className="mk-btn"
                  >
                    Learn more<span className="sr-only"> about a loyalty program for {industry.plural}</span>
                  </Link>
                </div>
              </div>
              <div className="mk-art mk-art--card" aria-hidden="true">
                <div>
                  <WalletCard card={cards[i]} />
                </div>
              </div>
            </section>
          ))}
        </div>

        <section className="mk-tile mk-tile--white">
          <div className="mk-copy">
            <h2>If people come back, a card fits.</h2>
            <p className="mk-text">
              Salons, car washes, food trucks, pet groomers, and tea shops all run the same way: stamps or points, a
              reward they can see coming, and a card that never gets left at home. Read{" "}
              <Link href="/digital-punch-card">how digital punch cards work</Link>, or see what it costs on{" "}
              <Link href="/pricing">pricing</Link>.
            </p>
          </div>
        </section>

        <ClosingCta title="Your regulars are already here." line="Give them a card they will keep." />
      </main>

      <SiteFooter />
    </div>
  );
}
