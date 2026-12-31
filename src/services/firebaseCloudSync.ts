import { Capacitor } from '@capacitor/core';
import { FirebaseAuthentication } from '@capacitor-firebase/authentication';
import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInAnonymously,
  signInWithCredential,
  signInWithPopup,
  signOut,
  updateProfile,
  type Auth,
  type User,
} from 'firebase/auth';
import {
  deleteDoc,
  doc,
  enableNetwork,
  getDoc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  memoryLocalCache,
  onSnapshot,
  serverTimestamp,
  setDoc,
  type DocumentData,
  type DocumentReference,
  type DocumentSnapshot,
  type Firestore,
  type FirestoreSettings,
  type Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { suppressAutoLockTemporarily } from './appPinStorage';
import type { AppState } from '../types/journal';
import {
  hashAppPinSync,
  isValidFourDigitPin,
  readStoredAppPinHash,
  writeStoredAppPinHash,
} from './appPinStorage';
import { stripRawHealthFieldsFromDailyLogs } from './weatherAndHealth';
import { readIsProStored } from './proEntitlement';
import {
  readFocusSessions,
  sanitizeFocusSessions,
  type FocusSessionRecord,
} from '../utils/focusStorage';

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

export const GOOGLE_WEB_CLIENT_ID =
  '488481223423-fapuk0no96b9q39selpkm22vhj5v26p7.apps.googleusercontent.com';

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

export const DEFAULT_FIRESTORE_DATABASE_ID =
  cleanEnvValue(firebaseConfig?.firestoreDatabaseId) ||
  'ai-studio-0d92cf64-40a6-4f18-b1a6-d3e947b3e443';

// Always bind Firestore to the configured / AI Studio database ID (never fall back to "(default)")
const resolvedDatabaseId =
  envDatabaseId && envDatabaseId !== '(default)'
    ? envDatabaseId
    : DEFAULT_FIRESTORE_DATABASE_ID;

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
    const cleanedDbId = cleanEnvValue(databaseId);
    const targetDatabaseId =
      cleanedDbId && cleanedDbId !== '(default)' ? cleanedDbId : DEFAULT_FIRESTORE_DATABASE_ID;
    let dbClient: Firestore;
    // Force HTTP long-polling (instead of chunked WebChannel streaming) with a 20s timeout
    // plus in-memory cache so buffering proxies, preview iframes, VPNs, and mobile WebViews
    // never stall past Firestore's 10-second offline timeout.
    const firestoreSettings: FirestoreSettings = {
      experimentalForceLongPolling: true,
      experimentalLongPollingOptions: { timeoutSeconds: 20 },
      localCache: memoryLocalCache(),
      ignoreUndefinedProperties: true,
    };
    try {
      dbClient = initializeFirestore(app, firestoreSettings, targetDatabaseId);
    } catch (initErr) {
      console.warn('[CatteryFirestore] initializeFirestore fallback to getFirestore', initErr);
      dbClient = getFirestore(app, targetDatabaseId);
    }

    const missingFields: string[] = [];
    if (!config.apiKey) missingFields.push('apiKey');
    if (!config.authDomain) missingFields.push('authDomain');
    if (!config.projectId) missingFields.push('projectId');
    if (!config.appId) missingFields.push('appId');
    if (import.meta.env.DEV) {
      console.info('[CatteryFirestore] Initialized', {
        projectId: config.projectId,
        authDomain: config.authDomain || '(missing)',
        appId: config.appId || '(missing)',
        apiKeyPrefix: config.apiKey ? `${config.apiKey.slice(0, 8)}...` : '(missing)',
        databaseId: targetDatabaseId,
        longPolling: 'forced',
        localCache: 'memory',
        missingFields,
      });
    }

    return { app, auth: authClient, db: dbClient };
  } catch (err) {
    console.error('[CatteryFirestore] Failed to initialize Firebase clients', err);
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
  appId: string;
  databaseId: string;
  missingFields: string[];
  source: 'env' | 'applet-config' | 'none';
} {
  const liveOptions = auth?.app?.options;
  const liveDbId =
    cleanEnvValue(
      (db as unknown as { _databaseId?: { database?: string } } | null)?._databaseId?.database
    ) || '';
  const projectId =
    (typeof liveOptions?.projectId === 'string' && liveOptions.projectId) ||
    resolvedFirebaseConfig?.projectId ||
    '';
  const authDomain =
    (typeof liveOptions?.authDomain === 'string' && liveOptions.authDomain) ||
    resolvedFirebaseConfig?.authDomain ||
    '';
  const appId =
    (typeof liveOptions?.appId === 'string' && liveOptions.appId) ||
    resolvedFirebaseConfig?.appId ||
    '';
  const apiKey =
    (typeof liveOptions?.apiKey === 'string' && liveOptions.apiKey) ||
    resolvedFirebaseConfig?.apiKey ||
    '';
  const missingFields: string[] = [];
  if (!apiKey) missingFields.push('apiKey');
  if (!authDomain) missingFields.push('authDomain');
  if (!projectId) missingFields.push('projectId');
  if (!appId) missingFields.push('appId');

  return {
    projectId,
    authDomain,
    appId,
    databaseId: liveDbId || resolvedDatabaseId,
    missingFields,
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
      ...(import.meta.env.DEV ? { email: currentUser?.email } : {}),
      emailVerified: currentUser?.emailVerified,
      isAnonymous: currentUser?.isAnonymous,
      tenantId: currentUser?.tenantId,
      providerInfo:
        currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          ...(import.meta.env.DEV ? { email: provider.email } : {}),
        })) || [],
    },
    operationType,
    path,
  };
  const rawCode =
    error && typeof error === 'object' && 'code' in error && typeof (error as { code?: unknown }).code === 'string'
      ? (error as { code: string }).code
      : '';
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  const wrapped = new Error(JSON.stringify(errInfo)) as Error & {
    code?: string;
    isFirestoreError?: boolean;
  };
  if (rawCode) {
    wrapped.code = rawCode;
  }
  wrapped.isFirestoreError = true;
  throw wrapped;
}

