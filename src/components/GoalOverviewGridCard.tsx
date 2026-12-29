import React, { useMemo } from 'react';
import { Check } from 'lucide-react';
import { DIMENSION_MAP } from '../data/dimensions';
import type {
  AppLanguage,
  DailyTrackerLog,
  FamilyRoom,
  FamilySharedGoal,
  Goal,
} from '../types/journal';
import {
  buildGoalColorVars,
  buildGoalHeatmapDays,
  buildPersonalGoalWeeklyHeatmap,
  hexToRgba,
  resolveGoalAccentColor,
  resolveGoalIcon,
} from '../utils/goalAppearance';
import {
  formatFamilyGoalProgressLabel,
  formatPersonalGoalProgressLabel,
  getFamilyGoalPeriodStatus,
  getGoalDisplayUnit,
  getGoalPeriodStatus,
  getGoalQuickActionDisplay,
  getGoalTodayDisplayProgress,
  getSmartGoalStep,
  isDailySingleCheckDoneToday,
  resolveGoalTrackingMode,
} from '../utils/goalPeriod';
import {
  buildFamilyGoalHeatmapDays,
  buildFamilyGoalWeeklyHeatmap,
} from '../utils/familyMemberColors';
import { GoalHeatmapGrid } from './GoalHeatmapGrid';

export interface PersonalGoalOverviewGridCardProps {
  variant?: 'personal';
  goal: Goal;
  dailyLogs: Record<string, DailyTrackerLog>;
  todayKey: string;
  rangeDays: 14 | 28;
  language: AppLanguage;
  isSnoozed?: boolean;
  onSelectGoal: (goal: Goal) => void;
  onQuickLog: (goal: Goal, amount: number) => void;
}

export interface FamilyGoalOverviewGridCardProps {
  variant: 'family';
  familyGoal: FamilySharedGoal;
  familyRoom: FamilyRoom;
  dailyLogs?: Record<string, DailyTrackerLog>;
  todayKey: string;
  rangeDays: 14 | 28;
  language: AppLanguage;
  isSnoozed?: boolean;
  isDoneOverride?: boolean;
  onSelectFamilyGoal: (goal: FamilySharedGoal) => void;
  onQuickLogFamily?: (goal: FamilySharedGoal, delta: number) => void;
}

export type GoalOverviewGridCardProps =
  | PersonalGoalOverviewGridCardProps
  | FamilyGoalOverviewGridCardProps;

const FAMILY_ACCENT_HEX = '#D27D2C';

