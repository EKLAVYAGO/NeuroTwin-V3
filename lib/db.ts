import { getSupabaseClient, type Json } from './supabase';
import {
  addCandidate,
  buildKnowledgeBase,
  getAllCandidates,
  getCandidate,
  hydratePool,
  removeCandidate,
  upsertLocalCandidate,
  type CandidateProfile,
} from './store';
import { mockCandidates } from './mockData';
import { generateUUID, isValidUuid } from './utils';
import type {
  ActivityLogEntry,
  CodeSubmission,
  EvaluationRecord,
  MessageRole,
  PipelineStatus,
  ProctoringLog,
  SourceType,
  TwinMessage,
} from '@/types';

type DbWarningListener = (warning: string | null) => void;
const warningListeners = new Set<DbWarningListener>();
let lastWarning: string | null = null;

function formatDbError(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (err && typeof err === 'object') {
    const obj = err as { code?: string; message?: string; details?: string };
    if (
      obj.code === 'PGRST205' ||
      obj.message?.includes('Could not find the table')
    ) {
      return 'Supabase tables not initialized yet — run supabase/schema.sql in Supabase SQL Editor';
    }
    if (obj.message) {
      return obj.code ? `${obj.code}: ${obj.message}` : obj.message;
    }
  }
  return String(err);
}

function notifyDbStatus(warning: string | null): void {
  lastWarning = warning;
  warningListeners.forEach((cb) => cb(warning));
}

export function onDbWarning(listener: DbWarningListener): () => void {
  warningListeners.add(listener);
  if (lastWarning) listener(lastWarning);
  return () => {
    warningListeners.delete(listener);
  };
}

export function getDbSyncStatus(): {
  degraded: boolean;
  warning: string | null;
} {
  return { degraded: Boolean(lastWarning), warning: lastWarning };
}

function formatGithubDataForDb(githubData?: string): Json | null {
  if (!githubData?.trim()) return null;
  return { summary: githubData };
}

function parseGithubDataFromDb(raw: Json | null): string {
  if (!raw) return '';
  if (typeof raw === 'string') return raw;
  if (typeof raw === 'object' && !Array.isArray(raw)) {
    const obj = raw as Record<string, unknown>;
    if (typeof obj.summary === 'string') return obj.summary;
    return JSON.stringify(obj, null, 2);
  }
  return JSON.stringify(raw);
}

function normalizeMessageCacheKey(candidateId: string): string {
  return `neurotwin_messages_v1_${candidateId}`;
}

function readLocalMessages(candidateId: string): TwinMessage[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(
      normalizeMessageCacheKey(candidateId)
    );
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Array<
      Omit<TwinMessage, 'timestamp'> & { timestamp: string }
    >;
    return parsed.map((m) => ({ ...m, timestamp: new Date(m.timestamp) }));
  } catch {
    return [];
  }
}

function writeLocalMessages(
  candidateId: string,
  messages: TwinMessage[]
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      normalizeMessageCacheKey(candidateId),
      JSON.stringify(messages)
    );
  } catch {
    // ignore quota errors
  }
}

interface JoinedCandidateRow {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  github_username: string | null;
  linkedin_url: string | null;
  current_role: string | null;
  years_of_experience: number | null;
  pipeline_status: string;
  is_ghost_twin: boolean;
  file_name: string | null;
  resume_text: string;
  github_data: Json | null;
  interview_transcript: string;
  code_submission: Json | null;
  knowledge_base: string;
  proctoring_log: Json | null;
  recruiter_notes: string | null;
  audio_data: string | null;
  word_count: number;
  created_at: string;
  updated_at: string;
  evaluations?: Array<{
    id: string;
    candidate_id: string;
    psychometrics: Json | null;
    trust_score: Json | null;
    consistency_table: Json | null;
    jd_match: Json | null;
    hire_recommendation: Json | null;
    created_at: string;
  }>;
  activity_logs?: Array<{
    id: string;
    candidate_id: string;
    event_type: string;
    description: string;
    metadata: Json | null;
    created_at: string;
  }>;
}

