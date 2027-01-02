import { Capacitor } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';
import { unzipSync, strFromU8 } from 'fflate';
import type {
  AppLanguage,
  DailyTrackerLog,
  Goal,
  HealthConnectData,
  HealthDailyRecord,
  WeatherSnapshot,
} from '../types/journal';
import { parseBloodPressureReading } from '../utils/bloodPressureParser';

export const WEATHER_CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes
const WEATHER_CACHE_STORAGE_KEY = 'cattery_live_weather_cache_v2';
const FALLBACK_COORDS = { lat: 13.7563, lon: 100.5018 };
export const FALLBACK_WEATHER_LOCATION_TH = 'กรุงเทพมหานคร (ค่าเริ่มต้น)';
export const FALLBACK_WEATHER_LOCATION_EN = 'Bangkok (Default)';

function mapWmoCodeToThai(code: number): string {
  if (code === 0) return 'ท้องฟ้าแจ่มใส';
  if (code <= 3) return 'มีเมฆบางส่วน';
  if (code === 45 || code === 48) return 'มีหมอก';
  if (code >= 51 && code <= 57) return 'ฝนปรอยๆ';
  if (code >= 61 && code <= 67) return 'ฝนตก';
  if (code >= 71 && code <= 77) return 'หิมะตก';
  if (code >= 80 && code <= 82) return 'ฝนฟ้าคะนองเป็นแห่งๆ';
  if (code >= 95) return 'พายุฝนฟ้าคะนอง';
  return 'อากาศเปลี่ยนแปลง';
}

function mapWmoCodeToEn(code: number): string {
  if (code === 0) return 'Clear sky';
  if (code <= 3) return 'Partly cloudy';
  if (code === 45 || code === 48) return 'Foggy';
  if (code >= 51 && code <= 57) return 'Light drizzle';
  if (code >= 61 && code <= 67) return 'Rainy';
  if (code >= 71 && code <= 77) return 'Snowy';
  if (code >= 80 && code <= 82) return 'Rain showers';
  if (code >= 95) return 'Thunderstorm';
  return 'Changing weather';
}

function cleanThaiLocality(raw: string): string {
  return raw
    .trim()
    .replace(/^(เขต|อำเภอ|อ\.|แขวง|ตำบล|ต\.|เทศบาลนคร|เทศบาลเมือง|เทศบาลตำบล)\s*/u, '')
    .trim();
}

function cleanThaiProvince(raw: string, hasLocality: boolean): string {
  const trimmed = raw
    .trim()
    .replace(/^(จังหวัด|จ\.)\s*/u, '')
    .trim();
  if (!trimmed) return '';
  if (hasLocality && (trimmed === 'กรุงเทพมหานคร' || trimmed.toLowerCase() === 'bangkok')) {
    return 'กรุงเทพฯ';
  }
  return trimmed;
}

interface ReverseGeocodeResult {
  locationLabel: string;
  localityName: string;
  provinceName: string;
}

async function reverseGeocodeThaiArea(
  lat: number,
  lon: number,
  language: AppLanguage = 'th'
): Promise<ReverseGeocodeResult> {
  const isEn = language === 'en';
  const fallbackLabel = isEn ? 'Current location' : 'ตำแหน่งปัจจุบัน';
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 6000);
    const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=${
      isEn ? 'en' : 'th'
    }`;
    const res = await fetch(url, { signal: controller.signal, cache: 'no-store' });
    window.clearTimeout(timer);
    if (!res.ok) {
      return { locationLabel: fallbackLabel, localityName: '', provinceName: '' };
    }
    const data = (await res.json()) as {
      locality?: string;
      city?: string;
      principalSubdivision?: string;
      countryName?: string;
    };

    const rawLocality = (data.locality || data.city || '').trim();
    const rawProvince = (data.principalSubdivision || '').trim();

    const localityName = isEn ? rawLocality : cleanThaiLocality(rawLocality);
    const provinceName = isEn
      ? rawProvince
      : cleanThaiProvince(rawProvince, Boolean(localityName));

    let locationLabel = '';
    if (localityName && provinceName) {
      const sameArea =
        localityName.toLowerCase() === provinceName.toLowerCase() ||
        (!isEn && localityName === 'กรุงเทพมหานคร' && provinceName === 'กรุงเทพฯ');
      locationLabel = sameArea ? provinceName : `${localityName}, ${provinceName}`;
    } else if (localityName) {
      locationLabel = localityName;
    } else if (provinceName) {
      locationLabel = provinceName;
    } else if (data.countryName?.trim()) {
      locationLabel = data.countryName.trim();
    } else {
      locationLabel = fallbackLabel;
    }

    return {
      locationLabel,
      localityName,
      provinceName,
    };
  } catch {
    return { locationLabel: fallbackLabel, localityName: '', provinceName: '' };
  }
}

async function getCurrentCoordinates(
  requestPermission = true
): Promise<{ lat: number; lon: number; isFallback: boolean }> {
  // 1) Native Android / iOS via @capacitor/geolocation
  if (Capacitor.isNativePlatform()) {
    try {
      let perm = await Geolocation.checkPermissions();
      const hasAccess =
        perm.location === 'granted' || perm.coarseLocation === 'granted';
      if (!hasAccess && requestPermission) {
        perm = await Geolocation.requestPermissions();
      }
      const granted =
        perm.location === 'granted' || perm.coarseLocation === 'granted';
      if (!granted) {
        return { ...FALLBACK_COORDS, isFallback: true };
      }

      const pos = await Geolocation.getCurrentPosition({
        enableHighAccuracy: false,
        timeout: 10000,
        maximumAge: 5 * 60 * 1000,
      });
      if (
        pos?.coords &&
        Number.isFinite(pos.coords.latitude) &&
        Number.isFinite(pos.coords.longitude)
      ) {
        return {
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
          isFallback: false,
        };
      }
    } catch {
      // Permission denied, GPS off, or timeout -> fall back to Bangkok
    }
    return { ...FALLBACK_COORDS, isFallback: true };
  }

  // 2) Web browser Geolocation API
  return new Promise((resolve) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      resolve({ ...FALLBACK_COORDS, isFallback: true });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (
          pos?.coords &&
          Number.isFinite(pos.coords.latitude) &&
          Number.isFinite(pos.coords.longitude)
        ) {
          resolve({
            lat: pos.coords.latitude,
            lon: pos.coords.longitude,
            isFallback: false,
          });
        } else {
          resolve({ ...FALLBACK_COORDS, isFallback: true });
        }
      },
      () => {
        resolve({ ...FALLBACK_COORDS, isFallback: true });
      },
      { enableHighAccuracy: false, timeout: 6000, maximumAge: 5 * 60 * 1000 }
    );
  });
}

export function isWeatherSnapshotFresh(
  snap?: WeatherSnapshot | null,
  maxAgeMs = WEATHER_CACHE_TTL_MS
): boolean {
  if (!snap || typeof snap !== 'object') return false;
  if (typeof snap.temperatureC !== 'number' || !Number.isFinite(snap.temperatureC)) return false;
  if (!snap.conditionTh || !snap.conditionTh.trim()) return false;
  if (typeof snap.fetchedAtMs !== 'number' || !Number.isFinite(snap.fetchedAtMs)) return false;
  const age = Date.now() - snap.fetchedAtMs;
  if (age < 0 || age >= maxAgeMs) return false;
  // Invalidate legacy snapshots that lacked reverse-geocoded area or explicit fallback tag
  if (
    !snap.locationLabel ||
    snap.locationLabel === 'ตำแหน่งปัจจุบันของคุณ' ||
    snap.locationLabel === 'กรุงเทพมหานคร'
  ) {
    return false;
  }
  return true;
}

export function getCachedLiveWeather(): WeatherSnapshot | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(WEATHER_CACHE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as WeatherSnapshot;
    return isWeatherSnapshotFresh(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function saveCachedLiveWeather(snap: WeatherSnapshot): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(WEATHER_CACHE_STORAGE_KEY, JSON.stringify(snap));
  } catch {
    // ignore storage errors
  }
}

export function formatWeatherLocationDisplay(snap: WeatherSnapshot, isEn = false): string {
  if (snap.isFallbackLocation) {
    return isEn ? FALLBACK_WEATHER_LOCATION_EN : FALLBACK_WEATHER_LOCATION_TH;
  }
  return snap.locationLabel?.trim() || (isEn ? 'Current location' : 'ตำแหน่งปัจจุบัน');
}

export function formatWeatherConditionDisplay(snap: WeatherSnapshot, isEn = false): string {
  if (isEn) {
    return snap.conditionEn?.trim() || snap.conditionTh;
  }
  return snap.conditionTh;
}

let inFlightWeatherPromise: Promise<WeatherSnapshot> | null = null;

export async function fetchLiveWeather(options?: {
  force?: boolean;
  requestPermission?: boolean;
  language?: AppLanguage;
}): Promise<WeatherSnapshot> {
  const force = Boolean(options?.force);
  const requestPermission = options?.requestPermission ?? true;
  const language: AppLanguage = options?.language || 'th';
  const isEn = language === 'en';

  if (!force) {
    const cached = getCachedLiveWeather();
    if (cached) {
      const cachedHasThaiLocation =
        !cached.isFallbackLocation && /[ก-๙]/.test(cached.locationLabel || '');
      if (!(isEn && cachedHasThaiLocation)) {
        return cached;
      }
    }
  }

  if (inFlightWeatherPromise) {
    return inFlightWeatherPromise;
  }

  inFlightWeatherPromise = (async () => {
    const coords = await getCurrentCoordinates(requestPermission);
    const lat = Number(coords.lat.toFixed(4));
    const lon = Number(coords.lon.toFixed(4));

    const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code,relative_humidity_2m,wind_speed_10m&timezone=auto`;

    const [weatherRes, geoInfo] = await Promise.all([
      fetch(weatherUrl, { cache: 'no-store' }),
      coords.isFallback
        ? Promise.resolve<ReverseGeocodeResult>({
            locationLabel: isEn ? FALLBACK_WEATHER_LOCATION_EN : FALLBACK_WEATHER_LOCATION_TH,
            localityName: '',
            provinceName: isEn ? 'Bangkok' : 'กรุงเทพมหานคร',
          })
        : reverseGeocodeThaiArea(lat, lon, language),
    ]);

    if (!weatherRes.ok) {
      throw new Error(
        isEn
          ? 'Unable to fetch weather data right now.'
          : 'ไม่สามารถดึงข้อมูลอากาศได้ในขณะนี้'
      );
    }

    const data = (await weatherRes.json()) as {
      current?: {
        temperature_2m?: unknown;
        weather_code?: unknown;
        relative_humidity_2m?: unknown;
        wind_speed_10m?: unknown;
      };
    };
    const current = data?.current;
    const rawTemp = current?.temperature_2m;
    const rawCode = current?.weather_code;

    if (
      typeof rawTemp !== 'number' ||
      !Number.isFinite(rawTemp) ||
      typeof rawCode !== 'number' ||
      !Number.isFinite(rawCode)
    ) {
      throw new Error(
        isEn
          ? 'Weather data returned from the server is incomplete.'
          : 'ข้อมูลสภาพอากาศจากเซิร์ฟเวอร์ไม่สมบูรณ์'
      );
    }

    const humidityVal =
      typeof current?.relative_humidity_2m === 'number' &&
      Number.isFinite(current.relative_humidity_2m)
        ? Math.round(current.relative_humidity_2m)
        : 0;
    const windVal =
      typeof current?.wind_speed_10m === 'number' && Number.isFinite(current.wind_speed_10m)
        ? Math.round(current.wind_speed_10m)
        : 0;

    const now = new Date();
    const snapshot: WeatherSnapshot = {
      temperatureC: Math.round(rawTemp),
      conditionTh: mapWmoCodeToThai(rawCode),
      conditionEn: mapWmoCodeToEn(rawCode),
      humidityPercent: humidityVal,
      windKmh: windVal,
      locationLabel: coords.isFallback
        ? isEn
          ? FALLBACK_WEATHER_LOCATION_EN
          : FALLBACK_WEATHER_LOCATION_TH
        : geoInfo.locationLabel,
      localityName: coords.isFallback ? '' : geoInfo.localityName,
      provinceName: coords.isFallback
        ? isEn
          ? 'Bangkok'
          : 'กรุงเทพมหานคร'
        : geoInfo.provinceName,
      isFallbackLocation: coords.isFallback,
      lat,
      lon,
      fetchedAt: now.toLocaleTimeString(isEn ? 'en-US' : 'th-TH', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }),
      fetchedAtMs: now.getTime(),
    };

    saveCachedLiveWeather(snapshot);
    return snapshot;
  })();

  try {
    return await inFlightWeatherPromise;
  } finally {
    inFlightWeatherPromise = null;
  }
}

