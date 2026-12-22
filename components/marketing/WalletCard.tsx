"use client";

// One sample card, drawn by the same preview components the Card design page
// uses, so the site shows exactly what the dashboard (and the customer) sees.

import ApplePreview from "@/app/dashboard/card-design/ApplePreview";
import GooglePreview from "@/app/dashboard/card-design/GooglePreview";
import type { ShopCardProps } from "./shops";

export function WalletCard({
  card,
  wallet = "apple",
  back = false,
}: {
  card: ShopCardProps;
  wallet?: "apple" | "google";
  back?: boolean;
}) {
  const a = card.apple;
  return wallet === "apple" ? (
    <ApplePreview
      name={a.name}
      layout={a.layout}
      fields={a.fields}
      colors={a.colors}
      logoSrc={a.logoSrc}
      bannerSrc={a.bannerSrc}
      qrSrc={a.qrSrc}
      showBack={back}
    />
  ) : (
    <GooglePreview
      name={a.name}
      layout={a.layout}
      backFields={a.fields.backFields}
      colors={a.colors}
      logoSrc={a.logoSrc}
      wideLogoSrc={a.wideLogoSrc}
      bannerSrc={a.bannerSrc}
      qrSrc={a.qrSrc}
      showBack={back}
    />
  );
}
