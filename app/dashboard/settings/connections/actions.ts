"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { listCustomers, type PosConnectionRow } from "@/lib/square";
import { listCustomers as listCloverCustomers, type PosConnectionRow as CloverConnectionRow } from "@/lib/clover";
import { cloverBillingEnabled } from "@/lib/clover-billing";
import { listCustomers as listStripeCustomers } from "@/lib/stripe-connect";
import {
  listCustomers as listShopifyCustomers,
  uninstallApp as uninstallShopifyApp,
  ShopifyReconnectRequired,
  type ShopifyConnectionRow,
} from "@/lib/shopify";

export async function disconnectSquare() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?redirectTo=/dashboard/settings/connections");
  }

  const { data: business } = await supabase
    .from("businesses")
    .select("id")
    .eq("owner_user_id", user!.id)
    .single();

  if (!business) {
    redirect("/onboarding");
  }

  await supabase
    .from("pos_connections")
    .update({ disconnected_at: new Date().toISOString() })
    .eq("business_id", business!.id)
    .eq("provider", "square");

  redirect("/dashboard/settings/connections?disconnected=square");
}

async function getOwnedBusinessId(supabase: Awaited<ReturnType<typeof createClient>>) {
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?redirectTo=/dashboard/settings/connections");
  }

  const { data: business } = await supabase
    .from("businesses")
    .select("id")
    .eq("owner_user_id", user!.id)
    .single();

  if (!business) {
    redirect("/onboarding");
  }

  return business!.id as string;
}

export async function importSquareCustomers() {
  const supabase = await createClient();
  const businessId = await getOwnedBusinessId(supabase);

  const { data: connection } = await supabase
    .from("pos_connections")
    .select("id, business_id, external_merchant_id, access_token, refresh_token, token_expires_at")
    .eq("business_id", businessId)
    .eq("provider", "square")
    .is("disconnected_at", null)
    .maybeSingle<PosConnectionRow>();

  if (!connection) {
    redirect("/dashboard/settings/connections?error=Connect Square first.");
  }

  const { data: existingCustomers } = await supabase
    .from("customers")
    .select("email")
    .eq("business_id", businessId)
    .is("removed_at", null);

  const existingEmails = new Set((existingCustomers || []).map((c) => (c.email || "").toLowerCase()).filter(Boolean));

  let squareCustomers;
  try {
    squareCustomers = await listCustomers(connection!);
  } catch (err) {
    console.error("Failed to list Square customers", err);
    redirect("/dashboard/settings/connections?error=Couldn't read customers from Square. Please try again.");
  }

  let imported = 0;
  let skipped = 0;

  for (const sc of squareCustomers!) {
    const email = sc.email?.trim().toLowerCase();
    if (!email) {
      skipped++;
      continue;
    }
    if (existingEmails.has(email)) {
      skipped++;
      continue;
    }

    const { error } = await supabase.from("customers").insert({
      business_id: businessId,
      first_name: sc.firstName || email.split("@")[0],
      last_name: sc.lastName,
      email,
      phone: sc.phone,
      points_balance: 0,
      last_notification: " ",
    });

    if (error) {
      console.error("Failed to import Square customer", error);
      skipped++;
      continue;
    }

    existingEmails.add(email);
    imported++;
  }

  redirect(`/dashboard/settings/connections?imported=${imported}&skipped=${skipped}`);
}

// Stripe has no call for removing an installed app, so this stops us using the
// account and the page tells the owner how to remove the app itself.
export async function disconnectStripeConnect() {
  const supabase = await createClient();
  const businessId = await getOwnedBusinessId(supabase);

  await supabase
    .from("pos_connections")
    .update({ disconnected_at: new Date().toISOString() })
    .eq("business_id", businessId)
    .eq("provider", "stripe");

  redirect("/dashboard/settings/connections?disconnected=stripe");
}

