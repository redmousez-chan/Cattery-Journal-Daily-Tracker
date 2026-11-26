import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Home,
  Move,
  RotateCcw,
  ShoppingBag,
  Shuffle,
  Trees,
} from 'lucide-react';
import {
  CAT_GARDEN_UNLOCK_THRESHOLD,
  getCatCareStatus,
  getCatPlumpness,
  getCatStageInfo,
  isCatChubby,
} from '../data/dimensions';
import { getLogicalTodayKey } from '../utils/logicalDate';
import type { AppLanguage, CompanionCat } from '../types/journal';
import { CatSvg, type CatAnimState } from './CatSvg';

interface CatLivingRoomProps {
  cats: CompanionCat[];
  selectedCatId: string;
  onSelectCat: (catId: string) => void;
  onMoveCatPosition?: (
    catId: string,
    scene: 'room' | 'garden',
    xPercent: number,
    bottomPx: number
  ) => void;
  onResetCatPositions?: (scene: 'room' | 'garden') => void;
  pettedCatId?: string | null;
  eatingCatId?: string | null;
  speechBubble?: { catId: string; text: string } | null;
  placedItems?: string[];
  sparkleItemId?: string | null;
  shopCoins?: number;
  onOpenShop?: () => void;
  language?: AppLanguage;
  embedded?: boolean;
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

// Expanded spacious coordinates for the Botanical Cat Garden (unlocked when cats.length > 10)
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

// Coordinates in viewBox="0 0 800 320" for Living Room toy "ปิ๊งๆ" sparkle overlay
const ITEM_SPARKLE_COORDS_ROOM: Record<string, { x: number; y: number }> = {
  warm_lamp: { x: 175, y: 108 },
  cat_tree: { x: 612, y: 122 },
  catnip_pot: { x: 412, y: 112 },
  water_fountain: { x: 464, y: 210 },
  plush_bed: { x: 387, y: 252 },
  cat_tunnel: { x: 554, y: 244 },
  cardboard_fort: { x: 161, y: 238 },
  ball_track: { x: 288, y: 266 },
};

// Coordinates in viewBox="0 0 800 360" for Garden scene sparkle overlay
const ITEM_SPARKLE_COORDS_GARDEN: Record<string, { x: number; y: number }> = {
  warm_lamp: { x: 170, y: 155 },
  cat_tree: { x: 660, y: 165 },
  catnip_pot: { x: 335, y: 195 },
  water_fountain: { x: 560, y: 255 },
  plush_bed: { x: 255, y: 285 },
  cat_tunnel: { x: 455, y: 278 },
  cardboard_fort: { x: 120, y: 265 },
  ball_track: { x: 685, y: 295 },
};

export const CatLivingRoom: React.FC<CatLivingRoomProps> = ({
  cats,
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
}) => {
  const isEn = language === 'en';
  const todayKey = getLogicalTodayKey();

  const gardenSplitActive = cats.length > CAT_GARDEN_UNLOCK_THRESHOLD;
  const [scene, setScene] = useState<'room' | 'garden'>('room');

  // Random zone assignment when Garden is unlocked (>10 cats): cats roam freely between Living Room and Garden
  const [catZones, setCatZones] = useState<Record<string, 'room' | 'garden'>>({});
  const prevSelectedCatIdRef = useRef<string>(selectedCatId);
  // Spontaneous lively bursts (jump, scratch ear, scratch claws, groom, play) so the room always feels alive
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

  const randomizeZones = (list: CompanionCat[]): Record<string, 'room' | 'garden'> => {
    const ids = list.map((c) => c.id);
    // Fisher-Yates shuffle so both scenes naturally have a lively random mix of cats
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = ids[i];
      ids[i] = ids[j];
      ids[j] = tmp;
    }
    const splitPoint = Math.max(
      2,
      Math.min(ids.length - 2, Math.round(ids.length * (0.42 + Math.random() * 0.16)))
    );
    const map: Record<string, 'room' | 'garden'> = {};
    ids.forEach((id, idx) => {
      map[id] = idx < splitPoint ? 'room' : 'garden';
    });
    return map;
  };

