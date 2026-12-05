'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import QRCode from 'react-qr-code';
import {
  ShieldCheck,
  AlertCircle,
  Mic,
  MicOff,
  Quote,
  FileText,
  Send,
  Loader2,
  Volume2,
  VolumeX,
  Clock,
  Activity,
  Flag,
  ScanLine,
  Play,
  Pause,
  ExternalLink,
  X,
  Code,
  Star,
  GitFork,
  AlertTriangle,
  CheckCircle2,
  Save,
  Download,
  Share2,
} from 'lucide-react';
import {
  Radar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';

import { AppShell } from '@/components/layout/AppShell';
import { getCandidate, type CandidateProfile } from '@/lib/store';
import {
  fetchCandidateById,
  fetchTwinMessages,
  logActivity,
  onDbWarning,
  saveEvaluation,
  saveTwinMessage,
  updateCandidateNotes,
  updateCandidateStatus,
} from '@/lib/db';
import { useSpeechRecognition } from '@/hooks/useSpeechRecognition';
import { generateId, generateUUID, formatTime } from '@/lib/utils';
import { VOICE_IDS } from '@/types';
import type {
  ActivityLogEntry,
  TwinMessage,
  EvidenceItem,
  MicState,
  TwinChatResponse,
  SourceType,
  AnalyticsResponse,
  PipelineStatus,
} from '@/types';

function SourceBadge({ source }: { source: SourceType }) {
  if (source === 'Resume') {
    return (
      <span className="inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#1F1F23] border border-[#27272A] text-[#A1A1AA]">
        <FileText size={10} strokeWidth={1.5} />
        Resume
      </span>
    );
  }
  if (source === 'Live Interview') {
    return (
      <span className="inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/25 text-emerald-400">
        <Mic size={10} strokeWidth={1.5} />
        Live Interview
      </span>
    );
  }
  if (source === 'GitHub') {
    return (
      <span className="inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded bg-blue-500/10 border border-blue-500/25 text-blue-400">
        <Code size={10} strokeWidth={1.5} />
        GitHub
      </span>
    );
  }
  return null;
}

export default function InterviewPage() {
  const params = useParams();
  const id = params.id as string;

  const [candidate, setCandidate] = useState<CandidateProfile | null>(null);
  const [messages, setMessages] = useState<TwinMessage[]>([]);
  const [evidenceItems, setEvidenceItems] = useState<EvidenceItem[]>([]);
  const [micState, setMicState] = useState<MicState>('idle');
  const [isLoading, setIsLoading] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [voiceGender, setVoiceGender] = useState<'male' | 'female'>('male');
  const [textInput, setTextInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [biasShield, setBiasShield] = useState(false);

  const [activeTab, setActiveTab] = useState<'chat' | 'analytics'>('chat');
  const [mobilePane, setMobilePane] = useState<'chat' | 'evidence'>('chat');
  const [analytics, setAnalytics] = useState<AnalyticsResponse | null>(null);
  const [isLoadingAnalytics, setIsLoadingAnalytics] = useState(false);
  const [dbWarning, setDbWarning] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [pipelineStatus, setPipelineStatus] = useState<string>('Applied');
  const [recruiterNotes, setRecruiterNotes] = useState<string>('');
  const [isSavingNotes, setIsSavingNotes] = useState(false);
  const [activityLogs, setActivityLogs] = useState<ActivityLogEntry[]>([]);

  const bottomRef = useRef<HTMLDivElement>(null);
  const historyRef = useRef<{ role: string; content: string }[]>([]);

  const {
    transcript,
    isListening,
    startListening,
    stopListening,
    resetTranscript,
  } = useSpeechRecognition();

  useEffect(() => {
    const unsub = onDbWarning((warn) => setDbWarning(warn));
    let cancelled = false;

    const hydrate = async () => {
      const local = getCandidate(id);
      if (local && !cancelled) {
        setCandidate(local);
        setPipelineStatus(local.pipelineStatus || 'Applied');
        setRecruiterNotes(local.recruiterNotes || '');
        if (
          local.latestEvaluation?.psychometrics &&
          !local.latestEvaluation.psychometrics.personality_archetype?.startsWith(
            'Unavailable'
          )
        ) {
          setAnalytics(local.latestEvaluation.psychometrics);
        }
        if (local.activityLogs) {
          setActivityLogs(local.activityLogs);
        }
      }

      const remote = await fetchCandidateById(id);
      if (cancelled) return;

      const resolved = remote || local;
      if (!resolved) {
        setNotFound(true);
        return;
      }

      setCandidate(resolved);
      setPipelineStatus(resolved.pipelineStatus || 'Applied');
      setRecruiterNotes(resolved.recruiterNotes || '');
      if (
        resolved.latestEvaluation?.psychometrics &&
        !resolved.latestEvaluation.psychometrics.personality_archetype?.startsWith(
          'Unavailable'
        )
      ) {
        setAnalytics(resolved.latestEvaluation.psychometrics);
      }
      if (resolved.activityLogs) {
        setActivityLogs(resolved.activityLogs);
      }

      const loadedMessages = await fetchTwinMessages(resolved.id);
      if (cancelled) return;

      if (loadedMessages.length > 0) {
        setMessages(loadedMessages);
        historyRef.current = loadedMessages.slice(-8).map((m) => ({
          role: m.role === 'recruiter' ? 'recruiter' : 'twin',
          content: m.content,
        }));

        const rebuiltEvidence: EvidenceItem[] = [];
        for (let i = 0; i < loadedMessages.length; i++) {
          const msg = loadedMessages[i];
          if (msg.role !== 'recruiter' && msg.evidenceQuote?.trim()) {
            const prevRecruiter = loadedMessages
              .slice(0, i)
              .reverse()
              .find((m) => m.role === 'recruiter');
            rebuiltEvidence.push({
              id: msg.id,
              question: prevRecruiter?.content || 'Interview inquiry',
              evidenceQuote: msg.evidenceQuote,
              sourceType: msg.sourceType || 'Unknown',
              timestamp: msg.timestamp,
            });
          }
        }
        setEvidenceItems(rebuiltEvidence);
      }
    };

    void hydrate();
    return () => {
      cancelled = true;
      unsub();
    };
  }, [id]);

  useEffect(() => {
    if (activeTab === 'chat') {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isLoading, activeTab]);

  const [githubRepos, setGithubRepos] = useState<any[]>([]);
  const [isFetchingRepos, setIsFetchingRepos] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const shareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/t/${candidate?.id || 'demo'}`
      : '';

  useEffect(() => {
    if (
      activeTab === 'analytics' &&
      candidate?.githubUsername &&
      githubRepos.length === 0 &&
      !isFetchingRepos
    ) {
      const fetchRepos = async () => {
        setIsFetchingRepos(true);
        try {
          const res = await fetch('/api/twin/github', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: candidate.githubUsername }),
          });
          const data = await res.json();
          if (Array.isArray(data)) setGithubRepos(data);
        } catch (err) {
          console.error(err);
        }
        setIsFetchingRepos(false);
      };
      fetchRepos();
    }
  }, [activeTab, candidate, githubRepos.length, isFetchingRepos]);

  const [culture, setCulture] = useState('Startup');
  const [synergyData, setSynergyData] = useState<any>(null);
  const [handoffData, setHandoffData] = useState<any>(null);
  const [emailData, setEmailData] = useState<any>(null);
  const [isRunningToolkit, setIsRunningToolkit] = useState(false);

  const runToolkit = async (action: string) => {
    if (!candidate || !analytics) return;
    setIsRunningToolkit(true);
    try {
      const res = await fetch('/api/twin/toolkit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          candidateBase: candidate.candidateKnowledgeBase,
          analyticsContext: analytics.metrics,
          culture,
        }),
      });
      const data = await res.json();
      if (action === 'synergy') {
        setSynergyData(data);
        await saveEvaluation(candidate.id, {
          hire_recommendation: { synergy: data, culture },
        });
      }
      if (action === 'handoff') {
        setHandoffData(data);
        await logActivity(
          candidate.id,
          'toolkit_handoff',
          'Generated hiring manager handoff questions.'
        );
      }
      if (action === 'email') {
        setEmailData(data);
        await logActivity(
          candidate.id,
          'round2_email_drafted',
          `Drafted Round-2 outreach email: "${data.subject || 'Next Steps'}".`
        );
      }
    } catch (e) {
      console.error(e);
    }
    setIsRunningToolkit(false);
  };

  const handleStatusChange = async (newStatus: PipelineStatus) => {
    if (!candidate) return;
    setPipelineStatus(newStatus);
    await updateCandidateStatus(candidate.id, newStatus);
    const updated = await fetchCandidateById(candidate.id);
    if (updated?.activityLogs) setActivityLogs(updated.activityLogs);
  };

  const handleSaveNotes = async () => {
    if (!candidate) return;
    setIsSavingNotes(true);
    await updateCandidateNotes(candidate.id, recruiterNotes);
    const updated = await fetchCandidateById(candidate.id);
    if (updated?.activityLogs) setActivityLogs(updated.activityLogs);
    setIsSavingNotes(false);
  };

  const exportPDF = async () => {
    if (typeof window === 'undefined') return;
    try {
      const html2pdf = (await import('html2pdf.js')).default;
      const element = document.getElementById('exportable-dossier');
      if (!element) return;
      html2pdf()
        .from(element)
        .save(`${candidate?.candidateName || 'Candidate'}_Dossier.pdf`);
    } catch (e) {
      console.error('Export failed', e);
    }
  };

  const pushWebhook = async () => {
    if (!candidate || !analytics) {
      alert('Wait for analytics to load');
      return;
    }
    try {
      const compositeScore = Math.round(
        (analytics.metrics.technical_depth +
          analytics.metrics.problem_solving +
          analytics.metrics.cultural_alignment) /
          3
      );

      const res = await fetch('/api/twin/webhook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          payload: {
            name: candidate.candidateName,
            score: compositeScore,
            strength: analytics.key_strength,
            url: shareUrl,
          },
        }),
      });
      if (!res.ok) throw new Error('Failed proxy');
      await logActivity(
        candidate.id,
        'webhook_dispatched',
        `Pushed candidate dossier summary (${compositeScore}%) to Slack webhook.`
      );
      alert('Successfully pushed to Webhook!');
    } catch (e) {
      alert(
        'Webhook request failed - check console or ensure WEBHOOK_URL is set.'
      );
      console.error(e);
    }
  };

  useEffect(() => {
    if (
      activeTab === 'analytics' &&
      !analytics &&
      !isLoadingAnalytics &&
      candidate
    ) {
      const fetchAnalytics = async () => {
        setIsLoadingAnalytics(true);
        try {
          const res = await fetch('/api/twin/analyze', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              candidateKnowledgeBase: candidate.candidateKnowledgeBase,
            }),
          });
          if (!res.ok) throw new Error('Analytics failed');
          const data = await res.json();
          setAnalytics(data);
          if (
            !data.error &&
            !data.personality_archetype?.startsWith('Unavailable')
          ) {
            await saveEvaluation(candidate.id, { psychometrics: data });
            const updated = await fetchCandidateById(candidate.id);
            if (updated?.activityLogs) setActivityLogs(updated.activityLogs);
          }
        } catch (err: any) {
          setError(err.message || 'Failed to fetch analytics');
        } finally {
          setIsLoadingAnalytics(false);
        }
      };
      fetchAnalytics();
    }
  }, [activeTab, analytics, isLoadingAnalytics, candidate]);

  const playVoice = useCallback(
    async (text: string) => {
      if (!voiceEnabled || !window.Audio) return;
      try {
        const voiceId = VOICE_IDS[voiceGender];
        const res = await fetch('/api/twin/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text, voiceId }),
        });
        if (!res.ok) throw new Error('TTS proxy failed');
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);
        audio.play().catch((e) => console.error('Audio playback error:', e));
      } catch (err) {
        console.warn('ElevenLabs TTS Error, falling back to native TTS:', err);
        if (typeof window !== 'undefined' && window.speechSynthesis) {
          window.speechSynthesis.cancel();
          const utt = new SpeechSynthesisUtterance(text);
          utt.rate = 0.95;
          window.speechSynthesis.speak(utt);
        }
      }
    },
    [voiceEnabled, voiceGender]
  );

  const sendQuestion = useCallback(
    async (question: string) => {
      if (!candidate || isLoading || !question.trim()) return;

      setIsLoading(true);
      setError(null);

      const rMsg: TwinMessage = {
        id: generateUUID(),
        role: 'recruiter',
        content: question,
        timestamp: new Date(),
      };
      setMessages((p) => [...p, rMsg]);
      historyRef.current.push({ role: 'recruiter', content: question });
      void saveTwinMessage(candidate.id, rMsg);

      try {
        const res = await fetch('/api/twin/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            question,
            candidateKnowledgeBase: candidate.candidateKnowledgeBase,
            conversationHistory: historyRef.current.slice(-8),
          }),
        });

        if (!res.ok) throw new Error(`API error ${res.status}`);

        const data: TwinChatResponse = await res.json();

        const tMsg: TwinMessage = {
          id: generateUUID(),
          role: 'twin',
          content: data.answer,
          evidenceQuote: data.evidence_quote,
          sourceType: data.source_type,
          timestamp: new Date(),
        };
        setMessages((p) => [...p, tMsg]);
        historyRef.current.push({ role: 'twin', content: data.answer });
        void saveTwinMessage(candidate.id, tMsg);
        void logActivity(
          candidate.id,
          'twin_chat_qa',
          `Twin answered: "${question.slice(0, 60)}"`,
          { sourceType: data.source_type }
        );

        if (data.evidence_quote?.trim()) {
          setEvidenceItems((p) => [
            ...p,
            {
              id: generateId(),
              question,
              evidenceQuote: data.evidence_quote,
              sourceType: data.source_type,
              timestamp: new Date(),
            },
          ]);
        }

        if (voiceEnabled) {
          playVoice(data.answer);
        }
      } catch (err: unknown) {
        setError((err as Error).message || 'Failed to get response');
      } finally {
        setIsLoading(false);
      }
    },
    [candidate, isLoading, voiceEnabled, playVoice]
  );

  const handleMicToggle = useCallback(() => {
    if (isLoading) return;
    if (micState === 'recording') {
      stopListening();
      setMicState('idle');
    } else {
      resetTranscript();
      startListening();
      setMicState('recording');
    }
  }, [isLoading, micState, startListening, stopListening, resetTranscript]);

  useEffect(() => {
    if (isListening && transcript) {
      setTextInput(transcript);
    }
    if (!isListening && micState === 'recording') {
      setMicState('idle');
    }
  }, [isListening, transcript, micState]);

  if (notFound) {
    return (
      <div className="min-h-screen bg-[#09090B] text-[#FAFAFA] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-lg border border-[#27272A] bg-[#18181B] p-6 text-center space-y-3">
          <h1 className="text-base font-medium text-[#FAFAFA]">
            Candidate Record Unavailable
          </h1>
          <p className="text-sm text-[#A1A1AA]">
            {dbWarning ||
              'This candidate record could not be loaded from Supabase or your local workspace cache.'}
          </p>
          <div className="pt-2 flex items-center justify-center gap-2.5">
            <Link
              href="/recruiter/dashboard"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-medium bg-[#F4F4F5] text-[#09090B] hover:bg-[#E4E4E7] transition-colors duration-150"
            >
              Back to Candidate Pool
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!candidate) {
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

  const shortId = candidate.id.split('-').pop() || candidate.id.slice(0, 8);
  const displayName = biasShield
    ? `Candidate [${shortId}]`
    : candidate.candidateName;

  const radarData = analytics
    ? [
        {
          subject: 'Tech Depth',
          A: analytics.metrics.technical_depth,
          fullMark: 100,
        },
        {
          subject: 'Sys Design',
          A: analytics.metrics.system_design,
          fullMark: 100,
        },
        {
          subject: 'Prob Solving',
          A: analytics.metrics.problem_solving,
          fullMark: 100,
        },
        {
          subject: 'Code Quality',
          A: analytics.metrics.code_quality_focus,
          fullMark: 100,
        },
        {
          subject: 'Clarity',
          A: analytics.metrics.communication_clarity,
          fullMark: 100,
        },
        {
          subject: 'Adaptability',
          A: analytics.metrics.adaptability,
          fullMark: 100,
        },
        {
          subject: 'Leadership',
          A: analytics.metrics.leadership_ownership,
          fullMark: 100,
        },
        {
          subject: 'Culture',
          A: analytics.metrics.cultural_alignment,
          fullMark: 100,
        },
      ]
    : [];

  const transcriptWords = candidate.fullTranscript
    ? candidate.fullTranscript.split(/\s+/).filter(Boolean)
    : [];
  const sampledWords = transcriptWords.filter((_, i) => i % 5 === 0);
  const hesitationCount = transcriptWords.filter((w) =>
    /^(um|uh|like|hmm|basically)[,.!?]*$/i.test(w)
  ).length;

  return (
    <AppShell
      fullBleed={true}
      breadcrumbs={[
        { label: 'Candidate Pool', href: '/recruiter/dashboard' },
        { label: displayName },
        {
          label: activeTab === 'chat' ? 'Twin Interview' : 'Interview Analysis',
        },
      ]}
      biasShield={biasShield}
      onToggleBiasShield={() => setBiasShield((v) => !v)}
      headerActions={
        <div className="flex items-center gap-1.5">
          {/* Voice Gender */}
          <div className="hidden sm:flex items-center border border-[#27272A] bg-[#18181B] rounded-md p-0.5">
            {(['male', 'female'] as const).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setVoiceGender(g)}
                className={`px-2 py-0.5 text-[11px] font-mono uppercase rounded transition-colors duration-150 ${
                  voiceGender === g
                    ? 'bg-[#27272A] text-[#FAFAFA]'
                    : 'text-[#71717A] hover:text-[#FAFAFA]'
                }`}
              >
                {g === 'male' ? 'M' : 'F'}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setVoiceEnabled((v) => !v)}
            title={voiceEnabled ? 'Mute voice output' : 'Enable voice output'}
            aria-label={
              voiceEnabled ? 'Mute voice output' : 'Enable voice output'
            }
            className={`p-1.5 rounded-md border transition-colors duration-150 ${
              voiceEnabled
                ? 'bg-[#18181B] border-[#27272A] text-[#FAFAFA] hover:border-[#3F3F46]'
                : 'bg-[#111113] border-[#27272A] text-[#71717A] hover:text-[#A1A1AA]'
            }`}
          >
            {voiceEnabled ? (
              <Volume2 size={14} strokeWidth={1.5} />
            ) : (
              <VolumeX size={14} strokeWidth={1.5} />
            )}
          </button>

          <button
            type="button"
            onClick={() => setShowShareModal(true)}
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border border-[#27272A] bg-[#18181B] text-[#A1A1AA] hover:text-[#FAFAFA] hover:border-[#3F3F46] transition-colors duration-150"
          >
            <Share2 size={13} strokeWidth={1.5} />
            <span>Share</span>
          </button>

          {activeTab === 'analytics' && (
            <>
              <button
                type="button"
                onClick={exportPDF}
                className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border border-[#27272A] bg-[#18181B] text-[#A1A1AA] hover:text-[#FAFAFA] hover:border-[#3F3F46] transition-colors duration-150"
              >
                <Download size={13} strokeWidth={1.5} />
                <span>PDF</span>
              </button>
              <button
                type="button"
                onClick={pushWebhook}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-[#F4F4F5] text-[#09090B] hover:bg-[#E4E4E7] transition-colors duration-150"
              >
                <Send size={12} strokeWidth={1.5} />
                <span className="hidden sm:inline">Push Webhook</span>
              </button>
            </>
          )}
        </div>
      }
    >
      {/* Share QR Modal */}
      {showShareModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Share Candidate Dossier"
          onClick={() => setShowShareModal(false)}
        >
          <div
            className="max-w-sm w-full rounded-lg border border-[#3F3F46] bg-[#18181B] p-6 relative flex flex-col items-center text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setShowShareModal(false)}
              aria-label="Close modal"
              className="absolute top-3.5 right-3.5 p-1 rounded-md text-[#71717A] hover:text-[#FAFAFA] hover:bg-[#27272A]"
            >
              <X size={16} strokeWidth={1.5} />
            </button>
            <div className="w-9 h-9 rounded-md bg-[#1F1F23] border border-[#27272A] flex items-center justify-center mb-3 text-[#A1A1AA]">
              <ScanLine size={16} strokeWidth={1.5} />
            </div>
            <h3 className="text-base font-medium text-[#FAFAFA] mb-1">
              Share Verified Dossier
            </h3>
            <p className="text-xs text-[#A1A1AA] mb-4">
              Scan or copy the link to view the dossier for{' '}
              <span className="text-[#FAFAFA] font-medium">{displayName}</span>.
            </p>
            <div className="bg-white p-3 rounded-md mb-4">
              <QRCode value={shareUrl} size={164} />
            </div>
            <p className="text-[11px] font-mono text-[#A1A1AA] break-all bg-[#111113] p-2 rounded-md w-full border border-[#27272A] select-all">
              {shareUrl}
            </p>
          </div>
        </div>
      )}

      {/* Alerts */}
      {error && (
        <div className="flex items-center justify-between px-4 py-2 bg-rose-500/10 border-b border-rose-500/25 text-rose-400 text-xs">
          <span className="flex items-center gap-2">
            <AlertCircle size={13} strokeWidth={1.5} />
            {error}
          </span>
          <button type="button" onClick={() => setError(null)}>
            <X size={13} strokeWidth={1.5} />
          </button>
        </div>
      )}
      {dbWarning && (
        <div className="flex items-center justify-between px-4 py-1.5 bg-amber-500/10 border-b border-amber-500/25 text-amber-300 text-xs font-mono">
          <span className="flex items-center gap-2">
            <AlertTriangle
              size={13}
              strokeWidth={1.5}
              className="text-amber-400"
            />
            {dbWarning}
          </span>
          <button type="button" onClick={() => setDbWarning(null)}>
            <X size={13} strokeWidth={1.5} />
          </button>
        </div>
      )}

      {/* Candidate Identity & Mode Tabs Bar */}
      <div className="px-4 py-2.5 border-b border-[#27272A] bg-[#111113] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span className="w-7 h-7 rounded-md bg-[#18181B] border border-[#27272A] flex items-center justify-center text-xs font-mono font-medium text-[#A1A1AA] flex-shrink-0">
            {biasShield ? '#' : candidate.candidateName.charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-medium text-[#FAFAFA] truncate">
                {displayName}
              </h1>
              <span
                className={`inline-flex items-center gap-1 text-[11px] font-mono px-1.5 py-0.5 rounded border ${
                  candidate.isGhost
                    ? 'border-amber-500/25 bg-amber-500/10 text-amber-400'
                    : 'border-emerald-500/25 bg-emerald-500/10 text-emerald-400'
                }`}
              >
                <ShieldCheck size={11} strokeWidth={1.5} />
                {candidate.isGhost ? 'Ghost' : 'Verified'}
              </span>
              <span className="hidden sm:inline-flex items-center text-[11px] font-mono px-1.5 py-0.5 rounded border border-[#27272A] bg-[#18181B] text-[#A1A1AA]">
                {pipelineStatus}
              </span>
            </div>
            <p className="text-[11px] font-mono text-[#71717A] tabular-nums truncate">
              {candidate.currentRole ||
                analytics?.recommended_role ||
                'Candidate Profile'}{' '}
              · {candidate.wordCount.toLocaleString()} KB words · ID {shortId}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Primary Mode Tabs */}
          <div
            role="tablist"
            aria-label="Interview workspace mode"
            className="inline-flex rounded-md border border-[#27272A] bg-[#09090B] p-0.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'chat'}
              onClick={() => setActiveTab('chat')}
              className={`px-3 py-1 rounded text-xs font-medium transition-colors duration-150 ${
                activeTab === 'chat'
                  ? 'bg-[#27272A] text-[#FAFAFA]'
                  : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
              }`}
            >
              Interview Chat
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'analytics'}
              onClick={() => setActiveTab('analytics')}
              className={`px-3 py-1 rounded text-xs font-medium transition-colors duration-150 ${
                activeTab === 'analytics'
                  ? 'bg-[#27272A] text-[#FAFAFA]'
                  : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
              }`}
            >
              Interview Analysis
            </button>
          </div>

          {/* Mobile Chat/Evidence Switcher */}
          {activeTab === 'chat' && (
            <div className="inline-flex lg:hidden rounded-md border border-[#27272A] bg-[#09090B] p-0.5">
              <button
                type="button"
                onClick={() => setMobilePane('chat')}
                className={`px-2.5 py-1 rounded text-xs font-medium ${
                  mobilePane === 'chat'
                    ? 'bg-[#27272A] text-[#FAFAFA]'
                    : 'text-[#71717A]'
                }`}
              >
                Chat
              </button>
              <button
                type="button"
                onClick={() => setMobilePane('evidence')}
                className={`px-2.5 py-1 rounded text-xs font-medium ${
                  mobilePane === 'evidence'
                    ? 'bg-[#27272A] text-[#FAFAFA]'
                    : 'text-[#71717A]'
                }`}
              >
                Evidence ({evidenceItems.length})
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Main Tab Body */}
      {activeTab === 'chat' ? (
        <div className="flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-[1fr_400px] xl:grid-cols-[1fr_430px] h-[calc(100vh-108px)]">
          {/* LEFT: Twin Chat Pane */}
          <div
            className={`flex-col min-h-0 bg-[#09090B] ${
              mobilePane === 'chat' ? 'flex flex-1' : 'hidden lg:flex'
            }`}
          >
            <div className="flex-1 overflow-y-auto p-4 md:p-5 space-y-4">
              {messages.length === 0 && (
                <div className="max-w-lg mx-auto my-8 rounded-lg border border-[#27272A] bg-[#18181B] p-5 space-y-4">
                  <div>
                    <p className="text-[11px] font-mono uppercase tracking-wider text-[#71717A] mb-1">
                      Evidence-Grounded Twin
                    </p>
                    <h2 className="text-sm font-medium text-[#FAFAFA]">
                      Interrogate {displayName}&apos;s verified knowledge base
                    </h2>
                    <p className="text-xs text-[#A1A1AA] mt-1">
                      Every answer is restricted to resume, GitHub, and
                      interview transcript records, with exact quotes logged in
                      the Evidence Trail.
                    </p>
                  </div>
                  <div className="space-y-1.5 pt-2 border-t border-[#27272A]">
                    <p className="text-[11px] font-mono uppercase tracking-wider text-[#71717A]">
                      Suggested Prompts
                    </p>
                    {[
                      'Walk through your most complex technical project and its measurable impact.',
                      'How have you handled technical disagreements or delivery trade-offs?',
                      'Which core technologies and production systems have you operated?',
                    ].map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => sendQuestion(prompt)}
                        className="w-full text-left px-3 py-2 rounded-md border border-[#27272A] bg-[#111113] hover:bg-[#1F1F23] hover:border-[#3F3F46] text-xs text-[#A1A1AA] hover:text-[#FAFAFA] transition-colors duration-150"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {messages.map((msg) => (
                <ChatBubble
                  key={msg.id}
                  message={msg}
                  onPlayVoice={playVoice}
                />
              ))}

              {isLoading && (
                <div className="flex items-center gap-2 text-xs font-mono text-[#A1A1AA]">
                  <Loader2
                    size={13}
                    strokeWidth={1.5}
                    className="animate-spin"
                  />
                  <span>Querying candidate knowledge base...</span>
                </div>
              )}
              <div ref={bottomRef} />
            </div>

            {/* Input Bar */}
            <div className="p-3.5 border-t border-[#27272A] bg-[#111113] flex-shrink-0">
              {isListening && (
                <div className="mb-2 text-xs font-mono text-rose-400 flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />
                  <span>{transcript || 'Listening...'}</span>
                </div>
              )}
              <div className="flex items-end gap-2">
                <textarea
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      if (textInput.trim()) {
                        sendQuestion(textInput.trim());
                        setTextInput('');
                      }
                    }
                  }}
                  placeholder="Ask a question about experience, architecture, or behavior..."
                  rows={1}
                  disabled={isLoading}
                  className="flex-1 rounded-md border border-[#27272A] bg-[#09090B] px-3 py-2 text-sm text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none focus:border-[#3F3F46] resize-none transition-colors duration-150 disabled:opacity-50"
                  style={{ minHeight: '38px', maxHeight: '110px' }}
                />
                <button
                  type="button"
                  onClick={() => {
                    if (textInput.trim()) {
                      sendQuestion(textInput.trim());
                      setTextInput('');
                    }
                  }}
                  disabled={isLoading || !textInput.trim()}
                  aria-label="Send question"
                  className="h-[38px] px-3 rounded-md bg-[#F4F4F5] text-[#09090B] hover:bg-[#E4E4E7] disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1.5 text-xs font-medium transition-colors duration-150"
                >
                  <Send size={13} strokeWidth={1.5} />
                  <span className="hidden sm:inline">Send</span>
                </button>
                <MicBtn state={micState} onToggle={handleMicToggle} />
              </div>
            </div>

            {/* Transcript Hesitation Markers Strip */}
            {candidate.fullTranscript && (
              <div className="px-4 py-2.5 border-t border-[#27272A] bg-[#111113] flex-shrink-0">
                <div className="flex items-center justify-between mb-1.5 text-[11px] font-mono text-[#71717A] tabular-nums">
                  <span>Transcript Clarity & Hesitation Markers</span>
                  <span>
                    {transcriptWords.length} words · {hesitationCount}{' '}
                    hesitation {hesitationCount === 1 ? 'marker' : 'markers'}
                  </span>
                </div>
                <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
                  {sampledWords.map((word, idx) => {
                    const isEvasive = /(um|uh|like|hmm|basically)/i.test(word);
                    return (
                      <div
                        key={idx}
                        className={`w-1.5 h-4 rounded-sm shrink-0 ${
                          isEvasive ? 'bg-rose-500/80' : 'bg-emerald-500/25'
                        }`}
                        title={
                          isEvasive
                            ? `Hesitation marker near "${word}"`
                            : 'Clear speech segment'
                        }
                      />
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* RIGHT: Evidence Trail Pane */}
          <div
            className={`flex-col min-h-0 border-l border-[#27272A] bg-[#111113] ${
              mobilePane === 'evidence' ? 'flex flex-1' : 'hidden lg:flex'
            }`}
          >
            <EvidencePanel
              items={evidenceItems}
              audioData={candidate?.audioData}
            />
          </div>
        </div>
      ) : (
        /* ANALYTICS & PROFILE WORKBENCH */
        <div className="flex-1 overflow-y-auto p-4 md:p-6 bg-[#09090B]">
          <div
            id="exportable-dossier"
            className="max-w-6xl mx-auto space-y-4 pb-12"
          >
            {/* Top 12-Col Analytics + Profile Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* Radar Card */}
              <div className="lg:col-span-5 rounded-lg border border-[#27272A] bg-[#18181B] p-4 flex flex-col">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-[11px] font-mono uppercase tracking-wider text-[#71717A]">
                    Behavioral Assessment Vector
                  </h2>
                  <span className="text-[11px] font-mono text-[#A1A1AA]">
                    8-Axis Scale (0–100)
                  </span>
                </div>

                {isLoadingAnalytics ? (
                  <div className="flex flex-col items-center justify-center h-[280px] text-xs font-mono text-[#A1A1AA] gap-2">
                    <Loader2
                      size={18}
                      strokeWidth={1.5}
                      className="animate-spin"
                    />
                    <span>Computing behavioral assessment...</span>
                  </div>
                ) : analytics ? (
                  <>
                    <div className="w-full h-[260px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <RadarChart
                          cx="50%"
                          cy="50%"
                          outerRadius="72%"
                          data={radarData}
                        >
                          <PolarGrid stroke="#27272A" />
                          <PolarAngleAxis
                            dataKey="subject"
                            tick={{
                              fill: '#A1A1AA',
                              fontSize: 10,
                              fontFamily: 'var(--font-mono), monospace',
                            }}
                          />
                          <PolarRadiusAxis
                            angle={30}
                            domain={[0, 100]}
                            tick={false}
                            axisLine={false}
                          />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: '#111113',
                              borderColor: '#3F3F46',
                              borderRadius: '6px',
                              fontSize: '11px',
                              fontFamily: 'var(--font-mono), monospace',
                              color: '#FAFAFA',
                            }}
                          />
                          <Radar
                            name="Candidate"
                            dataKey="A"
                            stroke="#FAFAFA"
                            strokeWidth={1.5}
                            fill="#FAFAFA"
                            fillOpacity={0.1}
                          />
                        </RadarChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 pt-3 border-t border-[#27272A] text-xs font-mono tabular-nums">
                      {radarData.map((row) => (
                        <div
                          key={row.subject}
                          className="flex items-center justify-between text-[#A1A1AA]"
                        >
                          <span>{row.subject}</span>
                          <span className="text-[#FAFAFA]">{row.A}</span>
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <div className="flex items-center justify-center h-[260px] text-xs text-[#71717A]">
                    Analytics unavailable.
                  </div>
                )}
              </div>

              {/* Right Structured Evaluation Profile */}
              <div className="lg:col-span-7 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="rounded-lg border border-[#27272A] bg-[#18181B] p-4">
                    <p className="text-[11px] font-mono uppercase tracking-wider text-[#71717A] mb-1">
                      Recommended Role
                    </p>
                    <p className="text-base font-medium text-[#FAFAFA]">
                      {analytics?.recommended_role || '—'}
                    </p>
                  </div>
                  <div className="rounded-lg border border-[#27272A] bg-[#18181B] p-4">
                    <p className="text-[11px] font-mono uppercase tracking-wider text-[#71717A] mb-1">
                      Candidate Archetype
                    </p>
                    <p className="text-base font-medium text-[#FAFAFA]">
                      {analytics?.personality_archetype || '—'}
                    </p>
                  </div>
                </div>

                <div className="rounded-lg border border-[#27272A] bg-[#18181B] p-4 space-y-3">
                  <div>
                    <p className="text-[11px] font-mono uppercase tracking-wider text-emerald-400 mb-1">
                      Key Strength
                    </p>
                    <p className="text-sm text-[#FAFAFA] leading-relaxed">
                      {analytics?.key_strength || '—'}
                    </p>
                  </div>
                  <div className="pt-3 border-t border-[#27272A]">
                    <p className="text-[11px] font-mono uppercase tracking-wider text-rose-400 mb-1 flex items-center gap-1.5">
                      <Flag size={11} strokeWidth={1.5} />
                      Risk / Red Flag
                    </p>
                    <p className="text-sm text-[#A1A1AA] leading-relaxed">
                      {analytics?.red_flag_warning || 'None detected'}
                    </p>
                  </div>
                </div>

                <div className="rounded-lg border border-[#27272A] bg-[#18181B] p-4">
                  <p className="text-[11px] font-mono uppercase tracking-wider text-[#71717A] mb-1.5">
                    Executive Summary
                  </p>
                  <p className="text-sm text-[#A1A1AA] leading-relaxed whitespace-pre-wrap">
                    {analytics?.detailed_summary || '—'}
                  </p>
                </div>

                <div className="rounded-lg border border-[#27272A] bg-[#18181B] p-4">
                  <div className="flex items-center justify-between mb-1.5">
                    <p className="text-[11px] font-mono uppercase tracking-wider text-[#71717A]">
                      Verified Resume Excerpt
                    </p>
                    <span className="text-[11px] font-mono text-[#71717A]">
                      {candidate.fileName}
                    </span>
                  </div>
                  <p className="text-xs text-[#A1A1AA] leading-relaxed line-clamp-4 whitespace-pre-wrap">
                    {candidate.resumeText}
                  </p>
                </div>
              </div>
            </div>

            {/* GitHub Developer Footprint */}
            {candidate?.githubUsername && (
              <div className="rounded-lg border border-[#27272A] bg-[#18181B] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-[11px] font-mono uppercase tracking-wider text-[#71717A] flex items-center gap-2">
                    <Code size={13} strokeWidth={1.5} />
                    <span>GitHub Footprint</span>
                  </h2>
                  <a
                    href={`https://github.com/${candidate.githubUsername}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-mono text-[#A1A1AA] hover:text-[#FAFAFA] inline-flex items-center gap-1"
                  >
                    @{candidate.githubUsername}
                    <ExternalLink size={11} strokeWidth={1.5} />
                  </a>
                </div>

                {isFetchingRepos ? (
                  <div className="flex items-center gap-2 text-xs font-mono text-[#71717A]">
                    <Loader2
                      size={13}
                      strokeWidth={1.5}
                      className="animate-spin"
                    />
                    <span>Fetching repositories...</span>
                  </div>
                ) : githubRepos.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {githubRepos.slice(0, 3).map((repo) => (
                      <a
                        key={repo.id}
                        href={repo.html_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-md border border-[#27272A] bg-[#111113] p-3 hover:border-[#3F3F46] hover:bg-[#1F1F23] transition-colors duration-150 flex flex-col gap-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-mono font-medium text-[#FAFAFA] truncate">
                            {repo.name}
                          </span>
                          <ExternalLink
                            size={11}
                            strokeWidth={1.5}
                            className="text-[#71717A] flex-shrink-0"
                          />
                        </div>
                        <p className="text-xs text-[#71717A] line-clamp-2 min-h-[32px]">
                          {repo.description || 'No repository description.'}
                        </p>
                        <div className="flex items-center gap-3 pt-1 text-[11px] font-mono text-[#A1A1AA] tabular-nums">
                          <span className="inline-flex items-center gap-1">
                            <Star size={11} strokeWidth={1.5} />
                            {repo.stargazers_count}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <GitFork size={11} strokeWidth={1.5} />
                            {repo.forks_count}
                          </span>
                          {repo.language && (
                            <span className="ml-auto text-[#71717A]">
                              {repo.language}
                            </span>
                          )}
                        </div>
                      </a>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[#71717A]">
                    No public repositories fetched.
                  </p>
                )}
              </div>
            )}

            {/* Closing Kit */}
            <div className="rounded-lg border border-[#27272A] bg-[#18181B] p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#27272A] pb-3">
                <h2 className="text-[11px] font-mono uppercase tracking-wider text-[#71717A]">
                  Evaluation Toolkit
                </h2>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowShareModal(true)}
                    className="px-2.5 py-1 rounded-md text-xs font-medium border border-[#27272A] bg-[#1F1F23] text-[#FAFAFA] hover:bg-[#27272A] transition-colors duration-150"
                  >
                    Share Dossier
                  </button>
                  <button
                    type="button"
                    onClick={exportPDF}
                    className="px-2.5 py-1 rounded-md text-xs font-medium border border-[#27272A] bg-[#1F1F23] text-[#FAFAFA] hover:bg-[#27272A] transition-colors duration-150"
                  >
                    Export PDF
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Synergy */}
                <div className="rounded-md border border-[#27272A] bg-[#111113] p-3.5 flex flex-col gap-2.5">
                  <div>
                    <h3 className="text-sm font-medium text-[#FAFAFA]">
                      Team Culture Fit
                    </h3>
                    <p className="text-xs text-[#71717A]">
                      Model candidate synergy by org stage.
                    </p>
                  </div>
                  <select
                    value={culture}
                    onChange={(e) => setCulture(e.target.value)}
                    aria-label="Company culture type"
                    className="rounded-md border border-[#27272A] bg-[#09090B] text-xs text-[#FAFAFA] px-2.5 py-1.5 focus:outline-none focus:border-[#3F3F46]"
                  >
                    <option value="Startup">High-Velocity Startup</option>
                    <option value="Corporate">Structured Enterprise</option>
                    <option value="Remote">Asynchronous Remote</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => runToolkit('synergy')}
                    disabled={isRunningToolkit}
                    className="w-full py-1.5 px-3 rounded-md text-xs font-medium border border-[#27272A] bg-[#18181B] text-[#FAFAFA] hover:bg-[#27272A] disabled:opacity-50 transition-colors duration-150"
                  >
                    {isRunningToolkit ? 'Computing...' : 'Run Synergy Forecast'}
                  </button>
                  {synergyData && (
                    <div className="text-xs text-[#A1A1AA] p-2.5 rounded-md border border-[#27272A] bg-[#18181B]">
                      <span className="font-mono text-emerald-400 font-medium block mb-1 tabular-nums">
                        Fit Score: {synergyData.synergy_score}%
                      </span>
                      {synergyData.one_sentence_forecast}
                    </div>
                  )}
                </div>

                {/* Handoff */}
                <div className="rounded-md border border-[#27272A] bg-[#111113] p-3.5 flex flex-col gap-2.5">
                  <div>
                    <h3 className="text-sm font-medium text-[#FAFAFA]">
                      Hiring Manager Handoff
                    </h3>
                    <p className="text-xs text-[#71717A]">
                      Probing questions targeting weakest dimensions.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => runToolkit('handoff')}
                    disabled={isRunningToolkit}
                    className="mt-auto w-full py-1.5 px-3 rounded-md text-xs font-medium border border-[#27272A] bg-[#18181B] text-[#FAFAFA] hover:bg-[#27272A] disabled:opacity-50 transition-colors duration-150"
                  >
                    {isRunningToolkit
                      ? 'Generating...'
                      : 'Generate Probe Questions'}
                  </button>
                  {handoffData?.questions && (
                    <ul className="space-y-2 text-xs text-[#A1A1AA] p-2.5 rounded-md border border-[#27272A] bg-[#18181B]">
                      {handoffData.questions.map((q: any, i: number) => (
                        <li key={i}>
                          <strong className="text-[#FAFAFA] font-medium block">
                            {q.theme}
                          </strong>
                          {q.question}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Email Draft */}
                <div className="rounded-md border border-[#27272A] bg-[#111113] p-3.5 flex flex-col gap-2.5">
                  <div>
                    <h3 className="text-sm font-medium text-[#FAFAFA]">
                      Next Steps Outreach
                    </h3>
                    <p className="text-xs text-[#71717A]">
                      Draft personalized technical follow-up email.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => runToolkit('email')}
                    disabled={isRunningToolkit}
                    className="mt-auto w-full py-1.5 px-3 rounded-md text-xs font-medium bg-[#F4F4F5] text-[#09090B] hover:bg-[#E4E4E7] disabled:opacity-50 transition-colors duration-150"
                  >
                    {isRunningToolkit ? 'Drafting...' : 'Draft Follow-Up Email'}
                  </button>
                  {emailData && (
                    <div className="text-xs text-[#A1A1AA] p-2.5 rounded-md border border-[#27272A] bg-[#18181B] max-h-44 overflow-y-auto whitespace-pre-wrap">
                      <strong className="text-[#FAFAFA] font-medium block mb-1">
                        {emailData.subject}
                      </strong>
                      {emailData.body}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Pipeline Decision, Notes & Activity Trail */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="rounded-lg border border-[#27272A] bg-[#18181B] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-[11px] font-mono uppercase tracking-wider text-[#71717A] flex items-center gap-1.5">
                    <CheckCircle2 size={13} strokeWidth={1.5} />
                    <span>Pipeline Decision & Notes</span>
                  </h2>
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-[#1F1F23] border border-[#27272A] text-[#FAFAFA]">
                    {pipelineStatus}
                  </span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      'Applied',
                      'Shortlisted',
                      'Round 2',
                      'Rejected',
                    ] as PipelineStatus[]
                  ).map((st) => {
                    const active = pipelineStatus === st;
                    let cls =
                      'border-[#27272A] bg-[#111113] text-[#A1A1AA] hover:text-[#FAFAFA] hover:border-[#3F3F46]';
                    if (active) {
                      if (st === 'Rejected')
                        cls = 'border-rose-500/40 bg-rose-500/10 text-rose-400';
                      else if (st === 'Shortlisted')
                        cls =
                          'border-emerald-500/40 bg-emerald-500/10 text-emerald-400';
                      else if (st === 'Round 2')
                        cls = 'border-blue-500/40 bg-blue-500/10 text-blue-400';
                      else cls = 'border-[#3F3F46] bg-[#27272A] text-[#FAFAFA]';
                    }
                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() => handleStatusChange(st)}
                        className={`px-3 py-1 rounded-md text-xs font-medium border transition-colors duration-150 ${cls}`}
                      >
                        {st}
                      </button>
                    );
                  })}
                </div>

                <textarea
                  value={recruiterNotes}
                  onChange={(e) => setRecruiterNotes(e.target.value)}
                  placeholder="Record structured recruiter notes..."
                  rows={4}
                  className="w-full rounded-md border border-[#27272A] bg-[#09090B] p-2.5 text-xs text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none focus:border-[#3F3F46] resize-none"
                />

                <button
                  type="button"
                  onClick={handleSaveNotes}
                  disabled={isSavingNotes}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-[#F4F4F5] text-[#09090B] hover:bg-[#E4E4E7] disabled:opacity-50 transition-colors duration-150"
                >
                  <Save size={12} strokeWidth={1.5} />
                  <span>{isSavingNotes ? 'Saving...' : 'Save Notes'}</span>
                </button>
              </div>

              <div className="rounded-lg border border-[#27272A] bg-[#18181B] p-4 flex flex-col gap-3">
                <h2 className="text-[11px] font-mono uppercase tracking-wider text-[#71717A] flex items-center gap-1.5">
                  <Activity size={13} strokeWidth={1.5} />
                  <span>Audit Trail</span>
                </h2>

                <div className="flex-1 overflow-y-auto max-h-56 space-y-2 pr-1">
                  {activityLogs.length === 0 ? (
                    <p className="text-xs text-[#71717A]">
                      No activity events recorded yet.
                    </p>
                  ) : (
                    activityLogs.map((log) => (
                      <div
                        key={log.id}
                        className="rounded-md border border-[#27272A] bg-[#111113] p-2.5 flex items-start justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <span className="text-[10px] font-mono uppercase tracking-wider text-[#A1A1AA] block mb-0.5">
                            {log.event_type}
                          </span>
                          <p className="text-xs text-[#FAFAFA]">
                            {log.description}
                          </p>
                        </div>
                        <span className="text-[10px] font-mono text-[#71717A] tabular-nums flex-shrink-0">
                          {formatTime(log.created_at)}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}

function ChatBubble({
  message,
  onPlayVoice,
}: {
  message: TwinMessage;
  onPlayVoice?: (text: string) => void;
}) {
  const isRecruiter = message.role === 'recruiter';
  return (
    <div className={`flex ${isRecruiter ? 'justify-end' : 'justify-start'}`}>
      {!isRecruiter && (
        <div className="w-6 h-6 rounded-md bg-[#1F1F23] border border-[#27272A] flex items-center justify-center mr-2.5 mt-0.5 flex-shrink-0">
          <span className="text-[10px] font-mono font-medium text-[#A1A1AA]">
            NT
          </span>
        </div>
      )}
      <div
        className={`max-w-[82%] flex flex-col ${
          isRecruiter ? 'items-end' : 'items-start'
        } gap-1`}
      >
        <div
          className={`px-3.5 py-2.5 rounded-lg text-sm leading-relaxed border ${
            isRecruiter
              ? 'bg-[#1F1F23] border-[#3F3F46] text-[#FAFAFA]'
              : 'bg-[#18181B] border-[#27272A] text-[#FAFAFA]'
          }`}
        >
          {message.content}
        </div>
        <div
          className={`flex items-center gap-2 px-0.5 ${
            isRecruiter ? 'flex-row-reverse' : ''
          }`}
        >
          <span className="text-[10px] font-mono text-[#71717A] tabular-nums">
            {formatTime(message.timestamp)}
          </span>
          {!isRecruiter &&
            message.sourceType &&
            message.sourceType !== 'Unknown' && (
              <SourceBadge source={message.sourceType} />
            )}
          {!isRecruiter && onPlayVoice && (
            <button
              type="button"
              onClick={() => onPlayVoice(message.content)}
              className="inline-flex items-center gap-1 text-[10px] font-mono px-1.5 py-0.5 rounded border border-[#27272A] bg-[#18181B] text-[#A1A1AA] hover:text-[#FAFAFA] hover:border-[#3F3F46] transition-colors duration-150"
            >
              <Volume2 size={10} strokeWidth={1.5} />
              <span>Play</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function EvidencePanel({
  items,
  audioData,
}: {
  items: EvidenceItem[];
  audioData?: string;
}) {
  return (
    <div className="flex flex-col h-full">
      <div className="px-4 py-3 border-b border-[#27272A] flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-2">
          <ShieldCheck
            size={15}
            strokeWidth={1.5}
            className="text-emerald-400"
          />
          <span className="text-xs font-medium text-[#FAFAFA]">
            Evidence Trail
          </span>
        </div>
        <span className="text-[11px] font-mono text-[#71717A] tabular-nums">
          {items.length} {items.length === 1 ? 'citation' : 'citations'}
        </span>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
        {items.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full gap-2 py-12 text-center px-4">
            <ShieldCheck
              size={18}
              strokeWidth={1.5}
              className="text-[#71717A]"
            />
            <p className="text-xs text-[#A1A1AA]">No citations logged yet</p>
            <p className="text-[11px] font-mono text-[#71717A] max-w-[220px]">
              Verbatim quotes supporting each twin response appear here with
              source attribution.
            </p>
          </div>
        )}

        {items.map((item, idx) => (
          <EvidenceCard
            key={item.id}
            item={item}
            index={idx + 1}
            audioData={audioData}
          />
        ))}
      </div>

      {items.length > 0 && (
        <div className="px-4 py-2.5 border-t border-[#27272A] flex-shrink-0">
          <p className="text-[11px] font-mono text-[#71717A]">
            All quotes extracted verbatim from verified candidate records
          </p>
        </div>
      )}
    </div>
  );
}

function EvidenceCard({
  item,
  index,
  audioData,
}: {
  item: EvidenceItem;
  index: number;
  audioData?: string;
}) {
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const toggleAudio = () => {
    const el = audioRef.current;
    if (!el) return;
    if (!el.paused) {
      el.pause();
    } else {
      el.play().catch((err) => {
        console.warn('Evidence audio playback failed:', err);
        setIsPlaying(false);
      });
    }
  };

  const citationPrefix =
    item.sourceType === 'Live Interview'
      ? 'INTERVIEW'
      : item.sourceType === 'GitHub'
        ? 'GITHUB'
        : 'RESUME';

  return (
    <div className="rounded-lg border border-[#27272A] bg-[#18181B] overflow-hidden">
      <div className="flex items-center justify-between px-3 py-2 bg-[#1F1F23] border-b border-[#27272A]">
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-mono text-[#A1A1AA] tabular-nums">
            {citationPrefix} · REF {String(index).padStart(2, '0')}
          </span>
          <SourceBadge source={item.sourceType} />
        </div>
        <span className="text-[10px] font-mono text-[#71717A] flex items-center gap-1 tabular-nums">
          <Clock size={10} strokeWidth={1.5} />
          {formatTime(item.timestamp)}
        </span>
      </div>

      <div className="p-3 space-y-2.5">
        <div>
          <p className="text-[10px] font-mono uppercase tracking-wider text-[#71717A] mb-0.5">
            Prompt
          </p>
          <p className="text-xs text-[#A1A1AA] leading-relaxed">
            {item.question}
          </p>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <p className="text-[10px] font-mono uppercase tracking-wider text-[#71717A] flex items-center gap-1">
              <Quote size={10} strokeWidth={1.5} />
              Verbatim Source
            </p>
            {item.sourceType === 'Live Interview' && audioData && (
              <button
                type="button"
                onClick={toggleAudio}
                className="text-[10px] font-mono inline-flex items-center gap-1 bg-[#1F1F23] text-[#FAFAFA] border border-[#27272A] px-2 py-0.5 rounded hover:border-[#3F3F46] transition-colors duration-150"
              >
                {isPlaying ? (
                  <Pause size={10} strokeWidth={1.5} />
                ) : (
                  <Play size={10} strokeWidth={1.5} />
                )}
                <span>{isPlaying ? 'Pause' : 'Play Source'}</span>
              </button>
            )}
          </div>
          <blockquote className="border-l-2 border-amber-500/60 bg-[#1F1F23] px-3 py-2 rounded-r text-xs text-[#FAFAFA] leading-relaxed font-mono">
            {item.evidenceQuote}
          </blockquote>
          {item.sourceType === 'Live Interview' && audioData && (
            <audio
              ref={audioRef}
              src={audioData}
              onPlay={() => setIsPlaying(true)}
              onPause={() => setIsPlaying(false)}
              onEnded={() => setIsPlaying(false)}
              className="hidden"
            />
          )}
        </div>
      </div>
    </div>
  );
}

function MicBtn({
  state,
  onToggle,
}: {
  state: MicState;
  onToggle: () => void;
}) {
  const isRec = state === 'recording';
  const isProc = state === 'processing';
  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={isProc}
      aria-label={isRec ? 'Stop voice input' : 'Start voice input'}
      title={isRec ? 'Stop voice input' : 'Start voice input'}
      className={`h-[38px] w-[38px] rounded-md border flex items-center justify-center flex-shrink-0 transition-colors duration-150 ${
        isRec
          ? 'bg-rose-500/15 border-rose-500/40 text-rose-400'
          : isProc
            ? 'bg-[#1F1F23] border-[#3F3F46] text-[#A1A1AA]'
            : 'bg-[#18181B] border-[#27272A] text-[#A1A1AA] hover:text-[#FAFAFA] hover:border-[#3F3F46]'
      } disabled:cursor-wait`}
    >
      {isProc ? (
        <Loader2 size={15} strokeWidth={1.5} className="animate-spin" />
      ) : isRec ? (
        <MicOff size={15} strokeWidth={1.5} />
      ) : (
        <Mic size={15} strokeWidth={1.5} />
      )}
    </button>
  );
}
