import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim();
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();

let configurationError = null;

if (!supabaseUrl || !publishableKey) {
  configurationError = 'Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in client/.env.local.';
} else if (!publishableKey.startsWith('sb_publishable_')) {
  configurationError = 'The frontend must use a Supabase publishable key. Secret and service-role keys are not allowed here.';
} else {
  try {
    const parsedUrl = new URL(supabaseUrl);
    if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
      configurationError = 'VITE_SUPABASE_URL must use HTTP or HTTPS.';
    }
  } catch {
    configurationError = 'VITE_SUPABASE_URL must be a valid URL.';
  }
}

export const supabaseConfigError = configurationError;

export const supabase = configurationError
  ? null
  : createClient(supabaseUrl, publishableKey, {
      auth: {
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true,
      },
    });
