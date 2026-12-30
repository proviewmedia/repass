import { headers } from "next/headers";
import QRCode from "qrcode";
import { Users, Sparkles, Gift, UserPlus, ScanLine, Lock } from "lucide-react";
import { getCurrentBusiness } from "@/lib/current-business";
import { findPreviewApplePass } from "@/lib/apple-pass/store";
import CopyLinkButton from "./CopyLinkButton";
import CopyQrButton from "./CopyQrButton";
import SetupStatusChips from "./SetupStatusChips";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { isLive } from "@/lib/subscription";
import { hasTwoStep } from "@/lib/two-step";
import OnboardingTour from "./OnboardingTour";
import { SetupStep, StatCard } from "./parts";

function SignageRow({
  icon,
  iconClass,
  title,
  url,
  qrSrc,
  qrAlt,
  filename,
}: {
  icon: React.ReactNode;
  iconClass: string;
  title: string;
  url: string;
  qrSrc: string;
  qrAlt: string;
  filename: string;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3 py-3">
      <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${iconClass}`}>{icon}</div>
      <div className="min-w-0 flex-1">
        <div className="text-[14px] font-semibold">{title}</div>
        <code className="block truncate font-mono text-[12.5px] text-muted-foreground">{url}</code>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={qrSrc} alt={qrAlt} width={64} height={64} className="shrink-0 rounded-lg border border-border" />
      <div className="flex shrink-0 items-center gap-1">
        <CopyLinkButton value={url} />
        <CopyQrButton dataUrl={qrSrc} filename={filename} />
      </div>
    </div>
  );
}

export default async function DashboardPage({
  searchParams: searchParamsPromise,
}: {
  searchParams: Promise<{ error?: string; welcome?: string; checkout?: string; notice?: string; tour?: string }>;
}) {
  const searchParams = await searchParamsPromise;
  const { supabase, business, user } = await getCurrentBusiness();

  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

  const { count: totalCustomers } = await supabase
    .from("customers")
    .select("id", { count: "exact", head: true })
    .eq("business_id", business.id)
    .is("removed_at", null);

  const { count: newCustomersThisWeek } = await supabase
    .from("customers")
    .select("id", { count: "exact", head: true })
    .eq("business_id", business.id)
    .is("removed_at", null)
    .gte("created_at", sevenDaysAgo);

  const { data: customers } = await supabase
    .from("customers")
    .select("points_balance")
    .eq("business_id", business.id)
    .is("removed_at", null);

  const { data: recentPositiveEvents } = await supabase
    .from("point_events")
    .select("delta")
    .eq("business_id", business.id)
    .gt("delta", 0)
    .gte("created_at", sevenDaysAgo);

  const { count: activeTierCount } = await supabase
    .from("reward_tiers")
    .select("id", { count: "exact", head: true })
    .eq("business_id", business.id)
    .is("archived_at", null);

  const { count: totalRewards } = await supabase
    .from("point_events")
    .select("id", { count: "exact", head: true })
    .eq("business_id", business.id)
    .lt("delta", 0);

  const { count: rewardsThisWeek } = await supabase
    .from("point_events")
    .select("id", { count: "exact", head: true })
    .eq("business_id", business.id)
    .lt("delta", 0)
    .gte("created_at", sevenDaysAgo);

  const { data: branding } = await supabase
    .from("businesses")
    .select("logo_url")
    .eq("id", business.id)
    .single();

  const { data: posConnection } = await supabase
    .from("pos_connections")
    .select("provider")
    .eq("business_id", business.id)
    .eq("provider", "square")
    .is("disconnected_at", null)
    .maybeSingle();

  const active = isLive(business.subscription_status);
  // Owners see their customers' names, emails and phones, so we ask every
  // owner to turn on two-step login until they have.
  const twoStepOn = hasTwoStep(user);
  // First time walkthrough: opens by itself once, before the shop goes live,
  // and any time from "Take the tour".
  const tourOpen =
    searchParams.tour === "1" || (!active && !user.user_metadata?.repass_tour_done_at);
  const goLiveHref = `/api/stripe/checkout?businessId=${business.id}`;

  // The sign-up link and QR codes are only shown once the shop is live; the
  // join and check-in pages are closed until then anyway.
  const headersList = await headers();
  const host = headersList.get("host");
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || (host ? `https://${host}` : "");
  const joinUrl = `${appUrl}/join/${business.slug}`;
  const checkinUrl = `${appUrl}/checkin/${business.slug}`;
  const [joinQr, checkinQr] = active
    ? await Promise.all([
        QRCode.toDataURL(joinUrl, { margin: 1, width: 220 }),
        QRCode.toDataURL(checkinUrl, { margin: 1, width: 220 }),
      ])
    : ["", ""];

  // Before going live, the owner's setup checklist needs to know whether
  // they've tried the card on their phone (the shop's preview card).
  const previewed = active ? false : !!(await findPreviewApplePass(business.id).catch(() => null));

  const totalPoints = (customers ?? []).reduce((sum, c) => sum + c.points_balance, 0);
  const pointsThisWeek = (recentPositiveEvents ?? []).reduce((sum, e) => sum + e.delta, 0);

  const setupItems = [
    {
      label: "Card designed",
      done: !!branding?.logo_url,
      href: "/dashboard/card-design",
    },
    {
      label: "Reward added",
      done: (activeTierCount ?? 0) > 0,
      href: "/dashboard/rewards",
    },
    {
      label: "POS connected",
      done: !!posConnection,
      href: "/dashboard/settings/connections",
    },
    {
      label: "Two-step login on",
      done: twoStepOn,
      href: "/two-step",
    },
    {
      label: "Subscription active",
      done: active,
      href: "/dashboard/settings/billing",
    },
  ];

  return (
    <main className="dash-content">
      <div className="flex flex-col gap-4 sm:gap-5">
        <div className="dash-head">
          <div>
            <h1>Dashboard</h1>
            <p className="auth-sub">
              {business.name} · {business.points_per_action} pt/visit · {activeTierCount ?? 0} reward
              {(activeTierCount ?? 0) === 1 ? "" : "s"} available
            </p>
          </div>
        </div>

        <OnboardingTour businessName={business.name} price="$24.99 a month" startOpen={tourOpen} />

        {searchParams.error && <Alert variant="destructive">{searchParams.error}</Alert>}
        {searchParams.notice === "password_updated" && <Alert>Your password is updated.</Alert>}

        {searchParams.welcome && !active && (
          <Alert>
            Your account is ready. Set up your card and try it on your phone, free. Go live when you&apos;re ready.
          </Alert>
        )}
        {searchParams.checkout === "success" &&
          (active ? (
            <Alert>You&apos;re live. Share your sign-up link and QR codes below to get your first customers.</Alert>
          ) : (
            <Alert>
              Payment received. Your shop goes live in a few seconds; refresh this page if your sign-up link
              doesn&apos;t show yet.
            </Alert>
          ))}
        {searchParams.checkout === "cancelled" && !active && (
          <Alert>No charge was made. Go live whenever you&apos;re ready.</Alert>
        )}

        {!active && (
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <CardTitle>Get set up</CardTitle>
                <a href="/dashboard?tour=1" className="text-[13px] font-semibold text-[#5b5bd6] hover:text-[#4545c2]">
                  Take the tour
                </a>
              </div>
              <CardDescription>
                Setting up and trying your card is free. Go live to open your sign-up link and QR codes and start
                issuing cards to customers.
              </CardDescription>
            </CardHeader>
            <CardContent className="gap-0 divide-y divide-border">
              <SetupStep
                number={1}
                title="Design your card"
                detail="Add your logo, colors and how points show: a number or stamps that fill in."
                done={!!branding?.logo_url}
                href="/dashboard/card-design"
                action="Design"
              />
              <SetupStep
                number={2}
                title="Set your reward"
                detail="Choose the reward and how many points it takes."
                done={(activeTierCount ?? 0) > 0}
                href="/dashboard/rewards"
                action="Add reward"
              />
              <SetupStep
                number={3}
                title="Add a test card to your phone"
                detail="In Card design, tap Preview on your phone, scan the code and add it to Apple Wallet or Google Wallet. Only you get this card."
                done={previewed}
                href="/dashboard/card-design"
                action="Preview"
              />
              <SetupStep
                number={4}
                title="Turn on two-step login"
                detail="Protects your customers' details. After your password, you'll type a short code from an app on your phone."
                done={twoStepOn}
                href="/two-step"
                action="Turn on"
              />
              <SetupStep
                number={5}
                title="Go live, first month free"
                detail="Opens your sign up link and QR codes for customers. Then $24.99 a month, or $249 a year. Cancel any time."
                done={false}
                href={goLiveHref}
                action="Go live"
              />
            </CardContent>
          </Card>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
          <StatCard
            icon={<Users className="h-5 w-5" />}
            label="Customers"
            value={totalCustomers ?? 0}
            delta={newCustomersThisWeek ?? 0}
          />
          <StatCard
            icon={<Sparkles className="h-5 w-5" />}
            label="Points given out"
            value={totalPoints}
            delta={pointsThisWeek}
          />
          <StatCard
            icon={<Gift className="h-5 w-5" />}
            label="Rewards earned"
            value={totalRewards ?? 0}
            delta={rewardsThisWeek ?? 0}
          />
        </div>

        {active && !twoStepOn && (
          <Alert variant="warning" className="flex flex-wrap items-center justify-between gap-3">
            <span>
              Protect your customers&apos; details: turn on two-step login, so a stolen password alone can&apos;t get
              into your shop.
            </span>
            <Button asChild size="sm">
              <a href="/two-step">Turn on two-step login</a>
            </Button>
          </Alert>
        )}

        {active && <SetupStatusChips items={setupItems} />}

        {active && (totalCustomers ?? 0) === 0 && (
          <Alert>No customers yet. Share your sign up link below to get your first one.</Alert>
        )}

        {active ? (
          <Card>
            <CardHeader>
              <CardTitle>Signage</CardTitle>
              <CardDescription>
                Print these or post them at your counter. Customers scan to join or check themselves in.
              </CardDescription>
            </CardHeader>
            <CardContent className="gap-0 divide-y divide-border">
              <SignageRow
                icon={<UserPlus className="h-4 w-4" />}
                iconClass="bg-indigo-100 text-indigo-600"
                title="New customer sign-up"
                url={joinUrl}
                qrSrc={joinQr}
                qrAlt="Sign-up QR code"
                filename="sign-up-qr.png"
              />
              <SignageRow
                icon={<ScanLine className="h-4 w-4" />}
                iconClass="bg-emerald-100 text-emerald-600"
                title="Self check-in"
                url={checkinUrl}
                qrSrc={checkinQr}
                qrAlt="Check-in QR code"
                filename="check-in-qr.png"
              />
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader>
              <CardTitle>Signage</CardTitle>
              <CardDescription>Your sign-up link and QR codes unlock when you go live.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-secondary">
                  <Lock className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1 text-[13px] text-muted-foreground">
                  Customers can join and check in once you go live. Until then, your test card from Card design is the
                  only card your shop issues.
                </div>
                <Button asChild size="sm" className="shrink-0">
                  <a href={goLiveHref}>Go live, first month free</a>
                </Button>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </main>
  );
}
