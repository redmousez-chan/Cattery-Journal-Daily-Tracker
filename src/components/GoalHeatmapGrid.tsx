import React from 'react';
import type { AppLanguage } from '../types/journal';
import {
  hexToRgba,
  type GoalHeatmapSummary,
  type GoalWeeklyHeatmapSummary,
} from '../utils/goalAppearance';
import {
  buildFamilyHeatmapCellBackground,
  formatFamilyHeatmapCellTooltip,
  formatFamilyWeeklyHeatmapTooltip,
  type FamilyGoalHeatmapSummary,
  type FamilyGoalWeeklyHeatmapSummary,
} from '../utils/familyMemberColors';

const FAMILY_WEEKLY_ACCENT_HEX = '#D27D2C';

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
    }
  | {
      variant: 'personal-weekly';
      weeklyHeatmap: GoalWeeklyHeatmapSummary;
      accentHex: string;
      unit: string;
      rangeDays: 14 | 28;
      language: AppLanguage;
      showFooter?: boolean;
      compact?: boolean;
    }
  | {
      variant: 'family-weekly';
      weeklyHeatmap: FamilyGoalWeeklyHeatmapSummary;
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
 * - Daily / Monthly / Cumulative goals render the 14-column daily cell grid (14 or 28 cells).
 * - Weekly goals render full-width rounded weekly progress bars (2 bars for 14d, 4 bars for 28d)
 *   with aligned height (`min-h-[44px]`), out-of-range gray state, and Family member color dots.
 */
export const GoalHeatmapGrid: React.FC<GoalHeatmapGridProps> = (props) => {
  const { rangeDays, language, showFooter = true, compact = false } = props;
  const isEn = language === 'en';
  const locale = isEn ? 'en-US' : 'th-TH';

  const gapClass = compact ? 'gap-1' : 'gap-1 sm:gap-1.5';
  const radiusClass = compact ? 'rounded-[4px] sm:rounded-[5px]' : 'rounded-[5px] sm:rounded-[6px]';

  if (props.variant === 'personal-weekly' || props.variant === 'family-weekly') {
    const isFamilyWeekly = props.variant === 'family-weekly';
    const barAccentHex = isFamilyWeekly ? FAMILY_WEEKLY_ACCENT_HEX : props.accentHex;
    const weeksCount = props.weeklyHeatmap.weeks.length;
    const safeUnit = (props.unit || '').trim() || (isEn ? 'times' : 'ครั้ง');
    const restDays = props.weeklyHeatmap.restDays;

    return (
      <div className={compact ? 'space-y-2' : 'space-y-2.5'}>
        {/* 14d: 1 row x 2 wide bars (each = 7 days) | 28d: 2 rows x 2 wide bars (matches 14-col x 2-row daily grid) */}
        <div
          className={`w-full grid grid-cols-2 ${gapClass}`}
          aria-label={
            isEn
              ? `Last ${weeksCount} weeks progress heatmap`
              : `แถบความคืบหน้ารายสัปดาห์ย้อนหลัง ${weeksCount} สัปดาห์`
          }
        >
          {props.variant === 'personal-weekly'
            ? props.weeklyHeatmap.weeks.map((bar) => {
                const isOutOfRange =
                  bar.status === 'before_start' || bar.status === 'after_end';
                const isDone = bar.status === 'done';
                const isPartial = bar.status === 'partial';
                const labelText = isEn ? bar.labelEn : bar.labelTh;
                const countText = isOutOfRange
                  ? '—'
                  : isDone
                  ? `✓ ${bar.logged.toLocaleString(locale)}/${bar.target.toLocaleString(locale)}`
                  : `${bar.logged.toLocaleString(locale)}/${bar.target.toLocaleString(locale)}`;
                const rangeStr = `${bar.startDateKey} – ${bar.endDateKey}`;
                const tooltip =
                  bar.status === 'done'
                    ? isEn
                      ? `${labelText} (${rangeStr}): Completed (${bar.logged.toLocaleString(locale)}/${bar.target.toLocaleString(locale)} ${safeUnit})`
                      : `${labelText} (${rangeStr}): ทำครบเป้า (${bar.logged.toLocaleString(locale)}/${bar.target.toLocaleString(locale)} ${safeUnit})`
                    : bar.status === 'partial'
                    ? isEn
                      ? `${labelText} (${rangeStr}): In progress (${bar.logged.toLocaleString(locale)}/${bar.target.toLocaleString(locale)} ${safeUnit})`
                      : `${labelText} (${rangeStr}): ทำไปบางส่วน (${bar.logged.toLocaleString(locale)}/${bar.target.toLocaleString(locale)} ${safeUnit})`
                    : bar.status === 'before_start'
                    ? isEn
                      ? `${labelText} (${rangeStr}): Goal not started yet`
                      : `${labelText} (${rangeStr}): ยังไม่เริ่มเป้าหมาย`
                    : bar.status === 'after_end'
                    ? isEn
                      ? `${labelText} (${rangeStr}): Goal period ended`
                      : `${labelText} (${rangeStr}): หมดระยะเวลาแล้ว`
                    : isEn
                    ? `${labelText} (${rangeStr}): 0/${bar.target.toLocaleString(locale)} ${safeUnit}`
                    : `${labelText} (${rangeStr}): ยังไม่ทำ (0/${bar.target.toLocaleString(locale)} ${safeUnit})`;

                return (
                  <div
                    key={bar.weekKey}
                    title={tooltip}
                    aria-label={tooltip}
                    className={`relative h-6 sm:h-7 rounded-[6px] sm:rounded-[7px] px-2.5 flex items-center justify-between gap-1.5 overflow-hidden transition-all ${
                      isOutOfRange
                        ? 'bg-stone-200/35 dark:bg-white/[0.03] border border-dashed border-black/[0.08] dark:border-white/[0.07] opacity-45'
                        : isDone
                        ? 'shadow-2xs'
                        : 'bg-black/[0.07] dark:bg-white/[0.11]'
                    } ${
                      bar.isCurrentWeek
                        ? 'ring-1.5 ring-offset-1 ring-black/25 dark:ring-white/35 dark:ring-offset-[#17211C]'
                        : ''
                    }`}
                    style={isDone ? { backgroundColor: barAccentHex } : undefined}
                  >
                    {/* Rounded horizontal progress fill for in-progress weeks */}
                    {isPartial && (
                      <>
                        <div
                          className="absolute inset-y-0 left-0 rounded-[6px] sm:rounded-[7px] transition-all duration-300 pointer-events-none"
                          style={{
                            width: `${Math.max(10, bar.pct)}%`,
                            backgroundColor: hexToRgba(barAccentHex, 0.28),
                          }}
                          aria-hidden="true"
                        />
                        <div
                          className="absolute bottom-0 left-0 h-[2.5px] rounded-full transition-all duration-300 pointer-events-none"
                          style={{
                            width: `${Math.max(10, bar.pct)}%`,
                            backgroundColor: barAccentHex,
                          }}
                          aria-hidden="true"
                        />
                      </>
                    )}

                    <span
                      data-senior-keep-size="true"
                      className={`relative z-10 text-[11px] font-medium leading-none truncate ${
                        isDone
                          ? 'text-white/90'
                          : isOutOfRange
                          ? 'text-[#7A877F] dark:text-[#7E8D84]'
                          : 'text-[#4B5850] dark:text-[#A9B7AF]'
                      }`}
                    >
                      {labelText}
                    </span>

                    <span
                      data-senior-keep-size="true"
                      className={`relative z-10 font-mono-num text-[11px] font-bold leading-none whitespace-nowrap shrink-0 ${
                        isDone
                          ? 'text-white'
                          : isOutOfRange
                          ? 'text-[#7A877F] dark:text-[#7E8D84]'
                          : isPartial
                          ? 'text-[#1A2620] dark:text-[#EDF2EE]'
                          : 'text-[#6D7A72] dark:text-[#8E9D94]'
                      }`}
                    >
                      {countText}
                    </span>
                  </div>
                );
              })
            : props.weeklyHeatmap.weeks.map((bar) => {
                const isOutOfRange =
                  bar.status === 'before_start' || bar.status === 'after_end';
                const isDone = bar.status === 'done';
                const isPartial = bar.status === 'partial';
                const labelText = isEn ? bar.labelEn : bar.labelTh;
                const countText = isOutOfRange
                  ? '—'
                  : isDone
                  ? `✓ ${bar.logged.toLocaleString(locale)}/${bar.target.toLocaleString(locale)}`
                  : `${bar.logged.toLocaleString(locale)}/${bar.target.toLocaleString(locale)}`;
                const tooltip = formatFamilyWeeklyHeatmapTooltip(bar, safeUnit, isEn);

                return (
                  <div
                    key={bar.weekKey}
                    title={tooltip}
                    aria-label={tooltip}
                    className={`relative h-6 sm:h-7 rounded-[6px] sm:rounded-[7px] px-2.5 flex items-center justify-between gap-1.5 overflow-hidden transition-all ${
                      isOutOfRange
                        ? 'bg-stone-200/35 dark:bg-white/[0.03] border border-dashed border-black/[0.08] dark:border-white/[0.07] opacity-45'
                        : isDone
                        ? 'shadow-2xs'
                        : 'bg-black/[0.07] dark:bg-white/[0.11]'
                    } ${
                      bar.isCurrentWeek
                        ? 'ring-1.5 ring-offset-1 ring-amber-600/50 dark:ring-amber-300/60 dark:ring-offset-[#17211C]'
                        : ''
                    }`}
                    style={isDone ? { backgroundColor: barAccentHex } : undefined}
                  >
                    {/* Rounded horizontal progress fill for in-progress family weeks */}
                    {isPartial && (
                      <>
                        <div
                          className="absolute inset-y-0 left-0 rounded-[6px] sm:rounded-[7px] transition-all duration-300 pointer-events-none"
                          style={{
                            width: `${Math.max(10, bar.pct)}%`,
                            backgroundColor: hexToRgba(barAccentHex, 0.28),
                          }}
                          aria-hidden="true"
                        />
                        <div
                          className="absolute bottom-0 left-0 h-[2.5px] rounded-full transition-all duration-300 pointer-events-none"
                          style={{
                            width: `${Math.max(10, bar.pct)}%`,
                            backgroundColor: barAccentHex,
                          }}
                          aria-hidden="true"
                        />
                      </>
                    )}

                    <span
                      data-senior-keep-size="true"
                      className={`relative z-10 text-[11px] font-medium leading-none truncate ${
                        isDone
                          ? 'text-white/90'
                          : isOutOfRange
                          ? 'text-[#7A877F] dark:text-[#7E8D84]'
                          : 'text-[#4B5850] dark:text-[#A9B7AF]'
                      }`}
                    >
                      {labelText}
                    </span>

                    <span className="relative z-10 inline-flex items-center gap-1.5 shrink-0">
                      {bar.contributors.length > 0 && !isOutOfRange && (
                        <span className="inline-flex items-center -space-x-0.5 shrink-0">
                          {bar.contributors.slice(0, 4).map((member) => (
                            <span
                              key={member.uid}
                              data-family-member-dot="true"
                              title={`${member.name}: ${member.amount.toLocaleString(locale)} ${safeUnit}`}
                              className={`w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full shrink-0 ${
                                isDone
                                  ? 'ring-1 ring-white/90'
                                  : 'ring-1 ring-white dark:ring-[#17211C]'
                              }`}
                              style={
                                {
                                  '--member-dot-light': member.colorHex,
                                  '--member-dot-dark': member.darkColorHex,
                                } as React.CSSProperties
                              }
                              aria-hidden="true"
                            />
                          ))}
                        </span>
                      )}

                      <span
                        data-senior-keep-size="true"
                        className={`font-mono-num text-[11px] font-bold leading-none whitespace-nowrap ${
                          isDone
                            ? 'text-white'
                            : isOutOfRange
                            ? 'text-[#7A877F] dark:text-[#7E8D84]'
                            : isPartial
                            ? 'text-[#1A2620] dark:text-[#EDF2EE]'
                            : 'text-[#6D7A72] dark:text-[#8E9D94]'
                        }`}
                      >
                        {countText}
                      </span>
                    </span>
                  </div>
                );
              })}
        </div>

        {/* Family Member Color Legend */}
        {props.variant === 'family-weekly' &&
          props.showMemberLegend !== false &&
          props.weeklyHeatmap.legendMembers.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 pt-0.5 text-[11px] text-[#5E6B63] dark:text-[#A5B4AB]">
              {props.weeklyHeatmap.legendMembers.map((member) => (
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

        {/* Timeline Footer Row — aligned edge-to-edge with Daily Heatmap Cards */}
        {showFooter && (
          <div className="flex items-center justify-between gap-2 text-[10px] text-[#748279] dark:text-[#8E9D94]">
            <span>
              {isEn ? `${rangeDays} days ago` : `${rangeDays} วันก่อน`}
              {restDays > 0 && (
                <span className="ml-1.5 text-[#3A8F66] dark:text-[#7AC49D]">
                  · 🍃 {isEn ? `${restDays} rest` : `พักใจ ${restDays} วัน`}
                </span>
              )}
            </span>
            <span className="font-medium">{isEn ? 'Today →' : 'วันนี้ →'}</span>
          </div>
        )}
      </div>
    );
  }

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
