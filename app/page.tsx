import Link from "next/link";
import Script from "next/script";
import { Stamp, Wallet, CheckCircle2 } from "lucide-react";
import { SiteFooter, SiteNav, arrow } from "@/components/marketing/SiteChrome";
import { StructuredData, FAQ } from "@/components/structured-data";
import { CardGallery } from "@/components/marketing/CardGallery";
import { WalletCard } from "@/components/marketing/WalletCard";
import { shopById, shopCard } from "@/components/marketing/shops";
import { FEATURES, FeatureModal, FeatureTile, PricingTile } from "@/components/marketing/features";
import "./site.css";

/** A phone frame. Everything on its screen is passed in. */
function Phone({ children, tone = "light" }: { children: React.ReactNode; tone?: "light" | "dark" }) {
  return (
    <div className="mk-phone">
      <div className={`mk-phone-screen mk-phone-screen--${tone}`}>
        <div className="mk-island" />
        {children}
      </div>
    </div>
  );
}

/** A lock screen notification, worded the way the real card words it. */
function Notice({ shop, text, when = "now" }: { shop: string; text: string; when?: string }) {
  return (
    <div className="mk-notice">
      <span className="mk-notice-icon" aria-hidden="true">
        <Wallet className="h-[17px] w-[17px]" strokeWidth={2} />
      </span>
      <span className="mk-notice-body">
        <span className="mk-notice-top">
          <b>{shop}</b>
          <span>{when}</span>
        </span>
        <span className="mk-notice-text">{text}</span>
      </span>
    </div>
  );
}

function Chapter({
  n,
  title,
  children,
  art,
  flip,
}: {
  n: string;
  title: string;
  children: React.ReactNode;
  art: React.ReactNode;
  flip?: boolean;
}) {
  return (
    <div className={`mk-chapter${flip ? " mk-chapter--flip" : ""}`}>
      <div className="mk-chapter-copy">
        <span className="mk-chapter-n">{n}</span>
        <h3>{title}</h3>
        {children}
      </div>
      <div className="mk-chapter-art">{art}</div>
    </div>
  );
}

