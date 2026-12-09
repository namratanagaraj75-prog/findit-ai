import app from './app.js';
import { validateSupabaseConfig } from './config/supabase.js';

const port = Number(process.env.PORT) || 3000;
const supabaseConfig = validateSupabaseConfig();

if (!supabaseConfig.valid) {
  console.error(`[Supabase configuration] ${supabaseConfig.message}`);
}

app.listen(port, '0.0.0.0', () => {
  console.log(`FindIt AI API listening on port ${port}`);
});
