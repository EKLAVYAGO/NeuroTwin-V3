'use client';

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import {
  Users,
  Plus,
  Trash2,
  Shield,
  Zap,
  Scale,
  X,
  AlertTriangle,
  Database,
  RefreshCw,
  ArrowUpRight,
  Globe,
  Activity,
} from 'lucide-react';
import { getAllCandidates, type CandidateProfile } from '@/lib/store';
import {
  createCandidate,
  deleteCandidate,
  fetchAllCandidates,
  onDbWarning,
  saveEvaluation,
  seedDemoCandidatesToSupabase,
} from '@/lib/db';
import { AppShell } from '@/components/layout/AppShell';

const KNOWN_SKILLS = [
  'Go',
  'TypeScript',
  'React',
  'Next.js',
  'Python',
  'Kubernetes',
  'Terraform',
  'AWS',
  'Kafka',
  'gRPC',
  'PyTorch',
  'LangChain',
  'NLP',
  'WebGL',
  'Node.js',
];

function extractSkills(candidate: CandidateProfile): string[] {
  const hay =
    `${candidate.resumeText} ${candidate.githubData || ''}`.toLowerCase();
  return KNOWN_SKILLS.filter((s) => hay.includes(s.toLowerCase())).slice(0, 4);
}

function getPipelineBadgeStyle(status?: string): string {
  switch (status) {
    case 'Shortlisted':
    case 'Hired':
      return 'text-emerald-400 bg-emerald-500/10 border-emerald-500/25';
    case 'Round 2':
      return 'text-blue-400 bg-blue-500/10 border-blue-500/25';
    case 'Rejected':
      return 'text-rose-400 bg-rose-500/10 border-rose-500/25';
    default:
      return 'text-[#A1A1AA] bg-[#1F1F23] border-[#27272A]';
  }
}

function computeTrustScore(candidate: CandidateProfile): number {
  let score = 60;
  if (candidate.resumeText?.trim().length > 40) score += 15;
  if (candidate.fullTranscript?.trim().length > 40 && !candidate.isGhost)
    score += 15;
  if (candidate.githubData?.trim()) score += 10;
  if (candidate.isGhost) score -= 20;
  if (candidate.proctorWarning) score -= 18;
  return Math.max(20, Math.min(100, score));
}

