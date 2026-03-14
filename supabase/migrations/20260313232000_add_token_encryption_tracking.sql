-- Track which provider currently encrypts stored Google OAuth tokens
-- so migrations can be audited and backfilled deterministically.

ALTER TABLE users
ADD COLUMN IF NOT EXISTS token_encryption_provider TEXT;

ALTER TABLE users
ADD COLUMN IF NOT EXISTS token_last_reencrypted_at TIMESTAMPTZ;

UPDATE users
SET token_encryption_provider = CASE
  WHEN google_access_token LIKE 'gcp-kms:v1:%' OR google_refresh_token LIKE 'gcp-kms:v1:%' THEN 'gcp-kms'
  WHEN google_access_token LIKE 'env:v1:%'
    OR google_access_token LIKE 'enc:%'
    OR google_refresh_token LIKE 'env:v1:%'
    OR google_refresh_token LIKE 'enc:%' THEN 'env'
  WHEN google_access_token IS NULL AND google_refresh_token IS NULL THEN NULL
  ELSE COALESCE(token_encryption_provider, 'env')
END
WHERE token_encryption_provider IS NULL;

ALTER TABLE users
DROP CONSTRAINT IF EXISTS users_token_encryption_provider_check;

ALTER TABLE users
ADD CONSTRAINT users_token_encryption_provider_check
CHECK (
  token_encryption_provider IS NULL
  OR token_encryption_provider IN ('env', 'gcp-kms')
);
