import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  auth,
  db,
  getActiveFirebaseConfig,
  handleFirestoreError,
  OperationType,
  type CloudUserProfile,
  type FirestoreErrorInfo,
} from './firebaseCloudSync';
import {
  extractContributionAmount,
  normalizeMemberColorHex,
} from '../utils/familyMemberColors';
import { getFamilyGoalPeriodKey, getFamilyGoalPeriodStatus } from '../utils/goalPeriod';
import {
  formatCalendarDateKey,
  getLogicalTodayDate,
  getLogicalTodayKey,
} from '../utils/logicalDate';
import type {
  AppLanguage,
  CatCoat,
  FamilyCheerMessage,
  FamilyJoinRequest,
  FamilyMemberProfile,
  FamilyPrivacySettings,
  FamilyRoom,
  FamilySharedGoal,
  LifeDimension,
  PendingFamilyJoinState,
  SecretCatId,
} from '../types/journal';

export const FAMILY_ROOMS_COLLECTION = 'familyRooms';
export const FAMILY_INVITES_COLLECTION = 'familyInvites';
export const FAMILY_JOIN_REQUESTS_SUBCOLLECTION = 'joinRequests';
export const MAX_FAMILY_MEMBERS = 7;

export function getApprovedFamilyMembers(room: FamilyRoom | null | undefined): FamilyMemberProfile[] {
  if (!room) return [];
  return Object.values(room.members || {}).filter((m) => m && m.status !== 'pending');
}

export function getApprovedFamilyMemberCount(room: FamilyRoom | null | undefined): number {
  if (!room) return 0;
  const approvedList = getApprovedFamilyMembers(room);
  return approvedList.length > 0 ? approvedList.length : (room.memberIds || []).length;
}

export const DEFAULT_FAMILY_PRIVACY: FamilyPrivacySettings = {
  shareMood: true,
  shareRestDay: true,
  shareSharedGoals: true,
  shareFamilyCalendarAndList: true,
  shareCatsHighlight: true,
};

export const FAMILY_SECRET_CAT_IDS: SecretCatId[] = [
  'secret_harmony_twins',
  'secret_cozy_homemaker',
  'secret_active_buddy',
];

export const FAMILY_AVATAR_OPTIONS = [
  '🐱',
  '🦊',
  '🐰',
  '🐻',
  '🐼',
  '🐨',
  '🐥',
  '🌿',
  '🌻',
  '🍓',
  '💛',
  '🌙',
];

const INVITE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateInviteCode(length = 6): string {
  let code = '';
  for (let i = 0; i < length; i += 1) {
    code += INVITE_ALPHABET.charAt(Math.floor(Math.random() * INVITE_ALPHABET.length));
  }
  return code;
}

export function normalizeInviteCode(raw: string): string {
  return String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 12);
}

function extractFirestoreErrorCode(error: unknown): string {
  if (error && typeof error === 'object' && 'code' in error) {
    const code = String((error as { code?: unknown }).code || '').trim();
    if (code) return code;
  }
  const msg = error instanceof Error ? error.message : String(error || '');
  if (/permission[-_\s]?denied|missing or insufficient permissions/i.test(msg)) {
    return 'permission-denied';
  }
  if (/not[-_\s]?found|database .* does not exist/i.test(msg)) {
    return 'not-found';
  }
  if (/unavailable|client is offline|network|failed to get document because the client is offline/i.test(msg)) {
    return 'unavailable';
  }
  if (/unauthenticated/i.test(msg)) {
    return 'unauthenticated';
  }
  if (/deadline[-_\s]?exceeded|timeout/i.test(msg)) {
    return 'deadline-exceeded';
  }
  if (/failed[-_\s]?precondition/i.test(msg)) {
    return 'failed-precondition';
  }
  return 'unknown';
}

function logAndThrowFamilyFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string,
  action: { th: string; en: string },
  language: AppLanguage = 'th',
  extraHint?: { th: string; en: string }
): never {
  const isEn = language === 'en';
  const actionText = isEn ? action.en : action.th;
  const currentUser = auth?.currentUser;
  const activeCfg = getActiveFirebaseConfig();
  const code = extractFirestoreErrorCode(error);
  const rawMessage = error instanceof Error ? error.message : String(error || '');

  const errInfo: FirestoreErrorInfo = {
    error: rawMessage,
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
  console.error('Firestore Error: ', JSON.stringify(errInfo), {
    projectId: activeCfg.projectId,
    databaseId: activeCfg.databaseId,
  });

  const isDev = Boolean(import.meta.env.DEV);
  const diag = isEn
    ? `Project: ${activeCfg.projectId || '-'} · DB: ${activeCfg.databaseId}`
    : `โปรเจกต์: ${activeCfg.projectId || '-'} · DB: ${activeCfg.databaseId}`;
  const rawSuffix = rawMessage ? ` | ${rawMessage.slice(0, 180)}` : '';
  const devTail = isDev ? ` [${code}]${rawSuffix} (${diag})` : '';

  if (code === 'permission-denied') {
    const verifyHint =
      currentUser && !currentUser.emailVerified
        ? isEn
          ? ' (Please verify your Google account email first)'
          : ' (กรุณายืนยันอีเมลของบัญชี Google ก่อนใช้งาน)'
        : '';
    const detail = extraHint
      ? isEn
        ? extraHint.en
        : extraHint.th
      : isEn
      ? 'Permission denied. Please check your sign-in status and try again.'
      : 'ยังไม่มีสิทธิ์ดำเนินการนี้ กรุณาตรวจสอบการเข้าสู่ระบบแล้วลองใหม่อีกครั้ง';
    throw new Error(`${actionText}${verifyHint} — ${detail}${devTail}`);
  }

  if (code === 'not-found') {
    throw new Error(
      isEn
        ? `${actionText} — Requested data was not found on the server. Please try again.${devTail}`
        : `${actionText} — ไม่พบข้อมูลที่ต้องการบนเซิร์ฟเวอร์ กรุณาลองใหม่อีกครั้ง${devTail}`
    );
  }

  if (code === 'unavailable' || code === 'deadline-exceeded') {
    throw new Error(
      isEn
        ? `${actionText} — Could not connect to the server. Please check your internet connection and try again.${devTail}`
        : `${actionText} — ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่อีกครั้ง${devTail}`
    );
  }

  if (code === 'unauthenticated') {
    throw new Error(
      isEn
        ? `${actionText} — Your Google session expired. Please sign out and sign in again.${devTail}`
        : `${actionText} — เซสชัน Google หมดอายุ กรุณาออกจากระบบแล้วเข้าสู่ระบบใหม่${devTail}`
    );
  }

  throw new Error(
    isEn
      ? `${actionText}. Please try again.${devTail}`
      : `${actionText} กรุณาลองใหม่อีกครั้ง${devTail}`
  );
}

export function generateRoomId(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `fam_${Date.now().toString(36)}_${rand}`;
}

export function evaluateUnlockedFamilySecretCats(
  room: Pick<FamilyRoom, 'unlockedFamilySecretCats' | 'coopStats'>
): SecretCatId[] {
  const unlocked = new Set<SecretCatId>(room.unlockedFamilySecretCats || []);
  const streakDays = Math.max(0, Number(room.coopStats?.streakDays || 0));
  const choreCheckIns = Math.max(0, Number(room.coopStats?.choreCheckIns || 0));
  const activeCheckIns = Math.max(0, Number(room.coopStats?.activeCheckIns || 0));

  // 1. Harmony Twins: 7 consecutive days of co-op family goals
  if (streakDays >= 7) {
    unlocked.add('secret_harmony_twins');
  }
  // 2. Cozy Homemaker Cat: 15 household/chore co-op check-ins
  if (choreCheckIns >= 15) {
    unlocked.add('secret_cozy_homemaker');
  }
  // 3. Active Buddy Cat: 10 exercise/walking/running co-op check-ins
  if (activeCheckIns >= 10) {
    unlocked.add('secret_active_buddy');
  }

  return Array.from(unlocked).slice(0, 10);
}

function extractIsoTimestamp(ts: unknown): string {
  if (ts && typeof (ts as Timestamp).toDate === 'function') {
    return (ts as Timestamp).toDate().toISOString();
  }
  if (typeof ts === 'string' && ts.trim()) return ts;
  return new Date().toISOString();
}

function sanitizeMemberProfile(
  profile: FamilyMemberProfile,
  language: AppLanguage = 'th'
): FamilyMemberProfile {
  const defaultMemberName = language === 'en' ? 'Family Member' : 'สมาชิกบ้านแมว';
  const privacy: FamilyPrivacySettings = {
    shareMood: Boolean(profile.privacy?.shareMood),
    shareRestDay: Boolean(profile.privacy?.shareRestDay),
    shareSharedGoals: Boolean(profile.privacy?.shareSharedGoals),
    shareFamilyCalendarAndList: profile.privacy?.shareFamilyCalendarAndList ?? true,
    shareCatsHighlight: Boolean(profile.privacy?.shareCatsHighlight),
  };
  const clean: FamilyMemberProfile = {
    uid: String(profile.uid || '').slice(0, 128),
    displayName:
      String(profile.displayName || defaultMemberName).trim().slice(0, 60) || defaultMemberName,
    avatarEmoji: String(profile.avatarEmoji || '🐱').slice(0, 16) || '🐱',
    role: profile.role === 'owner' ? 'owner' : 'member',
    status: profile.status === 'pending' ? 'pending' : 'approved',
    joinedAt: profile.joinedAt || new Date().toISOString(),
    privacy,
    lastActiveAt: profile.lastActiveAt || new Date().toISOString(),
  };
  const safeColor = normalizeMemberColorHex(profile.memberColor);
  if (safeColor) {
    clean.memberColor = safeColor;
  }
  if (privacy.shareMood) {
    if (profile.todayDate) clean.todayDate = profile.todayDate;
    if (profile.todayMoodScore) clean.todayMoodScore = profile.todayMoodScore;
    if (profile.todayMoodLabel) clean.todayMoodLabel = String(profile.todayMoodLabel).slice(0, 60);
  }
  if (privacy.shareRestDay && typeof profile.todayRestDay === 'boolean') {
    if (profile.todayDate) clean.todayDate = profile.todayDate;
    clean.todayRestDay = profile.todayRestDay;
  }
  if (privacy.shareCatsHighlight) {
    if (typeof profile.activeCatsCount === 'number') {
      clean.activeCatsCount = Math.max(0, Math.min(500, Math.floor(profile.activeCatsCount)));
    }
    if (profile.favoriteCatCoat) {
      clean.favoriteCatCoat = profile.favoriteCatCoat;
    }
  }
  return clean;
}

function stripUndefinedDeep<T>(value: T): T {
  if (value === undefined || value === null) return null as unknown as T;
  if (typeof value === 'number') {
    return (Number.isFinite(value) ? value : 0) as unknown as T;
  }
  if (Array.isArray(value)) {
    return value
      .filter((v) => v !== undefined)
      .map((v) => stripUndefinedDeep(v)) as unknown as T;
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v === undefined) continue;
      out[k] = stripUndefinedDeep(v);
    }
    return out as T;
  }
  return value;
}

