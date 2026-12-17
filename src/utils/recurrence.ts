import type {
  AppLanguage,
  BuJoEntry,
  BuJoRecurrenceEndType,
  BuJoRecurrenceFreq,
} from '../types/journal';

export const REMIND_BEFORE_OPTIONS: Array<{
  minutes: number;
  labelTh: string;
  labelEn: string;
  shortTh: string;
  shortEn: string;
}> = [
  { minutes: 0, labelTh: 'ตรงเวลา', labelEn: 'At time of event', shortTh: 'ตรงเวลา', shortEn: 'On time' },
  { minutes: 10, labelTh: 'ล่วงหน้า 10 นาที', labelEn: '10 minutes before', shortTh: 'ก่อน 10 น.', shortEn: '10m before' },
  { minutes: 30, labelTh: 'ล่วงหน้า 30 นาที', labelEn: '30 minutes before', shortTh: 'ก่อน 30 น.', shortEn: '30m before' },
  { minutes: 60, labelTh: 'ล่วงหน้า 1 ชั่วโมง', labelEn: '1 hour before', shortTh: 'ก่อน 1 ชม.', shortEn: '1h before' },
  { minutes: 1440, labelTh: 'ล่วงหน้า 1 วัน', labelEn: '1 day before', shortTh: 'ก่อน 1 วัน', shortEn: '1d before' },
];

export const RECURRENCE_WEEKDAY_OPTIONS: Array<{
  dayIndex: number; // 0=Sun..6=Sat
  shortTh: string;
  shortEn: string;
}> = [
  { dayIndex: 1, shortTh: 'จ', shortEn: 'Mon' },
  { dayIndex: 2, shortTh: 'อ', shortEn: 'Tue' },
  { dayIndex: 3, shortTh: 'พ', shortEn: 'Wed' },
  { dayIndex: 4, shortTh: 'พฤ', shortEn: 'Thu' },
  { dayIndex: 5, shortTh: 'ศ', shortEn: 'Fri' },
  { dayIndex: 6, shortTh: 'ส', shortEn: 'Sat' },
  { dayIndex: 0, shortTh: 'อา', shortEn: 'Sun' },
];

export function parseLocalYmd(ymd: string | undefined): { y: number; m: number; d: number } | null {
  if (!ymd || !/^\d{4}-\d{2}-\d{2}$/.test(ymd.trim())) return null;
  const [y, m, d] = ymd.trim().split('-').map(Number);
  if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) return null;
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  return { y, m, d };
}

export function formatLocalYmd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function addDaysYmd(ymd: string, deltaDays: number): string {
  const parts = parseLocalYmd(ymd);
  if (!parts) return ymd;
  const dt = new Date(parts.y, parts.m - 1, parts.d, 12, 0, 0, 0);
  dt.setDate(dt.getDate() + deltaDays);
  return formatLocalYmd(dt);
}

export function getWeekdayOfYmd(ymd: string): number {
  const parts = parseLocalYmd(ymd);
  if (!parts) return 0;
  return new Date(parts.y, parts.m - 1, parts.d, 12, 0, 0, 0).getDay();
}

function diffDaysYmd(startYmd: string, endYmd: string): number {
  const s = parseLocalYmd(startYmd);
  const e = parseLocalYmd(endYmd);
  if (!s || !e) return -1;
  // Use UTC midnight for pure calendar-day difference without DST drift
  const sMs = Date.UTC(s.y, s.m - 1, s.d);
  const eMs = Date.UTC(e.y, e.m - 1, e.d);
  return Math.round((eMs - sMs) / 86400000);
}

function daysInMonth(year: number, month1To12: number): number {
  return new Date(year, month1To12, 0).getDate();
}

export function isRecurringEntry(
  entry: Pick<BuJoEntry, 'recurrenceFreq'> | null | undefined
): boolean {
  return Boolean(entry && entry.recurrenceFreq && entry.recurrenceFreq !== 'none');
}

export function getEntryAnchorDate(entry: Pick<BuJoEntry, 'date' | 'reminderDate'>): string {
  if (entry.date && parseLocalYmd(entry.date)) return entry.date;
  if (entry.reminderDate && parseLocalYmd(entry.reminderDate)) return entry.reminderDate;
  return formatLocalYmd(new Date());
}

/**
 * Counts how many weekly occurrences fall inclusively in [startYmd .. targetYmd]
 * when targetYmd is itself a matching weekday.
 */
