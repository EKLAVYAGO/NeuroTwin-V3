'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';

const KnowledgeGraph = dynamic(
  () => import('@/components/recruiter/KnowledgeGraph'),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-[560px] flex items-center justify-center bg-[#09090B] gap-2 text-xs font-mono text-[#A1A1AA]">
        <Loader2 size={16} strokeWidth={1.5} className="animate-spin" />
        <span>Loading skill graph...</span>
      </div>
    ),
  }
);

export default function KnowledgeGraphPage() {
  return (
    <AppShell
      breadcrumbs={[
        { label: 'Candidate Pool', href: '/recruiter/dashboard' },
        { label: 'Skill Graph' },
      ]}
      headerActions={
        <Link
          href="/recruiter/dashboard"
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border border-[#27272A] bg-[#18181B] text-[#A1A1AA] hover:text-[#FAFAFA] hover:border-[#3F3F46] transition-colors duration-150"
        >
          <ArrowLeft size={13} strokeWidth={1.5} />
          <span>Back to Pool</span>
        </Link>
      }
    >
      <div className="max-w-7xl mx-auto space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-medium tracking-tight text-[#FAFAFA]">
              Candidate Skill Graph
            </h1>
            <p className="text-xs text-[#A1A1AA]">
              Interactive mapping between verified candidate knowledge bases and
              core engineering skills.
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs font-mono text-[#A1A1AA] border border-[#27272A] bg-[#18181B] rounded-md px-3 py-1.5">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-sm bg-[#FAFAFA]" />
              Skill Node
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-sm bg-emerald-400" />
              Candidate
            </span>
          </div>
        </div>

        <div className="rounded-lg border border-[#27272A] bg-[#09090B] overflow-hidden">
          <KnowledgeGraph />
        </div>
      </div>
    </AppShell>
  );
}
