import Link from 'next/link';
import {
  ArrowRight,
  Mic,
  Users,
  ShieldCheck,
  FileText,
  Check,
  AlertCircle,
} from 'lucide-react';
import { getAuthContext } from '@/lib/auth';
import { SignOutButton } from '@/components/auth/SignOutButton';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const auth = await getAuthContext();
  const role = auth?.role ?? null;
  const isSignedIn = Boolean(auth);

  return (
    <div className="min-h-screen bg-[#09090B] text-[#FAFAFA] flex flex-col">
      {/* Compact Top Utility Bar (48px) */}
      <header className="h-12 px-6 border-b border-[#27272A] flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-5 h-5 rounded-md bg-[#F4F4F5] text-[#09090B] flex items-center justify-center text-[11px] font-mono font-semibold flex-shrink-0">
            N
          </span>
          <span className="text-sm font-medium tracking-tight text-[#FAFAFA]">
            NeuroTwin
          </span>
          <span className="hidden sm:inline-block text-[#27272A]">/</span>
          <span className="hidden sm:inline-block text-xs text-[#71717A] truncate">
            Candidate Verification & Interview Intelligence
          </span>
        </div>

        <div className="flex items-center gap-2.5 flex-shrink-0">
          <div className="hidden md:flex items-center gap-2 text-[11px] font-mono text-[#A1A1AA] border border-[#27272A] bg-[#18181B] rounded-md px-2.5 py-1">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            <span>Evidence-Cited RAG</span>
          </div>
          {isSignedIn ? (
            <>
              <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-mono px-2.5 py-1 rounded-md border border-[#27272A] bg-[#18181B] text-[#A1A1AA]">
                {role ? role.toUpperCase() : 'ROLE PENDING'}
                {auth?.email ? ` · ${auth.email}` : ''}
              </span>
              <SignOutButton compact />
            </>
          ) : (
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium bg-[#F4F4F5] text-[#09090B] hover:bg-[#E4E4E7] transition-colors duration-150"
            >
              <span>Sign In</span>
              <ArrowRight size={13} strokeWidth={1.5} />
            </Link>
          )}
        </div>
      </header>

      {/* Main Centered Content */}
      <main className="flex-1 flex flex-col justify-center max-w-4xl w-full mx-auto px-6 py-10">
        {isSignedIn && !role && (
          <div className="mb-6 rounded-lg border border-amber-500/30 bg-amber-500/10 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs text-amber-200">
              <AlertCircle
                size={15}
                strokeWidth={1.5}
                className="text-amber-400 flex-shrink-0"
              />
              <span>
                Select your role (Candidate or Recruiter) to unlock your portal.
              </span>
            </div>
            <Link
              href="/onboarding/role"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-[#F4F4F5] text-[#09090B] hover:bg-[#E4E4E7] transition-colors"
            >
              <span>Complete Role Setup</span>
              <ArrowRight size={13} strokeWidth={1.5} />
            </Link>
          </div>
        )}
        <div className="mb-8">
          <p className="text-[11px] font-mono uppercase tracking-wider text-[#71717A] mb-2">
            Select Workspace
          </p>
          <h1 className="text-2xl sm:text-3xl font-medium tracking-tight text-[#FAFAFA] mb-2.5">
            Structured candidate verification and evidence-backed interviews
          </h1>
          <p className="text-sm text-[#A1A1AA] max-w-2xl leading-relaxed">
            Candidates assemble a verified knowledge base from resume data,
            GitHub history, and recorded interviews. Hiring teams query the twin
            with every response linked to a verbatim source citation.
          </p>
        </div>

        {/* Dual Workspace Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Candidate Intake */}
          <div className="rounded-lg border border-[#27272A] bg-[#18181B] p-5 flex flex-col justify-between hover:border-[#3F3F46] transition-colors duration-150">
            <div>
              <div className="flex items-center justify-between mb-4">
                <div className="w-8 h-8 rounded-md bg-[#1F1F23] border border-[#27272A] flex items-center justify-center text-[#A1A1AA]">
                  <Mic size={16} strokeWidth={1.5} />
                </div>
                <span className="text-[11px] font-mono uppercase tracking-wider text-[#71717A]">
                  Candidate Intake
                </span>
              </div>

              <h2 className="text-base font-medium tracking-tight text-[#FAFAFA] mb-1.5">
                Create Candidate Profile
              </h2>
              <p className="text-sm text-[#A1A1AA] leading-relaxed mb-5">
                Complete a four-step verification intake to build a grounded
                digital twin from your real experience.
              </p>

              <ul className="space-y-2 mb-6 border-t border-[#27272A] pt-4">
                {[
                  'PDF resume parsing (client-side)',
                  'GitHub repository & code history sync',
                  'Webcam identity verification',
                  '4-question recorded voice interview',
                ].map((item, idx) => (
                  <li
                    key={item}
                    className="flex items-center gap-2.5 text-xs text-[#A1A1AA]"
                  >
                    <span className="w-4 h-4 rounded bg-[#1F1F23] border border-[#27272A] flex items-center justify-center text-[10px] font-mono text-[#71717A] tabular-nums">
                      {idx + 1}
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            {role === 'recruiter' ? (
              <div className="space-y-2">
                <p className="text-[11px] font-mono text-amber-400">
                  Signed in as Recruiter — candidate intake requires a Candidate
                  account.
                </p>
                <SignOutButton
                  className="w-full py-2"
                  label="Sign Out & Switch to Candidate"
                />
              </div>
            ) : (
              <Link
                href={
                  isSignedIn && !role
                    ? '/onboarding/role'
                    : '/candidate/dashboard'
                }
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md text-sm font-medium border border-[#27272A] bg-[#1F1F23] text-[#FAFAFA] hover:bg-[#27272A] hover:border-[#3F3F46] transition-colors duration-150"
              >
                <span>Open Candidate Portal</span>
                <ArrowRight size={15} strokeWidth={1.5} />
              </Link>
            )}
          </div>

          {/* Recruiter Workspace */}
          <div className="rounded-lg border border-[#27272A] bg-[#18181B] p-5 flex flex-col justify-between hover:border-[#3F3F46] transition-colors duration-150">
            <div>
              <div className="flex items-center justify-between mb-4">
                <div className="w-8 h-8 rounded-md bg-[#1F1F23] border border-[#27272A] flex items-center justify-center text-[#A1A1AA]">
                  <Users size={16} strokeWidth={1.5} />
                </div>
                <span className="text-[11px] font-mono uppercase tracking-wider text-[#71717A]">
                  Recruiter Workspace
                </span>
              </div>

              <h2 className="text-base font-medium tracking-tight text-[#FAFAFA] mb-1.5">
                Open Talent Pool & ATS
              </h2>
              <p className="text-sm text-[#A1A1AA] leading-relaxed mb-5">
                Review verified candidates, run job description matching, and
                conduct evidence-cited twin interviews.
              </p>

              <ul className="space-y-2 mb-6 border-t border-[#27272A] pt-4">
                {[
                  {
                    icon: Users,
                    label: 'Candidate Pool & pipeline management',
                  },
                  {
                    icon: FileText,
                    label: 'Split-pane Twin Chat & Evidence Trail',
                  },
                  {
                    icon: ShieldCheck,
                    label: '8-axis Behavioral Assessment & Bias Shield',
                  },
                  {
                    icon: Check,
                    label: 'Candidate Comparison & JD Auto-Match',
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <li
                      key={item.label}
                      className="flex items-center gap-2.5 text-xs text-[#A1A1AA]"
                    >
                      <Icon
                        size={14}
                        strokeWidth={1.5}
                        className="text-emerald-400 flex-shrink-0"
                      />
                      <span>{item.label}</span>
                    </li>
                  );
                })}
              </ul>
            </div>

            {role === 'candidate' ? (
              <div className="space-y-2">
                <p className="text-[11px] font-mono text-amber-400">
                  Signed in as Candidate — recruiter workspace requires a
                  Recruiter account.
                </p>
                <SignOutButton
                  className="w-full py-2"
                  label="Sign Out & Switch to Recruiter"
                />
              </div>
            ) : (
              <Link
                href={
                  isSignedIn && !role
                    ? '/onboarding/role'
                    : '/recruiter/dashboard'
                }
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md text-sm font-medium bg-[#F4F4F5] text-[#09090B] hover:bg-[#E4E4E7] transition-colors duration-150"
              >
                <span>Open Recruiter Workspace</span>
                <ArrowRight size={15} strokeWidth={1.5} />
              </Link>
            )}
          </div>
        </div>
      </main>

      {/* Subtle Footer Metadata */}
      <footer className="border-t border-[#27272A] px-6 py-3 flex flex-wrap items-center justify-between gap-3 text-[11px] font-mono text-[#71717A]">
        <span>NeuroTwin Verification Platform</span>
        <div className="flex flex-wrap items-center gap-4">
          <Link
            href="/privacy"
            className="hover:text-[#FAFAFA] transition-colors"
          >
            Privacy Policy
          </Link>
          <Link
            href="/terms"
            className="hover:text-[#FAFAFA] transition-colors"
          >
            Terms of Service
          </Link>
          <span>Dual-AI Failover (Groq + Gemini)</span>
          <span>Supabase PostgreSQL</span>
        </div>
      </footer>
    </div>
  );
}