function isTransientOfflineFirestoreError(err: unknown): boolean {
  const code =
    err && typeof err === 'object' && 'code' in err
      ? String((err as { code?: unknown }).code).toLowerCase()
      : '';
  const msg = (err instanceof Error ? err.message : String(err || '')).toLowerCase();
  return (
    code === 'unavailable' ||
    code === 'deadline-exceeded' ||
    msg.includes('client is offline') ||
    msg.includes('could not reach cloud firestore backend') ||
    msg.includes('unavailable') ||
    msg.includes('timed out')
  );
}

export function withFirestoreTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  operationLabel: string
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      const timeoutErr = new Error(
        `Firestore ${operationLabel} timed out after ${Math.round(timeoutMs / 1000)}s (client offline or backend unreachable)`
      ) as Error & { code?: string };
      timeoutErr.code = 'deadline-exceeded';
      reject(timeoutErr);
    }, timeoutMs);

    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

async function ensureAuthReadyForFirestore(expectedUid?: string): Promise<User> {
  if (!auth) {
    const err = new Error('Firebase Auth is not initialized.') as Error & { code?: string };
    err.code = 'unauthenticated';
    throw err;
  }
  try {
    if (typeof auth.authStateReady === 'function') {
      await withFirestoreTimeout(auth.authStateReady(), 5000, 'authStateReady');
    }
  } catch (err) {
    console.warn('[CatteryFirestore] authStateReady warning', err);
  }
  const currentUser = auth.currentUser;
  if (!currentUser) {
    const err = new Error(
      'Firebase Auth currentUser is not ready yet. Please sign in again before syncing.'
    ) as Error & { code?: string };
    err.code = 'unauthenticated';
    throw err;
  }
  if (expectedUid && currentUser.uid !== expectedUid) {
    console.warn('[CatteryFirestore] Auth UID mismatch before Firestore call', {
      expectedUid,
      currentUid: currentUser.uid,
    });
  }
  try {
    await withFirestoreTimeout(currentUser.getIdToken(), 5000, 'getIdToken');
  } catch (tokenErr) {
    console.warn('[CatteryFirestore] getIdToken pre-check warning', tokenErr);
  }
  return currentUser;
}