function countWeeklyOccurrencesUpTo(
  startYmd: string,
  targetYmd: string,
  weekdays: number[]
): number {
  const totalSpanDays = diffDaysYmd(startYmd, targetYmd);
  if (totalSpanDays < 0) return 0;
  const uniqueDays = Array.from(new Set(weekdays.filter((d) => d >= 0 && d <= 6)));
  if (uniqueDays.length === 0) return 0;

  const fullWeeks = Math.floor((totalSpanDays + 1) / 7);
  const remainder = (totalSpanDays + 1) % 7;
  let count = fullWeeks * uniqueDays.length;

  const startDow = getWeekdayOfYmd(startYmd);
  for (let i = 0; i < remainder; i++) {
    const dow = (startDow + i) % 7;
    if (uniqueDays.includes(dow)) {
      count += 1;
    }
  }
  return count;
}

/**
 * Determines whether a BuJoEntry (single or recurring) appears on `targetDateKey` (YYYY-MM-DD).
 */
export function doesEntryOccurOnDate(entry: BuJoEntry, targetDateKey: string): boolean {
  if (!targetDateKey) return false;
  if (!isRecurringEntry(entry)) {
    return entry.date === targetDateKey;
  }

  if (entry.status === 'canceled') return false;

  const startYmd = getEntryAnchorDate(entry);
  if (targetDateKey < startYmd) return false;

  const endType: BuJoRecurrenceEndType = entry.recurrenceEndType || 'never';
  if (endType === 'until' && entry.recurrenceUntil && targetDateKey > entry.recurrenceUntil) {
    return false;
  }

  const maxCount =
    endType === 'count' ? Math.max(1, Math.floor(entry.recurrenceCount || 1)) : Infinity;

  const freq: BuJoRecurrenceFreq = entry.recurrenceFreq || 'none';

  if (freq === 'daily') {
    const delta = diffDaysYmd(startYmd, targetDateKey);
    if (delta < 0) return false;
    const occurrenceNumber = delta + 1;
    return occurrenceNumber <= maxCount;
  }

  if (freq === 'weekly') {
    const allowedDays =
      entry.recurrenceWeekdays && entry.recurrenceWeekdays.length > 0
        ? entry.recurrenceWeekdays
        : [getWeekdayOfYmd(startYmd)];
    const targetDow = getWeekdayOfYmd(targetDateKey);
    if (!allowedDays.includes(targetDow)) return false;
    if (endType === 'count') {
      const occIndex = countWeeklyOccurrencesUpTo(startYmd, targetDateKey, allowedDays);
      return occIndex >= 1 && occIndex <= maxCount;
    }
    return true;
  }

  if (freq === 'monthly') {
    const s = parseLocalYmd(startYmd);
    const t = parseLocalYmd(targetDateKey);
    if (!s || !t) return false;
    const monthsDiff = (t.y - s.y) * 12 + (t.m - s.m);
    if (monthsDiff < 0) return false;
    const expectedDay = Math.min(s.d, daysInMonth(t.y, t.m));
    if (t.d !== expectedDay) return false;
    const occurrenceNumber = monthsDiff + 1;
    return occurrenceNumber <= maxCount;
  }

  return entry.date === targetDateKey;
}

/**
 * Checks whether an entry is considered completed on a given dateKey.
 * Recurring entries track per-day completion in `completedDates` so future occurrences stay open.
 */
export function isEntryDoneOnDate(entry: BuJoEntry, targetDateKey: string): boolean {
  if (isRecurringEntry(entry)) {
    return Boolean(entry.completedDates?.includes(targetDateKey));
  }
  return entry.status === 'done';
}

export function parseClockHhMm(
  hhmm: string | undefined,
  fallbackHour = 9,
  fallbackMin = 0
): { hour: number; minute: number } {
  if (!hhmm || !/^\d{1,2}:\d{2}/.test(hhmm.trim())) {
    return { hour: fallbackHour, minute: fallbackMin };
  }
  const [h, m] = hhmm.trim().split(':').map(Number);
  return {
    hour: Number.isFinite(h) ? Math.min(23, Math.max(0, h)) : fallbackHour,
    minute: Number.isFinite(m) ? Math.min(59, Math.max(0, m)) : fallbackMin,
  };
}

/**
 * Computes the exact local Date when a notification should fire for a given occurrence date,
 * subtracting `remindBeforeMinutes` (0, 10, 30, 60, 1440).
 */
