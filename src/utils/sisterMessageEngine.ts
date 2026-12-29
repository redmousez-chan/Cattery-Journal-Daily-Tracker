import { isDemoModeStored } from '../data/demoSeedData';
import { formatSleepDuration, resolveSleepMinutes } from '../services/weatherAndHealth';
import type {
  AppLanguage,
  BuJoEntry,
  CompanionCat,
  DailyTrackerLog,
  FinanceTransaction,
  HealthConnectData,
  OnboardingLifestyleProfile,
  WeatherSnapshot,
} from '../types/journal';
import { computeUnifiedStreakStats } from './milestones';
import { readOnboardingLifestyleProfile } from './onboardingProfile';
import type { EmotionalTone, SisterPeriod } from './sisterPsychology';

export const SISTER_HISTORY_STORAGE_KEY = 'cattery_sister_msg_history_v1';
export const SISTER_REAL_FIRST_ACTIVE_MS_KEY = 'cattery_real_first_active_ms_v1';
const HISTORY_STORAGE_KEY = SISTER_HISTORY_STORAGE_KEY;
const REAL_FIRST_ACTIVE_MS_KEY = SISTER_REAL_FIRST_ACTIVE_MS_KEY;
const RETENTION_DAYS = 14;
// Reject timestamps before 2020-01-01 so null/undefined/0 can never become 1970-01-01
const MIN_VALID_REAL_START_MS = Date.UTC(2020, 0, 1);
const MS_PER_DAY = 1000 * 60 * 60 * 24;

export interface SisterUserContext {
  userName?: string;
  cats?: CompanionCat[];
  dailyLogs?: Record<string, DailyTrackerLog>;
  bujoEntries?: BuJoEntry[];
  transactions?: FinanceTransaction[];
  todayLog?: Partial<DailyTrackerLog> | null;
  healthData?: HealthConnectData;
  weather?: WeatherSnapshot | null;
  completedGoalsToday?: number;
  totalActiveGoals?: number;
  moodScore?: 1 | 2 | 3 | 4 | 5;
  firstActiveDate?: string | number | null;
  isDemoMode?: boolean;
  isPro?: boolean;
  availableCoins?: number;
  ownedCatRoomItemsCount?: number;
  onboardingProfile?: OnboardingLifestyleProfile | null;
}

export interface DynamicSisterMessage {
  primary: string;
  secondary: string;
  comboId: string;
  milestoneId?: string;
}

interface HistoryEntry {
  date: string; // YYYY-MM-DD
  slotKey: string;
  comboId: string;
  p1Id: string;
  p2Id: string;
  p3Id: string;
  milestoneId?: string;
}

interface PersistedMessageStore {
  records: HistoryEntry[];
  visitDates: string[]; // Sorted YYYY-MM-DD dates
  slotCache: Record<string, DynamicSisterMessage & { date: string; weatherSig?: string }>;
  shownMilestones: Record<string, string>; // milestoneId -> dateKey
}

interface PartTemplate<T> {
  id: string;
  toneFit?: EmotionalTone | 'any';
  moodFit?: 1 | 2 | 3 | 4 | 5;
  isEligible?: (ctx: ResolvedContext) => boolean;
  priority?: number;
  render: (ctx: ResolvedContext) => T;
}

interface ResolvedContext {
  dateKey: string;
  period: SisterPeriod;
  tone: EmotionalTone;
  language: AppLanguage;
  isEn: boolean;
  userName: string;
  nameSuffixTh: string;
  nameSuffixEn: string;
  weekdayTh: string;
  weekdayEn: string;
  weatherTempC: number | null;
  weatherConditionTh: string;
  weatherConditionEn: string;
  weatherAreaPhraseTh: string;
  weatherAreaPhraseEn: string;
  weatherSig: string;
  favoriteCatName: string;
  yesterdaySteps: number;
  todaySteps: number;
  todayMoodScore: 1 | 2 | 3 | 4 | 5 | null;
  periodMoodScore: 1 | 2 | 3 | 4 | 5 | null;
  completedGoalsToday: number;
  totalActiveGoals: number;
  yesterdayGoalsCount: number;
  sleepMinutes: number | null;
  sleepHours: number | null;
  totalActiveDays: number;
  consecutiveDays: number;
  realUsageDays: number;
  isDemoMode: boolean;
  daysSinceLastVisit: number | null;
  isPro: boolean;
  coins: number;
  ownedDecorCount: number;
}

const THAI_WEEKDAYS = [
  'วันอาทิตย์',
  'วันจันทร์',
  'วันอังคาร',
  'วันพุธ',
  'วันพฤหัสบดี',
  'วันศุกร์',
  'วันเสาร์',
];

const EN_WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

function parseDateKeyLocal(dateKey: string): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateKey);
  if (!m) return new Date();
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

function formatDateKeyLocal(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function shiftDateKey(dateKey: string, deltaDays: number): string {
  const d = parseDateKeyLocal(dateKey);
  d.setDate(d.getDate() + deltaDays);
  return formatDateKeyLocal(d);
}

function diffDaysBetweenKeys(laterKey: string, earlierKey: string): number {
  const a = parseDateKeyLocal(laterKey);
  const b = parseDateKeyLocal(earlierKey);
  const utcA = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const utcB = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((utcA - utcB) / 86400000);
}

function stableHash(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function loadStore(): PersistedMessageStore {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { records: [], visitDates: [], slotCache: {}, shownMilestones: {} };
    }
    const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) {
      return { records: [], visitDates: [], slotCache: {}, shownMilestones: {} };
    }
    const parsed = JSON.parse(raw) as Partial<PersistedMessageStore>;
    return {
      records: Array.isArray(parsed.records) ? parsed.records : [],
      visitDates: Array.isArray(parsed.visitDates) ? parsed.visitDates : [],
      slotCache:
        parsed.slotCache && typeof parsed.slotCache === 'object' ? parsed.slotCache : {},
      shownMilestones:
        parsed.shownMilestones && typeof parsed.shownMilestones === 'object'
          ? parsed.shownMilestones
          : {},
    };
  } catch {
    return { records: [], visitDates: [], slotCache: {}, shownMilestones: {} };
  }
}

function saveStore(store: PersistedMessageStore, todayKey: string): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const cutoff14 = shiftDateKey(todayKey, -(RETENTION_DAYS - 1));
    const prunedRecords = store.records.filter((r) => r.date >= cutoff14);
    const prunedCache: PersistedMessageStore['slotCache'] = {};
    for (const [k, v] of Object.entries(store.slotCache)) {
      if (v && v.date === todayKey) {
        prunedCache[k] = v;
      }
    }
    const next: PersistedMessageStore = {
      records: prunedRecords.slice(-240),
      visitDates: Array.from(new Set(store.visitDates)).sort().slice(-365),
      slotCache: prunedCache,
      shownMilestones: store.shownMilestones,
    };
    window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota or private-mode errors gracefully
  }
}

function pickFavoriteCatName(cats?: CompanionCat[]): string {
  if (!Array.isArray(cats) || cats.length === 0) return '';
  const activeHomeCats = cats.filter(
    (c) => c.unlocked && !c.isRunaway && !c.archivedRetired && c.name && c.name.trim()
  );
  const pool =
    activeHomeCats.length > 0
      ? activeHomeCats
      : cats.filter((c) => c.unlocked && c.name && c.name.trim());
  if (pool.length === 0) return '';
  const sorted = [...pool].sort((a, b) => {
    const scoreA = (a.xp || 0) * 2 + (a.happiness || 0) + (a.mealsEaten || 0) * 5;
    const scoreB = (b.xp || 0) * 2 + (b.happiness || 0) + (b.mealsEaten || 0) * 5;
    return scoreB - scoreA;
  });
  return sorted[0]?.name?.trim() || '';
}

function parseValidTimestampMs(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === '' || raw === 0 || raw === '0') {
    return null;
  }
  const nowMs = Date.now();
  let ms: number;
  if (typeof raw === 'number') {
    ms = raw;
  } else if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      ms = parseDateKeyLocal(trimmed).getTime();
    } else if (/^\d+$/.test(trimmed)) {
      ms = Number(trimmed);
    } else {
      ms = Date.parse(trimmed);
    }
  } else {
    return null;
  }
  if (!Number.isFinite(ms) || ms < MIN_VALID_REAL_START_MS || ms > nowMs + MS_PER_DAY) {
    return null;
  }
  return ms;
}

function resolveRealStartTimeMs(
  candidateFirstActive: unknown,
  isDemoMode: boolean
): number {
  const nowMs = Date.now();
  let storedMs: number | null = null;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      storedMs = parseValidTimestampMs(window.localStorage.getItem(REAL_FIRST_ACTIVE_MS_KEY));
    }
  } catch {
    storedMs = null;
  }

  const candidateMs = isDemoMode ? null : parseValidTimestampMs(candidateFirstActive);

  let effectiveMs: number | null = storedMs;
  if (candidateMs !== null) {
    effectiveMs = effectiveMs !== null ? Math.min(effectiveMs, candidateMs) : candidateMs;
  }

  if (effectiveMs === null) {
    effectiveMs = nowMs;
  }

  // Persist real start timestamp only outside Demo Mode so Demo data never pollutes real usage
  if (!isDemoMode) {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        if (storedMs === null || effectiveMs < storedMs) {
          window.localStorage.setItem(REAL_FIRST_ACTIVE_MS_KEY, String(effectiveMs));
        }
      }
    } catch {
      // ignore storage errors
    }
  }

  return effectiveMs;
}

function sanitizeShownMilestonesMap(raw: unknown): Record<string, string> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const cleaned: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const key = k.trim();
    if (!key) continue;
    if (typeof v === 'string' && v.trim()) {
      cleaned[key] = v.trim();
    }
  }
  return cleaned;
}

export function readSisterShownMilestones(): Record<string, string> {
  return sanitizeShownMilestonesMap(loadStore().shownMilestones);
}

export interface SisterMessageHistoryBackup {
  records: HistoryEntry[];
  visitDates: string[];
  shownMilestones: Record<string, string>;
}

export function readSisterMessageHistoryForBackup(): SisterMessageHistoryBackup {
  const store = loadStore();
  return {
    records: Array.isArray(store.records) ? store.records : [],
    visitDates: Array.isArray(store.visitDates)
      ? store.visitDates.filter((d): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d))
      : [],
    shownMilestones: sanitizeShownMilestonesMap(store.shownMilestones),
  };
}

export function restoreSisterMessageHistoryFromBackup(
  rawHistory?: unknown,
  fallbackShownMilestones?: Record<string, string> | null
): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const hasHistoryObj = Boolean(rawHistory && typeof rawHistory === 'object' && !Array.isArray(rawHistory));
    const hasFallbackMilestones = Boolean(
      fallbackShownMilestones &&
        typeof fallbackShownMilestones === 'object' &&
        !Array.isArray(fallbackShownMilestones)
    );

    if (!hasHistoryObj && !hasFallbackMilestones) {
      // Legacy backup without shownMilestones/history: clear stale local sister history cleanly
      const emptyStore: PersistedMessageStore = {
        records: [],
        visitDates: [],
        slotCache: {},
        shownMilestones: {},
      };
      window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(emptyStore));
      return;
    }

    const hist = hasHistoryObj ? (rawHistory as Record<string, unknown>) : {};
    const records: HistoryEntry[] = Array.isArray(hist.records)
      ? (hist.records as HistoryEntry[]).filter(
          (r) => r && typeof r === 'object' && typeof r.date === 'string' && typeof r.comboId === 'string'
        )
      : [];
    const visitDates: string[] = Array.isArray(hist.visitDates)
      ? Array.from(
          new Set(
            (hist.visitDates as unknown[]).filter(
              (d): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)
            )
          )
        ).sort()
      : [];
    const shownMilestones: Record<string, string> = {
      ...sanitizeShownMilestonesMap(fallbackShownMilestones),
      ...sanitizeShownMilestonesMap(hist.shownMilestones),
    };

    const next: PersistedMessageStore = {
      records,
      visitDates,
      slotCache: {},
      shownMilestones,
    };
    window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
}

export function writeSisterShownMilestones(
  milestones: Record<string, string> | undefined,
  options?: { merge?: boolean }
): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const incoming = sanitizeShownMilestonesMap(milestones);
    const store = loadStore();
    const nextShown = options?.merge
      ? { ...sanitizeShownMilestonesMap(store.shownMilestones), ...incoming }
      : incoming;
    const next: PersistedMessageStore = {
      ...store,
      slotCache: {},
      shownMilestones: nextShown,
    };
    window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
}

/**
 * Clears cached slot messages and demo-polluted visit history when entering or exiting Demo Mode.
 * Real user `shownMilestones` are strictly preserved unless `clearAllRealMilestones` is explicitly set
 * (for a full user-initiated data reset). Outside Demo Mode transitions, this is a safe no-op.
 */
export function clearDemoMilestoneState(options?: {
  isDemoTransition?: boolean;
  clearAllRealMilestones?: boolean;
}): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;

    if (options?.clearAllRealMilestones) {
      const emptyStore: PersistedMessageStore = {
        records: [],
        visitDates: [],
        slotCache: {},
        shownMilestones: {},
      };
      window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(emptyStore));
      return;
    }

    // Never touch real user's milestone state when Demo Mode is not active/transitioning
    if (!options?.isDemoTransition && !isDemoModeStored()) {
      return;
    }

    const store = loadStore();
    const storedStartMs = parseValidTimestampMs(
      window.localStorage.getItem(REAL_FIRST_ACTIVE_MS_KEY)
    );
    const minRealDateKey = storedStartMs
      ? formatDateKeyLocal(new Date(storedStartMs))
      : formatDateKeyLocal(new Date());
    const cleanedVisits = store.visitDates.filter((d) => d >= minRealDateKey);
    const next: PersistedMessageStore = {
      records: store.records.filter((r) => !r.milestoneId),
      visitDates: cleanedVisits,
      slotCache: {},
      shownMilestones: sanitizeShownMilestonesMap(store.shownMilestones),
    };
    window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
}

