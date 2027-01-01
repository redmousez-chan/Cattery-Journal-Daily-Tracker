import { FirebaseAuthentication } from '@capacitor-firebase/authentication';
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  GOOGLE_WEB_CLIENT_ID,
  auth,
  clearCachedCloudDriveAccessToken,
  getCachedCloudDriveAccessToken,
  isCapacitorNativePlatform,
  setCachedCloudDriveAccessToken,
} from './firebaseCloudSync';
import { formatLocalDateKey } from '../data/dimensions';
import { getLogicalTodayKey } from '../utils/logicalDate';
import { suppressAutoLockTemporarily } from './appPinStorage';
import { formatLocalHHMM, pickEarlierOvernightBedtime } from './weatherAndHealth';
import type {
  AppLanguage,
  CalendarEventItem,
  ConnectedEmailAccount,
  EmailAccountRole,
  EmailSnippet,
} from '../types/journal';

export const GOOGLE_CALENDAR_READONLY_SCOPE = 'https://www.googleapis.com/auth/calendar.readonly';
export const GOOGLE_CALENDAR_EVENTS_SCOPE = 'https://www.googleapis.com/auth/calendar.events';
export const GOOGLE_DRIVE_FILE_SCOPE = 'https://www.googleapis.com/auth/drive.file';

export const WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/calendar.calendarlist.readonly',
  'https://www.googleapis.com/auth/gmail.readonly',
  GOOGLE_DRIVE_FILE_SCOPE,
  'https://www.googleapis.com/auth/fitness.activity.read',
  'https://www.googleapis.com/auth/fitness.sleep.read',
  'https://www.googleapis.com/auth/fitness.heart_rate.read',
  'https://www.googleapis.com/auth/fitness.blood_pressure.read',
];

export const DRIVE_BACKUP_FILENAME = 'cattery-journal-backup.json';

declare const __VERCEL_FIREBASE_ENV__:
  | {
      googleClientId?: string;
    }
  | undefined;

interface GisTokenResponse {
  access_token?: string;
  expires_in?: number;
  scope?: string;
  error?: string;
  error_description?: string;
}

interface GisTokenClient {
  requestAccessToken: (overrideConfig?: { prompt?: string; scope?: string }) => void;
}

interface GoogleIdentityGlobal {
  accounts?: {
    oauth2?: {
      initTokenClient: (config: {
        client_id: string;
        scope: string;
        callback: (response: GisTokenResponse) => void;
        error_callback?: (error: { type?: string; message?: string }) => void;
      }) => GisTokenClient;
    };
  };
}

function cleanClientId(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed || /^MY_[A-Z0-9_]+$/i.test(trimmed)) return '';
  return trimmed;
}

export function getGoogleOAuthClientId(): string {
  const rawMetaEnv = import.meta.env as Record<string, unknown>;
  return (
    cleanClientId(import.meta.env.VITE_GOOGLE_CLIENT_ID) ||
    cleanClientId(rawMetaEnv.NEXT_PUBLIC_GOOGLE_CLIENT_ID) ||
    cleanClientId(
      typeof __VERCEL_FIREBASE_ENV__ !== 'undefined'
        ? __VERCEL_FIREBASE_ENV__?.googleClientId
        : ''
    ) ||
    GOOGLE_WEB_CLIENT_ID
  );
}

export function isGoogleOAuthClientConfigured(): boolean {
  return Boolean(getGoogleOAuthClientId());
}

export function getMissingGoogleClientIdMessage(isEn: boolean): string {
  return isEn
    ? 'Google Calendar connection is not configured yet. You can use Cloud Backup sync above right away.'
    : 'การตั้งค่าระบบเชื่อมต่อ Google ยังไม่พร้อมใช้งานในขณะนี้ (สามารถใช้การซิงก์ผ่านระบบคลาวด์ด้านบนแทนได้ทันที)';
}

export const GOOGLE_CALENDAR_NATIVE_SCOPES = [
  GOOGLE_CALENDAR_READONLY_SCOPE,
  GOOGLE_CALENDAR_EVENTS_SCOPE,
];

export const GOOGLE_CALENDAR_ACCESS_TOKEN_KEY = 'cattery_gcal_token';
const LEGACY_CALENDAR_ACCESS_TOKEN_KEY = 'google_calendar_access_token';
const CALENDAR_TOKEN_STORAGE_KEY = 'cattery_google_calendar_token_v1';

const tokenCacheByEmail = new Map<string, string>();
let activeAccessToken: string | null = null;
let activeDriveAccessToken: string | null = null;
let activeDriveAccessExpiresAt = 0;
let activeCalendarGisToken: string | null = null;
let activeCalendarGisExpiresAt = 0;
let activeCalendarGisHasWriteScope = false;
let isSigningIn = false;
let gisScriptLoadPromise: Promise<void> | null = null;

export function readCachedCalendarToken(): {
  accessToken: string;
  expiresAt: number;
  hasWriteScope: boolean;
} | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(CALENDAR_TOKEN_STORAGE_KEY);
    if (!raw) {
      // Remove legacy bare tokens that lack real expiration metadata
      if (
        window.localStorage.getItem(GOOGLE_CALENDAR_ACCESS_TOKEN_KEY) !== null ||
        window.localStorage.getItem(LEGACY_CALENDAR_ACCESS_TOKEN_KEY) !== null
      ) {
        clearCachedCalendarToken();
      }
      return null;
    }
    const parsed = JSON.parse(raw) as {
      accessToken?: unknown;
      expiresAt?: unknown;
      hasWriteScope?: unknown;
    };
    const token = typeof parsed?.accessToken === 'string' ? parsed.accessToken.trim() : '';
    const expiresAt =
      typeof parsed?.expiresAt === 'number' && Number.isFinite(parsed.expiresAt)
        ? parsed.expiresAt
        : 0;
    if (!token || !expiresAt || Date.now() >= expiresAt) {
      clearCachedCalendarToken();
      return null;
    }
    return {
      accessToken: token,
      expiresAt,
      hasWriteScope: Boolean(parsed.hasWriteScope),
    };
  } catch {
    clearCachedCalendarToken();
    return null;
  }
}

export function saveCachedCalendarToken(
  accessToken: string,
  expiresAt: number,
  hasWriteScope: boolean
): void {
  const cleanToken = accessToken.trim();
  if (!cleanToken || !Number.isFinite(expiresAt) || expiresAt <= Date.now()) {
    clearCachedCalendarToken();
    return;
  }
  activeAccessToken = cleanToken;
  activeCalendarGisToken = cleanToken;
  activeCalendarGisExpiresAt = expiresAt;
  activeCalendarGisHasWriteScope = Boolean(hasWriteScope);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(GOOGLE_CALENDAR_ACCESS_TOKEN_KEY);
      window.localStorage.removeItem(LEGACY_CALENDAR_ACCESS_TOKEN_KEY);
      window.localStorage.setItem(
        CALENDAR_TOKEN_STORAGE_KEY,
        JSON.stringify({
          accessToken: cleanToken,
          expiresAt,
          hasWriteScope: Boolean(hasWriteScope),
        })
      );
    }
  } catch {
    // ignore storage quota errors
  }
}

export function clearCachedCalendarToken(): void {
  activeAccessToken = null;
  activeCalendarGisToken = null;
  activeCalendarGisExpiresAt = 0;
  activeCalendarGisHasWriteScope = false;
  tokenCacheByEmail.clear();
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(GOOGLE_CALENDAR_ACCESS_TOKEN_KEY);
      window.localStorage.removeItem(LEGACY_CALENDAR_ACCESS_TOKEN_KEY);
      window.localStorage.removeItem(CALENDAR_TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

function getCalendarSessionExpiredMessage(isEn: boolean): string {
  return isEn
    ? 'Your Google Calendar access has expired. Please reconnect your Google account.'
    : 'สิทธิ์การเข้าถึง Google Calendar หมดอายุแล้ว กรุณาเชื่อมต่อบัญชี Google ใหม่อีกครั้งค่ะ';
}

function loadGoogleIdentityServicesScript(language: AppLanguage = 'th'): Promise<void> {
  const isEn = language === 'en';
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Google sign-in requires a browser environment.'));
  }
  const win = window as unknown as { google?: GoogleIdentityGlobal };
  if (win.google?.accounts?.oauth2?.initTokenClient) {
    return Promise.resolve();
  }
  if (gisScriptLoadPromise) {
    return gisScriptLoadPromise;
  }

  gisScriptLoadPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]'
    );
    const finishCheck = () => {
      if (win.google?.accounts?.oauth2?.initTokenClient) {
        resolve();
      } else {
        console.error('[CatteryWorkspace] GIS script loaded without initTokenClient');
        gisScriptLoadPromise = null;
        reject(
          new Error(
            isEn
              ? 'Unable to load Google sign-in right now. Please try again.'
              : 'ไม่สามารถโหลดระบบเชื่อมต่อ Google ได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง'
          )
        );
      }
    };

    if (existing) {
      existing.addEventListener('load', finishCheck, { once: true });
      existing.addEventListener(
        'error',
        () => {
          console.error('[CatteryWorkspace] Existing GIS script failed to load');
          gisScriptLoadPromise = null;
          reject(
            new Error(
              isEn
                ? 'Could not connect to Google authentication. Please check your internet connection and try again.'
                : 'ไม่สามารถเชื่อมต่อระบบยืนยันตัวตนของ Google ได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่'
            )
          );
        },
        { once: true }
      );
      window.setTimeout(finishCheck, 1500);
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = finishCheck;
    script.onerror = () => {
      console.error('[CatteryWorkspace] Failed to load accounts.google.com/gsi/client');
      gisScriptLoadPromise = null;
      reject(
        new Error(
          isEn
            ? 'Unable to load Google account connection. Please check your internet connection and try again.'
            : 'ไม่สามารถโหลดระบบเชื่อมต่อบัญชี Google ได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่'
        )
      );
    };
    document.head.appendChild(script);
  });

  return gisScriptLoadPromise;
}

