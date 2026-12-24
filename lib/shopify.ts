// Client for Shopify (https://shopify.dev). Mirrors lib/clover.ts's shape, with
// the Shopify specifics checked against shopify.dev in December 2026:
//
// - Repass Connect opens inside the Shopify admin (app/shopify). Shopify installs
//   it, and we swap the ID token it hands us for an API token (exchangeIdToken).
//   The older authorization code grant (buildAuthorizeUrl) stays for the
//   standalone version until the embedded one is released in Shopify.
// - Since Dec 1, 2026 every new app must use EXPIRING offline tokens: the token
//   request carries expiring=1, the access token lives about an hour and comes
//   with a refresh token that lives about 90 days and rotates on every refresh.
// - Webhook deliveries are signed with the app's client secret
//   (X-Shopify-Hmac-Sha256, base64 HMAC-SHA256 of the raw body). The OAuth
//   callback query string is signed with the same secret, as a hex digest.
// - Order customer email and phone are "protected customer data" (Level 2).
//   Until the app is approved for those fields, Shopify redacts them from the
//   webhook payload, and matching simply finds nobody.

import { createHmac, timingSafeEqual } from "crypto";
import { decrypt, encrypt } from "@/lib/crypto";
import { createAdminClient } from "@/lib/supabase/admin";

/** 2026-10 is the latest stable Admin API version as of December 2026. */
export const SHOPIFY_API_VERSION = "2026-10";

/** Orders to award on, and customers for the one-click import. Both are read-only. */
export const SHOPIFY_SCOPES = ["read_orders", "read_customers"];

/** The topics registered on each shop at connect time. */
export const SHOPIFY_WEBHOOK_TOPICS = ["ORDERS_PAID", "APP_UNINSTALLED"] as const;

/** Only a hint to check billing sooner; the daily check covers a missed one. */
const SHOPIFY_OPTIONAL_TOPICS = ["APP_SUBSCRIPTIONS_UPDATE"] as const;

// Shopify's own documented pattern, anchored at both ends so a value like
// "shop.myshopify.com.attacker.example" can't pass.
const SHOP_DOMAIN_RE = /^[a-zA-Z0-9][a-zA-Z0-9-]*\.myshopify\.com$/;

/**
 * Turns whatever an owner typed ("my-shop", "my-shop.myshopify.com",
 * "https://my-shop.myshopify.com/admin") into a bare myshopify.com domain, or
 * null when it can't be one. A custom storefront domain (mystore.com) is not
 * accepted: OAuth only works against the myshopify.com address.
 */
