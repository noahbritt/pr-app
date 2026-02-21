-- CoffeePing Initial Schema
-- Migration: 20240101000000_initial_schema.sql

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Enable pgcrypto for encryption
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ===========================================
-- ENUM TYPES
-- ===========================================

CREATE TYPE contact_status AS ENUM (
  'not_contacted',
  'emailed',
  'follow_up_sent',
  'replied',
  'meeting_scheduled',
  'passed'
);

CREATE TYPE context_flag_type AS ENUM (
  'same_school',
  'same_hometown',
  'mutual_connection',
  'firm_news',
  'shared_interest',
  'previous_interaction',
  'custom'
);

CREATE TYPE sequence_status AS ENUM (
  'active',
  'paused',
  'completed',
  'cancelled'
);

CREATE TYPE email_status AS ENUM (
  'generating',
  'draft',
  'approved',
  'sent',
  'reply_detected'
);

-- ===========================================
-- TABLES
-- ===========================================

-- Users table
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  clerk_id TEXT UNIQUE NOT NULL,
  email TEXT NOT NULL,
  full_name TEXT,
  google_access_token TEXT,
  google_refresh_token TEXT,
  preferences JSONB DEFAULT '{
    "default_follow_up_delay": 5,
    "max_follow_ups": 2,
    "school": "",
    "graduation_year": "",
    "major": "",
    "background_summary": "",
    "email_signature": ""
  }'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Contacts table
CREATE TABLE contacts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  email TEXT NOT NULL,
  firm TEXT NOT NULL,
  title TEXT NOT NULL,
  group_name TEXT,
  school TEXT,
  linkedin_url TEXT,
  tags TEXT[] DEFAULT '{}',
  notes TEXT,
  status contact_status DEFAULT 'not_contacted',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Context flags table
