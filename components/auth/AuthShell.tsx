import Link from "next/link";
import { Check } from "lucide-react";
import { Brand } from "@/components/brand";
import { WalletCard } from "@/components/marketing/WalletCard";
import { shopById, shopCard } from "@/components/marketing/shops";
import "@/app/auth.css";

// The frame every sign in, sign up, password and setup screen shares. Same
// language as the marketing site: navy ink, one indigo accent, white ground,
// hairlines, and a navy panel with the soft glow from the site's closing
// band. On phones the panel drops away and the form fills the screen.

type Aside = "card" | "setup" | "security";

const SETUP_STEPS = [
  { title: "Name your shop", body: "Pick your sign up link and first reward." },
  { title: "Design your card", body: "Your logo, colors, stamps or points." },
  { title: "Try it on your phone", body: "Add a test card to your own Wallet." },
  { title: "Go live when you're ready", body: "First month free, then from $24.99 a month." },
];

async function CardAside() {
  const card = await shopCard(shopById("cafe"), { balance: 7 });
  return (
    <>
      <p className="au-aside-kicker">Repass Connect</p>
      <h2 className="au-aside-title">The loyalty card nobody has to stamp.</h2>
      <div className="au-aside-card" aria-hidden="true">
        <WalletCard card={card} />
      </div>
      <ul className="au-aside-list">
        <li>
          <Check className="h-4 w-4" /> Lives in Apple Wallet and Google Wallet
        </li>
        <li>
          <Check className="h-4 w-4" /> Points add themselves from your register
        </li>
        <li>
          <Check className="h-4 w-4" /> Set up and try it on your phone free
        </li>
      </ul>
    </>
  );
}

function SetupAside({ current = 0 }: { current?: number }) {
  return (
    <>
      <p className="au-aside-kicker">Getting started</p>
      <h2 className="au-aside-title">Four steps to your first card.</h2>
      <ol className="au-steps">
        {SETUP_STEPS.map((step, i) => (
          <li key={step.title} className={i === current ? "is-current" : i < current ? "is-done" : undefined}>
            <span className="au-step-n">{i < current ? <Check className="h-3.5 w-3.5" /> : i + 1}</span>
            <span>
              <b>{step.title}</b>
              <span>{step.body}</span>
            </span>
          </li>
        ))}
      </ol>
    </>
  );
}

// No sample card here: its QR code could be mistaken for the one to scan.
function SecurityAside() {
  return (
    <>
      <p className="au-aside-kicker">Two-step login</p>
      <h2 className="au-aside-title">Your customers trust you with their details.</h2>
      <ul className="au-aside-list au-aside-list--text">
        <li>
          <Check className="h-4 w-4" /> A stolen password isn&apos;t enough
        </li>
        <li>
          <Check className="h-4 w-4" /> Works with any authenticator app
        </li>
        <li>
          <Check className="h-4 w-4" /> A new code every 30 seconds
        </li>
      </ul>
    </>
  );
}

export function AuthShell({
  title,
  subtitle,
  children,
  aside = "card",
  step,
  wide = false,
  footer,
}: {
  title: string;
  subtitle?: React.ReactNode;
  children: React.ReactNode;
  aside?: Aside;
  step?: number;
  wide?: boolean;
  footer?: React.ReactNode;
}) {
  return (
    <div className="au app-ui">
      <div className="au-main">
        <header className="au-top">
          <Link href="/" className="brand" aria-label="Repass Connect home">
            <Brand href={null} size={28} iconOnly />
            <span className="brand-word">Repass Connect</span>
          </Link>
        </header>
        <main className={`au-body${wide ? " au-body--wide" : ""}`}>
          <h1 className="au-title">{title}</h1>
          {subtitle && <p className="au-sub">{subtitle}</p>}
          <div className="au-content">{children}</div>
          {footer && <div className="au-alt">{footer}</div>}
        </main>
        <footer className="au-foot">
          <Link href="/terms">Terms</Link>
          <Link href="/privacy">Privacy</Link>
          <Link href="/pricing">Pricing</Link>
        </footer>
      </div>
      <aside className="au-aside">
        <div className="au-aside-glow" aria-hidden="true" />
        <div className="au-aside-inner">{aside === "setup" ? <SetupAside current={step} /> : aside === "security" ? <SecurityAside /> : <CardAside />}</div>
      </aside>
    </div>
  );
}

/** A message box above a form: red for problems, green for good news, grey for info. */
export function AuthMessage({
  tone,
  children,
}: {
  tone: "error" | "success" | "info";
  children: React.ReactNode;
}) {
  return (
    <div className={`au-msg au-msg--${tone}`} role={tone === "error" ? "alert" : "status"}>
      {children}
    </div>
  );
}
