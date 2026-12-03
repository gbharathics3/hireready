# HireReady — Implementation Plan

## 1. Overview
**HireReady** is a responsive, full-stack AI Resume Analyzer and Mock Interview Coach built with React (Vite, TypeScript, Tailwind CSS), Supabase (Auth + PostgreSQL), and the Google Gemini API. Users can sign in with Supabase Auth or start immediately in Guest/Demo Mode, analyze their resume against a target role/JD, complete a timed 5-question tailored mock interview, receive an instant structured Readiness Scorecard, and track progress over time.

---

## 2. Folder Structure

```text
hireready/
├── plan.md                         # Architecture, DB schema, and API specification
├── package.json                    # Dependencies and scripts (dev, build, server, check)
├── tsconfig.json                   # Frontend TypeScript config
├── tsconfig.server.json            # Backend Express TypeScript config
├── vite.config.ts                  # Vite config with /api proxy to backend server
├── index.html                      # Google Fonts (Plus Jakarta Sans, JetBrains Mono)
├── .env.example                    # Environment variable template
├── supabase/
│   └── schema.sql                  # PostgreSQL tables, indexes, and RLS policies
├── server/
│   ├── index.ts                    # Express API server (/api/health, /api/rules, /api/scoring/*, /api/sessions, /api/ai/*)
│   ├── store.ts                    # Persistent JSON storage for role rules and session logs (server/data/*)
│   ├── scoring.ts                  # Custom weighted keyword/metrics/alignment score engine & fallback evaluator
│   └── gemini.ts                   # Structured JSON Gemini API client
└── src/
    ├── main.tsx                    # React entry point
    ├── App.tsx                     # Root layout, navigation, auth & session orchestration
    ├── index.css                   # Tailwind CSS v4 styles, typography, utilities
    ├── types/
    │   └── hireready.ts            # Shared TypeScript interfaces for analysis, interview, rules, logs
    ├── lib/
    │   ├── supabase.ts             # Supabase client initialization & config check (kept for later)
    │   ├── pdfParser.ts            # Client-side PDF text extraction via pdfjs-dist
    │   └── exportReport.ts         # Markdown/text report generator & clipboard helper
    ├── services/
    │   ├── aiService.ts            # Calls /api/ai/* or user-configured Gemini key + demo mode
    │   ├── adminService.ts         # Calls /api/rules, /api/scoring/calculate, and /api/sessions
    │   └── historyService.ts       # Mirrors session logs to /api/sessions + localStorage / Supabase
    ├── data/
    │   └── sampleData.ts           # Built-in sample resume & JD for instant 1-click testing
    └── components/
        ├── Navbar.tsx              # Responsive header + mobile collapsible drawer + Admin Panel link
        ├── LandingHero.tsx         # Hero section, 3-step visual overview, live preview card
        ├── AuthModal.tsx           # Supabase email/password sign-in/up + Guest mode option
        ├── SettingsModal.tsx       # Optional client-side Gemini API key & mode status
        ├── StepProgress.tsx        # Accessible 3-step workflow indicator
        ├── ResumeAnalyzer.tsx      # Step 1: PDF/paste input, ATS ring, weighted breakdown, bullet rewrites
        ├── MockInterview.tsx       # Step 2: 5-question flow (3 tech + 2 scenario) + 2-min timer
        ├── ReadinessScorecard.tsx  # Step 3: Overall score, per-question breakdown, export/copy
        ├── HistoryDashboard.tsx    # Past sessions, trend SVG chart, detail view
        ├── AdminPanel.tsx          # Admin UI: Role Rules/Weightages editor + Session Logs & analytics
        └── ui/
            └── ScoreRing.tsx       # Reusable accessible SVG circular progress gauge
```

---

## 3. Database Schema (Supabase PostgreSQL)

Defined in `supabase/schema.sql` with Row Level Security (RLS) enabled so users only read/write their own data:

1. **`profiles`**
   - `id` (`uuid`, PK, references `auth.users(id)` on delete cascade)
   - `email` (`text`)
   - `full_name` (`text`)
   - `created_at` (`timestamptz`, default `now()`)

