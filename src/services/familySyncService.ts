import {
  db,
  isFirebaseCloudConfigured,
  type CloudUserProfile,
} from './firebaseCloudSync';
import {
  FAMILY_AVATAR_OPTIONS,
  FAMILY_INVITES_COLLECTION,
  FAMILY_JOIN_REQUESTS_SUBCOLLECTION,
  FAMILY_ROOMS_COLLECTION,
  FAMILY_SECRET_CAT_IDS,
  MAX_FAMILY_MEMBERS,
  approveCloudFamilyJoinRequest,
  cancelCloudFamilyJoinRequest,
  cleanupUserCloudFamilyRoomsOnReset,
  createCloudFamilyRoom,
  ensureCloudFamilyInviteDoc,
  evaluateUnlockedFamilySecretCats,
  findUserCloudFamilyRoom,
  generateInviteCode,
  generateRoomId,
  getApprovedFamilyMemberCount,
  getApprovedFamilyMembers,
  getCloudFamilyRoomIfMember,
  hydrateRoomDoc,
  joinCloudFamilyRoomByCode,
  leaveCloudFamilyRoom,
  mutateCloudFamilyRoom,
  normalizeInviteCode,
  rejectCloudFamilyJoinRequest,
  removeCloudFamilyMember,
  requestJoinCloudFamilyRoomByCode,
  subscribeCloudFamilyJoinRequests,
  subscribeCloudFamilyRoom,
  subscribeMyPendingFamilyJoinRequest,
  syncCloudMemberProfile,
} from './familyRoomService';
import { pickDiverseCatCoat } from '../data/dimensions';
import { getFamilyGoalPeriodKey, getFamilyGoalPeriodStatus } from '../utils/goalPeriod';
import {
  formatCalendarDateKey,
  getLogicalTodayDate,
  getLogicalTodayKey,
} from '../utils/logicalDate';
import type {
  AppLanguage,
  CatCoat,
  FamilyCalendarItem,
  FamilyCatCareState,
  FamilyCheerMessage,
  FamilyCoopGoalCategory,
  FamilyCoopStats,
  FamilyGoalFrequency,
  FamilyHouseListItem,
  FamilyJoinRequest,
  FamilyMemberProfile,
  FamilyPrivacySettings,
  FamilyRoom,
  FamilySharedGoal,
  GoalTrackingMode,
  LifeDimension,
  PendingFamilyJoinState,
  SecretCatId,
} from '../types/journal';

export {
  FAMILY_AVATAR_OPTIONS,
  FAMILY_INVITES_COLLECTION,
  FAMILY_JOIN_REQUESTS_SUBCOLLECTION,
  FAMILY_ROOMS_COLLECTION,
  FAMILY_SECRET_CAT_IDS,
  MAX_FAMILY_MEMBERS,
  approveCloudFamilyJoinRequest,
  cancelCloudFamilyJoinRequest,
  cleanupUserCloudFamilyRoomsOnReset,
  createCloudFamilyRoom,
  ensureCloudFamilyInviteDoc,
  findUserCloudFamilyRoom,
  generateInviteCode,
  generateRoomId,
  getApprovedFamilyMemberCount,
  getApprovedFamilyMembers,
  getCloudFamilyRoomIfMember,
  joinCloudFamilyRoomByCode,
  leaveCloudFamilyRoom,
  mutateCloudFamilyRoom,
  normalizeInviteCode,
  rejectCloudFamilyJoinRequest,
  removeCloudFamilyMember,
  requestJoinCloudFamilyRoomByCode,
  subscribeCloudFamilyJoinRequests,
  subscribeCloudFamilyRoom,
  subscribeMyPendingFamilyJoinRequest,
  syncCloudMemberProfile,
};
export type { FamilyJoinRequest, PendingFamilyJoinState };

export const DEFAULT_FAMILY_PRIVACY: FamilyPrivacySettings = {
  shareMood: true,
  shareRestDay: true,
  shareSharedGoals: true,
  shareFamilyCalendarAndList: true,
  shareCatsHighlight: true,
};

const GUEST_UID_STORAGE_KEY = 'cattery_guest_uid_v1';

