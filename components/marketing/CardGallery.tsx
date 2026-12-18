"use client";

import { useState } from "react";
import { WalletCard } from "./WalletCard";
import type { ShopCardProps } from "./shops";

// The gallery of sample shops, with the same Apple and Google switch the
// Card design page has.
export function CardGallery({ cards }: { cards: ShopCardProps[] }) {
  const [wallet, setWallet] = useState<"apple" | "google">("apple");

  return (
    <>
      <div className="mk-toggle-row">
        <div className="mk-toggle" role="tablist" aria-label="Which wallet">
          <button type="button" role="tab" aria-selected={wallet === "apple"} className={wallet === "apple" ? "on" : ""} onClick={() => setWallet("apple")}>
            iPhone
          </button>
          <button type="button" role="tab" aria-selected={wallet === "google"} className={wallet === "google" ? "on" : ""} onClick={() => setWallet("google")}>
            Android
          </button>
        </div>
      </div>
      <div className="mk-gallery">
        {cards.map((card) => (
          <figure key={card.shop.id} className="mk-gallery-item">
            <div className="mk-gallery-card">
              <WalletCard card={card} wallet={wallet} />
            </div>
            <figcaption>
              <span className="mk-kind">{card.shop.kind}</span>
              <span className="mk-name">{card.shop.name}</span>
              <span className="mk-line">{card.shop.line}</span>
            </figcaption>
          </figure>
        ))}
      </div>
    </>
  );
}
