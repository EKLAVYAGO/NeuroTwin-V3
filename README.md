# NeuroTwin V3 — Evidence-Cited AI Digital Twin Recruitment Platform

> Structured candidate verification and evidence-backed technical interviewing with role-isolated Candidate and Recruiter portals, Dual-LLM failover (Groq + Gemini), and PostgreSQL Row Level Security.

**Live Production:** https://neurotwin-v3.vercel.app  
**Repository:** https://github.com/EKLAVYAGO/NeuroTwin-V3

---

## Chosen Vertical

**Open Innovation** — AI-powered Talent Verification & Evidence-Cited Technical Interview Assistant, purpose-built around two domain personas:
1. **Candidate / Student:** Completes a verified digital twin profile and tracks real-time hiring pipeline progress.
2. **Recruiter:** Evaluates verified candidate twins, compares candidates against job descriptions, inspects skill graphs, and conducts evidence-backed interviews.

---

## Approach & Logic

- **Evidence-Grounded AI over Generic Chat:** Rather than answering from general LLM knowledge, candidate inputs (client-parsed PDF resume, live GitHub repository data, and recorded voice transcripts) are assembled into a unified candidate knowledge base. Every Twin Chat response (`/api/twin/chat`) cites the exact source (`Resume`, `GitHub`, or `Live Interview`) and verbatim quote, while `/api/twin/analyze` cross-checks consistency across sources.
- **Context-Driven Dynamic Decision Making:** `/api/twin/generate-questions` dynamically parses candidate resume skills to generate targeted interview prompts; `/api/twin/rank` scores pools against specific Job Descriptions; and **Bias Shield** lets recruiters inspect skill and behavioral evidence with identifying metadata masked.
- **Dual-LLM Failover & Queueing (`lib/aiClient.ts`):** All AI endpoints pass through a process-wide FIFO rate-limiting queue (`ApiQueue`) with `15s` timeouts and automatic provider failover from **Groq** (`llama-3.3-70b-versatile`) to the **Google Gemini** fallback chain (`gemini-2.5-flash-lite` → `gemini-3.1-flash-lite-preview` → `gemini-flash-lite-latest` → `gemini-3-flash-preview`), plus deterministic domain fallbacks if external providers are unreachable.
- **Zero-Trust Server-Side RBAC:** Authoritative user roles (`candidate` or `recruiter`) live exclusively in `public.profiles` in Supabase PostgreSQL. Client-supplied query parameters or metadata cannot escalate privileges; direct SQL role updates are blocked by database triggers (`prevent_direct_role_mutation`), initial role assignment runs once through `claim_initial_role()`, and every `/api/twin/*` route validates role permissions via `requireApiRole()`.

---

## How the Solution Works

1. **Google OAuth & Role Assignment:**
   - Users sign in via Google OAuth at `/login` (`@supabase/ssr` PKCE flow → `/auth/callback`).
   - First-time users claim their role once at `/onboarding/role` (`POST /api/auth/role` → `claim_initial_role()` RPC).
   - Next.js 16 `proxy.ts` enforces portal boundaries before rendering protected routes.
2. **Candidate Verification Workflow (`/candidate/dashboard` → `/candidate/setup`):**
   - **Step 1 — Resume Extraction:** Extracts text locally in the browser using `pdfjs-dist` and calls `/api/twin/generate-questions` for 4 tailored prompts.
   - **Step 2 — GitHub Footprint:** Syncs public repositories and language metrics via `/api/twin/github`.
   - **Step 3 — Presence Check:** Initializes webcam feed (`WebcamVerification`) and tracks tab/window proctoring events.
   - **Step 4 — Voice Interview:** Captures spoken answers with the Web Speech API + `MediaRecorder`, saves the linked record to `public.candidates` (`user_id = auth.uid()`, `pipeline_status = 'Applied'`), and displays live 4-stage pipeline tracking on `/candidate/dashboard`.
3. **Recruiter Intelligence Workflow (`/recruiter/dashboard` → `/recruiter/interview/[id]`):**
   - **Talent Pool & ATS:** Inspects verified candidates, filters by stage, runs batch JD matching (`/api/twin/rank`), compares two candidates side-by-side, or synthesizes a Ghost Twin from public profile URLs (`/api/twin/ghost`).
   - **Interview Workbench & Analytics:** Conducts split-pane voice/text Twin interviews (`/api/twin/chat`, optional ElevenLabs audio via `/api/twin/tts`), runs 8-axis psychometric + trust analysis (`/api/twin/analyze`), explores the 3D force-directed skill graph (`/recruiter/dashboard/graph`), generates hiring handoffs/emails (`/api/twin/toolkit`), and shares QR-linked dossiers (`/t/[id]`).

