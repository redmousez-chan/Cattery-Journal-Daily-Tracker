import type { AppLanguage, AppState } from '../types/journal';
import { stripRawHealthFieldsFromDailyLogs } from '../services/weatherAndHealth';
import { readSisterShownMilestones } from './sisterMessageEngine';

export const BACKUP_APP_NAME = 'Cattery Journal' as const;
export const BACKUP_SCHEMA_VERSION = 1;

export interface BackupMetadata {
  appName: typeof BACKUP_APP_NAME;
  schemaVersion: number;
  exportedAt: string;
}

export interface SanitizedBackupDocument extends Omit<AppState, 'healthData'> {
  backupMetadata: BackupMetadata;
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

/**
 * Builds a clean, portable JSON backup payload:
 * - `backupMetadata` placed at the top of the JSON object
 * - Strips health telemetry, PIN/biometric credentials, and any OAuth tokens / passwords / API keys
 * - Preserves the existing AppState top-level structure for full backward compatibility
 */
export function buildSafeBackupPayload(state: AppState): SanitizedBackupDocument {
  const { healthData: _omittedHealthData, ...restState } = state;
  void _omittedHealthData;

  const mergedShownMilestones: Record<string, string> = {
    ...(state.shownMilestones && typeof state.shownMilestones === 'object'
      ? state.shownMilestones
      : {}),
    ...readSisterShownMilestones(),
  };

  const basePayload = {
    ...restState,
    shownMilestones: mergedShownMilestones,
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

  const { backupMetadata: _stripMeta, ...restRaw } = raw;
  void _stripMeta;
  const sanitizedPayload = stripSensitiveBackupFields(restRaw) as unknown as AppState;
  if (isPlainRecord(raw.shownMilestones)) {
    const cleanMilestones: Record<string, string> = {};
    for (const [k, v] of Object.entries(raw.shownMilestones)) {
      if (typeof v === 'string' && k.trim() && v.trim()) {
        cleanMilestones[k.trim()] = v.trim();
      }
    }
    sanitizedPayload.shownMilestones = cleanMilestones;
  }

  const catsCount = Array.isArray(raw.cats) ? raw.cats.length : 0;
  const goalsCount = Array.isArray(raw.goals) ? raw.goals.length : 0;
  const bujoEntriesCount = Array.isArray(raw.bujoEntries) ? raw.bujoEntries.length : 0;
  const dailyLogsCount = isPlainRecord(raw.dailyLogs) ? Object.keys(raw.dailyLogs).length : 0;
  const transactionsCount = Array.isArray(raw.transactions) ? raw.transactions.length : 0;
  const todoCount = Array.isArray(raw.todoList) ? raw.todoList.length : 0;

  return {
    valid: true,
    payload: sanitizedPayload,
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
