-- Harden SECURITY DEFINER function used by rate limiting.
-- - Fixes search_path to prevent object shadowing.
-- - Schema-qualifies referenced table.
-- - Restricts EXECUTE privileges to service_role.

CREATE OR REPLACE FUNCTION public.increment_rate_limit(
  p_user_id UUID,
  p_action_type TEXT,
  p_window_start TIMESTAMPTZ
)
RETURNS INTEGER
AS $$
DECLARE
  new_count INTEGER;
BEGIN
  INSERT INTO public.rate_limits (user_id, action_type, window_start, count)
  VALUES (p_user_id, p_action_type, p_window_start, 1)
  ON CONFLICT (user_id, action_type, window_start)
  DO UPDATE SET count = public.rate_limits.count + 1
  RETURNING count INTO new_count;

  RETURN new_count;
END;
$$
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp;

REVOKE ALL ON FUNCTION public.increment_rate_limit(UUID, TEXT, TIMESTAMPTZ) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.increment_rate_limit(UUID, TEXT, TIMESTAMPTZ) TO service_role;
