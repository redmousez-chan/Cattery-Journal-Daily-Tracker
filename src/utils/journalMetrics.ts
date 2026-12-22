import { doesEntryOccurOnDate, isEntryDoneOnDate } from './recurrence';
import type {
  BuJoEntry,
  CalendarEventItem,
  DailyTrackerLog,
  FamilyCalendarItem,
  FinanceTransaction,
  HealthConnectData,
  TodoItem,
} from '../types/journal';

/**
 * Single Source of Truth for Daily Journal Notes across DashboardView,
 * PlannerView, and DailyDiaryView.
 * Uses `doesEntryOccurOnDate` (supports recurring notes) and excludes
 * task / priority / event items and canceled entries.
 */
export function getDailyJournalNotes(entries: BuJoEntry[], dateKey: string): BuJoEntry[] {
  if (!Array.isArray(entries) || !dateKey) return [];
  return entries.filter(
    (e) =>
      doesEntryOccurOnDate(e, dateKey) &&
      e.type !== 'task' &&
      e.type !== 'priority' &&
      e.type !== 'event' &&
      e.status !== 'canceled'
  );
}

/**
 * Single Source of Truth for whether a BuJo entry is an active/pending
 * reminder or event on `dateKey` (excludes canceled, migrated, and already-done items).
 */
export function isPendingReminderOrEventEntry(entry: BuJoEntry, dateKey: string): boolean {
  if (!entry || !dateKey) return false;
  if (entry.status === 'canceled' || entry.status === 'migrated') return false;
  if (!doesEntryOccurOnDate(entry, dateKey)) return false;
  if (isEntryDoneOnDate(entry, dateKey)) return false;
  return entry.type === 'event' || Boolean(entry.reminderEnabled);
}

export interface TodayPendingScheduleItem {
  id: string;
  title: string;
  kind: 'event' | 'todo' | 'task';
  timeLabel?: string;
  minutesFromMidnight: number | null;
  priorityRank: number; // lower = higher priority
  minutesUntil: number | null;
}

export interface TodayPendingScheduleSummary {
  tier: 'upcoming_3h' | 'pending_today' | 'empty';
  items: TodayPendingScheduleItem[];
  allPendingItems: TodayPendingScheduleItem[];
  totalPendingCount: number;
  appointmentCount: number;
  taskAndTodoCount: number;
}

function parseClockMinutesSafe(timeStr?: string): number | null {
  if (!timeStr) return null;
  const trimmed = timeStr.trim();
  const match = trimmed.match(/^(\d{1,2}):(\d{2})/);
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (!Number.isFinite(h) || !Number.isFinite(m) || h < 0 || h > 23 || m < 0 || m > 59) {
    return null;
  }
  return h * 60 + m;
}

/**
 * Single Source of Truth for Today's Pending Schedule & To-Do Summary
 * shared across DashboardView, PlannerView, and AppointmentsView.
 */
