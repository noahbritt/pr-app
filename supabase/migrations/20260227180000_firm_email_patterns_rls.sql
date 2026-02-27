-- Enable RLS for firm_email_patterns to prevent unintended public access via PostgREST.
ALTER TABLE public.firm_email_patterns ENABLE ROW LEVEL SECURITY;

-- Restrict all access to service_role only.
CREATE POLICY "Service role manages firm email patterns"
  ON public.firm_email_patterns
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);
