import Link from 'next/link';
import { ArrowLeft, ShieldCheck } from 'lucide-react';

export const metadata = {
  title: 'Privacy Policy — NeuroTwin',
  description:
    'Privacy Policy for NeuroTwin candidate verification and recruiter interview platform.',
};

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen bg-[#09090B] text-[#FAFAFA] flex flex-col">
      <header className="h-14 border-b border-[#27272A] px-6 flex items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-xs text-[#A1A1AA] hover:text-[#FAFAFA] transition-colors"
        >
          <ArrowLeft size={14} strokeWidth={1.5} />
          <span>Back to NeuroTwin</span>
        </Link>
        <span className="text-[11px] font-mono text-[#71717A] uppercase tracking-wider">
          Legal / Privacy
        </span>
      </header>

      <main className="flex-1 max-w-3xl w-full mx-auto px-6 py-12 space-y-8">
        <div className="space-y-2 border-b border-[#27272A] pb-6">
          <div className="inline-flex items-center gap-2 text-xs font-mono text-[#10B981]">
            <ShieldCheck size={14} strokeWidth={1.5} />
            <span>NEUROTWIN PRIVACY POLICY</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Privacy Policy
          </h1>
          <p className="text-xs text-[#71717A] font-mono">
            Last updated: December 5, 2026
          </p>
        </div>

        <section className="space-y-3 text-sm text-[#A1A1AA] leading-relaxed">
          <h2 className="text-base font-medium text-[#FAFAFA]">
            1. Data We Collect
          </h2>
          <p>
            When you sign in with Google OAuth, NeuroTwin receives your basic
            Google profile information: email address, full name, and profile
            avatar URL. Candidates who complete verification may also submit
            resumes, public GitHub handles, voice/text interview responses, and
            code submissions.
          </p>
        </section>

        <section className="space-y-3 text-sm text-[#A1A1AA] leading-relaxed">
          <h2 className="text-base font-medium text-[#FAFAFA]">
            2. How Data Is Used
          </h2>
          <p>
            Authentication data is used solely to verify your identity, assign
            your portal role (Candidate or Recruiter), and enforce row-level
            access controls. Candidate verification materials are used
            exclusively to assemble evidence-backed candidate profiles for
            authorized recruiters evaluating candidates.
          </p>
        </section>

        <section className="space-y-3 text-sm text-[#A1A1AA] leading-relaxed">
          <h2 className="text-base font-medium text-[#FAFAFA]">
            3. Storage & Access Control
          </h2>
          <p>
            User profiles and candidate records are stored in Supabase
            PostgreSQL with Row Level Security (RLS) enabled. Candidates can
            only view their own linked profile and status; other candidates
            cannot access your records. NeuroTwin does not sell or transfer user
            data to third-party advertisers.
          </p>
        </section>

        <section className="space-y-3 text-sm text-[#A1A1AA] leading-relaxed">
          <h2 className="text-base font-medium text-[#FAFAFA]">
            4. Contact & Data Deletion
          </h2>
          <p>
            To request removal of your account or verification data, contact the
            workspace administrator at{' '}
            <a
              href="mailto:eklavyagond18@gmail.com"
              className="text-[#FAFAFA] underline underline-offset-2"
            >
              eklavyagond18@gmail.com
            </a>
            .
          </p>
        </section>
      </main>
    </div>
  );
}