function computeVisitStats(
  todayKey: string,
  storedVisitDates: string[],
  realStartDateKey: string,
  isDemoMode: boolean,
  dailyLogs?: Record<string, DailyTrackerLog>,
  bujoEntries?: BuJoEntry[],
  transactions?: FinanceTransaction[]
): {
  totalActiveDays: number;
  consecutiveDays: number;
  daysSinceLastVisit: number | null;
  mergedVisitDates: string[];
} {
  // Unified streak calculation matching Milestones (never counts passive app-open visits as a streak)
  const unified = isDemoMode
    ? { currentStreak: 0, bestStreak: 0, activeDateSet: new Set<string>() }
    : computeUnifiedStreakStats({
        dailyLogs,
        bujoEntries,
        transactions,
        todayKey,
        minDateKey: realStartDateKey,
      });

  const activeDatesSorted = Array.from(unified.activeDateSet).sort();

  // Previous visit strictly before today (used only for gentle welcome-back lines)
  const visitAndActivityDates = new Set<string>(activeDatesSorted);
  for (const d of storedVisitDates) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(d) && d >= realStartDateKey && d < todayKey) {
      visitAndActivityDates.add(d);
    }
  }
  const priorDates = Array.from(visitAndActivityDates)
    .filter((d) => d < todayKey)
    .sort();
  const lastPriorDate = priorDates.length > 0 ? priorDates[priorDates.length - 1] : null;
  const daysSinceLastVisit = lastPriorDate ? diffDaysBetweenKeys(todayKey, lastPriorDate) : null;

  return {
    totalActiveDays: activeDatesSorted.length,
    consecutiveDays: unified.currentStreak,
    daysSinceLastVisit,
    mergedVisitDates: activeDatesSorted,
  };
}

function resolveUserContext(params: {
  dateKey: string;
  period: SisterPeriod;
  tone: EmotionalTone;
  language: AppLanguage;
  userContext?: SisterUserContext;
  store: PersistedMessageStore;
}): { resolved: ResolvedContext; mergedVisitDates: string[] } {
  const { dateKey, period, tone, language, userContext, store } = params;
  const isEn = language === 'en';
  const dateObj = parseDateKeyLocal(dateKey);
  const dow = dateObj.getDay();

  const rawName = (userContext?.userName || '').trim();
  const cleanName =
    rawName && !/^(me|ฉัน|guest|ผู้ใช้)$/i.test(rawName) ? rawName.slice(0, 24) : '';

  const dailyLogs = userContext?.dailyLogs;
  const todayLog = userContext?.todayLog || dailyLogs?.[dateKey] || null;
  const yesterdayKey = shiftDateKey(dateKey, -1);
  const yesterdayLog = dailyLogs?.[yesterdayKey];

  const yesterdaySteps = Math.max(
    typeof yesterdayLog?.googleFitSteps === 'number' ? yesterdayLog.googleFitSteps : 0,
    typeof userContext?.healthData?.recordsByDate?.[yesterdayKey]?.steps === 'number'
      ? userContext.healthData.recordsByDate[yesterdayKey].steps || 0
      : 0
  );

  const todaySteps = Math.max(
    typeof todayLog?.googleFitSteps === 'number' ? todayLog.googleFitSteps : 0,
    typeof userContext?.healthData?.recordsByDate?.[dateKey]?.steps === 'number'
      ? userContext.healthData.recordsByDate[dateKey].steps || 0
      : 0
  );

  const yesterdayGoalsCount = yesterdayLog?.goalProgress
    ? Object.values(yesterdayLog.goalProgress).filter((v) => Number(v) > 0).length
    : 0;

  // Prefer current period's mood check-in if logged; otherwise fall back to today's latest moodScore (never yesterday's)
  const periodMoodScore: 1 | 2 | 3 | 4 | 5 | null =
    todayLog?.moodByPeriod?.[period]?.score ?? null;
  const todayMoodScore: 1 | 2 | 3 | 4 | 5 | null =
    periodMoodScore ?? userContext?.moodScore ?? todayLog?.moodScore ?? null;

  const rawWeatherSnap = userContext?.weather || todayLog?.weatherSnapshot || null;
  const hasValidLiveWeather = Boolean(
    rawWeatherSnap &&
      typeof rawWeatherSnap.temperatureC === 'number' &&
      Number.isFinite(rawWeatherSnap.temperatureC) &&
      typeof rawWeatherSnap.fetchedAtMs === 'number' &&
      Number.isFinite(rawWeatherSnap.fetchedAtMs) &&
      rawWeatherSnap.conditionTh?.trim()
  );
  const weatherSnap = hasValidLiveWeather ? rawWeatherSnap : null;
  const weatherTempC = weatherSnap ? Math.round(weatherSnap.temperatureC) : null;
  const weatherConditionTh = weatherSnap?.conditionTh?.trim() || '';
  const weatherConditionEn = weatherSnap?.conditionEn?.trim() || weatherConditionTh;
  const rawShortArea = weatherSnap
    ? weatherSnap.isFallbackLocation
      ? 'กรุงเทพมหานคร'
      : weatherSnap.localityName?.trim() ||
        weatherSnap.provinceName?.trim() ||
        (weatherSnap.locationLabel &&
        weatherSnap.locationLabel !== 'ตำแหน่งปัจจุบัน' &&
        weatherSnap.locationLabel !== 'ตำแหน่งปัจจุบันของคุณ'
          ? weatherSnap.locationLabel.trim()
          : '')
    : '';
  const weatherAreaPhraseTh = rawShortArea ? `แถว${rawShortArea}` : '';
  const weatherAreaPhraseEn = rawShortArea
    ? weatherSnap?.isFallbackLocation
      ? ' in Bangkok'
      : ` around ${rawShortArea}`
    : '';
  const weatherSig =
    weatherTempC !== null
      ? `${weatherTempC}|${weatherConditionTh}|${weatherSnap?.locationLabel || ''}`
      : 'none';

  const sleepMinutes =
    resolveSleepMinutes(userContext?.healthData?.recordsByDate?.[dateKey]) ??
    resolveSleepMinutes(todayLog);
  const sleepHours = sleepMinutes !== null ? sleepMinutes / 60 : null;

  const isDemoMode = Boolean(userContext?.isDemoMode ?? isDemoModeStored());
  const realStartTimeMs = resolveRealStartTimeMs(userContext?.firstActiveDate, isDemoMode);
  const realStartDateKey = formatDateKeyLocal(new Date(realStartTimeMs));
  const realUsageDays = isDemoMode
    ? 0
    : Math.max(0, Math.floor((Date.now() - realStartTimeMs) / MS_PER_DAY));

  const { totalActiveDays, consecutiveDays, daysSinceLastVisit, mergedVisitDates } =
    computeVisitStats(
      dateKey,
      store.visitDates,
      realStartDateKey,
      isDemoMode,
      dailyLogs,
      userContext?.bujoEntries,
      userContext?.transactions
    );

  const formattedThaiName = !cleanName
    ? 'คนเก่ง'
    : cleanName === 'คุณ'
    ? 'คุณ'
    : cleanName.startsWith('คุณ')
    ? cleanName
    : `คุณ${cleanName}`;

  const resolved: ResolvedContext = {
    dateKey,
    period,
    tone,
    language,
    isEn,
    userName: cleanName,
    nameSuffixTh: formattedThaiName,
    nameSuffixEn: cleanName ? cleanName : 'friend',
    weekdayTh: THAI_WEEKDAYS[dow] || 'วันนี้',
    weekdayEn: EN_WEEKDAYS[dow] || 'today',
    weatherTempC,
    weatherConditionTh,
    weatherConditionEn,
    weatherAreaPhraseTh,
    weatherAreaPhraseEn,
    weatherSig,
    favoriteCatName: pickFavoriteCatName(userContext?.cats),
    yesterdaySteps,
    todaySteps,
    todayMoodScore,
    periodMoodScore,
    completedGoalsToday: Math.max(0, userContext?.completedGoalsToday || 0),
    totalActiveGoals: Math.max(0, userContext?.totalActiveGoals || 0),
    yesterdayGoalsCount,
    sleepMinutes,
    sleepHours,
    totalActiveDays,
    consecutiveDays,
    realUsageDays,
    isDemoMode,
    daysSinceLastVisit,
    isPro: Boolean(userContext?.isPro),
    coins: userContext?.isPro ? Math.max(0, Math.floor(userContext?.availableCoins || 0)) : 0,
    ownedDecorCount: Math.max(0, Math.floor(userContext?.ownedCatRoomItemsCount || 0)),
  };

  return { resolved, mergedVisitDates };
}

/* ========================================================================== *
 * PART 1: Openers by Period (10 variations per period = 50 total)
 * Incorporates user name, day of week, and live weather naturally.
 * ========================================================================== */

