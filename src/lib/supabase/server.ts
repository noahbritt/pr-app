import { createClient } from '@supabase/supabase-js';
import { getRequiredEnv, validateEnvironment } from "@/lib/env";

validateEnvironment("server");

const supabaseUrl = getRequiredEnv("NEXT_PUBLIC_SUPABASE_URL");
const supabaseServiceKey = getRequiredEnv("SUPABASE_SERVICE_ROLE_KEY");

// Server-side Supabase client with service role (bypasses RLS)
// Use this for admin operations and background jobs
export const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});