export function normalizeShopDomain(input: string | null | undefined): string | null {
  if (!input) return null;
  let value = input.trim().toLowerCase();
  value = value.replace(/^https?:\/\//, "");
  value = value.split("/")[0].split("?")[0];
  // The newer admin address is admin.shopify.com/store/<handle>.
  const adminMatch = input.trim().toLowerCase().match(/admin\.shopify\.com\/store\/([a-z0-9][a-z0-9-]*)/);
  if (adminMatch) value = adminMatch[1];
  if (!value.includes(".")) value = `${value}.myshopify.com`;
  return SHOP_DOMAIN_RE.test(value) ? value : null;
}

export function isValidShopDomain(shop: string | null | undefined): shop is string {
  return Boolean(shop && SHOP_DOMAIN_RE.test(shop));
}

/** Thrown when Shopify won't accept an ID token. A fresh one fixes it. */
export class ShopifyIdTokenRejected extends Error {}

/**
 * Checks the ID token App Bridge sends with every request from the embedded
 * app, and returns the store it was issued for. Null means reject with a 401.
 */
export function verifyIdToken(token: string | null | undefined, now = Date.now()): { shop: string } | null {
  const secret = clientSecret();
  if (!token || !/^[\w-]+\.[\w-]+\.[\w-]+$/.test(token)) return null;
  const [header, payload, signature] = token.split(".");
  const expected = createHmac("sha256", secret).update(`${header}.${payload}`).digest("base64url");
  if (!safeEqual(signature, expected)) return null;

  let claims: { aud?: unknown; iss?: unknown; dest?: unknown; exp?: unknown; nbf?: unknown };
  try {
    if (JSON.parse(Buffer.from(header, "base64url").toString("utf8")).alg !== "HS256") return null;
    claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  } catch {
    return null;
  }

  // Shopify's clock and ours can differ by a moment.
  const seconds = now / 1000;
  const skew = 5;
  if (typeof claims.exp !== "number" || claims.exp + skew <= seconds) return null;
  if (typeof claims.nbf !== "number" || claims.nbf - skew > seconds) return null;
  if (claims.aud !== clientId()) return null;

  const shop = typeof claims.dest === "string" ? claims.dest.replace(/^https:\/\//, "") : "";
  if (!isValidShopDomain(shop) || claims.dest !== `https://${shop}` || claims.iss !== `https://${shop}/admin`) return null;
  return { shop };
}

function clientId(): string {
  const id = process.env.SHOPIFY_CLIENT_ID;
  if (!id) throw new Error("SHOPIFY_CLIENT_ID is not set");
  return id;
}

function clientSecret(): string {
  const secret = process.env.SHOPIFY_CLIENT_SECRET;
  if (!secret) throw new Error("SHOPIFY_CLIENT_SECRET is not set");
  return secret;
}

// `origin` comes from the caller, as in lib/clover.ts, so a missing
// NEXT_PUBLIC_APP_URL can't silently turn redirect_uri into a relative path.
export function buildAuthorizeUrl(shop: string, state: string, origin: string): string {
  const params = new URLSearchParams({
    client_id: clientId(),
    scope: SHOPIFY_SCOPES.join(","),
    redirect_uri: `${origin}/api/shopify/callback`,
    state,
  });
  return `https://${shop}/admin/oauth/authorize?${params.toString()}`;
}

/** Where the embedded app opens for a store. Null until it's released in Shopify. */
export function shopifyAppUrl(shop: string): string | null {
  const app = process.env.SHOPIFY_APP_HANDLE;
  if (process.env.SHOPIFY_EMBEDDED !== "on" || !app) return null;
  return `https://admin.shopify.com/store/${shop.replace(".myshopify.com", "")}/apps/${app}`;
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return bufA.length === bufB.length && timingSafeEqual(bufA, bufB);
}

/**
 * Verifies the hmac Shopify adds to the OAuth callback (and to the App URL
 * when an owner opens Repass from their Shopify admin): drop hmac, sort the
 * rest, join as key=value with &, hex HMAC-SHA256 with the client secret.
 */
export function verifyQueryHmac(searchParams: URLSearchParams): boolean {
  const hmac = searchParams.get("hmac");
  if (!hmac) return false;
  const message = Array.from(searchParams.entries())
    .filter(([key]) => key !== "hmac" && key !== "signature")
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([key, value]) => `${key}=${value}`)
    .join("&");
  const expected = createHmac("sha256", clientSecret()).update(message).digest("hex");
  return safeEqual(hmac, expected);
}

/** X-Shopify-Hmac-Sha256: base64 HMAC-SHA256 of the raw request body. */
export function verifyWebhookHmac(rawBody: string, header: string | null): boolean {
  if (!header) return false;
  const expected = createHmac("sha256", clientSecret()).update(rawBody, "utf8").digest("base64");
  return safeEqual(header, expected);
}

interface TokenResponse {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number | string;
  scope?: string;
}

function toTokens(data: TokenResponse, context: string) {
  if (!data.access_token || !data.refresh_token || !data.expires_in) {
    throw new Error(`Shopify ${context} returned an incomplete response (expiring token expected)`);
  }
  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    // Read expires_in rather than assuming an hour, as Shopify asks.
    expiresAt: new Date(Date.now() + Number(data.expires_in) * 1000).toISOString(),
    scope: data.scope || "",
  };
}

export async function exchangeCodeForToken(shop: string, code: string) {
  const res = await fetch(`https://${shop}/admin/oauth/access_token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
    body: new URLSearchParams({
      client_id: clientId(),
      client_secret: clientSecret(),
      code,
      // Required for new apps since Dec 1, 2026; without it the token never expires.
      expiring: "1",
    }),
  });
  if (!res.ok) {
    throw new Error(`Shopify token exchange failed (${res.status}): ${await res.text()}`);
  }
  const tokens = toTokens((await res.json()) as TokenResponse, "token exchange");

  // Shopify asks apps to confirm the granted scopes before storing the token.
  const granted = new Set(tokens.scope.split(",").map((s) => s.trim()).filter(Boolean));
  const missing = SHOPIFY_SCOPES.filter((s) => !granted.has(s));
  if (granted.size > 0 && missing.length > 0) {
    throw new Error(`Shopify did not grant required scopes: ${missing.join(", ")}`);
  }
  return tokens;
}

/** Swaps the embedded app's ID token for an expiring offline API token. */
export async function exchangeIdToken(shop: string, idToken: string) {
  const res = await fetch(`https://${shop}/admin/oauth/access_token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
    body: new URLSearchParams({
      client_id: clientId(),
      client_secret: clientSecret(),
      grant_type: "urn:ietf:params:oauth:grant-type:token-exchange",
      subject_token: idToken,
      subject_token_type: "urn:ietf:params:oauth:token-type:id_token",
      requested_token_type: "urn:shopify:params:oauth:token-type:offline-access-token",
      expiring: "1",
    }),
  });
  if (res.status === 400) throw new ShopifyIdTokenRejected("Shopify rejected the ID token");
  if (!res.ok) {
    throw new Error(`Shopify token exchange failed (${res.status}): ${await res.text()}`);
  }
  return toTokens((await res.json()) as TokenResponse, "token exchange");
}

