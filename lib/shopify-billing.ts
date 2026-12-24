// Shops that install Repass Connect from the Shopify App Store pay Shopify, not
// us directly: rule 1.2 of the App Store requirements. The plan is set up in
// Shopify's Partner Dashboard (Shopify App Pricing), Shopify hosts the page
// where a shop picks it, and we ask Shopify's Partner API whether it's paid up.
//
// Off until SHOPIFY_BILLING=on. Turn it on only after the shopify_app migration
// has run and the plan exists. See docs/shopify.md.

import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchShop, getValidAccessToken, type ShopifyConnectionRow } from "@/lib/shopify";
import { isLive } from "@/lib/subscription";

const PARTNER_API_VERSION = "2026-07";

export function shopifyBillingEnabled(): boolean {
  return process.env.SHOPIFY_BILLING === "on";
}

// Our own test stores, kept open without a plan.
function isTestShop(shop: string): boolean {
  return (process.env.SHOPIFY_TEST_SHOPS || "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .includes(shop);
}

/** Shopify's page where a shop picks or changes its plan. Must open in the top window. */
export function planPageUrl(shop: string): string | null {
  const app = process.env.SHOPIFY_APP_HANDLE;
  return app ? `https://admin.shopify.com/store/${shop.replace(".myshopify.com", "")}/charges/${app}/pricing_plans` : null;
}

export interface ShopifySubscription {
  trialEndsAt: string | null;
  cancelAtEndOfCycle: boolean;
}

/** Null means Shopify has no paid up plan for this store. Throws when Shopify can't be asked. */
async function fetchSubscription(shopGid: string): Promise<ShopifySubscription | null> {
  const org = process.env.SHOPIFY_PARTNER_ORG_ID;
  const token = process.env.SHOPIFY_PARTNER_API_TOKEN;
  const appId = process.env.SHOPIFY_APP_ID;
  if (!org || !token || !appId) throw new Error("Shopify Partner API settings are missing");

  const res = await fetch(`https://partners.shopify.com/${org}/api/${PARTNER_API_VERSION}/graphql.json`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Shopify-Access-Token": token },
    body: JSON.stringify({
      query: `query ActiveSubscription($appId: ID!, $shopId: ID!) {
        activeSubscription(appId: $appId, shopId: $shopId) { trialEndsAt cancelAtEndOfCycle }
      }`,
      variables: { appId: `gid://shopify/App/${appId}`, shopId: shopGid },
    }),
  });
  if (!res.ok) throw new Error(`Shopify Partner API request failed (${res.status})`);
  const body = (await res.json()) as {
    data?: { activeSubscription?: ShopifySubscription | null };
    errors?: Array<{ message?: string }>;
  };
  // A missing answer must never read as "not paying".
  if (body.errors?.length || body.data?.activeSubscription === undefined) {
    throw new Error(`Shopify Partner API error: ${body.errors?.map((e) => e.message).join("; ") || "no answer"}`);
  }
  return body.data.activeSubscription;
}

/** Shopify's answer in the words the rest of the app uses for a subscription. */
export function statusFromShopify(
  subscription: ShopifySubscription | null,
  shop: string,
  hadPlan: boolean,
  now = Date.now(),
): string {
  if (isTestShop(shop)) return "active";
  if (!subscription) return hadPlan ? "canceled" : "incomplete";
  return subscription.trialEndsAt && Date.parse(subscription.trialEndsAt) > now ? "trialing" : "active";
}

export interface ShopifySubscriptionRow {
  business_id: string;
  shop: string;
  shop_gid: string;
  status: string;
  is_payer: boolean;
  checked_at: string;
}

export async function getSubscriptionRow(admin: SupabaseClient, businessId: string) {
  const { data, error } = await admin
    .from("shopify_subscriptions")
    .select("business_id, shop, shop_gid, status, is_payer, checked_at")
    .eq("business_id", businessId)
    .maybeSingle<ShopifySubscriptionRow>();
  if (error) throw error;
  return data;
}

/**
 * Asks Shopify about one store, records the answer and, when Shopify is the one
 * being paid, sets the shop's own status from it. A shop that already pays us
 * another way is left alone, so connecting Shopify can never close it. Throws
 * if Shopify can't be reached, leaving the shop as it was.
 */
export async function syncShopifyBilling(
  admin: SupabaseClient,
  connection: ShopifyConnectionRow,
  { maxAgeMs = 0 }: { maxAgeMs?: number } = {},
): Promise<void> {
  if (!shopifyBillingEnabled()) return;
  const shop = connection.external_merchant_id;
  const row = await getSubscriptionRow(admin, connection.business_id);
  const sameShop = row?.shop === shop ? row : null;
  // Only a paid up answer is reused, so a shop that just picked a plan opens at once.
  if (sameShop && isLive(sameShop.status) && Date.now() - Date.parse(sameShop.checked_at) < maxAgeMs) return;

  const shopGid = sameShop?.shop_gid ?? (await fetchShop(shop, await getValidAccessToken(connection))).id;
  const status = statusFromShopify(await fetchSubscription(shopGid), shop, isLive(row?.status) || row?.status === "canceled");

  const { data: business, error: businessError } = await admin
    .from("businesses")
    .select("subscription_status")
    .eq("id", connection.business_id)
    .single();
  if (businessError) throw businessError;

  const wasPayer = row?.is_payer ?? false;
  const paidElsewhere = !wasPayer && isLive(business.subscription_status);
  const isPayer = isLive(status) && !paidElsewhere;

  // shop is unique, so one Shopify plan can't open two shops. That error is
  // thrown before the shop's status is touched.
  const { error } = await admin.from("shopify_subscriptions").upsert(
    {
      business_id: connection.business_id,
      shop,
      shop_gid: shopGid,
      status,
      is_payer: isPayer,
      checked_at: new Date().toISOString(),
    },
    { onConflict: "business_id" },
  );
  if (error) throw error;

  if (wasPayer || isPayer) {
    const { error: updateError } = await admin
      .from("businesses")
      .update({ subscription_status: status })
      .eq("id", connection.business_id);
    if (updateError) throw updateError;
  }
}

/** The store uninstalled the app, which also ends its Shopify plan. */
export async function endShopifyBilling(admin: SupabaseClient, shop: string): Promise<void> {
  if (!shopifyBillingEnabled()) return;
  const { data: row, error } = await admin
    .from("shopify_subscriptions")
    .select("business_id, is_payer")
    .eq("shop", shop)
    .maybeSingle<{ business_id: string; is_payer: boolean }>();
  if (error) throw error;
  if (!row) return;

  if (row.is_payer) {
    const { error: updateError } = await admin
      .from("businesses")
      .update({ subscription_status: "canceled" })
      .eq("id", row.business_id);
    if (updateError) throw updateError;
  }
  const { error: deleteError } = await admin.from("shopify_subscriptions").delete().eq("business_id", row.business_id);
  if (deleteError) throw deleteError;
}
