import { Capacitor } from '@capacitor/core';
import { SocialLogin } from '@capgo/capacitor-social-login';
import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithCredential,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  onSnapshot,
  serverTimestamp,
  setDoc,
  type Firestore,
  type FirestoreSettings,
  type Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { AppState } from '../types/journal';
import {
  isValidFourDigitPin,
  readStoredAppPin,
  writeStoredAppPin,
} from './appPinStorage';

export function isCapacitorNativePlatform(): boolean {
  try {
    return Boolean(Capacitor.isNativePlatform());
  } catch {
    return false;
  }
}

declare const __VERCEL_FIREBASE_ENV__:
  | {
      apiKey?: string;
      authDomain?: string;
      projectId?: string;
      storageBucket?: string;
      messagingSenderId?: string;
      appId?: string;
      databaseId?: string;
      googleClientId?: string;
    }
  | undefined;

function cleanEnvValue(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed || /^MY_[A-Z0-9_]+$/i.test(trimmed)) return '';
  return trimmed;
}

function resolveEnvField(
  viteVal: unknown,
  nextPublicVal: unknown,
  buildFallbackKey:
    | 'apiKey'
    | 'authDomain'
    | 'projectId'
    | 'storageBucket'
    | 'messagingSenderId'
    | 'appId'
    | 'databaseId'
): string {
  const fromVite = cleanEnvValue(viteVal);
  if (fromVite) return fromVite;
  const fromNextPublic = cleanEnvValue(nextPublicVal);
  if (fromNextPublic) return fromNextPublic;
  const fromBuildDefine =
    typeof __VERCEL_FIREBASE_ENV__ !== 'undefined'
      ? cleanEnvValue(__VERCEL_FIREBASE_ENV__?.[buildFallbackKey])
      : '';
  return fromBuildDefine;
}

const rawMetaEnv = import.meta.env as Record<string, unknown>;
const envApiKey = resolveEnvField(
  import.meta.env.VITE_FIREBASE_API_KEY,
  rawMetaEnv.NEXT_PUBLIC_FIREBASE_API_KEY,
  'apiKey'
);
const envAuthDomain = resolveEnvField(
  import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  rawMetaEnv.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  'authDomain'
);
const envProjectId = resolveEnvField(
  import.meta.env.VITE_FIREBASE_PROJECT_ID,
  rawMetaEnv.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  'projectId'
);
const envStorageBucket = resolveEnvField(
  import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  rawMetaEnv.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  'storageBucket'
);
const envMessagingSenderId = resolveEnvField(
  import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  rawMetaEnv.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  'messagingSenderId'
);
const envAppId = resolveEnvField(
  import.meta.env.VITE_FIREBASE_APP_ID,
  rawMetaEnv.NEXT_PUBLIC_FIREBASE_APP_ID,
  'appId'
);
const envDatabaseId = resolveEnvField(
  import.meta.env.VITE_FIREBASE_DATABASE_ID,
  rawMetaEnv.NEXT_PUBLIC_FIREBASE_DATABASE_ID,
  'databaseId'
);

const DEFAULT_NATIVE_GOOGLE_WEB_CLIENT_ID =
  '724429145507-sh1r8n39i282g6huc6egro56bntuls76.apps.googleusercontent.com';

const nativeGoogleWebClientId =
  cleanEnvValue(import.meta.env.VITE_GOOGLE_CLIENT_ID) ||
  cleanEnvValue(rawMetaEnv.NEXT_PUBLIC_GOOGLE_CLIENT_ID) ||
  (typeof __VERCEL_FIREBASE_ENV__ !== 'undefined'
    ? cleanEnvValue(__VERCEL_FIREBASE_ENV__?.googleClientId)
    : '') ||
  DEFAULT_NATIVE_GOOGLE_WEB_CLIENT_ID;

let nativeSocialLoginInitPromise: Promise<void> | null = null;

export async function ensureNativeSocialLoginInitialized(): Promise<void> {
  if (!isCapacitorNativePlatform()) return;
  if (!nativeSocialLoginInitPromise) {
    nativeSocialLoginInitPromise = SocialLogin.initialize({
      google: {
        webClientId: nativeGoogleWebClientId,
      },
    }).catch((err) => {
      nativeSocialLoginInitPromise = null;
      throw err;
    });
  }
  return nativeSocialLoginInitPromise;
}