export function getOrCreateGuestUserId(): string {
  try {
    const existing = localStorage.getItem(GUEST_UID_STORAGE_KEY);
    if (existing && /^guest_[a-zA-Z0-9_-]{4,40}$/.test(existing)) {
      return existing;
    }
    const fresh = `guest_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    localStorage.setItem(GUEST_UID_STORAGE_KEY, fresh);
    return fresh;
  } catch {
    return `guest_${Date.now().toString(36)}`;
  }
}

export function clearGuestUserId(): void {
  try {
    localStorage.removeItem(GUEST_UID_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

export function isCloudFamilySyncAvailable(): boolean {
  return Boolean(isFirebaseCloudConfigured && db);
}

export function inferCoopGoalCategory(
  title: string,
  dimension: LifeDimension,
  explicit?: FamilyCoopGoalCategory
): FamilyCoopGoalCategory {
  if (explicit && explicit !== 'general') return explicit;
  const text = title.toLowerCase();
  if (
    /งานบ้าน|จัดบ้าน|เก็บบ้าน|เก็บห้อง|จัดห้อง|จัดโต๊ะ|เก็บของ|ทำความสะอาด|กวาด|ถู|ดูดฝุ่น|เช็ด|ซักผ้า|พับผ้า|รีดผ้า|ล้างจาน|ล้างห้องน้ำ|ขัดห้องน้ำ|ทิ้งขยะ|ทำอาหาร|ทำกับข้าว|ซื้อของเข้าบ้าน|ดูแลบ้าน|รดน้ำต้นไม้|ตักทราย|ดูแลแมว|tidy|clean|chore|cook|laundry|dishes|home|house|room|declutter|trash|vacuum/i.test(
      text
    )
  ) {
    return 'chore';
  }
  if (
    dimension === 'physical' ||
    /วิ่ง|เดิน|ออกกำลัง|โยคะ|ฟิตเนส|ปั่น|จักรยาน|ว่ายน้ำ|ก้าว|เต้น|ยืดเส้น|กีฬา|ตีแบด|เวท|สควอท|คาร์ดิโอ|สุขภาพ|workout|run|walk|exercise|steps|gym|active|yoga|sport|swim|bike|cardio|fitness/i.test(
      text
    )
  ) {
    return 'active';
  }
  if (dimension === 'finance' || /ออม|เก็บเงิน|ทริป|งบ|save|saving|budget/i.test(text)) {
    return 'finance';
  }
  return explicit || 'general';
}

function getTodayDateStr(): string {
  return getLogicalTodayKey();
}

function getYesterdayDateStr(): string {
  const d = getLogicalTodayDate();
  d.setDate(d.getDate() - 1);
  return formatCalendarDateKey(d);
}

export function getRoomCoopStats(room: FamilyRoom | null | undefined): FamilyCoopStats {
  const raw = room?.coopStats;
  return {
    streakDays: Math.max(0, Number(raw?.streakDays || 0)),
    lastActiveDate: raw?.lastActiveDate,
    choreCheckIns: Math.max(0, Number(raw?.choreCheckIns || 0)),
    activeCheckIns: Math.max(0, Number(raw?.activeCheckIns || 0)),
    sharedCatCare: raw?.sharedCatCare || {},
  };
}

export function evaluateFamilySecretCatUnlocks(room: FamilyRoom): SecretCatId[] {
  return evaluateUnlockedFamilySecretCats(room);
}

/**
 * Offline / Local Fallback Room Creator:
 * Creates a full-featured local room WITH 1 warm demo household partner ("พี่มิ้นท์")
 * and starter co-op goals + house list so users can test immediately without cloud env vars or 2 devices.
 */
export function createLocalFallbackRoom(
  ownerUid: string,
  roomName: string,
  ownerProfile: FamilyMemberProfile,
  language: 'th' | 'en' = 'th'
): FamilyRoom {
  const nowIso = new Date().toISOString();
  const todayStr = getTodayDateStr();
  const isEn = language === 'en';
  const demoUid = 'demo_partner_mint';
  const demoName = isEn ? 'Mint (Demo Partner)' : 'พี่มิ้นท์ (สมาชิกจำลอง)';

  const targetDateObj = new Date();
  targetDateObj.setDate(targetDateObj.getDate() + 30);
  const targetDate = `${targetDateObj.getFullYear()}-${String(targetDateObj.getMonth() + 1).padStart(
    2,
    '0'
  )}-${String(targetDateObj.getDate()).padStart(2, '0')}`;

  const starterGoal1: FamilySharedGoal = {
    id: `fgoal_demo_active_${Date.now().toString(36)}`,
    title: isEn ? 'Walk & exercise together (10 sessions)' : 'ออกกำลังกาย / เดินวิ่งสะสมด้วยกัน',
    dimension: 'physical',
    category: 'active',
    unit: isEn ? 'sessions' : 'ครั้ง',
    targetTotal: 10,
    currentTotal: 3,
    dailyStepHint: 1,
    targetDate,
    catCoat: 'ginger',
    catName: isEn ? 'Marmalade' : 'น้องส้มจี๊ด',
    createdByUid: ownerUid,
    createdByName: ownerProfile.displayName,
    contributions: {
      [ownerUid]: { displayName: ownerProfile.displayName, amount: 1, lastUpdatedAt: nowIso },
      [demoUid]: { displayName: demoName, amount: 2, lastUpdatedAt: nowIso },
    },
    completed: false,
    createdAt: nowIso,
  };

  const starterGoal2: FamilySharedGoal = {
    id: `fgoal_demo_chore_${Date.now().toString(36)}`,
    title: isEn ? 'Tidy home & cook meals together' : 'ช่วยกันจัดบ้านและทำอาหารกินเอง',
    dimension: 'relationships',
    category: 'chore',
    unit: isEn ? 'times' : 'ครั้ง',
    targetTotal: 15,
    currentTotal: 4,
    dailyStepHint: 1,
    targetDate,
    catCoat: 'white_cream',
    catName: isEn ? 'Cloudy' : 'น้องปุย',
    createdByUid: demoUid,
    createdByName: demoName,
    contributions: {
      [ownerUid]: { displayName: ownerProfile.displayName, amount: 2, lastUpdatedAt: nowIso },
      [demoUid]: { displayName: demoName, amount: 2, lastUpdatedAt: nowIso },
    },
    completed: false,
    createdAt: nowIso,
  };

  const demoMember: FamilyMemberProfile = {
    uid: demoUid,
    displayName: demoName,
    avatarEmoji: '🦊',
    role: 'member',
    isDemoMember: true,
    joinedAt: nowIso,
    todayDate: todayStr,
    todayMoodScore: 4,
    todayMoodLabel: isEn ? 'Calm & Happy' : 'สบายใจ',
    activeCatsCount: 2,
    favoriteCatCoat: 'ginger',
    privacy: { ...DEFAULT_FAMILY_PRIVACY },
    lastActiveAt: nowIso,
  };

  return {
    roomId: generateRoomId(),
    inviteCode: generateInviteCode(6),
    roomName: roomName.trim().slice(0, 80) || (isEn ? 'Our Cozy Home' : 'บ้านแมวของเรา'),
    ownerId: ownerUid,
    memberIds: [ownerUid, demoUid],
    members: {
      [ownerUid]: {
        ...ownerProfile,
        uid: ownerUid,
        role: 'owner',
        joinedAt: nowIso,
        lastActiveAt: nowIso,
      },
      [demoUid]: demoMember,
    },
    sharedGoals: [starterGoal1, starterGoal2],
    cheers: [
      {
        id: `cheer_welcome_${Date.now().toString(36)}`,
        fromUid: demoUid,
        fromName: demoName,
        toUid: ownerUid,
        toName: ownerProfile.displayName,
        emoji: '🐾',
        message: isEn
          ? 'Welcome to our Family Space! Tap "+1" or "Send Cheer" anytime to try co-op mode together.'
          : 'ยินดีต้อนรับสู่บ้านครอบครัวของเรา! ลองกดเพิ่มความคืบหน้าหรือปุ่ม "🐾 ส่งกำลังใจ" ดูได้เลยนะ',
        createdAt: nowIso,
      },
    ],
    unlockedFamilySecretCats: [],
    totalCoopCheckIns: 3,
    totalCheersSent: 1,
    completedGoalsCount: 0,
    sharedCalendarItems: [
      {
        id: `fcal_demo_${Date.now().toString(36)}`,
        title: isEn ? 'Family Sunday Dinner & Movie Night' : 'นัดกินข้าวเย็นและดูหนังพร้อมหน้า',
        date: todayStr,
        time: '19:00',
        addedByName: demoName,
        createdAt: nowIso,
      },
    ],
    sharedHouseList: [
      {
        id: `fhouse_1_${Date.now().toString(36)}`,
        title: isEn ? 'Fresh milk & cat treats' : 'นมสดและขนมแมวเลีย',
        kind: 'shopping',
        checked: false,
        addedByName: demoName,
        createdAt: nowIso,
      },
      {
        id: `fhouse_2_${Date.now().toString(36)}`,
        title: isEn ? 'Dinner idea: Warm tofu & veggie soup' : 'มื้อเย็นวันนี้: แกงจืดเต้าหู้หมูสับร้อนๆ',
        kind: 'meal',
        checked: false,
        addedByName: ownerProfile.displayName,
        createdAt: nowIso,
      },
    ],
    coopStats: {
      streakDays: 1,
      lastActiveDate: getYesterdayDateStr(),
      choreCheckIns: 4,
      activeCheckIns: 3,
      sharedCatCare: {},
    },
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export function buildSharedCoopGoal(
  input: {
    title: string;
    description?: string;
    dimension: LifeDimension;
    category?: FamilyCoopGoalCategory;
    unit: string;
    targetTotal: number;
    trackingMode?: GoalTrackingMode;
    frequency?: FamilyGoalFrequency;
    periodTarget?: number;
    dailyStepHint?: number;
    targetDate: string;
    catCoat: CatCoat;
    catName?: string;
    createdByUid: string;
    createdByName: string;
  },
  language: AppLanguage = 'th'
): FamilySharedGoal {
  const isEn = language === 'en';
  const nowIso = new Date().toISOString();
  const category = inferCoopGoalCategory(input.title, input.dimension, input.category);
  const cleanCatName = input.catName?.trim().slice(0, 40) || undefined;
  const trackingMode: GoalTrackingMode = input.trackingMode === 'periodic' ? 'periodic' : 'cumulative';
  const frequency: FamilyGoalFrequency | undefined =
    trackingMode === 'periodic' ? input.frequency || 'weekly' : undefined;
  const periodTarget =
    trackingMode === 'periodic'
      ? Math.max(1, Math.round(input.periodTarget || input.dailyStepHint || 1))
      : undefined;
  return {
    id: `fgoal_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    title: input.title.trim().slice(0, 100),
    description: input.description?.trim().slice(0, 200) || undefined,
    dimension: input.dimension,
    category,
    unit: input.unit.trim().slice(0, 24) || (isEn ? 'times' : 'ครั้ง'),
    targetTotal: Math.max(1, Math.round(input.targetTotal)),
    currentTotal: 0,
    trackingMode,
    ...(frequency ? { frequency } : {}),
    ...(periodTarget ? { periodTarget } : {}),
    ...(trackingMode === 'periodic' ? { periodLogs: {}, memberPeriodContributions: {} } : {}),
    dailyStepHint: input.dailyStepHint ? Math.max(1, Math.round(input.dailyStepHint)) : undefined,
    targetDate: input.targetDate,
    catCoat: input.catCoat,
    ...(cleanCatName ? { catName: cleanCatName } : {}),
    createdByUid: input.createdByUid,
    createdByName: input.createdByName.trim().slice(0, 60) || (isEn ? 'Member' : 'สมาชิกบ้าน'),
    contributions: {},
    completed: false,
    createdAt: nowIso,
  };
}

