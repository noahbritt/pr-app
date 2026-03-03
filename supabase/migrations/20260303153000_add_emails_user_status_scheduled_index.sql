-- Optimize scheduled follow-up lookup in Inngest cron:
-- WHERE status = 'approved' AND scheduled_send_at <= now()
-- while user-scoped queries also filter by user_id.
CREATE INDEX IF NOT EXISTS idx_emails_user_status_scheduled_send_at
ON public.emails(user_id, status, scheduled_send_at);