const PART1_OPENERS: Record<SisterPeriod, PartTemplate<string>[]> = {
  morning: [
    {
      id: 'p1-m-1',
      render: (c) =>
        c.isEn
          ? `Good morning, ${c.nameSuffixEn}! Happy ${c.weekdayEn}.`
          : `อรุณสวัสดิ์นะ${c.nameSuffixTh} เช้า${c.weekdayTh}นี้สดใสดีไหมคะ`,
    },
    {
      id: 'p1-m-2',
      isEligible: (c) => c.weatherTempC !== null,
      priority: 2,
      render: (c) =>
        c.isEn
          ? `Morning ${c.nameSuffixEn}! It is ${c.weatherTempC}°C${c.weatherAreaPhraseEn}${
              c.weatherConditionEn ? ` (${c.weatherConditionEn})` : ''
            } today.`
          : `สวัสดีเช้า${c.weekdayTh}นะ${c.nameSuffixTh} อากาศ${
              c.weatherAreaPhraseTh || 'วันนี้'
            }ประมาณ ${c.weatherTempC}°C${
              c.weatherConditionTh ? ` (${c.weatherConditionTh})` : ''
            } เลย`,
    },
    {
      id: 'p1-m-3',
      render: (c) =>
        c.isEn
          ? `Rise and shine gently, ${c.nameSuffixEn} — welcome to a fresh ${c.weekdayEn}.`
          : `ตื่นเช้ามาเจอกันใน${c.weekdayTh}อีกวันแล้วนะ${c.nameSuffixTh}`,
    },
    {
      id: 'p1-m-4',
      render: (c) =>
        c.isEn
          ? `Hello ${c.weekdayEn} morning, ${c.nameSuffixEn}!`
          : `แสงเช้าของ${c.weekdayTh}มาทักทายแล้วนะ${c.nameSuffixTh}`,
    },
    {
      id: 'p1-m-5',
      render: (c) =>
        c.isEn
          ? `A warm good morning to you, ${c.nameSuffixEn}.`
          : `สวัสดีตอนเช้านะ${c.nameSuffixTh} ขอให้${c.weekdayTh}นี้ใจดีกับเธอนะ`,
    },
    {
      id: 'p1-m-6',
      render: (c) =>
        c.isEn
          ? `New ${c.weekdayEn}, clean page, ${c.nameSuffixEn}.`
          : `เช้าวันใหม่ของ${c.weekdayTh}มาถึงแล้วนะ${c.nameSuffixTh}`,
    },
    {
      id: 'p1-m-7',
      render: (c) =>
        c.isEn
          ? `Soft morning greetings, ${c.nameSuffixEn}!`
          : `อรุณสวัสดิ์ค่ะ${c.nameSuffixTh} เช้านี้ค่อยๆ ตื่นในจังหวะของตัวเองนะ`,
    },
    {
      id: 'p1-m-8',
      render: (c) =>
        c.isEn
          ? `Lovely to see you this ${c.weekdayEn} morning, ${c.nameSuffixEn}.`
          : `ดีใจที่ได้ทักทายกันแต่เช้าใน${c.weekdayTh}นะ${c.nameSuffixTh}`,
    },
    {
      id: 'p1-m-9',
      render: (c) =>
        c.isEn
          ? `Taking a calm morning breath with you this ${c.weekdayEn}, ${c.nameSuffixEn}.`
          : `เช้า${c.weekdayTh}นี้พี่สาวมาอยู่เป็นเพื่อนตั้งแต่เริ่มวันเลยนะ${c.nameSuffixTh}`,
    },
    {
      id: 'p1-m-10',
      render: (c) =>
        c.isEn
          ? `Happy ${c.weekdayEn} morning! Hope you woke up feeling cozy, ${c.nameSuffixEn}.`
          : `ตื่นมาแล้วเป็นยังไงบ้างคะ${c.nameSuffixTh} ยินดีต้อนรับสู่เช้า${c.weekdayTh}นะ`,
    },
  ],
  midday: [
    {
      id: 'p1-d-1',
      render: (c) =>
        c.isEn
          ? `Happy midday, ${c.nameSuffixEn}! Halfway through ${c.weekdayEn}.`
          : `สวัสดีตอนกลางวันนะ${c.nameSuffixTh} ผ่านมาครึ่งทางของ${c.weekdayTh}แล้ว`,
    },
    {
      id: 'p1-d-2',
      isEligible: (c) => c.weatherTempC !== null,
      priority: 2,
      render: (c) =>
        c.isEn
          ? `Midday check-in, ${c.nameSuffixEn} — around ${c.weatherTempC}°C${c.weatherAreaPhraseEn}${
              c.weatherConditionEn ? ` (${c.weatherConditionEn})` : ''
            } right now.`
          : `เที่ยงนี้${c.weatherAreaPhraseTh}ข้างนอกราวๆ ${c.weatherTempC}°C${
              c.weatherConditionTh ? ` (${c.weatherConditionTh})` : ''
            } อย่าลืมดูแลตัวเองด้วยนะ${c.nameSuffixTh}`,
    },
    {
      id: 'p1-d-3',
      render: (c) =>
        c.isEn
          ? `Stopping by to keep you company this ${c.weekdayEn} afternoon, ${c.nameSuffixEn}.`
          : `แวะมาอยู่เป็นเพื่อนช่วงบ่าย${c.weekdayTh}นะ${c.nameSuffixTh}`,
    },
    {
      id: 'p1-d-4',
      render: (c) =>
        c.isEn
          ? `How is ${c.weekdayEn} treating you so far, ${c.nameSuffixEn}?`
          : `ครึ่งวันแรกของ${c.weekdayTh}เป็นยังไงบ้างคะ${c.nameSuffixTh}`,
    },
    {
      id: 'p1-d-5',
      render: (c) =>
        c.isEn
          ? `Quick midday wave from me, ${c.nameSuffixEn}!`
          : `เที่ยงแล้วนะ${c.nameSuffixTh} แวะพักหายใจจากหน้าจอแป๊บนึงกัน`,
    },
    {
      id: 'p1-d-6',
      render: (c) =>
        c.isEn
          ? `Afternoon hello, ${c.nameSuffixEn} — hope your ${c.weekdayEn} is flowing smoothly.`
          : `ทักทายช่วงบ่ายนะ${c.nameSuffixTh} ขอให้${c.weekdayTh}ช่วงที่เหลือราบรื่นนะ`,
    },
    {
      id: 'p1-d-7',
      render: (c) =>
        c.isEn
          ? `Checking in on you at lunch hour, ${c.nameSuffixEn}.`
          : `พักเที่ยงแล้ว ทานอะไรอร่อยๆ แล้วหรือยังคะ${c.nameSuffixTh}`,
    },
    {
      id: 'p1-d-8',
      render: (c) =>
        c.isEn
          ? `You made it to midday on ${c.weekdayEn}, ${c.nameSuffixEn}!`
          : `เก่งมากที่ลุยมาถึงครึ่งวันของ${c.weekdayTh}แล้วนะ${c.nameSuffixTh}`,
    },
    {
      id: 'p1-d-9',
      render: (c) =>
        c.isEn
          ? `Warm midday pause for you, ${c.nameSuffixEn}.`
          : `แวะส่งพลังใจช่วงกลางวันให้${c.nameSuffixTh}ก่อนลุยช่วงบ่ายนะ`,
    },
  ],
  evening: [
    {
      id: 'p1-e-1',
      render: (c) =>
        c.isEn
          ? `Good evening, ${c.nameSuffixEn}! You carried yourself through ${c.weekdayEn}.`
          : `สวัสดีตอนเย็นนะ${c.nameSuffixTh} เก่งมากที่ผ่าน${c.weekdayTh}นี้มาได้`,
    },
    {
      id: 'p1-e-2',
      render: (c) =>
        c.isEn
          ? `Sunset is here, ${c.nameSuffixEn} — time to shift out of work mode.`
          : `เย็น${c.weekdayTh}แล้วนะ${c.nameSuffixTh} ท้องฟ้าเริ่มเปลี่ยนสีแล้ว`,
    },
    {
      id: 'p1-e-3',
      render: (c) =>
        c.isEn
          ? `Welcome to your calm ${c.weekdayEn} evening, ${c.nameSuffixEn}.`
          : `แวะมาต้อนรับกลับสู่เวลาพักผ่อนเย็นนี้ค่ะ${c.nameSuffixTh}`,
    },
    {
      id: 'p1-e-4',
      isEligible: (c) => c.weatherTempC !== null,
      priority: 2,
      render: (c) =>
        c.isEn
          ? `Evening breeze at ${c.weatherTempC}°C${c.weatherAreaPhraseEn} — glad you made it here, ${c.nameSuffixEn}.`
          : `เย็นนี้อากาศ${c.weatherAreaPhraseTh}ราว ${c.weatherTempC}°C${
              c.weatherConditionTh ? ` (${c.weatherConditionTh})` : ''
            } ดีใจที่ได้มาคุยกันหลังเลิกงานนะ${c.nameSuffixTh}`,
    },
    {
      id: 'p1-e-5',
      render: (c) =>
        c.isEn
          ? `Another ${c.weekdayEn} wrapping up nicely, ${c.nameSuffixEn}.`
          : `ใกล้ปิดฉาก${c.weekdayTh}แล้วนะ${c.nameSuffixTh} วางเรื่องหนักๆ ลงได้เลย`,
    },
    {
      id: 'p1-e-6',
      render: (c) =>
        c.isEn
          ? `Sending an evening hug your way, ${c.nameSuffixEn}.`
          : `ส่งกอดอุ่นๆ ตอนเย็นให้${c.nameSuffixTh}หลังสู้มาตลอดทั้งวันนะ`,
    },
    {
      id: 'p1-e-7',
      render: (c) =>
        c.isEn
          ? `The busy hours of ${c.weekdayEn} are done, ${c.nameSuffixEn}.`
          : `หมดชั่วโมงวิ่งวุ่นของ${c.weekdayTh}แล้วนะ${c.nameSuffixTh}`,
    },
    {
      id: 'p1-e-8',
      render: (c) =>
        c.isEn
          ? `Evening check-in, ${c.nameSuffixEn} — thank you for showing up today.`
          : `ขอบคุณที่อดทนและดูแลตัวเองมาจนถึงเย็นนี้นะ${c.nameSuffixTh}`,
    },
    {
      id: 'p1-e-9',
      render: (c) =>
        c.isEn
          ? `Let us gently unwind this ${c.weekdayEn} evening, ${c.nameSuffixEn}.`
          : `มาค่อยๆ ผ่อนจังหวะเย็น${c.weekdayTh}นี้ไปด้วยกันนะ${c.nameSuffixTh}`,
    },
  ],
  night: [
    {
      id: 'p1-n-1',
      render: (c) =>
        c.isEn
          ? `Goodnight soon, ${c.nameSuffixEn} — ${c.weekdayEn} is gently closing.`
          : `ดึกแล้วนะ${c.nameSuffixTh} คืน${c.weekdayTh}นี้เงียบสงบดีจังเลย`,
    },
    {
      id: 'p1-n-2',
      render: (c) =>
        c.isEn
          ? `Time to dim the lights, ${c.nameSuffixEn}.`
          : `ถึงเวลาปิดไฟเตรียมพักผ่อนแล้วนะ${c.nameSuffixTh}`,
    },
    {
      id: 'p1-n-3',
      render: (c) =>
        c.isEn
          ? `Soft bedtime hello, ${c.nameSuffixEn} — thank you for getting through today.`
          : `ก่อนนอนคืน${c.weekdayTh}นี้รู้สึกยังไงบ้างคะ${c.nameSuffixTh}`,
    },
    {
      id: 'p1-n-4',
      render: (c) =>
        c.isEn
          ? `Winding down together tonight, ${c.nameSuffixEn}.`
          : `แวะมาส่งเข้านอนในคืน${c.weekdayTh}นะ${c.nameSuffixTh}`,
    },
    {
      id: 'p1-n-5',
      render: (c) =>
        c.isEn
          ? `You did enough this ${c.weekdayEn}, ${c.nameSuffixEn}.`
          : `จบไปอีกหนึ่งวันแล้วนะ${c.nameSuffixTh} วันนี้เธอทำเต็มที่พอแล้ว`,
    },
    {
      id: 'p1-n-6',
      render: (c) =>
        c.isEn
          ? `Cozy bedtime check-in for you, ${c.nameSuffixEn}.`
          : `ห่มผ้าให้อุ่นๆ นะ${c.nameSuffixTh} พี่สาวมาอยู่เป็นเพื่อนก่อนหลับแล้ว`,
    },
    {
      id: 'p1-n-7',
      render: (c) =>
        c.isEn
          ? `Leaving ${c.weekdayEn} behind softly, ${c.nameSuffixEn}.`
          : `วางทุกเรื่องของ${c.weekdayTh}ไว้ตรงนี้ได้เลยนะ${c.nameSuffixTh}`,
    },
    {
      id: 'p1-n-8',
      render: (c) =>
        c.isEn
          ? `Nighttime calm is here, ${c.nameSuffixEn}.`
          : `ราตรีสวัสดิ์ล่วงหน้านะ${c.nameSuffixTh} คืนนี้ขอให้ใจเบาที่สุดเลย`,
    },
    {
      id: 'p1-n-9',
      render: (c) =>
        c.isEn
          ? `Rest time has arrived on ${c.weekdayEn} night, ${c.nameSuffixEn}.`
          : `ถึงเวลาคืนความสบายให้ร่างกายกับหัวใจแล้วนะ${c.nameSuffixTh}`,
    },
  ],
  weekend: [
    {
      id: 'p1-w-1',
      render: (c) =>
        c.isEn
          ? `Happy weekend, ${c.nameSuffixEn}! No alarms rushing you today.`
          : `สุขสันต์วันหยุดนะ${c.nameSuffixTh} ${c.weekdayTh}นี้ไม่ต้องรีบตื่นตามนาฬิกาเลย`,
    },
    {
      id: 'p1-w-2',
      render: (c) =>
        c.isEn
          ? `Cozy ${c.weekdayEn} vibes to you, ${c.nameSuffixEn}!`
          : `สวัสดีวันหยุดสุดสัปดาห์นะ${c.nameSuffixTh} วันนี้ขอให้เวลาเดินช้าๆ สบายใจเลย`,
    },
    {
      id: 'p1-w-3',
      isEligible: (c) => c.weatherTempC !== null,
      priority: 2,
      render: (c) =>
        c.isEn
          ? `Weekend hello at ${c.weatherTempC}°C${c.weatherAreaPhraseEn} — lovely day to recharge, ${c.nameSuffixEn}.`
          : `วันหยุดอากาศ${c.weatherAreaPhraseTh} ${c.weatherTempC}°C${
              c.weatherConditionTh ? ` (${c.weatherConditionTh})` : ''
            } เหมาะพักผ่อนสุดๆ เลยนะ${c.nameSuffixTh}`,
    },
    {
      id: 'p1-w-4',
      render: (c) =>
        c.isEn
          ? `You earned this ${c.weekdayEn} breather, ${c.nameSuffixEn}!`
          : `ผ่านอีกสัปดาห์มาได้แล้วนะ${c.nameSuffixTh} วันหยุดนี้เป็นเวลาของเธอเต็มที่เลย`,
    },
    {
      id: 'p1-w-5',
      render: (c) =>
        c.isEn
          ? `Slow, sweet weekend greetings, ${c.nameSuffixEn}.`
          : `แวะมาทักทายในวันพักผ่อนสบายๆ นะ${c.nameSuffixTh}`,
    },
    {
      id: 'p1-w-6',
      render: (c) =>
        c.isEn
          ? `Welcome to your unhurried ${c.weekdayEn}, ${c.nameSuffixEn}.`
          : `เสาร์-อาทิตย์นี้ขอให้เป็นพื้นที่ปลอดภัยและอบอุ่นของ${c.nameSuffixTh}นะคะ`,
    },
    {
      id: 'p1-w-7',
      render: (c) =>
        c.isEn
          ? `Happy recharging day, ${c.nameSuffixEn}!`
          : `วันหยุดมาถึงแล้วนะ${c.nameSuffixTh} มาเติมน้ำให้หัวใจที่เหนื่อยมาทั้งอาทิตย์กัน`,
    },
    {
      id: 'p1-w-8',
      render: (c) =>
        c.isEn
          ? `Good ${c.weekdayEn}, ${c.nameSuffixEn} — let your heart breathe wide today.`
          : `สวัสดี${c.weekdayTh}นะ${c.nameSuffixTh} วันนี้ให้หัวใจได้หายใจกว้างๆ แบบไม่เร่งรีบกัน`,
    },
    {
      id: 'p1-w-9',
      render: (c) =>
        c.isEn
          ? `Sending warm weekend cheer your way, ${c.nameSuffixEn}!`
          : `ส่งพลังความสบายใจวันหยุดให้${c.nameSuffixTh}แบบเต็มกระเป๋าเลยค่ะ`,
    },
  ],
};

/* ========================================================================== *
 * PART 2: Real User Context References (16 templates — dynamic + universal)
 * Smoothly references yesterday's steps, favorite cat name, latest mood,
 * completed goals, sleep hours, and warm fallback reflections.
 * ========================================================================== */

