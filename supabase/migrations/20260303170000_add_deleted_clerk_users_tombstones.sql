-- Prevent deleted accounts from being silently recreated if a stale Clerk
-- session remains valid after app-data deletion.
CREATE TABLE IF NOT EXISTS public.deleted_clerk_users (
  clerk_id TEXT PRIMARY KEY,
  email TEXT,
  deleted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.deleted_clerk_users ENABLE ROW LEVEL SECURITY;
