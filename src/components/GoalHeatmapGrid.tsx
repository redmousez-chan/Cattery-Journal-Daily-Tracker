import React from 'react';
import type { AppLanguage } from '../types/journal';
import { hexToRgba, type GoalHeatmapSummary } from '../utils/goalAppearance';
import {
  buildFamilyHeatmapCellBackground,
  formatFamilyHeatmapCellTooltip,
  type FamilyGoalHeatmapSummary,
} from '../utils/familyMemberColors';

export type GoalHeatmapGridProps =
  | {
      variant: 'personal';
      heatmap: GoalHeatmapSummary;
      accentHex: string;
      rangeDays: 14 | 28;
      language: AppLanguage;
      showFooter?: boolean;
      compact?: boolean;
    }
  | {
      variant: 'family';
      heatmap: FamilyGoalHeatmapSummary;
      unit: string;
      rangeDays: 14 | 28;
      language: AppLanguage;
      showFooter?: boolean;
      showMemberLegend?: boolean;
      compact?: boolean;
    };

/**
 * Single Source of Truth Heatmap Grid component (14 / 28 days) shared across:
 * - Goals Overview Grid (Personal, Family, and All tabs)
 * - Goal Detail Modal (Personal & Family)
 * - Reports & Insights Modal (Personal & Family)
 *
 * For Family Goals, paints each logged day using member color(s) — solid for 1 member,
 * crisp diagonal split gradient for 2+ members, with automatic dark-mode brightness lift,
 * detailed member tooltips, and a compact member-color legend below the grid.
 */