function mapRowToCandidateProfile(row: JoinedCandidateRow): CandidateProfile {
  const githubText = parseGithubDataFromDb(row.github_data);
  const knowledgeBase =
    row.knowledge_base?.trim() ||
    buildKnowledgeBase({
      resumeText: row.resume_text || '',
      githubData: githubText,
      fullTranscript: row.interview_transcript || '',
    });

  const proctoringLog = (row.proctoring_log ?? null) as ProctoringLog | null;
  const sortedEvals = [...(row.evaluations || [])].sort(
    (a, b) =>
      new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );
  const latestEvalRow = sortedEvals[0];
  const latestEvaluation: EvaluationRecord | null = latestEvalRow
    ? {
        id: latestEvalRow.id,
        candidate_id: latestEvalRow.candidate_id,
        psychometrics:
          (latestEvalRow.psychometrics as unknown as EvaluationRecord['psychometrics']) ??
          null,
        trust_score:
          (latestEvalRow.trust_score as unknown as EvaluationRecord['trust_score']) ??
          null,
        consistency_table:
          (latestEvalRow.consistency_table as unknown as EvaluationRecord['consistency_table']) ??
          null,
        jd_match:
          (latestEvalRow.jd_match as unknown as EvaluationRecord['jd_match']) ??
          null,
        hire_recommendation:
          (latestEvalRow.hire_recommendation as unknown as EvaluationRecord['hire_recommendation']) ??
          null,
        created_at: latestEvalRow.created_at,
      }
    : null;

  const activityLogs: ActivityLogEntry[] = [...(row.activity_logs || [])]
    .sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    )
    .map((log) => ({
      id: log.id,
      candidate_id: log.candidate_id,
      event_type: log.event_type,
      description: log.description,
      metadata: (log.metadata as Record<string, unknown> | null) ?? null,
      created_at: log.created_at,
    }));

  return {
    id: row.id,
    candidateName: row.full_name,
    email: row.email ?? undefined,
    phone: row.phone ?? undefined,
    linkedinUrl: row.linkedin_url ?? undefined,
    currentRole: row.current_role ?? undefined,
    yearsOfExperience: row.years_of_experience ?? undefined,
    pipelineStatus: row.pipeline_status || 'Applied',
    fileName: row.file_name || `${row.full_name.replace(/\s+/g, '_')}.pdf`,
    resumeText: row.resume_text || '',
    fullTranscript: row.interview_transcript || '',
    githubUsername: row.github_username ?? undefined,
    githubData: githubText,
    codeSubmission: (row.code_submission as unknown as CodeSubmission) ?? null,
    proctoringLog,
    recruiterNotes: row.recruiter_notes ?? '',
    audioData: row.audio_data ?? undefined,
    candidateKnowledgeBase: knowledgeBase,
    uploadedAt: row.created_at,
    wordCount:
      row.word_count || knowledgeBase.split(/\s+/).filter(Boolean).length,
    proctorWarning: Boolean(proctoringLog?.proctorWarning),
    isGhost: row.is_ghost_twin,
    latestEvaluation,
    activityLogs,
  };
}

function toDbInsertPayload(profile: CandidateProfile) {
  return {
    id: profile.id,
    full_name: profile.candidateName,
    email: profile.email ?? null,
    phone: profile.phone ?? null,
    github_username: profile.githubUsername ?? null,
    linkedin_url: profile.linkedinUrl ?? null,
    current_role: profile.currentRole ?? null,
    years_of_experience: profile.yearsOfExperience ?? null,
    pipeline_status: profile.pipelineStatus || 'Applied',
    is_ghost_twin: Boolean(profile.isGhost),
    file_name: profile.fileName || null,
    resume_text: profile.resumeText || '',
    github_data: formatGithubDataForDb(profile.githubData),
    interview_transcript: profile.fullTranscript || '',
    code_submission: (profile.codeSubmission ?? null) as unknown as Json,
    knowledge_base: profile.candidateKnowledgeBase,
    proctoring_log: (profile.proctoringLog ?? {
      anomalies: profile.proctorWarning ? 1 : 0,
      tabSwitches: profile.proctorWarning ? 1 : 0,
      windowBlurs: 0,
      proctorWarning: Boolean(profile.proctorWarning),
    }) as unknown as Json,
    recruiter_notes: profile.recruiterNotes ?? '',
    audio_data: profile.audioData ?? null,
    word_count: profile.wordCount,
    created_at: profile.uploadedAt || new Date().toISOString(),
  };
}

