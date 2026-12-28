import { getIsoWeekKey, normalizeTimePeriodSchedule } from '../data/dimensions';
import type {
  DailyTrackerLog,
  FamilySharedGoal,
  Goal,
  GoalReminderPeriod,
  TimePeriodSchedule,
} from '../types/journal';

export const DONE_WATERMARK_URL =
  '/assets/aistudio/pngtree-done-green-all-over-grunge-vector-png-image_18961136_18e90cfd.png';

export const GOAL_REMINDER_PERIOD_OPTIONS: {
  id: GoalReminderPeriod;
  emoji: string;
  labelTh: string;
  labelEn: string;
}[] = [
  { id: 'morning', emoji: '☀️', labelTh: 'เช้า', labelEn: 'Morning' },
  { id: 'midday', emoji: '🌤️', labelTh: 'กลางวัน', labelEn: 'Midday' },
  { id: 'evening', emoji: '🌇', labelTh: 'เย็น', labelEn: 'Evening' },
  { id: 'night', emoji: '🌙', labelTh: 'ก่อนนอน', labelEn: 'Bedtime' },
  { id: 'weekend', emoji: '📅', labelTh: 'วันหยุดสุดสัปดาห์', labelEn: 'Weekend' },
];

export type GoalPeriodKind = 'cumulative' | 'day' | 'week' | 'month';

export interface GoalPeriodStatus {
  periodKind: GoalPeriodKind;
  trackingMode: 'cumulative' | 'periodic';
  periodKey: string;
  periodLogged: number;
  periodTarget: number;
  todayLogged: number;
  todayTarget: number;
  progressPct: number;
  isComplete: boolean;
  isTodayLogged: boolean;
  isMultiPerDay: boolean;
  doneLabelTh: string;
  doneLabelEn: string;
  periodLabelTh: string;
  periodLabelEn: string;
  frequencyBadgeTh: string;
  frequencyBadgeEn: string;
}

const DISCRETE_COUNT_UNIT_PATTERN =
  /^(ครั้ง|รอบ|เล่ม|แก้ว|บท|ตอน|ชุด|วัน|แผ่น|ชั่วโมง|ชม\.?|times?|sessions?|books?|cups?|glasses?|chapters?|sets?|days?)$/i;

/**
 * Resolve whether a personal goal tracks by Cumulative total or Periodic cycle (Day / Week / Month).
 */
export function resolveGoalTrackingMode(goal: Goal): 'cumulative' | 'periodic' {
  if (goal.trackingMode === 'cumulative') return 'cumulative';
  if (goal.trackingMode === 'periodic') return 'periodic';
  // Legacy goals without explicit trackingMode behave as periodic habits
  return 'periodic';
}

/**
 * True when a goal is a daily single-check habit (1 check per day max),
 * e.g. "เข้านอนก่อน 23:30" (frequency: 'daily', dailyTarget: 1, unit: 'ครั้ง').
 * Prevents duplicate counting across Sister reminders, Sleep/Health Connect auto-link, and manual +1 taps.
 */
export function isDailySingleCheckGoal(goal: Goal): boolean {
  const freq = goal.frequency || 'daily';
  if (freq !== 'daily') return false;
  const trackingMode = resolveGoalTrackingMode(goal);
  const dailyTarget = Math.max(1, Number(goal.dailyTarget) || 1);
  if (trackingMode === 'periodic') {
    const periodTarget = Math.max(1, Number(goal.periodTarget ?? dailyTarget) || 1);
    return periodTarget <= 1;
  }
  return dailyTarget <= 1;
}

/**
 * True when a daily single-check goal has already been logged for `dateKey`.
 */
export function isDailySingleCheckDoneToday(
  goal: Goal,
  dailyLogs: Record<string, DailyTrackerLog>,
  dateKey: string
): boolean {
  if (!isDailySingleCheckGoal(goal)) return false;
  return (dailyLogs[dateKey]?.goalProgress?.[goal.id] || 0) >= 1;
}

/**
 * Determine whether a goal tracks completion by Cumulative total, Day, Week (Monday reset),
 * or Month (1st of month reset), sum logged progress across that exact period,
 * and compute completion status and display labels.
 */
