import React, { useMemo, useState } from 'react';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  Crown,
  Lock,
  Minus,
  Sparkles,
} from 'lucide-react';
import { DIMENSIONS, MOOD_META, formatLocalDateKey } from '../data/dimensions';
import { getLogicalTodayDate } from '../utils/logicalDate';
import { isActivePersonalGoal } from '../utils/goalPeriod';
import { doesEntryOccurOnDate, isEntryDoneOnDate } from '../utils/recurrence';
import { getEffectiveDailyHealthMetrics } from '../utils/journalMetrics';
import { formatSleepDuration } from '../services/weatherAndHealth';
import type { AppState, LifeDimension } from '../types/journal';
import {
  FREE_MAX_GOALS,
  countPersonalGoalsForQuota,
  type ProPaywallReason,
} from '../services/proEntitlement';
import { ErrorBoundary } from './ErrorBoundary';

interface WeeklyInsightsModuleProps {
  state: AppState;
  onNavigateTab: (tab: 'dashboard' | 'goals' | 'planner' | 'garden') => void;
  onOpenOnboarding: (dimension?: LifeDimension) => void;
  isPro?: boolean;
  onRequestPro?: (reason: ProPaywallReason) => void;
}

interface DayPoint {
  dateKey: string;
  dayLabel: string;
  fullDateLabel: string;
  goalPct: number;
  moodScore: number | null;
  habitsDone: number;
  habitsTotal: number;
  foodEarned: number;
  sleepMinutes: number | null;
  sleepHours: number | null;
  steps: number | null;
}

interface DimensionRadarPoint {
  dimensionId: LifeDimension;
  label: string;
  accentHex: string;
  thisWeek: number;
  lastWeek: number;
  delta: number;
  goalCount: number;
  completedTasks: number;
}

const THAI_SHORT_DAYS = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];
const EN_SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function getWindowDateKeys(weekOffset: number, customDayStart?: AppState['customDayStart']): string[] {
  const now = getLogicalTodayDate(customDayStart);
  const keys: string[] = [];
  // Rolling 7-day window ending logical today (weekOffset = 0) or ending 7 days ago (weekOffset = 1)
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - (i + weekOffset * 7));
    keys.push(formatLocalDateKey(d));
  }
  return keys;
}

function computeDimensionWeeklyScores(
  state: AppState,
  dateKeys: string[]
): Record<LifeDimension, { score: number; completedTasks: number }> {
  const dateSet = new Set(dateKeys);
  const result = {} as Record<LifeDimension, { score: number; completedTasks: number }>;
  const safeGoals = Array.isArray(state.goals) ? state.goals.filter(isActivePersonalGoal) : [];
  const safeEntries = Array.isArray(state.bujoEntries) ? state.bujoEntries : [];
  const safeLogs = state.dailyLogs || {};

  for (const dim of DIMENSIONS) {
    const dimGoals = safeGoals.filter((g) => g.dimension === dim.id);
    const dimCandidates = safeEntries.filter(
      (e) => e.dimension === dim.id && e.status !== 'canceled'
    );
    let completedTasks = 0;
    let totalEntries = 0;
    for (const dateKey of dateKeys) {
      for (const e of dimCandidates) {
        if (!doesEntryOccurOnDate(e, dateKey)) continue;
        totalEntries += 1;
        if (isEntryDoneOnDate(e, dateKey)) {
          completedTasks += 1;
        }
      }
    }

    let goalDailyRatioSum = 0;
    let activeGoalDays = 0;
    let focusCount = 0;

    for (const dateKey of dateKeys) {
      const log = safeLogs[dateKey];
      if (!log) continue;
      if (log.focusDimensions?.includes(dim.id)) {
        focusCount += 1;
      }
      if (dimGoals.length > 0) {
        let daySum = 0;
        let hasGoalTarget = false;
        for (const g of dimGoals) {
          const logged = log.goalProgress?.[g.id] || 0;
          if (logged > 0) hasGoalTarget = true;
          daySum += Math.min(1, logged / Math.max(1, g.dailyTarget));
        }
        if (hasGoalTarget) {
          goalDailyRatioSum += daySum / dimGoals.length;
          activeGoalDays += 1;
        }
      }
    }

    // Score out of 100 combining goal completion consistency, completed tasks, and focus days
    const goalComponent =
      dimGoals.length > 0 ? Math.min(60, Math.round((goalDailyRatioSum / 7) * 60)) : 0;
    const habitComponent =
      totalEntries > 0
        ? Math.round((completedTasks / totalEntries) * 25)
        : Math.min(25, completedTasks * 12);
    const focusComponent = Math.min(15, focusCount * 5);

    // Slight boost if goal has progress logged across active days
    const activitySignal = activeGoalDays > 0 || completedTasks > 0 || focusCount > 0 ? 5 : 0;
    const score = Math.min(100, goalComponent + habitComponent + focusComponent + activitySignal);

    result[dim.id] = { score, completedTasks };
  }

  return result;
}