2. **`practice_sessions`**
   - `id` (`uuid`, PK, default `gen_random_uuid()`)
   - `user_id` (`uuid`, nullable for anonymous/guest exports if migrated, references `auth.users(id)` on delete cascade)
   - `target_role` (`text`, not null)
   - `job_description` (`text`, not null)
   - `resume_snippet` (`text`, not null)
   - `ats_score` (`integer`, 0–100)
   - `matched_skills` (`jsonb`, `string[]`)
   - `missing_keywords` (`jsonb`, `string[]`)
   - `bullet_improvements` (`jsonb`, `{ before: string; after: string; rationale: string }[]`)
   - `questions` (`jsonb`, `{ id: number; category: 'technical' | 'scenario'; question: string; focusSkill: string }[]`)
   - `answers` (`jsonb`, `{ questionId: number; answer: string; timeSpentSeconds: number }[]`)
   - `readiness_score` (`integer`, nullable, 0–100)
   - `readiness_summary` (`text`, nullable)
   - `question_evaluations` (`jsonb`, `{ questionId: number; score: number; feedback: string; modelAnswer: string }[]`)
   - `status` (`text`, `'analyzed' | 'interviewed' | 'completed'`)
   - `created_at` (`timestamptz`, default `now()`)
   - `updated_at` (`timestamptz`, default `now()`)

3. **RLS Policies**
   - `SELECT`, `INSERT`, `UPDATE`, `DELETE` restricted to `auth.uid() = user_id`.
   - Trigger on `auth.users` insert to auto-create a `profiles` row.

---

## 4. API & AI Integration Architecture

### Backend Proxy & Rules Engine (`server/index.ts`)
- **`GET /api/health`**: Reports server readiness, Gemini key status, rules count, and session logs count.
- **`GET /api/rules`**, **`POST /api/rules`**, **`PUT /api/rules/:id`**, **`DELETE /api/rules/:id`**, **`POST /api/rules/reset`**: Manage role-based keyword & weightage rules stored in `server/data/rules.json`.
- **`POST /api/scoring/calculate`**: Deterministic weighted ATS calculation using role keyword weights, quantified metrics detection, and role alignment weights.
- **`GET /api/sessions`**, **`POST /api/sessions`**, **`DELETE /api/sessions/:id`**: Read, record, and delete session logs and aggregate stats in `server/data/sessions.json`.
- **`POST /api/ai/analyze`**:
  - Input: `{ resumeText, targetRole, jobDescription }`
  - Prompt instructs Gemini (`gemini-2.5-flash` with `responseMimeType: 'application/json'` and strict `responseSchema`) to return:
    - `atsScore` (number, 0–100)
    - `summary` (string)
    - `matchedSkills` (`string[]`)
    - `missingKeywords` (`string[]`)
    - `bulletImprovements` (array of 3 `{ before, after, rationale }`)
- **`POST /api/ai/questions`**:
  - Input: `{ resumeText, targetRole, jobDescription, missingKeywords }`
  - Prompt instructs Gemini to return strictly 5 questions: 3 `technical` (domain/stack depth) and 2 `scenario` (project architecture/behavioral), each with `{ id, category, focusSkill, question }`.
- **`POST /api/ai/evaluate`**:
  - Input: `{ targetRole, resumeText, questions, answers }`
  - Single structured Gemini call evaluating all 5 answers together for efficiency:
    - `overallScore` (0–100)
    - `readinessLevel` (`"Interview Ready" | "Almost Ready" | "Needs Practice"`)
    - `summary` (concise strengths & priority improvement advice)
    - `evaluations` (5 items: `{ questionId, score (0-10), feedback, modelAnswer }`)

### Guest / Demo & Client-Key Resilience
- If a user runs the app without a server `GEMINI_API_KEY`, they can either:
  1. Enter their own Gemini API key in the **AI Settings** modal (stored only in browser `sessionStorage`/`localStorage`), OR
  2. Use **Built-in Demo AI Engine**, which provides deterministic, role-aware keyword matching, realistic bullet rewrites, tailored questions, and answer evaluations so the full 3-step workflow can be tested immediately with zero setup.