export function getGoalPeriodStatus(
  goal: Goal,
  dailyLogs: Record<string, DailyTrackerLog>,
  referenceDateKey: string
): GoalPeriodStatus {
  const trackingMode = resolveGoalTrackingMode(goal);
  const todayLogged = dailyLogs[referenceDateKey]?.goalProgress?.[goal.id] || 0;
  const todayTarget = Math.max(1, goal.dailyTarget || 1);

  if (trackingMode === 'cumulative') {
    const periodTarget = Math.max(1, Number(goal.totalTarget) || 1);
    const periodLogged = Math.max(0, Number(goal.currentProgress) || 0);
    const isComplete = periodLogged >= periodTarget;
    const progressPct = Math.min(100, Math.max(0, Math.round((periodLogged / periodTarget) * 100)));

    return {
      periodKind: 'cumulative',
      trackingMode: 'cumulative',
      periodKey: 'cumulative',
      periodLogged,
      periodTarget,
      todayLogged,
      todayTarget,
      progressPct,
      isComplete,
      isTodayLogged: todayLogged > 0,
      isMultiPerDay: true,
      doneLabelTh: 'สะสมครบเป้า 100% แล้ว',
      doneLabelEn: '100% target reached',
      periodLabelTh: 'สะสมรวม',
      periodLabelEn: 'Total',
      frequencyBadgeTh: 'เป้าหมายรวม',
      frequencyBadgeEn: 'Cumulative',
    };
  }

  // Periodic frequency goal: determine Day / Week / Month
  let periodKind: 'day' | 'week' | 'month' = 'day';
  if (goal.frequency === 'monthly') {
    periodKind = 'month';
  } else if (goal.frequency === 'weekly_once' || goal.frequency === 'custom_weekly') {
    periodKind = 'week';
  }

  let periodKey = referenceDateKey;
  let periodLogged = todayLogged;
  let periodTarget = Math.max(1, goal.periodTarget ?? todayTarget);

  if (periodKind === 'week') {
    const targetWeekKey = getIsoWeekKey(referenceDateKey);
    periodKey = targetWeekKey;
    let weekSum = 0;
    for (const [dateKey, log] of Object.entries(dailyLogs || {})) {
      if (getIsoWeekKey(dateKey) === targetWeekKey) {
        weekSum += log?.goalProgress?.[goal.id] || 0;
      }
    }
    periodLogged = weekSum;
    const fallbackWeekly =
      goal.frequency === 'custom_weekly'
        ? todayTarget * Math.max(1, goal.daysPerWeek || 1)
        : todayTarget;
    periodTarget = Math.max(1, goal.periodTarget ?? goal.weeklyTarget ?? fallbackWeekly);
  } else if (periodKind === 'month') {
    const monthPrefix = referenceDateKey.slice(0, 7); // YYYY-MM (resets every 1st of month)
    periodKey = monthPrefix;
    let monthSum = 0;
    for (const [dateKey, log] of Object.entries(dailyLogs || {})) {
      if (dateKey.startsWith(monthPrefix)) {
        monthSum += log?.goalProgress?.[goal.id] || 0;
      }
    }
    periodLogged = monthSum;
    periodTarget = Math.max(1, goal.periodTarget ?? goal.monthlyTarget ?? todayTarget);
  }

  const safePeriodLogged = Math.max(0, Number(periodLogged) || 0);
  const safePeriodTarget = Math.max(1, Number(periodTarget) || 1);
  const isComplete = safePeriodLogged >= safePeriodTarget;
  const progressPct = Math.min(
    100,
    Math.max(0, Math.round((safePeriodLogged / safePeriodTarget) * 100))
  );
  const isMultiPerDay = safePeriodTarget > 1;

  const doneLabelTh =
    periodKind === 'month'
      ? 'ครบเป้าเดือนนี้แล้ว'
      : periodKind === 'week'
      ? 'ครบเป้าสัปดาห์นี้แล้ว'
      : 'ครบเป้าวันนี้แล้ว';
  const doneLabelEn =
    periodKind === 'month'
      ? 'Monthly goal done'
      : periodKind === 'week'
      ? 'Weekly goal done'
      : "Today's goal done";

  const periodLabelTh =
    periodKind === 'month' ? 'เดือนนี้' : periodKind === 'week' ? 'สัปดาห์นี้' : 'วันนี้';
  const periodLabelEn =
    periodKind === 'month' ? 'This month' : periodKind === 'week' ? 'This week' : 'Today';

  const frequencyBadgeTh =
    periodKind === 'month' ? 'ต่อเดือน' : periodKind === 'week' ? 'ต่อสัปดาห์' : 'ต่อวัน';
  const frequencyBadgeEn =
    periodKind === 'month' ? 'Monthly' : periodKind === 'week' ? 'Weekly' : 'Daily';

  return {
    periodKind,
    trackingMode: 'periodic',
    periodKey,
    periodLogged: safePeriodLogged,
    periodTarget: safePeriodTarget,
    todayLogged: Math.max(0, Number(todayLogged) || 0),
    todayTarget: periodKind === 'day' ? safePeriodTarget : Math.max(1, Number(todayTarget) || 1),
    progressPct,
    isComplete,
    isTodayLogged: todayLogged > 0,
    isMultiPerDay,
    doneLabelTh,
    doneLabelEn,
    periodLabelTh,
    periodLabelEn,
    frequencyBadgeTh,
    frequencyBadgeEn,
  };
}

