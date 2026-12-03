import React, { useState } from 'react';
import {
  Award,
  Check,
  Copy,
  Download,
  Lightbulb,
  MessageSquareText,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import {
  buildBulletsOnlyText,
  buildSessionReportMarkdown,
  downloadTextFile,
} from '../lib/exportReport';
import type { PracticeSession } from '../types/hireready';
import { ScoreRing } from './ui/ScoreRing';

interface ReadinessScorecardProps {
  session: PracticeSession;
  onStartNewSession: () => void;
  onRetakeInterview: () => void;
}

export const ReadinessScorecard: React.FC<ReadinessScorecardProps> = ({
  session,
  onStartNewSession,
  onRetakeInterview,
}) => {
  const [copiedReport, setCopiedReport] = useState(false);
  const [copiedBullets, setCopiedBullets] = useState(false);

  const scorecard = session.scorecard;
  if (!scorecard) return null;

  const badgeTone =
    scorecard.readinessLevel === 'Interview Ready'
      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
      : scorecard.readinessLevel === 'Almost Ready'
        ? 'bg-amber-50 text-amber-700 border-amber-200'
        : 'bg-rose-50 text-rose-700 border-rose-200';

  const handleCopyReport = async () => {
    try {
      await navigator.clipboard.writeText(buildSessionReportMarkdown(session));
      setCopiedReport(true);
      setTimeout(() => setCopiedReport(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleCopyBullets = async () => {
    try {
      await navigator.clipboard.writeText(buildBulletsOnlyText(session));
      setCopiedBullets(true);
      setTimeout(() => setCopiedBullets(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleDownloadReport = () => {
    const slug = session.targetRole
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    downloadTextFile(
      `hireready-${slug || 'report'}.md`,
      buildSessionReportMarkdown(session)
    );
  };

  return (
    <div className="space-y-6">
      {/* Executive Scorecard Banner */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-7">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-start">
            <div className="flex shrink-0 items-center gap-4 rounded-2xl bg-slate-50 p-4">
              <ScoreRing
                score={scorecard.overallScore}
                size={128}
                strokeWidth={11}
                label="Readiness"
              />
              <div className="hidden h-20 w-px bg-slate-200 sm:block" />
              <ScoreRing
                score={session.analysis.atsScore}
                size={96}
                strokeWidth={9}
                label="ATS Match"
              />
            </div>

            <div className="text-center sm:text-left">
              <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                <span className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-indigo-600">
                  <Award className="h-3.5 w-3.5" />
                  Step 3 · Instant Readiness Scorecard
                </span>
                <span className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${badgeTone}`}>
                  {scorecard.readinessLevel}
                </span>
              </div>

              <h1 className="mt-1.5 text-xl font-bold text-slate-900 sm:text-2xl">
                {session.targetRole}
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600">
                {scorecard.summary}
              </p>
            </div>
          </div>

          {/* Export / Copy Actions */}
          <div className="flex flex-col gap-2 sm:flex-row lg:flex-col">
            <button
              type="button"
              onClick={handleCopyReport}
              className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
            >
              {copiedReport ? (
                <>
                  <Check className="h-4 w-4 text-emerald-400" />
                  Copied Full Report
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  Copy Full Report
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleCopyBullets}
              className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              {copiedBullets ? (
                <>
                  <Check className="h-4 w-4 text-emerald-600" />
                  Copied Improved Bullets
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4 text-indigo-600" />
                  Copy Resume Bullets
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleDownloadReport}
              className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              <Download className="h-4 w-4 text-slate-600" />
              Export Markdown (.md)
            </button>
          </div>
        </div>
      </section>

      {/* Per-Question Breakdown */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900 sm:text-lg">
            Question-by-Question Evaluation ({session.questions.length} Questions)
          </h2>
          <span className="text-xs text-slate-500">
            Single-pass evaluation ·{' '}
            {scorecard.source === 'demo'
              ? 'Demo AI'
              : scorecard.source === 'rules-engine'
                ? 'Backend Rules Engine'
                : 'Gemini AI'}
          </span>
        </div>

        {session.questions.map((q, idx) => {
          const ans = session.answers.find((a) => a.questionId === q.id);
          const ev = scorecard.evaluations.find((e) => e.questionId === q.id);
          const score = ev?.score ?? 0;
          const scoreColor =
            score >= 8
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
              : score >= 5
                ? 'bg-amber-50 text-amber-700 border-amber-200'
                : 'bg-rose-50 text-rose-700 border-rose-200';

          return (
            <article
              key={q.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono-num text-xs font-bold text-slate-400">
                      Q{idx + 1}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider ${
                        q.category === 'technical'
                          ? 'bg-indigo-50 text-indigo-700'
                          : 'bg-sky-50 text-sky-700'
                      }`}
                    >
                      {q.category === 'technical' ? 'Technical' : 'Project / Scenario'}
                    </span>
                    <span className="text-xs font-medium text-slate-500">{q.focusSkill}</span>
                  </div>
                  <h3 className="text-base font-bold text-slate-900">{q.question}</h3>
                </div>

                <span
                  className={`font-mono-num shrink-0 rounded-xl border px-3 py-1.5 text-sm font-bold ${scoreColor}`}
                >
                  {score}/10
                </span>
              </div>

              <div className="mt-4 grid gap-4 lg:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <MessageSquareText className="h-3.5 w-3.5" />
                    Your Answer
                  </span>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
                    {ans?.answer?.trim() || 'No answer submitted for this question.'}
                  </p>
                </div>

                <div className="space-y-3">
                  <div className="rounded-xl border border-amber-200/80 bg-amber-50/40 p-4">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-amber-800">
                      Key Feedback
                    </span>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
                      {ev?.feedback || 'Add more specificity and quantified outcomes.'}
                    </p>
                  </div>

                  <div className="rounded-xl border border-indigo-200/80 bg-indigo-50/40 p-4">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-indigo-700">
                      <Lightbulb className="h-3.5 w-3.5" />
                      Ideal Model Answer
                    </span>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-800">
                      {ev?.modelAnswer || ''}
                    </p>
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </section>

      {/* Bottom Action Bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <button
          type="button"
          onClick={onRetakeInterview}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
        >
          <RefreshCw className="h-4 w-4" />
          Retake These 5 Questions
        </button>

        <button
          type="button"
          onClick={onStartNewSession}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
        >
          <Sparkles className="h-4 w-4" />
          Start New Resume & Role Session
        </button>
      </div>
    </div>
  );
};