let _hasAttemptedAutoSeed = false;

export async function seedDemoCandidatesToSupabase(): Promise<{
  seeded: number;
  error?: string;
}> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    notifyDbStatus('Supabase not configured — using local demo cache.');
    return { seeded: 0, error: 'Supabase client unavailable' };
  }

  try {
    const rows = mockCandidates.map((c) => toDbInsertPayload(c));
    const { data, error } = await supabase
      .from('candidates')
      .upsert(rows, { onConflict: 'id', ignoreDuplicates: true })
      .select('id');

    if (error) throw error;

    const insertedCount = data?.length ?? 0;
    if (insertedCount > 0 && data) {
      const logRows = data.map((row) => ({
        candidate_id: row.id,
        event_type: 'demo_seeded',
        description: 'Demo candidate profile seeded into Supabase.',
        metadata: { source: 'mockData' } as Json,
      }));
      await supabase.from('activity_logs').insert(logRows);
    }

    notifyDbStatus(null);
    return { seeded: insertedCount };
  } catch (err) {
    const msg = formatDbError(err);
    console.warn('[db] seedDemoCandidatesToSupabase failed:', msg);
    notifyDbStatus(`Supabase sync warning: ${msg} (using local cache)`);
    return { seeded: 0, error: msg };
  }
}

export async function fetchAllCandidates(options?: {
  autoSeed?: boolean;
}): Promise<CandidateProfile[]> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    notifyDbStatus('Supabase not configured — running on local cache.');
    return getAllCandidates();
  }

  try {
    const { data, error } = await supabase
      .from('candidates')
      .select('*, evaluations(*), activity_logs(*)')
      .order('created_at', { ascending: false });

    if (error) throw error;

    if (
      (!data || data.length === 0) &&
      options?.autoSeed !== false &&
      !_hasAttemptedAutoSeed
    ) {
      _hasAttemptedAutoSeed = true;
      const seedRes = await seedDemoCandidatesToSupabase();
      if (!seedRes.error) {
        const retry = await supabase
          .from('candidates')
          .select('*, evaluations(*), activity_logs(*)')
          .order('created_at', { ascending: false });
        if (!retry.error && retry.data && retry.data.length > 0) {
          const profiles = (retry.data as unknown as JoinedCandidateRow[]).map(
            mapRowToCandidateProfile
          );
          hydratePool(profiles);
          notifyDbStatus(null);
          return profiles;
        }
      }
    }

    const profiles = ((data || []) as unknown as JoinedCandidateRow[]).map(
      mapRowToCandidateProfile
    );
    if (profiles.length > 0) {
      hydratePool(profiles);
    }
    notifyDbStatus(null);
    return profiles.length > 0 ? profiles : getAllCandidates();
  } catch (err) {
    const msg = formatDbError(err);
    console.warn('[db] fetchAllCandidates failed, falling back to cache:', msg);
    notifyDbStatus(
      `Offline / Supabase unavailable (${msg}) — using local cache.`
    );
    return getAllCandidates();
  }
}

export interface MyCandidateStatus {
  id: string;
  full_name: string;
  current_role: string | null;
  pipeline_status: string;
  word_count: number;
  is_evaluated: boolean;
  created_at: string;
  updated_at: string;
}

export async function fetchMyCandidateStatus(): Promise<MyCandidateStatus | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;
  try {
    const { data, error } = await supabase.rpc('get_my_candidate_status');
    if (error) throw error;
    const rows = Array.isArray(data) ? data : [];
    return (rows[0] as MyCandidateStatus | undefined) ?? null;
  } catch (err) {
    console.warn('[db] fetchMyCandidateStatus warning:', formatDbError(err));
    return null;
  }
}

