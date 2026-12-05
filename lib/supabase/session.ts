import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import type { Database, UserRole } from '@/lib/supabase';
import { supabaseAnonKey, supabaseUrl } from '@/lib/supabase';

function dashboardForRole(role: UserRole | null): string {
  if (role === 'recruiter') return '/recruiter/dashboard';
  if (role === 'candidate') return '/candidate/dashboard';
  return '/onboarding/role';
}

function isProtectedPath(pathname: string): boolean {
  return (
    pathname.startsWith('/recruiter') ||
    pathname.startsWith('/candidate') ||
    pathname.startsWith('/onboarding') ||
    pathname.startsWith('/t/')
  );
}

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({
    request,
  });

  if (!supabaseUrl || !supabaseAnonKey) {
    return response;
  }

  const supabase = createServerClient<Database>(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        response = NextResponse.next({
          request,
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options)
        );
      },
    },
  });

  const { pathname } = request.nextUrl;

  // Never interfere with OAuth callback or API JSON handlers
  if (pathname.startsWith('/auth/callback') || pathname.startsWith('/api/')) {
    await supabase.auth.getUser();
    return response;
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    if (isProtectedPath(pathname)) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = '/login';
      loginUrl.searchParams.set('next', pathname);
      return NextResponse.redirect(loginUrl);
    }
    return response;
  }

  // User is authenticated; read authoritative role from public.profiles
  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle();

  const role = (profile?.role as UserRole | null | undefined) ?? null;

  const redirectWithCookies = (targetPath: string) => {
    const targetUrl = request.nextUrl.clone();
    targetUrl.pathname = targetPath;
    targetUrl.search = '';
    const redirectRes = NextResponse.redirect(targetUrl);
    response.cookies.getAll().forEach((c) => {
      redirectRes.cookies.set(c);
    });
    return redirectRes;
  };

  if (pathname === '/login') {
    return redirectWithCookies(dashboardForRole(role));
  }

  if (pathname.startsWith('/onboarding/role')) {
    if (role === 'recruiter' || role === 'candidate') {
      return redirectWithCookies(dashboardForRole(role));
    }
    return response;
  }

  if (pathname.startsWith('/recruiter')) {
    if (!role) return redirectWithCookies('/onboarding/role');
    if (role !== 'recruiter')
      return redirectWithCookies('/candidate/dashboard');
    return response;
  }

  if (pathname.startsWith('/candidate')) {
    if (!role) return redirectWithCookies('/onboarding/role');
    if (role !== 'candidate')
      return redirectWithCookies('/recruiter/dashboard');
    return response;
  }

  if (pathname.startsWith('/t/')) {
    if (!role) return redirectWithCookies('/onboarding/role');
    return response;
  }

  return response;
}
