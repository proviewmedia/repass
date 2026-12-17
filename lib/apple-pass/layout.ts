// The Apple card's own layout, modeled on Apple's store card: the points
// balance large over the strip image (or stamp circles drawn into the strip),
// the next reward and how far away it is underneath, and the shop's details
// on the back. WalletWallet keeps using buildPassBody's layout unchanged; this
// only adds the extra facts the Apple layout needs to the same spec.

import { cheapestUnreachedTier, type PassBusinessInput, type PassCustomerInput } from "@/lib/wallet";

/**
 * Characters that fit across the row under the strip (17pt type on a 375pt
 * card). The next reward and what's left share the row only while both fit;
 * past this the reward name gets the row to itself instead of being cut off.
 */
export const SECONDARY_ROW_CHARS = 24;

/**
 * The most stamps a stamp card can ask for. The Rewards and Card design forms
 * hold stamp rewards to this; above it the circles get too small, so a card
 * that somehow has a bigger reward shows a number instead.
 */
export const MAX_STAMPS = 20;
export const MAX_STRIP_STAMPS = MAX_STAMPS;

export interface AppleCardLayout {
  businessName: string;
  programName: string;
  balance: number;
  style: "number" | "stamps";
  /** The cheapest reward not reached yet. */
  nextReward: { label: string; pointsCost: number } | null;
  /** True when the shop has rewards and the customer can redeem at least one. */
  rewardReady: boolean;
  /** Every active reward, cheapest first, for the back of the card. */
  rewards: { label: string; pointsCost: number }[];
  /** Circles to draw into the strip, or null to show the balance as a number. */
  stamps: { filled: number; total: number } | null;
  websiteUrl: string | null;
  phone: string | null;
  rewardTerms: string | null;
  address: string | null;
  reviewUrl: string | null;
  location: { latitude: number; longitude: number } | null;
}

function clean(value: string | null | undefined): string | null {
  const trimmed = (value || "").trim();
  return trimmed ? trimmed : null;
}

