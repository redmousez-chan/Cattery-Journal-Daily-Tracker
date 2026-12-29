import { getLogicalTodayKey } from './logicalDate';
import type { CustomDayStartSettings } from '../types/journal';
import type { FocusAmbientSoundId } from './focusAmbientAudio';

function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y || 2026, (m || 1) - 1, (d || 1) + deltaDays);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export type FocusTimerMode = 'stopwatch' | 'countdown' | 'pomodoro';

export interface FocusSessionRecord {
  id: string;
  dateKey: string; // YYYY-MM-DD (logical date)
  startedAt: string; // ISO
  endedAt: string; // ISO
  mode: FocusTimerMode;
  plannedSeconds: number;
  actualSeconds: number;
  completed: boolean;
  wokeEarly?: boolean;
  fishAwarded: number;
  linkedGoalId?: string;
  linkedGoalTitle?: string;
  linkedTodoId?: string;
  linkedTodoTitle?: string;
  catId?: string;
  catName?: string;
  note?: string;
}

export interface FocusPreferences {
  mode: FocusTimerMode;
  countdownMinutes: number;
  pomodoroFocusMinutes: number;
  pomodoroBreakMinutes: number;
  ambientSound: FocusAmbientSoundId;
  ambientVolume: number; // 0..100
  pinnedNote: string;
  preferredCatId?: string;
}

const FOCUS_SESSIONS_STORAGE_KEY = 'cattery_focus_sessions_v1';
const FOCUS_PREFS_STORAGE_KEY = 'cattery_focus_prefs_v1';
const MAX_STORED_SESSIONS = 300;

export const DEFAULT_FOCUS_PREFERENCES: FocusPreferences = {
  mode: 'pomodoro',
  countdownMinutes: 25,
  pomodoroFocusMinutes: 25,
  pomodoroBreakMinutes: 5,
  ambientSound: 'off',
  ambientVolume: 55,
  pinnedNote: '',
  preferredCatId: undefined,
};

export function readFocusSessions(): FocusSessionRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(FOCUS_SESSIONS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is FocusSessionRecord =>
          Boolean(item) &&
          typeof item.id === 'string' &&
          typeof item.dateKey === 'string' &&
          typeof item.actualSeconds === 'number' &&
          Number.isFinite(item.actualSeconds)
      )
      .slice(0, MAX_STORED_SESSIONS);
  } catch {
    return [];
  }
}

export function appendFocusSession(session: FocusSessionRecord): FocusSessionRecord[] {
  const existing = readFocusSessions();
  const next = [session, ...existing].slice(0, MAX_STORED_SESSIONS);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(FOCUS_SESSIONS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }
  return next;
}

export function updateFocusSessionNote(sessionId: string, note: string): FocusSessionRecord[] {
  const trimmed = note.trim().slice(0, 400);
  const existing = readFocusSessions();
  const next = existing.map((s) =>
    s.id === sessionId ? { ...s, note: trimmed || undefined } : s
  );
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(FOCUS_SESSIONS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }
  return next;
}

export function readFocusPreferences(): FocusPreferences {
  if (typeof window === 'undefined') return { ...DEFAULT_FOCUS_PREFERENCES };
  try {
    const raw = window.localStorage.getItem(FOCUS_PREFS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_FOCUS_PREFERENCES };
    const parsed = JSON.parse(raw) as Partial<FocusPreferences>;
    const validMode: FocusTimerMode =
      parsed.mode === 'stopwatch' || parsed.mode === 'countdown' || parsed.mode === 'pomodoro'
        ? parsed.mode
        : DEFAULT_FOCUS_PREFERENCES.mode;
    const validSound: FocusAmbientSoundId =
      parsed.ambientSound === 'rain' ||
      parsed.ambientSound === 'purr' ||
      parsed.ambientSound === 'brown' ||
      parsed.ambientSound === 'off'
        ? parsed.ambientSound
        : DEFAULT_FOCUS_PREFERENCES.ambientSound;
    return {
      mode: validMode,
      countdownMinutes:
        typeof parsed.countdownMinutes === 'number' &&
        parsed.countdownMinutes >= 1 &&
        parsed.countdownMinutes <= 180
          ? Math.round(parsed.countdownMinutes)
          : DEFAULT_FOCUS_PREFERENCES.countdownMinutes,
      pomodoroFocusMinutes:
        typeof parsed.pomodoroFocusMinutes === 'number' &&
        parsed.pomodoroFocusMinutes >= 5 &&
        parsed.pomodoroFocusMinutes <= 120
          ? Math.round(parsed.pomodoroFocusMinutes)
          : DEFAULT_FOCUS_PREFERENCES.pomodoroFocusMinutes,
      pomodoroBreakMinutes:
        typeof parsed.pomodoroBreakMinutes === 'number' &&
        parsed.pomodoroBreakMinutes >= 1 &&
        parsed.pomodoroBreakMinutes <= 45
          ? Math.round(parsed.pomodoroBreakMinutes)
          : DEFAULT_FOCUS_PREFERENCES.pomodoroBreakMinutes,
      ambientSound: validSound,
      ambientVolume:
        typeof parsed.ambientVolume === 'number' && Number.isFinite(parsed.ambientVolume)
          ? Math.max(0, Math.min(100, Math.round(parsed.ambientVolume)))
          : DEFAULT_FOCUS_PREFERENCES.ambientVolume,
      pinnedNote: typeof parsed.pinnedNote === 'string' ? parsed.pinnedNote.slice(0, 120) : '',
      preferredCatId: typeof parsed.preferredCatId === 'string' ? parsed.preferredCatId : undefined,
    };
  } catch {
    return { ...DEFAULT_FOCUS_PREFERENCES };
  }
}