if (isCapacitorNativePlatform()) {
  void ensureNativeSocialLoginInitialized().catch(() => {
    // Retry lazily when the user taps "Continue with Google"
  });
}

const hasProvisionedConfig = Boolean(
  firebaseConfig && firebaseConfig.apiKey && firebaseConfig.projectId
);
const hasCustomEnvFirebase = Boolean(envApiKey && envProjectId);

const resolvedFirebaseConfig = hasCustomEnvFirebase
  ? {
      apiKey: envApiKey,
      authDomain: envAuthDomain || `${envProjectId}.firebaseapp.com`,
      projectId: envProjectId,
      storageBucket: envStorageBucket || `${envProjectId}.firebasestorage.app`,
      messagingSenderId: envMessagingSenderId,
      appId: envAppId,
    }
  : firebaseConfig;

// Preserve provisioned firestoreDatabaseId only when using the same project or when no custom env is provided
const resolvedDatabaseId = hasCustomEnvFirebase
  ? envDatabaseId ||
    (hasProvisionedConfig && envProjectId === firebaseConfig.projectId
      ? firebaseConfig.firestoreDatabaseId || undefined
      : undefined)
  : firebaseConfig?.firestoreDatabaseId || undefined;

function createFirebaseClients(
  config: {
    apiKey: string;
    authDomain?: string;
    projectId: string;
    storageBucket?: string;
    messagingSenderId?: string;
    appId?: string;
  },
  databaseId?: string,
  appName?: string
): { app: FirebaseApp; auth: Auth; db: Firestore } | null {
  try {
    const targetName = appName || '[DEFAULT]';
    const existing = getApps().find((a) => a.name === targetName);
    let app: FirebaseApp;
    if (existing && existing.options?.projectId === config.projectId) {
      app = existing;
    } else if (existing) {
      // Another app with a different projectId already claimed [DEFAULT]; isolate under a project-specific name
      const isolatedName = `cattery-${config.projectId}`;
      const existingIsolated = getApps().find((a) => a.name === isolatedName);
      app = existingIsolated || initializeApp(config, isolatedName);
    } else {
      app = appName ? initializeApp(config, appName) : initializeApp(config);
    }
    const authClient = getAuth(app);
    let dbClient: Firestore;
    // Force classic XHR long-polling (disable Fetch ReadableStream) to avoid 10s WebChannel stalls
    // in proxied iframes, mobile WebViews, Safari/iPadOS, and restrictive networks.
    const firestoreSettings: FirestoreSettings & { useFetchStreams?: boolean } = {
      experimentalForceLongPolling: true,
      experimentalLongPollingOptions: { timeoutSeconds: 25 },
      useFetchStreams: false,
      ignoreUndefinedProperties: true,
    };
    try {
      dbClient = databaseId
        ? initializeFirestore(app, firestoreSettings, databaseId)
        : initializeFirestore(app, firestoreSettings);
    } catch {
      dbClient = databaseId ? getFirestore(app, databaseId) : getFirestore(app);
    }
    return { app, auth: authClient, db: dbClient };
  } catch {
    return null;
  }
}

const initialClients =
  resolvedFirebaseConfig && resolvedFirebaseConfig.apiKey && resolvedFirebaseConfig.projectId
    ? createFirebaseClients(resolvedFirebaseConfig, resolvedDatabaseId)
    : null;

export let isFirebaseCloudConfigured = Boolean(initialClients);
export let isUsingCustomFirebaseEnv = hasCustomEnvFirebase;
export let auth: Auth | null = initialClients?.auth ?? null;
export let db: Firestore | null = initialClients?.db ?? null;

export function getActiveFirebaseConfig(): {
  projectId: string;
  authDomain: string;
  source: 'env' | 'applet-config' | 'none';
} {
  const liveOptions = auth?.app?.options;
  return {
    projectId:
      (typeof liveOptions?.projectId === 'string' && liveOptions.projectId) ||
      resolvedFirebaseConfig?.projectId ||
      '',
    authDomain:
      (typeof liveOptions?.authDomain === 'string' && liveOptions.authDomain) ||
      resolvedFirebaseConfig?.authDomain ||
      '',
    source: isUsingCustomFirebaseEnv
      ? 'env'
      : hasProvisionedConfig
      ? 'applet-config'
      : 'none',
  };
}

