import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.VITE_SUPABASE_URL!;
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl) {
  throw new Error('Missing VITE_SUPABASE_URL environment variable');
}

// Prefer service role key for server-side operations, fallback to anon key
let supabaseClient;

if (supabaseServiceRoleKey) {
  // Use service role key for server-side operations (required for signed upload URLs)
  supabaseClient = createClient(supabaseUrl, supabaseServiceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    }
  });
} else {
  console.warn('WARNING: SUPABASE_SERVICE_ROLE_KEY not set. Using anon key. Signed upload URLs may not work for private buckets.');
  const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY!;
  supabaseClient = createClient(supabaseUrl, supabaseAnonKey);
}

export const supabase = supabaseClient;
