import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Send,
} from 'lucide-react';
import type { InterviewAnswer, InterviewQuestion } from '../types/hireready';

interface MockInterviewProps {
  targetRole: string;
  questions: InterviewQuestion[];
  answers: InterviewAnswer[];
  evaluating: boolean;
  onUpdateAnswer: (questionId: number, answer: string, timeSpentSeconds: number) => void;
  onBackToAnalyzer: () => void;
  onSubmitAll: () => void;
}

const DEFAULT_SECONDS = 120; // 2-minute countdown timer per question

export const MockInterview: React.FC<MockInterviewProps> = ({
  targetRole,
  questions,
  answers,
  evaluating,
  onUpdateAnswer,
  onBackToAnalyzer,
  onSubmitAll,
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [timerEnabled, setTimerEnabled] = useState(true);
  const [timerRunning, setTimerRunning] = useState(true);
  const [secondsLeft, setSecondsLeft] = useState(DEFAULT_SECONDS);

  const currentQuestion = questions[currentIndex];
  const currentAnswerObj = answers.find((a) => a.questionId === currentQuestion?.id) || {
    questionId: currentQuestion?.id ?? 1,
    answer: '',
    timeSpentSeconds: 0,
  };

  useEffect(() => {
    setSecondsLeft(DEFAULT_SECONDS);
    setTimerRunning(true);
  }, [currentIndex]);

  useEffect(() => {
    if (!timerEnabled || !timerRunning || evaluating) return;
    const interval = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [timerEnabled, timerRunning, evaluating]);

  if (!currentQuestion) {
    return null;
  }

  const formatTime = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  };

  const handleTextChange = (value: string) => {
    const elapsed = timerEnabled ? DEFAULT_SECONDS - secondsLeft : currentAnswerObj.timeSpentSeconds;
    onUpdateAnswer(currentQuestion.id, value, Math.max(elapsed, currentAnswerObj.timeSpentSeconds));
  };

  const answeredCount = questions.filter((q) => {
    const found = answers.find((a) => a.questionId === q.id);
    return Boolean(found?.answer?.trim());
  }).length;

  const isLast = currentIndex === questions.length - 1;

  return (
    <div className="space-y-5">
      {/* Top Bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
            Step 2 · Focused 5-Question Mock Interview
          </span>
          <h1 className="mt-0.5 text-lg font-bold text-slate-900 sm:text-xl">{targetRole}</h1>
        </div>

        {/* Optional 2-Minute Countdown Timer Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={timerEnabled}
              onChange={(e) => setTimerEnabled(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            2-Min Timer
          </label>

          {timerEnabled && (
            <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-900 px-3 py-1.5 text-white">
              <Clock
                className={`h-3.5 w-3.5 ${
                  secondsLeft <= 20 ? 'text-amber-400' : 'text-indigo-300'
                }`}
              />
              <span
                className={`font-mono-num text-sm font-bold ${
                  secondsLeft <= 20 ? 'text-amber-300' : 'text-white'
                }`}
              >
                {formatTime(secondsLeft)}
              </span>
              <button
                type="button"
                onClick={() => setTimerRunning((prev) => !prev)}
                className="ml-1 rounded p-1 text-slate-300 hover:bg-slate-800 hover:text-white"
                aria-label={timerRunning ? 'Pause timer' : 'Resume timer'}
                title={timerRunning ? 'Pause timer' : 'Resume timer'}
              >
                {timerRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  setSecondsLeft(DEFAULT_SECONDS);
                  setTimerRunning(true);
                }}
                className="rounded p-1 text-slate-300 hover:bg-slate-800 hover:text-white"
                aria-label="Reset 2-minute timer"
                title="Reset timer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Question Selector Pills */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {questions.map((q, idx) => {
            const hasAnswer = Boolean(
              answers.find((a) => a.questionId === q.id)?.answer?.trim()
            );
            const isCurrent = idx === currentIndex;
            return (
              <button
                key={q.id}
                type="button"
                onClick={() => setCurrentIndex(idx)}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                  isCurrent
                    ? 'border-indigo-600 bg-indigo-600 text-white shadow-xs'
                    : hasAnswer
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <span className="font-mono-num">Q{idx + 1}</span>
                {hasAnswer && !isCurrent && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />}
              </button>
            );
          })}
        </div>

        <span className="font-mono-num text-xs font-semibold text-slate-500">
          {answeredCount}/{questions.length} answered
        </span>
      </div>

      {/* Active Question Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-7">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider ${
              currentQuestion.category === 'technical'
                ? 'bg-indigo-50 text-indigo-700'
                : 'bg-sky-50 text-sky-700'
            }`}
          >
            {currentQuestion.category === 'technical'
              ? 'Technical / Domain'
              : 'Project / Scenario'}
          </span>
          <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
            Focus: {currentQuestion.focusSkill}
          </span>
          <span className="font-mono-num ml-auto text-xs font-semibold text-slate-400">
            Question {currentIndex + 1} of {questions.length}
          </span>
        </div>

        <h2 className="mt-4 text-lg font-bold leading-snug text-slate-900 sm:text-xl">
          {currentQuestion.question}
        </h2>

        <div className="mt-5">
          <label
            htmlFor={`answer-q-${currentQuestion.id}`}
            className="mb-1.5 flex items-center justify-between text-xs font-semibold text-slate-600"
          >
            <span>Your Response</span>
            <span className="text-[11px] font-normal text-slate-400">
              Tip: Use Situation → Action → Measurable Result
            </span>
          </label>
          <textarea
            id={`answer-q-${currentQuestion.id}`}
            rows={7}
            value={currentAnswerObj.answer}
            onChange={(e) => handleTextChange(e.target.value)}
            placeholder="Structure your answer clearly with concrete technical choices, trade-offs, and impact..."
            className="w-full rounded-xl border border-slate-300 bg-slate-50/40 p-4 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        {/* Navigation Footer */}
        <div className="mt-6 flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onBackToAnalyzer}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Analyzer
            </button>

            {currentIndex > 0 && (
              <button
                type="button"
                onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
              >
                Previous
              </button>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            {!isLast ? (
              <button
                type="button"
                onClick={() => setCurrentIndex((prev) => Math.min(questions.length - 1, prev + 1))}
                className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 sm:w-auto"
              >
                Next Question
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={evaluating}
                onClick={onSubmitAll}
                className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-60 sm:w-auto"
              >
                {evaluating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Generating Readiness Scorecard...
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" />
                    Submit & Get Readiness Scorecard
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
