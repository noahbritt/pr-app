-- Legacy function is superseded by checkRateLimit() + increment_rate_limit().
DROP FUNCTION IF EXISTS public.can_send_email(UUID);
