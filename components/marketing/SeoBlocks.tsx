// Shared pieces for the search landing pages: the business type pages, the
// Brazos Valley page, and the digital punch card guide.

import type { Metadata } from "next";
import Link from "next/link";
import { arrow } from "@/components/marketing/SiteChrome";

export const SITE_URL = process.env.NEXT_PUBLIC_APP_URL || "https://repassconnect.com";

/**
 * Title, description, canonical, Open Graph, and Twitter for one page. Set
 * the share image and Twitter fields here explicitly: a page that sets its own
 * openGraph would otherwise show the home page's Twitter title, and the share
 * image is not reliably inherited from the root opengraph-image.
 */
export function pageMeta(opts: { title: string; description: string; path: string; type?: "website" | "article" }): Metadata {
  const images = [{ url: "/opengraph-image", width: 1200, height: 630, alt: "Repass Connect" }];
  return {
    title: opts.title,
    description: opts.description,
    alternates: { canonical: opts.path },
    openGraph: {
      type: opts.type ?? "website",
      siteName: "Repass Connect",
      locale: "en_US",
      title: opts.title,
      description: opts.description,
      url: opts.path,
      images,
    },
    twitter: { card: "summary_large_image", title: opts.title, description: opts.description, images: ["/opengraph-image"] },
  };
}

/** One JSON-LD script tag. Content is authored in this repo, never user input. */
export function JsonLd({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }} />;
}

/** BreadcrumbList for a page one or two levels down from home. */
export function breadcrumbs(trail: { name: string; path: string }[]) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: [{ name: "Home", path: "/" }, ...trail].map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: `${SITE_URL}${item.path === "/" ? "" : item.path}`,
    })),
  };
}

/**
 * FAQPage markup. Pass the same list the page renders with FaqSection, so
 * the markup always matches what a visitor sees (Google drops the rich result
 * when they differ).
 */
export function faqPage(items: { q: string; a: string }[]) {
  return {
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: { "@type": "Answer", text: item.a },
    })),
  };
}

export function FaqSection({ title, items, grey }: { title: string; items: { q: string; a: string }[]; grey?: boolean }) {
  return (
    <section className={`mk-section mk-v3${grey ? " mk-section--grey" : ""}`}>
      <div className="mk-wrap mk-faq-grid">
        <div className="mk-head">
          <p className="mk-kicker">Questions</p>
          <h2 className="mk-title">{title}</h2>
        </div>
        <div className="mk-faq">
          {items.map((item) => (
            <details key={item.q} className="mk-faq-item">
              <summary>{item.q}</summary>
              <p>{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

/** The closing band, same as the home page's. */
export function ClosingCta({ line, sub }: { line: string; sub?: string }) {
  return (
    <section className="mk-v3 mk-cta-section">
      <div className="mk-wrap">
        <div className="mk-cta-card">
          <div className="mk-cta-glow" aria-hidden="true" />
          <div className="mk-cta-copy">
            <h2>{line}</h2>
            <p>{sub ?? "First month free, then $24.99 a month per location."}</p>
          </div>
          <Link href="/signup" className="mk-btn mk-btn--light">
            Start your free month {arrow}
          </Link>
        </div>
      </div>
    </section>
  );
}

/** Three short points as tiles with no picture. */
export function PointTiles({ points }: { points: { title: string; text: string }[] }) {
  return (
    <ul className="mk-tiles mk-tiles--3 mk-points">
      {points.map((p) => (
        <li key={p.title} className="mk-tile mk-tile--static">
          <div className="mk-tile-copy">
            <p className="mk-tile-text">
              <b>{p.title}</b> {p.text}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}
