import Redis from "ioredis";
import { env } from "@/lib/env";

let redis: Redis | null = null;
function getRedis(): Redis | null {
  if (!env.REDIS_URL) return null;
  if (!redis) redis = new Redis(env.REDIS_URL);
  return redis;
}

/**
 * In-memory fallback ONLY for local development without Redis
 * configured. This does not work correctly across multiple serverless
 * instances — production must set REDIS_URL, or every rate limit here
 * is effectively per-instance and unreliable.
 */
const memoryStore = new Map<string, { count: number; resetAt: number }>();

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
}

/** How many attempts are already counted in the current window, without counting a new one. */
export async function peekRateCount(key: string): Promise<number> {
  const client = getRedis();
  if (!client) {
    const entry = memoryStore.get(key);
    return entry && entry.resetAt >= Date.now() ? entry.count : 0;
  }
  return Number((await client.get(`ratelimit:${key}`)) ?? 0);
}

/**
 * Fixed-window counter. Good enough for login throttling and coarse API
 * limits; swap for a sliding-window/token-bucket Lua script if you need
 * tighter guarantees at higher volume.
 */
export async function checkRateLimit(
  key: string,
  limit: number,
  windowSeconds: number
): Promise<RateLimitResult> {
  const client = getRedis();

  if (!client) {
    const now = Date.now();
    const entry = memoryStore.get(key);
    if (!entry || entry.resetAt < now) {
      memoryStore.set(key, { count: 1, resetAt: now + windowSeconds * 1000 });
      return { allowed: true, remaining: limit - 1, resetAt: now + windowSeconds * 1000 };
    }
    entry.count += 1;
    const allowed = entry.count <= limit;
    return { allowed, remaining: Math.max(0, limit - entry.count), resetAt: entry.resetAt };
  }

  const redisKey = `ratelimit:${key}`;
  const count = await client.incr(redisKey);
  if (count === 1) {
    await client.expire(redisKey, windowSeconds);
  }
  const ttl = await client.ttl(redisKey);
  const resetAt = Date.now() + Math.max(ttl, 0) * 1000;

  return { allowed: count <= limit, remaining: Math.max(0, limit - count), resetAt };
}
