// Who gets the one week reminder (lib/emails/unpaid-followup.ts).
//
// An owner qualifies when all of these are true:
//   - they created their account between 7 and 10 days ago and have
//     confirmed their email (the 3 day window
//     lets a missed daily run catch up, without reaching back to old accounts
//     the day this ships);
//   - none of their shops has ever had a subscription: no Stripe
//     subscription id, and a status that isn't active, trialing, past due,
//     unpaid or canceled. So paying shops, shops in their free month, and
//     shops that paid before and left are never emailed;
//   - they aren't a Repass admin;
//   - they haven't had this email before (owner_emails);
//   - they haven't opted out of Repass marketing email (email_opt_outs).

import type { SupabaseClient, User } from "@supabase/supabase-js";
import { UNPAID_FOLLOWUP_KIND } from "@/lib/emails/unpaid-followup";
import { normalizeEmail } from "@/lib/email-opt-out";
import { optedOut } from "@/lib/email-opt-out-store";

const DAY = 24 * 60 * 60 * 1000;
export const FOLLOWUP_MIN_AGE_DAYS = 7;
export const FOLLOWUP_MAX_AGE_DAYS = 10;

const NEVER_PAID_STATUSES = new Set(["incomplete", "incomplete_expired", "", "null"]);

export interface FollowupCandidate {
  userId: string;
  email: string;
  businessId: string | null;
  businessName: string | null;
}

async function allUsers(admin: SupabaseClient): Promise<User[]> {
  const users: User[] = [];
  const perPage = 200;
  for (let page = 1; page < 100; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage });
    if (error) throw error;
    users.push(...data.users);
    if (data.users.length < perPage) break;
  }
  return users;
}

export async function findFollowupCandidates(admin: SupabaseClient, now = new Date()): Promise<FollowupCandidate[]> {
  const newest = now.getTime() - FOLLOWUP_MIN_AGE_DAYS * DAY;
  const oldest = now.getTime() - FOLLOWUP_MAX_AGE_DAYS * DAY;

  const inWindow = (await allUsers(admin)).filter((u) => {
    if (!u.email || !u.email_confirmed_at) return false;
    const signedUp = new Date(u.created_at).getTime();
    return signedUp <= newest && signedUp > oldest;
  });
  if (inWindow.length === 0) return [];

  const ids = inWindow.map((u) => u.id);
  const [{ data: businesses, error: bizError }, { data: admins, error: adminError }, { data: sent, error: sentError }] =
    await Promise.all([
      admin.from("businesses").select("id, name, owner_user_id, subscription_status, stripe_subscription_id").in("owner_user_id", ids),
      admin.from("admins").select("user_id").in("user_id", ids),
      admin.from("owner_emails").select("user_id").eq("kind", UNPAID_FOLLOWUP_KIND).in("user_id", ids),
    ]);
  if (bizError) throw bizError;
  if (adminError) throw adminError;
  if (sentError) throw sentError;

  const unsubscribed = await optedOut(admin, inWindow.map((u) => u.email!));
  const adminIds = new Set((admins ?? []).map((a) => a.user_id));
  const sentIds = new Set((sent ?? []).map((s) => s.user_id));

  const candidates: FollowupCandidate[] = [];
  for (const user of inWindow) {
    if (adminIds.has(user.id) || sentIds.has(user.id) || unsubscribed.has(normalizeEmail(user.email!))) continue;
    const owned = (businesses ?? []).filter((b) => b.owner_user_id === user.id);
    const everSubscribed = owned.some(
      (b) => !!b.stripe_subscription_id || !NEVER_PAID_STATUSES.has(String(b.subscription_status ?? "")),
    );
    if (everSubscribed) continue;
    candidates.push({
      userId: user.id,
      email: user.email!,
      businessId: owned[0]?.id ?? null,
      businessName: owned[0]?.name ?? null,
    });
  }
  return candidates;
}

/**
 * Records the email as sent before it goes out. Returns false if another run
 * already claimed it, in which case the caller must not send.
 */
export async function claimFollowup(admin: SupabaseClient, candidate: FollowupCandidate): Promise<boolean> {
  const { data, error } = await admin
    .from("owner_emails")
    .upsert(
      { user_id: candidate.userId, kind: UNPAID_FOLLOWUP_KIND, business_id: candidate.businessId },
      { onConflict: "user_id,kind", ignoreDuplicates: true },
    )
    .select("user_id");
  if (error) throw error;
  return (data ?? []).length === 1;
}

/** Undoes a claim when the send itself failed, so the next run can try again. */
export async function releaseFollowup(admin: SupabaseClient, candidate: FollowupCandidate) {
  await admin.from("owner_emails").delete().eq("user_id", candidate.userId).eq("kind", UNPAID_FOLLOWUP_KIND);
}