export interface GoalTargetSpec {
  trackingMode: 'cumulative' | 'periodic';
  periodKind: GoalPeriodKind;
  targetAmount: number;
  unit: string;
}

/**
 * Single Source of Truth for resolving a goal's canonical frequency cycle & target amount.
 * Prevents weekly/monthly goals (e.g. 4 times/week) from ever being misread as daily targets.
 */
export function getGoalTargetSpec(
  goal: Pick<
    Goal,
    | 'trackingMode'
    | 'frequency'
    | 'periodTarget'
    | 'dailyTarget'
    | 'weeklyTarget'
    | 'monthlyTarget'
    | 'totalTarget'
    | 'daysPerWeek'
    | 'unit'
  >
): GoalTargetSpec {
  const trackingMode = goal.trackingMode === 'cumulative' ? 'cumulative' : 'periodic';
  const unit = (goal.unit || '').trim() || 'ครั้ง';

  if (trackingMode === 'cumulative') {
    return {
      trackingMode: 'cumulative',
      periodKind: 'cumulative',
      targetAmount: Math.max(1, Number(goal.totalTarget) || 1),
      unit,
    };
  }

  if (goal.frequency === 'monthly') {
    return {
      trackingMode: 'periodic',
      periodKind: 'month',
      targetAmount: Math.max(
        1,
        Number(goal.periodTarget ?? goal.monthlyTarget ?? goal.dailyTarget) || 1
      ),
      unit,
    };
  }

  if (goal.frequency === 'weekly_once' || goal.frequency === 'custom_weekly') {
    const fallbackWeekly =
      goal.frequency === 'custom_weekly'
        ? Math.max(1, Number(goal.dailyTarget) || 1) * Math.max(1, Number(goal.daysPerWeek) || 1)
        : Math.max(1, Number(goal.dailyTarget) || 1);
    return {
      trackingMode: 'periodic',
      periodKind: 'week',
      targetAmount: Math.max(
        1,
        Number(goal.periodTarget ?? goal.weeklyTarget ?? fallbackWeekly) || 1
      ),
      unit,
    };
  }

  return {
    trackingMode: 'periodic',
    periodKind: 'day',
    targetAmount: Math.max(1, Number(goal.periodTarget ?? goal.dailyTarget) || 1),
    unit,
  };
}

/**
 * Canonical short cadence label for stat grids (e.g. เป้ารายวัน / เป้ารายสัปดาห์ / เป้ารายเดือน / เป้ารวม).
 */
export function formatGoalFrequencyLabel(
  goal: Pick<
    Goal,
    | 'trackingMode'
    | 'frequency'
    | 'periodTarget'
    | 'dailyTarget'
    | 'weeklyTarget'
    | 'monthlyTarget'
    | 'totalTarget'
    | 'daysPerWeek'
    | 'unit'
  >,
  isEn = false
): string {
  const { periodKind } = getGoalTargetSpec(goal);
  if (periodKind === 'cumulative') return isEn ? 'Total Target' : 'เป้ารวม';
  if (periodKind === 'month') return isEn ? 'Monthly Target' : 'เป้ารายเดือน';
  if (periodKind === 'week') return isEn ? 'Weekly Target' : 'เป้ารายสัปดาห์';
  return isEn ? 'Daily Target' : 'เป้ารายวัน';
}

/**
 * Single Source of Truth for converting a goal's frequency + target + unit into a consistent
 * Thai or English summary across CatDetailModal, GoalDetailModal, GoalsView, HomeGoalQuickModal, etc.
 *
 * Examples (TH):
 * - Daily:   "วันละ 8 แก้ว" / with prefix: "เป้าวันละ 8 แก้ว" (or "ทุกวัน" for 1 วัน)
 * - Weekly:  "สัปดาห์ละ 4 ครั้ง" / with prefix: "เป้าสัปดาห์ละ 4 ครั้ง"
 * - Monthly: "เดือนละ 2 เล่ม" / with prefix: "เป้าเดือนละ 2 เล่ม"
 * - Total:   "รวม 50,000 บาท" / with prefix: "เป้ารวม 50,000 บาท"
 */