  useEffect(() => {
    if (!gardenSplitActive) {
      return;
    }
    setCatZones((prev) => {
      const currentIds = cats.map((c) => c.id);
      const hasExisting = currentIds.some((id) => prev[id]);
      if (!hasExisting) {
        return randomizeZones(cats);
      }
      const next: Record<string, 'room' | 'garden'> = {};
      let roomCount = 0;
      let gardenCount = 0;
      for (const id of currentIds) {
        if (prev[id]) {
          next[id] = prev[id];
        } else {
          next[id] = Math.random() < 0.5 ? 'room' : 'garden';
        }
        if (next[id] === 'room') roomCount += 1;
        else gardenCount += 1;
      }
      // Ensure neither scene ends up empty if user has >10 cats
      if (roomCount === 0 || gardenCount === 0) {
        return randomizeZones(cats);
      }
      return next;
    });
  }, [gardenSplitActive, cats]);

  // If user switches active cat via the swipeable detail card below while garden split is active,
  // gently show the scene where that cat is currently hanging out.
  useEffect(() => {
    if (prevSelectedCatIdRef.current !== selectedCatId) {
      prevSelectedCatIdRef.current = selectedCatId;
      if (gardenSplitActive && selectedCatId && catZones[selectedCatId]) {
        setScene(catZones[selectedCatId]);
      }
    }
  }, [selectedCatId, gardenSplitActive, catZones]);

  // Horizontal swipe gesture state on the scene canvas (Living Room <-> Garden)
  const swipeStartRef = useRef<{ x: number; y: number; pointerId: number } | null>(null);

