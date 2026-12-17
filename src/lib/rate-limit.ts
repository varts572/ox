export interface RateLimitConfig {
  limit: number;
  windowMs: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
  backend: 'redis' | 'memory';
}

const buckets = new Map<string, number[]>();
let lastPruneAt = Date.now();
const PRUNE_INTERVAL_MS = 60_000;

function pruneExpired(now: number, maxWindowMs: number): void {
  if (now - lastPruneAt < PRUNE_INTERVAL_MS) return;
  lastPruneAt = now;

  for (const [key, timestamps] of buckets.entries()) {
    const active = timestamps.filter((ts) => now - ts < maxWindowMs);
    if (active.length === 0) {
      buckets.delete(key);
    } else {
      buckets.set(key, active);
    }
  }
}

export function checkRateLimitInMemory(
  key: string,
  config: RateLimitConfig,
): RateLimitResult {
  const now = Date.now();
  pruneExpired(now, Math.max(config.windowMs, PRUNE_INTERVAL_MS));

  const windowStart = now - config.windowMs;
  const existing = buckets.get(key) ?? [];
  const active = existing.filter((ts) => ts > windowStart);

  if (active.length >= config.limit) {
    buckets.set(key, active);
    const oldest = active[0] ?? now;
    return {
      allowed: false,
      remaining: 0,
      resetAt: oldest + config.windowMs,
      backend: 'memory',
    };
  }

  active.push(now);
  buckets.set(key, active);

  return {
    allowed: true,
    remaining: Math.max(0, config.limit - active.length),
    resetAt: now + config.windowMs,
    backend: 'memory',
  };
}

function getUpstashConfig(): { url: string; token: string } | null {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim() ?? '';
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim() ?? '';
  if (!url.startsWith('https://') || token.length < 10) {
    return null;
  }
  return { url: url.replace(/\/$/, ''), token };
}

async function checkRateLimitUpstash(
  key: string,
  config: RateLimitConfig,
  redis: { url: string; token: string },
): Promise<RateLimitResult> {
  const now = Date.now();
  const windowBucket = Math.floor(now / config.windowMs);
  const resetAt = (windowBucket + 1) * config.windowMs;
  const ttlSeconds = Math.max(1, Math.ceil(config.windowMs / 1000) + 5);
  const redisKey = `oxnb:rl:${key}:${windowBucket}`;

  const response = await fetch(`${redis.url}/pipeline`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${redis.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify([
      ['INCR', redisKey],
      ['EXPIRE', redisKey, ttlSeconds],
    ]),
    signal: AbortSignal.timeout(2500),
    cache: 'no-store',
  });

  if (!response.ok) {
    throw new Error(`Upstash Redis HTTP ${response.status}`);
  }

  const results = (await response.json()) as Array<{
    result?: unknown;
    error?: string;
  }>;
  const incrValue = Number(results?.[0]?.result);
  if (!Number.isFinite(incrValue)) {
    throw new Error('Upstash Redis mengembalikan nilai counter tidak valid.');
  }

  return {
    allowed: incrValue <= config.limit,
    remaining: Math.max(0, config.limit - incrValue),
    resetAt,
    backend: 'redis',
  };
}

export async function checkRateLimit(
  key: string,
  config: RateLimitConfig,
): Promise<RateLimitResult> {
  const upstash = getUpstashConfig();
  if (upstash) {
    try {
      return await checkRateLimitUpstash(key, config, upstash);
    } catch (error) {
      console.error(
        '[rate-limit] Gagal menghubungi Upstash Redis, beralih ke fallback in-memory:',
        error instanceof Error ? error.message : String(error),
      );
    }
  }

  return checkRateLimitInMemory(key, config);
}

export function clearInMemoryRateLimitBuckets(): void {
  buckets.clear();
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get('x-real-ip')?.trim();
  return realIp || 'unknown';
}
