import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Gift, Lock, Sparkles, Users } from "lucide-react";
import DashboardSidebar from "@/app/dashboard/DashboardSidebar";
import OnboardingTour from "@/app/dashboard/OnboardingTour";
import { SetupStep, StatCard } from "@/app/dashboard/parts";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

// Design preview of a new owner's console with sample data, so the restyle
// and the first time walkthrough can be looked at on a Vercel preview, which
// has no database. Never served in production.
export const metadata: Metadata = { title: "Console preview", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function ConsolePreview({ searchParams: searchParamsPromise }: { searchParams: Promise<{ step?: string; tour?: string }> }) {
  const searchParams = await searchParamsPromise;
  if (process.env.VERCEL_ENV === "production") notFound();
  const step = Math.min(4, Math.max(0, Number(searchParams.step) || 0));
  const name = "Little Ember Coffee";

  return (
    <div className="app-ui flex min-h-screen flex-col bg-background sm:h-screen sm:flex-row sm:gap-3 sm:overflow-hidden sm:bg-[#0b1a33] sm:p-3">
      <DashboardSidebar businessName={name} />
      <main className="min-w-0 flex-1 overflow-hidden sm:rounded-3xl sm:bg-background sm:shadow-xl sm:shadow-black/30">
        <div className="h-full sm:overflow-y-auto">
          <main className="dash-content">
            <div className="flex flex-col gap-4 sm:gap-5">
              <OnboardingTour businessName={name} price="$24.99 a month" startOpen={searchParams.tour !== "0"} initialStep={step} />
              <div className="dash-head">
                <div>
                  <h1>Dashboard</h1>
                  <p className="auth-sub">{name} · 1 pt/visit · 1 reward available</p>
                </div>
              </div>
              <Alert>Your account is ready. Set up your card and try it on your phone, free. Go live when you&apos;re ready.</Alert>
              <Card>
                <CardHeader>
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <CardTitle>Get set up</CardTitle>
                    <a href="?tour=1" className="text-[13px] font-semibold text-[#5b5bd6] hover:text-[#4545c2]">
                      Take the tour
                    </a>
                  </div>
                  <CardDescription>
                    Setting up and trying your card is free. Go live to open your sign-up link and QR codes and start
                    issuing cards to customers.
                  </CardDescription>
                </CardHeader>
                <CardContent className="gap-0 divide-y divide-border">
                  <SetupStep number={1} title="Design your card" detail="Add your logo, colors and how points show: a number or stamps that fill in." done href="#" action="Design" />
                  <SetupStep number={2} title="Set your reward" detail="Choose the reward and how many points it takes." done href="#" action="Add reward" />
                  <SetupStep
                    number={3}
                    title="Add a test card to your phone"
                    detail="In Card design, tap Preview on your phone, scan the code and add it to Apple Wallet or Google Wallet. Only you get this card."
                    done={false}
                    href="#"
                    action="Preview"
                  />
                  <SetupStep
                    number={4}
                    title="Go live, first month free"
                    detail="Opens your sign up link and QR codes for customers. Then $24.99 a month, or $249 a year. Cancel any time."
                    done={false}
                    href="#"
                    action="Go live"
                  />
                </CardContent>
              </Card>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
                <StatCard icon={<Users className="h-5 w-5" />} label="Customers" value={0} />
                <StatCard icon={<Sparkles className="h-5 w-5" />} label="Points given out" value={0} />
                <StatCard icon={<Gift className="h-5 w-5" />} label="Rewards earned" value={0} />
              </div>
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
                      Customers can join and check in once you go live. Until then, your test card from Card design is
                      the only card your shop issues.
                    </div>
                    <Button size="sm" className="shrink-0">
                      Go live, first month free
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          </main>
        </div>
      </main>
    </div>
  );
}
