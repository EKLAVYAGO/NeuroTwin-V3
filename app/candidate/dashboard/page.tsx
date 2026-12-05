'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  FileText,
  Loader2,
  ShieldCheck,
  AlertCircle,
  User,
} from 'lucide-react';
import { createBrowserSupabaseClient } from '@/lib/supabase/client';
import { fetchMyCandidateStatus, type MyCandidateStatus } from '@/lib/db';
import { SignOutButton } from '@/components/auth/SignOutButton';

interface CandidateUserMeta {
  id: string;
  email: string | null;
  fullName: string;
  avatarUrl: string | null;
  role: string;
}

const STAGES = [
  {
    key: 'applied',
    label: 'Applied',
    desc: 'Verification intake submitted and stored.',
  },
  {
    key: 'evaluated',
    label: 'AI Evaluated',
    desc: 'Knowledge base indexed and assessed for role alignment.',
  },
  {
    key: 'shortlisted',
    label: 'Shortlisted',
    desc: 'Selected by the hiring team for further review.',
  },
  {
    key: 'round2',
    label: 'Round 2 Invited',
    desc: 'Advanced to the live hiring manager interview stage.',
  },
];

function resolveStageProgress(status: MyCandidateStatus): {
  completedCount: number;
  currentLabel: string;
  isRejected: boolean;
} {
  const raw = status.pipeline_status || 'Applied';
  if (raw === 'Rejected') {
    return {
      completedCount: status.is_evaluated ? 2 : 1,
      currentLabel: 'Not Selected',
      isRejected: true,
    };
  }
  if (raw === 'Round 2' || raw === 'Hired') {
    return {
      completedCount: 4,
      currentLabel: raw === 'Hired' ? 'Offer / Hired' : 'Round 2 Invited',
      isRejected: false,
    };
  }
  if (raw === 'Shortlisted') {
    return {
      completedCount: 3,
      currentLabel: 'Shortlisted',
      isRejected: false,
    };
  }
  if (status.is_evaluated) {
    return {
      completedCount: 2,
      currentLabel: 'AI Evaluated',
      isRejected: false,
    };
  }
  return {
    completedCount: 1,
    currentLabel: 'Applied',
    isRejected: false,
  };
}