/**
 * Request an in-memory Google OAuth access token directly via @capacitor-firebase/authentication
 * on Native Android/iOS (Capacitor) with useCredentialManager: false (classic Google Play Services picker).
 */
async function requestNativeGoogleAccessToken(options: {
  scopes: string[];
  language?: AppLanguage;
}): Promise<{
  accessToken: string;
  email: string;
  displayName: string;
}> {
  const isEn = options.language === 'en';
  suppressAutoLockTemporarily(45_000);
  try {
    const cleanScopes = options.scopes.filter((s) => s.startsWith('https://'));
    const result = await FirebaseAuthentication.signInWithGoogle(
      cleanScopes.length > 0
        ? {
            useCredentialManager: false,
            scopes: cleanScopes,
          }
        : {
            useCredentialManager: false,
          }
    );

    const accessToken = result?.credential?.accessToken || '';

    if (!accessToken) {
      console.error('[CatteryWorkspace] Missing Google access token', {
        webClientId: GOOGLE_WEB_CLIENT_ID,
      });
      throw new Error(
        import.meta.env.DEV
          ? isEn
            ? `No access token received from Google — please allow Calendar/Gmail permissions and try again. [webClientId: ${GOOGLE_WEB_CLIENT_ID}]`
            : `ไม่ได้รับสิทธิ์การเข้าถึงจาก Google — กรุณากดอนุญาตสิทธิ์เข้าถึงปฏิทิน/อีเมลแล้วลองใหม่อีกครั้ง [webClientId: ${GOOGLE_WEB_CLIENT_ID}]`
          : isEn
          ? 'Google Calendar permission was not granted. Please allow access and try again.'
          : 'ไม่ได้รับสิทธิ์การเข้าถึงปฏิทินจาก Google กรุณากดอนุญาตสิทธิ์แล้วลองใหม่อีกครั้ง'
      );
    }

    let email = (result?.user?.email || auth?.currentUser?.email || '').trim();
    let displayName = (result?.user?.displayName || auth?.currentUser?.displayName || '').trim();

    if (!email) {
      try {
        const infoRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        if (infoRes.ok) {
          const info = await infoRes.json();
          if (typeof info?.email === 'string' && info.email.trim()) {
            email = info.email.trim();
          }
          if (!displayName && typeof info?.name === 'string' && info.name.trim()) {
            displayName = info.name.trim();
          }
        }
      } catch {
        // Best-effort profile lookup; Calendar API only requires the Bearer accessToken
      }
    }

    if (!email) email = 'unknown@gmail.com';
    if (!displayName) displayName = email.split('@')[0];

    return { accessToken, email, displayName };
  } catch (err: unknown) {
    const rawCode =
      err && typeof err === 'object' && 'code' in err
        ? String((err as { code?: unknown }).code)
        : '';
    const rawMsg = err instanceof Error ? err.message : String(err || '');

    console.error('[CatteryWorkspace] Native Google OAuth failed', {
      webClientId: GOOGLE_WEB_CLIENT_ID,
      scopes: options.scopes,
      code: rawCode,
      message: rawMsg,
      error: err,
    });

    if (
      rawCode === 'USER_CANCELLED' ||
      rawCode === 'SIGN_IN_CANCELLED' ||
      rawCode === '12501' ||
      rawCode === 'auth/popup-closed-by-user' ||
      /user_cancelled|sign_in_cancelled|cancelled by user|canceled by user|12501/i.test(rawMsg)
    ) {
      throw new Error(
        isEn
          ? 'Google Calendar / Gmail permission request was cancelled.'
          : 'ยกเลิกการขอสิทธิ์ Google Calendar / Gmail'
      );
    }

    const diagSuffix =
      import.meta.env.DEV && !rawMsg.includes(GOOGLE_WEB_CLIENT_ID)
        ? ` [webClientId: ${GOOGLE_WEB_CLIENT_ID}]`
        : '';
    throw new Error(
      import.meta.env.DEV
        ? `${
            rawMsg || (isEn ? 'Unable to connect Google account' : 'ไม่สามารถเชื่อมต่อบัญชี Google ได้')
          }${diagSuffix}`
        : isEn
        ? 'Unable to connect your Google account right now. Please check your internet connection and try again.'
        : 'ไม่สามารถเชื่อมต่อบัญชี Google ได้ในขณะนี้ กรุณาตรวจสอบการเชื่อมต่ออินเทอร์เน็ตแล้วลองใหม่อีกครั้ง'
    );
  } finally {
    suppressAutoLockTemporarily(3_000);
  }
}

/**
 * Request a Google Calendar OAuth access token.
 * - On Native Android/iOS (Capacitor): strictly uses @capacitor-firebase/authentication with
 *   useCredentialManager: false and Calendar scopes (never Google Identity Services).
 * - On Web browsers: uses Google Identity Services (GIS) popup.
 */
