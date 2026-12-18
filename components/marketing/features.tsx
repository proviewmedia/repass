import Link from "next/link";
import { CheckCircle2, Gift, Wallet } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { WalletCard } from "./WalletCard";
import { shopById, shopCard } from "./shops";
import { arrow } from "./SiteChrome";

// The product pages, Stripe style: a tile on the home page for each one, and
// a short page of its own behind it. Every line here is something the product
// does today, so check the code before adding one.

export type FeatureSlug = "wallet-cards" | "register" | "customers" | "rewards";

export type Feature = {
  slug: FeatureSlug;
  /** Short product name, used as the kicker and in the footer. */
  name: string;
  /** The tile's bold lead and the line after it. */
  tileTitle: string;
  tileLine: string;
  /** The detail page. */
  headline: string;
  lede: string;
  description: string;
  points: { title: string; text: string }[];
};

export const FEATURES: Feature[] = [
  {
    slug: "wallet-cards",
    name: "Wallet cards",
    tileTitle: "Wallet cards.",
    tileLine: "Your loyalty card in Apple Wallet and Google Wallet, designed by you in minutes.",
    headline: "A loyalty card that lives in their phone.",
    lede: "Customers add your card to Apple Wallet or Google Wallet with one tap. Nothing to download, and nothing to lose.",
    description:
      "Apple Wallet and Google Wallet loyalty cards with your colors, logo, and reward. Nothing for customers to download.",
    points: [
      {
        title: "Designed by you",
        text: "Your name, colors, logo, and banner, with a live preview of the Apple and Google cards as you go.",
      },
      {
        title: "Always up to date",
        text: "Change the design later and the cards already out there update too. New stamps show on the lock screen.",
      },
      {
        title: "Near the shop",
        text: "Add your address and the card can appear on their lock screen when they are close by.",
      },
      {
        title: "Reviews, close at hand",
        text: "A review link on the back of every card, and a printable review poster for the counter.",
      },
    ],
  },
  {
    slug: "register",
    name: "Register connections",
    tileTitle: "Points from every sale.",
    tileLine: "Connect Square, Clover, or Stripe once. Sales with a customer on them earn points on their own.",
    headline: "Let the register do the counting.",
    lede: "Connect Square, Clover, or Stripe once. When a sale has a known customer on it, the point lands on their card, and nobody behind the counter lifts a finger.",
    description:
      "Connect Square, Clover, or Stripe and every sale with a known customer on it adds a point to their wallet card.",
    points: [
      {
        title: "The register you already have",
        text: "Square, Clover, or Stripe, connected in a few clicks from your dashboard.",
      },
      {
        title: "Bring your customers",
        text: "Already have customers in Square, Clover, or Stripe? Bring them in with one import.",
      },
      {
        title: "No register? Still fine",
        text: "A check in code on your counter works with no register connected at all.",
      },
      {
        title: "Never stores card numbers",
        text: "From your register it reads only the sale and the email or phone on it.",
      },
    ],
  },
  {
    slug: "customers",
    name: "Customers",
    tileTitle: "Know your regulars.",
    tileLine: "Everyone who carries your card, with this week's totals.",
    headline: "Know who keeps coming back.",
    lede: "See everyone who carries your card, where their points stand, and how the week is going.",
    description: "See everyone who carries your loyalty card, their points, and this week's totals.",
    points: [
      {
        title: "This week at a glance",
        text: "Customers, points given out, and rewards earned, with what changed this week.",
      },
      {
        title: "Look anyone up",
        text: "Search your list by name or email and see where each person stands.",
      },
      {
        title: "Add a point by hand",
        text: "For the visit that never touched the register, one click on their row.",
      },
      {
        title: "A warm first hello",
        text: "Every new customer gets a welcome email with your card inside.",
      },
    ],
  },
  {
    slug: "rewards",
    name: "Rewards",
    tileTitle: "Stamps, points, and rewards.",
    tileLine: "Up to 20 stamps or a points count, with rewards they can see coming.",
    headline: "Rewards they can see coming.",
    lede: "Pick stamps or points, set what they earn, and let their phone tell them when it is ready.",
    description: "Stamps or points on an Apple Wallet or Google Wallet card, with rewards your regulars can see coming.",
    points: [
      {
        title: "Stamps or points",
        text: "Up to 20 stamps on the card, or a running points count.",
      },
      {
        title: "More than one reward",
        text: "Set rewards at different levels, like a free latte at 10 or money off at 5.",
      },
      {
        title: "A heads up on their phone",
        text: "Their lock screen tells them the moment a reward is unlocked.",
      },
      {
        title: "Off at checkout",
        text: "On Square, the reward can come off right at the register.",
      },
    ],
  },
];

export function featureBySlug(slug: string) {
  return FEATURES.find((f) => f.slug === slug);
}