export function formatGoalFrequencyTarget(
  goal: Pick<
    Goal,
    | 'trackingMode'
    | 'frequency'
    | 'periodTarget'
    | 'dailyTarget'
    | 'weeklyTarget'
    | 'monthlyTarget'
    | 'totalTarget'
    | 'daysPerWeek'
    | 'unit'
  >,
  isEn = false,
  options?: {
    prefix?: 'target' | 'none';
    style?: 'phrase' | 'slash';
    overrideAmount?: number;
  }
): string {
  const spec = getGoalTargetSpec(goal);
  const amount = Math.max(1, Number(options?.overrideAmount ?? spec.targetAmount) || 1);
  const locale = isEn ? 'en-US' : 'th-TH';
  const formattedAmt = amount.toLocaleString(locale);
  const unit = spec.unit;
  const prefix = options?.prefix ?? 'none';
  const style = options?.style ?? 'phrase';

  if (spec.periodKind === 'cumulative') {
    if (isEn) {
      return prefix === 'target'
        ? `Total target ${formattedAmt} ${unit}`
        : `Total ${formattedAmt} ${unit}`;
    }
    return prefix === 'target'
      ? `เป้ารวม ${formattedAmt} ${unit}`
      : `รวม ${formattedAmt} ${unit}`;
  }

  // If the unit already contains a slash cycle (e.g. "ครั้ง/สัปดาห์"), don't duplicate
  if (unit.includes('/')) {
    if (isEn) {
      return prefix === 'target'
        ? `Target ${formattedAmt} ${unit}`
        : `${formattedAmt} ${unit}`;
    }
    return prefix === 'target' ? `เป้า ${formattedAmt} ${unit}` : `${formattedAmt} ${unit}`;
  }

  const lowerUnit = unit.toLowerCase();
  const isDayUnit = unit === 'วัน' || lowerUnit === 'day' || lowerUnit === 'days';
  const isNightUnit = unit === 'คืน' || lowerUnit === 'night' || lowerUnit === 'nights';

  if (style === 'slash') {
    if (spec.periodKind === 'day' && amount === 1 && (isDayUnit || isNightUnit)) {
      if (isEn) return isNightUnit ? 'Every night' : 'Every day';
      return isNightUnit ? 'ทุกคืน' : 'ทุกวัน';
    }
    const slashSuffix =
      spec.periodKind === 'month'
        ? isEn
          ? '/month'
          : '/เดือน'
        : spec.periodKind === 'week'
        ? isEn
          ? '/week'
          : '/สัปดาห์'
        : isEn
        ? '/day'
        : '/วัน';
    return `${formattedAmt} ${unit}${slashSuffix}`;
  }

  // Natural phrase style
  if (isEn) {
    if (spec.periodKind === 'day' && amount === 1 && (isDayUnit || isNightUnit)) {
      const phrase = isNightUnit ? 'Every night' : 'Every day';
      return prefix === 'target' ? `Target: ${phrase}` : phrase;
    }
    if (prefix === 'target') {
      const label =
        spec.periodKind === 'month'
          ? 'Monthly target'
          : spec.periodKind === 'week'
          ? 'Weekly target'
          : 'Daily target';
      return `${label} ${formattedAmt} ${unit}`;
    }
    const suffix =
      spec.periodKind === 'month' ? '/month' : spec.periodKind === 'week' ? '/week' : '/day';
    return `${formattedAmt} ${unit}${suffix}`;
  }

  if (spec.periodKind === 'day' && amount === 1 && (isDayUnit || isNightUnit)) {
    const phrase = isNightUnit ? 'ทุกคืน' : 'ทุกวัน';
    return prefix === 'target' ? `เป้า${phrase}` : phrase;
  }

  const cadenceTh =
    spec.periodKind === 'month'
      ? 'เดือนละ'
      : spec.periodKind === 'week'
      ? 'สัปดาห์ละ'
      : 'วันละ';
  return prefix === 'target'
    ? `เป้า${cadenceTh} ${formattedAmt} ${unit}`
    : `${cadenceTh} ${formattedAmt} ${unit}`;
}

/**
 * Smart Step Increment tailored to the goal's unit and target size:
 * - Discrete count units (แก้ว, ครั้ง, ชิ้น, ข้อ, วัน) OR target <= 10 -> ALWAYS +1
 * - Minutes (นาที / min) with target 11..60 -> +5 (<= 30) or +10 (31..60); > 60 -> +15
 * - Steps (ก้าว / step) -> +500 (or +100 when target < 500)
 * - Currency (บาท / ฿ / thb) -> +50 (target < 500) or +100 (target >= 500)
 * - Volume (มล. / ml) -> +250 (or +100 when target < 250)
 */
const SMART_UNIT_ONE_PATTERN =
  /^(แก้ว|ครั้ง|ชิ้น|ข้อ|วัน|รอบ|เซต|เล่ม|ตอน|หน้า|glass|glasses|cup|cups|time|times|piece|pieces|item|items|day|days|session|sessions)$/i;

