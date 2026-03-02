-- CoffeePing Security Enhancements V2
-- Migration: 20260302000000_security_enhancements_v2.sql

-- ===========================================
-- ENCRYPTION KEY VERSIONING
-- ===========================================

-- Track which encryption key version was used for each user's tokens
-- Enables future key rotation without breaking existing encrypted tokens
ALTER TABLE users
ADD COLUMN IF NOT EXISTS encryption_key_version INTEGER DEFAULT 1;

-- ===========================================
-- ATOMIC RATE LIMITING FUNCTION
-- ===========================================

-- Atomically increment a rate limit counter using upsert.
-- Returns the new count for the current window.
CREATE OR REPLACE FUNCTION increment_rate_limit(
  p_user_id UUID,
  p_action_type TEXT,
  p_window_start TIMESTAMPTZ
)
RETURNS INTEGER AS $$
DECLARE
  new_count INTEGER;
BEGIN
  INSERT INTO rate_limits (user_id, action_type, window_start, count)
  VALUES (p_user_id, p_action_type, p_window_start, 1)
  ON CONFLICT (user_id, action_type, window_start)
  DO UPDATE SET count = rate_limits.count + 1
  RETURNING count INTO new_count;

  RETURN new_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