export default function CandidateDashboardPage() {
  const [userMeta, setUserMeta] = useState<CandidateUserMeta | null>(null);
  const [statusRecord, setStatusRecord] = useState<MyCandidateStatus | null>(
    null
  );
  const [hasDraft, setHasDraft] = useState(false);
  const [loading, setLoading] = useState(true);
  const [avatarBroken, setAvatarBroken] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        if (typeof window !== 'undefined') {
          setHasDraft(
            Boolean(window.localStorage.getItem('neurotwin_intake_draft_v1'))
          );
        }

        const supabase = createBrowserSupabaseClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!user) {
          if (!cancelled) setLoading(false);
          return;
        }

        const { data: profile } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', user.id)
          .maybeSingle();

        const meta = (user.user_metadata || {}) as Record<string, unknown>;
        const fullName =
          profile?.full_name ||
          (typeof meta.full_name === 'string' ? meta.full_name : null) ||
          (typeof meta.name === 'string' ? meta.name : null) ||
          user.email?.split('@')[0] ||
          'Candidate';
        const avatarUrl =
          profile?.avatar_url ||
          (typeof meta.avatar_url === 'string' ? meta.avatar_url : null) ||
          (typeof meta.picture === 'string' ? meta.picture : null);

        if (!cancelled) {
          setUserMeta({
            id: user.id,
            email: profile?.email || user.email || null,
            fullName,
            avatarUrl,
            role: profile?.role || 'candidate',
          });
        }

        const myStatus = await fetchMyCandidateStatus();
        if (!cancelled) {
          setStatusRecord(myStatus);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#09090B] flex items-center justify-center">
        <Loader2
          size={20}
          strokeWidth={1.5}
          className="text-[#A1A1AA] animate-spin"
        />
      </div>
    );
  }

  const stageInfo = statusRecord ? resolveStageProgress(statusRecord) : null;
  const initials = (userMeta?.fullName || 'C')
    .split(' ')
    .map((p) => p.charAt(0))
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="min-h-screen bg-[#09090B] text-[#FAFAFA] flex flex-col">
      {/* Top Bar */}
      <header className="h-12 px-6 border-b border-[#27272A] flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <Link
            href="/"
            className="flex items-center gap-2 text-sm font-medium tracking-tight text-[#FAFAFA]"
          >
            <span className="w-5 h-5 rounded-md bg-[#F4F4F5] text-[#09090B] flex items-center justify-center text-[11px] font-mono font-semibold">
              N
            </span>
            <span>NeuroTwin</span>
          </Link>
          <span className="text-[#27272A]">/</span>
          <span className="text-xs text-[#71717A]">Candidate Portal</span>
        </div>

        <SignOutButton compact />
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* Candidate Profile Header */}
        <section className="rounded-lg border border-[#27272A] bg-[#18181B] p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            {userMeta?.avatarUrl && !avatarBroken ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={userMeta.avatarUrl}
                alt={userMeta.fullName}
                onError={() => setAvatarBroken(true)}
                className="w-11 h-11 rounded-md border border-[#27272A] object-cover flex-shrink-0"
              />
            ) : (
              <div className="w-11 h-11 rounded-md bg-[#1F1F23] border border-[#27272A] flex items-center justify-center text-sm font-mono font-medium text-[#FAFAFA] flex-shrink-0">
                {initials || <User size={16} strokeWidth={1.5} />}
              </div>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-base font-medium tracking-tight text-[#FAFAFA] truncate">
                  {userMeta?.fullName || 'Candidate Account'}
                </h1>
                <span className="text-[11px] font-mono uppercase tracking-wider px-2 py-0.5 rounded-md border border-[#27272A] bg-[#1F1F23] text-[#A1A1AA]">
                  Candidate
                </span>
              </div>
              <p className="text-xs font-mono text-[#71717A] truncate mt-0.5">
                {userMeta?.email || 'Authenticated via Google'}
              </p>
            </div>
          </div>

          <SignOutButton />
        </section>

        {/* Assessment CTA Card */}
        <section className="rounded-lg border border-[#27272A] bg-[#18181B] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <FileText
                size={15}
                strokeWidth={1.5}
                className="text-[#A1A1AA]"
              />
              <h2 className="text-sm font-medium text-[#FAFAFA]">
                NeuroTwin Assessment
              </h2>
            </div>
            <p className="text-xs text-[#A1A1AA] max-w-xl leading-relaxed">
              {statusRecord
                ? 'Your verification intake has been submitted. You can submit an updated profile or resume an intake at any time.'
                : hasDraft
                  ? 'You have an in-progress verification intake. Resume to finish your identity check and voice interview.'
                  : 'Upload your PDF resume, sync GitHub repositories, verify identity, and complete the 4-question voice interview.'}
            </p>
          </div>

          <Link
            href="/candidate/setup"
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md text-xs font-medium bg-[#F4F4F5] text-[#09090B] hover:bg-[#E4E4E7] transition-colors duration-150 flex-shrink-0"
          >
            <span>
              {hasDraft && !statusRecord
                ? 'Resume Assessment'
                : statusRecord
                  ? 'Submit New Assessment'
                  : 'Start NeuroTwin Assessment'}
            </span>
            <ArrowRight size={14} strokeWidth={1.5} />
          </Link>
        </section>

        {/* Application Status Tracker */}
        <section className="rounded-lg border border-[#27272A] bg-[#18181B] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#27272A]">
            <div>
              <h2 className="text-sm font-medium text-[#FAFAFA]">
                Application Status
              </h2>
              <p className="text-xs text-[#71717A] mt-0.5">
                Real-time stage synced from your submitted candidate record.
              </p>
            </div>

            {statusRecord && stageInfo && (
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-mono border ${
                  stageInfo.isRejected
                    ? 'border-rose-500/25 bg-rose-500/10 text-rose-400'
                    : stageInfo.completedCount >= 3
                      ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-400'
                      : 'border-[#27272A] bg-[#1F1F23] text-[#FAFAFA]'
                }`}
              >
                <ShieldCheck size={12} strokeWidth={1.5} />
                {stageInfo.currentLabel}
              </span>
            )}
          </div>

          {!statusRecord ? (
            <div className="rounded-md border border-[#27272A] bg-[#111113] p-6 text-center space-y-2">
              <AlertCircle
                size={18}
                strokeWidth={1.5}
                className="text-[#71717A] mx-auto"
              />
              <p className="text-sm font-medium text-[#FAFAFA]">
                No assessment submitted yet
              </p>
              <p className="text-xs text-[#71717A] max-w-md mx-auto">
                Complete the NeuroTwin Assessment above to link your verified
                profile and track hiring stage updates here.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                {STAGES.map((stage, idx) => {
                  const stageNum = idx + 1;
                  const completed =
                    !stageInfo!.isRejected &&
                    stageNum <= stageInfo!.completedCount;
                  const partialBeforeReject =
                    stageInfo!.isRejected &&
                    stageNum <= stageInfo!.completedCount;
                  const isDone = completed || partialBeforeReject;

                  return (
                    <div
                      key={stage.key}
                      className={`rounded-md border p-3 space-y-1.5 ${
                        isDone
                          ? 'border-emerald-500/30 bg-emerald-500/5'
                          : 'border-[#27272A] bg-[#111113]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-mono text-[#71717A] tabular-nums">
                          0{stageNum}
                        </span>
                        {isDone ? (
                          <CheckCircle2
                            size={14}
                            strokeWidth={1.5}
                            className="text-emerald-400"
                          />
                        ) : (
                          <Clock
                            size={14}
                            strokeWidth={1.5}
                            className="text-[#71717A]"
                          />
                        )}
                      </div>
                      <p
                        className={`text-xs font-medium ${
                          isDone ? 'text-[#FAFAFA]' : 'text-[#A1A1AA]'
                        }`}
                      >
                        {stage.label}
                      </p>
                      <p className="text-[11px] text-[#71717A] leading-snug">
                        {stage.desc}
                      </p>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#27272A] text-[11px] font-mono text-[#71717A] tabular-nums">
                <span>
                  Submission: {statusRecord.full_name} (
                  {statusRecord.word_count} KB words)
                </span>
                <span>
                  Last updated:{' '}
                  {new Date(statusRecord.updated_at).toLocaleString()}
                </span>
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