---

## Assumptions Made

- **Browser Support for Live Voice Capture:** Live speech-to-text transcription relies on the browser Web Speech API (`webkitSpeechRecognition` / `SpeechRecognition`), which works natively in Chromium-based browsers (Chrome/Edge); non-Chromium browsers support all portals and text chat workflows without live voice transcription.
- **Public OAuth Consent & Deployment Protection:** To allow external evaluators/judges to sign in with arbitrary `@gmail.com` accounts on production, the Google Cloud OAuth consent screen must be published to Production (with production domain origins registered) and Vercel Deployment Protection disabled on shared URLs.
- **Public GitHub Profiles:** GitHub sync (`/api/twin/github`) and Ghost Twin profile synthesis (`/api/twin/ghost`) assume the submitted handle/URL resolves to publicly accessible profile data (optional `GITHUB_TOKEN` increases API rate limits).
- **One Account per Role:** Because role assignment is immutable once claimed (`claim_initial_role()`), testing both Candidate and Recruiter journeys requires two separate Google accounts (or Incognito + primary session).
- **Graceful Degradation:** Client-side `localStorage` fallback caching (`lib/db.ts`) and deterministic fallback generators (`lib/aiClient.ts`, `generate-questions`, `analyze`) keep workflows functional if external LLM API quotas are exhausted during evaluation.

---

## Overview

NeuroTwin separates verification intake from hiring intelligence across two authenticated portals secured by **Google OAuth (`@supabase/ssr`)**, **Next.js 16 `proxy.ts` edge gating**, and **Supabase PostgreSQL RLS**:

- **Candidate / Student Portal (`/candidate/dashboard`, `/candidate/setup`)**
  - Client-side PDF resume extraction via `pdfjs-dist` and tailored question generation (`/api/twin/generate-questions`).
  - Public GitHub repository and code footprint sync (`/api/twin/github`).
  - Live webcam presence check and 4-question recorded voice interview via the Web Speech API + `MediaRecorder` with tab/focus proctoring telemetry.
  - Real-time 4-stage pipeline status tracker (`Applied` → `AI Evaluated` → `Shortlisted` → `Round 2 Invited`) served through the `get_my_candidate_status()` SQL RPC without exposing internal recruiter notes or scoring data.
- **Recruiter Intelligence Workspace (`/recruiter/dashboard`, `/recruiter/dashboard/graph`, `/recruiter/interview/[id]`)**
  - Candidate Pool ATS with KPI metrics, pipeline stage management, candidate comparison modal, and Bias Shield anonymization.
  - Job Description auto-ranking (`/api/twin/rank`) and **Ghost Twin** profile synthesis from public GitHub/web URLs (`/api/twin/ghost`).
  - Split-pane **Evidence-Cited Twin Chat** (`/api/twin/chat`) linking answers back to `Resume`, `GitHub`, or `Live Interview` quotes, with optional ElevenLabs speech synthesis (`/api/twin/tts`).
  - 8-axis behavioral/psychometric evaluation (`recharts` radar + consistency check via `/api/twin/analyze`), hiring toolkit (`/api/twin/toolkit`), interactive **3D Force-Directed Skill Graph** (`react-force-graph-3d` / `three`), shared dossier links (`/t/[id]`) with QR codes, PDF report export (`html2pdf.js`), and outbound webhook triggers (`/api/twin/webhook`).

---

## System Architecture

```mermaid
flowchart LR
  U["User (/login)"] --> G["Google OAuth via @supabase/ssr"]
  G --> CB["/auth/callback (code exchange + profile check)"]
  CB --> R{"public.profiles.role"}
  R -- "null" --> ONB["/onboarding/role -> POST /api/auth/role -> claim_initial_role()"]
  R -- "candidate" --> CD["/candidate/dashboard & /candidate/setup"]
  R -- "recruiter" --> RD["/recruiter/dashboard & /recruiter/interview/[id]"]
  ONB -- "candidate" --> CD
  ONB -- "recruiter" --> RD
```

### Dual-LLM Failover Engine (`lib/aiClient.ts`)

All reasoning endpoints route through `generateAIResponse()` backed by a process-wide FIFO rate-limiting queue:

1. **Primary Provider (`PRIMARY_AI_PROVIDER`, default `groq`):** Executes against Groq OpenAI-compatible chat completions (`llama-3.3-70b-versatile` or `GROQ_MODEL`).
2. **Automatic Failover (`gemini`):** Automatically falls back across Gemini models (`GEMINI_MODEL` / `gemini-2.5-flash-lite` → `gemini-3.1-flash-lite-preview` → `gemini-flash-lite-latest` → `gemini-3-flash-preview`) with JSON extraction and timeout guards (`15s`).