const PART2_CONTEXT_BRIDGES: PartTemplate<string>[] = [
  // Real data: Yesterday's steps
  {
    id: 'p2-steps-yday',
    toneFit: 'any',
    priority: 3,
    isEligible: (c) => c.yesterdaySteps >= 1500,
    render: (c) =>
      c.isEn
        ? `You walked ${c.yesterdaySteps.toLocaleString('en-US')} steps yesterday — awesome energy!`
        : `เมื่อวานเดินไปตั้ง ${c.yesterdaySteps.toLocaleString('th-TH')} ก้าวเลยนะ ดูแลร่างกายเก่งมาก`,
  },
  // Real data: Today's steps
  {
    id: 'p2-steps-today',
    toneFit: 'any',
    priority: 3,
    isEligible: (c) => c.todaySteps >= 2000 && (c.period === 'evening' || c.period === 'night'),
    render: (c) =>
      c.isEn
        ? `You already logged ${c.todaySteps.toLocaleString('en-US')} steps today — your body will thank you.`
        : `วันนี้ขยับร่างกายไปได้ถึง ${c.todaySteps.toLocaleString('th-TH')} ก้าวแล้ว เก่งสุดๆ เลย`,
  },
  // Real data: Favorite cat #1
  {
    id: 'p2-cat-wait',
    toneFit: 'any',
    priority: 3,
    isEligible: (c) => Boolean(c.favoriteCatName),
    render: (c) =>
      c.isEn
        ? `${c.favoriteCatName} is curled up right nearby waiting to cheer you on.`
        : `เจ้า${c.favoriteCatName}แอบมานั่งอ้อนรอให้กำลังใจอยู่ข้างๆ แล้วนะ`,
  },
  // Real data: Favorite cat #2
  {
    id: 'p2-cat-purr',
    toneFit: 'any',
    priority: 3,
    isEligible: (c) => Boolean(c.favoriteCatName),
    render: (c) =>
      c.isEn
        ? `${c.favoriteCatName} sends a soft purr your way whenever you need a smile.`
        : `เมื่อกี้${c.favoriteCatName}ส่งเสียงครางเบาๆ เหมือนจะบอกว่าภูมิใจในตัวเธอเลย`,
  },
  // Real data: Completed goals today
  {
    id: 'p2-goals-today',
    toneFit: 'any',
    priority: 3,
    isEligible: (c) => c.completedGoalsToday > 0,
    render: (c) =>
      c.isEn
        ? `You already tended to ${c.completedGoalsToday}${
            c.totalActiveGoals > 0 ? `/${c.totalActiveGoals}` : ''
          } goal${c.completedGoalsToday > 1 ? 's' : ''} today — quiet consistency really shines.`
        : `วันนี้ดูแลเป้าหมายสำเร็จไปแล้ว ${c.completedGoalsToday}${
            c.totalActiveGoals > 0 ? `/${c.totalActiveGoals}` : ''
          } ข้อ น่าภูมิใจมากเลยนะ`,
  },
  // Real data: Yesterday's goals progress
  {
    id: 'p2-goals-yday',
    toneFit: 'any',
    priority: 2,
    isEligible: (c) => c.yesterdayGoalsCount > 0 && c.completedGoalsToday === 0,
    render: (c) =>
      c.isEn
        ? `Yesterday you checked in on ${c.yesterdayGoalsCount} goal${
            c.yesterdayGoalsCount > 1 ? 's' : ''
          } — every small step is adding up.`
        : `เมื่อวานก็แวะดูแลเป้าหมายไปตั้ง ${c.yesterdayGoalsCount} ข้อ ความตั้งใจเล็กๆ กำลังเติบโตเลย`,
  },
  // Real data: Distinct 5-level today's mood empathy & celebration (1..5)
  {
    id: 'p2-mood-1-a',
    toneFit: 'compassion',
    moodFit: 1,
    priority: 4,
    isEligible: (c) => c.todayMoodScore === 1,
    render: (c) =>
      c.isEn
        ? 'Feeling stressed or under pressure right now? Set the heavy weight down for a moment — you do not have to solve everything at once.'
        : 'ตอนนี้ดูเครียดและกดดันอยู่ใช่ไหม ค่อยๆ วางเรื่องหนักลงก่อนนะ ไม่ต้องรีบแก้ทุกอย่างให้จบในตอนนี้เลย',
  },
  {
    id: 'p2-mood-1-b',
    toneFit: 'compassion',
    moodFit: 1,
    priority: 4,
    isEligible: (c) => c.todayMoodScore === 1,
    render: (c) =>
      c.isEn
        ? 'When stress feels loud, pause for three slow exhales with me — your heart matters more than any deadline.'
        : 'เวลาความเครียดถาโถม ลองหยุดหายใจออกยาวๆ สัก 3 รอบพร้อมพี่สาวนะ ใจเธอสำคัญกว่าทุกเรื่องที่กดดันอยู่เลย',
  },
  {
    id: 'p2-mood-2-a',
    toneFit: 'compassion',
    moodFit: 2,
    priority: 4,
    isEligible: (c) => c.todayMoodScore === 2,
    render: (c) =>
      c.isEn
        ? 'Your body and heart sound really tired today — no need to push through, let yourself pause and recharge.'
        : 'วันนี้ร่างกายกับใจคงล้ามากแล้วนะ ไม่ต้องฝืนเก่งเลย แวะพักหายใจเติมแรงให้ตัวเองก่อนได้เลย',
  },
  {
    id: 'p2-mood-2-b',
    toneFit: 'compassion',
    moodFit: 2,
    priority: 4,
    isEligible: (c) => c.todayMoodScore === 2,
    render: (c) =>
      c.isEn
        ? 'Feeling drained is your body asking for gentleness — move at half speed today and skip anything non-essential.'
        : 'ความเหนื่อยล้าคือสัญญาณให้เราถนอมตัวเองนะ วันนี้ลดจังหวะลงครึ่งหนึ่งแล้วทำแค่เรื่องที่ไหวก็พอแล้ว',
  },
  {
    id: 'p2-mood-3-a',
    toneFit: 'any',
    moodFit: 3,
    priority: 4,
    isEligible: (c) => c.todayMoodScore === 3,
    render: (c) =>
      c.isEn
        ? 'An ordinary, steady day is lovely too — take things gently at your own natural pace.'
        : 'วันเรียบๆ สบายๆ แบบนี้ก็ดีเหมือนกันนะ ค่อยๆ ใช้ชีวิตในจังหวะธรรมดาที่ไม่ต้องเร่งรีบกัน',
  },
  {
    id: 'p2-mood-3-b',
    toneFit: 'any',
    moodFit: 3,
    priority: 4,
    isEligible: (c) => c.todayMoodScore === 3,
    render: (c) =>
      c.isEn
        ? 'Feeling neutral and balanced today gives you quiet breathing room — pick just one light thing that feels right.'
        : 'ความรู้สึกเฉยๆ นิ่งๆ แบบนี้แหละที่ทำให้หัวใจได้พัก เลือกทำเรื่องเล็กๆ ที่สบายใจสักอย่างก็พอแล้วค่ะ',
  },
  {
    id: 'p2-mood-4-a',
    toneFit: 'momentum',
    moodFit: 4,
    priority: 4,
    isEligible: (c) => c.todayMoodScore === 4,
    render: (c) =>
      c.isEn
        ? 'Hearing that you feel calm and at ease warms my heart too — soak in this peaceful mood.'
        : 'เห็นเธอรู้สึกสบายใจและผ่อนคลายแบบนี้ พี่สาวก็อุ่นใจตามไปด้วยเลย เก็บความสงบดีๆ นี้ไว้นะ',
  },
  {
    id: 'p2-mood-4-b',
    toneFit: 'momentum',
    moodFit: 4,
    priority: 4,
    isEligible: (c) => c.todayMoodScore === 4,
    render: (c) =>
      c.isEn
        ? 'A calm, comfortable heart makes everything flow smoothly — enjoy this cozy rhythm today.'
        : 'ใจที่สบายและผ่อนคลายแบบนี้ทำให้ทุกอย่างไหลลื่นดีจัง ใช้จังหวะอบอุ่นนี้ดูแลตัวเองต่อแบบชิลๆ นะ',
  },
  {
    id: 'p2-mood-5-a',
    toneFit: 'momentum',
    moodFit: 5,
    priority: 4,
    isEligible: (c) => c.todayMoodScore === 5,
    render: (c) =>
      c.isEn
        ? 'You are glowing with joyful energy today! Your bright spirit is contagious — hope big smiles follow you all day.'
        : 'วันนี้ใจเบิกบานสดใสเต็มเปี่ยมเลย! พลังความสุขของเธอน่ารักมาก ขอให้มีรอยยิ้มกว้างๆ ตลอดวันนะ',
  },
  {
    id: 'p2-mood-5-b',
    toneFit: 'momentum',
    moodFit: 5,
    priority: 4,
    isEligible: (c) => c.todayMoodScore === 5,
    render: (c) =>
      c.isEn
        ? 'So happy to see you beaming with joy today! Ride this bright wave and celebrate every lovely moment.'
        : 'ดีใจที่สุดเลยที่เห็นเธอเบิกบานสดใสขนาดนี้! เก็บความสุขวันนี้ไว้เยอะๆ แล้วส่งต่อพลังดีๆ ให้ตัวเองนะ',
  },
  // Real data: Well-rested sleep
  {
    id: 'p2-sleep-good',
    toneFit: 'any',
    priority: 2,
    isEligible: (c) => c.sleepMinutes !== null && c.sleepMinutes >= 420,
    render: (c) => {
      const dur = formatSleepDuration(c.sleepMinutes || 0, c.isEn);
      return c.isEn
        ? `Getting ${dur} of sleep gave you such a kind foundation today.`
        : `ได้นอนพักถึง ${dur} แบบนี้ ร่างกายน่าจะสดชื่นขึ้นเยอะเลยนะ`;
    },
  },
  // Real data: Short sleep care (only when today's mood hasn't been explicitly selected)
  {
    id: 'p2-sleep-short',
    toneFit: 'compassion',
    priority: 3,
    isEligible: (c) =>
      c.todayMoodScore === null &&
      c.sleepMinutes !== null &&
      c.sleepMinutes > 0 &&
      c.sleepMinutes < 360,
    render: (c) => {
      const dur = formatSleepDuration(c.sleepMinutes || 0, c.isEn);
      return c.isEn
        ? `Since you only got ${dur} of sleep, let us keep everything extra gentle today.`
        : `พักผ่อนไปแค่ ${dur} เอง วันนี้ค่อยๆ ขยับแบบถนอมแรงไว้หน่อยนะ`;
    },
  },
  // Universal compassion reflections (always eligible for compassion)
  {
    id: 'p2-comp-1',
    toneFit: 'compassion',
    priority: 1,
    render: (c) =>
      c.isEn
        ? 'Even giving your gentle 20% on a heavy day still counts as 100% today.'
        : 'วันไหนแบตเหลือแค่ 20% แล้วประคองใจมาได้ นั่นคือเธอทำเต็มที่ 100% ของวันนั้นแล้วนะ',
  },
  {
    id: 'p2-comp-2',
    toneFit: 'compassion',
    priority: 1,
    render: (c) =>
      c.isEn
        ? 'You never have to be strong every single hour — being kind to yourself is plenty.'
        : 'ไม่จำเป็นต้องเก่งตลอดทุกชั่วโมง แค่ใจดีกับตัวเองในตอนที่เหนื่อยก็เก่งที่สุดแล้ว',
  },
  {
    id: 'p2-comp-3',
    toneFit: 'compassion',
    priority: 1,
    render: (c) =>
      c.isEn
        ? 'Heavy feelings pass like rain clouds; I am right here sitting quietly beside you.'
        : 'ความหนักใจก็เหมือนเมฆฝน เดี๋ยวก็ค่อยๆ ผ่านไป พี่สาวนั่งอยู่เป็นเพื่อนตรงนี้เสมอนะ',
  },
  // Universal gentle / steady reflections
  {
    id: 'p2-gen-1',
    toneFit: 'any',
    priority: 1,
    render: (c) =>
      c.isEn
        ? 'Quiet consistency on ordinary days always carries us further than rushing.'
        : 'ความสม่ำเสมอเบาๆ ในวันธรรมดานี่แหละ ที่พาเราไปไกลกว่าการเร่งรีบเสมอ',
  },
  {
    id: 'p2-gen-2',
    toneFit: 'any',
    priority: 1,
    render: (c) =>
      c.isEn
        ? 'Every tiny promise you keep for yourself quietly builds warm confidence.'
        : 'ทุกคำสัญญาเล็กๆ ที่เธอทำให้ตัวเอง กำลังค่อยๆ สร้างความมั่นใจที่อบอุ่นอยู่ข้างในนะ',
  },
  {
    id: 'p2-gen-3',
    toneFit: 'any',
    priority: 1,
    render: (c) =>
      c.isEn
        ? 'No need to handle everything at once — one thoughtful step at a time is enough.'
        : 'ไม่ต้องรีบจัดการทุกเรื่องพร้อมกันนะ แค่ดูแลทีละก้าวที่อยู่ตรงหน้าก็ยอดเยี่ยมแล้ว',
  },
  {
    id: 'p2-gen-4',
    toneFit: 'any',
    priority: 1,
    render: (c) =>
      c.isEn
        ? 'Little moments of self-care add up more softly and deeply than we notice.'
        : 'เรื่องดูแลตัวเองเล็กๆ น้อยๆ ที่เธอแวะทำทุกวัน มีความหมายมากกว่าที่คิดตั้งเยอะเลยนะ',
  },
  {
    id: 'p2-gen-5',
    toneFit: 'any',
    priority: 1,
    render: (c) =>
      c.isEn
        ? 'Your cozy corner here is always ready whenever you want to park a thought.'
        : 'มุมเล็กๆ ในบ้านแมวตรงนี้พร้อมรับฟังและเก็บเรื่องราวของเธอไว้เสมอเลยค่ะ',
  },
  {
    id: 'p2-gen-6',
    toneFit: 'any',
    priority: 1,
    render: (c) =>
      c.isEn
        ? 'Showing up in your own natural rhythm is already a lovely win.'
        : 'แค่ได้ใช้ชีวิตในจังหวะที่พอดีกับหัวใจตัวเอง วันนี้ก็น่ารักมากๆ แล้วค่ะ',
  },
  // Occasional gentle/momentum shop invite when Pro user has >= 100 coins and no room decor yet
  {
    id: 'p2-shop-invite',
    toneFit: 'any',
    priority: 1,
    isEligible: (c) => c.isPro && c.tone !== 'compassion' && c.coins >= 100 && c.ownedDecorCount === 0,
    render: (c) =>
      c.isEn
        ? `You have ${c.coins.toLocaleString('en-US')} coins saved up — want to pick out a cozy room item for your cats?`
        : `มีเหรียญสะสมตั้ง ${c.coins.toLocaleString('th-TH')} เหรียญแล้ว แวะไปเลือกของแต่งห้องให้น้องแมวไหม?`,
  },
  // Universal momentum reflections
  {
    id: 'p2-mom-1',
    toneFit: 'momentum',
    priority: 2,
    render: (c) =>
      c.isEn
        ? 'Your steady spark is shining so warmly today — enjoy this smooth momentum!'
        : 'จังหวะพลังใจช่วงนี้กำลังสวยและอบอุ่นมากเลย ใช้ความสดใสนี้เติมความสุขให้ตัวเองนะ',
  },
  {
    id: 'p2-mom-2',
    toneFit: 'momentum',
    priority: 2,
    render: (c) =>
      c.isEn
        ? 'You are building real self-trust with every small action you take lately.'
        : 'ทุกก้าวเล็กๆ ที่เธอตั้งใจทำช่วงนี้กำลังส่งพลังบวกกลับมาให้ตัวเองเต็มๆ เลยนะ',
  },
];

/* ========================================================================== *
 * PART 3: Gentle Closings & Light Activity Invitations (9-10 per period)
 * ========================================================================== */