/** The store's id (which Shopify's billing check needs) and its name. */
export async function fetchShop(shop: string, accessToken: string): Promise<{ id: string; name: string }> {
  const data = await graphql<{ shop: { id: string; name: string } }>(shop, accessToken, `{ shop { id name } }`);
  return data.shop;
}

export interface ShopifyConnectionRow {
  id: string;
  business_id: string;
  /** The shop's myshopify.com domain. */
  external_merchant_id: string;
  access_token: string;
  refresh_token: string;
  token_expires_at: string;
}

export class ShopifyReconnectRequired extends Error {
  constructor() {
    super("Shopify refresh token is no longer valid; the owner has to reconnect");
  }
}

async function refreshConnection(connection: ShopifyConnectionRow): Promise<string> {
  const res = await fetch(`https://${connection.external_merchant_id}/admin/oauth/access_token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      client_id: clientId(),
      client_secret: clientSecret(),
      refresh_token: decrypt(connection.refresh_token),
    }),
  });
  // 401 means the refresh token expired (90 days unused) or was replaced.
  // Only the owner reconnecting fixes that. Webhooks keep arriving regardless,
  // so points still award; only API reads (customer import) need this.
  if (res.status === 401) {
    throw new ShopifyReconnectRequired();
  }
  if (!res.ok) {
    throw new Error(`Shopify token refresh failed (${res.status}): ${await res.text()}`);
  }
  const tokens = toTokens((await res.json()) as TokenResponse, "token refresh");

  // Each refresh rotates the refresh token, so the new one must be stored or
  // the next refresh fails.
  const admin = createAdminClient();
  await admin
    .from("pos_connections")
    .update({
      access_token: encrypt(tokens.accessToken),
      refresh_token: encrypt(tokens.refreshToken),
      token_expires_at: tokens.expiresAt,
    })
    .eq("id", connection.id);

  return tokens.accessToken;
}

// Tokens live about an hour, so a short margin is enough.
const REFRESH_MARGIN_MS = 2 * 60 * 1000;

export async function getValidAccessToken(connection: ShopifyConnectionRow): Promise<string> {
  const expiresInMs = new Date(connection.token_expires_at).getTime() - Date.now();
  if (expiresInMs > REFRESH_MARGIN_MS) {
    return decrypt(connection.access_token);
  }
  return refreshConnection(connection);
}

async function graphql<T>(shop: string, accessToken: string, query: string, variables?: Record<string, unknown>) {
  const res = await fetch(`https://${shop}/admin/api/${SHOPIFY_API_VERSION}/graphql.json`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Shopify-Access-Token": accessToken },
    body: JSON.stringify({ query, variables }),
  });
  if (!res.ok) {
    throw new Error(`Shopify GraphQL request failed (${res.status})`);
  }
  const body = (await res.json()) as { data?: T; errors?: Array<{ message?: string }> };
  if (body.errors && body.errors.length > 0) {
    throw new Error(`Shopify GraphQL error: ${body.errors.map((e) => e.message).join("; ")}`);
  }
  return body.data as T;
}

const WEBHOOK_CREATE = `
  mutation webhookSubscriptionCreate($topic: WebhookSubscriptionTopic!, $webhookSubscription: WebhookSubscriptionInput!) {
    webhookSubscriptionCreate(topic: $topic, webhookSubscription: $webhookSubscription) {
      webhookSubscription { id topic uri }
      userErrors { field message }
    }
  }
`;

/**
 * Subscribes this shop's ORDERS_PAID and APP_UNINSTALLED events to our
 * endpoint. Called right after OAuth, with the fresh token. Shopify keeps the
 * subscriptions for the life of the install, so they outlive the 1 hour token.
 * Reconnecting calls this again; "already been taken" just means it exists.
 */