export default async function Home() {
  const cafe = shopById("cafe");
  const [gallery, firstVisit, nineStamps, rewardReady, threeStamps] = await Promise.all([
    Promise.all(["cafe", "gym", "boutique"].map((id) => shopCard(shopById(id)))),
    shopCard(cafe, { balance: 1 }),
    shopCard(cafe, { balance: 9 }),
    shopCard(cafe, { balance: 10 }),
    shopCard(cafe, { balance: 3 }),
  ]);

  return (
    <div className="mk">
      <StructuredData />

      <SiteNav />

      {/* ================= HERO ================= */}
      <header className="mk-hero mk-hero--split">
        <div className="mk-hero-bg" aria-hidden="true" />
        <div className="mk-wrap mk-hero-grid">
          <div className="mk-hero-copy">
            <p className="mk-kicker">Loyalty for Apple Wallet and Google Wallet</p>
            <h1 className="mk-display">The loyalty card nobody has to stamp.</h1>
            <p className="mk-lede">
              Your regulars carry your card in their phone. Every sale through Square, Clover, or Stripe adds the point
              for you, so nobody behind the counter has to.
            </p>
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

          <div className="mk-hero-art" aria-label="The Repass dashboard for a sample café, next to a customer's wallet card">
            <div className="mk-window">
              <div className="mk-window-bar">
                <span className="mk-window-dots" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </span>
                <span className="mk-window-title">{cafe.name}</span>
                <span className="mk-window-tag">Sample shop</span>
              </div>
              <div className="mk-window-body">
                <div className="mk-dash-stats">
                  {(
                    [
                      ["Customers", "214", "+12 this week"],
                      ["Points given out", "1,480", "+96 this week"],
                      ["Rewards earned", "63", "+5 this week"],
                    ] as const
                  ).map(([label, value, delta]) => (
                    <div key={label} className="mk-dash-stat">
                      <small>{label}</small>
                      <b>{value}</b>
                      <em>{delta}</em>
                    </div>
                  ))}
                </div>
                <div className="mk-dash-table">
                  <div className="mk-dash-head">
                    <span>Customer</span>
                    <span>Points</span>
                  </div>
                  {(
                    [
                      ["Maya R.", "maya@example.com", "9"],
                      ["Devon K.", "devon@example.com", "4"],
                      ["Lena S.", "lena@example.com", "10"],
                      ["Sam T.", "sam@example.com", "2"],
                    ] as const
                  ).map(([name, email, pts]) => (
                    <div key={name} className="mk-dash-row">
                      <span className="mk-dash-who">
                        <b>{name}</b>
                        <span>{email}</span>
                      </span>
                      <span className="mk-dash-pts">{pts}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="mk-hero-chip">
              <Stamp className="h-4 w-4" />
              <span>
                <b>Square sale, $5.25</b>
                <span>Maya R. earned a stamp</span>
              </span>
            </div>

            <div className="mk-hero-phone">
              <Phone tone="dark">
                <div className="mk-lock">
                  <div className="mk-lock-date">Thursday, March 12</div>
                  <div className="mk-lock-time">7:49</div>
                  <div className="mk-lock-notes">
                    <Notice shop={cafe.name} text="Your card now has 9 stamps" />
                    <div className="mk-lock-card">
                      <WalletCard card={nineStamps} />
                    </div>
                  </div>
                </div>
              </Phone>
            </div>
          </div>
        </div>
      </header>

      {/* ================= WORKS WITH ================= */}
      <section className="mk-strip" aria-label="Works with">
        <div className="mk-wrap mk-strip-inner">
          <p>Works with the register you already have</p>
          <div className="mk-strip-names">
            <span>Square</span>
            <span>Clover</span>
            <span>Stripe</span>
            <span className="mk-strip-gap" aria-hidden="true" />
            <span>Apple Wallet</span>
            <span>Google Wallet</span>
          </div>
        </div>
      </section>

      {/* ================= HOW IT WORKS ================= */}
      <section id="how" className="mk-section">
        <div className="mk-wrap">
          <div className="mk-head">
            <p className="mk-kicker">How it works</p>
            <h2 className="mk-title">Set up once. Then it runs on its own.</h2>
          </div>
          <ol className="mk-steps">
            <li>
              <span className="mk-step-n">1</span>
              <h3>Design your card</h3>
              <p>Your name, colors, logo, and reward, with a live preview of the Apple and Google cards.</p>
            </li>
            <li>
              <span className="mk-step-n">2</span>
              <h3>Put the code on your counter</h3>
              <p>Customers scan it, fill in their name and email, and add your card to their wallet. No app.</p>
            </li>
            <li>
              <span className="mk-step-n">3</span>
              <h3>Connect your register</h3>
              <p>Link Square, Clover, or Stripe. Each sale with a known customer on it earns the point by itself.</p>
            </li>
          </ol>
        </div>
      </section>

      {/* ================= THE STORY ================= */}
      <section id="story" className="mk-section mk-section--grey">
        <div className="mk-wrap">
          <div className="mk-head">
            <p className="mk-kicker">One regular, start to finish</p>
            <h2 className="mk-title">Meet Maya. She comes in most mornings.</h2>
          </div>

          <div className="mk-story-row">
          <Chapter
            n="01"
            title="The first hello."
            art={
              <Phone>
                <div className="mk-screen-pad">
                  <div className="mk-added">
                    <CheckCircle2 className="h-4 w-4" /> Added to Wallet
                  </div>
                  <div className="mk-phone-card">
                    <WalletCard card={firstVisit} />
                  </div>
                </div>
              </Phone>
            }
          >
            <p>
              She scans the sign by the register, and the café&apos;s card is in her phone before her latte is ready.
              A welcome email follows.
            </p>
          </Chapter>

          <Chapter
            n="02"
            flip
            title="Nobody counts. It just counts."
            art={
              <Phone tone="dark">
                <div className="mk-lock">
                  <div className="mk-lock-date">Monday, March 2</div>
                  <div className="mk-lock-time">7:51</div>
                  <div className="mk-lock-notes">
                    <Notice shop={cafe.name} text="Your card now has 3 stamps" />
                    <div className="mk-lock-card">
                      <WalletCard card={threeStamps} />
                    </div>
                  </div>
                </div>
              </Phone>
            }
          >
            <p>
              She pays like always. The register sees her on the sale, a stamp lands on her card, and nobody behind the
              counter lifts a finger.
            </p>
          </Chapter>

          <Chapter
            n="03"
            title="The tenth one is on you."
            art={
              <Phone tone="dark">
                <div className="mk-lock">
                  <div className="mk-lock-date">Friday, March 13</div>
                  <div className="mk-lock-time">7:52</div>
                  <div className="mk-lock-notes">
                    <Notice shop={cafe.name} text="🎉 Reward unlocked: Free latte!" />
                    <div className="mk-lock-card">
                      <WalletCard card={rewardReady} />
                    </div>
                  </div>
                </div>
              </Phone>
            }
          >
            <p>
              Her phone tells her the reward is ready before you have to. On Square, it can come off right at checkout.
            </p>
          </Chapter>
          </div>
        </div>
      </section>

      {/* ================= CARDS ================= */}
      <section id="cards" className="mk-section mk-section--grey">
        <div className="mk-wrap">
          <div className="mk-head">
            <p className="mk-kicker">Made for the places people come back to</p>
            <h2 className="mk-title">Your colors. Your logo. Your reward.</h2>
            <p className="mk-body">
              Stamps, points, or money off. Switch between iPhone and Android to see how each one looks.
            </p>
          </div>
          <CardGallery cards={gallery} />
          <p className="mk-fine">The shops above are made up for these examples.</p>
        </div>
      </section>

      {/* ================= PRODUCT ================= */}
      <section id="product" className="mk-section">
        <div className="mk-wrap">
          <div className="mk-head">
            <p className="mk-kicker">Behind the counter</p>
            <h2 className="mk-title">Everything a regular needs, and nothing you have to babysit.</h2>
          </div>
          <div className="mk-tiles">
            {FEATURES.map((f, i) => (
              <FeatureTile key={f.slug} feature={f} big={i < 2} />
            ))}
            <PricingTile />
          </div>
        </div>
      </section>

      {/* ================= FAQ ================= */}
      <section id="faq" className="mk-section mk-section--grey">
        <div className="mk-wrap mk-faq-grid">
          <div className="mk-head">
            <p className="mk-kicker">Questions</p>
            <h2 className="mk-title">The things people ask first.</h2>
          </div>
          <div className="mk-faq">
            {FAQ.map((item) => (
              <details key={item.q} className="mk-faq-item">
                <summary>{item.q}</summary>
                <p>{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ================= CLOSING ================= */}
      <section className="mk-section mk-close">
        <div className="mk-close-glow" aria-hidden="true" />
        <div className="mk-wrap">
          <h2 className="mk-display mk-display--sm">
            Your regulars are already here.
            <br />
            <span className="mk-soft">Now they can carry you with them.</span>
          </h2>
          <div className="mk-hero-cta">
            <Link href="/signup" className="mk-btn mk-btn--light">
              Start your free month {arrow}
            </Link>
          </div>
          <p className="mk-close-note">First month free, then $24.99 a month per location.</p>
        </div>
      </section>

      <SiteFooter />

      {/* The sheets behind the product tiles, opened by public/mk-modals.js */}
      {FEATURES.map((f) => (
        <FeatureModal key={f.slug} feature={f} />
      ))}
      <Script src="/mk-modals.js" strategy="afterInteractive" />
    </div>
  );
}
