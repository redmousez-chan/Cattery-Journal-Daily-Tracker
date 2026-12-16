import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Eye,
  EyeOff,
  Lock,
  ShoppingBag,
} from 'lucide-react';
import {
  CAT_BEDROOM_UNLOCK_THRESHOLD,
  CAT_GARDEN_UNLOCK_THRESHOLD,
  CAT_STUDY_UNLOCK_THRESHOLD,
  getCatBodyScore,
  getCatCareStatus,
  getCatPlumpness,
  getCatStageInfo,
  getEffectiveCatGoalProgressPercent,
  isCatChubby,
} from '../data/dimensions';
import {
  ROOM_ITEM_PLACEMENTS,
  SCENE_BACKDROPS,
  getRoomItemImageUrl,
  getSceneDepthZIndex,
} from '../data/githubAssets';
import { getLogicalTodayKey } from '../utils/logicalDate';
import type { AppLanguage, CatSanctuaryScene, CompanionCat, Goal } from '../types/journal';
import type { ProPaywallReason } from '../services/proEntitlement';
import { CatSvg, type CatAnimState } from './CatSvg';

export const MAX_CATS_PER_SCENE = 6;
export type CatZoneAssignment = CatSanctuaryScene | 'resting';

interface CatLivingRoomProps {
  cats: CompanionCat[];
  /** Linked goals for computing each cat's age-stage size (0-33% Kitten, 34-79% Junior, 80-100% Adult + Crown) */
  goals?: Goal[];
  /** Total unlocked personal cats (0–5: Room, 6–11: +Bedroom, 12–17: +Garden, 18+: +Study Room) */
  unlockedCatCount?: number;
  selectedCatId: string;
  onSelectCat: (catId: string) => void;
  onMoveCatPosition?: (
    catId: string,
    scene: CatSanctuaryScene,
    xPercent: number,
    bottomPercent: number
  ) => void;
  onResetCatPositions?: (scene: CatSanctuaryScene) => void;
  /** Optional callback notifying parent of current room/resting assignment per cat */
  onZonesChange?: (zones: Record<string, CatZoneAssignment>) => void;
  /** Optional scene jump request (e.g. after user moves a cat or buys an item for a room) */
  focusSceneRequest?: { scene: CatSanctuaryScene; tick: number } | null;
  pettedCatId?: string | null;
  eatingCatId?: string | null;
  speechBubble?: { catId: string; text: string } | null;
  placedItems?: string[];
  sparkleItemId?: string | null;
  shopCoins?: number;
  onOpenShop?: () => void;
  language?: AppLanguage;
  embedded?: boolean;
  /** Visual-first Home Hero mode: show floating mood/hunger icons above cats instead of verbose text */
  visualMoodIcons?: boolean;
  /** Incrementing tick to make all cats jump joyfully (e.g. after pressing Welcome Hug CTA) */
  celebrateAllTick?: number;
  /** Triggered when a daily habit is checked in or a cat is fed: makes linked cat bounce with floating hearts */
  heartBurst?: { catId: string; tick: number } | null;
  /** When Rest Mode ("วันนี้ขอพักใจ") is active today, cats nap peacefully with frozen decay */
  isRestDay?: boolean;
  isPro?: boolean;
  onRequestPro?: (reason: ProPaywallReason) => void;
}

type LivingRoomPose = {
  activity: CatAnimState;
  labelTh: string;
  labelEn: string;
  xPercent: number;
  bottomPercent: number;
  roam?: boolean;
};

// 6 widely staggered, floor-aligned spots (bottom: 4%..14%) across the 16:9 Living Room floor
const LIVING_ROOM_POSES: LivingRoomPose[] = [
  { activity: 'scratching', labelTh: 'ขูดเล็บเล่น', labelEn: 'Scratching', xPercent: 12, bottomPercent: 5 },
  { activity: 'jumping', labelTh: 'กระโดดเล่น', labelEn: 'Hopping', xPercent: 88, bottomPercent: 5 },
  { activity: 'sleepingCurled', labelTh: 'นอนขดตัวกลม', labelEn: 'Curled nap', xPercent: 28, bottomPercent: 13 },
  { activity: 'scratchingEar', labelTh: 'เกาหูสบายใจ', labelEn: 'Scratching ear', xPercent: 72, bottomPercent: 13 },
  { activity: 'walking', labelTh: 'เดินเล่นทั่วห้อง', labelEn: 'Wandering', xPercent: 44, bottomPercent: 4, roam: true },
  { activity: 'sleepingBellyUp', labelTh: 'นอนหงายท้องสบาย', labelEn: 'Belly-up nap', xPercent: 58, bottomPercent: 11 },
];

// 6 widely staggered, floor-aligned spots (bottom: 4%..14%) across the 16:9 Cozy Bedroom floor
const BEDROOM_POSES: LivingRoomPose[] = [
  { activity: 'grooming', labelTh: 'นั่งพักมุมห้องนอน', labelEn: 'Cozy corner', xPercent: 11, bottomPercent: 5 },
  { activity: 'playing', labelTh: 'เล่นหมอนนุ่มนิ่ม', labelEn: 'Pillow play', xPercent: 88, bottomPercent: 6 },
  { activity: 'sleepingCurled', labelTh: 'นอนขดบนพรมนุ่ม', labelEn: 'Curled on rug', xPercent: 27, bottomPercent: 13 },
  { activity: 'scratchingEar', labelTh: 'เกาหูข้างเตียง', labelEn: 'Ear scratch by bed', xPercent: 73, bottomPercent: 13 },
  { activity: 'walking', labelTh: 'เดินย่องเล่นทั่วห้องนอน', labelEn: 'Prowling bedroom', xPercent: 44, bottomPercent: 4, roam: true },
  { activity: 'sleepingBellyUp', labelTh: 'นอนกลิ้งบนพรมนุ่ม', labelEn: 'Rug belly-up', xPercent: 60, bottomPercent: 10 },
];

// 6 widely staggered, floor-aligned spots (bottom: 4%..14%) across the 16:9 Private Garden lawn
const GARDEN_POSES: LivingRoomPose[] = [
  { activity: 'walking', labelTh: 'เดินเล่นในสวน', labelEn: 'Strolling', xPercent: 12, bottomPercent: 5, roam: true },
  { activity: 'scratching', labelTh: 'ขูดเล็บต้นไม้', labelEn: 'Tree scratching', xPercent: 87, bottomPercent: 6 },
  { activity: 'sleepingCurled', labelTh: 'นอนขดตัวใต้ต้นไม้', labelEn: 'Curled nap under tree', xPercent: 28, bottomPercent: 14 },
  { activity: 'grooming', labelTh: 'นั่งชมสวนสวย', labelEn: 'Garden view', xPercent: 72, bottomPercent: 14 },
  { activity: 'playing', labelTh: 'กลิ้งบนสนามหญ้า', labelEn: 'Grass rolling', xPercent: 45, bottomPercent: 4 },
  { activity: 'sleepingBellyUp', labelTh: 'นอนหงายท้องอาบแดด', labelEn: 'Belly-up sunbathing', xPercent: 59, bottomPercent: 12 },
];

// 6 widely staggered, floor-aligned spots (bottom: 4%..14%) across the 16:9 Study Room floor
const STUDY_ROOM_POSES: LivingRoomPose[] = [
  { activity: 'grooming', labelTh: 'นั่งเฝ้าโต๊ะทำงาน', labelEn: 'Desk supervisor', xPercent: 12, bottomPercent: 5 },
  { activity: 'scratching', labelTh: 'ลับเล็บข้างชั้นหนังสือ', labelEn: 'Bookshelf stretch', xPercent: 87, bottomPercent: 5 },
  { activity: 'sleepingCurled', labelTh: 'งีบข้างกองหนังสือ', labelEn: 'Bookish nap', xPercent: 28, bottomPercent: 13 },
  { activity: 'playing', labelTh: 'เล่นเงาแดดหน้าต่าง', labelEn: 'Sunbeam play', xPercent: 72, bottomPercent: 13 },
  { activity: 'walking', labelTh: 'เดินตรวจห้องทำงาน', labelEn: 'Study patrol', xPercent: 44, bottomPercent: 4, roam: true },
  { activity: 'sleepingBellyUp', labelTh: 'นอนกลิ้งบนพรมทำงาน', labelEn: 'Study rug nap', xPercent: 58, bottomPercent: 11 },
];

function fisherYatesShuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

function getCatSceneCustomPos(cat: CompanionCat, s: CatSanctuaryScene) {
  return s === 'garden'
    ? cat.gardenPos
    : s === 'bedroom'
    ? cat.bedroomPos
    : s === 'study'
    ? cat.studyPos
    : cat.roomPos;
}

function hasCustomPositionInScene(cat: CompanionCat, s: CatSanctuaryScene): boolean {
  return Boolean(getCatSceneCustomPos(cat, s));
}

function resolveCatHeightPercent(pose: CatAnimState): number {
  if (pose === 'sleeping' || pose === 'sleepingCurled' || pose === 'sleepingBellyUp') {
    return 24;
  }
  return 28;
}

/**
 * Assigns cats across all unlocked scenes (up to 4 scenes x 6 = 24 active slots).
 * - Strictly enforces MAX_CATS_PER_SCENE (6) per scene.
 * - Respects user-assigned preferredScene and position locks.
 * - Auto-rotates remaining cats randomly on startup or Dice shuffle, favoring resting cats on shuffle.
 */
function buildCappedCatZones(
  list: CompanionCat[],
  scenes: CatSanctuaryScene[],
  prevZones: Record<string, CatZoneAssignment>,
  opts: { isShuffle: boolean; preserveExisting: boolean }
): Record<string, CatZoneAssignment> {
  const safeScenes: CatSanctuaryScene[] = scenes.length > 0 ? scenes : ['room'];
  const validSceneSet = new Set<CatSanctuaryScene>(safeScenes);
  const buckets: Record<CatSanctuaryScene, string[]> = {
    room: [],
    bedroom: [],
    garden: [],
    study: [],
  };
  const placed = new Set<string>();

  const tryPlace = (catId: string, target: CatSanctuaryScene): boolean => {
    if (placed.has(catId)) return false;
    if (!validSceneSet.has(target)) return false;
    if (buckets[target].length >= MAX_CATS_PER_SCENE) return false;
    buckets[target].push(catId);
    placed.add(catId);
    return true;
  };

  // 1. Place cats with an explicit user-assigned preferredScene in an unlocked room
  for (const s of safeScenes) {
    const assignedToScene = list.filter((c) => c.preferredScene === s);
    if (assignedToScene.length === 0) continue;

    let ordered: CompanionCat[];
    if (opts.isShuffle && assignedToScene.length > MAX_CATS_PER_SCENE) {
      const posLocked = assignedToScene.filter((c) => hasCustomPositionInScene(c, s));
      const restOfAssigned = assignedToScene.filter((c) => !hasCustomPositionInScene(c, s));
      const wasResting = fisherYatesShuffle(
        restOfAssigned.filter((c) => prevZones[c.id] === 'resting')
      );
      const wasActive = fisherYatesShuffle(
        restOfAssigned.filter((c) => prevZones[c.id] !== 'resting')
      );
      ordered = [...posLocked, ...wasResting, ...wasActive];
    } else {
      const now = Date.now();
      ordered = [...assignedToScene].sort((a, b) => {
        const aTime = a.preferredSceneUpdatedAt || 0;
        const bTime = b.preferredSceneUpdatedAt || 0;
        const aLocked = hasCustomPositionInScene(a, s);
        const bLocked = hasCustomPositionInScene(b, s);
        const aRecent = now - aTime < 10_000;
        const bRecent = now - bTime < 10_000;
        if (aRecent !== bRecent) return aRecent ? -1 : 1;
        if (aRecent && bRecent && aTime !== bTime) return bTime - aTime;
        if (aLocked !== bLocked) return aLocked ? -1 : 1;
        return bTime - aTime;
      });
    }

    for (const cat of ordered) {
      tryPlace(cat.id, s);
    }
  }

  // 2. Keep cats with a custom dragged position lock in an unlocked scene (when not shuffling)
  if (!opts.isShuffle) {
    for (const cat of list) {
      if (placed.has(cat.id)) continue;
      for (const s of safeScenes) {
        if (hasCustomPositionInScene(cat, s) && tryPlace(cat.id, s)) {
          break;
        }
      }
    }
  }

  // 3. Preserve existing active scene placements ONLY when user has more cats than fit in one room
  if (opts.preserveExisting && !opts.isShuffle && list.length > MAX_CATS_PER_SCENE) {
    for (const cat of list) {
      if (placed.has(cat.id)) continue;
      if (cat.preferredScene && validSceneSet.has(cat.preferredScene)) continue;
      const prev = prevZones[cat.id];
      if (prev && prev !== 'resting' && validSceneSet.has(prev)) {
        tryPlace(cat.id, prev);
      }
    }
  }

  // 4. Prioritize unlocked present cats (including secret cats like Crystal).
  //    - When only 1 room ('room') is unlocked (0–5 cats), all unlocked cats appear together in Living Room.
  //    - When 2+ rooms are unlocked (6+ cats), distribute remaining unlocked cats evenly across all unlocked rooms
  //      so no unlocked room ever appears empty.
  const remaining = list.filter((c) => !placed.has(c.id));
  const unlockedPresentRemaining = remaining.filter((c) => c.unlocked && !c.isRunaway);
  const otherRemaining = remaining.filter((c) => !c.unlocked || c.isRunaway);

  const orderedRemaining =
    opts.isShuffle && safeScenes.length > 1
      ? [
          ...fisherYatesShuffle(
            unlockedPresentRemaining.filter((c) => prevZones[c.id] === 'resting')
          ),
          ...fisherYatesShuffle(
            unlockedPresentRemaining.filter((c) => prevZones[c.id] !== 'resting')
          ),
          ...fisherYatesShuffle(otherRemaining),
        ]
      : [...unlockedPresentRemaining, ...otherRemaining];

  for (const cat of orderedRemaining) {
    const openScenes = safeScenes.filter((s) => buckets[s].length < MAX_CATS_PER_SCENE);
    if (openScenes.length === 0) break;
    if (safeScenes.length > 1) {
      openScenes.sort((a, b) => buckets[a].length - buckets[b].length);
      const minCount = buckets[openScenes[0]].length;
      if (opts.isShuffle) {
        const tied = openScenes.filter((s) => buckets[s].length === minCount);
        const chosen = tied[Math.floor(Math.random() * tied.length)];
        tryPlace(cat.id, chosen);
      } else {
        tryPlace(cat.id, openScenes[0]);
      }
    } else {
      // Only Living Room is unlocked: keep all unlocked cats together in 'room'
      tryPlace(cat.id, openScenes[0]);
    }
  }

  const result: Record<string, CatZoneAssignment> = {};
  for (const s of safeScenes) {
    for (const id of buckets[s]) {
      result[id] = s;
    }
  }
  for (const cat of list) {
    if (!result[cat.id]) {
      result[cat.id] = 'resting';
    }
  }
  return result;
}

