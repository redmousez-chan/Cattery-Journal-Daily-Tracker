import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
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
  type Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { AppState } from '../types/journal';

let appInstance: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;

try {
  if (firebaseConfig && firebaseConfig.apiKey && firebaseConfig.projectId) {
    appInstance = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
    authInstance = getAuth(appInstance);
    try {
      dbInstance = initializeFirestore(
        appInstance,
        {
          experimentalForceLongPolling: true,
        },
        firebaseConfig.firestoreDatabaseId
      );
    } catch {
      dbInstance = getFirestore(appInstance, firebaseConfig.firestoreDatabaseId);
    }
  }
} catch {
  appInstance = null;
  authInstance = null;
  dbInstance = null;
}

export const isFirebaseCloudConfigured = Boolean(appInstance && authInstance && dbInstance);
export const auth = authInstance;
export const db = dbInstance;

export const CLOUD_SYNC_COLLECTION = 'userSync';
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

// Validate Firestore connectivity once at startup
async function testConnection() {
  if (!db) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  const probe = () => getDocFromServer(doc(db!, 'test', 'connection'));
  try {
    await probe();
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      try {
        await probe();
      } catch (retryError) {
        if (retryError instanceof Error && retryError.message.includes('the client is offline')) {
          console.error('Please check your Firebase configuration.');
        }
      }
    }
  }
}
void testConnection();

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

export function getCurrentCloudUser(): CloudUserProfile | null {
  return auth ? toCloudUserProfile(auth.currentUser) : null;
}

export function subscribeCloudAuth(
  callback: (user: CloudUserProfile | null) => void
): Unsubscribe {
  if (!auth) {
    callback(null);
    return () => {};
  }
  return onAuthStateChanged(auth, (user) => {
    callback(toCloudUserProfile(user));
  });
}

export async function signInCloudGoogle(): Promise<CloudUserProfile> {
  if (!auth) {
    throw new Error('Cloud sync is not configured in this environment. Local device storage remains active.');
  }
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({
    prompt: 'select_account',
  });
  const result = await signInWithPopup(auth, provider);
  const profile = toCloudUserProfile(result.user);
  if (!profile) {
    throw new Error('Could not complete Google Sign-In.');
  }
  return profile;
}

export async function signOutCloud(): Promise<void> {
  if (!auth) return;
  await signOut(auth);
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
  // Exclude volatile transient metadata from nested snapshot to prevent sync loops
  const cleanState: Partial<AppState> = {
    ...appState,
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
    goalsCount: Math.min(10000, Math.max(0, Math.floor(appState.goals.length))),
    entriesCount: Math.min(100000, Math.max(0, Math.floor(appState.bujoEntries.length))),
    catsCount: Math.min(1000, Math.max(0, Math.floor(appState.cats.length))),
    transactionsCount: Math.min(100000, Math.max(0, Math.floor(appState.transactions.length))),
  };

  const userName = (appState.userName || user.displayName || 'Cattery User').slice(0, 100);
  const deviceLabel = getDeviceLabel().slice(0, 120);
  const snapshot = buildSanitizedSnapshot(appState);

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

export async function pullJournalFromCloud(
  user: CloudUserProfile
): Promise<CloudSnapshotRecord | null> {
  if (!db) return null;
  const path = `${CLOUD_SYNC_COLLECTION}/${user.uid}`;
  const docRef = doc(db, CLOUD_SYNC_COLLECTION, user.uid);
  try {
    const snap = await getDoc(docRef);
    if (!snap.exists()) return null;
    const data = snap.data();
    if (!data?.snapshot || typeof data.snapshot !== 'object') return null;
    return {
      ownerId: String(data.ownerId || user.uid),
      schemaVersion: Number(data.schemaVersion || 1),
      userName: String(data.userName || ''),
      deviceLabel: String(data.deviceLabel || ''),
      stats: {
        goalsCount: Number(data.stats?.goalsCount || 0),
        entriesCount: Number(data.stats?.entriesCount || 0),
        catsCount: Number(data.stats?.catsCount || 0),
        transactionsCount: Number(data.stats?.transactionsCount || 0),
      },
      snapshot: data.snapshot as AppState,
      updatedAtIso: extractIsoTimestamp(data.updatedAt),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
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
      if (!snap.exists()) {
        onRemoteRecord(null, snap.metadata.hasPendingWrites);
        return;
      }
      const data = snap.data();
      if (!data?.snapshot || typeof data.snapshot !== 'object') {
        onRemoteRecord(null, snap.metadata.hasPendingWrites);
        return;
      }
      onRemoteRecord(
        {
          ownerId: String(data.ownerId || user.uid),
          schemaVersion: Number(data.schemaVersion || 1),
          userName: String(data.userName || ''),
          deviceLabel: String(data.deviceLabel || ''),
          stats: {
            goalsCount: Number(data.stats?.goalsCount || 0),
            entriesCount: Number(data.stats?.entriesCount || 0),
            catsCount: Number(data.stats?.catsCount || 0),
            transactionsCount: Number(data.stats?.transactionsCount || 0),
          },
          snapshot: data.snapshot as AppState,
          updatedAtIso: extractIsoTimestamp(data.updatedAt),
        },
        snap.metadata.hasPendingWrites
      );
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
