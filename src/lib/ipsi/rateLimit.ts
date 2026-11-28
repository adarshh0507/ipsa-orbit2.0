// A small in-memory rate limit so one visitor cannot run up the AI bill. Each server instance keeps
// its own counts, so this is a safety net, not a hard guarantee on a serverless host.

const hits = new Map<string, number[]>();
let lastSweep = 0;

export interface LimitResult {
  ok: boolean;
  retryAfterSec: number;
}

export function checkRateLimit(key: string, limit: number, windowMs: number, now: number = Date.now()): LimitResult {
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) {
    hits.set(key, recent);
    return { ok: false, retryAfterSec: Math.max(1, Math.ceil((windowMs - (now - recent[0])) / 1000)) };
  }
  recent.push(now);
  hits.set(key, recent);

  // Forget visitors who have been quiet, so the map does not grow forever.
  if (now - lastSweep > 5 * 60_000) {
    lastSweep = now;
    hits.forEach((times, k) => {
      if (!times.some((t) => now - t < 60 * 60_000)) hits.delete(k);
    });
  }
  return { ok: true, retryAfterSec: 0 };
}

export function clientKey(req: Request): string {
  const forwarded = req.headers.get('x-forwarded-for');
  const ip = forwarded?.split(',')[0]?.trim() || req.headers.get('x-real-ip') || 'unknown';
  return ip.slice(0, 64);
}