CREATE TABLE context_flags (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  contact_id UUID NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
  flag_type context_flag_type NOT NULL,
  flag_value TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Sequences table
CREATE TABLE sequences (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  contact_id UUID NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
  status sequence_status DEFAULT 'active',
  follow_up_delay_days INTEGER DEFAULT 5,
  max_follow_ups INTEGER DEFAULT 2,
  current_step INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Emails table
CREATE TABLE emails (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  sequence_id UUID NOT NULL REFERENCES sequences(id) ON DELETE CASCADE,
  contact_id UUID NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  step_number INTEGER NOT NULL DEFAULT 0,
  subject TEXT NOT NULL,
  body_draft TEXT NOT NULL,
  body_final TEXT,
  status email_status DEFAULT 'draft',
  scheduled_send_at TIMESTAMPTZ,
  actual_sent_at TIMESTAMPTZ,
  gmail_message_id TEXT,
  gmail_thread_id TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ===========================================
-- INDEXES
-- ===========================================

CREATE INDEX idx_contacts_user_id ON contacts(user_id);
CREATE INDEX idx_contacts_status ON contacts(status);
CREATE INDEX idx_contacts_firm ON contacts(firm);
CREATE INDEX idx_context_flags_contact_id ON context_flags(contact_id);
CREATE INDEX idx_sequences_user_id ON sequences(user_id);
CREATE INDEX idx_sequences_contact_id ON sequences(contact_id);
CREATE INDEX idx_sequences_status ON sequences(status);
CREATE INDEX idx_emails_user_id ON emails(user_id);
CREATE INDEX idx_emails_sequence_id ON emails(sequence_id);
CREATE INDEX idx_emails_contact_id ON emails(contact_id);
CREATE INDEX idx_emails_status ON emails(status);
CREATE INDEX idx_emails_scheduled_send_at ON emails(scheduled_send_at);
CREATE INDEX idx_users_clerk_id ON users(clerk_id);

-- ===========================================
-- UPDATED_AT TRIGGER
-- ===========================================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_users_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_contacts_updated_at
  BEFORE UPDATE ON contacts
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_sequences_updated_at
  BEFORE UPDATE ON sequences
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_emails_updated_at
  BEFORE UPDATE ON emails
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- ===========================================
-- ROW LEVEL SECURITY
-- ===========================================

ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE context_flags ENABLE ROW LEVEL SECURITY;
ALTER TABLE sequences ENABLE ROW LEVEL SECURITY;
ALTER TABLE emails ENABLE ROW LEVEL SECURITY;

-- Users policies: users can only access their own record
CREATE POLICY "Users can view own data"
  ON users FOR SELECT
  USING (id = auth.uid() OR clerk_id = current_setting('request.jwt.claims', true)::json->>'sub');

CREATE POLICY "Users can update own data"
  ON users FOR UPDATE
  USING (id = auth.uid() OR clerk_id = current_setting('request.jwt.claims', true)::json->>'sub');

-- For service role to create users
CREATE POLICY "Service role can insert users"
  ON users FOR INSERT
  WITH CHECK (true);

-- Contacts policies
CREATE POLICY "Users can view own contacts"
  ON contacts FOR SELECT
  USING (user_id IN (
    SELECT id FROM users
    WHERE clerk_id = current_setting('request.jwt.claims', true)::json->>'sub'
  ));

CREATE POLICY "Users can insert own contacts"
  ON contacts FOR INSERT
  WITH CHECK (user_id IN (
    SELECT id FROM users
    WHERE clerk_id = current_setting('request.jwt.claims', true)::json->>'sub'
  ));

CREATE POLICY "Users can update own contacts"
  ON contacts FOR UPDATE
  USING (user_id IN (
    SELECT id FROM users
    WHERE clerk_id = current_setting('request.jwt.claims', true)::json->>'sub'
  ));

CREATE POLICY "Users can delete own contacts"
  ON contacts FOR DELETE
  USING (user_id IN (
    SELECT id FROM users
    WHERE clerk_id = current_setting('request.jwt.claims', true)::json->>'sub'
  ));

-- Context flags policies (inherit from contact ownership)
CREATE POLICY "Users can view own context flags"
  ON context_flags FOR SELECT
  USING (contact_id IN (
    SELECT c.id FROM contacts c
    JOIN users u ON c.user_id = u.id
    WHERE u.clerk_id = current_setting('request.jwt.claims', true)::json->>'sub'
  ));

CREATE POLICY "Users can insert own context flags"
  ON context_flags FOR INSERT
  WITH CHECK (contact_id IN (
    SELECT c.id FROM contacts c
    JOIN users u ON c.user_id = u.id
    WHERE u.clerk_id = current_setting('request.jwt.claims', true)::json->>'sub'
  ));

CREATE POLICY "Users can delete own context flags"
  ON context_flags FOR DELETE
  USING (contact_id IN (
    SELECT c.id FROM contacts c
    JOIN users u ON c.user_id = u.id
    WHERE u.clerk_id = current_setting('request.jwt.claims', true)::json->>'sub'
  ));

-- Sequences policies
CREATE POLICY "Users can view own sequences"
  ON sequences FOR SELECT
  USING (user_id IN (
    SELECT id FROM users
    WHERE clerk_id = current_setting('request.jwt.claims', true)::json->>'sub'
  ));

CREATE POLICY "Users can insert own sequences"
  ON sequences FOR INSERT
  WITH CHECK (user_id IN (
    SELECT id FROM users
    WHERE clerk_id = current_setting('request.jwt.claims', true)::json->>'sub'
  ));

CREATE POLICY "Users can update own sequences"
  ON sequences FOR UPDATE
  USING (user_id IN (
    SELECT id FROM users
    WHERE clerk_id = current_setting('request.jwt.claims', true)::json->>'sub'
  ));

CREATE POLICY "Users can delete own sequences"
  ON sequences FOR DELETE
  USING (user_id IN (
    SELECT id FROM users
    WHERE clerk_id = current_setting('request.jwt.claims', true)::json->>'sub'
  ));

-- Emails policies
CREATE POLICY "Users can view own emails"
  ON emails FOR SELECT
  USING (user_id IN (
    SELECT id FROM users
    WHERE clerk_id = current_setting('request.jwt.claims', true)::json->>'sub'
  ));

CREATE POLICY "Users can insert own emails"
  ON emails FOR INSERT
  WITH CHECK (user_id IN (
    SELECT id FROM users
    WHERE clerk_id = current_setting('request.jwt.claims', true)::json->>'sub'
  ));

CREATE POLICY "Users can update own emails"
  ON emails FOR UPDATE
  USING (user_id IN (
    SELECT id FROM users
    WHERE clerk_id = current_setting('request.jwt.claims', true)::json->>'sub'
  ));

CREATE POLICY "Users can delete own emails"
  ON emails FOR DELETE
  USING (user_id IN (
    SELECT id FROM users
    WHERE clerk_id = current_setting('request.jwt.claims', true)::json->>'sub'
  ));

-- ===========================================
-- HELPER FUNCTIONS
-- ===========================================

-- Function to get pipeline stats for a user
CREATE OR REPLACE FUNCTION get_pipeline_stats(p_user_id UUID)
RETURNS TABLE (
  total_contacts BIGINT,
  not_contacted BIGINT,
  emailed BIGINT,
  follow_up_sent BIGINT,
  replied BIGINT,
  meeting_scheduled BIGINT,
  passed BIGINT,
  emails_sent_this_week BIGINT,
  response_rate NUMERIC
) AS $$
DECLARE
  total BIGINT;
  responses BIGINT;
BEGIN
  SELECT COUNT(*) INTO total FROM contacts WHERE user_id = p_user_id;
  SELECT COUNT(*) INTO responses FROM contacts WHERE user_id = p_user_id AND status IN ('replied', 'meeting_scheduled');

  RETURN QUERY
  SELECT
    (SELECT COUNT(*) FROM contacts WHERE user_id = p_user_id)::BIGINT as total_contacts,
    (SELECT COUNT(*) FROM contacts WHERE user_id = p_user_id AND status = 'not_contacted')::BIGINT as not_contacted,
    (SELECT COUNT(*) FROM contacts WHERE user_id = p_user_id AND status = 'emailed')::BIGINT as emailed,
    (SELECT COUNT(*) FROM contacts WHERE user_id = p_user_id AND status = 'follow_up_sent')::BIGINT as follow_up_sent,
    (SELECT COUNT(*) FROM contacts WHERE user_id = p_user_id AND status = 'replied')::BIGINT as replied,
    (SELECT COUNT(*) FROM contacts WHERE user_id = p_user_id AND status = 'meeting_scheduled')::BIGINT as meeting_scheduled,
    (SELECT COUNT(*) FROM contacts WHERE user_id = p_user_id AND status = 'passed')::BIGINT as passed,
    (SELECT COUNT(*) FROM emails WHERE user_id = p_user_id AND actual_sent_at >= NOW() - INTERVAL '7 days')::BIGINT as emails_sent_this_week,
    CASE WHEN total > 0 THEN (responses::NUMERIC / total * 100) ELSE 0 END as response_rate;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
