// Everything the version of Repass Connect inside the Shopify admin can do.
// There is no Repass Connect log in here: each request carries Shopify's ID
// token, which says which store is asking, and the store leads to its shop.
// The caller (app/api/shopify/app) checks the token first. Because these run
// with the service role, every query must name the shop's own business id.

import { randomBytes } from "crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import QRCode from "qrcode";
import { logAccess, type AccessAction } from "@/lib/access-log";
import { MAX_STAMPS } from "@/lib/apple-pass/layout";
import { PRESET_HEX } from "@/lib/apple-pass/look";
import { refreshShopCards } from "@/lib/card-refresh";
import { encrypt, verifyLinkCode } from "@/lib/crypto";
import { provisionCustomerPass } from "@/lib/customer-provisioning";
import { hasPass, refsFromRow, revokePasses, upsertPreviewPass } from "@/lib/passes";
import { awardPoints } from "@/lib/points";
import { escapeLikePattern } from "@/lib/pos-matching";
import { sendWalletLinkEmail } from "@/lib/resend";
import { fetchActiveRewardTiers } from "@/lib/reward-tiers";
import { uploadShopImage } from "@/lib/shop-images";
import {
  exchangeIdToken,
  fetchShop,
  registerWebhooks,
  ShopifyReconnectRequired,
  type ShopifyConnectionRow,
} from "@/lib/shopify";
import { getSubscriptionRow, planPageUrl, shopifyBillingEnabled, syncShopifyBilling } from "@/lib/shopify-billing";
import { importShopifyCustomersInto } from "@/lib/shopify-import";
import { isLive } from "@/lib/subscription";
import { BUSINESS_BRANDING_COLUMNS, isCustomHexColor, toPassBusinessInput, type BusinessBrandingRow } from "@/lib/wallet";

/** A problem to show the shop owner, in words they can act on. */
export class AppError extends Error {}

export interface AppContext {
  admin: SupabaseClient;
  shop: string;
  idToken: string;
  origin: string;
}

type Connection = ShopifyConnectionRow & { award_online_orders: boolean; disconnected_at: string | null };

interface Business extends BusinessBrandingRow {
  id: string;
  slug: string;
  subscription_status: string;
  points_per_action: number;
}

const CONNECTION_COLUMNS =
  "id, business_id, external_merchant_id, access_token, refresh_token, token_expires_at, award_online_orders, disconnected_at";
const PAGE_SIZE = 50;

export function embeddedAppEnabled(): boolean {
  return process.env.SHOPIFY_EMBEDDED === "on";
}

function text(value: unknown, max: number): string {
  return String(value ?? "").trim().slice(0, max);
}

function wholeNumber(value: unknown, label: string, max = 100000): number {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1 || n > max) throw new AppError(`${label} must be a whole number, 1 or more.`);
  return n;
}

function logStore(ctx: AppContext, action: AccessAction, businessId: string, about?: { customerId?: string; count?: number }) {
  logAccess({ actor: "shopify", actorId: ctx.shop, action, businessId, ...about });
}

// ---------------------------------------------------------------- connection

/**
 * The store's connection. A store that uninstalled and came back within the 48
 * hours before Shopify has us erase it picks up where it left off.
 */
async function findConnection(ctx: AppContext): Promise<Connection | null> {
  const { data, error } = await ctx.admin
    .from("pos_connections")
    .select(CONNECTION_COLUMNS)
    .eq("provider", "shopify")
    .eq("external_merchant_id", ctx.shop)
    .order("connected_at", { ascending: false });
  if (error) throw error;
  const rows = (data ?? []) as Connection[];
  return rows.find((r) => !r.disconnected_at) ?? rows[0] ?? null;
}

async function newTokens(ctx: AppContext) {
  const tokens = await exchangeIdToken(ctx.shop, ctx.idToken);
  return {
    plain: tokens.accessToken,
    columns: {
      access_token: encrypt(tokens.accessToken),
      refresh_token: encrypt(tokens.refreshToken),
      token_expires_at: tokens.expiresAt,
    },
  };
}

async function saveConnection(ctx: AppContext, connection: Connection, fields: Record<string, unknown>) {
  const { data, error } = await ctx.admin
    .from("pos_connections")
    .update(fields)
    .eq("id", connection.id)
    .select(CONNECTION_COLUMNS)
    .single();
  if (error) throw error;
  return data as Connection;
}

