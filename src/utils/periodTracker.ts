import { formatLocalDateKey } from '../data/dimensions';
import { getLogicalTodayKey } from './logicalDate';
import type {
  AppLanguage,
  PeriodCycleEntry,
  PeriodFlowLevel,
  PeriodTrackerSettings,
} from '../types/journal';

export const DEFAULT_PERIOD_SETTINGS: PeriodTrackerSettings = {
  enabled: true,
  defaultCycleLength: 28,
  defaultPeriodLength: 5,
  remindPeriodDaysBefore: 3,
  remindOvulation: true,
};

export const PERIOD_SYMPTOM_OPTIONS: { id: string; th: string; en: string; emoji: string }[] = [
  { id: 'cramps', th: 'ปวดท้องน้อย', en: 'Cramps', emoji: '😣' },
  { id: 'fatigue', th: 'อ่อนเพลีย', en: 'Fatigue', emoji: '😴' },
  { id: 'backache', th: 'ปวดหลัง', en: 'Backache', emoji: '💆‍♀️' },
  { id: 'mood_swings', th: 'อารมณ์แปรปรวน', en: 'Mood swings', emoji: '🌊' },
  { id: 'bloating', th: 'ท้องอืด', en: 'Bloating', emoji: '🎈' },
  { id: 'headache', th: 'ปวดศีรษะ', en: 'Headache', emoji: '🤕' },
  { id: 'tender_breasts', th: 'คัดตึงหน้าอก', en: 'Tenderness', emoji: '🌸' },
  { id: 'cravings', th: 'อยากของหวาน', en: 'Cravings', emoji: '🍫' },
  { id: 'acne', th: 'สิวฮอร์โมน', en: 'Breakouts', emoji: '✨' },
];

export const PERIOD_FLOW_META: Record<
  PeriodFlowLevel,
  { th: string; en: string; colorHex: string; drops: number }
> = {
  spotting: { th: 'กะปริดกะปรอย', en: 'Spotting', colorHex: '#E8A5B8', drops: 1 },
  light: { th: 'มาน้อย', en: 'Light', colorHex: '#DF7A99', drops: 2 },
  medium: { th: 'ปานกลาง', en: 'Medium', colorHex: '#C44D6D', drops: 3 },
  heavy: { th: 'มามาก', en: 'Heavy', colorHex: '#962849', drops: 4 },
};

export function parseDateKeyToUtcMs(dateKey: string): number {
  if (!dateKey || typeof dateKey !== 'string') return Date.now();
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) return Date.now();
  return Date.UTC(y, (m || 1) - 1, d || 1);
}

export function diffDaysBetweenKeys(startKey: string, endKey: string): number {
  return Math.round((parseDateKeyToUtcMs(endKey) - parseDateKeyToUtcMs(startKey)) / 86400000);
}

export function addDaysToDateKey(dateKey: string, days: number): string {
  const safeKey =
    typeof dateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateKey)
      ? dateKey
      : getLogicalTodayKey();
  const [y, m, d] = safeKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + days);
  return formatLocalDateKey(dt);
}

export function formatShortThaiOrEnDate(dateKey: string, language: AppLanguage): string {
  if (!dateKey || typeof dateKey !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
    return dateKey || '';
  }
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return dt.toLocaleDateString(language === 'en' ? 'en-US' : 'th-TH', {
    day: 'numeric',
    month: 'short',
  });
}

export type CyclePhase =
  | 'unlogged'
  | 'menstrual'
  | 'follicular'
  | 'fertile'
  | 'ovulation'
  | 'luteal'
  | 'late';

export interface CycleHistoryItem {
  entry: PeriodCycleEntry;
  durationDays: number;
  intervalFromPrev?: number;
}

export interface PeriodPredictionSummary {
  hasData: boolean;
  sortedLogs: PeriodCycleEntry[];
  history: CycleHistoryItem[];
  latestCycle: PeriodCycleEntry | null;
  averageCycleLength: number;
  averagePeriodLength: number;
  usedRetrospectiveCycles: number;
  currentCycleDay: number | null;
  currentPhase: CyclePhase;
  nextPeriodStart: string | null;
  nextPeriodEnd: string | null;
  daysUntilNextPeriod: number | null;
  ovulationDate: string | null;
  daysUntilOvulation: number | null;
  fertileWindowStart: string | null;
  fertileWindowEnd: string | null;
  isCurrentlyOnPeriod: boolean;
  isInFertileWindow: boolean;
  isOvulationDay: boolean;
}

