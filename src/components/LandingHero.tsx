import React from 'react';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  FileSearch,
  MessageSquareCode,
  Play,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { ScoreRing } from './ui/ScoreRing';

interface LandingHeroProps {
  onStartPractice: () => void;
  onStartSampleDemo: () => void;
  onOpenAuth: () => void;
}

const STEPS = [
  {
    step: '01',
    title: 'Analyze Resume',
    description:
      'Upload a PDF or paste your resume alongside a target job description to get an instant ATS score, skill gap breakdown, and 3 tailored bullet rewrites.',
    icon: FileSearch,
    accent: 'bg-indigo-50 text-indigo-600 border-indigo-100',
  },
  {
    step: '02',
    title: '5-Question Mock Interview',
    description:
      'Answer 3 technical/domain questions and 2 project/scenario questions crafted from your actual resume—with an optional 2-minute countdown timer.',
    icon: MessageSquareCode,
    accent: 'bg-sky-50 text-sky-600 border-sky-100',
  },
  {
    step: '03',
    title: 'Get Readiness Scorecard',
    description:
      'Receive one comprehensive AI evaluation with your overall readiness percentage, per-question scoring, key feedback, and ideal model answers.',
    icon: Award,
    accent: 'bg-emerald-50 text-emerald-600 border-emerald-100',
  },
];

export const LandingHero: React.FC<LandingHeroProps> = ({
  onStartPractice,
  onStartSampleDemo,
  onOpenAuth,
}) => {
  return (
    <div className="mx-auto max-w-6xl px-4 pb-16 pt-8 sm:px-6 sm:pt-12">
      {/* Hero Grid */}
      <section className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
        <div className="lg:col-span-7">
          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50/80 px-3.5 py-1.5 text-xs font-semibold text-indigo-700">
            <Sparkles className="h-3.5 w-3.5" />
            Structured AI Career Prep · Built for Speed
          </div>

          <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl sm:leading-[1.12]">
            Turn your resume into a{' '}
            <span className="text-indigo-600">role-ready interview</span> in minutes.
          </h1>

          <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
            HireReady benchmarks your resume against any job description, runs a focused
            5-question mock interview tailored to your gaps, and delivers an exportable
            Readiness Scorecard—no clutter, no endless prompts.
          </p>

          <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <button
              type="button"
              onClick={onStartPractice}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2"
            >
              Start Free Practice
              <ArrowRight className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={onStartSampleDemo}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 shadow-xs transition hover:border-slate-400 hover:bg-slate-50"
            >
              <Play className="h-4 w-4 text-indigo-600" />
              Try Guest Demo (1-Click Sample)
            </button>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              Guest mode requires no sign-up
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-indigo-600" />
              Client-side PDF text extraction
            </span>
            <button
              type="button"
              onClick={onOpenAuth}
              className="font-semibold text-indigo-600 underline-offset-4 hover:underline"
            >
              Sign in with Supabase to sync history
            </button>
          </div>
        </div>

        {/* Minimal Editorial Preview Card */}
        <div className="lg:col-span-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-lg shadow-slate-200/60 sm:p-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-indigo-600">
                  Sample Readiness Snapshot
                </span>
                <h2 className="mt-0.5 text-base font-bold text-slate-900">
                  Senior Frontend Engineer
                </h2>
              </div>
              <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                Interview Ready
              </span>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-4 rounded-xl bg-slate-50 p-4">
              <div className="flex flex-col items-center border-r border-slate-200/80 pr-2">
                <ScoreRing score={84} size={92} strokeWidth={8} sublabel="ATS Match" />
              </div>
              <div className="flex flex-col items-center pl-2">
                <ScoreRing score={88} size={92} strokeWidth={8} sublabel="Readiness" />
              </div>
            </div>

            <div className="mt-4 space-y-2.5">
              <div className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs">
                <span className="font-medium text-slate-700">Matched Skills</span>
                <span className="font-mono-num font-semibold text-emerald-700">
                  React · TypeScript · Tailwind
                </span>
              </div>
              <div className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs">
                <span className="font-medium text-slate-700">Mock Interview</span>
                <span className="font-mono-num font-semibold text-indigo-700">
                  3 Tech + 2 Scenario · 5/5 Done
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3-Step Workflow Cards */}
      <section className="mt-14 sm:mt-20">
        <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-indigo-600">
              How HireReady Works
            </p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
              A focused 3-step loop from resume to offer readiness
            </h2>
          </div>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          {STEPS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="flex flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition hover:border-slate-300"
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`inline-flex h-11 w-11 items-center justify-center rounded-xl border ${item.accent}`}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="font-mono-num text-sm font-bold text-slate-400">
                    STEP {item.step}
                  </span>
                </div>
                <h3 className="mt-5 text-lg font-bold text-slate-900">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.description}</p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
