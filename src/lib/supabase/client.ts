import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export type SupabaseEnvironment = Record<string, string | undefined>;
export type SupabaseConfig =
  | { configured: true; url: string; key: string }
  | { configured: false; reason: 'missing-url-or-key' | 'invalid-url' };

// MOA production Supabase project (moa-development). The previous project was deleted;
// ignore a stale VITE_SUPABASE_URL pointing at it so deploys cannot reconnect to it.
export const MOA_SUPABASE_URL = 'https://cjqolkchlxkhpwmkneya.supabase.co';
const DELETED_SUPABASE_HOST = 'nuzmrfhdbopepjghflrf.supabase.co';

export function resolveSupabaseConfig(environment: SupabaseEnvironment): SupabaseConfig {
  const configuredUrl = environment.VITE_SUPABASE_URL?.trim();
  const url = !configuredUrl || configuredUrl.includes(DELETED_SUPABASE_HOST) ? MOA_SUPABASE_URL : configuredUrl;
  const key = environment.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() || environment.VITE_SUPABASE_ANON_KEY?.trim();
  if (!url || !key) return { configured: false, reason: 'missing-url-or-key' };

  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return { configured: false, reason: 'invalid-url' };
  } catch {
    return { configured: false, reason: 'invalid-url' };
  }

  return { configured: true, url, key };
}

export const supabaseConfig = resolveSupabaseConfig(import.meta.env as SupabaseEnvironment);
let singleton: SupabaseClient | null | undefined;

export function getSupabaseClient(): SupabaseClient | null {
  if (singleton !== undefined) return singleton;
  if (!supabaseConfig.configured) {
    singleton = null;
    return singleton;
  }
  singleton = createClient(supabaseConfig.url, supabaseConfig.key, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  });
  return singleton;
}