const PART3_CLOSINGS: Record<SisterPeriod, PartTemplate<string>[]> = {
  morning: [
    {
      id: 'p3-m-1',
      toneFit: 'any',
      render: (c) =>
        c.isEn
          ? 'Start with a warm glass of water and pick just 1 gentle focus for today.'
          : 'ลองจิบน้ำอุ่นสักแก้ว แล้วเลือกโฟกัสสบายๆ แค่ 1 อย่างสำหรับวันนี้นะ',
    },
    {
      id: 'p3-m-2',
      toneFit: 'any',
      render: (c) =>
        c.isEn
          ? 'Feel like pulling a quick Tarot card or checking your lucky colors below?'
          : 'แวะเปิดไพ่ทาโรต์รับคำแนะนำเบาๆ หรือดูสีมงคลวันนี้ด้านล่างได้เลยนะ',
    },
    {
      id: 'p3-m-3',
      toneFit: 'any',
      render: (c) =>
        c.isEn
          ? 'Take a peek at your morning wrap-up so you can begin with a clear, light head.'
          : 'ลองดูสรุปนัดหมายเช้านี้สั้นๆ จะได้เริ่มวันแบบหัวโล่งและไม่ตกหล่นค่ะ',
    },
    {
      id: 'p3-m-4',
      toneFit: 'any',
      render: (c) =>
        c.isEn
          ? 'Roll your shoulders gently, take one slow breath, and ease into your day.'
          : 'ลองยืดไหล่เบาๆ หายใจเข้าลึกๆ สักครั้ง แล้วค่อยๆ เริ่มวันแบบไม่เร่งรีบนะ',
    },
    {
      id: 'p3-m-5',
      toneFit: 'any',
      render: (c) =>
        c.isEn
          ? 'Log how you slept or felt waking up so I can look after you even better.'
          : 'แวะบันทึกความรู้สึกตอนตื่นไว้สักนิด พี่สาวจะได้คอยดูแลทั้งวันให้ตรงใจขึ้นนะ',
    },
    {
      id: 'p3-m-6',
      toneFit: 'any',
      render: (c) =>
        c.isEn
          ? 'Save room for one tiny pleasant thing that will make you smile today.'
          : 'อย่าลืมเผื่อเวลาให้เรื่องน่ารักเล็กๆ ที่ทำแล้วจะยิ้มออกได้วันนี้ด้วยนะคะ',
    },
    {
      id: 'p3-m-7',
      toneFit: 'any',
      render: (c) =>
        c.isEn
          ? 'Sip your favorite morning drink slowly before jumping into your list.'
          : 'ค่อยๆ จิบเครื่องดื่มแก้วโปรดให้ชื่นใจก่อน แล้วค่อยขยับไปทีละเรื่องนะ',
    },
    {
      id: 'p3-m-8',
      toneFit: 'any',
      render: (c) =>
        c.isEn
          ? 'Give your cats a quick morning pat whenever you want a warm boost.'
          : 'ถ้าอยากเติมรอยยิ้มก่อนเริ่มงาน แวะไปลูบหัวน้องแมวในบ้านแมวสักทีได้เสมอนะ',
    },
    {
      id: 'p3-m-9',
      toneFit: 'compassion',
      render: (c) =>
        c.isEn
          ? 'If today feels too heavy, Rest Day mode is always here with zero guilt.'
          : 'ถ้าเช้านี้รู้สึกไม่ไหวจริงๆ กดเปิดโหมดวันพักใจได้เสมอนะ พี่สาวดูแลต่อให้เอง',
    },
  ],
  midday: [
    {
      id: 'p3-d-1',
      toneFit: 'any',
      render: (c) =>
        c.isEn
          ? 'Take a 2-minute eye break and grab a cool sip of water before continuing.'
          : 'แวะพักสายตาจากจอสัก 2 นาทีแล้วดื่มน้ำสักอึก จะได้สดชื่นขึ้นช่วงบ่ายนะ',
    },
    {
      id: 'p3-d-2',
      toneFit: 'any',
      render: (c) =>
        c.isEn
          ? 'Jot down your lunch or any quick midday expense below so you never have to remember later.'
          : 'ฝากจดมื้อเที่ยงหรือรายจ่ายสั้นๆ ไว้ด้านล่างได้เลย ตอนเย็นจะได้ไม่ต้องมานั่งนึกย้อนค่ะ',
    },
    {
      id: 'p3-d-3',
      toneFit: 'any',
      render: (c) =>
        c.isEn
          ? 'Glance at your afternoon appointments below and cruise through them one by one.'
          : 'ลองเช็กนัดหมายช่วงบ่ายด้านล่างสั้นๆ แล้วค่อยๆ จัดการทีละเรื่องอย่างสบายใจนะ',
    },
    {
      id: 'p3-d-4',
      toneFit: 'any',
      render: (c) =>
        c.isEn
          ? 'Drop any stray ideas or quick memos into a note right here to keep your mind light.'
          : 'ถ้ามีไอเดียหรือเรื่องกันลืมแวบเข้ามา กดจดโน้ตสั้นๆ ฝากไว้ตรงนี้ได้เลยนะ',
    },
    {
      id: 'p3-d-5',
      toneFit: 'any',
      render: (c) =>
        c.isEn
          ? 'Unclench your jaw, drop your shoulders, and breathe out slowly.'
          : 'ลองคลายไหล่ที่ตึงๆ ลงนิดนึง แล้วหายใจออกยาวๆ สัก 2 รอบนะคนเก่ง',
    },
    {
      id: 'p3-d-6',
      toneFit: 'any',
      render: (c) =>
        c.isEn
          ? 'Make sure you feed yourself something nourishing before diving back in.'
          : 'อย่าปล่อยให้ท้องหิวนะ หาอะไรอุ่นๆ ทานเติมพลังก่อนแล้วค่อยไปต่อค่ะ',
    },
    {
      id: 'p3-d-7',
      toneFit: 'any',
      render: (c) =>
        c.isEn
          ? 'One small finished item this afternoon is already a great rhythm.'
          : 'ช่วงบ่ายเก็บงานเล็กๆ ทีละชิ้นก็พอแล้ว จะได้ไม่เหนื่อยล้าก่อนถึงตอนเย็นนะ',
    },
    {
      id: 'p3-d-8',
      toneFit: 'any',
      render: (c) =>
        c.isEn
          ? 'Stand up and stretch for 60 seconds — your back will love you for it.'
          : 'ลองลุกขึ้นบิดขี้เกียจยืดเส้นสัก 1 นาทีดูสิ หัวจะโล่งขึ้นเยอะเลยค่ะ',
    },
    {
      id: 'p3-d-9',
      toneFit: 'compassion',
      render: (c) =>
        c.isEn
          ? 'Anything non-urgent can wait — protect your afternoon peace first.'
          : 'เรื่องไหนไม่ด่วนปล่อยรอไปก่อนได้เลยนะ ดูแลใจไม่ให้ล้าเกินไปสำคัญที่สุดค่ะ',
    },
  ],
  evening: [
    {
      id: 'p3-e-1',
      toneFit: 'any',
      render: (c) =>
        c.isEn
          ? 'Park tomorrow’s tasks or shopping items below so your brain can clock out.'
          : 'ฝากจดงานพรุ่งนี้หรือของที่ต้องซื้อไว้ด้านล่างได้เลย สมองจะได้ปิดโหมดงานจริงๆ ค่ะ',
    },
    {
      id: 'p3-e-2',
      toneFit: 'any',
      render: (c) =>
        c.isEn
          ? 'Reschedule any unfinished tasks to tomorrow with zero guilt and enjoy your night.'
          : 'งานไหนยังค้างอยู่เลื่อนไปพรุ่งนี้แบบสบายใจได้เลยนะ เย็นนี้เป็นเวลาพักผ่อนแล้ว',
    },
    {
      id: 'p3-e-3',
      toneFit: 'any',
      render: (c) =>
        c.isEn
          ? 'Treat yourself to a warm shower and something comforting for dinner.'
          : 'อาบน้ำอุ่นๆ ทานมื้อเย็นอร่อยๆ แล้วให้รางวัลตัวเองสำหรับความตั้งใจวันนี้นะ',
    },
    {
      id: 'p3-e-4',
      toneFit: 'any',
      render: (c) =>
        c.isEn
          ? 'Put on gentle music or visit your cats to help your mind soften.'
          : 'เปิดเพลงเบาๆ ฟัง หรือแวะไปเล่นกับน้องแมวในบ้านแมวให้ใจฟูกันเถอะ',
    },
    {
      id: 'p3-e-5',
      toneFit: 'any',
      render: (c) =>
        c.isEn
          ? 'Pause for 5 seconds and thank yourself for carrying through today.'
          : 'หยุดพัก 5 วินาทีแล้วยิ้มขอบคุณตัวเองที่ผ่านวันนี้มาได้นะคนเก่ง',
    },
    {
      id: 'p3-e-6',
      toneFit: 'any',
      render: (c) =>
        c.isEn
          ? 'Jot one quick reminder for tomorrow morning so you can wake up breezy.'
          : 'แปะโน้ตเล็กๆ ให้ตัวเองพรุ่งนี้เช้าสัก 1 ข้อ แล้ววางทุกอย่างลงได้เลยค่ะ',
    },
    {
      id: 'p3-e-7',
      toneFit: 'any',
      render: (c) =>
        c.isEn
          ? 'Drink a glass of water and stretch away the day’s stiffness.'
          : 'จิบน้ำอุ่นๆ ยืดเส้นคลายเมื่อยเบาๆ แล้วค่อยๆ ผ่อนคลายเต็มที่เลยนะ',
    },
    {
      id: 'p3-e-8',
      toneFit: 'any',
      render: (c) =>
        c.isEn
          ? 'If you need groceries or home supplies, tap Shopping List below in seconds.'
          : 'นึกออกว่าของเข้าบ้านอะไรกำลังจะหมด กดเพิ่มลงรายการซื้อของตรงนี้ไว้กันลืมได้เลย',
    },
    {
      id: 'p3-e-9',
      toneFit: 'compassion',
      render: (c) =>
        c.isEn
          ? 'Leave heavy thoughts at the door — tonight belongs strictly to gentle rest.'
          : 'วางเรื่องหนักใจไว้หน้าประตูนะ คืนนี้ขอให้เป็นพื้นที่ปลอดภัยและอบอุ่นของเธอค่ะ',
    },
  ],
  night: [
    {
      id: 'p3-n-1',
      toneFit: 'any',
      render: (c) =>
        c.isEn
          ? 'Check in with your mood or drop 2 lines in your bedtime diary before sleep.'
          : 'แวะบันทึกอารมณ์หรือเขียนไดอารี่ก่อนนอนสัก 2 บรรทัดให้ใจโล่งก่อนหลับนะ',
    },
    {
      id: 'p3-n-2',
      toneFit: 'any',
      render: (c) =>
        c.isEn
          ? 'Recall one tiny pleasant moment from today so your heart settles warmly.'
          : 'ลองนึกถึงเรื่องน่ารักเล็กๆ สัก 1 อย่างของวันนี้ ใจจะได้อุ่นๆ แล้วหลับสบายขึ้นนะ',
    },
    {
      id: 'p3-n-3',
      toneFit: 'any',
      render: (c) =>
        c.isEn
          ? 'Glance at today’s reflection wrap-up, then tuck your phone away and rest.'
          : 'แวะดูสรุปวันนี้ด้านล่างสักนิด แล้ววางมือถือห่างมือเพื่อหลับให้เต็มอิ่มนะคะ',
    },
    {
      id: 'p3-n-4',
      toneFit: 'any',
      render: (c) =>
        c.isEn
          ? 'Take three slow, long exhales and let every muscle soften into the pillow.'
          : 'ค่อยๆ ผ่อนลมหายใจออกยาวๆ 3 รอบ ให้ไหล่และหัวใจได้พักบนหมอนนุ่มๆ นะ',
    },
    {
      id: 'p3-n-5',
      toneFit: 'any',
      render: (c) =>
        c.isEn
          ? 'Let tomorrow handle itself — deep sleep is the kindest gift tonight.'
          : 'เรื่องพรุ่งนี้ปล่อยให้พรุ่งนี้ดูแลนะ คืนนี้การหลับสนิทคือของขวัญที่ดีที่สุดแล้ว',
    },
    {
      id: 'p3-n-6',
      toneFit: 'any',
      render: (c) =>
        c.isEn
          ? 'Wrap up warm and drift off knowing you showed up well today.'
          : 'ห่มผ้าให้อุ่นๆ แล้วหลับฝันดีนะ พี่สาวกับน้องแมวจะรอต้อนรับพรุ่งนี้เช้าค่ะ',
    },
    {
      id: 'p3-n-7',
      toneFit: 'any',
      render: (c) =>
        c.isEn
          ? 'Pour any lingering thoughts onto the page here so your pillow stays light.'
          : 'ถ้าในหัวยังมีเรื่องวนอยู่ ฝากเทลงไดอารี่ก่อนนอนตรงนี้ได้นะ เตียงนอนจะได้เบาขึ้น',
    },
    {
      id: 'p3-n-8',
      toneFit: 'any',
      render: (c) =>
        c.isEn
          ? 'Check your steps summary if you like, then grant yourself sweet, deep rest.'
          : 'ดูสรุปสุขภาพวันนี้เบาๆ แล้วปิดไฟพักสายตาให้เต็มอิ่มทั้งคืนนะคะ',
    },
    {
      id: 'p3-n-9',
      toneFit: 'compassion',
      render: (c) =>
        c.isEn
          ? 'Zero self-judgment tonight — sleep deeply and let your body gently mend.'
          : 'คืนนี้ไม่ต้องตัดสินตัวเองนะ ปล่อยให้การนอนหลับช่วยเยียวยาใจและกายอย่างอ่อนโยนค่ะ',
    },
  ],
  weekend: [
    {
      id: 'p3-w-1',
      toneFit: 'any',
      render: (c) =>
        c.isEn
          ? 'Browse your Weekly Wrap-up below and celebrate every quiet win you made.'
          : 'แวะดูสรุปภาพรวมประจำสัปดาห์ด้านล่าง แล้วชื่นชมทุกก้าวเล็กๆ ที่เธอทำได้กันนะ',
    },
    {
      id: 'p3-w-2',
      toneFit: 'any',
      render: (c) =>
        c.isEn
          ? 'Sip your favorite drink slowly and enjoy an unhurried rhythm today.'
          : 'ชงเครื่องดื่มแก้วโปรดมานั่งจิบช้าๆ แล้วปล่อยวันหยุดไหลไปแบบสบายใจได้เลย',
    },
    {
      id: 'p3-w-3',
      toneFit: 'any',
      render: (c) =>
        c.isEn
          ? 'Pick just 1–2 light reset routines below, and keep the rest strictly for rest.'
          : 'เลือกกิจวัตรวันหยุดเบาๆ แค่ 1–2 อย่างก็พอ แล้วเก็บเวลาที่เหลือไว้พักผ่อนเต็มที่นะ',
    },
    {
      id: 'p3-w-4',
      toneFit: 'any',
      render: (c) =>
        c.isEn
          ? 'Take a breezy stroll, read a cozy chapter, or nap right beside your cats.'
          : 'ออกไปเดินรับลม อ่านหนังสือมุมโปรด หรือแวะงีบเล่นกับน้องแมวก็เติมพลังได้ดีเลยค่ะ',
    },
    {
      id: 'p3-w-5',
      toneFit: 'any',
      render: (c) =>
        c.isEn
          ? 'Whenever you feel ready, sketch a light, kind plan for next week.'
          : 'พอหายเหนื่อยแล้ว ค่อยแวะวางแผนเบาๆ สำหรับสัปดาห์หน้าแบบไม่กดดันกันนะ',
    },
    {
      id: 'p3-w-6',
      toneFit: 'any',
      render: (c) =>
        c.isEn
          ? 'Give yourself a small weekend reward — you genuinely earned it.'
          : 'อย่าลืมให้รางวัลเล็กๆ ที่ทำให้ใจฟูกับตัวเองในวันหยุดนี้นะ เธอคู่ควรมากๆ ค่ะ',
    },
    {
      id: 'p3-w-7',
      toneFit: 'any',
      render: (c) =>
        c.isEn
          ? 'Even tidying one small corner can make Monday feel twice as breezy.'
          : 'แค่จัดมุมโต๊ะโปรดให้โล่งขึ้นนิดเดียว วันจันทร์ก็จะเริ่มต้นได้สดชื่นขึ้นเยอะเลย',
    },
    {
      id: 'p3-w-8',
      toneFit: 'any',
      render: (c) =>
        c.isEn
          ? 'Spend quality time with the people, hobbies, or cats that warm your heart.'
          : 'ใช้เวลาวันหยุดนี้กับคนที่รัก งานอดิเรกที่ชอบ หรือแก๊งน้องแมวให้อิ่มใจไปเลยนะ',
    },
    {
      id: 'p3-w-9',
      toneFit: 'compassion',
      render: (c) =>
        c.isEn
          ? 'Full permission to do nothing at all today — resting refills your whole cup.'
          : 'วันหยุดนี้พี่สาวอนุญาตให้นอนพักเต็มที่แบบไม่ต้องทำอะไรเลยก็ได้นะ ชาร์จแบตให้เต็มค่ะ',
    },
  ],
};

/* ========================================================================== *
 * MILESTONE & CONTEXT TRIGGERS (Day 3, Day 7, Day 14, Day 30, Welcome Back)
 * ========================================================================== */

