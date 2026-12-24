import { CreditCard } from "lucide-react";
import { getCurrentBusiness } from "@/lib/current-business";
import { getStripe } from "@/lib/stripe";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { CLOVER_PRICE, isLive } from "@/lib/subscription";
import { createAdminClient } from "@/lib/supabase/admin";
import { cloverBillingEnabled, syncCloverBilling } from "@/lib/clover-billing";
import type { PosConnectionRow } from "@/lib/clover";
import { planPageUrl, shopifyBillingEnabled, syncShopifyBilling } from "@/lib/shopify-billing";
import type { ShopifyConnectionRow } from "@/lib/shopify";

function formatMoney(cents: number, currency: string): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: currency.toUpperCase() }).format(cents / 100);
}

function formatSubscriptionStatus(status: string): string {
  switch (status) {
    case "active":
      return "Active";
    case "trialing":
      return "Trial";
    case "past_due":
      return "Payment past due";
    case "canceled":
      return "Canceled";
    case "incomplete":
    case "incomplete_expired":
      return "Incomplete";
    case "unpaid":
      return "Unpaid";
    default:
      return status;
  }
}

interface CloverBilling {
  status: string;
  isPayer: boolean;
}

// Null unless this shop is connected to Clover. Asks Clover again on each visit
// so a shop that just fixed its payment sees it here right away.
async function getCloverBilling(
  supabase: Awaited<ReturnType<typeof getCurrentBusiness>>["supabase"],
  businessId: string,
): Promise<CloverBilling | null> {
  if (!cloverBillingEnabled()) return null;
  const { data: connection } = await supabase
    .from("pos_connections")
    .select("id, business_id, external_merchant_id, access_token, refresh_token, token_expires_at")
    .eq("business_id", businessId)
    .eq("provider", "clover")
    .is("disconnected_at", null)
    .maybeSingle<PosConnectionRow>();
  if (!connection) return null;

  await syncCloverBilling(createAdminClient(), connection).catch((err) =>
    console.error("[clover-billing] billing page check failed", err),
  );
  const { data: row } = await supabase
    .from("clover_subscriptions")
    .select("status, is_payer")
    .eq("business_id", businessId)
    .maybeSingle();
  return { status: row?.status ?? "unknown", isPayer: row?.is_payer ?? false };
}

// The same for a shop connected to Shopify.
async function getShopifyBilling(
  supabase: Awaited<ReturnType<typeof getCurrentBusiness>>["supabase"],
  businessId: string,
): Promise<{ status: string; isPayer: boolean; planUrl: string | null } | null> {
  if (!shopifyBillingEnabled()) return null;
  const { data: connection } = await supabase
    .from("pos_connections")
    .select("id, business_id, external_merchant_id, access_token, refresh_token, token_expires_at")
    .eq("business_id", businessId)
    .eq("provider", "shopify")
    .is("disconnected_at", null)
    .maybeSingle<ShopifyConnectionRow>();
  if (!connection) return null;

  await syncShopifyBilling(createAdminClient(), connection).catch((err) =>
    console.error("[shopify-billing] billing page check failed", err),
  );
  const { data: row } = await supabase
    .from("shopify_subscriptions")
    .select("status, is_payer")
    .eq("business_id", businessId)
    .maybeSingle();
  return {
    status: row?.status ?? "unknown",
    isPayer: row?.is_payer ?? false,
    planUrl: planPageUrl(connection.external_merchant_id),
  };
}

function cloverMessage(status: string): string {
  switch (status) {
    case "active":
    case "trialing":
      return "Clover charges you along with your other Clover fees. To change or cancel, open Repass Connect in the Clover App Market.";
    case "past_due":
      return "Clover couldn't collect your last payment, so your sign up page is paused. Update your payment details with Clover and it opens again.";
    case "incomplete":
      return "Choose the paid plan for Repass Connect in the Clover App Market to go live.";
    case "unknown":
      return "We couldn't check your plan with Clover just now. Refresh in a minute, or email hello@proviewmedia.co.";
    default:
      return "Clover shows no active plan for this shop. Open Repass Connect in the Clover App Market to start one.";
  }
}

