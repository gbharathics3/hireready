import React from 'react';

interface ScoreRingProps {
  score: number;
  size?: number;
  strokeWidth?: number;
  label?: string;
  sublabel?: string;
}

export const ScoreRing: React.FC<ScoreRingProps> = ({
  score,
  size = 128,
  strokeWidth = 10,
  label,
  sublabel,
}) => {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  const tone =
    clamped >= 75
      ? {
          stroke: 'stroke-emerald-600',
          track: 'stroke-emerald-100',
          text: 'text-emerald-700',
        }
      : clamped >= 55
        ? {
            stroke: 'stroke-amber-500',
            track: 'stroke-amber-100',
            text: 'text-amber-700',
          }
        : {
            stroke: 'stroke-rose-500',
            track: 'stroke-rose-100',
            text: 'text-rose-700',
          };

  return (
    <div className="inline-flex flex-col items-center">
      <div
        className="relative inline-flex items-center justify-center"
        style={{ width: size, height: size }}
        role="img"
        aria-label={`${label || 'Score'}: ${clamped} percent`}
      >
        <svg className="-rotate-90" width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          <circle
            className={tone.track}
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="transparent"
            strokeWidth={strokeWidth}
          />
          <circle
            className={`${tone.stroke} transition-all duration-700 ease-out`}
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="transparent"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className={`font-mono-num text-2xl font-bold tracking-tight ${tone.text}`}>
            {clamped}%
          </span>
          {sublabel && <span className="text-[11px] font-medium text-slate-500">{sublabel}</span>}
        </div>
      </div>
      {label && <span className="mt-2 text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</span>}
    </div>
  );
};