export async function fetchCandidateById(
  id: string
): Promise<CandidateProfile | null> {
  const supabase = getSupabaseClient();
  if (!supabase || !isValidUuid(id)) {
    return getCandidate(id);
  }

  try {
    const { data, error } = await supabase
      .from('candidates')
      .select('*, evaluations(*), activity_logs(*)')
      .eq('id', id)
      .maybeSingle();

    if (error) throw error;
    if (!data) return null;

    const profile = mapRowToCandidateProfile(
      data as unknown as JoinedCandidateRow
    );
    upsertLocalCandidate(profile);
    notifyDbStatus(null);
    return profile;
  } catch (err) {
    const msg = formatDbError(err);
    console.warn('[db] fetchCandidateById failed, using local cache:', msg);
    notifyDbStatus(
      `Offline / Supabase unavailable (${msg}) — using local cache.`
    );
    return getCandidate(id);
  }
}

export async function createCandidate(
  payload: Omit<
    CandidateProfile,
    'id' | 'candidateKnowledgeBase' | 'wordCount'
  > & {
    id?: string;
    candidateKnowledgeBase?: string;
  }
): Promise<CandidateProfile> {
  const localProfile = addCandidate({
    ...payload,
    id: payload.id || generateUUID(),
  });

  const supabase = getSupabaseClient();
  if (!supabase) {
    notifyDbStatus('Supabase not configured — candidate saved locally.');
    return localProfile;
  }

  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      throw new Error('Authentication session expired — please sign in again');
    }

    const insertRow = {
      ...toDbInsertPayload(localProfile),
      user_id: localProfile.isGhost ? null : (user?.id ?? null),
      email:
        localProfile.email ??
        (localProfile.isGhost ? null : (user?.email ?? null)),
    };
    const { data, error } = await supabase
      .from('candidates')
      .insert(insertRow)
      .select('*')
      .single();

    if (error) throw error;

    await logActivity(
      localProfile.id,
      localProfile.isGhost ? 'ghost_twin_created' : 'candidate_onboarded',
      localProfile.isGhost
        ? `Ghost Twin generated for ${localProfile.candidateName} from ${localProfile.fileName}.`
        : `${localProfile.candidateName} completed Digital Twin onboarding.`,
      {
        wordCount: localProfile.wordCount,
        proctorWarning: Boolean(localProfile.proctorWarning),
        hasCodeSubmission: Boolean(localProfile.codeSubmission),
      }
    );

    notifyDbStatus(null);
    if (data) {
      const synced: CandidateProfile = {
        ...localProfile,
        uploadedAt: data.created_at || localProfile.uploadedAt,
      };
      upsertLocalCandidate(synced);
      return synced;
    }
    return localProfile;
  } catch (err) {
    const msg = formatDbError(err);
    console.warn('[db] createCandidate failed, kept in local cache:', msg);
    notifyDbStatus(`Supabase save failed (${msg}) — saved to local cache.`);
    return localProfile;
  }
}

export async function updateCandidateStatus(
  id: string,
  status: PipelineStatus | string
): Promise<boolean> {
  const existing = getCandidate(id);
  if (existing) {
    upsertLocalCandidate({ ...existing, pipelineStatus: status });
  }

  const supabase = getSupabaseClient();
  if (!supabase || !isValidUuid(id)) return false;

  try {
    const { error } = await supabase
      .from('candidates')
      .update({ pipeline_status: status })
      .eq('id', id);

    if (error) throw error;

    await logActivity(
      id,
      'pipeline_status_changed',
      `Pipeline status updated to "${status}".`,
      { status }
    );
    notifyDbStatus(null);
    return true;
  } catch (err) {
    const msg = formatDbError(err);
    console.warn('[db] updateCandidateStatus failed:', msg);
    notifyDbStatus(`Offline status update (${msg}) — cached locally.`);
    return false;
  }
}

export async function updateCandidateNotes(
  id: string,
  notes: string
): Promise<boolean> {
  const existing = getCandidate(id);
  if (existing) {
    upsertLocalCandidate({ ...existing, recruiterNotes: notes });
  }

  const supabase = getSupabaseClient();
  if (!supabase || !isValidUuid(id)) return false;

  try {
    const { error } = await supabase
      .from('candidates')
      .update({ recruiter_notes: notes })
      .eq('id', id);

    if (error) throw error;

    await logActivity(
      id,
      'recruiter_notes_updated',
      'Recruiter evaluation notes saved.',
      { length: notes.length }
    );
    notifyDbStatus(null);
    return true;
  } catch (err) {
    const msg = formatDbError(err);
    console.warn('[db] updateCandidateNotes failed:', msg);
    notifyDbStatus(`Offline notes save (${msg}) — cached locally.`);
    return false;
  }
}