function httpsUrl(value: string | null | undefined): string | null {
  const trimmed = clean(value);
  if (!trimmed) return null;
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const url = new URL(withScheme);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

export function appleCardLayout(business: PassBusinessInput, customer: PassCustomerInput): AppleCardLayout {
  const rewards = [...(business.rewardTiers || [])]
    .sort((a, b) => a.pointsCost - b.pointsCost)
    .map((t) => ({ label: t.label, pointsCost: t.pointsCost }));
  const next = cheapestUnreachedTier(customer.pointsBalance, rewards);
  const rewardReady = rewards.some((t) => t.pointsCost <= customer.pointsBalance);
  const style = business.pointsDisplayStyle === "stamps" ? "stamps" : "number";

  let stamps: AppleCardLayout["stamps"] = null;
  if (style === "stamps") {
    // Size the row to the next reward; once every reward is reachable, show
    // the biggest one that fits as a full card.
    const target = next || [...rewards].reverse().find((t) => t.pointsCost <= MAX_STRIP_STAMPS) || null;
    if (target && target.pointsCost >= 1 && target.pointsCost <= MAX_STRIP_STAMPS) {
      stamps = { filled: Math.min(customer.pointsBalance, target.pointsCost), total: target.pointsCost };
    }
  }

  const details = business.cardDetails || {};
  const lat = details.latitude;
  const lng = details.longitude;
  const location =
    typeof lat === "number" && typeof lng === "number" && Math.abs(lat) <= 90 && Math.abs(lng) <= 180
      ? { latitude: lat, longitude: lng }
      : null;

  return {
    businessName: business.name,
    programName: clean(business.programName) || business.name,
    balance: customer.pointsBalance,
    style,
    nextReward: next ? { label: next.label, pointsCost: next.pointsCost } : null,
    rewardReady,
    rewards,
    stamps,
    websiteUrl: httpsUrl(details.websiteUrl),
    phone: clean(details.phone),
    rewardTerms: clean(details.rewardTerms),
    address: clean(details.address),
    reviewUrl: httpsUrl(details.reviewUrl),
    location,
  };
}

export type AppleField = { key: string; label?: string; value: string | number; changeMessage?: string; textAlignment?: string };

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
/** "5 MORE STAMPS" */
const remainingLabel = (n: number, unit: string) => `${n} MORE ${unit.toUpperCase()}${n === 1 ? "" : "S"}`;

/**
 * Field zones for the Apple layout. Keys are stable: a changeMessage only
 * fires when the value under the same key changes, and the "notifications"
 * back field is the reward banner anchor (its value comes from buildPassBody).
 */
export function appleLayoutFields(layout: AppleCardLayout, notification: { value: string; changeMessage?: string }) {
  const unit = layout.style === "stamps" ? "stamp" : "point";

  const headerFields: AppleField[] = [];
  const primaryFields: AppleField[] = [];
  const secondaryFields: AppleField[] = [];

  const toGo = layout.nextReward ? plural(layout.nextReward.pointsCost - layout.balance, unit) : null;

  if (layout.stamps) {
    // The circles are in the strip image, so the header carries the count
    // and announces each new stamp.
    headerFields.push({
      key: "stamps_header",
      label: "STAMPS",
      value: `${layout.stamps.filled}/${layout.stamps.total}`,
      changeMessage: "Your card now has %@ stamps",
    });
  } else {
    // The balance shows once, large over the strip, and announces changes.
    // The header (all that shows when cards are stacked in Wallet) carries
    // how far the next reward is instead of repeating the balance.
    if (toGo) headerFields.push({ key: "to_go_header", label: "TO GO", value: toGo });
    primaryFields.push({
      key: "balance",
      label: "POINTS",
      value: layout.balance,
      changeMessage: "You now have %@ points",
    });
  }

  if (layout.nextReward) {
    const fitsBesideToGo = layout.nextReward.label.length + toGo!.length <= SECONDARY_ROW_CHARS;
    if (layout.stamps && fitsBesideToGo) {
      // Short reward names sit beside what's left.
      secondaryFields.push({ key: "reward", label: "NEXT REWARD", value: layout.nextReward.label });
      secondaryFields.push({
        key: "to_go",
        label: "TO GO",
        value: toGo!,
        textAlignment: "PKTextAlignmentRight",
      });
    } else if (layout.stamps) {
      // A long reward name gets the whole row, with what's left in its label.
      secondaryFields.push({ key: "reward", label: `${remainingLabel(layout.nextReward.pointsCost - layout.balance, unit)} FOR`, value: layout.nextReward.label });
    } else {
      // Number cards already show what's left in the header.
      secondaryFields.push({ key: "reward", label: "NEXT REWARD", value: layout.nextReward.label });
    }
  } else if (layout.rewardReady) {
    secondaryFields.push({ key: "reward", label: "REWARD READY", value: "Ask at the counter" });
  } else {
    secondaryFields.push({ key: "reward", label: "PROGRAM", value: layout.programName });
  }

  const backFields: AppleField[] = [
    { key: "notifications", label: "Notifications", value: notification.value, ...(notification.changeMessage ? { changeMessage: notification.changeMessage } : {}) },
    { key: "next_reward_back", label: "Next reward", value: nextRewardLine(layout) },
    { key: "program", label: "Program", value: layout.programName },
  ];
  if (layout.rewards.length > 0) {
    backFields.push({
      key: "rewards",
      label: "Rewards",
      value: layout.rewards.map((r) => `${r.label}: ${plural(r.pointsCost, unit)}`).join("\n"),
    });
  }
  if (layout.rewardTerms) backFields.push({ key: "terms", label: "Terms", value: layout.rewardTerms });
  if (layout.address) backFields.push({ key: "address", label: "Address", value: layout.address });
  if (layout.phone) backFields.push({ key: "phone", label: "Phone", value: layout.phone });
  if (layout.websiteUrl) backFields.push({ key: "website", label: "Website", value: layout.websiteUrl });
  if (layout.reviewUrl) backFields.push({ key: "review", label: "Leave us a review", value: layout.reviewUrl });

  return { headerFields, primaryFields, secondaryFields, backFields };
}

export function nextRewardLine(layout: AppleCardLayout): string {
  const unit = layout.style === "stamps" ? "stamp" : "point";
  if (layout.nextReward) {
    const remaining = layout.nextReward.pointsCost - layout.balance;
    // The reward name leads so it keeps the shop's own capitals.
    return `${layout.nextReward.label} in ${remaining} more ${unit}${remaining === 1 ? "" : "s"}`;
  }
  if (layout.rewardReady) return "You have a reward ready to redeem";
  return " ";
}