/**
 * Plays a gentle two-note chime via Web Audio API and vibrates the phone (when supported).
 * Works reliably inside Android WebView APKs even when browser Notification API is blocked.
 */
export function playGentleAlertChime(): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate([120, 60, 120]);
    }
  } catch {
    // ignore vibration permission errors
  }

  try {
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const playTone = (freq: number, startOffset: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(0.001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(0.14, now + startOffset + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + startOffset + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration + 0.02);
    };

    playTone(587.33, 0, 0.22); // D5
    playTone(880, 0.14, 0.34); // A5
    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 800);
  } catch {
    // ignore audio autoplay restrictions
  }
}

export type HealthGoalMetric = 'steps' | 'sleep' | 'workout';

export interface ParsedHealthSync {
  sleepMinutes?: number;
  sleepHours?: number;
  sleepBedtime?: string;
  sleepStartIso?: string;
  sleepQuality?: 'ดีมาก' | 'ดี' | 'ปานกลาง' | 'พักผ่อนน้อย';
  steps?: number;
  workoutMinutes?: number;
  workoutSessions?: number;
  workoutTypes?: string[];
  calories?: number;
  heartRateBpm?: number;
  bloodPressure?: string;
  sourceLabel: string;
  detectedPlatform: string;
  records: HealthDailyRecord[];
  latestDate?: string;
}

export function deriveSleepQuality(
  sleepHours?: number
): ParsedHealthSync['sleepQuality'] | undefined {
  if (sleepHours === undefined || !Number.isFinite(sleepHours)) return undefined;
  if (sleepHours >= 7.5) return 'ดีมาก';
  if (sleepHours >= 6.5) return 'ดี';
  if (sleepHours >= 5.5) return 'ปานกลาง';
  return 'พักผ่อนน้อย';
}

const NON_HEALTH_CONNECT_GOAL_RE =
  /อ่าน|หนังสือ|read|book|ดื่มน้ำ|กินน้ำ|น้ำเปล่า|น้ำสะอาด|drink\s*water|water|hydrat|ออมเงิน|เก็บเงิน|ออม|รายจ่าย|งบประมาณ|save|saving|budget|งดของหวาน|ของหวาน|ชานม|น้ำตาล|sugar|sweet|dessert|งดเล่นมือถือ|ไม่เล่นมือถือ|งดหน้าจอ|ไม่ดูจอ|ไม่จับมือถือ|งดมือถือ|วางมือถือ|screen[\s-]*free|no\s*phone|no\s*screen|โฟกัสงาน|ทำงาน|deep\s*work|งานสำคัญ|สมาธิ|สวดมนต์|meditat|journal|บันทึก|เขียน/i;

const HC_MINUTE_UNIT_RE = /(นาที|\bmins?\b|\bminutes?\b|น\.)/i;
const HC_HOUR_UNIT_RE = /(ชั่วโมง|ชม\.?|\bhrs?\b|\bhours?\b)/i;
const HC_STEP_UNIT_RE = /(ก้าว|\bsteps?\b)/i;
const HC_SESSION_OR_DAY_UNIT_RE = /(ครั้ง|รอบ|เซต|ชุด|วัน|คืน|\bsessions?\b|\btimes?\b|\bdays?\b|\bnights?\b)/i;
const HC_WALK_OR_MOVEMENT_RE =
  /เดินเร็ว|เดินออกกำลัง|เดินวันละ|เดินเล่น|เดินเบา|เดินสะสม|เดินก้าว|เดินเพื่อสุขภาพ|ยืดเส้น|ยืดเหยียด|ออกกำลัง|วิ่ง|โยคะ|เวท|ฟิตเนส|ว่ายน้ำ|ปั่นจักรยาน|คาร์ดิโอ|แอโรบิก|พิลาทิส|เผาผลาญ|แคลอรี|แคลอรี่|ชีพจร|อัตราการเต้นหัวใจ|\bwalk(?:ing|s)?\b|stretch|workout|exercise|running|jogging|\brun\b|\bjog\b|gym|cardio|yoga|fitness|pilates|cycling|swim|active\s*min|kcal|calor|heart\s*rate|bpm/i;

/**
 * Strips phrases describing pre-sleep routines ("ก่อนนอน", "ก่อนเข้านอน", "before bed")
 * WITHOUT stripping actual bedtime cutoff phrases ("เข้านอนก่อน 23:30", "นอนก่อนเที่ยงคืน", "bedtime before 23:30").
 */
