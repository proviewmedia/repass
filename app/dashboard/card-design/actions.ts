"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isCustomHexColor, type CardDetails, type RewardTier, type PointsDisplayStyle } from "@/lib/wallet";
import { upsertPreviewPass } from "@/lib/passes";
import { refreshShopCards } from "@/lib/card-refresh";
import { geocodeAddress } from "@/lib/geocode";
import type { SupabaseClient } from "@supabase/supabase-js";
import { MAX_STAMPS } from "@/lib/apple-pass/layout";

const COLOR_PRESETS = ["dark", "blue", "green", "red", "purple", "orange"];
const POINTS_DISPLAY_STYLES = ["number", "stamps"];
const IMAGE_MIME_EXT: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/svg+xml": "svg",
};

async function uploadImage(file: File, businessId: string, slot: string): Promise<string> {
  const ext = IMAGE_MIME_EXT[file.type];
  if (!ext) {
    throw new Error(`${slot} image must be a PNG, JPEG, WebP, or SVG image.`);
  }
  const path = `${businessId}-${slot}-${Date.now()}.${ext}`;
  const admin = createAdminClient();
  const { error } = await admin.storage.from("logos").upload(path, file, { contentType: file.type, upsert: false });
  if (error) {
    throw new Error(`${slot} image upload failed: ${error.message}`);
  }
  return admin.storage.from("logos").getPublicUrl(path).data.publicUrl;
}

// Resolves one optional image field from the submitted form: removed, replaced with a
// newly uploaded file, or left as whatever the business already had.
async function resolveImageField(
  formData: FormData,
  fieldName: string,
  removeFieldName: string,
  currentUrl: string | null,
  businessId: string,
): Promise<string | null> {
  if (formData.get(removeFieldName) === "1") return null;
  const file = formData.get(fieldName);
  if (file instanceof File && file.size > 0) {
    return uploadImage(file, businessId, fieldName);
  }
  return currentUrl;
}

function parseBrandingFields(formData: FormData) {
  const name = String(formData.get("name") || "").trim();
  const programName = String(formData.get("programName") || "").trim() || name;
  const rawColor = String(formData.get("colorPreset") || "");
  const colorPreset = COLOR_PRESETS.includes(rawColor) || isCustomHexColor(rawColor) ? rawColor : "dark";
  const sharingProhibited = formData.get("allowSharing") !== "1";
  const rawPointsDisplayStyle = String(formData.get("pointsDisplayStyle") || "");
  const pointsDisplayStyle: PointsDisplayStyle = POINTS_DISPLAY_STYLES.includes(rawPointsDisplayStyle)
    ? (rawPointsDisplayStyle as PointsDisplayStyle)
    : "number";
  return { name, programName, colorPreset, sharingProhibited, pointsDisplayStyle };
}

function limitText(value: FormDataEntryValue | null, max: number): string | null {
  const text = String(value || "").trim().slice(0, max);
  return text ? text : null;
}

// Shop details for the back of the Apple card. The address is looked up on
// the map only when it changed, so saving other settings doesn't call out.
async function parseCardDetails(
  formData: FormData,
  current: { card_address: string | null; card_latitude: number | null; card_longitude: number | null; review_url: string | null },
): Promise<{ details: CardDetails; addressNotFound: boolean }> {
  const address = limitText(formData.get("cardAddress"), 200);
  let latitude = current.card_latitude;
  let longitude = current.card_longitude;
  let addressNotFound = false;
  if (!address) {
    latitude = null;
    longitude = null;
  } else if (address !== current.card_address || latitude == null || longitude == null) {
    const found = await geocodeAddress(address);
    latitude = found?.latitude ?? null;
    longitude = found?.longitude ?? null;
    addressNotFound = !found;
  }
  return {
    details: {
      websiteUrl: limitText(formData.get("cardWebsiteUrl"), 200),
      phone: limitText(formData.get("cardPhone"), 40),
      rewardTerms: limitText(formData.get("cardRewardTerms"), 500),
      address,
      latitude,
      longitude,
      reviewUrl: current.review_url,
    },
    addressNotFound,
  };
}

async function fetchActiveTiers(supabase: SupabaseClient, businessId: string): Promise<RewardTier[]> {
  const { data } = await supabase
    .from("reward_tiers")
    .select("points_cost, label")
    .eq("business_id", businessId)
    .is("archived_at", null)
    .order("points_cost", { ascending: true });
  return (data || []).map((t) => ({ pointsCost: t.points_cost, label: t.label }));
}

