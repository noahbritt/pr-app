-- CoffeePing Interactions/Meetings Tracking
-- Migration: 20240103000000_interactions.sql

-- ===========================================
-- INTERACTION TYPE ENUM
-- ===========================================

CREATE TYPE interaction_type AS ENUM (
  'call',
  'coffee_chat',
  'video_call',
  'in_person',
  'email_reply',
  'linkedin_message',
  'other'
);

-- ===========================================
-- INTERACTIONS TABLE
-- ===========================================

CREATE TABLE IF NOT EXISTS interactions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  contact_id UUID NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
  interaction_type interaction_type NOT NULL,
  interaction_date TIMESTAMPTZ NOT NULL,
  duration_minutes INTEGER, -- Optional: how long the call/meeting was
  summary TEXT, -- Brief summary of what was discussed
  notes TEXT, -- Detailed notes
  follow_up_items TEXT[], -- Action items or follow-ups from the meeting
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_interactions_user_id ON interactions(user_id);
CREATE INDEX IF NOT EXISTS idx_interactions_contact_id ON interactions(contact_id);
CREATE INDEX IF NOT EXISTS idx_interactions_date ON interactions(interaction_date);

-- Updated at trigger
CREATE TRIGGER update_interactions_updated_at
  BEFORE UPDATE ON interactions
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- ===========================================
-- ROW LEVEL SECURITY
-- ===========================================

ALTER TABLE interactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own interactions"
  ON interactions FOR SELECT
  USING (user_id IN (
    SELECT id FROM users
    WHERE clerk_id = current_setting('request.jwt.claims', true)::json->>'sub'
  ));

CREATE POLICY "Users can insert own interactions"
  ON interactions FOR INSERT
  WITH CHECK (user_id IN (
    SELECT id FROM users
    WHERE clerk_id = current_setting('request.jwt.claims', true)::json->>'sub'
  ));

CREATE POLICY "Users can update own interactions"
  ON interactions FOR UPDATE
  USING (user_id IN (
    SELECT id FROM users
    WHERE clerk_id = current_setting('request.jwt.claims', true)::json->>'sub'
  ));

CREATE POLICY "Users can delete own interactions"
  ON interactions FOR DELETE
  USING (user_id IN (
    SELECT id FROM users
    WHERE clerk_id = current_setting('request.jwt.claims', true)::json->>'sub'
  ));

-- ===========================================
-- ADD STATUS NOTES TO CONTACTS
-- ===========================================

-- Add column for status change notes
ALTER TABLE contacts
ADD COLUMN IF NOT EXISTS status_notes TEXT;

-- Add column to track when status was last changed
ALTER TABLE contacts
ADD COLUMN IF NOT EXISTS status_changed_at TIMESTAMPTZ;
