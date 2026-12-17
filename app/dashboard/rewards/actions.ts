"use server";

import { revalidatePath } from "next/cache";
import { refreshShopCards } from "@/lib/card-refresh";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createDiscount, type PosConnectionRow } from "@/lib/square";
import { MAX_STAMPS } from "@/lib/apple-pass/layout";

async function requireBusiness() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?redirectTo=/dashboard/rewards");
  }

  const { data: business } = await supabase
    .from("businesses")
    .select("id, points_display_style")
    .eq("owner_user_id", user!.id)
    .single();

  if (!business) {
    redirect("/onboarding");
  }

  return { supabase, business: business! };
}

/** Stamp cards hold each reward to MAX_STAMPS; points have no limit. */
function stampLimitError(business: { points_display_style?: string | null }, pointsCost: number): string | null {
  if (business.points_display_style !== "stamps" || pointsCost <= MAX_STAMPS) return null;
  return `Stamp cards go up to ${MAX_STAMPS} stamps. Pick ${MAX_STAMPS} or fewer, or switch your card to show a number in Card design.`;
}

async function resolveSquareDiscountId(
  supabase: Awaited<ReturnType<typeof createClient>>,
  businessId: string,
  formData: FormData,
): Promise<string | null> {
  const mode = String(formData.get("discountMode") || "");
  if (mode === "existing") {
    const id = String(formData.get("existingDiscountId") || "").trim();
    return id || null;
  }
  if (mode === "new") {
    const name = String(formData.get("newDiscountName") || "").trim();
    if (!name) throw new Error("Discount name is required.");
    const kind = formData.get("newDiscountKind") === "fixed_percentage" ? "fixed_percentage" : "fixed_amount";

    const { data: connection } = await supabase
      .from("pos_connections")
      .select("id, business_id, external_merchant_id, access_token, refresh_token, token_expires_at")
      .eq("business_id", businessId)
      .eq("provider", "square")
      .is("disconnected_at", null)
      .single<PosConnectionRow>();

    if (!connection) throw new Error("Connect Square before creating a discount.");

    const created = await createDiscount(connection, {
      name,
      kind,
      amountCents:
        kind === "fixed_amount" ? Math.round(parseFloat(String(formData.get("newDiscountAmount") || "0")) * 100) : undefined,
      percentage: kind === "fixed_percentage" ? String(formData.get("newDiscountPercentage") || "100") : undefined,
    });
    return created.id;
  }
  return null;
}

export async function createRewardTier(formData: FormData) {
  const { supabase, business } = await requireBusiness();

  const label = String(formData.get("label") || "").trim();
  const pointsCost = Math.max(1, parseInt(String(formData.get("pointsCost") || "0"), 10) || 0);

  if (!label) {
    redirect(`/dashboard/rewards?error=${encodeURIComponent("A reward name is required.")}`);
  }
  if (!pointsCost) {
    redirect(`/dashboard/rewards?error=${encodeURIComponent("Points cost must be at least 1.")}`);
  }
  const createLimit = stampLimitError(business, pointsCost);
  if (createLimit) {
    redirect(`/dashboard/rewards?error=${encodeURIComponent(createLimit)}`);
  }

  let squareDiscountId: string | null;
  try {
    squareDiscountId = await resolveSquareDiscountId(supabase, business.id, formData);
  } catch (err) {
    redirect(`/dashboard/rewards?error=${encodeURIComponent((err as Error).message)}`);
  }

  const { error } = await supabase.from("reward_tiers").insert({
    business_id: business.id,
    label,
    points_cost: pointsCost,
    square_discount_id: squareDiscountId!,
  });

  if (error) {
    redirect(`/dashboard/rewards?error=${encodeURIComponent(error.message)}`);
  }

  // Apple cards list the rewards and the next one, so refresh them now.
  // WalletWallet cards keep updating on the next points change, as before.
  await refreshShopCards(supabase, business.id, { inHouseOnly: true });
  revalidatePath("/dashboard/rewards");
  redirect("/dashboard/rewards?saved=1");
}

export async function updateRewardTier(tierId: string, formData: FormData) {
  const { supabase, business } = await requireBusiness();

  const label = String(formData.get("label") || "").trim();
  const pointsCost = Math.max(1, parseInt(String(formData.get("pointsCost") || "0"), 10) || 0);

  if (!label || !pointsCost) {
    redirect(`/dashboard/rewards?error=${encodeURIComponent("A reward needs a name and a points cost.")}`);
  }
  const updateLimit = stampLimitError(business, pointsCost);
  if (updateLimit) {
    redirect(`/dashboard/rewards?error=${encodeURIComponent(updateLimit)}`);
  }

  const { error } = await supabase
    .from("reward_tiers")
    .update({ label, points_cost: pointsCost })
    .eq("id", tierId)
    .eq("business_id", business.id);

  if (error) {
    redirect(`/dashboard/rewards?error=${encodeURIComponent(error.message)}`);
  }

  // Apple cards list the rewards and the next one, so refresh them now.
  // WalletWallet cards keep updating on the next points change, as before.
  await refreshShopCards(supabase, business.id, { inHouseOnly: true });
  revalidatePath("/dashboard/rewards");
  redirect("/dashboard/rewards?saved=1");
}

export async function archiveRewardTier(tierId: string) {
  const { supabase, business } = await requireBusiness();

  await supabase
    .from("reward_tiers")
    .update({ archived_at: new Date().toISOString() })
    .eq("id", tierId)
    .eq("business_id", business.id);

  // Apple cards list the rewards and the next one, so refresh them now.
  // WalletWallet cards keep updating on the next points change, as before.
  await refreshShopCards(supabase, business.id, { inHouseOnly: true });
  revalidatePath("/dashboard/rewards");
  redirect("/dashboard/rewards?saved=1");
}

export async function linkTierToDiscount(tierId: string, formData: FormData) {
  const { supabase, business } = await requireBusiness();

  let squareDiscountId: string | null;
  try {
    squareDiscountId = await resolveSquareDiscountId(supabase, business.id, formData);
  } catch (err) {
    redirect(`/dashboard/rewards?error=${encodeURIComponent((err as Error).message)}`);
  }

  if (!squareDiscountId) {
    redirect(`/dashboard/rewards?error=${encodeURIComponent("Pick or create a discount to link.")}`);
  }

  const { error } = await supabase
    .from("reward_tiers")
    .update({ square_discount_id: squareDiscountId })
    .eq("id", tierId)
    .eq("business_id", business.id);

  if (error) {
    const message = error.code === "23505" ? "That discount is already linked to another reward." : error.message;
    redirect(`/dashboard/rewards?error=${encodeURIComponent(message)}`);
  }

  revalidatePath("/dashboard/rewards");
  redirect("/dashboard/rewards?saved=1");
}
