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

const LIVING_ROOM_POSES: LivingRoomPose[] = [
  { activity: 'scratching', labelTh: 'ขูดเล็บเล่น', labelEn: 'Scratching', xPercent: 16, bottomPx: 48 },
  { activity: 'sleepingCurled', labelTh: 'นอนขดตัวกลม', labelEn: 'Curled nap', xPercent: 39, bottomPx: 92 },
  { activity: 'scratchingEar', labelTh: 'เกาหูสบายใจ', labelEn: 'Scratching ear', xPercent: 60, bottomPx: 34 },
  { activity: 'walking', labelTh: 'เดินเล่นทั่วห้อง', labelEn: 'Wandering', xPercent: 48, bottomPx: 14, roam: true },
  { activity: 'jumping', labelTh: 'กระโดดเล่น', labelEn: 'Hopping', xPercent: 80, bottomPx: 38 },
  { activity: 'sleepingBellyUp', labelTh: 'นอนหงายท้องสบาย', labelEn: 'Belly-up nap', xPercent: 27, bottomPx: 22 },
  { activity: 'playing', labelTh: 'เล่นของเล่น', labelEn: 'Playing', xPercent: 70, bottomPx: 74 },
  { activity: 'lickingBody', labelTh: 'เลียขนแต่งตัว', labelEn: 'Licking fur', xPercent: 86, bottomPx: 68 },
];

// Expanded spacious coordinates for the Private Cat Garden (unlocked at 10+ personal cats)
const GARDEN_POSES: LivingRoomPose[] = [
  { activity: 'walking', labelTh: 'เดินเล่นในสวน', labelEn: 'Strolling', xPercent: 14, bottomPx: 36, roam: true },
  { activity: 'sleepingCurled', labelTh: 'นอนขดตัวใต้ต้นไม้', labelEn: 'Curled nap under tree', xPercent: 26, bottomPx: 112 },
  { activity: 'jumping', labelTh: 'กระโดดจับผีเสื้อ', labelEn: 'Hopping for butterflies', xPercent: 38, bottomPx: 48 },
  { activity: 'scratchingEar', labelTh: 'เกาหูรับแดดอุ่น', labelEn: 'Ear scratch in sun', xPercent: 52, bottomPx: 24 },
  { activity: 'sleepingBellyUp', labelTh: 'นอนหงายท้องอาบแดด', labelEn: 'Belly-up sunbathing', xPercent: 68, bottomPx: 34 },
  { activity: 'scratching', labelTh: 'ขูดเล็บต้นไม้', labelEn: 'Tree scratching', xPercent: 84, bottomPx: 46 },
  { activity: 'sleepingCurled', labelTh: 'นอนตัวกลมบนสะพานไม้', labelEn: 'Skywalk curled nap', xPercent: 50, bottomPx: 146 },
  { activity: 'grooming', labelTh: 'นั่งชมเรือนกระจก', labelEn: 'Conservatory view', xPercent: 74, bottomPx: 126 },
  { activity: 'playing', labelTh: 'กลิ้งบนสนามหญ้า', labelEn: 'Grass rolling', xPercent: 22, bottomPx: 18 },
  { activity: 'walking', labelTh: 'สำรวจพุ่มดอกไม้', labelEn: 'Exploring flowers', xPercent: 88, bottomPx: 108 },
  { activity: 'scratchingEar', labelTh: 'เกาหูรับลมบนระเบียง', labelEn: 'Breeze ear scratch', xPercent: 37, bottomPx: 132 },
  { activity: 'lickingBody', labelTh: 'เลียขนริมสวน', labelEn: 'Licking fur in garden', xPercent: 62, bottomPx: 88 },
  { activity: 'jumping', labelTh: 'กระโดดเล่นสนามหญ้า', labelEn: 'Meadow hop', xPercent: 12, bottomPx: 92 },
  { activity: 'sleepingBellyUp', labelTh: 'นอนหงายท้องบนเบาะสวน', labelEn: 'Gazebo belly-up nap', xPercent: 79, bottomPx: 16 },
  { activity: 'scratching', labelTh: 'ลับเล็บริมรั้ว', labelEn: 'Claw sharpening', xPercent: 45, bottomPx: 86 },
  { activity: 'walking', labelTh: 'เดินตรวจอาณาเขต', labelEn: 'Patrolling garden', xPercent: 91, bottomPx: 18 },
];

// Warm relaxing poses for the 3rd Scene: Cozy Bedroom (unlocked at 21+ personal cats)
const BEDROOM_POSES: LivingRoomPose[] = [
  { activity: 'sleepingCurled', labelTh: 'นอนขดบนผ้าห่มนุ่ม', labelEn: 'Curled on quilt', xPercent: 44, bottomPx: 98 },
  { activity: 'sleepingBellyUp', labelTh: 'นอนหงายท้องบนเตียง', labelEn: 'Belly-up on bed', xPercent: 58, bottomPx: 86 },
  { activity: 'lickingBody', labelTh: 'เลียขนบนพรมกลม', labelEn: 'Grooming on rug', xPercent: 34, bottomPx: 26 },
  { activity: 'grooming', labelTh: 'นั่งชมวิวริมหน้าต่าง', labelEn: 'Window watching', xPercent: 17, bottomPx: 108 },
  { activity: 'scratchingEar', labelTh: 'เกาหูข้างโต๊ะหัวเตียง', labelEn: 'Ear scratch by lamp', xPercent: 73, bottomPx: 70 },
  { activity: 'walking', labelTh: 'เดินย่องเล่นทั่วห้องนอน', labelEn: 'Prowling bedroom', xPercent: 52, bottomPx: 16, roam: true },
  { activity: 'playing', labelTh: 'เล่นหมอนนุ่มนิ่ม', labelEn: 'Pillow play', xPercent: 84, bottomPx: 28 },
  { activity: 'jumping', labelTh: 'กระโดดขึ้นเตียง', labelEn: 'Bed hopping', xPercent: 23, bottomPx: 42 },
  { activity: 'sleepingCurled', labelTh: 'งีบหลับบนเบาะข้างเตียง', labelEn: 'Pouf nap', xPercent: 86, bottomPx: 66 },
  { activity: 'scratching', labelTh: 'ลับเล็บมุมห้องนอน', labelEn: 'Cozy stretch', xPercent: 12, bottomPx: 22 },
  { activity: 'sleepingBellyUp', labelTh: 'นอนกลิ้งบนพรมนุ่ม', labelEn: 'Rug belly-up', xPercent: 64, bottomPx: 22 },
  { activity: 'grooming', labelTh: 'เฝ้าดูดาวนอกหน้าต่าง', labelEn: 'Stargazing', xPercent: 32, bottomPx: 102 },
];

// Coordinates in viewBox="0 0 800 320" for Living Room toy "ปิ๊งๆ" sparkle overlay
const ITEM_SPARKLE_COORDS_ROOM: Record<string, { x: number; y: number }> = {
  warm_lamp: { x: 175, y: 108 },
  cat_tree: { x: 612, y: 122 },
  catnip_pot: { x: 412, y: 112 },
  water_fountain: { x: 744, y: 224 },
  plush_bed: { x: 622, y: 244 },
  cat_tunnel: { x: 720, y: 274 },
  cardboard_fort: { x: 58, y: 238 },
  ball_track: { x: 132, y: 276 },
};

// Coordinates in viewBox="0 0 800 360" for Garden scene sparkle overlay
const ITEM_SPARKLE_COORDS_GARDEN: Record<string, { x: number; y: number }> = {
  warm_lamp: { x: 170, y: 155 },
  cat_tree: { x: 660, y: 165 },
  catnip_pot: { x: 335, y: 195 },
  water_fountain: { x: 560, y: 255 },
  plush_bed: { x: 255, y: 285 },
  cat_tunnel: { x: 716, y: 312 },
  cardboard_fort: { x: 120, y: 265 },
  ball_track: { x: 685, y: 295 },
};