export default async function BillingPage() {
  const { supabase, business } = await getCurrentBusiness();
  const [clover, shopify] = await Promise.all([
    getCloverBilling(supabase, business.id),
    getShopifyBilling(supabase, business.id),
  ]);

  const { data: billingRow } = await supabase
    .from("businesses")
    .select("stripe_customer_id, stripe_subscription_id")
    .eq("id", business.id)
    .single();

  const stripeCustomerId = billingRow?.stripe_customer_id as string | null;
  const hasYearly = Boolean(process.env.STRIPE_PRICE_ID_YEARLY);
  const stripeSubscriptionId = billingRow?.stripe_subscription_id as string | null;

  let planAmount: string | null = null;
  let planInterval: string | null = null;
  let nextBillingDate: string | null = null;
  let invoices: { id: string; date: string; amount: string; status: string; url: string | null }[] = [];
  let stripeError: string | null = null;

  if (stripeCustomerId) {
    try {
      const stripe = getStripe();

      if (stripeSubscriptionId) {
        const subscription = await stripe.subscriptions.retrieve(stripeSubscriptionId);
        const item = subscription.items.data[0];
        if (item) {
          planAmount = formatMoney(item.price.unit_amount || 0, item.price.currency);
          planInterval = item.price.recurring?.interval || "month";
          nextBillingDate = new Date(item.current_period_end * 1000).toLocaleDateString();
        }
      }

      const invoiceList = await stripe.invoices.list({ customer: stripeCustomerId, limit: 12 });
      invoices = invoiceList.data.map((inv) => ({
        id: inv.id!,
        date: new Date(inv.created * 1000).toLocaleDateString(),
        amount: formatMoney(inv.amount_paid, inv.currency),
        status: inv.status || "unknown",
        url: inv.hosted_invoice_url || null,
      }));
    } catch (err) {
      stripeError = `Couldn't load billing details from Stripe: ${(err as Error).message}`;
    }
  }

  return (
    <div className="flex flex-col gap-4 sm:gap-5">
      <p className="text-[14.5px] text-muted-foreground">
        What you&apos;re paying, when you&apos;re charged, and your payment history.
      </p>

      {stripeError && <Alert variant="destructive">{stripeError}</Alert>}

      {clover && !clover.isPayer && isLive(clover.status) && (
        <Alert variant="destructive">
          You have a plan with us and another through Clover, so you may be charged twice. Cancel one of them, or email
          hello@proviewmedia.co and we&apos;ll sort it out.
        </Alert>
      )}

      {shopify && !shopify.isPayer && isLive(shopify.status) && (
        <Alert variant="destructive">
          You have a plan with us and another through Shopify, so you may be charged twice. Cancel one of them, or email
          hello@proviewmedia.co and we&apos;ll sort it out.
        </Alert>
      )}

        {shopify && (shopify.isPayer || (!stripeSubscriptionId && !clover?.isPayer)) ? (
          <Card>
            <CardHeader className="flex-row items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="tile-accent flex h-11 w-11 shrink-0 items-center justify-center rounded-xl">
                  <CreditCard className="h-5 w-5 text-indigo-600" strokeWidth={1.5} />
                </div>
                <div>
                  <CardTitle>Billed by Shopify</CardTitle>
                  <CardDescription className="mt-0.5">On your Shopify bill, with your other apps</CardDescription>
                </div>
              </div>
              <Badge variant={isLive(shopify.status) ? "success" : "warning"} className="shrink-0">
                {shopify.status === "unknown" ? "Not checked" : formatSubscriptionStatus(shopify.status)}
              </Badge>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <p className="text-[13.5px] text-muted-foreground">
                {shopify.status === "unknown"
                  ? "We couldn't check your plan with Shopify just now. Refresh in a minute, or email hello@proviewmedia.co."
                  : isLive(shopify.status)
                    ? "You see, change or cancel your plan in your Shopify admin."
                    : "Pick your plan in your Shopify admin to go live."}
              </p>
              {shopify.planUrl && (
                <Button asChild size="sm" className="w-fit rounded-full">
                  <a href={shopify.planUrl} target="_blank" rel="noopener">
                    {isLive(shopify.status) ? "Manage plan in Shopify" : "Choose a plan in Shopify"}
                    <span className="sr-only">(opens in a new tab)</span>
                  </a>
                </Button>
              )}
            </CardContent>
          </Card>
        ) : clover && (clover.isPayer || !stripeSubscriptionId) ? (
          <Card>
            <CardHeader className="flex-row items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="tile-accent flex h-11 w-11 shrink-0 items-center justify-center rounded-xl">
                  <CreditCard className="h-5 w-5 text-indigo-600" strokeWidth={1.5} />
                </div>
                <div>
                  <CardTitle>Billed by Clover</CardTitle>
                  <CardDescription className="mt-0.5">{CLOVER_PRICE} a month, after a free first month</CardDescription>
                </div>
              </div>
              <Badge variant={isLive(clover.status) ? "success" : "warning"} className="shrink-0">
                {clover.status === "unknown" ? "Not checked" : formatSubscriptionStatus(clover.status)}
              </Badge>
            </CardHeader>
            <CardContent>
              <p className="text-[13.5px] text-muted-foreground">{cloverMessage(clover.status)}</p>
            </CardContent>
          </Card>
        ) : !stripeCustomerId ? (
          <Card>
            <CardHeader className="flex-row items-start gap-3">
              <div className="tile-accent flex h-11 w-11 shrink-0 items-center justify-center rounded-xl">
                <CreditCard className="h-5 w-5 text-indigo-600" strokeWidth={1.5} />
              </div>
              <div>
                <CardTitle>No subscription yet</CardTitle>
                <CardDescription className="mt-0.5">Go live to open your sign-up link and QR codes and start issuing cards to customers.</CardDescription>
              </div>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <p className="text-[13.5px] text-muted-foreground">
                Your first month is free. Then $24.99 a month{hasYearly ? ", or $249 a year" : ""}. Cancel before the
                month ends and you aren&apos;t charged.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button asChild size="sm">
                  <a href={`/api/stripe/checkout?businessId=${business.id}`}>Go live, monthly</a>
                </Button>
                {hasYearly && (
                  <Button asChild size="sm" variant="ghost" className="rounded-full">
                    <a href={`/api/stripe/checkout?businessId=${business.id}&plan=year`}>Go live, yearly</a>
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader className="flex-row items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="tile-accent flex h-11 w-11 shrink-0 items-center justify-center rounded-xl">
                  <CreditCard className="h-5 w-5 text-indigo-600" strokeWidth={1.5} />
                </div>
                <div>
                  <CardTitle>Current plan</CardTitle>
                  <CardDescription className="mt-0.5">
                    {planAmount ? `${planAmount} / ${planInterval}` : "Repass Connect Subscription"}
                    {nextBillingDate ? ` · next charge ${nextBillingDate}` : ""}
                  </CardDescription>
                </div>
              </div>
              <Badge variant={isLive(business.subscription_status) ? "success" : "warning"} className="shrink-0">
                {formatSubscriptionStatus(business.subscription_status)}
              </Badge>
            </CardHeader>
            <CardContent>
              <Button asChild variant="ghost" size="sm" className="w-fit rounded-full">
                <a href="/api/stripe/portal">Manage payment method or cancel</a>
              </Button>
              <p className="text-[13px] text-muted-foreground">
                Opens Stripe&apos;s secure billing portal in a new page — that&apos;s where you update your card on file, switch
                plans, or cancel. Nothing changes here until you do.
              </p>
            </CardContent>
          </Card>
        )}

        {invoices.length > 0 && (
          <div className="overflow-hidden rounded-2xl border border-border bg-card">
            <CardHeader className="flex-row items-center justify-between gap-2">
              <div>
                <CardTitle>Payment history</CardTitle>
                <CardDescription className="mt-0.5">Receipts are hosted by Stripe and open in a new tab.</CardDescription>
              </div>
              <Badge>{invoices.length}</Badge>
            </CardHeader>
            <div className="overflow-x-auto border-t border-border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {invoices.map((inv) => (
                    <TableRow key={inv.id}>
                      <TableCell>
                        <div className="font-semibold">{inv.date}</div>
                        <div className="mt-0.5 text-[13px] text-muted-foreground">{inv.status}</div>
                      </TableCell>
                      <TableCell className="text-right text-[18px] font-bold tabular-nums">{inv.amount}</TableCell>
                      <TableCell>
                        {inv.url && (
                          <div className="flex justify-end">
                            <Button asChild variant="ghost" size="sm">
                              <a href={inv.url} target="_blank" rel="noreferrer">
                                Receipt
                              </a>
                            </Button>
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        )}
    </div>
  );
}