export function getSmartGoalStep(unit: string, target: number): number {
  const safeTarget = Math.max(1, Number(target) || 1);
  const u = (unit || '').trim().toLowerCase();

  // Rule 1: Discrete counts or small target (<= 10, e.g. 3 นาที, 6 แก้ว) -> ALWAYS +1
  if (safeTarget <= 10 || SMART_UNIT_ONE_PATTERN.test(u)) {
    return 1;
  }

  // Rule 2: Minutes (15 - 60 นาที -> +5 or +10)
  if (/นาที|min|minute/.test(u)) {
    if (safeTarget <= 30) return 5;
    if (safeTarget <= 60) return 10;
    return 15;
  }

  // Rule 3: Steps (ก้าว -> +500)
  if (/ก้าว|step/.test(u)) {
    return safeTarget >= 500 ? 500 : 100;
  }

  // Rule 4: Baht / Money (บาท -> +50 or +100)
  if (/บาท|thb|฿|baht/.test(u)) {
    return safeTarget >= 500 ? 100 : 50;
  }

  // Rule 5: Milliliters (มล. / ml -> +250)
  if (/ml|มล/.test(u)) {
    return safeTarget >= 250 ? 250 : 100;
  }

  // Sensible fallback for other numeric units
  if (safeTarget <= 20) return 1;
  if (safeTarget <= 100) return 5;
  if (safeTarget <= 500) return 50;
  return 100;
}

/**
 * Compute the ideal increment when the user Swipes Left ("⬅️ ทำเสร็จแล้ว") on a Personal Goal:
 * - Weekly / Monthly multi-count periodic goals (e.g. 3 ครั้ง ต่อสัปดาห์, 2 เล่ม ต่อเดือน):
 *   increments +1 session per swipe (or single step) so 1/3 -> 2/3 stays active, and 2/3 -> 3/3 moves to Completed!
 * - Daily discrete count goals (e.g. 8 แก้ว ต่อวัน with small count <= 12): +1 per swipe,
 *   while daily duration/step goals (e.g. 30 นาที, 5,000 ก้าว) complete today's remaining target.
 * - Cumulative goals (e.g. เก็บเงิน 50,000 บาท): logs one meaningful step (capped at remaining),
 *   moving to Completed as soon as cumulative total reaches 100%.
 */
export function getGoalSwipeIncrement(
  goal: Goal,
  status: GoalPeriodStatus,
  fallbackStep = 1
): { delta: number; willComplete: boolean } {
  const remaining = Math.max(0, status.periodTarget - status.periodLogged);
  if (remaining <= 0) {
    return { delta: Math.max(1, fallbackStep), willComplete: true };
  }

  const unitTrim = (goal.unit || '').trim();
  const isDiscreteCount = DISCRETE_COUNT_UNIT_PATTERN.test(unitTrim);

  if (status.periodKind === 'cumulative') {
    const baseStep = Math.max(1, fallbackStep);
    const delta = Math.min(remaining, baseStep);
    return { delta, willComplete: status.periodLogged + delta >= status.periodTarget };
  }

  if (status.periodKind === 'week' || status.periodKind === 'month') {
    if (status.periodTarget <= 12 || isDiscreteCount) {
      const delta = Math.min(remaining, 1);
      return { delta, willComplete: status.periodLogged + delta >= status.periodTarget };
    }
    const sessionStep = Math.max(1, Math.min(remaining, fallbackStep));
    return {
      delta: sessionStep,
      willComplete: status.periodLogged + sessionStep >= status.periodTarget,
    };
  }

  // Daily periodic goal
  if (status.periodTarget <= 1) {
    return { delta: remaining, willComplete: true };
  }
  if (isDiscreteCount && status.periodTarget <= 12) {
    const delta = Math.min(remaining, 1);
    return { delta, willComplete: status.periodLogged + delta >= status.periodTarget };
  }
  return { delta: remaining, willComplete: true };
}

/**
 * Compute the current period key & status for a Family Shared Goal
 * (supports both Cumulative total and Periodic daily/weekly/monthly cycles).
 */
export function getFamilyGoalPeriodKey(
  goal: FamilySharedGoal,
  referenceDateKey: string
): string {
  if (goal.trackingMode !== 'periodic') return 'cumulative';
  if (goal.frequency === 'monthly') return referenceDateKey.slice(0, 7);
  if (goal.frequency === 'weekly') return getIsoWeekKey(referenceDateKey);
  return referenceDateKey;
}

export interface FamilyGoalPeriodStatus {
  periodKind: GoalPeriodKind;
  trackingMode: 'cumulative' | 'periodic';
  periodKey: string;
  periodLogged: number;
  periodTarget: number;
  progressPct: number;
  isComplete: boolean;
  periodLabelTh: string;
  periodLabelEn: string;
  doneLabelTh: string;
  doneLabelEn: string;
  frequencyBadgeTh: string;
  frequencyBadgeEn: string;
}