export const CLOUD_SYNC_COLLECTION = 'users';
export const LEGACY_CLOUD_SYNC_COLLECTION = 'userSync';
const SCHEMA_VERSION = 1;

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const currentUser = auth?.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: currentUser?.uid,
      email: currentUser?.email,
      emailVerified: currentUser?.emailVerified,
      isAnonymous: currentUser?.isAnonymous,
      tenantId: currentUser?.tenantId,
      providerInfo:
        currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export interface CloudUserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  emailVerified: boolean;
}

export interface CloudSyncStats {
  goalsCount: number;
  entriesCount: number;
  catsCount: number;
  transactionsCount: number;
}

export interface CloudSnapshotRecord {
  ownerId: string;
  schemaVersion: number;
  userName: string;
  deviceLabel: string;
  appPin?: string;
  stats: CloudSyncStats;
  snapshot: AppState;
  updatedAtIso: string;
}

function toCloudUserProfile(user: User | null): CloudUserProfile | null {
  if (!user) return null;
  return {
    uid: user.uid,
    email: user.email || '',
    displayName: user.displayName || user.email?.split('@')[0] || 'Cattery User',
    photoURL: user.photoURL || undefined,
    emailVerified: Boolean(user.emailVerified),
  };
}

const activeAuthCallbacks = new Set<(user: CloudUserProfile | null) => void>();
let activeAuthUnsubscribe: Unsubscribe | null = null;
let hasReceivedInitialAuthState = false;

function notifyAuthCallbacks(profile: CloudUserProfile | null) {
  hasReceivedInitialAuthState = true;
  activeAuthCallbacks.forEach((cb) => {
    try {
      cb(profile);
    } catch {
      // ignore subscriber errors
    }
  });
}

function bindAuthStateListener() {
  if (activeAuthUnsubscribe) {
    try {
      activeAuthUnsubscribe();
    } catch {
      // ignore unsubscribe error
    }
    activeAuthUnsubscribe = null;
  }
  if (!auth) {
    notifyAuthCallbacks(null);
    return;
  }

  let settled = false;
  const failsafeTimer =
    typeof window !== 'undefined'
      ? window.setTimeout(() => {
          if (!settled) {
            settled = true;
            notifyAuthCallbacks(getCurrentCloudUser());
          }
        }, 3000)
      : null;

  try {
    activeAuthUnsubscribe = onAuthStateChanged(
      auth,
      (user) => {
        settled = true;
        if (failsafeTimer !== null && typeof window !== 'undefined') {
          window.clearTimeout(failsafeTimer);
        }
        notifyAuthCallbacks(toCloudUserProfile(user));
      },
      () => {
        settled = true;
        if (failsafeTimer !== null && typeof window !== 'undefined') {
          window.clearTimeout(failsafeTimer);
        }
        notifyAuthCallbacks(getCurrentCloudUser());
      }
    );
  } catch {
    settled = true;
    if (failsafeTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(failsafeTimer);
    }
    notifyAuthCallbacks(null);
  }
}

