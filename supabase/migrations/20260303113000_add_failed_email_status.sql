-- Add terminal status for non-retryable send failures (e.g., deleted Gmail draft)
ALTER TYPE email_status ADD VALUE IF NOT EXISTS 'failed';
