interface RateLimitEntry {
  timestamps: number[];
}

const store = new Map<string, RateLimitEntry>();
const MAX_IDENTIFIERS = 10_000;

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export function checkRateLimit(
  identifier: string,
  maxRequests = Number(process.env.RATE_LIMIT_MAX_REQUESTS || 120),
  windowMs = Number(process.env.RATE_LIMIT_WINDOW_MS || 60000)
): RateLimitResult {
  if (!Number.isSafeInteger(maxRequests) || maxRequests < 1 || maxRequests > 100_000) {
    maxRequests = 120;
  }
  if (!Number.isSafeInteger(windowMs) || windowMs < 1 || windowMs > 86_400_000) {
    windowMs = 60_000;
  }
  const now = Date.now();
  const windowStart = now - windowMs;
  const entry = store.get(identifier) ?? { timestamps: [] };
  entry.timestamps = entry.timestamps.filter((ts) => ts > windowStart);

  // Bound process memory when identifiers are attacker controlled. Expired keys
  // are opportunistically removed; deployments with multiple instances should
  // still use a shared rate-limit store.
  if (store.size >= MAX_IDENTIFIERS && !store.has(identifier)) {
    for (const [key, value] of store) {
      if (value.timestamps.every((timestamp) => timestamp <= windowStart)) store.delete(key);
      if (store.size < MAX_IDENTIFIERS) break;
    }
    if (store.size >= MAX_IDENTIFIERS) {
      const oldestKey = store.keys().next().value as string | undefined;
      if (oldestKey) store.delete(oldestKey);
    }
  }

  if (entry.timestamps.length >= maxRequests) {
    const oldest = entry.timestamps[0] ?? now;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldest + windowMs - now) / 1000)
    );
    store.set(identifier, entry);
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
    };
  }

  entry.timestamps.push(now);
  store.set(identifier, entry);
  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - entry.timestamps.length),
    retryAfterSeconds: 0,
  };
}

export function resetRateLimitStore(): void {
  store.clear();
}
