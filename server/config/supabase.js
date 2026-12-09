import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const serverDirectory = resolve(dirname(fileURLToPath(import.meta.url)), '..');
dotenv.config({ path: resolve(serverDirectory, '.env') });

export function getSupabaseConfig(environment = process.env) {
  const url = environment.SUPABASE_URL?.trim();
  const publishableKey = environment.SUPABASE_PUBLISHABLE_KEY?.trim();
  const missing = [];

  if (!url) missing.push('SUPABASE_URL');
  if (!publishableKey) missing.push('SUPABASE_PUBLISHABLE_KEY');

  if (missing.length > 0) {
    throw new Error(
      `Missing required Supabase environment variable(s): ${missing.join(', ')}. `
      + 'Copy server/.env.example to server/.env and replace the placeholders.',
    );
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(url);
  } catch {
    throw new Error('SUPABASE_URL must be a valid HTTP or HTTPS URL.');
  }

  if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
    throw new Error('SUPABASE_URL must use HTTP or HTTPS.');
  }

  if (!publishableKey.startsWith('sb_publishable_')) {
    throw new Error(
      'SUPABASE_PUBLISHABLE_KEY must be a Supabase publishable key beginning with '
      + '"sb_publishable_". Secret and service-role keys are not accepted.',
    );
  }

  return { url, publishableKey };
}

export function validateSupabaseConfig() {
  try {
    getSupabaseConfig();
    return { valid: true, message: null };
  } catch (error) {
    return { valid: false, message: error.message };
  }
}

function createConfiguredClient(accessToken) {
  const { url, publishableKey } = getSupabaseConfig();
  const options = {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  };

  if (accessToken) {
    options.global = {
      headers: { Authorization: `Bearer ${accessToken}` },
    };
  }

  return createClient(url, publishableKey, options);
}

// This client uses the publishable key and remains subject to the project's RLS policies.
export function createSupabaseClient() {
  return createConfiguredClient();
}

// Call from authenticated request handlers with the verified user's Supabase access token.
export function createUserSupabaseClient(accessToken) {
  if (typeof accessToken !== 'string' || accessToken.trim().length === 0) {
    throw new Error('A verified Supabase user access token is required for user-scoped requests.');
  }

  return createConfiguredClient(accessToken.trim());
}