// Validate Firestore connectivity once at startup after initial page resources settle
async function testConnection() {
  try {
    if (!db) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;

    if (typeof window !== 'undefined' && document.readyState !== 'complete') {
      await new Promise<void>((resolve) => {
        const done = () => {
          window.clearTimeout(timer);
          resolve();
        };
        const timer = window.setTimeout(done, 2000);
        window.addEventListener('load', done, { once: true });
      });
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;

    try {
      await getDocFromServer(doc(db, 'test', 'connection'));
    } catch (error) {
      if (error instanceof Error && error.message.includes('the client is offline')) {
        if (!hasCustomEnvFirebase) {
          console.error('Please check your Firebase configuration.');
        }
      }
      // Other errors (such as permission-denied) confirm the Firestore backend responded.
    }
  } catch {
    // Never let startup connectivity check block or crash WebView
  }
}
void testConnection();

export function getCurrentCloudUser(): CloudUserProfile | null {
  try {
    return auth ? toCloudUserProfile(auth.currentUser) : null;
  } catch {
    return null;
  }
}

export function subscribeCloudAuth(
  callback: (user: CloudUserProfile | null) => void
): Unsubscribe {
  activeAuthCallbacks.add(callback);
  try {
    if (!activeAuthUnsubscribe && auth) {
      bindAuthStateListener();
    } else if (!auth || hasReceivedInitialAuthState) {
      callback(getCurrentCloudUser());
    }
  } catch {
    try {
      callback(null);
    } catch {
      // ignore callback error
    }
  }
  return () => {
    activeAuthCallbacks.delete(callback);
  };
}

const REDIRECT_CONTEXT_STORAGE_KEY = 'cattery_google_redirect_context_v1';

/**
 * Detects mobile devices or installed Standalone PWA / Home Screen apps
 * where OAuth popups are commonly blocked by mobile browsers / OS WebViews.
 */
export function shouldUseRedirectAuth(): boolean {
  // Native Capacitor apps use @capgo/capacitor-social-login directly, never web signInWithRedirect
  if (isCapacitorNativePlatform()) return false;
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  try {
    const isStandalone =
      (typeof window.matchMedia === 'function' &&
        (window.matchMedia('(display-mode: standalone)').matches ||
          window.matchMedia('(display-mode: fullscreen)').matches ||
          window.matchMedia('(display-mode: minimal-ui)').matches)) ||
      Boolean((navigator as { standalone?: boolean }).standalone) ||
      (typeof document !== 'undefined' && document.referrer.startsWith('android-app://'));
    const ua = navigator.userAgent || '';
    const isMobileUa =
      /Android|iPhone|iPad|iPod|Mobile|webOS|BlackBerry|IEMobile|Opera Mini/i.test(ua);
    return isStandalone || isMobileUa;
  } catch {
    return false;
  }
}

export function formatFirebaseAuthError(
  err: unknown,
  isEn: boolean
): { code: string; title: string; detail: string } {
  const rawCode =
    err && typeof err === 'object' && 'code' in err && typeof (err as { code?: unknown }).code === 'string'
      ? (err as { code: string }).code
      : '';
  const rawMsg = err instanceof Error ? err.message : String(err || '');
  const code = rawCode || 'auth/unknown-error';
  const currentHostname =
    typeof window !== 'undefined' && window.location?.hostname ? window.location.hostname : '';
  const activeConfig = getActiveFirebaseConfig();
  const isNative = isCapacitorNativePlatform();

  let hintTh = 'กรุณาลองใหม่อีกครั้ง หรือตรวจสอบการเชื่อมต่ออินเทอร์เน็ต';
  let hintEn = 'Please try again or check your internet connection.';

  if (code === 'auth/missing-id-token') {
    hintTh =
      'ไม่ได้รับ Google ID Token จากบัญชีบนเครื่อง กรุณาตรวจสอบ SHA-1 / Web Client ID ใน Firebase Console แล้วลองใหม่อีกครั้งค่ะ';
    hintEn =
      'Google Sign-In did not return an ID token. Please verify your Android SHA-1 and Web Client ID in Firebase Console and try again.';
  } else if (
    code === 'auth/native-webview-blocked' ||
    rawMsg.toLowerCase().includes('disallowed_useragent')
  ) {
    hintTh =
      'ไม่สามารถเปิดหน้าต่างเลือกบัญชี Google บนเครื่องได้ กรุณาตรวจสอบว่าอุปกรณ์มีบัญชี Google และอัปเดต Google Play Services แล้วค่ะ';
    hintEn =
      'Could not open the native Google account picker. Please ensure a Google account and Google Play Services are available on this device.';
  } else if (code === 'auth/unauthorized-domain') {
    const diagInfoTh = `โดเมนปัจจุบัน: ${currentHostname || '-'} | projectId: ${
      activeConfig.projectId || '-'
    } | authDomain: ${activeConfig.authDomain || '-'}`;
    const diagInfoEn = `domain: ${currentHostname || '-'} | projectId: ${
      activeConfig.projectId || '-'
    } | authDomain: ${activeConfig.authDomain || '-'}`;
    hintTh = `โดเมนนี้ยังไม่ได้เพิ่มใน Authorized Domains ของ Firebase Authentication (${diagInfoTh})`;
    hintEn = `This domain is not listed in Firebase Authentication Authorized Domains (${diagInfoEn}).`;
  } else if (code === 'auth/popup-blocked') {
    hintTh = 'เบราว์เซอร์บล็อกหน้าต่างป๊อปอัป ระบบกำลังเปลี่ยนไปใช้วิธี Redirect แทน';
    hintEn = 'Browser blocked the popup. Switching to Redirect sign-in.';
  } else if (
    code === 'auth/operation-not-supported-in-this-environment' ||
    code === 'auth/web-storage-unsupported'
  ) {
    hintTh = 'สภาพแวดล้อมนี้ไม่รองรับหน้าต่างล็อกอิน Google กรุณาเปิดผ่านเบราว์เซอร์ปกติ (Chrome/Safari)';
    hintEn = 'This environment does not support Google Sign-In popups. Please open in Chrome or Safari.';
  } else if (code === 'auth/operation-not-allowed') {
    hintTh = 'ยังไม่ได้เปิดใช้งาน Google Sign-In ใน Firebase Console';
    hintEn = 'Google Sign-In provider is not enabled in Firebase Console.';
  } else if (code === 'auth/network-request-failed') {
    hintTh = 'การเชื่อมต่อเครือข่ายขัดข้อง กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่';
    hintEn = 'Network request failed. Please check your connection and retry.';
  } else if (code === 'auth/invalid-api-key') {
    hintTh = 'ค่า Firebase API Key ไม่ถูกต้อง กรุณาตรวจสอบค่าใน Secrets';
    hintEn = 'Invalid Firebase API Key. Please verify your environment configuration.';
  } else if (code === 'auth/internal-error') {
    hintTh = isNative
      ? 'เกิดข้อผิดพลาดจากระบบเลือกบัญชี Google บนเครื่อง กรุณาลองใหม่อีกครั้ง หรือตรวจสอบการตั้งค่า Google Play Services ค่ะ'
      : 'เกิดข้อผิดพลาดจากหน้าต่างยืนยันตัวตน (อาจถูกบล็อกคุกกี้หรือป๊อปอัปบนมือถือ)';
    hintEn = isNative
      ? 'Native Google Sign-In encountered an error. Please retry or check Google Play Services on this device.'
      : 'Authentication window error (third-party cookies or popup may be blocked).';
  }

  return {
    code,
    title: isEn ? `Google Sign-In Error (${code})` : `เข้าสู่ระบบ Google ไม่สำเร็จ (${code})`,
    detail: isEn
      ? `${hintEn}${rawMsg && !rawMsg.includes(code) ? ` · ${rawMsg}` : ''}`
      : `${hintTh} [${code}]`,
  };
}

function persistRedirectContext(fromOnboarding: boolean) {
  const value = fromOnboarding ? 'onboarding' : 'settings';
  try {
    sessionStorage.setItem(REDIRECT_CONTEXT_STORAGE_KEY, value);
  } catch {
    // ignore storage errors
  }
  try {
    localStorage.setItem(REDIRECT_CONTEXT_STORAGE_KEY, value);
  } catch {
    // ignore storage errors
  }
}

function readAndClearRedirectContext(): boolean {
  let ctx = '';
  try {
    ctx = sessionStorage.getItem(REDIRECT_CONTEXT_STORAGE_KEY) || '';
    sessionStorage.removeItem(REDIRECT_CONTEXT_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
  try {
    if (!ctx) {
      ctx = localStorage.getItem(REDIRECT_CONTEXT_STORAGE_KEY) || '';
    }
    localStorage.removeItem(REDIRECT_CONTEXT_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
  return ctx === 'onboarding';
}

export async function signInCloudGoogle(options?: {
  fromOnboarding?: boolean;
}): Promise<CloudUserProfile | null> {
  if (!auth) {
    const err = new Error(
      'Cloud sync is not configured in this environment. Local device storage remains active.'
    ) as Error & { code?: string };
    err.code = 'auth/not-configured';
    throw err;
  }

  // 1. Native Android / iOS (Capacitor): use @capgo/capacitor-social-login + Firebase signInWithCredential
  // Never call signInWithRedirect on Android native because Android browsers/WebView fail with Invalid action.
  if (isCapacitorNativePlatform()) {
    try {
      await ensureNativeSocialLoginInitialized();
      const loginRes = await SocialLogin.login({
        provider: 'google',
        options: {},
      });
      const googleResult = loginRes?.result;
      const idToken =
        googleResult && 'idToken' in googleResult && typeof googleResult.idToken === 'string'
          ? googleResult.idToken
          : '';
      if (!idToken) {
        const tokenErr = new Error('Google Sign-In did not return an ID token.') as Error & {
          code?: string;
        };
        tokenErr.code = 'auth/missing-id-token';
        throw tokenErr;
      }

      const credential = GoogleAuthProvider.credential(idToken);
      const firebaseResult = await signInWithCredential(auth, credential);
      const profile = toCloudUserProfile(firebaseResult.user);
      if (!profile) {
        throw new Error('Could not complete Google Sign-In.');
      }
      return profile;
    } catch (err: unknown) {
      const rawCode =
        err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code) : '';
      const rawMsg = err instanceof Error ? err.message : String(err || '');
      if (
        rawCode === 'USER_CANCELLED' ||
        rawCode === 'auth/popup-closed-by-user' ||
        /cancel|dismiss/i.test(rawMsg)
      ) {
        const cancelErr = new Error('Google Sign-In cancelled by user.') as Error & { code?: string };
        cancelErr.code = 'auth/popup-closed-by-user';
        throw cancelErr;
      }
      throw err;
    }
  }

  // 2. Web & iPad browsers: keep standard Firebase signInWithPopup flow
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({
    prompt: 'select_account',
  });

  try {
    const result = await signInWithPopup(auth, provider);
    const profile = toCloudUserProfile(result.user);
    if (!profile) {
      throw new Error('Could not complete Google Sign-In.');
    }
    return profile;
  } catch (err: unknown) {
    const code =
      err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code) : '';
    if (code === 'auth/popup-blocked') {
      persistRedirectContext(Boolean(options?.fromOnboarding));
      await signInWithRedirect(auth, provider);
      return null;
    }
    throw err;
  }
}

export async function consumeCloudRedirectResult(): Promise<{
  profile: CloudUserProfile;
  fromOnboarding: boolean;
} | null> {
  // Native Capacitor uses SocialLogin + signInWithCredential, never web redirects
  if (!auth || isCapacitorNativePlatform()) return null;
  try {
    const result = await getRedirectResult(auth);
    if (!result || !result.user) return null;

    const fromOnboarding = readAndClearRedirectContext();
    const profile = toCloudUserProfile(result.user);
    if (!profile) return null;
    return { profile, fromOnboarding };
  } catch (err: unknown) {
    const hadPendingRedirect = (() => {
      try {
        return Boolean(
          sessionStorage.getItem(REDIRECT_CONTEXT_STORAGE_KEY) ||
            localStorage.getItem(REDIRECT_CONTEXT_STORAGE_KEY)
        );
      } catch {
        return false;
      }
    })();
    if (hadPendingRedirect) {
      readAndClearRedirectContext();
      throw err;
    }
    return null;
  }
}

export async function signOutCloud(): Promise<void> {
  if (isCapacitorNativePlatform()) {
    try {
      await ensureNativeSocialLoginInitialized();
      await SocialLogin.logout({ provider: 'google' });
    } catch {
      // ignore native social logout errors
    }
  }
  if (!auth) return;
  try {
    await signOut(auth);
  } catch {
    // ignore native sign-out error
  }
}

function getDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'Web Browser';
  const ua = navigator.userAgent;
  if (/iPhone/i.test(ua)) return 'iPhone · Safari/PWA';
  if (/iPad/i.test(ua)) return 'iPad · Safari/PWA';
  if (/Android/i.test(ua)) return 'Android · Mobile PWA';
  if (/Mac/i.test(ua)) return 'Mac · Desktop Web';
  if (/Windows/i.test(ua)) return 'Windows · Desktop Web';
  return 'Web Browser';
}

/**
 * Recursively remove undefined values & NaN so Firestore accepts the native map cleanly.
 */
function stripUndefinedForFirestore(value: unknown, stripLargeImages = false): unknown {
  if (value === undefined) return null;
  if (value === null) return null;
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : 0;
  }
  if (typeof value === 'string') {
    if (stripLargeImages && value.startsWith('data:image/') && value.length > 24000) {
      return '';
    }
    return value;
  }
  if (typeof value === 'boolean') return value;
  if (Array.isArray(value)) {
    return value
      .map((item) => stripUndefinedForFirestore(item, stripLargeImages))
      .filter((item) => item !== undefined);
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v === undefined) continue;
      out[k] = stripUndefinedForFirestore(v, stripLargeImages);
    }
    return out;
  }
  return null;
}

