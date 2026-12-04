import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Lock,
} from 'lucide-react';
import {
  CAT_BEDROOM_UNLOCK_THRESHOLD,
  CAT_GARDEN_UNLOCK_THRESHOLD,
  getCatCareStatus,
  getCatPlumpness,
  getCatStageInfo,
  isCatChubby,
} from '../data/dimensions';
import {
  ROOM_ITEM_PLACEMENTS,
  SCENE_BACKDROPS,
  getRoomItemImageUrl,
} from '../data/githubAssets';
import { getLogicalTodayKey } from '../utils/logicalDate';
import type { AppLanguage, CatSanctuaryScene, CompanionCat } from '../types/journal';
import { CatSvg, type CatAnimState } from './CatSvg';

interface CatLivingRoomProps {
  cats: CompanionCat[];
  /** Total unlocked personal cats (used to evaluate tiered Private Cat House scene unlocks: 1–9 / 10–20 / 21+) */
  unlockedCatCount?: number;
  selectedCatId: string;
  onSelectCat: (catId: string) => void;
  onMoveCatPosition?: (
    catId: string,
    scene: CatSanctuaryScene,
    xPercent: number,
    bottomPx: number
  ) => void;
  onResetCatPositions?: (scene: CatSanctuaryScene) => void;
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
  /** Triggered when a daily habit is checked in: makes linked cat bounce with a floating heart */
  heartBurst?: { catId: string; tick: number } | null;
}

type LivingRoomPose = {
  activity: CatAnimState;
  labelTh: string;
  labelEn: string;
  xPercent: number;
  bottomPx: number;
  roam?: boolean;
};

// Widely distributed floor-aligned coordinates for Living Room (alternating left/right/mid so cats never clump in center)
const LIVING_ROOM_POSES: LivingRoomPose[] = [
  { activity: 'scratching', labelTh: 'ขูดเล็บเล่น', labelEn: 'Scratching', xPercent: 12, bottomPx: 26 },
  { activity: 'jumping', labelTh: 'กระโดดเล่น', labelEn: 'Hopping', xPercent: 86, bottomPx: 24 },
  { activity: 'sleepingCurled', labelTh: 'นอนขดตัวกลม', labelEn: 'Curled nap', xPercent: 34, bottomPx: 42 },
  { activity: 'scratchingEar', labelTh: 'เกาหูสบายใจ', labelEn: 'Scratching ear', xPercent: 66, bottomPx: 40 },
  { activity: 'walking', labelTh: 'เดินเล่นทั่วห้อง', labelEn: 'Wandering', xPercent: 50, bottomPx: 10, roam: true },
  { activity: 'sleepingBellyUp', labelTh: 'นอนหงายท้องสบาย', labelEn: 'Belly-up nap', xPercent: 22, bottomPx: 12 },
  { activity: 'playing', labelTh: 'เล่นของเล่น', labelEn: 'Playing', xPercent: 76, bottomPx: 12 },
  { activity: 'lickingBody', labelTh: 'เลียขนแต่งตัว', labelEn: 'Licking fur', xPercent: 44, bottomPx: 28 },
  { activity: 'grooming', labelTh: 'นั่งแต่งขนสบายใจ', labelEn: 'Grooming', xPercent: 58, bottomPx: 26 },
  { activity: 'sleepingCurled', labelTh: 'งีบมุมซ้าย', labelEn: 'Left corner nap', xPercent: 9, bottomPx: 42 },
  { activity: 'playing', labelTh: 'เล่นมุมขวา', labelEn: 'Right corner play', xPercent: 91, bottomPx: 38 },
  { activity: 'scratchingEar', labelTh: 'พักผ่อนสบายใจ', labelEn: 'Relaxing', xPercent: 28, bottomPx: 28 },
];

