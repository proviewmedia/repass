import { Card, CardContent } from "@/components/ui/card";
import { ACCESS_LOG_MONTHS, INACTIVE_SHOP_MONTHS, REMOVED_CUSTOMER_DAYS } from "@/lib/retention";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-[17px] font-bold tracking-tight">{title}</h2>
      <div className="flex flex-col gap-3 text-[14.5px] leading-relaxed text-foreground-soft">{children}</div>
    </section>
  );
}

// The agreement between Repass Connect and each shop about the shop's customer
// data. Part of the Terms (section 6 there). Shared by /data-agreement and the
// in-app Settings > Legal tab. Every promise here has to be true of the code:
// docs/compliance.md section 5 says where each one is kept.
export default function DataAgreementContent() {
  return (
    <>
      <div className="flex flex-col gap-2 pb-6">
        <h1 className="text-[28px] font-bold tracking-tight">Data Agreement</h1>
        <p className="text-[13.5px] text-muted-foreground">
          Effective and last updated: December 27, 2026. This agreement covers your customers&apos; personal details. It
          is between you, the shop, and CV Management Solutions, LLC, operator of Repass Connect (&ldquo;we,&rdquo;
          &ldquo;us&rdquo;), and is part of the Terms of Service.
        </p>
      </div>

      <Card>
        <CardContent className="flex flex-col gap-8 py-8">
          <Section title="1. Your customers' data is yours">
            <p>
              You decide who joins your program and why. We hold and use your customers&apos; details only for you, to
              run your loyalty program, and only as these terms, your settings and your requests tell us to. We don&apos;t
              sell them, use them for advertising, or use them for any other shop.
            </p>
          </Section>

          <Section title="2. What we hold">
            <ul className="list-disc pl-5">
              <li>First and last name, email address and phone number;</li>
              <li>Points balance, and when points were earned or spent;</li>
              <li>The wallet card we made for them, and what a phone needs to receive its updates.</li>
            </ul>
            <p>
              We never hold card numbers, bank details or what someone bought. Please don&apos;t put sensitive details,
              such as health information, into a customer&apos;s name or contact fields.
            </p>
          </Section>

          <Section title="3. What we ask of you">
            <ul className="list-disc pl-5">
              <li>Only add or import people whose details you&apos;re allowed to share with us;</li>
              <li>Tell your customers how you use their details, where the law asks you to;</li>
              <li>Keep your login to yourself, and turn on two-step login under Settings, Account.</li>
            </ul>
          </Section>

          <Section title="4. How we protect it">
            <ul className="list-disc pl-5">
              <li>Data is encrypted while it travels and where it&apos;s stored;</li>
              <li>The database itself keeps each shop to its own customers;</li>
              <li>Our own admin pages need two-step login;</li>
              <li>
                When customer details are opened in the dashboard, our admin pages or the Shopify app, we record who did it
                and when, and keep that record for {ACCESS_LOG_MONTHS} months;
              </li>
              <li>Testing is done with made-up customers, not yours;</li>
              <li>Only people who need access to run or support Repass Connect have it, and they keep it confidential.</li>
            </ul>
          </Section>

          <Section title="5. Companies that help us">
            <p>
              We use other companies to run the service: Supabase (database and login), Vercel (hosting), Resend (email),
              Apple and Google (wallet cards), Stripe (your subscription), and Anthropic, whose Claude assistant helps us
              build and maintain Repass Connect. If you connect Square, Shopify, Clover or Stripe, data also passes between
              us and them. We&apos;re responsible to you for how the companies we choose handle your customers&apos; data.
              We&apos;ll update this list and email you before adding a new one that handles it.
            </p>
            <p>Our database is in the United States.</p>
          </Section>

          <Section title="6. If data is ever leaked">
            <p>
              If we find that someone got to your customers&apos; details who shouldn&apos;t have, we&apos;ll email you as
              soon as we can and no later than 72 hours after we find out. We&apos;ll say what happened, whose details and
              which ones, what we&apos;ve done, and what you should do. We&apos;ll help you tell your customers and anyone
              the law says must be told.
            </p>
          </Section>

          <Section title="7. Requests from your customers">
            <p>
              If a customer asks to see, correct or erase their details, you can do most of it from your dashboard. Email us
              for the rest and we&apos;ll help. If they come to us first, we&apos;ll pass the request to you.
            </p>
          </Section>

          <Section title="8. How long we keep it">
            <ul className="list-disc pl-5">
              <li>Customers in your program: for as long as your shop is active;</li>
              <li>
                Customers you remove: {REMOVED_CUSTOMER_DAYS} days, so you can bring them back, then erased along with their
                point history;
              </li>
              <li>
                If your subscription ends: {INACTIVE_SHOP_MONTHS} months, in case you come back, then your customers are
                erased;
              </li>
              <li>If you delete your account: your customers are erased right away;</li>
              <li>
                Backups: when the database is backed up, each backup is kept for no more than 7 days. Anything we erase is
                gone from backups within 7 days too.
              </li>
            </ul>
            <p>
              Want something erased sooner, or a copy of your customers before you leave? Email us. Shops that only use
              Repass Connect inside Shopify are erased when Shopify tells us to, 48 hours after uninstalling.
            </p>
          </Section>

          <Section title="9. Checking on us">
            <p>
              Ask how we meet any promise here and we&apos;ll answer in writing, with what you reasonably need to show you
              meet your own obligations.
            </p>
          </Section>

          <Section title="10. The rest">
            <p>
              This agreement lasts as long as we hold your customers&apos; details. The Terms of Service, including the
              limits on liability, apply to it. If the two disagree about customer data, this agreement wins.
            </p>
            <p>
              Questions go to{" "}
              <a href="mailto:cuadventuresllc@gmail.com" className="underline">
                cuadventuresllc@gmail.com
              </a>
              .
            </p>
          </Section>
        </CardContent>
      </Card>
    </>
  );
}