export async function requestGoogleCalendarTokenGIS(options?: {
  forcePrompt?: boolean;
  writeAccess?: boolean;
  language?: AppLanguage;
}): Promise<string> {
  const needsWrite = Boolean(options?.writeAccess);
  const language: AppLanguage = options?.language || 'th';
  const isEn = language === 'en';

  if (!activeCalendarGisToken) {
    const restored = readCachedCalendarToken();
    if (restored) {
      activeCalendarGisToken = restored.accessToken;
      activeCalendarGisExpiresAt = restored.expiresAt;
      activeCalendarGisHasWriteScope = restored.hasWriteScope;
    }
  }

  if (
    !options?.forcePrompt &&
    activeCalendarGisToken &&
    Date.now() < activeCalendarGisExpiresAt - 30_000 &&
    (!needsWrite || activeCalendarGisHasWriteScope)
  ) {
    return activeCalendarGisToken;
  }

  // Native Android / iOS (Capacitor): request Calendar scopes directly via @capacitor-firebase/authentication
  if (isCapacitorNativePlatform()) {
    if (options?.forcePrompt) {
      clearCachedCalendarToken();
    }
    const { accessToken, email } = await requestNativeGoogleAccessToken({
      scopes: GOOGLE_CALENDAR_NATIVE_SCOPES,
      language,
    });

    saveCachedCalendarToken(accessToken, Date.now() + 50 * 60 * 1000, true);
    if (email) {
      tokenCacheByEmail.set(email.toLowerCase(), accessToken);
    }
    return accessToken;
  }

  const clientId = getGoogleOAuthClientId();
  if (!clientId) {
    console.error('[CatteryWorkspace] Missing VITE_GOOGLE_CLIENT_ID configuration');
    throw new Error(
      isEn
        ? 'Google Calendar integration is not configured yet.'
        : 'ยังไม่ได้ตั้งค่าระบบเชื่อมต่อ Google สำหรับปฏิทิน'
    );
  }

  await loadGoogleIdentityServicesScript(language);

  const win = window as unknown as { google?: GoogleIdentityGlobal };
  const oauth2 = win.google?.accounts?.oauth2;
  if (!oauth2?.initTokenClient) {
    console.error('[CatteryWorkspace] Google Identity Services unavailable');
    throw new Error(
      isEn
        ? 'Google sign-in is not ready in this browser yet. Please try again.'
        : 'ระบบเชื่อมต่อบัญชี Google ยังไม่พร้อมใช้งานในเบราว์เซอร์นี้ กรุณาลองใหม่อีกครั้ง'
    );
  }

  const targetScope = needsWrite
    ? `${GOOGLE_CALENDAR_EVENTS_SCOPE} ${GOOGLE_CALENDAR_READONLY_SCOPE}`
    : GOOGLE_CALENDAR_READONLY_SCOPE;

  return await new Promise<string>((resolve, reject) => {
    let settled = false;
    suppressAutoLockTemporarily(45_000);
    const tokenClient = oauth2.initTokenClient({
      client_id: clientId,
      scope: targetScope,
      callback: (response) => {
        if (settled) return;
        settled = true;
        suppressAutoLockTemporarily(3_000);
        if (response.error || !response.access_token) {
          const detail = response.error_description || response.error || 'access_denied';
          reject(
            new Error(
              isEn
                ? `Could not obtain Google Calendar permission (${detail})`
                : `ไม่สามารถขอสิทธิ์ Google Calendar ได้ (${detail})`
            )
          );
          return;
        }
        const ttlSeconds = Number(response.expires_in) || 3500;
        const expiresAt = Date.now() + ttlSeconds * 1000;
        const grantedScopeStr = String(response.scope || targetScope);
        const hasWriteScope =
          grantedScopeStr.includes(GOOGLE_CALENDAR_EVENTS_SCOPE) ||
          grantedScopeStr.includes('https://www.googleapis.com/auth/calendar ') ||
          grantedScopeStr.endsWith('https://www.googleapis.com/auth/calendar');
        saveCachedCalendarToken(response.access_token, expiresAt, hasWriteScope);
        resolve(response.access_token);
      },
      error_callback: (err) => {
        if (settled) return;
        settled = true;
        suppressAutoLockTemporarily(3_000);
        if (err?.type === 'popup_closed') {
          reject(
            new Error(
              isEn
                ? 'Google Calendar permission window was closed.'
                : 'ยกเลิกหน้าต่างขอสิทธิ์ Google Calendar'
            )
          );
          return;
        }
        if (err?.type === 'popup_failed_to_open') {
          reject(
            new Error(
              isEn
                ? 'Your browser blocked the Google Calendar permission popup. Please allow popups and try again.'
                : 'เบราว์เซอร์บล็อกหน้าต่างขอสิทธิ์ Google Calendar กรุณาอนุญาตป๊อปอัปแล้วลองใหม่'
            )
          );
          return;
        }
        console.error('[CatteryWorkspace] GIS token client error', err);
        reject(
          new Error(
            import.meta.env.DEV && err?.message
              ? err.message
              : isEn
              ? 'Unable to connect your Google account right now. Please try again.'
              : 'ไม่สามารถเชื่อมต่อบัญชี Google ได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง'
          )
        );
      },
    });

    tokenClient.requestAccessToken({
      prompt: options?.forcePrompt || needsWrite ? 'consent' : '',
    });
  });
}

export function initGoogleWorkspaceAuth(
  onAuthChange?: (user: User | null, hasToken: boolean) => void
) {
  if (!auth) {
    onAuthChange?.(null, false);
    return () => {};
  }
  return onAuthStateChanged(auth, (user) => {
    if (!user) {
      // Never wipe persisted cattery_gcal_token on Firebase Auth state changes (e.g. skipNativeAuth: true)
      const persistedCal = readCachedCalendarToken();
      activeAccessToken = persistedCal?.accessToken ?? null;
      activeCalendarGisToken = persistedCal?.accessToken ?? null;
      activeCalendarGisExpiresAt = persistedCal?.expiresAt ?? 0;
      activeCalendarGisHasWriteScope = persistedCal?.hasWriteScope ?? false;
      tokenCacheByEmail.clear();
      onAuthChange?.(null, Boolean(persistedCal?.accessToken));
    } else if (!isSigningIn) {
      const email = user.email?.toLowerCase() ?? '';
      const memToken =
        tokenCacheByEmail.get(email) ??
        activeAccessToken ??
        readCachedCalendarToken()?.accessToken ??
        null;
      onAuthChange?.(user, Boolean(memToken));
    }
  });
}

export function getTokenForEmail(email?: string): string | null {
  if (email) {
    const t = tokenCacheByEmail.get(email.toLowerCase());
    if (t) return t;
  }
  if (activeAccessToken) return activeAccessToken;
  if (activeCalendarGisToken && Date.now() < activeCalendarGisExpiresAt - 30_000) {
    return activeCalendarGisToken;
  }
  const restored = readCachedCalendarToken();
  if (restored) {
    activeCalendarGisToken = restored.accessToken;
    activeCalendarGisExpiresAt = restored.expiresAt;
    activeCalendarGisHasWriteScope = restored.hasWriteScope;
    return restored.accessToken;
  }
  return null;
}

export function getAnyActiveWorkspaceToken(): string | null {
  if (activeAccessToken) return activeAccessToken;
  for (const val of tokenCacheByEmail.values()) {
    if (val) return val;
  }
  if (activeCalendarGisToken && Date.now() < activeCalendarGisExpiresAt - 30_000) {
    return activeCalendarGisToken;
  }
  const restored = readCachedCalendarToken();
  if (restored) {
    activeCalendarGisToken = restored.accessToken;
    activeCalendarGisExpiresAt = restored.expiresAt;
    activeCalendarGisHasWriteScope = restored.hasWriteScope;
    return restored.accessToken;
  }
  return null;
}

export function getActiveDriveToken(): string | null {
  if (activeDriveAccessToken && Date.now() < activeDriveAccessExpiresAt - 30_000) {
    return activeDriveAccessToken;
  }
  const fromCloudSignIn = getCachedCloudDriveAccessToken();
  if (fromCloudSignIn) {
    return fromCloudSignIn;
  }
  return null;
}

export function clearActiveDriveToken(): void {
  activeDriveAccessToken = null;
  activeDriveAccessExpiresAt = 0;
  clearCachedCloudDriveAccessToken();
}

export function isDriveAuthError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = 'code' in err ? String((err as { code?: unknown }).code || '') : '';
  if (code === 'DRIVE_AUTH_REQUIRED') return true;
  const msg = err instanceof Error ? err.message : String(err || '');
  return /401|403|insufficient|สิทธิ์ Google Drive|Google Drive permission|drive\.file|OAuth/i.test(msg);
}

export function getCurrentGoogleUserEmail(): string | null {
  return auth?.currentUser?.email || null;
}

export function clearMemoryTokens() {
  activeAccessToken = null;
  clearActiveDriveToken();
  clearCachedCalendarToken();
  tokenCacheByEmail.clear();
}

export async function signOutWorkspace() {
  clearMemoryTokens();
  if (isCapacitorNativePlatform()) {
    try {
      await FirebaseAuthentication.signOut();
    } catch {
      // ignore native sign-out error
    }
  }
  if (!auth) return;
  await signOut(auth);
}

