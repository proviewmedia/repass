import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteFooter, SiteNav, arrow } from "@/components/marketing/SiteChrome";
import { WalletCard } from "@/components/marketing/WalletCard";
import { shopById, shopCard } from "@/components/marketing/shops";
import { INDUSTRIES, industryBySlug } from "@/components/marketing/industries";
import { ClosingCta, FaqSection, JsonLd, PointTiles, breadcrumbs, faqPage } from "@/components/marketing/SeoBlocks";
import "../../site.css";

// Only the slugs in industries.ts exist; anything else is a 404 rather than a
// thin page Google might index.
export const dynamicParams = false;

export function generateStaticParams() {
  return INDUSTRIES.map((i) => ({ slug: i.slug }));
}

export function generateMetadata({ params }: { params: { slug: string } }): Metadata {
  const industry = industryBySlug(params.slug);
  if (!industry) return {};
  const path = `/loyalty-programs/${industry.slug}`;
  return {
    title: industry.metaTitle,
    description: industry.metaDescription,
    alternates: { canonical: path },
    openGraph: { title: industry.metaTitle, description: industry.metaDescription, url: path, type: "website", siteName: "Repass Connect" },
  };
}

export default async function IndustryPage({ params }: { params: { slug: string } }) {
  const industry = industryBySlug(params.slug);
  if (!industry) notFound();

  const shop = shopById(industry.shopId);
  const card = await shopCard(shop);
  const others = INDUSTRIES.filter((i) => i.slug !== industry.slug);

  return (
    <div className="mk">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            breadcrumbs([
              { name: "Loyalty programs", path: "/loyalty-programs" },
              { name: industry.label, path: `/loyalty-programs/${industry.slug}` },
            ]),
            faqPage(industry.faq),
          ],
        }}
      />

      <SiteNav />

      <header className="mk-hero3">
        <div className="mk-hero-bg" aria-hidden="true" />
        <div className="mk-wrap mk-hero3-grid">
          <div className="mk-hero3-copy">
            <nav className="mk-crumbs" aria-label="Breadcrumb">
              <Link href="/loyalty-programs">Loyalty programs</Link> <span aria-hidden="true">/</span> {industry.label}
            </nav>
            <p className="mk-kicker">Loyalty program for {industry.plural}</p>
            <h1 className="mk-display">{industry.h1}</h1>
            <p className="mk-lede">{industry.lede}</p>
            <div className="mk-hero-cta">
              <Link href="/signup" className="mk-btn">
                Start your free month {arrow}
              </Link>
              <Link href="/pricing" className="mk-link">
                See pricing {arrow}
              </Link>
            </div>
            <p className="mk-hero-note">First month free, then $24.99 a month per location.</p>
          </div>
          <div className="mk-hero3-art">
            <figure className="mk-hero-card">
              <WalletCard card={card} />
              <figcaption>{shop.name} is a made up shop for this example.</figcaption>
            </figure>
          </div>
        </div>
      </header>

      <section className="mk-section mk-section--grey mk-v3">
        <div className="mk-wrap">
          <div className="mk-head">
            <p className="mk-kicker">Why it fits</p>
            <h2 className="mk-title">A loyalty card that works the way {industry.plural} do.</h2>
          </div>
          <PointTiles points={industry.points} />
        </div>
      </section>

      <section className="mk-section mk-v3">
        <div className="mk-wrap">
          <div className="mk-head">
            <p className="mk-kicker">How it works</p>
            <h2 className="mk-title">Set up once. Then it runs on its own.</h2>
          </div>
          <PointTiles
            points={[
              { title: "1. Design your card.", text: "Your name, colors, logo, and reward, with a live preview of the Apple and Google cards." },
              { title: "2. Put the code on your counter.", text: "Customers scan it, add their name and email, and your card is in their wallet. No app." },
              { title: "3. Connect your register.", text: "Link Square, Clover, or Stripe, and each sale with a known customer on it earns the point by itself." },
            ]}
          />
        </div>
      </section>

      <FaqSection title={`Questions from ${industry.plural}.`} items={industry.faq} grey />

      <section className="mk-section mk-v3">
        <div className="mk-wrap">
          <div className="mk-head">
            <p className="mk-kicker">Other kinds of shops</p>
            <h2 className="mk-title">Made for the places people come back to.</h2>
          </div>
          <div className="mk-related">
            {others.map((i) => (
              <Link key={i.slug} href={`/loyalty-programs/${i.slug}`}>
                {i.label}
              </Link>
            ))}
            <Link href="/digital-punch-card">How digital punch cards work</Link>
            <Link href="/college-station-bryan-tx">Bryan and College Station</Link>
          </div>
        </div>
      </section>

      <ClosingCta line="Your regulars are already here. Give them a card they will keep." />

      <SiteFooter />
    </div>
  );
}