export function applyCoopGoalCheckIn(
  room: FamilyRoom,
  goalId: string,
  contributorUid: string,
  contributorName: string,
  delta: number,
  existingUnlockedCoats: CatCoat[] = [],
  referenceDateKey?: string,
  language: AppLanguage = 'th'
): {
  nextRoom: FamilyRoom;
  justCompletedGoal?: FamilySharedGoal;
  justCompletedPeriod?: FamilySharedGoal;
  justRevealedGoal?: FamilySharedGoal;
  newlyUnlockedCats: SecretCatId[];
} {
  const isEn = language === 'en';
  const safeDelta = Number.isFinite(Number(delta)) ? Number(delta) : 0;
  if (safeDelta === 0) {
    return { nextRoom: room, newlyUnlockedCats: [] };
  }
  const nowIso = new Date().toISOString();
  const todayStr = referenceDateKey || getTodayDateStr();
  const yesterdayStr = getYesterdayDateStr();
  let justCompletedGoal: FamilySharedGoal | undefined;
  let justCompletedPeriod: FamilySharedGoal | undefined;
  let justRevealedGoal: FamilySharedGoal | undefined;
  const matchedGoal = room.sharedGoals.find((g) => g.id === goalId);
  const targetCategory: FamilyCoopGoalCategory = matchedGoal
    ? inferCoopGoalCategory(matchedGoal.title, matchedGoal.dimension, matchedGoal.category)
    : 'general';

  const revealedCoatsPool: CatCoat[] = [
    ...existingUnlockedCoats,
    ...room.sharedGoals
      .filter((g) => g.id !== goalId && g.currentTotal > 0 && g.catCoat)
      .map((g) => g.catCoat),
  ];

  const nextGoals = room.sharedGoals.map((goal) => {
    if (goal.id !== goalId) return goal;
    const wasUnrevealed = goal.currentTotal <= 0 && safeDelta > 0;
    const rolledCoat = wasUnrevealed
      ? pickDiverseCatCoat(goal.dimension, revealedCoatsPool)
      : goal.catCoat;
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
    let reachedPeriodNow = false;

    if (goal.trackingMode === 'periodic') {
      const prevStatus = getFamilyGoalPeriodStatus(goal, todayStr);
      const pKey = getFamilyGoalPeriodKey(goal, todayStr);
      const prevPeriodVal = Number(goal.periodLogs?.[pKey] || 0);
      const nextPeriodVal = Number(Math.max(0, prevPeriodVal + safeDelta).toFixed(2));
      const dailyPatch =
        pKey !== todayStr
          ? {
              [todayStr]: Number(
                Math.max(0, Number(goal.periodLogs?.[todayStr] || 0) + safeDelta).toFixed(2)
              ),
            }
          : {};
      nextPeriodLogs = {
        ...(goal.periodLogs || {}),
        ...dailyPatch,
        [pKey]: nextPeriodVal,
      };
      const prevMemberMap = goal.memberPeriodContributions?.[pKey] || {};
      const prevDailyMemberMap =
        pKey !== todayStr ? goal.memberPeriodContributions?.[todayStr] || {} : null;
      nextMemberPeriodContributions = {
        ...(goal.memberPeriodContributions || {}),
        ...(pKey !== todayStr && prevDailyMemberMap
          ? {
              [todayStr]: {
                ...prevDailyMemberMap,
                [contributorUid]: Number(
                  Math.max(0, (prevDailyMemberMap[contributorUid] || 0) + safeDelta).toFixed(2)
                ),
              },
            }
          : {}),
        [pKey]: {
          ...prevMemberMap,
          [contributorUid]: Number(Math.max(0, (prevMemberMap[contributorUid] || 0) + safeDelta).toFixed(2)),
        },
      };
      reachedPeriodNow = safeDelta > 0 && !prevStatus.isComplete && nextPeriodVal >= prevStatus.periodTarget;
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
      catCoat: rolledCoat,
      category: targetCategory,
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
      completedAt: reachedNow ? nowIso : safeDelta < 0 && nextTotal < goal.targetTotal ? undefined : goal.completedAt,
      snoozedUntil: safeDelta > 0 ? undefined : goal.snoozedUntil,
    };
    if (wasUnrevealed) {
      justRevealedGoal = updated;
    }
    if (reachedNow) {
      justCompletedGoal = updated;
    }
    if (reachedPeriodNow) {
      justCompletedPeriod = updated;
    }
    return updated;
  });

  const prevStats = getRoomCoopStats(room);
  let nextStreak = prevStats.streakDays;
  if (safeDelta > 0) {
    if (!prevStats.lastActiveDate) {
      nextStreak = 1;
    } else if (prevStats.lastActiveDate === todayStr) {
      // Never double-increment streak within the same logical day
      nextStreak = Math.max(1, prevStats.streakDays);
    } else if (prevStats.lastActiveDate === yesterdayStr) {
      nextStreak = prevStats.streakDays + 1;
    } else {
      nextStreak = 1;
    }
  }

  const nextStats: FamilyCoopStats =
    safeDelta > 0
      ? {
          ...prevStats,
          streakDays: nextStreak,
          lastActiveDate: todayStr,
          choreCheckIns:
            prevStats.choreCheckIns + (targetCategory === 'chore' ? 1 : 0),
          activeCheckIns:
            prevStats.activeCheckIns + (targetCategory === 'active' ? 1 : 0),
        }
      : prevStats;

  const nextCompletedCount =
    safeDelta > 0 && (justCompletedGoal || justCompletedPeriod)
      ? (room.completedGoalsCount || 0) + 1
      : room.completedGoalsCount || 0;
  const nextCheckIns = (room.totalCoopCheckIns || 0) + (safeDelta > 0 ? 1 : 0);

  const prevUnlocked = new Set<SecretCatId>(room.unlockedFamilySecretCats || []);
  const candidateRoom: FamilyRoom = {
    ...room,
    sharedGoals: nextGoals,
    completedGoalsCount: nextCompletedCount,
    totalCoopCheckIns: nextCheckIns,
    coopStats: nextStats,
    updatedAt: nowIso,
  };
  const nextUnlocked =
    safeDelta > 0 ? evaluateFamilySecretCatUnlocks(candidateRoom) : Array.from(prevUnlocked);
  const newlyUnlockedCats = nextUnlocked.filter((id) => !prevUnlocked.has(id));

  return {
    nextRoom: {
      ...candidateRoom,
      unlockedFamilySecretCats: nextUnlocked,
    },
    justCompletedGoal,
    justCompletedPeriod,
    justRevealedGoal,
    newlyUnlockedCats,
  };
}