/** The picture at the top of a tile, and the larger one on each page. */
export async function FeatureVisual({ slug, size = "tile" }: { slug: FeatureSlug; size?: "tile" | "page" }) {
  const cafe = shopById("cafe");
  const cls = `mk-fv mk-fv--${slug} mk-fv--${size}`;

  if (slug === "wallet-cards") {
    const [apple, boutique] = await Promise.all([shopCard(cafe, { balance: 7 }), shopCard(shopById("boutique"))]);
    return (
      <div className={cls} aria-hidden="true">
        <div className="mk-fv-pair">
          <div className="mk-fv-card mk-fv-card--back">
            <WalletCard card={boutique} wallet="google" />
          </div>
          <div className="mk-fv-card mk-fv-card--front">
            <WalletCard card={apple} wallet="apple" />
          </div>
        </div>
      </div>
    );
  }

  if (slug === "register") {
    return (
      <div className={cls} aria-hidden="true">
        <div className="mk-fv-panel">
          <div className="mk-fv-panel-head">Connections</div>
          {(
            [
              ["Square", true],
              ["Clover", false],
              ["Stripe", false],
            ] as const
          ).map(([name, on]) => (
            <div key={name} className="mk-connect-row">
              <b>{name}</b>
              <Badge variant={on ? "success" : "neutral"}>
                {on ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5" /> Connected
                  </>
                ) : (
                  "Connect"
                )}
              </Badge>
            </div>
          ))}
        </div>
        <div className="mk-fv-chip">
          <span className="mk-fv-chip-icon">
            <Wallet className="h-4 w-4" />
          </span>
          <span>
            <b>Square sale, $5.25</b>
            <span>Maya R. earned a stamp</span>
          </span>
        </div>
      </div>
    );
  }

  if (slug === "customers") {
    return (
      <div className={cls} aria-hidden="true">
        <div className="mk-fv-panel">
          <div className="mk-dash-stats mk-regulars-stats">
            {[
              ["Customers", "214", "+12"],
              ["Points", "1,480", "+96"],
              ["Rewards", "63", "+5"],
            ].map(([label, value, delta]) => (
              <div key={label} className="mk-dash-stat">
                <small>{label}</small>
                <b>{value}</b>
                <em>{delta} this week</em>
              </div>
            ))}
          </div>
          {[
            ["MR", "Maya R.", "maya@example.com", 9],
            ["DK", "Devon K.", "devon@example.com", 4],
            ["LS", "Lena S.", "lena@example.com", 10],
          ]
            .slice(0, size === "page" ? 3 : 2)
            .map(([initials, who, email, points]) => (
              <div key={who} className="mk-person">
                <span className="mk-avatar">{initials}</span>
                <span className="mk-person-name">
                  <b>{who}</b>
                  <span>{email}</span>
                </span>
                <span className="mk-person-pts">{points}</span>
                <span className="mk-pill">Add a point</span>
              </div>
            ))}
        </div>
      </div>
    );
  }

  // rewards
  const ready = await shopCard(cafe, { balance: 10 });
  return (
    <div className={cls} aria-hidden="true">
      <div className="mk-fv-stack">
        <div className="mk-notice mk-notice--light">
          <span className="mk-notice-icon">
            <Wallet className="h-[17px] w-[17px]" strokeWidth={2} />
          </span>
          <span className="mk-notice-body">
            <span className="mk-notice-top">
              <b>{cafe.name}</b>
              <span>now</span>
            </span>
            <span className="mk-notice-text">🎉 Reward unlocked: Free latte!</span>
          </span>
        </div>
        <div className="mk-fv-card">
          <WalletCard card={ready} wallet="apple" />
        </div>
        <div className="mk-reward">
          <Gift className="h-4 w-4" />
          <b>Free latte</b>
          <span>10 stamps</span>
        </div>
      </div>
    </div>
  );
}

/** One Stripe style tile: a picture on a soft ground, a bold lead, one line, and a link. */
export function FeatureTile({ feature, big }: { feature: Feature; big?: boolean }) {
  return (
    <Link href={`/features/${feature.slug}`} className={`mk-tile${big ? " mk-tile--big" : ""}`}>
      <div className="mk-tile-art">
        <FeatureVisual slug={feature.slug} />
      </div>
      <div className="mk-tile-copy">
        <p>
          <b>{feature.tileTitle}</b> {feature.tileLine}
        </p>
        <span className="mk-tile-more">
          Learn more {arrow}
        </span>
      </div>
    </Link>
  );
}

/** The pricing tile, which opens the pricing page. */
export function PricingTile() {
  return (
    <Link href="/pricing" className="mk-tile mk-tile--price">
      <div className="mk-tile-art">
        <div className="mk-fv mk-fv--price" aria-hidden="true">
          <div className="mk-fv-price">
            <small>Per location</small>
            <b>$24.99</b>
            <span>a month, first month free</span>
          </div>
        </div>
      </div>
      <div className="mk-tile-copy">
        <p>
          <b>One simple plan.</b> Unlimited customers, no fees on your sales, cancel any time.
        </p>
        <span className="mk-tile-more">
          See pricing {arrow}
        </span>
      </div>
    </Link>
  );
}