---

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js `16.2.3` (App Router, Turbopack, `proxy.ts`) |
| Language & UI | React `18.3.0`, TypeScript, Tailwind CSS, Framer Motion, Lucide React |
| Auth & Database | Supabase Auth (`@supabase/ssr`), `@supabase/supabase-js`, PostgreSQL + RLS |
| AI Orchestration | Dual-LLM Failover — Groq (`llama-3.3-70b-versatile`) + `@google/generative-ai` (`gemini-2.5-flash-lite`) |
| Voice & Speech | Web Speech API (STT), `MediaRecorder`, ElevenLabs REST API (TTS) |
| Document & Web Parsing | `pdfjs-dist` (`3.11.174`), `cheerio` |
| Data Visualization | `recharts`, `react-force-graph-3d`, `three` |
| Utilities | `@monaco-editor/react`, `html2pdf.js`, `react-qr-code` |

---

## Route & API Authorization Matrix

### Application Routes (Enforced by `proxy.ts` + `lib/supabase/session.ts`)

| Route | Access | Notes |
|---|---|---|
| `/` | Public | Role-aware landing workspace & account switcher |
| `/login` | Public | Google OAuth entry; redirects signed-in users to their portal |
| `/privacy`, `/terms` | Public | Legal & OAuth consent verification pages |
| `/auth/callback` | Public | PKCE code exchange, safe same-origin redirect validation |
| `/onboarding/role` | Authenticated (`role = null`) | Single-use initial role claim |
| `/candidate/dashboard`, `/candidate/setup` | `candidate` only | Personal status tracker & 4-step verification intake |
| `/recruiter/dashboard`, `/recruiter/dashboard/graph`, `/recruiter/interview/[id]` | `recruiter` only | ATS pool, 3D skill graph, and interview workbench |
| `/t/[id]` | Authenticated (`candidate` or `recruiter`) | Shared candidate verification dossier |

### API Endpoints (`requireApiRole` in `lib/auth.ts`)

| Endpoint | Allowed Roles | Responsibility |
|---|---|---|
| `POST /api/auth/role` | Authenticated (`role = null`) | Claims initial role once via `claim_initial_role()` (`409` on change) |
| `POST /api/auth/signout` | Authenticated | Clears Supabase SSR session cookies |
| `POST /api/twin/generate-questions` | `candidate`, `recruiter` | Generates 4 tailored interview prompts from resume text |
| `POST /api/twin/github` | `candidate`, `recruiter` | Fetches public GitHub repos & language footprint |
| `POST /api/twin/chat` | `recruiter` | Evidence-cited twin Q&A |
| `POST /api/twin/analyze` | `recruiter` | 8-axis psychometric radar, trust score, and consistency table |
| `POST /api/twin/rank` | `recruiter` | Batch candidate-to-JD scoring |
| `POST /api/twin/ghost` | `recruiter` | Synthesizes Ghost Twin from public profile URL |
| `POST /api/twin/toolkit` | `recruiter` | Culture synergy, hiring handoff notes, and Round-2 email drafts |
| `POST /api/twin/tts` | `recruiter` | ElevenLabs audio synthesis |
| `POST /api/twin/webhook` | `recruiter` | Outbound ATS/webhook notification |

---

## Database Schema & Security (`supabase/`)

Migrations live in [`supabase/migrations/001_google_auth_rbac.sql`](supabase/migrations/001_google_auth_rbac.sql) and are mirrored in [`supabase/schema.sql`](supabase/schema.sql):

- **`public.profiles`**: Synced from `auth.users` via `handle_new_user()` (`SECURITY DEFINER`), ignoring client metadata roles. Direct SQL mutations to `role` are blocked by `prevent_direct_role_mutation()`; roles can only be claimed once via `claim_initial_role(p_role)`.
- **`public.candidates`**: Includes nullable `user_id` linked to `auth.users(id)`. Candidates can only read/insert/update their own linked record (`pipeline_status = 'Applied'`, `is_ghost_twin = false`), and `prevent_candidate_field_tampering()` blocks candidates from altering `pipeline_status`, `recruiter_notes`, `is_ghost_twin`, or `user_id`.
- **`public.evaluations` & `public.twin_messages`**: Restricted strictly to `recruiter` via `get_my_role() = 'recruiter'`.
- **`public.activity_logs`**: Full recruiter access; candidates may insert their initial `candidate_onboarded` audit entry for their own candidate record.

---

