/** Best-effort per-process rate limit (30 / minute). Fine for a small team; harden later if needed. */
const hits = new Map<string, number[]>();

export function allowRate(key: string, limit = 30, windowMs = 60_000): boolean {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) {
    hits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.set(key, recent);
  return true;
}
