-- CoffeePing Future-Proofing Migration
-- Migration: 20240104000000_future_proofing.sql
-- Purpose: Add infrastructure for email response learning and firm email patterns

-- ===========================================
-- EMAIL RESPONSE LEARNING
-- ===========================================
-- These columns will help us analyze which emails get responses
-- and train the AI to write more effective emails

-- Track whether this specific email received a response
ALTER TABLE emails ADD COLUMN IF NOT EXISTS response_received BOOLEAN DEFAULT FALSE;

-- When did they respond to this email?
ALTER TABLE emails ADD COLUMN IF NOT EXISTS response_received_at TIMESTAMPTZ;

-- Word count for analysis (shorter vs longer emails)
ALTER TABLE emails ADD COLUMN IF NOT EXISTS word_count INTEGER;

-- Snapshot of context flags used when generating this email
-- Stored as array so we know exactly what personalization was used
ALTER TABLE emails ADD COLUMN IF NOT EXISTS context_flags_used TEXT[];

-- AI generation metadata for analysis
-- Stores: tone, approach, personalization_elements, model_used, etc.
ALTER TABLE emails ADD COLUMN IF NOT EXISTS generation_metadata JSONB DEFAULT '{}'::jsonb;

-- Index for querying emails that got responses
CREATE INDEX IF NOT EXISTS idx_emails_response_received ON emails(response_received) WHERE response_received = TRUE;

-- ===========================================
-- FIRM EMAIL PATTERNS
-- ===========================================
-- Internal database of email address patterns by firm
-- Helps users construct correct email addresses

CREATE TABLE IF NOT EXISTS firm_email_patterns (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

  -- Firm identification
  firm_name TEXT NOT NULL,
  firm_aliases TEXT[] DEFAULT '{}', -- ["JPMorgan", "JP Morgan", "JPM", "J.P. Morgan"]

  -- Email pattern info
  domain TEXT NOT NULL, -- "jpmorgan.com"
  pattern TEXT NOT NULL, -- "first.last" | "flast" | "firstl" | "first_last" | "lasf"
  example_format TEXT, -- "john.smith@jpmorgan.com"

  -- Confidence tracking
  confidence_score INTEGER DEFAULT 1, -- Increases as more users confirm
  verified_count INTEGER DEFAULT 0, -- How many confirmed emails match this pattern
  last_verified_at TIMESTAMPTZ,

  -- Metadata
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),

  -- Each firm+domain combo should be unique
  UNIQUE(firm_name, domain)
);

-- Index for fast lookups by firm name
CREATE INDEX IF NOT EXISTS idx_firm_patterns_firm_name ON firm_email_patterns(firm_name);
CREATE INDEX IF NOT EXISTS idx_firm_patterns_domain ON firm_email_patterns(domain);

-- Index for searching aliases (GIN index for array contains)
CREATE INDEX IF NOT EXISTS idx_firm_patterns_aliases ON firm_email_patterns USING GIN(firm_aliases);

-- Trigger for updated_at
CREATE TRIGGER update_firm_email_patterns_updated_at
  BEFORE UPDATE ON firm_email_patterns
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- ===========================================
-- HELPER FUNCTIONS
-- ===========================================

-- Function to extract email pattern from an email address
-- Returns: "first.last", "flast", "firstl", "first_last", etc.
CREATE OR REPLACE FUNCTION extract_email_pattern(
  email_address TEXT,
  first_name TEXT,
  last_name TEXT
) RETURNS TEXT AS $$
DECLARE
  local_part TEXT;
  first_lower TEXT;
  last_lower TEXT;
  first_initial TEXT;
  last_initial TEXT;