export function getFamilyGoalPeriodStatus(
  goal: FamilySharedGoal,
  referenceDateKey: string
): FamilyGoalPeriodStatus {
  if (goal.trackingMode === 'periodic') {
    const freq = goal.frequency || 'weekly';
    const periodKind: 'day' | 'week' | 'month' =
      freq === 'monthly' ? 'month' : freq === 'weekly' ? 'week' : 'day';
    const periodKey = getFamilyGoalPeriodKey(goal, referenceDateKey);
    const periodLogged = Math.max(0, Number(goal.periodLogs?.[periodKey]) || 0);
    const periodTarget = Math.max(1, Number(goal.periodTarget || goal.dailyStepHint) || 1);
    const isComplete = periodLogged >= periodTarget;
    const progressPct = Math.min(100, Math.max(0, Math.round((periodLogged / periodTarget) * 100)));

    return {
      periodKind,
      trackingMode: 'periodic',
      periodKey,
      periodLogged,
      periodTarget,
      progressPct,
      isComplete,
      periodLabelTh:
        periodKind === 'month' ? 'เดือนนี้' : periodKind === 'week' ? 'สัปดาห์นี้' : 'วันนี้',
      periodLabelEn:
        periodKind === 'month' ? 'This month' : periodKind === 'week' ? 'This week' : 'Today',
      doneLabelTh:
        periodKind === 'month'
          ? 'ครบเป้าเดือนนี้แล้ว'
          : periodKind === 'week'
          ? 'ครบเป้าสัปดาห์นี้แล้ว'
          : 'ครบเป้าวันนี้แล้ว',
      doneLabelEn:
        periodKind === 'month'
          ? 'Monthly goal done'
          : periodKind === 'week'
          ? 'Weekly goal done'
          : "Today's goal done",
      frequencyBadgeTh:
        periodKind === 'month' ? 'ต่อเดือน' : periodKind === 'week' ? 'ต่อสัปดาห์' : 'ต่อวัน',
      frequencyBadgeEn:
        periodKind === 'month' ? 'Monthly' : periodKind === 'week' ? 'Weekly' : 'Daily',
    };
  }

  const periodTarget = Math.max(1, Number(goal.targetTotal) || 1);
  const periodLogged = Math.max(0, Number(goal.currentTotal) || 0);
  const isComplete = Boolean(goal.completed) || periodLogged >= periodTarget;
  const progressPct = Math.min(100, Math.max(0, Math.round((periodLogged / periodTarget) * 100)));

  return {
    periodKind: 'cumulative',
    trackingMode: 'cumulative',
    periodKey: 'cumulative',
    periodLogged,
    periodTarget,
    progressPct,
    isComplete,
    periodLabelTh: 'สะสมรวม',
    periodLabelEn: 'Total',
    doneLabelTh: 'สำเร็จครบ 100% แล้ว',
    doneLabelEn: '100% Completed',
    frequencyBadgeTh: 'เป้าหมายรวม',
    frequencyBadgeEn: 'Cumulative',
  };
}

/**
 * Canonical predicate for active (non-concluded, non-archived) personal goals.
 * Used identically across GoalsView, DashboardView, and Free Plan quota checks.
 */
export function isActivePersonalGoal(
  goal: Pick<Goal, 'trackingEnded' | 'completedAt' | 'completionOutcome'>
): boolean {
  return !goal.trackingEnded && !goal.completedAt && !goal.completionOutcome;
}

/**
 * Canonical predicate for family goals relevant to "Today's Goals (X/Y)" summary:
 * includes ongoing goals (!completed) plus any goal completed on referenceDateKey today.
 */
export function isActiveFamilyGoalForToday(
  goal: FamilySharedGoal,
  referenceDateKey: string
): boolean {
  if (!goal.completed) return true;
  if ((Number(goal.periodLogs?.[referenceDateKey]) || 0) > 0) return true;
  if (goal.completedAt) {
    const dt = new Date(goal.completedAt);
    if (!Number.isNaN(dt.getTime())) {
      const y = dt.getFullYear();
      const m = String(dt.getMonth() + 1).padStart(2, '0');
      const d = String(dt.getDate()).padStart(2, '0');
      if (`${y}-${m}-${d}` === referenceDateKey) return true;
    }
  }
  return false;
}

export interface GoalTodayDisplayProgress {
  periodStatus: GoalPeriodStatus;
  isCumulative: boolean;
  logged: number;
  target: number;
  pct: number;
  isDone: boolean;
  labelTh: string;
  labelEn: string;
}

/**
 * Single Source of Truth for displaying a personal goal's "Today / Current Period" progress
 * across TodayGoalsDeck, UnifiedGoalCard, HomeGoalQuickModal, and GoalDetailModal.
 * For cumulative goals, displays today's progress against dailyTarget rather than overall total.
 */