export function hydrateRoomDoc(
  data: Record<string, unknown>,
  language: AppLanguage = 'th'
): FamilyRoom {
  const safeData = data && typeof data === 'object' && !Array.isArray(data) ? data : {};
  const rawGoals = Array.isArray(safeData.sharedGoals)
    ? (safeData.sharedGoals.filter(
        (item): item is FamilySharedGoal => Boolean(item && typeof item === 'object')
      ) as FamilySharedGoal[])
    : [];
  const rawCheers = Array.isArray(safeData.cheers)
    ? (safeData.cheers.filter(
        (item): item is FamilyCheerMessage => Boolean(item && typeof item === 'object')
      ) as FamilyCheerMessage[])
    : [];
  const rawMembers =
    safeData.members && typeof safeData.members === 'object' && !Array.isArray(safeData.members)
      ? (safeData.members as Record<string, FamilyMemberProfile>)
      : {};
  const rawMemberIds = Array.isArray(safeData.memberIds)
    ? safeData.memberIds.filter((id): id is string => typeof id === 'string' && id.length > 0)
    : Object.keys(rawMembers);
  const rawUnlocked = Array.isArray(safeData.unlockedFamilySecretCats)
    ? (safeData.unlockedFamilySecretCats.filter(
        (id): id is SecretCatId => typeof id === 'string' && id.length > 0
      ) as SecretCatId[])
    : [];

  return {
    roomId: String(safeData.roomId || ''),
    inviteCode: normalizeInviteCode(String(safeData.inviteCode || '')),
    roomName: String(
      safeData.roomName || (language === 'en' ? 'Our Family Space' : 'บ้านครอบครัวของเรา')
    ),
    ownerId: String(safeData.ownerId || ''),
    memberIds: rawMemberIds,
    members: rawMembers,
    sharedGoals: rawGoals,
    cheers: rawCheers,
    unlockedFamilySecretCats: rawUnlocked,
    totalCoopCheckIns: Math.max(0, Number(safeData.totalCoopCheckIns || 0) || 0),
    totalCheersSent: Math.max(0, Number(safeData.totalCheersSent || 0) || 0),
    completedGoalsCount: Math.max(0, Number(safeData.completedGoalsCount || 0) || 0),
    sharedCalendarItems: Array.isArray(safeData.sharedCalendarItems)
      ? (safeData.sharedCalendarItems.filter(
          (item) => Boolean(item && typeof item === 'object')
        ) as FamilyRoom['sharedCalendarItems'])
      : [],
    sharedHouseList: Array.isArray(safeData.sharedHouseList)
      ? (safeData.sharedHouseList.filter(
          (item) => Boolean(item && typeof item === 'object')
        ) as FamilyRoom['sharedHouseList'])
      : [],
    coopStats:
      safeData.coopStats &&
      typeof safeData.coopStats === 'object' &&
      !Array.isArray(safeData.coopStats)
        ? (safeData.coopStats as FamilyRoom['coopStats'])
        : undefined,
    createdAt: extractIsoTimestamp(safeData.createdAt),
    updatedAt: extractIsoTimestamp(safeData.updatedAt),
  };
}

// ============================================================================
// REAL-TIME CLOUD FIREBASE FAMILY ROOM OPERATIONS
// ============================================================================

