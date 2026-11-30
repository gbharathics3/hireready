import React from 'react';
import { Check } from 'lucide-react';
import type { WorkflowStep } from '../types/hireready';

interface StepProgressProps {
  currentStep: WorkflowStep;
  maxCompletedStep: number;
  onSelectStep: (step: WorkflowStep) => void;
}

const WORKFLOW_STEPS: Array<{ step: WorkflowStep; label: string; shortLabel: string }> = [
  { step: 1, label: 'Resume & Role Analyzer', shortLabel: 'Analyzer' },
  { step: 2, label: '5-Question Mock Interview', shortLabel: 'Interview' },
  { step: 3, label: 'Readiness Scorecard', shortLabel: 'Scorecard' },
];

export const StepProgress: React.FC<StepProgressProps> = ({
  currentStep,
  maxCompletedStep,
  onSelectStep,
}) => {
  return (
    <div className="mb-6 rounded-2xl border border-slate-200 bg-white p-3 shadow-xs sm:p-4">
      <ol className="grid grid-cols-3 gap-2 sm:gap-4">
        {WORKFLOW_STEPS.map((item) => {
          const isCurrent = currentStep === item.step;
          const isCompleted = maxCompletedStep >= item.step && !isCurrent;
          const isClickable = item.step <= maxCompletedStep + 1 && item.step <= currentStep + 1;
          const canJump = item.step === 1 || item.step <= maxCompletedStep + 1;

          return (
            <li key={item.step}>
              <button
                type="button"
                disabled={!canJump || !isClickable}
                onClick={() => canJump && onSelectStep(item.step)}
                className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition sm:px-3.5 sm:py-2.5 ${
                  isCurrent
                    ? 'bg-indigo-50 ring-1 ring-indigo-200'
                    : isCompleted
                      ? 'bg-emerald-50/60 hover:bg-emerald-50'
                      : 'opacity-65'
                } ${canJump && isClickable ? 'cursor-pointer' : 'cursor-default'}`}
              >
                <span
                  className={`font-mono-num flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${
                    isCurrent
                      ? 'bg-indigo-600 text-white'
                      : isCompleted
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {isCompleted ? <Check className="h-4 w-4" /> : item.step}
                </span>
                <div className="min-w-0">
                  <span className="hidden truncate text-xs font-semibold text-slate-900 sm:block">
                    {item.label}
                  </span>
                  <span className="block truncate text-xs font-semibold text-slate-900 sm:hidden">
                    {item.shortLabel}
                  </span>
                  <span className="hidden text-[11px] text-slate-500 md:block">
                    {isCurrent ? 'Active step' : isCompleted ? 'Completed' : 'Upcoming'}
                  </span>
                </div>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
};
