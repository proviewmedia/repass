import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteFooter, SiteNav, StartButtons } from "@/components/marketing/SiteChrome";
import { WalletCard } from "@/components/marketing/WalletCard";
import { shopById, shopCard } from "@/components/marketing/shops";
import { INDUSTRIES, industryBySlug } from "@/components/marketing/industries";
import { ClosingCta, FaqSection, HowItWorks, JsonLd, PointTiles, breadcrumbs, faqPage, pageMeta } from "@/components/marketing/SeoBlocks";
import "../../site.css";

// Only the slugs in industries.ts exist; anything else is a 404 rather than a
// thin page Google might index.
export const dynamicParams = false;

export function generateStaticParams() {
  return INDUSTRIES.map((i) => ({ slug: i.slug }));
}

export async function generateMetadata({ params: paramsPromise }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const params = await paramsPromise;
  const industry = industryBySlug(params.slug);
  if (!industry) return {};
  return pageMeta({
    title: industry.metaTitle,
    description: industry.metaDescription,
    path: `/loyalty-programs/${industry.slug}`,
  });
}

export default async function IndustryPage({ params: paramsPromise }: { params: Promise<{ slug: string }> }) {
  const params = await paramsPromise;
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

      <main id="main">
        <header className="mk-tile">
          <div className="mk-copy">
            <div className="mk-eyebrow" role="navigation" aria-label="Breadcrumb">
              <Link href="/loyalty-programs">Loyalty programs</Link> <span aria-hidden="true">/</span> {industry.label}
            </div>
            <h1>{industry.h1}</h1>
            <p className="mk-lead">{industry.lede}</p>
            <StartButtons />
          </div>
          <div className="mk-one">
            <WalletCard card={card} />
          </div>
          <p className="mk-fine">{shop.name} is a made up shop for this example.</p>
        </header>

        <section className="mk-tile mk-tile--white">
          <div className="mk-copy">
            <h2>It works the way {industry.plural} do.</h2>
          </div>
          <div className="mk-wrap">
            <PointTiles points={industry.points} />
          </div>
        </section>

        <HowItWorks />

        <FaqSection title={`Questions from ${industry.plural}.`} items={industry.faq} />

        <section className="mk-tile mk-tile--white">
          <div className="mk-copy">
            <h2>Not your kind of shop?</h2>
            <div className="mk-related">
              {others.map((i) => (
                <Link key={i.slug} href={`/loyalty-programs/${i.slug}`} className="mk-ghost">
                  {i.label}
                </Link>
              ))}
              <Link href="/digital-punch-card" className="mk-ghost">
                How digital punch cards work
              </Link>
              <Link href="/college-station-bryan-tx" className="mk-ghost">
                Bryan and College Station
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
