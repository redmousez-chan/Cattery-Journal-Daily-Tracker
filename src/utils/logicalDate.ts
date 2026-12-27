import type { AppLanguage, CustomDayStartSettings } from '../types/journal';

export const DEFAULT_CUSTOM_DAY_START: CustomDayStartSettings = {
  mode: 'midnight',
  cutoffHour: 4,
};

let activeLogicalDaySettings: CustomDayStartSettings = { ...DEFAULT_CUSTOM_DAY_START };

export function normalizeCustomDayStart(
  raw?: Partial<CustomDayStartSettings> | null
): CustomDayStartSettings {
  const mode =
    raw?.mode === 'custom_hour' || raw?.mode === 'manual_morning' || raw?.mode === 'midnight'
      ? raw.mode
      : 'midnight';
  const rawHour = typeof raw?.cutoffHour === 'number' && Number.isFinite(raw.cutoffHour)
    ? Math.round(raw.cutoffHour)
    : 4;
  const cutoffHour = Math.max(1, Math.min(5, rawHour));
  const manualRolloverConfirmedDate =
    typeof raw?.manualRolloverConfirmedDate === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(raw.manualRolloverConfirmedDate)
      ? raw.manualRolloverConfirmedDate
      : undefined;

  return {
    mode,
    cutoffHour,
    manualRolloverConfirmedDate,
  };
}

export function setActiveLogicalDaySettings(settings?: Partial<CustomDayStartSettings> | null): void {
  activeLogicalDaySettings = normalizeCustomDayStart(settings);
}

export function getActiveLogicalDaySettings(): CustomDayStartSettings {
  return activeLogicalDaySettings;
}

export function formatCalendarDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Central Logical Date Calculator ("เวลาเริ่มต้นวันใหม่สำหรับคนนอนดึก"):
 * - 'midnight': rolls over at 00:00 (standard calendar date).
 * - 'custom_hour': rolls over at user's chosen hour (01:00–05:00). Before that hour, still counts as yesterday.
 * - 'manual_morning': stays on yesterday after midnight until user clicks "ตื่นนอนแล้ว / เริ่มวันใหม่"
 *   (auto-rolls over at 06:00 AM if not clicked).
 */
export function getLogicalTodayDate(
  settings?: Partial<CustomDayStartSettings> | null,
  now: Date = new Date()
): Date {
  const cfg = settings ? normalizeCustomDayStart(settings) : activeLogicalDaySettings;
  const result = new Date(now);
  const hour = result.getHours();

  if (cfg.mode === 'custom_hour') {
    if (hour < cfg.cutoffHour) {
      result.setDate(result.getDate() - 1);
    }
    return result;
  }

  if (cfg.mode === 'manual_morning') {
    const realTodayKey = formatCalendarDateKey(result);
    if (hour < 6 && cfg.manualRolloverConfirmedDate !== realTodayKey) {
      result.setDate(result.getDate() - 1);
    }
    return result;
  }

  // 'midnight' default
  return result;
}

export function getLogicalTodayKey(
  settings?: Partial<CustomDayStartSettings> | null,
  now: Date = new Date()
): string {
  return formatCalendarDateKey(getLogicalTodayDate(settings, now));
}

export function getNextDateKey(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + 1);
  return formatCalendarDateKey(dt);
}

export function getPreviousDateKey(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) - 1);
  return formatCalendarDateKey(dt);
}

export function getLogicalTomorrowKey(
  settings?: Partial<CustomDayStartSettings> | null,
  now: Date = new Date()
): string {
  return getNextDateKey(getLogicalTodayKey(settings, now));
}

/**
 * True when real local clock is past midnight (00:00+) AND logical date is still yesterday.
 */
export function isInLateNightCarryover(
  settings?: Partial<CustomDayStartSettings> | null,
  now: Date = new Date()
): boolean {
  const realKey = formatCalendarDateKey(now);
  const logicalKey = getLogicalTodayKey(settings, now);
  return logicalKey !== realKey;
}

export function getDayStartCutoffLabel(
  settings?: Partial<CustomDayStartSettings> | null,
  lang: AppLanguage = 'th'
): string {
  const cfg = settings ? normalizeCustomDayStart(settings) : activeLogicalDaySettings;
  if (cfg.mode === 'custom_hour') {
    const hh = String(cfg.cutoffHour).padStart(2, '0');
    return lang === 'en' ? `${hh}:00` : `${hh}:00 น.`;
  }
  if (cfg.mode === 'manual_morning') {
    return lang === 'en' ? '06:00 or Morning Check-in' : '06:00 น. (หรือเมื่อกดเริ่มวันใหม่)';
  }
  return lang === 'en' ? '00:00' : '00:00 น.';
}

export function getWeekdayName(date: Date, lang: AppLanguage = 'th'): string {
  if (lang === 'en') {
    return date.toLocaleDateString('en-US', { weekday: 'long' });
  }
  const days = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];
  return days[date.getDay()] || '';
}
