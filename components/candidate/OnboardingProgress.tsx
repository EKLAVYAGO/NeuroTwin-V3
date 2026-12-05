'use client';

import { Check } from 'lucide-react';

interface OnboardingProgressProps {
  currentStep: number;
}

const steps = [
  { label: 'Resume', sub: 'PDF extraction' },
  { label: 'GitHub', sub: 'Code history' },
  { label: 'Identity', sub: 'Camera check' },
  { label: 'Interview', sub: '4 questions' },
];

export function OnboardingProgress({ currentStep }: OnboardingProgressProps) {
  return (
    <div className="grid grid-cols-4 gap-2">
      {steps.map((step, i) => {
        const num = i + 1;
        const isDone = currentStep > num;
        const isActive = currentStep === num;

        return (
          <div
            key={step.label}
            className={`rounded-lg border p-2.5 transition-colors duration-150 ${
              isActive
                ? 'border-[#3F3F46] bg-[#18181B]'
                : isDone
                  ? 'border-emerald-500/25 bg-[#18181B]'
                  : 'border-[#27272A] bg-[#111113]'
            }`}
          >
            <div className="flex items-center gap-2 mb-1">
              <span
                className={`w-5 h-5 rounded-md flex items-center justify-center text-[11px] font-mono font-medium tabular-nums ${
                  isDone
                    ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                    : isActive
                      ? 'bg-[#F4F4F5] text-[#09090B]'
                      : 'bg-[#1F1F23] text-[#71717A] border border-[#27272A]'
                }`}
              >
                {isDone ? <Check size={12} strokeWidth={2} /> : num}
              </span>
              <span
                className={`text-xs font-medium truncate ${
                  isActive || isDone ? 'text-[#FAFAFA]' : 'text-[#71717A]'
                }`}
              >
                {step.label}
              </span>
            </div>
            <p className="text-[11px] font-mono text-[#71717A] truncate pl-7">
              {step.sub}
            </p>
          </div>
        );
      })}
    </div>
  );
}
