import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  db,
  handleFirestoreError,
  OperationType,
  type CloudUserProfile,
} from './firebaseCloudSync';
import type {
  CatCoat,
  FamilyCheerMessage,
  FamilyMemberProfile,
  FamilyPrivacySettings,
  FamilyRoom,
  FamilySharedGoal,
  LifeDimension,
  SecretCatId,
} from '../types/journal';

export const FAMILY_ROOMS_COLLECTION = 'familyRooms';
export const FAMILY_INVITES_COLLECTION = 'familyInvites';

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
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
}

export function generateRoomId(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `fam_${Date.now().toString(36)}_${rand}`;
}

export function evaluateUnlockedFamilySecretCats(room: Pick<
  FamilyRoom,
  'completedGoalsCount' | 'totalCheersSent' | 'totalCoopCheckIns' | 'unlockedFamilySecretCats' | 'sharedGoals'
>): SecretCatId[] {
  const unlocked = new Set<SecretCatId>(room.unlockedFamilySecretCats || []);
  const completedCount = Math.max(
    room.completedGoalsCount || 0,
    (room.sharedGoals || []).filter((g) => g.completed || g.currentTotal >= g.targetTotal).length
  );
  if (completedCount >= 1) {
    unlocked.add('secret_harmony_twins');
  }
  if ((room.totalCheersSent || 0) >= 5) {
    unlocked.add('secret_cozy_homemaker');
  }
  if ((room.totalCoopCheckIns || 0) >= 10 || completedCount >= 3) {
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

function sanitizeMemberProfile(profile: FamilyMemberProfile): FamilyMemberProfile {
  const privacy: FamilyPrivacySettings = {
    shareMood: Boolean(profile.privacy?.shareMood),
    shareRestDay: Boolean(profile.privacy?.shareRestDay),
    shareSharedGoals: Boolean(profile.privacy?.shareSharedGoals),
    shareFamilyCalendarAndList: profile.privacy?.shareFamilyCalendarAndList ?? true,
    shareCatsHighlight: Boolean(profile.privacy?.shareCatsHighlight),
  };
  const clean: FamilyMemberProfile = {
    uid: String(profile.uid || '').slice(0, 128),
    displayName: String(profile.displayName || 'สมาชิกบ้านแมว').trim().slice(0, 60) || 'สมาชิกบ้านแมว',
    avatarEmoji: String(profile.avatarEmoji || '🐱').slice(0, 8),
    role: profile.role === 'owner' ? 'owner' : 'member',
    joinedAt: profile.joinedAt || new Date().toISOString(),
    privacy,
    lastActiveAt: profile.lastActiveAt || new Date().toISOString(),
  };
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

function hydrateRoomDoc(data: Record<string, unknown>): FamilyRoom {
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
    inviteCode: String(safeData.inviteCode || ''),
    roomName: String(safeData.roomName || 'บ้านครอบครัวของเรา'),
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
  ownerProfile: FamilyMemberProfile
): Promise<FamilyRoom> {
  if (!db) {
    throw new Error('Firebase Firestore is not configured.');
  }
  const cleanName = roomName.trim().slice(0, 80) || 'บ้านแมวของเรา';
  const roomId = generateRoomId();
  let inviteCode = generateInviteCode(6);

  // Ensure invite code is unique (up to 3 quick attempts)
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const inviteRef = doc(db, FAMILY_INVITES_COLLECTION, inviteCode);
    try {
      const existingInvite = await getDoc(inviteRef);
      if (!existingInvite.exists()) break;
      inviteCode = generateInviteCode(6);
    } catch {
      break;
    }
  }

  const sanitizedOwner = sanitizeMemberProfile({
    ...ownerProfile,
    uid: user.uid,
    role: 'owner',
    joinedAt: new Date().toISOString(),
    lastActiveAt: new Date().toISOString(),
  });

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

  try {
    await setDoc(doc(db, FAMILY_ROOMS_COLLECTION, roomId), roomPayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, roomPath);
  }

  try {
    await setDoc(doc(db, FAMILY_INVITES_COLLECTION, inviteCode), {
      inviteCode,
      roomId,
      roomName: cleanName,
      ownerId: user.uid,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, invitePath);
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

export async function joinCloudFamilyRoomByCode(
  user: CloudUserProfile,
  rawInviteCode: string,
  memberProfile: FamilyMemberProfile
): Promise<FamilyRoom> {
  if (!db) {
    throw new Error('Firebase Firestore is not configured.');
  }
  const code = normalizeInviteCode(rawInviteCode);
  if (code.length < 6) {
    throw new Error('กรุณากรอกรหัสบ้านครอบครัวอย่างน้อย 6 ตัวอักษร');
  }

  const invitePath = `${FAMILY_INVITES_COLLECTION}/${code}`;
  let roomId = '';
  try {
    const inviteSnap = await getDoc(doc(db, FAMILY_INVITES_COLLECTION, code));
    if (!inviteSnap.exists()) {
      throw new Error('ไม่พบบ้านครอบครัวจากรหัสนี้ กรุณาตรวจสอบรหัสอีกครั้ง');
    }
    roomId = String(inviteSnap.data()?.roomId || '');
  } catch (error) {
    if (error instanceof Error && error.message.includes('ไม่พบบ้านครอบครัว')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.GET, invitePath);
  }

  if (!roomId) {
    throw new Error('รหัสเชิญไม่สมบูรณ์');
  }

  const roomPath = `${FAMILY_ROOMS_COLLECTION}/${roomId}`;
  const roomRef = doc(db, FAMILY_ROOMS_COLLECTION, roomId);
  const sanitizedMember = sanitizeMemberProfile({
    ...memberProfile,
    uid: user.uid,
    role: 'member',
    joinedAt: new Date().toISOString(),
    lastActiveAt: new Date().toISOString(),
  });

  // Add self via updateDoc (allowed by Action B even before reading the room)
  try {
    await updateDoc(roomRef, {
      memberIds: arrayUnion(user.uid),
      [`members.${user.uid}`]: stripUndefinedDeep(sanitizedMember),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    // If user is already in room, Action A still allows updating own member profile
    handleFirestoreError(error, OperationType.UPDATE, roomPath);
  }

  // Now user is in memberIds, so we can fetch the full room cleanly
  try {
    const roomSnap = await getDoc(roomRef);
    if (!roomSnap.exists()) {
      throw new Error('ไม่พบข้อมูลห้องครอบครัว');
    }
    return hydrateRoomDoc(roomSnap.data() as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, roomPath);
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
  >
): Promise<void> {
  if (!db || !roomId) return;
  const path = `${FAMILY_ROOMS_COLLECTION}/${roomId}`;
  const cleanPatch: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (patch.roomName !== undefined) {
    cleanPatch.roomName = patch.roomName.trim().slice(0, 80) || 'บ้านแมวของเรา';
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
  const isOwner = room.ownerId === uid;
  const remainingMemberIds = (room.memberIds || []).filter((id) => id !== uid);

  if (isOwner && remainingMemberIds.length === 0) {
    // Last member & owner: delete room and invite cleanly
    try {
      await deleteDoc(doc(db, FAMILY_ROOMS_COLLECTION, room.roomId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, roomPath);
    }
    if (room.inviteCode) {
      try {
        await deleteDoc(doc(db, FAMILY_INVITES_COLLECTION, room.inviteCode));
      } catch {
        // ignore if already removed
      }
    }
    return;
  }

  // Ensure Firestore rules invariant (memberIds.size() >= 1 && members.size() >= 1)
  if (remainingMemberIds.length === 0) {
    return;
  }

  const nextMembers: Record<string, FamilyMemberProfile> = {};
  for (const [memberKey, profile] of Object.entries(room.members || {})) {
    if (memberKey !== uid) {
      nextMembers[memberKey] = profile;
    }
  }
  if (Object.keys(nextMembers).length === 0) {
    return;
  }

  const updatePayload: Record<string, unknown> = {
    memberIds: arrayRemove(uid),
    members: stripUndefinedDeep(nextMembers),
    updatedAt: serverTimestamp(),
  };

  if (options?.removeUserSharedGoals) {
    const removedGoalIds = new Set<string>();
    const nextSharedGoals: FamilySharedGoal[] = [];
    for (const goal of room.sharedGoals || []) {
      if (goal.createdByUid === uid) {
        removedGoalIds.add(goal.id);
        continue;
      }
      const nextContributions = { ...(goal.contributions || {}) };
      delete nextContributions[uid];
      let nextMemberPeriodContributions = goal.memberPeriodContributions;
      if (nextMemberPeriodContributions) {
        const cleanedPeriods: Record<string, Record<string, number>> = {};
        for (const [periodKey, contribMap] of Object.entries(nextMemberPeriodContributions)) {
          const nextMap = { ...contribMap };
          delete nextMap[uid];
          cleanedPeriods[periodKey] = nextMap;
        }
        nextMemberPeriodContributions = cleanedPeriods;
      }
      nextSharedGoals.push({
        ...goal,
        contributions: nextContributions,
        ...(nextMemberPeriodContributions
          ? { memberPeriodContributions: nextMemberPeriodContributions }
          : {}),
      });
    }

    const nextCheers = (room.cheers || []).filter((c) => c.fromUid !== uid);
    updatePayload.sharedGoals = stripUndefinedDeep(nextSharedGoals.slice(0, 100));
    updatePayload.cheers = stripUndefinedDeep(nextCheers.slice(0, 50));

    if (room.coopStats) {
      const nextCare = { ...(room.coopStats.sharedCatCare || {}) };
      removedGoalIds.forEach((gid) => {
        delete nextCare[`goal:${gid}`];
      });
      updatePayload.coopStats = stripUndefinedDeep({
        ...room.coopStats,
        sharedCatCare: nextCare,
      });
    }
  }

  try {
    await updateDoc(doc(db, FAMILY_ROOMS_COLLECTION, room.roomId), updatePayload);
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
  ownerProfile: FamilyMemberProfile
): FamilyRoom {
  const nowIso = new Date().toISOString();
  const cleanOwner = sanitizeMemberProfile({
    ...ownerProfile,
    uid: ownerUid,
    role: 'owner',
    joinedAt: nowIso,
    lastActiveAt: nowIso,
  });
  return {
    roomId: generateRoomId(),
    inviteCode: generateInviteCode(6),
    roomName: roomName.trim().slice(0, 80) || 'บ้านแมวของเรา',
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

export function buildNewSharedGoal(input: {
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
}): FamilySharedGoal {
  const nowIso = new Date().toISOString();
  return {
    id: `fgoal_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    title: input.title.trim().slice(0, 100),
    description: input.description?.trim().slice(0, 200) || undefined,
    dimension: input.dimension,
    unit: input.unit.trim().slice(0, 24) || 'ครั้ง',
    targetTotal: Math.max(1, Math.round(input.targetTotal)),
    currentTotal: 0,
    dailyStepHint: input.dailyStepHint ? Math.max(1, Math.round(input.dailyStepHint)) : undefined,
    targetDate: input.targetDate,
    catCoat: input.catCoat,
    createdByUid: input.createdByUid,
    createdByName: input.createdByName.trim().slice(0, 60) || 'สมาชิกบ้าน',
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
  delta: number
): { nextRoom: FamilyRoom; justCompletedGoal?: FamilySharedGoal; newlyUnlockedCats: SecretCatId[] } {
  const safeDelta = Math.max(0.1, Number(delta) || 0);
  const nowIso = new Date().toISOString();
  let justCompletedGoal: FamilySharedGoal | undefined;

  const nextGoals = room.sharedGoals.map((goal) => {
    if (goal.id !== goalId) return goal;
    const prevContribution = goal.contributions?.[contributorUid]?.amount || 0;
    const nextAmount = Number((prevContribution + safeDelta).toFixed(2));
    const nextContributions = {
      ...(goal.contributions || {}),
      [contributorUid]: {
        displayName: contributorName.trim().slice(0, 60) || 'สมาชิกบ้าน',
        amount: nextAmount,
        lastUpdatedAt: nowIso,
      },
    };
    const nextTotal = Number((goal.currentTotal + safeDelta).toFixed(2));
    const reachedNow = !goal.completed && nextTotal >= goal.targetTotal;
    const updated: FamilySharedGoal = {
      ...goal,
      currentTotal: nextTotal,
      contributions: nextContributions,
      completed: goal.completed || reachedNow,
      completedAt: reachedNow ? nowIso : goal.completedAt,
    };
    if (reachedNow) {
      justCompletedGoal = updated;
    }
    return updated;
  });

  const nextCompletedCount = justCompletedGoal
    ? (room.completedGoalsCount || 0) + 1
    : room.completedGoalsCount || 0;
  const nextCheckIns = (room.totalCoopCheckIns || 0) + 1;

  const prevUnlocked = new Set<SecretCatId>(room.unlockedFamilySecretCats || []);
  const nextUnlocked = evaluateUnlockedFamilySecretCats({
    sharedGoals: nextGoals,
    completedGoalsCount: nextCompletedCount,
    totalCheersSent: room.totalCheersSent || 0,
    totalCoopCheckIns: nextCheckIns,
    unlockedFamilySecretCats: room.unlockedFamilySecretCats || [],
  });
  const newlyUnlockedCats = nextUnlocked.filter((id) => !prevUnlocked.has(id));

  return {
    nextRoom: {
      ...room,
      sharedGoals: nextGoals,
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
  cheerInput: Omit<FamilyCheerMessage, 'id' | 'createdAt'>
): { nextRoom: FamilyRoom; newlyUnlockedCats: SecretCatId[] } {
  const nowIso = new Date().toISOString();
  const cheer: FamilyCheerMessage = {
    id: `cheer_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    fromUid: cheerInput.fromUid,
    fromName: cheerInput.fromName.trim().slice(0, 60) || 'สมาชิกบ้าน',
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
    sharedGoals: room.sharedGoals,
    completedGoalsCount: room.completedGoalsCount || 0,
    totalCheersSent: nextCheersCount,
    totalCoopCheckIns: room.totalCoopCheckIns || 0,
    unlockedFamilySecretCats: room.unlockedFamilySecretCats || [],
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
