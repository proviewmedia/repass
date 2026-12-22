import type { Metadata } from "next";
import { createBusiness } from "./actions";
import ColorPresetField from "./ColorPresetField";
import { AuthMessage, AuthShell } from "@/components/auth/AuthShell";
import { AuthField, AuthSubmit } from "@/components/auth/AuthFields";
import RewardCostHelp from "@/components/reward-cost-help";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Set up your program" };

export default async function OnboardingPage({ searchParams: searchParamsPromise }: { searchParams: Promise<{ error?: string }> }) {
  const searchParams = await searchParamsPromise;
  // Someone who already set up a shop (for example, tapping the confirm link
  // a second time) goes to their dashboard instead of making a second one.
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?redirectTo=/onboarding");
  const { data: existing } = await supabase.from("businesses").select("id").eq("owner_user_id", user.id).maybeSingle();
  if (existing) redirect("/dashboard");

  return (
    <AuthShell
      title="Set up your program"
      subtitle="This takes about a minute. You can change any of it later."
      aside="setup"
      step={0}
      wide
    >
      {searchParams.error && <AuthMessage tone="error">{searchParams.error}</AuthMessage>}
      <form action={createBusiness}>
        <AuthField label="Business name" type="text" name="name" required placeholder="Café Lumen" autoFocus />

        <div className="au-field">
          <label className="au-label" htmlFor="slug">
            Sign up page link
          </label>
          <div className="slug-input">
            <span>repassconnect.com/join/</span>
            <input id="slug" type="text" name="slug" placeholder="cafe-lumen" pattern="[a-z0-9-]*" />
          </div>
          <span className="au-hint">Leave it empty and we&apos;ll make one from your business name.</span>
        </div>

        <ColorPresetField />

        <div className="au-grid2">
          <AuthField label="Points per visit" type="number" name="pointsPerAction" defaultValue={1} min={1} required />
          <AuthField label="Points for a reward" type="number" name="rewardThreshold" defaultValue={10} min={1} required />
        </div>

        <AuthField label="What the reward is" type="text" name="rewardDescription" defaultValue="A free item" required />

        <RewardCostHelp />

        <AuthSubmit pendingText="Creating your card">Create my card</AuthSubmit>
      </form>
    </AuthShell>
  );
}