export function getTodayPendingScheduleSummary(params: {
  calendarEvents?: CalendarEventItem[];
  familyCalendarItems?: FamilyCalendarItem[];
  bujoEntries?: BuJoEntry[];
  todoList?: TodoItem[];
  todayKey: string;
  nowDate?: Date;
}): TodayPendingScheduleSummary {
  const {
    calendarEvents = [],
    familyCalendarItems = [],
    bujoEntries = [],
    todoList = [],
    todayKey,
    nowDate = new Date(),
  } = params;

  const nowMins = nowDate.getHours() * 60 + nowDate.getMinutes();
  const allItems: TodayPendingScheduleItem[] = [];
  const seenKeys = new Set<string>();

  const pushUnique = (item: TodayPendingScheduleItem) => {
    const dedupeKey = `${item.kind}:${item.title.trim().toLowerCase()}:${item.timeLabel || ''}`;
    if (seenKeys.has(dedupeKey)) return;
    seenKeys.add(dedupeKey);
    allItems.push(item);
  };

  // 1. Calendar events today
  for (const ev of calendarEvents) {
    if (ev.date !== todayKey || !ev.title?.trim()) continue;
    const mins = parseClockMinutesSafe(ev.startTime);
    pushUnique({
      id: `cal-${ev.id}`,
      title: ev.title.trim(),
      kind: 'event',
      timeLabel: mins !== null && ev.startTime ? ev.startTime.slice(0, 5) : undefined,
      minutesFromMidnight: mins,
      priorityRank: 1,
      minutesUntil: mins !== null ? mins - nowMins : null,
    });
  }

  // 2. Family shared calendar events today
  for (const ev of familyCalendarItems) {
    if (ev.date !== todayKey || !ev.title?.trim()) continue;
    const mins = parseClockMinutesSafe(ev.time);
    pushUnique({
      id: `famcal-${ev.id}`,
      title: ev.title.trim(),
      kind: 'event',
      timeLabel: mins !== null && ev.time ? ev.time.slice(0, 5) : undefined,
      minutesFromMidnight: mins,
      priorityRank: 1,
      minutesUntil: mins !== null ? mins - nowMins : null,
    });
  }

  // 3. Today's open BuJo tasks, priorities, events & reminders (including recurring routines)
  for (const e of bujoEntries) {
    if (
      !doesEntryOccurOnDate(e, todayKey) ||
      isEntryDoneOnDate(e, todayKey) ||
      e.status === 'canceled' ||
      e.status === 'migrated'
    ) {
      continue;
    }
    if (!(e.type === 'event' || e.type === 'priority' || e.type === 'task' || e.reminderEnabled)) {
      continue;
    }
    const rawTime = e.reminderTime || e.time;
    const mins = parseClockMinutesSafe(rawTime);
    const kind: TodayPendingScheduleItem['kind'] =
      e.type === 'event' || e.reminderEnabled ? 'event' : 'task';
    pushUnique({
      id: `bujo-${e.id}`,
      title: e.content.trim(),
      kind,
      timeLabel: mins !== null && rawTime ? rawTime.slice(0, 5) : undefined,
      minutesFromMidnight: mins,
      priorityRank: e.type === 'priority' ? 0 : kind === 'event' ? 1 : 2,
      minutesUntil: mins !== null ? mins - nowMins : null,
    });
  }

  // 4. Open To-Do list items due today, overdue, or undated
  for (const t of todoList) {
    if (t.done || !t.title?.trim()) continue;
    if (t.dueDate && t.dueDate > todayKey) continue;
    pushUnique({
      id: `todo-${t.id}`,
      title: t.title.trim(),
      kind: 'todo',
      timeLabel: undefined,
      minutesFromMidnight: null,
      priorityRank: t.priority === 'high' ? 0 : t.priority === 'medium' ? 2 : 3,
      minutesUntil: null,
    });
  }

  const appointmentCount = allItems.filter((it) => it.kind === 'event').length;
  const taskAndTodoCount = allItems.length - appointmentCount;

  // Tier 1: Upcoming within the next 3 hours (0..180 mins from now)
  const upcoming3h = allItems
    .filter((it) => it.minutesUntil !== null && it.minutesUntil >= 0 && it.minutesUntil <= 180)
    .sort((a, b) => (a.minutesUntil ?? 999) - (b.minutesUntil ?? 999));

  if (upcoming3h.length > 0) {
    return {
      tier: 'upcoming_3h',
      items: upcoming3h.slice(0, 2),
      allPendingItems: allItems,
      totalPendingCount: allItems.length,
      appointmentCount,
      taskAndTodoCount,
    };
  }

  // Tier 2: Remaining pending items today (upcoming later today first, then priority)
  const remainingPending = [...allItems].sort((a, b) => {
    const aFuture = a.minutesUntil !== null && a.minutesUntil >= 0 ? 0 : 1;
    const bFuture = b.minutesUntil !== null && b.minutesUntil >= 0 ? 0 : 1;
    if (aFuture !== bFuture) return aFuture - bFuture;
    if (aFuture === 0 && a.minutesUntil !== null && b.minutesUntil !== null) {
      return a.minutesUntil - b.minutesUntil;
    }
    if (a.priorityRank !== b.priorityRank) return a.priorityRank - b.priorityRank;
    return 0;
  });

  if (remainingPending.length > 0) {
    return {
      tier: 'pending_today',
      items: remainingPending.slice(0, 2),
      allPendingItems: remainingPending,
      totalPendingCount: remainingPending.length,
      appointmentCount,
      taskAndTodoCount,
    };
  }

  return {
    tier: 'empty',
    items: [],
    allPendingItems: [],
    totalPendingCount: 0,
    appointmentCount: 0,
    taskAndTodoCount: 0,
  };
}

export interface TransactionSummary {
  income: number;
  expense: number;
  saving: number;
  net: number;
  incomeCount: number;
  expenseCount: number;
  savingCount: number;
  totalCount: number;
}

/**
 * Single Source of Truth for Finance Summaries across DashboardView,
 * PlannerLedgerWorkspace, PlannerView, and HistoryInsightsModal (charts + PDF/HTML export).
 */
