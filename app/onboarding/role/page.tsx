'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Briefcase,
  GraduationCap,
  Loader2,
  AlertCircle,
  Check,
} from 'lucide-react';
import { SignOutButton } from '@/components/auth/SignOutButton';
import type { UserRole } from '@/lib/supabase';

function readIntendedRoleCookie(): UserRole {
  if (typeof document === 'undefined') return 'candidate';
  const match = document.cookie.match(
    /(?:^|;\s*)neurotwin_intended_role=([^;]+)/
  );
  if (match?.[1] === 'recruiter') return 'recruiter';
  return 'candidate';
}

export default function RoleOnboardingPage() {
  const router = useRouter();
  const [selectedRole, setSelectedRole] = useState<UserRole>('candidate');
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setSelectedRole(readIntendedRoleCookie());
  }, []);

  const handleConfirm = async () => {
    if (isSaving) return;
    setIsSaving(true);
    setErrorMsg(null);

    try {
      const res = await fetch('/api/auth/role', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: selectedRole }),
      });
      const data = await res.json();

      if (!res.ok) {
        if (res.status === 409 && data.existingRole) {
          const dest =
            data.existingRole === 'recruiter'
              ? '/recruiter/dashboard'
              : '/candidate/dashboard';
          router.replace(dest);
          return;
        }
        setErrorMsg(data.error || 'Unable to assign role. Please try again.');
        setIsSaving(false);
        return;
      }

      router.replace(data.redirectTo || '/candidate/dashboard');
      router.refresh();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Network error assigning role.'
      );
      setIsSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#09090B] text-[#FAFAFA] flex flex-col">
      <header className="h-12 px-6 border-b border-[#27272A] flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="w-5 h-5 rounded-md bg-[#F4F4F5] text-[#09090B] flex items-center justify-center text-[11px] font-mono font-semibold">
            N
          </span>
          <span className="text-sm font-medium tracking-tight">NeuroTwin</span>
          <span className="text-[#27272A]">/</span>
          <span className="text-xs text-[#71717A]">Account Role Setup</span>
        </div>
        <SignOutButton compact />
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-lg rounded-lg border border-[#27272A] bg-[#18181B] p-6 space-y-6">
          <div>
            <p className="text-[11px] font-mono uppercase tracking-wider text-[#71717A] mb-1.5">
              One-Time Account Setup
            </p>
            <h1 className="text-xl font-medium tracking-tight text-[#FAFAFA]">
              Confirm your account type
            </h1>
            <p className="text-sm text-[#A1A1AA] mt-1">
              Your account role determines portal access and data permissions.
              Role assignment is permanent after confirmation.
            </p>
          </div>

          <div
            className="space-y-2.5"
            role="radiogroup"
            aria-label="Account role"
          >
            {[
              {
                id: 'candidate' as const,
                title: 'Candidate / Student',
                desc: 'For students and professionals completing a NeuroTwin assessment.',
                icon: GraduationCap,
              },
              {
                id: 'recruiter' as const,
                title: 'Recruiter',
                desc: 'For hiring teams evaluating candidates and managing recruitment.',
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
                  disabled={isSaving}
                  onClick={() => setSelectedRole(option.id)}
                  className={`w-full text-left rounded-lg border p-4 flex items-start gap-3.5 transition-colors duration-150 ${
                    selected
                      ? 'border-[#FAFAFA] bg-[#1F1F23]'
                      : 'border-[#27272A] bg-[#111113] hover:border-[#3F3F46]'
                  }`}
                >
                  <div className="w-9 h-9 rounded-md bg-[#18181B] border border-[#27272A] flex items-center justify-center text-[#A1A1AA] flex-shrink-0">
                    <Icon size={17} strokeWidth={1.5} />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-[#FAFAFA]">
                        {option.title}
                      </span>
                      {selected && (
                        <span className="w-4 h-4 rounded-full bg-[#F4F4F5] text-[#09090B] flex items-center justify-center">
                          <Check size={11} strokeWidth={2.5} />
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#A1A1AA] mt-1 leading-relaxed">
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
            onClick={handleConfirm}
            disabled={isSaving}
            className="w-full py-2.5 px-4 rounded-md text-sm font-medium bg-[#F4F4F5] text-[#09090B] hover:bg-[#E4E4E7] disabled:opacity-60 inline-flex items-center justify-center gap-2 transition-colors duration-150"
          >
            {isSaving ? (
              <>
                <Loader2 size={15} strokeWidth={1.5} className="animate-spin" />
                <span>Saving role...</span>
              </>
            ) : (
              <span>Continue to Workspace</span>
            )}
          </button>
        </div>
      </main>
    </div>
  );
}