const DailyTrendTooltip: React.FC<{
  active?: boolean;
  payload?: Array<{ payload: DayPoint }>;
  isEn?: boolean;
}> = ({ active, payload, isEn = false }) => {
  if (!active || !payload || !payload.length) return null;
  const item = payload[0].payload;
  return (
    <div className="rounded-2xl bg-white dark:bg-[#19231E] border border-black/10 dark:border-white/15 shadow-lg px-3.5 py-2.5 text-xs space-y-1">
      <div className="font-semibold text-[#1A2620] dark:text-white">{item.fullDateLabel}</div>
      <div className="flex justify-between gap-4">
        <span className="text-[#5E6B63] dark:text-[#98A69D]">
          {isEn ? 'Goal Progress:' : 'ความสำเร็จเป้า:'}
        </span>
        <span className="font-mono-num font-semibold text-[#2F6B4F] dark:text-[#7AC49D]">
          {item.goalPct}%
        </span>
      </div>
      <div className="flex justify-between items-center gap-4">
        <span className="text-[#5E6B63] dark:text-[#98A69D]">{isEn ? 'Mood:' : 'อารมณ์:'}</span>
        {item.moodScore !== null && MOOD_META[item.moodScore as 1 | 2 | 3 | 4 | 5] ? (
          <span className="inline-flex items-center gap-1.5 font-mono-num font-semibold">
            <span
              className="w-5 h-5 rounded-full border-2 flex items-center justify-center text-xs leading-none"
              style={{
                borderColor: MOOD_META[item.moodScore as 1 | 2 | 3 | 4 | 5].colorHex,
                backgroundColor: `${MOOD_META[item.moodScore as 1 | 2 | 3 | 4 | 5].colorHex}26`,
              }}
            >
              {MOOD_META[item.moodScore as 1 | 2 | 3 | 4 | 5].emoji}
            </span>
            <span style={{ color: MOOD_META[item.moodScore as 1 | 2 | 3 | 4 | 5].colorHex }}>
              {isEn
                ? MOOD_META[item.moodScore as 1 | 2 | 3 | 4 | 5].labelEn
                : MOOD_META[item.moodScore as 1 | 2 | 3 | 4 | 5].labelTh}
            </span>
          </span>
        ) : (
          <span className="font-mono-num font-semibold text-[#5E6B63]">
            {isEn ? 'Not logged' : 'ยังไม่บันทึก'}
          </span>
        )}
      </div>
      <div className="flex justify-between gap-4">
        <span className="text-[#5E6B63] dark:text-[#98A69D]">
          {isEn ? 'Completed tasks:' : 'งาน/นิสัยที่ทำแล้ว:'}
        </span>
        <span className="font-mono-num font-medium">
          {item.habitsDone}/{item.habitsTotal} {isEn ? 'items' : 'รายการ'}
        </span>
      </div>
      <div className="flex justify-between gap-4">
        <span className="text-[#5E6B63] dark:text-[#98A69D]">
          {isEn ? 'Cat food earned:' : 'อาหารแมวที่เก็บได้:'}
        </span>
        <span className="font-mono-num font-medium">
          +{item.foodEarned} {isEn ? 'units' : 'หน่วย'}
        </span>
      </div>
      {(item.steps !== null || item.sleepMinutes !== null) && (
        <div className="pt-1 mt-1 border-t border-black/6 dark:border-white/10 space-y-0.5">
          {item.steps !== null && (
            <div className="flex justify-between gap-4">
              <span className="text-[#5E6B63] dark:text-[#98A69D]">
                {isEn ? 'Steps:' : 'ก้าวเดิน:'}
              </span>
              <span className="font-mono-num font-medium">
                {item.steps.toLocaleString(isEn ? 'en-US' : 'th-TH')} {isEn ? 'steps' : 'ก้าว'}
              </span>
            </div>
          )}
          {item.sleepMinutes !== null && (
            <div className="flex justify-between gap-4">
              <span className="text-[#5E6B63] dark:text-[#98A69D]">
                {isEn ? 'Sleep:' : 'การนอน:'}
              </span>
              <span className="font-mono-num font-medium">
                {formatSleepDuration(item.sleepMinutes, isEn)}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export const WeeklyInsightsModule: React.FC<WeeklyInsightsModuleProps> = ({
  state,
  onNavigateTab,
  onOpenOnboarding,
  isPro = false,
  onRequestPro,
}) => {
  const isEn = state.language === 'en';
  const [weekOffset, setWeekOffset] = useState<0 | 1>(0);

  const selectedKeys = useMemo(
    () => getWindowDateKeys(weekOffset, state.customDayStart),
    [weekOffset, state.customDayStart]
  );
  const prevKeys = useMemo(
    () => getWindowDateKeys(weekOffset + 1, state.customDayStart),
    [weekOffset, state.customDayStart]
  );

  const dailySeries: DayPoint[] = useMemo(() => {
    const safeGoals = Array.isArray(state.goals) ? state.goals.filter(isActivePersonalGoal) : [];
    const safeEntries = Array.isArray(state.bujoEntries) ? state.bujoEntries : [];
    const safeLogs = state.dailyLogs || {};
    return selectedKeys.map((dateKey) => {
      const d = new Date(`${dateKey}T00:00:00`);
      const log = safeLogs[dateKey];
      const dayLabel = `${(isEn ? EN_SHORT_DAYS : THAI_SHORT_DAYS)[d.getDay()]} ${d.getDate()}`;
      const fullDateLabel = d.toLocaleDateString(isEn ? 'en-US' : 'th-TH', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
      });

      const dayGoalPcts = safeGoals.map((g) => {
        const val = log?.goalProgress?.[g.id] || 0;
        return Math.min(100, (val / Math.max(1, g.dailyTarget)) * 100);
      });
      const goalPct =
        dayGoalPcts.length > 0
          ? Math.round(dayGoalPcts.reduce((s, v) => s + v, 0) / dayGoalPcts.length)
          : 0;

      const dayTasks = safeEntries.filter(
        (e) =>
          doesEntryOccurOnDate(e, dateKey) &&
          e.status !== 'canceled' &&
          (e.type === 'task' || e.type === 'priority')
      );
      const habitsDone = dayTasks.filter((e) => isEntryDoneOnDate(e, dateKey)).length;

      const foodEarned = Object.values(log?.goalFoodAwarded || {}).reduce((s, n) => s + n, 0);

      const effectiveHealth = getEffectiveDailyHealthMetrics(
        dateKey,
        safeLogs,
        state.healthData,
        state.goals
      );

      return {
        dateKey,
        dayLabel,
        fullDateLabel,
        goalPct,
        moodScore: log?.moodScore ?? null,
        habitsDone,
        habitsTotal: dayTasks.length,
        foodEarned,
        sleepMinutes: effectiveHealth.sleepMinutes,
        sleepHours: effectiveHealth.sleepHours,
        steps: effectiveHealth.steps,
      };
    });
  }, [selectedKeys, state.dailyLogs, state.healthData, state.goals, state.bujoEntries, isEn]);

  const radarData: DimensionRadarPoint[] = useMemo(() => {
    const currentScores = computeDimensionWeeklyScores(state, selectedKeys);
    const previousScores = computeDimensionWeeklyScores(state, prevKeys);
    const activeGoals = (state.goals || []).filter(isActivePersonalGoal);

    return DIMENSIONS.map((dim) => {
      const cur = currentScores[dim.id].score;
      const prev = previousScores[dim.id].score;
      return {
        dimensionId: dim.id,
        label: isEn ? dim.shortEn : dim.shortTh,
        accentHex: dim.accentHex,
        thisWeek: cur,
        lastWeek: prev,
        delta: cur - prev,
        goalCount: activeGoals.filter((g) => g.dimension === dim.id).length,
        completedTasks: currentScores[dim.id].completedTasks,
      };
    });
  }, [state, selectedKeys, prevKeys, isEn]);

  const kpis = useMemo(() => {
    const activeGoalDays = dailySeries.filter((d) => d.goalPct > 0).length;
    const avgGoalPct = Math.round(
      dailySeries.reduce((s, d) => s + d.goalPct, 0) / Math.max(1, dailySeries.length)
    );

    const moodDays = dailySeries.filter((d) => d.moodScore !== null);
    const avgMood =
      moodDays.length > 0
        ? (
            moodDays.reduce((s, d) => s + (d.moodScore || 0), 0) / moodDays.length
          ).toFixed(1)
        : null;

    const sleepDays = dailySeries.filter((d) => d.sleepMinutes !== null);
    const avgSleepMinutes =
      sleepDays.length > 0
        ? Math.round(
            sleepDays.reduce((s, d) => s + (d.sleepMinutes || 0), 0) / sleepDays.length
          )
        : null;

    const stepsDays = dailySeries.filter((d) => d.steps !== null);
    const avgSteps =
      stepsDays.length > 0
        ? Math.round(stepsDays.reduce((s, d) => s + (d.steps || 0), 0) / stepsDays.length)
        : null;
    const hasLocalHealthData = sleepDays.length > 0 || stepsDays.length > 0;

    const totalDone = dailySeries.reduce((s, d) => s + d.habitsDone, 0);
    const totalTasks = dailySeries.reduce((s, d) => s + d.habitsTotal, 0);
    const totalFood = dailySeries.reduce((s, d) => s + d.foodEarned, 0);

    const sortedDims = [...radarData].sort((a, b) => b.thisWeek - a.thisWeek);
    const topDim = sortedDims[0];
    const lowestDim = sortedDims[sortedDims.length - 1];

    return {
      activeGoalDays,
      avgGoalPct,
      avgMood,
      avgSleepMinutes,
      avgSteps,
      hasLocalHealthData,
      totalDone,
      totalTasks,
      totalFood,
      topDim,
      lowestDim,
    };
  }, [dailySeries, radarData]);

  return (
    <section
      aria-label="Weekly Insights"
      className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-5 sm:p-6 space-y-5"
    >
      {/* Header + Week Toggle */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs text-[#2F6B4F] dark:text-[#7AC49D] font-medium">
            <BarChart3 className="w-3.5 h-3.5" />
            <span>Weekly Insights</span>
          </div>
          <h2 className="text-lg sm:text-xl font-semibold mt-0.5">
            {isEn
              ? 'Weekly Trends Across 6 Life Dimensions'
              : 'แนวโน้มรายสัปดาห์ทั้ง 6 มิติชีวิต'}
          </h2>
          <p className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
            {isEn
              ? 'Summary of goal consistency, daily habits, and mood scores over 7 days'
              : 'สรุปความสำเร็จของเป้าหมาย นิสัยประจำวัน และคะแนนอารมณ์ใน 7 วัน'}
          </p>
        </div>

        <div className="inline-flex p-1 rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 self-start">
          <button
            type="button"
            onClick={() => setWeekOffset(0)}
            className={`min-h-[38px] px-3.5 rounded-xl text-xs font-medium transition-colors ${
              weekOffset === 0
                ? 'bg-[#2F6B4F] text-white'
                : 'text-[#5E6B63] dark:text-[#98A69D]'
            }`}
          >
            {isEn ? 'Last 7 Days' : '7 วันล่าสุด'}
          </button>
          <button
            type="button"
            onClick={() => setWeekOffset(1)}
            className={`min-h-[38px] px-3.5 rounded-xl text-xs font-medium transition-colors ${
              weekOffset === 1
                ? 'bg-[#2F6B4F] text-white'
                : 'text-[#5E6B63] dark:text-[#98A69D]'
            }`}
          >
            {isEn ? 'Previous Week' : 'สัปดาห์ก่อน'}
          </button>
        </div>
      </div>

      {/* 3 Compact KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/6 dark:border-white/8 p-4">
          <div className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
            {isEn ? 'Goal Consistency' : 'ความสม่ำเสมอเป้าหมาย'}
          </div>
          <div className="text-xl font-mono-num font-semibold mt-1">
            {kpis.avgGoalPct}%{' '}
            <span className="text-xs font-normal text-[#5E6B63] dark:text-[#98A69D]">
              ({kpis.activeGoalDays}/7 {isEn ? 'days' : 'วัน'})
            </span>
          </div>
          <div className="text-[11px] text-[#2F6B4F] dark:text-[#7AC49D] font-mono-num mt-0.5">
            {isEn
              ? `Cat food earned: +${kpis.totalFood.toLocaleString('en-US')}`
              : `เก็บอาหารแมวได้ +${kpis.totalFood.toLocaleString('th-TH')} หน่วย`}
          </div>
        </div>

        <div className="rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/6 dark:border-white/8 p-4">
          <div className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
            {isEn ? 'Average Mood & Rest' : 'อารมณ์และการพักผ่อนเฉลี่ย'}
          </div>
          <div className="text-xl font-mono-num font-semibold mt-1">
            {kpis.avgMood ? `${kpis.avgMood}/5` : '—'}
          </div>
          <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] font-mono-num mt-0.5">
            {kpis.avgSleepMinutes !== null || kpis.avgSteps ? (
              <>
                {kpis.avgSleepMinutes !== null
                  ? isEn
                    ? `Sleep ${formatSleepDuration(kpis.avgSleepMinutes, true)}`
                    : `นอน ${formatSleepDuration(kpis.avgSleepMinutes, false)}`
                  : ''}
                {kpis.avgSleepMinutes !== null && kpis.avgSteps ? ' · ' : ''}
                {kpis.avgSteps
                  ? isEn
                    ? `${kpis.avgSteps.toLocaleString('en-US')} steps/d`
                    : `${kpis.avgSteps.toLocaleString('th-TH')} ก้าว/วัน`
                  : ''}
              </>
            ) : isEn ? (
              'No sleep or step data yet'
            ) : (
              'ยังไม่มีข้อมูลการนอนหรือก้าวเดิน'
            )}
          </div>
        </div>

        <div className="rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/6 dark:border-white/8 p-4">
          <div className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
            {isEn ? 'Completed Tasks & Habits' : 'งานและนิสัยที่ทำสำเร็จ'}
          </div>
          <div className="text-xl font-mono-num font-semibold mt-1">
            {kpis.totalDone} / {kpis.totalTasks}{' '}
            <span className="text-xs font-normal text-[#5E6B63] dark:text-[#98A69D]">
              {isEn ? 'items' : 'รายการ'}
            </span>
          </div>
          <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] mt-0.5">
            {kpis.totalTasks > 0
              ? isEn
                ? `Completion rate ${Math.round((kpis.totalDone / kpis.totalTasks) * 100)}%`
                : `อัตราสำเร็จ ${Math.round((kpis.totalDone / kpis.totalTasks) * 100)}%`
              : isEn
              ? 'Start logging in Smart Journal'
              : 'เริ่มจดงานในสมุดบันทึก'}
          </div>
        </div>
      </div>

      {/* Charts Grid: Daily Habit/Goal vs Mood Trend + 6 Dimensions Radar */}
      <ErrorBoundary variant="section" language={state.language} sectionLabel={isEn ? 'Weekly Insights Charts' : 'กราฟวิเคราะห์ประจำสัปดาห์'}>
      <div className="grid grid-cols-1 gap-5 items-stretch">
        {/* Chart 1: 7-Day Goal Completion % & Mood Score */}
        <div className="w-full rounded-2xl bg-[#FAF8F4] dark:bg-[#111A15] border border-black/6 dark:border-white/8 p-4 flex flex-col justify-between min-w-0">
          <div className="mb-3 w-full min-w-0">
            <h3 className="text-sm font-semibold break-words flex items-center gap-1.5">
              <span>{isEn ? 'Daily Goal Progress vs. Mood' : 'ความสำเร็จเป้ารายวันเทียบกับอารมณ์'}</span>
              {!isPro && <Lock className="w-3.5 h-3.5 text-[#C98827] dark:text-[#F2C078] shrink-0" />}
            </h3>
            <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] break-words">
              {isEn
                ? 'Green bars = Goal % · Amber line = Mood score (1–5)'
                : 'แท่งสีเขียว = % เป้าที่ทำได้ · เส้นสีส้ม = คะแนนอารมณ์ (1-5)'}
            </p>
          </div>

          <div className="relative w-full h-[240px] min-w-0">
            <div
              className={`w-full h-full ${
                !isPro ? 'blur-[6px] pointer-events-none select-none opacity-75' : ''
              }`}
            >
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={dailySeries} margin={{ top: 8, right: 0, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(128,128,128,0.16)" vertical={false} />
                  <XAxis
                    dataKey="dayLabel"
                    tick={{ fontSize: 11, fill: '#6B7871' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    yAxisId="left"
                    width={34}
                    domain={[0, 100]}
                    tick={{ fontSize: 10, fill: '#6B7871' }}
                    axisLine={false}
                    tickLine={false}
                    unit="%"
                  />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    width={26}
                    domain={[0, 5]}
                    ticks={[1, 2, 3, 4, 5]}
                    tickFormatter={(val) =>
                      MOOD_META[val as 1 | 2 | 3 | 4 | 5]?.emoji || ''
                    }
                    tick={{ fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip content={<DailyTrendTooltip isEn={isEn} />} />
                  <Legend
                    wrapperStyle={{ fontSize: '11px', paddingTop: '6px' }}
                    iconType="circle"
                  />
                  <Bar
                    yAxisId="left"
                    dataKey="goalPct"
                    name={isEn ? 'Daily Goal %' : '% สำเร็จเป้ารายวัน'}
                    fill="#2F6B4F"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={28}
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="moodScore"
                    name={isEn ? 'Mood' : 'อารมณ์'}
                    stroke="#C26D27"
                    strokeWidth={2.5}
                    dot={(props: { cx?: number; cy?: number; payload?: DayPoint }) => {
                      const { cx, cy, payload } = props;
                      if (cx === undefined || cy === undefined || !payload?.moodScore) {
                        return <g key={`empty-${cx}-${cy}`} />;
                      }
                      const moodMeta = MOOD_META[payload.moodScore as 1 | 2 | 3 | 4 | 5];
                      const color = moodMeta?.colorHex || '#C26D27';
                      return (
                        <circle
                          key={`mood-dot-${payload.dateKey}`}
                          cx={cx}
                          cy={cy}
                          r={5}
                          fill={color}
                          stroke="#FFFFFF"
                          strokeWidth={2}
                        />
                      );
                    }}
                    activeDot={{ r: 6.5 }}
                    connectNulls
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
            {!isPro && (
              <div className="absolute inset-0 z-10 flex items-center justify-center p-3">
                <div className="rounded-2xl bg-[#FAF8F4]/95 dark:bg-[#15201B]/95 backdrop-blur-md border border-[#C98827]/45 shadow-lg px-4 py-3 text-center max-w-xs space-y-2">
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#9A5E0F] dark:text-[#F2C078]">
                    <Lock className="w-3.5 h-3.5 shrink-0" />
                    <span>{isEn ? 'Trend Graph · Pro' : 'กราฟแนวโน้ม · Pro'}</span>
                  </div>
                  <p className="text-[11px] text-[#54635B] dark:text-[#A3B2A9]">
                    {isEn
                      ? 'Upgrade to Cattery Pro to view interactive bar & line trend graphs.'
                      : 'อัปเกรด Cattery Pro เพื่อปลดล็อกกราฟแท่งและกราฟเส้นแนวโน้ม'}
                  </p>
                  <button
                    type="button"
                    onClick={() => onRequestPro?.('insights')}
                    className="min-h-[38px] px-4 rounded-xl bg-[#2F6B4F] hover:bg-[#24543D] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Crown className="w-3.5 h-3.5 shrink-0" />
                    <span>{isEn ? 'Upgrade to Pro' : 'อัปเกรดเป็น Pro'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Chart 2: 6 Life Dimensions Balance Radar */}
        <div className="w-full rounded-2xl bg-[#FAF8F4] dark:bg-[#111A15] border border-black/6 dark:border-white/8 p-4 flex flex-col justify-between min-w-0">
          <div className="mb-1">
            <h3 className="text-sm font-semibold flex items-center gap-1.5">
              <span>
                {isEn
                  ? '6 Dimensions Balance (This vs. Last Week)'
                  : 'สมดุล 6 มิติชีวิต (สัปดาห์นี้ vs ก่อนหน้า)'}
              </span>
              {!isPro && <Lock className="w-3.5 h-3.5 text-[#C98827] dark:text-[#F2C078] shrink-0" />}
            </h3>
            <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
              {isEn
                ? 'Based on goal consistency, completed tasks, and daily focus'
                : 'คำนวณจากความสม่ำเสมอของเป้าหมาย งานที่ทำเสร็จ และโฟกัสประจำวัน'}
            </p>
          </div>

          <div className="relative w-full h-[240px] min-w-0">
            <div
              className={`w-full h-full ${
                !isPro ? 'blur-[6px] pointer-events-none select-none opacity-75' : ''
              }`}
            >
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart cx="50%" cy="50%" outerRadius="70%" data={radarData}>
                  <PolarGrid stroke="rgba(128,128,128,0.22)" />
                  <PolarAngleAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: '#5E6B63' }}
                  />
                  <PolarRadiusAxis
                    angle={30}
                    domain={[0, 100]}
                    tick={false}
                    axisLine={false}
                  />
                  <Radar
                    name={isEn ? 'Last Week' : 'สัปดาห์ก่อน'}
                    dataKey="lastWeek"
                    stroke="#98A69D"
                    fill="#98A69D"
                    fillOpacity={0.14}
                    strokeDasharray="4 4"
                  />
                  <Radar
                    name={isEn ? 'This Week' : 'สัปดาห์นี้'}
                    dataKey="thisWeek"
                    stroke="#2F6B4F"
                    fill="#2F6B4F"
                    fillOpacity={0.32}
                    strokeWidth={2}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                </RadarChart>
              </ResponsiveContainer>
            </div>
            {!isPro && (
              <div className="absolute inset-0 z-10 flex items-center justify-center p-3">
                <div className="rounded-2xl bg-[#FAF8F4]/95 dark:bg-[#15201B]/95 backdrop-blur-md border border-[#C98827]/45 shadow-lg px-4 py-3 text-center max-w-xs space-y-2">
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#9A5E0F] dark:text-[#F2C078]">
                    <Lock className="w-3.5 h-3.5 shrink-0" />
                    <span>{isEn ? '6-Dimension Radar · Pro' : 'กราฟสมดุล 6 มิติ · Pro'}</span>
                  </div>
                  <p className="text-[11px] text-[#54635B] dark:text-[#A3B2A9]">
                    {isEn
                      ? 'Upgrade to Cattery Pro to unlock the 6-dimension life balance radar graph.'
                      : 'อัปเกรด Cattery Pro เพื่อปลดล็อกแผนภูมิสมดุล 6 มิติชีวิต'}
                  </p>
                  <button
                    type="button"
                    onClick={() => onRequestPro?.('insights')}
                    className="min-h-[38px] px-4 rounded-xl bg-[#2F6B4F] hover:bg-[#24543D] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Crown className="w-3.5 h-3.5 shrink-0" />
                    <span>{isEn ? 'Upgrade to Pro' : 'อัปเกรดเป็น Pro'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
        {/* Chart 3: Local On-Device Health Connect Steps & Sleep (Never Synced to Cloud) */}
        {kpis.hasLocalHealthData && (
          <div className="w-full rounded-2xl bg-[#FAF8F4] dark:bg-[#111A15] border border-black/6 dark:border-white/8 p-4 flex flex-col justify-between min-w-0">
            <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-sm font-semibold flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                  <span>
                    {isEn
                      ? 'Health Connect: Steps & Sleep (7 Days)'
                      : 'สถิติสุขภาพ: ก้าวเดิน & การนอน (7 วัน)'}
                  </span>
                  {!isPro && (
                    <Lock className="w-3.5 h-3.5 text-[#C98827] dark:text-[#F2C078] shrink-0" />
                  )}
                </h3>
                <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                  {isEn
                    ? 'Bars = Steps · Indigo line = Sleep hours · Calculated strictly on-device'
                    : 'แท่งสีเขียว = ก้าวเดิน · เส้นสีคราม = ชั่วโมงนอน · ประมวลผลเฉพาะในเครื่อง (ไม่ส่งขึ้น Cloud)'}
                </p>
              </div>
              <span className="inline-flex items-center px-2 py-0.5 rounded-lg bg-[#2F6B4F]/10 text-[#2F6B4F] dark:text-[#7AC49D] text-[10px] font-semibold shrink-0">
                {isEn ? 'On-Device Only' : 'เฉพาะในเครื่อง'}
              </span>
            </div>

            <div className="relative w-full h-[220px] min-w-0">
              <div
                className={`w-full h-full ${
                  !isPro ? 'blur-[6px] pointer-events-none select-none opacity-75' : ''
                }`}
              >
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={dailySeries} margin={{ top: 8, right: 0, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(128,128,128,0.16)" vertical={false} />
                    <XAxis
                      dataKey="dayLabel"
                      tick={{ fontSize: 11, fill: '#6B7871' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      yAxisId="steps"
                      width={38}
                      tick={{ fontSize: 10, fill: '#2F6B4F' }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v) => (Number(v) >= 1000 ? `${Math.round(Number(v) / 1000)}k` : String(v))}
                    />
                    <YAxis
                      yAxisId="sleep"
                      orientation="right"
                      width={28}
                      domain={[0, 12]}
                      tick={{ fontSize: 10, fill: '#6366F1' }}
                      axisLine={false}
                      tickLine={false}
                      unit={isEn ? 'h' : 'ชม'}
                    />
                    <Tooltip
                      contentStyle={{ borderRadius: '12px', fontSize: '12px' }}
                      formatter={(value, name, item) => {
                        const num = Number(value ?? 0);
                        if (name === 'steps') {
                          return [
                            `${num.toLocaleString(isEn ? 'en-US' : 'th-TH')} ${isEn ? 'steps' : 'ก้าว'}`,
                            isEn ? 'Steps' : 'ก้าวเดิน',
                          ];
                        }
                        const payloadMins = (
                          item as { payload?: { sleepMinutes?: number | null } } | undefined
                        )?.payload?.sleepMinutes;
                        const mins =
                          typeof payloadMins === 'number' && Number.isFinite(payloadMins)
                            ? payloadMins
                            : Math.round(num * 60);
                        return [
                          mins > 0
                            ? formatSleepDuration(mins, isEn)
                            : isEn
                            ? '0m'
                            : '0 น.',
                          isEn ? 'Sleep' : 'การนอนหลับ',
                        ];
                      }}
                    />
                    <Legend
                      wrapperStyle={{ fontSize: '11px', paddingTop: '6px' }}
                      iconType="circle"
                      formatter={(val) =>
                        val === 'steps'
                          ? isEn
                            ? 'Steps'
                            : 'ก้าวเดิน'
                          : isEn
                          ? 'Sleep (hrs)'
                          : 'การนอน (ชม.)'
                      }
                    />
                    <Bar
                      yAxisId="steps"
                      dataKey="steps"
                      name="steps"
                      fill="#2F6B4F"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={26}
                    />
                    <Line
                      yAxisId="sleep"
                      type="monotone"
                      dataKey="sleepHours"
                      name="sleepHours"
                      stroke="#6366F1"
                      strokeWidth={2.5}
                      dot={{ r: 4, fill: '#6366F1', stroke: '#FFFFFF', strokeWidth: 1.5 }}
                      activeDot={{ r: 6 }}
                      connectNulls
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
              {!isPro && (
                <div className="absolute inset-0 z-10 flex items-center justify-center p-3">
                  <div className="rounded-2xl bg-[#FAF8F4]/95 dark:bg-[#15201B]/95 backdrop-blur-md border border-[#C98827]/45 shadow-lg px-4 py-3 text-center max-w-xs space-y-2">
                    <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#9A5E0F] dark:text-[#F2C078]">
                      <Lock className="w-3.5 h-3.5 shrink-0" />
                      <span>{isEn ? 'Health Graph · Pro' : 'กราฟสุขภาพ · Pro'}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRequestPro?.('insights')}
                      className="min-h-[38px] px-4 rounded-xl bg-[#2F6B4F] hover:bg-[#24543D] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Crown className="w-3.5 h-3.5 shrink-0" />
                      <span>{isEn ? 'Upgrade to Pro' : 'อัปเกรดเป็น Pro'}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
      </ErrorBoundary>

      {/* 6 Dimensions Trend Breakdown + Automated Insight */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-stretch">
        <div className="lg:col-span-2 grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {radarData.map((dim) => {
            const isUp = dim.delta > 0;
            const isDown = dim.delta < 0;
            return (
              <div
                key={dim.dimensionId}
                className="rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/6 dark:border-white/8 p-3 flex flex-col justify-between gap-1.5"
              >
                <div className="flex items-start justify-between gap-1.5">
                  <span className="text-xs font-semibold flex items-start gap-1.5 min-w-0">
                    <span
                      className="w-2 h-2 rounded-full shrink-0 mt-1"
                      style={{ backgroundColor: dim.accentHex }}
                    />
                    <span className="leading-snug break-words">{dim.label}</span>
                  </span>
                  <span
                    className={`text-[11px] font-mono-num font-semibold flex items-center shrink-0 ${
                      isUp
                        ? 'text-[#2F6B4F] dark:text-[#7AC49D]'
                        : isDown
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-[#5E6B63] dark:text-[#98A69D]'
                    }`}
                  >
                    {isUp && <ArrowUpRight className="w-3 h-3" />}
                    {isDown && <ArrowDownRight className="w-3 h-3" />}
                    {!isUp && !isDown && <Minus className="w-3 h-3 mr-0.5" />}
                    {isUp ? `+${dim.delta}` : dim.delta}
                  </span>
                </div>

                <div className="flex items-baseline justify-between">
                  <span className="text-base font-mono-num font-semibold">
                    {dim.thisWeek}
                    <span className="text-[10px] font-normal text-[#5E6B63] dark:text-[#98A69D]">
                      /100
                    </span>
                  </span>
                  {dim.goalCount === 0 ? (
                    (() => {
                      const atFreeCap =
                        !isPro &&
                        countPersonalGoalsForQuota(state.goals, state.cats) >= FREE_MAX_GOALS;
                      return (
                        <button
                          type="button"
                          onClick={() => onOpenOnboarding(dim.dimensionId)}
                          className={`text-[10px] font-medium inline-flex items-center gap-0.5 hover:underline ${
                            atFreeCap
                              ? 'text-amber-700 dark:text-amber-300'
                              : 'text-[#2F6B4F] dark:text-[#7AC49D]'
                          }`}
                        >
                          {atFreeCap && <Lock className="w-2.5 h-2.5 shrink-0" />}
                          <span>
                            {atFreeCap
                              ? isEn
                                ? '+ Add Goal · Pro'
                                : '+ ตั้งเป้า · Pro'
                              : isEn
                              ? '+ Add Goal'
                              : '+ ตั้งเป้า'}
                          </span>
                        </button>
                      );
                    })()
                  ) : (
                    <span className="text-[10px] text-[#5E6B63] dark:text-[#98A69D]">
                      {isEn
                        ? `${dim.goalCount} goals · ${dim.completedTasks} done`
                        : `${dim.goalCount} เป้า · ${dim.completedTasks} งาน`}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Dynamic Insight Summary */}
        <div className="rounded-2xl bg-[#2F6B4F]/8 dark:bg-[#2F6B4F]/15 border border-[#2F6B4F]/20 p-4 flex flex-col justify-between gap-3">
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#2F6B4F] dark:text-[#7AC49D]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isEn ? 'Weekly Summary' : 'สรุปแนวโน้มประจำสัปดาห์'}</span>
            </div>
            <p className="text-xs leading-relaxed text-[#1A2620] dark:text-[#EDF2EE]">
              {kpis.topDim && kpis.topDim.thisWeek > 0 ? (
                isEn ? (
                  <>
                    Your strongest area is <strong>{kpis.topDim.label}</strong> ({kpis.topDim.thisWeek}/100)
                    {kpis.lowestDim && kpis.lowestDim.dimensionId !== kpis.topDim.dimensionId
                      ? `, while ${kpis.lowestDim.label} (${kpis.lowestDim.thisWeek}/100) has room to grow`
                      : ''}
                    {kpis.avgMood ? ` · Avg mood this week is ${kpis.avgMood}/5` : ''}.
                  </>
                ) : (
                  <>
                    มิติที่โดดเด่นที่สุดคือ <strong>{kpis.topDim.label}</strong> ({kpis.topDim.thisWeek}/100)
                    {kpis.lowestDim && kpis.lowestDim.dimensionId !== kpis.topDim.dimensionId
                      ? ` ส่วนมิติที่ยังเพิ่มสมดุลได้อีกคือ ${kpis.lowestDim.label} (${kpis.lowestDim.thisWeek}/100)`
                      : ''}
                    {kpis.avgMood
                      ? ` · อารมณ์เฉลี่ยสัปดาห์นี้อยู่ที่ ${kpis.avgMood}/5`
                      : ''}
                  </>
                )
              ) : isEn ? (
                'Start logging goal progress, journal tasks, or daily mood to see your 6-dimension balance.'
              ) : (
                'เริ่มบันทึกความคืบหน้าของเป้าหมาย งานใน Bullet Journal หรือคะแนนอารมณ์ประจำวัน เพื่อดูกราฟแนวโน้มครบทั้ง 6 มิติ'
              )}
            </p>
          </div>
          <div className="flex items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={() => onNavigateTab('planner')}
              className="text-xs font-medium text-[#2F6B4F] dark:text-[#7AC49D] hover:underline"
            >
              {isEn ? 'Log today →' : 'บันทึกข้อมูลวันนี้ →'}
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('garden')}
              className="text-xs font-medium text-[#C26D27] hover:underline"
            >
              {isEn
                ? `Visit Cats (${kpis.totalFood} food)`
                : `ดูแลแมว (${kpis.totalFood} อาหาร)`}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