export function summarizeTransactions(
  transactions: FinanceTransaction[] | undefined | null
): TransactionSummary {
  let income = 0;
  let expense = 0;
  let saving = 0;
  let incomeCount = 0;
  let expenseCount = 0;
  let savingCount = 0;

  if (Array.isArray(transactions)) {
    for (const tx of transactions) {
      if (!tx) continue;
      const amt = Number(tx.amount);
      const safeAmt = Number.isFinite(amt) && amt > 0 ? amt : 0;
      if (tx.type === 'income') {
        income += safeAmt;
        incomeCount += 1;
      } else if (tx.type === 'expense') {
        expense += safeAmt;
        expenseCount += 1;
      } else if (tx.type === 'saving') {
        saving += safeAmt;
        savingCount += 1;
      }
    }
  }

  return {
    income,
    expense,
    saving,
    net: income - expense - saving,
    incomeCount,
    expenseCount,
    savingCount,
    totalCount: incomeCount + expenseCount + savingCount,
  };
}

export interface EffectiveDailyHealthMetrics {
  steps: number | null;
  stepsOrZero: number;
  sleepHours: number | null;
  sleepHoursOrZero: number;
  workoutMinutes: number | null;
  workoutMinutesOrZero: number;
  bloodPressure?: string;
  heartRateBpm?: number;
}

/**
 * Single Source of Truth for resolving a day's effective health metrics
 * across WeeklyInsightsModule, weekendWeeklySummary, and HistoryInsightsModal
 * (both live charts and exported reports).
 * Priority: positive on-device Health Connect reading -> positive DailyTrackerLog fallback.
 */
export function getEffectiveDailyHealthMetrics(
  dateKey: string,
  dailyLogs?: Record<string, DailyTrackerLog>,
  healthData?: HealthConnectData
): EffectiveDailyHealthMetrics {
  const hcRec = healthData?.recordsByDate?.[dateKey];
  const log = dailyLogs?.[dateKey];

  const hcSteps = typeof hcRec?.steps === 'number' && Number.isFinite(hcRec.steps) && hcRec.steps > 0 ? hcRec.steps : null;
  const logSteps =
    typeof log?.googleFitSteps === 'number' && Number.isFinite(log.googleFitSteps) && log.googleFitSteps > 0
      ? log.googleFitSteps
      : null;
  const steps = hcSteps ?? logSteps;

  const hcSleep =
    typeof hcRec?.sleepHours === 'number' && Number.isFinite(hcRec.sleepHours) && hcRec.sleepHours > 0 && hcRec.sleepHours <= 24
      ? hcRec.sleepHours
      : null;
  const logSleep =
    typeof log?.sleepHours === 'number' && Number.isFinite(log.sleepHours) && log.sleepHours > 0 && log.sleepHours <= 24
      ? log.sleepHours
      : null;
  const sleepHours = hcSleep ?? logSleep;

  const hcWorkout =
    typeof hcRec?.workoutMinutes === 'number' && Number.isFinite(hcRec.workoutMinutes) && hcRec.workoutMinutes > 0
      ? hcRec.workoutMinutes
      : null;
  const logWorkout =
    typeof log?.workoutMinutes === 'number' && Number.isFinite(log.workoutMinutes) && log.workoutMinutes > 0
      ? log.workoutMinutes
      : null;
  const workoutMinutes = hcWorkout ?? logWorkout;

  const bloodPressure = hcRec?.bloodPressure || log?.googleFitBloodPressure;
  const heartRateBpm =
    typeof hcRec?.heartRateBpm === 'number' && hcRec.heartRateBpm > 0
      ? hcRec.heartRateBpm
      : typeof log?.googleFitHeartRateBpm === 'number' && log.googleFitHeartRateBpm > 0
      ? log.googleFitHeartRateBpm
      : undefined;

  return {
    steps: steps !== null ? Math.round(steps) : null,
    stepsOrZero: steps !== null ? Math.round(steps) : 0,
    sleepHours: sleepHours !== null ? Number(sleepHours.toFixed(1)) : null,
    sleepHoursOrZero: sleepHours !== null ? Number(sleepHours.toFixed(1)) : 0,
    workoutMinutes: workoutMinutes !== null ? Math.round(workoutMinutes) : null,
    workoutMinutesOrZero: workoutMinutes !== null ? Math.round(workoutMinutes) : 0,
    bloodPressure,
    heartRateBpm,
  };
}