  const handleSceneSwipeDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    swipeStartRef.current = { x: e.clientX, y: e.clientY, pointerId: e.pointerId };
  };

  const handleSceneSwipeUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = swipeStartRef.current;
    swipeStartRef.current = null;
    if (!start || start.pointerId !== e.pointerId) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      setScene((prev) => (prev === 'room' ? 'garden' : 'room'));
    }
  };

  // Pointer Drag-to-Move state for repositioning cats freely in the room/garden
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
  const isGarden = scene === 'garden';
  const activeSceneKey: 'room' | 'garden' = isGarden ? 'garden' : 'room';

  const visibleSceneCats = useMemo(() => {
    if (!gardenSplitActive) return cats;
    return cats.filter((c) => (catZones[c.id] || 'room') === activeSceneKey);
  }, [cats, gardenSplitActive, catZones, activeSceneKey]);

  const roomCatCount = useMemo(
    () => (gardenSplitActive ? cats.filter((c) => (catZones[c.id] || 'room') === 'room').length : cats.length),
    [cats, gardenSplitActive, catZones]
  );
  const gardenCatCount = useMemo(
    () => (gardenSplitActive ? cats.filter((c) => catZones[c.id] === 'garden').length : cats.length),
    [cats, gardenSplitActive, catZones]
  );

  const unlockedPresentCats = visibleSceneCats.filter((c) => c.unlocked && !c.isRunaway);
  const runawayCats = visibleSceneCats.filter((c) => c.unlocked && c.isRunaway);
  const lockedCats = visibleSceneCats.filter((c) => !c.unlocked);

  const hasCustomPositions = visibleSceneCats.some((c) =>
    activeSceneKey === 'garden' ? Boolean(c.gardenPos) : Boolean(c.roomPos)
  );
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
    onSelectCat(cat.id);
  };

  const getPoseForUnlocked = (idx: number): LivingRoomPose => {
    const pool = isGarden ? GARDEN_POSES : LIVING_ROOM_POSES;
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
    ? (isGarden ? ITEM_SPARKLE_COORDS_GARDEN : ITEM_SPARKLE_COORDS_ROOM)[sparkleItemId]
    : null;

  const sceneHeader = !embedded ? (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base sm:text-lg font-semibold">
              {isGarden
                ? isEn
                  ? `Botanical Cat Garden (${gardenCatCount})`
                  : `สวนแมวเรือนกระจก (${gardenCatCount} ตัว)`
                : isEn
                ? `Cozy Cat Living Room (${roomCatCount})`
                : `ห้องนั่งเล่นแก๊งเหมียว (${roomCatCount} ตัว)`}
            </h2>
          </div>
          <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] flex items-center gap-1.5 flex-wrap mt-0.5">
            <Move className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
            <span>
              {isEn
                ? 'Tap a cat to chat & view care card · Drag to move · Swipe to switch scenes.'
                : 'แตะน้องแมวเพื่อคุยและเลือกการ์ดด้านล่าง · ลากย้ายตำแหน่งได้ · ปัดเพื่อสลับฉาก'}
            </span>
          </p>
        </div>

        {/* Scene Switcher + Utility Controls */}
        <div className="flex flex-wrap items-center gap-1.5 self-start sm:self-auto">
          <div
            role="group"
            aria-label={isEn ? 'Switch sanctuary scene' : 'สลับฉากบ้านแมว'}
            className="inline-flex items-center p-0.5 rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/10 dark:border-white/12"
          >
            <button
              type="button"
              onClick={() => setScene('room')}
              className={`min-h-[32px] px-2.5 rounded-lg text-[11px] font-medium inline-flex items-center gap-1 transition-colors whitespace-nowrap ${
                !isGarden
                  ? 'bg-[#2F6B4F] text-white shadow-xs'
                  : 'text-[#5E6B63] dark:text-[#98A69D] hover:text-[#1A2620] dark:hover:text-white'
              }`}
            >
              <Home className="w-3 h-3" />
              <span>{isEn ? 'Room' : 'ห้องนั่งเล่น'}</span>
            </button>
            <button
              type="button"
              onClick={() => setScene('garden')}
              className={`min-h-[32px] px-2.5 rounded-lg text-[11px] font-medium inline-flex items-center gap-1 transition-colors whitespace-nowrap ${
                isGarden
                  ? 'bg-[#2F6B4F] text-white shadow-xs'
                  : 'text-[#5E6B63] dark:text-[#98A69D] hover:text-[#1A2620] dark:hover:text-white'
              }`}
            >
              <Trees className="w-3 h-3" />
              <span>{isEn ? 'Garden' : 'สวนแมว'}</span>
            </button>
          </div>

          {gardenSplitActive && (
            <button
              type="button"
              onClick={() => setCatZones(randomizeZones(cats))}
              title={isEn ? 'Let cats roam randomly between room and garden' : 'ให้น้องแมวสุ่มเดินย้ายระหว่างห้องกับสวน'}
              className="min-h-[34px] px-2.5 rounded-xl text-xs font-medium inline-flex items-center gap-1 border border-black/10 dark:border-white/12 bg-[#FAF8F4] dark:bg-white/5 text-[#2F6B4F] dark:text-[#7AC49D] hover:border-[#2F6B4F]"
            >
              <Shuffle className="w-3.5 h-3.5" />
              <span>{isEn ? 'Roam' : 'สุ่มเดินเล่น'}</span>
            </button>
          )}
          {hasCustomPositions && onResetCatPositions && (
            <button
              type="button"
              onClick={() => onResetCatPositions(activeSceneKey)}
              title={isEn ? 'Reset cat positions' : 'จัดเรียงตำแหน่งน้องแมวอัตโนมัติ'}
              className="min-h-[34px] px-2.5 rounded-xl text-xs font-medium inline-flex items-center gap-1 border border-black/10 dark:border-white/12 bg-[#FAF8F4] dark:bg-white/5 text-[#5E6B63] dark:text-[#98A69D] hover:border-[#2F6B4F]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{isEn ? 'Reset' : 'จัดตำแหน่งใหม่'}</span>
            </button>
          )}
        </div>
      </div>
  ) : null;

  const sceneCanvas = (
      <div
        ref={sceneCanvasRef}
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
            : 'bg-[#FBF4E4] dark:bg-[#18221D]'
        } touch-pan-y`}
      >
        {isGarden ? (
          /* === GRAND BOTANICAL CAT GARDEN & EXPANDED CONSERVATORY SCENE === */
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
              {/* Falling petals */}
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
              <g transform="translate(415, 258)">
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
          </svg>
        ) : (
          /* === COZY LIVING ROOM SCENE (DEFAULT) === */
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
              <g transform="translate(442, 198)">
                <ellipse cx="22" cy="24" rx="22" ry="9" fill="#82BCE0" stroke="#35699E" strokeWidth="2" />
                <rect x="2" y="12" width="40" height="12" rx="6" fill="#EBF6FC" stroke="#35699E" strokeWidth="2" />
                <path d="M22 12 Q22 0 16 4 M22 12 Q22 0 28 4" stroke="#5AA7DA" strokeWidth="2.2" fill="none" strokeLinecap="round" />
              </g>
            )}
            {hasItem('plush_bed') && (
              <g transform="translate(345, 232)">
                <ellipse cx="42" cy="24" rx="42" ry="18" fill="#F8E7CE" stroke="#C59D73" strokeWidth="2.2" />
                <ellipse cx="42" cy="22" rx="28" ry="11" fill="#FFF7EB" stroke="#DFC09C" strokeWidth="1.6" />
              </g>
            )}
            {hasItem('cat_tunnel') && (
              <g transform="translate(500, 224)">
                <rect x="14" y="6" width="84" height="36" rx="18" fill="#E998A9" stroke="#8C4859" strokeWidth="2" />
                <ellipse cx="18" cy="24" rx="11" ry="18" fill="#63323F" stroke="#8C4859" strokeWidth="2" />
                <ellipse cx="94" cy="24" rx="11" ry="18" fill="#F4B6C2" stroke="#8C4859" strokeWidth="2" />
                <circle cx="54" cy="14" r="5" fill="#F6D07C" />
              </g>
            )}
            {hasItem('cardboard_fort') && (
              <g transform="translate(128, 212)">
                <rect x="0" y="14" width="66" height="42" rx="4" fill="#D4A673" stroke="#7A5632" strokeWidth="2" />
                <polygon points="0,14 14,2 52,2 66,14" fill="#C49460" stroke="#7A5632" strokeWidth="2" />
                <path d="M20 56 V36 Q33 24 46 36 V56 Z" fill="#5A3E24" />
              </g>
            )}
            {hasItem('ball_track') && (
              <g transform="translate(262, 248)">
                <ellipse cx="26" cy="28" rx="26" ry="9" fill="#64A586" stroke="#2F6B4F" strokeWidth="1.8" />
                <ellipse cx="26" cy="19" rx="20" ry="7" fill="#7AC49D" stroke="#2F6B4F" strokeWidth="1.8" />
                <ellipse cx="26" cy="11" rx="14" ry="5" fill="#A5DFBE" stroke="#2F6B4F" strokeWidth="1.8" />
                <circle cx="14" cy="27" r="4" fill="#F4A656" />
                <circle cx="36" cy="18" r="3.6" fill="#E66983" />
                <circle cx="24" cy="10" r="3.2" fill="#F6D07C" />
              </g>
            )}
          </svg>
        )}

        {/* Render ALL Present Unlocked Cats (Draggable + Clean Name-Only Tag) */}
        {unlockedPresentCats.map((cat, idx) => {
          const pose = getPoseForUnlocked(idx);
          const customPos = activeSceneKey === 'garden' ? cat.gardenPos : cat.roomPos;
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
          const activePose: CatAnimState = isEating
            ? 'eating'
            : isPetted
            ? 'happy'
            : care.isThin
            ? 'hungry'
            : spontaneousAction?.catId === cat.id
            ? spontaneousAction.action
            : pose.activity;
          const localZ = isBeingDragged
            ? 30
            : speechBubble?.catId === cat.id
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
                  pose.roam && !customPos && !isBeingDragged && !isPetted && !care.isThin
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
                  <span
                    className={`-mt-1 px-2 py-0.5 rounded-lg text-[10px] font-semibold whitespace-nowrap border transition-colors ${
                      cat.isSecret
                        ? isSelected
                          ? 'bg-gradient-to-r from-[#7B4FA3] to-[#C26D27] text-white border-amber-300 shadow-sm'
                          : 'bg-[#FFF9E8]/95 dark:bg-[#241E2E]/95 text-[#6D4C96] dark:text-[#F4CA64] border-amber-400/60'
                        : care.isThin
                        ? 'bg-rose-50 dark:bg-rose-950/90 text-rose-700 dark:text-rose-200 border-rose-300 dark:border-rose-700'
                        : isSelected
                        ? 'bg-[#2F6B4F] text-white border-[#2F6B4F]'
                        : 'bg-white/95 dark:bg-[#17211C]/95 text-[#1A2620] dark:text-white border-black/10 dark:border-white/15'
                    }`}
                  >
                    {cat.isSecret ? '✨ ' : ''}
                    {cat.name}
                    {cat.isSecret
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
                </div>
              </div>
            </div>
          );
        })}

        {/* Runaway Cats: Draggable Empty Paw-Print Note Spot inside the Scene (Name Only) */}
        {runawayCats.map((cat, idx) => {
          const customPos = activeSceneKey === 'garden' ? cat.gardenPos : cat.roomPos;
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
          const customPos = activeSceneKey === 'garden' ? cat.gardenPos : cat.roomPos;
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
                title={isEn ? 'Mystery Cat — Tap to view linked goal' : 'แมวปริศนา — แตะเพื่อดูเป้าหมาย'}
                className="relative flex flex-col items-center focus:outline-none opacity-90 hover:opacity-100 transition-transform hover:scale-105"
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
                <span className="-mt-1 px-2 py-0.5 rounded-lg text-[10px] font-semibold bg-white/90 dark:bg-[#17211C]/90 border border-black/10 dark:border-white/15 whitespace-nowrap">
                  {isEn ? 'Mystery Cat' : 'แมวปริศนา'}
                </span>
              </div>
            </div>
          );
        })}

        {/* Golden "ปิ๊งๆ" Sparkle Effect Overlay when a new toy is bought/placed */}
        {sparklePos && (
          <svg
            key={`${sparkleItemId}-${scene}`}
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

        {/* Floating "Shop & Decor" Action Button directly on the Scene */}
        {!embedded && onOpenShop && (
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onOpenShop();
            }}
            className="absolute top-2.5 right-2.5 z-20 min-h-[38px] px-3 rounded-2xl bg-white/92 dark:bg-[#17211C]/92 backdrop-blur-md border border-[#D99B38]/45 shadow-sm hover:border-[#B5721A] hover:scale-[1.02] active:scale-[0.98] transition-all inline-flex items-center gap-1.5 text-xs font-semibold text-[#1A2620] dark:text-white whitespace-nowrap"
          >
            <ShoppingBag className="w-3.5 h-3.5 text-[#B5721A] dark:text-[#F0B45A] shrink-0" />
            <span>{isEn ? 'Shop & Decor' : 'ร้านค้า & แต่งห้อง'}</span>
            {typeof shopCoins === 'number' && (
              <span className="ml-0.5 px-1.5 py-0.5 rounded-lg bg-[#FFF6E6] dark:bg-[#2B2314] text-[#9A6012] dark:text-[#F0B45A] text-[10px] font-mono-num font-bold">
                {shopCoins}
              </span>
            )}
          </button>
        )}

        {/* Quick Scene Switch Chevrons on Scene Canvas */}
        {!embedded && (
          <>
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => {
                setScene((prev) => (prev === 'room' ? 'garden' : 'room'));
              }}
              aria-label={isGarden ? (isEn ? 'Switch to Living Room' : 'ไปห้องนั่งเล่น') : isEn ? 'Switch to Cat Garden' : 'ไปสวนแมว'}
              className="absolute left-2 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-white/85 dark:bg-[#17211C]/85 border border-black/10 dark:border-white/15 shadow flex items-center justify-center text-[#1A2620] dark:text-white hover:bg-white"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => {
                setScene((prev) => (prev === 'room' ? 'garden' : 'room'));
              }}
              aria-label={isGarden ? (isEn ? 'Switch to Living Room' : 'ไปห้องนั่งเล่น') : isEn ? 'Switch to Cat Garden' : 'ไปสวนแมว'}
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
      className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-4 sm:p-5 space-y-3"
    >
      {sceneHeader}
      {sceneCanvas}
    </section>
  );
};
