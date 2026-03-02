-- GDPR Consent Fields
-- Migration: 20260302000001_gdpr_consent.sql

ALTER TABLE users
ADD COLUMN IF NOT EXISTS gdpr_consent_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS gdpr_consent_version TEXT,
ADD COLUMN IF NOT EXISTS data_processing_agreed BOOLEAN DEFAULT FALSE;
