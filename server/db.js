import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_KEY;

if (!url || !key) {
  console.error('Missing SUPABASE_URL / SUPABASE_SERVICE_KEY — copy .env.example to server/.env and fill it in.');
  process.exit(1);
}

export const supabase = createClient(url, key, {
  auth: { persistSession: false },
});