export function stripPreBedtimeRoutinePhrases(text?: string | null): string {
  if (!text) return '';
  return text
    .replace(/ก่อนเข้านอน|ก่อนนอน|\bbefore\s*bed(?:time)?\b|\bpre[\s-]*bed(?:time)?\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Maps an overnight clock time onto a linear evening timeline:
 * - 18:00..23:59 -> 1080..1439
 * - 00:00..05:59 -> 1440..1799 (post-midnight is strictly AFTER 23:59)
 * - 06:00..17:59 -> null (daytime nap; never satisfies an overnight bedtime goal)
 */
export function toEveningAnchoredMinutes(hours: number, minutes: number): number | null {
  if (
    !Number.isFinite(hours) ||
    !Number.isFinite(minutes) ||
    minutes < 0 ||
    minutes > 59
  ) {
    return null;
  }
  if (hours === 24 && minutes === 0) return 1440;
  if (hours < 0 || hours > 23) return null;
  if (hours >= 18) return hours * 60 + minutes;
  if (hours < 6) return (hours + 24) * 60 + minutes;
  return null;
}

export function formatLocalHHMM(dateOrMs: Date | number | string): string | undefined {
  const dt = dateOrMs instanceof Date ? dateOrMs : new Date(dateOrMs);
  if (Number.isNaN(dt.getTime())) return undefined;
  return `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
}

export function parseSleepStartToEveningAnchored(input?: string | null): number | null {
  if (!input || typeof input !== 'string') return null;
  const trimmed = input.trim();
  if (!trimmed) return null;

  const hhmm = trimmed.match(/^(\d{1,2})[:.](\d{2})(?::\d{2})?$/);
  if (hhmm) {
    return toEveningAnchoredMinutes(Number(hhmm[1]), Number(hhmm[2]));
  }

  const parsedMs = Date.parse(trimmed);
  if (!Number.isNaN(parsedMs)) {
    const dt = new Date(parsedMs);
    return toEveningAnchoredMinutes(dt.getHours(), dt.getMinutes());
  }
  return null;
}

/**
 * Picks the earliest overnight bedtime timestamp (18:00..05:59) for a sleep day bucket.
 * Ignores daytime nap start timestamps (06:00..17:59).
 */
export function pickEarlierOvernightBedtime(
  currentMs: number | undefined,
  candidateMs: number | null | undefined
): number | undefined {
  if (typeof candidateMs !== 'number' || !Number.isFinite(candidateMs)) return currentMs;
  const candDate = new Date(candidateMs);
  if (Number.isNaN(candDate.getTime())) return currentMs;
  const candAnchored = toEveningAnchoredMinutes(candDate.getHours(), candDate.getMinutes());
  if (candAnchored === null) return currentMs;

  if (typeof currentMs !== 'number' || !Number.isFinite(currentMs)) {
    return candidateMs;
  }
  const curDate = new Date(currentMs);
  const curAnchored = toEveningAnchoredMinutes(curDate.getHours(), curDate.getMinutes());
  if (curAnchored === null) return candidateMs;

  if (candAnchored < curAnchored) return candidateMs;
  if (candAnchored === curAnchored && candidateMs < currentMs) return candidateMs;
  return currentMs;
}

/**
 * Parses a bedtime cutoff target (e.g. "เข้านอนก่อน 23:30 น", "นอนก่อนเที่ยงคืน",
 * "นอนก่อน 5 ทุ่มครึ่ง", "bedtime before 11:30 pm") into evening-anchored minutes.
 */
export function extractBedtimeCutoffMinutes(rawText?: string | null): number | null {
  const cleaned = stripPreBedtimeRoutinePhrases(rawText);
  if (!cleaned) return null;

  const cutoffPhraseMatch =
    cleaned.match(
      /(?:เข้านอน|นอนหลับ|นอน|sleep|bedtime|go\s*to\s*bed|in\s*bed)\s*(?:ให้ได้)?\s*(?:ก่อน|ไม่เกิน|ภายใน(?:เวลา)?|ตั้งแต่|before|by)\s*([^\n,;()]+)/i
    ) ||
    cleaned.match(
      /(?:before|by)\s*(\d{1,2}(?:[:.]\d{2})?\s*(?:am|pm)?|midnight)\s*(?:bedtime|sleep|bed)/i
    );

  if (!cutoffPhraseMatch) return null;
  const expr = (cutoffPhraseMatch[1] || '').trim();
  if (!expr) return null;

  // 1) Midnight ("เที่ยงคืน", "midnight", "24:00", "00:00")
  if (/^(?:เที่ยงคืน|midnight\b|24[:.]00|0?0[:.]00)/i.test(expr)) {
    return 1440;
  }

  // 2) Thai colloquial evening hours ("4 ทุ่ม", "5 ทุ่มครึ่ง", "5 ทุ่ม 15")
  const thEvening = expr.match(/^([1-6])\s*ทุ่ม(?:\s*(ครึ่ง|(\d{1,2})\s*(?:นาที|น\.?)?))?/i);
  if (thEvening) {
    const n = Number(thEvening[1]);
    const minute =
      thEvening[2] === 'ครึ่ง' ? 30 : thEvening[3] ? Number(thEvening[3]) : 0;
    if (n === 6 && minute === 0) return 1440;
    return toEveningAnchoredMinutes(18 + n, minute);
  }

  // 3) Thai colloquial post-midnight ("ตี 1", "ตี 1 ครึ่ง", "ตี 12")
  const thLateNight = expr.match(/^ตี\s*(\d{1,2})(?:\s*(ครึ่ง|(\d{1,2})\s*(?:นาที|น\.?)?))?/i);
  if (thLateNight) {
    const rawH = Number(thLateNight[1]);
    const minute =
      thLateNight[2] === 'ครึ่ง' ? 30 : thLateNight[3] ? Number(thLateNight[3]) : 0;
    if (rawH === 12) return toEveningAnchoredMinutes(0, minute);
    if (rawH >= 1 && rawH <= 5) return toEveningAnchoredMinutes(rawH, minute);
    return null;
  }

  // 4) 12-hour AM/PM ("11:30 pm", "11 pm", "12:15 am")
  const ampm = expr.match(/^(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)\b/i);
  if (ampm) {
    let h = Number(ampm[1]);
    const m = ampm[2] ? Number(ampm[2]) : 0;
    const period = ampm[3].toLowerCase();
    if (h >= 1 && h <= 12) {
      if (period === 'am') {
        h = h === 12 ? 0 : h;
      } else {
        h = h === 12 ? 12 : h + 12;
      }
      return toEveningAnchoredMinutes(h, m);
    }
    return null;
  }

  // 5) 24-hour HH:mm or HH.mm (e.g. "23:30 น", "22.30", "00:30")
  const h24 = expr.match(/^(\d{1,2})\s*[:.]\s*(\d{2})(?:\s*(?:น\.?|นาฬิกา))?/i);
  if (h24) {
    return toEveningAnchoredMinutes(Number(h24[1]), Number(h24[2]));
  }

  // 6) Bare hour with Thai clock suffix (e.g. "23 น.", "22 นาฬิกา")
  const hBare = expr.match(/^(\d{1,2})\s*(?:น\.|นาฬิกา)/i);
  if (hBare) {
    return toEveningAnchoredMinutes(Number(hBare[1]), 0);
  }

  return null;
}

export function isBedtimeCutoffGoal(
  goal: Pick<Goal, 'title' | 'actionPlanTitle'>
): boolean {
  const combined = stripPreBedtimeRoutinePhrases(
    `${goal.title || ''} ${goal.actionPlanTitle || ''}`
  );
  if (!combined) return false;
  if (extractBedtimeCutoffMinutes(combined) !== null) return true;
  return /(?:เข้านอน|นอนหลับ|นอน|sleep|bedtime|go\s*to\s*bed|in\s*bed)\s*(?:ให้ได้)?\s*(?:ก่อน|ไม่เกิน|ภายใน|ให้เร็ว|เร็วขึ้น|ตรงเวลา|before|by|early|earlier|on\s*time)/i.test(
    combined
  );
}

/**
 * Evaluates whether an actual bedtime ("HH:mm" or ISO string) met the cutoff time
 * using midnight-crossing evening-anchored minutes. Returns `null` if unknown/unverifiable.
 */
export function didMeetBedtimeCutoff(
  actualBedtimeOrIso: string | null | undefined,
  cutoffAnchoredMinutes: number | null | undefined
): boolean | null {
  if (typeof cutoffAnchoredMinutes !== 'number' || !Number.isFinite(cutoffAnchoredMinutes)) {
    return null;
  }
  const actualAnchored = parseSleepStartToEveningAnchored(actualBedtimeOrIso);
  if (actualAnchored === null) return null;
  return actualAnchored <= cutoffAnchoredMinutes;
}

/**
 * Extracts an explicit sleep duration target in hours from a goal's title/actionPlanTitle
 * (e.g. "นอนครบ 7–8 ชม." -> 7, "นอนอย่างน้อย 7.5 ชั่วโมง" -> 7.5).
 * Returns null if no explicit hour target is stated.
 */
export function extractExplicitSleepTargetHours(
  goal: Pick<Goal, 'title' | 'actionPlanTitle'>
): number | null {
  const cleaned = stripPreBedtimeRoutinePhrases(
    `${goal.title || ''} ${goal.actionPlanTitle || ''}`
  );
  if (!cleaned) return null;
  const m = cleaned.match(
    /(?:(\d+(?:\.\d+)?)\s*(?:[-–—~]|ถึง|to)\s*)?(\d+(?:\.\d+)?)\s*(?:ชั่วโมง|ชม\.?|\bhrs?\b|\bhours?\b)/i
  );
  if (!m) return null;
  const raw = Number(m[1] ?? m[2]);
  if (!Number.isFinite(raw) || raw < 1 || raw > 16) return null;
  return raw;
}

/**
 * Extracts an explicit workout duration target in minutes from a goal's title/actionPlanTitle
 * (e.g. "ออกกำลังกาย 30 นาที" -> 30, "โยคะ 1 ชม." -> 60).
 */
export function extractExplicitWorkoutTargetMinutes(
  goal: Pick<Goal, 'title' | 'actionPlanTitle'>
): number | null {
  const text = `${goal.title || ''} ${goal.actionPlanTitle || ''}`.trim();
  if (!text) return null;

  const minMatch = text.match(
    /(?:(\d+(?:\.\d+)?)\s*(?:[-–—~]|ถึง|to)\s*)?(\d+(?:\.\d+)?)\s*(?:นาที|\bmins?\b|\bminutes?\b)/i
  );
  if (minMatch) {
    const mins = Number(minMatch[1] ?? minMatch[2]);
    if (Number.isFinite(mins) && mins >= 1 && mins <= 360) {
      return Math.round(mins);
    }
  }

  const hrMatch = text.match(
    /(?:(\d+(?:\.\d+)?)\s*(?:[-–—~]|ถึง|to)\s*)?(\d+(?:\.\d+)?)\s*(?:ชั่วโมง|ชม\.?|\bhrs?\b|\bhours?\b)/i
  );
  if (hrMatch) {
    const hrs = Number(hrMatch[1] ?? hrMatch[2]);
    if (Number.isFinite(hrs) && hrs >= 0.25 && hrs <= 12) {
      return Math.round(hrs * 60);
    }
  }
  return null;
}

/**
 * Unified sleep-to-goal evaluator shared across Health Connect, Google Fit, and manual logs.
 * Returns the target daily progress value, or `null` when the goal should NOT be auto-updated.
 * - Bedtime cutoff goals ("เข้านอนก่อน 23:30 น"): ONLY check using real sleepBedtime/sleepStartIso
 *   with midnight-crossing comparison; NEVER auto-check from sleep duration alone.
 * - Sleep duration goals with hour/minute units: sync exact duration.
 * - Sleep duration goals with session/day/night units ("ครั้ง/คืน/วัน"): ONLY auto-check 1
 *   when the title/actionPlanTitle states an explicit hour target AND sleepMinutes meets it.
 *   If no explicit hour target is stated, return `null` (do NOT guess a threshold).
 */
export function evaluateSleepGoalSyncValue(
  goal: Pick<Goal, 'title' | 'actionPlanTitle' | 'unit' | 'dimension' | 'healthConnectMetric'>,
  data: {
    sleepMinutes?: number | null;
    sleepBedtime?: string | null;
    sleepStartIso?: string | null;
  }
): number | null {
  const unitLower = (goal.unit || '').trim().toLowerCase();
  if (!unitLower || isStepGoalUnit(unitLower)) return null;

  if (isBedtimeCutoffGoal(goal)) {
    if (!HC_SESSION_OR_DAY_UNIT_RE.test(unitLower)) return null;
    const cutoffMins = extractBedtimeCutoffMinutes(
      `${goal.title || ''} ${goal.actionPlanTitle || ''}`
    );
    const met = didMeetBedtimeCutoff(data.sleepBedtime || data.sleepStartIso, cutoffMins);
    if (met === null) return null;
    return met ? 1 : 0;
  }

  const sMins =
    typeof data.sleepMinutes === 'number' && Number.isFinite(data.sleepMinutes)
      ? Math.max(0, Math.round(data.sleepMinutes))
      : null;
  if (sMins === null) return null;

  if (isHourGoalUnit(unitLower)) {
    return Number((sMins / 60).toFixed(2));
  }
  if (isMinuteGoalUnit(unitLower)) {
    return sMins;
  }
  if (HC_SESSION_OR_DAY_UNIT_RE.test(unitLower)) {
    const explicitHours = extractExplicitSleepTargetHours(goal);
    if (explicitHours === null) {
      return null;
    }
    return sMins >= Math.round(explicitHours * 60) ? 1 : 0;
  }
  return null;
}

/**
 * Unified workout-to-goal evaluator shared across Health Connect and manual logs.
 * For session/day units ("ครั้ง/รอบ/วัน"), respects an explicit minute/hour target
 * mentioned in the goal title when present.
 */
export function evaluateWorkoutGoalSyncValue(
  goal: Pick<Goal, 'title' | 'actionPlanTitle' | 'unit'>,
  data: {
    workoutMinutes?: number | null;
    workoutSessions?: number | null;
  }
): number | null {
  const unitLower = (goal.unit || '').trim().toLowerCase();
  if (!unitLower || isStepGoalUnit(unitLower)) return null;

  const wMins =
    typeof data.workoutMinutes === 'number' && Number.isFinite(data.workoutMinutes)
      ? Math.max(0, Math.round(data.workoutMinutes))
      : null;
  if (wMins === null) return null;

  if (isMinuteGoalUnit(unitLower)) {
    return wMins;
  }
  if (isHourGoalUnit(unitLower)) {
    return Number((wMins / 60).toFixed(2));
  }
  if (HC_SESSION_OR_DAY_UNIT_RE.test(unitLower)) {
    const explicitMins = extractExplicitWorkoutTargetMinutes(goal);
    if (explicitMins !== null) {
      return wMins >= explicitMins ? Math.max(1, data.workoutSessions || 1) : 0;
    }
    return wMins > 0 ? Math.max(1, data.workoutSessions || 1) : 0;
  }
  return null;
}

/**
 * Strict unit classifiers for Health Connect goal mapping and auto-sanitization.
 */
export function isMinuteGoalUnit(unit?: string | null): boolean {
  const u = (unit || '').trim().toLowerCase();
  if (!u || HC_STEP_UNIT_RE.test(u)) return false;
  return HC_MINUTE_UNIT_RE.test(u) || u === 'm';
}

export function isHourGoalUnit(unit?: string | null): boolean {
  const u = (unit || '').trim().toLowerCase();
  if (!u || HC_STEP_UNIT_RE.test(u) || HC_MINUTE_UNIT_RE.test(u)) return false;
  return HC_HOUR_UNIT_RE.test(u) || u === 'h';
}

export function isStepGoalUnit(unit?: string | null): boolean {
  const u = (unit || '').trim().toLowerCase();
  if (!u || HC_MINUTE_UNIT_RE.test(u) || HC_HOUR_UNIT_RE.test(u)) return false;
  return HC_STEP_UNIT_RE.test(u);
}

/**
 * Extracts an explicit daily target number mentioned in a goal title when it matches the goal's unit
 * (e.g., "ยืดเส้นยืดสายหรือเดินเบาๆ วันละ 15 นาที" with unit "นาที" -> 15).
 */
export function parseExplicitDailyTargetFromTitle(
  title?: string | null,
  unit?: string | null
): number | null {
  const t = (title || '').trim();
  const u = (unit || '').trim();
  if (!t || !u) return null;

  const parseNum = (raw: string): number | null => {
    const cleaned = raw.replace(/,/g, '');
    const n = Number(cleaned);
    return Number.isFinite(n) && n > 0 ? n : null;
  };

  if (isMinuteGoalUnit(u)) {
    const m =
      t.match(/(?:วันละ|ต่อวัน|ทุกวัน)?\s*(\d+(?:,\d+)*)\s*(?:-\s*)?(?:นาที|mins?|minutes?)/i) ||
      t.match(/(\d+(?:,\d+)*)\s*(?:-|\s)?(?:min|mins|minute|minutes|นาที)/i);
    if (m) {
      const val = parseNum(m[1]);
      if (val !== null && val >= 1 && val <= 360) return val;
    }
    return null;
  }

  if (isStepGoalUnit(u)) {
    const m = t.match(/(\d+(?:,\d+)*)\s*(?:ก้าว|steps?)/i);
    if (m) {
      const val = parseNum(m[1]);
      if (val !== null && val >= 100 && val <= 100000) return val;
    }
    return null;
  }

  if (isHourGoalUnit(u)) {
    const m = t.match(/(\d+(?:\.\d+)?)\s*(?:ชั่วโมง|ชม\.?|hrs?|hours?)/i);
    if (m) {
      const val = parseNum(m[1]);
      if (val !== null && val >= 1 && val <= 24) return val;
    }
    return null;
  }

  // Day/night units (e.g. "ครบ 30 วัน") describe total challenge duration, never > 1 day/day
  if (/^(วัน|days?|คืน|nights?)$/i.test(u)) {
    return null;
  }

  const escapedUnit = u.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const generic =
    t.match(new RegExp(`(?:วันละ|ต่อวัน|ทุกวัน)\\s*(\\d+(?:,\\d+)*)\\s*${escapedUnit}`, 'i')) ||
    t.match(
      new RegExp(
        `(\\d+(?:,\\d+)*)\\s*${escapedUnit}\\s*(?:\\/\\s*วัน|ต่อวัน|ทุกวัน|per\\s*day|\\\/day|daily)`,
        'i'
      )
    );
  if (generic) {
    return parseNum(generic[1]);
  }
  return null;
}

/**
 * Checks whether a Health Connect metric can safely be synced into a goal with the given unit.
 * Critically enforces:
 * - Steps goals (ก้าว / steps) ONLY accept `steps`
 * - Minute goals (นาที / mins) ONLY accept `workout` (exerciseMinutes) — NEVER `steps`
 */
export function isHealthConnectMetricCompatibleWithUnit(
  metric: HealthGoalMetric | null | undefined,
  unit?: string | null
): boolean {
  if (!metric) return false;
  const unitLower = (unit || '').trim().toLowerCase();
  if (!unitLower) return false;

  if (metric === 'steps') {
    // Steps MUST ONLY sync into step-unit goals (ก้าว / steps) — NEVER minutes, hours, or sessions
    if (isMinuteGoalUnit(unitLower) || isHourGoalUnit(unitLower)) {
      return false;
    }
    return isStepGoalUnit(unitLower);
  }

  if (metric === 'sleep') {
    if (isStepGoalUnit(unitLower) || isMinuteGoalUnit(unitLower)) {
      return false;
    }
    return isHourGoalUnit(unitLower) || HC_SESSION_OR_DAY_UNIT_RE.test(unitLower);
  }

  if (metric === 'workout') {
    // Workout/exerciseMinutes MUST NEVER sync into step-unit goals
    if (isStepGoalUnit(unitLower)) {
      return false;
    }
    return (
      isMinuteGoalUnit(unitLower) ||
      isHourGoalUnit(unitLower) ||
      HC_SESSION_OR_DAY_UNIT_RE.test(unitLower)
    );
  }

  return false;
}

export function inferHealthConnectMetricForGoal(
  goal: Pick<Goal, 'title' | 'actionPlanTitle' | 'unit' | 'dimension' | 'healthConnectMetric'>
): HealthGoalMetric | null {
  const titleLower = (goal.title || '').toLowerCase();
  const unitLower = (goal.unit || '').trim().toLowerCase();
  if (!unitLower) return null;

  // Explicitly exclude unrelated non-Health-Connect goals (reading, water, savings, diet/sugar-free, screen-free, work, meditation)
  if (NON_HEALTH_CONNECT_GOAL_RE.test(titleLower)) {
    return null;
  }

  // Strip phrases like "ก่อนนอน" / "ก่อนเข้านอน" / "before bed" from BOTH title and actionPlanTitle
  // while keeping actual bedtime cutoff phrases ("เข้านอนก่อน 23:30", "นอนก่อนเที่ยงคืน", "bedtime before 11:30 pm").
  const strippedTitle = stripPreBedtimeRoutinePhrases(goal.title).toLowerCase();
  const strippedAction = stripPreBedtimeRoutinePhrases(goal.actionPlanTitle).toLowerCase();
  const hay = `${strippedTitle} ${strippedAction} ${unitLower}`;

  const isStepUnit = isStepGoalUnit(unitLower);
  const isTimeMinuteUnit = isMinuteGoalUnit(unitLower);
  const isTimeHourUnit = isHourGoalUnit(unitLower);

  // Respect explicit goal.healthConnectMetric ONLY when strictly compatible with goal.unit.
  // If an existing saved goal had 'steps' on a minutes/time goal, remap safely to 'workout' or null.
  if (goal.healthConnectMetric) {
    if (isHealthConnectMetricCompatibleWithUnit(goal.healthConnectMetric, goal.unit)) {
      return goal.healthConnectMetric;
    }
    if (
      goal.healthConnectMetric === 'steps' &&
      (isTimeMinuteUnit || isTimeHourUnit) &&
      HC_WALK_OR_MOVEMENT_RE.test(hay)
    ) {
      return 'workout';
    }
    return null;
  }

  // Strict unit-first routing:
  // 1) Step-unit goals ONLY ever map to 'steps'
  if (isStepUnit) {
    return 'steps';
  }

  // 2) Minute-unit walking/stretching/exercise goals (e.g. "ยืดเส้นยืดสายหรือเดินเบาๆ วันละ 15 นาที")
  //    MUST ONLY map to 'workout' (exerciseMinutes), NEVER 'steps'.
  if (isTimeMinuteUnit) {
    if (HC_WALK_OR_MOVEMENT_RE.test(hay)) {
      return 'workout';
    }
    return null;
  }

  // 3) Sleep goals (hours or nights/sessions/days)
  if (
    /นอนหลับ|การนอน|ชั่วโมงนอน|นอนให้ครบ|นอนวันละ|เข้านอน|sleep/i.test(hay) &&
    isHealthConnectMetricCompatibleWithUnit('sleep', goal.unit)
  ) {
    return 'sleep';
  }

  // 4) Other workout goals (hours or sessions/days)
  if (
    HC_WALK_OR_MOVEMENT_RE.test(hay) &&
    isHealthConnectMetricCompatibleWithUnit('workout', goal.unit)
  ) {
    return 'workout';
  }
  return null;
}

export function formatHealthSyncTimestamp(iso?: string, isEn = false): string {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleString(isEn ? 'en-US' : 'th-TH', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export function getLatestHealthRecordForDate(
  healthData: HealthConnectData | undefined,
  todayKey: string
): { record: HealthDailyRecord | null; isToday: boolean } {
  const map = healthData?.recordsByDate;
  if (!map || typeof map !== 'object') return { record: null, isToday: false };
  if (map[todayKey]) return { record: map[todayKey], isToday: true };
  const sortedDates = Object.keys(map).sort((a, b) => (a < b ? 1 : -1));
  if (sortedDates.length === 0) return { record: null, isToday: false };
  return { record: map[sortedDates[0]] || null, isToday: sortedDates[0] === todayKey };
}

export const HEALTH_DIARY_NOTE_TAG = 'health-diary-summary';

export function resolveSleepMinutes(
  source?: { sleepMinutes?: number; sleepHours?: number } | null
): number | null {
  if (!source) return null;
  if (
    typeof source.sleepMinutes === 'number' &&
    Number.isFinite(source.sleepMinutes) &&
    source.sleepMinutes > 0 &&
    source.sleepMinutes <= 1440
  ) {
    return Math.round(source.sleepMinutes);
  }
  if (
    typeof source.sleepHours === 'number' &&
    Number.isFinite(source.sleepHours) &&
    source.sleepHours > 0 &&
    source.sleepHours <= 24
  ) {
    return Math.round(source.sleepHours * 60);
  }
  return null;
}

export function formatSleepDuration(minutes: number, isEn = false): string {
  if (!Number.isFinite(minutes) || minutes <= 0) return '';
  const totalMins = Math.round(minutes);
  const wholeHrs = Math.floor(totalMins / 60);
  const remMins = totalMins % 60;
  if (isEn) {
    if (wholeHrs > 0 && remMins > 0) return `${wholeHrs}h ${remMins}m`;
    if (wholeHrs > 0) return `${wholeHrs}h`;
    return `${remMins}m`;
  }
  if (wholeHrs > 0 && remMins > 0) return `${wholeHrs} ชม. ${remMins} น.`;
  if (wholeHrs > 0) return `${wholeHrs} ชม.`;
  return `${remMins} น.`;
}

export function formatSleepHoursReadable(hours: number, isEn = false): string {
  if (!Number.isFinite(hours) || hours <= 0) return '';
  return formatSleepDuration(Math.round(hours * 60), isEn);
}

export function formatHealthSummaryForDiary(
  metrics: {
    steps?: number;
    sleepMinutes?: number;
    sleepHours?: number;
    workoutMinutes?: number;
  },
  isEn = false
): string | null {
  const parts: string[] = [];
  if (typeof metrics.steps === 'number' && Number.isFinite(metrics.steps) && metrics.steps > 0) {
    const roundedSteps = Math.round(metrics.steps);
    parts.push(
      isEn
        ? `${roundedSteps.toLocaleString('en-US')} steps`
        : `เดิน ${roundedSteps.toLocaleString('th-TH')} ก้าว`
    );
  }
  const resolvedSleepMins = resolveSleepMinutes(metrics);
  if (resolvedSleepMins !== null && resolvedSleepMins > 0) {
    const sleepText = formatSleepDuration(resolvedSleepMins, isEn);
    if (sleepText) {
      parts.push(isEn ? `Sleep ${sleepText}` : `นอนหลับ ${sleepText}`);
    }
  }
  if (
    typeof metrics.workoutMinutes === 'number' &&
    Number.isFinite(metrics.workoutMinutes) &&
    metrics.workoutMinutes > 0
  ) {
    const mins = Math.round(metrics.workoutMinutes);
    parts.push(isEn ? `Workout ${mins}m` : `ออกกำลังกาย ${mins} นาที`);
  }
  if (parts.length === 0) return null;
  const prefix = isEn ? 'Health Summary:' : 'บันทึกสุขภาพ:';
  return `${prefix} ${parts.join(' • ')}`;
}

const SYNCED_HEALTH_SOURCE_RE =
  /health\s*connect|google\s*fit|apple\s*health|samsung\s*health|huawei\s*health|garmin|fitbit|zepp|amazfit|mi\s*fit|xiaomi/i;

export function isHealthConnectSourceLabel(source?: string): boolean {
  if (!source || typeof source !== 'string') return false;
  return SYNCED_HEALTH_SOURCE_RE.test(source);
}

/**
 * Strips raw Health Connect / wearable telemetry fields from `dailyLogs` before
 * uploading snapshots to Cloud Firestore or exporting backup files, keeping raw
 * health metrics strictly on-device per Google Play Health Connect policy.
 * Goal progress (`goalProgress`, `goalFoodAwarded`), mood, and user-authored notes remain intact.
 */
export function stripRawHealthFieldsFromDailyLogs(
  dailyLogs: Record<string, DailyTrackerLog> | undefined
): Record<string, DailyTrackerLog> {
  if (!dailyLogs || typeof dailyLogs !== 'object') return {};
  const cleaned: Record<string, DailyTrackerLog> = {};
  for (const [dateKey, log] of Object.entries(dailyLogs)) {
    if (!log || typeof log !== 'object') continue;
    const {
      googleFitSteps,
      googleFitCalories: _gCal,
      googleFitHeartRateBpm: _gHr,
      googleFitBloodPressure: _gBp,
      googleFitSyncedSteps: _gSyncSteps,
      googleFitSyncedCalories: _gSyncCal,
      healthConnectSource,
      healthConnectUpdatedAt: _hcUpd,
      healthConnectSyncedSteps: _hcSteps,
      healthConnectSyncedSleepMinutes,
      healthConnectSyncedSleepHours,
      healthConnectSyncedWorkoutMinutes,
      healthDataSource,
      sleepDataSource,
      stepsDataSource,
      workoutDataSource,
      sleepMinutes,
      sleepHours,
      sleepBedtime,
      sleepStartIso,
      sleepQuality,
      sleepSource,
      workoutMinutes,
      workoutSessions,
      workoutTypes,
      ...restLog
    } = log;
    void _gCal;
    void _gHr;
    void _gBp;
    void _gSyncSteps;
    void _gSyncCal;
    void _hcUpd;
    void _hcSteps;

    const sleepIsManual = sleepDataSource === 'manual';
    const stepsIsManual = stepsDataSource === 'manual';
    const workoutIsManual = workoutDataSource === 'manual';

    const sleepCameFromHealthConnect =
      !sleepIsManual &&
      (sleepDataSource === 'health_connect' ||
        healthConnectSyncedSleepMinutes !== undefined ||
        healthConnectSyncedSleepHours !== undefined ||
        isHealthConnectSourceLabel(sleepSource) ||
        (!sleepSource && Boolean(healthConnectSource)));

    const workoutCameFromHealthConnect =
      !workoutIsManual &&
      (workoutDataSource === 'health_connect' ||
        healthConnectSyncedWorkoutMinutes !== undefined ||
        Boolean(healthConnectSource));

    const sanitizedLog: DailyTrackerLog = { ...restLog };
    if (stepsIsManual && googleFitSteps !== undefined) {
      sanitizedLog.googleFitSteps = googleFitSteps;
      sanitizedLog.stepsDataSource = 'manual';
    }
    if (!sleepCameFromHealthConnect) {
      if (sleepMinutes !== undefined) sanitizedLog.sleepMinutes = sleepMinutes;
      if (sleepHours !== undefined) sanitizedLog.sleepHours = sleepHours;
      if (sleepBedtime !== undefined) sanitizedLog.sleepBedtime = sleepBedtime;
      if (sleepStartIso !== undefined) sanitizedLog.sleepStartIso = sleepStartIso;
      if (sleepQuality !== undefined) sanitizedLog.sleepQuality = sleepQuality;
      if (sleepSource !== undefined) sanitizedLog.sleepSource = sleepSource;
      if (sleepDataSource === 'manual') sanitizedLog.sleepDataSource = 'manual';
    }
    if (!workoutCameFromHealthConnect) {
      if (workoutMinutes !== undefined) sanitizedLog.workoutMinutes = workoutMinutes;
      if (workoutSessions !== undefined) sanitizedLog.workoutSessions = workoutSessions;
      if (workoutTypes !== undefined) sanitizedLog.workoutTypes = workoutTypes;
      if (workoutDataSource === 'manual') sanitizedLog.workoutDataSource = 'manual';
    }
    if (healthDataSource === 'manual' || sleepIsManual || stepsIsManual || workoutIsManual) {
      sanitizedLog.healthDataSource = 'manual';
    }

    cleaned[dateKey] = sanitizedLog;
  }
  return cleaned;
}

/**
 * Restores device-local raw Health Connect fields from `localPrev` into `incoming`
 * dailyLogs after pulling a sanitized Cloud Firestore snapshot, so cloud sync
 * never erases on-device Health Connect history or overwrites manual entries.
 */
export function mergeLocalHealthFieldsIntoDailyLogs(
  incoming: Record<string, DailyTrackerLog> | undefined,
  localPrev: Record<string, DailyTrackerLog> | undefined
): Record<string, DailyTrackerLog> {
  const merged: Record<string, DailyTrackerLog> = { ...(incoming || {}) };
  if (!localPrev || typeof localPrev !== 'object') return merged;

  for (const [dateKey, localLog] of Object.entries(localPrev)) {
    if (!localLog || typeof localLog !== 'object') continue;
    // Never leak Demo Mode health records (e.g. 8,650 steps / 7h 51m sleep / 32m workout) into real logs
    const isDemoText = (s?: string) =>
      typeof s === 'string' && /demo|จำลอง|ตัวอย่าง|simulated/i.test(s);
    const localIsDemo =
      localLog.healthDataSource === 'demo' ||
      localLog.stepsDataSource === 'demo' ||
      localLog.sleepDataSource === 'demo' ||
      localLog.workoutDataSource === 'demo' ||
      isDemoText(localLog.healthConnectSource) ||
      isDemoText(localLog.sleepSource);
    if (localIsDemo) continue;

    const hasLocalHealth =
      localLog.healthConnectSource !== undefined ||
      localLog.healthConnectUpdatedAt !== undefined ||
      localLog.googleFitSteps !== undefined ||
      localLog.healthConnectSyncedSteps !== undefined ||
      localLog.healthConnectSyncedSleepMinutes !== undefined ||
      localLog.healthConnectSyncedSleepHours !== undefined ||
      localLog.healthConnectSyncedWorkoutMinutes !== undefined ||
      localLog.sleepDataSource !== undefined ||
      localLog.stepsDataSource !== undefined ||
      localLog.workoutDataSource !== undefined ||
      isHealthConnectSourceLabel(localLog.sleepSource);
    if (!hasLocalHealth) continue;

    const base: DailyTrackerLog = merged[dateKey] || {
      date: dateKey,
      goalProgress: {},
      goalFoodAwarded: {},
      moodTags: [],
      focusDimensions: [],
    };
    const baseHasManualSteps = base.stepsDataSource === 'manual' && base.googleFitSteps !== undefined;
    const baseHasSleep = base.sleepMinutes !== undefined || base.sleepHours !== undefined;
    const localHasSleep = localLog.sleepMinutes !== undefined || localLog.sleepHours !== undefined;
    merged[dateKey] = {
      ...base,
      ...(!baseHasManualSteps && localLog.googleFitSteps !== undefined
        ? {
            googleFitSteps: localLog.googleFitSteps,
            ...(localLog.stepsDataSource ? { stepsDataSource: localLog.stepsDataSource } : {}),
          }
        : {}),
      ...(localLog.googleFitCalories !== undefined ? { googleFitCalories: localLog.googleFitCalories } : {}),
      ...(localLog.googleFitHeartRateBpm !== undefined ? { googleFitHeartRateBpm: localLog.googleFitHeartRateBpm } : {}),
      ...(localLog.googleFitBloodPressure !== undefined ? { googleFitBloodPressure: localLog.googleFitBloodPressure } : {}),
      ...(localLog.googleFitSyncedSteps !== undefined ? { googleFitSyncedSteps: localLog.googleFitSyncedSteps } : {}),
      ...(localLog.googleFitSyncedCalories !== undefined ? { googleFitSyncedCalories: localLog.googleFitSyncedCalories } : {}),
      ...(localLog.healthConnectSource !== undefined ? { healthConnectSource: localLog.healthConnectSource } : {}),
      ...(localLog.healthConnectUpdatedAt !== undefined ? { healthConnectUpdatedAt: localLog.healthConnectUpdatedAt } : {}),
      ...(localLog.healthConnectSyncedSteps !== undefined ? { healthConnectSyncedSteps: localLog.healthConnectSyncedSteps } : {}),
      ...(localLog.healthConnectSyncedSleepMinutes !== undefined ? { healthConnectSyncedSleepMinutes: localLog.healthConnectSyncedSleepMinutes } : {}),
      ...(localLog.healthConnectSyncedSleepHours !== undefined ? { healthConnectSyncedSleepHours: localLog.healthConnectSyncedSleepHours } : {}),
      ...(localLog.healthConnectSyncedWorkoutMinutes !== undefined ? { healthConnectSyncedWorkoutMinutes: localLog.healthConnectSyncedWorkoutMinutes } : {}),
      ...(!baseHasSleep && localHasSleep
        ? {
            ...(localLog.sleepMinutes !== undefined ? { sleepMinutes: localLog.sleepMinutes } : {}),
            ...(localLog.sleepHours !== undefined ? { sleepHours: localLog.sleepHours } : {}),
            ...(localLog.sleepBedtime !== undefined ? { sleepBedtime: localLog.sleepBedtime } : {}),
            ...(localLog.sleepStartIso !== undefined ? { sleepStartIso: localLog.sleepStartIso } : {}),
            sleepQuality: localLog.sleepQuality,
            sleepSource: localLog.sleepSource,
            ...(localLog.sleepDataSource ? { sleepDataSource: localLog.sleepDataSource } : {}),
          }
        : {}),
      ...(base.workoutMinutes === undefined && localLog.workoutMinutes !== undefined
        ? {
            workoutMinutes: localLog.workoutMinutes,
            workoutSessions: localLog.workoutSessions,
            workoutTypes: localLog.workoutTypes,
            ...(localLog.workoutDataSource ? { workoutDataSource: localLog.workoutDataSource } : {}),
          }
        : {}),
    };
  }
  return merged;
}

// --- Internal Multi-Platform Health Connect Parser Helpers ---

interface MutableDailyBucket {
  date: string;
  stepsMax: number;
  stepsSum: number;
  stepsCount: number;
  sleepMinutesSum: number;
  sleepMinutesDirect?: number;
  sleepStartMs?: number;
  workoutMinutesSum: number;
  workoutSessions: number;
  workoutTypes: Set<string>;
  caloriesSum: number;
  heartRateValues: number[];
  bloodPressure?: string;
}

function getLocalTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function normalizeDateKey(raw: unknown, fallbackDate: string): string {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    // Handle unix epoch ms or seconds
    const ms = raw > 1e11 ? raw : raw > 1e9 ? raw * 1000 : NaN;
    if (Number.isFinite(ms)) {
      const dt = new Date(ms);
      if (!Number.isNaN(dt.getTime())) {
        const y = dt.getFullYear();
        const m = String(dt.getMonth() + 1).padStart(2, '0');
        const d = String(dt.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
      }
    }
    return fallbackDate;
  }
  if (typeof raw !== 'string') return fallbackDate;
  const trimmed = raw.trim();
  if (!trimmed) return fallbackDate;

  // YYYY-MM-DD or YYYY/MM/DD prefix
  const isoMatch = trimmed.match(/(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (isoMatch) {
    const y = Number(isoMatch[1]);
    const m = Number(isoMatch[2]);
    const d = Number(isoMatch[3]);
    if (y >= 2000 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }

  // Compact YYYYMMDD
  const compact = trimmed.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (compact) {
    return `${compact[1]}-${compact[2]}-${compact[3]}`;
  }

  // Numeric string timestamp
  if (/^\d{10,13}$/.test(trimmed)) {
    return normalizeDateKey(Number(trimmed), fallbackDate);
  }

  const parsed = Date.parse(trimmed);
  if (!Number.isNaN(parsed)) {
    const dt = new Date(parsed);
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    const d = String(dt.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  return fallbackDate;
}

function parseTimestampMs(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    if (raw > 1e11) return raw;
    if (raw > 1e9) return raw * 1000;
    return null;
  }
  if (typeof raw !== 'string' || !raw.trim()) return null;
  const s = raw.trim();
  if (/^\d{10,13}$/.test(s)) return parseTimestampMs(Number(s));
  // Apple Health format: "2026-05-01 07:30:00 +0700"
  const normalized = s.replace(/^(\d{4}-\d{2}-\d{2})\s+(\d{2}:\d{2}:\d{2})\s+([+-]\d{2})(\d{2})$/, '$1T$2$3:$4');
  const ms = Date.parse(normalized);
  return Number.isNaN(ms) ? null : ms;
}

function ensureBucket(map: Map<string, MutableDailyBucket>, date: string): MutableDailyBucket {
  let b = map.get(date);
  if (!b) {
    b = {
      date,
      stepsMax: 0,
      stepsSum: 0,
      stepsCount: 0,
      sleepMinutesSum: 0,
      workoutMinutesSum: 0,
      workoutSessions: 0,
      workoutTypes: new Set<string>(),
      caloriesSum: 0,
      heartRateValues: [],
    };
    map.set(date, b);
  }
  return b;
}

function cleanWorkoutTypeName(raw: unknown, language: AppLanguage = 'th'): string {
  const isEn = language === 'en';
  if (typeof raw !== 'string' || !raw.trim()) return isEn ? 'Workout' : 'ออกกำลังกาย';
  const cleaned = raw
    .replace(/^HKWorkoutActivityType/i, '')
    .replace(/^EXERCISE_TYPE_/i, '')
    .replace(/[_-]+/g, ' ')
    .trim();
  const lower = cleaned.toLowerCase();
  if (/running|run|jog/i.test(lower)) return isEn ? 'Running' : 'วิ่ง';
  if (/walking|walk|hiking|hike/i.test(lower)) return isEn ? 'Walking' : 'เดินออกกำลังกาย';
  if (/cycling|bike|biking/i.test(lower)) return isEn ? 'Cycling' : 'ปั่นจักรยาน';
  if (/swimming|swim/i.test(lower)) return isEn ? 'Swimming' : 'ว่ายน้ำ';
  if (/yoga|pilates|stretch/i.test(lower)) return isEn ? 'Yoga / Stretching' : 'โยคะ / ยืดเหยียด';
  if (/strength|weight|training|hiit|crossfit|gym/i.test(lower)) {
    return isEn ? 'Strength Training' : 'เวทเทรนนิ่ง';
  }
  if (/badminton|tennis|basketball|football|soccer|sport/i.test(lower)) {
    return isEn ? 'Sports' : 'กีฬา';
  }
  return cleaned.slice(0, 28);
}

function detectPlatformFromNameAndText(fileName: string, sampleText: string): string {
  const hay = `${fileName} ${sampleText.slice(0, 1500)}`.toLowerCase();
  if (/health[_\s-]?connect|androidx\.health|stepsrecord|sleepsessionrecord|exercisesessionrecord/i.test(hay)) {
    return 'Health Connect';
  }
  if (/samsung|shealth|com\.samsung\.health|com\.samsung\.shealth/i.test(hay)) {
    return 'Samsung Health';
  }
  if (/huawei|hihealth|motion_data|sport_health/i.test(hay)) {
    return 'Huawei Health';
  }
  if (/hkquantitytype|hkcategorytype|apple\s*health|healthdata/i.test(hay)) {
    return 'Apple Health';
  }
  if (/google\s*fit|takeout/i.test(hay)) {
    return 'Google Fit';
  }
  return 'Health Connect';
}

function addStepsRecord(
  buckets: Map<string, MutableDailyBucket>,
  date: string,
  val: number,
  isDailySummary: boolean
) {
  if (!Number.isFinite(val) || val <= 0 || val > 250000) return;
  const b = ensureBucket(buckets, date);
  if (isDailySummary) {
    b.stepsMax = Math.max(b.stepsMax, Math.round(val));
  } else {
    b.stepsSum += Math.round(val);
    b.stepsCount += 1;
  }
}

function addSleepMinutes(
  buckets: Map<string, MutableDailyBucket>,
  date: string,
  minutes: number,
  isDailySummary: boolean,
  sleepStartMs?: number | null
) {
  if (!Number.isFinite(minutes) || minutes <= 0 || minutes > 1440) return;
  const b = ensureBucket(buckets, date);
  if (isDailySummary) {
    b.sleepMinutesDirect = Math.max(b.sleepMinutesDirect || 0, Math.round(minutes));
  } else {
    b.sleepMinutesSum += minutes;
  }
  if (typeof sleepStartMs === 'number' && Number.isFinite(sleepStartMs)) {
    b.sleepStartMs = pickEarlierOvernightBedtime(b.sleepStartMs, sleepStartMs);
  }
}

function addWorkoutRecord(
  buckets: Map<string, MutableDailyBucket>,
  date: string,
  minutes: number,
  workoutType?: unknown,
  calories?: number,
  language: AppLanguage = 'th'
) {
  if (!Number.isFinite(minutes) || minutes <= 0 || minutes > 1440) return;
  const b = ensureBucket(buckets, date);
  b.workoutMinutesSum += Math.round(minutes);
  b.workoutSessions += 1;
  if (workoutType) {
    b.workoutTypes.add(cleanWorkoutTypeName(workoutType, language));
  }
  if (typeof calories === 'number' && Number.isFinite(calories) && calories > 0 && calories < 15000) {
    b.caloriesSum += Math.round(calories);
  }
}

function parseJsonObjectNode(
  node: unknown,
  buckets: Map<string, MutableDailyBucket>,
  fallbackDate: string,
  hintCategory?: 'steps' | 'sleep' | 'workout',
  depth = 0,
  language: AppLanguage = 'th'
): void {
  if (depth > 8 || node == null) return;

  if (Array.isArray(node)) {
    for (let i = 0; i < node.length; i++) {
      parseJsonObjectNode(node[i], buckets, fallbackDate, hintCategory, depth + 1, language);
    }
    return;
  }

  if (typeof node !== 'object') return;
  const obj = node as Record<string, unknown>;

  const recordTypeRaw = String(
    obj.recordType || obj.type || obj.dataType || obj.category || obj.metric || ''
  ).toLowerCase();

  // Check common container arrays (Health Connect exports, Huawei Health exports, custom bundles)
  const arrayKeys: Array<{ key: string; hint?: 'steps' | 'sleep' | 'workout' }> = [
    { key: 'records' },
    { key: 'data' },
    { key: 'entries' },
    { key: 'days' },
    { key: 'dailySummaries' },
    { key: 'stepsRecords', hint: 'steps' },
    { key: 'StepsRecord', hint: 'steps' },
    { key: 'steps', hint: 'steps' },
    { key: 'stepData', hint: 'steps' },
    { key: 'motion_data', hint: 'steps' },
    { key: 'sleepRecords', hint: 'sleep' },
    { key: 'SleepSessionRecord', hint: 'sleep' },
    { key: 'sleepSessions', hint: 'sleep' },
    { key: 'sleep', hint: 'sleep' },
    { key: 'sleepData', hint: 'sleep' },
    { key: 'exerciseRecords', hint: 'workout' },
    { key: 'ExerciseSessionRecord', hint: 'workout' },
    { key: 'exerciseSessions', hint: 'workout' },
    { key: 'workouts', hint: 'workout' },
    { key: 'exercises', hint: 'workout' },
    { key: 'sport_data', hint: 'workout' },
    { key: 'sportData', hint: 'workout' },
  ];

  let traversedContainer = false;
  for (const { key, hint } of arrayKeys) {
    if (Array.isArray(obj[key])) {
      parseJsonObjectNode(obj[key], buckets, fallbackDate, hint || hintCategory, depth + 1, language);
      traversedContainer = true;
    }
  }

  // Handle keyed-by-date maps like { "2026-05-01": { steps: 8000, sleepHours: 7.5 } }
  const keys = Object.keys(obj);
  if (!traversedContainer && keys.length > 0 && keys.every((k) => /^\d{4}-\d{2}-\d{2}$/.test(k))) {
    for (const dateKey of keys) {
      parseJsonObjectNode(obj[dateKey], buckets, dateKey, hintCategory, depth + 1, language);
    }
    return;
  }

  const rawDate =
    obj.date ??
    obj.day ??
    obj.endTime ??
    obj.startTime ??
    obj.end_time ??
    obj.start_time ??
    obj.timestamp ??
    obj.startDate ??
    obj.create_time ??
    obj.day_time;
  const dateKey = normalizeDateKey(rawDate, fallbackDate);

  const startMs = parseTimestampMs(obj.startTime ?? obj.start_time ?? obj.startDate);
  const endMs = parseTimestampMs(obj.endTime ?? obj.end_time ?? obj.endDate);
  const spanMinutes =
    startMs !== null && endMs !== null && endMs > startMs
      ? (endMs - startMs) / 60000
      : null;

  const isStepsRecord =
    hintCategory === 'steps' ||
    /step|pedometer/i.test(recordTypeRaw);
  const isSleepRecord =
    hintCategory === 'sleep' ||
    /sleep/i.test(recordTypeRaw);
  const isWorkoutRecord =
    hintCategory === 'workout' ||
    /exercise|workout|sport|training|activity_session/i.test(recordTypeRaw);

  // 1) Steps extraction
  const directSteps =
    typeof obj.steps === 'number'
      ? obj.steps
      : typeof obj.stepCount === 'number'
      ? obj.stepCount
      : typeof obj.step_count === 'number'
      ? obj.step_count
      : typeof obj.dailySteps === 'number'
      ? obj.dailySteps
      : isStepsRecord && typeof obj.count === 'number'
      ? obj.count
      : isStepsRecord && typeof obj.value === 'number'
      ? obj.value
      : undefined;

  if (directSteps !== undefined) {
    const isSummary =
      Boolean(obj.date || obj.day || obj.dailySteps || obj.step_count) && !obj.startTime;
    addStepsRecord(buckets, dateKey, directSteps, isSummary);
  }

  // 2) Sleep extraction
  const directSleepHours =
    typeof obj.sleepHours === 'number'
      ? obj.sleepHours
      : typeof obj.sleep_hours === 'number'
      ? obj.sleep_hours
      : undefined;
  const directSleepMinutes =
    typeof obj.sleepMinutes === 'number'
      ? obj.sleepMinutes
      : typeof obj.sleep_duration_min === 'number'
      ? obj.sleep_duration_min
      : typeof obj.totalSleepTime === 'number'
      ? obj.totalSleepTime > 24
        ? obj.totalSleepTime
        : obj.totalSleepTime * 60
      : typeof obj.sleepDuration === 'number'
      ? obj.sleepDuration > 86400
        ? obj.sleepDuration / 60000
        : obj.sleepDuration > 24
        ? obj.sleepDuration
        : obj.sleepDuration * 60
      : undefined;

  if (directSleepMinutes !== undefined && directSleepMinutes > 0) {
    addSleepMinutes(buckets, dateKey, directSleepMinutes, true, isSleepRecord ? startMs : null);
  } else if (directSleepHours !== undefined && directSleepHours > 0) {
    addSleepMinutes(buckets, dateKey, directSleepHours * 60, true, isSleepRecord ? startMs : null);
  } else if (isSleepRecord && spanMinutes !== null && spanMinutes >= 10 && spanMinutes <= 1200) {
    addSleepMinutes(buckets, dateKey, spanMinutes, false, startMs);
  }

  // 3) Workout / Exercise extraction
  const directWorkoutMin =
    typeof obj.workoutMinutes === 'number'
      ? obj.workoutMinutes
      : typeof obj.workout_minutes === 'number'
      ? obj.workout_minutes
      : typeof obj.exerciseMinutes === 'number'
      ? obj.exerciseMinutes
      : typeof obj.exercise_minutes === 'number'
      ? obj.exercise_minutes
      : typeof obj.activeMinutes === 'number'
      ? obj.activeMinutes
      : typeof obj.active_minutes === 'number'
      ? obj.active_minutes
      : isWorkoutRecord && typeof obj.durationMinutes === 'number'
      ? obj.durationMinutes
      : isWorkoutRecord && typeof obj.duration === 'number'
      ? obj.duration > 3600
        ? obj.duration / 60000
        : obj.duration > 300
        ? obj.duration / 60
        : obj.duration
      : undefined;

  const workoutCal =
    typeof obj.calories === 'number'
      ? obj.calories
      : typeof obj.totalEnergyBurned === 'number'
      ? obj.totalEnergyBurned
      : typeof obj.calorie === 'number'
      ? obj.calorie
      : undefined;

  const workoutTypeLabel =
    obj.exerciseType ?? obj.workoutType ?? obj.activityType ?? obj.title ?? obj.sportType;

  if (directWorkoutMin !== undefined && directWorkoutMin > 0) {
    const sessions =
      typeof obj.workoutSessions === 'number' && obj.workoutSessions > 0
        ? Math.round(obj.workoutSessions)
        : 1;
    const b = ensureBucket(buckets, dateKey);
    b.workoutMinutesSum += Math.round(directWorkoutMin);
    b.workoutSessions += sessions;
    if (workoutTypeLabel) b.workoutTypes.add(cleanWorkoutTypeName(workoutTypeLabel, language));
    if (workoutCal && workoutCal > 0) b.caloriesSum += Math.round(workoutCal);
  } else if (isWorkoutRecord && spanMinutes !== null && spanMinutes >= 3 && spanMinutes <= 720) {
    addWorkoutRecord(buckets, dateKey, spanMinutes, workoutTypeLabel, workoutCal, language);
  } else if (workoutCal && workoutCal > 0 && !isWorkoutRecord) {
    const b = ensureBucket(buckets, dateKey);
    b.caloriesSum += Math.round(workoutCal);
  }

  // 4) Optional Vitals
  const hr =
    typeof obj.heartRate === 'number'
      ? obj.heartRate
      : typeof obj.heartRateBpm === 'number'
      ? obj.heartRateBpm
      : typeof obj.bpm === 'number'
      ? obj.bpm
      : undefined;
  if (hr && hr >= 30 && hr <= 240) {
    ensureBucket(buckets, dateKey).heartRateValues.push(Math.round(hr));
  }

  const bp =
    typeof obj.bloodPressure === 'string'
      ? obj.bloodPressure
      : typeof obj.systolic === 'number' && typeof obj.diastolic === 'number'
      ? `${obj.systolic}/${obj.diastolic} mmHg`
      : undefined;
  if (bp) {
    ensureBucket(buckets, dateKey).bloodPressure = bp;
  }
}

function splitCsvLine(line: string): string[] {
  const result: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  result.push(cur.trim());
  return result;
}

function parseCsvText(
  text: string,
  fileName: string,
  buckets: Map<string, MutableDailyBucket>,
  fallbackDate: string,
  language: AppLanguage = 'th'
): void {
  const rawLines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (rawLines.length < 2) return;

  // Samsung Health CSVs often have a 1st metadata line before the real header line
  let headerIdx = 0;
  for (let i = 0; i < Math.min(5, rawLines.length - 1); i++) {
    const lower = rawLines[i].toLowerCase();
    if (
      /step|sleep|exercise|workout|duration|date|day_time|start_time|create_time|calorie|heart|ก้าว|นอน|ออกกำลัง/i.test(
        lower
      ) &&
      lower.includes(',')
    ) {
      headerIdx = i;
      break;
    }
  }

  const headers = splitCsvLine(rawLines[headerIdx]).map((h) => h.toLowerCase().replace(/^"|"$/g, ''));
  const fileLower = fileName.toLowerCase();
  const isSleepFile = /sleep/i.test(fileLower);
  const isExerciseFile = /exercise|workout|sport|activity/i.test(fileLower);

  const findCol = (re: RegExp) => headers.findIndex((h) => re.test(h));

  const dateCol = findCol(/^(date|day|day_time|start_time|end_time|create_time|timestamp|วันที่)$|date|day_time|start_time/i);
  const endDateCol = findCol(/end_time|end_date|endtime/i);
  const stepsCol = findCol(/step_count|steps|daily_steps|step|ก้าว/i);
  const sleepHrCol = findCol(/sleep_hours|sleephours|sleep_hr|ชั่วโมงนอน/i);
  const sleepMinCol = findCol(/sleep_duration|sleep_minutes|asleep|total_sleep/i);
  const workoutMinCol = findCol(/workout_minutes|exercise_minutes|active_minutes|workout_min|exercise_min|ออกกำลัง/i);
  const genericDurationCol = findCol(/^duration$|total_duration|duration_ms/i);
  const workoutTypeCol = findCol(/exercise_type|workout_type|activity_type|sport_type|workout_name/i);
  const calCol = findCol(/calorie|kcal|energy/i);
  const hrCol = findCol(/heart_rate|heartrate|bpm|ชีพจร/i);

  const maxRows = Math.min(rawLines.length, headerIdx + 4000);
  for (let r = headerIdx + 1; r < maxRows; r++) {
    const cols = splitCsvLine(rawLines[r]);
    if (cols.length < 2) continue;

    const rawDateVal = dateCol >= 0 ? cols[dateCol] : '';
    const dateKey = normalizeDateKey(rawDateVal, fallbackDate);

    if (stepsCol >= 0 && cols[stepsCol]) {
      const val = Number(cols[stepsCol].replace(/,/g, ''));
      if (Number.isFinite(val) && val > 0) {
        addStepsRecord(buckets, dateKey, val, true);
      }
    }

    if (sleepMinCol >= 0 && cols[sleepMinCol]) {
      const val = Number(cols[sleepMinCol]);
      if (Number.isFinite(val) && val > 0) {
        const mins = val > 86400 ? val / 60000 : val <= 24 ? val * 60 : val;
        addSleepMinutes(buckets, dateKey, mins, true);
      }
    } else if (sleepHrCol >= 0 && cols[sleepHrCol]) {
      const val = Number(cols[sleepHrCol]);
      if (Number.isFinite(val) && val > 0) {
        addSleepMinutes(buckets, dateKey, val > 24 ? val : val * 60, true);
      }
    } else if (isSleepFile && dateCol >= 0 && endDateCol >= 0) {
      const sMs = parseTimestampMs(cols[dateCol]);
      const eMs = parseTimestampMs(cols[endDateCol]);
      if (sMs !== null && eMs !== null && eMs > sMs) {
        const wakeDateKey = normalizeDateKey(cols[endDateCol], dateKey);
        addSleepMinutes(buckets, wakeDateKey, (eMs - sMs) / 60000, false, sMs);
      }
    }

    const calVal = calCol >= 0 && cols[calCol] ? Number(cols[calCol]) : undefined;
    const typeVal = workoutTypeCol >= 0 ? cols[workoutTypeCol] : undefined;

    if (workoutMinCol >= 0 && cols[workoutMinCol]) {
      const val = Number(cols[workoutMinCol]);
      if (Number.isFinite(val) && val > 0) {
        addWorkoutRecord(buckets, dateKey, val, typeVal, calVal, language);
      }
    } else if (isExerciseFile && genericDurationCol >= 0 && cols[genericDurationCol]) {
      const val = Number(cols[genericDurationCol]);
      if (Number.isFinite(val) && val > 0) {
        const mins = val > 3600 ? val / 60000 : val > 300 ? val / 60 : val;
        addWorkoutRecord(buckets, dateKey, mins, typeVal, calVal, language);
      }
    } else if (isExerciseFile && dateCol >= 0 && endDateCol >= 0) {
      const sMs = parseTimestampMs(cols[dateCol]);
      const eMs = parseTimestampMs(cols[endDateCol]);
      if (sMs !== null && eMs !== null && eMs > sMs) {
        addWorkoutRecord(buckets, dateKey, (eMs - sMs) / 60000, typeVal, calVal, language);
      }
    }

    if (hrCol >= 0 && cols[hrCol]) {
      const hr = Number(cols[hrCol]);
      if (Number.isFinite(hr) && hr >= 30 && hr <= 240) {
        ensureBucket(buckets, dateKey).heartRateValues.push(Math.round(hr));
      }
    }
  }
}

function parseAppleHealthXml(
  text: string,
  buckets: Map<string, MutableDailyBucket>,
  fallbackDate: string,
  language: AppLanguage = 'th'
): void {
  // 1) StepCount records
  const stepRegex =
    /<Record[^>]*type="HKQuantityTypeIdentifierStepCount"[^>]*>/gi;
  let m: RegExpExecArray | null;
  let stepGuard = 0;
  while ((m = stepRegex.exec(text)) !== null && stepGuard < 25000) {
    stepGuard++;
    const tag = m[0];
    const startMatch = tag.match(/startDate="([^"]+)"/i);
    const valMatch = tag.match(/value="(\d+(?:\.\d+)?)"/i);
    if (valMatch) {
      const dateKey = normalizeDateKey(startMatch?.[1], fallbackDate);
      addStepsRecord(buckets, dateKey, Number(valMatch[1]), false);
    }
  }

  // 2) SleepAnalysis records (Asleep states)
  const sleepRegex =
    /<Record[^>]*type="HKCategoryTypeIdentifierSleepAnalysis"[^>]*>/gi;
  let sleepGuard = 0;
  while ((m = sleepRegex.exec(text)) !== null && sleepGuard < 10000) {
    sleepGuard++;
    const tag = m[0];
    const valMatch = tag.match(/value="([^"]+)"/i);
    if (valMatch && /InBed|Awake/i.test(valMatch[1])) continue;
    const startMatch = tag.match(/startDate="([^"]+)"/i);
    const endMatch = tag.match(/endDate="([^"]+)"/i);
    const sMs = parseTimestampMs(startMatch?.[1]);
    const eMs = parseTimestampMs(endMatch?.[1]);
    if (sMs !== null && eMs !== null && eMs > sMs) {
      const dateKey = normalizeDateKey(endMatch?.[1] || startMatch?.[1], fallbackDate);
      addSleepMinutes(buckets, dateKey, (eMs - sMs) / 60000, false, sMs);
    }
  }

  // 3) Workout records
  const workoutRegex = /<Workout\b[^>]*>/gi;
  let workoutGuard = 0;
  while ((m = workoutRegex.exec(text)) !== null && workoutGuard < 5000) {
    workoutGuard++;
    const tag = m[0];
    const typeMatch = tag.match(/workoutActivityType="([^"]+)"/i);
    const durMatch = tag.match(/duration="(\d+(?:\.\d+)?)"/i);
    const unitMatch = tag.match(/durationUnit="([^"]+)"/i);
    const startMatch = tag.match(/startDate="([^"]+)"/i);
    const calMatch = tag.match(/totalEnergyBurned="(\d+(?:\.\d+)?)"/i);
    if (durMatch) {
      const rawDur = Number(durMatch[1]);
      const mins = unitMatch && /^s/i.test(unitMatch[1]) ? rawDur / 60 : rawDur;
      const dateKey = normalizeDateKey(startMatch?.[1], fallbackDate);
      addWorkoutRecord(
        buckets,
        dateKey,
        mins,
        typeMatch?.[1],
        calMatch ? Number(calMatch[1]) : undefined,
        language
      );
    }
  }

  // 4) Heart rate
  const hrMatch = text.match(
    /<Record[^>]*type="HKQuantityTypeIdentifierHeartRate"[^>]*value="(\d+(?:\.\d+)?)"/i
  );
  if (hrMatch) {
    const hr = Math.round(Number(hrMatch[1]));
    if (hr >= 30 && hr <= 240) {
      ensureBucket(buckets, fallbackDate).heartRateValues.push(hr);
    }
  }
}

function parseGenericFallbackText(
  text: string,
  buckets: Map<string, MutableDailyBucket>,
  fallbackDate: string,
  language: AppLanguage = 'th'
): void {
  const stepMatch =
    text.match(/StepCount[^>]*value="(\d+(?:\.\d+)?)"/i) ||
    text.match(/(?:steps?|step_count|ก้าว)\s*[,;:\t=]\s*(\d+(?:\.\d+)?)/i);
  const sleepHourMatch = text.match(
    /(?:sleep(?:Hours|Duration|_hours)?|การนอน)\s*[,;:\t=]\s*(\d+(?:\.\d+)?)/i
  );
  const sleepMinMatch = text.match(
    /(?:sleepMinutes|sleep_duration_min|asleep_min)\s*[,;:\t=]\s*(\d+(?:\.\d+)?)/i
  );
  const workoutMatch = text.match(
    /(?:workout(?:Minutes|_min)?|exercise(?:Minutes|_min)?|active_?minutes|ออกกำลังกาย)\s*[,;:\t=]\s*(\d+(?:\.\d+)?)/i
  );
  const hrMatch =
    text.match(/HeartRate[^>]*value="(\d+(?:\.\d+)?)"/i) ||
    text.match(/(?:heart_?rate|bpm|ชีพจร)\s*[,;:\t=]\s*(\d+(?:\.\d+)?)/i);
  const bpParsed = parseBloodPressureReading(text);

  if (stepMatch) addStepsRecord(buckets, fallbackDate, Number(stepMatch[1]), true);
  if (sleepMinMatch) {
    addSleepMinutes(buckets, fallbackDate, Number(sleepMinMatch[1]), true);
  } else if (sleepHourMatch) {
    const raw = Number(sleepHourMatch[1]);
    addSleepMinutes(buckets, fallbackDate, raw > 24 ? raw : raw * 60, true);
  }
  if (workoutMatch) {
    addWorkoutRecord(
      buckets,
      fallbackDate,
      Number(workoutMatch[1]),
      language === 'en' ? 'Workout' : 'ออกกำลังกาย',
      undefined,
      language
    );
  }
  if (hrMatch) {
    const hr = Math.round(Number(hrMatch[1]));
    if (hr >= 30 && hr <= 240) ensureBucket(buckets, fallbackDate).heartRateValues.push(hr);
  } else if (bpParsed?.pulse) {
    ensureBucket(buckets, fallbackDate).heartRateValues.push(bpParsed.pulse);
  }
  if (bpParsed) {
    ensureBucket(buckets, fallbackDate).bloodPressure = `${bpParsed.systolic}/${bpParsed.diastolic} mmHg`;
  }
}

function parseSingleTextPayload(
  text: string,
  fileName: string,
  buckets: Map<string, MutableDailyBucket>,
  fallbackDate: string,
  language: AppLanguage = 'th'
): void {
  const lowerName = fileName.toLowerCase();
  const trimmed = text.trim();
  if (!trimmed) return;

  if (lowerName.endsWith('.json') || trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      const json = JSON.parse(trimmed);
      parseJsonObjectNode(json, buckets, fallbackDate, undefined, 0, language);
      return;
    } catch {
      // fall through to text/csv parsers
    }
  }

  if (lowerName.endsWith('.xml') || trimmed.includes('<HealthData') || trimmed.includes('HKQuantityTypeIdentifier')) {
    parseAppleHealthXml(trimmed, buckets, fallbackDate, language);
    return;
  }

  if (lowerName.endsWith('.csv') || (trimmed.includes(',') && trimmed.includes('\n'))) {
    parseCsvText(trimmed, fileName, buckets, fallbackDate, language);
  }

  if (buckets.size === 0) {
    parseGenericFallbackText(trimmed, buckets, fallbackDate, language);
  }
}

export async function parseHealthExportFile(
  file: File,
  preferredTodayKey?: string,
  language: AppLanguage = 'th'
): Promise<ParsedHealthSync> {
  const fallbackDate = preferredTodayKey || getLocalTodayIso();
  const lowerName = file.name.toLowerCase();
  const buckets = new Map<string, MutableDailyBucket>();
  let sampleForPlatform = '';

  if (lowerName.endsWith('.zip')) {
    const buffer = await file.arrayBuffer();
    const entries = unzipSync(new Uint8Array(buffer));
    const entryNames = Object.keys(entries);
    for (const entryName of entryNames) {
      const lowerEntry = entryName.toLowerCase();
      if (
        lowerEntry.startsWith('__macosx/') ||
        lowerEntry.endsWith('/') ||
        !/\.(json|csv|xml|txt)$/i.test(lowerEntry)
      ) {
        continue;
      }
      const bytes = entries[entryName];
      // Skip oversized unrelated blobs > 35MB in browser memory
      if (!bytes || bytes.byteLength === 0 || bytes.byteLength > 35 * 1024 * 1024) {
        continue;
      }
      try {
        const decoded = strFromU8(bytes);
        if (!sampleForPlatform) sampleForPlatform = `${entryName} ${decoded.slice(0, 600)}`;
        parseSingleTextPayload(decoded, entryName, buckets, fallbackDate, language);
      } catch {
        // skip corrupted or binary inner entries
      }
    }
  } else {
    const text = await file.text();
    sampleForPlatform = text.slice(0, 1200);
    parseSingleTextPayload(text, file.name, buckets, fallbackDate, language);
  }

  const detectedPlatform = detectPlatformFromNameAndText(file.name, sampleForPlatform);
  const nowIso = new Date().toISOString();

  // Convert buckets to sorted HealthDailyRecord[] (newest first, capped at 180 days)
  const records: HealthDailyRecord[] = Array.from(buckets.values())
    .map((b): HealthDailyRecord | null => {
      const steps =
        b.stepsMax > 0
          ? b.stepsMax
          : b.stepsSum > 0
          ? Math.min(250000, b.stepsSum)
          : undefined;
      const sleepMinutesRaw =
        b.sleepMinutesDirect !== undefined
          ? Math.round(b.sleepMinutesDirect)
          : b.sleepMinutesSum > 0
          ? Math.round(b.sleepMinutesSum)
          : undefined;
      const sleepMinutes =
        sleepMinutesRaw !== undefined && sleepMinutesRaw > 0 && sleepMinutesRaw <= 1440
          ? sleepMinutesRaw
          : undefined;
      const sleepHours = sleepMinutes !== undefined ? sleepMinutes / 60 : undefined;
      const workoutMinutes =
        b.workoutMinutesSum > 0 ? Math.min(1440, Math.round(b.workoutMinutesSum)) : undefined;
      const workoutSessions = b.workoutSessions > 0 ? b.workoutSessions : undefined;
      const workoutTypes =
        b.workoutTypes.size > 0 ? Array.from(b.workoutTypes).slice(0, 5) : undefined;
      const calories = b.caloriesSum > 0 ? Math.round(b.caloriesSum) : undefined;
      const heartRateBpm =
        b.heartRateValues.length > 0
          ? Math.round(
              b.heartRateValues.reduce((s, v) => s + v, 0) / b.heartRateValues.length
            )
          : undefined;

      if (
        steps === undefined &&
        sleepMinutes === undefined &&
        workoutMinutes === undefined &&
        calories === undefined &&
        heartRateBpm === undefined &&
        !b.bloodPressure
      ) {
        return null;
      }

      const sleepBedtime =
        sleepMinutes !== undefined && b.sleepStartMs !== undefined
          ? formatLocalHHMM(b.sleepStartMs)
          : undefined;
      const sleepStartIso =
        sleepMinutes !== undefined && b.sleepStartMs !== undefined
          ? new Date(b.sleepStartMs).toISOString()
          : undefined;

      return {
        date: b.date,
        ...(steps !== undefined ? { steps } : {}),
        ...(sleepMinutes !== undefined
          ? {
              sleepMinutes,
              sleepHours,
              ...(sleepBedtime ? { sleepBedtime } : {}),
              ...(sleepStartIso ? { sleepStartIso } : {}),
              sleepQuality: deriveSleepQuality(sleepHours),
            }
          : {}),
        ...(workoutMinutes !== undefined ? { workoutMinutes } : {}),
        ...(workoutSessions !== undefined ? { workoutSessions } : {}),
        ...(workoutTypes ? { workoutTypes } : {}),
        ...(calories !== undefined ? { calories } : {}),
        ...(heartRateBpm !== undefined ? { heartRateBpm } : {}),
        ...(b.bloodPressure ? { bloodPressure: b.bloodPressure } : {}),
        source: detectedPlatform,
        updatedAt: nowIso,
      };
    })
    .filter((r): r is HealthDailyRecord => r !== null)
    .sort((a, b) => (a.date < b.date ? 1 : -1))
    .slice(0, 180);

  const primaryRecord =
    records.find((r) => r.date === fallbackDate) || records[0] || null;

  return {
    sleepMinutes: primaryRecord?.sleepMinutes,
    sleepHours: primaryRecord?.sleepHours,
    sleepBedtime: primaryRecord?.sleepBedtime,
    sleepStartIso: primaryRecord?.sleepStartIso,
    sleepQuality: primaryRecord?.sleepQuality,
    steps: primaryRecord?.steps,
    workoutMinutes: primaryRecord?.workoutMinutes,
    workoutSessions: primaryRecord?.workoutSessions,
    workoutTypes: primaryRecord?.workoutTypes,
    calories: primaryRecord?.calories,
    heartRateBpm: primaryRecord?.heartRateBpm,
    bloodPressure: primaryRecord?.bloodPressure,
    sourceLabel: detectedPlatform,
    detectedPlatform,
    records,
    latestDate: primaryRecord?.date,
  };
}

/**
 * Connects directly to a standard BLE Heart Rate / Fitness wearable (GATT 0x180D)
 * when running in a Web Bluetooth-capable browser (e.g. Chrome on Android/Desktop).
 */
export function isWebBluetoothSupported(): boolean {
  return typeof navigator !== 'undefined' && 'bluetooth' in navigator;
}

export async function connectBluetoothHeartRate(
  language: AppLanguage = 'th'
): Promise<{
  deviceName: string;
  heartRateBpm: number;
}> {
  const isEn = language === 'en';
  const nav = navigator as Navigator & {
    bluetooth?: {
      requestDevice: (options: { filters: { services: (string | number)[] }[] }) => Promise<any>;
    };
  };
  if (!nav.bluetooth) {
    throw new Error(
      isEn
        ? 'Direct Bluetooth connection is not supported in this browser or app view. Please import an export file from Health Connect, Samsung Health, Huawei Health, or Apple Health instead.'
        : 'หน้าจอในแอปหรือเบราว์เซอร์นี้ไม่รองรับการเชื่อมต่อ Bluetooth โดยตรง — แนะนำนำเข้าไฟล์จาก Health Connect / Samsung Health / Huawei Health / Apple Health แทนค่ะ'
    );
  }

  const device = await nav.bluetooth.requestDevice({
    filters: [{ services: ['heart_rate'] }],
  });
  const server = await device.gatt.connect();
  const service = await server.getPrimaryService('heart_rate');
  const characteristic = await service.getCharacteristic('heart_rate_measurement');

  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => {
      try {
        device.gatt.disconnect();
      } catch {
        // ignore
      }
      reject(
        new Error(
          isEn
            ? 'Connected to device, but no heart rate signal was received within 12 seconds.'
            : 'เชื่อมต่ออุปกรณ์ได้แล้ว แต่ไม่ได้รับสัญญาณชีพจรภายใน 12 วินาที'
        )
      );
    }, 12000);

    const onValue = (event: any) => {
      window.clearTimeout(timer);
      const value: DataView = event.target.value;
      const flags = value.getUint8(0);
      const is16Bit = flags & 0x01;
      const bpm = is16Bit ? value.getUint16(1, true) : value.getUint8(1);
      characteristic.removeEventListener('characteristicvaluechanged', onValue);
      try {
        device.gatt.disconnect();
      } catch {
        // ignore
      }
      resolve({
        deviceName: device.name || 'Smartwatch / Fitness Band',
        heartRateBpm: bpm,
      });
    };

    characteristic.addEventListener('characteristicvaluechanged', onValue);
    characteristic.startNotifications().catch((err: unknown) => {
      window.clearTimeout(timer);
      reject(err);
    });
  });
}
