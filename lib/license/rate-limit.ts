type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

export function allowLicenseAttempt(
  key: string,
  now = Date.now(),
  limit = 30,
  windowMs = 60_000,
): boolean {
  const current = buckets.get(key);
  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (current.count >= limit) return false;
  current.count += 1;
  return true;
}

export function resetLicenseRateLimit(): void {
  buckets.clear();
}