export async function updateSettings(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?redirectTo=/dashboard/card-design");
  }

  const { data: business } = await supabase
    .from("businesses")
    .select("id, logo_url, wide_logo_url, icon_url, thumbnail_url, strip_url, card_address, card_latitude, card_longitude, review_url")
    .eq("owner_user_id", user!.id)
    .single();

  if (!business) {
    redirect("/onboarding");
  }

  const { name, programName, colorPreset, sharingProhibited, pointsDisplayStyle } = parseBrandingFields(formData);
  const pointsPerAction = Math.max(1, parseInt(String(formData.get("pointsPerAction") || "1"), 10) || 1);

  if (!name) {
    redirect(`/dashboard/card-design?error=${encodeURIComponent("Business name is required.")}`);
  }

  // Stamp cards hold each reward to MAX_STAMPS, so a shop with a bigger
  // reward keeps the number style until it lowers that reward.
  if (pointsDisplayStyle === "stamps") {
    const { data: bigTiers } = await supabase
      .from("reward_tiers")
      .select("label")
      .eq("business_id", business!.id)
      .is("archived_at", null)
      .gt("points_cost", MAX_STAMPS);
    if (bigTiers && bigTiers.length > 0) {
      const names = bigTiers.map((t) => t.label).join(", ");
      redirect(
        `/dashboard/card-design?error=${encodeURIComponent(
          `Stamp cards go up to ${MAX_STAMPS} stamps. Lower ${names} to ${MAX_STAMPS} or fewer on Rewards first, or keep the number style.`,
        )}`,
      );
    }
  }

  let logoUrl: string | null,
    wideLogoUrl: string | null,
    iconUrl: string | null,
    thumbnailUrl: string | null,
    stripUrl: string | null;
  try {
    logoUrl = await resolveImageField(formData, "logo", "removeLogo", business!.logo_url, business!.id);
    wideLogoUrl = await resolveImageField(formData, "wideLogo", "removeWideLogo", business!.wide_logo_url, business!.id);
    iconUrl = await resolveImageField(formData, "icon", "removeIcon", business!.icon_url, business!.id);
    thumbnailUrl = await resolveImageField(
      formData,
      "thumbnail",
      "removeThumbnail",
      business!.thumbnail_url,
      business!.id,
    );
    stripUrl = await resolveImageField(formData, "strip", "removeStrip", business!.strip_url, business!.id);
  } catch (err) {
    redirect(`/dashboard/card-design?error=${encodeURIComponent((err as Error).message)}`);
  }

  const { details, addressNotFound } = await parseCardDetails(formData, business!);

  const { error } = await supabase
    .from("businesses")
    .update({
      card_website_url: details.websiteUrl,
      card_phone: details.phone,
      card_reward_terms: details.rewardTerms,
      card_address: details.address,
      card_latitude: details.latitude,
      card_longitude: details.longitude,
      name,
      program_name: programName,
      color_preset: colorPreset,
      logo_url: logoUrl!,
      wide_logo_url: wideLogoUrl!,
      icon_url: iconUrl!,
      thumbnail_url: thumbnailUrl!,
      strip_url: stripUrl!,
      sharing_prohibited: sharingProhibited,
      points_per_action: pointsPerAction,
      points_display_style: pointsDisplayStyle,
    })
    .eq("id", business!.id);

  if (error) {
    redirect(`/dashboard/card-design?error=${encodeURIComponent(error.message)}`);
  }

  // Card design lives on every issued pass, so push the refreshed branding to
  // everyone. WalletWallet no-ops (no push, no quota cost) for anyone whose card
  // body didn't actually change, and so does the Apple side.
  await refreshShopCards(supabase, business!.id);

  revalidatePath("/dashboard/card-design");
  revalidatePath("/dashboard");
  redirect(addressNotFound ? "/dashboard/card-design?saved=1&addressNotFound=1" : "/dashboard/card-design?saved=1");
}

// Generates/refreshes a real, non-customer preview pass against the current
// (possibly unsaved) form values, so a business can scan a real QR and see the
// actual WalletWallet rendering on their own phone — ground truth, not a mockup.
export async function previewCard(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?redirectTo=/dashboard/card-design");
  }

  const { data: business } = await supabase
    .from("businesses")
    .select("id, preview_serial, logo_url, wide_logo_url, icon_url, thumbnail_url, strip_url, card_address, card_latitude, card_longitude, review_url")
    .eq("owner_user_id", user!.id)
    .single();

  if (!business) {
    redirect("/onboarding");
  }

  const { name, programName, colorPreset, sharingProhibited, pointsDisplayStyle } = parseBrandingFields(formData);

  let logoUrl: string | null,
    wideLogoUrl: string | null,
    iconUrl: string | null,
    thumbnailUrl: string | null,
    stripUrl: string | null;
  try {
    logoUrl = await resolveImageField(formData, "logo", "removeLogo", business!.logo_url, business!.id);
    wideLogoUrl = await resolveImageField(formData, "wideLogo", "removeWideLogo", business!.wide_logo_url, business!.id);
    iconUrl = await resolveImageField(formData, "icon", "removeIcon", business!.icon_url, business!.id);
    thumbnailUrl = await resolveImageField(
      formData,
      "thumbnail",
      "removeThumbnail",
      business!.thumbnail_url,
      business!.id,
    );
    stripUrl = await resolveImageField(formData, "strip", "removeStrip", business!.strip_url, business!.id);
  } catch (err) {
    redirect(`/dashboard/card-design?error=${encodeURIComponent((err as Error).message)}`);
  }

  const rewardTiers = await fetchActiveTiers(supabase, business!.id);
  const { details: cardDetails } = await parseCardDetails(formData, business!);

  const branding = {
    cardDetails,
    name,
    programName,
    colorPreset,
    logoUrl,
    wideLogoUrl,
    iconUrl,
    thumbnailUrl,
    stripUrl,
    sharingProhibited,
    rewardTiers,
    pointsDisplayStyle,
  };
  const previewCustomer = { id: `preview-${business!.id}`, pointsBalance: 3, notification: " " };

  let previewUrl: string;
  try {
    const preview = await upsertPreviewPass(business!.id, business!.preview_serial, branding, previewCustomer);
    previewUrl = preview.previewUrl;
    if (preview.newWalletwalletPreviewSerial) {
      await supabase
        .from("businesses")
        .update({ preview_serial: preview.newWalletwalletPreviewSerial })
        .eq("id", business!.id);
    }
  } catch (err) {
    redirect(`/dashboard/card-design?error=${encodeURIComponent("Preview failed: " + (err as Error).message)}`);
  }

  redirect(`/dashboard/card-design?previewUrl=${encodeURIComponent(previewUrl!)}`);
}
