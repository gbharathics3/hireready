# HireReady — AI Resume Analyzer & Mock Interview Coach

HireReady is a responsive, full-stack SaaS web application built with **React (Vite + TypeScript)**, **Tailwind CSS**, **Supabase (Auth + PostgreSQL)**, **Express**, and the **Google Gemini API**.

## Features
- **Landing & Guest/Demo Mode:** Immediate zero-friction practice or Supabase cloud authentication.
- **Step 1 — Resume & Role Analyzer:** Client-side PDF text extraction (`pdfjs-dist`) or pasted text against a Target Role & Job Description, returning an ATS Match Score (0–100%), Matched Skills vs. Missing Keywords badges, and 3 Before-and-After resume bullet rewrites.
- **Step 2 — Focused 5-Question Mock Interview:** 3 technical/domain questions + 2 project/scenario questions tailored to the candidate's resume, presented one at a time with an optional 2-minute countdown timer.
- **Step 3 — Instant Readiness Scorecard:** Single-pass structured evaluation returning Overall Readiness Score, per-question score (`/10`), key feedback, model answers, and one-click Markdown report/bullet export.
- **Dashboard / History:** Track past ATS and Readiness scores over time with an SVG progress chart and full session replay.

## Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `.env` and fill in your credentials:
   ```bash
   cp .env.example .env
   ```
   - `GEMINI_API_KEY`: Google Gemini API key (used by the Express API server at `/api/ai/*`).
   - `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`: Your Supabase project credentials.

3. **Set up Supabase Database:**
   Run `supabase/schema.sql` in the Supabase SQL Editor to create the `profiles` and `practice_sessions` tables and Row Level Security policies.

4. **Run locally (Frontend + Backend API):**
   ```bash
   npm run dev
   ```
   - Frontend: `http://localhost:5173`
   - Backend API: `http://localhost:3001`

5. **Production Build:**
   ```bash
   npm run build
   npm start
   ```
