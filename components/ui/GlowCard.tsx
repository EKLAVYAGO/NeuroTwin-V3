'use client';

import { cn } from '@/lib/utils';

interface GlowCardProps {
  children: React.ReactNode;
  glowColor?: 'cyan' | 'purple' | 'amber' | 'neutral';
  className?: string;
  hover?: boolean;
}

/**
 * Neutral enterprise surface card container (8px radius, #18181B surface, #27272A border).
 */
export function GlowCard({
  children,
  className,
  hover = false,
}: GlowCardProps) {
  return (
    <div
      className={cn(
        'rounded-lg border border-[#27272A] bg-[#18181B] transition-colors duration-150',
        hover && 'hover:border-[#3F3F46] hover:bg-[#1F1F23]',
        className
      )}
    >
      {children}
    </div>
  );
}