export function computePeriodPredictions(
  logs: PeriodCycleEntry[] = [],
  settings: PeriodTrackerSettings = DEFAULT_PERIOD_SETTINGS,
  todayKey = getLogicalTodayKey()
): PeriodPredictionSummary {
  const safeLogs = Array.isArray(logs)
    ? logs.filter((entry) => Boolean(entry && typeof entry.startDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(entry.startDate)))
    : [];
  const sortedLogs = [...safeLogs].sort((a, b) => a.startDate.localeCompare(b.startDate));
  const safeSettings = settings || DEFAULT_PERIOD_SETTINGS;
  const fallbackCycle = Math.min(45, Math.max(20, safeSettings.defaultCycleLength || 28));
  const fallbackPeriod = Math.min(10, Math.max(2, safeSettings.defaultPeriodLength || 5));

  if (sortedLogs.length === 0) {
    return {
      hasData: false,
      sortedLogs: [],
      history: [],
      latestCycle: null,
      averageCycleLength: fallbackCycle,
      averagePeriodLength: fallbackPeriod,
      usedRetrospectiveCycles: 0,
      currentCycleDay: null,
      currentPhase: 'unlogged',
      nextPeriodStart: null,
      nextPeriodEnd: null,
      daysUntilNextPeriod: null,
      ovulationDate: null,
      daysUntilOvulation: null,
      fertileWindowStart: null,
      fertileWindowEnd: null,
      isCurrentlyOnPeriod: false,
      isInFertileWindow: false,
      isOvulationDay: false,
    };
  }

  // Compute retrospective cycle intervals from consecutive period start dates
  const intervals: number[] = [];
  const durations: number[] = [];
  const history: CycleHistoryItem[] = sortedLogs.map((entry, idx) => {
    let intervalFromPrev: number | undefined;
    if (idx > 0) {
      const diff = diffDaysBetweenKeys(sortedLogs[idx - 1].startDate, entry.startDate);
      if (diff >= 18 && diff <= 60) {
        intervalFromPrev = diff;
        intervals.push(diff);
      }
    }
    const rawDur = entry.endDate
      ? diffDaysBetweenKeys(entry.startDate, entry.endDate) + 1
      : fallbackPeriod;
    const durationDays = Math.min(12, Math.max(1, rawDur));
    if (entry.endDate && rawDur >= 2 && rawDur <= 10) {
      durations.push(rawDur);
    }
    return { entry, durationDays, intervalFromPrev };
  });

  // Use up to the last 6 valid intervals for retrospective cycle length prediction
  const recentIntervals = intervals.slice(-6);
  const averageCycleLength =
    recentIntervals.length > 0
      ? Math.round(recentIntervals.reduce((s, n) => s + n, 0) / recentIntervals.length)
      : fallbackCycle;

  const recentDurations = durations.slice(-6);
  const averagePeriodLength =
    recentDurations.length > 0
      ? Math.round(recentDurations.reduce((s, n) => s + n, 0) / recentDurations.length)
      : fallbackPeriod;

  const latestCycle = sortedLogs[sortedLogs.length - 1];
  const latestEnd =
    latestCycle.endDate || addDaysToDateKey(latestCycle.startDate, averagePeriodLength - 1);

  const nextPeriodStart = addDaysToDateKey(latestCycle.startDate, averageCycleLength);
  const nextPeriodEnd = addDaysToDateKey(nextPeriodStart, averagePeriodLength - 1);

  // Standard luteal phase: ovulation occurs ~14 days before the next expected period
  const ovulationDate = addDaysToDateKey(nextPeriodStart, -14);
  const fertileWindowStart = addDaysToDateKey(ovulationDate, -5);
  const fertileWindowEnd = addDaysToDateKey(ovulationDate, 1);

  const daysSinceStart = diffDaysBetweenKeys(latestCycle.startDate, todayKey);
  const currentCycleDay = daysSinceStart >= 0 ? daysSinceStart + 1 : 1;
  const daysUntilNextPeriod = diffDaysBetweenKeys(todayKey, nextPeriodStart);
  const daysUntilOvulation = diffDaysBetweenKeys(todayKey, ovulationDate);

  const isCurrentlyOnPeriod =
    todayKey >= latestCycle.startDate && todayKey <= latestEnd;
  const isOvulationDay = todayKey === ovulationDate;
  const isInFertileWindow =
    todayKey >= fertileWindowStart && todayKey <= fertileWindowEnd;

  let currentPhase: CyclePhase = 'luteal';
  if (isCurrentlyOnPeriod) {
    currentPhase = 'menstrual';
  } else if (daysUntilNextPeriod < 0) {
    currentPhase = 'late';
  } else if (isOvulationDay) {
    currentPhase = 'ovulation';
  } else if (isInFertileWindow) {
    currentPhase = 'fertile';
  } else if (daysUntilOvulation > 0) {
    currentPhase = 'follicular';
  } else {
    currentPhase = 'luteal';
  }

  return {
    hasData: true,
    sortedLogs,
    history: [...history].reverse(),
    latestCycle,
    averageCycleLength,
    averagePeriodLength,
    usedRetrospectiveCycles: recentIntervals.length,
    currentCycleDay,
    currentPhase,
    nextPeriodStart,
    nextPeriodEnd,
    daysUntilNextPeriod,
    ovulationDate,
    daysUntilOvulation,
    fertileWindowStart,
    fertileWindowEnd,
    isCurrentlyOnPeriod,
    isInFertileWindow,
    isOvulationDay,
  };
}

export interface PeriodAssistantAlert {
  kind: 'period_soon' | 'period_due' | 'ovulation_today' | 'fertile_window' | 'menstrual_care';
  titleTh: string;
  titleEn: string;
  messageTh: string;
  messageEn: string;
  accentTone: 'rose' | 'purple' | 'amber';
  nextPeriodDateLabel: string;
  ovulationDateLabel: string;
}