export async function saveEvaluation(
  candidateId: string,
  evaluationData: Partial<
    Pick<
      EvaluationRecord,
      | 'psychometrics'
      | 'trust_score'
      | 'consistency_table'
      | 'jd_match'
      | 'hire_recommendation'
    >
  >
): Promise<EvaluationRecord | null> {
  const existingCandidate = getCandidate(candidateId);
  const mergedLocal: EvaluationRecord = {
    ...(existingCandidate?.latestEvaluation || {}),
    ...evaluationData,
    candidate_id: candidateId,
    created_at: new Date().toISOString(),
  };

  if (existingCandidate) {
    upsertLocalCandidate({
      ...existingCandidate,
      latestEvaluation: mergedLocal,
    });
  }

  const supabase = getSupabaseClient();
  if (!supabase || !isValidUuid(candidateId)) return mergedLocal;

  try {
    const { data: latestRow } = await supabase
      .from('evaluations')
      .select('*')
      .eq('candidate_id', candidateId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    let savedRow;
    if (latestRow) {
      const updatePayload = {
        psychometrics: (evaluationData.psychometrics !== undefined
          ? evaluationData.psychometrics
          : latestRow.psychometrics) as unknown as Json,
        trust_score: (evaluationData.trust_score !== undefined
          ? evaluationData.trust_score
          : latestRow.trust_score) as unknown as Json,
        consistency_table: (evaluationData.consistency_table !== undefined
          ? evaluationData.consistency_table
          : latestRow.consistency_table) as unknown as Json,
        jd_match: (evaluationData.jd_match !== undefined
          ? evaluationData.jd_match
          : latestRow.jd_match) as unknown as Json,
        hire_recommendation: (evaluationData.hire_recommendation !== undefined
          ? evaluationData.hire_recommendation
          : latestRow.hire_recommendation) as unknown as Json,
      };
      const { data, error } = await supabase
        .from('evaluations')
        .update(updatePayload)
        .eq('id', latestRow.id)
        .select('*')
        .single();
      if (error) throw error;
      savedRow = data;
    } else {
      const insertPayload = {
        candidate_id: candidateId,
        psychometrics: (evaluationData.psychometrics ??
          null) as unknown as Json,
        trust_score: (evaluationData.trust_score ?? null) as unknown as Json,
        consistency_table: (evaluationData.consistency_table ??
          null) as unknown as Json,
        jd_match: (evaluationData.jd_match ?? null) as unknown as Json,
        hire_recommendation: (evaluationData.hire_recommendation ??
          null) as unknown as Json,
      };
      const { data, error } = await supabase
        .from('evaluations')
        .insert(insertPayload)
        .select('*')
        .single();
      if (error) throw error;
      savedRow = data;
    }

    const updatedTypes = Object.keys(evaluationData).join(', ');
    await logActivity(
      candidateId,
      'evaluation_saved',
      `AI evaluation synced (${updatedTypes || 'metrics'}).`,
      { fields: Object.keys(evaluationData) }
    );

    notifyDbStatus(null);
    return savedRow as unknown as EvaluationRecord;
  } catch (err) {
    const msg = formatDbError(err);
    console.warn('[db] saveEvaluation failed:', msg);
    notifyDbStatus(`Offline evaluation save (${msg}) — cached locally.`);
    return mergedLocal;
  }
}

export async function fetchTwinMessages(
  candidateId: string
): Promise<TwinMessage[]> {
  const supabase = getSupabaseClient();
  if (!supabase || !isValidUuid(candidateId)) {
    return readLocalMessages(candidateId);
  }

  try {
    const { data, error } = await supabase
      .from('twin_messages')
      .select('*')
      .eq('candidate_id', candidateId)
      .order('created_at', { ascending: true });

    if (error) throw error;

    const messages: TwinMessage[] = (data || []).map((row) => ({
      id: row.id,
      role: row.role as MessageRole,
      content: row.content,
      evidenceQuote: row.evidence_quote ?? undefined,
      sourceType: (row.source_type as SourceType | null) ?? undefined,
      timestamp: new Date(row.created_at),
    }));

    writeLocalMessages(candidateId, messages);
    notifyDbStatus(null);
    return messages;
  } catch (err) {
    const msg = formatDbError(err);
    console.warn('[db] fetchTwinMessages failed, using local cache:', msg);
    notifyDbStatus(`Offline chat history (${msg}) — loaded local cache.`);
    return readLocalMessages(candidateId);
  }
}

export async function saveTwinMessage(
  candidateId: string,
  message: {
    id?: string;
    role: MessageRole;
    content: string;
    evidenceQuote?: string;
    sourceType?: SourceType;
    timestamp?: Date;
  }
): Promise<TwinMessage> {
  const msgId =
    message.id && isValidUuid(message.id) ? message.id : generateUUID();
  const timestamp = message.timestamp || new Date();
  const normalizedMsg: TwinMessage = {
    id: msgId,
    role: message.role,
    content: message.content,
    evidenceQuote: message.evidenceQuote,
    sourceType: message.sourceType,
    timestamp,
  };

  const existingLocal = readLocalMessages(candidateId);
  writeLocalMessages(candidateId, [...existingLocal, normalizedMsg]);

  const supabase = getSupabaseClient();
  if (!supabase || !isValidUuid(candidateId)) return normalizedMsg;

  try {
    const { error } = await supabase.from('twin_messages').insert({
      id: msgId,
      candidate_id: candidateId,
      role: message.role,
      content: message.content,
      evidence_quote: message.evidenceQuote || null,
      source_type: message.sourceType || null,
      created_at: timestamp.toISOString(),
    });

    if (error) throw error;
    notifyDbStatus(null);
    return normalizedMsg;
  } catch (err) {
    const msg = formatDbError(err);
    console.warn('[db] saveTwinMessage failed, cached locally:', msg);
    notifyDbStatus(`Offline chat message (${msg}) — cached locally.`);
    return normalizedMsg;
  }
}

export async function logActivity(
  candidateId: string,
  eventType: string,
  description: string,
  metadata?: Record<string, unknown>
): Promise<ActivityLogEntry | null> {
  const entry: ActivityLogEntry = {
    id: generateUUID(),
    candidate_id: candidateId,
    event_type: eventType,
    description,
    metadata: metadata ?? {},
    created_at: new Date().toISOString(),
  };

  const existing = getCandidate(candidateId);
  if (existing) {
    upsertLocalCandidate({
      ...existing,
      activityLogs: [entry, ...(existing.activityLogs || [])].slice(0, 50),
    });
  }

  const supabase = getSupabaseClient();
  if (!supabase || !isValidUuid(candidateId)) return entry;

  try {
    const { data, error } = await supabase
      .from('activity_logs')
      .insert({
        id: entry.id,
        candidate_id: candidateId,
        event_type: eventType,
        description,
        metadata: (metadata ?? {}) as Json,
        created_at: entry.created_at,
      })
      .select('*')
      .single();

    if (error) throw error;
    return (data as unknown as ActivityLogEntry) || entry;
  } catch (err) {
    console.warn('[db] logActivity failed:', err);
    return entry;
  }
}

export async function deleteCandidate(id: string): Promise<boolean> {
  removeCandidate(id);
  if (typeof window !== 'undefined') {
    window.localStorage.removeItem(normalizeMessageCacheKey(id));
  }

  const supabase = getSupabaseClient();
  if (!supabase || !isValidUuid(id)) return true;

  try {
    const { error } = await supabase.from('candidates').delete().eq('id', id);
    if (error) throw error;
    notifyDbStatus(null);
    return true;
  } catch (err) {
    const msg = formatDbError(err);
    console.warn('[db] deleteCandidate failed:', msg);
    notifyDbStatus(`Supabase delete warning (${msg}) — removed locally.`);
    return false;
  }
}
