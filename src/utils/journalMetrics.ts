import { doesEntryOccurOnDate, isEntryDoneOnDate } from './recurrence';
import {
  inferHealthConnectMetricForGoal,
  isHealthConnectMetricCompatibleWithUnit,
  isHealthConnectSourceLabel,
  isHourGoalUnit,
  isMinuteGoalUnit,
} from '../services/weatherAndHealth';
import { isDemoModeStored } from '../data/demoSeedData';
import { isActivePersonalGoal } from './goalPeriod';
import type {
  BuJoEntry,
  CalendarEventItem,
  DailyTrackerLog,
  FamilyCalendarItem,
  FinanceTransaction,
  Goal,
  HealthConnectData,
  HealthDataOrigin,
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
  stepsSource: HealthDataOrigin | null;
  sleepMinutes: number | null;
  sleepMinutesOrZero: number;
  sleepHours: number | null;
  sleepHoursOrZero: number;
  sleepSource: HealthDataOrigin | null;
  workoutMinutes: number | null;
  workoutMinutesOrZero: number;
  workoutSource: HealthDataOrigin | null;
  overallSource: 'manual' | 'health_connect' | 'mixed' | 'demo' | null;
  bloodPressure?: string;
  heartRateBpm?: number;
}

export function isDemoHealthSourceLabel(source?: string): boolean {
  if (!source || typeof source !== 'string') return false;
  return /demo|จำลอง|ตัวอย่าง|simulated/i.test(source);
}

export function formatHealthSourceLabel(
  origin: 'manual' | 'health_connect' | 'mixed' | 'demo' | null | undefined,
  isEn = false
): string {
  if (origin === 'manual') {
    return isEn ? 'Manual' : 'กรอกเอง';
  }
  if (origin === 'health_connect') {
    return isEn ? 'Health Connect' : 'ซิงก์จาก Health Connect';
  }
  if (origin === 'mixed') {
    return isEn ? 'Manual + Health Connect' : 'กรอกเอง + Health Connect';
  }
  if (origin === 'demo') {
    return isEn ? 'Demo Data' : 'ข้อมูลจำลอง';
  }
  return '';
}

function isHourLikeUnit(unit?: string): boolean {
  const u = (unit || '').trim().toLowerCase();
  return /ชั่วโมง|ชม\.?|hour|hrs?\b|\bh\b/i.test(u);
}

/**
 * Single Source of Truth for resolving a day's effective health metrics
 * across DashboardView, WeeklyInsightsModule, weekendWeeklySummary,
 * TimeAssistantModal, ManualHealthEntryModal, and HistoryInsightsModal.
 * - Strictly blocks demo-origin health records when not actively in Demo Mode.
 * - Reconciles health goal progress (steps, sleep, workout) with manual/Health Connect metrics.
 */