/** The store's live connection, reopened or given a fresh token if it needs one. */
async function openConnection(ctx: AppContext): Promise<Connection | null> {
  const connection = await findConnection(ctx);
  if (!connection) return null;
  if (connection.disconnected_at) {
    const tokens = await newTokens(ctx);
    // An uninstall removes the store's event subscriptions, so make them again.
    await registerWebhooks(ctx.shop, tokens.plain, ctx.origin);
    return saveConnection(ctx, connection, {
      ...tokens.columns,
      connected_at: new Date().toISOString(),
      disconnected_at: null,
    });
  }
  if (Date.parse(connection.token_expires_at) - Date.now() < 5 * 60 * 1000) {
    return saveConnection(ctx, connection, (await newTokens(ctx)).columns);
  }
  return connection;
}

async function loadBusiness(admin: SupabaseClient, businessId: string): Promise<Business> {
  const { data, error } = await admin
    .from("businesses")
    .select(`id, slug, subscription_status, points_per_action, ${BUSINESS_BRANDING_COLUMNS}`)
    .eq("id", businessId)
    .single();
  if (error) throw error;
  return data as unknown as Business;
}

async function requireShop(ctx: AppContext): Promise<{ connection: Connection; business: Business }> {
  const connection = await findConnection(ctx);
  if (!connection || connection.disconnected_at) throw new AppError("Reload this page to finish setting up your store.");
  return { connection, business: await loadBusiness(ctx.admin, connection.business_id) };
}

function requireLive(business: Business) {
  if (!isLive(business.subscription_status)) throw new AppError("Choose a plan first, then you can add customers.");
}

// -------------------------------------------------------------------- reading

async function count(admin: SupabaseClient, businessId: string, withCard: boolean): Promise<number> {
  let query = admin
    .from("customers")
    .select("id", { count: "exact", head: true })
    .eq("business_id", businessId)
    .is("removed_at", null);
  if (withCard) query = query.not("share_url", "is", null);
  const { count: n, error } = await query;
  if (error) throw error;
  return n ?? 0;
}

export async function getState(ctx: AppContext, options: { freshBilling?: boolean } = {}) {
  const connection = await openConnection(ctx);
  if (!connection) {
    const tokens = await newTokens(ctx);
    return { needsSetup: true as const, shopName: (await fetchShop(ctx.shop, tokens.plain)).name };
  }

  let billingChecked = true;
  if (shopifyBillingEnabled()) {
    await syncShopifyBilling(ctx.admin, connection, { maxAgeMs: options.freshBilling ? 0 : 5 * 60 * 1000 }).catch((err) => {
      billingChecked = false;
      console.error(`[shopify-billing] shop=${ctx.shop} check failed`, err);
    });
  }

  const [business, subscription, tiers, members, withCard] = await Promise.all([
    loadBusiness(ctx.admin, connection.business_id),
    shopifyBillingEnabled() ? getSubscriptionRow(ctx.admin, connection.business_id) : null,
    ctx.admin
      .from("reward_tiers")
      .select("id, points_cost, label")
      .eq("business_id", connection.business_id)
      .is("archived_at", null)
      .order("points_cost", { ascending: true }),
    count(ctx.admin, connection.business_id, false),
    count(ctx.admin, connection.business_id, true),
  ]);
  if (tiers.error) throw tiers.error;

  const live = isLive(business.subscription_status);
  const joinUrl = `${ctx.origin}/join/${business.slug}`;
  return {
    needsSetup: false as const,
    program: {
      name: business.name,
      programName: business.program_name || business.name,
      color: isCustomHexColor(business.color_preset)
        ? business.color_preset
        : PRESET_HEX[business.color_preset || "dark"] || PRESET_HEX.dark,
      style: business.points_display_style === "stamps" ? "stamps" : "number",
      logoUrl: business.logo_url ?? null,
      maxStamps: MAX_STAMPS,
      pointsPerPurchase: business.points_per_action,
      onlineOrders: connection.award_online_orders,
    },
    plan: {
      status: business.subscription_status,
      live,
      checked: billingChecked,
      throughShopify: Boolean(subscription?.is_payer),
      // Paying us another way and through Shopify as well.
      paidTwice: live && !!subscription && !subscription.is_payer && isLive(subscription.status),
      // A shop already paying us another way has no plan to pick here.
      url: shopifyBillingEnabled() && (!live || subscription?.is_payer || isLive(subscription?.status)) ? planPageUrl(ctx.shop) : null,
    },
    rewards: (tiers.data ?? []).map((t) => ({ id: t.id as string, cost: t.points_cost as number, label: t.label as string })),
    customers: { total: members, withCard },
    join: live ? { url: joinUrl, qr: await QRCode.toDataURL(joinUrl, { width: 640, margin: 2 }) } : null,
  };
}

