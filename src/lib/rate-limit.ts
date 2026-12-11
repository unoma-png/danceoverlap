/**
 * Small in-memory sliding-window rate limiter. Best effort only: state is per
 * server instance, so on serverless it limits bursts, not a determined attacker.
 * Supabase Auth applies its own per-email and per-IP limits on top for magic links.
 */
const buckets = new Map<string, number[]>();

export function rateLimit(key: string, limit: number, windowMs: number, now = Date.now()): boolean {
  const recent = (buckets.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) {
    buckets.set(key, recent);
    return false;
  }
  recent.push(now);
  buckets.set(key, recent);
  if (buckets.size > 5000) {
    for (const [k, v] of buckets) if (v.every((t) => now - t >= windowMs)) buckets.delete(k);
  }
  return true;
}

export function resetRateLimits() {
  buckets.clear();
}