function buildSanitizedSnapshot(appState: AppState): Record<string, unknown> {
  // Exclude volatile transient metadata & device-bound WebAuthn biometric credentials from cloud sync
  const cleanState: Partial<AppState> = {
    ...appState,
    privacy: {
      ...(appState.privacy || { pinEnabled: false, biometricEnabled: false, autoLockMinutes: 0 }),
      biometricEnabled: false,
      biometricCredentialId: undefined,
    },
    // Keep emailAccounts lightweight (omit message bodies if needed)
    emailAccounts: (appState.emailAccounts || []).map((acc) => ({
      ...acc,
      messages: (acc.messages || []).slice(0, 15),
    })),
  };

  let sanitized = stripUndefinedForFirestore(cleanState, false) as Record<string, unknown>;
  try {
    const roughBytes = new Blob([JSON.stringify(sanitized)]).size;
    if (roughBytes > 820_000) {
      // Respect Firestore 1MB document limit by omitting oversized inline base64 images
      sanitized = stripUndefinedForFirestore(cleanState, true) as Record<string, unknown>;
    }
  } catch {
    // ignore byte check fallback
  }
  return sanitized;
}

function extractIsoTimestamp(ts: unknown): string {
  if (ts && typeof (ts as Timestamp).toDate === 'function') {
    return (ts as Timestamp).toDate().toISOString();
  }
  if (typeof ts === 'string') return ts;
  return new Date().toISOString();
}

