import { NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export async function POST() {
  try {
    const supabase = await createServerSupabaseClient();
    await supabase.auth.signOut();
  } catch (err) {
    console.warn('[auth/signout] signOut warning:', err);
  }

  const res = NextResponse.json({ ok: true });
  res.cookies.set('neurotwin_intended_role', '', { path: '/', maxAge: 0 });
  return res;
}
