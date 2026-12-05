'use client';

type Status =
  | 'idle'
  | 'recording'
  | 'processing'
  | 'verified'
  | 'error'
  | 'active';

interface StatusBadgeProps {
  status: Status;
  label?: string;
}

const statusConfig: Record<
  Status,
  { classes: string; dot: string; label: string }
> = {
  idle: {
    classes: 'text-[#A1A1AA] bg-[#1F1F23] border-[#27272A]',
    dot: 'bg-[#71717A]',
    label: 'Idle',
  },
  recording: {
    classes: 'text-rose-400 bg-rose-500/10 border-rose-500/25',
    dot: 'bg-rose-400',
    label: 'Recording',
  },
  processing: {
    classes: 'text-amber-400 bg-amber-500/10 border-amber-500/25',
    dot: 'bg-amber-400',
    label: 'Processing',
  },
  verified: {
    classes: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/25',
    dot: 'bg-emerald-400',
    label: 'Verified',
  },
  active: {
    classes: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/25',
    dot: 'bg-emerald-400',
    label: 'Active',
  },
  error: {
    classes: 'text-rose-400 bg-rose-500/10 border-rose-500/25',
    dot: 'bg-rose-400',
    label: 'Error',
  },
};

export function StatusBadge({ status, label }: StatusBadgeProps) {
  const config = statusConfig[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-mono font-medium border ${config.classes}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${config.dot}`} />
      {label || config.label}
    </span>
  );
}
