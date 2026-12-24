// Shared pieces for the search landing pages: the business type pages, the
// Brazos Valley page, and the digital punch card guide.

import { setupRequestHref } from "@/lib/contact";
import type { Metadata } from "next";
import { StartButtons } from "@/components/marketing/SiteChrome";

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

/** Questions in one centered column. */
export function FaqSection({ title, items, id }: { title: string; items: { q: string; a: string }[]; id?: string }) {
  return (
    <section id={id} className="mk-tile mk-tile--white">
      <div className="mk-copy">
        <h2>{title}</h2>
      </div>
      <div className="mk-faq">
        {items.map((item) => (
          <details key={item.q} className="mk-faq-item">
            <summary>{item.q}</summary>
            <p>{item.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

/** The closing tile, the same on every page. */
export function ClosingCta({ title, line, pricing }: { title: string; line: string; pricing?: boolean }) {
  return (
    <section className="mk-tile">
      <div className="mk-copy">
        <h2>{title}</h2>
        <p className="mk-lead">{line}</p>
        <StartButtons pricing={pricing} />
      </div>
    </section>
  );
}

/** Three short points, centered side by side. Numbered when they are steps. */
export function PointTiles({ points, numbered }: { points: { title: string; text: string }[]; numbered?: boolean }) {
  const List = numbered ? "ol" : "ul";
  return (
    <List className="mk-three">
      {points.map((p, i) => (
        <li key={p.title}>
          {numbered && (
            <span className="mk-num" aria-hidden="true">
              {i + 1}
            </span>
          )}
          <h3>{p.title}</h3>
          <p>{p.text}</p>
        </li>
      ))}
    </List>
  );
}

/** Set up in three steps, used on the home page and every shop page. */
export function HowItWorks() {
  return (
    <section id="how" className="mk-tile mk-tile--white">
      <div className="mk-copy">
        <h2>Set up once. Then it runs.</h2>
        <p className="mk-lead">Three steps, and no app for anyone to download.</p>
      </div>
      <div className="mk-wrap">
        <PointTiles
          numbered
          points={[
            { title: "Design your card", text: "Your name, colors, logo, and reward, with a live preview of the Apple and Google cards." },
            { title: "Put the code on your counter", text: "Customers scan it, add their name and email, and your card is in their wallet." },
            { title: "Connect your register", text: "Link Square, and each sale with a known customer on it earns the point by itself." },
          ]}
        />
        <div className="mk-works">
          Works with what you already have
          <ul>
            <li>Square</li>
            <li>Apple Wallet</li>
            <li>Google Wallet</li>
          </ul>
          <p>
            On Shopify, Clover, or Stripe?{" "}
            <a href={setupRequestHref()} target="_blank" rel="noopener">
              Contact us about setup<span className="sr-only"> (opens in a new tab)</span>
            </a>
          </p>
        </div>
      </div>
    </section>
  );
}