async function getDocWithRetry(
  docRef: DocumentReference<DocumentData, DocumentData>,
  maxAttempts = 2,
  attemptTimeoutMs = 20_000
): Promise<DocumentSnapshot<DocumentData, DocumentData>> {
  let lastError: unknown;
  const activeCfg = getActiveFirebaseConfig();
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await withFirestoreTimeout(
        getDocFromServer(docRef),
        attemptTimeoutMs,
        'getDocFromServer'
      );
    } catch (err) {
      lastError = err;
      const errCode =
        err && typeof err === 'object' && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      const errMsg = err instanceof Error ? err.message : String(err || '');
      console.error('[CatteryFirestore] Raw Firestore getDocFromServer error', {
        attempt,
        maxAttempts,
        path: docRef.path,
        projectId: activeCfg.projectId,
        authDomain: activeCfg.authDomain,
        appId: activeCfg.appId || '(missing)',
        databaseId: activeCfg.databaseId,
        authUid: auth?.currentUser?.uid || null,
        emailVerified: auth?.currentUser?.emailVerified ?? null,
        code: errCode || '(none)',
        message: errMsg,
        rawError: err,
      });
      if (attempt >= maxAttempts || !isTransientOfflineFirestoreError(err)) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 600));
      if (db) {
        try {
          await withFirestoreTimeout(enableNetwork(db), 3000, 'enableNetwork');
        } catch {
          // ignore enableNetwork errors before retry
        }
      }
    }
  }
  throw lastError;
}

export function formatCloudSyncError(
  err: unknown,
  isEn: boolean
): { code: string; title: string; detail: string; isOffline: boolean; rawError: string } {
  const rawCode =
    err && typeof err === 'object' && 'code' in err && typeof (err as { code?: unknown }).code === 'string'
      ? (err as { code: string }).code.trim()
      : '';
  const rawMessage = err instanceof Error ? err.message : String(err || '');
  let extractedError = rawMessage;
  let extractedPath = '';
  try {
    const parsed = JSON.parse(rawMessage) as Partial<FirestoreErrorInfo>;
    if (parsed && typeof parsed.error === 'string' && parsed.error.trim()) {
      extractedError = parsed.error.trim();
    }
    if (parsed && typeof parsed.path === 'string' && parsed.path.trim()) {
      extractedPath = parsed.path.trim();
    }
  } catch {
    // non-JSON Firestore error message
  }

  const lower = extractedError.toLowerCase();
  const inferredCode =
    rawCode ||
    (lower.includes('permission') || lower.includes('insufficient')
      ? 'permission-denied'
      : lower.includes('timed out') || lower.includes('timeout')
      ? 'deadline-exceeded'
      : lower.includes('client is offline') || lower.includes('unavailable')
      ? 'unavailable'
      : lower.includes('not-found') || lower.includes('not found')
      ? 'not-found'
      : lower.includes('unauthenticated')
      ? 'unauthenticated'
      : 'unknown');

  const isTimeout = inferredCode === 'deadline-exceeded' || lower.includes('timed out');
  const isOffline =
    isTimeout ||
    inferredCode === 'unavailable' ||
    lower.includes('client is offline') ||
    lower.includes('unavailable') ||
    lower.includes('network');
  const isPermission =
    inferredCode === 'permission-denied' ||
    lower.includes('permission') ||
    lower.includes('insufficient');

  const isDev = Boolean(import.meta.env.DEV);
  const activeCfg = getActiveFirebaseConfig();
  const dbTag = `${activeCfg.projectId || 'unknown'} · DB: ${activeCfg.databaseId}`;
  const pathSuffix = extractedPath ? ` · ${extractedPath}` : '';
  const missingTag =
    activeCfg.missingFields.length > 0
      ? ` · missingConfig: ${activeCfg.missingFields.join(',')}`
      : '';
  const shortRaw = extractedError.slice(0, 200);
  const diagSuffix = `[${inferredCode}] ${shortRaw || 'Unknown error'} (${dbTag}${pathSuffix}${missingTag})`;

  console.error('[CatterySync] Cloud sync error:', diagSuffix);

  const devDetail = isDev ? ` (${diagSuffix})` : '';

  if (isPermission) {
    return {
      code: inferredCode,
      title: isEn ? 'Cloud Sync unavailable' : 'ซิงก์ข้อมูลคลาวด์ไม่สำเร็จ',
      detail: isEn
        ? `Access was denied. Please sign in again and retry.${devDetail}`
        : `ไม่มีสิทธิ์เข้าถึงข้อมูลคลาวด์ กรุณาเข้าสู่ระบบใหม่แล้วลองอีกครั้ง${devDetail}`,
      isOffline: false,
      rawError: extractedError,
    };
  }

  if (isTimeout) {
    return {
      code: inferredCode,
      title: isEn ? 'Cloud Sync timed out' : 'เชื่อมต่อเซิร์ฟเวอร์ช้าเกินไป',
      detail: isEn
        ? `Sync stopped so it won't hang. Please check your connection and try again.${devDetail}`
        : `หยุดรอการเชื่อมต่ออัตโนมัติ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่อีกครั้ง${devDetail}`,
      isOffline: true,
      rawError: extractedError,
    };
  }

  if (isOffline) {
    return {
      code: inferredCode,
      title: isEn
        ? 'Cloud Sync temporarily unreachable'
        : 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ชั่วคราว',
      detail: isEn
        ? `Could not reach the server. Your changes stay safe on this device.${devDetail}`
        : `ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ในขณะนี้ ข้อมูลของคุณยังปลอดภัยในเครื่องนี้${devDetail}`,
      isOffline: true,
      rawError: extractedError,
    };
  }

  return {
    code: inferredCode,
    title: isEn ? 'Cloud Sync failed' : 'ซิงก์ข้อมูลคลาวด์ไม่สำเร็จ',
    detail: isEn
      ? `Could not sync with the server right now. Please try again.${devDetail}`
      : `ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง${devDetail}`,
    isOffline: false,
    rawError: extractedError,
  };
}

