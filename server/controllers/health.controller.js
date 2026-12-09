import { validateSupabaseConfig } from '../config/supabase.js';

export function getHealth(_request, response) {
  const supabaseConfig = validateSupabaseConfig();

  response.status(200).json({
    status: 'ok',
    service: 'findit-ai-api',
    checks: {
      supabase: supabaseConfig.valid ? 'configured' : 'missing',
    },
  });
}
