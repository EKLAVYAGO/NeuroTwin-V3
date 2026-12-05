'use client';

import { useState } from 'react';
import { Github, Loader2, Search, ArrowRight } from 'lucide-react';
import { GlowCard } from '@/components/ui/GlowCard';

interface GitHubSyncProps {
  onComplete: (data: string) => void;
}

function extractGitHubUsername(input: string): string {
  const trimmed = input.trim().replace(/^@/, '');
  if (!trimmed) return '';

  // Support full URLs like https://github.com/username or github.com/username/repo
  const match = trimmed.match(
    /(?:https?:\/\/)?(?:www\.)?github\.com\/([^/?#\s]+)/i
  );
  if (match?.[1]) {
    return match[1].trim();
  }

  return trimmed.split(/[/?#\s]/)[0] || '';
}

export function GitHubSync({ onComplete }: GitHubSyncProps) {
  const [username, setUsername] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const fetchGitHub = async () => {
    const handle = extractGitHubUsername(username);
    if (!handle) {
      onComplete('');
      return;
    }

    setIsLoading(true);
    setError('');
    try {
      const res = await fetch(
        `https://api.github.com/users/${encodeURIComponent(handle)}/repos?sort=updated&per_page=5`
      );
      if (!res.ok) {
        if (res.status === 404)
          throw new Error(`GitHub user "${handle}" not found.`);
        throw new Error('GitHub API rate limit or network error.');
      }

      const repos = await res.json();
      if (!Array.isArray(repos) || repos.length === 0) {
        throw new Error(`No public repositories found for "${handle}".`);
      }

      const formattedData = repos
        .map(
          (r: any) =>
            `- **${r.name}** (${r.language || 'Unknown'}): ${r.description || 'No description'} [${r.stargazers_count} stars]`
        )
        .join('\n');

      onComplete(
        `GitHub Username: ${handle}\n\nRecent Repositories:\n${formattedData}`
      );
    } catch (err: any) {
      setError(err.message || 'Failed to sync GitHub repositories.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <GlowCard className="p-5 space-y-4">
      <div className="flex items-start gap-3">
        <div className="w-8 h-8 rounded-md bg-[#1F1F23] border border-[#27272A] flex items-center justify-center text-[#A1A1AA] flex-shrink-0">
          <Github size={16} strokeWidth={1.5} />
        </div>
        <div>
          <h2 className="text-sm font-medium text-[#FAFAFA]">
            2. Sync GitHub Repositories
          </h2>
          <p className="text-xs text-[#A1A1AA] mt-0.5">
            Attach your public repositories so recruiters can inspect verified
            project history.
          </p>
        </div>
      </div>

      <div className="space-y-2">
        <label
          htmlFor="github-username"
          className="block text-[11px] font-mono uppercase tracking-wider text-[#71717A]"
        >
          GitHub Handle
        </label>
        <div className="relative">
          <Search
            size={14}
            strokeWidth={1.5}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[#71717A]"
          />
          <input
            id="github-username"
            type="text"
            placeholder="e.g. gaearon or https://github.com/gaearon"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && username.trim() && !isLoading) {
                fetchGitHub();
              }
            }}
            disabled={isLoading}
            className="w-full rounded-md border border-[#27272A] bg-[#09090B] pl-9 pr-3 py-2 text-sm font-mono text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none focus:border-[#3F3F46] transition-colors duration-150"
          />
        </div>
        {error && <p className="text-xs text-rose-400">{error}</p>}
      </div>

      <div className="flex flex-col sm:flex-row gap-2 pt-1">
        <button
          type="button"
          onClick={fetchGitHub}
          disabled={isLoading || !username.trim()}
          className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md text-sm font-medium bg-[#F4F4F5] text-[#09090B] hover:bg-[#E4E4E7] disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-150"
        >
          {isLoading ? (
            <Loader2 size={15} strokeWidth={1.5} className="animate-spin" />
          ) : (
            <Github size={15} strokeWidth={1.5} />
          )}
          <span>{isLoading ? 'Syncing...' : 'Sync Repositories'}</span>
        </button>

        <button
          type="button"
          onClick={() => onComplete('')}
          disabled={isLoading}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-md text-sm font-medium border border-[#27272A] bg-[#1F1F23] text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-[#27272A] transition-colors duration-150"
        >
          <span>Skip Step</span>
          <ArrowRight size={14} strokeWidth={1.5} />
        </button>
      </div>
    </GlowCard>
  );
}
