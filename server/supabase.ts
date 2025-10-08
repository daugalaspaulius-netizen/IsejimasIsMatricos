import { createClient } from '@supabase/supabase-js';
import { loadDotenv } from '../load-env';

// Ensure .env is loaded before we reference process.env here
loadDotenv();

const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '';
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY || '';

let supabase: any = null;

// If no URL, in production this is fatal; in development warn and export null
if (!supabaseUrl) {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Missing VITE_SUPABASE_URL environment variable');
  }
  // eslint-disable-next-line no-console
  console.warn('Missing VITE_SUPABASE_URL environment variable — continuing in development without Supabase client.');
} else {
  // Only create a Supabase client if we have both URL and a non-empty key
  const keyToUse = supabaseServiceRoleKey || supabaseAnonKey;
  if (!keyToUse) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('supabaseKey is required. Please set SUPABASE_SERVICE_ROLE_KEY or VITE_SUPABASE_ANON_KEY');
    }
    // eslint-disable-next-line no-console
    console.warn('SUPABASE keys are missing — continuing in development without Supabase client.');
    supabase = null;
  } else {
    // Create client only when both URL and key are available
    supabase = createClient(supabaseUrl, keyToUse, {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    });
    if (!supabaseServiceRoleKey) {
      // eslint-disable-next-line no-console
      console.warn('WARNING: SUPABASE_SERVICE_ROLE_KEY not set. Using anon key. Signed upload URLs may not work for private buckets.');
    }
  }
}

export { supabase };
