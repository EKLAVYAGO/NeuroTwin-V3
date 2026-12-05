'use client';

import { useEffect, useState, useRef } from 'react';
import {
  Mic,
  MicOff,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  Loader2,
} from 'lucide-react';
import { useSpeechRecognition } from '@/hooks/useSpeechRecognition';

type GlowColor = 'purple' | 'cyan' | 'amber';
const MIN_CHARS_PER_Q = 50;

export interface QuestionPrompt {
  type: string;
  title: string;
  glow: GlowColor;
  text: string;
}

interface VoiceCaptureProps {
  prompts: QuestionPrompt[];
  onVerified: (fullTranscript: string, audioData?: string) => void;
}

export function VoiceCapture({ prompts, onVerified }: VoiceCaptureProps) {
  const [qIndex, setQIndex] = useState(0);
  const [accumulated, setAccumulated] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const accumulatedRef = useRef('');
  const shouldSubmitRef = useRef(false);
  const hasSubmittedRef = useRef(false);

  useEffect(() => {
    accumulatedRef.current = accumulated;
  }, [accumulated]);

  useEffect(() => {
    let streamRef: MediaStream | null = null;
    let isCancelled = false;
    navigator.mediaDevices
      .getUserMedia({ audio: true })
      .then((stream) => {
        if (isCancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef = stream;
        const mr = new MediaRecorder(stream);
        mediaRecorderRef.current = mr;
        mr.ondataavailable = (e) => {
          if (e.data.size > 0) chunksRef.current.push(e.data);
        };
        mr.onstop = () => {
          if (!shouldSubmitRef.current || hasSubmittedRef.current) return;
          hasSubmittedRef.current = true;
          const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
          const reader = new FileReader();
          reader.onloadend = () => {
            onVerified(accumulatedRef.current.trim(), reader.result as string);
          };
          reader.readAsDataURL(blob);
        };
        mr.start(2000);
      })
      .catch((e) => console.error('Audio recording disabled', e));

    return () => {
      isCancelled = true;
      if (
        mediaRecorderRef.current &&
        mediaRecorderRef.current.state !== 'inactive'
      ) {
        mediaRecorderRef.current.stop();
      }
      if (streamRef) streamRef.getTracks().forEach((t) => t.stop());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const {
    transcript,
    interimTranscript,
    isListening,
    isSupported,
    error,
    startListening,
    stopListening,
    resetTranscript,
  } = useSpeechRecognition();

  const total = transcript + interimTranscript;
  const isReady = transcript.length >= MIN_CHARS_PER_Q;
  const progress = Math.min((transcript.length / MIN_CHARS_PER_Q) * 100, 100);

  const handleNext = () => {
    if (isSubmitting || shouldSubmitRef.current) return;

    const newlyAccumulated =
      accumulated +
      `\n\nQuestion ${qIndex + 1} [${prompts[qIndex].type}]: ${prompts[qIndex].text}\nAnswer: ${transcript}`;

    if (qIndex < prompts.length - 1) {
      setAccumulated(newlyAccumulated);
      setQIndex(qIndex + 1);
      resetTranscript();
    } else {
      accumulatedRef.current = newlyAccumulated;
      shouldSubmitRef.current = true;
      setIsSubmitting(true);
      if (
        mediaRecorderRef.current &&
        mediaRecorderRef.current.state !== 'inactive'
      ) {
        mediaRecorderRef.current.stop();
      } else if (!hasSubmittedRef.current) {
        hasSubmittedRef.current = true;
        onVerified(newlyAccumulated.trim());
      }
    }
  };

  const currentPrompt = prompts[qIndex];

  if (!prompts || prompts.length === 0) {
    return (
      <p className="text-xs font-mono text-[#71717A]">
        Loading interview questions...
      </p>
    );
  }

  return (
    <div className="space-y-4">
      {/* Progress bars */}
      <div className="flex items-center gap-1.5">
        {prompts.map((_, idx) => (
          <div
            key={idx}
            className={`h-1 flex-1 rounded-full transition-colors duration-150 ${
              idx < qIndex
                ? 'bg-emerald-500'
                : idx === qIndex
                  ? 'bg-[#FAFAFA]'
                  : 'bg-[#27272A]'
            }`}
          />
        ))}
      </div>

      {/* Prompt Card */}
      <div className="rounded-lg border border-[#27272A] bg-[#1F1F23] p-4 border-l-2 border-l-[#FAFAFA]">
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <span className="text-[11px] font-mono uppercase tracking-wider text-[#A1A1AA] tabular-nums">
            Question {qIndex + 1} of {prompts.length} · {currentPrompt.title}
          </span>
          <span className="text-[11px] font-mono px-2 py-0.5 rounded-md border border-[#27272A] bg-[#18181B] text-[#A1A1AA]">
            {currentPrompt.type}
          </span>
        </div>
        <p className="text-sm text-[#FAFAFA] leading-relaxed">
          {currentPrompt.text}
        </p>
      </div>

      {/* Microphone Control */}
      <div className="flex flex-col items-center gap-2.5 py-2">
        {!isSupported && (
          <div className="w-full flex items-center gap-2 text-amber-400 text-xs bg-amber-500/10 border border-amber-500/25 px-3 py-2 rounded-md">
            <AlertCircle size={14} strokeWidth={1.5} />
            <span>
              Web Speech recognition requires Chrome or Chromium-based browsers.
            </span>
          </div>
        )}

        <button
          type="button"
          onClick={isListening ? stopListening : startListening}
          disabled={!isSupported}
          aria-label={isListening ? 'Stop recording' : 'Start recording'}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium border transition-colors duration-150 disabled:opacity-40 disabled:cursor-not-allowed ${
            isListening
              ? 'bg-rose-500/15 border-rose-500/40 text-rose-400 hover:bg-rose-500/20'
              : isReady
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/15'
                : 'bg-[#1F1F23] border-[#27272A] text-[#FAFAFA] hover:bg-[#27272A] hover:border-[#3F3F46]'
          }`}
        >
          {isListening ? (
            <MicOff size={16} strokeWidth={1.5} />
          ) : (
            <Mic size={16} strokeWidth={1.5} />
          )}
          <span>
            {isListening
              ? 'Stop Recording'
              : isReady
                ? 'Response Captured (Record More)'
                : 'Start Recording'}
          </span>
        </button>

        <p className="text-[11px] font-mono text-[#71717A]">
          {isListening
            ? 'Recording audio and transcript...'
            : isReady
              ? 'Minimum response length reached'
              : `Speak at least ${MIN_CHARS_PER_Q} characters to proceed`}
        </p>
      </div>

      {/* Transcript Box */}
      {(transcript || interimTranscript) && (
        <div className="rounded-lg border border-[#27272A] bg-[#111113] p-3.5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-mono uppercase tracking-wider text-[#71717A]">
              Live Transcript
            </span>
            <button
              type="button"
              onClick={resetTranscript}
              className="text-xs text-[#71717A] hover:text-[#FAFAFA] transition-colors duration-150"
            >
              Clear
            </button>
          </div>
          <div className="text-sm leading-relaxed max-h-32 overflow-y-auto">
            <span className="text-[#FAFAFA]">{transcript}</span>
            <span className="text-[#71717A] italic">{interimTranscript}</span>
          </div>
        </div>
      )}

      {/* Character Counter */}
      {total.length > 0 && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-mono text-[#71717A] tabular-nums">
            <span>
              {transcript.length} / {MIN_CHARS_PER_Q} chars minimum
            </span>
            {isReady && (
              <span className="text-emerald-400 inline-flex items-center gap-1">
                <CheckCircle2 size={12} strokeWidth={1.5} /> Ready
              </span>
            )}
          </div>
          <div className="h-1 bg-[#27272A] rounded-full overflow-hidden">
            <div
              className={`h-full transition-all duration-150 ${
                isReady ? 'bg-emerald-500' : 'bg-[#A1A1AA]'
              }`}
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      {error && <p className="text-xs text-rose-400 text-center">{error}</p>}

      {/* Submit / Next */}
      <button
        type="button"
        disabled={!isReady || isListening || isSubmitting}
        onClick={handleNext}
        className={`w-full py-2 px-4 rounded-md text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors duration-150 ${
          isReady && !isListening && !isSubmitting
            ? 'bg-[#F4F4F5] text-[#09090B] hover:bg-[#E4E4E7]'
            : 'bg-[#1F1F23] border border-[#27272A] text-[#71717A] cursor-not-allowed'
        }`}
      >
        {isSubmitting ? (
          <>
            <Loader2 size={15} strokeWidth={1.5} className="animate-spin" />
            <span>Submitting Profile...</span>
          </>
        ) : qIndex < prompts.length - 1 ? (
          <>
            <span>Next Question</span>
            <ArrowRight size={15} strokeWidth={1.5} />
          </>
        ) : (
          <span>Complete & Submit Profile</span>
        )}
      </button>
    </div>
  );
}
