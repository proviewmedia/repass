import { CheckCircle2, CreditCard, Store, Landmark, PlugZap, ShoppingBag, Users, Mail } from "lucide-react";
import { getCurrentBusiness } from "@/lib/current-business";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { CopyButton } from "@/components/copy-button";
import { signLinkCode } from "@/lib/crypto";
import { shopifyAppUrl } from "@/lib/shopify";
import { setupRequestHref } from "@/lib/contact";
import { isStripeAppConfigured } from "@/lib/stripe-connect";

// These need an app approved or made for the shop first, so we set them up
// with the owner. Once that's done, the owner connects from the link we send
// (/api/clover/connect, /api/shopify/connect?shop=...).
function ContactForSetup({ register }: { register: string }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button asChild size="sm" className="w-fit rounded-full">
        <a href={setupRequestHref(register)} target="_blank" rel="noopener">
          <Mail className="h-4 w-4" />
          Contact us about {register}
          <span className="sr-only">(opens in a new tab)</span>
        </a>
      </Button>
    </div>
  );
}

// Shopify only allows its app to be installed from Shopify, so once the listing
// is up the owner gets it there and brings a code that joins the two.
function ShopifyInstall({ listingUrl, code }: { listingUrl: string; code: string }) {
  return (
    <div className="flex flex-col gap-4">
      <ol className="flex list-decimal flex-col gap-1.5 pl-5 text-[13.5px] text-muted-foreground">
        <li>Install Repass Connect from the Shopify App Store.</li>
        <li>When it opens in your Shopify admin, choose &ldquo;I already use Repass Connect&rdquo;.</li>
        <li>Paste the code below. It works for 15 minutes.</li>
      </ol>
      <div className="flex flex-wrap items-center gap-2">
        <Button asChild size="sm" className="w-fit rounded-full">
          <a href={listingUrl} target="_blank" rel="noopener">
            <ShoppingBag className="h-4 w-4" />
            Get it on Shopify
            <span className="sr-only">(opens in a new tab)</span>
          </a>
        </Button>
        <CopyButton value={code} label="Copy connection code" />
      </div>
    </div>
  );
}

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

  const shopifyListingUrl = process.env.SHOPIFY_LISTING_URL;
  const shopifyAdminUrl = shopifyConnection ? shopifyAppUrl(shopifyConnection.external_merchant_id) : null;
  const stripeAvailable = isStripeAppConfigured();

  return (
    <div className="flex flex-col gap-4 sm:gap-5">
      <p className="text-[14.5px] text-muted-foreground">
        Connect your point-of-sale system so a completed sale awards a point automatically. No QR scan needed.
      </p>

      {searchParams.merchant_id && !cloverConnection && (
        <Alert>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>Clover sent you here to finish connecting. One more step and sales start earning points.</span>
            <Button asChild size="sm" className="rounded-full">
              <a href={`/api/clover/connect?merchant_id=${encodeURIComponent(searchParams.merchant_id)}`} target="_blank" rel="noopener">
                <PlugZap className="h-4 w-4" />
                Finish connecting Clover
                <span className="sr-only">(opens in a new tab)</span>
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
                    <a href="/api/square/connect" target="_blank" rel="noopener">
                      <PlugZap className="h-4 w-4" />
                      Reconnect
                      <span className="sr-only">(opens in a new tab)</span>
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
                  <a href="/api/square/connect" target="_blank" rel="noopener">
                    <PlugZap className="h-4 w-4" />
                    Connect Square
                    <span className="sr-only">(opens in a new tab)</span>
                  </a>
                </Button>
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
                  shopifyListingUrl ? "Not connected" : "Set up on request"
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
                      <a
                        href={
                          shopifyAdminUrl ??
                          `/api/shopify/connect?shop=${encodeURIComponent(shopifyConnection.external_merchant_id)}`
                        }
                        target="_blank"
                        rel="noopener"
                      >
                        <PlugZap className="h-4 w-4" />
                        {shopifyAdminUrl ? "Open in Shopify" : "Reconnect"}
                        <span className="sr-only">(opens in a new tab)</span>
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
                shopifyListingUrl ? (
                  <ShopifyInstall listingUrl={shopifyListingUrl} code={signLinkCode(business!.id)} />
                ) : (
                  <ContactForSetup register="Shopify" />
                )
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
                  "Set up on request"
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
                    <a href="/api/clover/connect" target="_blank" rel="noopener">
                      <PlugZap className="h-4 w-4" />
                      Reconnect
                      <span className="sr-only">(opens in a new tab)</span>
                    </a>
                  </Button>
                  <form action={disconnectClover}>
                    <Button type="submit" variant="ghost" size="sm" className="rounded-full">
                      Disconnect
                    </Button>
                  </form>
                </div>
              ) : (
                <ContactForSetup register="Clover" />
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
                  stripeAvailable ? "Not connected" : "Set up on request"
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
                  <a href="/api/stripe-connect/connect" target="_blank" rel="noopener">
                    <PlugZap className="h-4 w-4" />
                    Connect Stripe
                    <span className="sr-only">(opens in a new tab)</span>
                  </a>
                </Button>
              ) : (
                <ContactForSetup register="Stripe" />
              )}
            </CardContent>
          </Card>
      </div>
    </div>
  );
}