export const GoalOverviewGridCard: React.FC<GoalOverviewGridCardProps> = (props) => {
  const { todayKey, rangeDays, language, isSnoozed = false } = props;
  const isEn = language === 'en';
  const isFamily = props.variant === 'family';

  const accentHex = isFamily
    ? FAMILY_ACCENT_HEX
    : resolveGoalAccentColor(props.goal);
  const icon = isFamily ? '🏠' : resolveGoalIcon(props.goal);
  const dimMeta = DIMENSION_MAP[isFamily ? props.familyGoal.dimension : props.goal.dimension];
  const colorVars = useMemo(() => buildGoalColorVars(accentHex), [accentHex]);

  const isWeeklyPersonal =
    !isFamily &&
    resolveGoalTrackingMode(props.goal) === 'periodic' &&
    (props.goal.frequency === 'weekly_once' || props.goal.frequency === 'custom_weekly');

  const isWeeklyFamily =
    isFamily &&
    props.familyGoal.trackingMode === 'periodic' &&
    props.familyGoal.frequency === 'weekly';

  const personalHeatmap = useMemo(
    () =>
      !isFamily && !isWeeklyPersonal
        ? buildGoalHeatmapDays(props.goal, props.dailyLogs, todayKey, rangeDays)
        : null,
    [
      isFamily,
      isWeeklyPersonal,
      isFamily ? null : props.goal,
      isFamily ? null : props.dailyLogs,
      todayKey,
      rangeDays,
    ]
  );

  const personalWeeklyHeatmap = useMemo(
    () =>
      !isFamily && isWeeklyPersonal
        ? buildPersonalGoalWeeklyHeatmap(props.goal, props.dailyLogs, todayKey, rangeDays)
        : null,
    [
      isFamily,
      isWeeklyPersonal,
      isFamily ? null : props.goal,
      isFamily ? null : props.dailyLogs,
      todayKey,
      rangeDays,
    ]
  );

  const familyHeatmap = useMemo(
    () =>
      isFamily && !isWeeklyFamily
        ? buildFamilyGoalHeatmapDays(
            props.familyGoal,
            props.familyRoom,
            todayKey,
            rangeDays,
            { isEn, dailyLogs: props.dailyLogs }
          )
        : null,
    [
      isFamily,
      isWeeklyFamily,
      isFamily ? props.familyGoal : null,
      isFamily ? props.familyRoom : null,
      isFamily ? props.dailyLogs : null,
      todayKey,
      rangeDays,
      isEn,
    ]
  );

  const familyWeeklyHeatmap = useMemo(
    () =>
      isFamily && isWeeklyFamily
        ? buildFamilyGoalWeeklyHeatmap(
            props.familyGoal,
            props.familyRoom,
            todayKey,
            rangeDays,
            { isEn, dailyLogs: props.dailyLogs }
          )
        : null,
    [
      isFamily,
      isWeeklyFamily,
      isFamily ? props.familyGoal : null,
      isFamily ? props.familyRoom : null,
      isFamily ? props.dailyLogs : null,
      todayKey,
      rangeDays,
      isEn,
    ]
  );

  if (isFamily && (familyHeatmap || familyWeeklyHeatmap)) {
    const fg = props.familyGoal;
    const famStatus = getFamilyGoalPeriodStatus(fg, todayKey);
    const isDone = Boolean(famStatus.isComplete || props.isDoneOverride);
    const isCumulative = famStatus.trackingMode === 'cumulative';
    const effectiveTarget = isCumulative
      ? Math.max(
          1,
          fg.dailyStepHint && fg.dailyStepHint > 0
            ? fg.dailyStepHint
            : Math.round(Math.max(1, Number(fg.targetTotal) || 1) / 30)
        )
      : famStatus.periodTarget;
    const quickStep =
      fg.dailyStepHint && fg.dailyStepHint > 0
        ? fg.dailyStepHint
        : getSmartGoalStep(fg.unit, effectiveTarget);
    const unitLabel = getGoalDisplayUnit(fg);
    const quickAction = getGoalQuickActionDisplay(
      {
        target: effectiveTarget,
        step: quickStep,
        isDone,
        unit: unitLabel,
        goalTitle: fg.title,
      },
      isEn
    );
    const progressReadout = formatFamilyGoalProgressLabel(fg, todayKey, isEn);
    const isSimpleCheck = !isDone && quickAction.isSingleCheckTarget;

    const handleFamilyQuickTap = (e: React.MouseEvent) => {
      e.stopPropagation();
      props.onQuickLogFamily?.(fg, Math.max(1, quickStep));
    };

    return (
      <div
        role="button"
        tabIndex={0}
        data-goal-pastel-card="true"
        onClick={() => props.onSelectFamilyGoal(fg)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            props.onSelectFamilyGoal(fg);
          }
        }}
        style={colorVars as React.CSSProperties}
        className={`rounded-2xl p-3.5 sm:p-4 border transition-all duration-200 cursor-pointer select-none text-left flex flex-col justify-between gap-3 hover:shadow-sm active:scale-[0.995] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D27D2C] ${
          isSnoozed
            ? 'bg-[#FAF6EE] dark:bg-white/[0.03] border-dashed border-amber-500/30 dark:border-amber-400/20 opacity-80'
            : 'bg-white dark:bg-[#17211C] border-amber-500/28 dark:border-amber-400/20 shadow-2xs'
        }`}
      >
        {/* Top Row: Family Icon + Title + Family Badge + 1-Tap Action */}
        <div className="space-y-2">
          <div data-no-elderly-wrap="true" className="flex items-start justify-between gap-2.5 min-w-0">
            <div className="flex items-start gap-2.5 min-w-0 flex-1">
              <span
                className="w-9 h-9 rounded-xl flex items-center justify-center text-base shrink-0 border mt-0.5"
                style={{
                  backgroundColor: hexToRgba(FAMILY_ACCENT_HEX, 0.14),
                  borderColor: hexToRgba(FAMILY_ACCENT_HEX, 0.34),
                }}
                aria-hidden="true"
              >
                {icon}
              </span>
              <div className="min-w-0 flex-1 pt-0.5 space-y-0.5">
                <div className="text-sm font-bold text-[#1A2620] dark:text-[#EDF2EE] leading-snug line-clamp-2 break-words">
                  {fg.title}
                </div>
              </div>
            </div>

            {props.onQuickLogFamily && (
              <button
                type="button"
                data-elderly-compact="true"
                data-senior-keep-size="true"
                onClick={handleFamilyQuickTap}
                aria-label={quickAction.ariaActionLabel}
                title={quickAction.wideButtonLabel}
                className={`${
                  quickAction.showCheckIcon
                    ? 'w-9 h-9'
                    : 'min-w-[44px] h-9 px-2 w-auto whitespace-nowrap'
                } rounded-full flex items-center justify-center shrink-0 transition-transform active:scale-95 cursor-pointer ${
                  isDone ? '' : 'goal-accent-outline-btn'
                }`}
                style={
                  isDone
                    ? {
                        backgroundColor: '#2F6B4F',
                        color: '#FFFFFF',
                      }
                    : undefined
                }
              >
                {isDone ? (
                  <Check className="w-4 h-4 stroke-[2.5]" />
                ) : isSimpleCheck ? (
                  <Check className="w-4 h-4 opacity-70 stroke-[2.5]" />
                ) : (
                  <span
                    data-senior-keep-size="true"
                    className="font-mono-num text-[11px] font-bold leading-none whitespace-nowrap"
                  >
                    {quickAction.stepLabel}
                  </span>
                )}
              </button>
            )}
          </div>

          {/* Family Tag + Category + Period Progress + X/14 วัน Badge */}
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-[#5E6B63] dark:text-[#98A69D] leading-snug min-w-0">
              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-amber-500/15 text-[#9C5410] dark:text-[#F2C078] shrink-0 whitespace-nowrap">
                <span>🏠</span>
                <span>{isEn ? 'Family' : 'ครอบครัว'}</span>
              </span>
              <span className="font-medium whitespace-nowrap shrink-0">
                {isEn ? dimMeta.shortEn : dimMeta.shortTh}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num break-words">{progressReadout}</span>
            </div>

            {familyWeeklyHeatmap ? (
              <span
                className="goal-accent-chip px-2 py-0.5 rounded-lg text-[11px] font-mono-num font-bold whitespace-nowrap shrink-0"
                title={
                  familyWeeklyHeatmap.activeWeeks < familyWeeklyHeatmap.totalWeeks
                    ? isEn
                      ? `${familyWeeklyHeatmap.doneWeeks} completed out of ${familyWeeklyHeatmap.activeWeeks} active weeks (last ${familyWeeklyHeatmap.totalWeeks} weeks)`
                      : `ทำครบเป้า ${familyWeeklyHeatmap.doneWeeks} จาก ${familyWeeklyHeatmap.activeWeeks} สัปดาห์ในช่วงเป้าหมาย (มุมมอง ${familyWeeklyHeatmap.totalWeeks} สัปดาห์ล่าสุด)`
                    : isEn
                    ? `${familyWeeklyHeatmap.doneWeeks} completed weeks out of last ${familyWeeklyHeatmap.activeWeeks} weeks`
                    : `ทำครบเป้า ${familyWeeklyHeatmap.doneWeeks} จาก ${familyWeeklyHeatmap.activeWeeks} สัปดาห์ล่าสุด`
                }
              >
                {familyWeeklyHeatmap.doneWeeks}/{familyWeeklyHeatmap.activeWeeks}{' '}
                {isEn ? 'wk' : 'สัปดาห์'}
              </span>
            ) : (
              familyHeatmap && (
                <span
                  className="goal-accent-chip px-2 py-0.5 rounded-lg text-[11px] font-mono-num font-bold whitespace-nowrap shrink-0"
                  title={
                    familyHeatmap.activeDays < familyHeatmap.totalDays
                      ? isEn
                        ? `${familyHeatmap.doneDays} active days out of ${familyHeatmap.activeDays} days in goal range (last ${familyHeatmap.totalDays} days)`
                        : `ทำสำเร็จ ${familyHeatmap.doneDays} จาก ${familyHeatmap.activeDays} วันในช่วงเป้าหมาย (มุมมอง ${familyHeatmap.totalDays} วันล่าสุด)`
                      : isEn
                      ? `${familyHeatmap.doneDays} completed days out of last ${familyHeatmap.activeDays} days`
                      : `ทำสำเร็จ ${familyHeatmap.doneDays} จาก ${familyHeatmap.activeDays} วันล่าสุด`
                  }
                >
                  {familyHeatmap.doneDays}/{familyHeatmap.activeDays} {isEn ? 'd' : 'วัน'}
                </span>
              )
            )}
          </div>
        </div>

        {/* Shared Member-Colored Family Heatmap (Weekly Bars for weekly goals, Daily Grid otherwise) */}
        {familyWeeklyHeatmap ? (
          <GoalHeatmapGrid
            variant="family-weekly"
            weeklyHeatmap={familyWeeklyHeatmap}
            unit={unitLabel}
            rangeDays={rangeDays}
            language={language}
            showFooter
            showMemberLegend
          />
        ) : (
          familyHeatmap && (
            <GoalHeatmapGrid
              variant="family"
              heatmap={familyHeatmap}
              unit={unitLabel}
              rangeDays={rangeDays}
              language={language}
              showFooter
              showMemberLegend
            />
          )
        )}
      </div>
    );
  }

  // Personal Goal Overview Grid Card
  const personalProps = props as PersonalGoalOverviewGridCardProps;
  const goal = personalProps.goal;
  const dailyLogs = personalProps.dailyLogs;
  const heatmap = personalHeatmap;
  const unitLabel = getGoalDisplayUnit(goal);

  const periodStatus = getGoalPeriodStatus(goal, dailyLogs, todayKey);
  const todayDisplay = getGoalTodayDisplayProgress(goal, dailyLogs, todayKey);
  const isLockedDoneToday = isDailySingleCheckDoneToday(goal, dailyLogs, todayKey);
  const quickStep = getSmartGoalStep(goal.unit, Math.max(1, todayDisplay.target));
  const quickAction = getGoalQuickActionDisplay(
    {
      target: todayDisplay.target,
      step: quickStep,
      isDone: periodStatus.isComplete,
      isLockedDoneToday,
      unit: goal.unit,
      goalTitle: goal.title,
    },
    isEn
  );
  const progressReadout = formatPersonalGoalProgressLabel(goal, dailyLogs, todayKey, isEn);
  const isSimpleCheck = !periodStatus.isComplete && quickAction.isSingleCheckTarget;
  const quickBtnLabel = quickAction.stepLabel;

  const handleQuickTap = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isLockedDoneToday) return;
    const step = periodStatus.isComplete && quickStep <= 1 ? 1 : Math.max(1, quickStep);
    personalProps.onQuickLog(goal, step);
  };

  return (
    <div
      role="button"
      tabIndex={0}
      data-goal-pastel-card="true"
      onClick={() => personalProps.onSelectGoal(goal)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          personalProps.onSelectGoal(goal);
        }
      }}
      style={colorVars as React.CSSProperties}
      className={`rounded-2xl p-3.5 sm:p-4 border transition-all duration-200 cursor-pointer select-none text-left flex flex-col justify-between gap-3 hover:shadow-sm active:scale-[0.995] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F6B4F] ${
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
            aria-label={quickAction.ariaActionLabel}
            title={quickAction.wideButtonLabel}
            className={`${
              quickAction.showCheckIcon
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
              <Check className="w-4 h-4 opacity-70 stroke-[2.5]" />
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

        {/* Category + Current Period Progress (with weekly/monthly suffix) + X/14 วัน Badge Row */}
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-[#5E6B63] dark:text-[#98A69D] leading-snug min-w-0">
            <span className="font-medium whitespace-nowrap shrink-0">
              {isEn ? dimMeta.shortEn : dimMeta.shortTh}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num break-words">{progressReadout}</span>
          </div>

          {personalWeeklyHeatmap ? (
            <span
              className="goal-accent-chip px-2 py-0.5 rounded-lg text-[11px] font-mono-num font-bold whitespace-nowrap shrink-0"
              title={
                personalWeeklyHeatmap.activeWeeks < personalWeeklyHeatmap.totalWeeks
                  ? isEn
                    ? `${personalWeeklyHeatmap.doneWeeks} completed out of ${personalWeeklyHeatmap.activeWeeks} active weeks (within last ${personalWeeklyHeatmap.totalWeeks} weeks)`
                    : `ทำครบเป้า ${personalWeeklyHeatmap.doneWeeks} จาก ${personalWeeklyHeatmap.activeWeeks} สัปดาห์ในช่วงเป้าหมาย (มุมมอง ${personalWeeklyHeatmap.totalWeeks} สัปดาห์ล่าสุด)`
                  : isEn
                  ? `${personalWeeklyHeatmap.doneWeeks} completed weeks out of last ${personalWeeklyHeatmap.activeWeeks} weeks`
                  : `ทำครบเป้า ${personalWeeklyHeatmap.doneWeeks} จาก ${personalWeeklyHeatmap.activeWeeks} สัปดาห์ล่าสุด`
              }
            >
              {personalWeeklyHeatmap.doneWeeks}/{personalWeeklyHeatmap.activeWeeks}{' '}
              {isEn ? 'wk' : 'สัปดาห์'}
            </span>
          ) : (
            heatmap && (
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
            )
          )}
        </div>
      </div>

      {/* Shared Personal Heatmap (Weekly Progress Bars for weekly goals, Daily Grid otherwise) */}
      {personalWeeklyHeatmap ? (
        <GoalHeatmapGrid
          variant="personal-weekly"
          weeklyHeatmap={personalWeeklyHeatmap}
          accentHex={accentHex}
          unit={unitLabel}
          rangeDays={rangeDays}
          language={language}
          showFooter
        />
      ) : (
        heatmap && (
          <GoalHeatmapGrid
            variant="personal"
            heatmap={heatmap}
            accentHex={accentHex}
            rangeDays={rangeDays}
            language={language}
            showFooter
          />
        )
      )}
    </div>
  );
};
