// How long customer data is kept, and the clean up that enforces it. The same
// numbers are promised in components/legal/PrivacyContent.tsx and
// DataAgreementContent.tsx: change them together.
//
// Run daily by app/api/cron/data-retention.

import type { SupabaseClient } from "@supabase/supabase-js";

/** A removed customer can be restored for this long, then they're erased. */
export const REMOVED_CUSTOMER_DAYS = 90;
/** A shop that stops being live keeps its customers this long, in case it comes back. */
export const INACTIVE_SHOP_MONTHS = 12;
/** How long we remember who looked at customer details. */
export const ACCESS_LOG_MONTHS = 12;

const BATCH = 100;
/** The most customers handled per run, so one run always finishes. The rest wait a day. */
const MAX_PER_RUN = 500;

interface CustomerRow {
  id: string;
  business_id: string;
  removed_at: string | null;
  apple_pass_serial: string | null;
  google_wallet_object_id: string | null;
}

export interface RetentionResult {
  removedCustomers: number;
  inactiveShopCustomers: number;
  oldCards: number;
  oldAccessLogRows: number;
  /** Customers kept for the next run because their wallet card couldn't be turned off. */
  postponed: number;
}

export function retentionCutoffs(now: Date) {
  const removed = new Date(now);
  removed.setUTCDate(removed.getUTCDate() - REMOVED_CUSTOMER_DAYS);
  const inactive = new Date(now);
  inactive.setUTCMonth(inactive.getUTCMonth() - INACTIVE_SHOP_MONTHS);
  const accessLog = new Date(now);
  accessLog.setUTCMonth(accessLog.getUTCMonth() - ACCESS_LOG_MONTHS);
  return { removed: removed.toISOString(), inactive: inactive.toISOString(), accessLog: accessLog.toISOString() };
}

const CUSTOMER_COLUMNS = "id, business_id, removed_at, apple_pass_serial, google_wallet_object_id";

export async function runRetention(
  admin: SupabaseClient,
  options: {
    /** Turns off one customer's wallet card. */
    revoke: (row: CustomerRow) => Promise<unknown>;
    dryRun: boolean;
    now?: Date;
    /** Called once per shop that had customers erased. */
    onErased?: (businessId: string, count: number) => void;
  },
): Promise<RetentionResult> {
  const cutoffs = retentionCutoffs(options.now ?? new Date());
  const result: RetentionResult = {
    removedCustomers: 0,
    inactiveShopCustomers: 0,
    oldCards: 0,
    oldAccessLogRows: 0,
    postponed: 0,
  };

  // 1. Customers a shop removed more than 90 days ago. The delete checks the
  // date again, so one restored a moment ago is left alone.
  const { data: removed, error: removedError } = await admin
    .from("customers")
    .select(CUSTOMER_COLUMNS)
    .lt("removed_at", cutoffs.removed)
    .limit(MAX_PER_RUN);
  if (removedError) throw removedError;
  result.removedCustomers = await erase((removed ?? []) as CustomerRow[], (ids) =>
    admin.from("customers").delete().in("id", ids).lt("removed_at", cutoffs.removed).select("id, business_id"),
  );

  // 2. Every customer of a shop that hasn't been live for a year. The shop and
  // its login stay, so the owner can still come back and start again.
  const { data: shops, error: shopsError } = await admin
    .from("businesses")
    .select("id, customers!inner(id)")
    .lt("inactive_since", cutoffs.inactive)
    .limit(BATCH);
  if (shopsError) throw shopsError;
  let room = MAX_PER_RUN;
  for (const shop of shops ?? []) {
    if (room <= 0) break;
    // Asked again right before erasing, in case the shop has just come back.
    const { data: still, error: stillError } = await admin
      .from("businesses")
      .select("id")
      .eq("id", shop.id)
      .lt("inactive_since", cutoffs.inactive)
      .maybeSingle();
    if (stillError) throw stillError;
    if (!still) continue;
    const { data: rows, error } = await admin
      .from("customers")
      .select(CUSTOMER_COLUMNS)
      .eq("business_id", shop.id)
      .limit(room);
    if (error) throw error;
    // Removed long ago: already counted above.
    const due = ((rows ?? []) as CustomerRow[]).filter((r) => !(r.removed_at && r.removed_at < cutoffs.removed));
    room -= due.length;
    result.inactiveShopCustomers += await erase(due, (ids) =>
      admin.from("customers").delete().in("id", ids).eq("business_id", shop.id).select("id, business_id"),
    );
  }

  // 3. Apple cards turned off more than 90 days ago. Until then a phone may
  // still ask for the turned off version.
  const cards = () => {
    const q = options.dryRun
      ? admin.from("apple_passes").select("serial_number", { count: "exact", head: true })
      : admin.from("apple_passes").delete({ count: "exact" });
    return q.eq("voided", true).eq("is_preview", false).lt("updated_at", cutoffs.removed);
  };
  const { count: cardCount, error: cardError } = await cards();
  if (cardError) throw cardError;
  result.oldCards = cardCount ?? 0;

  // 4. The access log itself.
  const log = options.dryRun
    ? admin.from("access_log").select("id", { count: "exact", head: true })
    : admin.from("access_log").delete({ count: "exact" });
  const { count: logCount, error: logError } = await log.lt("at", cutoffs.accessLog);
  if (logError) throw logError;
  result.oldAccessLogRows = logCount ?? 0;

  return result;

  async function erase(
    rows: CustomerRow[],
    remove: (ids: string[]) => PromiseLike<{ data: { id: string; business_id: string }[] | null; error: unknown }>,
  ): Promise<number> {
    if (options.dryRun) return rows.length;
    let erased = 0;
    const perShop = new Map<string, number>();
    for (let i = 0; i < rows.length; i += BATCH) {
      const batch = rows.slice(i, i + BATCH);
      const ready: string[] = [];
      for (let j = 0; j < batch.length; j += 10) {
        await Promise.all(
          batch.slice(j, j + 10).map(async (row) => {
            // A removed customer's card was turned off when they were removed.
            const hasCard = !row.removed_at && (row.apple_pass_serial || row.google_wallet_object_id);
            try {
              if (hasCard) await options.revoke(row);
              ready.push(row.id);
            } catch (err) {
              result.postponed++;
              console.error(`[data-retention] could not turn off the card of customer ${row.id}`, err);
            }
          }),
        );
      }
      if (ready.length === 0) continue;
      const { data, error } = await remove(ready);
      if (error) throw error;
      for (const row of data ?? []) {
        erased++;
        perShop.set(row.business_id, (perShop.get(row.business_id) ?? 0) + 1);
      }
    }
    for (const [businessId, count] of perShop) options.onErased?.(businessId, count);
    return erased;
  }
}