export interface CloudUserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  emailVerified: boolean;
  isAnonymous?: boolean;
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
  focusSessions?: FocusSessionRecord[];
  updatedAtIso: string;
}

function toCloudUserProfile(user: User | null): CloudUserProfile | null {
  if (!user) return null;
  return {
    uid: user.uid,
    email: user.email || '',
    displayName:
      user.displayName ||
      user.email?.split('@')[0] ||
      (user.isAnonymous ? 'Family Guest' : 'Cattery User'),
    photoURL: user.photoURL || undefined,
    emailVerified: Boolean(user.emailVerified),
    isAnonymous: Boolean(user.isAnonymous),
  };
}

const CLOUD_GOOGLE_DRIVE_FILE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
let cachedCloudDriveAccessToken: string | null = null;
let cachedCloudDriveTokenExpiresAt = 0;

export function setCachedCloudDriveAccessToken(token: string, ttlSeconds = 3000): void {
  const clean = token.trim();
  if (!clean) return;
  cachedCloudDriveAccessToken = clean;
  cachedCloudDriveTokenExpiresAt = Date.now() + ttlSeconds * 1000;
}

export function getCachedCloudDriveAccessToken(): string | null {
  if (cachedCloudDriveAccessToken && Date.now() < cachedCloudDriveTokenExpiresAt - 30_000) {
    return cachedCloudDriveAccessToken;
  }
  return null;
}

export function clearCachedCloudDriveAccessToken(): void {
  cachedCloudDriveAccessToken = null;
  cachedCloudDriveTokenExpiresAt = 0;
}

const activeAuthCallbacks = new Set<(user: CloudUserProfile | null) => void>();
let activeAuthUnsubscribe: Unsubscribe | null = null;
let hasReceivedInitialAuthState = false;

