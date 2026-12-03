# HireReady — AI Resume Analyzer & Mock Interview Coach

HireReady is a responsive, full-stack SaaS web application built with **React (Vite + TypeScript)**, **Tailwind CSS**, **Express**, **Google Gemini API**, and **Supabase (optional for later)**.

## Features
- **Landing & Guest/Demo Mode:** Immediate zero-friction practice or 1-click Sample Resume & Role walkthrough.
- **Step 1 — Resume & Role Analyzer:** Client-side PDF/TXT/MD text extraction (`pdfjs-dist`) or pasted resume against a Target Role & Job Description, returning an ATS Match Score (`0–100%`), weighted breakdown (`Keywords`, `Impact Metrics`, `Role Alignment`), Matched Skills vs. Missing Keywords, and 3 Before-and-After resume bullet rewrites.
- **Step 2 — Focused 5-Question Mock Interview:** 3 technical/domain questions + 2 project/scenario questions tailored to the candidate's resume, presented one at a time with an optional 2-minute countdown timer.
- **Step 3 — Instant Readiness Scorecard:** Single-pass evaluation returning Overall Readiness Score, per-question `/10` score, key feedback, ideal model answers, and one-click Markdown report/bullet export.
- **History Dashboard:** Track past ATS and Readiness scores over time with an SVG trend chart and session replay.
- **Express Backend Rules Engine & Admin Panel:**
  - Persistent role-based keyword & weightage rules (`server/data/rules.json`)
  - Deterministic weighted score calculation (`POST /api/scoring/calculate` & `/api/ai/analyze` fallback)
  - Server-side session logs & analytics (`GET /api/sessions`, `POST /api/sessions`, `DELETE /api/sessions/:id`)
  - Dedicated **Admin Panel** tab in the UI to view/edit role rules, keyword weights, pass thresholds, run live rule tests, and inspect/delete session logs.

## Running Locally (for Usage & Screenshots)

1. **Navigate to the project directory:**
   ```powershell
   cd C:\Users\BHARATHI\.gemini\antigravity\scratch\hireready
   ```

2. **Install dependencies (if not already installed):**
   ```powershell
   npm install
   ```

3. **Start both Frontend & Express Backend:**
   ```powershell
   npm run dev
   ```
   - Frontend (Vite): `http://localhost:5173`
   - Backend API (Express): `http://localhost:3001`
   *(No `.env` file is required to run or take screenshots—the Express Rules Engine + Demo AI works out of the box, and Supabase is optional for later.)*

4. **Recommended Screens to Capture:**
   - **Landing Hero:** `http://localhost:5173`
   - **Step 1 (Resume Analyzer):** Click **Try Guest Demo (1-Click Sample)**
   - **Step 2 (5-Question Mock Interview):** Click **Start 5-Question Mock Interview**
   - **Step 3 (Readiness Scorecard):** Answer/navigate to Q5 and click **Submit & Get Readiness Scorecard**
   - **History Dashboard:** Click **History** in the top bar
   - **Admin Panel (Rules & Session Logs):** Click **Admin Panel** in the top bar to capture both **Role Rules** (with **Test With Sample**) and **Session Logs** tabs.
