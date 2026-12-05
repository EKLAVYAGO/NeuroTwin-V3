'use client';

import { ShieldCheck, Quote, Clock } from 'lucide-react';
import type { EvidenceItem } from '@/types';
import { formatTime } from '@/lib/utils';

interface EvidenceBoardProps {
  items: EvidenceItem[];
}

export function EvidenceBoard({ items }: EvidenceBoardProps) {
  return (
    <div className="flex flex-col h-full bg-[#111113]">
      <div className="px-4 py-3 border-b border-[#27272A] flex items-center justify-between">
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
          <div className="flex flex-col items-center justify-center h-full gap-2 text-center py-10">
            <ShieldCheck
              size={18}
              strokeWidth={1.5}
              className="text-[#71717A]"
            />
            <p className="text-xs text-[#A1A1AA]">No citations logged yet</p>
            <p className="text-[11px] font-mono text-[#71717A] max-w-[200px]">
              Verified source quotes appear here as questions are answered.
            </p>
          </div>
        )}

        {items.map((item, idx) => (
          <EvidenceCard key={item.id} item={item} index={idx + 1} />
        ))}
      </div>
    </div>
  );
}

function EvidenceCard({ item, index }: { item: EvidenceItem; index: number }) {
  return (
    <div className="rounded-lg border border-[#27272A] bg-[#18181B] overflow-hidden">
      <div className="px-3 py-2 border-b border-[#27272A] flex items-center justify-between bg-[#1F1F23]">
        <span className="text-[10px] font-mono uppercase tracking-wider text-[#A1A1AA] tabular-nums">
          REF {String(index).padStart(2, '0')} · {item.sourceType}
        </span>
        <div className="flex items-center gap-1 text-[10px] font-mono text-[#71717A] tabular-nums">
          <Clock size={10} strokeWidth={1.5} />
          {formatTime(item.timestamp)}
        </div>
      </div>

      <div className="p-3 space-y-2">
        <div>
          <p className="text-[10px] font-mono uppercase tracking-wider text-[#71717A] mb-0.5">
            Prompt
          </p>
          <p className="text-xs text-[#A1A1AA]">{item.question}</p>
        </div>

        <div>
          <p className="text-[10px] font-mono uppercase tracking-wider text-[#71717A] mb-1 flex items-center gap-1">
            <Quote size={10} strokeWidth={1.5} />
            Verbatim Source
          </p>
          <blockquote className="border-l-2 border-amber-500/60 bg-[#1F1F23] px-3 py-2 rounded-r text-xs text-[#FAFAFA] font-mono leading-relaxed">
            {item.evidenceQuote}
          </blockquote>
        </div>
      </div>
    </div>
  );
}
