import { Capacitor } from '@capacitor/core';
import {
  Health,
  type AggregatedSample,
  type HealthDataType,
  type HealthSample,
  type Workout,
} from '@capgo/capacitor-health';
import type { HealthDailyRecord } from '../types/journal';
import { getLogicalTodayKey } from '../utils/logicalDate';
import {
  deriveSleepQuality,
  formatLocalHHMM,
  pickEarlierOvernightBedtime,
} from './weatherAndHealth';

export const HEALTH_CONNECT_READ_TYPES: HealthDataType[] = [
  'steps',
  'sleep',
  'workouts',
  'calories',
];

export interface HealthConnectPlatformInfo {
  isNativeAndroid: boolean;
  isNativePlatform: boolean;
  platform: string;
}

export interface HealthConnectPermissionResult {
  granted: boolean;
  isNativeAndroid: boolean;
  authorizedTypes: HealthDataType[];
  deniedTypes: HealthDataType[];
  errorCode?: 'not_android_native' | 'unavailable' | 'permission_denied' | 'plugin_error';
  messageTh: string;
  messageEn: string;
}

export interface NativeHealthConnectSyncResult {
  ok: boolean;
  isNativeAndroid: boolean;
  permissionGranted: boolean;
  records: HealthDailyRecord[];
  syncedAtIso: string;
  sourceLabel: string;
  daysCount: number;
  todayRecord: HealthDailyRecord | null;
  authorizedTypes: HealthDataType[];
  errorCode?: 'not_android_native' | 'unavailable' | 'permission_denied' | 'sync_error';
  messageTh: string;
  messageEn: string;
}

/**
 * Safely checks whether the app is currently running inside a Capacitor Android Native shell (.apk).
 * Always returns false on Web / Vercel / iPad / Safari / Desktop browsers without throwing.
 */
