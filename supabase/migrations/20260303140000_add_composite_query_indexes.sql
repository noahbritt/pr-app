-- Improve performance for user-scoped status filters and recent sent-email queries.
CREATE INDEX IF NOT EXISTS idx_contacts_user_status
ON public.contacts(user_id, status);

CREATE INDEX IF NOT EXISTS idx_emails_user_status
ON public.emails(user_id, status);

CREATE INDEX IF NOT EXISTS idx_emails_user_sent_at
ON public.emails(user_id, actual_sent_at DESC);

CREATE INDEX IF NOT EXISTS idx_sequences_user_status
ON public.sequences(user_id, status);
