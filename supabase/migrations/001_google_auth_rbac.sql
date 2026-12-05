-- Migration 001: Google OAuth Profiles, Role-Based Access Control & Hardened RLS
-- Safe for both existing databases and fresh installs (idempotent).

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

CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles (role);

-- Ensure set_updated_at exists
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

-- 2. Automatic Profile Creation on auth.users Insert
-- Never trusts role from user_metadata; always initializes role = NULL.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_name TEXT;
  v_avatar TEXT;
BEGIN
  v_name := NULLIF(TRIM(COALESCE(
    NEW.raw_user_meta_data->>'full_name',
    NEW.raw_user_meta_data->>'name',
    ''
  )), '');
  v_avatar := NULLIF(TRIM(COALESCE(
    NEW.raw_user_meta_data->>'avatar_url',
    NEW.raw_user_meta_data->>'picture',
    ''
  )), '');

  INSERT INTO public.profiles (id, email, full_name, avatar_url, role)
  VALUES (NEW.id, NEW.email, v_name, v_avatar, NULL)
  ON CONFLICT (id) DO UPDATE SET
    email = COALESCE(EXCLUDED.email, public.profiles.email),
    full_name = COALESCE(EXCLUDED.full_name, public.profiles.full_name),
    avatar_url = COALESCE(EXCLUDED.avatar_url, public.profiles.avatar_url);

  RETURN NEW;
EXCEPTION
  WHEN unique_violation THEN
    -- Handle rare email collision gracefully so OAuth sign-in never fails
    INSERT INTO public.profiles (id, email, full_name, avatar_url, role)
    VALUES (NEW.id, NULL, v_name, v_avatar, NULL)
    ON CONFLICT (id) DO NOTHING;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- Backfill profiles for any pre-existing auth.users without a profile row
