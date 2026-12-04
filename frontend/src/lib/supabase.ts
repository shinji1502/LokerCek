import { createClient } from '@supabase/supabase-js';
import type { SupabaseClient } from '@supabase/supabase-js';

const rawUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim();
const rawAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

const hasPlaceholderUrl = !rawUrl || rawUrl.includes('your-project-id');
const hasPlaceholderKey = !rawAnonKey || rawAnonKey.includes('your_supabase_anon_key_here');

export const isSupabaseConfigured = !hasPlaceholderUrl && !hasPlaceholderKey;

export const supabaseConfigMessage = isSupabaseConfigured
  ? null
  : 'Supabase belum dikonfigurasi. Isi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY di file frontend/.env untuk mengaktifkan Google Login, riwayat akun, dan laporan komunitas.';

export const CAPACITOR_REDIRECT_URL = 'com.lokercek.app://login-callback';

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(rawUrl, rawAnonKey, {
      auth: {
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true,
      },
    })
  : null;
