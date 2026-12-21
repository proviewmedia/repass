import Link from "next/link";
import Script from "next/script";
import { QrCode, Wallet, CheckCircle2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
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

/** One step of Maya's story, as a tile: the phone, cropped by the tile, over the words. */
function StoryTile({ n, title, text, children }: { n: string; title: string; text: string; children: React.ReactNode }) {
  return (
    <div className="mk-tile mk-tile--static mk-story-tile">
      <div className="mk-tile-art mk-tile-art--phone">{children}</div>
      <div className="mk-tile-copy">
        <span className="mk-step-n">{n}</span>
        <p className="mk-tile-text">
          <b>{title}</b> {text}
        </p>
      </div>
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
      <header className="mk-hero3">
        <div className="mk-hero-bg" aria-hidden="true" />
        <div className="mk-wrap mk-hero3-grid">
          <div className="mk-hero3-copy">
            <p className="mk-kicker">Loyalty for Apple Wallet and Google Wallet</p>
            <h1 className="mk-display">The loyalty card nobody has to stamp.</h1>
            <p className="mk-lede">
              Your regulars carry your card in their phone. Every sale through Square, Clover, or Stripe adds the
              point for you.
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

          <div className="mk-hero3-art" aria-label="A customer's lock screen with the café's loyalty card">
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
      <section id="how" className="mk-section mk-v3">
        <div className="mk-wrap">
          <div className="mk-head">
            <p className="mk-kicker">How it works</p>
            <h2 className="mk-title">Set up once. Then it runs on its own.</h2>
          </div>
          <ol className="mk-tiles mk-tiles--3 mk-steps3">
            <li className="mk-tile mk-tile--static">
              <div className="mk-tile-art mk-tile-art--short" aria-hidden="true">
                <div className="mk-mini">
                  <span className="mk-mini-head">Card design</span>
                  <div className="mk-swatches">
                    {["#3b2418", "#14306b", "#3e5a48", "#8a2045", "#a8501b", "#17191d"].map((c, i) => (
                      <i key={c} style={{ background: c }} className={i === 0 ? "on" : ""} />
                    ))}
                  </div>
                  <span className="mk-pill mk-pill--go">Live preview</span>
                </div>
              </div>
              <div className="mk-tile-copy">
                <span className="mk-step-n">1</span>
                <p className="mk-tile-text">
                  <b>Design your card.</b> Your name, colors, logo, and reward, with a live preview of the Apple and
                  Google cards.
                </p>
              </div>
            </li>
            <li className="mk-tile mk-tile--static">
              <div className="mk-tile-art mk-tile-art--short" aria-hidden="true">
                <div className="mk-mini mk-mini--row">
                  <span className="mk-mini-qr">
                    <QrCode className="h-9 w-9" strokeWidth={1.6} />
                  </span>
                  <span className="mk-mini-stack">
                    <b>Scan to join</b>
                    <span>{cafe.name}</span>
                  </span>
                </div>
              </div>
              <div className="mk-tile-copy">
                <span className="mk-step-n">2</span>
                <p className="mk-tile-text">
                  <b>Put the code on your counter.</b> Customers scan it, fill in their name and email, and add your
                  card to their wallet. No app.
                </p>
              </div>
            </li>
            <li className="mk-tile mk-tile--static">
              <div className="mk-tile-art mk-tile-art--short" aria-hidden="true">
                <div className="mk-mini">
                  <div className="mk-connect-row">
                    <b>Square</b>
                    <Badge variant="success">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Connected
                    </Badge>
                  </div>
                  <div className="mk-connect-row">
                    <b>Clover</b>
                    <Badge variant="neutral">Connect</Badge>
                  </div>
                </div>
              </div>
              <div className="mk-tile-copy">
                <span className="mk-step-n">3</span>
                <p className="mk-tile-text">
                  <b>Connect your register.</b> Link Square, Clover, or Stripe. Each sale with a known customer on it
                  earns the point by itself.
                </p>
              </div>
            </li>
          </ol>
        </div>
      </section>

      {/* ================= THE STORY ================= */}
      <section id="story" className="mk-section mk-section--grey mk-v3">
        <div className="mk-wrap">
          <div className="mk-head">
            <p className="mk-kicker">One regular, start to finish</p>
            <h2 className="mk-title">Meet Maya. She comes in most mornings.</h2>
          </div>

          <div className="mk-tiles mk-tiles--3 mk-story3">
            <StoryTile
              n="01"
              title="The first hello."
              text="She scans the sign by the register, and the café's card is in her phone before her latte is ready. A welcome email follows."
            >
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
            </StoryTile>
            <StoryTile
              n="02"
              title="Nobody counts. It just counts."
              text="She pays like always. The register sees her on the sale, a stamp lands on her card, and nobody behind the counter lifts a finger."
            >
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
            </StoryTile>
            <StoryTile
              n="03"
              title="The tenth one is on you."
              text="Her phone tells her the reward is ready before you have to. On Square, it can come off right at checkout."
            >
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
            </StoryTile>
          </div>
        </div>
      </section>

      {/* ================= CARDS ================= */}
      <section id="cards" className="mk-section mk-v3">
        <div className="mk-wrap">
          <div className="mk-head">
            <p className="mk-kicker">Made for the places people come back to</p>
            <h2 className="mk-title">Your colors. Your logo. Your reward.</h2>
            <p className="mk-body">
              Stamps, points, or money off. Switch between iPhone and Android to see how each one looks.
            </p>
          </div>
          <CardGallery cards={gallery} />
          <p className="mk-fine">
            The shops above are made up for these examples.{" "}
            <Link href="/loyalty-programs">See how it works for your kind of shop</Link>.
          </p>
        </div>
      </section>

      {/* ================= PRODUCT ================= */}
      <section id="product" className="mk-section mk-section--grey mk-v3">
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
      <section id="faq" className="mk-section mk-v3">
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
      <section className="mk-v3 mk-cta-section">
        <div className="mk-wrap">
          <div className="mk-cta-card">
            <div className="mk-cta-glow" aria-hidden="true" />
            <div className="mk-cta-copy">
              <h2>
                Your regulars are already here.
                <br />
                <span>Now they can carry you with them.</span>
              </h2>
              <p>First month free, then $24.99 a month per location.</p>
            </div>
            <Link href="/signup" className="mk-btn mk-btn--light">
              Start your free month {arrow}
            </Link>
          </div>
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
