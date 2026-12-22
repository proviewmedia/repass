import { getCurrentBusiness } from "@/lib/current-business";
import SettingsForm from "./SettingsForm";

export default async function SettingsPage({
  searchParams: searchParamsPromise,
}: {
  searchParams: Promise<{ error?: string; saved?: string; previewUrl?: string; addressNotFound?: string }>;
}) {
  const searchParams = await searchParamsPromise;
  const { supabase, business: currentBusiness } = await getCurrentBusiness();

  const { data: business } = await supabase
    .from("businesses")
    .select(
      "name, program_name, color_preset, logo_url, wide_logo_url, icon_url, thumbnail_url, strip_url, sharing_prohibited, points_per_action, points_display_style, card_website_url, card_phone, card_reward_terms, card_address, card_latitude, card_longitude, review_url",
    )
    .eq("id", currentBusiness.id)
    .single();

  const { data: tiers } = await supabase
    .from("reward_tiers")
    .select("points_cost, label")
    .eq("business_id", currentBusiness.id)
    .is("archived_at", null)
    .order("points_cost", { ascending: true });

  const rewardTiers = (tiers || []).map((t) => ({ pointsCost: t.points_cost, label: t.label }));

  return (
    <main className="dash-content">
      <div className="flex flex-col gap-4 sm:gap-5">
        <div className="dash-head">
          <div>
            <h1>Card Design</h1>
            <p className="auth-sub">Changes to your card&apos;s name, color, images, or shop details push live to every customer&apos;s wallet.</p>
          </div>
        </div>

        <SettingsForm
          initial={{
            name: business!.name,
            programName: business!.program_name || business!.name,
            colorPreset: business!.color_preset,
            logoUrl: business!.logo_url,
            wideLogoUrl: business!.wide_logo_url,
            iconUrl: business!.icon_url,
            thumbnailUrl: business!.thumbnail_url,
            stripUrl: business!.strip_url,
            allowSharing: !business!.sharing_prohibited,
            pointsPerAction: business!.points_per_action,
            pointsDisplayStyle: business!.points_display_style === "stamps" ? "stamps" : "number",
            cardWebsiteUrl: business!.card_website_url || "",
            cardPhone: business!.card_phone || "",
            cardRewardTerms: business!.card_reward_terms || "",
            cardAddress: business!.card_address || "",
            hasLocation: business!.card_latitude != null && business!.card_longitude != null,
            reviewUrl: business!.review_url,
          }}
          rewardTiers={rewardTiers}
          error={searchParams.error}
          saved={searchParams.saved === "1"}
          previewUrl={searchParams.previewUrl}
          addressNotFound={searchParams.addressNotFound === "1"}
        />
      </div>
    </main>
  );
}