export function applyFamilyCheer(
  room: FamilyRoom,
  cheerInput: Omit<FamilyCheerMessage, 'id' | 'createdAt'>,
  language: AppLanguage = 'th'
): { nextRoom: FamilyRoom; cheer: FamilyCheerMessage } {
  const nowIso = new Date().toISOString();
  const inferredType: 'hug' | 'cheer' =
    cheerInput.type ||
    (cheerInput.emoji === '🫂' || cheerInput.emoji === '🤍' ? 'hug' : 'cheer');
  const cheer: FamilyCheerMessage = {
    id: `cheer_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    fromUid: cheerInput.fromUid,
    fromName:
      cheerInput.fromName.trim().slice(0, 60) || (language === 'en' ? 'Member' : 'สมาชิกบ้าน'),
    toUid: cheerInput.toUid,
    toName: cheerInput.toName?.trim().slice(0, 60),
    goalTitle: cheerInput.goalTitle?.trim().slice(0, 100),
    type: inferredType,
    emoji: cheerInput.emoji.slice(0, 8) || '🐾',
    message: cheerInput.message.trim().slice(0, 180),
    createdAt: nowIso,
  };
  const nextCheers = [cheer, ...(room.cheers || [])].slice(0, 40);
  return {
    cheer,
    nextRoom: {
      ...room,
      cheers: nextCheers,
      totalCheersSent: (room.totalCheersSent || 0) + 1,
      updatedAt: nowIso,
    },
  };
}

export function applySharedFamilyCatCare(
  room: FamilyRoom,
  secretId: SecretCatId,
  action: 'pet' | 'treat',
  memberName: string,
  language: AppLanguage = 'th'
): FamilyRoom {
  const nowIso = new Date().toISOString();
  const prevStats = getRoomCoopStats(room);
  const existingCare: FamilyCatCareState = prevStats.sharedCatCare?.[secretId] || {
    bondingXp: 0,
    petCount: 0,
    treatCount: 0,
  };
  const updatedCare: FamilyCatCareState = {
    bondingXp: existingCare.bondingXp + (action === 'treat' ? 18 : 6),
    petCount: existingCare.petCount + (action === 'pet' ? 1 : 0),
    treatCount: existingCare.treatCount + (action === 'treat' ? 1 : 0),
    lastCaredByName: memberName.trim().slice(0, 60) || (language === 'en' ? 'Member' : 'สมาชิกบ้าน'),
    lastCaredAt: nowIso,
  };
  return {
    ...room,
    coopStats: {
      ...prevStats,
      sharedCatCare: {
        ...(prevStats.sharedCatCare || {}),
        [secretId]: updatedCare,
      },
    },
    updatedAt: nowIso,
  };
}

export const FAMILY_PARK_TREAT_COST = 5;

export function getFamilyGoalCatCareKey(goalId: string): string {
  return `goal:${goalId}`;
}

export function isFamilyGoalCatHungry(
  goal: FamilySharedGoal,
  happiness: number,
  nowMs = Date.now()
): boolean {
  if (goal.currentTotal <= 0 || goal.completed) return false;
  const latestContribIso = Object.values(goal.contributions || {}).reduce<string | null>(
    (latest, c) => {
      if (!c.lastUpdatedAt) return latest;
      return !latest || c.lastUpdatedAt > latest ? c.lastUpdatedAt : latest;
    },
    null
  );
  const daysSinceLastContrib = latestContribIso
    ? (nowMs - new Date(latestContribIso).getTime()) / (1000 * 60 * 60 * 24)
    : 99;
  return daysSinceLastContrib >= 2 && happiness < 80;
}

export function computeCoopGoalCatStats(
  goal: FamilySharedGoal,
  care?: FamilyCatCareState
): {
  totalXp: number;
  level: number;
  xpInLevel: number;
  xpPerLevel: number;
  stage: 1 | 2 | 3 | 4;
  growthProgress: number;
  happiness: number;
  fullness: number;
  bodyScore: number;
  bodyCondition: 'slim' | 'healthy' | 'chubby';
  isHungry: boolean;
  petCount: number;
  treatCount: number;
  progressPct: number;
  lastCaredByName?: string;
} {
  const progressPct = Math.min(
    100,
    Math.round((Math.max(0, goal.currentTotal) / Math.max(1, goal.targetTotal)) * 100)
  );
  const goalProgressXp = Math.round(progressPct * 1.2) + (goal.completed ? 60 : 0);
  const careXp = Math.max(0, care?.bondingXp || 0);
  const totalXp = goalProgressXp + careXp;
  const xpPerLevel = 30;
  const level = Math.max(1, Math.floor(totalXp / xpPerLevel) + 1);
  const xpInLevel = totalXp % xpPerLevel;
  const stage = Math.min(4, Math.max(1, Math.ceil(level / 2))) as 1 | 2 | 3 | 4;
  // Map family goal cat growth stage from level/XP & goal progress so Lv.1 always renders as Kitten (<= 33%)
  const levelGrowthPct = Math.min(99, Math.round((totalXp / 120) * 100));
  const growthProgress =
    goal.completed || progressPct >= 100
      ? 100
      : level <= 1
      ? Math.min(33, Math.max(progressPct, Math.round((xpInLevel / xpPerLevel) * 33)))
      : Math.min(99, Math.max(progressPct, levelGrowthPct));
  const baseHappiness = Math.min(92, 68 + Math.round(progressPct * 0.24));
  const happiness = Math.min(100, Math.max(50, care?.happiness ?? baseHappiness));
  const treatCount = care?.treatCount || 0;
  const isHungry = isFamilyGoalCatHungry(goal, happiness);

  // Derived fullness & bodyScore consistent with happiness, shared treats, and goal progress
  // (keeps existing familyRooms Firestore documents 100% compatible with zero schema migration)
  const fullness =
    goal.currentTotal <= 0
      ? 70
      : isHungry
      ? Math.max(20, Math.min(44, Math.round(happiness * 0.48)))
      : Math.min(
          100,
          Math.max(
            48,
            Math.round(happiness * 0.72 + Math.min(28, treatCount * 6 + Math.round(progressPct * 0.16)))
          )
        );

  const bodyScore = isHungry
    ? 24
    : Math.min(
        82,
        Math.max(
          46,
          Math.round(48 + Math.min(24, treatCount * 3) + Math.round(progressPct * 0.1))
        )
      );
  const bodyCondition: 'slim' | 'healthy' | 'chubby' =
    bodyScore < 30 ? 'slim' : bodyScore > 75 ? 'chubby' : 'healthy';

  return {
    totalXp,
    level,
    xpInLevel,
    xpPerLevel,
    stage,
    growthProgress,
    happiness,
    fullness,
    bodyScore,
    bodyCondition,
    isHungry,
    petCount: care?.petCount || 0,
    treatCount,
    progressPct,
    lastCaredByName: care?.lastCaredByName,
  };
}

export function applySharedFamilyGoalCatCare(
  room: FamilyRoom,
  goalId: string,
  action: 'pet' | 'treat',
  memberName: string,
  language: AppLanguage = 'th'
): {
  nextRoom: FamilyRoom;
  xpGain: number;
  happinessGain: number;
  levelBefore: number;
  levelAfter: number;
  leveledUp: boolean;
} {
  const nowIso = new Date().toISOString();
  const prevStats = getRoomCoopStats(room);
  const careKey = getFamilyGoalCatCareKey(goalId);
  const goal = (room.sharedGoals || []).find((g) => g.id === goalId);
  const existingCare: FamilyCatCareState | undefined = prevStats.sharedCatCare?.[careKey];
  const beforeStats = goal
    ? computeCoopGoalCatStats(goal, existingCare)
    : { level: 1, happiness: 70 };

  const xpGain = action === 'treat' ? 20 : 8;
  const happinessGain = action === 'treat' ? 15 : 8;
  const nextHappiness = Math.min(100, beforeStats.happiness + happinessGain);

  const updatedCare: FamilyCatCareState = {
    bondingXp: (existingCare?.bondingXp || 0) + xpGain,
    happiness: nextHappiness,
    petCount: (existingCare?.petCount || 0) + (action === 'pet' ? 1 : 0),
    treatCount: (existingCare?.treatCount || 0) + (action === 'treat' ? 1 : 0),
    lastCaredByName: memberName.trim().slice(0, 60) || (language === 'en' ? 'Member' : 'สมาชิกบ้าน'),
    lastCaredAt: nowIso,
  };

  const afterStats = goal
    ? computeCoopGoalCatStats(goal, updatedCare)
    : { level: beforeStats.level };

  return {
    nextRoom: {
      ...room,
      coopStats: {
        ...prevStats,
        sharedCatCare: {
          ...(prevStats.sharedCatCare || {}),
          [careKey]: updatedCare,
        },
      },
      updatedAt: nowIso,
    },
    xpGain,
    happinessGain,
    levelBefore: beforeStats.level,
    levelAfter: afterStats.level,
    leveledUp: afterStats.level > beforeStats.level,
  };
}

export type CloudRoomExtrasPatch = Partial<
  Pick<
    FamilyRoom,
    | 'roomName'
    | 'sharedGoals'
    | 'cheers'
    | 'unlockedFamilySecretCats'
    | 'totalCoopCheckIns'
    | 'totalCheersSent'
    | 'completedGoalsCount'
    | 'sharedCalendarItems'
    | 'sharedHouseList'
    | 'coopStats'
  >
>;

function cleanFirestoreValue(v: unknown): unknown {
  if (v === undefined || v === null) return null;
  if (Array.isArray(v)) return v.filter((x) => x !== undefined).map(cleanFirestoreValue);
  if (typeof v === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, val] of Object.entries(v as Record<string, unknown>)) {
      if (val === undefined) continue;
      out[k] = cleanFirestoreValue(val);
    }
    return out;
  }
  return v;
}

function buildSanitizedRoomExtrasPayload(
  patch: CloudRoomExtrasPatch,
  timestampValue: unknown,
  language: AppLanguage = 'th'
): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    updatedAt: timestampValue,
  };
  if (patch.roomName !== undefined) {
    payload.roomName =
      patch.roomName.trim().slice(0, 80) ||
      (language === 'en' ? 'Our Family Space' : 'บ้านแมวของเรา');
  }
  if (patch.sharedGoals !== undefined) {
    payload.sharedGoals = cleanFirestoreValue(patch.sharedGoals.slice(0, 100));
  }
  if (patch.cheers !== undefined) {
    payload.cheers = cleanFirestoreValue(patch.cheers.slice(0, 50));
  }
  if (patch.unlockedFamilySecretCats !== undefined) {
    payload.unlockedFamilySecretCats = patch.unlockedFamilySecretCats.slice(0, 10);
  }
  if (patch.totalCoopCheckIns !== undefined) {
    payload.totalCoopCheckIns = Math.max(0, Math.min(1_000_000, Math.floor(patch.totalCoopCheckIns)));
  }
  if (patch.totalCheersSent !== undefined) {
    payload.totalCheersSent = Math.max(0, Math.min(1_000_000, Math.floor(patch.totalCheersSent)));
  }
  if (patch.completedGoalsCount !== undefined) {
    payload.completedGoalsCount = Math.max(0, Math.min(10_000, Math.floor(patch.completedGoalsCount)));
  }
  if (patch.sharedCalendarItems !== undefined) {
    payload.sharedCalendarItems = cleanFirestoreValue(patch.sharedCalendarItems.slice(0, 60));
  }
  if (patch.sharedHouseList !== undefined) {
    payload.sharedHouseList = cleanFirestoreValue(patch.sharedHouseList.slice(0, 80));
  }
  if (patch.coopStats !== undefined) {
    payload.coopStats = cleanFirestoreValue(patch.coopStats);
  }
  return payload;
}

export async function persistCloudRoomExtras(
  roomId: string,
  patch: CloudRoomExtrasPatch,
  language: AppLanguage = 'th'
): Promise<void> {
  if (!db || !roomId) return;
  const { doc, serverTimestamp, updateDoc } = await import('firebase/firestore');
  const { handleFirestoreError, OperationType } = await import('./firebaseCloudSync');
  const path = `${FAMILY_ROOMS_COLLECTION}/${roomId}`;
  const payload = buildSanitizedRoomExtrasPayload(patch, serverTimestamp(), language);

  try {
    await updateDoc(doc(db, FAMILY_ROOMS_COLLECTION, roomId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/**
 * Atomically reads the latest FamilyRoom document inside a Firestore transaction,
 * applies the caller's deterministic updater against live server state, and commits.
 * Prevents concurrent family writes (cheers, sharedHouseList, sharedGoals,
 * sharedCalendarItems, coopStats) from overwriting each other.
 */
export async function transactCloudRoomExtras(
  roomId: string,
  updater: (currentRoom: FamilyRoom) => CloudRoomExtrasPatch | null,
  language: AppLanguage = 'th'
): Promise<FamilyRoom | null> {
  if (!db || !roomId) return null;
  const { doc, runTransaction, serverTimestamp } = await import('firebase/firestore');
  const { handleFirestoreError, OperationType } = await import('./firebaseCloudSync');
  const path = `${FAMILY_ROOMS_COLLECTION}/${roomId}`;
  const roomRef = doc(db, FAMILY_ROOMS_COLLECTION, roomId);

  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) return null;
      const currentRoom = hydrateRoomDoc(snap.data() as Record<string, unknown>, language);
      const patch = updater(currentRoom);
      if (!patch) return currentRoom;
      const payload = buildSanitizedRoomExtrasPayload(patch, serverTimestamp(), language);
      tx.update(roomRef, payload);
      return {
        ...currentRoom,
        ...patch,
        updatedAt: new Date().toISOString(),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
    return null;
  }
}

export type { CloudUserProfile, FamilyCalendarItem, FamilyHouseListItem };
