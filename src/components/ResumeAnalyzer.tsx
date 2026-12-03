import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  FileText,
  Loader2,
  Sparkles,
  Upload,
  Wand2,
} from 'lucide-react';
import { extractTextFromResumeFile } from '../lib/pdfParser';
import {
  SAMPLE_JOB_DESCRIPTION,
  SAMPLE_RESUME_TEXT,
  SAMPLE_TARGET_ROLE,
} from '../data/sampleData';
import type { ResumeAnalysisResult } from '../types/hireready';
import { ScoreRing } from './ui/ScoreRing';

interface ResumeAnalyzerProps {
  resumeText: string;
  resumeFileName?: string;
  targetRole: string;
  jobDescription: string;
  analysis: ResumeAnalysisResult | null;
  analyzing: boolean;
  startingInterview: boolean;
  onChangeResumeText: (text: string, fileName?: string) => void;
  onChangeTargetRole: (role: string) => void;
  onChangeJobDescription: (jd: string) => void;
  onRunAnalysis: () => void;
  onProceedToInterview: () => void;
}

export const ResumeAnalyzer: React.FC<ResumeAnalyzerProps> = ({
  resumeText,
  resumeFileName,
  targetRole,
  jobDescription,
  analysis,
  analyzing,
  startingInterview,
  onChangeResumeText,
  onChangeTargetRole,
  onChangeJobDescription,
  onRunAnalysis,
  onProceedToInterview,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [extractingPdf, setExtractingPdf] = useState(false);
  const [fileError, setFileError] = useState('');
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFile = async (file: File) => {
    setFileError('');
    setExtractingPdf(true);
    try {
      const text = await extractTextFromResumeFile(file);
      onChangeResumeText(text, file.name);
    } catch (err) {
      setFileError(err instanceof Error ? err.message : 'Unable to parse file');
    } finally {
      setExtractingPdf(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void handleFile(file);
  };

  const handleLoadSample = () => {
    setFileError('');
    onChangeResumeText(SAMPLE_RESUME_TEXT, 'Sample_Aarav_Mehta_Resume.txt');
    onChangeTargetRole(SAMPLE_TARGET_ROLE);
    onChangeJobDescription(SAMPLE_JOB_DESCRIPTION);
  };

  const copyBullet = async (text: string, idx: number) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedIdx(idx);
      setTimeout(() => setCopiedIdx(null), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const canAnalyze =
    resumeText.trim().length >= 30 &&
    targetRole.trim().length >= 2 &&
    jobDescription.trim().length >= 20 &&
    !analyzing;

  return (
    <div className="space-y-6">
      {/* Input Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
              Step 1 · Resume & Role Analyzer
            </span>
            <h1 className="mt-1 text-xl font-bold tracking-tight text-slate-900">
              Benchmark your resume against your target role
            </h1>
          </div>

          <button
            type="button"
            onClick={handleLoadSample}
            className="inline-flex min-h-[40px] items-center justify-center gap-1.5 self-start rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100"
          >
            <Wand2 className="h-3.5 w-3.5" />
            Load Sample Resume & Role
          </button>
        </div>

        <div className="mt-5 grid gap-6 lg:grid-cols-12">
          {/* Left Column: Upload & Resume Text */}
          <div className="space-y-3 lg:col-span-6">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold uppercase tracking-wide text-slate-700">
                Resume (PDF Upload or Paste)
              </label>
              {resumeFileName && (
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                  <FileText className="h-3 w-3 text-indigo-600" />
                  <span className="max-w-[160px] truncate">{resumeFileName}</span>
                </span>
              )}
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`rounded-xl border-2 border-dashed p-4 text-center transition ${
                isDragging
                  ? 'border-indigo-500 bg-indigo-50/70'
                  : 'border-slate-200 bg-slate-50/70 hover:border-slate-300'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.txt,.md,application/pdf"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleFile(file);
                  e.target.value = '';
                }}
              />
              <div className="flex flex-col items-center gap-1.5 sm:flex-row sm:justify-center sm:gap-3">
                {extractingPdf ? (
                  <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
                ) : (
                  <Upload className="h-5 w-5 text-indigo-600" />
                )}
                <div className="text-xs text-slate-600">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="font-semibold text-indigo-600 hover:underline"
                  >
                    Upload PDF / TXT
                  </button>{' '}
                  or drag & drop here (extracted locally in your browser)
                </div>
              </div>
            </div>

            {fileError && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{fileError}</span>
              </div>
            )}

            <textarea
              rows={9}
              value={resumeText}
              onChange={(e) => onChangeResumeText(e.target.value, resumeFileName)}
              placeholder="Paste your resume text here (experience, projects, skills)..."
              className="w-full rounded-xl border border-slate-300 bg-white p-3.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
            <div className="flex justify-between text-[11px] text-slate-400">
              <span>Minimum 30 characters</span>
              <span className="font-mono-num">{resumeText.trim().length} chars</span>
            </div>
          </div>

          {/* Right Column: Target Role & JD */}
          <div className="flex flex-col space-y-3 lg:col-span-6">
            <div>
              <label
                htmlFor="target-role-input"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-700"
              >
                Target Job Role
              </label>
              <input
                id="target-role-input"
                type="text"
                value={targetRole}
                onChange={(e) => onChangeTargetRole(e.target.value)}
                placeholder="e.g., Senior Frontend Engineer (React & TypeScript)"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div className="flex flex-1 flex-col">
              <label
                htmlFor="job-desc-input"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-700"
              >
                Job Description
              </label>
              <textarea
                id="job-desc-input"
                rows={9}
                value={jobDescription}
                onChange={(e) => onChangeJobDescription(e.target.value)}
                placeholder="Paste the job requirements, responsibilities, and desired tech stack..."
                className="w-full flex-1 rounded-xl border border-slate-300 bg-white p-3.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div className="pt-1">
              <button
                type="button"
                disabled={!canAnalyze}
                onClick={onRunAnalysis}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {analyzing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Analyzing Resume & ATS Match...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    {analysis ? 'Re-Analyze Resume' : 'Analyze Resume Match'}
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Loading state banner when running analysis */}
      {analyzing && !analysis && (
        <section className="flex items-center gap-3 rounded-2xl border border-indigo-200 bg-indigo-50/70 p-5 text-sm font-medium text-indigo-800">
          <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
          <span>Running ATS keyword matching, weighted score calculation, and bullet rewrites...</span>
        </section>
      )}

      {/* AI Output Results */}
      {analysis && (
        <section className="space-y-6">
          {/* Score + Skill Match Card */}
          <div className="grid gap-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6 lg:grid-cols-12">
            <div className="flex flex-col items-center justify-center rounded-xl bg-slate-50 p-5 text-center lg:col-span-4">
              <ScoreRing
                score={analysis.atsScore}
                size={136}
                strokeWidth={11}
                label="ATS Match Score"
                sublabel={
                  analysis.atsScore >= 75
                    ? 'Strong Fit'
                    : analysis.atsScore >= 55
                      ? 'Moderate Fit'
                      : 'Needs Tailoring'
                }
              />
              <span className="mt-3 rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-medium text-slate-500">
                Engine:{' '}
                {analysis.source === 'demo'
                  ? 'Built-in Demo AI'
                  : analysis.source === 'rules-engine'
                    ? 'Backend Rules Engine'
                    : 'Gemini AI'}
              </span>
              {analysis.appliedRule && (
                <span
                  className={`mt-2 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    analysis.appliedRule.passed
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-amber-50 text-amber-700'
                  }`}
                >
                  Rule: {analysis.appliedRule.roleName} (Pass ≥ {analysis.appliedRule.passThreshold}%)
                </span>
              )}
            </div>

            <div className="flex flex-col justify-between space-y-5 lg:col-span-8">
              <div>
                <h2 className="text-base font-bold text-slate-900">Executive Fit Assessment</h2>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{analysis.summary}</p>

                {analysis.scoreBreakdown && (
                  <div className="mt-3 grid grid-cols-3 gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                    <div>
                      <span className="text-[11px] font-medium text-slate-500">Keyword Match</span>
                      <p className="font-mono-num text-sm font-bold text-slate-900">
                        {analysis.scoreBreakdown.keywordScore}%
                      </p>
                    </div>
                    <div>
                      <span className="text-[11px] font-medium text-slate-500">Impact Metrics</span>
                      <p className="font-mono-num text-sm font-bold text-slate-900">
                        {analysis.scoreBreakdown.metricsScore}%
                      </p>
                    </div>
                    <div>
                      <span className="text-[11px] font-medium text-slate-500">Role Alignment</span>
                      <p className="font-mono-num text-sm font-bold text-slate-900">
                        {analysis.scoreBreakdown.alignmentScore}%
                      </p>
                    </div>
                  </div>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/50 p-4">
                  <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-800">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    Matched Skills ({analysis.matchedSkills.length})
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {analysis.matchedSkills.map((skill) => (
                      <span
                        key={skill}
                        className="rounded-lg border border-emerald-200 bg-white px-2.5 py-1 text-xs font-medium text-emerald-800"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-amber-200/80 bg-amber-50/50 p-4">
                  <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-800">
                    <AlertTriangle className="h-4 w-4 text-amber-600" />
                    Missing Keywords ({analysis.missingKeywords.length})
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {analysis.missingKeywords.map((kw) => (
                      <span
                        key={kw}
                        className="rounded-lg border border-amber-200 bg-white px-2.5 py-1 text-xs font-medium text-amber-800"
                      >
                        {kw}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 3 Before-and-After Bullet Point Improvements */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
            <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  3 Before-and-After Resume Bullet Improvements
                </h2>
                <p className="text-xs text-slate-500">
                  Tailored to <span className="font-semibold text-slate-700">{targetRole}</span>{' '}
                  with stronger action verbs and role keywords.
                </p>
              </div>
            </div>

            <div className="space-y-4">
              {analysis.bulletImprovements.map((item, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 transition hover:border-slate-300"
                >
                  <div className="grid gap-3 md:grid-cols-2">
                    <div className="rounded-lg border border-slate-200 bg-white p-3.5">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        Before · Bullet #{idx + 1}
                      </span>
                      <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{item.before}</p>
                    </div>

                    <div className="rounded-lg border border-indigo-200 bg-indigo-50/50 p-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-700">
                          After · High-Impact Rewrite
                        </span>
                        <button
                          type="button"
                          onClick={() => copyBullet(item.after, idx)}
                          className="inline-flex items-center gap-1 rounded-md border border-indigo-200 bg-white px-2 py-1 text-[11px] font-semibold text-indigo-700 transition hover:bg-indigo-50"
                        >
                          {copiedIdx === idx ? (
                            <>
                              <Check className="h-3 w-3 text-emerald-600" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" />
                              Copy
                            </>
                          )}
                        </button>
                      </div>
                      <p className="mt-1.5 text-sm font-medium leading-relaxed text-slate-900">
                        {item.after}
                      </p>
                    </div>
                  </div>
                  <p className="mt-2.5 text-xs text-slate-500">
                    <strong className="text-slate-700">Why it works:</strong> {item.rationale}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-6 flex flex-col items-center justify-between gap-3 border-t border-slate-100 pt-5 sm:flex-row">
              <p className="text-xs text-slate-500">
                Next: Practice 5 tailored interview questions (3 technical + 2 project/scenario).
              </p>
              <button
                type="button"
                disabled={startingInterview}
                onClick={onProceedToInterview}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 disabled:opacity-60 sm:w-auto"
              >
                {startingInterview ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Generating 5 Tailored Questions...
                  </>
                ) : (
                  <>
                    Start 5-Question Mock Interview
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