export async function connectGoogleWorkspaceAccount(
  role: EmailAccountRole,
  nativeCustomScopes?: string[],
  language: AppLanguage = 'th'
): Promise<{
  email: string;
  displayName: string;
  accessToken: string;
  role: EmailAccountRole;
}> {
  const isEn = language === 'en';
  // 1. Native Android / iOS (Capacitor): request OAuth scopes via @capacitor-firebase/authentication
  // Never call Google Identity Services (initTokenClient) or signInWithPopup on native mobile
  if (isCapacitorNativePlatform()) {
    const nativeScopes =
      nativeCustomScopes && nativeCustomScopes.length > 0
        ? nativeCustomScopes
        : GOOGLE_CALENDAR_NATIVE_SCOPES;

    isSigningIn = true;
    try {
      const { accessToken, email, displayName } = await requestNativeGoogleAccessToken({
        scopes: nativeScopes,
        language,
      });

      const isCalendarScopes =
        nativeScopes.includes(GOOGLE_CALENDAR_READONLY_SCOPE) ||
        nativeScopes.includes(GOOGLE_CALENDAR_EVENTS_SCOPE);
      const isDriveScopes = nativeScopes.includes(GOOGLE_DRIVE_FILE_SCOPE);
      if (isDriveScopes) {
        activeDriveAccessToken = accessToken;
        activeDriveAccessExpiresAt = Date.now() + 50 * 60 * 1000;
        setCachedCloudDriveAccessToken(accessToken, 3000);
      }
      if (isCalendarScopes) {
        saveCachedCalendarToken(
          accessToken,
          Date.now() + 50 * 60 * 1000,
          nativeScopes.includes(GOOGLE_CALENDAR_EVENTS_SCOPE)
        );
      } else {
        activeAccessToken = accessToken;
      }
      tokenCacheByEmail.set(email.toLowerCase(), accessToken);

      return {
        email,
        displayName,
        accessToken,
        role,
      };
    } finally {
      isSigningIn = false;
    }
  }

  // 2. Web browsers: request ONLY the requested customScopes when provided (e.g. drive.file alone)
  // so Google's granular consent screen grants drive.file cleanly without bundling unrelated scopes.
  if (!auth) {
    throw new Error(
      isEn
        ? 'Google account connection is not configured in this environment.'
        : 'ระบบเชื่อมต่อบัญชี Google ยังไม่ได้ตั้งค่าในสภาพแวดล้อมนี้'
    );
  }
  const targetScopes =
    nativeCustomScopes && nativeCustomScopes.length > 0 ? nativeCustomScopes : WORKSPACE_SCOPES;
  const provider = new GoogleAuthProvider();
  for (const scope of targetScopes) {
    provider.addScope(scope);
  }
  provider.setCustomParameters({
    prompt: 'select_account consent',
    include_granted_scopes: 'true',
  });

  isSigningIn = true;
  suppressAutoLockTemporarily(45_000);
  try {
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error(
        isEn
          ? 'No access token was granted by Google.'
          : 'ไม่ได้รับสิทธิ์การเข้าถึง (Access Token) จาก Google'
      );
    }
    const email = result.user.email || 'unknown@gmail.com';
    const displayName = result.user.displayName || email.split('@')[0];

    activeAccessToken = credential.accessToken;
    if (targetScopes.includes(GOOGLE_DRIVE_FILE_SCOPE)) {
      activeDriveAccessToken = credential.accessToken;
      activeDriveAccessExpiresAt = Date.now() + 50 * 60 * 1000;
      setCachedCloudDriveAccessToken(credential.accessToken, 3000);
    }
    if (
      targetScopes.includes(GOOGLE_CALENDAR_READONLY_SCOPE) ||
      targetScopes.includes(GOOGLE_CALENDAR_EVENTS_SCOPE)
    ) {
      saveCachedCalendarToken(
        credential.accessToken,
        Date.now() + 50 * 60 * 1000,
        targetScopes.includes(GOOGLE_CALENDAR_EVENTS_SCOPE)
      );
    }
    tokenCacheByEmail.set(email.toLowerCase(), credential.accessToken);

    return {
      email,
      displayName,
      accessToken: credential.accessToken,
      role,
    };
  } finally {
    isSigningIn = false;
    suppressAutoLockTemporarily(3_000);
  }
}

