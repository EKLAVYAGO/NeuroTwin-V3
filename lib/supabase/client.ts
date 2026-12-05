'use client';

import { createBrowserClient } from '@supabase/ssr';
import type { Database } from '@/lib/supabase';
import { supabaseAnonKey, supabaseUrl } from '@/lib/supabase';

export function createBrowserSupabaseClient() {
  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error('Supabase environment variables are not configured');
  }
  return createBrowserClient<Database>(supabaseUrl, supabaseAnonKey);
}