// Widely distributed floor-aligned coordinates for Private Cat Garden (8% - 92% width across grass & path)
const GARDEN_POSES: LivingRoomPose[] = [
  { activity: 'walking', labelTh: 'เดินเล่นในสวน', labelEn: 'Strolling', xPercent: 11, bottomPx: 22, roam: true },
  { activity: 'scratching', labelTh: 'ขูดเล็บต้นไม้', labelEn: 'Tree scratching', xPercent: 88, bottomPx: 28 },
  { activity: 'sleepingCurled', labelTh: 'นอนขดตัวใต้ต้นไม้', labelEn: 'Curled nap under tree', xPercent: 28, bottomPx: 54 },
  { activity: 'grooming', labelTh: 'นั่งชมสวนสวย', labelEn: 'Garden view', xPercent: 73, bottomPx: 54 },
  { activity: 'scratchingEar', labelTh: 'เกาหูรับแดดอุ่น', labelEn: 'Ear scratch in sun', xPercent: 50, bottomPx: 14 },
  { activity: 'playing', labelTh: 'กลิ้งบนสนามหญ้า', labelEn: 'Grass rolling', xPercent: 22, bottomPx: 10 },
  { activity: 'sleepingBellyUp', labelTh: 'นอนหงายท้องบนเบาะสวน', labelEn: 'Gazebo belly-up nap', xPercent: 78, bottomPx: 12 },
  { activity: 'jumping', labelTh: 'กระโดดจับผีเสื้อ', labelEn: 'Hopping for butterflies', xPercent: 39, bottomPx: 32 },
  { activity: 'sleepingBellyUp', labelTh: 'นอนหงายท้องอาบแดด', labelEn: 'Belly-up sunbathing', xPercent: 62, bottomPx: 30 },
  { activity: 'jumping', labelTh: 'กระโดดเล่นสนามหญ้า', labelEn: 'Meadow hop', xPercent: 9, bottomPx: 46 },
  { activity: 'walking', labelTh: 'สำรวจพุ่มดอกไม้', labelEn: 'Exploring flowers', xPercent: 91, bottomPx: 48 },
  { activity: 'sleepingCurled', labelTh: 'นอนตัวกลมบนสนามหญ้า', labelEn: 'Lawn curled nap', xPercent: 50, bottomPx: 58 },
  { activity: 'scratchingEar', labelTh: 'เกาหูรับลมในสวน', labelEn: 'Breeze ear scratch', xPercent: 35, bottomPx: 16 },
  { activity: 'lickingBody', labelTh: 'เลียขนริมสวน', labelEn: 'Licking fur in garden', xPercent: 65, bottomPx: 16 },
  { activity: 'scratching', labelTh: 'ลับเล็บริมรั้ว', labelEn: 'Claw sharpening', xPercent: 18, bottomPx: 38 },
  { activity: 'walking', labelTh: 'เดินตรวจอาณาเขต', labelEn: 'Patrolling garden', xPercent: 83, bottomPx: 40 },
];

// Widely distributed floor-aligned coordinates for Cozy Bedroom (alternating left/right/mid across bedroom floor)
const BEDROOM_POSES: LivingRoomPose[] = [
  { activity: 'grooming', labelTh: 'นั่งพักมุมห้องนอน', labelEn: 'Cozy corner', xPercent: 12, bottomPx: 36 },
  { activity: 'playing', labelTh: 'เล่นหมอนนุ่มนิ่ม', labelEn: 'Pillow play', xPercent: 87, bottomPx: 20 },
  { activity: 'sleepingCurled', labelTh: 'นอนขดบนพรมนุ่ม', labelEn: 'Curled on rug', xPercent: 34, bottomPx: 44 },
  { activity: 'scratchingEar', labelTh: 'เกาหูข้างเตียง', labelEn: 'Ear scratch by bed', xPercent: 68, bottomPx: 40 },
  { activity: 'walking', labelTh: 'เดินย่องเล่นทั่วห้องนอน', labelEn: 'Prowling bedroom', xPercent: 50, bottomPx: 10, roam: true },
  { activity: 'scratching', labelTh: 'ลับเล็บมุมห้องนอน', labelEn: 'Cozy stretch', xPercent: 21, bottomPx: 14 },
  { activity: 'sleepingBellyUp', labelTh: 'นอนกลิ้งบนพรมนุ่ม', labelEn: 'Rug belly-up', xPercent: 77, bottomPx: 14 },
  { activity: 'lickingBody', labelTh: 'เลียขนบนพรมกลม', labelEn: 'Grooming on rug', xPercent: 42, bottomPx: 26 },
  { activity: 'sleepingBellyUp', labelTh: 'นอนหงายท้องสบายใจ', labelEn: 'Belly-up nap', xPercent: 59, bottomPx: 26 },
  { activity: 'sleepingCurled', labelTh: 'งีบหลับบนเบาะข้างเตียง', labelEn: 'Pouf nap', xPercent: 90, bottomPx: 42 },
  { activity: 'jumping', labelTh: 'กระโดดเล่นหน้าเตียง', labelEn: 'Floor hopping', xPercent: 10, bottomPx: 16 },
  { activity: 'grooming', labelTh: 'นั่งพักรับลมเย็น', labelEn: 'Relaxing quietly', xPercent: 28, bottomPx: 30 },
];