export async function fetchGoogleCalendarEvents(
  accessToken: string,
  accountLabel: EmailAccountRole,
  timeMinIso: string,
  timeMaxIso: string,
  language: AppLanguage = 'th'
): Promise<CalendarEventItem[]> {
  const isEn = language === 'en';
  const effectiveToken =
    accessToken?.trim() || readCachedCalendarToken()?.accessToken || '';
  if (!effectiveToken) {
    console.error('[CatteryWorkspace] Missing cached Google Calendar access token');
    throw new Error(
      isEn
        ? 'Google Calendar access expired. Please reconnect your account.'
        : 'สิทธิ์การเข้าถึงปฏิทิน Google หมดอายุ กรุณาเชื่อมต่อบัญชีใหม่อีกครั้ง'
    );
  }

  // 1) Discover all selected calendars (primary + work/family/holiday calendars)
  let calendarIds: string[] = ['primary'];
  try {
    const listRes = await fetch(
      'https://www.googleapis.com/calendar/v3/users/me/calendarList?minAccessRole=reader',
      { headers: { Authorization: `Bearer ${effectiveToken}` } }
    );
    if (listRes.status === 401) {
      clearCachedCalendarToken();
      const authErr = new Error(getCalendarSessionExpiredMessage(isEn)) as Error & {
        status?: number;
      };
      authErr.status = 401;
      throw authErr;
    }
    if (listRes.ok) {
      const listData = await listRes.json();
      const cals = Array.isArray(listData.items) ? listData.items : [];
      const selectedIds = cals
        .filter((c: any) => c.id && c.selected !== false && !c.deleted)
        .map((c: any) => String(c.id));
      if (selectedIds.length > 0) {
        calendarIds = Array.from(new Set(['primary', ...selectedIds])).slice(0, 6);
      }
    }
  } catch (listErr: any) {
    if (listErr?.status === 401) {
      throw listErr;
    }
    // fallback safely to primary calendar
  }

  // 2) Fetch events from each calendar and deduplicate
  const seenIds = new Set<string>();
  const collected: CalendarEventItem[] = [];
  let primaryFailedStatus: number | null = null;
  let primaryFailedMessage = '';

  for (const calId of calendarIds) {
    const url = new URL(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calId)}/events`
    );
    url.searchParams.set('timeMin', timeMinIso);
    url.searchParams.set('timeMax', timeMaxIso);
    url.searchParams.set('singleEvents', 'true');
    url.searchParams.set('orderBy', 'startTime');
    url.searchParams.set('maxResults', '250');

    const res = await fetch(url.toString(), {
      headers: { Authorization: `Bearer ${effectiveToken}` },
    });

    if (!res.ok) {
      if (res.status === 401) {
        clearCachedCalendarToken();
        const authErr = new Error(getCalendarSessionExpiredMessage(isEn)) as Error & {
          status?: number;
        };
        authErr.status = 401;
        throw authErr;
      }
      if (calId === 'primary') {
        primaryFailedStatus = res.status;
        try {
          const errJson = await res.json();
          primaryFailedMessage =
            errJson?.error?.message || errJson?.error_description || res.statusText || '';
        } catch {
          primaryFailedMessage = res.statusText || '';
        }
      }
      continue;
    }

    const data = await res.json();
    const items = Array.isArray(data.items) ? data.items : [];

    for (const ev of items) {
      if (ev.status === 'cancelled') continue;
      const startRaw: string = ev.start?.dateTime || ev.start?.date || '';
      if (!startRaw) continue;
      const endRaw: string = ev.end?.dateTime || ev.end?.date || '';
      const isAllDay = !ev.start?.dateTime;

      // Convert RFC3339 dateTime to local timezone YYYY-MM-DD so events don't shift by UTC offset
      const datePart = isAllDay ? startRaw.slice(0, 10) : formatLocalDateKey(new Date(startRaw));

      const startTime = isAllDay
        ? isEn
          ? 'All day'
          : 'ทั้งวัน'
        : new Date(startRaw).toLocaleTimeString(isEn ? 'en-US' : 'th-TH', {
            hour: '2-digit',
            minute: '2-digit',
            hour12: false,
          });
      const endTime =
        !isAllDay && endRaw
          ? new Date(endRaw).toLocaleTimeString(isEn ? 'en-US' : 'th-TH', {
              hour: '2-digit',
              minute: '2-digit',
              hour12: false,
            })
          : undefined;

      const eventId = `gcal-${calId === 'primary' ? '' : `${calId.slice(0, 8)}-`}${ev.id}`;
      if (seenIds.has(eventId)) continue;
      seenIds.add(eventId);

      const candidateEvent: CalendarEventItem = {
        id: eventId,
        title: ev.summary || (isEn ? '(Untitled event)' : '(ไม่มีชื่อกิจกรรม)'),
        date: datePart,
        startTime,
        endTime,
        source: 'google',
        accountLabel,
        location: ev.location,
        description: ev.description,
        googleEventId: String(ev.id || ''),
        googleCalendarId: calId,
        eventType: typeof ev.eventType === 'string' ? ev.eventType : undefined,
      };
      if (isGoogleCalendarEventHidden(candidateEvent, readHiddenGoogleEventIds())) {
        continue;
      }

      collected.push(candidateEvent);
    }
  }

  if (collected.length === 0 && primaryFailedStatus !== null) {
    const detail = primaryFailedMessage
      ? `HTTP ${primaryFailedStatus}: ${primaryFailedMessage}`
      : `Google Calendar API error (HTTP ${primaryFailedStatus})`;
    const err = new Error(detail) as Error & { status?: number };
    err.status = primaryFailedStatus;
    throw err;
  }

  return collected;
}

export const HIDDEN_GOOGLE_EVENTS_STORAGE_KEY = 'cattery_hidden_google_event_ids_v1';

export function readHiddenGoogleEventIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(HIDDEN_GOOGLE_EVENTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return Array.from(
      new Set(
        parsed
          .filter((id): id is string => typeof id === 'string')
          .map((id) => id.trim())
          .filter(Boolean)
      )
    );
  } catch {
    return [];
  }
}

export function writeHiddenGoogleEventIds(ids: readonly string[]): void {
  if (typeof window === 'undefined') return;
  try {
    const normalized = Array.from(
      new Set(
        (ids || [])
          .filter((id): id is string => typeof id === 'string')
          .map((id) => id.trim())
          .filter(Boolean)
      )
    );
    if (normalized.length === 0) {
      window.localStorage.removeItem(HIDDEN_GOOGLE_EVENTS_STORAGE_KEY);
    } else {
      window.localStorage.setItem(
        HIDDEN_GOOGLE_EVENTS_STORAGE_KEY,
        JSON.stringify(normalized)
      );
    }
  } catch {
    // Ignore localStorage quota/private-mode failures
  }
}

export function isGoogleCalendarEventHidden(
  ev: Pick<CalendarEventItem, 'id' | 'googleEventId' | 'source'>,
  hiddenIds?: readonly string[]
): boolean {
  if (!ev || ev.source !== 'google') return false;
  const list = hiddenIds && hiddenIds.length > 0 ? hiddenIds : [];
  if (list.length === 0) return false;
  const hiddenSet = new Set(list);
  if (ev.id && hiddenSet.has(ev.id)) return true;
  const rawId = ev.googleEventId?.trim();
  if (rawId) {
    if (hiddenSet.has(rawId) || hiddenSet.has(`gcal-${rawId}`)) return true;
    for (const hiddenId of list) {
      if (hiddenId.endsWith(`-${rawId}`)) return true;
    }
  }
  return false;
}

export function isNonDeletableGoogleEvent(
  ev?: Pick<CalendarEventItem, 'source' | 'eventType' | 'googleCalendarId'> | null
): boolean {
  if (!ev || ev.source !== 'google') return false;
  if (ev.eventType === 'birthday') return true;
  const calId = (ev.googleCalendarId || '').toLowerCase();
  if (calId.includes('contacts@group.v.calendar.google.com')) return true;
  return false;
}

export async function createGoogleCalendarEvent(
  accessToken: string,
  payload: {
    title: string;
    date: string; // YYYY-MM-DD
    startTime: string; // HH:mm
    durationMinutes?: number;
    description?: string;
  },
  language: AppLanguage = 'th'
): Promise<CalendarEventItem> {
  const isEn = language === 'en';
  const [hh, mm] = payload.startTime.split(':').map(Number);
  const startDate = new Date(`${payload.date}T${String(hh || 9).padStart(2, '0')}:${String(mm || 0).padStart(2, '0')}:00`);
  const endDate = new Date(startDate.getTime() + (payload.durationMinutes || 60) * 60 * 1000);

  const res = await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      summary: payload.title,
      description:
        payload.description ||
        (isEn
          ? 'Created from Cattery Journal - Daily Trackers'
          : 'สร้างจากสมุดบันทึก Cattery Journal - Daily Trackers'),
      start: { dateTime: startDate.toISOString() },
      end: { dateTime: endDate.toISOString() },
    }),
  });

  if (res.status === 401) {
    clearCachedCalendarToken();
    const authErr = new Error(getCalendarSessionExpiredMessage(isEn)) as Error & {
      status?: number;
    };
    authErr.status = 401;
    throw authErr;
  }

  if (!res.ok) {
    throw new Error(
      isEn
        ? 'Could not add event to Google Calendar.'
        : 'ไม่สามารถเพิ่มกิจกรรมลง Google Calendar ได้'
    );
  }
  const ev = await res.json();
  return {
    id: `gcal-${ev.id}`,
    title: ev.summary || payload.title,
    date: payload.date,
    startTime: payload.startTime,
    endTime: endDate.toLocaleTimeString(isEn ? 'en-US' : 'th-TH', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }),
    source: 'google',
    description: payload.description,
    googleEventId: String(ev.id || ''),
    googleCalendarId: 'primary',
  };
}

/**
 * Ensure we have an in-memory Google OAuth token with calendar.events write permission.
 * Automatically upgrades from read-only GIS token or prompts Firebase Google Auth when needed.
 */
export async function ensureGoogleCalendarWriteToken(options?: {
  forceUpgrade?: boolean;
  language?: AppLanguage;
}): Promise<string> {
  const forceUpgrade = Boolean(options?.forceUpgrade);
  const language: AppLanguage = options?.language || 'th';

  if (!forceUpgrade) {
    if (
      activeCalendarGisToken &&
      activeCalendarGisHasWriteScope &&
      Date.now() < activeCalendarGisExpiresAt - 30_000
    ) {
      return activeCalendarGisToken;
    }
    const workspaceToken = getAnyActiveWorkspaceToken();
    if (workspaceToken) {
      return workspaceToken;
    }
  }

  if (isCapacitorNativePlatform() || isGoogleOAuthClientConfigured()) {
    return await requestGoogleCalendarTokenGIS({
      writeAccess: true,
      forcePrompt: true,
      language,
    });
  }

  const connected = await connectGoogleWorkspaceAccount('personal', undefined, language);
  return connected.accessToken;
}

function getNextIsoDateKey(dateKey: string): string {
  const d = new Date(`${dateKey}T12:00:00`);
  d.setDate(d.getDate() + 1);
  return formatLocalDateKey(d);
}

/**
 * Update an existing Google Calendar event via PATCH /calendar/v3/calendars/{calendarId}/events/{eventId}
 */
export async function updateGoogleCalendarEvent(
  accessToken: string,
  event: CalendarEventItem,
  updates: {
    title: string;
    date: string; // YYYY-MM-DD
    isAllDay?: boolean;
    startTime?: string; // HH:mm
    endTime?: string; // HH:mm
    description?: string;
    location?: string;
  },
  language: AppLanguage = 'th'
): Promise<CalendarEventItem> {
  const isEn = language === 'en';
  const calendarId = event.googleCalendarId || 'primary';
  let rawEventId = event.googleEventId?.trim() || '';
  if (!rawEventId) {
    if (event.id.startsWith('gcal-')) {
      rawEventId = event.id.slice('gcal-'.length);
    } else {
      rawEventId = event.id;
    }
  }
  if (!rawEventId) {
    throw new Error(
      isEn
        ? 'Original Google Calendar event ID not found. Please refresh your calendar and try again.'
        : 'ไม่พบรหัสกิจกรรมต้นทางของ Google Calendar กรุณารีเฟรชปฏิทินแล้วลองใหม่'
    );
  }

  const isAllDay = Boolean(updates.isAllDay);
  let startObj: { date?: string; dateTime?: string };
  let endObj: { date?: string; dateTime?: string };
  let formattedStartTime = isEn ? 'All day' : 'ทั้งวัน';
  let formattedEndTime: string | undefined = undefined;

  if (isAllDay) {
    startObj = { date: updates.date };
    endObj = { date: getNextIsoDateKey(updates.date) };
  } else {
    const startStr = /^\d{2}:\d{2}$/.test(updates.startTime || '')
      ? (updates.startTime as string)
      : '09:00';
    const [sh, sm] = startStr.split(':').map(Number);
    const startDate = new Date(
      `${updates.date}T${String(sh || 0).padStart(2, '0')}:${String(sm || 0).padStart(2, '0')}:00`
    );

    let endDate: Date;
    if (updates.endTime && /^\d{2}:\d{2}$/.test(updates.endTime)) {
      const [eh, em] = updates.endTime.split(':').map(Number);
      endDate = new Date(
        `${updates.date}T${String(eh || 0).padStart(2, '0')}:${String(em || 0).padStart(2, '0')}:00`
      );
      if (endDate.getTime() <= startDate.getTime()) {
        endDate = new Date(startDate.getTime() + 60 * 60 * 1000);
      }
    } else {
      endDate = new Date(startDate.getTime() + 60 * 60 * 1000);
    }

    startObj = { dateTime: startDate.toISOString() };
    endObj = { dateTime: endDate.toISOString() };
    formattedStartTime = startStr;
    formattedEndTime = endDate.toLocaleTimeString(isEn ? 'en-US' : 'th-TH', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
  }

  const body: Record<string, unknown> = {
    summary: updates.title.trim(),
    description: updates.description ?? '',
    start: startObj,
    end: endObj,
  };
  if (updates.location !== undefined) {
    body.location = updates.location;
  }

  const endpoint = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(
    calendarId
  )}/events/${encodeURIComponent(rawEventId)}`;

  const res = await fetch(endpoint, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (res.status === 401 || res.status === 403) {
    if (res.status === 401) {
      clearCachedCalendarToken();
    }
    const scopeErr = new Error(
      res.status === 401
        ? getCalendarSessionExpiredMessage(isEn)
        : 'INSUFFICIENT_CALENDAR_SCOPE'
    ) as Error & { status?: number };
    scopeErr.name = 'INSUFFICIENT_CALENDAR_SCOPE';
    scopeErr.status = res.status;
    throw scopeErr;
  }

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(
      isEn
        ? `Could not update event on Google Calendar (HTTP ${res.status})${errText ? '' : ''}`
        : `ไม่สามารถอัปเดตกิจกรรมบน Google Calendar ได้ (HTTP ${res.status})${errText ? '' : ''}`
    );
  }

  const ev = await res.json();
  return {
    ...event,
    title: ev.summary || updates.title.trim(),
    date: updates.date,
    startTime: formattedStartTime,
    endTime: formattedEndTime,
    description: ev.description ?? updates.description,
    location: ev.location ?? updates.location,
    googleEventId: String(ev.id || rawEventId),
    googleCalendarId: calendarId,
  };
}