export function getEffectiveDailyHealthMetrics(
  dateKey: string,
  dailyLogs?: Record<string, DailyTrackerLog>,
  healthData?: HealthConnectData,
  goals?: Goal[],
  options?: { allowDemo?: boolean }
): EffectiveDailyHealthMetrics {
  const allowDemo = options?.allowDemo ?? isDemoModeStored();
  const hcRec = healthData?.recordsByDate?.[dateKey];
  const log = dailyLogs?.[dateKey];
  const isDemoHealthRecord =
    hcRec?.sourceOrigin === 'demo' ||
    isDemoHealthSourceLabel(hcRec?.source) ||
    isDemoHealthSourceLabel(healthData?.primarySource);

  const resolveMins = (src?: { sleepMinutes?: number; sleepHours?: number } | null): number | null => {
    if (!src) return null;
    if (
      typeof src.sleepMinutes === 'number' &&
      Number.isFinite(src.sleepMinutes) &&
      src.sleepMinutes > 0 &&
      src.sleepMinutes <= 1440
    ) {
      return Math.round(src.sleepMinutes);
    }
    if (
      typeof src.sleepHours === 'number' &&
      Number.isFinite(src.sleepHours) &&
      src.sleepHours > 0 &&
      src.sleepHours <= 24
    ) {
      return Math.round(src.sleepHours * 60);
    }
    return null;
  };

  // --- GOAL-LOGGED HEALTH FALLBACK (Single Source of Truth with Daily Goals) ---
  let goalStepsTotal = 0;
  let goalSleepMinsMax = 0;
  let goalWorkoutMinsTotal = 0;
  if (Array.isArray(goals) && goals.length > 0 && log?.goalProgress) {
    for (const g of goals) {
      if (!isActivePersonalGoal(g)) continue;
      const logged = Number(log.goalProgress[g.id] || 0);
      if (!Number.isFinite(logged) || logged <= 0) continue;
      const metric = inferHealthConnectMetricForGoal(g);
      if (!metric || !isHealthConnectMetricCompatibleWithUnit(metric, g.unit)) continue;
      if (metric === 'steps') {
        goalStepsTotal += Math.round(logged);
      } else if (metric === 'sleep' && (isHourGoalUnit(g.unit) || isMinuteGoalUnit(g.unit))) {
        const mins = isHourLikeUnit(g.unit) ? Math.round(logged * 60) : Math.round(logged);
        if (mins > 0 && mins <= 1440) {
          goalSleepMinsMax = Math.max(goalSleepMinsMax, mins);
        }
      } else if (metric === 'workout' && (isHourGoalUnit(g.unit) || isMinuteGoalUnit(g.unit))) {
        const mins = isHourLikeUnit(g.unit) ? Math.round(logged * 60) : Math.round(logged);
        if (mins > 0 && mins <= 1440) {
          goalWorkoutMinsTotal += mins;
        }
      }
    }
  }

  // --- STEPS ---
  const rawHcSteps =
    typeof hcRec?.steps === 'number' && Number.isFinite(hcRec.steps) && hcRec.steps > 0
      ? Math.round(hcRec.steps)
      : null;
  const rawLogSteps =
    typeof log?.googleFitSteps === 'number' &&
    Number.isFinite(log.googleFitSteps) &&
    log.googleFitSteps > 0
      ? Math.round(log.googleFitSteps)
      : null;

  const logStepsIsDemo =
    log?.stepsDataSource === 'demo' ||
    (log?.healthDataSource === 'demo' && log?.stepsDataSource !== 'manual') ||
    (isDemoHealthSourceLabel(log?.healthConnectSource) && log?.stepsDataSource !== 'manual');
  const hcStepsIsDemo =
    hcRec?.stepsSourceOrigin === 'demo' ||
    (isDemoHealthRecord && hcRec?.stepsSourceOrigin !== 'manual');

  const hcSteps = !allowDemo && hcStepsIsDemo ? null : rawHcSteps;
  const logSteps = !allowDemo && logStepsIsDemo ? null : rawLogSteps;

  const logStepsIsManual =
    !logStepsIsDemo &&
    (log?.stepsDataSource === 'manual' ||
      (logSteps !== null &&
        log?.stepsDataSource !== 'health_connect' &&
        !log?.healthConnectSource &&
        hcSteps === null));
  const hcStepsIsManual =
    !hcStepsIsDemo &&
    (hcRec?.stepsSourceOrigin === 'manual' ||
      (hcRec?.sourceOrigin === 'manual' && hcRec?.stepsSourceOrigin !== 'health_connect'));

  let steps: number | null = null;
  let stepsSource: HealthDataOrigin | null = null;
  if (logStepsIsManual && logSteps !== null) {
    steps = logSteps;
    stepsSource = 'manual';
  } else if (hcSteps !== null) {
    steps = hcSteps;
    stepsSource = hcStepsIsManual ? 'manual' : hcStepsIsDemo ? 'demo' : 'health_connect';
  } else if (logSteps !== null) {
    steps = logSteps;
    stepsSource = logStepsIsDemo
      ? 'demo'
      : log?.stepsDataSource || (log?.healthConnectSource ? 'health_connect' : 'manual');
  } else if (goalStepsTotal > 0) {
    steps = goalStepsTotal;
    stepsSource = 'manual';
  }

  // --- SLEEP ---
  const rawHcSleepMins = resolveMins(hcRec);
  const rawLogSleepMins = resolveMins(log);

  const logSleepIsDemo =
    log?.sleepDataSource === 'demo' ||
    (log?.healthDataSource === 'demo' && log?.sleepDataSource !== 'manual') ||
    (isDemoHealthSourceLabel(log?.sleepSource) && log?.sleepDataSource !== 'manual') ||
    (isDemoHealthSourceLabel(log?.healthConnectSource) && log?.sleepDataSource !== 'manual');
  const hcSleepIsDemo =
    hcRec?.sleepSourceOrigin === 'demo' ||
    (isDemoHealthRecord && hcRec?.sleepSourceOrigin !== 'manual');

  const hcSleepMins = !allowDemo && hcSleepIsDemo ? null : rawHcSleepMins;
  const logSleepMins = !allowDemo && logSleepIsDemo ? null : rawLogSleepMins;

  const logSleepIsManual =
    !logSleepIsDemo &&
    (log?.sleepDataSource === 'manual' ||
      (logSleepMins !== null &&
        log?.sleepDataSource !== 'health_connect' &&
        Boolean(log?.sleepSource) &&
        !isHealthConnectSourceLabel(log?.sleepSource)));
  const hcSleepIsManual =
    !hcSleepIsDemo &&
    (hcRec?.sleepSourceOrigin === 'manual' ||
      (hcRec?.sourceOrigin === 'manual' && hcRec?.sleepSourceOrigin !== 'health_connect'));

  let sleepMinutes: number | null = null;
  let sleepSource: HealthDataOrigin | null = null;
  if (logSleepIsManual && logSleepMins !== null) {
    sleepMinutes = logSleepMins;
    sleepSource = 'manual';
  } else if (hcSleepMins !== null) {
    sleepMinutes = hcSleepMins;
    sleepSource = hcSleepIsManual ? 'manual' : hcSleepIsDemo ? 'demo' : 'health_connect';
  } else if (logSleepMins !== null) {
    sleepMinutes = logSleepMins;
    sleepSource = logSleepIsDemo
      ? 'demo'
      : log?.sleepDataSource ||
        (isHealthConnectSourceLabel(log?.sleepSource) ||
        (!log?.sleepSource && Boolean(log?.healthConnectSource))
          ? 'health_connect'
          : 'manual');
  } else if (goalSleepMinsMax > 0) {
    sleepMinutes = goalSleepMinsMax;
    sleepSource = 'manual';
  }
  const sleepHours = sleepMinutes !== null ? sleepMinutes / 60 : null;

  // --- WORKOUT ---
  const rawHcWorkout =
    typeof hcRec?.workoutMinutes === 'number' &&
    Number.isFinite(hcRec.workoutMinutes) &&
    hcRec.workoutMinutes > 0
      ? Math.round(hcRec.workoutMinutes)
      : null;
  const rawLogWorkout =
    typeof log?.workoutMinutes === 'number' &&
    Number.isFinite(log.workoutMinutes) &&
    log.workoutMinutes > 0
      ? Math.round(log.workoutMinutes)
      : null;

  const logWorkoutIsDemo =
    log?.workoutDataSource === 'demo' ||
    (log?.healthDataSource === 'demo' && log?.workoutDataSource !== 'manual') ||
    (isDemoHealthSourceLabel(log?.healthConnectSource) && log?.workoutDataSource !== 'manual');
  const hcWorkoutIsDemo =
    hcRec?.workoutSourceOrigin === 'demo' ||
    (isDemoHealthRecord && hcRec?.workoutSourceOrigin !== 'manual');

  const hcWorkout = !allowDemo && hcWorkoutIsDemo ? null : rawHcWorkout;
  const logWorkout = !allowDemo && logWorkoutIsDemo ? null : rawLogWorkout;

  const logWorkoutIsManual =
    !logWorkoutIsDemo &&
    (log?.workoutDataSource === 'manual' ||
      (logWorkout !== null &&
        log?.workoutDataSource !== 'health_connect' &&
        !log?.healthConnectSource &&
        hcWorkout === null));
  const hcWorkoutIsManual =
    !hcWorkoutIsDemo &&
    (hcRec?.workoutSourceOrigin === 'manual' ||
      (hcRec?.sourceOrigin === 'manual' && hcRec?.workoutSourceOrigin !== 'health_connect'));

  let workoutMinutes: number | null = null;
  let workoutSource: HealthDataOrigin | null = null;
  if (logWorkoutIsManual && logWorkout !== null) {
    workoutMinutes = logWorkout;
    workoutSource = 'manual';
  } else if (hcWorkout !== null) {
    workoutMinutes = hcWorkout;
    workoutSource = hcWorkoutIsManual ? 'manual' : hcWorkoutIsDemo ? 'demo' : 'health_connect';
  } else if (logWorkout !== null) {
    workoutMinutes = logWorkout;
    workoutSource = logWorkoutIsDemo
      ? 'demo'
      : log?.workoutDataSource || (log?.healthConnectSource ? 'health_connect' : 'manual');
  } else if (goalWorkoutMinsTotal > 0) {
    workoutMinutes = Math.min(1440, goalWorkoutMinsTotal);
    workoutSource = 'manual';
  }

  const activeOrigins = new Set<HealthDataOrigin>();
  if (steps !== null && stepsSource) activeOrigins.add(stepsSource);
  if (sleepMinutes !== null && sleepSource) activeOrigins.add(sleepSource);
  if (workoutMinutes !== null && workoutSource) activeOrigins.add(workoutSource);

  const overallSource: 'manual' | 'health_connect' | 'mixed' | 'demo' | null =
    activeOrigins.size === 0
      ? null
      : activeOrigins.size === 1
      ? Array.from(activeOrigins)[0]
      : activeOrigins.has('demo') && !activeOrigins.has('health_connect')
      ? 'manual'
      : 'mixed';

  const isLogDemoOverall =
    log?.healthDataSource === 'demo' || isDemoHealthSourceLabel(log?.healthConnectSource);
  const bloodPressure =
    (!allowDemo && isDemoHealthRecord ? undefined : hcRec?.bloodPressure) ||
    (!allowDemo && isLogDemoOverall ? undefined : log?.googleFitBloodPressure);
  const rawHcHr =
    !allowDemo && isDemoHealthRecord ? undefined : hcRec?.heartRateBpm;
  const rawLogHr =
    !allowDemo && isLogDemoOverall ? undefined : log?.googleFitHeartRateBpm;
  const heartRateBpm =
    typeof rawHcHr === 'number' && rawHcHr > 0
      ? rawHcHr
      : typeof rawLogHr === 'number' && rawLogHr > 0
      ? rawLogHr
      : undefined;

  return {
    steps,
    stepsOrZero: steps ?? 0,
    stepsSource,
    sleepMinutes,
    sleepMinutesOrZero: sleepMinutes ?? 0,
    sleepHours,
    sleepHoursOrZero: sleepHours ?? 0,
    sleepSource,
    workoutMinutes,
    workoutMinutesOrZero: workoutMinutes ?? 0,
    workoutSource,
    overallSource,
    bloodPressure,
    heartRateBpm,
  };
}