// Coordinates in viewBox="0 0 800 320" for Cozy Bedroom scene sparkle overlay
const ITEM_SPARKLE_COORDS_BEDROOM: Record<string, { x: number; y: number }> = {
  warm_lamp: { x: 618, y: 132 },
  cat_tree: { x: 706, y: 130 },
  catnip_pot: { x: 144, y: 126 },
  water_fountain: { x: 222, y: 224 },
  plush_bed: { x: 374, y: 252 },
  cat_tunnel: { x: 720, y: 280 },
  cardboard_fort: { x: 106, y: 232 },
  ball_track: { x: 672, y: 264 },
};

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

  const hasItem = (id: string) => placedItems.includes(id);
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
      ? 52
      : catCount > 4
      ? 58
      : 66
    : isGarden
    ? catCount > 14
      ? 52
      : 60
    : catCount > 7
    ? 56
    : catCount > 4
    ? 66
    : 76;

  const handleCatTap = (cat: CompanionCat) => {
    setTappedCatId((prev) => (prev === cat.id ? null : cat.id));
    onSelectCat(cat.id);
  };

  const getPoseForUnlocked = (idx: number): LivingRoomPose => {
    const pool = isGarden ? GARDEN_POSES : isBedroom ? BEDROOM_POSES : LIVING_ROOM_POSES;
    if (idx < pool.length) return pool[idx];
    const base = pool[idx % pool.length];
    const offset = ((idx - pool.length) % 4) * 11 - 14;
    return {
      ...base,
      xPercent: Math.min(90, Math.max(10, base.xPercent + offset)),
      bottomPx: Math.max(12, base.bottomPx + (idx % 2 === 0 ? 18 : -10)),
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
    const nextX = Math.min(92, Math.max(8, meta.startXPercent + (dx / width) * 100));
    const maxBottom = isGarden ? 230 : 180;
    const nextBottom = Math.min(maxBottom, Math.max(8, meta.startBottomPx - dy));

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

  const sparklePos = sparkleItemId
    ? (isGarden
        ? ITEM_SPARKLE_COORDS_GARDEN
        : isBedroom
        ? ITEM_SPARKLE_COORDS_BEDROOM
        : ITEM_SPARKLE_COORDS_ROOM)[sparkleItemId]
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
        {isGarden ? (
          /* === SCENE 2: PRIVATE BOTANICAL CAT GARDEN (UNLOCKED AT 10+ PERSONAL CATS) === */
          <svg
            viewBox="0 0 800 360"
            preserveAspectRatio="xMidYMid slice"
            className="absolute inset-0 w-full h-full pointer-events-none z-0"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="garden-sky" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#CBE8FA" />
                <stop offset="65%" stopColor="#EBF6EC" />
                <stop offset="100%" stopColor="#D7EED6" />
              </linearGradient>
              <linearGradient id="garden-lawn" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#9ED19B" />
                <stop offset="100%" stopColor="#77B479" />
              </linearGradient>
            </defs>

            {/* Sunlit Sky */}
            <rect x="0" y="0" width="800" height="190" fill="url(#garden-sky)" className="dark:fill-[#16252B]" />
            {/* Soft Clouds & Warm Sun */}
            <circle cx="690" cy="46" r="28" fill="#FFF3B8" opacity="0.85" className="dark:opacity-25" />
            <g fill="#FFFFFF" opacity="0.72" className="dark:opacity-15">
              <ellipse cx="140" cy="46" rx="34" ry="13" />
              <ellipse cx="164" cy="44" rx="22" ry="11" />
              <ellipse cx="470" cy="36" rx="38" ry="13" />
              <ellipse cx="496" cy="39" rx="24" ry="10" />
            </g>

            {/* Botanical Glass Conservatory Pavilion (Background Center-Right) */}
            <g transform="translate(260, 44)">
              <path
                d="M10 136 V56 Q140 -14 270 56 V136 Z"
                fill="#FFFFFF"
                opacity="0.62"
                className="dark:fill-[#22352E] dark:opacity-75"
                stroke="#6D8E7A"
                strokeWidth="3"
              />
              <line x1="75" y1="28" x2="75" y2="136" stroke="#85A792" strokeWidth="2" />
              <line x1="140" y1="18" x2="140" y2="136" stroke="#85A792" strokeWidth="2.4" />
              <line x1="205" y1="28" x2="205" y2="136" stroke="#85A792" strokeWidth="2" />
              <line x1="10" y1="74" x2="270" y2="74" stroke="#85A792" strokeWidth="2" />
              {/* Hanging greenhouse planters */}
              <g transform="translate(96, 56)">
                <line x1="10" y1="-22" x2="10" y2="0" stroke="#7D5A3B" strokeWidth="1.5" />
                <path d="M0 0 H20 L16 12 H4 Z" fill="#C97C5D" />
                <circle cx="6" cy="-2" r="6" fill="#4E8E68" />
                <circle cx="14" cy="-3" r="6" fill="#2F6B4F" />
              </g>
              <g transform="translate(172, 56)">
                <line x1="10" y1="-22" x2="10" y2="0" stroke="#7D5A3B" strokeWidth="1.5" />
                <path d="M0 0 H20 L16 12 H4 Z" fill="#C97C5D" />
                <circle cx="6" cy="-2" r="6" fill="#5FA380" />
                <circle cx="14" cy="-3" r="6" fill="#3B7A57" />
              </g>
            </g>

            {/* Rolling Back Hedge & Garden Fence */}
            <path
              d="M0 175 Q110 148 220 172 T460 170 T700 165 L800 174 V220 H0 Z"
              fill="#72AE76"
              className="dark:fill-[#1D3528]"
            />
            {/* Cozy White Garden Picket Rail */}
            <g stroke="#EDE4D2" className="dark:stroke-[#394D42]" strokeWidth="3">
              <line x1="0" y1="176" x2="255" y2="176" />
              <line x1="540" y1="176" x2="800" y2="176" />
            </g>

            {/* Flowering Cherry / Botanical Tree (Left) */}
            <g transform="translate(24, 34)">
              <path d="M56 174 Q60 120 44 82 Q70 112 72 174 Z" fill="#8C6242" stroke="#5A3C26" strokeWidth="2" />
              <circle cx="48" cy="68" r="36" fill="#F8C6D0" className="dark:fill-[#6B4450]" />
              <circle cx="82" cy="76" r="32" fill="#F4B2C0" className="dark:fill-[#5E3A46]" />
              <circle cx="62" cy="46" r="28" fill="#FCE0E6" className="dark:fill-[#7A4E5B]" />
              <circle cx="115" cy="112" r="3" fill="#F8C6D0" />
              <circle cx="132" cy="144" r="2.5" fill="#F4B2C0" />
            </g>

            {/* Lush Olive / Shade Tree (Far Right) */}
            <g transform="translate(680, 44)">
              <path d="M54 166 Q58 118 46 84 Q68 112 70 166 Z" fill="#8C6242" stroke="#5A3C26" strokeWidth="2" />
              <circle cx="52" cy="74" r="36" fill="#5A9C6D" className="dark:fill-[#264A36]" />
              <circle cx="84" cy="84" r="30" fill="#46875B" className="dark:fill-[#1F3F2E]" />
              <circle cx="64" cy="52" r="26" fill="#7AC08C" className="dark:fill-[#2E5840]" />
            </g>

            {/* Expansive Clover Lawn */}
            <rect x="0" y="182" width="800" height="178" fill="url(#garden-lawn)" className="dark:fill-[#192D22]" />

            {/* Elevated Wooden Cat Skywalk Bridge */}
            <g transform="translate(275, 166)">
              <rect x="26" y="22" width="8" height="44" fill="#9E734E" stroke="#5E4028" strokeWidth="1.5" />
              <rect x="216" y="22" width="8" height="44" fill="#9E734E" stroke="#5E4028" strokeWidth="1.5" />
              <rect x="0" y="12" width="250" height="14" rx="6" fill="#D4A673" stroke="#6B4A2D" strokeWidth="2" />
              <line x1="16" y1="12" x2="16" y2="26" stroke="#A67A4D" strokeWidth="1.5" />
              <line x1="64" y1="12" x2="64" y2="26" stroke="#A67A4D" strokeWidth="1.5" />
              <line x1="125" y1="12" x2="125" y2="26" stroke="#A67A4D" strokeWidth="1.5" />
              <line x1="186" y1="12" x2="186" y2="26" stroke="#A67A4D" strokeWidth="1.5" />
              <line x1="234" y1="12" x2="234" y2="26" stroke="#A67A4D" strokeWidth="1.5" />
            </g>

            {/* Curved Stepping Stone Path */}
            <g fill="#EAE0CE" className="dark:fill-[#313E36]" stroke="#C7BA9F" strokeWidth="1.8">
              <ellipse cx="395" cy="222" rx="34" ry="12" />
              <ellipse cx="420" cy="256" rx="40" ry="14" />
              <ellipse cx="398" cy="296" rx="44" ry="15" />
              <ellipse cx="418" cy="336" rx="50" ry="16" />
            </g>

            {/* Serene Mini Lotus Pond (Right-Center) */}
            <g transform="translate(508, 250)">
              <ellipse cx="64" cy="32" rx="64" ry="26" fill="#8CCAE8" className="dark:fill-[#1E455C]" stroke="#B8C4AE" strokeWidth="4" />
              <ellipse cx="46" cy="30" rx="11" ry="6" fill="#5FA36F" />
              <circle cx="48" cy="28" r="4" fill="#F8A8BC" />
              <ellipse cx="86" cy="38" rx="9" ry="5" fill="#4E8F5D" />
            </g>

            {/* Little Daisies & Clover Flowers across the Lawn */}
            <g>
              {[
                [90, 245],
                [145, 315],
                [235, 232],
                [310, 326],
                [660, 224],
                [740, 302],
              ].map(([fx, fy], i) => (
                <g key={i} transform={`translate(${fx}, ${fy})`}>
                  <circle cx="0" cy="0" r="4.5" fill="#FFFDF6" />
                  <circle cx="0" cy="0" r="2" fill="#F5C445" />
                </g>
              ))}
            </g>

            {/* Cute Butterflies */}
            <g transform="translate(302, 134)" opacity="0.9">
              <ellipse cx="-4" cy="-2" rx="4.5" ry="3" transform="rotate(-24 -4 -2)" fill="#F7C95C" />
              <ellipse cx="4" cy="-2" rx="4.5" ry="3" transform="rotate(24 4 -2)" fill="#F7C95C" />
            </g>
            <g transform="translate(612, 118)" opacity="0.85">
              <ellipse cx="-4" cy="-2" rx="4" ry="2.8" transform="rotate(-20 -4 -2)" fill="#F49CB2" />
              <ellipse cx="4" cy="-2" rx="4" ry="2.8" transform="rotate(20 4 -2)" fill="#F49CB2" />
            </g>

            {/* === UNLOCKABLE MILESTONE SHOP DECOR IN GARDEN === */}
            {hasItem('warm_lamp') && (
              <g transform="translate(152, 118)">
                <circle cx="18" cy="20" r="38" fill="#FFE08A" opacity="0.28" />
                <line x1="18" y1="30" x2="18" y2="112" stroke="#5A4636" strokeWidth="3.5" />
                <polygon points="6,30 30,30 25,10 11,10" fill="#F7D488" stroke="#8C6239" strokeWidth="1.8" />
              </g>
            )}
            {hasItem('cat_tree') && (
              <g transform="translate(618, 108)">
                <rect x="8" y="122" width="76" height="10" rx="4" fill="#A67C52" stroke="#5E4028" strokeWidth="1.8" />
                <rect x="24" y="74" width="10" height="50" fill="#DFC394" stroke="#5E4028" strokeWidth="1.6" />
                <rect x="58" y="38" width="10" height="86" fill="#DFC394" stroke="#5E4028" strokeWidth="1.6" />
                <rect x="12" y="64" width="38" height="28" rx="6" fill="#C99A70" stroke="#5E4028" strokeWidth="1.8" />
                <circle cx="31" cy="80" r="8" fill="#5E4028" />
                <rect x="40" y="32" width="46" height="10" rx="5" fill="#E9C79B" stroke="#5E4028" strokeWidth="1.8" />
              </g>
            )}
            {hasItem('catnip_pot') && (
              <g transform="translate(318, 174)">
                <path d="M10 26 Q2 10 14 4 Q22 14 16 26" fill="#5FA380" />
                <path d="M16 26 Q16 6 28 8 Q32 18 22 26" fill="#2F6B4F" />
                <polygon points="6,26 30,26 26,42 10,42" fill="#D5865E" stroke="#6E4735" strokeWidth="1.8" />
              </g>
            )}
            {hasItem('water_fountain') && (
              <g transform="translate(538, 236)">
                <ellipse cx="22" cy="22" rx="22" ry="8" fill="#82BCE0" stroke="#35699E" strokeWidth="1.8" />
                <rect x="3" y="11" width="38" height="11" rx="5" fill="#EBF6FC" stroke="#35699E" strokeWidth="1.8" />
                <path d="M22 11 Q22 0 16 4 M22 11 Q22 0 28 4" stroke="#5AA7DA" strokeWidth="2" fill="none" />
              </g>
            )}
            {hasItem('plush_bed') && (
              <g transform="translate(216, 266)">
                <ellipse cx="38" cy="22" rx="38" ry="15" fill="#F8E7CE" stroke="#C59D73" strokeWidth="2" />
                <ellipse cx="38" cy="20" rx="25" ry="9" fill="#FFF7EB" stroke="#DFC09C" strokeWidth="1.4" />
              </g>
            )}
            {hasItem('cat_tunnel') && (
              <g transform="translate(670, 294)">
                <rect x="12" y="6" width="76" height="32" rx="16" fill="#E998A9" stroke="#8C4859" strokeWidth="1.8" />
                <ellipse cx="16" cy="22" rx="10" ry="16" fill="#63323F" stroke="#8C4859" strokeWidth="1.8" />
                <ellipse cx="84" cy="22" rx="10" ry="16" fill="#F4B6C2" stroke="#8C4859" strokeWidth="1.8" />
              </g>
            )}
            {hasItem('cardboard_fort') && (
              <g transform="translate(88, 240)">
                <rect x="0" y="14" width="60" height="38" rx="4" fill="#D4A673" stroke="#7A5632" strokeWidth="1.8" />
                <polygon points="0,14 12,2 48,2 60,14" fill="#C49460" stroke="#7A5632" strokeWidth="1.8" />
                <path d="M18 52 V34 Q30 22 42 34 V52 Z" fill="#5A3E24" />
              </g>
            )}
            {hasItem('ball_track') && (
              <g transform="translate(660, 276)">
                <ellipse cx="24" cy="26" rx="24" ry="8" fill="#64A586" stroke="#2F6B4F" strokeWidth="1.6" />
                <ellipse cx="24" cy="18" rx="18" ry="6" fill="#7AC49D" stroke="#2F6B4F" strokeWidth="1.6" />
                <circle cx="14" cy="25" r="3.5" fill="#F4A656" />
                <circle cx="33" cy="17" r="3.2" fill="#E66983" />
              </g>
            )}
            {hasItem('donut_bed') && (
              <g transform="translate(302, 266)">
                <ellipse cx="28" cy="18" rx="28" ry="12" fill="#F3C5A2" stroke="#A66B44" strokeWidth="1.8" />
                <ellipse cx="28" cy="16" rx="15" ry="6" fill="#FFF3E6" stroke="#C6895E" strokeWidth="1.4" />
              </g>
            )}
            {hasItem('ceramic_bowl') && (
              <g transform="translate(32, 304)">
                <ellipse cx="14" cy="12" rx="12" ry="5" fill="#73A8C8" stroke="#366582" strokeWidth="1.6" />
                <ellipse cx="14" cy="10" rx="9" ry="3.2" fill="#C97E4B" />
                <ellipse cx="40" cy="12" rx="12" ry="5" fill="#89C2B3" stroke="#2F6B5D" strokeWidth="1.6" />
                <ellipse cx="40" cy="10" rx="9" ry="3.2" fill="#BCE3F7" />
              </g>
            )}
            {hasItem('air_plant') && (
              <g transform="translate(154, 198)">
                <polygon points="8,36 32,36 28,54 12,54" fill="#EFE4D2" stroke="#8C735B" strokeWidth="1.6" />
                <path d="M16 36 C10 18 14 8 18 22 C20 6 24 8 23 26 C28 12 33 18 25 36 Z" fill="#4E9465" stroke="#28593B" strokeWidth="1.4" />
              </g>
            )}
            {hasItem('soft_rug') && (
              <g transform="translate(344, 278)">
                <rect x="0" y="0" width="96" height="24" rx="12" fill="#F6DFC5" opacity="0.88" stroke="#C5986D" strokeWidth="1.8" strokeDasharray="5 3" />
              </g>
            )}
            {hasItem('photo_frame') && (
              <g transform="translate(612, 168)">
                <rect x="0" y="0" width="32" height="26" rx="4" fill="#FFFDF8" stroke="#9C734B" strokeWidth="2" />
                <circle cx="16" cy="14" r="6" fill="#F2B880" />
                <line x1="16" y1="26" x2="16" y2="44" stroke="#7D5A3B" strokeWidth="2.5" />
              </g>
            )}
            {hasItem('scratch_post') && (
              <g transform="translate(556, 212)">
                <rect x="4" y="48" width="38" height="8" rx="3" fill="#A67C52" stroke="#5E4028" strokeWidth="1.6" />
                <rect x="18" y="10" width="10" height="40" fill="#DFC394" stroke="#5E4028" strokeWidth="1.6" />
                <ellipse cx="23" cy="10" rx="12" ry="4" fill="#E9C79B" stroke="#5E4028" strokeWidth="1.6" />
              </g>
            )}
            {hasItem('bookshelf') && (
              <g transform="translate(34, 152)">
                <rect x="0" y="0" width="46" height="58" rx="4" fill="#B5835A" stroke="#6E472B" strokeWidth="1.8" />
                <line x1="2" y1="20" x2="44" y2="20" stroke="#6E472B" strokeWidth="1.8" />
                <line x1="2" y1="39" x2="44" y2="39" stroke="#6E472B" strokeWidth="1.8" />
                <rect x="6" y="6" width="8" height="13" fill="#D97757" />
                <rect x="16" y="8" width="7" height="11" fill="#5D9B7E" />
                <rect x="26" y="24" width="9" height="14" fill="#E8B95B" />
              </g>
            )}
            {hasItem('window_hammock') && (
              <g transform="translate(226, 174)">
                <line x1="6" y1="0" x2="2" y2="26" stroke="#7D5A3B" strokeWidth="1.8" />
                <line x1="58" y1="0" x2="62" y2="26" stroke="#7D5A3B" strokeWidth="1.8" />
                <path d="M2 26 Q32 42 62 26 L56 18 Q32 28 8 18 Z" fill="#F2DEC4" stroke="#9B7550" strokeWidth="1.8" />
              </g>
            )}
            {hasItem('teepee_tent') && (
              <g transform="translate(612, 198)">
                <polygon points="36,0 4,62 68,62" fill="#F7EBD7" stroke="#A67C52" strokeWidth="2" />
                <polygon points="36,24 22,62 50,62" fill="#634832" />
                <line x1="30" y1="-6" x2="42" y2="8" stroke="#8C6239" strokeWidth="2.2" />
                <line x1="42" y1="-6" x2="30" y2="8" stroke="#8C6239" strokeWidth="2.2" />
              </g>
            )}
            {hasItem('garden_swing') && (
              <g transform="translate(468, 122)">
                <line x1="8" y1="0" x2="0" y2="66" stroke="#7A5233" strokeWidth="3" />
                <line x1="76" y1="0" x2="84" y2="66" stroke="#7A5233" strokeWidth="3" />
                <line x1="4" y1="2" x2="80" y2="2" stroke="#7A5233" strokeWidth="3.5" />
                <line x1="22" y1="4" x2="22" y2="44" stroke="#B6936B" strokeWidth="1.8" />
                <line x1="62" y1="4" x2="62" y2="44" stroke="#B6936B" strokeWidth="1.8" />
                <rect x="16" y="42" width="52" height="10" rx="4" fill="#D59A66" stroke="#7A4E2A" strokeWidth="1.8" />
              </g>
            )}
          </svg>
        ) : isBedroom ? (
          /* === SCENE 3: COZY BEDROOM (UNLOCKED AT 21+ PERSONAL CATS) === */
          <svg
            viewBox="0 0 800 320"
            preserveAspectRatio="xMidYMid slice"
            className="absolute inset-0 w-full h-full pointer-events-none z-0"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="bedroom-wall" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#F6ECE4" />
                <stop offset="100%" stopColor="#EEDFD3" />
              </linearGradient>
              <linearGradient id="bedroom-window-sky" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#C8D9F2" />
                <stop offset="65%" stopColor="#EADAF0" />
                <stop offset="100%" stopColor="#FCE9D4" />
              </linearGradient>
              <radialGradient id="bedside-lamp-glow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#FFE599" stopOpacity="0.62" />
                <stop offset="60%" stopColor="#FFD37A" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#FFD37A" stopOpacity="0" />
              </radialGradient>
            </defs>

            {/* Warm Pastel Bedroom Wall + Dado Paneling */}
            <rect x="0" y="0" width="800" height="206" fill="url(#bedroom-wall)" className="dark:fill-[#1D1C26]" />
            <rect x="0" y="156" width="800" height="50" fill="#E8D7C8" className="dark:fill-[#16161F]" />
            <line x1="0" y1="156" x2="800" y2="156" stroke="#D8C2AE" className="dark:stroke-[#2A2938]" strokeWidth="2.5" />

            {/* Soft Fairy String Lights Draped Along Ceiling */}
            <path
              d="M28 16 Q210 42 400 20 Q590 42 772 16"
              fill="none"
              stroke="#BFA792"
              className="dark:stroke-[#4B465E]"
              strokeWidth="1.6"
            />
            {[
              [82, 24],
              [154, 31],
              [230, 32],
              [312, 27],
              [400, 20],
              [488, 27],
              [570, 32],
              [646, 31],
              [718, 24],
            ].map(([lx, ly], idx) => (
              <g key={idx}>
                <circle cx={lx} cy={ly} r="8" fill="#FFE699" opacity="0.28" className="dark:opacity-35" />
                <circle cx={lx} cy={ly} r="3" fill="#FFF4C2" stroke="#E0A94B" strokeWidth="0.9" />
              </g>
            ))}

            {/* Scenic Bedroom Window with Sheer Curtains (Left) */}
            <g transform="translate(64, 30)">
              <rect x="0" y="0" width="136" height="106" rx="8" fill="url(#bedroom-window-sky)" className="dark:fill-[#1B253A]" stroke="#B69374" strokeWidth="4" />
              {/* Crescent Moon & Stars outside */}
              <circle cx="96" cy="30" r="11" fill="#FFF7D0" />
              <circle cx="101" cy="27" r="9.5" fill="#C8D9F2" className="dark:fill-[#1B253A]" />
              <circle cx="44" cy="24" r="1.8" fill="#FFFDF6" />
              <circle cx="62" cy="40" r="1.4" fill="#FFFDF6" />
              {/* Soft outside treetops */}
              <path d="M2 104 Q32 76 68 92 T134 86 V104 Z" fill="#8BB694" opacity="0.72" className="dark:fill-[#20382C]" />
              {/* Window Mullions */}
              <line x1="68" y1="0" x2="68" y2="106" stroke="#B69374" strokeWidth="3" />
              <line x1="0" y1="54" x2="136" y2="54" stroke="#B69374" strokeWidth="3" />
              {/* Window Sill */}
              <rect x="-8" y="104" width="152" height="8" rx="3" fill="#C9A584" stroke="#8C6B4E" strokeWidth="1.5" />
              {/* Sheer Soft Curtains */}
              <path d="M-8 -4 H24 Q14 54 22 108 H-8 Z" fill="#FFF7EE" opacity="0.82" className="dark:fill-[#2D2A3A]" />
              <path d="M144 -4 H112 Q122 54 114 108 H144 Z" fill="#FFF7EE" opacity="0.82" className="dark:fill-[#2D2A3A]" />
              {/* Curtain Rod */}
              <line x1="-14" y1="-4" x2="150" y2="-4" stroke="#8C6B4E" strokeWidth="3.5" strokeLinecap="round" />
            </g>

            {/* Framed Moonlit Cat Art Above Headboard */}
            <g transform="translate(362, 36)">
              <rect x="0" y="0" width="76" height="48" rx="6" fill="#FFFDF9" className="dark:fill-[#242330]" stroke="#A88464" strokeWidth="3" />
              <rect x="6" y="6" width="64" height="36" rx="3" fill="#E8F0F8" className="dark:fill-[#1B2636]" />
              <circle cx="52" cy="18" r="7" fill="#FBE193" />
              <path d="M18 42 Q32 24 44 42" fill="#6F8F7D" />
              <circle cx="28" cy="30" r="5" fill="#6F8F7D" />
            </g>

            {/* Floating Wooden Wall Shelf with Books & Trailing Plant (Upper Right) */}
            <g transform="translate(612, 56)">
              <rect x="0" y="34" width="132" height="9" rx="4" fill="#B98A62" stroke="#755033" strokeWidth="1.8" />
              {/* Little Books */}
              <rect x="12" y="10" width="11" height="24" rx="2" fill="#D98B8B" stroke="#7A4545" strokeWidth="1.2" />
              <rect x="24" y="14" width="10" height="20" rx="2" fill="#6D9D84" stroke="#365A48" strokeWidth="1.2" />
              <rect x="35" y="12" width="11" height="22" rx="2" fill="#E9BE6B" stroke="#8C6725" strokeWidth="1.2" />
              {/* Potted Trailing Ivy */}
              <polygon points="88,18 112,18 108,34 92,34" fill="#D5865E" stroke="#784732" strokeWidth="1.5" />
              <circle cx="95" cy="14" r="7" fill="#599B72" />
              <circle cx="105" cy="13" r="7" fill="#3B7A57" />
              <path d="M110 20 Q124 34 118 54 Q114 66 122 76" fill="none" stroke="#4D8F66" strokeWidth="2.4" strokeLinecap="round" />
              <circle cx="119" cy="40" r="3.5" fill="#6BB384" />
              <circle cx="117" cy="56" r="3.5" fill="#4D8F66" />
              <circle cx="122" cy="70" r="3" fill="#6BB384" />
            </g>

            {/* Warm Honey Hardwood Bedroom Floor */}
            <rect x="0" y="206" width="800" height="114" fill="#E3C7A6" className="dark:fill-[#241D18]" />
            <g stroke="#CFAF8B" className="dark:stroke-[#30261F]" strokeWidth="1.4">
              <line x1="0" y1="234" x2="800" y2="234" />
              <line x1="0" y1="264" x2="800" y2="264" />
              <line x1="0" y1="294" x2="800" y2="294" />
            </g>

            {/* Plush Round Woven Bedroom Rug */}
            <ellipse
              cx="415"
              cy="272"
              rx="185"
              ry="34"
              fill="#F8EDE4"
              className="dark:fill-[#2B2736]"
              stroke="#D2B29C"
              strokeWidth="3"
              strokeDasharray="7 4"
            />
            <ellipse
              cx="415"
              cy="272"
              rx="145"
              ry="24"
              fill="none"
              stroke="#E2C7B5"
              className="dark:stroke-[#3A3548]"
              strokeWidth="1.8"
            />

            {/* Cozy Wooden-Frame Queen Bed with Fluffy Pillows & Layered Pastel Quilt (Center) */}
            <g transform="translate(244, 114)">
              {/* Headboard */}
              <rect x="16" y="0" width="276" height="62" rx="14" fill="#B5845C" className="dark:fill-[#5E422C]" stroke="#6E4B2E" strokeWidth="2.5" />
              <rect x="28" y="10" width="252" height="42" rx="9" fill="#C6956C" className="dark:fill-[#6E4F36]" />
              {/* Fluffy Pillows */}
              <rect x="34" y="26" width="110" height="36" rx="14" fill="#FFFDF8" className="dark:fill-[#393647]" stroke="#D8C9BC" strokeWidth="2" />
              <rect x="164" y="26" width="110" height="36" rx="14" fill="#FFFDF8" className="dark:fill-[#393647]" stroke="#D8C9BC" strokeWidth="2" />
              {/* Small Accent Throw Pillow */}
              <rect x="128" y="34" width="52" height="28" rx="10" fill="#F2B8B5" className="dark:fill-[#6E414A]" stroke="#C2817D" strokeWidth="1.8" />
              {/* Mattress & Soft Cream Top Sheet */}
              <rect x="8" y="54" width="292" height="58" rx="12" fill="#FFF9F0" className="dark:fill-[#2D2B38]" stroke="#C9B7A6" strokeWidth="2" />
              {/* Cozy Sage-Pastel Layered Quilt */}
              <path
                d="M8 70 Q154 62 300 70 V116 Q154 122 8 116 Z"
                fill="#A8CBB7"
                className="dark:fill-[#2E4F3E]"
                stroke="#6E957F"
                strokeWidth="2.2"
              />
              {/* Folded Knit Throw Blanket at Foot of Bed */}
              <rect x="12" y="96" width="284" height="22" rx="8" fill="#EBBF94" className="dark:fill-[#704E31]" stroke="#B5835A" strokeWidth="1.8" />
              {/* Wooden Bed Base & Legs */}
              <rect x="4" y="112" width="300" height="14" rx="5" fill="#A6754E" stroke="#6E4B2E" strokeWidth="2" />
              <rect x="18" y="126" width="12" height="14" rx="3" fill="#7D5435" />
              <rect x="278" y="126" width="12" height="14" rx="3" fill="#7D5435" />
            </g>

            {/* Bedside Wooden Nightstand + Warm Glowing Lamp (Right of Bed) */}
            <g transform="translate(566, 114)">
              {/* Warm Ambient Lamp Halo */}
              <circle cx="34" cy="24" r="54" fill="url(#bedside-lamp-glow)" />
              {/* Nightstand */}
              <rect x="6" y="64" width="58" height="62" rx="7" fill="#B98860" className="dark:fill-[#5A3F2B]" stroke="#6E4B2E" strokeWidth="2.2" />
              <rect x="12" y="72" width="46" height="20" rx="4" fill="#CA9A72" className="dark:fill-[#6B4C35]" stroke="#7D5638" strokeWidth="1.4" />
              <circle cx="35" cy="82" r="2.8" fill="#FFF4DC" />
              <rect x="12" y="98" width="46" height="20" rx="4" fill="#CA9A72" className="dark:fill-[#6B4C35]" stroke="#7D5638" strokeWidth="1.4" />
              <circle cx="35" cy="108" r="2.8" fill="#FFF4DC" />
              <rect x="12" y="126" width="7" height="10" rx="2" fill="#7D5435" />
              <rect x="51" y="126" width="7" height="10" rx="2" fill="#7D5435" />
              {/* Glowing Table Lamp */}
              <ellipse cx="34" cy="61" rx="11" ry="4" fill="#7D5A3B" />
              <rect x="31" y="40" width="6" height="21" fill="#8C6643" />
              <polygon points="18,40 50,40 43,14 25,14" fill="#FCE09B" stroke="#B58344" strokeWidth="2" />
            </g>

            {/* Cozy Floor Pouf Cushion (Far Right Foreground) */}
            <g transform="translate(662, 224)">
              <ellipse cx="42" cy="24" rx="42" ry="18" fill="#E8B9B2" className="dark:fill-[#5E3B42]" stroke="#B57B74" strokeWidth="2" />
              <ellipse cx="42" cy="20" rx="28" ry="10" fill="#F5D3CE" className="dark:fill-[#734A52]" />
            </g>

            {/* === UNLOCKABLE MILESTONE SHOP DECOR IN COZY BEDROOM === */}
            {hasItem('warm_lamp') && (
              <g transform="translate(182, 84)">
                <circle cx="20" cy="22" r="42" fill="#FFE08A" opacity="0.28" className="dark:opacity-20" />
                <line x1="20" y1="34" x2="20" y2="132" stroke="#7D5A3B" strokeWidth="3.5" />
                <ellipse cx="20" cy="134" rx="16" ry="4.5" fill="#7D5A3B" />
                <polygon points="5,34 35,34 29,8 11,8" fill="#F7D488" stroke="#8C6239" strokeWidth="1.8" />
              </g>
            )}
            {hasItem('cat_tree') && (
              <g transform="translate(668, 86)">
                <rect x="8" y="126" width="76" height="10" rx="4" fill="#A67C52" stroke="#5E4028" strokeWidth="1.8" />
                <rect x="22" y="78" width="11" height="50" fill="#DFC394" stroke="#5E4028" strokeWidth="1.6" />
                <rect x="58" y="40" width="11" height="88" fill="#DFC394" stroke="#5E4028" strokeWidth="1.6" />
                <rect x="12" y="68" width="40" height="30" rx="6" fill="#C99A70" stroke="#5E4028" strokeWidth="1.8" />
                <circle cx="32" cy="84" r="9" fill="#5E4028" />
                <rect x="40" y="34" width="48" height="10" rx="5" fill="#E9C79B" stroke="#5E4028" strokeWidth="1.8" />
              </g>
            )}
            {hasItem('catnip_pot') && (
              <g transform="translate(128, 100)">
                <path d="M10 26 Q2 10 14 4 Q22 14 16 26" fill="#5FA380" />
                <path d="M16 26 Q16 6 28 8 Q32 18 22 26" fill="#2F6B4F" />
                <polygon points="6,26 30,26 26,40 10,40" fill="#D5865E" stroke="#6E4735" strokeWidth="1.8" />
              </g>
            )}
            {hasItem('water_fountain') && (
              <g transform="translate(198, 210)">
                <ellipse cx="22" cy="22" rx="22" ry="8" fill="#82BCE0" stroke="#35699E" strokeWidth="1.8" />
                <rect x="3" y="11" width="38" height="11" rx="5" fill="#EBF6FC" stroke="#35699E" strokeWidth="1.8" />
                <path d="M22 11 Q22 0 16 4 M22 11 Q22 0 28 4" stroke="#5AA7DA" strokeWidth="2" fill="none" />
              </g>
            )}
            {hasItem('plush_bed') && (
              <g transform="translate(334, 240)">
                <ellipse cx="40" cy="22" rx="40" ry="16" fill="#F8E7CE" stroke="#C59D73" strokeWidth="2" />
                <ellipse cx="40" cy="20" rx="26" ry="10" fill="#FFF7EB" stroke="#DFC09C" strokeWidth="1.5" />
              </g>
            )}
            {hasItem('cat_tunnel') && (
              <g transform="translate(674, 262)">
                <rect x="12" y="6" width="76" height="32" rx="16" fill="#E998A9" stroke="#8C4859" strokeWidth="1.8" />
                <ellipse cx="16" cy="22" rx="10" ry="16" fill="#63323F" stroke="#8C4859" strokeWidth="1.8" />
                <ellipse cx="84" cy="22" rx="10" ry="16" fill="#F4B6C2" stroke="#8C4859" strokeWidth="1.8" />
              </g>
            )}
            {hasItem('cardboard_fort') && (
              <g transform="translate(74, 216)">
                <rect x="0" y="14" width="60" height="38" rx="4" fill="#D4A673" stroke="#7A5632" strokeWidth="1.8" />
                <polygon points="0,14 12,2 48,2 60,14" fill="#C49460" stroke="#7A5632" strokeWidth="1.8" />
                <path d="M18 52 V34 Q30 22 42 34 V52 Z" fill="#5A3E24" />
              </g>
            )}
            {hasItem('ball_track') && (
              <g transform="translate(646, 256)">
                <ellipse cx="24" cy="26" rx="24" ry="8" fill="#64A586" stroke="#2F6B4F" strokeWidth="1.6" />
                <ellipse cx="24" cy="18" rx="18" ry="6" fill="#7AC49D" stroke="#2F6B4F" strokeWidth="1.6" />
                <circle cx="14" cy="25" r="3.5" fill="#F4A656" />
                <circle cx="33" cy="17" r="3.2" fill="#E66983" />
              </g>
            )}
            {hasItem('donut_bed') && (
              <g transform="translate(232, 256)">
                <ellipse cx="28" cy="18" rx="28" ry="12" fill="#F3C5A2" stroke="#A66B44" strokeWidth="1.8" />
                <ellipse cx="28" cy="16" rx="15" ry="6" fill="#FFF3E6" stroke="#C6895E" strokeWidth="1.4" />
              </g>
            )}
            {hasItem('ceramic_bowl') && (
              <g transform="translate(22, 274)">
                <ellipse cx="14" cy="12" rx="12" ry="5" fill="#73A8C8" stroke="#366582" strokeWidth="1.6" />
                <ellipse cx="14" cy="10" rx="9" ry="3.2" fill="#C97E4B" />
                <ellipse cx="40" cy="12" rx="12" ry="5" fill="#89C2B3" stroke="#2F6B5D" strokeWidth="1.6" />
                <ellipse cx="40" cy="10" rx="9" ry="3.2" fill="#BCE3F7" />
              </g>
            )}
            {hasItem('air_plant') && (
              <g transform="translate(20, 146)">
                <polygon points="8,36 32,36 28,54 12,54" fill="#EFE4D2" stroke="#8C735B" strokeWidth="1.6" />
                <path d="M16 36 C10 18 14 8 18 22 C20 6 24 8 23 26 C28 12 33 18 25 36 Z" fill="#4E9465" stroke="#28593B" strokeWidth="1.4" />
              </g>
            )}
            {hasItem('soft_rug') && (
              <g transform="translate(362, 276)">
                <rect x="0" y="0" width="106" height="24" rx="12" fill="#F8DFC8" opacity="0.92" stroke="#C7926A" strokeWidth="1.8" strokeDasharray="6 4" />
              </g>
            )}
            {hasItem('photo_frame') && (
              <g transform="translate(254, 42)">
                <rect x="0" y="0" width="50" height="38" rx="5" fill="#FFFDF8" className="dark:fill-[#242330]" stroke="#9C734B" strokeWidth="2.8" />
                <circle cx="19" cy="20" r="6" fill="#E89A9D" opacity="0.7" />
                <circle cx="31" cy="20" r="6" fill="#F4A656" opacity="0.7" />
              </g>
            )}
            {hasItem('scratch_post') && (
              <g transform="translate(626, 154)">
                <rect x="4" y="54" width="38" height="8" rx="3" fill="#A67C52" stroke="#5E4028" strokeWidth="1.6" />
                <rect x="18" y="12" width="10" height="44" fill="#DFC394" stroke="#5E4028" strokeWidth="1.6" />
                <ellipse cx="23" cy="12" rx="12" ry="4" fill="#E9C79B" stroke="#5E4028" strokeWidth="1.6" />
              </g>
            )}
            {hasItem('bookshelf') && (
              <g transform="translate(10, 120)">
                <rect x="0" y="0" width="44" height="86" rx="5" fill="#B5835A" stroke="#6E472B" strokeWidth="1.8" />
                <line x1="2" y1="28" x2="42" y2="28" stroke="#6E472B" strokeWidth="1.8" />
                <line x1="2" y1="56" x2="42" y2="56" stroke="#6E472B" strokeWidth="1.8" />
                <rect x="6" y="8" width="8" height="19" fill="#D97757" />
                <rect x="16" y="11" width="7" height="16" fill="#5D9B7E" />
                <rect x="26" y="7" width="8" height="20" fill="#E8B95B" />
              </g>
            )}
            {hasItem('window_hammock') && (
              <g transform="translate(92, 102)">
                <line x1="8" y1="0" x2="4" y2="26" stroke="#8C6239" strokeWidth="1.8" />
                <line x1="74" y1="0" x2="78" y2="26" stroke="#8C6239" strokeWidth="1.8" />
                <path d="M4 26 Q41 42 78 26 L71 17 Q41 28 11 17 Z" fill="#F2DEC4" stroke="#9B7550" strokeWidth="1.8" />
              </g>
            )}
            {hasItem('teepee_tent') && (
              <g transform="translate(566, 206)">
                <polygon points="38,0 6,66 70,66" fill="#F7EBD7" stroke="#A67C52" strokeWidth="2" />
                <polygon points="38,26 24,66 52,66" fill="#634832" />
              </g>
            )}
            {hasItem('garden_swing') && (
              <g transform="translate(492, 128)">
                <line x1="8" y1="0" x2="0" y2="62" stroke="#7A5233" strokeWidth="2.5" />
                <line x1="64" y1="0" x2="72" y2="62" stroke="#7A5233" strokeWidth="2.5" />
                <line x1="4" y1="2" x2="68" y2="2" stroke="#7A5233" strokeWidth="3" />
                <line x1="18" y1="4" x2="18" y2="40" stroke="#B6936B" strokeWidth="1.5" />
                <line x1="54" y1="4" x2="54" y2="40" stroke="#B6936B" strokeWidth="1.5" />
                <rect x="12" y="38" width="48" height="9" rx="4" fill="#D59A66" stroke="#7A4E2A" strokeWidth="1.6" />
              </g>
            )}
          </svg>
        ) : (
          /* === SCENE 1: COZY LIVING ROOM SCENE (DEFAULT, ALWAYS UNLOCKED) === */
          <svg
            viewBox="0 0 800 320"
            preserveAspectRatio="xMidYMid slice"
            className="absolute inset-0 w-full h-full pointer-events-none z-0"
            aria-hidden="true"
          >
            <rect x="0" y="0" width="800" height="205" fill="#F8EFE0" className="dark:fill-[#1A2620]" />
            <rect x="0" y="155" width="800" height="50" fill="#EFE4CE" className="dark:fill-[#15201B]" />
            <line x1="0" y1="155" x2="800" y2="155" stroke="#DFD1B5" className="dark:stroke-[#26362E]" strokeWidth="2" />

            {/* Sunlit Window */}
            <g transform="translate(275, 22)">
              <rect x="0" y="0" width="150" height="106" rx="8" fill="#D8ECFA" className="dark:fill-[#223440]" stroke="#B69977" strokeWidth="4" />
              <circle cx="42" cy="36" r="14" fill="#FFFFFF" opacity="0.7" className="dark:opacity-15" />
              <circle cx="56" cy="38" r="11" fill="#FFFFFF" opacity="0.7" className="dark:opacity-15" />
              <line x1="75" y1="0" x2="75" y2="106" stroke="#B69977" strokeWidth="3.5" />
              <line x1="0" y1="53" x2="150" y2="53" stroke="#B69977" strokeWidth="3.5" />
              <path d="M-6 -2 H24 Q14 55 22 108 H-6 Z" fill="#E8D2B5" opacity="0.75" className="dark:fill-[#2A3A32]" />
              <path d="M156 -2 H126 Q136 55 128 108 H156 Z" fill="#E8D2B5" opacity="0.75" className="dark:fill-[#2A3A32]" />
            </g>

            {/* Warm Diagonal Sunlight Beam */}
            <polygon
              points="275,128 425,128 525,320 220,320"
              fill="#FFF7D6"
              opacity="0.34"
              className="dark:opacity-[0.06]"
            />

            {/* Potted Indoor Plant */}
            <g transform="translate(650, 92)">
              <path d="M12 68 Q-8 42 8 28 Q26 42 20 68" fill="#498863" />
              <path d="M22 68 Q18 32 36 24 Q46 44 30 68" fill="#2F6B4F" />
              <path d="M28 68 Q48 40 56 54 Q46 72 28 68" fill="#5FA380" />
              <polygon points="8,68 42,68 37,104 13,104" fill="#C97C5D" stroke="#6E4735" strokeWidth="2" />
              <rect x="5" y="64" width="40" height="7" rx="3" fill="#D88E70" stroke="#6E4735" strokeWidth="1.8" />
            </g>

            {/* Framed Cat Art on Wall */}
            <g transform="translate(510, 38)">
              <rect x="0" y="0" width="56" height="44" rx="5" fill="#FFFDF8" className="dark:fill-[#223029]" stroke="#A88968" strokeWidth="3" />
              <circle cx="28" cy="24" r="10" fill="#F4A656" opacity="0.55" />
              <path d="M21 18 L19 10 L25 14 M35 18 L37 10 L31 14" stroke="#6E5746" strokeWidth="1.8" fill="none" />
            </g>

            {/* Wooden Floorboards */}
            <rect x="0" y="205" width="800" height="115" fill="#E6CFAF" className="dark:fill-[#231E18]" />
            <g stroke="#D3B894" className="dark:stroke-[#2F2820]" strokeWidth="1.5">
              <line x1="0" y1="232" x2="800" y2="232" />
              <line x1="0" y1="262" x2="800" y2="262" />
              <line x1="0" y1="292" x2="800" y2="292" />
            </g>

            {/* Cozy Woven Rug */}
            <ellipse
              cx="470"
              cy="258"
              rx="165"
              ry="38"
              fill="#F4E9D7"
              className="dark:fill-[#2B3730]"
              stroke="#C7A987"
              strokeWidth="3"
              strokeDasharray="8 4"
            />

            {/* Cozy Sofa */}
            <g transform="translate(210, 126)">
              <rect x="8" y="0" width="184" height="58" rx="16" fill="#6F8F7D" className="dark:fill-[#2D4739]" stroke="#3C5447" strokeWidth="2.5" />
              <rect x="14" y="42" width="84" height="28" rx="8" fill="#82A491" className="dark:fill-[#385746]" stroke="#3C5447" strokeWidth="2" />
              <rect x="102" y="42" width="84" height="28" rx="8" fill="#82A491" className="dark:fill-[#385746]" stroke="#3C5447" strokeWidth="2" />
              <rect x="0" y="28" width="22" height="52" rx="9" fill="#5D7D6B" className="dark:fill-[#263C30]" stroke="#3C5447" strokeWidth="2.5" />
              <rect x="178" y="28" width="22" height="52" rx="9" fill="#5D7D6B" className="dark:fill-[#263C30]" stroke="#3C5447" strokeWidth="2.5" />
              <rect x="16" y="78" width="8" height="12" rx="2" fill="#7D583B" />
              <rect x="176" y="78" width="8" height="12" rx="2" fill="#7D583B" />
              <rect x="140" y="16" width="32" height="28" rx="8" transform="rotate(-8 140 16)" fill="#EAB676" stroke="#7D583B" strokeWidth="1.8" />
            </g>

            {/* Sisal Scratching Post */}
            <g transform="translate(46, 128)">
              <rect x="4" y="88" width="76" height="14" rx="5" fill="#9E734E" stroke="#5E4028" strokeWidth="2" />
              <rect x="33" y="22" width="18" height="68" fill="#DFC394" stroke="#5E4028" strokeWidth="2" />
              <g stroke="#B8965E" strokeWidth="1.6">
                <line x1="34" y1="32" x2="50" y2="34" />
                <line x1="34" y1="42" x2="50" y2="44" />
                <line x1="34" y1="52" x2="50" y2="54" />
                <line x1="34" y1="62" x2="50" y2="64" />
                <line x1="34" y1="72" x2="50" y2="74" />
              </g>
              <rect x="18" y="12" width="48" height="13" rx="6" fill="#C48F65" stroke="#5E4028" strokeWidth="2" />
              <line x1="60" y1="25" x2="64" y2="42" stroke="#5E4028" strokeWidth="1.5" />
              <circle cx="64" cy="45" r="4.5" fill="#E66983" stroke="#5E4028" strokeWidth="1.4" />
            </g>

            {/* Toy Corner */}
            <g transform="translate(650, 210)">
              <path d="M55 48 Q75 18 96 10" stroke="#7D583B" strokeWidth="2.5" fill="none" />
              <path d="M96 10 Q108 4 114 14 Q102 18 96 10" fill="#DF7C9A" />
              <circle cx="18" cy="54" r="10" fill="#5D9BD1" stroke="#332924" strokeWidth="1.8" />
              <path d="M12 50 Q18 55 24 50 M13 57 Q19 52 24 58" stroke="#FFFDF8" strokeWidth="1.4" fill="none" />
            </g>

            {/* === UNLOCKABLE MILESTONE SHOP DECOR === */}
            {hasItem('warm_lamp') && (
              <g transform="translate(155, 72)">
                <circle cx="20" cy="24" r="46" fill="#FFE08A" opacity="0.28" className="dark:opacity-20" />
                <line x1="20" y1="36" x2="20" y2="140" stroke="#7D5A3B" strokeWidth="4" />
                <ellipse cx="20" cy="142" rx="18" ry="5" fill="#7D5A3B" />
                <polygon points="4,36 36,36 30,8 10,8" fill="#F7D488" stroke="#8C6239" strokeWidth="2" />
              </g>
            )}
            {hasItem('cat_tree') && (
              <g transform="translate(566, 62)">
                <rect x="8" y="138" width="84" height="12" rx="5" fill="#A67C52" stroke="#5E4028" strokeWidth="2" />
                <rect x="24" y="84" width="12" height="56" fill="#DFC394" stroke="#5E4028" strokeWidth="1.8" />
                <rect x="64" y="42" width="12" height="98" fill="#DFC394" stroke="#5E4028" strokeWidth="1.8" />
                <rect x="12" y="74" width="44" height="32" rx="6" fill="#C99A70" stroke="#5E4028" strokeWidth="2" />
                <circle cx="34" cy="92" r="10" fill="#5E4028" />
                <rect x="44" y="34" width="52" height="12" rx="6" fill="#E9C79B" stroke="#5E4028" strokeWidth="2" />
                <path d="M48 46 Q70 60 92 46" fill="#F6E5CC" stroke="#5E4028" strokeWidth="1.6" />
              </g>
            )}
            {hasItem('catnip_pot') && (
              <g transform="translate(394, 92)">
                <path d="M10 28 Q2 10 14 4 Q22 14 16 28" fill="#5FA380" />
                <path d="M16 28 Q16 6 28 8 Q32 18 22 28" fill="#2F6B4F" />
                <path d="M22 28 Q34 12 38 22 Q32 30 22 28" fill="#7AC49D" />
                <polygon points="6,28 32,28 28,44 10,44" fill="#D5865E" stroke="#6E4735" strokeWidth="1.8" />
              </g>
            )}
            {hasItem('water_fountain') && (
              <g transform="translate(722, 212)">
                <ellipse cx="22" cy="24" rx="22" ry="9" fill="#82BCE0" stroke="#35699E" strokeWidth="2" />
                <rect x="2" y="12" width="40" height="12" rx="6" fill="#EBF6FC" stroke="#35699E" strokeWidth="2" />
                <path d="M22 12 Q22 0 16 4 M22 12 Q22 0 28 4" stroke="#5AA7DA" strokeWidth="2.2" fill="none" strokeLinecap="round" />
              </g>
            )}
            {hasItem('plush_bed') && (
              <g transform="translate(580, 224)">
                <ellipse cx="42" cy="24" rx="42" ry="18" fill="#F8E7CE" stroke="#C59D73" strokeWidth="2.2" />
                <ellipse cx="42" cy="22" rx="28" ry="11" fill="#FFF7EB" stroke="#DFC09C" strokeWidth="1.6" />
              </g>
            )}
            {hasItem('cat_tunnel') && (
              <g transform="translate(672, 256)">
                <rect x="14" y="6" width="84" height="36" rx="18" fill="#E998A9" stroke="#8C4859" strokeWidth="2" />
                <ellipse cx="18" cy="24" rx="11" ry="18" fill="#63323F" stroke="#8C4859" strokeWidth="2" />
                <ellipse cx="94" cy="24" rx="11" ry="18" fill="#F4B6C2" stroke="#8C4859" strokeWidth="2" />
                <circle cx="54" cy="14" r="5" fill="#F6D07C" />
              </g>
            )}
            {hasItem('cardboard_fort') && (
              <g transform="translate(26, 212)">
                <rect x="0" y="14" width="66" height="42" rx="4" fill="#D4A673" stroke="#7A5632" strokeWidth="2" />
                <polygon points="0,14 14,2 52,2 66,14" fill="#C49460" stroke="#7A5632" strokeWidth="2" />
                <path d="M20 56 V36 Q33 24 46 36 V56 Z" fill="#5A3E24" />
              </g>
            )}
            {hasItem('ball_track') && (
              <g transform="translate(106, 260)">
                <ellipse cx="26" cy="28" rx="26" ry="9" fill="#64A586" stroke="#2F6B4F" strokeWidth="1.8" />
                <ellipse cx="26" cy="19" rx="20" ry="7" fill="#7AC49D" stroke="#2F6B4F" strokeWidth="1.8" />
                <ellipse cx="26" cy="11" rx="14" ry="5" fill="#A5DFBE" stroke="#2F6B4F" strokeWidth="1.8" />
                <circle cx="14" cy="27" r="4" fill="#F4A656" />
                <circle cx="36" cy="18" r="3.6" fill="#E66983" />
                <circle cx="24" cy="10" r="3.2" fill="#F6D07C" />
              </g>
            )}
            {hasItem('soft_rug') && (
              <g transform="translate(290, 266)">
                <rect x="0" y="0" width="124" height="28" rx="14" fill="#F8DFC8" opacity="0.92" stroke="#C7926A" strokeWidth="2" strokeDasharray="6 4" />
              </g>
            )}
            {hasItem('donut_bed') && (
              <g transform="translate(104, 230)">
                <ellipse cx="32" cy="20" rx="32" ry="14" fill="#F3C5A2" stroke="#A66B44" strokeWidth="2" />
                <ellipse cx="32" cy="18" rx="18" ry="7.5" fill="#FFF3E6" stroke="#C6895E" strokeWidth="1.5" />
              </g>
            )}
            {hasItem('ceramic_bowl') && (
              <g transform="translate(22, 272)">
                <ellipse cx="15" cy="13" rx="13" ry="5.5" fill="#73A8C8" stroke="#366582" strokeWidth="1.8" />
                <ellipse cx="15" cy="11" rx="9.5" ry="3.4" fill="#C97E4B" />
                <ellipse cx="44" cy="13" rx="13" ry="5.5" fill="#89C2B3" stroke="#2F6B5D" strokeWidth="1.8" />
                <ellipse cx="44" cy="11" rx="9.5" ry="3.4" fill="#BCE3F7" />
              </g>
            )}
            {hasItem('air_plant') && (
              <g transform="translate(106, 134)">
                <polygon points="8,42 36,42 31,64 13,64" fill="#EFE4D2" stroke="#8C735B" strokeWidth="1.8" />
                <path d="M18 42 C10 20 15 8 20 26 C22 6 27 8 26 28 C32 12 37 20 27 42 Z" fill="#4E9465" stroke="#28593B" strokeWidth="1.5" />
              </g>
            )}
            {hasItem('photo_frame') && (
              <g transform="translate(186, 36)">
                <rect x="0" y="0" width="54" height="42" rx="5" fill="#FFFDF8" className="dark:fill-[#223029]" stroke="#9C734B" strokeWidth="3" />
                <circle cx="20" cy="22" r="7" fill="#E89A9D" opacity="0.7" />
                <circle cx="34" cy="22" r="7" fill="#F4A656" opacity="0.7" />
                <path d="M24 30 Q27 33 30 30" stroke="#7A5233" strokeWidth="1.6" fill="none" />
              </g>
            )}
            {hasItem('scratch_post') && (
              <g transform="translate(498, 134)">
                <rect x="4" y="64" width="44" height="10" rx="4" fill="#A67C52" stroke="#5E4028" strokeWidth="1.8" />
                <rect x="20" y="14" width="12" height="52" fill="#DFC394" stroke="#5E4028" strokeWidth="1.8" />
                <ellipse cx="26" cy="14" rx="14" ry="5" fill="#E9C79B" stroke="#5E4028" strokeWidth="1.8" />
              </g>
            )}
            {hasItem('bookshelf') && (
              <g transform="translate(12, 82)">
                <rect x="0" y="0" width="48" height="96" rx="5" fill="#B5835A" stroke="#6E472B" strokeWidth="2" />
                <line x1="2" y1="30" x2="46" y2="30" stroke="#6E472B" strokeWidth="2" />
                <line x1="2" y1="62" x2="46" y2="62" stroke="#6E472B" strokeWidth="2" />
                <rect x="6" y="10" width="9" height="19" fill="#D97757" />
                <rect x="17" y="13" width="8" height="16" fill="#5D9B7E" />
                <rect x="28" y="8" width="9" height="21" fill="#E8B95B" />
                <rect x="8" y="42" width="10" height="19" fill="#6F8F7D" />
                <rect x="22" y="45" width="9" height="16" fill="#D58FA3" />
              </g>
            )}
            {hasItem('window_hammock') && (
              <g transform="translate(306, 98)">
                <line x1="8" y1="0" x2="4" y2="28" stroke="#8C6239" strokeWidth="2" />
                <line x1="80" y1="0" x2="84" y2="28" stroke="#8C6239" strokeWidth="2" />
                <path d="M4 28 Q44 46 84 28 L76 18 Q44 30 12 18 Z" fill="#F2DEC4" stroke="#9B7550" strokeWidth="2" />
              </g>
            )}
            {hasItem('teepee_tent') && (
              <g transform="translate(674, 152)">
                <polygon points="44,0 6,76 82,76" fill="#F7EBD7" stroke="#A67C52" strokeWidth="2.2" />
                <polygon points="44,30 28,76 60,76" fill="#634832" />
                <line x1="36" y1="-8" x2="52" y2="10" stroke="#8C6239" strokeWidth="2.4" />
                <line x1="52" y1="-8" x2="36" y2="10" stroke="#8C6239" strokeWidth="2.4" />
              </g>
            )}
            {hasItem('garden_swing') && (
              <g transform="translate(420, 128)">
                <line x1="8" y1="0" x2="0" y2="66" stroke="#7A5233" strokeWidth="2.8" />
                <line x1="68" y1="0" x2="76" y2="66" stroke="#7A5233" strokeWidth="2.8" />
                <line x1="4" y1="2" x2="72" y2="2" stroke="#7A5233" strokeWidth="3.2" />
                <line x1="20" y1="4" x2="20" y2="42" stroke="#B6936B" strokeWidth="1.6" />
                <line x1="56" y1="4" x2="56" y2="42" stroke="#B6936B" strokeWidth="1.6" />
                <rect x="14" y="40" width="48" height="10" rx="4" fill="#D59A66" stroke="#7A4E2A" strokeWidth="1.8" />
              </g>
            )}
          </svg>
        )}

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
          const rawBottom = isBeingDragged
            ? draggingCat.bottomPx
            : customPos
            ? customPos.bottomPx
            : pose.bottomPx;
          const posBottom = embedded
            ? Math.min(isGarden ? 140 : 118, Math.round(rawBottom * 0.78))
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
        {sparklePos && (
          <svg
            key={`${sparkleItemId}-${activeSceneKey}`}
            viewBox={isGarden ? '0 0 800 360' : '0 0 800 320'}
            preserveAspectRatio="xMidYMid slice"
            className="absolute inset-0 w-full h-full pointer-events-none z-20"
            aria-hidden="true"
          >
            <g transform={`translate(${sparklePos.x}, ${sparklePos.y})`} className="toy-sparkle-pop">
              <circle cx="0" cy="0" r="46" fill="#FFE89E" opacity="0.4" />
              <circle
                cx="0"
                cy="0"
                r="52"
                fill="none"
                stroke="#F5B82E"
                strokeWidth="2.5"
                strokeDasharray="6 6"
                opacity="0.85"
              />
              <g className="toy-sparkle-twinkle" transform="translate(-32, -26)">
                <path
                  d="M0 -15 L3.5 -3.5 L15 0 L3.5 3.5 L0 15 L-3.5 3.5 L-15 0 L-3.5 -3.5 Z"
                  fill="#FFF8D6"
                  stroke="#E59D1A"
                  strokeWidth="1.4"
                />
              </g>
              <g className="toy-sparkle-twinkle" transform="translate(34, -22)">
                <path
                  d="M0 -12 L2.8 -2.8 L12 0 L2.8 2.8 L0 12 L-2.8 2.8 L-12 0 L-2.8 -2.8 Z"
                  fill="#FFE37A"
                  stroke="#D9822B"
                  strokeWidth="1.2"
                />
              </g>
              <rect
                x="-46"
                y="-64"
                width="92"
                height="24"
                rx="12"
                fill="#2F6B4F"
                stroke="#FFF8D6"
                strokeWidth="1.8"
              />
              <text
                x="0"
                y="-48"
                textAnchor="middle"
                fontSize="11.5"
                fontWeight="700"
                fill="#FFFFFF"
              >
                {isEn ? '✨ New Toy!' : '✨ ปิ๊งๆ ของใหม่!'}
              </text>
            </g>
          </svg>
        )}

        {cats.length === 0 && (
          <div className="absolute inset-0 flex items-center justify-center text-xs text-[#5E6B63] dark:text-[#98A69D] z-10 px-4 text-center">
            {isEn
              ? 'No cats in the living room yet. Set your first goal to adopt a companion cat!'
              : 'ยังไม่มีน้องแมวในห้องนั่งเล่น ลองตั้งเป้าหมายแรกเพื่อรับน้องแมวมาอยู่ด้วยกันนะ'}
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
    </section>
  );
};
