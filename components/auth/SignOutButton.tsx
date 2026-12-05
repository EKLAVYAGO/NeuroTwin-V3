'use client';

import { useState } from 'react';
import { LogOut, Loader2 } from 'lucide-react';
import { createBrowserSupabaseClient } from '@/lib/supabase/client';
import { clearPool } from '@/lib/store';

interface SignOutButtonProps {
  className?: string;
  compact?: boolean;
  label?: string;
}

export function SignOutButton({
  className = '',
  compact = false,
  label = 'Sign Out',
}: SignOutButtonProps) {
  const [loading, setLoading] = useState(false);

  const handleSignOut = async () => {
    if (loading) return;
    setLoading(true);
    try {
      try {
        const supabase = createBrowserSupabaseClient();
        await supabase.auth.signOut();
      } catch {
        // continue with server signout
      }
      await fetch('/api/auth/signout', { method: 'POST' });
    } finally {
      clearPool();
      if (typeof window !== 'undefined') {
        Object.keys(window.localStorage)
          .filter((k) => k.startsWith('neurotwin_'))
          .forEach((k) => window.localStorage.removeItem(k));
        window.location.assign('/login');
      }
    }
  };

  return (
    <button
      type="button"
      onClick={handleSignOut}
      disabled={loading}
      aria-label="Sign out"
      className={`inline-flex items-center justify-center gap-1.5 rounded-md border border-[#27272A] bg-[#18181B] text-xs font-medium text-[#A1A1AA] hover:text-[#FAFAFA] hover:border-[#3F3F46] hover:bg-[#1F1F23] transition-colors duration-150 disabled:opacity-50 ${
        compact ? 'px-2 py-1' : 'px-3 py-1.5'
      } ${className}`}
    >
      {loading ? (
        <Loader2 size={13} strokeWidth={1.5} className="animate-spin" />
      ) : (
        <LogOut size={13} strokeWidth={1.5} />
      )}
      <span>{loading ? 'Signing out...' : label}</span>
    </button>
  );
}
