// The "loyalty program for ..." pages, one per kind of shop.
//
// Each page answers the search a shop owner actually types ("loyalty program
// for coffee shops", "barbershop punch card") with the sample card for that
// kind of shop and a few plain answers. Every claim here must be something the
// product does today; the FAQ on each page is also emitted as FAQPage JSON-LD,
// so the visible text and the markup come from this one list and cannot drift.

export interface Industry {
  slug: string;
  /** Which sample shop in shops.ts shows its card on the page. */
  shopId: string;
  /** Plural, lower case, as it reads in a sentence: "coffee shops". */
  plural: string;
  /** Short label for links and the hub. */
  label: string;
  metaTitle: string;
  metaDescription: string;
  h1: string;
  lede: string;
  points: { title: string; text: string }[];
  faq: { q: string; a: string }[];
}

export const INDUSTRIES: Industry[] = [
  {
    slug: "coffee-shops",
    shopId: "cafe",
    plural: "coffee shops",
    label: "Coffee shops",
    metaTitle: "Loyalty program for coffee shops: a digital punch card",
    metaDescription:
      "A coffee punch card that lives in Apple Wallet and Google Wallet. Square, Clover, and Stripe sales add the stamp. $24.99 a month, first month free.",
    h1: "A coffee punch card your regulars never forget at home.",
    lede: "Buy nine, get the tenth free, on a card that lives in their phone. Your register adds the stamp while you pull the next shot.",
    points: [
      {
        title: "Fast at a busy counter.",
        text: "When the sale runs through Square, Clover, or Stripe with their email or phone on it, the stamp lands on its own. No card to find, no stamp to press.",
      },
      {
        title: "A nudge on their lock screen.",
        text: "Each new stamp shows up on their phone, and the free drink announces itself the moment they earn it.",
      },
      {
        title: "Joins in the time it takes to steam milk.",
        text: "They scan the code by the register, type a name and email, and your card is in their wallet. Nothing to download.",
      },
    ],
    faq: [
      {
        q: "How many stamps should a coffee card have?",
        a: "Most cafés use 8 to 10 for a daily drink, so a regular earns a reward every couple of weeks. Repass Connect cards hold up to 20 stamps, and you can change the number later.",
      },
      {
        q: "Can the free drink come off at the register?",
        a: "On Square, yes. Link the reward to a Square discount and it can come off right at checkout.",
      },
      {
        q: "What if a customer pays cash?",
        a: "They scan the check in code on your counter, or you add the stamp from your dashboard with one click.",
      },
    ],
  },
  {
    slug: "barbershops",
    shopId: "barber",
    plural: "barbershops",
    label: "Barbershops",
    metaTitle: "Barbershop loyalty program: a digital punch card for cuts",
    metaDescription:
      "Reward regular clients with a loyalty card in Apple Wallet and Google Wallet. Every cut earns a stamp, the free one shows up on their phone. First month free.",
    h1: "Every cut counts toward the free one.",
    lede: "A loyalty card for your chair that clients carry in their phone, so the eighth visit is never lost in a wallet or a drawer.",
    points: [
      {
        title: "Stamps from the checkout you use.",
        text: "Ring up the cut in Square, Clover, or Stripe with the client on the sale, and the stamp adds itself.",
      },
      {
        title: "A reason to book the next one.",
        text: "Their lock screen shows how close they are, and tells them when the free cut is ready.",
      },
      {
        title: "Reviews from happy clients.",
        text: "The back of every card has your review link, and there is a printable review poster for the station.",
      },
    ],
    faq: [
      {
        q: "Can each barber have their own card?",
        a: "Each location has one card for the shop. Clients earn on every visit, whoever is in the chair.",
      },
      {
        q: "Do clients need an app?",
        a: "No. The card goes into Apple Wallet or Google Wallet, which are already on their phone.",
      },
      {
        q: "What if I do not use Square, Clover, or Stripe?",
        a: "The check in code at your station and the dashboard both work with no register connected at all.",
      },
    ],
  },
  {
    slug: "bakeries",
    shopId: "bakery",
    plural: "bakeries",
    label: "Bakeries",
    metaTitle: "Bakery loyalty program: a digital stamp card",
    metaDescription:
      "A bakery stamp card in Apple Wallet and Google Wallet. Stamps from Square, Clover, or Stripe sales, rewards on their lock screen. $24.99 a month, first month free.",
    h1: "A stamp card for the people who come in for bread every week.",
    lede: "Your Saturday regulars carry your card in their phone, and every loaf and pastry counts toward something sweet.",
    points: [
      {
        title: "Stamps or points.",
        text: "Keep it simple with stamps, or use a points count with rewards at different levels, like a free pastry at 5 and a free loaf at 10.",
      },
      {
        title: "Close by, top of mind.",
        text: "Add your address and the card can appear on their lock screen when they are near the shop.",
      },
      {
        title: "No line at the counter.",
        text: "Sales through Square, Clover, or Stripe with a known customer on them earn the stamp with nobody lifting a finger.",
      },
    ],
    faq: [
      {
        q: "Can I offer more than one reward?",
        a: "Yes. Set rewards at different levels, and their phone tells them when each one is unlocked.",
      },
      {
        q: "Can I change my card later?",
        a: "Yes. Change your colors, logo, or reward and the cards already in your customers' wallets update too.",
      },
      {
        q: "How do customers join?",
        a: "They scan the sign up code on your counter, add their name and email, and tap to add the card to their wallet.",
      },
    ],
  },
  {
    slug: "gyms-and-fitness-studios",
    shopId: "gym",
    plural: "gyms and fitness studios",
    label: "Gyms and studios",
    metaTitle: "Gym and fitness studio rewards program in Apple Wallet",
    metaDescription:
      "Reward members for showing up. A points card in Apple Wallet and Google Wallet, with a check in code at the front desk. First month free.",
    h1: "Reward the members who keep showing up.",
    lede: "A point for every class or visit, on a card that lives in their phone. Fifty classes in, the month is on you.",
    points: [
      {
        title: "Check in at the front desk.",
        text: "Members scan your check in code on the way in and the point lands on their card. No register needed.",
      },
      {
        title: "Progress they can see.",
        text: "A running points count on the card, and a lock screen alert when a reward unlocks.",
      },
      {
        title: "Know who is coming back.",
        text: "Your dashboard shows everyone who carries your card, where their points stand, and how this week compares.",
      },
    ],
    faq: [
      {
        q: "Does this replace my booking or membership software?",
        a: "No. Repass Connect is the loyalty card. It runs next to whatever you use for bookings and billing.",
      },
      {
        q: "Can I use points instead of stamps?",
        a: "Yes. Choose a running points count and set rewards at the levels you want.",
      },
      {
        q: "What does it cost?",
        a: "$24.99 a month per location, or $249 a year, and your first month is free when you go live.",
      },
    ],
  },
  {
    slug: "boutiques",
    shopId: "boutique",
    plural: "boutiques and retail shops",
    label: "Boutiques",
    metaTitle: "Boutique and retail loyalty program: a wallet rewards card",
    metaDescription:
      "A rewards card for boutiques and local retail in Apple Wallet and Google Wallet. Visits from Square, Clover, or Stripe earn rewards like money off. First month free.",
    h1: "A rewards card for the shoppers who come back to browse.",
    lede: "Five visits, then money off the next one. It lives in their phone, so they always have it when they walk in.",
    points: [
      {
        title: "Money off, or something free.",
        text: "Make the reward whatever fits your shop, from a discount to a gift with purchase.",
      },
      {
        title: "Bring in the customers you have.",
        text: "Already have customers in Square, Clover, or Stripe? Bring them in with one import.",
      },
      {
        title: "Your look, on their phone.",
        text: "Your name, colors, logo, and banner, with a live preview of the Apple and Google cards as you design.",
      },
    ],
    faq: [
      {
        q: "Does it charge a fee on my sales?",
        a: "No. One flat plan, $24.99 a month per location, and no fees on your sales.",
      },
      {
        q: "What can it see from my register?",
        a: "Only whether a sale completed and the email or phone on it. It never requests or stores card numbers or what was bought.",
      },
      {
        q: "Does it work for Android shoppers?",
        a: "Yes. The same card goes into Apple Wallet on iPhone and Google Wallet on Android.",
      },
    ],
  },
  {
    slug: "florists",
    shopId: "florist",
    plural: "florists",
    label: "Florists",
    metaTitle: "Florist loyalty program: a digital stamp card",
    metaDescription:
      "A loyalty card for flower shops in Apple Wallet and Google Wallet. Stamps from every bunch, a free bouquet on their lock screen. $24.99 a month, first month free.",
    h1: "A loyalty card that keeps your flower shop in their phone.",
    lede: "Six bunches in, the next bouquet is theirs. The card reminds them you are there between birthdays and anniversaries.",
    points: [
      {
        title: "Earned on every bunch.",
        text: "Sales through Square, Clover, or Stripe with the customer on them add the stamp by themselves.",
      },
      {
        title: "In their phone, near your door.",
        text: "Add your address and the card can show on their lock screen when they are close by.",
      },
      {
        title: "A warm first hello.",
        text: "Every new customer gets a welcome email with your card inside.",
      },
    ],
    faq: [
      {
        q: "What if most of my orders come by phone?",
        a: "Add the stamp from your dashboard with one click, or let the sale add it when it runs through a connected register.",
      },
      {
        q: "Can I try it before I pay?",
        a: "Yes. Design your card and send it to your own phone for free. Your first month is free when you go live.",
      },
      {
        q: "Do customers need an app?",
        a: "No. The card goes into Apple Wallet or Google Wallet, which are already on their phone.",
      },
    ],
  },
];

export function industryBySlug(slug: string): Industry | undefined {
  return INDUSTRIES.find((i) => i.slug === slug);
}