async function listCustomersPage(ctx: AppContext, body: Record<string, unknown>) {
  const { business } = await requireShop(ctx);
  const page = Math.max(0, Math.floor(Number(body.page)) || 0);
  let query = ctx.admin
    .from("customers")
    .select("id, first_name, last_name, email, phone, points_balance, share_url", { count: "exact" })
    .eq("business_id", business.id)
    .is("removed_at", null)
    .order("created_at", { ascending: false })
    .order("id")
    .range(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE - 1);

  // Only characters found in names, emails and phones reach the filter, so a
  // search can't add conditions of its own.
  const search = text(body.search, 80).replace(/[^\p{L}\p{N}@.+' -]/gu, "").trim();
  if (search) {
    const fields = ["first_name", "last_name", "email", "phone"].map((f) => `${f}.ilike."%${search}%"`);
    query = query.or(fields.join(","));
  }
  const { data, count: total, error } = await query;
  if (error) throw error;
  logStore(ctx, search ? "customers.search" : "customers.list", business.id, { count: data?.length ?? 0 });
  return {
    customers: (data ?? []).map((c) => ({
      id: c.id as string,
      name: `${c.first_name} ${c.last_name ?? ""}`.trim(),
      email: c.email as string | null,
      phone: c.phone as string | null,
      points: c.points_balance as number,
      hasCard: Boolean(c.share_url),
    })),
    total: total ?? 0,
    page,
    pageSize: PAGE_SIZE,
  };
}

// --------------------------------------------------------------------- set up

function slugify(input: string) {
  return input.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
}

async function connect(ctx: AppContext, businessId: string, awardOnlineOrders: boolean) {
  const tokens = await newTokens(ctx);
  // Registered before saving, so a store is never shown as connected while
  // nothing is listening for its sales.
  await registerWebhooks(ctx.shop, tokens.plain, ctx.origin);
  const { error } = await ctx.admin.from("pos_connections").upsert(
    {
      business_id: businessId,
      provider: "shopify",
      external_merchant_id: ctx.shop,
      location_ids: [],
      ...tokens.columns,
      award_online_orders: awardOnlineOrders,
      connected_at: new Date().toISOString(),
      disconnected_at: null,
    },
    { onConflict: "business_id,provider" },
  );
  if (error) throw error;
}

async function setUp(ctx: AppContext, body: Record<string, unknown>) {
  if (await findConnection(ctx)) return;
  const name = text(body.name, 80);
  const reward = text(body.reward, 80);
  if (!name) throw new AppError("Enter your shop's name.");
  if (!reward) throw new AppError("Enter a first reward.");
  const cost = wholeNumber(body.cost, "Purchases needed", 1000);

  let business: { id: string } | null = null;
  const base = slugify(name) || "shop";
  for (let attempt = 0; attempt < 4 && !business; attempt++) {
    const { data, error } = await ctx.admin
      .from("businesses")
      .insert({
        owner_user_id: null,
        name,
        program_name: name,
        slug: attempt === 0 ? base : `${base}-${randomBytes(3).toString("hex")}`,
        color_preset: "dark",
        points_per_action: 1,
      })
      .select("id")
      .single();
    if (error && error.code !== "23505") throw error;
    business = data;
  }
  if (!business) throw new Error("Could not find a free sign up address");

  try {
    const { error } = await ctx.admin
      .from("reward_tiers")
      .insert({ business_id: business.id, points_cost: cost, label: reward });
    if (error) throw error;
    // On for shops that start in Shopify, where most sales are online.
    await connect(ctx, business.id, true);
  } catch (err) {
    // Don't leave a shop nobody can open. It is moments old and empty.
    await eraseShop(ctx.admin, business.id);
    // A second click got there first, so the store is set up.
    if ((err as { code?: string }).code === "23505") return;
    throw err;
  }
}

/** Joins the store to a program the owner already runs, using a code from their Connections page. */
async function linkExisting(ctx: AppContext, body: Record<string, unknown>) {
  if (await findConnection(ctx)) return;
  const verified = verifyLinkCode(text(body.code, 500));
  if (!verified) throw new AppError("That code doesn't work or has expired. Copy a new one from Repass Connect.");
  const { data: existing, error } = await ctx.admin
    .from("pos_connections")
    .select("external_merchant_id, disconnected_at")
    .eq("business_id", verified.businessId)
    .eq("provider", "shopify")
    .maybeSingle();
  if (error) throw error;
  if (existing && !existing.disconnected_at) {
    throw new AppError("That Repass Connect account is already connected to another Shopify store.");
  }
  await connect(ctx, verified.businessId, false);
}

/**
 * Deletes a shop that only ever existed inside Shopify, with its customers and
 * points. Refuses to touch a shop that has a Repass Connect log in.
 */
async function eraseShop(admin: SupabaseClient, businessId: string) {
  const { data: business, error } = await admin
    .from("businesses")
    .select("id")
    .eq("id", businessId)
    .is("owner_user_id", null)
    .maybeSingle();
  if (error) throw error;
  if (!business) return;
  for (const table of ["pos_connections", "reward_tiers"]) {
    const { error: deleteError } = await admin.from(table).delete().eq("business_id", businessId);
    if (deleteError) throw deleteError;
  }
  const { error: deleteError } = await admin.from("businesses").delete().eq("id", businessId).is("owner_user_id", null);
  if (deleteError) throw deleteError;
}

/** Shopify's shop/redact, sent 48 hours after an uninstall: erase what we hold for the store. */
export async function redactShop(admin: SupabaseClient, shop: string): Promise<void> {
  const { data, error } = await admin
    .from("pos_connections")
    .select("id, business_id")
    .eq("provider", "shopify")
    .eq("external_merchant_id", shop)
    .not("disconnected_at", "is", null);
  if (error) throw error;
  for (const row of data ?? []) {
    const { error: deleteError } = await admin.from("pos_connections").delete().eq("id", row.id);
    if (deleteError) throw deleteError;
    await eraseShop(admin, row.business_id);
  }
}

/** Shopify's customers/redact: a shopper asked the store to erase them. */
export async function redactCustomer(
  admin: SupabaseClient,
  shop: string,
  contact: { email: string | null; phone: string | null },
): Promise<number> {
  const { data: connections, error } = await admin
    .from("pos_connections")
    .select("business_id")
    .eq("provider", "shopify")
    .eq("external_merchant_id", shop);
  if (error) throw error;

  let erased = 0;
  const email = contact.email?.trim();
  const phone = contact.phone?.replace(/\D/g, "").slice(-10);
  for (const { business_id } of connections ?? []) {
    const base = () =>
      admin
        .from("customers")
        .select("id, business_id, apple_pass_serial, google_wallet_object_id")
        .eq("business_id", business_id);
    let rows: { id: string; business_id: string; apple_pass_serial: string | null; google_wallet_object_id: string | null }[] = [];
    if (email) {
      const { data, error: findError } = await base().ilike("email", escapeLikePattern(email));
      if (findError) throw findError;
      rows = data ?? [];
    } else if (phone && phone.length === 10) {
      const { data, error: findError } = await base().eq("phone_normalized", phone);
      if (findError) throw findError;
      // A phone can be shared, so only erase when it points to one person.
      if ((data ?? []).length === 1) rows = data!;
      else if (data?.length) console.warn(`[shopify-webhook] customers/redact shop=${shop}: phone matches several members, needs a person`);
    }
    for (const row of rows) {
      const refs = refsFromRow(row);
      if (hasPass(refs)) await revokePasses(refs).catch((err) => console.error("Failed to turn off an erased card", err));
      const { error: deleteError } = await admin.from("customers").delete().eq("id", row.id).eq("business_id", business_id);
      if (deleteError) throw deleteError;
      erased++;
      logAccess({ actor: "system", actorId: shop, action: "customers.erase", businessId: business_id, count: 1 });
    }
  }
  return erased;
}

// ------------------------------------------------------------------- changing

async function saveReward(ctx: AppContext, body: Record<string, unknown>) {
  const { business } = await requireShop(ctx);
  const label = text(body.label, 80);
  if (!label) throw new AppError("Give the reward a name.");
  const cost = wholeNumber(body.cost, "Points needed");
  if (business.points_display_style === "stamps" && cost > MAX_STAMPS) {
    throw new AppError(`Stamp cards go up to ${MAX_STAMPS} stamps. Pick ${MAX_STAMPS} or fewer, or show a number on the card.`);
  }
  const { error } = body.id
    ? await ctx.admin
        .from("reward_tiers")
        .update({ label, points_cost: cost })
        .eq("id", text(body.id, 40))
        .eq("business_id", business.id)
    : await ctx.admin.from("reward_tiers").insert({ business_id: business.id, label, points_cost: cost });
  if (error) throw error;
  await refreshShopCards(ctx.admin, business.id);
}

async function removeReward(ctx: AppContext, body: Record<string, unknown>) {
  const { business } = await requireShop(ctx);
  const { error } = await ctx.admin
    .from("reward_tiers")
    .update({ archived_at: new Date().toISOString() })
    .eq("id", text(body.id, 40))
    .eq("business_id", business.id);
  if (error) throw error;
  await refreshShopCards(ctx.admin, business.id);
}

async function saveEarning(ctx: AppContext, body: Record<string, unknown>) {
  const { connection, business } = await requireShop(ctx);
  const points = wholeNumber(body.pointsPerPurchase, "Points per purchase", 1000);
  const { error } = await ctx.admin.from("businesses").update({ points_per_action: points }).eq("id", business.id);
  if (error) throw error;
  await saveConnection(ctx, connection, { award_online_orders: body.onlineOrders === true });
}

async function saveCard(ctx: AppContext, body: Record<string, unknown>) {
  const { business } = await requireShop(ctx);
  const name = text(body.name, 80);
  if (!name) throw new AppError("Enter your shop's name.");
  const color = text(body.color, 20);
  const style = body.style === "stamps" ? "stamps" : "number";
  if (style === "stamps") {
    const { data, error } = await ctx.admin
      .from("reward_tiers")
      .select("label")
      .eq("business_id", business.id)
      .is("archived_at", null)
      .gt("points_cost", MAX_STAMPS);
    if (error) throw error;
    if (data?.length) {
      throw new AppError(
        `Stamp cards go up to ${MAX_STAMPS} stamps. Lower ${data.map((t) => t.label).join(", ")} on Rewards first, or show a number.`,
      );
    }
  }
  let logoUrl = business.logo_url ?? null;
  if (body.removeLogo === "1") logoUrl = null;
  if (body.logo instanceof File && body.logo.size > 0) {
    // Vercel stops requests over 4.5 MB, so leave room for the rest of the form.
    if (body.logo.size > 4 * 1024 * 1024) throw new AppError("That logo is over 4 MB. Pick a smaller one.");
    if (!["image/png", "image/jpeg", "image/webp"].includes(body.logo.type)) {
      throw new AppError("Use a PNG, JPG or WebP logo.");
    }
    logoUrl = await uploadShopImage(body.logo, business.id, "logo");
  }
  const { error } = await ctx.admin
    .from("businesses")
    .update({
      name,
      program_name: text(body.programName, 80) || name,
      color_preset: isCustomHexColor(color) ? color : business.color_preset || "dark",
      points_display_style: style,
      logo_url: logoUrl,
    })
    .eq("id", business.id);
  if (error) throw error;
  await refreshShopCards(ctx.admin, business.id);
}

/** A real card for the owner's own phone, not tied to any customer. */
async function previewCard(ctx: AppContext) {
  const { business } = await requireShop(ctx);
  const tiers = await fetchActiveRewardTiers(ctx.admin, business.id);
  const { previewUrl } = await upsertPreviewPass(business.id, toPassBusinessInput(business, tiers), {
    id: `preview-${business.id}`,
    pointsBalance: Math.min(3, tiers[0]?.pointsCost ?? 3),
    notification: " ",
  });
  return { url: previewUrl, qr: await QRCode.toDataURL(previewUrl, { width: 480, margin: 2 }) };
}

async function addCustomer(ctx: AppContext, body: Record<string, unknown>) {
  const { business } = await requireShop(ctx);
  requireLive(business);
  const firstName = text(body.firstName, 80);
  const lastName = text(body.lastName, 80);
  const email = text(body.email, 200).toLowerCase();
  const phone = text(body.phone, 40);
  if (!firstName || !lastName) throw new AppError("Enter a first and last name.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new AppError("Enter a valid email.");
  if (!phone) throw new AppError("Enter a phone number.");

  const { data: already, error } = await ctx.admin
    .from("customers")
    .select("id")
    .eq("business_id", business.id)
    .ilike("email", escapeLikePattern(email))
    .is("removed_at", null)
    .not("share_url", "is", null)
    .limit(1);
  if (error) throw error;
  if (already?.length) throw new AppError("Someone with that email already has a card.");

  const { shareUrl } = await provisionCustomerPass({ supabase: ctx.admin, business, firstName, lastName, email, phone });
  try {
    await sendWalletLinkEmail(email, { businessId: business.id, shareUrl, firstName });
    return { emailed: true };
  } catch (err) {
    console.error("Failed to send wallet link email", err);
    return { emailed: false };
  }
}

async function givePoints(ctx: AppContext, body: Record<string, unknown>) {
  const { business } = await requireShop(ctx);
  requireLive(business);
  const { data: customer, error } = await ctx.admin
    .from("customers")
    .select("id")
    .eq("id", text(body.id, 40))
    .eq("business_id", business.id)
    .is("removed_at", null)
    .maybeSingle();
  if (error) throw error;
  if (!customer) throw new AppError("That customer is no longer there. Reload the page.");
  const { newBalance } = await awardPoints({
    supabase: ctx.admin,
    customerId: customer.id,
    businessId: business.id,
    source: "manual",
  });
  return { points: newBalance };
}

async function redeem(ctx: AppContext, body: Record<string, unknown>) {
  const { business } = await requireShop(ctx);
  requireLive(business);
  const [{ data: tier, error: tierError }, { data: customer, error: customerError }] = await Promise.all([
    ctx.admin
      .from("reward_tiers")
      .select("points_cost")
      .eq("id", text(body.rewardId, 40))
      .eq("business_id", business.id)
      .is("archived_at", null)
      .maybeSingle(),
    ctx.admin
      .from("customers")
      .select("id, points_balance")
      .eq("id", text(body.id, 40))
      .eq("business_id", business.id)
      .is("removed_at", null)
      .maybeSingle(),
  ]);
  if (tierError) throw tierError;
  if (customerError) throw customerError;
  if (!tier || !customer) throw new AppError("That reward or customer is no longer there. Reload the page.");
  if (customer.points_balance < tier.points_cost) throw new AppError("They don't have enough points for that reward yet.");
  const { newBalance } = await awardPoints({
    supabase: ctx.admin,
    customerId: customer.id,
    businessId: business.id,
    source: "manual",
    delta: -tier.points_cost,
  });
  return { points: newBalance };
}

async function removeCustomer(ctx: AppContext, body: Record<string, unknown>) {
  const { business } = await requireShop(ctx);
  const { data: customer, error } = await ctx.admin
    .from("customers")
    .select("id, business_id, apple_pass_serial, google_wallet_object_id")
    .eq("id", text(body.id, 40))
    .eq("business_id", business.id)
    .maybeSingle();
  if (error) throw error;
  if (!customer) return;
  const refs = refsFromRow(customer);
  if (hasPass(refs)) await revokePasses(refs).catch((err) => console.error("Failed to turn off a removed card", err));
  const { error: updateError } = await ctx.admin
    .from("customers")
    .update({ removed_at: new Date().toISOString() })
    .eq("id", customer.id)
    .eq("business_id", business.id);
  if (updateError) throw updateError;
  logStore(ctx, "customer.remove", business.id, { customerId: customer.id });
}

async function importCustomers(ctx: AppContext) {
  const { connection, business } = await requireShop(ctx);
  logStore(ctx, "customers.import", business.id);
  try {
    return await importShopifyCustomersInto(ctx.admin, connection);
  } catch (err) {
    if (!(err instanceof ShopifyReconnectRequired)) throw err;
    // The saved token lapsed. The owner is here, so Shopify will give a new one.
    return importShopifyCustomersInto(ctx.admin, await saveConnection(ctx, connection, (await newTokens(ctx)).columns));
  }
}

const ACTIONS: Record<string, (ctx: AppContext, body: Record<string, unknown>) => Promise<unknown>> = {
  setUp,
  linkExisting,
  listCustomers: listCustomersPage,
  saveReward,
  removeReward,
  saveEarning,
  saveCard,
  previewCard,
  addCustomer,
  givePoints,
  redeem,
  removeCustomer,
  importCustomers,
};

export async function runAction(ctx: AppContext, name: unknown, body: Record<string, unknown>): Promise<unknown> {
  if (typeof name !== "string" || !Object.hasOwn(ACTIONS, name)) throw new AppError("Unknown action.");
  return (await ACTIONS[name](ctx, body)) ?? {};
}
