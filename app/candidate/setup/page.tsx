'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, CheckCircle2, Loader2, AlertTriangle } from 'lucide-react';
import Link from 'next/link';
import { OnboardingProgress } from '@/components/candidate/OnboardingProgress';
import { ResumeUploader } from '@/components/candidate/ResumeUploader';
import { GitHubSync } from '@/components/candidate/GitHubSync';
import { WebcamVerification } from '@/components/candidate/WebcamVerification';
import { VoiceCapture } from '@/components/candidate/VoiceCapture';
import { GlowCard } from '@/components/ui/GlowCard';
import { createCandidate, onDbWarning } from '@/lib/db';
import type { OnboardingStep } from '@/types';

export default function CandidateSetupPage() {
  const router = useRouter();
  const [step, setStep] = useState<OnboardingStep>(1);
  const [resumeText, setResumeText] = useState('');
  const [fileName, setFileName] = useState('');
  const [githubData, setGithubData] = useState('');
  const [webcamReady, setWebcamReady] = useState(false);
  const [createdId, setCreatedId] = useState('');
  const [prompts, setPrompts] = useState<any[]>([]);
  const [isGeneratingPrompts, setIsGeneratingPrompts] = useState(false);
  const [proctorWarning, setProctorWarning] = useState(false);
  const [dbWarning, setDbWarning] = useState<string | null>(null);
  const [proctorEvents, setProctorEvents] = useState<
    Array<{ type: string; timestamp: string }>
  >([]);
  const isSubmittingRef = useRef(false);

  useEffect(() => {
    const unsub = onDbWarning((w) => setDbWarning(w));
    return () => unsub();
  }, []);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden && (step === 3 || step === 4)) {
        setProctorWarning(true);
        setProctorEvents((prev) => [
          ...prev,
          { type: 'tab_switch', timestamp: new Date().toISOString() },
        ]);
      }
    };
    const handleBlur = () => {
      if (step === 3 || step === 4) {
        setProctorWarning(true);
        setProctorEvents((prev) => [
          ...prev,
          { type: 'window_blur', timestamp: new Date().toISOString() },
        ]);
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleBlur);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleBlur);
    };
  }, [step]);

  const handleResumeExtracted = async (text: string, name: string) => {
    setResumeText(text);
    setFileName(name);
    setIsGeneratingPrompts(true);

    try {
      const res = await fetch('/api/twin/generate-questions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resumeText: text }),
      });
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        setPrompts(data);
      } else {
        setPrompts([
          {
            type: 'Technical',
            title: 'Core Background',
            glow: 'purple',
            text: 'Walk through the key architecture and technologies in your primary project.',
          },
        ]);
      }
    } catch {
      setPrompts([
        {
          type: 'Technical',
          title: 'Core Background',
          glow: 'purple',
          text: 'Walk through the key architecture and technologies in your primary project.',
        },
      ]);
    }

    if (typeof window !== 'undefined') {
      window.localStorage.setItem(
        'neurotwin_intake_draft_v1',
        JSON.stringify({ fileName: name, updatedAt: new Date().toISOString() })
      );
    }
    setIsGeneratingPrompts(false);
    setStep(2);
  };

  const handleVerified = async (fullTranscript: string, audioData?: string) => {
    if (isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    try {
      const candidateName =
        fileName
          .replace('.pdf', '')
          .replace(/[-_]/g, ' ')
          .replace(/\b\w/g, (c) => c.toUpperCase()) || 'Candidate';

      let extractedUsername: string | undefined;
      const prefixMatch = githubData.match(/^GitHub Username:\s*([^\n\r]+)/i);
      if (prefixMatch?.[1]) {
        extractedUsername = prefixMatch[1].trim().replace(/^@/, '');
      } else if (githubData.includes('github.com/')) {
        const parts = githubData.split('github.com/');
        if (parts[1])
          extractedUsername = parts[1].split('/')[0].split('\n')[0].trim();
      } else if (githubData.trim()) {
        extractedUsername = githubData.split('\n')[0].trim().replace(/^@/, '');
      }

      const tabSwitches = proctorEvents.filter(
        (e) => e.type === 'tab_switch'
      ).length;
      const windowBlurs = proctorEvents.filter(
        (e) => e.type === 'window_blur'
      ).length;

      const profile = await createCandidate({
        resumeText,
        fullTranscript,
        githubData,
        githubUsername: extractedUsername,
        audioData,
        candidateName,
        fileName,
        uploadedAt: new Date().toISOString(),
        proctorWarning,
        proctoringLog: {
          anomalies: proctorEvents.length,
          tabSwitches,
          windowBlurs,
          proctorWarning,
          events: proctorEvents,
        },
      });

      if (typeof window !== 'undefined') {
        window.localStorage.removeItem('neurotwin_intake_draft_v1');
      }
      setCreatedId(profile.id);
      setStep('complete');
      setTimeout(() => router.push('/candidate/dashboard'), 1800);
    } catch (err) {
      isSubmittingRef.current = false;
      throw err;
    }
  };

  const stepLabel = step === 'complete' ? 'Complete' : `Step ${step} of 4`;

  return (
    <div className="min-h-screen bg-[#09090B] text-[#FAFAFA] flex flex-col">
      {/* Compact Top Utility Bar (48px) */}
      <header className="h-12 px-6 border-b border-[#27272A] flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link
            href="/candidate/dashboard"
            className="inline-flex items-center gap-1.5 text-xs text-[#A1A1AA] hover:text-[#FAFAFA] transition-colors duration-150"
          >
            <ArrowLeft size={14} strokeWidth={1.5} />
            <span>Dashboard</span>
          </Link>
          <span className="text-[#27272A]">/</span>
          <div className="flex items-center gap-2">
            <span className="w-4 h-4 rounded bg-[#F4F4F5] text-[#09090B] flex items-center justify-center text-[10px] font-mono font-semibold">
              N
            </span>
            <span className="text-xs font-medium text-[#FAFAFA]">
              Candidate Onboarding
            </span>
          </div>
        </div>
        <span className="text-[11px] font-mono text-[#71717A] tabular-nums">
          {stepLabel}
        </span>
      </header>

      {/* Focused Centered Container (max-w-[672px]) */}
      <main className="flex-1 w-full max-w-[672px] mx-auto px-4 py-8">
        <div className="mb-6">
          <h1 className="text-xl font-medium tracking-tight text-[#FAFAFA] mb-1">
            Candidate Verification Intake
          </h1>
          <p className="text-sm text-[#A1A1AA]">
            Complete four verification steps to assemble your evidence-backed
            candidate profile.
          </p>
        </div>

        <div className="mb-6">
          <OnboardingProgress
            currentStep={step === 'complete' ? 5 : (step as number)}
          />
        </div>

        {dbWarning && (
          <div className="mb-4 rounded-md border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 flex items-center gap-2 text-xs font-mono text-amber-300">
            <AlertTriangle
              size={14}
              strokeWidth={1.5}
              className="text-amber-400 flex-shrink-0"
            />
            <span>{dbWarning}</span>
          </div>
        )}

        {/* Step 1: Resume Upload */}
        {step === 1 && (
          <GlowCard className="p-5">
            <div className="mb-4">
              <h2 className="text-sm font-medium text-[#FAFAFA]">
                1. Upload Resume
              </h2>
              <p className="text-xs text-[#A1A1AA] mt-0.5">
                Text is extracted client-side and forms the primary document
                source for your knowledge base.
              </p>
            </div>

            {!isGeneratingPrompts ? (
              <ResumeUploader onExtracted={handleResumeExtracted} />
            ) : (
              <div className="py-10 flex flex-col items-center justify-center text-center border border-[#27272A] rounded-lg bg-[#1F1F23]">
                <Loader2
                  size={20}
                  strokeWidth={1.5}
                  className="text-[#A1A1AA] animate-spin mb-3"
                />
                <p className="text-sm font-medium text-[#FAFAFA]">
                  Analyzing Resume
                </p>
                <p className="text-xs text-[#71717A] mt-1">
                  Generating 4 tailored interview questions...
                </p>
              </div>
            )}
          </GlowCard>
        )}

        {/* Step 2: GitHub Integration */}
        {step === 2 && (
          <GitHubSync
            onComplete={(data) => {
              setGithubData(data);
              setStep(3);
            }}
          />
        )}

        {/* Step 3: Identity Verification */}
        {step === 3 && (
          <GlowCard className="p-5 space-y-4">
            <div>
              <h2 className="text-sm font-medium text-[#FAFAFA]">
                3. Identity Verification
              </h2>
              <p className="text-xs text-[#A1A1AA] mt-0.5">
                Enable camera access to verify live human presence before
                starting the recorded interview.
              </p>
            </div>

            <WebcamVerification onReady={() => setWebcamReady(true)} />

            {webcamReady && (
              <button
                type="button"
                onClick={() => setStep(4)}
                className="w-full py-2 px-4 rounded-md text-sm font-medium bg-[#F4F4F5] text-[#09090B] hover:bg-[#E4E4E7] transition-colors duration-150"
              >
                Continue to Voice Interview
              </button>
            )}
          </GlowCard>
        )}

        {/* Step 4: Voice Interview */}
        {step === 4 && (
          <div className="space-y-4">
            <GlowCard className="overflow-hidden">
              <div className="px-4 py-2.5 border-b border-[#27272A] flex items-center justify-between">
                <span className="text-xs font-medium text-[#FAFAFA]">
                  Live Identity Feed
                </span>
                <span className="text-[11px] font-mono text-[#71717A]">
                  Active during recording
                </span>
              </div>
              <WebcamVerification compact autoStart={true} />
            </GlowCard>

            <GlowCard className="p-5">
              <div className="mb-4">
                <h2 className="text-sm font-medium text-[#FAFAFA]">
                  4. Voice Interview
                </h2>
                <p className="text-xs text-[#A1A1AA] mt-0.5">
                  Spoken responses are transcribed and attributed as Live
                  Interview evidence.
                </p>
              </div>
              <VoiceCapture prompts={prompts} onVerified={handleVerified} />
            </GlowCard>
          </div>
        )}

        {/* Complete */}
        {step === 'complete' && (
          <GlowCard className="p-8 text-center">
            <div className="w-10 h-10 rounded-md bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center mx-auto mb-3">
              <CheckCircle2
                size={20}
                strokeWidth={1.5}
                className="text-emerald-400"
              />
            </div>
            <h2 className="text-base font-medium text-[#FAFAFA] mb-1">
              Candidate Profile Created
            </h2>
            <p className="text-sm text-[#A1A1AA]">
              Knowledge base assembled and synced. Redirecting to Candidate
              Portal...
            </p>
            {createdId && (
              <p className="text-xs font-mono text-[#71717A] mt-3 tabular-nums">
                ID: {createdId}
              </p>
            )}
          </GlowCard>
        )}
      </main>
    </div>
  );
}