BEGIN
  -- Get the part before @
  local_part := LOWER(SPLIT_PART(email_address, '@', 1));
  first_lower := LOWER(first_name);
  last_lower := LOWER(last_name);
  first_initial := LOWER(SUBSTRING(first_name, 1, 1));
  last_initial := LOWER(SUBSTRING(last_name, 1, 1));

  -- Check various patterns
  IF local_part = first_lower || '.' || last_lower THEN
    RETURN 'first.last';
  ELSIF local_part = first_lower || '_' || last_lower THEN
    RETURN 'first_last';
  ELSIF local_part = first_lower || last_lower THEN
    RETURN 'firstlast';
  ELSIF local_part = last_lower || '.' || first_lower THEN
    RETURN 'last.first';
  ELSIF local_part = last_lower || '_' || first_lower THEN
    RETURN 'last_first';
  ELSIF local_part = last_lower || first_lower THEN
    RETURN 'lastfirst';
  ELSIF local_part = first_initial || last_lower THEN
    RETURN 'flast';
  ELSIF local_part = first_lower || last_initial THEN
    RETURN 'firstl';
  ELSIF local_part = last_initial || first_lower THEN
    RETURN 'lfirst';
  ELSIF local_part = last_lower || first_initial THEN
    RETURN 'lastf';
  ELSIF local_part = first_initial || '.' || last_lower THEN
    RETURN 'f.last';
  ELSIF local_part = first_lower || '.' || last_initial THEN
    RETURN 'first.l';
  ELSE
    RETURN 'unknown';
  END IF;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Function to generate email address from pattern
CREATE OR REPLACE FUNCTION generate_email_from_pattern(
  pattern TEXT,
  first_name TEXT,
  last_name TEXT,
  domain TEXT
) RETURNS TEXT AS $$
DECLARE
  first_lower TEXT;
  last_lower TEXT;
  first_initial TEXT;
  last_initial TEXT;
  local_part TEXT;
BEGIN
  first_lower := LOWER(first_name);
  last_lower := LOWER(last_name);
  first_initial := LOWER(SUBSTRING(first_name, 1, 1));
  last_initial := LOWER(SUBSTRING(last_name, 1, 1));

  CASE pattern
    WHEN 'first.last' THEN local_part := first_lower || '.' || last_lower;
    WHEN 'first_last' THEN local_part := first_lower || '_' || last_lower;
    WHEN 'firstlast' THEN local_part := first_lower || last_lower;
    WHEN 'last.first' THEN local_part := last_lower || '.' || first_lower;
    WHEN 'last_first' THEN local_part := last_lower || '_' || first_lower;
    WHEN 'lastfirst' THEN local_part := last_lower || first_lower;
    WHEN 'flast' THEN local_part := first_initial || last_lower;
    WHEN 'firstl' THEN local_part := first_lower || last_initial;
    WHEN 'lfirst' THEN local_part := last_initial || first_lower;
    WHEN 'lastf' THEN local_part := last_lower || first_initial;
    WHEN 'f.last' THEN local_part := first_initial || '.' || last_lower;
    WHEN 'first.l' THEN local_part := first_lower || '.' || last_initial;
    ELSE RETURN NULL;
  END CASE;

  RETURN local_part || '@' || domain;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Function to find or learn firm email pattern from a contact
-- This is called when a user adds/updates a contact
CREATE OR REPLACE FUNCTION learn_firm_email_pattern()
RETURNS TRIGGER AS $$
DECLARE
  email_domain TEXT;
  detected_pattern TEXT;
  existing_pattern RECORD;
BEGIN
  -- Only process if we have email, first_name, last_name, and firm
  IF NEW.email IS NULL OR NEW.first_name IS NULL OR
     NEW.last_name IS NULL OR NEW.firm IS NULL THEN
    RETURN NEW;
  END IF;

  -- Extract domain from email
  email_domain := LOWER(SPLIT_PART(NEW.email, '@', 2));

  -- Skip common personal email domains
  IF email_domain IN ('gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com',
                      'icloud.com', 'aol.com', 'protonmail.com', 'mail.com') THEN
    RETURN NEW;
  END IF;

  -- Detect the pattern
  detected_pattern := extract_email_pattern(NEW.email, NEW.first_name, NEW.last_name);

  -- Skip if we couldn't detect a pattern
  IF detected_pattern = 'unknown' THEN
    RETURN NEW;
  END IF;

  -- Check if we already have this firm+domain pattern
  SELECT * INTO existing_pattern
  FROM firm_email_patterns
  WHERE firm_name = NEW.firm AND domain = email_domain;

  IF existing_pattern IS NULL THEN
    -- Insert new pattern
    INSERT INTO firm_email_patterns (
      firm_name,
      domain,
      pattern,
      example_format,
      confidence_score,
      verified_count,
      last_verified_at
    ) VALUES (
      NEW.firm,
      email_domain,
      detected_pattern,
      NEW.email,
      1,
      1,
      NOW()
    )
    ON CONFLICT (firm_name, domain) DO NOTHING;
  ELSE
    -- Update existing pattern's confidence if it matches
    IF existing_pattern.pattern = detected_pattern THEN
      UPDATE firm_email_patterns
      SET
        verified_count = verified_count + 1,
        confidence_score = LEAST(confidence_score + 1, 100),
        last_verified_at = NOW()
      WHERE id = existing_pattern.id;
    END IF;
    -- If pattern doesn't match, we don't overwrite (could be variation or error)
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to learn patterns when contacts are added/updated
CREATE TRIGGER learn_email_pattern_on_contact
  AFTER INSERT OR UPDATE OF email, first_name, last_name, firm ON contacts
  FOR EACH ROW
  EXECUTE FUNCTION learn_firm_email_pattern();