export const GoalHeatmapGrid: React.FC<GoalHeatmapGridProps> = (props) => {
  const { rangeDays, language, showFooter = true, compact = false } = props;
  const isEn = language === 'en';

  const gapClass = compact ? 'gap-1' : 'gap-1 sm:gap-1.5';
  const radiusClass = compact ? 'rounded-[4px] sm:rounded-[5px]' : 'rounded-[5px] sm:rounded-[6px]';

  return (
    <div className={compact ? 'space-y-2' : 'space-y-2.5'}>
      <div
        className={`grid ${gapClass}`}
        style={{ gridTemplateColumns: 'repeat(14, minmax(0, 1fr))' }}
        aria-label={
          isEn
            ? `Last ${rangeDays} days routine heatmap`
            : `ตารางความสม่ำเสมอย้อนหลัง ${rangeDays} วัน`
        }
      >
        {props.variant === 'personal'
          ? props.heatmap.days.map((cell) => {
              const isOutOfRange = cell.status === 'before_start' || cell.status === 'after_end';
              const cellLabel =
                cell.status === 'done'
                  ? isEn
                    ? `${cell.dateKey}: Completed (${cell.logged}/${cell.target})`
                    : `${cell.dateKey}: ทำสำเร็จ (${cell.logged}/${cell.target})`
                  : cell.status === 'partial'
                  ? isEn
                    ? `${cell.dateKey}: In progress (${cell.logged}/${cell.target})`
                    : `${cell.dateKey}: ทำไปบางส่วน (${cell.logged}/${cell.target})`
                  : cell.status === 'rest'
                  ? isEn
                    ? `${cell.dateKey}: Rest Day`
                    : `${cell.dateKey}: วันพักใจ`
                  : cell.status === 'before_start'
                  ? isEn
                    ? `${cell.dateKey}: Goal not started yet`
                    : `${cell.dateKey}: ยังไม่เริ่มเป้าหมาย`
                  : cell.status === 'after_end'
                  ? isEn
                    ? `${cell.dateKey}: Goal period ended`
                    : `${cell.dateKey}: หมดระยะเวลาแล้ว`
                  : isEn
                  ? `${cell.dateKey}: Not logged`
                  : `${cell.dateKey}: ยังไม่ทำ`;

              return (
                <div
                  key={cell.dateKey}
                  title={cellLabel}
                  aria-label={cellLabel}
                  className={`aspect-square ${radiusClass} flex items-center justify-center transition-transform ${
                    cell.status === 'rest'
                      ? 'bg-[#DFF2E6] dark:bg-[#1E3B2B]'
                      : cell.status === 'empty'
                      ? 'bg-black/[0.09] dark:bg-white/[0.13]'
                      : isOutOfRange
                      ? 'bg-stone-200/35 dark:bg-white/[0.03] border border-dashed border-black/[0.08] dark:border-white/[0.07] opacity-35'
                      : ''
                  } ${
                    cell.isToday
                      ? 'ring-1.5 ring-offset-1 ring-black/30 dark:ring-white/40 dark:ring-offset-[#17211C]'
                      : ''
                  }`}
                  style={
                    cell.status === 'done'
                      ? { backgroundColor: props.accentHex }
                      : cell.status === 'partial'
                      ? { backgroundColor: hexToRgba(props.accentHex, 0.42) }
                      : undefined
                  }
                >
                  {cell.status === 'rest' && (
                    <span
                      className="w-1.5 h-1.5 rounded-full bg-[#3A8F66] dark:bg-[#7AC49D]"
                      aria-hidden="true"
                    />
                  )}
                </div>
              );
            })
          : props.heatmap.days.map((cell) => {
              const isOutOfRange = cell.status === 'before_start' || cell.status === 'after_end';
              const hasMemberColor =
                (cell.status === 'done' || cell.status === 'partial') &&
                cell.contributors.length > 0;
              const lightBg = hasMemberColor
                ? buildFamilyHeatmapCellBackground(cell.contributors, {
                    isPartial: cell.status === 'partial',
                    isDark: false,
                  })
                : undefined;
              const darkBg = hasMemberColor
                ? buildFamilyHeatmapCellBackground(cell.contributors, {
                    isPartial: cell.status === 'partial',
                    isDark: true,
                  })
                : undefined;
              const cellLabel = formatFamilyHeatmapCellTooltip(cell, props.unit, isEn);

              return (
                <div
                  key={cell.dateKey}
                  title={cellLabel}
                  aria-label={cellLabel}
                  data-family-hm-cell={hasMemberColor ? 'true' : undefined}
                  className={`aspect-square ${radiusClass} flex items-center justify-center transition-transform ${
                    cell.status === 'rest'
                      ? 'bg-[#DFF2E6] dark:bg-[#1E3B2B]'
                      : cell.status === 'empty'
                      ? 'bg-black/[0.09] dark:bg-white/[0.13]'
                      : isOutOfRange
                      ? 'bg-stone-200/35 dark:bg-white/[0.03] border border-dashed border-black/[0.08] dark:border-white/[0.07] opacity-35'
                      : !hasMemberColor
                      ? 'bg-[#D27D2C] dark:bg-[#E89D54]'
                      : ''
                  } ${
                    cell.isToday
                      ? 'ring-1.5 ring-offset-1 ring-amber-600/50 dark:ring-amber-300/60 dark:ring-offset-[#17211C]'
                      : ''
                  }`}
                  style={
                    hasMemberColor && lightBg && darkBg
                      ? ({
                          '--hm-bg-light': lightBg,
                          '--hm-bg-dark': darkBg,
                        } as React.CSSProperties)
                      : undefined
                  }
                >
                  {cell.status === 'rest' && (
                    <span
                      className="w-1.5 h-1.5 rounded-full bg-[#3A8F66] dark:bg-[#7AC49D]"
                      aria-hidden="true"
                    />
                  )}
                </div>
              );
            })}
      </div>

      {/* Family Member Color Legend (shows who owns which color) */}
      {props.variant === 'family' &&
        props.showMemberLegend !== false &&
        props.heatmap.legendMembers.length > 0 && (
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 pt-0.5 text-[11px] text-[#5E6B63] dark:text-[#A5B4AB]">
            {props.heatmap.legendMembers.map((member) => (
              <span
                key={member.uid}
                className="inline-flex items-center gap-1 min-w-0 max-w-full"
              >
                <span
                  data-family-member-dot="true"
                  className="w-2.5 h-2.5 rounded-full shrink-0 ring-1 ring-black/10 dark:ring-white/15"
                  style={
                    {
                      '--member-dot-light': member.colorHex,
                      '--member-dot-dark': member.darkColorHex,
                    } as React.CSSProperties
                  }
                  aria-hidden="true"
                />
                <span className="truncate max-w-[110px] font-medium text-[#3D4B43] dark:text-[#CBD6CF]">
                  {member.name}
                </span>
              </span>
            ))}
          </div>
        )}

      {/* Subtle Timeline Footer Row */}
      {showFooter && (
        <div className="flex items-center justify-between gap-2 text-[10px] text-[#748279] dark:text-[#8E9D94]">
          <span>
            {isEn ? `${rangeDays} days ago` : `${rangeDays} วันก่อน`}
            {props.heatmap.restDays > 0 && (
              <span className="ml-1.5 text-[#3A8F66] dark:text-[#7AC49D]">
                · 🍃 {isEn ? `${props.heatmap.restDays} rest` : `พักใจ ${props.heatmap.restDays} วัน`}
              </span>
            )}
          </span>
          <span className="font-medium">{isEn ? 'Today →' : 'วันนี้ →'}</span>
        </div>
      )}
    </div>
  );
};
