import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { awardPoints } from "@/lib/points";
import { findEnrolledCustomer } from "@/lib/pos-matching";
import {
  isAwardableChannel,
  isValidShopDomain,
  orderContact,
  verifyWebhookHmac,
  type ShopifyOrderPayload,
} from "@/lib/shopify";

// One endpoint for every Shopify topic: the per-shop subscriptions made at
// connect time (orders/paid, app/uninstalled) and the three mandatory privacy
// ("compliance") topics configured once on the app in Shopify's dashboard.
// The topic arrives in X-Shopify-Topic, the shop in X-Shopify-Shop-Domain.
export async function POST(request: NextRequest) {
  const body = await request.text();

  // Shopify's review checks that a bad signature gets a 401.
  if (!verifyWebhookHmac(body, request.headers.get("x-shopify-hmac-sha256"))) {
    console.warn("[shopify-webhook] rejected: HMAC did not verify");
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  const topic = (request.headers.get("x-shopify-topic") || "").toLowerCase();
  const shop = (request.headers.get("x-shopify-shop-domain") || "").toLowerCase();

  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(body);
  } catch {
    console.warn(`[shopify-webhook] rejected: body was not valid JSON; topic=${topic}`);
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (!isValidShopDomain(shop)) {
    console.warn(`[shopify-webhook] ignored: missing or invalid shop domain; topic=${topic}`);
    return NextResponse.json({ received: true });
  }

  const admin = createAdminClient();

  switch (topic) {
    case "orders/paid":
      return handleOrderPaid(admin, shop, payload as ShopifyOrderPayload);

    case "app/uninstalled":
      // The owner removed Repass from their Shopify admin; reflect it so the
      // Connections page doesn't keep claiming they're connected.
      await admin
        .from("pos_connections")
        .update({ disconnected_at: new Date().toISOString() })
        .eq("provider", "shopify")
        .eq("external_merchant_id", shop)
        .is("disconnected_at", null);
      console.info(`[shopify-webhook] app uninstalled by shop=${shop}`);
      return NextResponse.json({ received: true });

    case "shop/redact":
      // Sent 48 hours after uninstall: erase what we hold for the shop, which
      // is the connection row and its encrypted tokens. Point history stays,
      // because it belongs to the Repass business's own loyalty program.
      await admin.from("pos_connections").delete().eq("provider", "shopify").eq("external_merchant_id", shop);
      console.info(`[shopify-webhook] shop/redact: removed connection for shop=${shop}`);
      return NextResponse.json({ received: true });

    case "customers/data_request":
    case "customers/redact":
      // Repass stores no copy of Shopify customer records: an order is read
      // once to find an enrolled loyalty customer and then dropped. Loyalty
      // members are enrolled with the shop's Repass program directly, so a
      // request about them goes through Repass's own privacy process. Logged
      // (ids only, no contact details) so it can be answered within Shopify's
      // 30 day window.
      console.info(
        `[shopify-webhook] ${topic} received for shop=${shop} customer=${
          (payload.customer as { id?: number } | undefined)?.id ?? "unknown"
        }; no Shopify customer data is stored`,
      );
      return NextResponse.json({ received: true });

    default:
      console.info(`[shopify-webhook] ignored: topic=${topic || "(none)"} shop=${shop}`);
      return NextResponse.json({ received: true });
  }
}

async function handleOrderPaid(
  admin: ReturnType<typeof createAdminClient>,
  shop: string,
  order: ShopifyOrderPayload,
) {
  const { data: connection } = await admin
    .from("pos_connections")
    .select("id, business_id, award_online_orders")
    .eq("provider", "shopify")
    .eq("external_merchant_id", shop)
    .is("disconnected_at", null)
    .maybeSingle<{ id: string; business_id: string; award_online_orders: boolean | null }>();

  // Not an error: Shopify may still deliver events from before a disconnect.
  if (!connection) {
    console.info(`[shopify-webhook] no active connection for shop=${shop}`);
    return NextResponse.json({ received: true });
  }

  const orderId = order.id ? String(order.id) : null;
  if (!orderId) {
    console.warn(`[shopify-webhook] orders/paid without an order id; shop=${shop}`);
    return NextResponse.json({ received: true });
  }

  if (!isAwardableChannel(order, Boolean(connection.award_online_orders))) {
    console.info(
      `[shopify-webhook] order=${orderId} not awardable; source_name=${order.source_name || "(none)"} (online orders off for this shop)`,
    );
    return NextResponse.json({ received: true });
  }

  if (order.cancelled_at) {
    console.info(`[shopify-webhook] order=${orderId} already cancelled; not awarding`);
    return NextResponse.json({ received: true });
  }

  const contact = orderContact(order);
  if (!contact.email && !contact.phone) {
    // Also what happens while the app isn't yet approved for protected
    // customer data: Shopify leaves email and phone out of the payload.
    console.info(`[shopify-webhook] order=${orderId} has no email or phone (no customer attached, or fields redacted)`);
    return NextResponse.json({ received: true });
  }

  try {
    const { customer, basis, ambiguous } = await findEnrolledCustomer(admin, connection.business_id, contact);

    if (ambiguous) {
      console.warn(
        `[shopify-webhook] order=${orderId} multiple enrolled customers share the matched ${basis}; awarded to the longest-enrolled`,
      );
    }

    if (!customer) {
      console.info(`[shopify-webhook] order=${orderId} no enrolled customer matched for business=${connection.business_id}`);
      return NextResponse.json({ received: true });
    }

    // Order ids are unique per shop, and Shopify retries deliveries, so the
    // order id is the dedupe key: one sale, one award.
    await awardPoints({
      supabase: admin,
      customerId: customer.id,
      businessId: connection.business_id,
      source: "shopify",
      externalEventId: `shopify:${shop}:${orderId}`,
    });
  } catch (err) {
    console.error(`Shopify webhook processing failed for order ${orderId}`, err);
    return NextResponse.json({ error: "Processing failed" }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}
