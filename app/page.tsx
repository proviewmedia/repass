import Link from "next/link";
import Script from "next/script";
import { Wallet, CheckCircle2 } from "lucide-react";
import { SiteFooter, SiteNav, StartButtons } from "@/components/marketing/SiteChrome";
import { StructuredData, FAQ } from "@/components/structured-data";
import { CardGallery } from "@/components/marketing/CardGallery";
import { WalletCard } from "@/components/marketing/WalletCard";
import { shopById, shopCard, type ShopCardProps } from "@/components/marketing/shops";
import { FEATURES, FeatureModal, FeatureTile } from "@/components/marketing/features";
import { ClosingCta, FaqSection, HowItWorks } from "@/components/marketing/SeoBlocks";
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

/** One moment of Maya's story: the phone, then the words. */
function Moment({ title, text, children }: { title: string; text: string; children: React.ReactNode }) {
  return (
    <li>
      <div className="mk-story-phone" aria-hidden="true">
        {children}
      </div>
      <h3>{title}</h3>
      <p>{text}</p>
    </li>
  );
}

/** A lock screen with the shop's notification and card on it. */
function LockScreen({ date, time, shop, text, card }: { date: string; time: string; shop: string; text: string; card: ShopCardProps }) {
  return (
    <Phone tone="dark">
      <div className="mk-lock">
        <div className="mk-lock-date">{date}</div>
        <div className="mk-lock-time">{time}</div>
        <div className="mk-lock-notes">
          <Notice shop={shop} text={text} />
          <div className="mk-lock-card">
            <WalletCard card={card} />
          </div>
        </div>
      </div>
    </Phone>
  );
}

export default async function Home() {
  const cafe = shopById("cafe");
  const [gallery, florist, firstVisit, nineStamps, rewardReady, threeStamps] = await Promise.all([
    Promise.all(["cafe", "gym", "boutique"].map((id) => shopCard(shopById(id)))),
    shopCard(shopById("florist")),
    shopCard(cafe, { balance: 1 }),
    shopCard(cafe, { balance: 9 }),
    shopCard(cafe, { balance: 10 }),
    shopCard(cafe, { balance: 3 }),
  ]);
  const bakery = await shopCard(shopById("bakery"));

  return (
    <div className="mk">
      <StructuredData />
      <SiteNav />
      <aside className="mk-ribbon" aria-label="Offer">
        Your first month is free, then from $24.99 a month per location. <Link href="/pricing">See pricing</Link>
      </aside>

      <main id="main">
        <header className="mk-tile mk-tile--cut">
          <div className="mk-copy">
            <h1>The loyalty card nobody has to stamp.</h1>
            <p className="mk-lead">It lives in your customer&apos;s phone. Your register adds the stamps.</p>
            <StartButtons />
          </div>
          <div className="mk-stage" role="img" aria-label="A customer's lock screen with a café's loyalty card, and two more shops' cards behind it">
            <div className="mk-fan mk-fan--l">
              <WalletCard card={gallery[1]} />
            </div>
            <LockScreen date="Thursday, March 12" time="7:49" shop={cafe.name} text="Your card now has 9 stamps" card={nineStamps} />
            <div className="mk-fan mk-fan--r">
              <WalletCard card={florist} />
            </div>
          </div>
        </header>

        <section id="story" className="mk-tile mk-tile--black">
          <div className="mk-copy">
            <h2>Meet Maya. She&apos;s a regular.</h2>
            <p className="mk-lead">From her first latte to the free one.</p>
          </div>
          <ol className="mk-story" tabIndex={0} aria-label="Maya's story, in three moments">
            <Moment title="She scans once." text="The café's card is in her phone before her latte is ready.">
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
            </Moment>
            <Moment title="She pays like always." text="The register sees her on the sale, and a stamp lands on her card.">
              <LockScreen date="Monday, March 2" time="7:51" shop={cafe.name} text="Your card now has 3 stamps" card={threeStamps} />
            </Moment>
            <Moment title="The tenth one is on you." text="Her phone tells her the reward is ready before you have to.">
              <LockScreen date="Friday, March 13" time="7:52" shop={cafe.name} text="🎉 Reward unlocked: Free latte!" card={rewardReady} />
            </Moment>
          </ol>
        </section>

        <div id="product" className="mk-grid">
          {FEATURES.map((f) => (
            <FeatureTile key={f.slug} feature={f} />
          ))}
          <section className="mk-tile mk-half">
            <div className="mk-copy">
              <h2>Made for your kind of shop.</h2>
              <p className="mk-lead">Cafés, barbers, bakeries, gyms, boutiques, and florists.</p>
              <div className="mk-go">
                <Link href="/loyalty-programs" className="mk-btn">
                  Find yours
                </Link>
              </div>
            </div>
            <div className="mk-art mk-art--card" aria-hidden="true">
              <div>
                <WalletCard card={bakery} />
              </div>
            </div>
          </section>
          <section className="mk-tile mk-tile--black mk-half">
            <div className="mk-copy">
              <h2>One simple plan.</h2>
              <p className="mk-lead">Unlimited customers. No fees on your sales.</p>
              <div className="mk-go">
                <Link href="/pricing" className="mk-btn">
                  See pricing
                </Link>
              </div>
            </div>
            <div className="mk-art">
              <div className="mk-price">
                <span>From</span>
                <b>$24.99</b>
                <span>a month per location, first month free</span>
              </div>
            </div>
          </section>
        </div>

        <section id="cards" className="mk-tile">
          <div className="mk-copy">
            <h2>
              <span className="mk-say">Your colors.</span> <span className="mk-say">Your logo.</span>{" "}
              <span className="mk-say">Your reward.</span>
            </h2>
            <p className="mk-lead">Stamps, points, or money off. On iPhone and Android.</p>
          </div>
          <div className="mk-wrap">
            <CardGallery cards={gallery} />
          </div>
        </section>

        <HowItWorks />
        <FaqSection id="faq" title="Questions? Answers." items={FAQ} />
        <ClosingCta title="Your regulars are already here." line="Now they can carry you with them." />
      </main>

      <SiteFooter />

      {/* The sheets behind the product tiles, opened by public/mk-modals.js */}
      {FEATURES.map((f) => (
        <FeatureModal key={f.slug} feature={f} />
      ))}
      <Script src="/mk-modals.js" strategy="afterInteractive" />
    </div>
  );
}
