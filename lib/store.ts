import { generateUUID } from './utils';
import { mockCandidates } from './mockData';
import type {
  ActivityLogEntry,
  CodeSubmission,
  EvaluationRecord,
  PipelineStatus,
  ProctoringLog,
} from '@/types';

export interface CandidateProfile {
  id: string;
  candidateName: string;
  email?: string;
  phone?: string;
  linkedinUrl?: string;
  currentRole?: string;
  yearsOfExperience?: number;
  pipelineStatus?: PipelineStatus | string;
  fileName: string;
  resumeText: string;
  fullTranscript: string;
  githubUsername?: string;
  githubData?: string;
  codeSubmission?: CodeSubmission | null;
  proctoringLog?: ProctoringLog | null;
  recruiterNotes?: string;
  audioData?: string;
  candidateKnowledgeBase: string;
  uploadedAt: string;
  wordCount: number;
  proctorWarning?: boolean;
  isGhost?: boolean;
  latestEvaluation?: EvaluationRecord | null;
  activityLogs?: ActivityLogEntry[];
}

const STORAGE_KEY = 'neurotwin_candidates_v1';

const _pool: Map<string, CandidateProfile> = new Map(
  mockCandidates.map((c) => [c.id, c])
);
let _hydratedFromStorage = false;

function readStorage(): CandidateProfile[] | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CandidateProfile[]) : null;
  } catch {
    return null;
  }
}

function writeStorage(profiles: CandidateProfile[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(profiles));
  } catch (err) {
    console.warn('[store] localStorage write skipped:', err);
  }
}

function ensureHydrated(): void {
  if (_hydratedFromStorage || typeof window === 'undefined') return;
  _hydratedFromStorage = true;
  const cached = readStorage();
  if (cached && cached.length > 0) {
    _pool.clear();
    cached.forEach((c) => _pool.set(c.id, c));
  }
}

export function buildKnowledgeBase(data: {
  resumeText: string;
  githubData?: string;
  fullTranscript?: string;
}): string {
  return [
    '=== RESUME ===',
    data.resumeText.trim(),
    '',
    '=== GITHUB COMMITS & REPOSITORIES ===',
    data.githubData?.trim() || '(No GitHub data provided.)',
    '',
    '=== COMPREHENSIVE INTERVIEW TRANSCRIPT ===',
    data.fullTranscript?.trim() || '(No transcript recorded.)',
  ].join('\n');
}

export function addCandidate(
  data: Omit<
    CandidateProfile,
    'id' | 'candidateKnowledgeBase' | 'wordCount'
  > & {
    id?: string;
    candidateKnowledgeBase?: string;
  }
): CandidateProfile {
  ensureHydrated();
  const id = data.id || generateUUID();

  const candidateKnowledgeBase =
    data.candidateKnowledgeBase?.trim() ||
    buildKnowledgeBase({
      resumeText: data.resumeText,
      githubData: data.githubData,
      fullTranscript: data.fullTranscript,
    });

  const wordCount = candidateKnowledgeBase.split(/\s+/).filter(Boolean).length;

  const profile: CandidateProfile = {
    ...data,
    id,
    pipelineStatus: data.pipelineStatus || 'Applied',
    candidateKnowledgeBase,
    wordCount,
  };

  _pool.set(id, profile);
  writeStorage(getAllCandidates());
  return profile;
}

export function upsertLocalCandidate(
  profile: CandidateProfile
): CandidateProfile {
  ensureHydrated();
  _pool.set(profile.id, profile);
  writeStorage(getAllCandidates());
  return profile;
}

export function hydratePool(profiles: CandidateProfile[]): void {
  _hydratedFromStorage = true;
  _pool.clear();
  profiles.forEach((p) => _pool.set(p.id, p));
  writeStorage(getAllCandidates());
}

export function getCandidate(id: string): CandidateProfile | null {
  ensureHydrated();
  return _pool.get(id) ?? null;
}

export function getAllCandidates(): CandidateProfile[] {
  ensureHydrated();
  return Array.from(_pool.values()).sort(
    (a, b) =>
      new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime()
  );
}

export function removeCandidate(id: string): void {
  ensureHydrated();
  _pool.delete(id);
  writeStorage(getAllCandidates());
}

export function clearPool(): void {
  _pool.clear();
  if (typeof window !== 'undefined') {
    window.localStorage.removeItem(STORAGE_KEY);
  }
}