function notifyAuthCallbacks(profile: CloudUserProfile | null) {
  if (!profile) {
    clearCachedCloudDriveAccessToken();
  }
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

if (typeof window !== 'undefined' && db) {
  let hiddenSinceMs: number | null = null;
  window.addEventListener('online', () => {
    if (!db) return;
    void enableNetwork(db).catch(() => {
      // Ignore network re-enable errors if connection is still stabilizing
    });
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      hiddenSinceMs = Date.now();
      return;
    }
    if (
      document.visibilityState === 'visible' &&
      hiddenSinceMs !== null &&
      Date.now() - hiddenSinceMs >= 30_000 &&
      db &&
      (typeof navigator === 'undefined' || navigator.onLine !== false)
    ) {
      hiddenSinceMs = null;
      void enableNetwork(db).catch(() => {
        // Ignore network re-enable errors on resume
      });
    }
  });
}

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

  console.error('[CatteryAuth] Google Sign-In error', {
    code,
    rawMsg,
    hostname: currentHostname,
    projectId: activeConfig.projectId,
    authDomain: activeConfig.authDomain,
    webClientId: GOOGLE_WEB_CLIENT_ID,
    isNative,
    err,
  });

  let hintTh = 'ไม่สามารถเข้าสู่ระบบด้วยบัญชี Google ได้ในขณะนี้ กรุณาลองใหม่อีกครั้งหรือตรวจสอบการเชื่อมต่ออินเทอร์เน็ตค่ะ';
  let hintEn = 'Could not sign in with Google right now. Please try again or check your internet connection.';

  if (code === 'auth/missing-id-token') {
    hintTh =
      'ไม่สามารถยืนยันตัวตนกับบัญชี Google บนเครื่องได้ในขณะนี้ กรุณาลองใหม่อีกครั้งหรืออัปเดตบริการของ Google บนอุปกรณ์ค่ะ';
    hintEn =
      'Could not verify your Google account on this device. Please try again or update Google services on your device.';
  } else if (
    code === 'auth/native-webview-blocked' ||
    rawMsg.toLowerCase().includes('disallowed_useragent')
  ) {
    hintTh =
      'ไม่สามารถเปิดหน้าต่างเลือกบัญชี Google บนเครื่องได้ กรุณาตรวจสอบว่าอุปกรณ์มีบัญชี Google และอัปเดต Google Play Services แล้วค่ะ';
    hintEn =
      'Could not open the native Google account picker. Please ensure a Google account and Google Play Services are available on this device.';
  } else if (code === 'auth/unauthorized-domain') {
    hintTh = 'ไม่สามารถเข้าสู่ระบบ Google จากที่อยู่เว็บไซต์นี้ได้ชั่วคราว กรุณาเปิดผ่านแอปหรือลิงก์หลักค่ะ';
    hintEn = 'Google Sign-In is temporarily unavailable from this address. Please open the main app link.';
  } else if (code === 'auth/popup-blocked') {
    hintTh = 'เบราว์เซอร์บล็อกหน้าต่างเข้าสู่ระบบ กรุณาอนุญาตป๊อปอัปสำหรับหน้านี้แล้วลองใหม่อีกครั้งค่ะ';
    hintEn = 'Your browser blocked the sign-in window. Please allow popups for this page and try again.';
  } else if (
    code === 'auth/operation-not-supported-in-this-environment' ||
    code === 'auth/web-storage-unsupported'
  ) {
    hintTh = 'หน้าจอนี้ไม่รองรับหน้าต่างเข้าสู่ระบบ Google กรุณาเปิดผ่านเบราว์เซอร์ปกติ (Chrome/Safari) ค่ะ';
    hintEn = 'This screen does not support Google Sign-In windows. Please open in Chrome or Safari.';
  } else if (code === 'auth/operation-not-allowed' || code === 'auth/invalid-api-key' || code === 'auth/not-configured') {
    hintTh = 'ระบบเข้าสู่ระบบด้วย Google ยังไม่พร้อมใช้งานชั่วคราว ข้อมูลของคุณยังคงบันทึกอยู่ในเครื่องนี้ได้อย่างปลอดภัยค่ะ';
    hintEn = 'Google Sign-In is temporarily unavailable. Your data remains safely saved on this device.';
  } else if (code === 'auth/network-request-failed') {
    hintTh = 'การเชื่อมต่อเครือข่ายขัดข้อง กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่อีกครั้งค่ะ';
    hintEn = 'Network connection failed. Please check your internet connection and try again.';
  } else if (code === 'auth/internal-error') {
    hintTh = isNative
      ? 'เกิดข้อผิดพลาดจากระบบเลือกบัญชี Google บนเครื่อง กรุณาลองใหม่อีกครั้ง หรือตรวจสอบการตั้งค่า Google Play Services ค่ะ'
      : 'เกิดข้อผิดพลาดจากหน้าต่างยืนยันตัวตน (อาจถูกบล็อกคุกกี้หรือป๊อปอัปบนมือถือ) กรุณาลองใหม่อีกครั้งค่ะ';
    hintEn = isNative
      ? 'Google Sign-In encountered an error on this device. Please retry or check Google Play Services.'
      : 'Sign-in window error (cookies or popups may be blocked). Please try again.';
  }

  const devDetails = import.meta.env.DEV
    ? ` [${code}${rawMsg && !rawMsg.includes(code) ? ` · ${rawMsg}` : ''}${
        code === 'auth/unauthorized-domain'
          ? ` | domain: ${currentHostname || '-'} | projectId: ${activeConfig.projectId || '-'} | authDomain: ${activeConfig.authDomain || '-'}`
          : ''
      }${isNative ? ` · webClientId: ${GOOGLE_WEB_CLIENT_ID}` : ''}]`
    : '';

  return {
    code,
    title: isEn
      ? import.meta.env.DEV
        ? `Google Sign-In Error (${code})`
        : 'Google Sign-In Failed'
      : import.meta.env.DEV
      ? `เข้าสู่ระบบ Google ไม่สำเร็จ (${code})`
      : 'เข้าสู่ระบบ Google ไม่สำเร็จ',
    detail: isEn ? `${hintEn}${devDetails}` : `${hintTh}${devDetails}`,
  };
}

