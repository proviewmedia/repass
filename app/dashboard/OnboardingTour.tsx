"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Gift, LayoutDashboard, Palette, Rocket, Smartphone, X, type LucideIcon } from "lucide-react";
import { finishTour } from "./actions";

// The first time walkthrough of the owner's console. Opens by itself the
// first time an owner reaches the dashboard before going live, and again from
// "Take the tour" in the setup card. Closing it at any step (X, Escape, or
// the last button) marks it seen, so it never opens on its own again.

interface Step {
  icon: LucideIcon;
  kicker: string;
  title: string;
  body: React.ReactNode;
  where?: string;
  list?: string[];
}

function steps(businessName: string, price: string): Step[] {
  return [
    {
      icon: LayoutDashboard,
      kicker: "Welcome",
      title: `Welcome to Repass, ${businessName}`,
      body: "This is your console. In a few minutes you'll have a loyalty card on your own phone. Here's the quick tour.",
      where: "Dashboard shows your customers, points and rewards at a glance.",
    },
    {
      icon: Palette,
      kicker: "Step 1",
      title: "Design your card",
      body: "Add your logo and colors, and choose stamps that fill in or a points number. The preview updates as you go, for Apple Wallet and Google Wallet.",
      where: "Card Design, in the menu",
    },
    {
      icon: Gift,
      kicker: "Step 2",
      title: "Set your reward",
      body: "Pick what regulars earn and how many visits or points it takes. You already have one from setup, so just check it reads right.",
      where: "Rewards, in the menu",
    },
    {
      icon: Smartphone,
      kicker: "Step 3",
      title: "Add a test card to your phone",
      body: "See exactly what your customers will get. This test card is only for you.",
      list: [
        "Open Card Design and tap Preview on your phone.",
        "Scan the code with your phone's camera. On your phone already? Tap Open it on this phone.",
        "Tap Add to Apple Wallet or Save to Google Wallet.",
      ],
    },
    {
      icon: Rocket,
      kicker: "Step 4",
      title: "Go live when you're ready",
      body: `Happy with how it looks? Tap Go live to open your sign up link and QR codes for customers. Your first month is free, then ${price} per location. Cancel any time.`,
      where: "Go live, on the Dashboard or in Settings, Billing",
    },
  ];
}

export default function OnboardingTour({
  businessName,
  price,
  startOpen,
  initialStep = 0,
}: {
  businessName: string;
  price: string;
  startOpen: boolean;
  initialStep?: number;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const [index, setIndex] = useState(initialStep);
  const [, startTransition] = useTransition();
  const all = steps(businessName, price);
  const step = all[index];
  const last = index === all.length - 1;

  useEffect(() => {
    if (startOpen && ref.current && !ref.current.open) ref.current.showModal();
  }, [startOpen]);

  function close(goTo?: string) {
    ref.current?.close();
    startTransition(async () => {
      await finishTour().catch(() => undefined);
      if (goTo) router.push(goTo);
      else router.replace("/dashboard");
    });
  }

  const Icon = step.icon;

  return (
    <dialog
      ref={ref}
      className="tour"
      aria-labelledby="tour-title"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="tour-card">
        <button type="button" className="tour-x" onClick={() => close()} aria-label="Close the tour">
          <X className="h-[18px] w-[18px]" />
        </button>
        <div className="tour-art" aria-hidden="true">
          <div className="tour-glow" />
          <span className="tour-icon">
            <Icon className="h-7 w-7" strokeWidth={1.8} />
          </span>
        </div>
        <div className="tour-copy">
          <p className="tour-kicker">{step.kicker}</p>
          <h2 id="tour-title" className="tour-title">
            {step.title}
          </h2>
          <p className="tour-body">{step.body}</p>
          {step.list && (
            <ol className="tour-list">
              {step.list.map((item, i) => (
                <li key={item}>
                  <span>{i + 1}</span>
                  {item}
                </li>
              ))}
            </ol>
          )}
          {step.where && <p className="tour-where">{step.where}</p>}
        </div>
        <div className="tour-foot">
          <div className="tour-dots" aria-label={`Step ${index + 1} of ${all.length}`}>
            {all.map((s, i) => (
              <i key={s.title} className={i === index ? "on" : undefined} />
            ))}
          </div>
          <div className="tour-btns">
            {index > 0 && (
              <button type="button" className="tour-btn tour-btn--quiet" onClick={() => setIndex(index - 1)}>
                <ArrowLeft className="h-4 w-4" /> Back
              </button>
            )}
            {last ? (
              <button type="button" className="tour-btn" onClick={() => close("/dashboard/card-design")}>
                Design my card <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button type="button" className="tour-btn" onClick={() => setIndex(index + 1)} autoFocus>
                {index === 0 ? "Show me" : "Next"} <ArrowRight className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </dialog>
  );
}
