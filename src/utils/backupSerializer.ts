import type { AppLanguage, AppState } from '../types/journal';
import { stripRawHealthFieldsFromDailyLogs } from '../services/weatherAndHealth';
import {
  SISTER_REAL_FIRST_ACTIVE_MS_KEY,
  readSisterMessageHistoryForBackup,
  readSisterShownMilestones,
  restoreSisterMessageHistoryFromBackup,
  type SisterMessageHistoryBackup,
} from './sisterMessageEngine';
import {
  FEATURE_HUB_PREFS_STORAGE_KEY,
  FEATURE_HUB_UPDATED_EVENT,
  FEATURE_USAGE_COUNTS_STORAGE_KEY,
  readFeatureHubPreferences,
  readFeatureUsageCounts,
  saveFeatureHubPreferences,
  type FeatureHubPreferences,
  type FeatureShortcutId,
} from './featureShortcuts';
import { normalizeRewardHistory } from './rewardHistory';
import {
  FOCUS_PREFS_STORAGE_KEY,
  mergeFocusSessions,
  readFocusPreferences,
  readFocusSessions,
  replaceFocusSessions,
  sanitizeFocusSessions,
  saveFocusPreferences,
  type FocusPreferences,
  type FocusSessionRecord,
} from './focusStorage';

import {
  DEFAULT_THEME_SCHEDULE_END,
  DEFAULT_THEME_SCHEDULE_START,
  normalizeThemeScheduleTime,
  readStoredThemeSchedule,
} from './themeSchedule';

export const BACKUP_APP_NAME = 'Cattery Journal' as const;
export const BACKUP_SCHEMA_VERSION = 1;
const SISTER_CLEARED_STORAGE_KEY = 'cattery_sister_cleared_v1';

export interface BackupMetadata {
  appName: typeof BACKUP_APP_NAME;
  schemaVersion: number;
  exportedAt: string;
}

export interface BackupFeatureShortcutsData {
  prefs?: FeatureHubPreferences;
  usageCounts?: Partial<Record<FeatureShortcutId, number>>;
}

export interface BackupAuxiliaryData {
  sisterMessageHistory?: SisterMessageHistoryBackup | null;
  shownMilestones?: Record<string, string> | null;
  hasShownMilestonesField: boolean;
  realFirstActiveMs?: number | null;
  sisterCleared?: Record<string, unknown> | null;
  featureShortcuts?: BackupFeatureShortcutsData | null;
  focusSessions?: FocusSessionRecord[] | null;
  hasFocusSessionsField?: boolean;
  focusPreferences?: FocusPreferences | null;
}

export interface SanitizedBackupDocument extends Omit<AppState, 'healthData'> {
  backupMetadata: BackupMetadata;
  sisterMessageHistory?: SisterMessageHistoryBackup;
  realFirstActiveMs?: number;
  sisterCleared?: Record<string, unknown>;
  featureShortcuts?: BackupFeatureShortcutsData;
  focusSessions?: FocusSessionRecord[];
  focusPreferences?: FocusPreferences;
}

export interface BackupPreviewSummary {
  fileName?: string;
  exportedAt?: string;
  schemaVersion?: number;
  catsCount: number;
  goalsCount: number;
  bujoEntriesCount: number;
  dailyLogsCount: number;
  transactionsCount: number;
  todoCount: number;
  hasLegacyFormat: boolean;
}

export type BackupValidationResult =
  | {
      valid: true;
      payload: AppState;
      summary: BackupPreviewSummary;
      backupExtras: BackupAuxiliaryData;
    }
  | {
      valid: false;
      errorTh: string;
      errorEn: string;
    };

/**
 * Explicit credential / secret key patterns to remove recursively before export.
 * Intentionally avoids matching non-secret domain fields like `secretId`, `isSecret`,
 * or `unlockedFamilySecretCats`.
 */
const SENSITIVE_KEY_PATTERNS: RegExp[] = [
  /^access[_-]?token$/i,
  /^refresh[_-]?token$/i,
  /^id[_-]?token$/i,
  /^oauth[_-]?token$/i,
  /^auth[_-]?token$/i,
  /^bearer[_-]?token$/i,
  /^session[_-]?token$/i,
  /^csrf[_-]?token$/i,
  /^token$/i,
  /^api[_-]?key$/i,
  /api[_-]?key$/i,
  /^password$/i,
  /^passphrase$/i,
  /^appPin$/i,
  /^pinHash$/i,
  /^biometricCredentialId$/i,
  /^client[_-]?secret$/i,
  /^private[_-]?key$/i,
  /^authSecret$/i,
];

