import { NextResponse, type NextRequest } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import type { UserRole } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

function isSafeSameOriginPath(candidate: string | null): candidate is string {
  if (!candidate) return false;
  return candidate.startsWith('/') && !candidate.startsWith('//');
}

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get('code');
  const oauthError = searchParams.get('error');
  const nextParam = searchParams.get('next');

  if (oauthError || !code) {
    const failUrl = new URL('/login', origin);
    failUrl.searchParams.set('error', 'oauth_failed');
    return NextResponse.redirect(failUrl);
  }

  try {
    const supabase = await createServerSupabaseClient();
    const { error: exchangeError } =
      await supabase.auth.exchangeCodeForSession(code);

    if (exchangeError) {
      const failUrl = new URL('/login', origin);
      failUrl.searchParams.set('error', 'session_exchange_failed');
      return NextResponse.redirect(failUrl);
    }

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      const failUrl = new URL('/login', origin);
      failUrl.searchParams.set('error', 'user_not_found');
      return NextResponse.redirect(failUrl);
    }

    // Ensure profile row exists without trusting client metadata or query role
    let { data: profile } = await supabase
      .from('profiles')
      .select('id, role')
      .eq('id', user.id)
      .maybeSingle();

    if (!profile) {
      const meta = (user.user_metadata || {}) as Record<string, unknown>;
      const fullName =
        typeof meta.full_name === 'string'
          ? meta.full_name
          : typeof meta.name === 'string'
            ? meta.name
            : null;
      const avatarUrl =
        typeof meta.avatar_url === 'string'
          ? meta.avatar_url
          : typeof meta.picture === 'string'
            ? meta.picture
            : null;

      await supabase.from('profiles').upsert(
        {
          id: user.id,
          email: user.email ?? null,
          full_name: fullName,
          avatar_url: avatarUrl,
        },
        { onConflict: 'id' }
      );

      const retry = await supabase
        .from('profiles')
        .select('id, role')
        .eq('id', user.id)
        .maybeSingle();
      profile = retry.data;
    }

    const verifiedRole = (profile?.role as UserRole | null | undefined) ?? null;

    if (!verifiedRole) {
      return NextResponse.redirect(new URL('/onboarding/role', origin));
    }

    let destination =
      verifiedRole === 'recruiter'
        ? '/recruiter/dashboard'
        : '/candidate/dashboard';

    if (isSafeSameOriginPath(nextParam)) {
      if (
        (verifiedRole === 'recruiter' &&
          (nextParam.startsWith('/recruiter') ||
            nextParam.startsWith('/t/'))) ||
        (verifiedRole === 'candidate' &&
          (nextParam.startsWith('/candidate') || nextParam.startsWith('/t/')))
      ) {
        destination = nextParam;
      }
    }

    return NextResponse.redirect(new URL(destination, origin));
  } catch (err) {
    console.error('[auth/callback] Unexpected error:', err);
    const failUrl = new URL('/login', origin);
    failUrl.searchParams.set('error', 'oauth_callback_error');
    return NextResponse.redirect(failUrl);
  }
}