export function saveFocusPreferences(prefs: FocusPreferences): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(FOCUS_PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage errors
  }
}

/**
 * Reward calculation:
 *  - Requires >= 5 minutes (300s) for stopwatch, or full completion for countdown/pomodoro (min 1m).
 *  - Grants 5 fish/treats per 5 focused minutes + gentle completion bonus (+5 for >= 25m).
 *  - Early wake-up earns 0 bonus fish.
 */
export function calculateFocusFishReward(actualSeconds: number, completed: boolean): number {
  if (!completed) return 0;
  const minutes = Math.floor(actualSeconds / 60);
  if (minutes < 5) {
    // Allow custom short countdowns (<5m) only if at least 1 full minute? Prompt states >= 5 min reward threshold.
    return 0;
  }
  const baseFish = Math.floor(minutes / 5) * 5;
  const deepBonus = minutes >= 25 ? 5 : 0;
  return Math.min(120, Math.max(5, baseFish + deepBonus));
}

export interface FocusStatsSummary {
  todaySeconds: number;
  todayMinutes: number;
  todaySessions: number;
  weekSeconds: number;
  weekMinutes: number;
  weekSessions: number;
  totalFishEarned: number;
  dailyBars: Array<{
    dateKey: string;
    minutes: number;
    sessions: number;
    isToday: boolean;
  }>;
}

export function summarizeFocusStats(
  sessions: FocusSessionRecord[],
  customDayStart?: CustomDayStartSettings
): FocusStatsSummary {
  const todayKey = getLogicalTodayKey(customDayStart);
  const last7Keys: string[] = [];
  for (let offset = -6; offset <= 0; offset++) {
    last7Keys.push(shiftDateKey(todayKey, offset));
  }
  const weekKeySet = new Set(last7Keys);

  let todaySeconds = 0;
  let todaySessions = 0;
  let weekSeconds = 0;
  let weekSessions = 0;
  let totalFishEarned = 0;

  const byDay = new Map<string, { seconds: number; sessions: number }>();
  for (const key of last7Keys) {
    byDay.set(key, { seconds: 0, sessions: 0 });
  }

  for (const s of sessions) {
    totalFishEarned += Math.max(0, s.fishAwarded || 0);
    if (s.dateKey === todayKey) {
      todaySeconds += Math.max(0, s.actualSeconds);
      todaySessions += 1;
    }
    if (weekKeySet.has(s.dateKey)) {
      weekSeconds += Math.max(0, s.actualSeconds);
      weekSessions += 1;
      const bucket = byDay.get(s.dateKey);
      if (bucket) {
        bucket.seconds += Math.max(0, s.actualSeconds);
        bucket.sessions += 1;
      }
    }
  }

  return {
    todaySeconds,
    todayMinutes: Math.round(todaySeconds / 60),
    todaySessions,
    weekSeconds,
    weekMinutes: Math.round(weekSeconds / 60),
    weekSessions,
    totalFishEarned,
    dailyBars: last7Keys.map((dateKey) => {
      const bucket = byDay.get(dateKey) || { seconds: 0, sessions: 0 };
      return {
        dateKey,
        minutes: Math.round(bucket.seconds / 60),
        sessions: bucket.sessions,
        isToday: dateKey === todayKey,
      };
    }),
  };
}