function isSensitiveKey(key: string): boolean {
  return SENSITIVE_KEY_PATTERNS.some((pattern) => pattern.test(key));
}

export function stripSensitiveBackupFields<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripSensitiveBackupFields(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (isSensitiveKey(k)) continue;
      if (v === undefined) continue;
      out[k] = stripSensitiveBackupFields(v);
    }
    return out as T;
  }
  return value;
}

export function createBackupMetadata(exportedAt = new Date().toISOString()): BackupMetadata {
  return {
    appName: BACKUP_APP_NAME,
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt,
  };
}

function readRealFirstActiveMsForBackup(): number | undefined {
  if (typeof window === 'undefined' || !window.localStorage) return undefined;
  try {
    const raw = window.localStorage.getItem(SISTER_REAL_FIRST_ACTIVE_MS_KEY);
    if (!raw) return undefined;
    const num = Number(raw);
    if (Number.isFinite(num) && num >= Date.UTC(2020, 0, 1)) {
      return Math.floor(num);
    }
  } catch {
    // ignore storage errors
  }
  return undefined;
}

function readSisterClearedForBackup(): Record<string, unknown> | undefined {
  if (typeof window === 'undefined' || !window.localStorage) return undefined;
  try {
    const raw = window.localStorage.getItem(SISTER_CLEARED_STORAGE_KEY);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw);
    if (isPlainRecord(parsed)) {
      return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return undefined;
}

/**
 * Restores auxiliary localStorage keys bundled in a JSON backup.
 * When restoring an older backup file that lacks `shownMilestones` and `sisterMessageHistory`,
 * clears the existing `cattery_sister_msg_history_v1` rather than leaving stale local data behind.
 */
export function applyBackupAuxiliaryData(
  extras?: BackupAuxiliaryData | null,
  options?: { replaceMode?: boolean }
): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  const replaceMode = Boolean(options?.replaceMode);

  // 1) Daily Sister message history (shownMilestones + visitDates + records)
  if (extras?.sisterMessageHistory || extras?.hasShownMilestonesField) {
    restoreSisterMessageHistoryFromBackup(
      extras.sisterMessageHistory ?? undefined,
      extras.hasShownMilestonesField ? extras.shownMilestones ?? {} : undefined
    );
  } else if (replaceMode) {
    // Legacy backup without shownMilestones/history -> clear stale local history cleanly
    restoreSisterMessageHistoryFromBackup(undefined, undefined);
  }

  // 2) Real first active timestamp (`cattery_real_first_active_ms_v1`)
  try {
    if (
      typeof extras?.realFirstActiveMs === 'number' &&
      Number.isFinite(extras.realFirstActiveMs) &&
      extras.realFirstActiveMs >= Date.UTC(2020, 0, 1)
    ) {
      window.localStorage.setItem(
        SISTER_REAL_FIRST_ACTIVE_MS_KEY,
        String(Math.floor(extras.realFirstActiveMs))
      );
    } else if (replaceMode) {
      window.localStorage.removeItem(SISTER_REAL_FIRST_ACTIVE_MS_KEY);
    }
  } catch {
    // ignore storage errors
  }

  // 3) Daily Sister cleared periods (`cattery_sister_cleared_v1`)
  try {
    if (extras?.sisterCleared && isPlainRecord(extras.sisterCleared)) {
      window.localStorage.setItem(
        SISTER_CLEARED_STORAGE_KEY,
        JSON.stringify(extras.sisterCleared)
      );
    } else if (replaceMode) {
      window.localStorage.removeItem(SISTER_CLEARED_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }

  // 4) Feature shortcuts (`cattery_feature_hub_prefs` + `cattery_feature_usage_counts`)
  try {
    if (extras?.featureShortcuts) {
      if (extras.featureShortcuts.prefs) {
        saveFeatureHubPreferences(extras.featureShortcuts.prefs);
      }
      if (extras.featureShortcuts.usageCounts && isPlainRecord(extras.featureShortcuts.usageCounts)) {
        window.localStorage.setItem(
          FEATURE_USAGE_COUNTS_STORAGE_KEY,
          JSON.stringify(extras.featureShortcuts.usageCounts)
        );
        window.dispatchEvent(new Event(FEATURE_HUB_UPDATED_EVENT));
      }
    } else if (replaceMode) {
      window.localStorage.removeItem(FEATURE_HUB_PREFS_STORAGE_KEY);
      window.localStorage.removeItem(FEATURE_USAGE_COUNTS_STORAGE_KEY);
      window.dispatchEvent(new Event(FEATURE_HUB_UPDATED_EVENT));
    }
  } catch {
    // ignore storage errors
  }

  // 5) Focus Timer sessions & preferences (`cattery_focus_sessions_v1` + `cattery_focus_prefs_v1`)
  try {
    if (extras?.hasFocusSessionsField && Array.isArray(extras.focusSessions)) {
      if (replaceMode) {
        replaceFocusSessions(extras.focusSessions);
      } else {
        mergeFocusSessions(extras.focusSessions);
      }
    } else if (replaceMode) {
      replaceFocusSessions([]);
    }
    if (extras?.focusPreferences) {
      saveFocusPreferences(extras.focusPreferences);
    } else if (replaceMode) {
      window.localStorage.removeItem(FOCUS_PREFS_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

/**
 * Builds a clean, portable JSON backup payload:
 * - `backupMetadata` placed at the top of the JSON object
 * - Strips health telemetry, PIN/biometric credentials, and any OAuth tokens / passwords / API keys
 * - Includes portable local preference & Daily Sister history keys for full restore fidelity
 * - Preserves the existing AppState top-level structure for full backward compatibility
 */
export function buildSafeBackupPayload(state: AppState): SanitizedBackupDocument {
  const { healthData: _omittedHealthData, ...restState } = state;
  void _omittedHealthData;

  const sisterHistory = readSisterMessageHistoryForBackup();
  const mergedShownMilestones: Record<string, string> = {
    ...(state.shownMilestones && typeof state.shownMilestones === 'object'
      ? state.shownMilestones
      : {}),
    ...readSisterShownMilestones(),
    ...sisterHistory.shownMilestones,
  };
  const realFirstActiveMs = readRealFirstActiveMsForBackup();
  const sisterCleared = readSisterClearedForBackup();
  const featureShortcuts: BackupFeatureShortcutsData = {
    prefs: readFeatureHubPreferences(),
    usageCounts: readFeatureUsageCounts(),
  };
  const focusSessions = readFocusSessions();
  const focusPreferences = readFocusPreferences();

  const storedThemeSchedule = readStoredThemeSchedule();
  const resolvedThemeScheduleStart = normalizeThemeScheduleTime(
    state.themeScheduleStart,
    storedThemeSchedule.themeScheduleStart || DEFAULT_THEME_SCHEDULE_START
  );
  const resolvedThemeScheduleEnd = normalizeThemeScheduleTime(
    state.themeScheduleEnd,
    storedThemeSchedule.themeScheduleEnd || DEFAULT_THEME_SCHEDULE_END
  );

  const basePayload = {
    ...restState,
    themeScheduleStart: resolvedThemeScheduleStart,
    themeScheduleEnd: resolvedThemeScheduleEnd,
    rewardHistory: normalizeRewardHistory(state.rewardHistory),
    shownMilestones: mergedShownMilestones,
    sisterMessageHistory: {
      ...sisterHistory,
      shownMilestones: mergedShownMilestones,
    },
    ...(realFirstActiveMs !== undefined ? { realFirstActiveMs } : {}),
    ...(sisterCleared !== undefined ? { sisterCleared } : {}),
    featureShortcuts,
    focusSessions,
    focusPreferences,
    dailyLogs: stripRawHealthFieldsFromDailyLogs(restState.dailyLogs),
    privacy: {
      ...state.privacy,
      pinEnabled: false,
      appPin: undefined,
      pinHash: undefined,
      biometricEnabled: false,
      biometricCredentialId: undefined,
    },
  };

  const sanitizedState = stripSensitiveBackupFields(basePayload);

  return {
    backupMetadata: createBackupMetadata(),
    ...sanitizedState,
  };
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

/**
 * Validates an untrusted parsed JSON backup object before offering Restore (Replace).
 * Requires core fields (`cats`, `goals`, `bujoEntries`, `dailyLogs`) to be present with valid shapes.
 */
export function validateAndSummarizeBackupPayload(
  raw: unknown,
  options?: { fileName?: string; modifiedTime?: string }
): BackupValidationResult {
  if (!isPlainRecord(raw)) {
    return {
      valid: false,
      errorTh:
        'รูปแบบไฟล์สำรองไม่ถูกต้อง (ต้องเป็นไฟล์ JSON ของ Cattery Journal) — ยกเลิกการนำเข้าแล้ว ข้อมูลเดิมในแอปยังอยู่ครบค่ะ',
      errorEn:
        'Invalid backup file format (must be a Cattery Journal JSON object). Import cancelled; your existing data was not changed.',
    };
  }

  const rawMeta = raw.backupMetadata;
  let exportedAt: string | undefined = options?.modifiedTime;
  let schemaVersion: number | undefined;
  let hasLegacyFormat = true;

  if (rawMeta !== undefined) {
    if (!isPlainRecord(rawMeta)) {
      return {
        valid: false,
        errorTh:
          'ข้อมูลหัวไฟล์ backupMetadata เสียหายหรือไม่ถูกต้อง — ยกเลิกการนำเข้าแล้ว ข้อมูลเดิมในแอปยังอยู่ครบค่ะ',
        errorEn:
          'Backup metadata is invalid or corrupted. Import cancelled; your existing data was not changed.',
      };
    }
    if (typeof rawMeta.appName === 'string' && rawMeta.appName !== BACKUP_APP_NAME) {
      return {
        valid: false,
        errorTh: `ไฟล์นี้ไม่ได้มาจากแอป ${BACKUP_APP_NAME} (พบ "${rawMeta.appName}") — ยกเลิกการนำเข้าแล้ว ข้อมูลเดิมในแอปยังอยู่ครบค่ะ`,
        errorEn: `This backup file is not from ${BACKUP_APP_NAME} (found "${rawMeta.appName}"). Import cancelled; your existing data was not changed.`,
      };
    }
    if (typeof rawMeta.exportedAt === 'string' && rawMeta.exportedAt.trim()) {
      exportedAt = rawMeta.exportedAt;
    }
    if (typeof rawMeta.schemaVersion === 'number' && Number.isFinite(rawMeta.schemaVersion)) {
      schemaVersion = rawMeta.schemaVersion;
    }
    hasLegacyFormat = false;
  }

  const missingOrInvalidFields: string[] = [];
  if (!Array.isArray(raw.cats)) missingOrInvalidFields.push('cats');
  if (!Array.isArray(raw.goals)) missingOrInvalidFields.push('goals');
  if (!Array.isArray(raw.bujoEntries)) missingOrInvalidFields.push('bujoEntries');
  if (!isPlainRecord(raw.dailyLogs)) missingOrInvalidFields.push('dailyLogs');

  if (missingOrInvalidFields.length > 0) {
    const fieldList = missingOrInvalidFields.join(', ');
    return {
      valid: false,
      errorTh: `ไฟล์สำรองมีโครงสร้างไม่ครบถ้วน (ไม่พบหรือข้อมูลไม่ถูกต้อง: ${fieldList}) — ยกเลิกการนำเข้าแล้ว ข้อมูลเดิมในแอปยังอยู่ครบค่ะ`,
      errorEn: `Backup file is missing or has invalid required sections (${fieldList}). Import cancelled; your existing data was not changed.`,
    };
  }

  const {
    backupMetadata: _stripMeta,
    sisterMessageHistory: rawSisterHistory,
    cattery_sister_msg_history_v1: rawSisterHistoryKey,
    realFirstActiveMs: rawRealFirstActiveMs,
    cattery_real_first_active_ms_v1: rawRealFirstActiveKey,
    sisterCleared: rawSisterCleared,
    cattery_sister_cleared_v1: rawSisterClearedKey,
    featureShortcuts: rawFeatureShortcuts,
    focusSessions: rawFocusSessions,
    cattery_focus_sessions_v1: rawFocusSessionsKey,
    focusPreferences: rawFocusPreferences,
    cattery_focus_prefs_v1: rawFocusPreferencesKey,
    ...restRaw
  } = raw;
  void _stripMeta;

  const sanitizedPayload = stripSensitiveBackupFields(restRaw) as unknown as AppState;
  sanitizedPayload.rewardHistory = normalizeRewardHistory(raw.rewardHistory);

  let cleanShownMilestones: Record<string, string> | null = null;
  const hasShownMilestonesField = isPlainRecord(raw.shownMilestones);
  if (hasShownMilestonesField) {
    cleanShownMilestones = {};
    for (const [k, v] of Object.entries(raw.shownMilestones as Record<string, unknown>)) {
      if (typeof v === 'string' && k.trim() && v.trim()) {
        cleanShownMilestones[k.trim()] = v.trim();
      }
    }
    sanitizedPayload.shownMilestones = cleanShownMilestones;
  }

  const candidateHistory = isPlainRecord(rawSisterHistory)
    ? rawSisterHistory
    : isPlainRecord(rawSisterHistoryKey)
    ? rawSisterHistoryKey
    : null;
  const parsedSisterHistory: SisterMessageHistoryBackup | null = candidateHistory
    ? {
        records: Array.isArray(candidateHistory.records)
          ? (candidateHistory.records as SisterMessageHistoryBackup['records'])
          : [],
        visitDates: Array.isArray(candidateHistory.visitDates)
          ? (candidateHistory.visitDates as unknown[]).filter(
              (d): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)
            )
          : [],
        shownMilestones: isPlainRecord(candidateHistory.shownMilestones)
          ? Object.fromEntries(
              Object.entries(candidateHistory.shownMilestones).filter(
                ([k, v]) => k.trim() && typeof v === 'string' && v.trim()
              ) as [string, string][]
            )
          : cleanShownMilestones || {},
      }
    : null;

  const rawStartCandidate = rawRealFirstActiveMs ?? rawRealFirstActiveKey;
  const parsedRealFirstActiveMs =
    typeof rawStartCandidate === 'number' &&
    Number.isFinite(rawStartCandidate) &&
    rawStartCandidate >= Date.UTC(2020, 0, 1)
      ? Math.floor(rawStartCandidate)
      : typeof rawStartCandidate === 'string' && /^\d+$/.test(rawStartCandidate.trim())
      ? Number(rawStartCandidate.trim())
      : null;

  const candidateCleared = isPlainRecord(rawSisterCleared)
    ? rawSisterCleared
    : isPlainRecord(rawSisterClearedKey)
    ? rawSisterClearedKey
    : null;

  let parsedFeatureShortcuts: BackupFeatureShortcutsData | null = null;
  if (isPlainRecord(rawFeatureShortcuts)) {
    const rawPrefs = isPlainRecord(rawFeatureShortcuts.prefs)
      ? rawFeatureShortcuts.prefs
      : null;
    const rawCounts = isPlainRecord(rawFeatureShortcuts.usageCounts)
      ? rawFeatureShortcuts.usageCounts
      : null;
    const cleanCounts: Partial<Record<FeatureShortcutId, number>> = {};
    if (rawCounts) {
      for (const [k, v] of Object.entries(rawCounts)) {
        if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
          cleanCounts[k as FeatureShortcutId] = Math.floor(v);
        }
      }
    }
    parsedFeatureShortcuts = {
      ...(rawPrefs
        ? {
            prefs: {
              mode: rawPrefs.mode === 'manual' ? 'manual' : 'auto',
              manualIds: Array.isArray(rawPrefs.manualIds)
                ? (rawPrefs.manualIds.filter((id): id is FeatureShortcutId => typeof id === 'string') as FeatureShortcutId[])
                : [],
            },
          }
        : {}),
      ...(rawCounts ? { usageCounts: cleanCounts } : {}),
    };
  }

  const rawFocusSessionsCandidate = Array.isArray(rawFocusSessions)
    ? rawFocusSessions
    : Array.isArray(rawFocusSessionsKey)
    ? rawFocusSessionsKey
    : null;
  const hasFocusSessionsField = rawFocusSessionsCandidate !== null;
  const parsedFocusSessions = hasFocusSessionsField
    ? sanitizeFocusSessions(rawFocusSessionsCandidate)
    : null;

  const rawFocusPrefsCandidate = isPlainRecord(rawFocusPreferences)
    ? rawFocusPreferences
    : isPlainRecord(rawFocusPreferencesKey)
    ? rawFocusPreferencesKey
    : null;
  const parsedFocusPreferences: FocusPreferences | null = rawFocusPrefsCandidate
    ? {
        mode:
          rawFocusPrefsCandidate.mode === 'stopwatch' ||
          rawFocusPrefsCandidate.mode === 'countdown' ||
          rawFocusPrefsCandidate.mode === 'pomodoro'
            ? rawFocusPrefsCandidate.mode
            : 'pomodoro',
        countdownMinutes:
          typeof rawFocusPrefsCandidate.countdownMinutes === 'number' &&
          rawFocusPrefsCandidate.countdownMinutes >= 1 &&
          rawFocusPrefsCandidate.countdownMinutes <= 180
            ? Math.round(rawFocusPrefsCandidate.countdownMinutes)
            : 25,
        pomodoroFocusMinutes:
          typeof rawFocusPrefsCandidate.pomodoroFocusMinutes === 'number' &&
          rawFocusPrefsCandidate.pomodoroFocusMinutes >= 5 &&
          rawFocusPrefsCandidate.pomodoroFocusMinutes <= 120
            ? Math.round(rawFocusPrefsCandidate.pomodoroFocusMinutes)
            : 25,
        pomodoroBreakMinutes:
          typeof rawFocusPrefsCandidate.pomodoroBreakMinutes === 'number' &&
          rawFocusPrefsCandidate.pomodoroBreakMinutes >= 1 &&
          rawFocusPrefsCandidate.pomodoroBreakMinutes <= 45
            ? Math.round(rawFocusPrefsCandidate.pomodoroBreakMinutes)
            : 5,
        ambientSound:
          rawFocusPrefsCandidate.ambientSound === 'rain' ||
          rawFocusPrefsCandidate.ambientSound === 'purr' ||
          rawFocusPrefsCandidate.ambientSound === 'brown' ||
          rawFocusPrefsCandidate.ambientSound === 'off'
            ? rawFocusPrefsCandidate.ambientSound
            : 'off',
        ambientVolume:
          typeof rawFocusPrefsCandidate.ambientVolume === 'number' &&
          Number.isFinite(rawFocusPrefsCandidate.ambientVolume)
            ? Math.max(0, Math.min(100, Math.round(rawFocusPrefsCandidate.ambientVolume)))
            : 55,
        pinnedNote:
          typeof rawFocusPrefsCandidate.pinnedNote === 'string'
            ? rawFocusPrefsCandidate.pinnedNote.slice(0, 120)
            : '',
        preferredCatId:
          typeof rawFocusPrefsCandidate.preferredCatId === 'string'
            ? rawFocusPrefsCandidate.preferredCatId
            : undefined,
      }
    : null;

  const backupExtras: BackupAuxiliaryData = {
    sisterMessageHistory: parsedSisterHistory,
    shownMilestones: cleanShownMilestones,
    hasShownMilestonesField,
    realFirstActiveMs: parsedRealFirstActiveMs,
    sisterCleared: candidateCleared,
    featureShortcuts: parsedFeatureShortcuts,
    focusSessions: parsedFocusSessions,
    hasFocusSessionsField,
    focusPreferences: parsedFocusPreferences,
  };

  const catsCount = Array.isArray(raw.cats) ? raw.cats.length : 0;
  const goalsCount = Array.isArray(raw.goals) ? raw.goals.length : 0;
  const bujoEntriesCount = Array.isArray(raw.bujoEntries) ? raw.bujoEntries.length : 0;
  const dailyLogsCount = isPlainRecord(raw.dailyLogs) ? Object.keys(raw.dailyLogs).length : 0;
  const transactionsCount = Array.isArray(raw.transactions) ? raw.transactions.length : 0;
  const todoCount = Array.isArray(raw.todoList) ? raw.todoList.length : 0;

  return {
    valid: true,
    payload: sanitizedPayload,
    backupExtras,
    summary: {
      fileName: options?.fileName,
      exportedAt,
      schemaVersion,
      catsCount,
      goalsCount,
      bujoEntriesCount,
      dailyLogsCount,
      transactionsCount,
      todoCount,
      hasLegacyFormat,
    },
  };
}

export function formatBackupDateLabel(isoString: string | undefined, language: AppLanguage): string | null {
  if (!isoString) return null;
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) return null;
  try {
    return parsed.toLocaleString(language === 'en' ? 'en-US' : 'th-TH', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  } catch {
    return parsed.toISOString();
  }
}