export function computeOccurrenceFireDate(
  occurrenceDateKey: string,
  reminderTime?: string,
  remindBeforeMinutes?: number
): Date | null {
  const parts = parseLocalYmd(occurrenceDateKey);
  if (!parts) return null;
  const { hour, minute } = parseClockHhMm(reminderTime, 9, 0);
  const dt = new Date(parts.y, parts.m - 1, parts.d, hour, minute, 0, 0);
  const offsetMins = Number.isFinite(remindBeforeMinutes)
    ? Math.max(0, Math.floor(remindBeforeMinutes || 0))
    : 0;
  if (offsetMins > 0) {
    dt.setMinutes(dt.getMinutes() - offsetMins);
  }
  return Number.isFinite(dt.getTime()) ? dt : null;
}

export interface ScheduledOccurrenceNotification {
  entry: BuJoEntry;
  occurrenceDateKey: string;
  fireAt: Date;
  scheduledTime: string;
  remindBeforeMinutes: number;
}

/**
 * Generates upcoming notification fire dates for a reminder-enabled BuJoEntry
 * within `(nowMs + 15s, nowMs + horizonDays]`.
 */
export function getUpcomingNotificationOccurrences(
  entry: BuJoEntry,
  nowMs: number,
  horizonDays = 14,
  maxPerEntry = 14
): ScheduledOccurrenceNotification[] {
  if (!entry.reminderEnabled || entry.status === 'canceled') return [];

  const remindBefore = Math.max(0, Math.floor(entry.remindBeforeMinutes || 0));
  const scheduledTime = entry.reminderTime || entry.time || '09:00';
  const minMs = nowMs + 15_000;
  const maxMs = nowMs + horizonDays * 86400_000;
  const results: ScheduledOccurrenceNotification[] = [];

  if (!isRecurringEntry(entry)) {
    if (entry.status === 'done') return [];
    const targetDate = entry.reminderDate || entry.date;
    const fireAt = computeOccurrenceFireDate(targetDate, scheduledTime, remindBefore);
    if (fireAt && fireAt.getTime() > minMs && fireAt.getTime() <= maxMs) {
      results.push({
        entry,
        occurrenceDateKey: targetDate,
        fireAt,
        scheduledTime,
        remindBeforeMinutes: remindBefore,
      });
    }
    return results;
  }

  const todayYmd = formatLocalYmd(new Date(nowMs));
  // Scan from yesterday to horizonDays + 2 to account for "1 day before" advance alerts
  for (let offset = -1; offset <= horizonDays + 2; offset++) {
    if (results.length >= maxPerEntry) break;
    const occDateKey = addDaysYmd(todayYmd, offset);
    if (!doesEntryOccurOnDate(entry, occDateKey)) continue;
    if (isEntryDoneOnDate(entry, occDateKey)) continue;
    const fireAt = computeOccurrenceFireDate(occDateKey, scheduledTime, remindBefore);
    if (!fireAt) continue;
    const fireMs = fireAt.getTime();
    if (fireMs > minMs && fireMs <= maxMs) {
      results.push({
        entry,
        occurrenceDateKey: occDateKey,
        fireAt,
        scheduledTime,
        remindBeforeMinutes: remindBefore,
      });
    }
  }

  return results;
}

export interface DueEntryNotificationMatch {
  entry: BuJoEntry;
  occurrenceDateKey: string;
  fireAt: Date;
  signature: string;
  scheduledTime: string;
  remindBeforeMinutes: number;
}

/**
 * Checks whether an entry has a due notification right now (for the 15s web/in-app poller).
 */