export function getGoalTodayDisplayProgress(
  goal: Goal,
  dailyLogs: Record<string, DailyTrackerLog>,
  referenceDateKey: string
): GoalTodayDisplayProgress {
  const periodStatus = getGoalPeriodStatus(goal, dailyLogs, referenceDateKey);
  const isCumulative = periodStatus.trackingMode === 'cumulative';
  const logged = Math.max(
    0,
    Number(isCumulative ? periodStatus.todayLogged : periodStatus.periodLogged) || 0
  );
  const target = Math.max(
    1,
    Number(isCumulative ? periodStatus.todayTarget : periodStatus.periodTarget) || 1
  );
  const pct = Math.min(100, Math.max(0, Math.round((logged / target) * 100)));
  const isDone = isCumulative ? logged >= target || periodStatus.isComplete : periodStatus.isComplete;
  const labelTh =
    isCumulative || periodStatus.periodKind === 'day'
      ? 'วันนี้'
      : periodStatus.periodLabelTh;
  const labelEn =
    isCumulative || periodStatus.periodKind === 'day'
      ? 'Today'
      : periodStatus.periodLabelEn;
  return {
    periodStatus,
    isCumulative,
    logged,
    target,
    pct,
    isDone,
    labelTh,
    labelEn,
  };
}

export function getFamilyGoalSwipeIncrement(
  goal: FamilySharedGoal,
  status: FamilyGoalPeriodStatus
): { delta: number; willComplete: boolean } {
  const remaining = Math.max(0, status.periodTarget - status.periodLogged);
  if (remaining <= 0) {
    return { delta: 1, willComplete: true };
  }

  const unitTrim = (goal.unit || '').trim();
  const isDiscreteCount = DISCRETE_COUNT_UNIT_PATTERN.test(unitTrim);

  if (status.periodKind === 'week' || status.periodKind === 'month') {
    if (status.periodTarget <= 12 || isDiscreteCount) {
      const delta = Math.min(remaining, 1);
      return { delta, willComplete: status.periodLogged + delta >= status.periodTarget };
    }
    const step = Math.max(1, Math.min(remaining, goal.dailyStepHint || Math.round(status.periodTarget / 4) || 1));
    return { delta: step, willComplete: status.periodLogged + step >= status.periodTarget };
  }

  if (status.periodKind === 'day') {
    if (status.periodTarget <= 1) return { delta: remaining, willComplete: true };
    if (isDiscreteCount && status.periodTarget <= 12) {
      const delta = Math.min(remaining, 1);
      return { delta, willComplete: status.periodLogged + delta >= status.periodTarget };
    }
    return { delta: remaining, willComplete: true };
  }

  // Cumulative family goal
  const defaultStep =
    goal.dailyStepHint && goal.dailyStepHint > 0
      ? goal.dailyStepHint
      : goal.unit.includes('นาที')
      ? 15
      : goal.unit.includes('กม')
      ? 1
      : goal.targetTotal >= 1000
      ? 100
      : Math.max(1, Math.round(goal.targetTotal / 20));
  const delta = Math.min(remaining, defaultStep);
  return { delta, willComplete: status.periodLogged + delta >= status.periodTarget };
}

/**
 * Helper to parse HH:MM hour safely.
 */
function parseReminderHour(reminderTime?: string): number | null {
  if (!reminderTime) return null;
  const match = reminderTime.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  const hh = Number(match[1]);
  if (Number.isNaN(hh) || hh < 0 || hh > 23) return null;
  return hh;
}

/**
 * Map a clock hour (0-23) to a GoalReminderPeriod using the user's schedule.
 */
export function inferReminderPeriodFromTime(
  reminderTime?: string,
  schedule?: Partial<TimePeriodSchedule>
): GoalReminderPeriod | null {
  const hh = parseReminderHour(reminderTime);
  if (hh === null) return null;
  const { morningStart, middayStart, eveningStart, nightStart } =
    normalizeTimePeriodSchedule(schedule);
  if (hh >= morningStart && hh < middayStart) return 'morning';
  if (hh >= middayStart && hh < eveningStart) return 'midday';
  if (hh >= eveningStart && hh < nightStart) return 'evening';
  return 'night';
}

/**
 * Check whether a personal goal is snoozed for today (snoozedUntil > todayKey,
 * or recorded in today's dismissedGoalIds). Automatically clears once todayKey reaches snoozedUntil.
 */
export function isGoalSnoozedForToday(
  goal: Goal,
  dailyLogs: Record<string, DailyTrackerLog>,
  todayKey: string,
  snoozedGoalsUntil?: Record<string, string>
): boolean {
  const until = goal.snoozedUntil || snoozedGoalsUntil?.[goal.id];
  if (until && until > todayKey) return true;
  const dismissedList = dailyLogs[todayKey]?.dismissedGoalIds;
  return Array.isArray(dismissedList) && dismissedList.includes(goal.id);
}

/**
 * Check whether a goal is dismissed/snoozed for today via unified state.
 */
