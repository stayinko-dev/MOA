import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export type SupabaseEnvironment = Record<string, string | undefined>;
export type SupabaseConfig =
  | { configured: true; url: string; key: string }
  | { configured: false; reason: 'missing-url-or-key' | 'invalid-url' };

// MOAFANS production Supabase project (moa-development). The previous project was deleted;
// ignore a stale VITE_SUPABASE_URL pointing at it so deploys cannot reconnect to it.
export const MOA_SUPABASE_URL = 'https://cjqolkchlxkhpwmkneya.supabase.co';
// Publishable keys are public by design (access is governed by RLS), so the
// moa-development publishable key can ship as a default in client code.
export const MOA_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_FSGFG8-U9djcNUSbwD0TIQ_I9yx7Zyp';
const DELETED_SUPABASE_HOST = 'nuzmrfhdbopepjghflrf.supabase.co';

export function resolveSupabaseConfig(environment: SupabaseEnvironment): SupabaseConfig {
  const configuredUrl = environment.VITE_SUPABASE_URL?.trim();
  const url = !configuredUrl || configuredUrl.includes(DELETED_SUPABASE_HOST) ? MOA_SUPABASE_URL : configuredUrl;
  const configuredKey = environment.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() || environment.VITE_SUPABASE_ANON_KEY?.trim();
  // A publishable key does not reveal which project issued it, so a stale env
  // key from the deleted project cannot be told apart from a rotated one.
  // When the URL is pinned to moa-development, pin its publishable key too;
  // a custom URL (e.g. a preview project) still uses the env key.
  const key = url === MOA_SUPABASE_URL ? MOA_SUPABASE_PUBLISHABLE_KEY : configuredKey;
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
