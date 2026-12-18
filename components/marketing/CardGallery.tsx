import { WalletCard } from "./WalletCard";
import type { ShopCardProps } from "./shops";

// The gallery of sample shops, with the same iPhone and Android switch the
// Card design page has. Both versions of every card are in the page, and the
// switch is two radio buttons styled in site.css, so it works with no
// JavaScript at all (and before the page has finished loading).
export function CardGallery({ cards }: { cards: ShopCardProps[] }) {
  return (
    <div className="mk-wallets">
      <input type="radio" name="mk-wallet" id="mk-wallet-apple" className="mk-wallet-radio" defaultChecked />
      <input type="radio" name="mk-wallet" id="mk-wallet-google" className="mk-wallet-radio" />
      <div className="mk-toggle-row">
        <div className="mk-toggle" role="group" aria-label="Which wallet">
          <label htmlFor="mk-wallet-apple" className="mk-toggle-apple">
            iPhone
          </label>
          <label htmlFor="mk-wallet-google" className="mk-toggle-google">
            Android
          </label>
        </div>
      </div>
      <div className="mk-gallery">
        {cards.map((card) => (
          <figure key={card.shop.id} className="mk-gallery-item">
            <div className="mk-gallery-card">
              <div className="mk-only-apple">
                <WalletCard card={card} wallet="apple" />
              </div>
              <div className="mk-only-google">
                <WalletCard card={card} wallet="google" />
              </div>
            </div>
            <figcaption>
              <span className="mk-kind">{card.shop.kind}</span>
              <span className="mk-name">{card.shop.name}</span>
              <span className="mk-line">{card.shop.line}</span>
            </figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}
