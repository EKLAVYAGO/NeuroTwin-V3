'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowRight, ShieldCheck, FileText, Code, Loader2 } from 'lucide-react';
import { fetchCandidateById } from '@/lib/db';
import { createBrowserSupabaseClient } from '@/lib/supabase/client';
import type { CandidateProfile } from '@/lib/store';
import type { UserRole } from '@/lib/supabase';

export default function SharedTwinDossierPage() {
  const params = useParams();
  const id = params.id as string;
  const [candidate, setCandidate] = useState<CandidateProfile | null>(null);
  const [viewerRole, setViewerRole] = useState<UserRole | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    try {
      const sb = createBrowserSupabaseClient();
      sb.auth.getUser().then(async ({ data: { user } }) => {
        if (!user || cancelled) return;
        const { data: prof } = await sb
          .from('profiles')
          .select('role')
          .eq('id', user.id)
          .maybeSingle();
        if (!cancelled && prof?.role) {
          setViewerRole(prof.role as UserRole);
        }
      });
    } catch {
      // ignore client lookup failures
    }
    fetchCandidateById(id)
      .then((c) => {
        if (!cancelled) {
          setCandidate(c);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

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

  if (!candidate) {
    return (
      <div className="min-h-screen bg-[#09090B] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-lg border border-[#27272A] bg-[#18181B] p-6 text-center space-y-3">
          <h1 className="text-base font-medium text-[#FAFAFA]">
            Candidate Dossier Not Found
          </h1>
          <p className="text-sm text-[#A1A1AA]">
            This verification link is invalid, restricted, or the candidate
            record was removed.
          </p>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium bg-[#F4F4F5] text-[#09090B] px-3.5 py-2 rounded-md hover:bg-[#E4E4E7] transition-colors duration-150"
          >
            <span>Return Home</span>
            <ArrowRight size={13} strokeWidth={1.5} />
          </Link>
        </div>
      </div>
    );
  }

  const psych = candidate.latestEvaluation?.psychometrics;
  const shortId = candidate.id.split('-').pop() || candidate.id.slice(0, 8);

  return (
    <div className="min-h-screen bg-[#09090B] text-[#FAFAFA] flex flex-col">
      <header className="h-12 px-6 border-b border-[#27272A] flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="w-5 h-5 rounded-md bg-[#F4F4F5] text-[#09090B] flex items-center justify-center text-[11px] font-mono font-semibold">
            N
          </span>
          <span className="text-sm font-medium tracking-tight">NeuroTwin</span>
          <span className="text-[#27272A]">/</span>
          <span className="text-xs text-[#71717A]">
            Shared Candidate Dossier
          </span>
        </div>

        {viewerRole === 'recruiter' ? (
          <Link
            href={`/recruiter/interview/${candidate.id}`}
            className="inline-flex items-center gap-1.5 text-xs font-medium bg-[#F4F4F5] text-[#09090B] px-3 py-1.5 rounded-md hover:bg-[#E4E4E7] transition-colors duration-150"
          >
            <span>Open Interview Workbench</span>
            <ArrowRight size={13} strokeWidth={1.5} />
          </Link>
        ) : (
          <Link
            href="/candidate/dashboard"
            className="inline-flex items-center gap-1.5 text-xs font-medium border border-[#27272A] bg-[#18181B] text-[#FAFAFA] px-3 py-1.5 rounded-md hover:bg-[#1F1F23] transition-colors duration-150"
          >
            <span>Back to Candidate Portal</span>
            <ArrowRight size={13} strokeWidth={1.5} />
          </Link>
        )}
      </header>

      <main className="flex-1 max-w-3xl w-full mx-auto px-6 py-8 space-y-4">
        <div className="rounded-lg border border-[#27272A] bg-[#18181B] p-5 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#27272A]">
            <div>
              <h1 className="text-xl font-medium tracking-tight text-[#FAFAFA]">
                {candidate.candidateName}
              </h1>
              <p className="text-xs font-mono text-[#71717A] mt-1 tabular-nums">
                {candidate.currentRole ||
                  psych?.recommended_role ||
                  'Verified Candidate'}{' '}
                · Stage: {candidate.pipelineStatus || 'Applied'} · ID {shortId}
              </p>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 text-[11px] font-mono px-2 py-0.5 rounded-md border ${
                candidate.isGhost
                  ? 'bg-amber-500/10 border-amber-500/25 text-amber-400'
                  : 'bg-emerald-500/10 border-emerald-500/25 text-emerald-400'
              }`}
            >
              <ShieldCheck size={12} strokeWidth={1.5} />
              {candidate.isGhost ? 'Unverified Ghost' : 'Verified Twin'}
            </span>
          </div>

          <div className="space-y-1.5">
            <h2 className="text-[11px] font-mono uppercase tracking-wider text-[#71717A] flex items-center gap-1.5">
              <FileText size={12} strokeWidth={1.5} />
              <span>Resume Summary</span>
            </h2>
            <p className="text-sm text-[#A1A1AA] leading-relaxed whitespace-pre-wrap">
              {candidate.resumeText}
            </p>
          </div>

          {candidate.githubData && (
            <div className="pt-4 border-t border-[#27272A] space-y-1.5">
              <h2 className="text-[11px] font-mono uppercase tracking-wider text-[#71717A] flex items-center gap-1.5">
                <Code size={12} strokeWidth={1.5} />
                <span>GitHub Footprint</span>
              </h2>
              <pre className="text-xs font-mono text-[#A1A1AA] whitespace-pre-wrap bg-[#111113] border border-[#27272A] rounded-md p-3">
                {candidate.githubData}
              </pre>
            </div>
          )}

          {psych && !psych.personality_archetype?.startsWith('Unavailable') && (
            <div className="pt-4 border-t border-[#27272A] space-y-1.5">
              <h2 className="text-[11px] font-mono uppercase tracking-wider text-[#71717A]">
                Behavioral Assessment · {psych.personality_archetype}
              </h2>
              <p className="text-sm text-[#A1A1AA] leading-relaxed">
                {psych.detailed_summary}
              </p>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