function detectMilestoneMessage(
  ctx: ResolvedContext,
  store: PersistedMessageStore
): DynamicSisterMessage | null {
  const catBitTh = ctx.favoriteCatName
    ? `เจ้า${ctx.favoriteCatName}กับพี่สาว`
    : 'พี่สาวกับน้องแมว';
  const catBitEn = ctx.favoriteCatName
    ? `${ctx.favoriteCatName} and I`
    : 'your cats and I';

  // 1. Welcome back after >= 3 days away (shows strictly ONCE per return date)
  if (ctx.daysSinceLastVisit !== null && ctx.daysSinceLastVisit >= 3) {
    const milestoneId = `welcome-back-${ctx.dateKey}`;
    if (!store.shownMilestones[milestoneId]) {
      return {
        comboId: `milestone:${milestoneId}`,
        milestoneId,
        primary: ctx.isEn
          ? `Welcome back, ${ctx.nameSuffixEn}! It has been ${ctx.daysSinceLastVisit} days — ${catBitEn} missed you and kept your cozy corner warm 💛`
          : `ดีใจจังที่แวะกลับมาเจอกันอีกนะ${ctx.nameSuffixTh}! เว้นช่วงไป ${ctx.daysSinceLastVisit} วันไม่เป็นไรเลย ${catBitTh}รอต้อนรับอยู่เสมอ 💛`,
        secondary: ctx.isEn
          ? 'No need to catch up on missed days — just start fresh with one tiny, comfortable step today.'
          : 'ไม่ต้องย้อนทำชดเชยวันที่หายไปนะ วันนี้เริ่มต้นใหม่แบบเบาสบายไปด้วยกันทีละนิดพอค่ะ',
      };
    }
  }

  // Never trigger real usage milestone celebrations while Demo Mode is active
  if (ctx.isDemoMode) {
    return null;
  }

  // 2. Day 30 Milestone (1 Month) — strictly once ever (`!store.shownMilestones[id]`)
  if (ctx.realUsageDays >= 30) {
    const milestoneId = 'milestone-day-30';
    if (!store.shownMilestones[milestoneId]) {
      return {
        comboId: `milestone:${milestoneId}`,
        milestoneId,
        primary: ctx.isEn
          ? `30 days together, ${ctx.nameSuffixEn}! A whole month of showing up kindly for yourself — ${catBitEn} are beaming with pride 🌿`
          : `ครบ 30 วัน (1 เดือนเต็ม) แล้วนะ${ctx.nameSuffixTh}! ขอบคุณที่รักและคอยแวะมาดูแลใจตัวเองอย่างอบอุ่นมาตลอด ${catBitTh}ภูมิใจที่สุดเลย 🌿`,
        secondary: ctx.isEn
          ? 'Pause for a moment to look back at how far you have gently grown — treat yourself to something lovely today!'
          : 'หยุดยิ้มให้ตัวเองสักนิดนะ เธอสร้างพื้นที่ดูแลใจที่แข็งแรงขึ้นมาด้วยมือตัวเองแล้ว อย่าลืมให้รางวัลตัวเองวันนี้ด้วยนะคะ',
      };
    }
  }

  // 3. Day 14 Milestone (2 Weeks) — strictly once ever
  if (ctx.totalActiveDays === 14 || ctx.consecutiveDays === 14) {
    const milestoneId = 'milestone-day-14';
    if (!store.shownMilestones[milestoneId]) {
      return {
        comboId: `milestone:${milestoneId}`,
        milestoneId,
        primary: ctx.isEn
          ? `Two full weeks (14 days) together, ${ctx.nameSuffixEn}! Your quiet consistency is turning into real, lasting care 🎉`
          : `เย้! เราอยู่ดูแลใจด้วยกันครบ 14 วัน (2 สัปดาห์เต็ม) แล้วนะ${ctx.nameSuffixTh}! ความสม่ำเสมอที่อ่อนโยนของเธอน่ารักและน่าภูมิใจมากเลย 🎉`,
        secondary: ctx.isEn
          ? 'Two weeks of small check-ins makes a genuine difference — keep moving in the gentle pace that feels right for you.'
          : 'สองสัปดาห์ที่ผ่านมาเธอใจดีกับตัวเองขึ้นเยอะมากเลยนะ เดินต่อไปในจังหวะสบายๆ แบบนี้ด้วยกันต่อนะคะ',
      };
    }
  }

  // 4. Day 7 Milestone (1 Week) — strictly once ever
  if (ctx.totalActiveDays === 7 || ctx.consecutiveDays === 7) {
    const milestoneId = 'milestone-day-7';
    if (!store.shownMilestones[milestoneId]) {
      return {
        comboId: `milestone:${milestoneId}`,
        milestoneId,
        primary: ctx.isEn
          ? `1 full week (7 days) together, ${ctx.nameSuffixEn}! ${catBitEn} are cheering for your lovely first-week streak ✨`
          : `ยินดีด้วยนะ${ctx.nameSuffixTh} ครบ 7 วัน (1 สัปดาห์เต็ม) ที่เราดูแลตัวเองไปด้วยกันแล้ว! ${catBitTh}ปรบมือให้รัวๆ เลย ✨`,
        secondary: ctx.isEn
          ? 'Showing up for a full week proves how reliably you can care for yourself — celebrate with a small treat today!'
          : 'ก้าวเล็กๆ ที่แวะมาทำตลอด 1 สัปดาห์กำลังกลายเป็นนิสัยที่น่ารักของเธอแล้วนะ วันนี้อย่าลืมชื่นชมตัวเองเยอะๆ ค่ะ',
      };
    }
  }

  // 5. Day 3 Milestone (Early Habit Spark) — strictly once ever
  if (ctx.totalActiveDays === 3 || ctx.consecutiveDays === 3) {
    const milestoneId = 'milestone-day-3';
    if (!store.shownMilestones[milestoneId]) {
      return {
        comboId: `milestone:${milestoneId}`,
        milestoneId,
        primary: ctx.isEn
          ? `3 days of caring for yourself, ${ctx.nameSuffixEn}! The first 3 days are always the sweetest spark — ${catBitEn} love seeing you here 🐾`
          : `เก่งมากเลย${ctx.nameSuffixTh}! แวะมาดูแลใจตัวเองครบ 3 วันแล้วนะ ช่วง 3 วันแรกนี่แหละสำคัญที่สุด ${catBitTh}ปลื้มใจใหญ่เลย 🐾`,
        secondary: ctx.isEn
          ? 'Keep it light and pressure-free — every gentle check-in helps your new rhythm stick naturally.'
          : 'ค่อยๆ ไปแบบไม่กดดันนะ แค่แวะมาทักทายและดูแลตัวเองวันละนิดแบบนี้ก็เก่งมากๆ แล้วค่ะ',
      };
    }
  }

  return null;
}

/* ========================================================================== *
 * 14-DAY ANTI-REPETITION FILTER & DYNAMIC SENTENCE COMPOSER
 * ========================================================================== */

function pickFromPool<T>(
  pool: PartTemplate<T>[],
  usedIdsIn14Days: Set<string>,
  seed: number,
  usageOrderMap: Map<string, number>
): PartTemplate<T> {
  // Prefer candidates NOT shown in the last 14 days
  const fresh = pool.filter((item) => !usedIdsIn14Days.has(item.id));
  if (fresh.length > 0) {
    // Give higher-priority real-data templates a natural lead without locking out variety
    const highPriority = fresh.filter((item) => (item.priority || 1) >= 2);
    if (highPriority.length > 0 && seed % 3 !== 2) {
      return highPriority[seed % highPriority.length];
    }
    return fresh[seed % fresh.length];
  }
  // If every single part in this pool was already cycled (e.g. heavy "Chat more" clicking),
  // pick the least-recently-used template so nothing repeats back-to-back.
  const sortedByOldest = [...pool].sort(
    (a, b) => (usageOrderMap.get(a.id) ?? -1) - (usageOrderMap.get(b.id) ?? -1)
  );
  return sortedByOldest[0];
}

export function buildDynamicSisterMessage(params: {
  period: SisterPeriod;
  tone: EmotionalTone;
  dateKey: string;
  language: AppLanguage;
  chatOffset?: number;
  isRestDay?: boolean;
  userContext?: SisterUserContext;
}): DynamicSisterMessage {
  const { period, tone, dateKey, language, chatOffset = 0, isRestDay, userContext } = params;
  const store = loadStore();

  // Keep only last 14 days for strict 14-day anti-repetition filtering
  const cutoff14 = shiftDateKey(dateKey, -(RETENTION_DAYS - 1));
  const recentRecords = store.records.filter((r) => r.date >= cutoff14);

  const { resolved, mergedVisitDates } = resolveUserContext({
    dateKey,
    period,
    tone,
    language,
    userContext,
    store,
  });

  // Always update visitDates only outside Demo Mode so Demo data never pollutes real milestones
  const visitChanged =
    !resolved.isDemoMode &&
    (mergedVisitDates.length !== store.visitDates.length ||
      mergedVisitDates[mergedVisitDates.length - 1] !==
        store.visitDates[store.visitDates.length - 1]);
  if (visitChanged) {
    store.visitDates = mergedVisitDates;
  }

  // Deterministic slot key includes period, moodScore, period-mood tag, rest-day status, and sleep bucket
  // so switching period, checking in mood for this period, or toggling Rest Day immediately returns fresh copy
  const moodKey = resolved.todayMoodScore !== null ? String(resolved.todayMoodScore) : 'none';
  const periodMoodSourceKey =
    resolved.periodMoodScore !== null
      ? `pm-${resolved.periodMoodScore}`
      : resolved.todayMoodScore !== null
      ? `dm-${resolved.todayMoodScore}`
      : 'none';
  const restKey = Boolean(isRestDay ?? userContext?.todayLog?.restDay) ? 'rest' : 'active';
  const sleepBucket =
    resolved.sleepMinutes !== null && resolved.sleepMinutes > 0 && resolved.sleepMinutes < 360
      ? 'low-sleep'
      : 'normal';
  const slotKey = `v2-pm::${dateKey}::${period}::${tone}::${moodKey}::${periodMoodSourceKey}::${restKey}::${sleepBucket}::${language}::${chatOffset}`;
  const cached = store.slotCache[slotKey];
  const cachedInvalidDay30 =
    cached?.milestoneId === 'milestone-day-30' &&
    (resolved.isDemoMode || resolved.realUsageDays < 30);
  const cachedWeatherStale =
    cached &&
    !cached.milestoneId &&
    cached.weatherSig !== undefined &&
    cached.weatherSig !== resolved.weatherSig;
  const cachedLegacyWeather =
    cached && !cached.milestoneId && cached.weatherSig === undefined && cached.primary.includes('°C');
  if (
    cached &&
    cached.date === dateKey &&
    !cachedInvalidDay30 &&
    !cachedWeatherStale &&
    !cachedLegacyWeather
  ) {
    if (visitChanged) saveStore(store, dateKey);
    return {
      primary: cached.primary,
      secondary: cached.secondary,
      comboId: cached.comboId,
      milestoneId: cached.milestoneId,
    };
  }
  if (cachedInvalidDay30) {
    delete store.slotCache[slotKey];
    delete store.shownMilestones['milestone-day-30'];
    saveStore(store, dateKey);
  }

  // Priority response when user has checked in mood (period-specific or today's latest) on chatOffset === 0:
  // Tailored to Mood Level (1–5) + Current Time Period + Gentle Storytelling Prompt
  if (chatOffset === 0 && resolved.todayMoodScore !== null) {
    const moodLevel = resolved.todayMoodScore;
    const periodLabelMap: Record<SisterPeriod, { th: string; en: string }> = {
      morning: { th: 'เช้านี้', en: 'this morning' },
      midday: { th: 'ช่วงกลางวันนี้', en: 'this afternoon' },
      evening: { th: 'เย็นนี้', en: 'this evening' },
      night: { th: 'คืนนี้', en: 'tonight' },
      weekend: { th: 'วันหยุดนี้', en: 'this weekend' },
    };
    const pLabel = periodLabelMap[period];
    const nameTh = resolved.nameSuffixTh;
    const nameEn = resolved.nameSuffixEn;

    let primaryText = '';
    let secondaryText = '';

    if (moodLevel <= 2) {
      const stressOrTiredTh =
        moodLevel === 1
          ? `${pLabel.th}ดูเครียดและหนักใจอยู่ใช่ไหมคะ${nameTh} ค่อยๆ วางเรื่องที่กดดันลงสักครู่ก่อนนะ`
          : `${pLabel.th}ดูเหนื่อยล้าหน่อยนะ${nameTh} ไม่ต้องฝืนเก่งเลย แวะพักหายใจเบาๆ อยู่กับพี่สาวก่อนได้นะ`;
      const stressOrTiredEn =
        moodLevel === 1
          ? `Feeling stressed or overwhelmed ${pLabel.en}, ${nameEn}? Set the heavy weight down for a quiet moment.`
          : `Feeling tired ${pLabel.en}, ${nameEn}? No need to push hard — pause and breathe gently with me.`;
      primaryText = resolved.isEn ? stressOrTiredEn : stressOrTiredTh;
      secondaryText = resolved.isEn
        ? 'You have been carrying a lot — is something weighing on your heart or making you feel down? Try jotting it out gently in your diary; I am always here to listen.'
        : 'เหนื่อยหน่อยนะช่วงนี้ มีเรื่องอะไรที่ทำให้ไม่สบายใจหรือเสียใจอยู่หรือเปล่าคะ? ลองแวะจดระบายไว้ในสมุดบันทึกดูได้นะ พี่สาวรับฟังเสมอค่ะ';
    } else if (moodLevel === 3) {
      primaryText = resolved.isEn
        ? `Things feel calm and steady ${pLabel.en}, ${nameEn} — a peaceful, unhurried rhythm is lovely too.`
        : `${pLabel.th}ใจดูนิ่งๆ เรื่อยๆ สบายใจดีจังเลยนะ${nameTh} ค่อยๆ ใช้เวลาในจังหวะของตัวเองได้เลยค่ะ`;
      secondaryText = resolved.isEn
        ? 'A calm, neutral heart gives you quiet space — if there is any small moment worth remembering, feel free to jot a short note for this part of your day.'
        : 'ช่วงนี้ใจนิ่งๆ ดีจัง ถ้ามีเรื่องเล็กๆ ที่อยากเก็บไว้จำ ลองจดบันทึกสั้นๆ ของช่วงวันนี้ดูได้นะคะ';
    } else {
      const brightTh =
        moodLevel === 5
          ? `${pLabel.th}เบิกบานสดใสเต็มเปี่ยมเลยนะ${nameTh}! พลังความสุขส่งมาถึงพี่สาวเลยค่ะ`
          : `${pLabel.th}ดูสบายใจและราบรื่นดีจังเลยนะ${nameTh}! อุ่นใจที่ได้เห็นคุณยิ้มได้แบบนี้ค่ะ`;
      const brightEn =
        moodLevel === 5
          ? `You are glowing with bright joy ${pLabel.en}, ${nameEn}! Your happy energy warms my heart too.`
          : `So glad you are feeling calm and good ${pLabel.en}, ${nameEn}! It makes me smile seeing you at ease.`;
      primaryText = resolved.isEn ? brightEn : brightTh;
      secondaryText = resolved.isEn
        ? 'Seeing you in such good spirits makes me smile too! What made you happy? Jot this bright feeling down as a little spark of encouragement for another day.'
        : 'เห็นคุณอารมณ์ดีพี่สาวก็ยิ้มตามเลย! ดีใจเรื่องอะไรอยู่คะ? ลองจดความรู้สึกดีๆ นี้เก็บไว้เป็นพลังใจในวันหน้าดูนะ';
    }

    const moodPromptMsg: DynamicSisterMessage = {
      primary: primaryText,
      secondary: secondaryText,
      comboId: `period-mood:${period}:${moodLevel}`,
    };
    store.slotCache[slotKey] = {
      ...moodPromptMsg,
      date: dateKey,
      weatherSig: resolved.weatherSig,
    };
    saveStore(store, dateKey);
    return moodPromptMsg;
  }

  // Check Milestone & Context Triggers ONLY on chatOffset === 0 AND when user has NOT explicitly logged today's mood
  if (chatOffset === 0 && resolved.todayMoodScore === null) {
    const milestoneMsg = detectMilestoneMessage(resolved, store);
    if (milestoneMsg && milestoneMsg.milestoneId) {
      store.shownMilestones[milestoneMsg.milestoneId] = dateKey;
      store.slotCache[slotKey] = {
        ...milestoneMsg,
        date: dateKey,
        weatherSig: resolved.weatherSig,
      };
      store.records = [
        ...recentRecords,
        {
          date: dateKey,
          slotKey,
          comboId: milestoneMsg.comboId,
          p1Id: milestoneMsg.milestoneId,
          p2Id: milestoneMsg.milestoneId,
          p3Id: milestoneMsg.milestoneId,
          milestoneId: milestoneMsg.milestoneId,
        },
      ];
      saveStore(store, dateKey);
      return milestoneMsg;
    }
  }

  // Build 14-day exclusion sets + recency index map
  const usedComboIds = new Set<string>();
  const usedP1Ids = new Set<string>();
  const usedP2Ids = new Set<string>();
  const usedP3Ids = new Set<string>();
  const usageOrderMap = new Map<string, number>();

  recentRecords.forEach((rec, idx) => {
    usedComboIds.add(rec.comboId);
    usedP1Ids.add(rec.p1Id);
    usedP2Ids.add(rec.p2Id);
    usedP3Ids.add(rec.p3Id);
    usageOrderMap.set(rec.p1Id, idx);
    usageOrderMap.set(rec.p2Id, idx);
    usageOrderMap.set(rec.p3Id, idx);
  });

  // Eligible pools for each of the 3 parts
  const eligibleP1 = PART1_OPENERS[period].filter(
    (t) => (!t.isEligible || t.isEligible(resolved)) && (!t.toneFit || t.toneFit === 'any' || t.toneFit === tone)
  );

  const eligibleP2All = PART2_CONTEXT_BRIDGES.filter((t) => {
    if (t.isEligible && !t.isEligible(resolved)) return false;
    if (tone === 'compassion') {
      // Never pick momentum-only lines when the user is tired or stressed
      return t.toneFit !== 'momentum';
    }
    if (tone === 'momentum') {
      return t.toneFit !== 'compassion';
    }
    return t.toneFit !== 'compassion';
  });

  // When user has selected today's mood (1..5), prioritize exact mood-matched Part 2 bridges on chatOffset === 0
  const exactMoodP2 =
    chatOffset === 0 && resolved.todayMoodScore !== null
      ? eligibleP2All.filter((t) => t.moodFit === resolved.todayMoodScore)
      : [];
  const eligibleP2 = exactMoodP2.length > 0 ? exactMoodP2 : eligibleP2All;

  const eligibleP3 = PART3_CLOSINGS[period].filter((t) => {
    if (t.isEligible && !t.isEligible(resolved)) return false;
    if (tone === 'compassion') return true; // Compassion can use gentle + compassion closings
    return t.toneFit !== 'compassion';
  });

  const baseSeed = stableHash(`${dateKey}|${period}|${tone}|${moodKey}|${chatOffset}`);

  // Pick Part 1, Part 2, Part 3 avoiding any 14-day repetition
  let p1 = pickFromPool(eligibleP1, usedP1Ids, baseSeed, usageOrderMap);
  let p2 = pickFromPool(eligibleP2, usedP2Ids, baseSeed + 17, usageOrderMap);
  let p3 = pickFromPool(eligibleP3, usedP3Ids, baseSeed + 31, usageOrderMap);
  let comboId = `${p1.id}|${p2.id}|${p3.id}`;

  // Guarantee unique 3-part combination not seen in the last 14 days
  if (usedComboIds.has(comboId)) {
    outer: for (let i = 0; i < eligibleP1.length; i += 1) {
      const cand1 = eligibleP1[(baseSeed + i) % eligibleP1.length];
      for (let j = 0; j < eligibleP2.length; j += 1) {
        const cand2 = eligibleP2[(baseSeed + 17 + j) % eligibleP2.length];
        for (let k = 0; k < eligibleP3.length; k += 1) {
          const cand3 = eligibleP3[(baseSeed + 31 + k) % eligibleP3.length];
          const candCombo = `${cand1.id}|${cand2.id}|${cand3.id}`;
          if (!usedComboIds.has(candCombo)) {
            p1 = cand1;
            p2 = cand2;
            p3 = cand3;
            comboId = candCombo;
            break outer;
          }
        }
      }
    }
  }

  const part1Text = p1.render(resolved).trim();
  const part2Text = p2.render(resolved).trim();
  const part3Text = p3.render(resolved).trim();

  const composed: DynamicSisterMessage = {
    primary: `${part1Text} ${part2Text}`.trim(),
    secondary: part3Text,
    comboId,
  };

  store.slotCache[slotKey] = {
    ...composed,
    date: dateKey,
    weatherSig: resolved.weatherSig,
  };
  store.records = [
    ...recentRecords,
    {
      date: dateKey,
      slotKey,
      comboId,
      p1Id: p1.id,
      p2Id: p2.id,
      p3Id: p3.id,
    },
  ];
  saveStore(store, dateKey);

  return composed;
}

