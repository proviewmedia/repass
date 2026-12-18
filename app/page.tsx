import Link from "next/link";
import { Gift, Lock, MapPin, Palette, QrCode, ShieldCheck, Star, Stamp, Upload, Users, Wallet, CheckCircle2 } from "lucide-react";
import { SiteFooter, SiteNav, arrow } from "@/components/marketing/SiteChrome";
import { StructuredData, FAQ } from "@/components/structured-data";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CardGallery } from "@/components/marketing/CardGallery";
import { WalletCard } from "@/components/marketing/WalletCard";
import { SHOPS, shopById, shopCard } from "@/components/marketing/shops";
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

function Offer({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div className="mk-offer">
      <span className="mk-offer-icon">{icon}</span>
      <h3>{title}</h3>
      <p>{children}</p>
    </div>
  );
}

export default async function Home() {
  const cafe = shopById("cafe");
  const [gallery, firstVisit, nineStamps, rewardReady, consoleCard] = await Promise.all([
    Promise.all(SHOPS.map((s) => shopCard(s))),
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
              Maya scans the sign by the register, fills in her name, email, and phone number, and the café&apos;s card
              is in her phone before her latte is ready. A welcome email in the café&apos;s colors follows, with her card
              inside.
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
                      <WalletCard card={consoleCard} />
                    </div>
                  </div>
                </div>
              </Phone>
            }
          >
            <p>
              She pays the way she always does. The register sees her email or phone number on the sale, a stamp lands
              on her card, and her phone shows the new count. Nobody punches, scans, or asks.
            </p>
            <p>
              No register connected? She can scan a check in code at the counter, or you can add the stamp from your
              dashboard with one tap.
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
              When she earns the reward, her phone tells her before you have to. On Square, the reward can come off at
              checkout and the stamps come off her card at the same time. The back of the card holds your address,
              rewards, and a link to leave you a review.
            </p>
          </Chapter>
        </div>
      </section>

      {/* ================= CARDS ================= */}
      <section id="cards" className="mk-section mk-section--grey">
        <div className="mk-wrap">
          <div className="mk-head">
            <p className="mk-kicker">Made for the places people come back to</p>
            <h2 className="mk-title">Your colors. Your logo. Your reward.</h2>
            <p className="mk-body">
              Stamps for the café, points for the gym, money off for the boutique. Each card here is drawn by the same
              code that builds the real one, so this is what your customers see.
            </p>
          </div>
          <CardGallery cards={gallery} />
          <p className="mk-fine">The shops above are made up for these examples.</p>
        </div>
      </section>

      {/* ================= BEHIND THE COUNTER ================= */}
      <section id="counter" className="mk-section">
        <div className="mk-wrap">
          <div className="mk-head">
            <p className="mk-kicker">Behind the counter</p>
            <h2 className="mk-title">Calm on your side, too.</h2>
            <p className="mk-body">
              Your dashboard stays out of your way. Design the card, get to know your regulars, and let the register do
              the counting.
            </p>
          </div>

          <div className="mk-feats">
            <div className="mk-feat">
              <div className="mk-feat-copy">
                <h3>Make it yours.</h3>
                <p>Pick your colors, add your logo and banner, and watch the card change as you go. Every card already out there updates too.</p>
              </div>
              <Card className="mk-feat-card">
                <CardHeader>
                  <CardTitle>Card design</CardTitle>
                  <CardDescription>{cafe.name}</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="mk-swatches" aria-hidden="true">
                    {["#3b2418", "#14306b", "#3e5a48", "#8a2045", "#a8501b", "#17191d"].map((c, i) => (
                      <i key={c} style={{ background: c }} className={i === 0 ? "on" : ""} />
                    ))}
                  </div>
                  <div className="mk-console-card">
                    <WalletCard card={consoleCard} />
                  </div>
                </CardContent>
              </Card>
            </div>

            <div className="mk-feat mk-feat--flip">
              <div className="mk-feat-copy">
                <h3>Know your regulars.</h3>
                <p>Everyone who carries your card, in one list. Look someone up, fix a detail, or add a point by hand.</p>
              </div>
              <Card className="mk-feat-card">
                <CardHeader>
                  <CardTitle>Customers</CardTitle>
                  <CardDescription>Everyone who carries your card.</CardDescription>
                </CardHeader>
                <CardContent>
                  {[
                    ["MR", "Maya R.", "maya@example.com", 9],
                    ["DK", "Devon K.", "devon@example.com", 4],
                    ["LS", "Lena S.", "lena@example.com", 10],
                  ].map(([initials, who, email, points]) => (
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
                </CardContent>
              </Card>
            </div>

            <div className="mk-feat">
              <div className="mk-feat-copy">
                <h3>Let the register count.</h3>
                <p>Connect Square, Clover, or Stripe once. A sale with a customer on it earns a stamp, and the reward takes care of itself.</p>
              </div>
              <Card className="mk-feat-card">
                <CardHeader>
                  <CardTitle>Connections</CardTitle>
                  <CardDescription>A sale with a customer on it earns a stamp.</CardDescription>
                </CardHeader>
                <CardContent>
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
                  <div className="mk-reward">
                    <Gift className="h-4 w-4" />
                    <b>Free latte</b>
                    <span>10 stamps</span>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </section>

      {/* ================= THE NUMBERS ================= */}
      <section id="numbers" className="mk-section mk-section--dark">
        <div className="mk-wrap">
          <div className="mk-head">
            <p className="mk-kicker mk-kicker--dim">See how it is going</p>
            <h2 className="mk-title">Your regulars, in numbers.</h2>
            <p className="mk-body mk-body--dim">
              Open the dashboard and see how many people carry your card, the points you have given out, and the rewards
              they have earned, with what changed this week.
            </p>
          </div>
          <div className="mk-numbers">
            {(
              [
                [<Users key="u" className="h-5 w-5" />, "214", "+12 this week", "Customers"],
                [<Stamp key="s" className="h-5 w-5" />, "1,480", "+96 this week", "Points given out"],
                [<Gift key="g" className="h-5 w-5" />, "63", "+5 this week", "Rewards earned"],
              ] as const
            ).map(([icon, value, delta, label]) => (
              <div key={label} className="mk-number">
                <span className="mk-stat-icon">{icon}</span>
                <b>{value}</b>
                <em>{delta}</em>
                <small>{label}</small>
              </div>
            ))}
          </div>
          <p className="mk-fine">Sample numbers for a made up café.</p>
        </div>
      </section>

      {/* ================= WHAT YOU GET ================= */}
      <section className="mk-section mk-section--grey">
        <div className="mk-wrap">
          <div className="mk-head">
            <p className="mk-kicker">What comes with it</p>
            <h2 className="mk-title">One card, and everything around it.</h2>
          </div>
          <div className="mk-offers">
            <Offer icon={<Wallet className="h-5 w-5" />} title="Apple Wallet and Google Wallet">
              One card for iPhone and Android, added with a tap. Nothing for your customers to download.
            </Offer>
            <Offer icon={<Palette className="h-5 w-5" />} title="Designed by you">
              Your name, colors, logo, and banner, with a live preview as you go. Stamps up to 20, or points.
            </Offer>
            <Offer icon={<QrCode className="h-5 w-5" />} title="Codes for the counter">
              A sign up code and a check in code for your counter. Works with no register connected at all.
            </Offer>
            <Offer icon={<MapPin className="h-5 w-5" />} title="Near the shop">
              Add your address and the card can appear on their lock screen when they are close by.
            </Offer>
            <Offer icon={<Star className="h-5 w-5" />} title="Reviews, close at hand">
              A review link on the back of every card, and a printable review poster for the counter.
            </Offer>
            <Offer icon={<Upload className="h-5 w-5" />} title="Bring your customers">
              Already have customers in Square, Clover, or Stripe? Bring them in with one import.
            </Offer>
          </div>
        </div>
      </section>

      {/* ================= TRUST AND PRICE ================= */}
      <section id="pricing" className="mk-section">
        <div className="mk-wrap">
          <div className="mk-price-band">
            <div>
              <p className="mk-kicker">Pricing</p>
              <h2 className="mk-title">$24.99 a month per location.</h2>
              <p className="mk-body">
                Your first month is free. Unlimited customers, no fees on your sales, and you can cancel from your
                dashboard whenever you like.
              </p>
              <div className="mk-hero-cta">
                <Link href="/pricing" className="mk-btn">
                  See what is included {arrow}
                </Link>
              </div>
            </div>
            <ul className="mk-trust">
              <li>
                <ShieldCheck className="h-5 w-5" />
                <span>
                  <b>Payments handled by Stripe</b>
                  <span>Your billing runs through Stripe&apos;s secure checkout.</span>
                </span>
              </li>
              <li>
                <Lock className="h-5 w-5" />
                <span>
                  <b>Never stores card numbers</b>
                  <span>From your register it reads only the sale and the email or phone on it.</span>
                </span>
              </li>
              <li>
                <Wallet className="h-5 w-5" />
                <span>
                  <b>Apple Wallet and Google Wallet</b>
                  <span>Real wallet cards, nothing for customers to download.</span>
                </span>
              </li>
              <li>
                <CheckCircle2 className="h-5 w-5" />
                <span>
                  <b>Cancel any time</b>
                  <span>From the billing page, with no cancellation fee.</span>
                </span>
              </li>
            </ul>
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
    </div>
  );
}