export default function RecruiterDashboardPage() {
  const [candidates, setCandidates] = useState<CandidateProfile[]>([]);
  const [biasShield, setBiasShield] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [jdText, setJdText] = useState('');
  const [isRanking, setIsRanking] = useState(false);
  const [jdScores, setJdScores] = useState<Record<string, number>>({});
  const [selectedToCompare, setSelectedToCompare] = useState<string[]>([]);
  const [showCompare, setShowCompare] = useState(false);

  const [ghostUrl, setGhostUrl] = useState('');
  const [isGhosting, setIsGhosting] = useState(false);

  const [dbWarning, setDbWarning] = useState<string | null>(null);
  const [isSyncingDb, setIsSyncingDb] = useState(false);
  const [isSeedingDemo, setIsSeedingDemo] = useState(false);

  const syncFromSupabase = async () => {
    setIsSyncingDb(true);
    const list = await fetchAllCandidates();
    setCandidates(list);
    setJdScores((prev) => {
      const merged = { ...prev };
      list.forEach((c) => {
        if (
          typeof c.latestEvaluation?.jd_match?.score === 'number' &&
          merged[c.id] === undefined
        ) {
          merged[c.id] = c.latestEvaluation.jd_match.score;
        }
      });
      return merged;
    });
    setIsSyncingDb(false);
  };

  useEffect(() => {
    setCandidates(getAllCandidates());
    const unsub = onDbWarning((warn) => setDbWarning(warn));
    void syncFromSupabase();
    return () => unsub();
  }, []);

  const handleSeedDemo = async () => {
    setIsSeedingDemo(true);
    await seedDemoCandidatesToSupabase();
    await syncFromSupabase();
    setIsSeedingDemo(false);
  };

  const handleRemove = async (id: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    await deleteCandidate(id);
    setCandidates(getAllCandidates());
    setSelectedToCompare((prev) => prev.filter((x) => x !== id));
  };

  const handleRank = async () => {
    if (!jdText.trim() || candidates.length === 0) return;
    setIsRanking(true);
    try {
      const res = await fetch('/api/twin/rank', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jd: jdText, candidates }),
      });
      const data = await res.json();
      if (Array.isArray(data)) {
        const scoreMap: Record<string, number> = {};
        data.forEach((item: { id: string; score: number }) => {
          scoreMap[item.id] = item.score;
        });
        setJdScores(scoreMap);
        await Promise.all(
          data.map((item: { id: string; score: number }) =>
            saveEvaluation(item.id, {
              jd_match: {
                score: item.score,
                jdSnippet: jdText.slice(0, 140),
                updatedAt: new Date().toISOString(),
              },
            })
          )
        );
      }
    } catch (e) {
      console.error(e);
    }
    setIsRanking(false);
  };

  const handleGhostTwin = async () => {
    if (!ghostUrl.trim()) return;
    setIsGhosting(true);
    try {
      const res = await fetch('/api/twin/ghost', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: ghostUrl }),
      });
      const data = await res.json();

      if (data && data.candidateName) {
        await createCandidate({
          candidateName: data.candidateName,
          fileName: ghostUrl,
          resumeText: data.resumeText || '',
          fullTranscript: '(No audio recorded - auto-sourced ghost twin)',
          githubData: data.githubData || '',
          uploadedAt: new Date().toISOString(),
          isGhost: true,
        });
        setGhostUrl('');
        setCandidates(getAllCandidates());
      } else {
        alert(data.error || 'Failed to generate Ghost Twin');
      }
    } catch (e) {
      console.error(e);
      alert('Internal error parsing Ghost Twin URL');
    }
    setIsGhosting(false);
  };

  const toggleCompare = (id: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setSelectedToCompare((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 2) return [prev[1], id];
      return [...prev, id];
    });
  };

  const filteredCandidates = useMemo(() => {
    const base =
      statusFilter === 'All'
        ? candidates
        : candidates.filter(
            (c) => (c.pipelineStatus || 'Applied') === statusFilter
          );
    return [...base].sort((a, b) => {
      const scoreA = jdScores[a.id] ?? -1;
      const scoreB = jdScores[b.id] ?? -1;
      if (scoreA !== scoreB) return scoreB - scoreA;
      return (
        new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime()
      );
    });
  }, [candidates, statusFilter, jdScores]);

  const stats = useMemo(() => {
    const total = candidates.length;
    const verified = candidates.filter((c) => !c.isGhost).length;
    const advancing = candidates.filter((c) =>
      ['Shortlisted', 'Round 2', 'Hired'].includes(c.pipelineStatus || '')
    ).length;
    const flagged = candidates.filter((c) => c.proctorWarning).length;
    const avgTrust =
      total > 0
        ? Math.round(
            candidates.reduce((acc, c) => acc + computeTrustScore(c), 0) / total
          )
        : 0;
    return { total, verified, advancing, flagged, avgTrust };
  }, [candidates]);

  const recentActivity = useMemo(() => {
    return candidates
      .flatMap((c) => {
        const maskedLabel = `Candidate [${c.id.split('-').pop()}]`;
        return (c.activityLogs || []).map((log) => ({
          ...log,
          candidateName: biasShield ? maskedLabel : c.candidateName,
          description: biasShield
            ? log.description.split(c.candidateName).join(maskedLabel)
            : log.description,
        }));
      })
      .sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      )
      .slice(0, 5);
  }, [candidates, biasShield]);

  const timeAgo = (iso: string) => {
    const diff = Date.now() - new Date(iso).getTime();
    const m = Math.floor(diff / 60000);
    if (m < 1) return 'just now';
    if (m < 60) return `${m}m ago`;
    if (m < 1440) return `${Math.floor(m / 60)}h ago`;
    return `${Math.floor(m / 1440)}d ago`;
  };

  return (
    <AppShell
      breadcrumbs={[
        { label: 'Workspace', href: '/recruiter/dashboard' },
        { label: 'Candidate Pool' },
      ]}
      biasShield={biasShield}
      onToggleBiasShield={() => setBiasShield((v) => !v)}
      headerActions={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleSeedDemo}
            disabled={isSeedingDemo}
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border border-[#27272A] bg-[#18181B] text-[#A1A1AA] hover:text-[#FAFAFA] hover:border-[#3F3F46] transition-colors duration-150 disabled:opacity-50"
          >
            <Database size={13} strokeWidth={1.5} />
            <span>{isSeedingDemo ? 'Seeding...' : 'Seed Demo'}</span>
          </button>
          <button
            type="button"
            onClick={syncFromSupabase}
            disabled={isSyncingDb}
            aria-label="Sync candidates from Supabase"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border border-[#27272A] bg-[#18181B] text-[#A1A1AA] hover:text-[#FAFAFA] hover:border-[#3F3F46] transition-colors duration-150 disabled:opacity-50"
          >
            <RefreshCw
              size={13}
              strokeWidth={1.5}
              className={isSyncingDb ? 'animate-spin' : ''}
            />
            <span className="hidden md:inline">Sync</span>
          </button>
          <button
            type="button"
            onClick={() => {
              const el = document.getElementById('ghost-url-input');
              el?.focus();
              el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium bg-[#F4F4F5] text-[#09090B] hover:bg-[#E4E4E7] transition-colors duration-150"
          >
            <Plus size={14} strokeWidth={1.5} />
            <span>Import Candidate</span>
          </button>
        </div>
      }
    >
      <div className="max-w-7xl mx-auto space-y-4">
        {/* Offline / Supabase Warning Banner */}
        {dbWarning && (
          <div className="rounded-md border border-amber-500/30 bg-amber-500/10 px-3.5 py-2 flex items-center justify-between text-xs text-amber-300">
            <span className="flex items-center gap-2 font-mono">
              <AlertTriangle
                size={14}
                strokeWidth={1.5}
                className="text-amber-400 flex-shrink-0"
              />
              {dbWarning}
            </span>
            <button
              type="button"
              onClick={() => setDbWarning(null)}
              aria-label="Dismiss warning"
              className="text-amber-400 hover:text-amber-200 ml-3"
            >
              <X size={14} strokeWidth={1.5} />
            </button>
          </div>
        )}

        {/* Compact Horizontal KPI Strip */}
        <section
          aria-label="Recruitment metrics"
          className="rounded-lg border border-[#27272A] bg-[#18181B] grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-[#27272A]"
        >
          {[
            { label: 'Total Pool', value: stats.total, sub: 'candidates' },
            {
              label: 'Verified Twins',
              value: stats.verified,
              sub: 'live intake',
            },
            {
              label: 'Advancing',
              value: stats.advancing,
              sub: 'shortlisted / R2',
            },
            {
              label: 'Avg Trust Score',
              value: `${stats.avgTrust}%`,
              sub: 'composite',
            },
            { label: 'Flagged', value: stats.flagged, sub: 'proctor alerts' },
          ].map((kpi) => (
            <div key={kpi.label} className="px-4 py-3 flex flex-col gap-0.5">
              <span className="text-[11px] font-medium uppercase tracking-wider text-[#71717A]">
                {kpi.label}
              </span>
              <div className="flex items-baseline gap-2">
                <span className="text-lg font-medium font-mono text-[#FAFAFA] tabular-nums">
                  {kpi.value}
                </span>
                <span className="text-[11px] text-[#71717A]">{kpi.sub}</span>
              </div>
            </div>
          ))}
        </section>

        {/* Main Workspace Split: Candidate Table + Operational Rail */}
        <div className="flex flex-col xl:flex-row gap-4 items-start">
          {/* Left: Candidate Pool Table */}
          <div className="flex-1 min-w-0 w-full space-y-3">
            {/* Filter & Compare Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1">
                {['All', 'Applied', 'Shortlisted', 'Round 2', 'Rejected'].map(
                  (st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatusFilter(st)}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors duration-150 ${
                        statusFilter === st
                          ? 'bg-[#27272A] text-[#FAFAFA]'
                          : 'text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-[#18181B]'
                      }`}
                    >
                      {st}
                    </button>
                  )
                )}
              </div>

              <div className="flex items-center gap-2">
                {selectedToCompare.length > 0 && (
                  <span className="text-[11px] font-mono text-[#71717A] tabular-nums">
                    {selectedToCompare.length}/2 selected
                  </span>
                )}
                {selectedToCompare.length === 2 && (
                  <button
                    type="button"
                    onClick={() => setShowCompare(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium bg-[#F4F4F5] text-[#09090B] hover:bg-[#E4E4E7] transition-colors duration-150"
                  >
                    <Scale size={13} strokeWidth={1.5} />
                    <span>Compare Candidates</span>
                  </button>
                )}
              </div>
            </div>

            {filteredCandidates.length > 0 ? (
              <div className="rounded-lg border border-[#27272A] bg-[#18181B] overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#27272A] bg-[#1F1F23] text-[11px] font-medium uppercase tracking-wider text-[#71717A]">
                        <th className="py-2.5 px-3">Candidate</th>
                        <th className="py-2.5 px-2.5 hidden 2xl:table-cell">
                          Skills
                        </th>
                        <th className="py-2.5 px-2.5">Status</th>
                        <th className="py-2.5 px-2.5 text-right">Trust</th>
                        <th className="py-2.5 px-2.5 text-right">Match</th>
                        <th className="py-2.5 px-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#27272A]">
                      {filteredCandidates.map((c) => {
                        const shortId =
                          c.id.split('-').pop() || c.id.slice(0, 8);
                        const displayName = biasShield
                          ? `Candidate [${shortId}]`
                          : c.candidateName;
                        const roleLabel =
                          c.currentRole ||
                          c.latestEvaluation?.psychometrics?.recommended_role ||
                          'Engineering Candidate';
                        const skills = extractSkills(c);
                        const trust = computeTrustScore(c);
                        const jdScore = jdScores[c.id];
                        const isCompare = selectedToCompare.includes(c.id);

                        return (
                          <tr
                            key={c.id}
                            className="hover:bg-[#1F1F23] transition-colors duration-150 group"
                          >
                            {/* Candidate + Role + Skills */}
                            <td className="py-3 px-3">
                              <Link
                                href={`/recruiter/interview/${c.id}`}
                                className="flex items-start gap-2.5 min-w-0"
                              >
                                <span className="w-7 h-7 mt-0.5 rounded-md bg-[#1F1F23] border border-[#27272A] flex items-center justify-center text-xs font-mono font-medium text-[#A1A1AA] flex-shrink-0">
                                  {biasShield ? (
                                    <Shield size={13} strokeWidth={1.5} />
                                  ) : (
                                    c.candidateName.charAt(0).toUpperCase()
                                  )}
                                </span>
                                <div className="min-w-0 space-y-1">
                                  <p className="text-sm font-medium text-[#FAFAFA] truncate group-hover:underline">
                                    {displayName}
                                  </p>
                                  <p className="text-xs text-[#A1A1AA] truncate max-w-[230px]">
                                    {roleLabel}
                                  </p>
                                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono text-[#71717A] tabular-nums">
                                    <span>{shortId}</span>
                                    <span>·</span>
                                    <span>{timeAgo(c.uploadedAt)}</span>
                                    {skills.slice(0, 3).map((skill) => (
                                      <span
                                        key={skill}
                                        className="2xl:hidden text-[10px] px-1.5 py-0 rounded bg-[#111113] border border-[#27272A] text-[#A1A1AA]"
                                      >
                                        {skill}
                                      </span>
                                    ))}
                                  </div>
                                </div>
                              </Link>
                            </td>

                            {/* Skills (2XL+ column) */}
                            <td className="py-3 px-2.5 hidden 2xl:table-cell">
                              <div className="flex flex-wrap gap-1 max-w-[180px]">
                                {skills.length > 0 ? (
                                  skills.map((skill) => (
                                    <span
                                      key={skill}
                                      className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-[#111113] border border-[#27272A] text-[#A1A1AA]"
                                    >
                                      {skill}
                                    </span>
                                  ))
                                ) : (
                                  <span className="text-xs text-[#71717A]">
                                    —
                                  </span>
                                )}
                              </div>
                            </td>

                            {/* Verification + Stage */}
                            <td className="py-3 px-2.5">
                              <div className="flex flex-wrap items-center gap-1">
                                {c.isGhost ? (
                                  <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-mono border border-amber-500/25 bg-amber-500/10 text-amber-400">
                                    Ghost
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-mono border border-emerald-500/25 bg-emerald-500/10 text-emerald-400">
                                    Verified
                                  </span>
                                )}
                                <span
                                  className={`inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-mono border ${getPipelineBadgeStyle(
                                    c.pipelineStatus
                                  )}`}
                                >
                                  {c.pipelineStatus || 'Applied'}
                                </span>
                                {c.proctorWarning && (
                                  <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-mono border border-rose-500/25 bg-rose-500/10 text-rose-400">
                                    Flagged
                                  </span>
                                )}
                              </div>
                            </td>

                            {/* Trust Score */}
                            <td className="py-3 px-2.5 text-right font-mono text-xs text-[#FAFAFA] tabular-nums whitespace-nowrap">
                              {trust}%
                            </td>

                            {/* JD Match */}
                            <td className="py-3 px-2.5 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                              {jdScore !== undefined ? (
                                <span
                                  className={
                                    jdScore >= 75
                                      ? 'text-emerald-400 font-medium'
                                      : jdScore >= 50
                                        ? 'text-amber-400'
                                        : 'text-[#A1A1AA]'
                                  }
                                >
                                  {jdScore}%
                                </span>
                              ) : (
                                <span className="text-[#71717A]">—</span>
                              )}
                            </td>

                            {/* Actions */}
                            <td className="py-3 px-3 text-right whitespace-nowrap">
                              <div className="inline-flex items-center justify-end gap-1">
                                <button
                                  type="button"
                                  onClick={(e) => toggleCompare(c.id, e)}
                                  aria-label={`Select ${displayName} to compare`}
                                  aria-pressed={isCompare}
                                  title="Compare candidate"
                                  className={`p-1.5 rounded-md border text-xs transition-colors duration-150 ${
                                    isCompare
                                      ? 'bg-[#F4F4F5] border-[#F4F4F5] text-[#09090B]'
                                      : 'bg-[#111113] border-[#27272A] text-[#A1A1AA] hover:text-[#FAFAFA] hover:border-[#3F3F46]'
                                  }`}
                                >
                                  <Scale size={13} strokeWidth={1.5} />
                                </button>
                                <Link
                                  href={`/recruiter/interview/${c.id}`}
                                  aria-label={`Open ${displayName}`}
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[#27272A] bg-[#111113] text-xs font-medium text-[#FAFAFA] hover:bg-[#27272A] hover:border-[#3F3F46] transition-colors duration-150"
                                >
                                  <span>Open</span>
                                  <ArrowUpRight size={12} strokeWidth={1.5} />
                                </Link>
                                <button
                                  type="button"
                                  onClick={(e) => handleRemove(c.id, e)}
                                  aria-label={`Remove ${displayName}`}
                                  title="Remove candidate"
                                  className="p-1.5 rounded-md border border-[#27272A] bg-[#111113] text-[#71717A] hover:text-rose-400 hover:border-rose-500/30 hover:bg-rose-500/10 transition-colors duration-150"
                                >
                                  <Trash2 size={13} strokeWidth={1.5} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <div className="rounded-lg border border-[#27272A] bg-[#18181B] p-12 text-center">
                <div className="w-10 h-10 rounded-md bg-[#1F1F23] border border-[#27272A] flex items-center justify-center mx-auto mb-3 text-[#71717A]">
                  <Users size={18} strokeWidth={1.5} />
                </div>
                <h2 className="text-sm font-medium text-[#FAFAFA] mb-1">
                  No candidates match this view
                </h2>
                <p className="text-xs text-[#71717A] mb-5 max-w-sm mx-auto">
                  Onboard a candidate, generate a profile from a URL, or seed
                  demo candidates into Supabase.
                </p>
                <button
                  type="button"
                  onClick={handleSeedDemo}
                  disabled={isSeedingDemo}
                  className="inline-flex items-center gap-2 text-xs font-medium bg-[#F4F4F5] text-[#09090B] hover:bg-[#E4E4E7] px-3.5 py-2 rounded-md transition-colors duration-150 disabled:opacity-50"
                >
                  <Database size={13} strokeWidth={1.5} />
                  <span>
                    {isSeedingDemo
                      ? 'Seeding Demo Candidates...'
                      : 'Seed Demo Candidates to Supabase'}
                  </span>
                </button>
              </div>
            )}
          </div>

          {/* Right: Operational Rail */}
          <aside className="w-full xl:w-[320px] flex-shrink-0 space-y-4">
            {/* JD Auto-Match */}
            <div className="rounded-lg border border-[#27272A] bg-[#18181B] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Zap size={15} strokeWidth={1.5} className="text-[#A1A1AA]" />
                  <h2 className="text-sm font-medium text-[#FAFAFA]">
                    JD Match Ranking
                  </h2>
                </div>
                <span className="text-[11px] font-mono text-[#71717A]">
                  0–100
                </span>
              </div>
              <textarea
                value={jdText}
                onChange={(e) => setJdText(e.target.value)}
                placeholder="Paste job description requirements to rank the pool..."
                rows={5}
                className="w-full rounded-md border border-[#27272A] bg-[#09090B] p-2.5 text-xs text-[#FAFAFA] placeholder:text-[#71717A] resize-none focus:outline-none focus:border-[#3F3F46] transition-colors duration-150"
              />
              <button
                type="button"
                onClick={handleRank}
                disabled={isRanking || !jdText.trim()}
                className="w-full py-2 px-3 rounded-md text-xs font-medium bg-[#F4F4F5] text-[#09090B] hover:bg-[#E4E4E7] disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-150"
              >
                {isRanking ? 'Evaluating Pool...' : 'Rank Candidates'}
              </button>
            </div>

            {/* Ghost Auto-Sourcer */}
            <div className="rounded-lg border border-[#27272A] bg-[#18181B] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Globe
                    size={15}
                    strokeWidth={1.5}
                    className="text-[#A1A1AA]"
                  />
                  <h2 className="text-sm font-medium text-[#FAFAFA]">
                    URL Profile Import
                  </h2>
                </div>
                <span className="text-[11px] font-mono text-amber-400">
                  Unverified
                </span>
              </div>
              <p className="text-xs text-[#71717A]">
                Extract a Ghost Twin profile from a public GitHub or portfolio
                URL.
              </p>
              <input
                id="ghost-url-input"
                type="text"
                value={ghostUrl}
                onChange={(e) => setGhostUrl(e.target.value)}
                placeholder="https://github.com/torvalds"
                className="w-full rounded-md border border-[#27272A] bg-[#09090B] px-2.5 py-2 text-xs font-mono text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none focus:border-[#3F3F46] transition-colors duration-150"
              />
              <button
                type="button"
                onClick={handleGhostTwin}
                disabled={isGhosting || !ghostUrl.trim()}
                className="w-full py-2 px-3 rounded-md text-xs font-medium border border-[#27272A] bg-[#1F1F23] text-[#FAFAFA] hover:bg-[#27272A] hover:border-[#3F3F46] disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-150"
              >
                {isGhosting ? 'Importing Profile...' : 'Import Ghost Twin'}
              </button>
            </div>

            {/* Recent Activity */}
            <div className="rounded-lg border border-[#27272A] bg-[#18181B] p-4 space-y-3">
              <div className="flex items-center gap-2">
                <Activity
                  size={15}
                  strokeWidth={1.5}
                  className="text-[#A1A1AA]"
                />
                <h2 className="text-sm font-medium text-[#FAFAFA]">
                  Recent Activity
                </h2>
              </div>
              {recentActivity.length === 0 ? (
                <p className="text-xs text-[#71717A]">
                  No recorded pipeline events yet.
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {recentActivity.map((log) => (
                    <li
                      key={log.id}
                      className="border-l-2 border-[#27272A] pl-2.5 space-y-0.5"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                        <span className="text-[#A1A1AA] truncate">
                          {log.candidateName}
                        </span>
                        <span className="text-[#71717A] tabular-nums flex-shrink-0">
                          {timeAgo(log.created_at)}
                        </span>
                      </div>
                      <p className="text-xs text-[#71717A] line-clamp-2">
                        {log.description}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </aside>
        </div>
      </div>

      {/* Candidate Comparison Modal */}
      {showCompare && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75"
          role="dialog"
          aria-modal="true"
          aria-label="Candidate Comparison"
          onClick={() => setShowCompare(false)}
        >
          <div
            className="max-w-3xl w-full rounded-lg border border-[#3F3F46] bg-[#18181B] p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#27272A] pb-3">
              <div className="flex items-center gap-2">
                <Scale size={16} strokeWidth={1.5} className="text-[#A1A1AA]" />
                <h2 className="text-base font-medium tracking-tight text-[#FAFAFA]">
                  Candidate Comparison
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowCompare(false)}
                aria-label="Close comparison"
                className="p-1 rounded-md text-[#71717A] hover:text-[#FAFAFA] hover:bg-[#27272A] transition-colors duration-150"
              >
                <X size={16} strokeWidth={1.5} />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {selectedToCompare.map((cid) => {
                const c = candidates.find((cand) => cand.id === cid);
                if (!c) return null;
                const metrics = c.latestEvaluation?.psychometrics?.metrics;
                const avgScore = metrics
                  ? Math.round(
                      Object.values(metrics).reduce((a, b) => a + b, 0) /
                        Object.values(metrics).length
                    )
                  : null;
                return (
                  <div
                    key={c.id}
                    className="p-4 border border-[#27272A] rounded-lg bg-[#111113] space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-medium text-[#FAFAFA]">
                          {biasShield
                            ? `Candidate [${c.id.split('-').pop()}]`
                            : c.candidateName}
                        </h3>
                        <p className="text-xs font-mono text-[#71717A] mt-0.5 tabular-nums">
                          {c.pipelineStatus || 'Applied'} · Trust{' '}
                          {computeTrustScore(c)}% · {c.wordCount} KB words
                        </p>
                      </div>
                      {jdScores[c.id] !== undefined && (
                        <span className="text-xs font-mono px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 tabular-nums">
                          JD {jdScores[c.id]}%
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-[#A1A1AA] leading-relaxed line-clamp-3">
                      {c.resumeText}
                    </p>

                    {metrics ? (
                      <div className="grid grid-cols-2 gap-2 pt-3 border-t border-[#27272A] text-xs font-mono tabular-nums">
                        <div className="text-[#A1A1AA]">
                          Tech Depth:{' '}
                          <span className="text-[#FAFAFA]">
                            {metrics.technical_depth}
                          </span>
                        </div>
                        <div className="text-[#A1A1AA]">
                          Sys Design:{' '}
                          <span className="text-[#FAFAFA]">
                            {metrics.system_design}
                          </span>
                        </div>
                        <div className="text-[#A1A1AA]">
                          Prob Solving:{' '}
                          <span className="text-[#FAFAFA]">
                            {metrics.problem_solving}
                          </span>
                        </div>
                        <div className="text-[#A1A1AA]">
                          Radar Avg:{' '}
                          <span className="text-emerald-400">{avgScore}%</span>
                        </div>
                      </div>
                    ) : (
                      <p className="text-[11px] font-mono text-[#71717A] pt-3 border-t border-[#27272A]">
                        Open Interview Analysis to compute 8-axis radar scores.
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
