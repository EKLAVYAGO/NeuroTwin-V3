'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Search, Users, Network, Home, ArrowRight, X } from 'lucide-react';
import { getAllCandidates, type CandidateProfile } from '@/lib/store';
import { fetchAllCandidates } from '@/lib/db';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  biasShield?: boolean;
}

export function CommandPalette({
  open,
  onClose,
  biasShield = false,
}: CommandPaletteProps) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [candidates, setCandidates] = useState<CandidateProfile[]>([]);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setCandidates(getAllCandidates());
    fetchAllCandidates({ autoSeed: false })
      .then((rows) => {
        if (rows.length > 0) setCandidates(rows);
      })
      .catch(() => {});
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const navItems = useMemo(
    () => [
      {
        label: 'Candidate Pool',
        hint: '/recruiter/dashboard',
        href: '/recruiter/dashboard',
        icon: Users,
      },
      {
        label: 'Skill Graph',
        hint: '/recruiter/dashboard/graph',
        href: '/recruiter/dashboard/graph',
        icon: Network,
      },
      { label: 'Workspace Home', hint: '/', href: '/', icon: Home },
    ],
    []
  );

  const filteredNav = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return navItems;
    return navItems.filter(
      (n) =>
        n.label.toLowerCase().includes(q) || n.hint.toLowerCase().includes(q)
    );
  }, [query, navItems]);

  const filteredCandidates = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return candidates.slice(0, 6);
    return candidates
      .filter(
        (c) =>
          c.candidateName.toLowerCase().includes(q) ||
          (c.currentRole || '').toLowerCase().includes(q) ||
          c.id.toLowerCase().includes(q) ||
          (c.pipelineStatus || '').toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [query, candidates]);

  if (!open) return null;

  const navigate = (href: string) => {
    onClose();
    router.push(href);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-24 px-4 bg-black/70"
      role="dialog"
      aria-modal="true"
      aria-label="Command search"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-lg border border-[#3F3F46] bg-[#18181B] overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 px-3.5 py-2.5 border-b border-[#27272A]">
          <Search size={16} strokeWidth={1.5} className="text-[#71717A]" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to candidate, role, or page..."
            className="flex-1 bg-transparent text-sm text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="p-1 rounded-md text-[#71717A] hover:text-[#FAFAFA] hover:bg-[#27272A] transition-colors duration-150"
          >
            <X size={14} strokeWidth={1.5} />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2 space-y-3">
          {filteredNav.length > 0 && (
            <div>
              <p className="px-2 py-1 text-[11px] font-medium uppercase tracking-wider text-[#71717A]">
                Navigation
              </p>
              <div className="space-y-0.5">
                {filteredNav.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.href}
                      type="button"
                      onClick={() => navigate(item.href)}
                      className="w-full flex items-center justify-between px-2.5 py-2 rounded-md text-left text-sm text-[#FAFAFA] hover:bg-[#27272A] transition-colors duration-150"
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon
                          size={16}
                          strokeWidth={1.5}
                          className="text-[#A1A1AA]"
                        />
                        <span>{item.label}</span>
                      </span>
                      <span className="text-[11px] font-mono text-[#71717A]">
                        {item.hint}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {filteredCandidates.length > 0 && (
            <div>
              <p className="px-2 py-1 text-[11px] font-medium uppercase tracking-wider text-[#71717A]">
                Candidates
              </p>
              <div className="space-y-0.5">
                {filteredCandidates.map((c) => {
                  const label = biasShield
                    ? `Candidate [${c.id.split('-').pop()}]`
                    : c.candidateName;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => navigate(`/recruiter/interview/${c.id}`)}
                      className="w-full flex items-center justify-between px-2.5 py-2 rounded-md text-left text-sm text-[#FAFAFA] hover:bg-[#27272A] transition-colors duration-150"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-6 h-6 rounded-md bg-[#1F1F23] border border-[#27272A] flex items-center justify-center text-[11px] font-mono text-[#A1A1AA] flex-shrink-0">
                          {biasShield
                            ? '#'
                            : c.candidateName.charAt(0).toUpperCase()}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm text-[#FAFAFA] truncate">
                            {label}
                          </p>
                          <p className="text-xs text-[#71717A] truncate">
                            {c.currentRole || c.pipelineStatus || 'Applied'}
                          </p>
                        </div>
                      </div>
                      <ArrowRight
                        size={14}
                        strokeWidth={1.5}
                        className="text-[#71717A] flex-shrink-0"
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {filteredNav.length === 0 && filteredCandidates.length === 0 && (
            <p className="px-3 py-6 text-center text-xs text-[#71717A]">
              No matching routes or candidates.
            </p>
          )}
        </div>

        <div className="px-3.5 py-2 border-t border-[#27272A] bg-[#111113] flex items-center justify-between text-[11px] font-mono text-[#71717A]">
          <span>Select to open</span>
          <span>ESC to close</span>
        </div>
      </div>
    </div>
  );
}
