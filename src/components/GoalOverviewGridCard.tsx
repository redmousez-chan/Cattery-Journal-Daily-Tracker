import React, { useMemo } from 'react';
import { Check } from 'lucide-react';
import { DIMENSION_MAP } from '../data/dimensions';
import type { AppLanguage, DailyTrackerLog, Goal } from '../types/journal';
import {
  buildGoalColorVars,
  buildGoalHeatmapDays,
  hexToRgba,
  resolveGoalAccentColor,
  resolveGoalIcon,
} from '../utils/goalAppearance';
import {
  getGoalPeriodStatus,
  getGoalTodayDisplayProgress,
  getSmartGoalStep,
  isDailySingleCheckDoneToday,
} from '../utils/goalPeriod';

interface GoalOverviewGridCardProps {
  goal: Goal;
  dailyLogs: Record<string, DailyTrackerLog>;
  todayKey: string;
  rangeDays: 14 | 28;
  language: AppLanguage;
  isSnoozed?: boolean;
  onSelectGoal: (goal: Goal) => void;
  onQuickLog: (goal: Goal, amount: number) => void;
}

export const GoalOverviewGridCard: React.FC<GoalOverviewGridCardProps> = ({
  goal,
  dailyLogs,
  todayKey,
  rangeDays,
  language,
  isSnoozed = false,
  onSelectGoal,
  onQuickLog,
}) => {
  const isEn = language === 'en';
  const numLocale = isEn ? 'en-US' : 'th-TH';

  const accentHex = resolveGoalAccentColor(goal);
  const icon = resolveGoalIcon(goal);
  const dimMeta = DIMENSION_MAP[goal.dimension];
  const colorVars = useMemo(() => buildGoalColorVars(accentHex), [accentHex]);

  const heatmap = useMemo(
    () => buildGoalHeatmapDays(goal, dailyLogs, todayKey, rangeDays),
    [goal, dailyLogs, todayKey, rangeDays]
  );

  const periodStatus = useMemo(
    () => getGoalPeriodStatus(goal, dailyLogs, todayKey),
    [goal, dailyLogs, todayKey]
  );
  const todayDisplay = useMemo(
    () => getGoalTodayDisplayProgress(goal, dailyLogs, todayKey),
    [goal, dailyLogs, todayKey]
  );
  const isLockedDoneToday = isDailySingleCheckDoneToday(goal, dailyLogs, todayKey);
  const quickStep = getSmartGoalStep(goal.unit, Math.max(1, todayDisplay.target));
  const isSimpleCheck = !periodStatus.isComplete && todayDisplay.target <= 1 && quickStep === 1;
  const quickBtnLabel = `+${quickStep.toLocaleString(numLocale)}`;

  const handleQuickTap = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isLockedDoneToday) return;
    const step = periodStatus.isComplete && quickStep <= 1 ? 1 : Math.max(1, quickStep);
    onQuickLog(goal, step);
  };

  return (
    <div
      role="button"
      tabIndex={0}
      data-goal-pastel-card="true"
      onClick={() => onSelectGoal(goal)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelectGoal(goal);
        }
      }}
      style={colorVars as React.CSSProperties}
      className={`rounded-2xl p-3.5 sm:p-4 border transition-all duration-200 cursor-pointer select-none text-left space-y-3 hover:shadow-sm active:scale-[0.995] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F6B4F] ${
        isSnoozed
          ? 'bg-[#F8F6F1] dark:bg-white/[0.03] border-dashed border-black/15 dark:border-white/15 opacity-80'
          : 'bg-white dark:bg-[#17211C] border-black/8 dark:border-white/10 shadow-2xs'
      }`}
    >
      {/* Top Row: Icon + Full-width Title + 1-Tap Check-in */}
      <div className="space-y-2">
        <div data-no-elderly-wrap="true" className="flex items-start justify-between gap-2.5 min-w-0">
          <div className="flex items-start gap-2.5 min-w-0 flex-1">
            <span
              className="w-9 h-9 rounded-xl flex items-center justify-center text-base shrink-0 border mt-0.5"
              style={{
                backgroundColor: hexToRgba(accentHex, 0.14),
                borderColor: hexToRgba(accentHex, 0.3),
              }}
              aria-hidden="true"
            >
              {icon}
            </span>
            <div className="min-w-0 flex-1 pt-0.5">
              <div className="text-sm font-bold text-[#1A2620] dark:text-[#EDF2EE] leading-snug line-clamp-2 break-words">
                {goal.title}
              </div>
            </div>
          </div>

          <button
            type="button"
            data-elderly-compact="true"
            data-senior-keep-size="true"
            disabled={isLockedDoneToday}
            onClick={handleQuickTap}
            aria-label={
              isLockedDoneToday
                ? isEn
                  ? `Completed today: ${goal.title}`
                  : `บันทึกวันนี้แล้ว: ${goal.title}`
                : isEn
                ? `Log ${quickBtnLabel} for ${goal.title}`
                : `บันทึก ${quickBtnLabel} สำหรับ ${goal.title}`
            }
            className={`${
              isLockedDoneToday || periodStatus.isComplete || isSimpleCheck
                ? 'w-9 h-9'
                : 'min-w-[44px] h-9 px-2 w-auto whitespace-nowrap'
            } rounded-full flex items-center justify-center shrink-0 transition-transform active:scale-95 ${
              isLockedDoneToday ? 'cursor-default' : 'cursor-pointer'
            } ${
              isLockedDoneToday || periodStatus.isComplete ? '' : 'goal-accent-outline-btn'
            }`}
            style={
              isLockedDoneToday || periodStatus.isComplete
                ? {
                    backgroundColor: accentHex,
                    color: '#FFFFFF',
                  }
                : undefined
            }
          >
            {isLockedDoneToday || periodStatus.isComplete ? (
              <Check className="w-4 h-4 stroke-[2.5]" />
            ) : isSimpleCheck ? (
              <Check className="w-4 h-4 opacity-60" />
            ) : (
              <span
                data-senior-keep-size="true"
                className="font-mono-num text-[11px] font-bold leading-none whitespace-nowrap"
              >
                {quickBtnLabel}
              </span>
            )}
          </button>
        </div>

        {/* Category + Today Progress + X/14 วัน Summary Badge Row (zero truncation) */}
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
          <div className="flex items-center gap-1.5 text-xs text-[#5E6B63] dark:text-[#98A69D] leading-snug min-w-0">
            <span className="font-medium whitespace-nowrap shrink-0">
              {isEn ? dimMeta.shortEn : dimMeta.shortTh}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num whitespace-nowrap">
              {todayDisplay.logged.toLocaleString(numLocale)}/
              {todayDisplay.target.toLocaleString(numLocale)} {goal.unit}
            </span>
          </div>

          <span
            className="goal-accent-chip px-2 py-0.5 rounded-lg text-[11px] font-mono-num font-bold whitespace-nowrap shrink-0"
            title={
              heatmap.activeDays < heatmap.totalDays
                ? isEn
                  ? `${heatmap.doneDays} completed out of ${heatmap.activeDays} active days (within last ${heatmap.totalDays} days)`
                  : `ทำสำเร็จ ${heatmap.doneDays} จาก ${heatmap.activeDays} วันในช่วงเป้าหมาย (มุมมอง ${heatmap.totalDays} วันล่าสุด)`
                : isEn
                ? `${heatmap.doneDays} completed days out of last ${heatmap.activeDays} days`
                : `ทำสำเร็จ ${heatmap.doneDays} จาก ${heatmap.activeDays} วันล่าสุด`
            }
          >
            {heatmap.doneDays}/{heatmap.activeDays} {isEn ? 'd' : 'วัน'}
          </span>
        </div>
      </div>

      {/* Heatmap Grid (14 cols x 1 row for 14d, 14 cols x 2 rows for 28d; left -> right chronological) */}
      <div
        className="grid gap-1 sm:gap-1.5"
        style={{ gridTemplateColumns: 'repeat(14, minmax(0, 1fr))' }}
        aria-label={
          isEn
            ? `Last ${rangeDays} days routine heatmap`
            : `ตารางความสม่ำเสมอย้อนหลัง ${rangeDays} วัน`
        }
      >
        {heatmap.days.map((cell) => {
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
              className={`aspect-square rounded-[5px] sm:rounded-[6px] flex items-center justify-center transition-transform ${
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
                  ? { backgroundColor: accentHex }
                  : cell.status === 'partial'
                  ? { backgroundColor: hexToRgba(accentHex, 0.42) }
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

      {/* Subtle Footer Row */}
      <div className="flex items-center justify-between gap-2 text-[10px] text-[#748279] dark:text-[#8E9D94]">
        <span>
          {isEn ? `${rangeDays} days ago` : `${rangeDays} วันก่อน`}
          {heatmap.restDays > 0 && (
            <span className="ml-1.5 text-[#3A8F66] dark:text-[#7AC49D]">
              · 🍃 {isEn ? `${heatmap.restDays} rest` : `พักใจ ${heatmap.restDays} วัน`}
            </span>
          )}
        </span>
        <span className="font-medium">
          {isEn ? 'Today →' : 'วันนี้ →'}
        </span>
      </div>
    </div>
  );
};
