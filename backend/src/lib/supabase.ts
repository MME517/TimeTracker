import { createClient } from '@supabase/supabase-js';
import { env } from './env';

const opts = { auth: { persistSession: false, autoRefreshToken: false } };

/** Service role: bypasses RLS. Used for all data access. NEVER expose to clients. */
export const supabaseAdmin = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, opts);

/** Anon client: only for end-user auth flows (sign in, password reset email). */
export const supabaseAnon = createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, opts);