/**
 * Shared predicate for identifying a glass/cup-based water drinking goal
 * (used consistently by logGoalProgress, HistoryInsightsModal, and weekendWeeklySummary).
 */
export function isWaterGlassGoal(goal: Pick<Goal, 'title' | 'unit' | 'dimension' | 'actionPlanTitle'>): boolean {
  const titleAction = `${goal.title || ''} ${goal.actionPlanTitle || ''}`;
  // Reject avoidance/reduction habits (e.g. "งดน้ำหวาน", "ลดชานม", "ไม่ดื่มกาแฟ")
  if (
    /(?:งด|ลด|ไม่ดื่ม|ไม่กิน|เลี่ยง|เลิก|avoid|quit|no\s+|less\s+|cut\s+back)/i.test(titleAction) ||
    /น้ำหวาน|น้ำอัดลม|ชานม|กาแฟ|แอลกอฮอล์|เหล้า|เบียร์|soda|coffee|alcohol|sweet|sugar/i.test(
      titleAction
    )
  ) {
    return false;
  }
  const hay = `${titleAction} ${goal.unit || ''}`;
  const isWater = /น้ำ|ดื่ม|water|hydrat/i.test(hay);
  const isGlassUnit = /แก้ว|glass|cup/i.test(goal.unit || '');
  return isWater && isGlassUnit;
}

