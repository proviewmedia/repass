// A small, best effort rate limit for the public forms (join, check in by
// phone, email my card, forgot password). Anyone can reach those without an
// account, and each one either sends an email or looks a customer up by phone,
// so without a limit a script could flood a shop's customers' inboxes or try
// phone numbers one after another.
//
// Counts live in memory, so each server instance keeps its own. That stops a
// burst from one visitor but is not a hard global limit. For that, move the
// counts to a shared store (for example Upstash Redis or a Supabase table) and
// keep this same function signature.

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();
const MAX_KEYS = 10_000;

export type RateLimitResult = { ok: boolean; retryAfterMs: number };

export function rateLimit(key: string, limit: number, windowMs: number, now = Date.now()): RateLimitResult {
  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    if (buckets.size >= MAX_KEYS) prune(now);
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, retryAfterMs: 0 };
  }
  if (existing.count >= limit) {
    return { ok: false, retryAfterMs: existing.resetAt - now };
  }
  existing.count += 1;
  return { ok: true, retryAfterMs: 0 };
}

function prune(now: number) {
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
  // Still full after dropping expired entries: start over rather than grow
  // without bound. Worst case a visitor gets a fresh allowance early.
  if (buckets.size >= MAX_KEYS) buckets.clear();
}

/**
 * The same limit kept in the database (hit_rate_limit), so every server
 * instance shares one count. Falls back to the in-memory limit if the
 * database can't be reached, so a database hiccup never locks people out.
 */
export async function rateLimitShared(key: string, limit: number, windowMs: number): Promise<RateLimitResult> {
  const local = rateLimit(key, limit, windowMs);
  if (!local.ok) return local;
  try {
    const { createAdminClient } = await import("@/lib/supabase/admin");
    const { data, error } = await createAdminClient().rpc("hit_rate_limit", {
      p_key: key,
      p_limit: limit,
      p_window_seconds: Math.ceil(windowMs / 1000),
    });
    if (error) return local;
    return data === false ? { ok: false, retryAfterMs: windowMs } : local;
  } catch {
    return local;
  }
}

/** The visitor's address as Vercel reports it, for keying the limit. */
export function clientIp(headerList: { get(name: string): string | null }): string {
  // Vercel sets x-real-ip itself. x-forwarded-for can carry extra addresses a
  // visitor added, so it is only the fallback.
  const real = headerList.get("x-real-ip")?.trim();
  if (real) return real;
  const forwarded = headerList.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim() || "unknown";
  return "unknown";
}

/** For tests only. */
export function resetRateLimits() {
  buckets.clear();
}
