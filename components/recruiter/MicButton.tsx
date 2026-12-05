'use client';

import { Mic, MicOff, Loader2 } from 'lucide-react';
import type { MicState } from '@/types';

interface MicButtonProps {
  state: MicState;
  onStart: () => void;
  onStop: () => void;
}

export function MicButton({ state, onStart, onStop }: MicButtonProps) {
  const isRecording = state === 'recording';
  const isProcessing = state === 'processing';

  return (
    <button
      type="button"
      onMouseDown={onStart}
      onMouseUp={onStop}
      onTouchStart={onStart}
      onTouchEnd={onStop}
      disabled={isProcessing}
      aria-label={isRecording ? 'Release to send' : 'Hold to speak'}
      title={isRecording ? 'Release to send' : 'Hold to speak'}
      className={`h-[38px] w-[38px] rounded-md border flex items-center justify-center transition-colors duration-150 ${
        isRecording
          ? 'bg-rose-500/15 border-rose-500/40 text-rose-400'
          : isProcessing
            ? 'bg-[#1F1F23] border-[#3F3F46] text-[#A1A1AA]'
            : 'bg-[#18181B] border-[#27272A] text-[#A1A1AA] hover:text-[#FAFAFA] hover:border-[#3F3F46]'
      } disabled:cursor-wait`}
    >
      {isProcessing ? (
        <Loader2 size={15} strokeWidth={1.5} className="animate-spin" />
      ) : isRecording ? (
        <MicOff size={15} strokeWidth={1.5} />
      ) : (
        <Mic size={15} strokeWidth={1.5} />
      )}
    </button>
  );
}