export async function importStripeConnectCustomers() {
  const supabase = await createClient();
  const businessId = await getOwnedBusinessId(supabase);

  const { data: connection } = await supabase
    .from("pos_connections")
    .select("external_merchant_id")
    .eq("business_id", businessId)
    .eq("provider", "stripe")
    .is("disconnected_at", null)
    .maybeSingle<{ external_merchant_id: string }>();

  if (!connection) {
    redirect("/dashboard/settings/connections?error=Connect Stripe first.");
  }

  const { data: existingCustomers } = await supabase
    .from("customers")
    .select("email")
    .eq("business_id", businessId)
    .is("removed_at", null);

  const existingEmails = new Set((existingCustomers || []).map((c) => (c.email || "").toLowerCase()).filter(Boolean));

  let stripeCustomers;
  try {
    stripeCustomers = await listStripeCustomers(connection!.external_merchant_id);
  } catch (err) {
    console.error("Failed to list Stripe customers", err);
    redirect("/dashboard/settings/connections?error=Couldn't read customers from Stripe. Please try again.");
  }

  let imported = 0;
  let skipped = 0;

  for (const sc of stripeCustomers!) {
    const email = sc.email?.trim().toLowerCase();
    if (!email) {
      skipped++;
      continue;
    }
    if (existingEmails.has(email)) {
      skipped++;
      continue;
    }

    const { error } = await supabase.from("customers").insert({
      business_id: businessId,
      first_name: sc.firstName || email.split("@")[0],
      last_name: sc.lastName,
      email,
      phone: sc.phone,
      points_balance: 0,
      last_notification: " ",
    });

    if (error) {
      console.error("Failed to import Stripe customer", error);
      skipped++;
      continue;
    }

    existingEmails.add(email);
    imported++;
  }

  redirect(`/dashboard/settings/connections?imported=${imported}&skipped=${skipped}`);
}

export async function disconnectClover() {
  const supabase = await createClient();
  const businessId = await getOwnedBusinessId(supabase);

  // Clover would keep charging a shop that only disconnected here, so a shop
  // that pays through Clover removes the app there. That disconnects it too.
  if (cloverBillingEnabled()) {
    const { data: subscription } = await supabase
      .from("clover_subscriptions")
      .select("is_payer")
      .eq("business_id", businessId)
      .maybeSingle();
    if (subscription?.is_payer) {
      redirect(
        "/dashboard/settings/connections?error=Clover bills you for Repass Connect. To stop, uninstall it from your Clover dashboard.",
      );
    }
  }

  await supabase
    .from("pos_connections")
    .update({ disconnected_at: new Date().toISOString() })
    .eq("business_id", businessId)
    .eq("provider", "clover");

  redirect("/dashboard/settings/connections?disconnected=clover");
}

export async function importCloverCustomers() {
  const supabase = await createClient();
  const businessId = await getOwnedBusinessId(supabase);

  const { data: connection } = await supabase
    .from("pos_connections")
    .select("id, business_id, external_merchant_id, access_token, refresh_token, token_expires_at")
    .eq("business_id", businessId)
    .eq("provider", "clover")
    .is("disconnected_at", null)
    .maybeSingle<CloverConnectionRow>();

  if (!connection) {
    redirect("/dashboard/settings/connections?error=Connect Clover first.");
  }

  const { data: existingCustomers } = await supabase
    .from("customers")
    .select("email")
    .eq("business_id", businessId)
    .is("removed_at", null);

  const existingEmails = new Set((existingCustomers || []).map((c) => (c.email || "").toLowerCase()).filter(Boolean));

  let cloverCustomers;
  try {
    cloverCustomers = await listCloverCustomers(connection!);
  } catch (err) {
    console.error("Failed to list Clover customers", err);
    redirect("/dashboard/settings/connections?error=Couldn't read customers from Clover. Please try again.");
  }

  let imported = 0;
  let skipped = 0;

  for (const cc of cloverCustomers!) {
    const email = cc.email?.trim().toLowerCase();
    if (!email) {
      skipped++;
      continue;
    }
    if (existingEmails.has(email)) {
      skipped++;
      continue;
    }

    const { error } = await supabase.from("customers").insert({
      business_id: businessId,
      first_name: cc.firstName || email.split("@")[0],
      last_name: cc.lastName,
      email,
      phone: cc.phone,
      points_balance: 0,
      last_notification: " ",
    });

    if (error) {
      console.error("Failed to import Clover customer", error);
      skipped++;
      continue;
    }

    existingEmails.add(email);
    imported++;
  }

  redirect(`/dashboard/settings/connections?imported=${imported}&skipped=${skipped}`);
}

