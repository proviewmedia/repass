import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteFooter, SiteNav, arrow } from "@/components/marketing/SiteChrome";
import { FEATURES, FeatureTile, FeatureVisual, featureBySlug } from "@/components/marketing/features";
import "../../site.css";

export function generateStaticParams() {
  return FEATURES.map((f) => ({ slug: f.slug }));
}

export function generateMetadata({ params }: { params: { slug: string } }): Metadata {
  const feature = featureBySlug(params.slug);
  if (!feature) return {};
  return {
    title: feature.name,
    description: feature.description,
    alternates: { canonical: `/features/${feature.slug}` },
  };
}

export default function FeaturePage({ params }: { params: { slug: string } }) {
  const feature = featureBySlug(params.slug);
  if (!feature) notFound();
  const others = FEATURES.filter((f) => f.slug !== feature.slug);

  return (
    <div className="mk">
      <SiteNav />

      <header className="mk-hero mk-hero--split mk-fhero">
        <div className="mk-hero-bg" aria-hidden="true" />
        <div className="mk-wrap mk-hero-grid">
          <div className="mk-hero-copy">
            <p className="mk-kicker">{feature.name}</p>
            <h1 className="mk-display mk-fhero-title">{feature.headline}</h1>
            <p className="mk-lede">{feature.lede}</p>
            <div className="mk-hero-cta">
              <Link href="/signup" className="mk-btn">
                Start your free month {arrow}
              </Link>
              <Link href="/pricing" className="mk-link">
                See pricing {arrow}
              </Link>
            </div>
          </div>
          <div className="mk-fhero-art">
            <FeatureVisual slug={feature.slug} size="page" />
          </div>
        </div>
      </header>

      <section className="mk-section mk-fpoints-section">
        <div className="mk-wrap">
          <div className="mk-fpoints">
            {feature.points.map((p) => (
              <div key={p.title} className="mk-fpoint">
                <h3>{p.title}</h3>
                <p>{p.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mk-section mk-section--grey mk-fmore">
        <div className="mk-wrap">
          <div className="mk-head">
            <p className="mk-kicker">More from Repass</p>
            <h2 className="mk-title">Everything else that comes with it.</h2>
          </div>
          <div className="mk-tiles mk-tiles--three">
            {others.map((f) => (
              <FeatureTile key={f.slug} feature={f} />
            ))}
          </div>
        </div>
      </section>

      <section className="mk-section mk-close">
        <div className="mk-wrap">
          <h2 className="mk-display mk-display--sm">Try it on your own phone first.</h2>
          <div className="mk-hero-cta">
            <Link href="/signup" className="mk-btn mk-btn--light">
              Start your free month {arrow}
            </Link>
          </div>
          <p className="mk-close-note">First month free, then $24.99 a month per location.</p>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}
