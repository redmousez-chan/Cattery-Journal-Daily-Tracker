export const DEFAULT_THEME_SCHEDULE_START = '19:00';
export const DEFAULT_THEME_SCHEDULE_END = '06:00';

export const THEME_SCHEDULE_START_STORAGE_KEY = 'themeScheduleStart';
export const THEME_SCHEDULE_END_STORAGE_KEY = 'themeScheduleEnd';

const HHMM_RE = /^(\d{1,2}):(\d{2})$/;

/**
 * Normalizes a 24-hour clock string to zero-padded "HH:mm" (00:00..23:59).
 */
export function normalizeThemeScheduleTime(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const match = raw.trim().match(HHMM_RE);
  if (!match) return fallback;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (
    !Number.isInteger(hours) ||
    !Number.isInteger(minutes) ||
    hours < 0 ||
    hours > 23 ||
    minutes < 0 ||
    minutes > 59
  ) {
    return fallback;
  }
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

export function parseThemeScheduleMinutes(hhmm: string): number {
  const match = hhmm.trim().match(HHMM_RE);
  if (!match) return 0;
  return Number(match[1]) * 60 + Number(match[2]);
}

/**
 * Evaluates whether `now` falls inside the scheduled Dark Mode window.
 * Properly handles midnight-crossing schedules (e.g., 19:00 -> 06:00 means
 * 19:00..23:59 and 00:00..05:59 are Dark; 06:00..18:59 are Light).
 */
export function isScheduledDarkTime(
  startTime?: string | null,
  endTime?: string | null,
  now: Date = new Date()
): boolean {
  const normalizedStart = normalizeThemeScheduleTime(startTime, DEFAULT_THEME_SCHEDULE_START);
  const normalizedEnd = normalizeThemeScheduleTime(endTime, DEFAULT_THEME_SCHEDULE_END);
  const startMins = parseThemeScheduleMinutes(normalizedStart);
  const endMins = parseThemeScheduleMinutes(normalizedEnd);

  if (startMins === endMins) return false;

  const nowMins = now.getHours() * 60 + now.getMinutes();

  // Overnight schedule crossing midnight (e.g. 19:00 -> 06:00)
  if (startMins > endMins) {
    return nowMins >= startMins || nowMins < endMins;
  }

  // Same-day schedule (e.g. 13:00 -> 17:00)
  return nowMins >= startMins && nowMins < endMins;
}

export function readStoredThemeSchedule(): {
  themeScheduleStart: string;
  themeScheduleEnd: string;
} {
  if (typeof window === 'undefined' || !window.localStorage) {
    return {
      themeScheduleStart: DEFAULT_THEME_SCHEDULE_START,
      themeScheduleEnd: DEFAULT_THEME_SCHEDULE_END,
    };
  }
  try {
    const rawStart = window.localStorage.getItem(THEME_SCHEDULE_START_STORAGE_KEY);
    const rawEnd = window.localStorage.getItem(THEME_SCHEDULE_END_STORAGE_KEY);
    return {
      themeScheduleStart: normalizeThemeScheduleTime(rawStart, DEFAULT_THEME_SCHEDULE_START),
      themeScheduleEnd: normalizeThemeScheduleTime(rawEnd, DEFAULT_THEME_SCHEDULE_END),
    };
  } catch {
    return {
      themeScheduleStart: DEFAULT_THEME_SCHEDULE_START,
      themeScheduleEnd: DEFAULT_THEME_SCHEDULE_END,
    };
  }
}

export function writeStoredThemeSchedule(startTime?: string, endTime?: string): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const normalizedStart = normalizeThemeScheduleTime(startTime, DEFAULT_THEME_SCHEDULE_START);
    const normalizedEnd = normalizeThemeScheduleTime(endTime, DEFAULT_THEME_SCHEDULE_END);
    window.localStorage.setItem(THEME_SCHEDULE_START_STORAGE_KEY, normalizedStart);
    window.localStorage.setItem(THEME_SCHEDULE_END_STORAGE_KEY, normalizedEnd);
  } catch {
    // Ignore storage quota / private mode errors
  }
}