export const CatLivingRoom: React.FC<CatLivingRoomProps> = ({
  cats,
  goals = [],
  unlockedCatCount,
  selectedCatId,
  onSelectCat,
  onMoveCatPosition,
  onResetCatPositions,
  onZonesChange,
  focusSceneRequest = null,
  pettedCatId,
  eatingCatId = null,
  speechBubble = null,
  placedItems = [],
  sparkleItemId = null,
  onOpenShop,
  language = 'th',
  embedded = false,
  visualMoodIcons = false,
  celebrateAllTick = 0,
  heartBurst = null,
  isRestDay = false,
  isPro = true,
  onRequestPro,
}) => {
  const isEn = language === 'en';
  const todayKey = getLogicalTodayKey();
  const [isCelebratingAll, setIsCelebratingAll] = useState(false);
  const [activeHeartCatId, setActiveHeartCatId] = useState<string | null>(null);
  const [showAllNameTags, setShowAllNameTags] = useState(false);
  const [tappedCatId, setTappedCatId] = useState<string | null>(null);
  const prevCelebrateTickRef = useRef<number>(celebrateAllTick);
  const prevHeartTickRef = useRef<number>(heartBurst?.tick || 0);

  useEffect(() => {
    if (celebrateAllTick > 0 && celebrateAllTick !== prevCelebrateTickRef.current) {
      prevCelebrateTickRef.current = celebrateAllTick;
      setIsCelebratingAll(true);
      const t = window.setTimeout(() => setIsCelebratingAll(false), 2800);
      return () => window.clearTimeout(t);
    }
  }, [celebrateAllTick]);

  useEffect(() => {
    if (heartBurst && heartBurst.tick > 0 && heartBurst.tick !== prevHeartTickRef.current) {
      prevHeartTickRef.current = heartBurst.tick;
      setActiveHeartCatId(heartBurst.catId);
      const t = window.setTimeout(() => setActiveHeartCatId(null), 2200);
      return () => window.clearTimeout(t);
    }
  }, [heartBurst]);

  // 4-Room Cattery Unlock by Cat Count:
  // Scene 1: Living Room (always unlocked, 1+ cats)
  // Scene 2: Bedroom (6+ unlocked cats)
  // Scene 3: Private Garden (12+ unlocked cats)
  // Scene 4: Study Room (18+ unlocked cats)
  const effectiveUnlockedCount =
    typeof unlockedCatCount === 'number'
      ? unlockedCatCount
      : cats.filter((c) => c.unlocked).length;
  const bedroomUnlocked = effectiveUnlockedCount >= CAT_BEDROOM_UNLOCK_THRESHOLD;
  const gardenUnlocked = effectiveUnlockedCount >= CAT_GARDEN_UNLOCK_THRESHOLD;
  const studyUnlocked = effectiveUnlockedCount >= CAT_STUDY_UNLOCK_THRESHOLD;

  const unlockedScenes = useMemo<CatSanctuaryScene[]>(() => {
    const list: CatSanctuaryScene[] = ['room'];
    if (bedroomUnlocked) list.push('bedroom');
    if (gardenUnlocked) list.push('garden');
    if (studyUnlocked) list.push('study');
    return list;
  }, [bedroomUnlocked, gardenUnlocked, studyUnlocked]);

  const multiRoomActive = unlockedScenes.length > 1;
  const [scene, setScene] = useState<CatSanctuaryScene>('room');
  const [poseShuffleOffset, setPoseShuffleOffset] = useState(0);
  const [lockedNotice, setLockedNotice] = useState<string | null>(null);
  const lockedNoticeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!unlockedScenes.includes(scene)) {
      setScene('room');
    }
  }, [unlockedScenes, scene]);

  useEffect(() => {
    return () => {
      if (lockedNoticeTimerRef.current) window.clearTimeout(lockedNoticeTimerRef.current);
    };
  }, []);

  const showLockedHint = (target: 'bedroom' | 'garden' | 'study') => {
    const threshold =
      target === 'bedroom'
        ? CAT_BEDROOM_UNLOCK_THRESHOLD
        : target === 'garden'
        ? CAT_GARDEN_UNLOCK_THRESHOLD
        : CAT_STUDY_UNLOCK_THRESHOLD;
    const missing = Math.max(1, threshold - effectiveUnlockedCount);
    const roomNameEn =
      target === 'bedroom'
        ? 'Cozy Bedroom'
        : target === 'garden'
        ? 'Private Garden'
        : 'Study Room';
    const roomNameTh =
      target === 'bedroom'
        ? 'ห้องนอน'
        : target === 'garden'
        ? 'สวนส่วนตัว'
        : 'ห้องทำงาน';
    const msg = isEn
      ? `🔒 Need at least ${threshold} cats to unlock "${roomNameEn}" (${effectiveUnlockedCount}/${threshold} cats · ${missing} more to go)`
      : `🔒 ต้องมีน้องแมวอย่างน้อย ${threshold} ตัวเพื่อปลดล็อก "${roomNameTh}" (ตอนนี้มี ${effectiveUnlockedCount}/${threshold} ตัว · อีก ${missing} ตัว)`;
    setLockedNotice(msg);
    if (lockedNoticeTimerRef.current) window.clearTimeout(lockedNoticeTimerRef.current);
    lockedNoticeTimerRef.current = window.setTimeout(() => {
      setLockedNotice(null);
      lockedNoticeTimerRef.current = null;
    }, 4500);
  };

  // Capped zone assignment (max 6 cats per scene) across all unlocked scenes + 'resting' overflow pool
  const [catZones, setCatZones] = useState<Record<string, CatZoneAssignment>>(() =>
    buildCappedCatZones(cats, unlockedScenes, {}, { isShuffle: false, preserveExisting: false })
  );
  const prevSelectedCatIdRef = useRef<string>(selectedCatId);
  const prevFocusSceneTickRef = useRef<number>(focusSceneRequest?.tick || 0);
  const [spontaneousAction, setSpontaneousAction] = useState<{
    catId: string;
    action: CatAnimState;
  } | null>(null);
  const [tapBounceCatId, setTapBounceCatId] = useState<string | null>(null);
  const tapBounceTimerRef = useRef<number | null>(null);
  const tapStartRef = useRef<{
    catId: string;
    pointerId: number;
    x: number;
    y: number;
  } | null>(null);

  useEffect(() => {
    return () => {
      if (tapBounceTimerRef.current) window.clearTimeout(tapBounceTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const eligible = cats.filter((c) => c.unlocked && !c.isRunaway);
    if (eligible.length === 0) return;
    const pool: CatAnimState[] = [
      'jumping',
      'scratchingEar',
      'scratching',
      'playing',
      'grooming',
      'lickingBody',
      'sleepingCurled',
      'sleepingBellyUp',
    ];
    let clearTimer: number | null = null;
    const intervalId = window.setInterval(() => {
      const picked = eligible[Math.floor(Math.random() * eligible.length)];
      const action = pool[Math.floor(Math.random() * pool.length)];
      setSpontaneousAction({ catId: picked.id, action });
      if (clearTimer) window.clearTimeout(clearTimer);
      clearTimer = window.setTimeout(() => {
        setSpontaneousAction(null);
      }, 3200);
    }, 4600);
    return () => {
      window.clearInterval(intervalId);
      if (clearTimer) window.clearTimeout(clearTimer);
    };
  }, [cats]);

  const catZoneSyncSignature = useMemo(
    () =>
      cats
        .map(
          (c) =>
            `${c.id}:${c.unlocked ? 1 : 0}:${c.isRunaway ? 1 : 0}:${c.preferredScene || ''}:${
              c.preferredSceneUpdatedAt || 0
            }:${c.roomPos ? 1 : 0}${c.bedroomPos ? 1 : 0}${c.gardenPos ? 1 : 0}${
              c.studyPos ? 1 : 0
            }`
        )
        .join('|'),
    [cats]
  );

  useEffect(() => {
    setCatZones((prev) => {
      const hasExisting = Object.keys(prev).length > 0;
      return buildCappedCatZones(cats, unlockedScenes, prev, {
        isShuffle: false,
        preserveExisting: hasExisting,
      });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [catZoneSyncSignature, unlockedScenes]);

  useEffect(() => {
    onZonesChange?.(catZones);
  }, [catZones, onZonesChange]);

  useEffect(() => {
    if (
      focusSceneRequest &&
      focusSceneRequest.tick > 0 &&
      focusSceneRequest.tick !== prevFocusSceneTickRef.current
    ) {
      prevFocusSceneTickRef.current = focusSceneRequest.tick;
      if (unlockedScenes.includes(focusSceneRequest.scene)) {
        setScene(focusSceneRequest.scene);
      }
    }
  }, [focusSceneRequest, unlockedScenes]);

  useEffect(() => {
    if (prevSelectedCatIdRef.current !== selectedCatId) {
      prevSelectedCatIdRef.current = selectedCatId;
      const targetZone = selectedCatId ? catZones[selectedCatId] : undefined;
      if (
        multiRoomActive &&
        targetZone &&
        targetZone !== 'resting' &&
        unlockedScenes.includes(targetZone)
      ) {
        setScene(targetZone);
      }
    }
  }, [selectedCatId, multiRoomActive, catZones, unlockedScenes]);

  const stepUnlockedScene = (delta: -1 | 1) => {
    if (unlockedScenes.length <= 1) return;
    setScene((prev) => {
      const idx = unlockedScenes.indexOf(prev);
      const safeIdx = idx === -1 ? 0 : idx;
      const nextIdx = (safeIdx + delta + unlockedScenes.length) % unlockedScenes.length;
      return unlockedScenes[nextIdx];
    });
  };

  const swipeStartRef = useRef<{ x: number; y: number; pointerId: number } | null>(null);

  const handleSceneSwipeDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!multiRoomActive) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    swipeStartRef.current = { x: e.clientX, y: e.clientY, pointerId: e.pointerId };
  };

  const handleSceneSwipeUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = swipeStartRef.current;
    swipeStartRef.current = null;
    if (!multiRoomActive || !start || start.pointerId !== e.pointerId) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      stepUnlockedScene(dx < 0 ? 1 : -1);
    }
  };

  // Pointer Drag-to-Move state (percentage coordinates relative to 16:9 floor)
  const sceneCanvasRef = useRef<HTMLDivElement | null>(null);
  const [draggingCat, setDraggingCat] = useState<{
    catId: string;
    xPercent: number;
    bottomPercent: number;
  } | null>(null);
  const dragMetaRef = useRef<{
    catId: string;
    pointerId: number;
    startClientX: number;
    startClientY: number;
    startXPercent: number;
    startBottomPercent: number;
    moved: boolean;
  } | null>(null);

  const activeSceneKey: CatSanctuaryScene = unlockedScenes.includes(scene) ? scene : 'room';
  const isGarden = activeSceneKey === 'garden';
  const isBedroom = activeSceneKey === 'bedroom';
  const isStudy = activeSceneKey === 'study';

  const getCustomPos = (cat: CompanionCat, s: CatSanctuaryScene) =>
    getCatSceneCustomPos(cat, s);

  const resolveCustomBottomPercent = (pos: { bottomPx: number; bottomPercent?: number }) => {
    if (typeof pos.bottomPercent === 'number') {
      return Math.min(18, Math.max(3, pos.bottomPercent));
    }
    return Math.min(16, Math.max(4, Math.round((pos.bottomPx / 3) * 10) / 10));
  };

  // Strictly enforce at most MAX_CATS_PER_SCENE (6) cats rendered in any scene
  const visibleSceneCats = useMemo(
    () =>
      cats
        .filter((c) => catZones[c.id] === activeSceneKey)
        .slice(0, MAX_CATS_PER_SCENE),
    [cats, catZones, activeSceneKey]
  );

  const roomCatCount = useMemo(
    () => Math.min(MAX_CATS_PER_SCENE, cats.filter((c) => catZones[c.id] === 'room').length),
    [cats, catZones]
  );
  const bedroomCatCount = useMemo(
    () =>
      bedroomUnlocked
        ? Math.min(MAX_CATS_PER_SCENE, cats.filter((c) => catZones[c.id] === 'bedroom').length)
        : 0,
    [cats, bedroomUnlocked, catZones]
  );
  const gardenCatCount = useMemo(
    () =>
      gardenUnlocked
        ? Math.min(MAX_CATS_PER_SCENE, cats.filter((c) => catZones[c.id] === 'garden').length)
        : 0,
    [cats, gardenUnlocked, catZones]
  );
  const studyCatCount = useMemo(
    () =>
      studyUnlocked
        ? Math.min(MAX_CATS_PER_SCENE, cats.filter((c) => catZones[c.id] === 'study').length)
        : 0,
    [cats, studyUnlocked, catZones]
  );
  const restingCatCount = useMemo(
    () => cats.filter((c) => catZones[c.id] === 'resting').length,
    [cats, catZones]
  );

  const unlockedPresentCats = visibleSceneCats.filter((c) => c.unlocked && !c.isRunaway);
  const runawayCats = visibleSceneCats.filter((c) => c.unlocked && c.isRunaway);
  const lockedCats = visibleSceneCats.filter((c) => !c.unlocked);

  const hasCustomPositions = visibleSceneCats.some((c) => Boolean(getCustomPos(c, activeSceneKey)));

  const handleCatTap = (cat: CompanionCat) => {
    setTappedCatId((prev) => (prev === cat.id ? null : cat.id));
    setTapBounceCatId(cat.id);
    if (tapBounceTimerRef.current) window.clearTimeout(tapBounceTimerRef.current);
    tapBounceTimerRef.current = window.setTimeout(() => {
      setTapBounceCatId((prev) => (prev === cat.id ? null : prev));
      tapBounceTimerRef.current = null;
    }, 480);
    onSelectCat(cat.id);
  };

  const getPoseForUnlocked = (idx: number): LivingRoomPose => {
    const pool = isGarden
      ? GARDEN_POSES
      : isBedroom
      ? BEDROOM_POSES
      : isStudy
      ? STUDY_ROOM_POSES
      : LIVING_ROOM_POSES;
    return pool[((idx % pool.length) + pool.length) % pool.length];
  };

  const handleCatPointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    cat: CompanionCat,
    currentXPercent: number,
    currentBottomPercent: number
  ) => {
    e.stopPropagation();
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if (!onMoveCatPosition) {
      tapStartRef.current = {
        catId: cat.id,
        pointerId: e.pointerId,
        x: e.clientX,
        y: e.clientY,
      };
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    dragMetaRef.current = {
      catId: cat.id,
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startXPercent: currentXPercent,
      startBottomPercent: currentBottomPercent,
      moved: false,
    };
  };

  const handleCatPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const meta = dragMetaRef.current;
    if (!meta || meta.pointerId !== e.pointerId) return;
    const dx = e.clientX - meta.startClientX;
    const dy = e.clientY - meta.startClientY;
    if (!meta.moved && Math.hypot(dx, dy) < 6) return;
    meta.moved = true;

    const rect = sceneCanvasRef.current?.getBoundingClientRect();
    const width = rect?.width || 600;
    const height = rect?.height || 338;
    const nextX = Math.min(92, Math.max(8, meta.startXPercent + (dx / width) * 100));
    const nextBottomPct = Math.min(
      18,
      Math.max(3, meta.startBottomPercent - (dy / height) * 100)
    );

    setDraggingCat({
      catId: meta.catId,
      xPercent: nextX,
      bottomPercent: nextBottomPct,
    });
  };

  const handleCatPointerCancel = (e: React.PointerEvent<HTMLDivElement>, cat: CompanionCat) => {
    if (!onMoveCatPosition) {
      if (tapStartRef.current?.pointerId === e.pointerId) {
        tapStartRef.current = null;
      }
      return;
    }
    handleCatPointerUp(e, cat);
  };

  const handleCatPointerUp = (e: React.PointerEvent<HTMLDivElement>, cat: CompanionCat) => {
    if (!onMoveCatPosition) {
      const start = tapStartRef.current;
      tapStartRef.current = null;
      if (!start || start.pointerId !== e.pointerId || start.catId !== cat.id) return;
      const dist = Math.hypot(e.clientX - start.x, e.clientY - start.y);
      if (dist <= 14) {
        e.stopPropagation();
        handleCatTap(cat);
      }
      return;
    }
    const meta = dragMetaRef.current;
    if (!meta || meta.pointerId !== e.pointerId) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore if already released
    }
    const wasMoved = meta.moved;
    const finalDrag = draggingCat && draggingCat.catId === cat.id ? draggingCat : null;
    dragMetaRef.current = null;
    setDraggingCat(null);

    if (wasMoved && finalDrag) {
      onMoveCatPosition?.(cat.id, activeSceneKey, finalDrag.xPercent, finalDrag.bottomPercent);
    } else {
      handleCatTap(cat);
    }
  };

  // Fixed per-scene item placements (each item only renders in its 1 dedicated scene!)
  const activeScenePlacements = ROOM_ITEM_PLACEMENTS[activeSceneKey];
  const sparklePlacement =
    sparkleItemId && activeScenePlacements[sparkleItemId]
      ? activeScenePlacements[sparkleItemId]
      : null;

  const handleRandomizeLayout = () => {
    setPoseShuffleOffset((prev) => prev + 1);
    setCatZones((prev) =>
      buildCappedCatZones(cats, unlockedScenes, prev, {
        isShuffle: true,
        preserveExisting: false,
      })
    );
    if (hasCustomPositions && onResetCatPositions) {
      onResetCatPositions(activeSceneKey);
    }
  };

  const lockedNoticeBanner =
    !embedded && lockedNotice ? (
      <div
        role="status"
        className="rounded-2xl bg-amber-50/95 dark:bg-amber-950/40 border border-amber-400/40 px-3 py-2 text-xs font-medium text-amber-900 dark:text-amber-200 flex items-center justify-between gap-2"
      >
        <span>{lockedNotice}</span>
        <button
          type="button"
          onClick={() => setLockedNotice(null)}
          className="text-[11px] font-semibold underline shrink-0"
        >
          {isEn ? 'OK' : 'รับทราบ'}
        </button>
      </div>
    ) : null;

  const sceneCanvas = (
    <div
      ref={sceneCanvasRef}
      onClick={() => setTappedCatId(null)}
      onPointerDown={handleSceneSwipeDown}
      onPointerUp={handleSceneSwipeUp}
      onPointerCancel={() => {
        swipeStartRef.current = null;
      }}
      data-senior-cat-room="true"
      className={`relative isolate z-0 w-full max-w-full min-w-0 aspect-[16/9] select-none ${
        embedded ? 'rounded-xl' : 'rounded-3xl'
      } overflow-hidden border border-black/8 dark:border-white/10 ${
        isGarden
          ? 'bg-[#E9F5E8] dark:bg-[#13211B]'
          : isBedroom
          ? 'bg-[#F5ECE6] dark:bg-[#1B1B24]'
          : isStudy
          ? 'bg-[#F3EEE6] dark:bg-[#1B1D1B]'
          : 'bg-[#FBF4E4] dark:bg-[#18221D]'
      } touch-pan-y`}
    >
      {/* Full 16:9 GitHub Illustrated Room / Bedroom / Garden / Study Backdrop */}
      <img
        src={SCENE_BACKDROPS[activeSceneKey]}
        alt=""
        loading="eager"
        decoding="async"
        draggable={false}
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full max-w-full h-full object-cover object-center pointer-events-none select-none z-0"
      />

      {/* Floor-Aligned Fixed-Slot PNG Decor Items (1 item = 1 dedicated scene, % height scaling) */}
      {placedItems.map((itemId) => {
        const placement = activeScenePlacements[itemId];
        if (!placement) return null;
        return (
          <div
            key={itemId}
            aria-hidden="true"
            style={{
              left: `${placement.xPercent}%`,
              bottom: `${placement.bottomPercent}%`,
              height: `${placement.heightPercent}%`,
              transform: 'translateX(-50%)',
              zIndex: placement.zIndex,
            }}
            className="absolute pointer-events-none select-none flex items-end justify-center"
          >
            <img
              src={getRoomItemImageUrl(itemId)}
              alt=""
              loading="eager"
              decoding="async"
              draggable={false}
              referrerPolicy="no-referrer"
              className="h-full w-auto max-w-none object-contain object-bottom drop-shadow-[0_2px_4px_rgba(0,0,0,0.2)]"
            />
          </div>
        );
      })}

      {/* Render up to 6 Present Unlocked Cats (Responsive % height ~22–26%, floor zone bottom 4%–14%) */}
      {unlockedPresentCats.map((cat, idx) => {
        const pose = getPoseForUnlocked(idx + poseShuffleOffset);
        const customPos = getCustomPos(cat, activeSceneKey);
        const isBeingDragged = draggingCat?.catId === cat.id;
        const posX = isBeingDragged
          ? draggingCat.xPercent
          : customPos
          ? customPos.xPercent
          : pose.xPercent;
        const posBottomPct = isBeingDragged
          ? draggingCat.bottomPercent
          : customPos
          ? resolveCustomBottomPercent(customPos)
          : pose.bottomPercent;
        const stage = getCatStageInfo(cat.xp).stage;
        const care = getCatCareStatus(cat, todayKey, { isRestDay });
        const chubby = isCatChubby(cat);
        const isSelected = cat.id === selectedCatId;
        const isPetted = pettedCatId === cat.id;
        const isEating = eatingCatId === cat.id;
        const isHeartBurstCat = activeHeartCatId === cat.id;
        const isHungryVisual = !isRestDay && (care.isThin || cat.fullness < 55);
        const isMissingVisual = !isRestDay && (care.isWarningBeforeRunaway || cat.happiness < 60);
        const activePose: CatAnimState =
          isEating
            ? 'eating'
            : isCelebratingAll || isHeartBurstCat
            ? 'jumping'
            : isPetted
            ? 'happy'
            : isRestDay
            ? idx % 2 === 0
              ? 'sleepingCurled'
              : 'sleepingBellyUp'
            : isHungryVisual
            ? 'hungry'
            : spontaneousAction?.catId === cat.id
            ? spontaneousAction.action
            : pose.activity;

        const catHeightPercent = resolveCatHeightPercent(activePose);
        const catBodyScore = getCatBodyScore(cat);
        const catGoalProgress = getEffectiveCatGoalProgressPercent(cat, goals, cats);

        const moodVisualBadge = visualMoodIcons
          ? isCelebratingAll || isHeartBurstCat
            ? { icon: '❤️', tone: 'bg-white/95 dark:bg-[#231B16] border-[var(--accent-border)]' }
            : isHungryVisual
            ? { icon: '🥣', tone: 'bg-[#FFF6E5] dark:bg-[#332414] border-[#D98E38]/45' }
            : isMissingVisual
            ? { icon: '💛', tone: 'bg-amber-50 dark:bg-[#2F2117] border-amber-400/50' }
            : activePose === 'sleepingCurled' || activePose === 'sleepingBellyUp'
            ? { icon: '💤', tone: 'bg-[#F8F3EA]/95 dark:bg-[#221D19]/95 border-[#A68B72]/35' }
            : null
          : null;

        // Unified Y-depth sorting shared with decor items: lower bottom% (front) => higher z-index
        const isTapBouncing = tapBounceCatId === cat.id;
        const localZ = isBeingDragged
          ? 40
          : speechBubble?.catId === cat.id || isHeartBurstCat || isTapBouncing
          ? 35
          : getSceneDepthZIndex(posBottomPct, { isCat: true });

        return (
          <div
            key={cat.id}
            onPointerDown={(e) => handleCatPointerDown(e, cat, posX, posBottomPct)}
            onPointerMove={handleCatPointerMove}
            onPointerUp={(e) => handleCatPointerUp(e, cat)}
            onPointerCancel={(e) => handleCatPointerCancel(e, cat)}
            style={{
              left: `${posX}%`,
              bottom: `${posBottomPct}%`,
              height: `${catHeightPercent}%`,
              transform: `translateX(-50%) ${
                isBeingDragged
                  ? 'scale(1.08)'
                  : isTapBouncing
                  ? 'translateY(-6px) scale(1.12)'
                  : ''
              }`,
              zIndex: localZ,
              touchAction: onMoveCatPosition ? 'none' : 'manipulation',
            }}
            className={`absolute flex items-end justify-center ${
              !onMoveCatPosition ? 'min-w-[48px] px-2 pt-2 -mx-2' : ''
            } ${
              onMoveCatPosition
                ? isBeingDragged
                  ? 'cursor-grabbing'
                  : 'cursor-grab'
                : 'cursor-pointer'
            } transition-transform duration-150 ease-out`}
          >
            <div
              className={`h-full flex items-end justify-center ${
                pose.roam &&
                !customPos &&
                !isBeingDragged &&
                !isPetted &&
                !care.isThin &&
                !isCelebratingAll
                  ? 'cat-roam-x'
                  : ''
              }`}
            >
              <div
                role="button"
                tabIndex={0}
                aria-label={
                  isEn
                    ? `${cat.name} — tap to view cat details`
                    : `น้อง${cat.name} — แตะเพื่อดูข้อมูลน้องแมว`
                }
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleCatTap(cat);
                  }
                }}
                title={`${cat.name} (${
                  onMoveCatPosition
                    ? isEn
                      ? 'Drag to move · Tap for details'
                      : 'ลากเพื่อย้าย · แตะเพื่อดูรายละเอียด'
                    : isEn
                    ? 'Tap for cat details'
                    : 'แตะเพื่อดูข้อมูลน้องแมว'
                })`}
                className={`group relative h-full flex flex-col items-center justify-end focus:outline-none ${
                  !onMoveCatPosition ? 'hover:scale-105 active:scale-95 transition-transform' : ''
                } ${isSelected || isBeingDragged ? 'drop-shadow-md' : ''}`}
              >
                {!speechBubble && moodVisualBadge && (
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 z-20 w-5 h-5 sm:w-6 sm:h-6 rounded-full border shadow-xs flex items-center justify-center text-[10px] sm:text-[11px] leading-none ${moodVisualBadge.tone} ${
                      isCelebratingAll || isHeartBurstCat || isTapBouncing
                        ? 'cat-heart-burst'
                        : 'cat-mood-icon-float'
                    }`}
                  >
                    {moodVisualBadge.icon}
                  </div>
                )}

                {(isHeartBurstCat || isTapBouncing) && (
                  <div
                    key={`hearts-${cat.id}-${heartBurst?.tick || (isTapBouncing ? 'tap' : 0)}`}
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-3 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1"
                  >
                    <span
                      className="cat-heart-burst text-sm drop-shadow-xs"
                      style={{ animationDelay: '0ms' }}
                    >
                      ❤️
                    </span>
                    <span
                      className="cat-heart-burst text-xs drop-shadow-xs -mt-2"
                      style={{ animationDelay: '140ms' }}
                    >
                      💛
                    </span>
                    <span
                      className="cat-heart-burst text-xs drop-shadow-xs"
                      style={{ animationDelay: '260ms' }}
                    >
                      🩷
                    </span>
                  </div>
                )}

                {speechBubble?.catId === cat.id && (
                  <div
                    role="status"
                    className="pointer-events-none absolute -top-11 left-1/2 -translate-x-1/2 z-30 px-2.5 py-1 rounded-xl bg-white/95 dark:bg-[#1D2822]/95 border border-[#2F6B4F]/35 text-[11px] font-medium text-[#1A2620] dark:text-[#EDF2EE] shadow-md whitespace-nowrap max-w-[230px] truncate"
                  >
                    {speechBubble.text}
                    <span
                      aria-hidden="true"
                      className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-2 h-2 rotate-45 bg-white dark:bg-[#1D2822] border-r border-b border-[#2F6B4F]/35"
                    />
                  </div>
                )}

                <CatSvg
                  coat={cat.coat}
                  stage={stage}
                  animState={activePose}
                  chubby={chubby}
                  bodyScore={catBodyScore}
                  progressPercent={catGoalProgress}
                  plumpness={getCatPlumpness(cat, care.isThin)}
                  thin={care.isThin}
                  fullness={cat.fullness}
                  secretId={cat.secretId}
                  variantSeed={cat.id}
                  fillHeight
                />

                {(showAllNameTags || tappedCatId === cat.id) && (
                  <span
                    className={`absolute -bottom-3.5 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-lg text-[10px] font-semibold whitespace-nowrap border transition-colors ${
                      cat.isSecret
                        ? isSelected
                          ? 'bg-gradient-to-r from-[#7B4FA3] to-[#C26D27] text-white border-amber-300 shadow-sm'
                          : 'bg-[#FFF9E8]/95 dark:bg-[#241E2E]/95 text-[#6D4C96] dark:text-[#F4CA64] border-amber-400/60'
                        : care.isThin && !visualMoodIcons
                        ? 'bg-rose-50 dark:bg-rose-950/90 text-rose-700 dark:text-rose-200 border-rose-300 dark:border-rose-700'
                        : isSelected
                        ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
                        : 'bg-[#FFFDF9]/95 dark:bg-[#1E1A17]/95 text-[#1A2620] dark:text-[#F3ECE4] border-black/10 dark:border-white/15'
                    }`}
                  >
                    {cat.isSecret ? '✨ ' : ''}
                    {cat.name}
                    {visualMoodIcons || cat.isSecret
                      ? ''
                      : care.isThin
                      ? isEn
                        ? ' · Hungry!'
                        : ' · ผอมหิว!'
                      : chubby
                      ? isEn
                        ? ' · Chubby'
                        : ' · อ้วนตุ้ย'
                      : ''}
                  </span>
                )}
              </div>
            </div>
          </div>
        );
      })}

      {/* Runaway Cats: Draggable Empty Paw-Print Note Spot inside the Scene */}
      {runawayCats.map((cat, idx) => {
        const customPos = getCustomPos(cat, activeSceneKey);
        const isBeingDragged = draggingCat?.catId === cat.id;
        const posX = isBeingDragged
          ? draggingCat.xPercent
          : customPos
          ? customPos.xPercent
          : Math.min(86, 14 + idx * 18);
        const posBottomPct = isBeingDragged
          ? draggingCat.bottomPercent
          : customPos
          ? resolveCustomBottomPercent(customPos)
          : 6;
        return (
          <div
            key={cat.id}
            onPointerDown={(e) => handleCatPointerDown(e, cat, posX, posBottomPct)}
            onPointerMove={handleCatPointerMove}
            onPointerUp={(e) => handleCatPointerUp(e, cat)}
            onPointerCancel={(e) => handleCatPointerUp(e, cat)}
            style={{
              left: `${posX}%`,
              bottom: `${posBottomPct}%`,
              transform: 'translateX(-50%)',
              zIndex: isBeingDragged ? 40 : getSceneDepthZIndex(posBottomPct, { isCat: true }),
              touchAction: 'none',
            }}
            className={`absolute ${isBeingDragged ? 'cursor-grabbing' : 'cursor-grab'}`}
          >
            <div
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleCatTap(cat);
                }
              }}
              title={`${cat.name} ${isEn ? 'wandered away' : 'แอบหนีออกจากบ้าน'}`}
              className="flex flex-col items-center px-2.5 py-1.5 rounded-2xl bg-rose-50/95 dark:bg-rose-950/85 border border-dashed border-rose-400/70 shadow-sm hover:scale-105 transition-transform"
            >
              <span className="text-base leading-none" aria-hidden="true">
                🐾
              </span>
              <span className="text-[10px] font-semibold text-rose-800 dark:text-rose-200 whitespace-nowrap mt-0.5">
                {isEn ? `${cat.name} ran away` : `${cat.name} หนีเที่ยว`}
              </span>
            </div>
          </div>
        );
      })}

      {/* Locked Mystery Cats (Draggable + Percentage Height) */}
      {lockedCats.map((cat, idx) => {
        const customPos = getCustomPos(cat, activeSceneKey);
        const isBeingDragged = draggingCat?.catId === cat.id;
        const posX = isBeingDragged
          ? draggingCat.xPercent
          : customPos
          ? customPos.xPercent
          : Math.max(12, 88 - idx * 14);
        const posBottomPct = isBeingDragged
          ? draggingCat.bottomPercent
          : customPos
          ? resolveCustomBottomPercent(customPos)
          : 6;
        return (
          <div
            key={cat.id}
            onPointerDown={(e) => handleCatPointerDown(e, cat, posX, posBottomPct)}
            onPointerMove={handleCatPointerMove}
            onPointerUp={(e) => handleCatPointerUp(e, cat)}
            onPointerCancel={(e) => handleCatPointerUp(e, cat)}
            style={{
              left: `${posX}%`,
              bottom: `${posBottomPct}%`,
              height: '23%',
              transform: 'translateX(-50%)',
              zIndex: isBeingDragged ? 40 : getSceneDepthZIndex(posBottomPct, { isCat: true }),
              touchAction: 'none',
            }}
            className={`absolute flex items-end justify-center ${
              isBeingDragged ? 'cursor-grabbing' : 'cursor-grab'
            }`}
          >
            <div
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleCatTap(cat);
                }
              }}
              title={
                isEn
                  ? 'Pending Reveal (?) — Log first goal progress'
                  : 'รอเปิดตัว (?) — บันทึกความคืบหน้าครั้งแรกเพื่อเฉลย'
              }
              className="relative h-full flex flex-col items-center justify-end focus:outline-none opacity-95 hover:opacity-100 transition-transform hover:scale-105"
            >
              {speechBubble?.catId === cat.id && (
                <div
                  role="status"
                  className="pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2 z-30 px-2.5 py-1 rounded-xl bg-white/95 dark:bg-[#1D2822]/95 border border-[#2F6B4F]/35 text-[11px] font-medium text-[#1A2620] dark:text-[#EDF2EE] shadow-md whitespace-nowrap"
                >
                  {speechBubble.text}
                </div>
              )}
              <CatSvg coat={cat.coat} stage={1} locked fillHeight />
              {(showAllNameTags || tappedCatId === cat.id) && (
                <span className="absolute -bottom-3.5 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-lg text-[10px] font-semibold bg-[#25302B] text-[#F6E6B4] border border-white/15 whitespace-nowrap shadow-xs">
                  {isEn ? 'Pending (?)' : 'รอเปิดตัว (?)'}
                </span>
              )}
            </div>
          </div>
        );
      })}

      {/* Golden "ปิ๊งๆ" Sparkle Effect Overlay when a new toy is bought/placed */}
      {sparklePlacement && (
        <div
          key={`${sparkleItemId}-${activeSceneKey}`}
          aria-hidden="true"
          style={{
            left: `${sparklePlacement.xPercent}%`,
            bottom: `${Math.min(
              72,
              sparklePlacement.bottomPercent + sparklePlacement.heightPercent * 0.45
            )}%`,
            transform: 'translate(-50%, 50%)',
          }}
          className="absolute pointer-events-none z-25 flex flex-col items-center toy-sparkle-pop"
        >
          <span className="mb-1 px-2.5 py-0.5 rounded-full bg-[#2F6B4F] text-white text-[11px] font-bold border border-[#FFF8D6] shadow-md whitespace-nowrap">
            {isEn ? '✨ New Toy!' : '✨ ปิ๊งๆ ของใหม่!'}
          </span>
          <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full border-2 border-dashed border-[#F5B82E] bg-[#FFE89E]/35 flex items-center justify-center toy-sparkle-twinkle">
            <span className="text-xl sm:text-2xl">✨</span>
          </div>
        </div>
      )}

      {/* Subtle Bottom-Left Resting Rotation Chip (shown ONLY when total cats exceed unlocked room capacity) */}
      {!embedded && restingCatCount > 0 && (
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            handleRandomizeLayout();
          }}
          title={
            isEn
              ? 'Tap to rotate resting cats out to play'
              : 'แตะเพื่อสลับน้องแมวที่กำลังพักออกมาเดินเล่น'
          }
          className="absolute bottom-2 left-2 z-45 px-2 py-0.5 rounded-xl bg-white/75 dark:bg-[#17211C]/75 backdrop-blur-sm border border-black/10 dark:border-white/15 shadow-2xs text-[10px] font-semibold text-[#4A3525] dark:text-[#E5D7C8] hover:border-[var(--accent)] inline-flex items-center gap-1 transition-colors cursor-pointer"
        >
          <span aria-hidden="true">💤</span>
          <span>
            {isEn
              ? `${restingCatCount} resting · Swap`
              : `พักอยู่ ${restingCatCount} ตัว · สลับ`}
          </span>
        </button>
      )}

      {/* Compact 28x28 Translucent Eye Button to Toggle All Cat Nameplates ON/OFF */}
      {cats.length > 0 && (
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            setShowAllNameTags((v) => !v);
          }}
          aria-pressed={showAllNameTags}
          aria-label={
            showAllNameTags
              ? isEn
                ? 'Hide cat name tags'
                : 'ซ่อนป้ายชื่อแมวทั้งหมด'
              : isEn
              ? 'Show cat name tags'
              : 'แสดงป้ายชื่อแมวทั้งหมด'
          }
          title={
            showAllNameTags
              ? isEn
                ? 'Hide cat names'
                : 'ซ่อนป้ายชื่อแมว'
              : isEn
              ? 'Show cat names'
              : 'แสดงป้ายชื่อแมว'
          }
          className={`absolute ${
            embedded ? 'top-2.5 right-2.5 z-10' : 'top-3 right-3 z-20'
          } w-[28px] h-[28px] rounded-lg backdrop-blur-sm border shadow-2xs flex items-center justify-center transition-colors cursor-pointer ${
            showAllNameTags
              ? 'bg-[var(--accent)]/90 text-white border-[var(--accent)]'
              : 'bg-white/75 dark:bg-[#17211C]/75 border-black/10 dark:border-white/15 text-[#5E6B63] dark:text-[#C5D1CA] hover:bg-white/90 hover:text-[#1A2620] dark:hover:text-white'
          }`}
        >
          {showAllNameTags ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
        </button>
      )}
    </div>
  );

  // Compact External Top Control Bar positioned OUTSIDE ABOVE the scene canvas
  const topControlBar = !embedded ? (
    <div className="flex items-center justify-between gap-2 px-0.5">
      {/* 4-Room Switcher (🛋️ Living, 🛏️ Bedroom, 🌿 Garden, 💻 Study) */}
      <div
        role="group"
        aria-label={isEn ? 'Switch cat house room' : 'สลับห้องบ้านแมว'}
        className="inline-flex items-center gap-1 p-1 rounded-2xl bg-white/90 dark:bg-[#17211C]/90 border border-black/8 dark:border-white/12 shadow-2xs shrink-0"
      >
        {/* Scene 1: Living Room */}
        <button
          type="button"
          onClick={() => {
            setScene('room');
            setLockedNotice(null);
          }}
          aria-label={isEn ? `Living Room (${roomCatCount})` : `ห้องนั่งเล่น (${roomCatCount} ตัว)`}
          title={isEn ? `Living Room (${roomCatCount})` : `ห้องนั่งเล่น (${roomCatCount} ตัว)`}
          className={`relative h-8 px-2 sm:px-2.5 rounded-xl inline-flex items-center justify-center gap-1 text-xs font-semibold transition-all cursor-pointer ${
            activeSceneKey === 'room'
              ? 'bg-[var(--accent)] text-white shadow-xs'
              : 'text-[#1A2620] dark:text-[#E2EAE5] hover:bg-black/5 dark:hover:bg-white/10'
          }`}
        >
          <span aria-hidden="true" className="text-sm leading-none">
            🛋️
          </span>
          <span className="hidden md:inline whitespace-nowrap">
            {isEn ? 'Living' : 'ห้องนั่งเล่น'}
          </span>
        </button>

        {/* Scene 2: Bedroom (Unlocks at 6 cats) */}
        <button
          type="button"
          onClick={() => {
            if (bedroomUnlocked) {
              setScene('bedroom');
              setLockedNotice(null);
            } else {
              showLockedHint('bedroom');
            }
          }}
          aria-disabled={!bedroomUnlocked}
          aria-label={
            bedroomUnlocked
              ? isEn
                ? `Bedroom (${bedroomCatCount})`
                : `ห้องนอน (${bedroomCatCount} ตัว)`
              : isEn
              ? `Bedroom (Locked — requires ${CAT_BEDROOM_UNLOCK_THRESHOLD} cats)`
              : `ห้องนอน (ล็อก — ต้องมีน้องแมว ${CAT_BEDROOM_UNLOCK_THRESHOLD} ตัว)`
          }
          title={
            bedroomUnlocked
              ? isEn
                ? `Bedroom (${bedroomCatCount})`
                : `ห้องนอน (${bedroomCatCount} ตัว)`
              : isEn
              ? `🔒 Unlock Cozy Bedroom at ${CAT_BEDROOM_UNLOCK_THRESHOLD} cats (${effectiveUnlockedCount}/${CAT_BEDROOM_UNLOCK_THRESHOLD})`
              : `🔒 ปลดล็อกห้องนอนเมื่อมีน้องแมว ${CAT_BEDROOM_UNLOCK_THRESHOLD} ตัว (${effectiveUnlockedCount}/${CAT_BEDROOM_UNLOCK_THRESHOLD})`
          }
          className={`relative h-8 px-2 sm:px-2.5 rounded-xl inline-flex items-center justify-center gap-1 text-xs font-semibold transition-all ${
            activeSceneKey === 'bedroom'
              ? 'bg-[var(--accent)] text-white shadow-xs cursor-pointer'
              : bedroomUnlocked
              ? 'text-[#1A2620] dark:text-[#E2EAE5] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer'
              : 'text-[#8C857B] dark:text-[#7E8A84] bg-black/[0.03] dark:bg-white/[0.04] opacity-55 cursor-not-allowed'
          }`}
        >
          <span aria-hidden="true" className={`text-sm leading-none ${!bedroomUnlocked ? 'grayscale' : ''}`}>
            🛏️
          </span>
          <span className="hidden md:inline whitespace-nowrap">
            {isEn ? 'Bedroom' : 'ห้องนอน'}
          </span>
          {!bedroomUnlocked && (
            <Lock className="w-2.5 h-2.5 text-[#9A6012] dark:text-[#F0B45A] shrink-0" />
          )}
        </button>

        {/* Scene 3: Private Garden (Unlocks at 12 cats) */}
        <button
          type="button"
          onClick={() => {
            if (gardenUnlocked) {
              setScene('garden');
              setLockedNotice(null);
            } else {
              showLockedHint('garden');
            }
          }}
          aria-disabled={!gardenUnlocked}
          aria-label={
            gardenUnlocked
              ? isEn
                ? `Garden (${gardenCatCount})`
                : `สวนส่วนตัว (${gardenCatCount} ตัว)`
              : isEn
              ? `Private Garden (Locked — requires ${CAT_GARDEN_UNLOCK_THRESHOLD} cats)`
              : `สวนส่วนตัว (ล็อก — ต้องมีน้องแมว ${CAT_GARDEN_UNLOCK_THRESHOLD} ตัว)`
          }
          title={
            gardenUnlocked
              ? isEn
                ? `Garden (${gardenCatCount})`
                : `สวนส่วนตัว (${gardenCatCount} ตัว)`
              : isEn
              ? `🔒 Unlock Private Garden at ${CAT_GARDEN_UNLOCK_THRESHOLD} cats (${effectiveUnlockedCount}/${CAT_GARDEN_UNLOCK_THRESHOLD})`
              : `🔒 ปลดล็อกสวนส่วนตัวเมื่อมีน้องแมว ${CAT_GARDEN_UNLOCK_THRESHOLD} ตัว (${effectiveUnlockedCount}/${CAT_GARDEN_UNLOCK_THRESHOLD})`
          }
          className={`relative h-8 px-2 sm:px-2.5 rounded-xl inline-flex items-center justify-center gap-1 text-xs font-semibold transition-all ${
            activeSceneKey === 'garden'
              ? 'bg-[var(--accent)] text-white shadow-xs cursor-pointer'
              : gardenUnlocked
              ? 'text-[#1A2620] dark:text-[#E2EAE5] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer'
              : 'text-[#8C857B] dark:text-[#7E8A84] bg-black/[0.03] dark:bg-white/[0.04] opacity-55 cursor-not-allowed'
          }`}
        >
          <span aria-hidden="true" className={`text-sm leading-none ${!gardenUnlocked ? 'grayscale' : ''}`}>
            🌿
          </span>
          <span className="hidden md:inline whitespace-nowrap">
            {isEn ? 'Garden' : 'สวนส่วนตัว'}
          </span>
          {!gardenUnlocked && (
            <Lock className="w-2.5 h-2.5 text-[#9A6012] dark:text-[#F0B45A] shrink-0" />
          )}
        </button>

        {/* Scene 4: Study Room (Unlocks at 18 cats) */}
        <button
          type="button"
          onClick={() => {
            if (studyUnlocked) {
              setScene('study');
              setLockedNotice(null);
            } else {
              showLockedHint('study');
            }
          }}
          aria-disabled={!studyUnlocked}
          aria-label={
            studyUnlocked
              ? isEn
                ? `Study Room (${studyCatCount})`
                : `ห้องทำงาน (${studyCatCount} ตัว)`
              : isEn
              ? `Study Room (Locked — requires ${CAT_STUDY_UNLOCK_THRESHOLD} cats)`
              : `ห้องทำงาน (ล็อก — ต้องมีน้องแมว ${CAT_STUDY_UNLOCK_THRESHOLD} ตัว)`
          }
          title={
            studyUnlocked
              ? isEn
                ? `Study Room (${studyCatCount})`
                : `ห้องทำงาน (${studyCatCount} ตัว)`
              : isEn
              ? `🔒 Unlock Study Room at ${CAT_STUDY_UNLOCK_THRESHOLD} cats (${effectiveUnlockedCount}/${CAT_STUDY_UNLOCK_THRESHOLD})`
              : `🔒 ปลดล็อกห้องทำงานเมื่อมีน้องแมว ${CAT_STUDY_UNLOCK_THRESHOLD} ตัว (${effectiveUnlockedCount}/${CAT_STUDY_UNLOCK_THRESHOLD})`
          }
          className={`relative h-8 px-2 sm:px-2.5 rounded-xl inline-flex items-center justify-center gap-1 text-xs font-semibold transition-all ${
            activeSceneKey === 'study'
              ? 'bg-[var(--accent)] text-white shadow-xs cursor-pointer'
              : studyUnlocked
              ? 'text-[#1A2620] dark:text-[#E2EAE5] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer'
              : 'text-[#8C857B] dark:text-[#7E8A84] bg-black/[0.03] dark:bg-white/[0.04] opacity-55 cursor-not-allowed'
          }`}
        >
          <span aria-hidden="true" className={`text-sm leading-none ${!studyUnlocked ? 'grayscale' : ''}`}>
            💻
          </span>
          <span className="hidden md:inline whitespace-nowrap">
            {isEn ? 'Study' : 'ห้องทำงาน'}
          </span>
          {!studyUnlocked && (
            <Lock className="w-2.5 h-2.5 text-[#9A6012] dark:text-[#F0B45A] shrink-0" />
          )}
        </button>
      </div>

      {/* Right Controls: 🎲 Shuffle/Rotate + 🛍️ Shop */}
      <div className="inline-flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={handleRandomizeLayout}
          aria-label={
            restingCatCount > 0
              ? isEn
                ? `Rotate & shuffle cats (${restingCatCount} resting)`
                : `สุ่มหมุนเวียนน้องแมว (พักอยู่ ${restingCatCount} ตัว)`
              : isEn
              ? 'Randomize cat positions'
              : 'สุ่มจัดวางตำแหน่งน้องแมว'
          }
          title={
            restingCatCount > 0
              ? isEn
                ? `Rotate cats (${restingCatCount} resting)`
                : `สุ่มสลับชุดน้องแมว (พักอยู่ ${restingCatCount} ตัว)`
              : isEn
              ? 'Randomize cat spots'
              : 'สุ่มจัดวางน้องแมว'
          }
          className="w-9 h-9 rounded-2xl bg-white/95 dark:bg-[#17211C]/95 border border-black/10 dark:border-white/15 shadow-2xs hover:border-[var(--accent)] active:scale-95 transition-all flex items-center justify-center text-base cursor-pointer shrink-0"
        >
          <span aria-hidden="true">🎲</span>
        </button>

        {onOpenShop && (
          <button
            type="button"
            onClick={() => {
              if (!isPro) {
                onRequestPro?.('shop');
                return;
              }
              onOpenShop();
            }}
            aria-label={
              !isPro
                ? isEn
                  ? 'Shop & Home Decor (Pro)'
                  : 'ร้านค้า & ของแต่งบ้าน (Pro)'
                : isEn
                ? 'Shop'
                : 'ร้านค้า'
            }
            title={
              !isPro
                ? isEn
                  ? '🔒 Shop & Home Decor (Cattery Pro)'
                  : '🔒 ร้านค้า & ของแต่งบ้าน (Cattery Pro)'
                : isEn
                ? 'Shop'
                : 'ร้านค้า'
            }
            className="relative w-9 h-9 rounded-2xl bg-white/95 dark:bg-[#17211C]/95 border border-[#D99B38]/50 shadow-2xs hover:border-[#B5721A] active:scale-95 transition-all flex items-center justify-center text-[#B5721A] dark:text-[#F0B45A] cursor-pointer shrink-0"
          >
            <ShoppingBag className="w-4 h-4 shrink-0" aria-hidden="true" />
            {!isPro && (
              <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#B5721A] text-white flex items-center justify-center shadow-xs">
                <Lock className="w-2.5 h-2.5" aria-hidden="true" />
              </span>
            )}
          </button>
        )}
      </div>
    </div>
  ) : null;

  if (embedded) {
    return sceneCanvas;
  }

  return (
    <section
      aria-label={isEn ? 'Cat Sanctuary Scene' : 'ฉากบ้านน้องแมว'}
      className="space-y-2"
    >
      {topControlBar}
      {lockedNoticeBanner}
      {sceneCanvas}
      {cats.length === 0 && (
        <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] text-center px-2">
          {isEn
            ? 'No cats in the living room yet. Set your first goal to welcome a companion cat!'
            : 'ยังไม่มีน้องแมวในห้องนั่งเล่น ตั้งเป้าหมายแรกเพื่อรับน้องแมวเข้าบ้านนะ'}
        </p>
      )}
    </section>
  );
};
