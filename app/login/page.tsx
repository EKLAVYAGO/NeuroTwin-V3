'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  Briefcase,
  GraduationCap,
  Loader2,
  AlertCircle,
  Check,
} from 'lucide-react';
import { createBrowserSupabaseClient } from '@/lib/supabase/client';
import type { UserRole } from '@/lib/supabase';

function GoogleLogo() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.37 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.37 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

const ERROR_MESSAGES: Record<string, string> = {
  oauth_failed:
    'Google authentication was cancelled or could not be completed.',
  session_exchange_failed:
    'Could not establish an authenticated session. Please try again.',
  user_not_found: 'Unable to retrieve your Google account details.',
  oauth_callback_error: 'An unexpected error occurred during sign-in.',
};

function LoginForm() {
  const searchParams = useSearchParams();
  const nextPath = searchParams.get('next');
  const queryError = searchParams.get('error');

  const [selectedRole, setSelectedRole] = useState<UserRole>('candidate');
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(
    queryError
      ? ERROR_MESSAGES[queryError] || 'Authentication failed. Please try again.'
      : null
  );

  const handleGoogleSignIn = async () => {
    if (isRedirecting) return;
    setIsRedirecting(true);
    setErrorMsg(null);

    try {
      // Persist onboarding preference only; authoritative role is assigned in DB
      if (typeof document !== 'undefined') {
        document.cookie = `neurotwin_intended_role=${selectedRole}; Path=/; Max-Age=600; SameSite=Lax`;
      }

      const supabase = createBrowserSupabaseClient();
      const callbackUrl = new URL('/auth/callback', window.location.origin);
      if (nextPath && nextPath.startsWith('/') && !nextPath.startsWith('//')) {
        callbackUrl.searchParams.set('next', nextPath);
      }

      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: callbackUrl.toString(),
          queryParams: {
            prompt: 'select_account',
          },
        },
      });

      if (error) {
        setErrorMsg(error.message || 'Unable to start Google sign-in.');
        setIsRedirecting(false);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to initialize authentication.'
      );
      setIsRedirecting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#09090B] text-[#FAFAFA] flex flex-col">
      <header className="h-12 px-6 border-b border-[#27272A] flex items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs text-[#A1A1AA] hover:text-[#FAFAFA] transition-colors duration-150"
        >
          <ArrowLeft size={14} strokeWidth={1.5} />
          <span>Back to Home</span>
        </Link>
        <div className="flex items-center gap-2">
          <span className="w-5 h-5 rounded-md bg-[#F4F4F5] text-[#09090B] flex items-center justify-center text-[11px] font-mono font-semibold">
            N
          </span>
          <span className="text-sm font-medium tracking-tight">NeuroTwin</span>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-md rounded-lg border border-[#27272A] bg-[#18181B] p-6 space-y-6">
          <div>
            <p className="text-[11px] font-mono uppercase tracking-wider text-[#71717A] mb-1.5">
              Sign In
            </p>
            <h1 className="text-xl font-medium tracking-tight text-[#FAFAFA]">
              Access your NeuroTwin workspace
            </h1>
            <p className="text-sm text-[#A1A1AA] mt-1">
              Select your portal preference and authenticate with Google.
              Returning users are routed automatically to their assigned role.
            </p>
          </div>

          {/* Role Selection Preference */}
          <div
            className="space-y-2"
            role="radiogroup"
            aria-label="Account portal type"
          >
            <p className="text-[11px] font-mono uppercase tracking-wider text-[#71717A]">
              Portal Preference
            </p>

            {[
              {
                id: 'candidate' as const,
                title: 'Candidate / Student',
                desc: 'For individuals completing assessments and tracking application status.',
                icon: GraduationCap,
              },
              {
                id: 'recruiter' as const,
                title: 'Recruiter',
                desc: 'For hiring teams evaluating candidates and managing talent pools.',
                icon: Briefcase,
              },
            ].map((option) => {
              const Icon = option.icon;
              const selected = selectedRole === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  disabled={isRedirecting}
                  onClick={() => setSelectedRole(option.id)}
                  className={`w-full text-left rounded-lg border p-3.5 flex items-start gap-3 transition-colors duration-150 ${
                    selected
                      ? 'border-[#FAFAFA] bg-[#1F1F23]'
                      : 'border-[#27272A] bg-[#111113] hover:border-[#3F3F46]'
                  }`}
                >
                  <div className="w-8 h-8 rounded-md bg-[#18181B] border border-[#27272A] flex items-center justify-center text-[#A1A1AA] flex-shrink-0 mt-0.5">
                    <Icon size={16} strokeWidth={1.5} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-[#FAFAFA]">
                        {option.title}
                      </span>
                      {selected && (
                        <span className="w-4 h-4 rounded-full bg-[#F4F4F5] text-[#09090B] flex items-center justify-center flex-shrink-0">
                          <Check size={11} strokeWidth={2.5} />
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#A1A1AA] mt-0.5 leading-relaxed">
                      {option.desc}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-md border border-rose-500/30 bg-rose-500/10 px-3 py-2.5 flex items-start gap-2 text-xs text-rose-300"
            >
              <AlertCircle
                size={14}
                strokeWidth={1.5}
                className="text-rose-400 flex-shrink-0 mt-0.5"
              />
              <span>{errorMsg}</span>
            </div>
          )}

          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={isRedirecting}
            className="w-full py-2.5 px-4 rounded-md text-sm font-medium bg-[#F4F4F5] text-[#09090B] hover:bg-[#E4E4E7] disabled:opacity-60 disabled:cursor-not-allowed inline-flex items-center justify-center gap-2.5 transition-colors duration-150"
          >
            {isRedirecting ? (
              <>
                <Loader2 size={15} strokeWidth={1.5} className="animate-spin" />
                <span>Redirecting to Google...</span>
              </>
            ) : (
              <>
                <GoogleLogo />
                <span>Continue with Google</span>
              </>
            )}
          </button>

          <p className="text-[11px] font-mono text-[#71717A] text-center">
            Secured by Supabase Auth · Role verified server-side
          </p>
        </div>
      </main>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#09090B] flex items-center justify-center">
          <Loader2
            size={20}
            strokeWidth={1.5}
            className="text-[#A1A1AA] animate-spin"
          />
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