export const CatLivingRoom: React.FC<CatLivingRoomProps> = ({
  cats,
  unlockedCatCount,
  selectedCatId,
  onSelectCat,
  onMoveCatPosition,
  onResetCatPositions,
  pettedCatId,
  eatingCatId = null,
  speechBubble = null,
  placedItems = [],
  sparkleItemId = null,
  shopCoins,
  onOpenShop,
  language = 'th',
  embedded = false,
  visualMoodIcons = false,
  celebrateAllTick = 0,
  heartBurst = null,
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

  // Tiered unlock progression based on actual collected (unlocked) personal cats:
  // 1–9 cats: Living Room only
  // 10–20 cats: Living Room + Private Garden
  // 21+ cats (>20): Living Room + Private Garden + Cozy Bedroom
  const effectiveUnlockedCount = useMemo(
    () =>
      typeof unlockedCatCount === 'number'
        ? unlockedCatCount
        : cats.filter((c) => c.unlocked).length,
    [unlockedCatCount, cats]
  );

  const gardenUnlocked = effectiveUnlockedCount >= CAT_GARDEN_UNLOCK_THRESHOLD;
  const bedroomUnlocked = effectiveUnlockedCount >= CAT_BEDROOM_UNLOCK_THRESHOLD;

  const unlockedScenes = useMemo<CatSanctuaryScene[]>(() => {
    const list: CatSanctuaryScene[] = ['room'];
    if (gardenUnlocked) list.push('garden');
    if (bedroomUnlocked) list.push('bedroom');
    return list;
  }, [gardenUnlocked, bedroomUnlocked]);

  const multiRoomActive = unlockedScenes.length > 1;
  const [scene, setScene] = useState<CatSanctuaryScene>('room');
  const [poseShuffleOffset, setPoseShuffleOffset] = useState(0);
  const [lockedNotice, setLockedNotice] = useState<string | null>(null);
  const lockedNoticeTimerRef = useRef<number | null>(null);

  // Ensure active scene always stays within unlocked scenes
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

  const showLockedHint = (target: 'garden' | 'bedroom') => {
    const msg =
      target === 'garden'
        ? isEn
          ? `🔒 Collect ${CAT_GARDEN_UNLOCK_THRESHOLD} personal cats to unlock Private Cat Garden (${effectiveUnlockedCount}/${CAT_GARDEN_UNLOCK_THRESHOLD})`
          : `🔒 สะสมน้องแมวส่วนตัวครบ ${CAT_GARDEN_UNLOCK_THRESHOLD} ตัวเพื่อปลดล็อก "สวนแมวส่วนตัว" (ปัจจุบัน ${effectiveUnlockedCount}/${CAT_GARDEN_UNLOCK_THRESHOLD} ตัว)`
        : isEn
        ? `🔒 Collect ${CAT_BEDROOM_UNLOCK_THRESHOLD} personal cats to unlock Cozy Bedroom (${effectiveUnlockedCount}/${CAT_BEDROOM_UNLOCK_THRESHOLD})`
        : `🔒 สะสมน้องแมวส่วนตัวครบ ${CAT_BEDROOM_UNLOCK_THRESHOLD} ตัวเพื่อปลดล็อก "ห้องนอนอบอุ่น" (ปัจจุบัน ${effectiveUnlockedCount}/${CAT_BEDROOM_UNLOCK_THRESHOLD} ตัว)`;
    setLockedNotice(msg);
    if (lockedNoticeTimerRef.current) window.clearTimeout(lockedNoticeTimerRef.current);
    lockedNoticeTimerRef.current = window.setTimeout(() => {
      setLockedNotice(null);
      lockedNoticeTimerRef.current = null;
    }, 4500);
  };

  // Random zone assignment across all unlocked scenes (Room + Garden at 10–20 cats, Room + Garden + Bedroom at 21+ cats)
  const [catZones, setCatZones] = useState<Record<string, CatSanctuaryScene>>({});
  const prevSelectedCatIdRef = useRef<string>(selectedCatId);
  // Spontaneous lively bursts (jump, scratch ear, scratch claws, groom, play) so every room feels alive
  const [spontaneousAction, setSpontaneousAction] = useState<{
    catId: string;
    action: CatAnimState;
  } | null>(null);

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

  const randomizeZones = (
    list: CompanionCat[],
    scenes: CatSanctuaryScene[]
  ): Record<string, CatSanctuaryScene> => {
    const ids = list.map((c) => c.id);
    if (scenes.length <= 1) {
      const single: Record<string, CatSanctuaryScene> = {};
      ids.forEach((id) => {
        single[id] = 'room';
      });
      return single;
    }
    // Fisher-Yates shuffle so all unlocked rooms get a lively, balanced mix of cats
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = ids[i];
      ids[i] = ids[j];
      ids[j] = tmp;
    }
    const map: Record<string, CatSanctuaryScene> = {};
    ids.forEach((id, idx) => {
      map[id] = scenes[idx % scenes.length];
    });
    return map;
  };

  useEffect(() => {
    if (!multiRoomActive) {
      return;
    }
    setCatZones((prev) => {
      const currentIds = cats.map((c) => c.id);
      if (currentIds.length === 0) return {};
      const validSet = new Set(unlockedScenes);
      const hasAnyExisting = currentIds.some((id) => prev[id] && validSet.has(prev[id]));
      if (!hasAnyExisting) {
        return randomizeZones(cats, unlockedScenes);
      }
      const next: Record<string, CatSanctuaryScene> = {};
      const counts: Record<CatSanctuaryScene, number> = { room: 0, garden: 0, bedroom: 0 };
      for (const id of currentIds) {
        const prevZone = prev[id];
        if (prevZone && validSet.has(prevZone)) {
          next[id] = prevZone;
        } else {
          // Pick least-populated unlocked scene with a tiny touch of randomness
          const picked = unlockedScenes[Math.floor(Math.random() * unlockedScenes.length)];
          next[id] = picked;
        }
        counts[next[id]] += 1;
      }
      // Guarantee every unlocked room has at least 1 cat when user has enough cats
      const anyEmpty = unlockedScenes.some((s) => counts[s] === 0);
      if (anyEmpty && currentIds.length >= unlockedScenes.length) {
        return randomizeZones(cats, unlockedScenes);
      }
      return next;
    });
  }, [multiRoomActive, unlockedScenes, cats]);

  // If user switches active cat via the detail card or newly unlocked cat focus while multi-room is active,
  // smoothly jump to the unlocked scene where that cat is currently hanging out.
  useEffect(() => {
    if (prevSelectedCatIdRef.current !== selectedCatId) {
      prevSelectedCatIdRef.current = selectedCatId;
      if (
        multiRoomActive &&
        selectedCatId &&
        catZones[selectedCatId] &&
        unlockedScenes.includes(catZones[selectedCatId])
      ) {
        setScene(catZones[selectedCatId]);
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

  // Horizontal swipe gesture state on the scene canvas (cycles unlocked scenes only)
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

  // Pointer Drag-to-Move state for repositioning cats freely in any unlocked scene
  const sceneCanvasRef = useRef<HTMLDivElement | null>(null);
  const [draggingCat, setDraggingCat] = useState<{
    catId: string;
    xPercent: number;
    bottomPx: number;
  } | null>(null);
  const dragMetaRef = useRef<{
    catId: string;
    pointerId: number;
    startClientX: number;
    startClientY: number;
    startXPercent: number;
    startBottomPx: number;
    moved: boolean;
  } | null>(null);

  const activeSceneKey: CatSanctuaryScene = unlockedScenes.includes(scene) ? scene : 'room';
  const isGarden = activeSceneKey === 'garden';
  const isBedroom = activeSceneKey === 'bedroom';

  const getCustomPos = (cat: CompanionCat, s: CatSanctuaryScene) =>
    s === 'garden' ? cat.gardenPos : s === 'bedroom' ? cat.bedroomPos : cat.roomPos;

  const visibleSceneCats = useMemo(() => {
    if (!multiRoomActive) return cats;
    return cats.filter((c) => (catZones[c.id] || 'room') === activeSceneKey);
  }, [cats, multiRoomActive, catZones, activeSceneKey]);

  const roomCatCount = useMemo(
    () => (multiRoomActive ? cats.filter((c) => (catZones[c.id] || 'room') === 'room').length : cats.length),
    [cats, multiRoomActive, catZones]
  );
  const gardenCatCount = useMemo(
    () => (multiRoomActive && gardenUnlocked ? cats.filter((c) => catZones[c.id] === 'garden').length : 0),
    [cats, multiRoomActive, gardenUnlocked, catZones]
  );
  const bedroomCatCount = useMemo(
    () => (multiRoomActive && bedroomUnlocked ? cats.filter((c) => catZones[c.id] === 'bedroom').length : 0),
    [cats, multiRoomActive, bedroomUnlocked, catZones]
  );

  const unlockedPresentCats = visibleSceneCats.filter((c) => c.unlocked && !c.isRunaway);
  const runawayCats = visibleSceneCats.filter((c) => c.unlocked && c.isRunaway);
  const lockedCats = visibleSceneCats.filter((c) => !c.unlocked);

  const hasCustomPositions = visibleSceneCats.some((c) => Boolean(getCustomPos(c, activeSceneKey)));
  const catCount = unlockedPresentCats.length + lockedCats.length;
  const spriteSize = embedded
    ? catCount > 7
      ? 58
      : catCount > 4
      ? 62
      : 68
    : isGarden
    ? catCount > 14
      ? 62
      : 72
    : catCount > 7
    ? 66
    : catCount > 4
    ? 72
    : 78;

  const handleCatTap = (cat: CompanionCat) => {
    setTappedCatId((prev) => (prev === cat.id ? null : cat.id));
    onSelectCat(cat.id);
  };

  const getPoseForUnlocked = (idx: number): LivingRoomPose => {
    const pool = isGarden ? GARDEN_POSES : isBedroom ? BEDROOM_POSES : LIVING_ROOM_POSES;
    if (idx < pool.length) return pool[idx];
    const base = pool[idx % pool.length];
    const tier = Math.floor(idx / pool.length);
    const offset = ((tier % 2 === 0 ? 1 : -1) * (8 + (idx % 3) * 5));
    return {
      ...base,
      xPercent: Math.min(93, Math.max(7, base.xPercent + offset)),
      bottomPx: Math.min(isGarden ? 64 : 52, Math.max(8, base.bottomPx + (idx % 2 === 0 ? 10 : -8))),
    };
  };

  const handleCatPointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    cat: CompanionCat,
    currentXPercent: number,
    currentBottomPx: number
  ) => {
    e.stopPropagation();
    if (!onMoveCatPosition) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragMetaRef.current = {
      catId: cat.id,
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startXPercent: currentXPercent,
      startBottomPx: currentBottomPx,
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
    const nextX = Math.min(94, Math.max(6, meta.startXPercent + (dx / width) * 100));
    const maxBottom = isGarden ? 82 : 70;
    const nextBottom = Math.min(maxBottom, Math.max(6, meta.startBottomPx - dy));

    setDraggingCat({
      catId: meta.catId,
      xPercent: nextX,
      bottomPx: nextBottom,
    });
  };

  const handleCatPointerUp = (e: React.PointerEvent<HTMLDivElement>, cat: CompanionCat) => {
    if (!onMoveCatPosition) {
      e.stopPropagation();
      handleCatTap(cat);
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
      onMoveCatPosition?.(cat.id, activeSceneKey, finalDrag.xPercent, finalDrag.bottomPx);
    } else {
      handleCatTap(cat);
    }
  };

  const sceneDecorScale = embedded ? 0.72 : 1;
  const activeScenePlacements = ROOM_ITEM_PLACEMENTS[activeSceneKey];
  const sparklePlacement = sparkleItemId
    ? activeScenePlacements[sparkleItemId] || {
        xPercent: 50,
        bottomPx: 24,
        heightPx: 76,
        zIndex: 4,
      }
    : null;

  const handleRandomizeLayout = () => {
    setPoseShuffleOffset((prev) => prev + 1);
    if (multiRoomActive) {
      setCatZones(randomizeZones(cats, unlockedScenes));
    }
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
        className={`relative isolate z-0 w-full select-none ${
          embedded
            ? isGarden
              ? 'h-[235px] sm:h-[265px]'
              : 'h-[215px] sm:h-[245px]'
            : isGarden
            ? 'h-[280px] sm:h-[330px]'
            : 'h-[255px] sm:h-[295px]'
        } ${embedded ? 'rounded-2xl' : 'rounded-3xl'} overflow-hidden border border-black/8 dark:border-white/10 ${
          isGarden
            ? 'bg-[#E9F5E8] dark:bg-[#13211B]'
            : isBedroom
            ? 'bg-[#F5ECE6] dark:bg-[#1B1B24]'
            : 'bg-[#FBF4E4] dark:bg-[#18221D]'
        } touch-pan-y`}
      >
        {/* Real GitHub Illustrated Room / Garden / Bedroom Backdrop */}
        <img
          src={SCENE_BACKDROPS[activeSceneKey]}
          alt=""
          draggable={false}
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-bottom pointer-events-none select-none z-0"
        />

        {/* Floor-Aligned Real PNG Decor Items from GitHub */}
        {placedItems.map((itemId) => {
          const placement = activeScenePlacements[itemId];
          if (!placement) return null;
          const scaledHeight = Math.round(placement.heightPx * sceneDecorScale);
          const scaledBottom = Math.round(placement.bottomPx * sceneDecorScale);
          return (
            <div
              key={itemId}
              aria-hidden="true"
              style={{
                left: `${placement.xPercent}%`,
                bottom: `${scaledBottom}px`,
                height: `${scaledHeight}px`,
                width: `${Math.round(scaledHeight * 1.18)}px`,
                transform: "translateX(-50%)",
                zIndex: placement.zIndex,
              }}
              className="absolute pointer-events-none select-none flex items-end justify-center"
            >
              <img
                src={getRoomItemImageUrl(itemId)}
                alt=""
                draggable={false}
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain object-bottom drop-shadow-[0_2px_4px_rgba(0,0,0,0.2)]"
              />
            </div>
          );
        })}

        {/* Render ALL Present Unlocked Cats (Draggable + Clean Name-Only Tag) */}
        {unlockedPresentCats.map((cat, idx) => {
          const pose = getPoseForUnlocked(idx + poseShuffleOffset);
          const customPos = getCustomPos(cat, activeSceneKey);
          const isBeingDragged = draggingCat?.catId === cat.id;
          const posX = isBeingDragged
            ? draggingCat.xPercent
            : customPos
            ? customPos.xPercent
            : pose.xPercent;
          const floorMaxBottom = isGarden ? 82 : 70;
          const rawBottom = isBeingDragged
            ? draggingCat.bottomPx
            : customPos
            ? Math.min(floorMaxBottom, Math.max(6, customPos.bottomPx))
            : pose.bottomPx;
          const posBottom = embedded
            ? Math.min(isGarden ? 64 : 54, Math.round(rawBottom * 0.78))
            : rawBottom;
          const stage = getCatStageInfo(cat.xp).stage;
          const care = getCatCareStatus(cat, todayKey);
          const chubby = isCatChubby(cat);
          const isSelected = cat.id === selectedCatId;
          const isPetted = pettedCatId === cat.id;
          const isEating = eatingCatId === cat.id;
          const isHeartBurstCat = activeHeartCatId === cat.id;
          const isHungryVisual = care.isThin || cat.fullness < 55;
          const isMissingVisual = care.isWarningBeforeRunaway || cat.happiness < 60;
          const activePose: CatAnimState = isCelebratingAll || isHeartBurstCat
            ? 'jumping'
            : isEating
            ? 'eating'
            : isPetted
            ? 'happy'
            : isHungryVisual
            ? 'hungry'
            : spontaneousAction?.catId === cat.id
            ? spontaneousAction.action
            : pose.activity;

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

          const localZ = isBeingDragged
            ? 30
            : speechBubble?.catId === cat.id || isHeartBurstCat
            ? 28
            : Math.max(1, Math.min(18, Math.round((320 - posBottom) / 16)));

          return (
            <div
              key={cat.id}
              onPointerDown={(e) => handleCatPointerDown(e, cat, posX, posBottom)}
              onPointerMove={handleCatPointerMove}
              onPointerUp={(e) => handleCatPointerUp(e, cat)}
              onPointerCancel={(e) => handleCatPointerUp(e, cat)}
              style={{
                left: `${posX}%`,
                bottom: `${posBottom}px`,
                transform: `translateX(-50%) ${isBeingDragged ? 'scale(1.08)' : ''}`,
                zIndex: localZ,
                touchAction: onMoveCatPosition ? 'none' : 'manipulation',
              }}
              className={`absolute ${
                onMoveCatPosition
                  ? isBeingDragged
                    ? 'cursor-grabbing'
                    : 'cursor-grab'
                  : 'cursor-pointer'
              } transition-transform duration-75`}
            >
              <div
                className={
                  pose.roam && !customPos && !isBeingDragged && !isPetted && !care.isThin && !isCelebratingAll
                    ? 'cat-roam-x'
                    : ''
                }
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
                  title={`${cat.name} (${isEn ? 'Drag to move · Tap for details' : 'ลากเพื่อย้าย · แตะเพื่อดูรายละเอียด'})`}
                  className={`group relative flex flex-col items-center focus:outline-none ${
                    isSelected || isBeingDragged ? 'drop-shadow-md' : ''
                  }`}
                >
                  {/* Visual-First Mood/Hunger/Joy Floating Icon above cat */}
                  {!speechBubble && moodVisualBadge && (
                    <div
                      aria-hidden="true"
                      className={`pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 z-20 w-6 h-6 rounded-full border shadow-xs flex items-center justify-center text-[11px] leading-none ${moodVisualBadge.tone} ${
                        isCelebratingAll || isHeartBurstCat ? 'cat-heart-burst' : 'cat-mood-icon-float'
                      }`}
                    >
                      {moodVisualBadge.icon}
                    </div>
                  )}

                  {speechBubble?.catId === cat.id && (
                    <div
                      role="status"
                      className="pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2 z-30 px-2.5 py-1 rounded-xl bg-white/95 dark:bg-[#1D2822]/95 border border-[#2F6B4F]/35 text-[11px] font-medium text-[#1A2620] dark:text-[#EDF2EE] shadow-md whitespace-nowrap"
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
                    plumpness={getCatPlumpness(cat, care.isThin)}
                    thin={care.isThin}
                    fullness={cat.fullness}
                    secretId={cat.secretId}
                    variantSeed={cat.id}
                    size={spriteSize}
                  />
                  {(showAllNameTags || tappedCatId === cat.id) && (
                    <span
                      className={`-mt-1 px-2 py-0.5 rounded-lg text-[10px] font-semibold whitespace-nowrap border transition-colors ${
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

        {/* Runaway Cats: Draggable Empty Paw-Print Note Spot inside the Scene (Name Only) */}
        {runawayCats.map((cat, idx) => {
          const customPos = getCustomPos(cat, activeSceneKey);
          const isBeingDragged = draggingCat?.catId === cat.id;
          const posX = isBeingDragged
            ? draggingCat.xPercent
            : customPos
            ? customPos.xPercent
            : Math.min(86, 14 + idx * 18);
          const posBottom = isBeingDragged
            ? draggingCat.bottomPx
            : customPos
            ? customPos.bottomPx
            : 12;
          return (
            <div
              key={cat.id}
              onPointerDown={(e) => handleCatPointerDown(e, cat, posX, posBottom)}
              onPointerMove={handleCatPointerMove}
              onPointerUp={(e) => handleCatPointerUp(e, cat)}
              onPointerCancel={(e) => handleCatPointerUp(e, cat)}
              style={{
                left: `${posX}%`,
                bottom: `${posBottom}px`,
                transform: 'translateX(-50%)',
                zIndex: isBeingDragged ? 30 : 12,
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

        {/* Locked Mystery Cats (Draggable + Clean Name Only) */}
        {lockedCats.map((cat, idx) => {
          const customPos = getCustomPos(cat, activeSceneKey);
          const isBeingDragged = draggingCat?.catId === cat.id;
          const posX = isBeingDragged
            ? draggingCat.xPercent
            : customPos
            ? customPos.xPercent
            : Math.max(12, 88 - idx * 13);
          const posBottom = isBeingDragged
            ? draggingCat.bottomPx
            : customPos
            ? customPos.bottomPx
            : 14;
          return (
            <div
              key={cat.id}
              onPointerDown={(e) => handleCatPointerDown(e, cat, posX, posBottom)}
              onPointerMove={handleCatPointerMove}
              onPointerUp={(e) => handleCatPointerUp(e, cat)}
              onPointerCancel={(e) => handleCatPointerUp(e, cat)}
              style={{
                left: `${posX}%`,
                bottom: `${posBottom}px`,
                transform: 'translateX(-50%)',
                zIndex: isBeingDragged ? 30 : 5,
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
                title={isEn ? 'Pending Reveal (?) — Log first goal progress' : 'รอเปิดตัว (?) — บันทึกความคืบหน้าครั้งแรกเพื่อเฉลย'}
                className="relative flex flex-col items-center focus:outline-none opacity-95 hover:opacity-100 transition-transform hover:scale-105"
              >
                {speechBubble?.catId === cat.id && (
                  <div
                    role="status"
                    className="pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2 z-30 px-2.5 py-1 rounded-xl bg-white/95 dark:bg-[#1D2822]/95 border border-[#2F6B4F]/35 text-[11px] font-medium text-[#1A2620] dark:text-[#EDF2EE] shadow-md whitespace-nowrap"
                  >
                    {speechBubble.text}
                  </div>
                )}
                <CatSvg coat={cat.coat} stage={1} locked size={Math.max(46, spriteSize - 10)} />
                {(showAllNameTags || tappedCatId === cat.id) && (
                  <span className="-mt-1 px-2 py-0.5 rounded-lg text-[10px] font-semibold bg-[#25302B] text-[#F6E6B4] border border-white/15 whitespace-nowrap shadow-xs">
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
              bottom: `${Math.round(
                (sparklePlacement.bottomPx + sparklePlacement.heightPx * 0.45) * sceneDecorScale
              )}px`,
              transform: 'translate(-50%, 50%)',
            }}
            className="absolute pointer-events-none z-25 flex flex-col items-center toy-sparkle-pop"
          >
            <span className="mb-1 px-2.5 py-0.5 rounded-full bg-[#2F6B4F] text-white text-[11px] font-bold border border-[#FFF8D6] shadow-md whitespace-nowrap">
              {isEn ? '✨ New Toy!' : '✨ ปิ๊งๆ ของใหม่!'}
            </span>
            <div className="w-20 h-20 rounded-full border-2 border-dashed border-[#F5B82E] bg-[#FFE89E]/35 flex items-center justify-center toy-sparkle-twinkle">
              <span className="text-2xl">✨</span>
            </div>
          </div>
        )}

        {/* Top-Left In-Scene Floating Room Switcher (🛋️ Living Room, 🌿 Garden, 🛏️ Bedroom) */}
        {!embedded && (
          <div
            role="group"
            aria-label={isEn ? 'Switch cat house room' : 'สลับห้องบ้านแมว'}
            onPointerDown={(e) => e.stopPropagation()}
            className="absolute top-2.5 left-2.5 z-20 inline-flex items-center gap-1 p-1 rounded-2xl bg-white/88 dark:bg-[#17211C]/88 backdrop-blur-md border border-black/10 dark:border-white/15 shadow-sm"
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setScene('room');
                setLockedNotice(null);
              }}
              aria-label={isEn ? `Living Room (${roomCatCount})` : `ห้องนั่งเล่น (${roomCatCount} ตัว)`}
              title={isEn ? `Living Room (${roomCatCount})` : `ห้องนั่งเล่น (${roomCatCount} ตัว)`}
              className={`relative w-8 h-8 rounded-xl flex items-center justify-center text-sm transition-all cursor-pointer ${
                activeSceneKey === 'room'
                  ? 'bg-[var(--accent)] text-white shadow-xs scale-[1.03]'
                  : 'hover:bg-black/5 dark:hover:bg-white/10'
              }`}
            >
              <span aria-hidden="true">🛋️</span>
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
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
                    : `สวน (${gardenCatCount} ตัว)`
                  : isEn
                  ? `Garden locked (${effectiveUnlockedCount}/${CAT_GARDEN_UNLOCK_THRESHOLD})`
                  : `สวน (ปลดล็อกที่ ${CAT_GARDEN_UNLOCK_THRESHOLD} ตัว)`
              }
              title={
                gardenUnlocked
                  ? isEn
                    ? `Garden (${gardenCatCount})`
                    : `สวน (${gardenCatCount} ตัว)`
                  : isEn
                  ? `Unlock Garden at ${CAT_GARDEN_UNLOCK_THRESHOLD} cats (${effectiveUnlockedCount}/${CAT_GARDEN_UNLOCK_THRESHOLD})`
                  : `ปลดล็อกสวนเมื่อสะสมครบ ${CAT_GARDEN_UNLOCK_THRESHOLD} ตัว (${effectiveUnlockedCount}/${CAT_GARDEN_UNLOCK_THRESHOLD})`
              }
              className={`relative w-8 h-8 rounded-xl flex items-center justify-center text-sm transition-all cursor-pointer ${
                activeSceneKey === 'garden'
                  ? 'bg-[var(--accent)] text-white shadow-xs scale-[1.03]'
                  : gardenUnlocked
                  ? 'hover:bg-black/5 dark:hover:bg-white/10'
                  : 'opacity-55 hover:opacity-80'
              }`}
            >
              <span aria-hidden="true">🌿</span>
              {!gardenUnlocked && (
                <Lock className="w-2.5 h-2.5 text-amber-700 dark:text-amber-300 absolute bottom-0.5 right-0.5" />
              )}
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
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
                  ? `Bedroom locked (${effectiveUnlockedCount}/${CAT_BEDROOM_UNLOCK_THRESHOLD})`
                  : `ห้องนอน (ปลดล็อกที่ ${CAT_BEDROOM_UNLOCK_THRESHOLD} ตัว)`
              }
              title={
                bedroomUnlocked
                  ? isEn
                    ? `Bedroom (${bedroomCatCount})`
                    : `ห้องนอน (${bedroomCatCount} ตัว)`
                  : isEn
                  ? `Unlock Bedroom at ${CAT_BEDROOM_UNLOCK_THRESHOLD} cats (${effectiveUnlockedCount}/${CAT_BEDROOM_UNLOCK_THRESHOLD})`
                  : `ปลดล็อกห้องนอนเมื่อสะสมครบ ${CAT_BEDROOM_UNLOCK_THRESHOLD} ตัว (${effectiveUnlockedCount}/${CAT_BEDROOM_UNLOCK_THRESHOLD})`
              }
              className={`relative w-8 h-8 rounded-xl flex items-center justify-center text-sm transition-all cursor-pointer ${
                activeSceneKey === 'bedroom'
                  ? 'bg-[var(--accent)] text-white shadow-xs scale-[1.03]'
                  : bedroomUnlocked
                  ? 'hover:bg-black/5 dark:hover:bg-white/10'
                  : 'opacity-55 hover:opacity-80'
              }`}
            >
              <span aria-hidden="true">🛏️</span>
              {!bedroomUnlocked && (
                <Lock className="w-2.5 h-2.5 text-amber-700 dark:text-amber-300 absolute bottom-0.5 right-0.5" />
              )}
            </button>
          </div>
        )}

        {/* Top-Right In-Scene Floating Controls: 🎲 Shuffle/Randomize + 🛍️ ร้านค้า */}
        {!embedded && (
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="absolute top-2.5 right-2.5 z-20 inline-flex items-center gap-1.5"
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleRandomizeLayout();
              }}
              aria-label={isEn ? 'Randomize cat positions' : 'สุ่มจัดวางตำแหน่งน้องแมว'}
              title={isEn ? 'Randomize cat spots' : 'สุ่มจัดวางน้องแมว'}
              className="w-9 h-9 rounded-2xl bg-white/90 dark:bg-[#17211C]/90 backdrop-blur-md border border-black/10 dark:border-white/15 shadow-sm hover:border-[var(--accent)] active:scale-95 transition-all flex items-center justify-center text-base cursor-pointer"
            >
              <span aria-hidden="true">🎲</span>
            </button>

            {onOpenShop && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenShop();
                }}
                aria-label={isEn ? 'Room Shop' : 'ร้านค้าแต่งห้อง'}
                className="min-h-[36px] px-2.5 rounded-2xl bg-white/92 dark:bg-[#17211C]/92 backdrop-blur-md border border-[#D99B38]/50 shadow-sm hover:border-[#B5721A] active:scale-[0.98] transition-all inline-flex items-center gap-1 text-xs font-semibold text-[#1A2620] dark:text-white whitespace-nowrap cursor-pointer"
              >
                <span aria-hidden="true" className="text-sm leading-none">🛍️</span>
                <span>{isEn ? 'Shop' : 'ร้านค้า'}</span>
                {typeof shopCoins === 'number' && (
                  <span className="px-1.5 py-0.5 rounded-lg bg-[#FFF6E6] dark:bg-[#2B2314] text-[#9A6012] dark:text-[#F0B45A] text-[10px] font-mono-num font-bold">
                    {shopCoins}
                  </span>
                )}
              </button>
            )}
          </div>
        )}

        {/* Subtle Eye Icon Button to Toggle All Cat Nameplates ON/OFF */}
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
              embedded ? 'top-2.5 left-2.5' : 'bottom-2.5 right-2.5'
            } z-20 w-8 h-8 rounded-xl backdrop-blur-md border shadow-2xs flex items-center justify-center transition-colors cursor-pointer ${
              showAllNameTags
                ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
                : 'bg-white/85 dark:bg-[#17211C]/85 border-black/10 dark:border-white/15 text-[#5E6B63] dark:text-[#C5D1CA] hover:text-[#1A2620] dark:hover:text-white'
            }`}
          >
            {showAllNameTags ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
          </button>
        )}

        {/* Quick Scene Switch Chevrons on Scene Canvas (shown ONLY when 2+ scenes are unlocked) */}
        {!embedded && multiRoomActive && (
          <>
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => stepUnlockedScene(-1)}
              aria-label={isEn ? 'Previous unlocked room' : 'ไปห้องก่อนหน้า'}
              className="absolute left-2 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-white/85 dark:bg-[#17211C]/85 border border-black/10 dark:border-white/15 shadow flex items-center justify-center text-[#1A2620] dark:text-white hover:bg-white"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => stepUnlockedScene(1)}
              aria-label={isEn ? 'Next unlocked room' : 'ไปห้องถัดไป'}
              className="absolute right-2 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-white/85 dark:bg-[#17211C]/85 border border-black/10 dark:border-white/15 shadow flex items-center justify-center text-[#1A2620] dark:text-white hover:bg-white"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </>
        )}
      </div>
  );

  if (embedded) {
    return sceneCanvas;
  }

  return (
    <section
      aria-label={isEn ? 'Cat Sanctuary Scene' : 'ฉากบ้านน้องแมว'}
      className="space-y-2"
    >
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
