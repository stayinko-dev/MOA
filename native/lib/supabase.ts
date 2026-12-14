import { createClient } from '@supabase/supabase-js';
import { authStorage } from './supabaseStorage';

// MOA production Supabase project (moa-development); previous project was deleted.
const MOA_SUPABASE_URL = 'https://cjqolkchlxkhpwmkneya.supabase.co';
const configuredUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const url = !configuredUrl || configuredUrl.includes('nuzmrfhdbopepjghflrf.supabase.co') ? MOA_SUPABASE_URL : configuredUrl;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

export const supabase = url && key ? createClient(url, key, {
  auth: { storage: authStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
}) : null;
