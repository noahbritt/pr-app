import { supabaseAdmin } from "@/lib/supabase/server";

interface RateLimitConfig {
  actionType: string;
  maxRequests: number;
  windowMs: number;
}

interface RateLimitResult {
  allowed: boolean;
  current: number;
  limit: number;
  retryAfterMs?: number;
  reason?: "limit_exceeded" | "backend_error";
}

/** Pre-defined rate limit configurations. */
export const RATE_LIMITS = {
  EMAIL_GENERATE_BURST: {
    actionType: "email_generate_burst",
    maxRequests: 20,
    windowMs: 60 * 1000, // 1 minute
  },
  EMAIL_SEND_DAILY: {
    actionType: "email_send_daily",
    maxRequests: 100,
    windowMs: 24 * 60 * 60 * 1000, // 1 day
  },
  EMAIL_SEND_HOURLY: {
    actionType: "email_send_hourly",
    maxRequests: 20,
    windowMs: 60 * 60 * 1000, // 1 hour
  },
} satisfies Record<string, RateLimitConfig>;

/**
 * Check and increment a persistent rate limit using Postgres.
 * Uses the `increment_rate_limit()` RPC function for atomic upsert.
 */
export async function checkRateLimit(
  userId: string,
  config: RateLimitConfig
): Promise<RateLimitResult> {
  const now = Date.now();
  // Align window start to a fixed boundary so concurrent requests share the same row
  const windowStart = new Date(now - (now % config.windowMs)).toISOString();

  const { data, error } = await supabaseAdmin.rpc("increment_rate_limit", {
    p_user_id: userId,
    p_action_type: config.actionType,
    p_window_start: windowStart,
  });

  if (error) {
    // Fail closed for safety. If limiter backend is unavailable,
    // we should not continue high-risk operations like email send.
    console.error("Rate limit check failed:", error);
    return {
      allowed: false,
      current: 0,
      limit: config.maxRequests,
      retryAfterMs: 60_000,
      reason: "backend_error",
    };
  }

  const currentCount = data as number;

  if (currentCount > config.maxRequests) {
    const retryAfterMs = config.windowMs - (now % config.windowMs);
    return {
      allowed: false,
      current: currentCount,
      limit: config.maxRequests,
      retryAfterMs,
      reason: "limit_exceeded",
    };
  }

  return { allowed: true, current: currentCount, limit: config.maxRequests };
}
