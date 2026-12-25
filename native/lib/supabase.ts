import { createClient } from '@supabase/supabase-js';
import { authStorage } from './supabaseStorage';

// MOAFANS production Supabase project (moa-development); previous project was deleted.
const MOA_SUPABASE_URL = 'https://cjqolkchlxkhpwmkneya.supabase.co';
// Publishable keys are public by design (access is governed by RLS).
const MOA_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_FSGFG8-U9djcNUSbwD0TIQ_I9yx7Zyp';
const configuredUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const url = !configuredUrl || configuredUrl.includes('nuzmrfhdbopepjghflrf.supabase.co') ? MOA_SUPABASE_URL : configuredUrl;
const configuredKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
// A publishable key does not reveal which project issued it, so a stale env
// key from the deleted project cannot be told apart from a rotated one.
// When the URL is pinned to moa-development, pin its publishable key too;
// a custom URL (e.g. a preview project) still uses the env key.
const key = url === MOA_SUPABASE_URL ? MOA_SUPABASE_PUBLISHABLE_KEY : configuredKey;

export const supabase = url && key ? createClient(url, key, {
  auth: { storage: authStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
}) : null;
