'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Users,
  Network,
  Home,
  Search,
  Shield,
  Menu,
  X,
  ChevronRight,
  User,
} from 'lucide-react';
import { CommandPalette } from './CommandPalette';
import { SignOutButton } from '@/components/auth/SignOutButton';
import { createBrowserSupabaseClient } from '@/lib/supabase/client';

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

interface AppShellProps {
  children: React.ReactNode;
  breadcrumbs: BreadcrumbItem[];
  biasShield?: boolean;
  onToggleBiasShield?: () => void;
  headerActions?: React.ReactNode;
  fullBleed?: boolean;
}

export function AppShell({
  children,
  breadcrumbs,
  biasShield = false,
  onToggleBiasShield,
  headerActions,
  fullBleed = false,
}: AppShellProps) {
  const pathname = usePathname();
  const [cmdOpen, setCmdOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [avatarBroken, setAvatarBroken] = useState(false);
  const [userInfo, setUserInfo] = useState<{
    name: string;
    email: string;
    avatarUrl: string | null;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    try {
      const supabase = createBrowserSupabaseClient();
      supabase.auth
        .getUser()
        .then(async ({ data: { user } }) => {
          if (!user || cancelled) return;
          const { data: profile } = await supabase
            .from('profiles')
            .select('full_name, email, avatar_url')
            .eq('id', user.id)
            .maybeSingle();

          if (cancelled) return;
          const meta = (user.user_metadata || {}) as Record<string, unknown>;
          const name =
            profile?.full_name ||
            (typeof meta.full_name === 'string' ? meta.full_name : null) ||
            (typeof meta.name === 'string' ? meta.name : null) ||
            user.email?.split('@')[0] ||
            'Recruiter';
          const avatarUrl =
            profile?.avatar_url ||
            (typeof meta.avatar_url === 'string' ? meta.avatar_url : null) ||
            (typeof meta.picture === 'string' ? meta.picture : null);
          setUserInfo({
            name,
            email: profile?.email || user.email || '',
            avatarUrl,
          });
        })
        .catch(() => {});
    } catch {
      // ignore when supabase client unavailable
    }
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const navGroups = [
    {
      title: 'Workspace',
      items: [
        {
          label: 'Candidate Pool',
          href: '/recruiter/dashboard',
          icon: Users,
          active:
            pathname === '/recruiter/dashboard' ||
            pathname?.startsWith('/recruiter/interview/'),
        },
        {
          label: 'Skill Graph',
          href: '/recruiter/dashboard/graph',
          icon: Network,
          active: pathname === '/recruiter/dashboard/graph',
        },
      ],
    },
    {
      title: 'System',
      items: [
        {
          label: 'Role Portal',
          href: '/',
          icon: Home,
          active: pathname === '/',
        },
      ],
    },
  ];

  const SidebarContent = (
    <div className="flex flex-col h-full bg-[#111113] border-r border-[#27272A]">
      {/* Brand */}
      <div className="h-12 px-4 border-b border-[#27272A] flex items-center justify-between flex-shrink-0">
        <Link
          href="/"
          className="flex items-center gap-2 text-sm font-medium tracking-tight text-[#FAFAFA]"
          onClick={() => setMobileNavOpen(false)}
        >
          <span className="w-5 h-5 rounded-md bg-[#F4F4F5] text-[#09090B] flex items-center justify-center text-[11px] font-mono font-semibold">
            N
          </span>
          <span>NeuroTwin</span>
        </Link>
        <span className="hidden md:inline-block text-[10px] font-mono uppercase tracking-wider text-[#71717A] border border-[#27272A] rounded-md px-1.5 py-0.5">
          ATS
        </span>
        {mobileNavOpen && (
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            aria-label="Close navigation"
            className="md:hidden p-1 rounded-md text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-[#27272A] transition-colors duration-150"
          >
            <X size={16} strokeWidth={1.5} />
          </button>
        )}
      </div>

      {/* Cmd+K trigger */}
      <div className="p-3 border-b border-[#27272A]">
        <button
          type="button"
          onClick={() => setCmdOpen(true)}
          className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-md border border-[#27272A] bg-[#18181B] hover:border-[#3F3F46] hover:bg-[#1F1F23] text-xs text-[#A1A1AA] transition-colors duration-150"
        >
          <span className="flex items-center gap-2">
            <Search size={14} strokeWidth={1.5} className="text-[#71717A]" />
            <span>Search...</span>
          </span>
          <kbd className="text-[10px] font-mono text-[#71717A] bg-[#111113] border border-[#27272A] rounded px-1.5 py-0.5">
            ⌘K
          </kbd>
        </button>
      </div>

      {/* Navigation Groups */}
      <nav
        className="flex-1 overflow-y-auto p-3 space-y-5"
        aria-label="Primary navigation"
      >
        {navGroups.map((group) => (
          <div key={group.title}>
            <p className="px-2 mb-1.5 text-[11px] font-medium uppercase tracking-wider text-[#71717A]">
              {group.title}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileNavOpen(false)}
                    className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-sm transition-colors duration-150 ${
                      item.active
                        ? 'bg-[#27272A] text-[#FAFAFA] font-medium'
                        : 'text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-[#1F1F23]'
                    }`}
                  >
                    <Icon
                      size={16}
                      strokeWidth={1.5}
                      className="flex-shrink-0"
                    />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Authenticated Recruiter Footer */}
      <div className="p-3 border-t border-[#27272A] space-y-2.5">
        {userInfo && (
          <div className="flex items-center gap-2.5 min-w-0">
            {userInfo.avatarUrl && !avatarBroken ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={userInfo.avatarUrl}
                alt={userInfo.name}
                onError={() => setAvatarBroken(true)}
                className="w-7 h-7 rounded-md border border-[#27272A] object-cover flex-shrink-0"
              />
            ) : (
              <div className="w-7 h-7 rounded-md bg-[#1F1F23] border border-[#27272A] flex items-center justify-center text-[11px] font-mono text-[#A1A1AA] flex-shrink-0">
                {userInfo.name.charAt(0).toUpperCase() || (
                  <User size={13} strokeWidth={1.5} />
                )}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-[#FAFAFA] truncate">
                {userInfo.name}
              </p>
              <p className="text-[10px] font-mono text-[#71717A] truncate">
                {userInfo.email}
              </p>
            </div>
          </div>
        )}
        <SignOutButton className="w-full" compact />
        <div className="flex items-center justify-between text-[11px] font-mono text-[#71717A] pt-1">
          <span>Evaluation Engine</span>
          <span className="inline-flex items-center gap-1.5 text-emerald-400">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            Online
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#09090B] text-[#FAFAFA] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden md:block w-[232px] flex-shrink-0 sticky top-0 h-screen">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-40 md:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
        >
          <div
            className="fixed inset-0 bg-black/70"
            onClick={() => setMobileNavOpen(false)}
          />
          <div className="relative z-10 w-[232px] h-full">{SidebarContent}</div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col min-h-screen">
        {/* Top Utility Bar (48px) */}
        <header className="h-12 px-4 border-b border-[#27272A] bg-[#09090B] flex items-center justify-between gap-3 sticky top-0 z-20 flex-shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation"
              className="md:hidden p-1.5 rounded-md border border-[#27272A] text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-[#1F1F23] transition-colors duration-150"
            >
              <Menu size={16} strokeWidth={1.5} />
            </button>

            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-1.5 text-xs min-w-0"
            >
              {breadcrumbs.map((crumb, idx) => {
                const isLast = idx === breadcrumbs.length - 1;
                return (
                  <span
                    key={`${crumb.label}-${idx}`}
                    className="flex items-center gap-1.5 min-w-0"
                  >
                    {idx > 0 && (
                      <ChevronRight
                        size={13}
                        strokeWidth={1.5}
                        className="text-[#71717A] flex-shrink-0"
                      />
                    )}
                    {crumb.href && !isLast ? (
                      <Link
                        href={crumb.href}
                        className="text-[#A1A1AA] hover:text-[#FAFAFA] transition-colors duration-150 truncate"
                      >
                        {crumb.label}
                      </Link>
                    ) : (
                      <span
                        className={`truncate ${
                          isLast
                            ? 'text-[#FAFAFA] font-medium'
                            : 'text-[#A1A1AA]'
                        }`}
                      >
                        {crumb.label}
                      </span>
                    )}
                  </span>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2 flex-shrink-0">
            {onToggleBiasShield && (
              <button
                type="button"
                onClick={onToggleBiasShield}
                aria-pressed={biasShield}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border transition-colors duration-150 ${
                  biasShield
                    ? 'bg-amber-500/10 border-amber-500/30 text-amber-400'
                    : 'bg-[#18181B] border-[#27272A] text-[#A1A1AA] hover:text-[#FAFAFA] hover:border-[#3F3F46]'
                }`}
              >
                <Shield size={14} strokeWidth={1.5} />
                <span className="hidden sm:inline">Bias Shield</span>
                <span className="font-mono text-[10px] uppercase">
                  {biasShield ? 'On' : 'Off'}
                </span>
              </button>
            )}
            {headerActions}
          </div>
        </header>

        <main
          className={
            fullBleed ? 'flex-1 min-h-0 flex flex-col' : 'flex-1 p-4 md:p-6'
          }
        >
          {children}
        </main>
      </div>

      <CommandPalette
        open={cmdOpen}
        onClose={() => setCmdOpen(false)}
        biasShield={biasShield}
      />
    </div>
  );
}