export async function pushJournalToCloud(
  user: CloudUserProfile,
  appState: AppState
): Promise<{ syncedAtIso: string; stats: CloudSyncStats }> {
  if (!db) {
    throw new Error('Cloud sync is unavailable in this environment.');
  }
  const path = `${CLOUD_SYNC_COLLECTION}/${user.uid}`;
  const docRef = doc(db, CLOUD_SYNC_COLLECTION, user.uid);

  const stats: CloudSyncStats = {
    goalsCount: Math.min(10000, Math.max(0, Math.floor((appState.goals || []).length))),
    entriesCount: Math.min(100000, Math.max(0, Math.floor((appState.bujoEntries || []).length))),
    catsCount: Math.min(1000, Math.max(0, Math.floor((appState.cats || []).length))),
    transactionsCount: Math.min(
      100000,
      Math.max(0, Math.floor((appState.transactions || []).length))
    ),
  };

  const userName = (appState.userName || user.displayName || 'Cattery User').slice(0, 100);
  const deviceLabel = getDeviceLabel().slice(0, 120);
  const snapshot = buildSanitizedSnapshot(appState);
  const resolvedAppPin = appState?.privacy?.pinEnabled
    ? isValidFourDigitPin(appState?.privacy?.appPin)
      ? appState.privacy.appPin
      : readStoredAppPin()
    : '';

  let existingCreatedAt: unknown = null;
  try {
    const existingSnap = await getDoc(docRef);
    if (existingSnap.exists()) {
      existingCreatedAt = existingSnap.data()?.createdAt ?? null;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  const isUpdate = existingCreatedAt !== null;
  try {
    await setDoc(docRef, {
      ownerId: user.uid,
      schemaVersion: SCHEMA_VERSION,
      userName,
      deviceLabel,
      appPin: resolvedAppPin,
      stats,
      snapshot,
      createdAt: isUpdate ? existingCreatedAt : serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, isUpdate ? OperationType.UPDATE : OperationType.CREATE, path);
  }

  return {
    syncedAtIso: new Date().toISOString(),
    stats,
  };
}

/**
 * Lightweight direct sync of the user's 4-digit `appPin` field to `users/{uid}` in Firestore.
 * Safe no-op if offline or if the user document has not been initialized yet (full sync will create it).
 */
export async function saveAppPinToFirestore(
  user: CloudUserProfile,
  appPin: string
): Promise<boolean> {
  if (!db || !user?.uid) return false;
  const cleanPin = isValidFourDigitPin(appPin) ? appPin : '';
  const docRef = doc(db, CLOUD_SYNC_COLLECTION, user.uid);
  try {
    const existingSnap = await getDoc(docRef);
    if (!existingSnap.exists()) {
      return false;
    }
    await setDoc(
      docRef,
      {
        appPin: cleanPin,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    return true;
  } catch {
    return false;
  }
}

function parseCloudSnapshotDoc(
  user: CloudUserProfile,
  data: Record<string, unknown> | undefined
): CloudSnapshotRecord | null {
  try {
    if (!data?.snapshot || typeof data.snapshot !== 'object' || Array.isArray(data.snapshot)) {
      return null;
    }
    const rawStats =
      data.stats && typeof data.stats === 'object' ? (data.stats as Record<string, unknown>) : {};
    const snapshotObj = data.snapshot as AppState;
    const hasTopLevelPin = typeof data.appPin === 'string';
    const remoteAppPin = isValidFourDigitPin(data.appPin)
      ? data.appPin
      : isValidFourDigitPin(snapshotObj?.privacy?.appPin)
      ? snapshotObj.privacy.appPin
      : '';

    if (hasTopLevelPin) {
      writeStoredAppPin(remoteAppPin);
    }

    const basePriv: Partial<AppState['privacy']> = snapshotObj?.privacy || {};
    const mergedSnapshot: AppState = hasTopLevelPin
      ? {
          ...snapshotObj,
          privacy: {
            ...basePriv,
            appPin: remoteAppPin || undefined,
            pinEnabled: Boolean(remoteAppPin),
            biometricEnabled: Boolean(basePriv.biometricEnabled),
            hideFinancialAmounts: Boolean(basePriv.hideFinancialAmounts),
            localOnlyMode: basePriv.localOnlyMode ?? true,
          },
        }
      : snapshotObj;

    return {
      ownerId: String(data.ownerId || user.uid),
      schemaVersion: Number.isFinite(Number(data.schemaVersion)) ? Number(data.schemaVersion) : 1,
      userName: String(data.userName || ''),
      deviceLabel: String(data.deviceLabel || ''),
      appPin: remoteAppPin || undefined,
      stats: {
        goalsCount: Number.isFinite(Number(rawStats.goalsCount)) ? Number(rawStats.goalsCount) : 0,
        entriesCount: Number.isFinite(Number(rawStats.entriesCount))
          ? Number(rawStats.entriesCount)
          : 0,
        catsCount: Number.isFinite(Number(rawStats.catsCount)) ? Number(rawStats.catsCount) : 0,
        transactionsCount: Number.isFinite(Number(rawStats.transactionsCount))
          ? Number(rawStats.transactionsCount)
          : 0,
      },
      snapshot: mergedSnapshot,
      updatedAtIso: extractIsoTimestamp(data.updatedAt),
    };
  } catch {
    return null;
  }
}

export async function pullJournalFromCloud(
  user: CloudUserProfile
): Promise<CloudSnapshotRecord | null> {
  if (!db) return null;
  const primaryPath = `${CLOUD_SYNC_COLLECTION}/${user.uid}`;
  const primaryRef = doc(db, CLOUD_SYNC_COLLECTION, user.uid);
  try {
    const snap = await getDoc(primaryRef);
    if (snap.exists()) {
      return parseCloudSnapshotDoc(user, snap.data() as Record<string, unknown>);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, primaryPath);
  }

  // Seamless one-time fallback read from legacy userSync/{uid} collection
  try {
    const legacyRef = doc(db, LEGACY_CLOUD_SYNC_COLLECTION, user.uid);
    const legacySnap = await getDoc(legacyRef);
    if (legacySnap.exists()) {
      return parseCloudSnapshotDoc(user, legacySnap.data() as Record<string, unknown>);
    }
  } catch {
    // Ignore if legacy collection is not configured on custom user projects
  }

  return null;
}

export function subscribeCloudSnapshot(
  user: CloudUserProfile,
  onRemoteRecord: (record: CloudSnapshotRecord | null, hasPendingWrites: boolean) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!db) {
    return () => {};
  }
  const path = `${CLOUD_SYNC_COLLECTION}/${user.uid}`;
  const docRef = doc(db, CLOUD_SYNC_COLLECTION, user.uid);
  return onSnapshot(
    docRef,
    (snap) => {
      try {
        if (!snap.exists()) {
          onRemoteRecord(null, snap.metadata.hasPendingWrites);
          return;
        }
        const data = snap.data() as Record<string, unknown>;
        const parsedRecord = parseCloudSnapshotDoc(user, data);
        if (!parsedRecord) {
          onRemoteRecord(null, snap.metadata.hasPendingWrites);
          return;
        }
        onRemoteRecord(parsedRecord, snap.metadata.hasPendingWrites);
      } catch (err) {
        onError?.(err instanceof Error ? err : new Error(String(err)));
      }
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}