export async function disconnectShopify() {
  const supabase = await createClient();
  const businessId = await getOwnedBusinessId(supabase);

  const { data: connection } = await supabase
    .from("pos_connections")
    .select("id, business_id, external_merchant_id, access_token, refresh_token, token_expires_at")
    .eq("business_id", businessId)
    .eq("provider", "shopify")
    .is("disconnected_at", null)
    .maybeSingle<ShopifyConnectionRow>();

  // Uninstall on Shopify's side too, so the store stops sending sales and the
  // grant actually ends. A failure (for example an expired refresh token)
  // shouldn't block disconnecting locally; the owner can still remove the app
  // in their Shopify admin.
  if (connection) {
    await uninstallShopifyApp(connection).catch((err) => console.error("Failed to uninstall Shopify app", err));
  }

  await supabase
    .from("pos_connections")
    .update({ disconnected_at: new Date().toISOString() })
    .eq("business_id", businessId)
    .eq("provider", "shopify");

  redirect("/dashboard/settings/connections?disconnected=shopify");
}

export async function importShopifyCustomers() {
  const supabase = await createClient();
  const businessId = await getOwnedBusinessId(supabase);

  const { data: connection } = await supabase
    .from("pos_connections")
    .select("id, business_id, external_merchant_id, access_token, refresh_token, token_expires_at")
    .eq("business_id", businessId)
    .eq("provider", "shopify")
    .is("disconnected_at", null)
    .maybeSingle<ShopifyConnectionRow>();

  if (!connection) {
    redirect("/dashboard/settings/connections?error=Connect Shopify first.");
  }

  const { data: existingCustomers } = await supabase
    .from("customers")
    .select("email")
    .eq("business_id", businessId)
    .is("removed_at", null);

  const existingEmails = new Set((existingCustomers || []).map((c) => (c.email || "").toLowerCase()).filter(Boolean));

  let shopifyCustomers;
  try {
    shopifyCustomers = await listShopifyCustomers(connection!);
  } catch (err) {
    console.error("Failed to list Shopify customers", err);
    if (err instanceof ShopifyReconnectRequired) {
      redirect("/dashboard/settings/connections?error=Shopify needs you to reconnect before importing. Press Reconnect.");
    }
    redirect("/dashboard/settings/connections?error=Couldn't read customers from Shopify. Please try again.");
  }

  let imported = 0;
  let skipped = 0;

  for (const sc of shopifyCustomers!) {
    const email = sc.email?.trim().toLowerCase();
    if (!email) {
      skipped++;
      continue;
    }
    if (existingEmails.has(email)) {
      skipped++;
      continue;
    }

    const { error } = await supabase.from("customers").insert({
      business_id: businessId,
      first_name: sc.firstName || email.split("@")[0],
      last_name: sc.lastName,
      email,
      phone: sc.phone,
      points_balance: 0,
      last_notification: " ",
    });

    if (error) {
      console.error("Failed to import Shopify customer", error);
      skipped++;
      continue;
    }

    existingEmails.add(email);
    imported++;
  }

  redirect(`/dashboard/settings/connections?imported=${imported}&skipped=${skipped}`);
}

// The owner's choice of whether Shopify online orders earn points, on top of
// in-store POS sales, which always do.
export async function setShopifyOnlineOrders(formData: FormData) {
  const supabase = await createClient();
  const businessId = await getOwnedBusinessId(supabase);
  const enabled = formData.get("award_online_orders") === "on";

  const { error } = await supabase
    .from("pos_connections")
    .update({ award_online_orders: enabled })
    .eq("business_id", businessId)
    .eq("provider", "shopify")
    .is("disconnected_at", null);

  if (error) {
    console.error("Failed to save Shopify online orders setting", error);
    redirect("/dashboard/settings/connections?error=Couldn't save that setting. Please try again.");
  }

  redirect(`/dashboard/settings/connections?online_orders=${enabled ? "on" : "off"}`);
}