export async function createCloudFamilyRoom(
  user: CloudUserProfile,
  roomName: string,
  ownerProfile: FamilyMemberProfile,
  language: AppLanguage = 'th'
): Promise<FamilyRoom> {
  const isEn = language === 'en';
  if (!db) {
    const activeCfg = getActiveFirebaseConfig();
    console.error('[FamilyRoom] Cloud database unavailable:', activeCfg);
    throw new Error(
      import.meta.env.DEV
        ? isEn
          ? `Cloud database is not connected (Project: ${activeCfg.projectId || '-'} · DB: ${activeCfg.databaseId})`
          : `ยังไม่ได้เชื่อมต่อระบบคลาวด์ (โปรเจกต์: ${activeCfg.projectId || '-'} · DB: ${activeCfg.databaseId})`
        : isEn
        ? 'Could not connect to the server right now. Please try again.'
        : 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง'
    );
  }
  const cleanName =
    roomName.trim().slice(0, 80) || (isEn ? 'Our Family Space' : 'บ้านแมวของเรา');
  const roomId = generateRoomId();
  let inviteCode = normalizeInviteCode(generateInviteCode(6));

  // Ensure invite code is unique on the server (up to 3 quick attempts)
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const inviteRef = doc(db, FAMILY_INVITES_COLLECTION, inviteCode);
    try {
      const existingInvite = await getDocFromServer(inviteRef);
      if (!existingInvite.exists()) break;
      inviteCode = normalizeInviteCode(generateInviteCode(6));
    } catch {
      break;
    }
  }

  const sanitizedOwner = sanitizeMemberProfile(
    {
      ...ownerProfile,
      uid: user.uid,
      role: 'owner',
      status: 'approved',
      joinedAt: new Date().toISOString(),
      lastActiveAt: new Date().toISOString(),
    },
    language
  );

  const roomPath = `${FAMILY_ROOMS_COLLECTION}/${roomId}`;
  const invitePath = `${FAMILY_INVITES_COLLECTION}/${inviteCode}`;

  const roomPayload = {
    roomId,
    inviteCode,
    roomName: cleanName,
    ownerId: user.uid,
    memberIds: [user.uid],
    members: {
      [user.uid]: stripUndefinedDeep(sanitizedOwner),
    },
    sharedGoals: [],
    cheers: [],
    unlockedFamilySecretCats: [],
    totalCoopCheckIns: 0,
    totalCheersSent: 0,
    completedGoalsCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const invitePayload = {
    inviteCode,
    roomId,
    roomName: cleanName,
    ownerId: user.uid,
    memberCount: 1,
    createdAt: serverTimestamp(),
  };

  // Atomic batch guarantees /familyRooms/{roomId} and /familyInvites/{inviteCode} are created together
  const batch = writeBatch(db);
  batch.set(doc(db, FAMILY_ROOMS_COLLECTION, roomId), roomPayload);
  batch.set(doc(db, FAMILY_INVITES_COLLECTION, inviteCode), invitePayload);

  try {
    await batch.commit();
  } catch (error) {
    logAndThrowFamilyFirestoreError(
      error,
      OperationType.CREATE,
      `${roomPath} + ${invitePath}`,
      {
        th: 'สร้างบ้านครอบครัวบนคลาวด์ไม่สำเร็จ',
        en: 'Could not create Family Space in the cloud',
      },
      language
    );
  }

  // Confirm /familyInvites/{inviteCode} actually landed on the Firestore server (never fake Live Sync)
  try {
    const verifiedInvite = await getDocFromServer(doc(db, FAMILY_INVITES_COLLECTION, inviteCode));
    if (!verifiedInvite.exists()) {
      const activeCfg = getActiveFirebaseConfig();
      console.error('[FamilyRoom] Invite verification missing on server:', {
        inviteCode,
        projectId: activeCfg.projectId,
        databaseId: activeCfg.databaseId,
      });
      const verifyErr = new Error(
        import.meta.env.DEV
          ? isEn
            ? `Invite code "${inviteCode}" was not saved completely to the cloud. Please try again. (Project: ${
                activeCfg.projectId || '-'
              } · DB: ${activeCfg.databaseId})`
            : `บันทึกรหัสเชิญ "${inviteCode}" ลงระบบคลาวด์ไม่สมบูรณ์ กรุณาลองใหม่อีกครั้ง (โปรเจกต์: ${
                activeCfg.projectId || '-'
              } · DB: ${activeCfg.databaseId})`
          : isEn
          ? `Invite code "${inviteCode}" could not be saved completely. Please try again.`
          : `บันทึกรหัสเชิญ "${inviteCode}" ไม่สมบูรณ์ กรุณาลองใหม่อีกครั้ง`
      );
      verifyErr.name = 'FAMILY_INVITE_VERIFY_ERROR';
      throw verifyErr;
    }
  } catch (error) {
    if (error instanceof Error && error.name === 'FAMILY_INVITE_VERIFY_ERROR') {
      throw error;
    }
    logAndThrowFamilyFirestoreError(
      error,
      OperationType.GET,
      invitePath,
      {
        th: `ยืนยันรหัสเชิญ "${inviteCode}" บนคลาวด์ไม่สำเร็จ`,
        en: `Could not verify invite code "${inviteCode}" on the cloud`,
      },
      language
    );
  }

  const nowIso = new Date().toISOString();
  return {
    roomId,
    inviteCode,
    roomName: cleanName,
    ownerId: user.uid,
    memberIds: [user.uid],
    members: {
      [user.uid]: sanitizedOwner,
    },
    sharedGoals: [],
    cheers: [],
    unlockedFamilySecretCats: [],
    totalCoopCheckIns: 0,
    totalCheersSent: 0,
    completedGoalsCount: 0,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

/**
 * Self-heals missing /familyInvites/{inviteCode} lookup documents for existing Cloud Family Rooms
 * and reports any Firestore permission/connectivity error back to the Host UI.
 */
export async function ensureCloudFamilyInviteDoc(
  user: CloudUserProfile,
  room: FamilyRoom,
  language: AppLanguage = 'th'
): Promise<{ ok: boolean; error?: string }> {
  const isEn = language === 'en';
  if (!db || !user?.uid || !room?.roomId || room.ownerId !== user.uid) {
    return { ok: true };
  }
  const code = normalizeInviteCode(room.inviteCode || '');
  if (code.length < 6) {
    return {
      ok: false,
      error: isEn
        ? 'Family Space invite code is invalid (fewer than 6 characters).'
        : 'รหัสเชิญบ้านครอบครัวไม่สมบูรณ์ (น้อยกว่า 6 ตัวอักษร)',
    };
  }

  const activeCfg = getActiveFirebaseConfig();
  const diag = isEn
    ? `Project: ${activeCfg.projectId || '-'} · DB: ${activeCfg.databaseId}`
    : `โปรเจกต์: ${activeCfg.projectId || '-'} · DB: ${activeCfg.databaseId}`;
  const inviteRef = doc(db, FAMILY_INVITES_COLLECTION, code);
  try {
    const snap = await getDocFromServer(inviteRef);
    if (snap.exists()) return { ok: true };
  } catch (error) {
    const errCode = extractFirestoreErrorCode(error);
    const rawMsg = error instanceof Error ? error.message : String(error || '');
    console.error('[FamilyRoom] Failed to verify familyInvites doc:', code, error);
    return {
      ok: false,
      error: import.meta.env.DEV
        ? isEn
          ? `Failed to verify invite code "${code}" on server [${errCode}]${
              rawMsg ? `: ${rawMsg.slice(0, 120)}` : ''
            } (${diag})`
          : `ตรวจสอบรหัสเชิญ "${code}" บนเซิร์ฟเวอร์ไม่สำเร็จ [${errCode}]${
              rawMsg ? `: ${rawMsg.slice(0, 120)}` : ''
            } (${diag})`
        : isEn
        ? `Unable to verify invite code "${code}" right now. Please try again.`
        : `ไม่สามารถตรวจสอบรหัสเชิญ "${code}" ได้ชั่วคราว กรุณาลองใหม่อีกครั้ง`,
    };
  }

  const defaultRoomName = isEn ? 'Our Family Space' : 'บ้านแมวของเรา';
  const cleanRoomName =
    String(room.roomName || defaultRoomName).trim().slice(0, 80) || defaultRoomName;
  const safeMemberCount = Math.max(
    1,
    Math.min(MAX_FAMILY_MEMBERS, (room.memberIds || []).length || 1)
  );
  try {
    await setDoc(inviteRef, {
      inviteCode: code,
      roomId: room.roomId,
      roomName: cleanRoomName,
      ownerId: user.uid,
      memberCount: safeMemberCount,
      createdAt: serverTimestamp(),
    });
    return { ok: true };
  } catch (error) {
    const errCode = extractFirestoreErrorCode(error);
    const rawMsg = error instanceof Error ? error.message : String(error || '');
    console.error('[FamilyRoom] Could not self-heal familyInvites doc:', code, error);
    return {
      ok: false,
      error: import.meta.env.DEV
        ? isEn
          ? `Invite code "${code}" could not be saved [${errCode}]${
              rawMsg ? `: ${rawMsg.slice(0, 120)}` : ''
            } (${diag})`
          : `ยังไม่ได้บันทึกรหัสเชิญ "${code}" [${errCode}]${
              rawMsg ? `: ${rawMsg.slice(0, 120)}` : ''
            } (${diag})`
        : isEn
        ? `Could not sync invite code "${code}" right now. Please try again.`
        : `ยังไม่สามารถซิงก์รหัสเชิญ "${code}" ได้ชั่วคราว กรุณาลองใหม่อีกครั้ง`,
    };
  }
}

function hydrateJoinRequestDoc(
  data: Record<string, unknown>,
  fallbackRoomId: string,
  fallbackUid: string,
  language: AppLanguage = 'th'
): FamilyJoinRequest {
  const isEn = language === 'en';
  const defaultMemberName = isEn ? 'Family Member' : 'สมาชิกบ้านแมว';
  const defaultRoomName = isEn ? 'Our Family Space' : 'บ้านครอบครัวของเรา';
  const safe = data && typeof data === 'object' && !Array.isArray(data) ? data : {};
  const rawProfile =
    safe.profile && typeof safe.profile === 'object' && !Array.isArray(safe.profile)
      ? (safe.profile as FamilyMemberProfile)
      : ({
          uid: String(safe.uid || fallbackUid),
          displayName: String(safe.displayName || defaultMemberName),
          avatarEmoji: String(safe.avatarEmoji || '🐱'),
          role: 'member',
          status: 'pending',
          joinedAt: extractIsoTimestamp(safe.createdAt),
          privacy: { ...DEFAULT_FAMILY_PRIVACY },
          lastActiveAt: extractIsoTimestamp(safe.updatedAt),
        } as FamilyMemberProfile);

  return {
    uid: String(safe.uid || fallbackUid),
    roomId: String(safe.roomId || fallbackRoomId),
    inviteCode: String(safe.inviteCode || ''),
    roomName: String(safe.roomName || defaultRoomName),
    displayName: String(safe.displayName || rawProfile.displayName || defaultMemberName),
    avatarEmoji: String(safe.avatarEmoji || rawProfile.avatarEmoji || '🐱'),
    status: 'pending',
    profile: rawProfile,
    createdAt: extractIsoTimestamp(safe.createdAt),
    updatedAt: extractIsoTimestamp(safe.updatedAt),
  };
}

export type RequestJoinFamilyResult =
  | { outcome: 'already_member'; room: FamilyRoom }
  | { outcome: 'pending'; pending: PendingFamilyJoinState };

/**
 * Host Approval Join Flow:
 * Validates the 6-character invite code and submits a pending join request under
 * /familyRooms/{roomId}/joinRequests/{uid} without granting read/write access to the room.
 * If the user is already an approved member/owner of that room, reconnects them directly.
 */
export async function requestJoinCloudFamilyRoomByCode(
  user: CloudUserProfile,
  rawInviteCode: string,
  memberProfile: FamilyMemberProfile,
  language: AppLanguage = 'th'
): Promise<RequestJoinFamilyResult> {
  const isEn = language === 'en';
  if (!db) {
    const activeCfg = getActiveFirebaseConfig();
    console.error('[FamilyRoom] Cloud database unavailable for join:', activeCfg);
    throw new Error(
      import.meta.env.DEV
        ? isEn
          ? `Cloud database is not connected (Project: ${activeCfg.projectId || '-'} · DB: ${activeCfg.databaseId})`
          : `ยังไม่ได้เชื่อมต่อระบบคลาวด์ (โปรเจกต์: ${activeCfg.projectId || '-'} · DB: ${activeCfg.databaseId})`
        : isEn
        ? 'Could not connect to the server right now. Please try again.'
        : 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง'
    );
  }
  const code = normalizeInviteCode(rawInviteCode);
  if (code.length < 6) {
    throw new Error(
      isEn
        ? 'Please enter a Family Space invite code of at least 6 characters.'
        : 'กรุณากรอกรหัสบ้านครอบครัวอย่างน้อย 6 ตัวอักษร'
    );
  }

  const activeCfg = getActiveFirebaseConfig();
  const invitePath = `${FAMILY_INVITES_COLLECTION}/${code}`;
  let roomId = '';
  const defaultRoomName = isEn ? 'Our Family Space' : 'บ้านครอบครัวของเรา';
  let roomName = defaultRoomName;
  let ownerId = '';
  let inviteMemberCount: number | null = null;
  try {
    // Always query server directly so stale offline cache cannot mask a newly created invite code
    const inviteSnap = await getDocFromServer(doc(db, FAMILY_INVITES_COLLECTION, code));
    if (!inviteSnap.exists()) {
      console.error('[FamilyRoom] Invite code not found:', {
        code,
        projectId: activeCfg.projectId,
        databaseId: activeCfg.databaseId,
      });
      const notFoundErr = new Error(
        import.meta.env.DEV
          ? isEn
            ? `No Family Space found for code "${code}". Please check the code again. (Project: ${
                activeCfg.projectId || '-'
              } · DB: ${activeCfg.databaseId})`
            : `ไม่พบบ้านครอบครัวจากรหัส "${code}" กรุณาตรวจสอบรหัสอีกครั้ง (โปรเจกต์: ${
                activeCfg.projectId || '-'
              } · DB: ${activeCfg.databaseId})`
          : isEn
          ? `No Family Space found for code "${code}". Please check the code and try again.`
          : `ไม่พบบ้านครอบครัวจากรหัส "${code}" กรุณาตรวจสอบรหัสอีกครั้ง`
      );
      notFoundErr.name = 'FAMILY_INVITE_NOT_FOUND';
      throw notFoundErr;
    }
    const invData = inviteSnap.data() || {};
    roomId = String(invData.roomId || '').trim();
    roomName =
      String(invData.roomName || defaultRoomName)
        .trim()
        .slice(0, 80) || defaultRoomName;
    ownerId = String(invData.ownerId || '').trim();
    if (typeof invData.memberCount === 'number' && Number.isFinite(invData.memberCount)) {
      inviteMemberCount = Math.floor(invData.memberCount);
    }
  } catch (error) {
    if (error instanceof Error && error.name === 'FAMILY_INVITE_NOT_FOUND') {
      throw error;
    }
    logAndThrowFamilyFirestoreError(
      error,
      OperationType.GET,
      invitePath,
      {
        th: `ตรวจสอบรหัสบ้าน "${code}" ไม่สำเร็จ`,
        en: `Could not verify invite code "${code}"`,
      },
      language
    );
  }

  if (!roomId) {
    throw new Error(
      isEn
        ? `Invite code "${code}" data is incomplete (missing roomId).`
        : `ข้อมูลรหัสเชิญ "${code}" ไม่สมบูรณ์ (ไม่พบ roomId)`
    );
  }

  // If the user is already the Host or an already-approved member of this house, reconnect cleanly
  const roomRef = doc(db, FAMILY_ROOMS_COLLECTION, roomId);
  try {
    const existingRoomSnap = await getDocFromServer(roomRef);
    if (existingRoomSnap.exists()) {
      const hydrated = hydrateRoomDoc(existingRoomSnap.data() as Record<string, unknown>, language);
      if (hydrated.ownerId === user.uid || hydrated.memberIds.includes(user.uid)) {
        return { outcome: 'already_member', room: hydrated };
      }
    }
  } catch {
    // Expected PERMISSION_DENIED for non-members (zero-trust isolation) — proceed to check quota & submit pending request
  }

  if (ownerId && ownerId === user.uid) {
    throw new Error(
      isEn ? 'You are already the host of this Family Space.' : 'คุณเป็นเจ้าของบ้านหลังนี้อยู่แล้ว'
    );
  }

  if (inviteMemberCount !== null && inviteMemberCount >= MAX_FAMILY_MEMBERS) {
    throw new Error(
      isEn
        ? 'This Family Space is full (7/7 members) and cannot accept more members.'
        : 'บ้านนี้มีสมาชิกครบ 7 คนแล้ว ไม่สามารถเข้าร่วมเพิ่มได้'
    );
  }

  const nowIso = new Date().toISOString();
  const sanitizedMember = sanitizeMemberProfile(
    {
      ...memberProfile,
      uid: user.uid,
      role: 'member',
      status: 'pending',
      joinedAt: nowIso,
      lastActiveAt: nowIso,
    },
    language
  );

  const requestPath = `${FAMILY_ROOMS_COLLECTION}/${roomId}/${FAMILY_JOIN_REQUESTS_SUBCOLLECTION}/${user.uid}`;
  const requestRef = doc(
    db,
    FAMILY_ROOMS_COLLECTION,
    roomId,
    FAMILY_JOIN_REQUESTS_SUBCOLLECTION,
    user.uid
  );

  // If a prior request doc exists from this user, return pending cleanly
  try {
    const existingReq = await getDocFromServer(requestRef);
    if (existingReq.exists()) {
      return {
        outcome: 'pending',
        pending: {
          roomId,
          inviteCode: code,
          roomName,
          requestedAt: extractIsoTimestamp(existingReq.data()?.createdAt),
        },
      };
    }
  } catch {
    // Ignore if unreadable/missing
  }

  try {
    await setDoc(requestRef, {
      uid: user.uid,
      roomId,
      inviteCode: code,
      roomName,
      displayName: sanitizedMember.displayName,
      avatarEmoji: sanitizedMember.avatarEmoji,
      status: 'pending',
      profile: stripUndefinedDeep(sanitizedMember),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    logAndThrowFamilyFirestoreError(
      error,
      OperationType.CREATE,
      requestPath,
      {
        th: 'ส่งคำขอเข้าร่วมบ้านไม่สำเร็จ',
        en: 'Could not send join request',
      },
      language,
      {
        th: 'อาจเกิดจากบ้านมีสมาชิกครบ 7 คนแล้ว หรือบัญชียังไม่ได้ยืนยันอีเมล กรุณาตรวจสอบแล้วลองใหม่อีกครั้ง',
        en: 'This Family Space may already be full (7/7 members) or your email is not verified yet. Please check and try again.',
      }
    );
  }

  return {
    outcome: 'pending',
    pending: {
      roomId,
      inviteCode: code,
      roomName,
      requestedAt: nowIso,
    },
  };
}

export async function joinCloudFamilyRoomByCode(
  user: CloudUserProfile,
  rawInviteCode: string,
  memberProfile: FamilyMemberProfile,
  language: AppLanguage = 'th'
): Promise<FamilyRoom> {
  const res = await requestJoinCloudFamilyRoomByCode(user, rawInviteCode, memberProfile, language);
  if (res.outcome === 'already_member') {
    return res.room;
  }
  throw new Error(
    language === 'en'
      ? 'Join request sent. Waiting for host approval.'
      : 'ส่งคำขอเข้าร่วมแล้ว รอเจ้าของบ้านอนุมัติ'
  );
}

export async function cancelCloudFamilyJoinRequest(
  roomId: string,
  uid: string
): Promise<void> {
  if (!db || !roomId || !uid) return;
  const requestPath = `${FAMILY_ROOMS_COLLECTION}/${roomId}/${FAMILY_JOIN_REQUESTS_SUBCOLLECTION}/${uid}`;
  try {
    await deleteDoc(
      doc(db, FAMILY_ROOMS_COLLECTION, roomId, FAMILY_JOIN_REQUESTS_SUBCOLLECTION, uid)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, requestPath);
  }
}

export async function getCloudFamilyRoomIfMember(roomId: string): Promise<FamilyRoom | null> {
  if (!db || !roomId) return null;
  try {
    const snap = await getDoc(doc(db, FAMILY_ROOMS_COLLECTION, roomId));
    if (!snap.exists()) return null;
    return hydrateRoomDoc(snap.data() as Record<string, unknown>);
  } catch {
    return null;
  }
}

export function subscribeMyPendingFamilyJoinRequest(
  roomId: string,
  uid: string,
  onStatusChange: (req: FamilyJoinRequest | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!db || !roomId || !uid) return () => {};
  const requestPath = `${FAMILY_ROOMS_COLLECTION}/${roomId}/${FAMILY_JOIN_REQUESTS_SUBCOLLECTION}/${uid}`;
  const reqRef = doc(
    db,
    FAMILY_ROOMS_COLLECTION,
    roomId,
    FAMILY_JOIN_REQUESTS_SUBCOLLECTION,
    uid
  );
  return onSnapshot(
    reqRef,
    (snap) => {
      if (!snap.exists()) {
        onStatusChange(null);
        return;
      }
      onStatusChange(
        hydrateJoinRequestDoc(snap.data() as Record<string, unknown>, roomId, uid)
      );
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, requestPath);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeCloudFamilyJoinRequests(
  roomId: string,
  onUpdate: (requests: FamilyJoinRequest[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!db || !roomId) return () => {};
  const path = `${FAMILY_ROOMS_COLLECTION}/${roomId}/${FAMILY_JOIN_REQUESTS_SUBCOLLECTION}`;
  const q = query(
    collection(db, FAMILY_ROOMS_COLLECTION, roomId, FAMILY_JOIN_REQUESTS_SUBCOLLECTION),
    limit(25)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) =>
          hydrateJoinRequestDoc(d.data() as Record<string, unknown>, roomId, d.id)
        )
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      onUpdate(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function approveCloudFamilyJoinRequest(
  room: FamilyRoom,
  request: FamilyJoinRequest,
  language: AppLanguage = 'th'
): Promise<FamilyMemberProfile> {
  const isEn = language === 'en';
  if (!db || !room?.roomId || !request?.uid) {
    throw new Error(
      isEn
        ? 'Could not connect to the server right now. Please try again.'
        : 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง'
    );
  }
  const currentCount = getApprovedFamilyMemberCount(room);
  const alreadyMember = (room.memberIds || []).includes(request.uid);
  if (!alreadyMember && currentCount >= MAX_FAMILY_MEMBERS) {
    throw new Error(
      isEn
        ? 'Member limit reached (7/7). Please remove an existing member before approving a new one.'
        : 'สมาชิกครบ 7/7 คนแล้ว ลบสมาชิกเก่าออกก่อนจึงจะอนุมัติคนใหม่ได้'
    );
  }

  const nowIso = new Date().toISOString();
  const approvedProfile = sanitizeMemberProfile(
    {
      ...(request.profile || ({} as FamilyMemberProfile)),
      uid: request.uid,
      displayName:
        request.displayName ||
        request.profile?.displayName ||
        (isEn ? 'Family Member' : 'สมาชิกบ้านแมว'),
      avatarEmoji: request.avatarEmoji || request.profile?.avatarEmoji || '🐱',
      role: 'member',
      status: 'approved',
      joinedAt: nowIso,
      lastActiveAt: nowIso,
      privacy: request.profile?.privacy || { ...DEFAULT_FAMILY_PRIVACY },
    },
    language
  );

  const roomRef = doc(db, FAMILY_ROOMS_COLLECTION, room.roomId);
  const reqRef = doc(
    db,
    FAMILY_ROOMS_COLLECTION,
    room.roomId,
    FAMILY_JOIN_REQUESTS_SUBCOLLECTION,
    request.uid
  );
  const roomPath = `${FAMILY_ROOMS_COLLECTION}/${room.roomId}`;
  const nextMemberCount = alreadyMember
    ? Math.min(MAX_FAMILY_MEMBERS, (room.memberIds || []).length)
    : Math.min(MAX_FAMILY_MEMBERS, (room.memberIds || []).length + 1);

  let inviteRefToSync: ReturnType<typeof doc> | null = null;
  const normalizedApproveCode = normalizeInviteCode(room.inviteCode || '');
  if (normalizedApproveCode.length >= 6) {
    try {
      const candidateRef = doc(db, FAMILY_INVITES_COLLECTION, normalizedApproveCode);
      const invSnap = await getDoc(candidateRef);
      if (invSnap.exists()) {
        inviteRefToSync = candidateRef;
      }
    } catch {
      // Proceed without invite sync if invite lookup fails
    }
  }

  const batch = writeBatch(db);
  batch.update(roomRef, {
    memberIds: arrayUnion(request.uid),
    [`members.${request.uid}`]: stripUndefinedDeep(approvedProfile),
    updatedAt: serverTimestamp(),
  });
  batch.delete(reqRef);
  if (inviteRefToSync) {
    batch.update(inviteRefToSync, { memberCount: nextMemberCount });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, roomPath);
  }

  return approvedProfile;
}

export async function removeCloudFamilyMember(
  room: FamilyRoom,
  targetUid: string,
  language: AppLanguage = 'th'
): Promise<void> {
  const isEn = language === 'en';
  if (!db || !room?.roomId || !targetUid) return;
  if (targetUid === room.ownerId) {
    const ownerErr = new Error(
      isEn
        ? 'The host cannot be removed from the member list.'
        : 'ไม่สามารถลบเจ้าของบ้านออกจากรายชื่อสมาชิกได้'
    );
    ownerErr.name = 'FAMILY_OWNER_IMMUTABLE';
    throw ownerErr;
  }

  const roomPath = `${FAMILY_ROOMS_COLLECTION}/${room.roomId}`;
  const roomRef = doc(db, FAMILY_ROOMS_COLLECTION, room.roomId);
  const normalizedRemoveCode = normalizeInviteCode(room.inviteCode || '');
  const inviteCandidateRef =
    normalizedRemoveCode.length >= 6
      ? doc(db, FAMILY_INVITES_COLLECTION, normalizedRemoveCode)
      : null;

  try {
    await runTransaction(db, async (tx) => {
      const roomSnap = await tx.get(roomRef);
      if (!roomSnap.exists()) return;
      const inviteSnap = inviteCandidateRef ? await tx.get(inviteCandidateRef) : null;

      const liveRoom = hydrateRoomDoc(roomSnap.data() as Record<string, unknown>, language);
      if (targetUid === liveRoom.ownerId) {
        const ownerErr = new Error(
          isEn
            ? 'The host cannot be removed from the member list.'
            : 'ไม่สามารถลบเจ้าของบ้านออกจากรายชื่อสมาชิกได้'
        );
        ownerErr.name = 'FAMILY_OWNER_IMMUTABLE';
        throw ownerErr;
      }
      if (!(liveRoom.memberIds || []).includes(targetUid)) return;
      const remainingMemberIds = (liveRoom.memberIds || []).filter((id) => id !== targetUid);
      if (remainingMemberIds.length === 0) return;

      tx.update(roomRef, {
        memberIds: arrayRemove(targetUid),
        [`members.${targetUid}`]: deleteField(),
        updatedAt: serverTimestamp(),
      });
      if (inviteCandidateRef && inviteSnap?.exists()) {
        tx.update(inviteCandidateRef, { memberCount: remainingMemberIds.length });
      }
    });
  } catch (error) {
    if (error instanceof Error && error.name === 'FAMILY_OWNER_IMMUTABLE') {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, roomPath);
  }
}

export async function rejectCloudFamilyJoinRequest(
  roomId: string,
  requesterUid: string
): Promise<void> {
  if (!db || !roomId || !requesterUid) return;
  const reqPath = `${FAMILY_ROOMS_COLLECTION}/${roomId}/${FAMILY_JOIN_REQUESTS_SUBCOLLECTION}/${requesterUid}`;
  try {
    await deleteDoc(
      doc(
        db,
        FAMILY_ROOMS_COLLECTION,
        roomId,
        FAMILY_JOIN_REQUESTS_SUBCOLLECTION,
        requesterUid
      )
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, reqPath);
  }
}

export async function findUserCloudFamilyRoom(
  user: CloudUserProfile
): Promise<FamilyRoom | null> {
  if (!db) return null;
  const path = FAMILY_ROOMS_COLLECTION;
  try {
    const q = query(
      collection(db, FAMILY_ROOMS_COLLECTION),
      where('memberIds', 'array-contains', user.uid)
    );
    const snap = await getDocs(q);
    if (snap.empty) return null;
    const first = snap.docs[0];
    return hydrateRoomDoc(first.data() as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribeCloudFamilyRoom(
  roomId: string,
  onUpdate: (room: FamilyRoom | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!db || !roomId) return () => {};
  const path = `${FAMILY_ROOMS_COLLECTION}/${roomId}`;
  const roomRef = doc(db, FAMILY_ROOMS_COLLECTION, roomId);
  return onSnapshot(
    roomRef,
    (snap) => {
      try {
        if (!snap.exists()) {
          onUpdate(null);
          return;
        }
        onUpdate(hydrateRoomDoc(snap.data() as Record<string, unknown>));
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

export async function syncCloudMemberProfile(
  roomId: string,
  profile: FamilyMemberProfile
): Promise<void> {
  if (!db || !roomId || !profile.uid) return;
  const path = `${FAMILY_ROOMS_COLLECTION}/${roomId}`;
  const sanitized = sanitizeMemberProfile({
    ...profile,
    lastActiveAt: new Date().toISOString(),
  });
  try {
    await updateDoc(doc(db, FAMILY_ROOMS_COLLECTION, roomId), {
      [`members.${profile.uid}`]: stripUndefinedDeep(sanitized),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function mutateCloudFamilyRoom(
  roomId: string,
  patch: Partial<
    Pick<
      FamilyRoom,
      | 'roomName'
      | 'sharedGoals'
      | 'cheers'
      | 'unlockedFamilySecretCats'
      | 'totalCoopCheckIns'
      | 'totalCheersSent'
      | 'completedGoalsCount'
    >
  >,
  language: AppLanguage = 'th'
): Promise<void> {
  if (!db || !roomId) return;
  const path = `${FAMILY_ROOMS_COLLECTION}/${roomId}`;
  const cleanPatch: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (patch.roomName !== undefined) {
    cleanPatch.roomName =
      patch.roomName.trim().slice(0, 80) ||
      (language === 'en' ? 'Our Family Space' : 'บ้านแมวของเรา');
  }
  if (patch.sharedGoals !== undefined) {
    cleanPatch.sharedGoals = stripUndefinedDeep(patch.sharedGoals.slice(0, 100));
  }
  if (patch.cheers !== undefined) {
    cleanPatch.cheers = stripUndefinedDeep(patch.cheers.slice(0, 50));
  }
  if (patch.unlockedFamilySecretCats !== undefined) {
    cleanPatch.unlockedFamilySecretCats = patch.unlockedFamilySecretCats.slice(0, 10);
  }
  if (patch.totalCoopCheckIns !== undefined) {
    cleanPatch.totalCoopCheckIns = Math.max(0, Math.min(1_000_000, Math.floor(patch.totalCoopCheckIns)));
  }
  if (patch.totalCheersSent !== undefined) {
    cleanPatch.totalCheersSent = Math.max(0, Math.min(1_000_000, Math.floor(patch.totalCheersSent)));
  }
  if (patch.completedGoalsCount !== undefined) {
    cleanPatch.completedGoalsCount = Math.max(0, Math.min(10_000, Math.floor(patch.completedGoalsCount)));
  }
  try {
    await updateDoc(doc(db, FAMILY_ROOMS_COLLECTION, roomId), cleanPatch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function leaveCloudFamilyRoom(
  room: FamilyRoom,
  uid: string,
  options?: { removeUserSharedGoals?: boolean }
): Promise<void> {
  if (!db || !room?.roomId || !uid) return;
  const roomPath = `${FAMILY_ROOMS_COLLECTION}/${room.roomId}`;
  const roomRef = doc(db, FAMILY_ROOMS_COLLECTION, room.roomId);
  const isOwner = room.ownerId === uid;
  const remainingMemberIds = (room.memberIds || []).filter((id) => id !== uid);

  if (isOwner && remainingMemberIds.length === 0) {
    // Last member & owner: delete room and invite cleanly
    try {
      await deleteDoc(roomRef);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, roomPath);
    }
    const normalizedDeleteCode = normalizeInviteCode(room.inviteCode || '');
    if (normalizedDeleteCode.length >= 6) {
      try {
        await deleteDoc(doc(db, FAMILY_INVITES_COLLECTION, normalizedDeleteCode));
      } catch {
        // ignore if already removed
      }
    }
    return;
  }

  const normalizedLeaveCode = normalizeInviteCode(room.inviteCode || '');
  const inviteCandidateRef =
    normalizedLeaveCode.length >= 6
      ? doc(db, FAMILY_INVITES_COLLECTION, normalizedLeaveCode)
      : null;

  try {
    await runTransaction(db, async (tx) => {
      const roomSnap = await tx.get(roomRef);
      if (!roomSnap.exists()) return;
      const inviteSnap = inviteCandidateRef ? await tx.get(inviteCandidateRef) : null;

      const liveRoom = hydrateRoomDoc(roomSnap.data() as Record<string, unknown>);
      if (!(liveRoom.memberIds || []).includes(uid)) return;
      const liveRemainingIds = (liveRoom.memberIds || []).filter((id) => id !== uid);
      // Ensure Firestore rules invariant (memberIds.size() >= 1 && members.size() >= 1)
      if (liveRemainingIds.length === 0) return;

      const updatePayload: Record<string, unknown> = {
        memberIds: arrayRemove(uid),
        [`members.${uid}`]: deleteField(),
        updatedAt: serverTimestamp(),
      };

      if (options?.removeUserSharedGoals) {
        const removedGoalIds = new Set<string>();
        const nextSharedGoals: FamilySharedGoal[] = [];
        for (const goal of liveRoom.sharedGoals || []) {
          if (goal.createdByUid === uid) {
            removedGoalIds.add(goal.id);
            continue;
          }
          const nextContributions = { ...(goal.contributions || {}) };
          delete nextContributions[uid];
          const recomputedTotal = Number(
            Object.values(nextContributions)
              .reduce((sum, entry) => sum + extractContributionAmount(entry), 0)
              .toFixed(2)
          );

          let nextMemberPeriodContributions = goal.memberPeriodContributions;
          let nextPeriodLogs = goal.periodLogs ? { ...goal.periodLogs } : undefined;
          if (nextMemberPeriodContributions) {
            const cleanedPeriods: Record<string, Record<string, number>> = {};
            const recomputedPeriodLogs: Record<string, number> = { ...(goal.periodLogs || {}) };
            for (const [periodKey, contribMap] of Object.entries(nextMemberPeriodContributions)) {
              const nextMap = { ...contribMap };
              delete nextMap[uid];
              cleanedPeriods[periodKey] = nextMap;
              recomputedPeriodLogs[periodKey] = Number(
                Object.values(nextMap)
                  .reduce((sum, val) => sum + extractContributionAmount(val), 0)
                  .toFixed(2)
              );
            }
            nextMemberPeriodContributions = cleanedPeriods;
            nextPeriodLogs = recomputedPeriodLogs;
          }

          const nextCompleted =
            goal.trackingMode === 'periodic'
              ? goal.completed
              : recomputedTotal >= Math.max(1, Number(goal.targetTotal) || 1);

          nextSharedGoals.push({
            ...goal,
            currentTotal: recomputedTotal,
            completed: nextCompleted,
            contributions: nextContributions,
            ...(nextPeriodLogs ? { periodLogs: nextPeriodLogs } : {}),
            ...(nextMemberPeriodContributions
              ? { memberPeriodContributions: nextMemberPeriodContributions }
              : {}),
          });
        }

        const nextCheers = (liveRoom.cheers || []).filter((c) => c.fromUid !== uid);
        updatePayload.sharedGoals = stripUndefinedDeep(nextSharedGoals.slice(0, 100));
        updatePayload.cheers = stripUndefinedDeep(nextCheers.slice(0, 50));

        if (liveRoom.coopStats) {
          const nextCare = { ...(liveRoom.coopStats.sharedCatCare || {}) };
          removedGoalIds.forEach((gid) => {
            delete nextCare[`goal:${gid}`];
          });
          updatePayload.coopStats = stripUndefinedDeep({
            ...liveRoom.coopStats,
            sharedCatCare: nextCare,
          });
        }
      }

      tx.update(roomRef, updatePayload);
      if (inviteCandidateRef && inviteSnap?.exists()) {
        tx.update(inviteCandidateRef, { memberCount: liveRemainingIds.length });
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, roomPath);
  }
}

/**
 * Removes the user and any shared park cats/goals they created from every Cloud Family Room
 * they belong to on Firestore (or deletes the room + invite if they were the sole owner/member).
 * Used during Reset All Data / Delete Account Data so Shared Park starts completely clean (0 cats).
 */
export async function cleanupUserCloudFamilyRoomsOnReset(
  user: CloudUserProfile,
  currentRoom?: FamilyRoom | null
): Promise<void> {
  if (!db || !user?.uid) return;
  const roomsById = new Map<string, FamilyRoom>();
  if (currentRoom?.roomId) {
    roomsById.set(currentRoom.roomId, currentRoom);
  }

  try {
    const q = query(
      collection(db, FAMILY_ROOMS_COLLECTION),
      where('memberIds', 'array-contains', user.uid)
    );
    const snap = await getDocs(q);
    snap.docs.forEach((d) => {
      const hydrated = hydrateRoomDoc(d.data() as Record<string, unknown>);
      const id = hydrated.roomId || d.id;
      if (id) {
        roomsById.set(id, { ...hydrated, roomId: id });
      }
    });
  } catch {
    // Best effort: still attempt cleanup on currentRoom if available
  }

  for (const room of roomsById.values()) {
    try {
      await leaveCloudFamilyRoom(room, user.uid, { removeUserSharedGoals: true });
    } catch {
      // Ignore individual room errors during reset so local wipe always completes
    }
  }
}

// ============================================================================
// PURE ROOM TRANSFORMATION HELPERS (WORKS FOR BOTH CLOUD & LOCAL HOUSEHOLD MODE)
// ============================================================================

export function createLocalRoomObject(
  ownerUid: string,
  roomName: string,
  ownerProfile: FamilyMemberProfile,
  language: AppLanguage = 'th'
): FamilyRoom {
  const isEn = language === 'en';
  const nowIso = new Date().toISOString();
  const cleanOwner = sanitizeMemberProfile(
    {
      ...ownerProfile,
      uid: ownerUid,
      role: 'owner',
      joinedAt: nowIso,
      lastActiveAt: nowIso,
    },
    language
  );
  return {
    roomId: generateRoomId(),
    inviteCode: normalizeInviteCode(generateInviteCode(6)),
    roomName: roomName.trim().slice(0, 80) || (isEn ? 'Our Family Space' : 'บ้านแมวของเรา'),
    ownerId: ownerUid,
    memberIds: [ownerUid],
    members: {
      [ownerUid]: cleanOwner,
    },
    sharedGoals: [],
    cheers: [],
    unlockedFamilySecretCats: [],
    totalCoopCheckIns: 0,
    totalCheersSent: 0,
    completedGoalsCount: 0,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export function buildNewSharedGoal(
  input: {
    title: string;
    description?: string;
    dimension: LifeDimension;
    unit: string;
    targetTotal: number;
    dailyStepHint?: number;
    targetDate: string;
    catCoat: CatCoat;
    createdByUid: string;
    createdByName: string;
  },
  language: AppLanguage = 'th'
): FamilySharedGoal {
  const isEn = language === 'en';
  const nowIso = new Date().toISOString();
  return {
    id: `fgoal_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    title: input.title.trim().slice(0, 100),
    description: input.description?.trim().slice(0, 200) || undefined,
    dimension: input.dimension,
    unit: input.unit.trim().slice(0, 24) || (isEn ? 'times' : 'ครั้ง'),
    targetTotal: Math.max(1, Math.round(input.targetTotal)),
    currentTotal: 0,
    dailyStepHint: input.dailyStepHint ? Math.max(1, Math.round(input.dailyStepHint)) : undefined,
    targetDate: input.targetDate,
    catCoat: input.catCoat,
    createdByUid: input.createdByUid,
    createdByName: input.createdByName.trim().slice(0, 60) || (isEn ? 'Member' : 'สมาชิกบ้าน'),
    contributions: {},
    completed: false,
    createdAt: nowIso,
  };
}

export function applyGoalProgressToRoom(
  room: FamilyRoom,
  goalId: string,
  contributorUid: string,
  contributorName: string,
  delta: number,
  language: AppLanguage = 'th'
): { nextRoom: FamilyRoom; justCompletedGoal?: FamilySharedGoal; newlyUnlockedCats: SecretCatId[] } {
  const isEn = language === 'en';
  const safeDelta = Number.isFinite(Number(delta)) ? Number(delta) : 0;
  if (safeDelta === 0) {
    return { nextRoom: room, newlyUnlockedCats: [] };
  }
  const nowIso = new Date().toISOString();
  const todayStr = getLogicalTodayKey();
  const yesterdayDate = getLogicalTodayDate();
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yesterdayStr = formatCalendarDateKey(yesterdayDate);
  let justCompletedGoal: FamilySharedGoal | undefined;

  const nextGoals = room.sharedGoals.map((goal) => {
    if (goal.id !== goalId) return goal;
    const prevContribution = goal.contributions?.[contributorUid]?.amount || 0;
    const nextAmount = Number(Math.max(0, prevContribution + safeDelta).toFixed(2));
    const nextContributions = {
      ...(goal.contributions || {}),
      [contributorUid]: {
        displayName: contributorName.trim().slice(0, 60) || (isEn ? 'Member' : 'สมาชิกบ้าน'),
        amount: nextAmount,
        lastUpdatedAt: nowIso,
      },
    };
    const nextTotal = Number(Math.max(0, goal.currentTotal + safeDelta).toFixed(2));

    let nextPeriodLogs = goal.periodLogs;
    let nextMemberPeriodContributions = goal.memberPeriodContributions;
    let reachedNow = false;

    if (goal.trackingMode === 'periodic') {
      const pKey = getFamilyGoalPeriodKey(goal, todayStr);
      const prevPeriodVal = Number(goal.periodLogs?.[pKey] || 0);
      const nextPeriodVal = Number(Math.max(0, prevPeriodVal + safeDelta).toFixed(2));
      nextPeriodLogs = { ...(goal.periodLogs || {}), [pKey]: nextPeriodVal };
      const prevMemberMap = goal.memberPeriodContributions?.[pKey] || {};
      nextMemberPeriodContributions = {
        ...(goal.memberPeriodContributions || {}),
        [pKey]: {
          ...prevMemberMap,
          [contributorUid]: Number(
            Math.max(0, (prevMemberMap[contributorUid] || 0) + safeDelta).toFixed(2)
          ),
        },
      };
      const prevStatus = getFamilyGoalPeriodStatus(goal, todayStr);
      if (safeDelta > 0 && !prevStatus.isComplete && nextPeriodVal >= prevStatus.periodTarget) {
        reachedNow = true;
      }
    } else {
      const prevTodayVal = Number(goal.periodLogs?.[todayStr] || 0);
      nextPeriodLogs = {
        ...(goal.periodLogs || {}),
        [todayStr]: Number(Math.max(0, prevTodayVal + safeDelta).toFixed(2)),
      };
      const prevTodayMemberMap = goal.memberPeriodContributions?.[todayStr] || {};
      nextMemberPeriodContributions = {
        ...(goal.memberPeriodContributions || {}),
        [todayStr]: {
          ...prevTodayMemberMap,
          [contributorUid]: Number(
            Math.max(0, (prevTodayMemberMap[contributorUid] || 0) + safeDelta).toFixed(2)
          ),
        },
      };
      reachedNow = safeDelta > 0 && !goal.completed && nextTotal >= goal.targetTotal;
    }

    const updated: FamilySharedGoal = {
      ...goal,
      currentTotal: nextTotal,
      ...(nextPeriodLogs ? { periodLogs: nextPeriodLogs } : {}),
      ...(nextMemberPeriodContributions
        ? { memberPeriodContributions: nextMemberPeriodContributions }
        : {}),
      contributions: nextContributions,
      completed:
        goal.trackingMode === 'periodic'
          ? false
          : safeDelta < 0
          ? nextTotal >= goal.targetTotal
          : goal.completed || reachedNow,
      completedAt:
        reachedNow
          ? nowIso
          : safeDelta < 0 && nextTotal < goal.targetTotal
          ? undefined
          : goal.completedAt,
    };
    if (reachedNow) {
      justCompletedGoal = updated;
    }
    return updated;
  });

  const prevStats = room.coopStats || {
    streakDays: 0,
    choreCheckIns: 0,
    activeCheckIns: 0,
    sharedCatCare: {},
  };
  let nextStreak = Math.max(0, Number(prevStats.streakDays || 0));
  if (safeDelta > 0) {
    if (!prevStats.lastActiveDate) {
      nextStreak = 1;
    } else if (prevStats.lastActiveDate === todayStr) {
      nextStreak = Math.max(1, nextStreak);
    } else if (prevStats.lastActiveDate === yesterdayStr) {
      nextStreak = nextStreak + 1;
    } else {
      nextStreak = 1;
    }
  }
  const nextCoopStats =
    safeDelta > 0
      ? {
          ...prevStats,
          streakDays: nextStreak,
          lastActiveDate: todayStr,
        }
      : prevStats;

  const nextCompletedCount = justCompletedGoal
    ? (room.completedGoalsCount || 0) + 1
    : room.completedGoalsCount || 0;
  const nextCheckIns = (room.totalCoopCheckIns || 0) + (safeDelta > 0 ? 1 : 0);

  const prevUnlocked = new Set<SecretCatId>(room.unlockedFamilySecretCats || []);
  const nextUnlocked = evaluateUnlockedFamilySecretCats({
    unlockedFamilySecretCats: room.unlockedFamilySecretCats || [],
    coopStats: nextCoopStats,
  });
  const newlyUnlockedCats = nextUnlocked.filter((id) => !prevUnlocked.has(id));

  return {
    nextRoom: {
      ...room,
      sharedGoals: nextGoals,
      coopStats: nextCoopStats,
      completedGoalsCount: nextCompletedCount,
      totalCoopCheckIns: nextCheckIns,
      unlockedFamilySecretCats: nextUnlocked,
      updatedAt: nowIso,
    },
    justCompletedGoal,
    newlyUnlockedCats,
  };
}

export function applyCheerToRoom(
  room: FamilyRoom,
  cheerInput: Omit<FamilyCheerMessage, 'id' | 'createdAt'>,
  language: AppLanguage = 'th'
): { nextRoom: FamilyRoom; newlyUnlockedCats: SecretCatId[] } {
  const nowIso = new Date().toISOString();
  const cheer: FamilyCheerMessage = {
    id: `cheer_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    fromUid: cheerInput.fromUid,
    fromName:
      cheerInput.fromName.trim().slice(0, 60) || (language === 'en' ? 'Member' : 'สมาชิกบ้าน'),
    toUid: cheerInput.toUid,
    toName: cheerInput.toName?.trim().slice(0, 60),
    emoji: cheerInput.emoji.slice(0, 8) || '💛',
    message: cheerInput.message.trim().slice(0, 140),
    createdAt: nowIso,
  };
  const nextCheers = [cheer, ...(room.cheers || [])].slice(0, 40);
  const nextCheersCount = (room.totalCheersSent || 0) + 1;
  const prevUnlocked = new Set<SecretCatId>(room.unlockedFamilySecretCats || []);
  const nextUnlocked = evaluateUnlockedFamilySecretCats({
    unlockedFamilySecretCats: room.unlockedFamilySecretCats || [],
    coopStats: room.coopStats,
  });
  const newlyUnlockedCats = nextUnlocked.filter((id) => !prevUnlocked.has(id));

  return {
    nextRoom: {
      ...room,
      cheers: nextCheers,
      totalCheersSent: nextCheersCount,
      unlockedFamilySecretCats: nextUnlocked,
      updatedAt: nowIso,
    },
    newlyUnlockedCats,
  };
}