export async function signInCloudGoogle(_options?: {
  fromOnboarding?: boolean;
}): Promise<CloudUserProfile> {
  if (!auth) {
    const err = new Error(
      'Cloud sync is not configured in this environment. Local device storage remains active.'
    ) as Error & { code?: string };
    err.code = 'auth/not-configured';
    throw err;
  }

  // 1. Native Android / iOS (Capacitor): use @capacitor-firebase/authentication with classic Google Sign-In (useCredentialManager: false) + Firebase Web SDK signInWithCredential
  if (isCapacitorNativePlatform()) {
    suppressAutoLockTemporarily(45_000);
    try {
      const result = await FirebaseAuthentication.signInWithGoogle({
        useCredentialManager: false,
        scopes: [CLOUD_GOOGLE_DRIVE_FILE_SCOPE],
      });
      const idToken = result?.credential?.idToken || '';
      if (!idToken) {
        console.error('[CatteryAuth] Google Sign-In did not return an ID token', {
          webClientId: GOOGLE_WEB_CLIENT_ID,
        });
        const tokenErr = new Error('Google Sign-In did not return an ID token.') as Error & {
          code?: string;
        };
        tokenErr.code = 'auth/missing-id-token';
        throw tokenErr;
      }
      if (result?.credential?.accessToken) {
        setCachedCloudDriveAccessToken(result.credential.accessToken);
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
      console.error('[CatteryAuth] Native Google Sign-In failed', {
        webClientId: GOOGLE_WEB_CLIENT_ID,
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
        const cancelErr = new Error('Google Sign-In cancelled by user.') as Error & { code?: string };
        cancelErr.code = 'auth/popup-closed-by-user';
        throw cancelErr;
      }
      throw err;
    } finally {
      suppressAutoLockTemporarily(3_000);
    }
  }

  // 2. Web & iPad browsers: use Firebase signInWithPopup with explicit drive.file scope so Drive backup works immediately
  const provider = new GoogleAuthProvider();
  provider.addScope(CLOUD_GOOGLE_DRIVE_FILE_SCOPE);
  provider.setCustomParameters({
    prompt: 'select_account',
    include_granted_scopes: 'true',
  });

  suppressAutoLockTemporarily(45_000);
  try {
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (credential?.accessToken) {
      setCachedCloudDriveAccessToken(credential.accessToken);
    }
    const profile = toCloudUserProfile(result.user);
    if (!profile) {
      throw new Error('Could not complete Google Sign-In.');
    }
    return profile;
  } finally {
    suppressAutoLockTemporarily(3_000);
  }
}

export async function signInAnonymousGuest(displayName?: string): Promise<CloudUserProfile> {
  if (!auth) {
    const err = new Error(
      'Cloud connection is not configured in this environment.'
    ) as Error & { code?: string };
    err.code = 'auth/not-configured';
    throw err;
  }

  const cleanName = (displayName || '').trim().slice(0, 60);
  if (auth.currentUser) {
    if (cleanName && auth.currentUser.isAnonymous && auth.currentUser.displayName !== cleanName) {
      try {
        await updateProfile(auth.currentUser, { displayName: cleanName });
      } catch {
        // non-fatal displayName update
      }
    }
    const existing = toCloudUserProfile(auth.currentUser);
    if (existing) {
      return cleanName && existing.isAnonymous
        ? { ...existing, displayName: cleanName }
        : existing;
    }
  }

  const result = await signInAnonymously(auth);
  if (cleanName) {
    try {
      await updateProfile(result.user, { displayName: cleanName });
    } catch {
      // non-fatal displayName update
    }
  }
  const profile = toCloudUserProfile(result.user);
  if (!profile) {
    throw new Error('Could not start guest session.');
  }
  return cleanName ? { ...profile, displayName: cleanName } : profile;
}

export async function signOutCloud(): Promise<void> {
  clearCachedCloudDriveAccessToken();
  if (isCapacitorNativePlatform()) {
    try {
      await FirebaseAuthentication.signOut();
    } catch {
      // ignore native sign-out errors
    }
  }
  if (!auth) return;
  try {
    await signOut(auth);
  } catch {
    // ignore web sign-out error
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
  // Exclude device-bound Health Connect records, WebAuthn biometrics, and local App PIN from cloud sync
  const { healthData: _omittedHealthData, ...stateWithoutHealth } = appState;
  void _omittedHealthData;

  const cleanState: Partial<AppState> = {
    ...stateWithoutHealth,
    // Strip raw Health Connect / wearable fields from dailyLogs so only goal progress, mood & diary entries sync to Cloud
    dailyLogs: stripRawHealthFieldsFromDailyLogs(stateWithoutHealth.dailyLogs),
    privacy: {
      ...(appState.privacy || { pinEnabled: false, biometricEnabled: false, autoLockMinutes: 0 }),
      pinEnabled: false,
      appPin: undefined,
      pinHash: undefined,
      biometricEnabled: false,
      biometricCredentialId: undefined,
    },
    // Keep emailAccounts lightweight (omit message bodies if needed)
    emailAccounts: (appState.emailAccounts || []).map((acc) => ({
      ...acc,
      messages: (acc.messages || []).slice(0, 15),
    })),
  };

  const cloudFocusSessions = sanitizeFocusSessions(readFocusSessions()).slice(0, 150);
  const snapshotPayload: Record<string, unknown> = {
    ...cleanState,
    ...(cloudFocusSessions.length > 0 ? { focusSessions: cloudFocusSessions } : {}),
  };

  let sanitized = stripUndefinedForFirestore(snapshotPayload, false) as Record<string, unknown>;
  try {
    const roughBytes = new Blob([JSON.stringify(sanitized)]).size;
    if (roughBytes > 820_000) {
      // Respect Firestore 1MB document limit by omitting oversized inline base64 images
      sanitized = stripUndefinedForFirestore(snapshotPayload, true) as Record<string, unknown>;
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
  if (!readIsProStored()) {
    throw new Error('Cloud sync requires Cattery Pro.');
  }
  if (!db) {
    throw new Error('Cloud sync is unavailable in this environment.');
  }
  await ensureAuthReadyForFirestore(user.uid);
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

  let existingCreatedAt: unknown = null;
  try {
    const existingSnap = await getDocWithRetry(docRef, 2, 20_000);
    if (existingSnap.exists()) {
      existingCreatedAt = existingSnap.data()?.createdAt ?? null;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  const isUpdate = existingCreatedAt !== null;
  try {
    await withFirestoreTimeout(
      setDoc(docRef, {
        ownerId: user.uid,
        schemaVersion: SCHEMA_VERSION,
        userName,
        deviceLabel,
        // App PIN is strictly on-device; keep empty string to scrub any legacy plaintext PIN in Firestore
        appPin: '',
        stats,
        snapshot,
        createdAt: isUpdate ? existingCreatedAt : serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
      20_000,
      isUpdate ? 'update' : 'create'
    );
  } catch (error) {
    console.error('[CatteryFirestore] Raw Firestore setDoc error', {
      path,
      isUpdate,
      authUid: auth?.currentUser?.uid || null,
      rawError: error,
    });
    handleFirestoreError(error, isUpdate ? OperationType.UPDATE : OperationType.CREATE, path);
  }

  return {
    syncedAtIso: new Date().toISOString(),
    stats,
  };
}

/**
 * App PIN is now stored strictly on-device for privacy.
 * Calling this scrubs any legacy plaintext `appPin` previously stored in `users/{uid}`.
 */
export async function saveAppPinToFirestore(
  user: CloudUserProfile,
  _appPin: string
): Promise<boolean> {
  void _appPin;
  if (!readIsProStored()) return false;
  if (!db || !user?.uid) return false;
  const docRef = doc(db, CLOUD_SYNC_COLLECTION, user.uid);
  try {
    const existingSnap = await getDoc(docRef);
    if (!existingSnap.exists()) {
      return false;
    }
    const existingPin = existingSnap.data()?.appPin;
    if (!existingPin) {
      return true;
    }
    await setDoc(
      docRef,
      {
        appPin: '',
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
    const localPinHash = readStoredAppPinHash();
    const legacyRemotePin = isValidFourDigitPin(data.appPin)
      ? data.appPin
      : isValidFourDigitPin(snapshotObj?.privacy?.appPin)
      ? snapshotObj.privacy.appPin
      : '';
    // Keep device-local hashed PIN if already configured; transparently migrate any legacy remote plaintext PIN to salted SHA-256
    let effectivePinHash = localPinHash;
    if (!effectivePinHash && legacyRemotePin) {
      effectivePinHash = hashAppPinSync(legacyRemotePin);
      if (effectivePinHash) {
        writeStoredAppPinHash(effectivePinHash);
      }
    }

    const basePriv: Partial<AppState['privacy']> = snapshotObj?.privacy || {};
    const snapshotRecordWithExtras = snapshotObj as AppState & {
      focusSessions?: unknown;
    };
    const {
      healthData: _omittedRemoteHealth,
      focusSessions: rawRemoteFocusSessions,
      ...snapshotWithoutHealth
    } = snapshotRecordWithExtras;
    void _omittedRemoteHealth;
    const remoteFocusSessions = Array.isArray(rawRemoteFocusSessions)
      ? sanitizeFocusSessions(rawRemoteFocusSessions)
      : undefined;

    const mergedSnapshot: AppState = {
      ...snapshotWithoutHealth,
      dailyLogs: stripRawHealthFieldsFromDailyLogs(snapshotWithoutHealth.dailyLogs),
      privacy: {
        ...basePriv,
        appPin: undefined,
        pinHash: effectivePinHash || undefined,
        pinEnabled: Boolean(effectivePinHash),
        biometricEnabled: Boolean(basePriv.biometricEnabled),
        hideFinancialAmounts: Boolean(basePriv.hideFinancialAmounts),
        localOnlyMode: basePriv.localOnlyMode ?? true,
      },
    };

    return {
      ownerId: String(data.ownerId || user.uid),
      schemaVersion: Number.isFinite(Number(data.schemaVersion)) ? Number(data.schemaVersion) : 1,
      userName: String(data.userName || ''),
      deviceLabel: String(data.deviceLabel || ''),
      appPin: undefined,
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
      ...(remoteFocusSessions ? { focusSessions: remoteFocusSessions } : {}),
      updatedAtIso: extractIsoTimestamp(data.updatedAt),
    };
  } catch {
    return null;
  }
}

export async function pullJournalFromCloud(
  user: CloudUserProfile
): Promise<CloudSnapshotRecord | null> {
  if (!readIsProStored()) return null;
  if (!db) return null;
  await ensureAuthReadyForFirestore(user.uid);
  const primaryPath = `${CLOUD_SYNC_COLLECTION}/${user.uid}`;
  const primaryRef = doc(db, CLOUD_SYNC_COLLECTION, user.uid);
  try {
    const snap = await getDocWithRetry(primaryRef, 2, 20_000);
    if (snap.exists()) {
      return parseCloudSnapshotDoc(user, snap.data() as Record<string, unknown>);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, primaryPath);
  }

  // Seamless one-time fallback read from legacy userSync/{uid} collection
  try {
    const legacyRef = doc(db, LEGACY_CLOUD_SYNC_COLLECTION, user.uid);
    const legacySnap = await withFirestoreTimeout(
      getDocFromServer(legacyRef),
      8_000,
      'get-legacy'
    );
    if (legacySnap.exists()) {
      return parseCloudSnapshotDoc(user, legacySnap.data() as Record<string, unknown>);
    }
  } catch {
    // Ignore if legacy collection is not configured on custom user projects
  }

  return null;
}

export async function deleteUserCloudSnapshot(user: CloudUserProfile): Promise<void> {
  if (!db || !user?.uid) return;
  try {
    await deleteDoc(doc(db, CLOUD_SYNC_COLLECTION, user.uid));
  } catch {
    // Ignore if document does not exist or offline
  }
  try {
    await deleteDoc(doc(db, LEGACY_CLOUD_SYNC_COLLECTION, user.uid));
  } catch {
    // Ignore if legacy collection does not exist or has no document
  }
}

export function subscribeCloudSnapshot(
  user: CloudUserProfile,
  onRemoteRecord: (record: CloudSnapshotRecord | null, hasPendingWrites: boolean) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!readIsProStored() || !db) {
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
