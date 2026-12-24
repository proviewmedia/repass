import { CheckCircle2, CreditCard, Store, Landmark, PlugZap, ShoppingBag, Users } from "lucide-react";
import { getCurrentBusiness } from "@/lib/current-business";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import {
  disconnectSquare,
  importSquareCustomers,
  disconnectClover,
  importCloverCustomers,
  disconnectStripeConnect,
  importStripeConnectCustomers,
  disconnectShopify,
  importShopifyCustomers,
  setShopifyOnlineOrders,
} from "./actions";
import { isStripeAppConfigured } from "@/lib/stripe-connect";

export default async function ConnectionsPage({
  searchParams: searchParamsPromise,
}: {
  searchParams: Promise<{
    connected?: string;
    disconnected?: string;
    error?: string;
    imported?: string;
    skipped?: string;
    online_orders?: string;
    /** Clover appends this when a merchant opens the app from their Clover dashboard. */
    merchant_id?: string;
  }>;
}) {
  const searchParams = await searchParamsPromise;
  const { supabase, business } = await getCurrentBusiness();

  const { data: connection } = await supabase
    .from("pos_connections")
    .select("provider, connected_at")
    .eq("business_id", business!.id)
    .eq("provider", "square")
    .is("disconnected_at", null)
    .maybeSingle();

  const { data: cloverConnection } = await supabase
    .from("pos_connections")
    .select("provider, connected_at")
    .eq("business_id", business!.id)
    .eq("provider", "clover")
    .is("disconnected_at", null)
    .maybeSingle();

  const { data: stripeConnection } = await supabase
    .from("pos_connections")
    .select("provider, connected_at")
    .eq("business_id", business!.id)
    .eq("provider", "stripe")
    .is("disconnected_at", null)
    .maybeSingle();

  const { data: shopifyConnection } = await supabase
    .from("pos_connections")
    .select("provider, connected_at, external_merchant_id, award_online_orders")
    .eq("business_id", business!.id)
    .eq("provider", "shopify")
    .is("disconnected_at", null)
    .maybeSingle();

  const stripeAvailable = isStripeAppConfigured();

  return (
    <div className="flex flex-col gap-4 sm:gap-5">
      <p className="text-[14.5px] text-muted-foreground">
        Connect your point-of-sale system so a completed sale awards a point automatically — no QR scan needed.
      </p>

      {searchParams.merchant_id && !cloverConnection && (
        <Alert>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>Clover sent you here to finish connecting. One more step and sales start earning points.</span>
            <Button asChild size="sm" className="rounded-full">
              <a href={`/api/clover/connect?merchant_id=${encodeURIComponent(searchParams.merchant_id)}`}>
                <PlugZap className="h-4 w-4" />
                Finish connecting Clover
              </a>
            </Button>
          </div>
        </Alert>
      )}

      {searchParams.error && <Alert variant="destructive">{searchParams.error}</Alert>}
        {searchParams.connected === "square" && <Alert>Square connected — new sales will start earning points.</Alert>}
        {searchParams.disconnected === "square" && <Alert>Square disconnected.</Alert>}
        {searchParams.connected === "clover" && <Alert>Clover connected — new sales will start earning points.</Alert>}
        {searchParams.disconnected === "clover" && <Alert>Clover disconnected.</Alert>}
        {searchParams.connected === "stripe" && (
          <Alert>Stripe connected — new payments will start earning points.</Alert>
        )}
        {searchParams.disconnected === "stripe" && (
          <Alert>
            Stripe disconnected. Payments no longer earn points. To remove our access completely, uninstall Repass
            Connect under Installed apps in your Stripe settings.
          </Alert>
        )}
        {searchParams.connected === "shopify" && (
          <Alert>Shopify connected. New in-store sales will start earning points.</Alert>
        )}
        {searchParams.disconnected === "shopify" && <Alert>Shopify disconnected.</Alert>}
        {searchParams.online_orders === "on" && (
          <Alert>Shopify online orders will now earn points, along with in-store sales.</Alert>
        )}
        {searchParams.online_orders === "off" && <Alert>Only in-store Shopify sales will earn points now.</Alert>}
        {searchParams.imported !== undefined && (
          <Alert>
            Imported {searchParams.imported} new customer{searchParams.imported === "1" ? "" : "s"}
            {Number(searchParams.skipped) > 0 ? ` — ${searchParams.skipped} already existed or had no email.` : "."}
          </Alert>
        )}

        <div className="flex flex-col gap-4 sm:gap-5">
          <Card>
            <CardHeader className="flex-row items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="tile-accent flex h-11 w-11 shrink-0 items-center justify-center rounded-xl">
                  <CreditCard className="h-5 w-5 text-indigo-600" strokeWidth={1.5} />
                </div>
                <div>
                  <CardTitle>Square</CardTitle>
                  <CardDescription className="mt-0.5">
                    Match a customer by the phone or email attached to their sale and award them a point.
                  </CardDescription>
                </div>
              </div>
              <Badge variant={connection ? "success" : "warning"} className="shrink-0">
                {connection ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5" /> Connected
                  </>
                ) : (
                  "Not connected"
                )}
              </Badge>
            </CardHeader>
            <CardContent>
              {connection ? (
                <div className="flex flex-wrap items-center gap-2">
                  <form action={importSquareCustomers}>
                    <Button type="submit" size="sm" className="rounded-full">
                      <Users className="h-4 w-4" />
                      Import customers
                    </Button>
                  </form>
                  <Button asChild variant="ghost" size="sm" className="rounded-full">
                    <a href="/api/square/connect">
                      <PlugZap className="h-4 w-4" />
                      Reconnect
                    </a>
                  </Button>
                  <form action={disconnectSquare}>
                    <Button type="submit" variant="ghost" size="sm" className="rounded-full">
                      Disconnect
                    </Button>
                  </form>
                </div>
              ) : (
                <Button asChild size="sm" className="w-fit rounded-full">
                  <a href="/api/square/connect">
                    <PlugZap className="h-4 w-4" />
                    Connect Square
                  </a>
                </Button>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="tile-accent flex h-11 w-11 shrink-0 items-center justify-center rounded-xl">
                  <Store className="h-5 w-5 text-indigo-600" strokeWidth={1.5} />
                </div>
                <div>
                  <CardTitle>Clover</CardTitle>
                  <CardDescription className="mt-0.5">
                    Match a customer by the phone or email attached to their sale and award them a point.
                  </CardDescription>
                </div>
              </div>
              <Badge variant={cloverConnection ? "success" : "warning"} className="shrink-0">
                {cloverConnection ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5" /> Connected
                  </>
                ) : (
                  "Not connected"
                )}
              </Badge>
            </CardHeader>
            <CardContent>
              {cloverConnection ? (
                <div className="flex flex-wrap items-center gap-2">
                  <form action={importCloverCustomers}>
                    <Button type="submit" size="sm" className="rounded-full">
                      <Users className="h-4 w-4" />
                      Import customers
                    </Button>
                  </form>
                  <Button asChild variant="ghost" size="sm" className="rounded-full">
                    <a href="/api/clover/connect">
                      <PlugZap className="h-4 w-4" />
                      Reconnect
                    </a>
                  </Button>
                  <form action={disconnectClover}>
                    <Button type="submit" variant="ghost" size="sm" className="rounded-full">
                      Disconnect
                    </Button>
                  </form>
                </div>
              ) : (
                <Button asChild size="sm" className="w-fit rounded-full">
                  <a href="/api/clover/connect">
                    <PlugZap className="h-4 w-4" />
                    Connect Clover
                  </a>
                </Button>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="tile-accent flex h-11 w-11 shrink-0 items-center justify-center rounded-xl">
                  <Landmark className="h-5 w-5 text-indigo-600" strokeWidth={1.5} />
                </div>
                <div>
                  <CardTitle>Stripe</CardTitle>
                  <CardDescription className="mt-0.5">
                    Connect your own Stripe account so a completed payment awards a point. Separate from your Repass Connect
                    subscription billing.
                  </CardDescription>
                </div>
              </div>
              <Badge variant={stripeConnection ? "success" : "warning"} className="shrink-0">
                {stripeConnection ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5" /> Connected
                  </>
                ) : (
                  stripeAvailable ? "Not connected" : "Coming soon"
                )}
              </Badge>
            </CardHeader>
            <CardContent>
              {stripeConnection ? (
                <div className="flex flex-wrap items-center gap-2">
                  <form action={importStripeConnectCustomers}>
                    <Button type="submit" size="sm" className="rounded-full">
                      <Users className="h-4 w-4" />
                      Import customers
                    </Button>
                  </form>
                  <form action={disconnectStripeConnect}>
                    <Button type="submit" variant="ghost" size="sm" className="rounded-full">
                      Disconnect
                    </Button>
                  </form>
                </div>
              ) : stripeAvailable ? (
                <Button asChild size="sm" className="w-fit rounded-full">
                  <a href="/api/stripe-connect/connect">
                    <PlugZap className="h-4 w-4" />
                    Connect Stripe
                  </a>
                </Button>
              ) : (
                <p className="text-[13.5px] text-muted-foreground">We&apos;re finishing this one with Stripe.</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="tile-accent flex h-11 w-11 shrink-0 items-center justify-center rounded-xl">
                  <ShoppingBag className="h-5 w-5 text-indigo-600" strokeWidth={1.5} />
                </div>
                <div>
                  <CardTitle>Shopify POS</CardTitle>
                  <CardDescription className="mt-0.5">
                    A paid sale with a customer attached awards them a point, matched by their email or phone. In-store
                    sales always count; you choose whether online orders do.
                  </CardDescription>
                </div>
              </div>
              <Badge variant={shopifyConnection ? "success" : "warning"} className="shrink-0">
                {shopifyConnection ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5" /> Connected
                  </>
                ) : (
                  "Not connected"
                )}
              </Badge>
            </CardHeader>
            <CardContent>
              {shopifyConnection ? (
                <div className="flex flex-col gap-3">
                  <p className="text-[13.5px] text-muted-foreground">{shopifyConnection.external_merchant_id}</p>
                  <form action={setShopifyOnlineOrders} className="flex flex-wrap items-center gap-3">
                    <label className="flex items-center gap-2 text-[14px]">
                      <input
                        type="checkbox"
                        name="award_online_orders"
                        defaultChecked={Boolean(shopifyConnection.award_online_orders)}
                        className="h-4 w-4"
                      />
                      Online orders earn points too
                    </label>
                    <Button type="submit" variant="ghost" size="sm" className="rounded-full">
                      Save
                    </Button>
                  </form>
                  <div className="flex flex-wrap items-center gap-2">
                    <form action={importShopifyCustomers}>
                      <Button type="submit" size="sm" className="rounded-full">
                        <Users className="h-4 w-4" />
                        Import customers
                      </Button>
                    </form>
                    <Button asChild variant="ghost" size="sm" className="rounded-full">
                      <a href={`/api/shopify/connect?shop=${encodeURIComponent(shopifyConnection.external_merchant_id)}`}>
                        <PlugZap className="h-4 w-4" />
                        Reconnect
                      </a>
                    </Button>
                    <form action={disconnectShopify}>
                      <Button type="submit" variant="ghost" size="sm" className="rounded-full">
                        Disconnect
                      </Button>
                    </form>
                  </div>
                </div>
              ) : (
                <form action="/api/shopify/connect" method="get" className="flex flex-wrap items-center gap-2">
                  <label htmlFor="shopify-shop" className="sr-only">
                    Your Shopify store address
                  </label>
                  <Input
                    id="shopify-shop"
                    name="shop"
                    required
                    placeholder="your-store.myshopify.com"
                    autoComplete="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    className="h-9 w-full max-w-xs"
                  />
                  <Button type="submit" size="sm" className="rounded-full">
                    <PlugZap className="h-4 w-4" />
                    Connect Shopify
                  </Button>
                </form>
              )}
            </CardContent>
          </Card>
      </div>
    </div>
  );
}
