// What the in-house Google Wallet card shows, shared by the card itself
// (lib/google-wallet/layout.ts) and the Card design preview, so the preview
// matches the real card. Client safe: no Node imports here.

import type { AppleCardLayout } from "@/lib/apple-pass/layout";

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/**
 * Google always shows the program name large under the shop name, so a
 * program that's just the shop's name would print it twice. Then the card
 * says "Rewards" instead.
 */
export function googleCardTitle(layout: Pick<AppleCardLayout, "businessName" | "programName">): string {
  const program = layout.programName.trim();
  return program && program.toLowerCase() !== layout.businessName.trim().toLowerCase() ? program : "Rewards";
}

/** What the card shows for one customer; the dashboard preview uses this too. */
export function googleCardFields(layout: AppleCardLayout) {
  const unit = layout.style === "stamps" ? "stamp" : "point";
  const points = layout.stamps
    ? { label: "Stamps", value: `${layout.stamps.filled}/${layout.stamps.total}` }
    : { label: "Points", value: String(layout.balance) };
  let secondary: { label: string; value: string };
  let reward: { header: string; body: string };
  if (layout.nextReward) {
    secondary = { label: "To go", value: plural(layout.nextReward.pointsCost - layout.balance, unit) };
    reward = { header: "Next reward", body: layout.nextReward.label };
  } else if (layout.rewardReady) {
    secondary = { label: "Reward", value: "Ready" };
    reward = { header: "Reward ready", body: "Ask at the counter" };
  } else {
    secondary = { label: "Rewards", value: "Coming soon" };
    reward = { header: "Program", body: googleCardTitle(layout) };
  }
  return { points, secondary, reward };
}