export async function registerWebhooks(shop: string, accessToken: string, origin: string): Promise<void> {
  const uri = `${origin}/api/webhooks/shopify`;
  const subscribe = async (topic: string) => {
    const data = await graphql<{
      webhookSubscriptionCreate: { userErrors: Array<{ field?: string[]; message: string }> };
    }>(shop, accessToken, WEBHOOK_CREATE, { topic, webhookSubscription: { uri } });
    const errors = (data.webhookSubscriptionCreate?.userErrors || []).filter(
      (e) => !/already been taken|already exists/i.test(e.message),
    );
    if (errors.length > 0) {
      throw new Error(`Shopify webhook ${topic} registration failed: ${errors.map((e) => e.message).join("; ")}`);
    }
  };
  for (const topic of SHOPIFY_WEBHOOK_TOPICS) await subscribe(topic);
  for (const topic of SHOPIFY_OPTIONAL_TOPICS) {
    await subscribe(topic).catch((err) => console.warn(`[shopify] optional ${topic} webhook not registered`, err));
  }
}

/** Best-effort uninstall from Shopify's side when an owner disconnects in Repass. */
export async function uninstallApp(connection: ShopifyConnectionRow): Promise<void> {
  const token = await getValidAccessToken(connection);
  await graphql(connection.external_merchant_id, token, `mutation { appUninstall { userErrors { message } } }`);
}

export interface ShopifyCustomer {
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  phone: string | null;
}

const CUSTOMERS_QUERY = `
  query customers($cursor: String) {
    customers(first: 250, after: $cursor) {
      pageInfo { hasNextPage endCursor }
      nodes {
        firstName
        lastName
        defaultEmailAddress { emailAddress }
        defaultPhoneNumber { phoneNumber }
      }
    }
  }
`;

// Same purpose as lib/square.ts's listCustomers: bring a shop's existing
// customers into its loyalty program in one action.
export async function listCustomers(connection: ShopifyConnectionRow): Promise<ShopifyCustomer[]> {
  const token = await getValidAccessToken(connection);
  const out: ShopifyCustomer[] = [];
  let cursor: string | null = null;

  for (let page = 0; page < 200; page++) {
    const data: {
      customers: {
        pageInfo: { hasNextPage: boolean; endCursor: string | null };
        nodes: Array<{
          firstName: string | null;
          lastName: string | null;
          defaultEmailAddress: { emailAddress: string | null } | null;
          defaultPhoneNumber: { phoneNumber: string | null } | null;
        }>;
      };
    } = await graphql(connection.external_merchant_id, token, CUSTOMERS_QUERY, { cursor });

    for (const c of data.customers.nodes) {
      out.push({
        firstName: c.firstName ?? null,
        lastName: c.lastName ?? null,
        email: c.defaultEmailAddress?.emailAddress ?? null,
        phone: c.defaultPhoneNumber?.phoneNumber ?? null,
      });
    }

    if (!data.customers.pageInfo.hasNextPage) break;
    cursor = data.customers.pageInfo.endCursor;
  }

  return out;
}

/** The parts of an orders/paid webhook payload (REST order shape) Repass reads. */
export interface ShopifyOrderPayload {
  id?: number;
  admin_graphql_api_id?: string;
  source_name?: string | null;
  financial_status?: string | null;
  cancelled_at?: string | null;
  test?: boolean;
  email?: string | null;
  contact_email?: string | null;
  phone?: string | null;
  customer?: { email?: string | null; phone?: string | null } | null;
  billing_address?: { phone?: string | null } | null;
}

/**
 * In-store POS orders always count. Online, draft and other channels count
 * only when the shop owner turned on "online orders earn points" for their
 * connection (pos_connections.award_online_orders). The env var
 * SHOPIFY_AWARD_ONLINE_ORDERS=true still forces every channel on for every
 * shop, as an override.
 */
export function isAwardableChannel(order: ShopifyOrderPayload, awardOnlineOrders: boolean): boolean {
  if ((order.source_name || "").toLowerCase() === "pos") return true;
  if (process.env.SHOPIFY_AWARD_ONLINE_ORDERS === "true") return true;
  return awardOnlineOrders;
}

/** Email first (stronger), then phone, from wherever the order carries them. */
export function orderContact(order: ShopifyOrderPayload): { email: string | null; phone: string | null } {
  return {
    email: order.customer?.email || order.email || order.contact_email || null,
    phone: order.customer?.phone || order.phone || order.billing_address?.phone || null,
  };
}
