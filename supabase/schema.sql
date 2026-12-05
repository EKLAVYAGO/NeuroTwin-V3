-- NeuroTwin Supabase PostgreSQL Schema (Fresh Install Reference)
-- Includes base recruitment tables + Google OAuth profiles & RBAC policies.
-- For upgrading an existing DB, run supabase/migrations/001_google_auth_rbac.sql.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Profiles Table (Authoritative User Role Store)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT UNIQUE,
  full_name TEXT,
  avatar_url TEXT,
  role TEXT CHECK (role IS NULL OR role IN ('candidate', 'recruiter')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Candidates Table
CREATE TABLE IF NOT EXISTS public.candidates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  full_name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  github_username TEXT,
  linkedin_url TEXT,
  "current_role" TEXT,
  years_of_experience INTEGER,
  pipeline_status TEXT NOT NULL DEFAULT 'Applied',
  is_ghost_twin BOOLEAN NOT NULL DEFAULT false,
  file_name TEXT,
  resume_text TEXT NOT NULL DEFAULT '',
  github_data JSONB,
  interview_transcript TEXT NOT NULL DEFAULT '',
  code_submission JSONB,
  knowledge_base TEXT NOT NULL DEFAULT '',
  proctoring_log JSONB DEFAULT '{"anomalies":0,"tabSwitches":0,"windowBlurs":0,"proctorWarning":false}'::jsonb,
  recruiter_notes TEXT DEFAULT '',
  audio_data TEXT,
  word_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Evaluations Table
CREATE TABLE IF NOT EXISTS public.evaluations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  candidate_id UUID NOT NULL REFERENCES public.candidates(id) ON DELETE CASCADE,
  psychometrics JSONB,
  trust_score JSONB,
  consistency_table JSONB,
  jd_match JSONB,
  hire_recommendation JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. Twin Messages (Chat & Evidence Board)
CREATE TABLE IF NOT EXISTS public.twin_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  candidate_id UUID NOT NULL REFERENCES public.candidates(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('recruiter', 'twin', 'agent_cto', 'agent_hr', 'agent_pm')),
  content TEXT NOT NULL,
  evidence_quote TEXT,
  source_type TEXT CHECK (source_type IS NULL OR source_type IN ('Resume', 'GitHub', 'Live Interview', 'Unknown')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 5. Activity Logs (Recruitment Timeline & Audit Trail)
CREATE TABLE IF NOT EXISTS public.activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  candidate_id UUID NOT NULL REFERENCES public.candidates(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  description TEXT NOT NULL,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles (role);
CREATE INDEX IF NOT EXISTS idx_candidates_created_at ON public.candidates (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_candidates_user_id ON public.candidates (user_id);
CREATE INDEX IF NOT EXISTS idx_evaluations_candidate_created ON public.evaluations (candidate_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_twin_messages_candidate_created ON public.twin_messages (candidate_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_activity_logs_candidate_created ON public.activity_logs (candidate_id, created_at DESC);

-- Triggers & Auth Functions (identical to 001_google_auth_rbac.sql)
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_candidates_updated_at ON public.candidates;
CREATE TRIGGER trg_candidates_updated_at
  BEFORE UPDATE ON public.candidates
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();