export function isGoalDismissedToday(
  goal: Goal,
  dailyLogs: Record<string, DailyTrackerLog>,
  todayKey: string,
  snoozedGoalsUntil?: Record<string, string>
): boolean {
  return isGoalSnoozedForToday(goal, dailyLogs, todayKey, snoozedGoalsUntil);
}

/**
 * Check whether a Family Co-op goal is snoozed for today (snoozedUntil > todayKey,
 * or recorded in today's dismissedGoalIds as `family:${goal.id}`).
 */
export function isFamilyGoalSnoozedForToday(
  goal: FamilySharedGoal,
  dailyLogs: Record<string, DailyTrackerLog>,
  todayKey: string,
  snoozedGoalsUntil?: Record<string, string>
): boolean {
  const famKey = `family:${goal.id}`;
  const until = snoozedGoalsUntil?.[famKey] || goal.snoozedUntil;
  if (until && until > todayKey) return true;
  const dismissedList = dailyLogs[todayKey]?.dismissedGoalIds;
  return Array.isArray(dismissedList) && dismissedList.includes(famKey);
}

/**
 * Unified Reminder Engine across Sister Assistant, Dashboard, and Planner:
 * - Never reminds if trackingEnded or reminderDisabled is true
 * - Never reminds if goal is already complete for its current period (day/week/month/cumulative)
 * - Keeps incomplete periodic goals (e.g. 1/3 -> 2/3 times/week) & cumulative goals active until target is reached
 * - Never reminds if dismissed/snoozed today on any screen
 * - Respects chosen `reminderPeriods` (and weekend matching) or falls back to `reminderTime`
 */
export function shouldRemindGoal(options: {
  goal: Goal;
  dailyLogs: Record<string, DailyTrackerLog>;
  todayKey: string;
  activePeriod: GoalReminderPeriod;
  currentHour?: number;
  schedule?: Partial<TimePeriodSchedule>;
  isWeekend?: boolean;
  ignorePeriodMatch?: boolean;
}): boolean {
  const {
    goal,
    dailyLogs,
    todayKey,
    activePeriod,
    currentHour = new Date().getHours(),
    schedule,
    isWeekend,
    ignorePeriodMatch = false,
  } = options;

  if (goal.trackingEnded) return false;
  if (goal.reminderDisabled) return false;
  if (isGoalDismissedToday(goal, dailyLogs, todayKey)) return false;

  const status = getGoalPeriodStatus(goal, dailyLogs, todayKey);
  if (status.isComplete) return false;
  if (isDailySingleCheckDoneToday(goal, dailyLogs, todayKey)) return false;

  if (ignorePeriodMatch) return true;

  const explicitPeriods = Array.isArray(goal.reminderPeriods) ? goal.reminderPeriods : [];
  if (explicitPeriods.length > 0) {
    if (explicitPeriods.includes(activePeriod)) return true;
    if (isWeekend && activePeriod === 'weekend' && explicitPeriods.includes('weekend')) {
      return true;
    }
    return false;
  }

  const inferred = inferReminderPeriodFromTime(goal.reminderTime, schedule);
  if (inferred) {
    if (activePeriod === 'weekend') {
      const hh = parseReminderHour(goal.reminderTime);
      return hh !== null ? Math.abs(hh - currentHour) <= 2 : true;
    }
    return inferred === activePeriod;
  }

  const { middayStart } = normalizeTimePeriodSchedule(schedule);
  return activePeriod !== 'morning' || currentHour >= Math.min(8, middayStart - 1);
}

/**
 * Format a compact human-readable reminder label for Goal Cards & Detail Modal.
 */
export function formatGoalReminderSummary(goal: Goal, isEn: boolean): string {
  if (goal.reminderDisabled) {
    return isEn ? 'Muted' : 'ไม่แจ้งเตือน';
  }
  const periods = Array.isArray(goal.reminderPeriods) ? goal.reminderPeriods : [];
  const periodLabels = periods
    .map((p) => {
      const meta = GOAL_REMINDER_PERIOD_OPTIONS.find((o) => o.id === p);
      if (!meta) return '';
      return isEn ? meta.labelEn : meta.labelTh;
    })
    .filter(Boolean);

  if (periodLabels.length > 0) {
    const joined = periodLabels.join(', ');
    if (goal.reminderTime) {
      return isEn ? `Remind: ${joined} · ${goal.reminderTime}` : `เตือน: ${joined} · ${goal.reminderTime}`;
    }
    return isEn ? `Remind: ${joined}` : `เตือน: ${joined}`;
  }

  if (goal.reminderTime) {
    return isEn ? `Remind: ${goal.reminderTime}` : `เตือน: ${goal.reminderTime}`;
  }

  return isEn ? 'Smart reminder' : 'เตือนอัตโนมัติ';
}
