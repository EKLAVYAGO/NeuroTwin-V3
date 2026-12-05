import Link from 'next/link';
import { ArrowLeft, FileText } from 'lucide-react';

export const metadata = {
  title: 'Terms of Service — NeuroTwin',
  description:
    'Terms of Service for the NeuroTwin verification and interview platform.',
};

export default function TermsPage() {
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
          Legal / Terms
        </span>
      </header>

      <main className="flex-1 max-w-3xl w-full mx-auto px-6 py-12 space-y-8">
        <div className="space-y-2 border-b border-[#27272A] pb-6">
          <div className="inline-flex items-center gap-2 text-xs font-mono text-[#A1A1AA]">
            <FileText size={14} strokeWidth={1.5} />
            <span>NEUROTWIN TERMS OF SERVICE</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Terms of Service
          </h1>
          <p className="text-xs text-[#71717A] font-mono">
            Last updated: December 5, 2026
          </p>
        </div>

        <section className="space-y-3 text-sm text-[#A1A1AA] leading-relaxed">
          <h2 className="text-base font-medium text-[#FAFAFA]">
            1. Platform Purpose
          </h2>
          <p>
            NeuroTwin provides candidate intake verification and evidence-backed
            technical interviewing workflows for candidates and recruiting
            teams.
          </p>
        </section>

        <section className="space-y-3 text-sm text-[#A1A1AA] leading-relaxed">
          <h2 className="text-base font-medium text-[#FAFAFA]">
            2. Account Responsibilities
          </h2>
          <p>
            Users must select their accurate role (Candidate / Student or
            Recruiter) during onboarding and submit authentic information during
            verification. Automated scraping or unauthorized access attempts are
            prohibited.
          </p>
        </section>

        <section className="space-y-3 text-sm text-[#A1A1AA] leading-relaxed">
          <h2 className="text-base font-medium text-[#FAFAFA]">
            3. Support Contact
          </h2>
          <p>
            Questions regarding these terms may be sent to{' '}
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