/**
 * Delete an existing Google Calendar event via DELETE /calendar/v3/calendars/{calendarId}/events/{eventId}
 */
export async function deleteGoogleCalendarEvent(
  accessToken: string,
  event: CalendarEventItem,
  language: AppLanguage = 'th'
): Promise<void> {
  const isEn = language === 'en';
  const calendarId = event.googleCalendarId || 'primary';
  let rawEventId = event.googleEventId?.trim() || '';
  if (!rawEventId) {
    if (event.id.startsWith('gcal-')) {
      rawEventId = event.id.slice('gcal-'.length);
    } else {
      rawEventId = event.id;
    }
  }
  if (!rawEventId) {
    throw new Error(
      isEn
        ? 'Original Google Calendar event ID not found. Please refresh your calendar and try again.'
        : 'ไม่พบรหัสกิจกรรมต้นทางของ Google Calendar กรุณารีเฟรชปฏิทินแล้วลองใหม่'
    );
  }

  const endpoint = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(
    calendarId
  )}/events/${encodeURIComponent(rawEventId)}`;

  const res = await fetch(endpoint, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (res.status === 401 || res.status === 403) {
    if (res.status === 401) {
      clearCachedCalendarToken();
    }
    const scopeErr = new Error(
      res.status === 401
        ? getCalendarSessionExpiredMessage(isEn)
        : 'INSUFFICIENT_CALENDAR_SCOPE'
    ) as Error & { status?: number };
    scopeErr.name = 'INSUFFICIENT_CALENDAR_SCOPE';
    scopeErr.status = res.status;
    throw scopeErr;
  }

  // Google Calendar returns 204 No Content on success; 410 Gone means already deleted
  if (!res.ok && res.status !== 410) {
    const delErr = new Error(
      isEn
        ? `Could not delete event on Google Calendar (HTTP ${res.status})`
        : `ไม่สามารถลบนัดหมายบน Google Calendar ได้ (HTTP ${res.status})`
    ) as Error & { status?: number };
    delErr.status = res.status;
    throw delErr;
  }
}

export async function fetchGmailSummary(
  accessToken: string,
  email: string,
  displayName: string,
  role: EmailAccountRole,
  language: AppLanguage = 'th'
): Promise<ConnectedEmailAccount> {
  const isEn = language === 'en';
  const listRes = await fetch(
    'https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=6&q=in:inbox',
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!listRes.ok) {
    throw new Error(
      isEn
        ? 'Could not read your Gmail inbox. Please reconnect your account and try again.'
        : 'ไม่สามารถอ่านกล่องจดหมาย Gmail ได้ กรุณาเชื่อมต่อบัญชีใหม่อีกครั้ง'
    );
  }
  const listData = await listRes.json();
  const messageRefs: { id: string }[] = Array.isArray(listData.messages)
    ? listData.messages
    : [];

  const details = await Promise.all(
    messageRefs.slice(0, 5).map(async (ref) => {
      const msgRes = await fetch(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages/${ref.id}?format=metadata&metadataHeaders=Subject&metadataHeaders=From&metadataHeaders=Date`,
        {
          headers: { Authorization: `Bearer ${accessToken}` },
        }
      );
      if (!msgRes.ok) return null;
      const msg = await msgRes.json();
      const headers: { name: string; value: string }[] = msg.payload?.headers || [];
      const getHeader = (name: string) =>
        headers.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value || '';

      const unread = Array.isArray(msg.labelIds) && msg.labelIds.includes('UNREAD');
      return {
        id: msg.id,
        subject: getHeader('Subject') || (isEn ? '(No subject)' : '(ไม่มีหัวข้อ)'),
        from:
          getHeader('From').replace(/<.*?>/g, '').trim() ||
          (isEn ? 'Unknown sender' : 'ไม่ระบุผู้ส่ง'),
        snippet: msg.snippet || '',
        date: getHeader('Date')
          ? new Date(getHeader('Date')).toLocaleDateString(isEn ? 'en-US' : 'th-TH', {
              day: 'numeric',
              month: 'short',
            })
          : '',
        unread,
      } satisfies EmailSnippet;
    })
  );

  const validMessages = details.filter((m): m is EmailSnippet => m !== null);
  const unreadCount = validMessages.filter((m) => m.unread).length;

  return {
    id: `${role}-${email.toLowerCase()}`,
    email,
    displayName,
    role,
    lastSyncedAt: new Date().toLocaleTimeString(isEn ? 'en-US' : 'th-TH', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }),
    unreadCount,
    messages: validMessages,
  };
}

// ============================================================================
// Google Drive Cloud Backup & Restore (drive.file scope — app-created files only)
// ============================================================================

export interface DriveBackupFileMeta {
  id: string;
  name: string;
  modifiedTime?: string;
  size?: string;
}

function createDriveAuthError(message: string): Error & { code: string } {
  const err = new Error(message) as Error & { code: string };
  err.code = 'DRIVE_AUTH_REQUIRED';
  return err;
}

function parseGoogleDriveErrorBody(rawDetail: string): {
  reason: string;
  message: string;
  isApiDisabled: boolean;
} {
  try {
    const parsed = JSON.parse(rawDetail) as {
      error?: {
        message?: string;
        errors?: { reason?: string; message?: string }[];
      };
    };
    const reason = String(parsed?.error?.errors?.[0]?.reason || '').trim();
    const message = String(parsed?.error?.message || '').trim();
    const lower = `${reason} ${message}`.toLowerCase();
    const isApiDisabled =
      reason === 'accessNotConfigured' ||
      lower.includes('has not been used in project') ||
      lower.includes('it is disabled');
    return { reason, message, isApiDisabled };
  } catch {
    return { reason: '', message: rawDetail.slice(0, 160), isApiDisabled: false };
  }
}

