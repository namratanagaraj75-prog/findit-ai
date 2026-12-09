import app from './app.js';
import { validateSupabaseConfig } from './config/supabase.js';
import { getAllowedCorsOrigins } from './middleware/cors.js';

const port = Number(process.env.PORT) || 3000;
const supabaseConfig = validateSupabaseConfig();

if (!supabaseConfig.valid) {
  console.error(`[Supabase configuration] ${supabaseConfig.message}`);
}

const allowedOrigins = getAllowedCorsOrigins();
if (process.env.NODE_ENV === 'production' && allowedOrigins.size === 0) {
  console.warn('[CORS configuration] CORS_ALLOWED_ORIGINS is empty in production; cross-origin browser requests will be rejected.');
}

const server = app.listen(port, '0.0.0.0', () => {
  console.log(`FindIt AI API listening on port ${port}`);
});

function shutdown(signal) {
  console.log(`Received ${signal}; closing HTTP server...`);
  server.close(() => {
    process.exit(0);
  });
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
