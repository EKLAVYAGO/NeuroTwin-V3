'use client';

import { ShieldCheck, Volume2 } from 'lucide-react';
import type { TwinMessage } from '@/types';
import { formatTime } from '@/lib/utils';

interface MessageBubbleProps {
  message: TwinMessage;
  isPlaying?: boolean;
}

export function MessageBubble({ message, isPlaying }: MessageBubbleProps) {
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
        className={`max-w-[80%] space-y-1 ${isRecruiter ? 'items-end' : 'items-start'} flex flex-col`}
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
          className={`flex items-center gap-2 px-0.5 ${isRecruiter ? 'flex-row-reverse' : 'flex-row'}`}
        >
          <span className="text-[10px] font-mono text-[#71717A] tabular-nums">
            {formatTime(message.timestamp)}
          </span>

          {!isRecruiter && message.evidenceQuote && (
            <div className="flex items-center gap-1 text-[10px] font-mono text-emerald-400">
              <ShieldCheck size={10} strokeWidth={1.5} />
              <span>cited</span>
            </div>
          )}

          {isPlaying && !isRecruiter && (
            <span className="inline-flex items-center gap-1 text-[10px] font-mono text-[#A1A1AA]">
              <Volume2 size={10} strokeWidth={1.5} />
              <span>Playing</span>
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