export function isAndroidNativeHealthConnectPlatform(): boolean {
  try {
    return Boolean(Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android');
  } catch {
    return false;
  }
}

export function getHealthConnectPlatformInfo(): HealthConnectPlatformInfo {
  try {
    const isNativePlatform = Boolean(Capacitor.isNativePlatform());
    const platform = Capacitor.getPlatform() || 'web';
    return {
      isNativeAndroid: isNativePlatform && platform === 'android',
      isNativePlatform,
      platform,
    };
  } catch {
    return {
      isNativeAndroid: false,
      isNativePlatform: false,
      platform: 'web',
    };
  }
}

function toLocalDateKey(isoOrDate: string | Date): string {
  const dt = isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate);
  if (Number.isNaN(dt.getTime())) {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')}`;
  }
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
    dt.getDate()
  ).padStart(2, '0')}`;
}

function getLocalTodayKey(): string {
  return getLogicalTodayKey();
}

function formatWorkoutTypeLabel(rawType: string | undefined): string {
  if (!rawType) return 'Workout';
  const cleaned = rawType
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .trim();
  if (!cleaned) return 'Workout';
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

/**
 * Checks whether Health Connect is available on the Android Native device.
 */
export async function checkHealthConnectAvailability(): Promise<{
  available: boolean;
  isNativeAndroid: boolean;
  reason?: string;
}> {
  if (!isAndroidNativeHealthConnectPlatform()) {
    return {
      available: false,
      isNativeAndroid: false,
      reason: 'web_environment',
    };
  }
  try {
    const res = await Health.isAvailable();
    return {
      available: Boolean(res?.available),
      isNativeAndroid: true,
      reason: res?.reason,
    };
  } catch (err) {
    return {
      available: false,
      isNativeAndroid: true,
      reason: err instanceof Error ? err.message : 'availability_check_failed',
    };
  }
}

/**
 * Opens Android Health Connect settings so the user can install/update Health Connect
 * or adjust permissions manually. Safe no-op on Web / iPad.
 */
export async function openNativeHealthConnectSettings(): Promise<boolean> {
  if (!isAndroidNativeHealthConnectPlatform()) return false;
  try {
    await Health.openHealthConnectSettings();
    return true;
  } catch {
    return false;
  }
}

/**
 * Requests read authorization from Android Health Connect via @capgo/capacitor-health
 * for Steps, Sleep, Workouts, and Active Calories.
 */
export async function requestHealthConnectPermissions(): Promise<HealthConnectPermissionResult> {
  if (!isAndroidNativeHealthConnectPlatform()) {
    return {
      granted: false,
      isNativeAndroid: false,
      authorizedTypes: [],
      deniedTypes: [],
      errorCode: 'not_android_native',
      messageTh:
        'การเชื่อมต่อ Health Connect อัตโนมัติทำงานบนแอป Android โดยเก็บข้อมูลสุขภาพดิบไว้เฉพาะในเครื่อง ส่วนความคืบหน้าเป้าหมายและบันทึกไดอารี่ที่คุณกดบันทึกจะซิงก์ผ่านระบบคลาวด์ได้ตามปกติค่ะ',
      messageEn:
        'Automatic Health Connect sync runs inside the Android app and keeps raw health data on-device only. Goal progress and saved diary notes still sync via Cloud.',
    };
  }

  try {
    const availability = await Health.isAvailable();
    if (!availability?.available) {
      return {
        granted: false,
        isNativeAndroid: true,
        authorizedTypes: [],
        deniedTypes: HEALTH_CONNECT_READ_TYPES,
        errorCode: 'unavailable',
        messageTh:
          'ยังไม่พบแอป Health Connect ในเครื่อง Android นี้ กรุณาติดตั้งหรืออัปเดต Health Connect จาก Play Store แล้วลองอีกครั้งค่ะ',
        messageEn:
          'Health Connect is not available on this Android device. Please install or update Health Connect from Google Play and try again.',
      };
    }

    const auth = await Health.requestAuthorization({
      read: HEALTH_CONNECT_READ_TYPES,
      write: [],
    });

    const authorizedTypes = Array.isArray(auth?.readAuthorized) ? auth.readAuthorized : [];
    const deniedTypes = Array.isArray(auth?.readDenied) ? auth.readDenied : [];
    const granted = authorizedTypes.length > 0;

    return {
      granted,
      isNativeAndroid: true,
      authorizedTypes,
      deniedTypes,
      errorCode: granted ? undefined : 'permission_denied',
      messageTh: granted
        ? 'เชื่อมต่อ Health Connect สำเร็จแล้ว พร้อมซิงก์ก้าวเดิน การนอน และการออกกำลังกายอัตโนมัติค่ะ'
        : 'ยังไม่ได้รับสิทธิ์อ่านข้อมูลจาก Health Connect กรุณาอนุญาตสิทธิ์ก้าวเดิน การนอน และการออกกำลังกายค่ะ',
      messageEn: granted
        ? 'Health Connect connected! Automatic sync for steps, sleep, and workouts is ready.'
        : 'Health Connect read permissions were not granted. Please allow Steps, Sleep, and Workouts access.',
    };
  } catch (err) {
    console.error('[HealthConnect] requestHealthConnectPermissions failed', err);
    const detail = import.meta.env.DEV && err instanceof Error ? err.message : '';
    return {
      granted: false,
      isNativeAndroid: true,
      authorizedTypes: [],
      deniedTypes: HEALTH_CONNECT_READ_TYPES,
      errorCode: 'plugin_error',
      messageTh: detail
        ? `ไม่สามารถขอสิทธิ์ Health Connect ได้ (${detail})`
        : 'ไม่สามารถเชื่อมต่อ Health Connect ได้ในขณะนี้ กรุณาลองใหม่อีกครั้งค่ะ',
      messageEn: detail
        ? `Could not request Health Connect authorization (${detail})`
        : 'Unable to connect to Health Connect right now. Please try again.',
    };
  }
}

interface DailyAccumulator {
  date: string;
  stepsSum: number;
  sleepMinutesSum: number;
  sleepStartMs?: number;
  workoutMinutesSum: number;
  workoutSessions: number;
  workoutTypes: Set<string>;
  caloriesSum: number;
}

function getOrCreateDayBucket(
  map: Map<string, DailyAccumulator>,
  dateKey: string
): DailyAccumulator {
  let bucket = map.get(dateKey);
  if (!bucket) {
    bucket = {
      date: dateKey,
      stepsSum: 0,
      sleepMinutesSum: 0,
      workoutMinutesSum: 0,
      workoutSessions: 0,
      workoutTypes: new Set<string>(),
      caloriesSum: 0,
    };
    map.set(dateKey, bucket);
  }
  return bucket;
}

function computeSampleDurationMinutes(sample: HealthSample): number {
  if (Array.isArray(sample.stages) && sample.stages.length > 0) {
    const asleepStages = sample.stages.filter((s) => s.stage !== 'awake');
    const stageMinutes = asleepStages.reduce(
      (sum, s) => sum + (Number.isFinite(s.durationMinutes) && s.durationMinutes > 0 ? s.durationMinutes : 0),
      0
    );
    if (stageMinutes > 0) return stageMinutes;
  }

  if (sample.sleepState === 'awake') return 0;

  if (sample.unit === 'minute' && Number.isFinite(sample.value) && sample.value > 0) {
    return sample.value;
  }
  if (sample.unit === 'millisecond' && Number.isFinite(sample.value) && sample.value > 0) {
    return sample.value / 60000;
  }

  const startMs = new Date(sample.startDate).getTime();
  const endMs = new Date(sample.endDate).getTime();
  if (Number.isFinite(startMs) && Number.isFinite(endMs) && endMs > startMs) {
    return (endMs - startMs) / 60000;
  }

  return Number.isFinite(sample.value) && sample.value > 0 ? sample.value : 0;
}

async function fetchStepsByDay(
  startDateIso: string,
  endDateIso: string,
  buckets: Map<string, DailyAccumulator>
): Promise<void> {
  try {
    const agg = await Health.queryAggregated({
      dataType: 'steps',
      startDate: startDateIso,
      endDate: endDateIso,
      bucket: 'day',
      aggregation: 'sum',
    });
    const samples: AggregatedSample[] = Array.isArray(agg?.samples) ? agg.samples : [];
    if (samples.length > 0) {
      samples.forEach((item) => {
        const val = Number(item.values?.sum ?? item.value ?? 0);
        if (Number.isFinite(val) && val > 0) {
          const dayKey = toLocalDateKey(item.startDate || item.endDate);
          const bucket = getOrCreateDayBucket(buckets, dayKey);
          bucket.stepsSum += val;
        }
      });
      return;
    }
  } catch {
    // Fallback to raw sample query below
  }

  try {
    const raw = await Health.readSamples({
      dataType: 'steps',
      startDate: startDateIso,
      endDate: endDateIso,
      limit: 1000,
      ascending: true,
    });
    const samples: HealthSample[] = Array.isArray(raw?.samples) ? raw.samples : [];
    samples.forEach((s) => {
      const val = Number(s.value);
      if (Number.isFinite(val) && val > 0) {
        const dayKey = toLocalDateKey(s.endDate || s.startDate);
        const bucket = getOrCreateDayBucket(buckets, dayKey);
        bucket.stepsSum += val;
      }
    });
  } catch {
    // Ignore individual metric permission denial or read failure
  }
}

async function fetchSleepByDay(
  startDateIso: string,
  endDateIso: string,
  buckets: Map<string, DailyAccumulator>
): Promise<void> {
  try {
    const raw = await Health.readSamples({
      dataType: 'sleep',
      startDate: startDateIso,
      endDate: endDateIso,
      limit: 500,
      ascending: true,
    });
    const samples: HealthSample[] = Array.isArray(raw?.samples) ? raw.samples : [];
    samples.forEach((s) => {
      const mins = computeSampleDurationMinutes(s);
      if (Number.isFinite(mins) && mins > 0) {
        // Assign sleep session to the wake-up date (endDate) so overnight sleep counts for today
        const wakeDateKey = toLocalDateKey(s.endDate || s.startDate);
        const bucket = getOrCreateDayBucket(buckets, wakeDateKey);
        bucket.sleepMinutesSum += mins;
        const startMs = s.startDate ? new Date(s.startDate).getTime() : NaN;
        if (Number.isFinite(startMs)) {
          bucket.sleepStartMs = pickEarlierOvernightBedtime(bucket.sleepStartMs, startMs);
        }
      }
    });
  } catch {
    // Ignore individual metric permission denial or read failure
  }
}

async function fetchWorkoutsByDay(
  startDateIso: string,
  endDateIso: string,
  buckets: Map<string, DailyAccumulator>
): Promise<void> {
  try {
    const res = await Health.queryWorkouts({
      startDate: startDateIso,
      endDate: endDateIso,
      limit: 200,
      ascending: true,
    });
    const workouts: Workout[] = Array.isArray(res?.workouts) ? res.workouts : [];
    workouts.forEach((w) => {
      const dayKey = toLocalDateKey(w.startDate || w.endDate);
      const bucket = getOrCreateDayBucket(buckets, dayKey);
      let durationMin = 0;
      if (Number.isFinite(w.duration) && w.duration > 0) {
        durationMin = w.duration / 60;
      } else {
        const startMs = new Date(w.startDate).getTime();
        const endMs = new Date(w.endDate).getTime();
        if (Number.isFinite(startMs) && Number.isFinite(endMs) && endMs > startMs) {
          durationMin = (endMs - startMs) / 60000;
        }
      }
      if (durationMin > 0) {
        bucket.workoutMinutesSum += durationMin;
        bucket.workoutSessions += 1;
        bucket.workoutTypes.add(formatWorkoutTypeLabel(w.workoutType));
      }
      if (Number.isFinite(w.totalEnergyBurned) && (w.totalEnergyBurned || 0) > 0) {
        bucket.caloriesSum += Number(w.totalEnergyBurned);
      }
    });
  } catch {
    // Ignore individual metric permission denial or read failure
  }
}

async function fetchActiveCaloriesByDay(
  startDateIso: string,
  endDateIso: string,
  buckets: Map<string, DailyAccumulator>
): Promise<void> {
  try {
    const agg = await Health.queryAggregated({
      dataType: 'calories',
      startDate: startDateIso,
      endDate: endDateIso,
      bucket: 'day',
      aggregation: 'sum',
    });
    const samples: AggregatedSample[] = Array.isArray(agg?.samples) ? agg.samples : [];
    if (samples.length > 0) {
      samples.forEach((item) => {
        const val = Number(item.values?.sum ?? item.value ?? 0);
        if (Number.isFinite(val) && val > 0) {
          const dayKey = toLocalDateKey(item.startDate || item.endDate);
          const bucket = getOrCreateDayBucket(buckets, dayKey);
          bucket.caloriesSum = Math.max(bucket.caloriesSum, val);
        }
      });
      return;
    }
  } catch {
    // Fallback to raw calories samples
  }

  try {
    const raw = await Health.readSamples({
      dataType: 'calories',
      startDate: startDateIso,
      endDate: endDateIso,
      limit: 500,
      ascending: true,
    });
    const samples: HealthSample[] = Array.isArray(raw?.samples) ? raw.samples : [];
    const perDay = new Map<string, number>();
    samples.forEach((s) => {
      const val = Number(s.value);
      if (Number.isFinite(val) && val > 0) {
        const dayKey = toLocalDateKey(s.endDate || s.startDate);
        perDay.set(dayKey, (perDay.get(dayKey) || 0) + val);
      }
    });
    perDay.forEach((totalCal, dayKey) => {
      const bucket = getOrCreateDayBucket(buckets, dayKey);
      bucket.caloriesSum = Math.max(bucket.caloriesSum, totalCal);
    });
  } catch {
    // Ignore individual metric permission denial or read failure
  }
}

/**
 * Fetches today + past 7 days (default) of Steps, Sleep, Workouts, and Active Calories
 * directly from Android Health Connect via @capgo/capacitor-health and converts them
 * into Cattery Journal's `HealthDailyRecord[]` format ready for state + Cloud Firestore sync.
 */
export async function syncHealthConnectData(options?: {
  requestPermissionsIfNeeded?: boolean;
  daysBack?: number;
  targetDateKey?: string;
}): Promise<NativeHealthConnectSyncResult> {
  const syncedAtIso = new Date().toISOString();
  const sourceLabel = 'Health Connect (Android)';

  if (!isAndroidNativeHealthConnectPlatform()) {
    return {
      ok: false,
      isNativeAndroid: false,
      permissionGranted: false,
      records: [],
      syncedAtIso,
      sourceLabel,
      daysCount: 0,
      todayRecord: null,
      authorizedTypes: [],
      errorCode: 'not_android_native',
      messageTh:
        'การซิงก์อัตโนมัติผ่าน Health Connect รองรับในแอป Android และเก็บข้อมูลสุขภาพดิบเฉพาะในเครื่อง เพื่อความปลอดภัยตามนโยบาย Google Play — สามารถนำเข้าไฟล์หรือบันทึกสรุปลงไดอารี่เพื่อซิงก์ข้ามเครื่องได้ค่ะ',
      messageEn:
        'Automatic Health Connect sync runs inside the Android app and keeps raw health records strictly on-device per Google Play policy. Goal progress and saved diary summaries sync across devices.',
    };
  }

  try {
    const availability = await Health.isAvailable();
    if (!availability?.available) {
      return {
        ok: false,
        isNativeAndroid: true,
        permissionGranted: false,
        records: [],
        syncedAtIso,
        sourceLabel,
        daysCount: 0,
        todayRecord: null,
        authorizedTypes: [],
        errorCode: 'unavailable',
        messageTh:
          'ไม่พบบริการ Health Connect บนเครื่อง Android นี้ กรุณาติดตั้งหรือเปิดใช้งาน Health Connect ก่อนค่ะ',
        messageEn:
          'Health Connect is unavailable on this Android device. Please install or enable Health Connect first.',
      };
    }

    let authorizedTypes: HealthDataType[] = [];
    if (options?.requestPermissionsIfNeeded) {
      const perm = await requestHealthConnectPermissions();
      if (!perm.granted) {
        return {
          ok: false,
          isNativeAndroid: true,
          permissionGranted: false,
          records: [],
          syncedAtIso,
          sourceLabel,
          daysCount: 0,
          todayRecord: null,
          authorizedTypes: perm.authorizedTypes,
          errorCode: perm.errorCode === 'unavailable' ? 'unavailable' : 'permission_denied',
          messageTh: perm.messageTh,
          messageEn: perm.messageEn,
        };
      }
      authorizedTypes = perm.authorizedTypes;
    } else {
      try {
        const status = await Health.checkAuthorization({
          read: HEALTH_CONNECT_READ_TYPES,
          write: [],
        });
        authorizedTypes = Array.isArray(status?.readAuthorized) ? status.readAuthorized : [];
      } catch {
        authorizedTypes = [];
      }
      if (authorizedTypes.length === 0) {
        return {
          ok: false,
          isNativeAndroid: true,
          permissionGranted: false,
          records: [],
          syncedAtIso,
          sourceLabel,
          daysCount: 0,
          todayRecord: null,
          authorizedTypes: [],
          errorCode: 'permission_denied',
          messageTh: 'ยังไม่ได้อนุญาตสิทธิ์อ่านข้อมูลจาก Health Connect กรุณากดเชื่อมต่อเพื่ออนุญาตสิทธิ์ค่ะ',
          messageEn: 'Health Connect read permissions are not granted yet. Tap connect to authorize.',
        };
      }
    }

    const daysBack = Math.max(1, Math.min(30, options?.daysBack ?? 7));
    const endDate = new Date();
    const startDate = new Date(endDate);
    startDate.setDate(endDate.getDate() - daysBack);
    startDate.setHours(0, 0, 0, 0);

    const startDateIso = startDate.toISOString();
    const endDateIso = endDate.toISOString();

    const buckets = new Map<string, DailyAccumulator>();
    const hasPermission = (type: HealthDataType) =>
      authorizedTypes.length === 0 || authorizedTypes.includes(type);

    await Promise.all([
      hasPermission('steps')
        ? fetchStepsByDay(startDateIso, endDateIso, buckets)
        : Promise.resolve(),
      hasPermission('sleep')
        ? fetchSleepByDay(startDateIso, endDateIso, buckets)
        : Promise.resolve(),
      hasPermission('workouts')
        ? fetchWorkoutsByDay(startDateIso, endDateIso, buckets)
        : Promise.resolve(),
      hasPermission('calories')
        ? fetchActiveCaloriesByDay(startDateIso, endDateIso, buckets)
        : Promise.resolve(),
    ]);

    const records: HealthDailyRecord[] = [];
    buckets.forEach((b) => {
      const steps = b.stepsSum > 0 ? Math.round(b.stepsSum) : undefined;
      const roundedSleepMinutes =
        b.sleepMinutesSum > 0 ? Math.round(b.sleepMinutesSum) : undefined;
      const sleepMinutes =
        roundedSleepMinutes !== undefined &&
        roundedSleepMinutes >= 12 &&
        roundedSleepMinutes <= 1200
          ? roundedSleepMinutes
          : undefined;
      const sleepHours = sleepMinutes !== undefined ? sleepMinutes / 60 : undefined;
      const workoutMinutes =
        b.workoutMinutesSum > 0 ? Math.max(1, Math.round(b.workoutMinutesSum)) : undefined;
      const workoutSessions = b.workoutSessions > 0 ? b.workoutSessions : undefined;
      const workoutTypes =
        b.workoutTypes.size > 0 ? Array.from(b.workoutTypes).slice(0, 6) : undefined;
      const calories = b.caloriesSum > 0 ? Math.round(b.caloriesSum) : undefined;

      const sleepBedtime =
        sleepMinutes !== undefined && b.sleepStartMs !== undefined
          ? formatLocalHHMM(b.sleepStartMs)
          : undefined;
      const sleepStartIso =
        sleepMinutes !== undefined && b.sleepStartMs !== undefined
          ? new Date(b.sleepStartMs).toISOString()
          : undefined;

      if (
        steps !== undefined ||
        sleepMinutes !== undefined ||
        workoutMinutes !== undefined ||
        calories !== undefined
      ) {
        records.push({
          date: b.date,
          steps,
          sleepMinutes,
          sleepHours,
          ...(sleepBedtime ? { sleepBedtime } : {}),
          ...(sleepStartIso ? { sleepStartIso } : {}),
          sleepQuality: deriveSleepQuality(sleepHours),
          workoutMinutes,
          workoutSessions,
          workoutTypes,
          calories,
          source: sourceLabel,
          updatedAt: syncedAtIso,
        });
      }
    });

    records.sort((a, b) => (a.date < b.date ? 1 : -1));
    const todayKey = options?.targetDateKey || getLocalTodayKey();
    const todayRecord = records.find((r) => r.date === todayKey) || records[0] || null;

    return {
      ok: true,
      isNativeAndroid: true,
      permissionGranted: true,
      records,
      syncedAtIso,
      sourceLabel,
      daysCount: records.length,
      todayRecord,
      authorizedTypes,
      messageTh:
        records.length > 0
          ? `ซิงก์อัตโนมัติจาก Health Connect สำเร็จ (${records.length} วันย้อนหลัง)`
          : 'เชื่อมต่อ Health Connect สำเร็จแล้ว (ยังไม่มีบันทึกก้าวเดิน การนอน หรือการออกกำลังกายในช่วง 7 วันที่ผ่านมา)',
      messageEn:
        records.length > 0
          ? `Auto-synced ${records.length} day(s) from Health Connect.`
          : 'Connected to Health Connect (no steps, sleep, or workout records found in the past 7 days yet).',
    };
  } catch (err) {
    console.error('[HealthConnect] syncHealthConnectData failed', err);
    const detail = import.meta.env.DEV && err instanceof Error ? err.message : '';
    return {
      ok: false,
      isNativeAndroid: true,
      permissionGranted: false,
      records: [],
      syncedAtIso,
      sourceLabel,
      daysCount: 0,
      todayRecord: null,
      authorizedTypes: [],
      errorCode: 'sync_error',
      messageTh: detail
        ? `ดึงข้อมูลจาก Health Connect ไม่สำเร็จ (${detail})`
        : 'ดึงข้อมูลจาก Health Connect ไม่สำเร็จ กรุณาลองใหม่อีกครั้งค่ะ',
      messageEn: detail
        ? `Health Connect sync failed (${detail})`
        : 'Failed to sync from Health Connect. Please try again.',
    };
  }
}