/**
 * Single Source of Truth for a day's water intake (in glasses).
 * Reconciles `dailyLogs[dateKey].waterGlasses` with active water-glass goal progress
 * so HistoryInsightsModal charts and weekly summaries never show 0 when water goals are logged.
 */
export function getEffectiveDailyWaterGlasses(
  dateKey: string,
  dailyLogs?: Record<string, DailyTrackerLog>,
  goals?: Goal[]
): number {
  const log = dailyLogs?.[dateKey];
  let goalWaterTotal = 0;
  let hasActiveWaterGoal = false;

  if (Array.isArray(goals) && goals.length > 0) {
    for (const g of goals) {
      if (!isActivePersonalGoal(g) || !isWaterGlassGoal(g)) continue;
      hasActiveWaterGoal = true;
      const logged = Number(log?.goalProgress?.[g.id] || 0);
      if (Number.isFinite(logged) && logged > 0) {
        goalWaterTotal += Math.round(logged);
      }
    }
  }

  const rawLogWater =
    typeof log?.waterGlasses === 'number' && Number.isFinite(log.waterGlasses) && log.waterGlasses >= 0
      ? Math.round(log.waterGlasses)
      : null;

  if (goalWaterTotal > 0) {
    return rawLogWater !== null ? Math.max(rawLogWater, goalWaterTotal) : goalWaterTotal;
  }
  if (rawLogWater !== null) {
    return rawLogWater;
  }
  return hasActiveWaterGoal ? 0 : 0;
}