-- ===========================================
-- SEED DATA: Common IB Firm Patterns
-- ===========================================
-- Pre-populate with known patterns from major banks

INSERT INTO firm_email_patterns (firm_name, firm_aliases, domain, pattern, example_format, confidence_score, verified_count)
VALUES
  ('Goldman Sachs', ARRAY['GS', 'Goldman'], 'gs.com', 'first.last', 'john.smith@gs.com', 90, 100),
  ('Morgan Stanley', ARRAY['MS', 'Moelis'], 'morganstanley.com', 'first.last', 'john.smith@morganstanley.com', 90, 100),
  ('JPMorgan', ARRAY['JP Morgan', 'JPM', 'J.P. Morgan', 'Chase'], 'jpmorgan.com', 'first.last', 'john.smith@jpmorgan.com', 90, 100),
  ('Bank of America', ARRAY['BofA', 'BoA', 'Merrill Lynch', 'Merrill'], 'bofa.com', 'first.last', 'john.smith@bofa.com', 90, 100),
  ('Citi', ARRAY['Citigroup', 'Citibank'], 'citi.com', 'first.last', 'john.smith@citi.com', 90, 100),
  ('Barclays', ARRAY[], 'barclays.com', 'first.last', 'john.smith@barclays.com', 90, 100),
  ('Deutsche Bank', ARRAY['DB'], 'db.com', 'first.last', 'john.smith@db.com', 90, 100),
  ('UBS', ARRAY[], 'ubs.com', 'first.last', 'john.smith@ubs.com', 90, 100),
  ('Credit Suisse', ARRAY['CS'], 'credit-suisse.com', 'first.last', 'john.smith@credit-suisse.com', 85, 50),
  ('Lazard', ARRAY[], 'lazard.com', 'first.last', 'john.smith@lazard.com', 90, 100),
  ('Evercore', ARRAY[], 'evercore.com', 'first.last', 'john.smith@evercore.com', 90, 100),
  ('Centerview', ARRAY['Centerview Partners'], 'centerviewpartners.com', 'first.last', 'john.smith@centerviewpartners.com', 85, 50),
  ('Moelis', ARRAY['Moelis & Company'], 'moelis.com', 'first.last', 'john.smith@moelis.com', 90, 100),
  ('PJT Partners', ARRAY['PJT'], 'pjtpartners.com', 'first.last', 'john.smith@pjtpartners.com', 85, 50),
  ('Guggenheim', ARRAY['Guggenheim Partners', 'Guggenheim Securities'], 'guggenheimpartners.com', 'first.last', 'john.smith@guggenheimpartners.com', 85, 50),
  ('Jefferies', ARRAY[], 'jefferies.com', 'first.last', 'john.smith@jefferies.com', 90, 100),
  ('RBC Capital Markets', ARRAY['RBC', 'Royal Bank of Canada'], 'rbccm.com', 'first.last', 'john.smith@rbccm.com', 85, 50),
  ('Wells Fargo', ARRAY['WF', 'Wells'], 'wellsfargo.com', 'first.last', 'john.smith@wellsfargo.com', 90, 100),
  ('HSBC', ARRAY[], 'hsbc.com', 'first.last', 'john.smith@hsbc.com', 90, 100),
  ('BNP Paribas', ARRAY['BNP'], 'bnpparibas.com', 'first.last', 'john.smith@bnpparibas.com', 85, 50),
  ('Rothschild', ARRAY['Rothschild & Co'], 'rothschildandco.com', 'first.last', 'john.smith@rothschildandco.com', 85, 50),
  ('Perella Weinberg', ARRAY['PWP', 'Perella Weinberg Partners'], 'pwpartners.com', 'first.last', 'john.smith@pwpartners.com', 85, 50),
  ('Houlihan Lokey', ARRAY['HL'], 'hl.com', 'first.last', 'john.smith@hl.com', 85, 50),
  ('William Blair', ARRAY[], 'williamblair.com', 'first.last', 'john.smith@williamblair.com', 85, 50),
  ('Raymond James', ARRAY['RJ'], 'raymondjames.com', 'first.last', 'john.smith@raymondjames.com', 85, 50),
  ('Stifel', ARRAY['Stifel Nicolaus'], 'stifel.com', 'first.last', 'john.smith@stifel.com', 85, 50),
  ('Piper Sandler', ARRAY[], 'pipersandler.com', 'first.last', 'john.smith@pipersandler.com', 85, 50),
  ('Truist', ARRAY['Truist Securities'], 'truist.com', 'first.last', 'john.smith@truist.com', 85, 50),
  ('Lincoln International', ARRAY['Lincoln'], 'lincolninternational.com', 'first.last', 'john.smith@lincolninternational.com', 85, 50),
  ('Harris Williams', ARRAY['HW'], 'harriswilliams.com', 'first.last', 'john.smith@harriswilliams.com', 85, 50),
  ('Qatalyst', ARRAY['Qatalyst Partners'], 'qatalyst.com', 'first.last', 'john.smith@qatalyst.com', 85, 50),
  ('Allen & Company', ARRAY['Allen & Co', 'Allen'], 'allenco.com', 'first.last', 'john.smith@allenco.com', 80, 30),
  ('LionTree', ARRAY[], 'liontree.com', 'first.last', 'john.smith@liontree.com', 85, 50),
  ('Greenhill', ARRAY[], 'greenhill.com', 'first.last', 'john.smith@greenhill.com', 85, 50)
