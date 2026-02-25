type RateLimitValue = {
  count: number;
  expiresAt: number;
};

const store = new Map<string, RateLimitValue>();

export function applyRateLimit(
  key: string,
  limit: number,
  windowMs: number,
): { allowed: boolean; remaining: number; resetAt: number } {
  const now = Date.now();
  const item = store.get(key);

  if (!item || now > item.expiresAt) {
    const expiresAt = now + windowMs;
    store.set(key, { count: 1, expiresAt });
    return {
      allowed: true,
      remaining: limit - 1,
      resetAt: expiresAt,
    };
  }

  item.count += 1;
  store.set(key, item);

  return {
    allowed: item.count <= limit,
    remaining: Math.max(limit - item.count, 0),
    resetAt: item.expiresAt,
  };
}