export function isPrePeriodPmsWindow(summary: PeriodPredictionSummary): boolean {
  return Boolean(
    summary.hasData &&
      !summary.isCurrentlyOnPeriod &&
      summary.daysUntilNextPeriod !== null &&
      summary.daysUntilNextPeriod >= 1 &&
      summary.daysUntilNextPeriod <= 7
  );
}

export function getPeriodAssistantAlert(
  logs: PeriodCycleEntry[] = [],
  settings: PeriodTrackerSettings = DEFAULT_PERIOD_SETTINGS,
  todayKey = formatLocalDateKey(),
  language: AppLanguage = 'th'
): PeriodAssistantAlert | null {
  if (!settings.enabled) return null;
  const summary = computePeriodPredictions(logs, settings, todayKey);
  if (!summary.hasData || !summary.nextPeriodStart || !summary.ovulationDate) return null;

  const nextLabel = formatShortThaiOrEnDate(summary.nextPeriodStart, language);
  const ovulLabel = formatShortThaiOrEnDate(summary.ovulationDate, language);

  // 1) Period expected today
  if (summary.daysUntilNextPeriod === 0 && !summary.isCurrentlyOnPeriod) {
    return {
      kind: 'period_due',
      accentTone: 'rose',
      nextPeriodDateLabel: nextLabel,
      ovulationDateLabel: ovulLabel,
      titleTh: `วันนี้ครบกำหนดรอบเดือน (${nextLabel})`,
      titleEn: `Period expected today (${nextLabel})`,
      messageTh:
        'คาดว่าประจำเดือนจะมาวันนี้ค่ะ หากมาแล้วแตะบันทึกวันแรกไว้ได้เลยนะคะ',
      messageEn:
        'Your period is expected today. Tap to log day 1 once it starts.',
    };
  }

  // 2) Upcoming period strictly on 5 days, 3 days, or 1 day before
  if (
    summary.daysUntilNextPeriod !== null &&
    !summary.isCurrentlyOnPeriod &&
    (summary.daysUntilNextPeriod === 5 ||
      summary.daysUntilNextPeriod === 3 ||
      summary.daysUntilNextPeriod === 1)
  ) {
    const d = summary.daysUntilNextPeriod;
    return {
      kind: 'period_soon',
      accentTone: 'rose',
      nextPeriodDateLabel: nextLabel,
      ovulationDateLabel: ovulLabel,
      titleTh:
        d === 1
          ? `พรุ่งนี้คาดว่าประจำเดือนจะมา (${nextLabel})`
          : `อีก ${d} วันคาดว่าประจำเดือนจะมา (${nextLabel})`,
      titleEn:
        d === 1
          ? `Period expected tomorrow (${nextLabel})`
          : `Period expected in ${d} days (${nextLabel})`,
      messageTh:
        d === 1
          ? 'เตรียมของใช้ให้พร้อม ดื่มน้ำอุ่น และพักผ่อนเบาๆ นะคะ'
          : `อีก ${d} วันจะถึงรอบเดือนแล้ว เตรียมตัวล่วงหน้าและดูแลใจให้สบายๆ นะคะ`,
      messageEn:
        d === 1
          ? 'Keep essentials ready, stay hydrated, and rest gently.'
          : `Your next period is estimated in ${d} days (${nextLabel}). Take it easy.`,
    };
  }

  // 3) Ovulation day — strictly 1 single day with a short, concise message
  if (settings.remindOvulation && summary.isOvulationDay) {
    return {
      kind: 'ovulation_today',
      accentTone: 'purple',
      nextPeriodDateLabel: nextLabel,
      ovulationDateLabel: ovulLabel,
      titleTh: `วันนี้คือวันตกไข่ (${ovulLabel})`,
      titleEn: `Estimated Ovulation Day (${ovulLabel})`,
      messageTh: 'วันนี้ตรงกับวันตกไข่ที่คาดการณ์ไว้ค่ะ',
      messageEn: 'Today is your estimated ovulation day.',
    };
  }

  return null;
}

export function getCyclePhaseLabel(phase: CyclePhase, isEn: boolean): string {
  switch (phase) {
    case 'menstrual':
      return isEn ? 'Menstrual Phase' : 'ช่วงมีประจำเดือน';
    case 'follicular':
      return isEn ? 'Follicular Phase' : 'ช่วงหลังหมดประจำเดือน';
    case 'fertile':
      return isEn ? 'Fertile Window' : 'ช่วงเข้าใกล้วันตกไข่';
    case 'ovulation':
      return isEn ? 'Ovulation Day' : 'วันตกไข่ (คาดการณ์)';
    case 'luteal':
      return isEn ? 'Luteal / Pre-Period' : 'ช่วงก่อนมีประจำเดือน';
    case 'late':
      return isEn ? 'Period Overdue' : 'เลยกำหนดรอบเดือน';
    case 'unlogged':
      return isEn ? 'Ready to Track' : 'พร้อมเริ่มบันทึก';
  }
}
