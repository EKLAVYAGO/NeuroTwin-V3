'use client';

import { Loader2 } from 'lucide-react';

export function LoadingPulse({ label = 'Processing' }: { label?: string }) {
  return (
    <div className="inline-flex items-center gap-2 px-3 py-2 text-xs font-mono text-[#A1A1AA]">
      <Loader2
        size={14}
        strokeWidth={1.5}
        className="animate-spin text-[#71717A]"
      />
      <span>{label}</span>
    </div>
  );
}