INSERT INTO public.profiles (id, email, full_name, avatar_url, role)
SELECT
  u.id,
  u.email,
  NULLIF(TRIM(COALESCE(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name', '')), ''),
  NULLIF(TRIM(COALESCE(u.raw_user_meta_data->>'avatar_url', u.raw_user_meta_data->>'picture', '')), ''),
  NULL
FROM auth.users u
ON CONFLICT (id) DO NOTHING;

-- 3. Non-Recursive Role Lookup Helper
CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

REVOKE ALL ON FUNCTION public.get_my_role() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_my_role() TO authenticated, anon;

-- 4. Role Immutability & Trusted Initial Role Claim
CREATE OR REPLACE FUNCTION public.prevent_direct_role_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role THEN
    IF current_setting('neurotwin.allow_role_claim', true) IS DISTINCT FROM 'true'
       AND current_setting('role', true) NOT IN ('postgres', 'service_role', 'supabase_admin') THEN
      RAISE EXCEPTION 'Role cannot be modified directly. Use trusted onboarding or administrative action.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_role_immutable ON public.profiles;
CREATE TRIGGER trg_profiles_role_immutable
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_direct_role_mutation();

CREATE OR REPLACE FUNCTION public.claim_initial_role(p_role TEXT)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_uid UUID;
  v_existing_role TEXT;
BEGIN
  v_uid := auth.uid();
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_role NOT IN ('candidate', 'recruiter') THEN
    RAISE EXCEPTION 'Invalid role: %', p_role;
  END IF;

  -- Ensure profile row exists
  INSERT INTO public.profiles (id, email, full_name, avatar_url, role)
  SELECT
    u.id,
    u.email,
    NULLIF(TRIM(COALESCE(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name', '')), ''),
    NULLIF(TRIM(COALESCE(u.raw_user_meta_data->>'avatar_url', u.raw_user_meta_data->>'picture', '')), ''),
    NULL
  FROM auth.users u
  WHERE u.id = v_uid
  ON CONFLICT (id) DO NOTHING;

  SELECT role INTO v_existing_role FROM public.profiles WHERE id = v_uid;
  IF v_existing_role IS NOT NULL THEN
    IF v_existing_role = p_role THEN
      RETURN v_existing_role;
    END IF;
    RAISE EXCEPTION 'Role is already assigned and cannot be changed';
  END IF;

  PERFORM set_config('neurotwin.allow_role_claim', 'true', true);

  UPDATE public.profiles
  SET role = p_role
  WHERE id = v_uid AND role IS NULL;

  RETURN p_role;
END;
$$;

REVOKE ALL ON FUNCTION public.claim_initial_role(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.claim_initial_role(TEXT) TO authenticated;

-- 5. Candidate Account Linking (Nullable to preserve existing records)
ALTER TABLE public.candidates
  ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_candidates_user_id ON public.candidates (user_id);

-- Prevent candidates from tampering with recruiter-controlled columns
CREATE OR REPLACE FUNCTION public.prevent_candidate_field_tampering()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF public.get_my_role() IS DISTINCT FROM 'recruiter'
     AND current_setting('role', true) NOT IN ('postgres', 'service_role', 'supabase_admin') THEN
    IF NEW.pipeline_status IS DISTINCT FROM OLD.pipeline_status
       OR NEW.recruiter_notes IS DISTINCT FROM OLD.recruiter_notes
       OR NEW.is_ghost_twin IS DISTINCT FROM OLD.is_ghost_twin
       OR NEW.user_id IS DISTINCT FROM OLD.user_id THEN
      RAISE EXCEPTION 'Candidates cannot modify recruiter-controlled fields';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_candidates_protect_recruiter_fields ON public.candidates;
CREATE TRIGGER trg_candidates_protect_recruiter_fields
  BEFORE UPDATE ON public.candidates
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_candidate_field_tampering();

-- Safe candidate status RPC (never exposes recruiter_notes or evaluation internals)
CREATE OR REPLACE FUNCTION public.get_my_candidate_status()
RETURNS TABLE (
  id UUID,
  full_name TEXT,
  "current_role" TEXT,
  pipeline_status TEXT,
  word_count INTEGER,
  is_evaluated BOOLEAN,
  created_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    c.id,
    c.full_name,
    c."current_role",
    c.pipeline_status,
    c.word_count,
    EXISTS (
      SELECT 1 FROM public.evaluations e
      WHERE e.candidate_id = c.id
        AND (e.psychometrics IS NOT NULL OR e.jd_match IS NOT NULL OR e.trust_score IS NOT NULL)
    ) AS is_evaluated,
    c.created_at,
    c.updated_at
  FROM public.candidates c
  WHERE c.user_id = auth.uid()
  ORDER BY c.created_at DESC
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.get_my_candidate_status() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_my_candidate_status() TO authenticated;

-- 6. Replace Permissive Hackathon RLS Policies with Role-Based RLS
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.candidates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.evaluations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.twin_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;

-- Drop legacy permissive policies
DROP POLICY IF EXISTS "Allow anon/auth select candidates" ON public.candidates;
DROP POLICY IF EXISTS "Allow anon/auth insert candidates" ON public.candidates;
DROP POLICY IF EXISTS "Allow anon/auth update candidates" ON public.candidates;
DROP POLICY IF EXISTS "Allow anon/auth delete candidates" ON public.candidates;

DROP POLICY IF EXISTS "Allow anon/auth select evaluations" ON public.evaluations;
DROP POLICY IF EXISTS "Allow anon/auth insert evaluations" ON public.evaluations;
DROP POLICY IF EXISTS "Allow anon/auth update evaluations" ON public.evaluations;
DROP POLICY IF EXISTS "Allow anon/auth delete evaluations" ON public.evaluations;

DROP POLICY IF EXISTS "Allow anon/auth select twin_messages" ON public.twin_messages;
DROP POLICY IF EXISTS "Allow anon/auth insert twin_messages" ON public.twin_messages;
DROP POLICY IF EXISTS "Allow anon/auth update twin_messages" ON public.twin_messages;
DROP POLICY IF EXISTS "Allow anon/auth delete twin_messages" ON public.twin_messages;

DROP POLICY IF EXISTS "Allow anon/auth select activity_logs" ON public.activity_logs;
DROP POLICY IF EXISTS "Allow anon/auth insert activity_logs" ON public.activity_logs;
DROP POLICY IF EXISTS "Allow anon/auth update activity_logs" ON public.activity_logs;
DROP POLICY IF EXISTS "Allow anon/auth delete activity_logs" ON public.activity_logs;

-- Profiles Policies
DROP POLICY IF EXISTS "profiles_select_own" ON public.profiles;
CREATE POLICY "profiles_select_own" ON public.profiles
  FOR SELECT TO authenticated
  USING (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Candidates Policies
DROP POLICY IF EXISTS "candidates_select_rbac" ON public.candidates;
CREATE POLICY "candidates_select_rbac" ON public.candidates
  FOR SELECT TO authenticated
  USING (public.get_my_role() = 'recruiter' OR user_id = auth.uid());

DROP POLICY IF EXISTS "candidates_insert_rbac" ON public.candidates;
CREATE POLICY "candidates_insert_rbac" ON public.candidates
  FOR INSERT TO authenticated
  WITH CHECK (
    public.get_my_role() = 'recruiter'
    OR (
      public.get_my_role() = 'candidate'
      AND user_id = auth.uid()
      AND pipeline_status = 'Applied'
      AND is_ghost_twin = false
    )
  );

DROP POLICY IF EXISTS "candidates_update_rbac" ON public.candidates;
CREATE POLICY "candidates_update_rbac" ON public.candidates
  FOR UPDATE TO authenticated
  USING (public.get_my_role() = 'recruiter' OR user_id = auth.uid())
  WITH CHECK (public.get_my_role() = 'recruiter' OR user_id = auth.uid());

DROP POLICY IF EXISTS "candidates_delete_recruiter" ON public.candidates;
CREATE POLICY "candidates_delete_recruiter" ON public.candidates
  FOR DELETE TO authenticated
  USING (public.get_my_role() = 'recruiter');

-- Evaluations Policies (Recruiter-only)
DROP POLICY IF EXISTS "evaluations_recruiter_all" ON public.evaluations;
CREATE POLICY "evaluations_recruiter_all" ON public.evaluations
  FOR ALL TO authenticated
  USING (public.get_my_role() = 'recruiter')
  WITH CHECK (public.get_my_role() = 'recruiter');

-- Twin Messages Policies (Recruiter-only)
DROP POLICY IF EXISTS "twin_messages_recruiter_all" ON public.twin_messages;
CREATE POLICY "twin_messages_recruiter_all" ON public.twin_messages
  FOR ALL TO authenticated
  USING (public.get_my_role() = 'recruiter')
  WITH CHECK (public.get_my_role() = 'recruiter');

-- Activity Logs Policies (Recruiter full access; candidate can insert initial onboarding event)
DROP POLICY IF EXISTS "activity_logs_recruiter_select" ON public.activity_logs;
CREATE POLICY "activity_logs_recruiter_select" ON public.activity_logs
  FOR SELECT TO authenticated
  USING (public.get_my_role() = 'recruiter');

DROP POLICY IF EXISTS "activity_logs_insert_rbac" ON public.activity_logs;
CREATE POLICY "activity_logs_insert_rbac" ON public.activity_logs
  FOR INSERT TO authenticated
  WITH CHECK (
    public.get_my_role() = 'recruiter'
    OR (
      public.get_my_role() = 'candidate'
      AND event_type = 'candidate_onboarded'
      AND EXISTS (
        SELECT 1 FROM public.candidates c
        WHERE c.id = candidate_id AND c.user_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS "activity_logs_recruiter_update" ON public.activity_logs;
CREATE POLICY "activity_logs_recruiter_update" ON public.activity_logs
  FOR UPDATE TO authenticated
  USING (public.get_my_role() = 'recruiter')
  WITH CHECK (public.get_my_role() = 'recruiter');

DROP POLICY IF EXISTS "activity_logs_recruiter_delete" ON public.activity_logs;
CREATE POLICY "activity_logs_recruiter_delete" ON public.activity_logs
  FOR DELETE TO authenticated
  USING (public.get_my_role() = 'recruiter');