ON CONFLICT (firm_name, domain) DO NOTHING;

-- ===========================================
-- ANALYTICS VIEWS
-- ===========================================

-- View for email performance analytics
CREATE OR REPLACE VIEW email_performance_analytics AS
SELECT
  e.user_id,
  DATE_TRUNC('week', e.actual_sent_at) as week,
  e.step_number,
  COUNT(*) as emails_sent,
  SUM(CASE WHEN e.response_received THEN 1 ELSE 0 END) as responses_received,
  ROUND(
    SUM(CASE WHEN e.response_received THEN 1 ELSE 0 END)::NUMERIC /
    NULLIF(COUNT(*), 0) * 100,
    2
  ) as response_rate,
  AVG(e.word_count) as avg_word_count,
  AVG(CASE WHEN e.response_received THEN e.word_count ELSE NULL END) as avg_word_count_with_response
FROM emails e
WHERE e.actual_sent_at IS NOT NULL
GROUP BY e.user_id, DATE_TRUNC('week', e.actual_sent_at), e.step_number;

-- View for context flag effectiveness
CREATE OR REPLACE VIEW context_flag_effectiveness AS
SELECT
  user_id,
  unnested_flag as context_flag,
  COUNT(*) as times_used,
  SUM(CASE WHEN response_received THEN 1 ELSE 0 END) as responses,
  ROUND(
    SUM(CASE WHEN response_received THEN 1 ELSE 0 END)::NUMERIC /
    NULLIF(COUNT(*), 0) * 100,
    2
  ) as response_rate
FROM emails, LATERAL unnest(context_flags_used) as unnested_flag
WHERE actual_sent_at IS NOT NULL AND context_flags_used IS NOT NULL
GROUP BY user_id, unnested_flag;