export function findDueEntryNotification(
  entry: BuJoEntry,
  now: Date,
  todayKey: string,
  lastFiredSig?: string
): DueEntryNotificationMatch | null {
  if (!entry.reminderEnabled || entry.status === 'canceled') return null;

  const remindBefore = Math.max(0, Math.floor(entry.remindBeforeMinutes || 0));
  const scheduledTime = entry.reminderTime || entry.time || '09:00';
  const nowMs = now.getTime();

  if (!isRecurringEntry(entry)) {
    if (entry.status === 'done') return null;
    const targetDate = entry.reminderDate || entry.date;
    const fireAt = computeOccurrenceFireDate(targetDate, scheduledTime, remindBefore);
    if (!fireAt) return null;
    const signature = `${targetDate}T${scheduledTime}@-${remindBefore}`;
    if (lastFiredSig === signature) return null;
    const sevenDaysAgoMs = nowMs - 7 * 86400_000;
    if (fireAt.getTime() <= nowMs && fireAt.getTime() >= sevenDaysAgoMs) {
      return {
        entry,
        occurrenceDateKey: targetDate,
        fireAt,
        signature,
        scheduledTime,
        remindBeforeMinutes: remindBefore,
      };
    }
    return null;
  }

  // Recurring entry: check today (and tomorrow in case remindBefore = 1 day)
  const lookaheadDays = remindBefore >= 1440 ? [0, 1] : [0];
  const windowMs = 4 * 3600_000; // Fire within 4 hours of scheduled time on that day
  for (const offset of lookaheadDays) {
    const occDateKey = addDaysYmd(todayKey, offset);
    if (!doesEntryOccurOnDate(entry, occDateKey)) continue;
    if (isEntryDoneOnDate(entry, occDateKey)) continue;
    const fireAt = computeOccurrenceFireDate(occDateKey, scheduledTime, remindBefore);
    if (!fireAt) continue;
    const diff = nowMs - fireAt.getTime();
    if (diff < 0 || diff > windowMs) continue;
    const signature = `${occDateKey}T${scheduledTime}@-${remindBefore}`;
    if (lastFiredSig === signature) continue;
    return {
      entry,
      occurrenceDateKey: occDateKey,
      fireAt,
      signature,
      scheduledTime,
      remindBeforeMinutes: remindBefore,
    };
  }

  return null;
}

export function formatRemindBeforeLabel(
  minutes: number | undefined,
  language: AppLanguage,
  short = false
): string {
  const m = Number.isFinite(minutes) ? Math.max(0, Math.floor(minutes || 0)) : 0;
  const found = REMIND_BEFORE_OPTIONS.find((o) => o.minutes === m);
  if (found) {
    if (short) return language === 'en' ? found.shortEn : found.shortTh;
    return language === 'en' ? found.labelEn : found.labelTh;
  }
  if (m === 0) return language === 'en' ? 'On time' : 'ตรงเวลา';
  if (m >= 1440) {
    const d = Math.round(m / 1440);
    return language === 'en' ? `${d}d before` : `ล่วงหน้า ${d} วัน`;
  }
  if (m >= 60 && m % 60 === 0) {
    const h = m / 60;
    return language === 'en' ? `${h}h before` : `ล่วงหน้า ${h} ชม.`;
  }
  return language === 'en' ? `${m}m before` : `ล่วงหน้า ${m} นาที`;
}

export function formatRecurrenceBadge(
  entry: Pick<
    BuJoEntry,
    | 'recurrenceFreq'
    | 'recurrenceWeekdays'
    | 'recurrenceEndType'
    | 'recurrenceCount'
    | 'recurrenceUntil'
  >,
  language: AppLanguage
): string | null {
  const isEn = language === 'en';
  if (!isRecurringEntry(entry)) return null;

  let base = '';
  if (entry.recurrenceFreq === 'daily') {
    base = isEn ? 'Daily' : 'ทุกวัน';
  } else if (entry.recurrenceFreq === 'weekly') {
    const days = entry.recurrenceWeekdays || [];
    if (days.length > 0 && days.length < 7) {
      const ordered = RECURRENCE_WEEKDAY_OPTIONS.filter((opt) => days.includes(opt.dayIndex))
        .map((opt) => (isEn ? opt.shortEn : opt.shortTh))
        .join(', ');
      base = isEn ? `Weekly (${ordered})` : `ทุกสัปดาห์ (${ordered})`;
    } else {
      base = isEn ? 'Weekly' : 'ทุกสัปดาห์';
    }
  } else if (entry.recurrenceFreq === 'monthly') {
    base = isEn ? 'Monthly' : 'ทุกเดือน';
  }

  if (entry.recurrenceEndType === 'count' && entry.recurrenceCount && entry.recurrenceCount > 0) {
    const unit =
      entry.recurrenceFreq === 'daily'
        ? isEn
          ? 'days'
          : 'วัน'
        : isEn
        ? 'times'
        : 'ครั้ง';
    return `${base} · ${entry.recurrenceCount} ${unit}`;
  }

  if (entry.recurrenceEndType === 'until' && entry.recurrenceUntil) {
    const slashDate = entry.recurrenceUntil.split('-').reverse().join('/');
    return isEn ? `${base} · until ${slashDate}` : `${base} · ถึง ${slashDate}`;
  }

  return base;
}
