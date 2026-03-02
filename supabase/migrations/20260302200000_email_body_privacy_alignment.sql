-- Align runtime behavior with privacy commitments:
-- - Store scheduled follow-up content as Gmail drafts, not in our database.
-- - Redact previously stored email body content from application tables.

ALTER TABLE public.emails
ADD COLUMN IF NOT EXISTS gmail_draft_id TEXT;

-- Redact existing body content from all historical rows.
UPDATE public.emails
SET
  body_draft = '',
  body_final = NULL
WHERE body_draft <> '' OR body_final IS NOT NULL;
