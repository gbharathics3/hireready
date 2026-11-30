import React from 'react';
import {
  ArrowUpRight,
  Calendar,
  History,
  Plus,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import type { AuthUser, PracticeSession } from '../types/hireready';

interface HistoryDashboardProps {
  sessions: PracticeSession[];
  user: AuthUser | null;
  loading: boolean;
  onOpenSession: (session: PracticeSession) => void;
  onDeleteSession: (sessionId: string) => void;
  onStartNew: () => void;
}

export const HistoryDashboard: React.FC<HistoryDashboardProps> = ({
  sessions,
  user,
  loading,
  onOpenSession,
  onDeleteSession,
  onStartNew,
}) => {
  const completedSessions = sessions.filter((s) => s.scorecard);
  const avgAts = sessions.length
    ? Math.round(sessions.reduce((sum, s) => sum + s.analysis.atsScore, 0) / sessions.length)
    : 0;
  const avgReadiness = completedSessions.length
    ? Math.round(
        completedSessions.reduce((sum, s) => sum + (s.scorecard?.overallScore || 0), 0) /
          completedSessions.length
      )
    : 0;

  // Build chronological points for a clean SVG trend chart (up to last 8 sessions)
  const chartSessions = [...sessions].slice(0, 8).reverse();

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
            Progress Dashboard
          </span>
          <h1 className="mt-0.5 text-2xl font-bold tracking-tight text-slate-900">
            Resume & Interview History
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            {user && !user.isGuest
              ? `Synced to Supabase account (${user.email})`
              : 'Saved locally in Guest Mode · Sign in anytime to sync across devices'}
          </p>
        </div>

        <button
          type="button"
          onClick={onStartNew}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          New Practice Session
        </button>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Total Sessions
          </span>
          <p className="font-mono-num mt-2 text-3xl font-bold text-slate-900">{sessions.length}</p>
          <span className="mt-1 block text-xs text-slate-500">
            {completedSessions.length} completed mock interviews
          </span>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Average ATS Match
          </span>
          <p className="font-mono-num mt-2 text-3xl font-bold text-indigo-600">{avgAts}%</p>
          <span className="mt-1 block text-xs text-slate-500">Across analyzed resumes</span>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Average Readiness
          </span>
          <p className="font-mono-num mt-2 text-3xl font-bold text-emerald-600">
            {completedSessions.length ? `${avgReadiness}%` : '—'}
          </p>
          <span className="mt-1 block text-xs text-slate-500">From 5-question scorecards</span>
        </div>
      </div>

      {/* Score Trend SVG Chart */}
      {chartSessions.length >= 2 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-indigo-600" />
              <h2 className="text-sm font-bold text-slate-900">Score Trend Over Recent Sessions</h2>
            </div>
            <div className="flex items-center gap-4 text-xs font-medium text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-indigo-600" /> ATS Score
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" /> Readiness Score
              </span>
            </div>
          </div>

          <div className="w-full overflow-x-auto">
            <svg
              viewBox="0 0 640 170"
              className="h-44 w-full min-w-[420px]"
              role="img"
              aria-label="ATS and Readiness score progression chart"
            >
              {[25, 50, 75, 100].map((val) => {
                const y = 140 - (val / 100) * 115;
                return (
                  <g key={val}>
                    <line
                      x1="40"
                      y1={y}
                      x2="620"
                      y2={y}
                      stroke="#E2E8F0"
                      strokeDasharray="4 4"
                    />
                    <text x="6" y={y + 4} className="fill-slate-400 text-[10px]" fontFamily="monospace">
                      {val}%
                    </text>
                  </g>
                );
              })}

              {/* ATS Polyline */}
              <polyline
                fill="none"
                stroke="#4F46E5"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={chartSessions
                  .map((s, idx) => {
                    const x =
                      chartSessions.length === 1
                        ? 330
                        : 55 + (idx / (chartSessions.length - 1)) * 545;
                    const y = 140 - (s.analysis.atsScore / 100) * 115;
                    return `${x},${y}`;
                  })
                  .join(' ')}
              />

              {/* Readiness Polyline (for completed sessions) */}
              {chartSessions.filter((s) => s.scorecard).length >= 2 && (
                <polyline
                  fill="none"
                  stroke="#059669"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={chartSessions
                    .map((s, idx) => {
                      if (!s.scorecard) return null;
                      const x =
                        chartSessions.length === 1
                          ? 330
                          : 55 + (idx / (chartSessions.length - 1)) * 545;
                      const y = 140 - (s.scorecard.overallScore / 100) * 115;
                      return `${x},${y}`;
                    })
                    .filter(Boolean)
                    .join(' ')}
                />
              )}

              {chartSessions.map((s, idx) => {
                const x =
                  chartSessions.length === 1
                    ? 330
                    : 55 + (idx / (chartSessions.length - 1)) * 545;
                const atsY = 140 - (s.analysis.atsScore / 100) * 115;
                const readyY = s.scorecard
                  ? 140 - (s.scorecard.overallScore / 100) * 115
                  : null;
                return (
                  <g key={s.id}>
                    <circle cx={x} cy={atsY} r="4.5" fill="#4F46E5" stroke="#fff" strokeWidth="1.5" />
                    {readyY !== null && (
                      <circle
                        cx={x}
                        cy={readyY}
                        r="4.5"
                        fill="#059669"
                        stroke="#fff"
                        strokeWidth="1.5"
                      />
                    )}
                    <text
                      x={x}
                      y="160"
                      textAnchor="middle"
                      className="fill-slate-400 text-[10px]"
                      fontFamily="monospace"
                    >
                      #{idx + 1}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </section>
      )}

      {/* Session List */}
      <section className="rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="text-sm font-bold text-slate-900">Saved Practice Attempts</h2>
        </div>

        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">Loading session history...</div>
        ) : sessions.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
              <History className="h-6 w-6" />
            </div>
            <h3 className="mt-4 text-base font-bold text-slate-900">No practice sessions yet</h3>
            <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-500">
              Analyze a resume and complete a 5-question mock interview to see your ATS and
              readiness progress here.
            </p>
            <button
              type="button"
              onClick={onStartNew}
              className="mt-5 inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              Start Your First Practice
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {sessions.map((s) => (
              <div
                key={s.id}
                className="flex flex-col gap-3 px-5 py-4 transition hover:bg-slate-50/70 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="truncate text-sm font-bold text-slate-900">{s.targetRole}</h3>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        s.scorecard
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      {s.scorecard ? s.scorecard.readinessLevel : 'Resume Analyzed'}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5" />
                      {new Date(s.createdAt).toLocaleDateString(undefined, {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })}
                    </span>
                    <span className="font-mono-num font-semibold text-indigo-600">
                      ATS: {s.analysis.atsScore}%
                    </span>
                    {s.scorecard && (
                      <span className="font-mono-num font-semibold text-emerald-600">
                        Readiness: {s.scorecard.overallScore}%
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenSession(s)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-indigo-300 hover:text-indigo-700"
                  >
                    {s.scorecard ? 'View Scorecard' : 'Resume Session'}
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteSession(s.id)}
                    className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-400 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                    aria-label="Delete session"
                    title="Delete session"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
