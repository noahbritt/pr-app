-- Remove incorrect Morgan Stanley alias.
UPDATE public.firm_email_patterns
SET firm_aliases = array_remove(firm_aliases, 'Moelis')
WHERE firm_name = 'Morgan Stanley'
  AND domain = 'morganstanley.com';