export async function findDriveBackupFile(
  accessToken: string,
  preferredFileId?: string,
  language: AppLanguage = 'th'
): Promise<DriveBackupFileMeta | null> {
  const isEn = language === 'en';
  if (preferredFileId) {
    try {
      const checkRes = await fetch(
        `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(preferredFileId)}?fields=id,name,modifiedTime,size,trashed`,
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      if (checkRes.ok) {
        const meta = await checkRes.json();
        if (meta && meta.id && !meta.trashed) {
          return {
            id: meta.id,
            name: meta.name || DRIVE_BACKUP_FILENAME,
            modifiedTime: meta.modifiedTime,
            size: meta.size,
          };
        }
      } else if (checkRes.status === 401 || checkRes.status === 403) {
        const detail = await checkRes.text().catch(() => '');
        const parsed = parseGoogleDriveErrorBody(detail);
        console.warn('[CatteryDrive] preferredFileId check auth error:', checkRes.status, parsed);
        if (parsed.isApiDisabled) {
          throw new Error(
            isEn
              ? `Google Drive API is not enabled in Google Cloud Console [${parsed.reason || 'accessNotConfigured'}]: ${parsed.message}`
              : `Google Drive API ยังไม่ได้เปิดใช้งานใน Google Cloud Console [${parsed.reason || 'accessNotConfigured'}]: ${parsed.message}`
          );
        }
        clearActiveDriveToken();
        const reasonTag = parsed.reason || parsed.message ? ` (${parsed.reason || parsed.message})` : '';
        throw createDriveAuthError(
          isEn
            ? `Google Drive permission (drive.file) is missing or expired${reasonTag} — please reconnect Google Drive and allow app file access.`
            : `ยังไม่ได้รับสิทธิ์ Google Drive (drive.file) หรือสิทธิ์หมดอายุ${reasonTag} — กรุณาเชื่อมต่อ Google Drive และกดติ๊กอนุญาตสิทธิ์เข้าถึงไฟล์ของแอปใหม่อีกครั้งค่ะ`
        );
      }
    } catch (err) {
      if (isDriveAuthError(err)) throw err;
      if (err instanceof Error && err.message.includes('Google Drive API')) throw err;
      // fall through to query by name
    }
  }

  const runSearch = async (rawQuery: string): Promise<DriveBackupFileMeta[]> => {
    const q = encodeURIComponent(rawQuery);
    const res = await fetch(
      `https://www.googleapis.com/drive/v3/files?spaces=drive&q=${q}&orderBy=modifiedTime desc&pageSize=10&fields=files(id,name,modifiedTime,size)`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      const parsed = parseGoogleDriveErrorBody(detail);
      console.error('[CatteryDrive] Search failed', { status: res.status, rawQuery, parsed, detail });
      if (res.status === 401 || res.status === 403) {
        if (parsed.isApiDisabled) {
          throw new Error(
            isEn
              ? `Google Drive API is not enabled in Google Cloud Console [${parsed.reason || 'accessNotConfigured'}]: ${parsed.message}`
              : `Google Drive API ยังไม่ได้เปิดใช้งานใน Google Cloud Console [${parsed.reason || 'accessNotConfigured'}]: ${parsed.message}`
          );
        }
        clearActiveDriveToken();
        const reasonTag = parsed.reason || parsed.message ? ` (${parsed.reason || parsed.message})` : '';
        throw createDriveAuthError(
          isEn
            ? `Google Drive permission (drive.file) not granted${reasonTag} — please sign in with Google again and allow Google Drive file access.`
            : `ยังไม่ได้รับสิทธิ์ Google Drive (drive.file)${reasonTag} — กรุณากดลงชื่อเข้าใช้ Google ใหม่และติ๊กอนุญาตสิทธิ์เข้าถึงไฟล์ Google Drive ของแอปค่ะ`
        );
      }
      throw new Error(
        isEn
          ? `Could not check backup file on Google Drive (HTTP ${res.status}${parsed.message ? `: ${parsed.message}` : ''})`
          : `ไม่สามารถตรวจสอบไฟล์สำรองบน Google Drive ได้ (HTTP ${res.status}${parsed.message ? `: ${parsed.message}` : ''})`
      );
    }
    const data = await res.json();
    return Array.isArray(data.files) ? (data.files as DriveBackupFileMeta[]) : [];
  };

  // 1) Exact match with DRIVE_BACKUP_FILENAME ('cattery-journal-backup.json')
  const exactFiles = await runSearch(`name='${DRIVE_BACKUP_FILENAME}' and trashed=false`);
  if (exactFiles.length > 0) {
    return exactFiles[0];
  }

  // 2) Fallback: match any cattery-journal-backup*.json created by the app
  const fallbackFiles = await runSearch(
    `name contains 'cattery-journal-backup' and trashed=false`
  );
  const jsonMatch = fallbackFiles.find((f) => f.name?.toLowerCase().endsWith('.json'));
  return jsonMatch || fallbackFiles[0] || null;
}

export async function uploadBackupToGoogleDrive(
  accessToken: string,
  jsonContent: string,
  existingFileId?: string,
  language: AppLanguage = 'th'
): Promise<DriveBackupFileMeta> {
  const isEn = language === 'en';
  const boundary = `cattery_backup_${Date.now()}`;
  const metadata = existingFileId
    ? { name: DRIVE_BACKUP_FILENAME, mimeType: 'application/json' }
    : {
        name: DRIVE_BACKUP_FILENAME,
        mimeType: 'application/json',
        description: 'Cattery Journal - Daily Trackers encrypted/full local backup',
      };

  const multipartBody = [
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    JSON.stringify(metadata),
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    jsonContent,
    `--${boundary}--`,
  ].join('\r\n');

  const url = existingFileId
    ? `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(
        existingFileId
      )}?uploadType=multipart&fields=id,name,modifiedTime,size`
    : 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,modifiedTime,size';

  const res = await fetch(url, {
    method: existingFileId ? 'PATCH' : 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    body: multipartBody,
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    const parsed = parseGoogleDriveErrorBody(detail);
    console.error('[CatteryDrive] Upload failed', { status: res.status, parsed, detail });
    if (res.status === 401 || res.status === 403) {
      if (parsed.isApiDisabled) {
        throw new Error(
          isEn
            ? `Google Drive API is not enabled in Google Cloud Console [${parsed.reason || 'accessNotConfigured'}]: ${parsed.message}`
            : `Google Drive API ยังไม่ได้เปิดใช้งานใน Google Cloud Console [${parsed.reason || 'accessNotConfigured'}]: ${parsed.message}`
        );
      }
      clearActiveDriveToken();
      const reasonTag = parsed.reason || parsed.message ? ` (${parsed.reason || parsed.message})` : '';
      throw createDriveAuthError(
        isEn
          ? `Google Drive permission (drive.file) expired or not granted${reasonTag} — please sign in with Google again and allow Google Drive access.`
          : `สิทธิ์ Google Drive (drive.file) หมดอายุหรือยังไม่ได้รับอนุญาต${reasonTag} — กรุณากดลงชื่อเข้าใช้ Google ใหม่อีกครั้งและติ๊กอนุญาต Google Drive ค่ะ`
      );
    }
    throw new Error(
      isEn
        ? `Failed to upload backup to Google Drive (HTTP ${res.status}${parsed.message ? `: ${parsed.message}` : ''})`
        : `อัปโหลดไฟล์สำรองไปยัง Google Drive ไม่สำเร็จ (HTTP ${res.status}${parsed.message ? `: ${parsed.message}` : ''})`
    );
  }

  const file = await res.json();
  return {
    id: file.id,
    name: file.name || DRIVE_BACKUP_FILENAME,
    modifiedTime: file.modifiedTime || new Date().toISOString(),
    size: file.size,
  };
}

export async function downloadBackupFromGoogleDrive(
  accessToken: string,
  fileId: string,
  language: AppLanguage = 'th'
): Promise<string> {
  const isEn = language === 'en';
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    const parsed = parseGoogleDriveErrorBody(detail);
    console.error('[CatteryDrive] Download failed', { status: res.status, fileId, parsed, detail });
    if (res.status === 401 || res.status === 403) {
      if (parsed.isApiDisabled) {
        throw new Error(
          isEn
            ? `Google Drive API is not enabled in Google Cloud Console [${parsed.reason || 'accessNotConfigured'}]: ${parsed.message}`
            : `Google Drive API ยังไม่ได้เปิดใช้งานใน Google Cloud Console [${parsed.reason || 'accessNotConfigured'}]: ${parsed.message}`
        );
      }
      clearActiveDriveToken();
      const reasonTag = parsed.reason || parsed.message ? ` (${parsed.reason || parsed.message})` : '';
      throw createDriveAuthError(
        isEn
          ? `Google Drive permission expired or not granted${reasonTag} — please sign in with Google again before restoring data.`
          : `สิทธิ์ Google Drive หมดอายุหรือยังไม่ได้รับอนุญาต${reasonTag} — กรุณากดลงชื่อเข้าใช้ Google ใหม่ก่อนกู้คืนข้อมูลค่ะ`
      );
    }
    throw new Error(
      isEn
        ? `Could not download backup file from Google Drive (HTTP ${res.status}${parsed.message ? `: ${parsed.message}` : ''})`
        : `ไม่สามารถดาวน์โหลดไฟล์สำรองจาก Google Drive ได้ (HTTP ${res.status}${parsed.message ? `: ${parsed.message}` : ''})`
    );
  }
  return await res.text();
}

// Universal .ics Calendar Export & Import helpers
export function exportEventsToIcs(events: CalendarEventItem[]): string {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Cattery Journal//Daily Trackers//TH',
  ];
  for (const ev of events) {
    const cleanDate = ev.date.replace(/-/g, '');
    const startPart =
      ev.startTime === 'ทั้งวัน' || ev.startTime === 'All day'
        ? `DTSTART;VALUE=DATE:${cleanDate}`
        : `DTSTART:${cleanDate}T${ev.startTime.replace(':', '')}00`;
    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${ev.id}@catteryjournal.local`);
    lines.push(startPart);
    lines.push(`SUMMARY:${ev.title.replace(/\n/g, ' ')}`);
    if (ev.description) {
      lines.push(`DESCRIPTION:${ev.description.replace(/\n/g, ' ')}`);
    }
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

export function parseIcsEvents(
  icsText: string,
  language: AppLanguage = 'th'
): CalendarEventItem[] {
  const isEn = language === 'en';
  const blocks = icsText.split('BEGIN:VEVENT').slice(1);
  const parsed: CalendarEventItem[] = [];
  blocks.forEach((block, idx) => {
    const summaryMatch = block.match(/SUMMARY[^:]*:([^\r\n]+)/);
    const dtStartMatch = block.match(/DTSTART[^:]*:(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2}))?/);
    if (summaryMatch && dtStartMatch) {
      const [, y, m, d, hh, mm] = dtStartMatch;
      parsed.push({
        id: `ics-${Date.now()}-${idx}`,
        title: summaryMatch[1].trim(),
        date: `${y}-${m}-${d}`,
        startTime: hh && mm ? `${hh}:${mm}` : isEn ? 'All day' : 'ทั้งวัน',
        source: 'ics',
      });
    }
  });
  return parsed;
}

export interface GoogleFitDailySummary {
  dateKey: string;
  steps?: number;
  calories?: number;
  sleepMinutes?: number;
  sleepHours?: number;
  sleepBedtime?: string;
  sleepStartIso?: string;
  sleepQuality?: 'ดีมาก' | 'ดี' | 'ปานกลาง' | 'พักผ่อนน้อย';
  heartRateBpm?: number;
  bloodPressure?: string;
  syncedAt: string;
}

/**
 * Connect / re-authenticate Google account with Google Fit + Workspace scopes
 * via client-side Firebase Auth popup (access token stored in memory only).
 */
export async function connectGoogleFitAccount(
  language: AppLanguage = 'th'
): Promise<{
  email: string;
  displayName: string;
  accessToken: string;
}> {
  const connected = await connectGoogleWorkspaceAccount(
    'personal',
    [
      'https://www.googleapis.com/auth/fitness.activity.read',
      'https://www.googleapis.com/auth/fitness.sleep.read',
      'https://www.googleapis.com/auth/fitness.heart_rate.read',
      'https://www.googleapis.com/auth/fitness.blood_pressure.read',
    ],
    language
  );
  return {
    email: connected.email,
    displayName: connected.displayName,
    accessToken: connected.accessToken,
  };
}

/**
 * Fetch today's steps, calories burned, heart rate, blood pressure, and last night's sleep
 * directly from the Google Fit REST API.
 */
export async function fetchGoogleFitDailySummary(
  accessToken: string,
  dateKey: string = getLogicalTodayKey()
): Promise<GoogleFitDailySummary> {
  const [y, m, d] = dateKey.split('-').map(Number);
  const startOfDay = new Date(y, (m || 1) - 1, d || 1, 0, 0, 0, 0);
  const endOfDay = new Date(y, (m || 1) - 1, d || 1, 23, 59, 59, 999);
  const startTimeMillis = startOfDay.getTime();
  const endTimeMillis = Math.min(Date.now(), endOfDay.getTime());

  const headers = {
    Authorization: `Bearer ${accessToken}`,
    'Content-Type': 'application/json',
  };

  let steps: number | undefined;
  let calories: number | undefined;
  let heartRateBpm: number | undefined;
  let bloodPressure: string | undefined;
  let sleepMinutes: number | undefined;
  let sleepHours: number | undefined;
  let sleepBedtime: string | undefined;
  let sleepStartIso: string | undefined;

  // 1) Aggregate steps & calories (core metrics)
  const coreRes = await fetch('https://www.googleapis.com/fitness/v1/users/me/dataset:aggregate', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      aggregateBy: [
        { dataTypeName: 'com.google.step_count.delta' },
        { dataTypeName: 'com.google.calories.expended' },
      ],
      bucketByTime: { durationMillis: Math.max(60000, endTimeMillis - startTimeMillis + 1000) },
      startTimeMillis,
      endTimeMillis: Math.max(startTimeMillis + 60000, endTimeMillis),
    }),
  });

  if (coreRes.status === 401 || coreRes.status === 403) {
    throw new Error('GOOGLE_FIT_AUTH_REQUIRED');
  }

  if (coreRes.ok) {
    const data = await coreRes.json();
    let totalSteps = 0;
    let totalCalories = 0;
    let hasSteps = false;
    let hasCalories = false;

    for (const bucket of data.bucket || []) {
      for (const dataset of bucket.dataset || []) {
        const dsId = String(dataset.dataSourceId || '');
        for (const point of dataset.point || []) {
          const val = point.value?.[0];
          if (!val) continue;
          if (dsId.includes('step_count')) {
            const n = Number(val.intVal ?? val.fpVal ?? 0);
            if (!Number.isNaN(n)) {
              totalSteps += n;
              hasSteps = true;
            }
          } else if (dsId.includes('calories')) {
            const n = Number(val.fpVal ?? val.intVal ?? 0);
            if (!Number.isNaN(n)) {
              totalCalories += n;
              hasCalories = true;
            }
          }
        }
      }
    }

    if (hasSteps) steps = Math.round(totalSteps);
    if (hasCalories) calories = Math.round(totalCalories);
  }

  // 2) Optional heart rate & blood pressure (best-effort; some accounts have no HR/BP data source)
  try {
    const vitalsRes = await fetch(
      'https://www.googleapis.com/fitness/v1/users/me/dataset:aggregate',
      {
        method: 'POST',
        headers,
        body: JSON.stringify({
          aggregateBy: [
            { dataTypeName: 'com.google.heart_rate.bpm' },
            { dataTypeName: 'com.google.blood_pressure' },
          ],
          bucketByTime: {
            durationMillis: Math.max(60000, endTimeMillis - startTimeMillis + 1000),
          },
          startTimeMillis,
          endTimeMillis: Math.max(startTimeMillis + 60000, endTimeMillis),
        }),
      }
    );
    if (vitalsRes.ok) {
      const vData = await vitalsRes.json();
      for (const bucket of vData.bucket || []) {
        for (const dataset of bucket.dataset || []) {
          const dsId = String(dataset.dataSourceId || '');
          const points = Array.isArray(dataset.point) ? dataset.point : [];
          const latest = points[points.length - 1];
          if (!latest?.value) continue;
          if (dsId.includes('heart_rate')) {
            const bpm = Number(latest.value?.[0]?.fpVal ?? latest.value?.[0]?.intVal);
            if (bpm > 30 && bpm < 230) heartRateBpm = Math.round(bpm);
          } else if (dsId.includes('blood_pressure')) {
            const sys = Number(latest.value?.[0]?.fpVal ?? latest.value?.[0]?.intVal);
            const dia = Number(latest.value?.[1]?.fpVal ?? latest.value?.[1]?.intVal);
            if (sys > 50 && dia > 30) {
              bloodPressure = `${Math.round(sys)}/${Math.round(dia)}`;
            }
          }
        }
      }
    }
  } catch {
    // Heart rate / BP optional
  }

  // 3) Sleep sessions from the past 28 hours (activityType=72 is Sleep in Google Fit)
  try {
    const sleepWindowStart = new Date(startOfDay.getTime() - 12 * 3600000).toISOString();
    const sleepWindowEnd = new Date(Math.max(Date.now(), endOfDay.getTime())).toISOString();
    const sleepUrl = new URL('https://www.googleapis.com/fitness/v1/users/me/sessions');
    sleepUrl.searchParams.set('startTime', sleepWindowStart);
    sleepUrl.searchParams.set('endTime', sleepWindowEnd);
    sleepUrl.searchParams.set('activityType', '72');

    const sleepRes = await fetch(sleepUrl.toString(), {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (sleepRes.ok) {
      const sData = await sleepRes.json();
      const sessions = Array.isArray(sData.session) ? sData.session : [];
      let totalSleepMs = 0;
      let earliestSleepStartMs: number | undefined;
      for (const s of sessions) {
        const sStart = Number(s.startTimeMillis);
        const sEnd = Number(s.endTimeMillis);
        if (!Number.isNaN(sStart) && !Number.isNaN(sEnd) && sEnd > sStart) {
          totalSleepMs += sEnd - sStart;
          earliestSleepStartMs = pickEarlierOvernightBedtime(earliestSleepStartMs, sStart);
        }
      }
      if (totalSleepMs > 15 * 60000) {
        sleepMinutes = Math.min(1440, Math.round(totalSleepMs / 60000));
        sleepHours = sleepMinutes / 60;
        if (earliestSleepStartMs !== undefined) {
          sleepBedtime = formatLocalHHMM(earliestSleepStartMs);
          sleepStartIso = new Date(earliestSleepStartMs).toISOString();
        }
      }
    }
  } catch {
    // Sleep optional
  }

  const sleepQuality: GoogleFitDailySummary['sleepQuality'] =
    sleepHours !== undefined
      ? sleepHours >= 7.5
        ? 'ดีมาก'
        : sleepHours >= 6.5
        ? 'ดี'
        : sleepHours >= 6
        ? 'ปานกลาง'
        : 'พักผ่อนน้อย'
      : undefined;

  return {
    dateKey,
    steps,
    calories,
    sleepMinutes,
    sleepHours,
    ...(sleepBedtime ? { sleepBedtime } : {}),
    ...(sleepStartIso ? { sleepStartIso } : {}),
    sleepQuality,
    heartRateBpm,
    bloodPressure,
    syncedAt: new Date().toISOString(),
  };
}

