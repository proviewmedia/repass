"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

const COLOR_PRESETS = ["dark", "blue", "green", "red", "purple", "orange"];

function slugify(input: string) {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export async function createBusiness(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?redirectTo=/onboarding");
  }

  const name = String(formData.get("name") || "").trim();
  const slugInput = String(formData.get("slug") || "").trim();
  const slug = slugify(slugInput || name);
  const colorPreset = COLOR_PRESETS.includes(String(formData.get("colorPreset")))
    ? String(formData.get("colorPreset"))
    : "dark";
  const pointsPerAction = Math.max(1, parseInt(String(formData.get("pointsPerAction") || "1"), 10) || 1);
  const rewardPointsCost = Math.max(1, parseInt(String(formData.get("rewardThreshold") || "10"), 10) || 10);
  const rewardLabel = String(formData.get("rewardDescription") || "A free reward").trim();

  if (!name || !slug) {
    redirect(`/onboarding?error=${encodeURIComponent("Add your business name to keep going.")}`);
  }

  const { data: business, error } = await supabase
    .from("businesses")
    .insert({
      owner_user_id: user!.id,
      name,
      slug,
      program_name: name,
      color_preset: colorPreset,
      points_per_action: pointsPerAction,
    })
    .select("id")
    .single();

  if (error) {
    const message =
      error.code === "23505"
        ? "That sign up link is already taken. Try another, like your name plus your town."
        : "We couldn't save your shop just now. Check your connection and try again.";
    redirect(`/onboarding?error=${encodeURIComponent(message)}`);
  }

  // A new business's first reward — more can be added later on the Rewards
  // settings page, optionally linked to a Square discount once connected.
  await supabase
    .from("reward_tiers")
    .insert({ business_id: business!.id, points_cost: rewardPointsCost, label: rewardLabel });

  // Setup is free: the owner designs the card and tries it on their own phone
  // first. The join link, QR codes and real customer cards unlock when they
  // subscribe (Go live on the dashboard), gated on isLive() in
  // lib/subscription.ts, which also counts the free first month.
  redirect("/dashboard?welcome=1");
}
