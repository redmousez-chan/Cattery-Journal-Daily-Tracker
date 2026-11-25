import { getIsoWeekKey, normalizeTimePeriodSchedule } from '../data/dimensions';
import type {
  DailyTrackerLog,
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

export type GoalPeriodKind = 'day' | 'week' | 'month';

export interface GoalPeriodStatus {
  periodKind: GoalPeriodKind;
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
}

/**
 * Determine whether a goal tracks completion by Day, Week, or Month,
 * sum logged progress across that exact period, and compute completion status.
 */
export function getGoalPeriodStatus(
  goal: Goal,
  dailyLogs: Record<string, DailyTrackerLog>,
  referenceDateKey: string
): GoalPeriodStatus {
  const todayLogged = dailyLogs[referenceDateKey]?.goalProgress?.[goal.id] || 0;
  const todayTarget = Math.max(1, goal.dailyTarget || 1);
  const isMultiPerDay = todayTarget > 1;

  // Determine period kind from goal.frequency
  let periodKind: GoalPeriodKind = 'day';
  if (goal.frequency === 'monthly') {
    periodKind = 'month';
  } else if (goal.frequency === 'weekly_once' || goal.frequency === 'custom_weekly') {
    periodKind = 'week';
  }

  let periodLogged = todayLogged;
  let periodTarget = todayTarget;

  if (periodKind === 'week') {
    const targetWeekKey = getIsoWeekKey(referenceDateKey);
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
    periodTarget = Math.max(1, goal.weeklyTarget ?? fallbackWeekly);
  } else if (periodKind === 'month') {
    const monthPrefix = referenceDateKey.slice(0, 7); // YYYY-MM
    let monthSum = 0;
    for (const [dateKey, log] of Object.entries(dailyLogs || {})) {
      if (dateKey.startsWith(monthPrefix)) {
        monthSum += log?.goalProgress?.[goal.id] || 0;
      }
    }
    periodLogged = monthSum;
    periodTarget = Math.max(1, goal.monthlyTarget ?? todayTarget);
  }

  const isComplete = periodLogged >= periodTarget;
  const progressPct = Math.min(100, Math.round((periodLogged / Math.max(1, periodTarget)) * 100));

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

  return {
    periodKind,
    periodLogged,
    periodTarget,
    todayLogged,
    todayTarget,
    progressPct,
    isComplete,
    isTodayLogged: todayLogged > 0,
    isMultiPerDay,
    doneLabelTh,
    doneLabelEn,
    periodLabelTh,
    periodLabelEn,
  };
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
 * Check whether a goal is dismissed for today via unified state
 * (either `dailyLogs[todayKey].dismissedGoalIds` or `goal.coachDismissedDate`).
 */
export function isGoalDismissedToday(
  goal: Goal,
  dailyLogs: Record<string, DailyTrackerLog>,
  todayKey: string
): boolean {
  if (goal.coachDismissedDate === todayKey) return true;
  const dismissedList = dailyLogs[todayKey]?.dismissedGoalIds;
  return Array.isArray(dismissedList) && dismissedList.includes(goal.id);
}

/**
 * Unified Reminder Engine across Sister Assistant, Dashboard, and Planner:
 * - Never reminds if trackingEnded or reminderDisabled is true
 * - Never reminds if goal is already complete for its current period (day/week/month)
 * - Never reminds if already logged today on a single-count daily/weekly/monthly goal
 *   (multi-count daily goals continue until dailyTarget is reached)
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

  // If logged today and NOT a multi-per-day goal, clear from active reminders until next day
  if (status.isTodayLogged && !status.isMultiPerDay) {
    return false;
  }

  if (ignorePeriodMatch) return true;

  const explicitPeriods = Array.isArray(goal.reminderPeriods) ? goal.reminderPeriods : [];
  if (explicitPeriods.length > 0) {
    if (explicitPeriods.includes(activePeriod)) return true;
    // Also allow 'weekend' chip to show on Sat/Sun if activePeriod is weekend or if checking daytime on weekend
    if (isWeekend && activePeriod === 'weekend' && explicitPeriods.includes('weekend')) {
      return true;
    }
    return false;
  }

  // Fallback for legacy goals with only reminderTime
  const inferred = inferReminderPeriodFromTime(goal.reminderTime, schedule);
  if (inferred) {
    if (activePeriod === 'weekend') {
      const hh = parseReminderHour(goal.reminderTime);
      return hh !== null ? Math.abs(hh - currentHour) <= 2 : true;
    }
    return inferred === activePeriod;
  }

  // Legacy goals with neither reminderPeriods nor reminderTime: show gently outside early morning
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
