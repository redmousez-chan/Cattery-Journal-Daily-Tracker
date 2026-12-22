import React from 'react';
import type { FamilyRoom, FamilySharedGoal } from '../types/journal';
import { buildFamilyGoalStackedProgress } from '../utils/familyMemberColors';

interface FamilyStackedProgressBarProps {
  goal: FamilySharedGoal;
  familyRoom?: FamilyRoom | null;
  isEn?: boolean;
  /** Tailwind height class for the progress bar track (default: 'h-2') */
  heightClass?: string;
  /** Optional periodic slice overrides (e.g., today/this week in Dashboard mode) */
  periodKey?: string;
  periodLogged?: number;
  periodTarget?: number;
  /** Show compact inline colored-dot member legend underneath the bar */
  showLegend?: boolean;
  /** Show numeric contribution amount next to each member name in legend */
  showLegendAmounts?: boolean;
  className?: string;
}

export const FamilyStackedProgressBar: React.FC<FamilyStackedProgressBarProps> = ({
  goal,
  familyRoom = null,
  isEn = false,
  heightClass = 'h-2',
  periodKey,
  periodLogged,
  periodTarget,
  showLegend = false,
  showLegendAmounts = true,
  className = '',
}) => {
  const numLocale = isEn ? 'en-US' : 'th-TH';
  const { segments } = buildFamilyGoalStackedProgress(goal, familyRoom, {
    isEn,
    periodKey,
    periodLogged,
    periodTarget,
  });

  return (
    <div className={`space-y-1.5 min-w-0 ${className}`}>
      <div
        className={`w-full ${heightClass} rounded-full bg-black/8 dark:bg-white/10 overflow-hidden flex`}
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(
          segments.reduce((acc, s) => acc + s.barWidthPct, 0)
        )}
      >
        {segments.map((seg, idx) => (
          <div
            key={seg.uid}
            title={`${seg.name}: ${seg.amount.toLocaleString(numLocale)} ${goal.unit} (${seg.sharePct}%)`}
            style={{
              width: `${seg.barWidthPct}%`,
              backgroundColor: seg.colorHex,
            }}
            className={`h-full transition-all duration-300 ${
              idx > 0 ? 'border-l border-white/55 dark:border-[#17211C]/70' : ''
            }`}
          />
        ))}
      </div>

      {showLegend && segments.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          {segments.map((seg) => (
            <span
              key={seg.uid}
              className="inline-flex items-center gap-1 text-[11px] leading-snug text-[#4B5A52] dark:text-[#BAC7BF] min-w-0"
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: seg.colorHex }}
                aria-hidden="true"
              />
              <span className="font-medium text-[#1A2620] dark:text-[#EDF2EE] truncate max-w-[110px]">
                {seg.name}
              </span>
              {showLegendAmounts && (
                <span className="font-mono-num text-[#5E6B63] dark:text-[#98A69D] whitespace-nowrap">
                  {seg.amount.toLocaleString(numLocale)}
                  {goal.unit ? ` ${goal.unit}` : ''}
                </span>
              )}
            </span>
          ))}
        </div>
      )}
    </div>
  );
};
