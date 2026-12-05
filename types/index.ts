// ── Candidate ──────────────────────────────────────────────────────────────
export type PipelineStatus =
  | 'Applied'
  | 'Shortlisted'
  | 'Round 2'
  | 'Rejected'
  | 'Hired';

export interface CodeSubmission {
  code: string;
  language: string;
  output: string;
  passed: boolean;
}

export interface ProctoringLog {
  anomalies?: number;
  tabSwitches?: number;
  windowBlurs?: number;
  proctorWarning?: boolean;
  events?: Array<{ type: string; timestamp: string }>;
}

export interface JDMatchEvaluation {
  score: number;
  jdSnippet?: string;
  matching_skills?: string[];
  missing_skills?: string[];
  updatedAt?: string;
}

export interface EvaluationRecord {
  id?: string;
  candidate_id?: string;
  psychometrics?: AnalyticsResponse | null;
  trust_score?: Record<string, unknown> | null;
  consistency_table?: Record<string, unknown> | null;
  jd_match?: JDMatchEvaluation | null;
  hire_recommendation?: Record<string, unknown> | null;
  created_at?: string;
}

export interface ActivityLogEntry {
  id: string;
  candidate_id: string;
  event_type: string;
  description: string;
  metadata?: Record<string, unknown> | null;
  created_at: string;
}

export interface CandidateProfile {
  id: string;
  candidateName: string;
  fileName: string;
  resumeText: string;
  verifiedTranscript?: string;
  fullTranscript?: string;
  candidateKnowledgeBase: string;
  uploadedAt: string;
  wordCount: number;
  proctorWarning?: boolean;
  isGhost?: boolean;
}

// ── Chat ───────────────────────────────────────────────────────────────────
export type MessageRole =
  | 'recruiter'
  | 'twin'
  | 'agent_cto'
  | 'agent_hr'
  | 'agent_pm';
export type SourceType = 'Resume' | 'GitHub' | 'Live Interview' | 'Unknown';

export interface TwinMessage {
  id: string;
  role: MessageRole;
  content: string; // the rendered text (answer or recruiter question)
  evidenceQuote?: string; // exact quote from knowledge base
  sourceType?: SourceType; // where it came from
  timestamp: Date;
}

export interface EvidenceItem {
  id: string;
  question: string;
  evidenceQuote: string;
  sourceType: SourceType;
  timestamp: Date;
}

// ── API contracts ──────────────────────────────────────────────────────────
export interface TwinChatRequest {
  question: string;
  candidateKnowledgeBase: string;
  conversationHistory: { role: string; content: string }[];
}

export interface TwinChatResponse {
  answer: string;
  evidence_quote: string;
  source_type: SourceType;
  error?: string;
}

// ── UI state ───────────────────────────────────────────────────────────────
export type MicState = 'idle' | 'recording' | 'processing';
export type OnboardingStep = 1 | 2 | 3 | 4 | 'complete';

// ── Analytics & Voice ──────────────────────────────────────────────────────
export interface AnalyticsResponse {
  metrics: {
    technical_depth: number;
    system_design: number;
    problem_solving: number;
    code_quality_focus: number;
    communication_clarity: number;
    adaptability: number;
    leadership_ownership: number;
    cultural_alignment: number;
  };
  personality_archetype: string;
  detailed_summary: string;
  recommended_role: string;
  key_strength: string;
  red_flag_warning: string;
}

export const VOICE_IDS = {
  male: 'iWNf11sz1GrUE4ppxTOL',
  female: '9SsFrOutdZkCkU5hIoQm',
};
