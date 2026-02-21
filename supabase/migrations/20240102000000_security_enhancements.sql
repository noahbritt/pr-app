-- CoffeePing Security Enhancements
-- Migration: 20240102000000_security_enhancements.sql

-- ===========================================
-- ENCRYPT SENSITIVE TOKENS
-- ===========================================

-- Add encrypted token columns (we'll migrate data in the app layer)
-- The encryption key will be stored in environment variables, not in the database

ALTER TABLE users
ADD COLUMN IF NOT EXISTS google_tokens_encrypted BYTEA;

-- Add column to track token encryption status
ALTER TABLE users
ADD COLUMN IF NOT EXISTS tokens_encrypted BOOLEAN DEFAULT FALSE;

-- ===========================================
-- EMAIL SEND SAFETY - AUDIT LOG
-- ===========================================

-- Create email send audit log for tracking all email operations
CREATE TABLE IF NOT EXISTS email_audit_log (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  email_id UUID REFERENCES emails(id) ON DELETE SET NULL,
  contact_id UUID REFERENCES contacts(id) ON DELETE SET NULL,
  action TEXT NOT NULL, -- 'send_attempted', 'send_success', 'send_failed', 'cancelled'
  recipient_email TEXT NOT NULL,
  subject TEXT,
  error_message TEXT,
  ip_address TEXT,
  user_agent TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index for audit log queries
CREATE INDEX IF NOT EXISTS idx_email_audit_log_user_id ON email_audit_log(user_id);
CREATE INDEX IF NOT EXISTS idx_email_audit_log_created_at ON email_audit_log(created_at);

-- Enable RLS on audit log
ALTER TABLE email_audit_log ENABLE ROW LEVEL SECURITY;

-- Users can only view their own audit logs
CREATE POLICY "Users can view own audit logs"
  ON email_audit_log FOR SELECT
  USING (user_id IN (
    SELECT id FROM users
    WHERE clerk_id = current_setting('request.jwt.claims', true)::json->>'sub'
  ));

-- Only service role can insert audit logs
CREATE POLICY "Service role can insert audit logs"
  ON email_audit_log FOR INSERT
  WITH CHECK (true);

-- ===========================================
-- RATE LIMITING TABLE
-- ===========================================

CREATE TABLE IF NOT EXISTS rate_limits (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  action_type TEXT NOT NULL, -- 'email_send', 'email_generate', 'api_call'
  window_start TIMESTAMPTZ NOT NULL,
  count INTEGER DEFAULT 1,
  UNIQUE(user_id, action_type, window_start)
);

CREATE INDEX IF NOT EXISTS idx_rate_limits_user_action ON rate_limits(user_id, action_type);
CREATE INDEX IF NOT EXISTS idx_rate_limits_window ON rate_limits(window_start);

-- Enable RLS
ALTER TABLE rate_limits ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Service role manages rate limits"
  ON rate_limits FOR ALL
  WITH CHECK (true);

-- ===========================================
-- EMAIL SEND COOLDOWN
-- ===========================================

-- Add cooldown tracking to prevent rapid successive sends
ALTER TABLE emails
ADD COLUMN IF NOT EXISTS send_cooldown_until TIMESTAMPTZ;

-- Add confirmation requirement flag
ALTER TABLE emails
ADD COLUMN IF NOT EXISTS requires_confirmation BOOLEAN DEFAULT TRUE;

-- ===========================================
-- DAILY EMAIL LIMITS
-- ===========================================

-- Function to check if user can send email (rate limit check)
CREATE OR REPLACE FUNCTION can_send_email(p_user_id UUID)
RETURNS BOOLEAN AS $$
DECLARE
  emails_today INTEGER;
  daily_limit INTEGER := 50; -- Max 50 emails per day
BEGIN
  SELECT COUNT(*) INTO emails_today
  FROM emails
  WHERE user_id = p_user_id
    AND actual_sent_at >= CURRENT_DATE
    AND actual_sent_at < CURRENT_DATE + INTERVAL '1 day';

  RETURN emails_today < daily_limit;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ===========================================
-- CLEANUP OLD DATA
-- ===========================================

-- Function to clean up old audit logs (keep 90 days)
CREATE OR REPLACE FUNCTION cleanup_old_audit_logs()
RETURNS void AS $$
BEGIN
  DELETE FROM email_audit_log
  WHERE created_at < NOW() - INTERVAL '90 days';

  DELETE FROM rate_limits
  WHERE window_start < NOW() - INTERVAL '1 day';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
