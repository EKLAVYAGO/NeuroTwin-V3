import { NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import type { ProfileRow, UserRole } from '@/lib/supabase';

export interface AuthContext {
  userId: string;
  email: string | null;
  profile: ProfileRow | null;
  role: UserRole | null;
}

export async function getAuthContext(): Promise<AuthContext | null> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return null;
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .maybeSingle();

  const role = (profile?.role as UserRole | null | undefined) ?? null;

  return {
    userId: user.id,
    email: user.email ?? profile?.email ?? null,
    profile: profile ?? null,
    role,
  };
}

export async function requireApiRole(
  allowedRoles: UserRole[]
): Promise<
  { ok: true; ctx: AuthContext } | { ok: false; response: NextResponse }
> {
  const ctx = await getAuthContext();
  if (!ctx) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Authentication required' },
        { status: 401 }
      ),
    };
  }

  if (!ctx.role || !allowedRoles.includes(ctx.role)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Forbidden: insufficient role permissions' },
        { status: 403 }
      ),
    };
  }

  return { ok: true, ctx };
}
