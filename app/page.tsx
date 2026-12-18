import Link from "next/link";
import { Bell, Gift, Mail, MapPin, Palette, QrCode, Star, Stamp, Upload, Users, Wallet, CheckCircle2 } from "lucide-react";
import { Brand } from "@/components/brand";
import { StructuredData, FAQ } from "@/components/structured-data";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CardGallery } from "@/components/marketing/CardGallery";
import { WalletCard } from "@/components/marketing/WalletCard";
import { SHOPS, shopById, shopCard } from "@/components/marketing/shops";
import "./site.css";

const arrow = (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);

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
  const [gallery, heroCards, firstVisit, nineStamps, rewardReady, cafeBack, consoleCard] = await Promise.all([
    Promise.all(SHOPS.map((s) => shopCard(s))),
    Promise.all(["gym", "florist", "cafe", "bakery", "barber"].map((id) => shopCard(shopById(id)))),
    shopCard(cafe, { balance: 1 }),
    shopCard(cafe, { balance: 9 }),
    shopCard(cafe, { balance: 10 }),
    shopCard(cafe, { balance: 7 }),
    shopCard(cafe, { balance: 3 }),
  ]);

  return (
    <div className="mk">
      <StructuredData />

      <nav className="mk-nav">
        <div className="mk-wrap mk-nav-inner">
          <Brand href={null} size={30} />
          <div className="mk-nav-links">
            <a href="#story">The story</a>
            <a href="#cards">Cards</a>
            <a href="#counter">For owners</a>
            <a href="#pricing">Pricing</a>
            <Link href="/login" className="mk-nav-quiet">
              Log in
            </Link>
            <Link href="/signup" className="mk-btn mk-btn--sm">
              Get started
            </Link>
          </div>
        </div>
      </nav>

      {/* ================= HERO ================= */}
      <header className="mk-hero">
        <div className="mk-wrap">
          <p className="mk-kicker">Repass Connect</p>
          <h1 className="mk-display">
            Every shop has its regulars.
            <br />
            <span className="mk-soft">Give them something to keep.</span>
          </h1>
          <p className="mk-lede">
            The ones who come in before work. The ones you know by their order. Repass gives them a card from your shop
            that lives in their phone, keeps count on its own, and reminds them where they belong.
          </p>
          <div className="mk-hero-cta">
            <a href="#story" className="mk-btn">
              Read the story {arrow}
            </a>
            <a href="#cards" className="mk-link">
              See the cards {arrow}
            </a>
          </div>
        </div>

        <div className="mk-fan" aria-label="Example loyalty cards for a gym, a florist, a café, a bakery and a barbershop">
          {heroCards.map((card, i) => (
            <div key={card.shop.id} className={`mk-fan-card mk-fan-card--${i}`}>
              <WalletCard card={card} />
            </div>
          ))}
        </div>
        <p className="mk-hero-note">For iPhone and Android. Nothing for anyone to download.</p>
      </header>

      {/* ================= THE OLD WAY ================= */}
      <section className="mk-section mk-section--dark">
        <div className="mk-wrap mk-narrow mk-center">
          <p className="mk-kicker mk-kicker--dim">Remember the punch card?</p>
          <h2 className="mk-title">The relationship was always real. The card just couldn&apos;t keep up.</h2>
          <p className="mk-body mk-body--dim">
            It lived in a wallet with nine others. It went through the wash. It was always at home on the day the coffee
            was free. And you never knew who held it, how often they came, or when they stopped coming.
          </p>
          <div className="mk-paper" aria-hidden="true">
            <div className="mk-paper-card">
              <span className="mk-paper-name">Coffee Card</span>
              <span className="mk-paper-holes">
                {Array.from({ length: 10 }).map((_, i) => (
                  <i key={i} className={i < 7 ? "on" : ""} />
                ))}
              </span>
              <span className="mk-paper-small">10th coffee free</span>
            </div>
          </div>
        </div>
      </section>

      {/* ================= THE STORY ================= */}
      <section id="story" className="mk-section">
        <div className="mk-wrap">
          <div className="mk-head">
            <p className="mk-kicker">One regular, start to finish</p>
            <h2 className="mk-title">Meet Maya. She comes in most mornings.</h2>
            <p className="mk-body">
              Here is how one regular and one café get to know each other with Repass. Your shop and your regulars will
              write their own version.
            </p>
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
              There is a small sign by the register. Maya scans it, fills in her name, email, and phone number, and the
              café&apos;s card is in her phone before her latte is ready.
            </p>
            <p>
              A welcome email follows in the café&apos;s colors, with her card inside and a button to add it to her
              wallet. No app, no account, no password to remember.
            </p>
          </Chapter>

          <Chapter
            n="02"
            flip
            title="Nobody counts. It just counts."
            art={
              <div className="mk-sale">
                <Card className="mk-sale-card">
                  <CardHeader className="pb-2">
                    <CardDescription>Register, 7:48 AM</CardDescription>
                    <CardTitle>Oat latte, $5.25</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="mk-sale-row">
                      <span className="mk-avatar">MR</span>
                      <span className="mk-sale-who">
                        <b>Maya R.</b>
                        <span>Matched by the email on the sale</span>
                      </span>
                      <Badge variant="success">
                        <Stamp className="h-3.5 w-3.5" /> +1 stamp
                      </Badge>
                    </div>
                  </CardContent>
                </Card>
                <div className="mk-pos">
                  <span>Square</span>
                  <span>Clover</span>
                  <span>Stripe</span>
                </div>
              </div>
            }
          >
            <p>
              The next morning she pays the way she always does. Your register sees the email or phone number on the
              sale, and a stamp lands on her card. Nobody behind the counter punches, scans, or asks for anything.
            </p>
            <p>
              No register connected? She can scan a check in code at the counter instead, or you can add the stamp from
              your dashboard with one tap.
            </p>
          </Chapter>

          <Chapter
            n="03"
            title="A tap on the shoulder."
            art={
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
            }
          >
            <p>
              Each stamp updates the card in her wallet, so she always knows where she stands without having to ask.
            </p>
            <p>
              Add your address, and the card can show up on her lock screen when she is near the shop. A gentle
              reminder that you are right around the corner.
            </p>
          </Chapter>

          <Chapter
            n="04"
            flip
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
              When she earns the reward, her phone tells her before you have to. The card says it plainly: reward ready,
              ask at the counter.
            </p>
            <p>
              On Square, you can link the reward to a discount, so it comes off at checkout and the stamps come off her
              card at the same time.
            </p>
          </Chapter>

          <Chapter
            n="05"
            title="And she tells a friend."
            art={
              <div className="mk-back-card">
                <WalletCard card={cafeBack} back />
              </div>
            }
          >
            <p>
              Turn the card over and your shop is all there: the address, the phone number, the website, every reward,
              and a link to leave you a review.
            </p>
            <p>The moment she is happiest with you is the moment that review link is in her hand.</p>
          </Chapter>

          <p className="mk-story-end">That is the whole idea. Not a program. A relationship that remembers.</p>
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

          <div className="mk-console">
            <aside className="mk-console-side" aria-hidden="true">
              <div className="mk-console-biz">{cafe.name}</div>
              {["Dashboard", "Customers", "Rewards", "Card Design", "Signage", "Settings"].map((label, i) => (
                <div key={label} className={`mk-console-item${i === 0 ? " on" : ""}`}>
                  {label}
                </div>
              ))}
            </aside>
            <div className="mk-console-main">
              <div className="mk-bento">
                <Card className="mk-bento-stats">
                  <CardHeader>
                    <CardTitle>Good morning</CardTitle>
                    <CardDescription>Here is how your regulars are doing.</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="mk-stats">
                      <div className="mk-stat">
                        <span className="mk-stat-icon">
                          <Users className="h-4 w-4" />
                        </span>
                        <span>
                          <b>214</b> <em>+12 this week</em>
                          <small>Customers</small>
                        </span>
                      </div>
                      <div className="mk-stat">
                        <span className="mk-stat-icon">
                          <Stamp className="h-4 w-4" />
                        </span>
                        <span>
                          <b>1,480</b> <em>+96 this week</em>
                          <small>Stamps given</small>
                        </span>
                      </div>
                      <div className="mk-stat">
                        <span className="mk-stat-icon">
                          <Gift className="h-4 w-4" />
                        </span>
                        <span>
                          <b>63</b> <em>+5 this week</em>
                          <small>Rewards earned</small>
                        </span>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="mk-bento-design">
                  <CardHeader>
                    <CardTitle>Card design</CardTitle>
                    <CardDescription>Change it once. Every card already out there updates.</CardDescription>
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

                <Card className="mk-bento-people">
                  <CardHeader>
                    <CardTitle>Customers</CardTitle>
                    <CardDescription>Everyone who carries your card.</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {[
                      ["MR", "Maya R.", "9 stamps", "today"],
                      ["DK", "Devon K.", "4 stamps", "yesterday"],
                      ["LS", "Lena S.", "Reward ready", "Monday"],
                    ].map(([initials, who, stamps, when]) => (
                      <div key={who} className="mk-person">
                        <span className="mk-avatar">{initials}</span>
                        <span className="mk-person-name">
                          <b>{who}</b>
                          <span>Last visit {when}</span>
                        </span>
                        <span className={stamps === "Reward ready" ? "mk-pill mk-pill--go" : "mk-pill"}>{stamps}</span>
                      </div>
                    ))}
                  </CardContent>
                </Card>

                <Card className="mk-bento-connect">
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
                  </CardContent>
                </Card>

                <Card className="mk-bento-rewards">
                  <CardHeader>
                    <CardTitle>Rewards</CardTitle>
                    <CardDescription>What your regulars are working toward.</CardDescription>
                  </CardHeader>
                  <CardContent>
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
            <Offer icon={<Stamp className="h-5 w-5" />} title="It counts itself">
              Connect Square, Clover, or Stripe and a sale with a customer on it earns a point, matched by email or phone.
            </Offer>
            <Offer icon={<QrCode className="h-5 w-5" />} title="Codes for the counter">
              A sign up code and a check in code for your counter. Works with no register connected at all.
            </Offer>
            <Offer icon={<Bell className="h-5 w-5" />} title="Lock screen updates">
              Every new stamp updates the card, and an earned reward shows up on their lock screen.
            </Offer>
            <Offer icon={<MapPin className="h-5 w-5" />} title="Near the shop">
              Add your address and the card can appear on their lock screen when they are close by.
            </Offer>
            <Offer icon={<Mail className="h-5 w-5" />} title="A proper welcome">
              New members get a welcome email in your shop&apos;s colors, with their card inside.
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

      {/* ================= PRICING ================= */}
      <section id="pricing" className="mk-section">
        <div className="mk-wrap mk-narrow mk-center">
          <p className="mk-kicker">Pricing</p>
          <h2 className="mk-title">One plan. $49 a month.</h2>
          <p className="mk-body">
            Set up your card and try it on your own phone for free. Billing starts when you go live. Unlimited
            customers, no fees on your sales, and you can cancel from your dashboard whenever you like.
          </p>
          <div className="mk-hero-cta mk-center">
            <Link href="/signup" className="mk-btn">
              Set up your card {arrow}
            </Link>
          </div>
        </div>
      </section>

      {/* ================= FAQ ================= */}
      <section id="faq" className="mk-section mk-section--grey">
        <div className="mk-wrap mk-narrow">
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
        <div className="mk-wrap mk-narrow mk-center">
          <h2 className="mk-display mk-display--sm">
            Your regulars are already here.
            <br />
            <span className="mk-soft">Now they can carry you with them.</span>
          </h2>
          <div className="mk-hero-cta mk-center">
            <Link href="/signup" className="mk-btn mk-btn--light">
              Set up your card {arrow}
            </Link>
          </div>
          <p className="mk-close-note">Free to set up. $49 a month once you go live.</p>
        </div>
      </section>

      <footer className="mk-foot">
        <div className="mk-wrap">
          <div className="mk-foot-grid">
            <div className="mk-foot-brand">
              <Brand href={null} size={26} />
              <p>Apple Wallet and Google Wallet loyalty cards for local shops.</p>
            </div>
            <div className="mk-foot-cols">
              <div>
                <h4>Repass</h4>
                <a href="#story">The story</a>
                <a href="#cards">Cards</a>
                <a href="#counter">For owners</a>
                <a href="#pricing">Pricing</a>
              </div>
              <div>
                <h4>Account</h4>
                <Link href="/signup">Get started</Link>
                <Link href="/login">Log in</Link>
                <a href="mailto:hello@proviewmedia.co">Contact</a>
              </div>
              <div>
                <h4>Legal</h4>
                <Link href="/terms">Terms of Service</Link>
                <Link href="/privacy">Privacy Notice</Link>
              </div>
            </div>
          </div>
          <div className="mk-foot-bottom">© 2026 Proview Media Co.</div>
        </div>
      </footer>
    </div>
  );
}