/**
 * Concise 1–2 line teaser exclusively for the Home Daily Sister card.
 * Uses a completely separate pool from `buildDynamicSisterMessage` so tapping
 * into the Daily Sister modal never repeats the exact same sentence.
 */
export function buildHomeSisterTeaser(params: {
  period: SisterPeriod;
  tone: EmotionalTone;
  dateKey: string;
  language: AppLanguage;
  isRestDay?: boolean;
  userContext?: SisterUserContext;
}): string {
  const { period, tone, dateKey, language, isRestDay = false, userContext } = params;
  const isEn = language === 'en';
  const rawWeatherSnap = userContext?.weather || userContext?.todayLog?.weatherSnapshot || null;
  const hasValidLiveWeather = Boolean(
    rawWeatherSnap &&
      typeof rawWeatherSnap.temperatureC === 'number' &&
      Number.isFinite(rawWeatherSnap.temperatureC) &&
      typeof rawWeatherSnap.fetchedAtMs === 'number' &&
      Number.isFinite(rawWeatherSnap.fetchedAtMs)
  );
  const weatherSnap = hasValidLiveWeather ? rawWeatherSnap : null;
  const tempC = weatherSnap ? Math.round(weatherSnap.temperatureC) : null;
  const shortArea = weatherSnap
    ? weatherSnap.isFallbackLocation
      ? ''
      : weatherSnap.localityName?.trim() || weatherSnap.provinceName?.trim() || ''
    : '';

  const tempTagTh =
    tempC !== null ? ` ${shortArea ? `แถว${shortArea} ` : ''}${tempC}°C` : '';
  const tempTagEn =
    tempC !== null ? ` (${shortArea ? `${shortArea} ` : ''}${tempC}°C)` : '';

  if (isRestDay) {
    const restPool = isEn
      ? [
          `Slow Rest Day${tempTagEn} — no rush at all today. Tap to chat gently with Sister ▾`,
          `Today is yours to recharge${tempTagEn}. Tap anytime if you want a cozy check-in ▾`,
        ]
      : [
          `วันนี้เป็นวันพักใจสบายๆ${tempTagTh} ไม่ต้องรีบเลยนะ แตะเข้ามาคุยเล่นกับพี่สาวได้เสมอ ▾`,
          `โหมดพักใจเปิดอยู่${tempTagTh} พักหายใจเบาๆ แล้วค่อยแตะคุยกับพี่สาวเมื่อพร้อมนะ ▾`,
        ];
    return restPool[stableHash(`home-rest|${dateKey}|${period}`) % restPool.length];
  }

  // Strictly today's selected mood (preferring current period check-in, then today's latest moodScore)
  const todayMoodScore =
    userContext?.todayLog?.moodByPeriod?.[period]?.score ??
    userContext?.moodScore ??
    userContext?.todayLog?.moodScore ??
    null;
  if (todayMoodScore !== null) {
    const moodTeaserPools: Record<1 | 2 | 3 | 4 | 5, { th: string[]; en: string[] }> = {
      1: {
        th: [
          `ตอนนี้เครียดอยู่ใช่ไหม${tempTagTh} แวะวางเรื่องหนักแล้วพักหายใจกับพี่สาวสักครู่ก่อนนะ ▾`,
          `ถ้าวันนี้กดดันเกินไป${tempTagTh} แตะเข้ามาคุยเบาๆ หรือเปิดโหมดพักใจกับพี่สาวได้เลยนะ ▾`,
        ],
        en: [
          `Feeling stressed right now${tempTagEn}? Pause, exhale, and tap to unwind with Sister ▾`,
          `Heavy pressure today${tempTagEn}? Tap inside for a calm breather or Rest Day with Sister ▾`,
        ],
      },
      2: {
        th: [
          `วันนี้เหนื่อยล้าหน่อยนะ${tempTagTh} ไม่ต้องฝืนเก่งเลย แตะเข้ามาพักใจคุยกับพี่สาวไหม ▾`,
          `แบตเหลือน้อยก็ไม่เป็นไรนะ${tempTagTh} พักสายตาจิบน้ำแล้วแวะคุยเบาๆ กับพี่สาวได้เสมอ ▾`,
        ],
        en: [
          `Feeling tired today${tempTagEn}? Take it easy and tap to rest gently with Sister ▾`,
          `Low battery is okay${tempTagEn} — sip some water and tap to chat softly with Sister ▾`,
        ],
      },
      3: {
        th: [
          `วันเฉยๆ เรียบๆ แบบนี้${tempTagTh} ค่อยๆ ไปในจังหวะสบายๆ แวะดูสรุปวันนี้กับพี่สาวไหม ▾`,
          `จังหวะธรรมดาที่ไม่ต้องเร่งรีบ${tempTagTh} แตะเข้ามาเช็กโฟกัสเบาๆ กับพี่สาวได้เลย ▾`,
        ],
        en: [
          `Steady, quiet day${tempTagEn} — move at your natural pace and tap to check in with Sister ▾`,
          `Calm, neutral rhythm today${tempTagEn}. Tap inside for a light check-in with Sister ▾`,
        ],
      },
      4: {
        th: [
          `วันนี้รู้สึกสบายใจดีจัง${tempTagTh} เก็บความผ่อนคลายนี้ไว้แล้วแวะคุยกับพี่สาวได้เลย ▾`,
          `ใจสงบสบายแบบนี้${tempTagTh} แตะเปิดดูมุมดูแลตัวเองสบายๆ กับพี่สาวข้างในกันไหม ▾`,
        ],
        en: [
          `Feeling calm and at ease${tempTagEn} — keep this cozy pace and tap to chat with Sister ▾`,
          `Peaceful mood today${tempTagEn}! Tap inside for a light, happy check-in with Sister ▾`,
        ],
      },
      5: {
        th: [
          `วันนี้เบิกบานสดใสสุดๆ เลย${tempTagTh} พลังดีแบบนี้แวะมาต่อยอดความสุขกับพี่สาวกันนะ ▾`,
          `ใจฟูอารมณ์ดีเต็มเปี่ยม${tempTagTh} แตะเข้ามาเก็บเรื่องดีๆ ของวันนี้กับพี่สาวได้เลย ▾`,
        ],
        en: [
          `Glowing with joy today${tempTagEn}! Ride this bright spark and tap to chat with Sister ▾`,
          `Such upbeat energy${tempTagEn}! Tap inside to savor today’s wins with Sister ▾`,
        ],
      },
    };
    const list = isEn ? moodTeaserPools[todayMoodScore].en : moodTeaserPools[todayMoodScore].th;
    return list[stableHash(`home-mood|${dateKey}|${period}|${todayMoodScore}`) % list.length];
  }

  // Personalize Home teaser from Onboarding Q1 (supportAreas) & Q2 (startPace) when today's mood hasn't been logged yet
  const onboardingProfile = userContext?.onboardingProfile || readOnboardingLifestyleProfile();
  const primarySupport = onboardingProfile?.supportAreas?.[0];
  const startPace = onboardingProfile?.startPace;
  if (primarySupport || startPace) {
    const isSteady = startPace === 'steady';
    const supportAreaCopy: Record<
      NonNullable<typeof primarySupport>,
      { gentleTh: string[]; steadyTh: string[]; gentleEn: string[]; steadyEn: string[] }
    > = {
      rest_heart: {
        gentleTh: [
          `วันนี้พักใจเบาๆ กันนะ${tempTagTh} ไม่ต้องรีบหรือฝืนเก่งเลย แตะมาหายใจช้าๆ กับพี่สาวได้เสมอ ▾`,
          `ค่อยๆ ไปในจังหวะที่ใจสบายนะ${tempTagTh} เหนื่อยเมื่อไหร่แวะมาพักคุยกับพี่สาวข้างในได้เลย ▾`,
        ],
        steadyTh: [
          `วันนี้มาดูแลใจให้สงบอย่างสม่ำเสมอกันนะ${tempTagTh} แตะเช็กจังหวะพักใจและเป้าหมายกับพี่สาวได้เลย ▾`,
          `ใจที่สงบช่วยให้เดินต่อได้ไกล${tempTagTh} แวะอัปเดตเป้าหมายพักใจของวันนี้กับพี่สาวกันนะ ▾`,
        ],
        gentleEn: [
          `Take it softly today${tempTagEn} — no rushing, no pressure. Tap to unwind with Sister ▾`,
          `Move at the pace that feels kindest today${tempTagEn}. Tap anytime to breathe with Sister ▾`,
        ],
        steadyEn: [
          `Steady calm builds lasting balance${tempTagEn}. Tap to check in on your mindful goals with Sister ▾`,
          `Let us keep your calm rhythm going today${tempTagEn} — tap to review with Sister ▾`,
        ],
      },
      sleep_health: {
        gentleTh: [
          `วันนี้ดูแลร่างกายกับเวลานอนแบบเบาๆ กันนะ${tempTagTh} แค่จิบน้ำหรือยืดเส้นนิดเดียวก็เก่งแล้ว ▾`,
          `ค่อยๆ เติมพลังกายทีละนิดนะ${tempTagTh} แวะเช็กเป้าหมายสุขภาพวันนี้กับพี่สาวได้เลย ▾`,
        ],
        steadyTh: [
          `พร้อมเก็บเป้าหมายสุขภาพและการนอนวันนี้หรือยัง${tempTagTh} แตะเข้ามาเช็กจังหวะกับพี่สาวได้เลย ▾`,
          `ดูแลร่างกายและเวลานอนให้ต่อเนื่องทุกวันนะ${tempTagTh} พี่สาวสรุปเป้าหมายวันนี้ไว้ให้แล้ว ▾`,
        ],
        gentleEn: [
          `Gentle care for your body & sleep today${tempTagEn} — even one sip of water counts. Tap to chat ▾`,
          `Easy health rhythm today${tempTagEn} — tap to check in softly with Sister ▾`,
        ],
        steadyEn: [
          `Ready to stay on track with sleep & health today${tempTagEn}? Tap to check in with Sister ▾`,
          `Consistent health habits add up fast${tempTagEn} — tap to view today’s focus with Sister ▾`,
        ],
      },
      light_work_money: {
        gentleTh: [
          `วันนี้ค่อยๆ จัดการงานกับเงินทีละเรื่องแบบไม่กดดันนะ${tempTagTh} แตะดูสรุปเบาๆ กับพี่สาวได้เลย ▾`,
          `เริ่มจากเรื่องเล็กๆ ที่ทำไหวก่อนนะ${tempTagTh} พี่สาวช่วยดูงานและรายจ่ายให้ข้างในแล้ว ▾`,
        ],
        steadyTh: [
          `มาโฟกัสงานสำคัญและติดตามการเงินให้เป๊ะขึ้นอีกนิดกันนะ${tempTagTh} แตะดูแผนวันนี้กับพี่สาวได้เลย ▾`,
          `พร้อมเดินหน้าเป้าหมายงานและการเงินวันนี้แล้วใช่ไหม${tempTagTh} พี่สาวสรุปไว้ให้เรียบร้อย ▾`,
        ],
        gentleEn: [
          `One light work or money step at a time today${tempTagEn} — zero pressure. Tap to open Sister ▾`,
          `Keep work & spending simple today${tempTagEn}. Tap inside for a calm overview with Sister ▾`,
        ],
        steadyEn: [
          `Clear focus for your work & money goals today${tempTagEn} — tap to check your plan with Sister ▾`,
          `Stay steady on today’s priorities & tracking${tempTagEn}. Tap to check in with Sister ▾`,
        ],
      },
      journal_reflect: {
        gentleTh: [
          `วันนี้แวะจดเรื่องสั้นๆ หรือทบทวนใจสักบรรทัดแบบสบายๆ ไหม${tempTagTh} แตะคุยกับพี่สาวได้เลย ▾`,
          `ไม่ต้องเขียนยาวเลยนะ${tempTagTh} แค่เก็บความคิดเล็กๆ วันละนิดกับพี่สาวก็มีความหมายแล้ว ▾`,
        ],
        steadyTh: [
          `มาเก็บจังหวะการอ่านและทบทวนตัวเองให้ต่อเนื่องกันนะ${tempTagTh} แตะเปิดสมุดกับพี่สาวได้เลย ▾`,
          `ทุกบันทึกที่สะสมไว้ช่วยให้เห็นตัวเองชัดขึ้น${tempTagTh} แตะอัปเดตวันนี้กับพี่สาวกันนะ ▾`,
        ],
        gentleEn: [
          `Just one gentle line of reflection is plenty today${tempTagEn}. Tap to check in with Sister ▾`,
          `No need to write a lot today${tempTagEn} — tap inside for a light reflection with Sister ▾`,
        ],
        steadyEn: [
          `Keep your reading & reflection streak going today${tempTagEn} — tap to check in with Sister ▾`,
          `Every steady note helps you grow clearer${tempTagEn}. Tap inside to reflect with Sister ▾`,
        ],
      },
    };

    if (primarySupport && supportAreaCopy[primarySupport]) {
      const pack = supportAreaCopy[primarySupport];
      const list = isEn
        ? isSteady
          ? pack.steadyEn
          : pack.gentleEn
        : isSteady
        ? pack.steadyTh
        : pack.gentleTh;
      return list[
        stableHash(`home-onb|${dateKey}|${period}|${primarySupport}|${startPace || 'gentle'}`) %
          list.length
      ];
    }

    if (isSteady) {
      const steadyGeneric = isEn
        ? [
            `Steady pace today${tempTagEn} — tap to review your goals and keep momentum with Sister ▾`,
            `Ready to track today’s progress${tempTagEn}? Tap inside to plan with Sister ▾`,
          ]
        : [
            `วันนี้มาเก็บเป้าหมายให้ต่อเนื่องตามแผนกันนะ${tempTagTh} แตะดูสรุปและจังหวะวันนี้กับพี่สาวได้เลย ▾`,
            `จังหวะดีเลย${tempTagTh} แวะเช็กความคืบหน้าและวางแผนวันนี้กับพี่สาวข้างในกันนะ ▾`,
          ];
      return steadyGeneric[stableHash(`home-steady|${dateKey}|${period}`) % steadyGeneric.length];
    }
  }

  if (tone === 'compassion') {
    const gentlePool: Record<SisterPeriod, { th: string[]; en: string[] }> = {
      morning: {
        th: [
          `เช้านี้${tempTagTh} ค่อยๆ เริ่มวันแบบเบาๆ ก็พอนะ กดเข้ามาให้พี่สาวช่วยดูวันนี้ให้ไหม ▾`,
          `อรุณสวัสดิ์${tempTagTh} วันนี้ดูแลใจตัวเองก่อนเลย แตะคุยกับพี่สาวได้เลยนะ ▾`,
        ],
        en: [
          `Easy morning${tempTagEn} — let us start softly today. Tap to check in with Sister ▾`,
          `Good morning${tempTagEn}, be gentle with yourself today. Tap to chat inside ▾`,
        ],
      },
      midday: {
        th: [
          `เที่ยงนี้${tempTagTh} พักสายตากับดื่มน้ำสักแก้วก่อนนะ กดคุยกับพี่สาวได้เลย ▾`,
          `กลางวันแล้ว${tempTagTh} เหนื่อยหน่อยก็พักก่อนได้นะ แตะเปิดดูคำแนะนำเบาๆ จากพี่สาว ▾`,
        ],
        en: [
          `Midday pause${tempTagEn} — grab a sip of water and breathe. Tap to chat with Sister ▾`,
          `Halfway through the day${tempTagEn} — take it easy and tap to see Sister’s note ▾`,
        ],
      },
      evening: {
        th: [
          `เย็นนี้${tempTagTh} วางเรื่องหนักๆ ลงก่อนนะ แตะเข้ามาพักใจคุยกับพี่สาวได้เลย ▾`,
          `ผ่านวันนี้มาเก่งมากแล้ว${tempTagTh} แวะเช็กสรุปเย็นนี้กับพี่สาวไหม ▾`,
        ],
        en: [
          `Evening is here${tempTagEn} — set the heavy stuff down. Tap to unwind with Sister ▾`,
          `You made it through today${tempTagEn}. Tap to check in gently with Sister ▾`,
        ],
      },
      night: {
        th: [
          `ดึกแล้ว${tempTagTh} ค่อยๆ ผ่อนคลายเตรียมพักผ่อนนะ แตะเปิดมุมก่อนนอนกับพี่สาว ▾`,
          `คืนนี้${tempTagTh} ปล่อยวางเรื่องค้างไว้ก่อนได้นะ กดคุยกับพี่สาวก่อนนอนได้เลย ▾`,
        ],
        en: [
          `Quiet night${tempTagEn} — time to soften into rest. Tap for your bedtime check-in ▾`,
          `Late evening${tempTagEn} — let today go gently. Tap to wind down with Sister ▾`,
        ],
      },
      weekend: {
        th: [
          `วันหยุดสบายๆ${tempTagTh} ให้เวลาตัวเองได้ชาร์จแบตเต็มที่นะ กดคุยกับพี่สาวได้เลย ▾`,
          `สุดสัปดาห์นี้${tempTagTh} ไม่ต้องเร่งรีบเลย แตะเข้ามาดูไอเดียพักใจกับพี่สาว ▾`,
        ],
        en: [
          `Cozy weekend${tempTagEn} — recharge at your own pace. Tap to chat with Sister ▾`,
          `Slow weekend ahead${tempTagEn}. Tap inside for gentle rest ideas with Sister ▾`,
        ],
      },
    };
    const list = isEn ? gentlePool[period].en : gentlePool[period].th;
    return list[stableHash(`home-comp|${dateKey}|${period}`) % list.length];
  }

  const teaserPools: Record<SisterPeriod, { th: string[]; en: string[] }> = {
    morning: {
      th: [
        `เช้านี้${tempTagTh} แวะเช็กงานสำคัญ ไพ่ประจำวัน หรือสีมงคลก่อนเริ่มวันไหม? กดคุยกับพี่สาวได้เลย ▾`,
        `สวัสดีตอนเช้า${tempTagTh} พี่สาวเตรียมสรุปเช้านี้กับมุมวางแผนเบาๆ ไว้ให้แล้ว แตะดูได้เลย ▾`,
        `เริ่มเช้าวันใหม่${tempTagTh} ลองแวะดูโฟกัสวันนี้หรือเปิดไพ่รับพลังใจกันไหม? กดเปิดได้เลย ▾`,
        `อากาศเช้านี้${tempTagTh} เหมาะกับเริ่มวันแบบสบายๆ แตะเข้ามาคุยกับพี่สาวได้เลย ▾`,
      ],
      en: [
        `Morning${tempTagEn} — ready for today’s priorities, tarot, or lucky colors? Tap to chat ▾`,
        `Good morning${tempTagEn}! Sister has your morning brief ready inside. Tap to open ▾`,
        `Fresh start${tempTagEn} — tap to peek at today’s gentle plan with Sister ▾`,
      ],
    },
    midday: {
      th: [
        `เที่ยงนี้${tempTagTh} แวะเช็กนัดหมายบ่ายหรือพักดื่มน้ำสักแก้วไหม? กดคุยกับพี่สาวได้เลย ▾`,
        `พักเที่ยงแล้ว${tempTagTh} แวะเช็กพลังใจกลางวันหรือจดอะไรค้างไว้ไหม? แตะคุยกับพี่สาวเลย ▾`,
        `ครึ่งวันแล้วนะ${tempTagTh} แวะยืดเส้นยืดสายแล้วเช็กงานช่วงบ่ายกับพี่สาวไหม? กดเปิดได้เลย ▾`,
        `บ่ายนี้${tempTagTh} เติมน้ำเย็นๆ สักแก้วแล้วแวะดูสรุปกลางวันข้างในกันไหม? กดคุยกับพี่สาว ▾`,
      ],
      en: [
        `Midday${tempTagEn} — want to check afternoon plans or take a quick water break? Tap inside ▾`,
        `Halfway there${tempTagEn}! Tap to check your afternoon focus with Sister ▾`,
        `Lunchtime check-in${tempTagEn} — stretch your shoulders and tap to chat with Sister ▾`,
      ],
    },
    evening: {
      th: [
        `เย็นนี้${tempTagTh} แวะทบทวนงานค้างหรือเตรียมรายการพรุ่งนี้ไว้เบาๆ ไหม? กดคุยกับพี่สาวได้เลย ▾`,
        `เลิกงานแล้วหรือยัง${tempTagTh} แวะเก็บงานวันนี้แล้วพักหายใจกับพี่สาวไหม? แตะเปิดดูได้เลย ▾`,
        `ช่วงเย็นสบายๆ${tempTagTh} พี่สาวช่วยสรุปสิ่งที่ทำวันนี้กับลิสต์พรุ่งนี้ไว้ให้แล้ว กดดูได้เลย ▾`,
        `ใกล้ค่ำแล้ว${tempTagTh} แวะจดโน้ตสั้นๆ หรือเช็กรายการซื้อของกับพี่สาวไหม? แตะคุยได้เลย ▾`,
      ],
      en: [
        `Evening${tempTagEn} — want to wrap up today or jot down tomorrow’s plan? Tap to chat ▾`,
        `Winding down${tempTagEn}? Tap inside to review today gently with Sister ▾`,
        `Cozy evening${tempTagEn} — check your pending items or notes with Sister ▾`,
      ],
    },
    night: {
      th: [
        `ดึกนี้${tempTagTh} แวะวางเรื่องในหัวแล้วจดเรื่องดีๆ ก่อนนอนสักบรรทัดไหม? กดคุยกับพี่สาวได้เลย ▾`,
        `ใกล้เวลานอนแล้ว${tempTagTh} แวะเปิดมุมผ่อนคลายและเช็กใจก่อนพักผ่อนกับพี่สาวนะ ▾`,
        `คืนนี้${tempTagTh} เก็บความภูมิใจเล็กๆ ของวันนี้ไว้ก่อนนอนกันไหม? แตะคุยกับพี่สาวได้เลย ▾`,
        `ก่อนหลับคืนนี้${tempTagTh} พักหน้าจอแล้วแวะส่งท้ายวันเบาๆ กับพี่สาวนะ ▾`,
      ],
      en: [
        `Bedtime${tempTagEn} — want to write one cozy gratitude line before sleep? Tap inside ▾`,
        `Quiet night${tempTagEn} — tap to wind down and check in with Sister ▾`,
        `Before you sleep${tempTagEn}, tap for a calm evening close with Sister ▾`,
      ],
    },
    weekend: {
      th: [
        `วันหยุดนี้${tempTagTh} อยากพักผ่อนชิลๆ หรือจัดบ้านเบาๆ แวะคุยกับพี่สาวได้เลย ▾`,
        `สุดสัปดาห์สบายๆ${tempTagTh} แวะดูสรุปสัปดาห์ที่ผ่านมาหรือวางแผนพักใจข้างในไหม? กดเปิดเลย ▾`,
        `วันพักผ่อน${tempTagTh} พี่สาวเตรียมมุมเช็กอินวันหยุดแบบไม่เร่งรีบไว้ให้แล้ว แตะดูได้เลย ▾`,
      ],
      en: [
        `Weekend mode${tempTagEn} — want a relaxed check-in or gentle weekly recap? Tap inside ▾`,
        `Happy weekend${tempTagEn}! Tap to unwind and chat with Sister ▾`,
      ],
    },
  };

  const list = isEn ? teaserPools[period].en : teaserPools[period].th;
  return list[stableHash(`home-teaser|${dateKey}|${period}|${tone}`) % list.length];
}
