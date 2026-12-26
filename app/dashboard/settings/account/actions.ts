"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getStripe } from "@/lib/stripe";
import { hasPass, refsFromRow, revokePasses } from "@/lib/passes";

const BACK = "/dashboard/settings/account";

function fail(message: string): never {
  redirect(`${BACK}?error=${encodeURIComponent(message)}`);
}

/**
 * Permanently deletes the signed in owner's account and their shop:
 * cancels the Stripe subscription, voids every customer's wallet card, and
 * deletes the owner's login. Deleting the login cascades to the business and
 * its customers, point history, passes and billing rows.
 *
 * Shops billed through Clover or Shopify are asked to disconnect first,
 * because only removing the app there stops those charges.
 */
export async function deleteAccount(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/login?redirectTo=${BACK}`);

  const admin = createAdminClient();

  const { data: business } = await admin
    .from("businesses")
    .select("id, name, stripe_subscription_id")
    .eq("owner_user_id", user!.id)
    .maybeSingle();

  const confirmName = String(formData.get("confirmName") || "").trim();
  const expected = business ? String(business.name).trim() : "DELETE";
  if (confirmName !== expected) {
    fail(business ? "Type your shop's name exactly to confirm." : "Type DELETE to confirm.");
  }

  const { data: adminRow } = await admin.from("admins").select("user_id").eq("user_id", user!.id).maybeSingle();
  if (adminRow) {
    fail("Admin accounts can't be deleted here. Remove the admin role first.");
  }

  if (business) {
    // Clover and Shopify bill through their own app stores; disconnecting
    // (which uninstalls the app) is what stops those charges.
    const { data: storeBilled } = await admin
      .from("pos_connections")
      .select("provider")
      .eq("business_id", business.id)
      .in("provider", ["clover", "shopify"])
      .is("disconnected_at", null);
    if (storeBilled && storeBilled.length > 0) {
      const names = storeBilled.map((c) => (c.provider === "clover" ? "Clover" : "Shopify")).join(" and ");
      fail(`Disconnect ${names} in Connections first, so they stop billing you, then come back here.`);
    }

    // Stop Stripe billing before anything is deleted.
    if (business.stripe_subscription_id) {
      try {
        await getStripe().subscriptions.cancel(business.stripe_subscription_id);
      } catch (err) {
        const code = (err as { code?: string }).code;
        if (code !== "resource_missing") {
          console.error(`[account] could not cancel subscription for ${business.id}`, err);
          fail("We couldn't cancel your subscription, so nothing was deleted. Please try again in a minute.");
        }
      }
    }

    // Void customers' wallet cards so they don't keep a dead card that looks live.
    const { data: customers } = await admin
      .from("customers")
      .select("apple_pass_serial, google_wallet_object_id, business_id")
      .eq("business_id", business.id);
    const withPasses = (customers ?? []).map(refsFromRow).filter(hasPass);
    for (let i = 0; i < withPasses.length; i += 10) {
      const results = await Promise.allSettled(withPasses.slice(i, i + 10).map((refs) => revokePasses(refs)));
      const failed = results.filter((r) => r.status === "rejected").length;
      if (failed) console.error(`[account] ${failed} wallet cards could not be voided for ${business.id}`);
    }

    // These two tables don't cascade from businesses, so clear them first.
    for (const table of ["reward_tiers", "pos_connections"] as const) {
      const { error } = await admin.from(table).delete().eq("business_id", business.id);
      if (error) {
        console.error(`[account] could not clear ${table} for ${business.id}`, error);
        fail("Something went wrong while deleting your shop. Your subscription is canceled; contact us and we'll finish it.");
      }
    }
  }

  await supabase.auth.signOut();

  const { error: deleteError } = await admin.auth.admin.deleteUser(user!.id);
  if (deleteError) {
    console.error(`[account] could not delete user ${user!.id}`, deleteError);
    redirect(
      `/login?error=${encodeURIComponent("We couldn't finish deleting your account. Contact us and we'll finish it.")}`,
    );
  }

  console.log(`[account] deleted owner ${user!.id}${business ? ` and business ${business.id}` : ""}`);
  redirect("/?account=deleted");
}