## Local Setup

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env.local` (never commit `.env.local`):

```bash
cp .env.example .env.local
```

| Variable | Required | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Supabase anon / publishable API key |
| `DATABASE_URL` | Migration only | PostgreSQL connection string for running SQL migrations |
| `GROQ_API_KEY` | Yes (Primary AI) | Groq API key |
| `GEMINI_API_KEY` | Yes (Failover AI) | Google Gemini API key |
| `PRIMARY_AI_PROVIDER` | Optional | `groq` (default) or `gemini` |
| `GEMINI_MODEL` | Optional | Default `gemini-2.5-flash-lite` |
| `GROQ_MODEL` | Optional | Default `llama-3.3-70b-versatile` |
| `ELEVENLABS_API_KEY` | Optional | ElevenLabs voice synthesis key |
| `GITHUB_TOKEN` | Optional | Increases GitHub API rate limits |
| `WEBHOOK_URL` | Optional | Target URL for `/api/twin/webhook` |

### 3. Apply Database Schema & Migration

Run `supabase/migrations/001_google_auth_rbac.sql` (on fresh installs, run `supabase/schema.sql` first, or apply the full consolidated `supabase/schema.sql`) in the **Supabase SQL Editor** or via `psql`:

```bash
psql "$DATABASE_URL" -f supabase/migrations/001_google_auth_rbac.sql
```

### 4. Configure Google OAuth (Google Cloud + Supabase)

1. **Google Cloud Console → Google Auth Platform → Clients**: Create a Web Application OAuth client with:
   - **Authorized JavaScript origins:** `http://localhost:3000` (and/or `http://localhost:3001`, plus your production Vercel domain)
   - **Authorized redirect URI:** `https://<your-supabase-ref>.supabase.co/auth/v1/callback`
2. **Google Auth Platform → Branding & Audience**: Set App Name, Support Email, Homepage URL, Privacy Policy URL (`/privacy`), Authorized Domains, and click **Publish App** to allow any Google account to sign in.
3. **Supabase Dashboard → Authentication → Providers → Google**: Enable Google and add the Client ID and Client Secret.
4. **Supabase Dashboard → Authentication → URL Configuration**: Add `http://localhost:3000/auth/callback` (and `https://<your-domain>/auth/callback`) to **Redirect URLs**.

### 5. Run Locally

```bash
npm run dev
# If port 3000 is already occupied on your machine:
npm run dev -- -p 3001
```

Open `http://localhost:3000` (or `http://localhost:3001`).

---

## Scripts

```bash
npm run dev      # Start Next.js development server
npm run build    # Production build (TypeScript + Turbopack)
npm run start    # Start production server
npm run lint     # Run ESLint
```

---

## Project Structure

```
├── app/
│   ├── page.tsx                         # Role-aware landing & workspace switcher
│   ├── login/page.tsx                   # Google OAuth sign-in page
│   ├── onboarding/role/page.tsx         # One-time role selection (Candidate vs Recruiter)
│   ├── auth/callback/route.ts           # OAuth PKCE code exchange handler
│   ├── privacy/page.tsx                 # Public Privacy Policy
│   ├── terms/page.tsx                   # Public Terms of Service
│   ├── candidate/
│   │   ├── dashboard/page.tsx           # Candidate status tracker & intake launcher
│   │   └── setup/page.tsx               # 4-step candidate verification wizard
│   ├── recruiter/
│   │   ├── dashboard/page.tsx           # Talent pool ATS, JD ranking, Ghost Twin, compare
│   │   ├── dashboard/graph/page.tsx     # 3D skill & talent knowledge graph
│   │   └── interview/[id]/page.tsx      # Split-pane Twin Chat, Evidence Board, Analytics
│   ├── t/[id]/page.tsx                  # Authenticated shared candidate dossier + QR
│   └── api/
│       ├── auth/{role,signout}/route.ts # Server role claim & sign-out handlers
│       └── twin/*/route.ts              # Role-protected AI, GitHub, TTS & webhook endpoints
├── components/                          # Auth, Layout, Candidate & Recruiter UI modules
├── lib/
│   ├── aiClient.ts                      # Dual-LLM queue & Groq/Gemini failover
│   ├── auth.ts                          # getAuthContext() & requireApiRole()
│   ├── db.ts                            # Supabase CRUD, RPCs & local cache fallback
│   ├── store.ts                         # Client local cache store
│   ├── supabase.ts                      # Database TypeScript schema & browser client factory
│   └── supabase/{client,server,session}.ts
├── proxy.ts                             # Next.js 16 SSR cookie & route protection proxy
└── supabase/
    ├── schema.sql                       # Consolidated full PostgreSQL schema
    └── migrations/001_google_auth_rbac.sql
```

---

## Browser Support

- **Chrome / Edge / Chromium:** Full support (Web Speech API voice recognition + `MediaRecorder` audio capture + all features).
- **Firefox / Safari:** Core portals, analytics, and text interview workflows work; live Web Speech recognition requires a Chromium browser.
