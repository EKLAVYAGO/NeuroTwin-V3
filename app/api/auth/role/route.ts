import { NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import type { UserRole } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const requestedRole = body?.role;

    if (requestedRole !== 'candidate' && requestedRole !== 'recruiter') {
      return NextResponse.json(
        { error: 'Invalid role selection. Must be candidate or recruiter.' },
        { status: 400 }
      );
    }

    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
      error: authErr,
    } = await supabase.auth.getUser();

    if (authErr || !user) {
      return NextResponse.json(
        { error: 'Authentication required' },
        { status: 401 }
      );
    }

    const { data: existingProfile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .maybeSingle();

    if (!existingProfile) {
      const meta = (user.user_metadata || {}) as Record<string, unknown>;
      await supabase.from('profiles').upsert(
        {
          id: user.id,
          email: user.email ?? null,
          full_name:
            typeof meta.full_name === 'string'
              ? meta.full_name
              : typeof meta.name === 'string'
                ? meta.name
                : null,
          avatar_url:
            typeof meta.avatar_url === 'string'
              ? meta.avatar_url
              : typeof meta.picture === 'string'
                ? meta.picture
                : null,
        },
        { onConflict: 'id' }
      );
    }

    if (existingProfile?.role && existingProfile.role !== requestedRole) {
      return NextResponse.json(
        {
          error:
            'Your account role is already assigned and cannot be modified self-service.',
          existingRole: existingProfile.role,
        },
        { status: 409 }
      );
    }

    const { data: claimedRole, error: claimErr } = await supabase.rpc(
      'claim_initial_role',
      { p_role: requestedRole }
    );

    if (claimErr) {
      return NextResponse.json(
        { error: claimErr.message || 'Failed to assign role' },
        { status: 409 }
      );
    }

    const verifiedRole = (claimedRole || requestedRole) as UserRole;
    const redirectTo =
      verifiedRole === 'recruiter'
        ? '/recruiter/dashboard'
        : '/candidate/dashboard';

    const res = NextResponse.json({ role: verifiedRole, redirectTo });
    res.cookies.set('neurotwin_intended_role', '', {
      path: '/',
      maxAge: 0,
    });
    return res;
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Role update failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
