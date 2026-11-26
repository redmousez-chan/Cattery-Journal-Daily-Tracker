import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Award,
  BarChart3,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Coins,
  Cookie,
  Crown,
  Edit3,
  Eye,
  EyeOff,
  Fish,
  Heart,
  Home,
  Lock,
  Maximize2,
  Minimize2,
  RotateCcw,
  Share2,
  ShoppingBag,
  Sparkles,
  Target,
  TrendingUp,
  Trophy,
  Utensils,
  X,
} from 'lucide-react';
import {
  CAT_COATS,
  CAT_ROOM_SHOP_ITEMS,
  CATTERY_SECTION_LABELS,
  DEFAULT_CATTERY_SECTIONS,
  DIMENSIONS,
  DIMENSION_MAP,
  HALL_OF_FAME_MIN_FULLNESS,
  HALL_OF_FAME_MIN_PCT,
  SECRET_CATS,
  SECRET_CAT_MAP,
  formatLocalDateKey,
  getBondingInfo,
  getCatBodyLabel,
  getCatCareStatus,
  getCatPlumpness,
  getCatStageInfo,
  getHallOfFameEligibility,
  isCatChubby,
} from '../data/dimensions';
import { getT } from '../data/i18n';
import { FOOD_PORTIONS, type FeedPortionType } from '../hooks/useJournalStore';
import type {
  AppLanguage,
  CatterySectionConfig,
  CatterySectionId,
  CompanionCat,
  CustomDayStartSettings,
  Goal,
  LifeDimension,
  TimePeriodSchedule,
} from '../types/journal';
import { getLogicalTodayKey } from '../utils/logicalDate';
import { CatComparisonWorkspace } from './CatComparisonWorkspace';
import { CatLivingRoom } from './CatLivingRoom';
import { CatSvg, type CatAnimState } from './CatSvg';

interface CatSanctuaryViewProps {
  cats: CompanionCat[];
  goals: Goal[];
  foodUnits: number;
  sharedTreats?: number;
  points: number;
  availableMilestoneCoins?: number;
  ownedRoomItems?: string[];
  placedRoomItems?: string[];
  language?: AppLanguage;
  catteryConfig?: CatterySectionConfig[];
  customizeMode?: boolean;
  onExitCustomizeMode?: () => void;
  onToggleSection?: (id: CatterySectionId) => void;
  onMoveSection?: (id: CatterySectionId, direction: 'up' | 'down') => void;
  onResetLayout?: () => void;
  onFeedCat: (catId: string, portion: FeedPortionType) => void;
  onPetCat: (catId: string) => void;
  onRenameCat: (catId: string, name: string) => void;
  onChallengeGoalUpgrade: (goalId: string) => void;
  onDismissChubbyChallenge: (catId: string) => void;
  onBuyRoomItem?: (itemId: string) => boolean;
  onTogglePlaceRoomItem?: (itemId: string) => void;
  onEditGoal: (goal: Goal) => void;
  onNavigateGoals: (goalId?: string) => void;
  onOpenOnboarding: (dimension?: LifeDimension) => void;
  onShareCat?: (cat: CompanionCat) => void;
  onActionToast?: (title: string, detail?: string) => void;
  onMoveCatPosition?: (
    catId: string,
    scene: 'room' | 'garden',
    xPercent: number,
    bottomPx: number
  ) => void;
  onResetCatPositions?: (scene: 'room' | 'garden') => void;
  onOpenGoalCompletion?: (goalId: string) => void;
  onDismissRunawayAlert?: (catId: string) => void;
  timePeriodSchedule?: TimePeriodSchedule;
  customDayStart?: CustomDayStartSettings;
  focusedCatId?: string | null;
  onClearFocusedCat?: () => void;
}

const ShopItemIllustration: React.FC<{ itemId: string; size?: number }> = ({
  itemId,
  size = 54,
}) => {
  switch (itemId) {
    case 'catnip_pot':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <ellipse cx="32" cy="54" rx="16" ry="4" fill="#00000014" />
          <path d="M20 34H44L40 52H24L20 34Z" fill="#C97349" stroke="#8C4828" strokeWidth="2" strokeLinejoin="round" />
          <rect x="18" y="30" width="28" height="6" rx="3" fill="#DE885C" stroke="#8C4828" strokeWidth="2" />
          <path d="M32 30C32 21 25 14 19 16C18 22 24 28 32 30Z" fill="#4D9C6B" stroke="#286440" strokeWidth="1.8" />
          <path d="M32 30C32 19 40 12 46 15C47 22 40 28 32 30Z" fill="#63B680" stroke="#286440" strokeWidth="1.8" />
          <path d="M32 30C29 20 32 10 35 10C38 14 36 23 32 30Z" fill="#77CA92" stroke="#286440" strokeWidth="1.8" />
        </svg>
      );
    case 'cardboard_fort':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <ellipse cx="32" cy="55" rx="22" ry="4" fill="#00000014" />
          <rect x="12" y="24" width="40" height="29" rx="3" fill="#D4A373" stroke="#8D5F35" strokeWidth="2" />
          <path d="M12 24L20 14H44L52 24H12Z" fill="#E3B98E" stroke="#8D5F35" strokeWidth="2" strokeLinejoin="round" />
          <path d="M24 53V39C24 34 40 34 40 39V53H24Z" fill="#5C3D22" />
          <path d="M21 24L24 19L27 24M37 24L40 19L43 24" stroke="#8D5F35" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'plush_bed':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <ellipse cx="32" cy="53" rx="23" ry="5" fill="#00000014" />
          <ellipse cx="32" cy="40" rx="22" ry="13" fill="#E89A9D" stroke="#A85A5E" strokeWidth="2" />
          <ellipse cx="32" cy="39" rx="14" ry="7.5" fill="#FCE4E6" stroke="#C97E82" strokeWidth="1.6" />
          <circle cx="17" cy="30" r="4" fill="#E89A9D" stroke="#A85A5E" strokeWidth="1.8" />
          <circle cx="47" cy="30" r="4" fill="#E89A9D" stroke="#A85A5E" strokeWidth="1.8" />
        </svg>
      );
    case 'ball_track':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <ellipse cx="32" cy="54" rx="21" ry="4" fill="#00000014" />
          <ellipse cx="32" cy="44" rx="20" ry="7" fill="#5CA4A9" stroke="#2D6A6E" strokeWidth="2" />
          <ellipse cx="32" cy="34" rx="15" ry="5.5" fill="#77BCC1" stroke="#2D6A6E" strokeWidth="2" />
          <ellipse cx="32" cy="25" rx="10" ry="4" fill="#9BD3D7" stroke="#2D6A6E" strokeWidth="2" />
          <circle cx="45" cy="43" r="4" fill="#F4A261" stroke="#A95F22" strokeWidth="1.6" />
          <circle cx="22" cy="33" r="3.5" fill="#E76F51" stroke="#9B3920" strokeWidth="1.5" />
          <circle cx="35" cy="24" r="3" fill="#F6D55C" stroke="#A6871A" strokeWidth="1.5" />
        </svg>
      );
    case 'water_fountain':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <ellipse cx="32" cy="54" rx="18" ry="4" fill="#00000014" />
          <rect x="16" y="34" width="32" height="18" rx="7" fill="#E6F4F9" stroke="#4D8FA8" strokeWidth="2" />
          <ellipse cx="32" cy="35" rx="14" ry="4.5" fill="#9FD7EC" stroke="#4D8FA8" strokeWidth="1.8" />
          <path d="M32 34V21" stroke="#4D8FA8" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M32 19C26 19 23 24 23 30" stroke="#53B6DC" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M32 19C38 19 41 24 41 30" stroke="#53B6DC" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="32" cy="18" r="3" fill="#FCE279" stroke="#B68B1B" strokeWidth="1.4" />
        </svg>
      );
    case 'cat_tunnel':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <ellipse cx="32" cy="52" rx="22" ry="4" fill="#00000014" />
          <path d="M16 48C14 34 18 22 30 22H44C50 22 54 32 52 48H16Z" fill="#8C9E6E" stroke="#4E5F36" strokeWidth="2" />
          <ellipse cx="22" cy="36" rx="9" ry="12" fill="#3B4729" stroke="#4E5F36" strokeWidth="2" />
          <ellipse cx="22" cy="36" rx="5.5" ry="7.5" fill="#232B18" />
          <circle cx="22" cy="28" r="2.5" fill="#F2B880" />
        </svg>
      );
    case 'warm_lamp':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <ellipse cx="32" cy="55" rx="14" ry="3.5" fill="#00000014" />
          <circle cx="32" cy="24" r="16" fill="#FDE68A" fillOpacity="0.45" />
          <path d="M21 29L25 14H39L43 29H21Z" fill="#F6C86E" stroke="#A6711E" strokeWidth="2" strokeLinejoin="round" />
          <path d="M32 29V50" stroke="#6E5A49" strokeWidth="3" strokeLinecap="round" />
          <path d="M22 52H42" stroke="#6E5A49" strokeWidth="3.5" strokeLinecap="round" />
        </svg>
      );
    case 'cat_tree':
    default:
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <ellipse cx="32" cy="56" rx="20" ry="3.5" fill="#00000014" />
          <rect x="14" y="49" width="36" height="6" rx="2.5" fill="#D5B28C" stroke="#8C6742" strokeWidth="1.8" />
          <rect x="28" y="20" width="8" height="29" fill="#C49A6C" stroke="#8C6742" strokeWidth="1.8" />
          <rect x="16" y="34" width="18" height="5" rx="2" fill="#E6C9A6" stroke="#8C6742" strokeWidth="1.8" />
          <rect x="33" y="25" width="17" height="11" rx="3" fill="#B5835A" stroke="#7A5233" strokeWidth="1.8" />
          <circle cx="41.5" cy="30.5" r="3" fill="#5A3921" />
          <rect x="20" y="13" width="24" height="7" rx="3" fill="#E6C9A6" stroke="#8C6742" strokeWidth="1.8" />
        </svg>
      );
  }
};

export const CatSanctuaryView: React.FC<CatSanctuaryViewProps> = ({
  cats,
  goals,
  foodUnits,
  points,
  availableMilestoneCoins = 0,
  ownedRoomItems = [],
  placedRoomItems = [],
  language = 'th',
  onFeedCat,
  onPetCat,
  onRenameCat,
  onChallengeGoalUpgrade,
  onDismissChubbyChallenge,
  onBuyRoomItem,
  onTogglePlaceRoomItem,
  onEditGoal,
  onNavigateGoals,
  onOpenOnboarding,
  onShareCat,
  onActionToast,
  onMoveCatPosition,
  onResetCatPositions,
  onOpenGoalCompletion,
  onDismissRunawayAlert,
  timePeriodSchedule,
  customDayStart,
  focusedCatId,
  onClearFocusedCat,
  sharedTreats = 0,
  catteryConfig,
  customizeMode = false,
  onExitCustomizeMode,
  onToggleSection,
  onMoveSection,
  onResetLayout,
}) => {
  const isEn = language === 'en';
  const locale = isEn ? 'en-US' : 'th-TH';
  const t = getT(language);
  const livingRoomRef = useRef<HTMLDivElement | null>(null);
  const detailCardRef = useRef<HTMLDivElement | null>(null);
  const detailSwipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const sparkleTimerRef = useRef<number | null>(null);
  const speechTimerRef = useRef<number | null>(null);

  const [sanctuaryTab, setSanctuaryTab] = useState<'active' | 'overview' | 'hallOfFame' | 'catdex'>('active');
  const [showShopModal, setShowShopModal] = useState(false);
  const [shopFeedback, setShopFeedback] = useState<string>('');
  const [selectedShopItemId, setSelectedShopItemId] = useState<string | null>(null);
  const [sparkleItemId, setSparkleItemId] = useState<string | null>(null);
  const [selectedCatId, setSelectedCatId] = useState<string>(() => {
    const firstActive = cats.find((c) => !c.inHallOfFame && !c.archivedRetired);
    return firstActive?.id || cats[0]?.id || '';
  });
  const [statusFilter, setStatusFilter] = useState<'all' | 'hungry' | 'chubby'>('all');
  const [speechBubble, setSpeechBubble] = useState<{ catId: string; text: string } | null>(null);
  const [animAction, setAnimAction] = useState<CatAnimState>('idle');
  const [pettedRoomCatId, setPettedRoomCatId] = useState<string | null>(null);
  const [reactionText, setReactionText] = useState<string>('');
  const [foodDeltaBadge, setFoodDeltaBadge] = useState<{ id: number; amount: number } | null>(null);
  const [catCardMode, setCatCardMode] = useState<'compact' | 'large'>('compact');
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState('');

  // Auto-select & expand details for a newly unlocked or returned cat so user can view & feed snacks immediately
  useEffect(() => {
    if (!focusedCatId) return;
    setSanctuaryTab('active');
    setStatusFilter('all');
    setSelectedCatId(focusedCatId);
    setCatCardMode('large');
    setAnimAction('happy');

    const scrollTimer = window.setTimeout(() => {
      detailCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 120);
    const animTimer = window.setTimeout(() => {
      setAnimAction('idle');
    }, 2200);
    onClearFocusedCat?.();

    return () => {
      window.clearTimeout(scrollTimer);
      window.clearTimeout(animTimer);
    };
  }, [focusedCatId, onClearFocusedCat]);

  const todayKey = getLogicalTodayKey(customDayStart);

  const activeCats = useMemo(
    () => cats.filter((c) => !c.inHallOfFame && !c.archivedRetired),
    [cats]
  );

  const unlockedSecretCats = useMemo(
    () => cats.filter((c) => c.isSecret && c.unlocked),
    [cats]
  );

  const hungryActiveCats = useMemo(
    () =>
      activeCats.filter((c) => {
        if (!c.unlocked || c.isSecret) return false;
        const care = getCatCareStatus(c, todayKey);
        return care.isRunaway || care.isThin || c.fullness < 55;
      }),
    [activeCats, todayKey]
  );

  const chubbyActiveCats = useMemo(
    () => activeCats.filter((c) => c.unlocked && !c.isSecret && !c.isRunaway && isCatChubby(c)),
    [activeCats]
  );

  const filteredActiveCats = useMemo(() => {
    if (statusFilter === 'hungry') return hungryActiveCats;
    if (statusFilter === 'chubby') return chubbyActiveCats;
    return activeCats;
  }, [activeCats, hungryActiveCats, chubbyActiveCats, statusFilter]);

  const catterySections = useMemo(
    () => (catteryConfig?.length ? catteryConfig : DEFAULT_CATTERY_SECTIONS),
    [catteryConfig]
  );

  const hallOfFameCats = useMemo(
    () =>
      cats
        .filter((c) => c.inHallOfFame)
        .sort((a, b) => (b.hallOfFameAt || '').localeCompare(a.hallOfFameAt || '')),
    [cats]
  );

  const retiredCats = useMemo(
    () => cats.filter((c) => c.archivedRetired && !c.inHallOfFame),
    [cats]
  );

  const triggerRoomSparkle = (itemId: string) => {
    setSparkleItemId(null);
    window.setTimeout(() => {
      setSparkleItemId(itemId);
      livingRoomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
    if (sparkleTimerRef.current) {
      window.clearTimeout(sparkleTimerRef.current);
    }
    sparkleTimerRef.current = window.setTimeout(() => {
      setSparkleItemId(null);
    }, 3400);
  };

  const displayCats = filteredActiveCats.length > 0 ? filteredActiveCats : activeCats;

  const activeCat = useMemo(
    () => displayCats.find((c) => c.id === selectedCatId) || displayCats[0],
    [displayCats, selectedCatId]
  );

  const activeCatIndex = useMemo(() => {
    if (!activeCat) return 0;
    const idx = displayCats.findIndex((c) => c.id === activeCat.id);
    return idx >= 0 ? idx : 0;
  }, [displayCats, activeCat]);

  const handleStepActiveCat = (direction: -1 | 1) => {
    if (displayCats.length <= 1) return;
    const nextIdx = (activeCatIndex + direction + displayCats.length) % displayCats.length;
    setSelectedCatId(displayCats[nextIdx].id);
    setEditingName(false);
    setReactionText('');
  };

  const handleDetailSwipeStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (displayCats.length <= 1 || editingName) return;
    const touch = e.touches[0];
    if (!touch) return;
    detailSwipeStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleDetailSwipeEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const start = detailSwipeStartRef.current;
    detailSwipeStartRef.current = null;
    if (!start || displayCats.length <= 1 || editingName) return;
    const touch = e.changedTouches[0];
    if (!touch) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      handleStepActiveCat(dx < 0 ? 1 : -1);
    }
  };

  const activeGoal = useMemo(
    () => (activeCat ? goals.find((g) => g.id === activeCat.goalId) : undefined),
    [activeCat, goals]
  );

  const activeGoalEligibility = useMemo(() => {
    if (!activeGoal || !activeCat) return null;
    return getHallOfFameEligibility(activeGoal, activeCat, todayKey);
  }, [activeGoal, activeCat, todayKey]);

  const chubbyCatsNeedingPrompt = useMemo(
    () => activeCats.filter((c) => isCatChubby(c) && c.challengeDismissedAt !== todayKey),
    [activeCats, todayKey]
  );

  const runawayCats = useMemo(
    () =>
      activeCats.filter(
        (c) => c.unlocked && c.isRunaway && c.runawayWarningDismissedAt !== todayKey
      ),
    [activeCats, todayKey]
  );

  const warningHungryCats = useMemo(
    () =>
      activeCats.filter((c) => {
        if (!c.unlocked || c.isRunaway) return false;
        if (c.runawayWarningDismissedAt === todayKey) return false;
        return getCatCareStatus(c, todayKey).isWarningBeforeRunaway;
      }),
    [activeCats, todayKey]
  );

  const activeCatCare = activeCat ? getCatCareStatus(activeCat, todayKey) : null;
  const activeCatChubby = activeCat && !activeCat.isSecret ? isCatChubby(activeCat) : false;
  const activeCatPlumpness =
    activeCat && !activeCat.isSecret
      ? getCatPlumpness(activeCat, Boolean(activeCatCare?.isThin))
      : 0;
  const activeCatBodyLabel = activeCat?.isSecret
    ? isEn
      ? 'Always Cheerful'
      : 'อารมณ์ดีเสมอ'
    : activeCat
    ? getCatBodyLabel(activeCatPlumpness, Boolean(activeCatCare?.isThin), isEn)
    : '';
  const activeCatFood = activeCat?.foodUnits ?? 0;
  const activeSecretMeta = activeCat?.secretId ? SECRET_CAT_MAP[activeCat.secretId] : null;
  const activeBondingInfo = activeCat?.isSecret
    ? getBondingInfo(activeCat.bondingXp ?? 0)
    : null;
  const effectiveTreatBank = activeCat?.isSecret ? sharedTreats : activeCatFood;

  const [autoIdlePose, setAutoIdlePose] = useState<CatAnimState>('idle');

  useEffect(() => {
    setAutoIdlePose('idle');
    if (!activeCat || !activeCat.unlocked || activeCatCare?.isRunaway) return;
    const pool: CatAnimState[] = [
      'idle',
      'jumping',
      'scratchingEar',
      'scratching',
      'grooming',
      'lickingBody',
      'playing',
      'sleepingCurled',
      'sleepingBellyUp',
    ];
    let resetTimer: number | null = null;
    const intervalId = window.setInterval(() => {
      const picked = pool[Math.floor(Math.random() * pool.length)];
      setAutoIdlePose(picked);
      if (resetTimer) window.clearTimeout(resetTimer);
      resetTimer = window.setTimeout(() => {
        setAutoIdlePose('idle');
      }, 3400);
    }, 5200);
    return () => {
      window.clearInterval(intervalId);
      if (resetTimer) window.clearTimeout(resetTimer);
    };
  }, [activeCat?.id, activeCat?.unlocked, activeCatCare?.isRunaway]);

  const stageInfo = activeCat ? getCatStageInfo(activeCat.xp) : null;
  const effectiveAnim: CatAnimState =
    animAction !== 'idle'
      ? animAction
      : activeCat && !activeCat.isSecret && (activeCat.fullness < 35 || activeCatCare?.isThin)
      ? 'hungry'
      : autoIdlePose;

  const triggerReaction = (state: CatAnimState, msg: string) => {
    setAnimAction(state);
    setReactionText(msg);
    setTimeout(() => {
      setAnimAction('idle');
      setReactionText('');
    }, 2200);
  };

  const handleFeed = (portion: FeedPortionType) => {
    if (!activeCat) return;
    const item = FOOD_PORTIONS[portion];
    if (activeCat.isSecret) {
      if (sharedTreats < item.cost) {
        setReactionText(
          isEn
            ? `Not enough Shared Treats yet — write journal notes, log moods, draw tarot, or log goals to earn more!`
            : `แต้มขนมส่วนกลางยังไม่พอ — จดสมุดบันทึก เช็คอินอารมณ์ เปิดไพ่ หรืออัปเดตเป้าหมายเพื่อสะสมแต้มขนมนะ!`
        );
        setTimeout(() => setReactionText(''), 3000);
        return;
      }
      onFeedCat(activeCat.id, portion);
      const badgeId = Date.now();
      setFoodDeltaBadge({ id: badgeId, amount: item.cost });
      window.setTimeout(() => {
        setFoodDeltaBadge((prev) => (prev?.id === badgeId ? null : prev));
      }, 1400);
      const msg = isEn
        ? `Purr~ ${activeCat.name} loved the special treat! (+${item.xpGain} Bonding XP)`
        : `เมี้ยว~ ${activeCat.name} ชอบขนมมากเลย! (+${item.xpGain} ความสนิท)`;
      triggerReaction('eating', msg);
      onActionToast?.(
        isEn ? `Gave treat to ${activeCat.name}` : `ให้ขนม ${activeCat.name} แล้ว`,
        `-${item.cost} ${isEn ? 'shared treats' : 'แต้มขนมส่วนกลาง'} · +${item.xpGain} Bonding XP`
      );
      return;
    }

    if (activeCatFood < item.cost) {
      setReactionText(
        isEn
          ? `Not enough food for ${activeCat.name} yet — log progress on "${activeGoal?.title || activeCat.goalTitle}" to earn more!`
          : `อาหารเฉพาะของ ${activeCat.name} ยังไม่พอ — ลองไปทำเป้าหมาย "${activeGoal?.title || activeCat.goalTitle}" เพิ่มนะ!`
      );
      setTimeout(() => setReactionText(''), 2800);
      return;
    }
    const willOverfeed = activeCat.fullness >= 85;
    onFeedCat(activeCat.id, portion);
    const badgeId = Date.now();
    setFoodDeltaBadge({ id: badgeId, amount: item.cost });
    window.setTimeout(() => {
      setFoodDeltaBadge((prev) => (prev?.id === badgeId ? null : prev));
    }, 1400);
    const msg = willOverfeed
      ? isEn
        ? `Yum! ${activeCat.name} is getting extra chubby! (+${item.xpGain} XP)`
        : `งั่มๆ ${activeCat.name} อิ่มมากจนเริ่มตุ้ยนุ้ยแล้ว! (+${item.xpGain} XP)`
      : isEn
      ? `Yummy! ${activeCat.name} gained +${item.xpGain} XP & +${item.fullnessGain}% fullness`
      : `งั่มๆ อร่อยจัง! ${activeCat.name} ได้ +${item.xpGain} XP และอิ่มขึ้น +${item.fullnessGain}%`;
    triggerReaction('eating', msg);
    onActionToast?.(
      isEn ? `Fed ${activeCat.name}` : `ให้อาหาร ${activeCat.name} แล้ว`,
      `-${item.cost} ${isEn ? 'food' : 'หน่วย'} · +${item.xpGain} XP · ${isEn ? 'Fullness' : 'อิ่ม'} +${item.fullnessGain}%`
    );
  };

  const handlePet = () => {
    if (!activeCat) return;
    onPetCat(activeCat.id);
    triggerReaction(
      'happy',
      activeCat.isSecret
        ? isEn
          ? `Sparkle purr~ ${activeCat.name} feels closer to you! (+Bonding XP)`
          : `เมี้ยว~ ${activeCat.name} คลอเคลียอย่างมีความสุข (+ความสนิท)`
        : isEn
        ? `Purr~ ${activeCat.name} loves the pets! (+8 Happiness)`
        : `เมี้ยว~ ${activeCat.name} อารมณ์ดีมาก (+8 ความสุข)`
    );
  };

  const buildCatSpeechLine = (cat: CompanionCat): string => {
    if (!cat.unlocked) {
      return isEn ? 'Peek-a-boo! Log progress to unlock me~' : 'แอบอยู่ตรงนี้~ มาทำเป้าปลดล็อคกันนะ!';
    }
    const care = getCatCareStatus(cat, todayKey);
    if (care.isRunaway) {
      return isEn ? 'Miss you! Log progress to bring me home' : 'คิดถึงจัง! ทำเป้าเรียกหนูกลับบ้านหน่อย';
    }
    if (care.isThin || cat.fullness < 45) {
      return isEn ? 'Meow~ My tummy is rumbling!' : 'เมี้ยว~ ท้องร้องแล้ว ขอขนมหน่อยนะ!';
    }
    if (isCatChubby(cat)) {
      return isEn ? 'Purr~ So full and cozy!' : 'อิ่มจังเลย สบายพุงสุดๆ~';
    }
    const poolTh = [
      'เมี้ยว~ ขอบคุณที่ลูบหัวนะ!',
      'มาสู้เป้าหมายวันนี้ไปด้วยกันนะ!',
      'ฟินจัง~ ขอเล่นด้วยอีกหน่อยสิ',
      'แวะมาดูแลกันอีกน้า เมี้ยว~',
    ];
    const poolEn = [
      'Purr~ Thanks for the pets!',
      "Let's crush our goal today!",
      'So cozy~ Play with me more!',
      'Meow~ Happy to see you!',
    ];
    const pool = isEn ? poolEn : poolTh;
    return pool[Math.floor(Math.random() * pool.length)];
  };

  const handleLivingRoomSelect = (catId: string) => {
    setStatusFilter('all');
    setSelectedCatId(catId);
    setEditingName(false);
    const target = cats.find((c) => c.id === catId);
    if (target) {
      if (target.unlocked && !target.isRunaway) {
        onPetCat(catId);
        setPettedRoomCatId(catId);
        setTimeout(() => setPettedRoomCatId(null), 1600);
      }
      setSpeechBubble({ catId, text: buildCatSpeechLine(target) });
      if (speechTimerRef.current) {
        window.clearTimeout(speechTimerRef.current);
      }
      speechTimerRef.current = window.setTimeout(() => {
        setSpeechBubble((prev) => (prev?.catId === catId ? null : prev));
      }, 2800);
    }
  };

  const handleSelectCatFromComparison = (catId: string) => {
    setStatusFilter('all');
    setSelectedCatId(catId);
    setSanctuaryTab('active');
    setEditingName(false);
    window.setTimeout(() => {
      detailCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 80);
  };

  const handleStartRename = () => {
    if (!activeCat) return;
    setDraftName(activeCat.name);
    setEditingName(true);
  };

  const handleSaveRename = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCat) return;
    if (draftName.trim()) {
      onRenameCat(activeCat.id, draftName.trim());
      onActionToast?.(
        isEn ? 'Cat name updated' : 'เปลี่ยนชื่อน้องแมวเรียบร้อยแล้ว',
        draftName.trim()
      );
    }
    setEditingName(false);
  };

  return (
    <div className="space-y-6">
      {/* Clean Cat Sanctuary Header (Per-cat food & shop coins live in their dedicated cards below) */}
      <div>
        <h1 className="text-2xl font-semibold">{isEn ? 'My Cat Sanctuary' : 'บ้านแมวของฉัน'}</h1>
        <p className="text-sm text-[#5E6B63] dark:text-[#98A69D] mt-0.5">
          {isEn
            ? 'Each goal earns food exclusively for its companion cat — tap or swipe below to care for them.'
            : 'แต้มอาหารจากแต่ละเป้าหมายจะเก็บแยกเฉพาะตัวแมวของเป้าหมายนั้น แตะหรือปัดการ์ดด้านล่างเพื่อดูแลน้องได้เลย'}
        </p>
      </div>

      {/* Responsive Wrapping 4-Tab Navigation (never clips off-screen on landscape/large font) */}
      <nav
        aria-label={isEn ? 'Cat Sanctuary Views' : 'เมนูหน้าบ้านแมว'}
        className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2"
      >
        <button
          type="button"
          onClick={() => setSanctuaryTab('active')}
          className={`min-h-[42px] px-3 sm:px-3.5 rounded-2xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors min-w-0 max-w-full ${
            sanctuaryTab === 'active'
              ? 'bg-[#2F6B4F] text-white shadow-sm'
              : 'bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/12 text-[#5E6B63] dark:text-[#98A69D] hover:border-[#2F6B4F]'
          }`}
        >
          <Home className="w-4 h-4 shrink-0" />
          <span className="truncate">
            {isEn
              ? `Active Sanctuary (${activeCats.length})`
              : `บ้านแมวปัจจุบัน (${activeCats.length})`}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setSanctuaryTab('overview')}
          className={`min-h-[42px] px-3 sm:px-3.5 rounded-2xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors min-w-0 max-w-full ${
            sanctuaryTab === 'overview'
              ? 'bg-[#2F6B4F] text-white shadow-sm'
              : 'bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/12 text-[#5E6B63] dark:text-[#98A69D] hover:border-[#2F6B4F]'
          }`}
        >
          <BarChart3 className="w-4 h-4 shrink-0" />
          <span className="truncate">{isEn ? '📊 Cat Squad Overview' : '📊 ภาพรวมแก๊งเหมียว'}</span>
        </button>

        <button
          type="button"
          onClick={() => setSanctuaryTab('hallOfFame')}
          className={`min-h-[42px] px-3 sm:px-3.5 rounded-2xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors min-w-0 max-w-full ${
            sanctuaryTab === 'hallOfFame'
              ? 'bg-amber-600 text-white shadow-sm'
              : 'bg-[#FFF9ED] dark:bg-[#231D12] border border-amber-400/40 text-amber-800 dark:text-amber-300 hover:border-amber-500'
          }`}
        >
          <Trophy className="w-4 h-4 shrink-0" />
          <span className="truncate">
            {isEn
              ? `Hall of Fame (${hallOfFameCats.length})`
              : `Hall of Fame (${hallOfFameCats.length})`}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setSanctuaryTab('catdex')}
          className={`min-h-[42px] px-3 sm:px-3.5 rounded-2xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors min-w-0 max-w-full ${
            sanctuaryTab === 'catdex'
              ? 'bg-[#2F6B4F] text-white shadow-sm'
              : 'bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/12 text-[#5E6B63] dark:text-[#98A69D] hover:border-[#2F6B4F]'
          }`}
        >
          <BookOpen className="w-4 h-4 shrink-0" />
          <span className="truncate">{isEn ? 'Catdex Breeds' : 'สมุดสายพันธุ์ (Catdex)'}</span>
        </button>
      </nav>

      {sanctuaryTab === 'overview' ? (
        <CatComparisonWorkspace
          cats={activeCats}
          goals={goals}
          language={language}
          onSelectCatForCare={handleSelectCatFromComparison}
          onOpenOnboarding={() => onOpenOnboarding()}
        />
      ) : sanctuaryTab === 'catdex' ? (
        /* Dedicated Tab 4: 6 Dimensions Coat Collection Guide (Catdex) */
        <section className="space-y-4">
          <div className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                <span>
                  {isEn ? 'Catdex — Breeds by Life Dimension' : 'สมุดสายพันธุ์แมว (Catdex) 6 หมวดเป้าหมาย'}
                </span>
              </h2>
              <p className="text-xs sm:text-sm text-[#5E6B63] dark:text-[#98A69D] mt-0.5">
                {isEn
                  ? 'Each life dimension has a unique cat coat. Rewards from a goal only feed that goal’s cat.'
                  : 'แต่ละมิติชีวิตมีสายพันธุ์และลายแมวเฉพาะตัว รางวัลของเป้าหมายไหนก็จะเป็นอาหารสำหรับแมวตัวนั้นเท่านั้น'}
              </p>
            </div>
            <div className="text-xs font-mono-num font-semibold text-[#2F6B4F] dark:text-[#7AC49D] shrink-0">
              {DIMENSIONS.filter((d) => cats.some((c) => c.dimension === d.id && c.unlocked)).length}/{DIMENSIONS.length}{' '}
              {isEn ? 'Unlocked' : 'สายพันธุ์ที่ปลดล็อคแล้ว'}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {DIMENSIONS.map((dim) => {
              const coatMeta = CAT_COATS[dim.defaultCatCoat];
              const owned = cats.filter((c) => c.dimension === dim.id);
              const unlockedOwned = owned.filter((c) => c.unlocked);
              const isDimUnlocked = unlockedOwned.length > 0;
              const highestStage = unlockedOwned.reduce(
                (max, c) => Math.max(max, getCatStageInfo(c.xp).stage),
                0
              );
              return (
                <div
                  key={dim.id}
                  className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-2xl p-3.5 flex flex-col items-center text-center justify-between gap-2 overflow-hidden"
                >
                  <div className="text-xs font-medium" style={{ color: dim.accentHex }}>
                    {isEn ? dim.labelEn : dim.labelTh}
                  </div>
                  <CatSvg
                    coat={dim.defaultCatCoat}
                    stage={(highestStage || 1) as 1 | 2 | 3 | 4}
                    locked={!isDimUnlocked}
                    size={78}
                  />
                  <div>
                    <div className="text-xs font-semibold">
                      {isDimUnlocked
                        ? isEn
                          ? coatMeta.nameEn
                          : coatMeta.nameTh
                        : isEn
                        ? 'Mystery Cat'
                        : 'น้องแมวปริศนา'}
                    </div>
                    <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] mt-0.5">
                      {isDimUnlocked
                        ? isEn
                          ? `${unlockedOwned.length} adopted`
                          : `เลี้ยงอยู่ ${unlockedOwned.length} ตัว`
                        : owned.length > 0
                        ? isEn
                          ? 'Log first progress'
                          : 'รอเริ่มเป้าครั้งแรก'
                        : isEn
                        ? 'Not unlocked yet'
                        : 'ยังไม่ได้ปลดล็อค'}
                    </div>
                  </div>
                  {isDimUnlocked ? (
                    <button
                      type="button"
                      onClick={() => handleSelectCatFromComparison(unlockedOwned[0].id)}
                      className="w-full min-h-[36px] rounded-xl bg-[#2F6B4F]/10 text-[#2F6B4F] dark:text-[#7AC49D] text-[11px] font-medium flex items-center justify-center gap-1 hover:bg-[#2F6B4F]/18 transition-colors"
                    >
                      <Target className="w-3 h-3" />
                      <span>{isEn ? 'Care' : 'ไปดูแลน้อง'}</span>
                    </button>
                  ) : owned.length > 0 ? (
                    <button
                      type="button"
                      onClick={() => onNavigateGoals(owned[0]?.goalId)}
                      className="w-full min-h-[36px] rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/10 dark:border-white/10 text-[11px] font-medium"
                    >
                      {isEn ? 'Log to Unlock' : 'ทำเป้าเพื่อปลดล็อค'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onOpenOnboarding(dim.id)}
                      className="w-full min-h-[36px] rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/10 dark:border-white/10 text-[11px] font-medium"
                    >
                      {isEn ? '+ Add Goal' : '+ ตั้งเป้าเพิ่ม'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* Secret Cats Special Collection (สายพันธุ์พิเศษ) */}
          <div className="pt-2 space-y-3">
            <div className="bg-gradient-to-br from-[#FFF9ED] via-[#FAF6EC] to-[#F3F8F5] dark:from-[#1D231E] dark:via-[#17211C] dark:to-[#131C18] border border-amber-400/35 rounded-3xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-base sm:text-lg font-semibold flex items-center gap-2 text-[#1A2620] dark:text-white">
                  <Sparkles className="w-5 h-5 text-amber-500 shrink-0" />
                  <span>
                    {isEn
                      ? 'Special Breeds (Secret Cats)'
                      : 'สายพันธุ์พิเศษ (Secret Cats)'}
                  </span>
                </h2>
                <p className="text-xs sm:text-sm text-[#5E6B63] dark:text-[#98A69D] mt-0.5 leading-relaxed">
                  {isEn
                    ? 'Rare guardian cats that unlock automatically from hidden achievements. They never get hungry, eat Shared Treats, and grant permanent passive buffs!'
                    : 'น้องแมวหายากที่จะปลดล็อคอัตโนมัติเมื่อทำภารกิจลับสำเร็จ ไม่มีวันหิวหรือหนีเที่ยว ใช้แต้มขนมส่วนกลางเลี้ยงเพื่อเพิ่มความสนิท และมีสกิลติดตัวช่วยคุณทุกวัน!'}
                </p>
              </div>
              <div className="text-xs font-mono-num font-semibold text-amber-700 dark:text-amber-300 shrink-0">
                {unlockedSecretCats.length}/{SECRET_CATS.length}{' '}
                {isEn ? 'Discovered' : 'ตัวที่ค้นพบแล้ว'}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {SECRET_CATS.map((meta) => {
                const ownedSecret = cats.find((c) => c.secretId === meta.id && c.unlocked);
                const bonding = ownedSecret ? getBondingInfo(ownedSecret.bondingXp ?? 0) : null;
                return (
                  <article
                    key={meta.id}
                    className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 transition-all ${
                      ownedSecret
                        ? 'bg-white dark:bg-[#17211C] border-amber-400/45 shadow-xs'
                        : 'bg-[#FAF8F4]/90 dark:bg-white/[0.03] border-dashed border-black/15 dark:border-white/15'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={`w-20 h-20 rounded-2xl bujo-dots flex items-center justify-center shrink-0 border ${
                          ownedSecret
                            ? 'bg-gradient-to-br from-[#FFF9E8] to-[#F3F8F5] dark:from-[#211E14] dark:to-[#131C18] border-amber-400/35'
                            : 'bg-black/[0.04] dark:bg-white/[0.04] border-black/10 dark:border-white/10'
                        }`}
                      >
                        <CatSvg
                          coat={meta.baseCoat}
                          secretId={meta.id}
                          stage={4}
                          animState={ownedSecret ? 'happy' : 'idle'}
                          locked={!ownedSecret}
                          size={74}
                        />
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center justify-between gap-1.5">
                          <h3 className="text-sm font-semibold truncate">
                            {ownedSecret
                              ? ownedSecret.name
                              : '???'}
                          </h3>
                          {ownedSecret && bonding ? (
                            <span className="px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-200 text-[10px] font-mono-num font-semibold shrink-0">
                              Lv.{bonding.level}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-[#5E6B63] dark:text-[#98A69D] shrink-0">
                              <Lock className="w-3 h-3" />
                              <span>{isEn ? 'Locked' : 'ยังไม่ปลดล็อค'}</span>
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
                          {ownedSecret
                            ? isEn
                              ? meta.breedEn
                              : meta.breedTh
                            : isEn
                            ? 'Secret Guardian Cat'
                            : 'น้องแมวปริศนาสายพันธุ์พิเศษ'}
                        </div>
                        <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] leading-relaxed">
                          {ownedSecret
                            ? isEn
                              ? meta.buffEn
                              : meta.buffTh
                            : isEn
                            ? `Hint: ${meta.hintEn}`
                            : `คำใบ้: ${meta.hintTh}`}
                        </p>
                      </div>
                    </div>

                    {ownedSecret ? (
                      <button
                        type="button"
                        onClick={() => handleSelectCatFromComparison(ownedSecret.id)}
                        className="w-full min-h-[38px] rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>{isEn ? 'Care & Give Treats' : 'ไปดูแลน้อง & ให้ขนม'}</span>
                      </button>
                    ) : (
                      <div className="rounded-xl bg-black/[0.04] dark:bg-white/[0.04] px-3 py-2 text-[11px] text-[#5E6B63] dark:text-[#98A69D] text-center">
                        {isEn
                          ? 'Unlocks automatically when condition is met'
                          : 'ปลดล็อคอัตโนมัติเมื่อทำเงื่อนไขลับสำเร็จ'}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </div>
        </section>
      ) : sanctuaryTab === 'hallOfFame' ? (
        <section className="space-y-5">
          {/* Hall of Fame Banner */}
          <div className="rounded-3xl bg-gradient-to-br from-[#FFF9E8] via-[#FDF3D7] to-[#F7E7BD] dark:from-[#262013] dark:via-[#211B10] dark:to-[#1B160D] border border-amber-400/45 p-5 sm:p-6 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-12 h-12 rounded-2xl bg-amber-500/20 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                  <Trophy className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-lg sm:text-xl font-semibold text-amber-950 dark:text-amber-100">
                    {isEn ? 'Cat Hall of Fame' : 'หอเกียรติยศแมว (Hall of Fame)'}
                  </h2>
                  <p className="text-xs sm:text-sm text-amber-900/80 dark:text-amber-200/80 mt-0.5 leading-relaxed">
                    {isEn
                      ? 'Graduated companion cats whose goals finished tracking with pride. They rest peacefully here forever and never get hungry.'
                      : 'คลังเกียรติยศสำหรับเก็บน้องแมวจากเป้าหมายที่สิ้นสุดการติดตามและทำได้สำเร็จ น้องในคลังนี้จะพักผ่อนอย่างมีความสุขตลอดไป ไม่หิวและไม่หนีไปไหน'}
                  </p>
                </div>
              </div>
              <div className="px-4 py-2 rounded-2xl bg-white/75 dark:bg-black/25 border border-amber-400/35 text-center shrink-0 self-start sm:self-auto">
                <div className="text-[10px] font-medium text-amber-800 dark:text-amber-300">
                  {isEn ? 'Honored Cats' : 'แมวในหอเกียรติยศ'}
                </div>
                <div className="text-xl font-mono-num font-bold text-amber-900 dark:text-amber-200">
                  {hallOfFameCats.length}
                </div>
              </div>
            </div>

            <div className="rounded-2xl bg-white/70 dark:bg-black/20 border border-amber-500/25 px-3.5 py-2.5 text-xs text-amber-950 dark:text-amber-200 flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="font-semibold inline-flex items-center gap-1">
                <Award className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                {isEn ? 'Qualification Rules:' : 'เกณฑ์การได้รับเกียรติเข้าคลัง:'}
              </span>
              <span>
                •{' '}
                {isEn
                  ? `Goal achievement ≥ ${HALL_OF_FAME_MIN_PCT}%`
                  : `ทำเป้าหมายได้สำเร็จอย่างน้อย ${HALL_OF_FAME_MIN_PCT}%`}
              </span>
              <span>
                •{' '}
                {isEn
                  ? `Cat is well-fed (fullness ≥ ${HALL_OF_FAME_MIN_FULLNESS}%) & not hungry/away`
                  : `น้องแมวอิ่มแข็งแรง (ความอิ่ม ≥ ${HALL_OF_FAME_MIN_FULLNESS}%) ไม่หิวผอมหรือหนีเที่ยว`}
              </span>
            </div>
          </div>

          {hallOfFameCats.length === 0 ? (
            <div className="bg-white dark:bg-[#17211C] border border-dashed border-amber-400/50 rounded-3xl p-10 text-center space-y-3">
              <Trophy className="w-9 h-9 text-amber-500 mx-auto" />
              <h3 className="text-base font-semibold">
                {isEn ? 'Your Hall of Fame is waiting for its first champion' : 'หอเกียรติยศกำลังรอต้อนรับน้องแมวตัวแรก'}
              </h3>
              <p className="text-xs sm:text-sm text-[#5E6B63] dark:text-[#98A69D] max-w-md mx-auto leading-relaxed">
                {isEn
                  ? `Complete any goal to at least ${HALL_OF_FAME_MIN_PCT}% while keeping its cat well-fed, then choose "End Tracking & Archive to Hall of Fame".`
                  : `เมื่อทำเป้าหมายใดได้ตั้งแต่ ${HALL_OF_FAME_MIN_PCT}% ขึ้นไปและดูแลให้น้องแมวอิ่มแข็งแรง คุณสามารถกด "จบเป้า / ส่งเข้า Hall of Fame" เพื่อเก็บน้องไว้เป็นความภูมิใจได้ที่นี่`}
              </p>
              <button
                type="button"
                onClick={() => setSanctuaryTab('active')}
                className="min-h-[42px] px-4 rounded-xl bg-[#2F6B4F] text-white text-xs font-semibold hover:bg-[#25573F]"
              >
                {isEn ? 'Back to Active Sanctuary' : 'กลับไปดูแลน้องในบ้านแมว'}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {hallOfFameCats.map((cat) => {
                const dim = DIMENSION_MAP[cat.dimension];
                const coatMeta = CAT_COATS[cat.coat];
                const stage = getCatStageInfo(cat.xp);
                const linkedGoal = goals.find((g) => g.id === cat.goalId);
                return (
                  <article
                    key={cat.id}
                    className="rounded-3xl bg-white dark:bg-[#17211C] border-2 border-amber-400/45 p-4 flex flex-col justify-between gap-3 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <span
                          className="text-[11px] font-semibold"
                          style={{ color: dim.accentHex }}
                        >
                          {isEn ? dim.labelEn : dim.labelTh}
                        </span>
                        <h3 className="text-base font-semibold truncate">{cat.name}</h3>
                        <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] break-words">
                          {isEn ? coatMeta.breedEn : coatMeta.breedTh} ·{' '}
                          {isEn ? stage.labelEn : stage.labelTh}
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100 dark:bg-amber-900/45 text-amber-800 dark:text-amber-300 text-[11px] font-mono-num font-bold whitespace-nowrap shrink-0">
                        <Trophy className="w-3 h-3 shrink-0" />
                        <span>{cat.hallOfFameFinalPct ?? 100}%</span>
                      </span>
                    </div>

                    <div className="rounded-2xl bujo-dots bg-gradient-to-b from-[#FFFDF5] to-[#FAF1D6] dark:from-[#1B1912] dark:to-[#131814] border border-amber-400/25 py-4 flex items-center justify-center">
                      <CatSvg
                        coat={cat.coat}
                        stage={stage.stage}
                        animState="happy"
                        chubby={isCatChubby(cat)}
                        variantSeed={cat.id}
                        size={112}
                      />
                    </div>

                    <div className="space-y-1.5 text-xs">
                      <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                        {isEn ? 'Achieved Goal:' : 'เป้าหมายที่พิชิตสำเร็จ:'}
                      </div>
                      <div className="font-semibold leading-snug">
                        {cat.hallOfFameGoalTitle || linkedGoal?.title || cat.goalTitle}
                      </div>
                      {cat.hallOfFameAt && (
                        <div className="text-[11px] font-mono-num text-[#5E6B63] dark:text-[#98A69D]">
                          {isEn ? 'Inducted: ' : 'เข้าหอเกียรติยศเมื่อ: '}
                          {cat.hallOfFameAt}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2 pt-2 border-t border-black/6 dark:border-white/8">
                      {onShareCat && (
                        <button
                          type="button"
                          onClick={() => onShareCat(cat)}
                          className="min-h-[38px] px-3 rounded-xl border border-black/10 dark:border-white/12 text-xs font-medium inline-flex items-center gap-1.5 hover:border-[#2F6B4F]"
                        >
                          <Share2 className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D]" />
                          <span>{isEn ? 'Share' : 'แชร์'}</span>
                        </button>
                      )}
                      {linkedGoal && onOpenGoalCompletion && (
                        <button
                          type="button"
                          onClick={() => onOpenGoalCompletion(linkedGoal.id)}
                          className="flex-1 min-h-[38px] px-3 rounded-xl bg-[#2F6B4F]/10 text-[#2F6B4F] dark:text-[#7AC49D] text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-[#2F6B4F]/18"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>{isEn ? 'Renew & Level Up' : 'ต่ออายุ / เพิ่มเป้าใหม่'}</span>
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* Retired Cats that ended tracking without Hall of Fame honor */}
          {retiredCats.length > 0 && (
            <div className="rounded-3xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-4 sm:p-5 space-y-3">
              <div>
                <h3 className="text-sm font-semibold text-[#5E6B63] dark:text-[#98A69D]">
                  {isEn
                    ? `Ended Tracking — Did Not Qualify for Hall of Fame (${retiredCats.length})`
                    : `สิ้นสุดการติดตามแล้ว (ไม่ได้รับเกียรติเข้า Hall of Fame · ${retiredCats.length})`}
                </h3>
                <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] mt-0.5">
                  {isEn
                    ? `These goals ended below ${HALL_OF_FAME_MIN_PCT}% or while their cat was hungry. You can renew any goal to invite them back home and try again.`
                    : `เป้าหมายเหล่านี้จบลงขณะทำได้ไม่ถึง ${HALL_OF_FAME_MIN_PCT}% หรือน้องแมวกำลังหิว หากอยากลองใหม่สามารถกด "ต่ออายุทำต่อ" เพื่อรับน้องกลับบ้านได้เสมอ`}
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {retiredCats.map((cat) => {
                  const linkedGoal = goals.find((g) => g.id === cat.goalId);
                  return (
                    <div
                      key={cat.id}
                      className="rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 p-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">{cat.name}</div>
                        <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] truncate">
                          {linkedGoal?.title || cat.goalTitle} ·{' '}
                          <span className="font-mono-num">{cat.hallOfFameFinalPct ?? 0}%</span>
                        </div>
                      </div>
                      {linkedGoal && onOpenGoalCompletion && (
                        <button
                          type="button"
                          onClick={() => onOpenGoalCompletion(linkedGoal.id)}
                          className="min-h-[34px] px-3 rounded-xl bg-white dark:bg-[#17211C] border border-black/12 dark:border-white/15 text-[11px] font-medium hover:border-[#2F6B4F] shrink-0"
                        >
                          {isEn ? 'Renew Goal' : 'ต่ออายุทำต่อ'}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      ) : (
        <>
      {/* Runaway Cats Alert Banner (After cat ran away) */}
      {runawayCats.length > 0 && (
        <section
          aria-label={isEn ? 'Runaway Cat Alert' : 'แจ้งเตือนน้องแมวหนีออกจากบ้าน'}
          className="rounded-3xl bg-rose-50/90 dark:bg-rose-950/35 border border-rose-300/60 dark:border-rose-800/50 p-4 sm:p-5 space-y-3"
        >
          {runawayCats.map((cat) => {
            const linkedGoal = goals.find((g) => g.id === cat.goalId);
            return (
              <div key={cat.id} className="flex flex-col gap-3">
                <div className="flex items-start justify-between gap-2.5 w-full">
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <div className="w-10 h-10 rounded-2xl bg-rose-500/15 text-rose-700 dark:text-rose-300 flex items-center justify-center shrink-0 text-lg mt-0.5">
                      🐾
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-rose-700 dark:text-rose-300">
                        {isEn
                          ? `${cat.name} wandered away because they were hungry!`
                          : `แจ้งเตือน: ${cat.name} ผอมหิวจนแอบหนีออกจากบ้านไปแล้ว!`}
                      </div>
                      <p className="text-sm font-medium mt-1 leading-relaxed break-words">
                        {isEn ? (
                          <>
                            Log any progress on{' '}
                            <strong>&ldquo;{linkedGoal?.title || cat.goalTitle}&rdquo;</strong> to
                            call {cat.name} straight back home.
                          </>
                        ) : (
                          <>
                            เพียงกลับไปเพิ่มความคืบหน้าในเป้าหมาย{' '}
                            <strong>&ldquo;{linkedGoal?.title || cat.goalTitle}&rdquo;</strong>{' '}
                            น้อง {cat.name} จะรีบวิ่งกลับมาบ้านพร้อมความสุขทันทีนะ
                          </>
                        )}
                      </p>
                    </div>
                  </div>
                  {onDismissRunawayAlert && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDismissRunawayAlert(cat.id);
                      }}
                      aria-label={isEn ? 'Dismiss alert for today' : 'ปิดการแจ้งเตือนนี้สำหรับวันนี้'}
                      className="min-h-[38px] min-w-[38px] rounded-xl text-rose-700/75 dark:text-rose-300/80 hover:bg-rose-500/15 flex items-center justify-center shrink-0 -mt-1 -mr-1 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onNavigateGoals(cat.goalId)}
                    className="min-h-[40px] px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
                  >
                    {isEn ? 'Log Progress to Call Home →' : 'เพิ่ม Progress เรียกน้องกลับ →'}
                  </button>
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* Pre-Runaway Hungry Warning Banner (Before cat runs away) */}
      {warningHungryCats.length > 0 && (
        <section
          aria-label={isEn ? 'Hungry Cat Warning' : 'แจ้งเตือนก่อนน้องแมวหนี'}
          className="rounded-3xl bg-amber-50/90 dark:bg-amber-950/35 border border-amber-300/60 dark:border-amber-800/50 p-4 sm:p-5 space-y-3"
        >
          {warningHungryCats.map((cat) => {
            const care = getCatCareStatus(cat, todayKey);
            const linkedGoal = goals.find((g) => g.id === cat.goalId);
            return (
              <div key={cat.id} className="flex flex-col gap-3">
                <div className="flex items-start justify-between gap-2.5 w-full">
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <div className="w-10 h-10 rounded-2xl bg-amber-500/15 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0 mt-0.5">
                      <AlertTriangle className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-amber-800 dark:text-amber-300">
                        {isEn
                          ? `Warning: ${cat.name} is getting thin & hungry (${care.daysUntilRunaway}d before wandering off)`
                          : `เตือนก่อนน้องหนี: ${cat.name} เริ่มผอมและหิวมากแล้ว (อีก ${care.daysUntilRunaway} วันน้องอาจหนีเที่ยว)`}
                      </div>
                      <p className="text-sm font-medium mt-1 leading-relaxed break-words">
                        {isEn ? (
                          <>
                            Update{' '}
                            <strong>&ldquo;{linkedGoal?.title || cat.goalTitle}&rdquo;</strong> or
                            feed {cat.name} to keep them happy at home.
                          </>
                        ) : (
                          <>
                            รีบอัปเดตเป้าหมาย{' '}
                            <strong>&ldquo;{linkedGoal?.title || cat.goalTitle}&rdquo;</strong>{' '}
                            หรือให้อาหาร {cat.name} ก่อนน้องจะหิวจนหนีไปนะ
                          </>
                        )}
                      </p>
                    </div>
                  </div>
                  {onDismissRunawayAlert && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDismissRunawayAlert(cat.id);
                      }}
                      aria-label={isEn ? 'Dismiss alert for today' : 'ปิดการแจ้งเตือนนี้สำหรับวันนี้'}
                      className="min-h-[38px] min-w-[38px] rounded-xl text-amber-800/75 dark:text-amber-200/80 hover:bg-amber-500/15 flex items-center justify-center shrink-0 -mt-1 -mr-1 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCatId(cat.id);
                      setCatCardMode('large');
                      detailCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    }}
                    className="min-h-[38px] px-3.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold"
                  >
                    {isEn ? 'Feed Now' : 'ดูและให้อาหาร'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigateGoals(cat.goalId)}
                    className="min-h-[38px] px-3.5 rounded-xl bg-white dark:bg-[#17211C] border border-black/12 dark:border-white/15 text-xs font-medium"
                  >
                    {isEn ? 'Go to Goal' : 'ไปทำเป้าหมาย'}
                  </button>
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* Assistant Challenge Prompt if any cat became chubby/overfed */}
      {chubbyCatsNeedingPrompt.length > 0 && (
        <section
          aria-label={isEn ? 'Goal Upgrade Suggestion' : 'คำแนะนำจากผู้ช่วยเรื่องเป้าหมาย'}
          className="rounded-3xl bg-[#FFF6E9] dark:bg-[#262015] border border-[#D9822B]/35 p-4 sm:p-5 space-y-3"
        >
          {chubbyCatsNeedingPrompt.map((chubbyCat) => {
            const linkedGoal = goals.find((g) => g.id === chubbyCat.goalId);
            return (
              <div key={chubbyCat.id} className="flex flex-col gap-3">
                <div className="flex items-start gap-3 w-full">
                  <div className="w-10 h-10 rounded-2xl bg-[#D9822B]/15 text-[#C26D27] flex items-center justify-center shrink-0 mt-0.5">
                    <TrendingUp className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-[#C26D27]">
                      {isEn
                        ? 'Your cat is getting pleasantly chubby!'
                        : 'ผู้ช่วยสังเกตว่าน้องเริ่มอ้วนตุ้ยนุ้ยแล้ว!'}
                    </div>
                    <p className="text-sm font-medium mt-1 leading-relaxed break-words">
                      {isEn ? (
                        <>
                          {chubbyCat.name} earned so many rewards from{' '}
                          <strong>&ldquo;{linkedGoal?.title || chubbyCat.goalTitle}&rdquo;</strong>.
                          Ready to gently level up this goal?
                        </>
                      ) : (
                        <>
                          {chubbyCat.name} ได้รับรางวัลจากเป้าหมาย{' '}
                          <strong>&ldquo;{linkedGoal?.title || chubbyCat.goalTitle}&rdquo;</strong>{' '}
                          เยอะจนอ้วนกลมเลย อยากลองปรับเป้าหมายให้ท้าทายขึ้นไหม?
                        </>
                      )}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {linkedGoal && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          onChallengeGoalUpgrade(linkedGoal.id);
                          onActionToast?.(
                            isEn ? 'Goal target leveled up +25%' : 'ปรับเป้าหมายท้าทายขึ้น +25% แล้ว',
                            linkedGoal.title
                          );
                        }}
                        className="min-h-[38px] px-3.5 rounded-xl bg-[#2F6B4F] text-white text-xs font-medium hover:bg-[#25573F]"
                      >
                        {isEn ? 'Level Up +25%' : 'เพิ่มความท้าทาย +25%'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onEditGoal(linkedGoal)}
                        className="min-h-[38px] px-3.5 rounded-xl bg-white dark:bg-[#17211C] border border-black/12 dark:border-white/15 text-xs font-medium"
                      >
                        {isEn ? 'Edit Target' : 'ปรับเป้าหมายเอง'}
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => onDismissChubbyChallenge(chubbyCat.id)}
                    className="min-h-[38px] px-3 rounded-xl text-xs text-[#5E6B63] dark:text-[#98A69D] hover:bg-black/5 dark:hover:bg-white/5"
                  >
                    {isEn ? 'Later' : 'ไว้ทีหลัง'}
                  </button>
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* Context-Aware Customize Mode Banner for Cat Sanctuary */}
      {customizeMode && (
        <section
          aria-label={isEn ? 'Customize Cattery Screen' : 'โหมดแก้ไขหน้าจอบ้านแมว'}
          className="rounded-3xl border-2 border-[#2F6B4F]/45 bg-[#2F6B4F]/[0.06] dark:bg-[#2F6B4F]/15 p-4 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[#1A2620] dark:text-white">
                {isEn ? 'Customize Cat House Screen' : 'โหมดแก้ไขหน้าจอ · บ้านแมวของฉัน'}
              </h2>
              <p className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
                {isEn
                  ? 'Show, hide, or reorder sections, or drag cats directly inside the room scene.'
                  : 'ซ่อน แสดง หรือจัดเรียงส่วนต่างๆ ในหน้าบ้านแมว (และลากจัดตำแหน่งน้องแมวในห้องได้ทันที)'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {onResetCatPositions && (
                <button
                  type="button"
                  onClick={() => {
                    onResetCatPositions('room');
                    onResetCatPositions('garden');
                    onActionToast?.(
                      isEn ? 'Reset cat positions' : 'รีเซ็ตตำแหน่งน้องแมวเรียบร้อยแล้ว'
                    );
                  }}
                  className="min-h-[34px] px-2.5 rounded-xl border border-black/10 dark:border-white/15 bg-white dark:bg-[#17211C] text-xs font-medium hover:border-[#2F6B4F]"
                >
                  {isEn ? 'Reset Cat Spots' : 'จัดตำแหน่งแมวใหม่'}
                </button>
              )}
              {onResetLayout && (
                <button
                  type="button"
                  onClick={onResetLayout}
                  className="min-h-[34px] px-2.5 rounded-xl border border-black/10 dark:border-white/15 bg-white dark:bg-[#17211C] text-xs font-medium inline-flex items-center gap-1 hover:border-[#2F6B4F]"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Reset' : 'รีเซ็ต'}</span>
                </button>
              )}
              {onExitCustomizeMode && (
                <button
                  type="button"
                  onClick={onExitCustomizeMode}
                  className="min-h-[34px] px-3 rounded-xl bg-[#2F6B4F] text-white text-xs font-semibold hover:bg-[#25573F]"
                >
                  {isEn ? 'Done' : 'เสร็จสิ้น'}
                </button>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            {catterySections.map((sec, idx) => {
              const label = CATTERY_SECTION_LABELS[sec.id];
              return (
                <div
                  key={sec.id}
                  className={`flex items-center justify-between gap-2 px-3 py-2 rounded-2xl border transition-colors ${
                    sec.visible
                      ? 'bg-white dark:bg-[#17211C] border-black/10 dark:border-white/12'
                      : 'bg-black/[0.03] dark:bg-white/[0.03] border-dashed border-black/15 dark:border-white/15 opacity-65'
                  }`}
                >
                  <span className="text-xs font-medium truncate">
                    {label ? (isEn ? label.en : label.th) : sec.id}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    {onMoveSection && (
                      <>
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => onMoveSection(sec.id, 'up')}
                          aria-label={isEn ? 'Move up' : 'เลื่อนขึ้น'}
                          className="min-h-[30px] min-w-[30px] rounded-lg border border-black/10 dark:border-white/12 flex items-center justify-center disabled:opacity-30 hover:border-[#2F6B4F]"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === catterySections.length - 1}
                          onClick={() => onMoveSection(sec.id, 'down')}
                          aria-label={isEn ? 'Move down' : 'เลื่อนลง'}
                          className="min-h-[30px] min-w-[30px] rounded-lg border border-black/10 dark:border-white/12 flex items-center justify-center disabled:opacity-30 hover:border-[#2F6B4F]"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                    {onToggleSection && (
                      <button
                        type="button"
                        onClick={() => onToggleSection(sec.id)}
                        aria-label={
                          sec.visible
                            ? isEn
                              ? 'Hide section'
                              : 'ซ่อนส่วนนี้'
                            : isEn
                            ? 'Show section'
                            : 'แสดงส่วนนี้'
                        }
                        className={`min-h-[30px] px-2.5 rounded-lg text-[11px] font-medium inline-flex items-center gap-1 transition-colors ${
                          sec.visible
                            ? 'bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D]'
                            : 'bg-black/8 dark:bg-white/10 text-[#5E6B63] dark:text-[#98A69D]'
                        }`}
                      >
                        {sec.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                        <span>{sec.visible ? (isEn ? 'Shown' : 'แสดง') : (isEn ? 'Hidden' : 'ซ่อน')}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Configurable Active Sanctuary Sections (Room Scene, Active Secret Buffs, Cat Care Card) */}
      {catterySections.map((sec) => {
        if (!sec.visible) return null;

        if (sec.id === 'roomScene') {
          return (
            <div key="roomScene" ref={livingRoomRef} data-tour="cat-living-room" className="scroll-mt-20">
              <CatLivingRoom
                cats={activeCats}
                selectedCatId={activeCat?.id || ''}
                onSelectCat={handleLivingRoomSelect}
                onMoveCatPosition={onMoveCatPosition}
                onResetCatPositions={onResetCatPositions}
                pettedCatId={pettedRoomCatId}
                speechBubble={speechBubble}
                placedItems={placedRoomItems}
                sparkleItemId={sparkleItemId}
                shopCoins={availableMilestoneCoins}
                onOpenShop={() => setShowShopModal(true)}
                language={language}
              />
            </div>
          );
        }

        if (sec.id === 'secretBuffs') {
          if (unlockedSecretCats.length === 0) return null;
          return (
            <section
              key="secretBuffs"
              aria-label={isEn ? 'Secret Cat Buffs & Shared Treats' : 'บัฟพิเศษจากแมวซีเคร็ตและแต้มขนมส่วนกลาง'}
              className="rounded-2xl bg-gradient-to-r from-[#FFF9ED] via-[#FAF8F4] to-[#F2F8F4] dark:from-[#211E15] dark:via-[#17211C] dark:to-[#131C18] border border-amber-400/35 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2"
            >
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300 shrink-0">
                  <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  <span>
                    {isEn
                      ? `Active Buffs (${unlockedSecretCats.length})`
                      : `สกิลแมวซีเคร็ต (${unlockedSecretCats.length})`}
                  </span>
                </span>

                <div className="flex flex-wrap items-center gap-1.5">
                  {unlockedSecretCats.map((sc) => {
                    const meta = sc.secretId ? SECRET_CAT_MAP[sc.secretId] : null;
                    if (!meta) return null;
                    return (
                      <button
                        key={sc.id}
                        type="button"
                        onClick={() => {
                          setSelectedCatId(sc.id);
                          setCatCardMode('large');
                          detailCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        }}
                        className="min-h-[28px] px-2.5 rounded-xl bg-white/90 dark:bg-[#17211C]/90 border border-amber-400/40 text-[11px] font-medium text-[#1A2620] dark:text-[#EDF2EE] hover:border-[#2F6B4F] inline-flex items-center gap-1 transition-colors"
                      >
                        <span aria-hidden="true">✨</span>
                        <span className="font-semibold">{sc.name}:</span>
                        <span className="text-[#2F6B4F] dark:text-[#7AC49D]">
                          {isEn ? meta.buffShortEn : meta.buffShortTh}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white/90 dark:bg-[#17211C]/90 border border-amber-400/35 text-xs font-mono-num font-semibold text-[#C26D27] shrink-0">
                <Cookie className="w-3.5 h-3.5 shrink-0" />
                <span>{sharedTreats.toLocaleString(locale)}</span>
                <span className="text-[10px] font-sans font-normal text-[#5E6B63] dark:text-[#98A69D]">
                  {isEn ? 'Shared Treats' : 'ขนมส่วนกลาง'}
                </span>
              </div>
            </section>
          );
        }

        if (sec.id !== 'catDetailCard') return null;

        return (
          <React.Fragment key="catDetailCard">
      {/* Single Unified Cat Card: Switch effortlessly between Crisp Compact Card & Large Showcase + Compact Health Bars */}
      {activeCat && stageInfo ? (
        <div
          ref={detailCardRef}
          onTouchStart={handleDetailSwipeStart}
          onTouchEnd={handleDetailSwipeEnd}
          className="space-y-2.5 scroll-mt-20"
        >
          {/* Compact Top Toolbar: Status Filter + Cat Stepper + Card Size Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10">
            <div className="flex items-center gap-2 min-w-0">
              {displayCats.length > 1 && (
                <button
                  type="button"
                  onClick={() => handleStepActiveCat(-1)}
                  aria-label={isEn ? 'Previous cat' : 'ดูน้องแมวตัวก่อนหน้า'}
                  className="min-h-[34px] min-w-[34px] rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 flex items-center justify-center hover:border-[#2F6B4F] shrink-0"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
              )}
              <div className="min-w-0">
                <div className="text-xs font-semibold truncate">
                  {activeCat.unlocked
                    ? activeCat.name
                    : isEn
                    ? 'Mystery Cat'
                    : 'น้องแมวปริศนา'}{' '}
                  {displayCats.length > 1 && (
                    <span className="font-mono-num text-[#5E6B63] dark:text-[#98A69D] font-normal">
                      ({activeCatIndex + 1}/{displayCats.length})
                    </span>
                  )}
                </div>
              </div>
              {displayCats.length > 1 && (
                <button
                  type="button"
                  onClick={() => handleStepActiveCat(1)}
                  aria-label={isEn ? 'Next cat' : 'ดูน้องแมวตัวถัดไป'}
                  className="min-h-[34px] min-w-[34px] rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 flex items-center justify-center hover:border-[#2F6B4F] shrink-0"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5 ml-auto max-w-full">
              {/* Short Status Filter Controls */}
              <div
                role="group"
                aria-label={isEn ? 'Filter cats by status' : 'กรองสถานะน้องแมว'}
                className="inline-flex items-center p-0.5 rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 shrink-0"
              >
                <button
                  type="button"
                  onClick={() => setStatusFilter('all')}
                  className={`min-h-[30px] px-2 rounded-lg text-[11px] font-medium whitespace-nowrap transition-colors ${
                    statusFilter === 'all'
                      ? 'bg-white dark:bg-[#17211C] text-[#1A2620] dark:text-white shadow-xs'
                      : 'text-[#5E6B63] dark:text-[#98A69D]'
                  }`}
                >
                  {isEn ? `All (${activeCats.length})` : `ทั้งหมด (${activeCats.length})`}
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFilter('hungry')}
                  disabled={hungryActiveCats.length === 0}
                  className={`min-h-[30px] px-2 rounded-lg text-[11px] font-medium whitespace-nowrap transition-colors ${
                    statusFilter === 'hungry'
                      ? 'bg-rose-600 text-white shadow-xs'
                      : hungryActiveCats.length > 0
                      ? 'text-rose-700 dark:text-rose-300'
                      : 'text-[#5E6B63]/50 dark:text-[#98A69D]/50 cursor-not-allowed'
                  }`}
                >
                  {isEn
                    ? `Hungry (${hungryActiveCats.length})`
                    : `หิว (${hungryActiveCats.length})`}
                </button>
                {chubbyActiveCats.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setStatusFilter('chubby')}
                    className={`min-h-[30px] px-2 rounded-lg text-[11px] font-medium whitespace-nowrap transition-colors ${
                      statusFilter === 'chubby'
                        ? 'bg-[#C26D27] text-white shadow-xs'
                        : 'text-[#C26D27] dark:text-[#F0B45A]'
                    }`}
                  >
                    {isEn
                      ? `Chubby (${chubbyActiveCats.length})`
                      : `อ้วน (${chubbyActiveCats.length})`}
                  </button>
                )}
              </div>

              {/* Segmented Mode Switch: Compact Card vs Full-Body Card */}
              <div
                role="group"
                aria-label={isEn ? 'Cat card view mode' : 'รูปแบบการ์ดน้องแมว'}
                className="inline-flex items-center p-0.5 rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 shrink-0"
              >
                <button
                  type="button"
                  onClick={() => setCatCardMode('compact')}
                  className={`min-h-[30px] px-2 rounded-lg text-[11px] font-medium inline-flex items-center gap-1 transition-colors whitespace-nowrap ${
                    catCardMode === 'compact'
                      ? 'bg-white dark:bg-[#17211C] text-[#1A2620] dark:text-white shadow-xs'
                      : 'text-[#5E6B63] dark:text-[#98A69D] hover:text-[#1A2620] dark:hover:text-white'
                  }`}
                >
                  <Minimize2 className="w-3 h-3 shrink-0" />
                  <span>{isEn ? 'Compact' : 'การ์ดเล็ก'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCatCardMode('large')}
                  className={`min-h-[30px] px-2 rounded-lg text-[11px] font-medium inline-flex items-center gap-1 transition-colors whitespace-nowrap ${
                    catCardMode === 'large'
                      ? 'bg-[#2F6B4F] text-white shadow-xs'
                      : 'text-[#5E6B63] dark:text-[#98A69D] hover:text-[#1A2620] dark:hover:text-white'
                  }`}
                >
                  <Maximize2 className="w-3 h-3 shrink-0" />
                  <span>{isEn ? 'Full Body' : 'การ์ดใหญ่'}</span>
                </button>
              </div>
            </div>
          </div>

          {catCardMode === 'compact' ? (
            /* === COMPACT QUICK-VIEW CAT CARD (Full-Width Balanced Text, Zero Cramping) === */
            (() => {
              const dimMeta = DIMENSION_MAP[activeCat.dimension];
              const coatMeta = CAT_COATS[activeCat.coat];
              const goalPct = activeGoal
                ? Math.min(
                    100,
                    Math.round((activeGoal.currentProgress / Math.max(1, activeGoal.totalTarget)) * 100)
                  )
                : 0;
              const snackCost = FOOD_PORTIONS.snack.cost;

              return (
                <section className="rounded-3xl border border-[#2F6B4F]/25 dark:border-[#7AC49D]/25 bg-white dark:bg-[#17211C] p-3.5 sm:p-4 shadow-xs space-y-3 overflow-hidden">
                  {/* Top Summary Row: Avatar on Left, Full-Width Identity & Inline Expand on Right */}
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      onClick={() => setCatCardMode('large')}
                      title={isEn ? 'Open full cat card & health charts' : 'ขยายดูรูปแมวใหญ่และชาร์ตสุขภาพ'}
                      className="w-14 h-14 rounded-2xl bujo-dots bg-[#FAF6EC] dark:bg-[#111915] border border-black/8 dark:border-white/10 flex items-center justify-center shrink-0 hover:border-[#2F6B4F] transition-colors relative"
                    >
                      {activeCatCare?.isRunaway ? (
                        <span className="text-2xl" aria-hidden="true">
                          🐾
                        </span>
                      ) : (
                        <CatSvg
                          coat={activeCat.coat}
                          stage={stageInfo.stage}
                          animState={effectiveAnim}
                          chubby={activeCatChubby}
                          plumpness={activeCatPlumpness}
                          thin={Boolean(activeCatCare?.isThin)}
                          locked={!activeCat.unlocked}
                          variantSeed={activeCat.id}
                          secretId={activeCat.secretId}
                          size={50}
                        />
                      )}
                    </button>

                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex flex-wrap items-baseline gap-x-1.5 min-w-0 flex-1">
                          <h2 className="text-sm sm:text-base font-bold text-[#1A2620] dark:text-white leading-snug truncate">
                            {activeCat.unlocked
                              ? activeCat.name
                              : isEn
                              ? 'Mystery Cat (Locked)'
                              : 'น้องแมวปริศนา'}
                          </h2>
                          {activeCat.unlocked && (
                            <span
                              className={`text-xs font-semibold whitespace-nowrap ${
                                activeCatCare?.isRunaway || activeCatCare?.isThin
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : activeCatPlumpness >= 0.72
                                  ? 'text-[#C26D27]'
                                  : 'text-[#2F6B4F] dark:text-[#7AC49D]'
                              }`}
                            >
                              ·{' '}
                              {activeCatCare?.isRunaway
                                ? isEn
                                  ? 'Wandered Away'
                                  : 'แอบหนีเที่ยว'
                                : activeCatBodyLabel}
                            </span>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => setCatCardMode('large')}
                          className="min-h-[30px] px-2.5 rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/10 dark:border-white/12 text-[11px] font-semibold text-[#2F6B4F] dark:text-[#7AC49D] hover:border-[#2F6B4F] inline-flex items-center gap-1 shrink-0 whitespace-nowrap"
                        >
                          <Maximize2 className="w-3 h-3 shrink-0" />
                          <span className="hidden sm:inline">
                            {isEn ? 'Big View & Charts' : 'ภาพใหญ่ & ชาร์ต'}
                          </span>
                          <span className="sm:hidden">{isEn ? 'Expand' : 'ภาพใหญ่'}</span>
                        </button>
                      </div>

                      <div className="text-xs text-[#5E6B63] dark:text-[#98A69D] flex flex-wrap items-center gap-x-1.5 gap-y-0.5 leading-snug">
                        {activeCat.isSecret && activeSecretMeta ? (
                          <>
                            <Sparkles className="w-3 h-3 text-amber-500 shrink-0" />
                            <span className="font-semibold text-amber-700 dark:text-amber-300">
                              {isEn ? 'Secret Cat' : 'สายพันธุ์พิเศษ'}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="min-w-0">
                              {isEn ? activeSecretMeta.breedEn : activeSecretMeta.breedTh}
                            </span>
                          </>
                        ) : (
                          <>
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: dimMeta.accentHex }}
                            />
                            <span className="font-medium text-[#3C4A42] dark:text-[#C5D2CA]">
                              {isEn ? dimMeta.labelEn : dimMeta.labelTh}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="min-w-0">
                              {activeCat.unlocked
                                ? `${isEn ? coatMeta.breedEn : coatMeta.breedTh} (${isEn ? stageInfo.labelEn : stageInfo.labelTh})`
                                : isEn
                                ? 'Log 1st progress to reveal'
                                : 'บันทึกความคืบหน้าครั้งแรกเพื่อปลดล็อค'}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Runaway Alert Notice if Away */}
                  {activeCatCare?.isRunaway && (
                    <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/50 p-2.5 text-xs text-rose-900 dark:text-rose-200 flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                      <span className="leading-relaxed">
                        {isEn
                          ? `${activeCat.name} wandered off because this goal had no progress for too long. Log any new progress to bring them straight back home!`
                          : `${activeCat.name} หิวจนแอบหนีเที่ยว — เพียงกลับไปบันทึกความคืบหน้าในเป้าหมายนี้ น้องจะรีบวิ่งกลับมาบ้านทันที!`}
                      </span>
                    </div>
                  )}

                  {/* Clean Full-Width Passive Skill (Secret Cat) OR Linked Goal Box */}
                  {activeCat.isSecret && activeSecretMeta && activeBondingInfo ? (
                    <div className="rounded-2xl bg-gradient-to-br from-[#FFF9ED] to-[#F3F8F5] dark:from-[#221E14] dark:to-[#131C18] border border-amber-400/35 p-3 space-y-2">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-amber-800 dark:text-amber-300 inline-flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                          <span>{isEn ? 'Passive Skill' : 'สกิลติดตัว'}</span>
                        </span>
                        <span className="text-[11px] font-medium text-[#2F6B4F] dark:text-[#7AC49D]">
                          {isEn ? 'Never gets hungry' : 'อารมณ์ดีเสมอ · ไม่หิวโซ'}
                        </span>
                      </div>
                      <p className="text-xs font-medium text-[#1A2620] dark:text-[#EDF2EE] leading-relaxed">
                        {isEn ? activeSecretMeta.buffEn : activeSecretMeta.buffTh}
                      </p>
                      <div className="space-y-1 pt-0.5">
                        <div className="flex items-center justify-between text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                          <span>
                            {isEn ? 'Bonding' : 'ความสนิท'} Lv.{activeBondingInfo.level} ·{' '}
                            {isEn ? activeBondingInfo.titleEn : activeBondingInfo.titleTh}
                          </span>
                          <span className="font-mono-num font-semibold text-[#2F6B4F] dark:text-[#7AC49D]">
                            {activeBondingInfo.pct}%
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-amber-500 transition-all"
                            style={{ width: `${activeBondingInfo.pct}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-2xl bg-[#FAF8F4] dark:bg-white/[0.04] border border-black/8 dark:border-white/10 p-3 space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[#1A2620] dark:text-white flex items-center gap-1.5 min-w-0 flex-1">
                          <Target className="w-3.5 h-3.5 shrink-0" style={{ color: dimMeta.accentHex }} />
                          <span className="truncate">
                            {isEn ? 'Goal: ' : 'เป้าหมาย: '}
                            {activeGoal?.title || activeCat.goalTitle}
                          </span>
                        </span>
                        {activeGoal && (
                          <span className="font-mono-num text-xs font-bold text-[#2F6B4F] dark:text-[#7AC49D] shrink-0">
                            {goalPct}%
                          </span>
                        )}
                      </div>
                      {activeGoal && (
                        <>
                          <div className="h-1.5 rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all"
                              style={{ width: `${goalPct}%`, backgroundColor: dimMeta.accentHex }}
                            />
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[11px] text-[#5E6B63] dark:text-[#98A69D] font-mono-num">
                            <span>
                              {activeGoal.currentProgress.toLocaleString(locale)} /{' '}
                              {activeGoal.totalTarget.toLocaleString(locale)} {activeGoal.unit}
                            </span>
                            <span>
                              {isEn
                                ? `Daily ${activeGoal.dailyTarget.toLocaleString(locale)} ${activeGoal.unit}`
                                : `เป้ารายวัน ${activeGoal.dailyTarget.toLocaleString(locale)} ${activeGoal.unit}`}
                            </span>
                          </div>
                        </>
                      )}
                    </div>
                  )}

                  {/* Quick Summary Metrics + Crisp Balanced Actions */}
                  {activeCat.unlocked && !activeCatCare?.isRunaway ? (
                    <>
                      <div className="grid grid-cols-3 gap-2 text-center">
                        <div className="rounded-xl bg-[#FAF8F4] dark:bg-white/[0.04] border border-black/6 dark:border-white/10 py-1.5 px-2">
                          <div className="text-[10px] text-[#5E6B63] dark:text-[#98A69D]">
                            {activeCat.isSecret
                              ? isEn
                                ? 'Bonding'
                                : 'ความสนิท'
                              : isEn
                              ? 'Growth XP'
                              : 'พลังเติบโต'}
                          </div>
                          <div className="text-xs font-mono-num font-semibold text-[#2F6B4F] dark:text-[#7AC49D]">
                            {activeCat.isSecret && activeBondingInfo
                              ? `Lv.${activeBondingInfo.level}`
                              : `${activeCat.xp} XP`}
                          </div>
                        </div>
                        <div className="rounded-xl bg-[#FAF8F4] dark:bg-white/[0.04] border border-black/6 dark:border-white/10 py-1.5 px-2">
                          <div className="text-[10px] text-[#5E6B63] dark:text-[#98A69D]">
                            {activeCat.isSecret
                              ? isEn
                                ? 'Mood'
                                : 'สถานะ'
                              : isEn
                              ? 'Fullness'
                              : 'ความอิ่ม'}
                          </div>
                          <div
                            className={`text-xs font-mono-num font-semibold ${
                              activeCat.isSecret
                                ? 'text-[#2F6B4F] dark:text-[#7AC49D]'
                                : activeCatCare?.isThin
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-[#C26D27]'
                            }`}
                          >
                            {activeCat.isSecret ? '✨ 100%' : `${activeCat.fullness}%`}
                          </div>
                        </div>
                        <div className="rounded-xl bg-[#FAF8F4] dark:bg-white/[0.04] border border-black/6 dark:border-white/10 py-1.5 px-2">
                          <div className="text-[10px] text-[#5E6B63] dark:text-[#98A69D]">
                            {activeCat.isSecret
                              ? isEn
                                ? 'Shared Treats'
                                : 'ขนมส่วนกลาง'
                              : isEn
                              ? 'Cat Food'
                              : 'อาหารคงเหลือ'}
                          </div>
                          <div className="text-xs font-mono-num font-semibold text-[#C26D27] inline-flex items-center justify-center gap-1">
                            {activeCat.isSecret ? (
                              <Cookie className="w-3 h-3 shrink-0" />
                            ) : (
                              <Fish className="w-3 h-3 shrink-0" />
                            )}
                            <span>{effectiveTreatBank.toLocaleString(locale)}</span>
                            {foodDeltaBadge && (
                              <span
                                key={foodDeltaBadge.id}
                                className="text-[10px] text-rose-600 dark:text-rose-400 font-bold"
                              >
                                -{foodDeltaBadge.amount}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {reactionText && (
                        <div className="text-xs font-medium text-[#2F6B4F] dark:text-[#86CEA6] bg-[#2F6B4F]/10 rounded-xl px-3 py-1.5">
                          {reactionText}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                        <button
                          type="button"
                          onClick={handlePet}
                          aria-label={isEn ? `Play with ${activeCat.name}` : `เล่นกับ ${activeCat.name}`}
                          className="min-h-[38px] px-3 rounded-xl bg-[#C44D6D] hover:bg-[#AD3E5C] text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                        >
                          <Heart className="w-3.5 h-3.5 fill-current shrink-0" />
                          <span>{isEn ? 'Play' : 'เล่นกับน้อง'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleFeed('snack')}
                          className={`min-h-[38px] px-3 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                            effectiveTreatBank >= snackCost
                              ? 'bg-[#FAF8F4] dark:bg-white/5 border-black/12 dark:border-white/15 hover:border-[#2F6B4F]'
                              : 'opacity-45 border-black/8 dark:border-white/10'
                          }`}
                        >
                          <Cookie className="w-3.5 h-3.5 text-[#C26D27] shrink-0" />
                          <span className="font-mono-num">
                            {isEn ? `Snack (-${snackCost})` : `ขนม (-${snackCost})`}
                          </span>
                        </button>
                        {!activeCat.isSecret && (
                          <button
                            type="button"
                            onClick={() => onNavigateGoals(activeCat.goalId)}
                            className="min-h-[38px] px-2.5 rounded-xl text-xs font-semibold text-[#2F6B4F] dark:text-[#7AC49D] hover:bg-[#2F6B4F]/10 ml-auto whitespace-nowrap"
                          >
                            {isEn ? 'Go to Goal →' : 'ไปเป้าหมาย →'}
                          </button>
                        )}
                      </div>
                    </>
                  ) : activeCatCare?.isRunaway ? (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => onNavigateGoals(activeCat.goalId)}
                        className="min-h-[38px] px-3.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <Target className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {isEn
                            ? 'Log Progress to Bring Home'
                            : 'ไปเพิ่ม Progress เรียกน้องกลับบ้าน'}
                        </span>
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] flex-1 min-w-[180px]">
                        {isEn
                          ? 'Log your first progress on this goal to reveal this mystery cat!'
                          : 'เริ่มบันทึกความคืบหน้าครั้งแรกของเป้าหมายนี้เพื่อปลดล็อคน้องแมวเลย'}
                      </p>
                      <button
                        type="button"
                        onClick={() => onNavigateGoals(activeCat.goalId)}
                        className="min-h-[36px] px-3.5 rounded-xl bg-[#2F6B4F] text-white text-xs font-medium shrink-0 whitespace-nowrap"
                      >
                        {isEn ? 'Unlock Now' : 'ไปปลดล็อค'}
                      </button>
                    </div>
                  )}
                </section>
              );
            })()
          ) : !activeCat.unlocked ? (
          <section className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-5 sm:p-6 space-y-5 overflow-hidden">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex-1 min-w-[160px]">
                <div className="text-xs text-[#5E6B63] dark:text-[#98A69D] break-words">
                  {isEn
                    ? `${DIMENSION_MAP[activeCat.dimension].labelEn} · Mystery Breed`
                    : `${DIMENSION_MAP[activeCat.dimension].labelTh} · สายพันธุ์ปริศนา`}
                </div>
                <h2 className="text-xl font-semibold mt-0.5 break-words">
                  {isEn ? 'Mystery Cat (Locked)' : 'น้องแมวปริศนา (รอปลดล็อค)'}
                </h2>
              </div>
              <span className="text-xs font-medium text-[#C26D27] whitespace-nowrap shrink-0">
                {isEn ? 'Not started yet' : 'ยังไม่เริ่มเป้าหมาย'}
              </span>
            </div>

            {/* Mystery Cat Stage with Food Counter */}
            <div className="rounded-3xl bujo-dots bg-[#FAF6EC] dark:bg-[#111915] border border-dashed border-black/15 dark:border-white/15 min-h-[240px] flex flex-col items-center justify-center p-5 text-center gap-3 relative overflow-hidden">
              <div className="absolute top-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white/90 dark:bg-[#17211C]/90 border border-black/8 dark:border-white/10 text-xs font-mono-num font-semibold text-[#C26D27]">
                <Fish className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {activeCatFood.toLocaleString(locale)} {isEn ? 'u' : 'หน่วย'}
                </span>
              </div>
              <CatSvg coat={activeCat.coat} stage={1} locked size={152} />
              <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] max-w-sm leading-relaxed">
                {isEn
                  ? 'Log your first progress on this goal to reveal this mystery cat and receive +30 exclusive cat food!'
                  : 'ลงมือทำและบันทึกความคืบหน้าครั้งแรกในเป้าหมายนี้ เพื่อเผยโฉมหน้าน้องแมวและรับอาหารเฉพาะตัว +30 หน่วย'}
              </p>
            </div>

            {/* Linked Goal Below Image */}
            <div className="rounded-2xl bg-[#FAF8F4] dark:bg-white/[0.04] border border-black/8 dark:border-white/10 p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex-1 min-w-0">
                  <div className="text-[11px] font-medium text-[#5E6B63] dark:text-[#98A69D] flex items-center gap-1">
                    <Target className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                    <span>{isEn ? 'Linked Goal' : 'เป้าหมายที่ดูแลอยู่'}</span>
                  </div>
                  <div className="text-sm font-semibold leading-snug mt-0.5 break-words">
                    {activeGoal?.title || activeCat.goalTitle}
                  </div>
                </div>
                <span className="text-xs font-mono-num font-bold text-[#5E6B63] dark:text-[#98A69D] whitespace-nowrap shrink-0">
                  0%
                </span>
              </div>
              <button
                type="button"
                onClick={() => onNavigateGoals(activeCat.goalId)}
                className="w-full min-h-[44px] rounded-2xl bg-[#2F6B4F] text-white text-sm font-medium hover:bg-[#25573F] transition-colors flex items-center justify-center gap-2"
              >
                <Target className="w-4 h-4" />
                <span>{isEn ? 'Log Progress to Unlock' : 'ไปบันทึกความคืบหน้าเพื่อปลดล็อค'}</span>
              </button>
            </div>
          </section>
        ) : (
          <section className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-4 sm:p-6 space-y-5 overflow-hidden">
            {/* Top Header: 2 clean horizontal rows (no vertical squeezing, cat visual sits directly underneath) */}
            <div className="space-y-2">
              {/* Row 1: Breed / Dimension label + Bonding / Stage status (flex-1 min-w-0) + Share button (shrink-0) */}
              <div className="flex items-start justify-between gap-2.5">
                <div className="flex-1 min-w-0 flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="text-xs font-medium text-[#5E6B63] dark:text-[#98A69D] leading-snug">
                    {activeCat.isSecret && activeSecretMeta
                      ? isEn
                        ? `✨ Secret Breed • ${activeSecretMeta.breedEn}`
                        : `✨ สายพันธุ์พิเศษ • ${activeSecretMeta.breedTh}`
                      : isEn
                      ? `${DIMENSION_MAP[activeCat.dimension].labelEn} • ${CAT_COATS[activeCat.coat].breedEn}`
                      : `${DIMENSION_MAP[activeCat.dimension].labelTh} • ${CAT_COATS[activeCat.coat].breedTh}`}
                  </span>
                  <span className="inline-flex items-center px-2 py-0.5 rounded-lg text-[11px] font-semibold whitespace-nowrap bg-[#EBF3EE] dark:bg-[#2F6B4F]/25 text-[#2F6B4F] dark:text-[#7AC49D]">
                    {activeCat.isSecret && activeBondingInfo
                      ? isEn
                        ? `Bonding Lv.${activeBondingInfo.level}${activeBondingInfo.level >= 10 ? ' (MAX)' : ''}`
                        : `ความสนิท Lv.${activeBondingInfo.level}${activeBondingInfo.level >= 10 ? ' (MAX)' : ''}`
                      : isEn
                      ? stageInfo.labelEn
                      : stageInfo.labelTh}
                  </span>
                </div>

                {onShareCat && (
                  <button
                    type="button"
                    onClick={() => onShareCat(activeCat)}
                    aria-label={t.shareCatBtn}
                    title={t.shareCatBtn}
                    className="shrink-0 min-h-[40px] min-w-[40px] rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/10 dark:border-white/12 flex items-center justify-center hover:border-[#2F6B4F] transition-colors"
                  >
                    <Share2 className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D]" />
                  </button>
                )}
              </div>

              {/* Row 2: Large single-line cat name + edit icon, with status subtitle underneath */}
              {editingName ? (
                <form onSubmit={handleSaveRename} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    maxLength={24}
                    autoFocus
                    className="flex-1 min-w-0 h-10 px-3 rounded-xl border border-black/15 dark:border-white/20 bg-white dark:bg-[#101714] text-sm font-semibold"
                  />
                  <button
                    type="submit"
                    aria-label={isEn ? 'Save cat name' : 'บันทึกชื่อแมว'}
                    className="shrink-0 h-10 px-3.5 rounded-xl bg-[#2F6B4F] text-white text-xs font-medium flex items-center gap-1"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Save' : 'บันทึก'}</span>
                  </button>
                </form>
              ) : (
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <h2 className="text-xl sm:text-2xl font-bold text-[#1E2A22] dark:text-[#EDF2EE] leading-tight truncate">
                      {activeCat.name}
                    </h2>
                    <button
                      type="button"
                      onClick={handleStartRename}
                      aria-label={isEn ? 'Rename cat' : 'เปลี่ยนชื่อแมว'}
                      className="shrink-0 p-1.5 rounded-lg text-[#5E6B63] dark:text-[#98A69D] hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                    <span
                      className={`font-medium ${
                        activeCat.isSecret
                          ? 'text-amber-700 dark:text-amber-300'
                          : activeCatCare?.isThin
                          ? 'text-rose-600 dark:text-rose-300'
                          : activeCatPlumpness >= 0.72
                          ? 'text-[#C26D27]'
                          : 'text-[#5E6B63] dark:text-[#98A69D]'
                      }`}
                    >
                      • {activeCatBodyLabel}
                    </span>
                    <span className="text-[11px] font-mono-num text-[#5E6B63] dark:text-[#98A69D]">
                      {activeCat.isSecret
                        ? isEn
                          ? '· Never hungry · Never runs away'
                          : '· ไม่หิวโซ · ไม่หนีเที่ยว'
                        : isEn
                        ? `· Stage ${stageInfo.stage}/4 · ${activeCat.mealsEaten} meals`
                        : `· ระยะ ${stageInfo.stage}/4 · ${activeCat.mealsEaten} มื้อ`}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Cozy Cat Visual Stage: Remaining Food Counter (top-left) + Cat Image (center) + Food/Snack/Play Icon Controls (right side) */}
            <div className="rounded-3xl bujo-dots bg-[#FAF6EC] dark:bg-[#111915] border border-black/6 dark:border-white/8 p-3.5 sm:p-5 relative overflow-hidden">
              {/* Top-left remaining food units counter */}
              <div className="flex items-center justify-between gap-2 mb-2 relative z-10">
                <div
                  aria-live="polite"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/95 dark:bg-[#17211C]/95 border border-[#D9822B]/30 shadow-xs"
                >
                  {activeCat.isSecret ? (
                    <Cookie className="w-4 h-4 text-[#C26D27] shrink-0" />
                  ) : (
                    <Fish className="w-4 h-4 text-[#C26D27] shrink-0" />
                  )}
                  <span className="text-sm font-mono-num font-bold text-[#C26D27]">
                    {effectiveTreatBank.toLocaleString(locale)}
                  </span>
                  <span className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                    {activeCat.isSecret
                      ? isEn
                        ? 'shared treats'
                        : 'ขนมส่วนกลาง'
                      : isEn
                      ? 'food'
                      : 'หน่วย'}
                  </span>
                  {foodDeltaBadge && (
                    <span
                      key={foodDeltaBadge.id}
                      className="ml-1 text-xs font-mono-num font-bold text-rose-600 dark:text-rose-400 animate-bounce"
                    >
                      -{foodDeltaBadge.amount}
                    </span>
                  )}
                </div>

                {reactionText && (
                  <div className="px-3 py-1 rounded-xl bg-white/95 dark:bg-[#1D2822]/95 border border-black/10 dark:border-white/15 text-[11px] sm:text-xs font-medium shadow-xs text-right max-w-[230px] sm:max-w-xs truncate">
                    {reactionText}
                  </div>
                )}
              </div>

              {/* Cat Illustration + Right-Side Icon Controls (Snacks, Meals, Play) */}
              <div className="flex items-center justify-between gap-2 sm:gap-4 min-h-[248px]">
                {/* Cat Center Canvas */}
                <div className="flex-1 flex flex-col items-center justify-center relative py-2 min-w-0">
                  <div className="w-40 sm:w-48 h-6 rounded-full bg-[#E8DEC8]/75 dark:bg-white/5 absolute bottom-3" />

                  <button
                    type="button"
                    onClick={() =>
                      activeCatCare?.isRunaway ? onNavigateGoals(activeCat.goalId) : handlePet()
                    }
                    title={
                      activeCatCare?.isRunaway
                        ? isEn
                          ? 'Log goal progress to call your cat home'
                          : 'ไปเพิ่มความคืบหน้าเป้าหมายเพื่อเรียกน้องกลับบ้าน'
                        : isEn
                        ? 'Tap to play with your cat'
                        : 'แตะเพื่อเล่นและลูบหัวน้องแมว'
                    }
                    className="cursor-pointer transition-transform active:scale-95 focus:outline-none relative z-10"
                  >
                    {activeCatCare?.isRunaway ? (
                      <div className="flex flex-col items-center gap-2 py-6 px-3 text-center">
                        <span className="text-5xl" aria-hidden="true">
                          🐾
                        </span>
                        <div className="text-sm font-semibold text-rose-700 dark:text-rose-300">
                          {isEn
                            ? `${activeCat.name} wandered off`
                            : `${activeCat.name} แอบหนีเที่ยว`}
                        </div>
                        <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] max-w-[220px]">
                          {isEn
                            ? 'Log progress on their goal to call them straight back home!'
                            : 'เพิ่มความคืบหน้าในเป้าหมายด้านล่างเพื่อเรียกน้องกลับบ้าน'}
                        </p>
                      </div>
                    ) : (
                      <CatSvg
                        coat={activeCat.coat}
                        stage={stageInfo.stage}
                        animState={effectiveAnim}
                        chubby={activeCatChubby}
                        plumpness={activeCatPlumpness}
                        thin={Boolean(activeCatCare?.isThin)}
                        variantSeed={activeCat.id}
                        secretId={activeCat.secretId}
                        size={184}
                      />
                    )}
                  </button>
                </div>

                {/* Vertical Icon Controls Beside Cat Image: Snacks, Meals & Play */}
                {!activeCatCare?.isRunaway && (
                  <div
                    role="group"
                    aria-label={isEn ? 'Feed snacks, meals, or play with cat' : 'ปุ่มขนม อาหาร และเล่นกับแมว'}
                    className="flex flex-col items-center gap-2 shrink-0 relative z-10"
                  >
                    {(
                      [
                        {
                          key: 'snack' as FeedPortionType,
                          icon: Cookie,
                          tint: 'text-amber-700 dark:text-amber-300',
                        },
                        {
                          key: 'treat' as FeedPortionType,
                          icon: Fish,
                          tint: 'text-[#C26D27] dark:text-[#F0B45A]',
                        },
                        {
                          key: 'meal' as FeedPortionType,
                          icon: Utensils,
                          tint: 'text-[#2F6B4F] dark:text-[#7AC49D]',
                        },
                        {
                          key: 'feast' as FeedPortionType,
                          icon: Crown,
                          tint: 'text-[#9A6012] dark:text-[#F4C462]',
                        },
                      ] as const
                    ).map(({ key, icon: Icon, tint }) => {
                      const portion = FOOD_PORTIONS[key];
                      const affordable = effectiveTreatBank >= portion.cost;
                      const label = isEn ? portion.labelEn : portion.labelTh;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => handleFeed(key)}
                          aria-label={`${label} (-${portion.cost})`}
                          title={
                            activeCat.isSecret
                              ? `${label} (-${portion.cost} ${isEn ? 'shared treats' : 'ขนมส่วนกลาง'} · +${portion.xpGain} Bonding XP)`
                              : `${label} (-${portion.cost} ${isEn ? 'food' : 'หน่วย'} · ${isEn ? 'Fullness' : 'อิ่ม'} +${portion.fullnessGain}%)`
                          }
                          className={`min-h-[44px] min-w-[48px] px-2 py-1 rounded-2xl border flex flex-col items-center justify-center gap-0.5 transition-all active:scale-95 ${
                            affordable
                              ? 'bg-white/95 dark:bg-[#17211C]/95 border-black/10 dark:border-white/15 hover:border-[#2F6B4F] shadow-xs'
                              : 'bg-white/50 dark:bg-[#17211C]/40 border-black/8 dark:border-white/8 opacity-45'
                          }`}
                        >
                          <Icon className={`w-4 h-4 ${tint}`} />
                          <span className="text-[10px] font-mono-num font-bold leading-none text-[#1A2620] dark:text-[#EDF2EE]">
                            -{portion.cost}
                          </span>
                        </button>
                      );
                    })}

                    {/* Play / Pet Cat Icon Button */}
                    <button
                      type="button"
                      onClick={handlePet}
                      aria-label={isEn ? `Play with ${activeCat.name}` : `เล่นกับ ${activeCat.name}`}
                      title={isEn ? `Play & Pet ${activeCat.name} (+8 Happiness)` : `เล่นและลูบหัว ${activeCat.name} (+8 ความสุข)`}
                      className="min-h-[44px] min-w-[48px] px-2 py-1 rounded-2xl bg-[#C44D6D] hover:bg-[#AD3E5C] text-white shadow-xs flex items-center justify-center transition-all active:scale-95"
                    >
                      <Heart className="w-4 h-4 fill-current" />
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Secret Cat Passive Skill & Bonding Panel OR Normal Health & XP Scales */}
            {activeCat.isSecret && activeSecretMeta && activeBondingInfo ? (
              <div className="space-y-3 pt-0.5">
                <div className="rounded-2xl bg-gradient-to-br from-[#FFF9ED] via-[#FAF6EC] to-[#F2F8F4] dark:from-[#221E14] dark:via-[#17211C] dark:to-[#131C18] border border-amber-400/40 p-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-amber-800 dark:text-amber-300 inline-flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />
                      <span>{isEn ? 'Active Passive Skill' : 'สกิลติดตัว (Passive Skill)'}</span>
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D] text-[11px] font-semibold">
                      {isEn ? 'Always Cheerful · Never Hungry' : 'อารมณ์ดีเสมอ · ไม่หิวโซ'}
                    </span>
                  </div>
                  <p className="text-sm font-medium text-[#1A2620] dark:text-[#EDF2EE] leading-relaxed">
                    {isEn ? activeSecretMeta.buffEn : activeSecretMeta.buffTh}
                  </p>
                  <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                    {isEn
                      ? 'Feed with Shared Treats (earned from journals, moods, tarot & goals) or pet to grow your Bonding Level.'
                      : 'ใช้แต้มขนมส่วนกลาง (ได้จากการจดบันทึก เช็คอินอารมณ์ เปิดไพ่ และทำเป้าหมาย) หรือลูบหัวน้องเพื่อเพิ่มความสนิทได้เลย'}
                  </p>
                </div>

                <div className="rounded-2xl bg-[#FAF8F4] dark:bg-white/[0.04] border border-black/6 dark:border-white/8 px-3.5 py-3 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-[#5E6B63] dark:text-[#98A69D] font-medium">
                      {isEn ? 'Bonding Level' : 'ระดับความสนิท (Bonding)'} ·{' '}
                      <span className="text-[#1A2620] dark:text-white font-semibold">
                        Lv.{activeBondingInfo.level} ({isEn ? activeBondingInfo.titleEn : activeBondingInfo.titleTh})
                      </span>
                    </span>
                    <span className="font-mono-num font-semibold text-amber-700 dark:text-amber-300 shrink-0">
                      {activeBondingInfo.level >= 10
                        ? `${activeCat.bondingXp ?? 0} XP (Max)`
                        : `${activeBondingInfo.currentInLevel}/${activeBondingInfo.neededForNext} XP`}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-amber-500 transition-all duration-300"
                      style={{ width: `${activeBondingInfo.pct}%` }}
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div
                aria-label={isEn ? 'Cat Health Scales' : 'สเกลแสดงสุขภาพแมว'}
                className="space-y-2.5 pt-0.5"
              >
                {/* Row 1: Fullness (Left) + Happiness (Right) Side-by-Side */}
                <div className="grid grid-cols-2 gap-2.5">
                  {/* Fullness */}
                  <div className="rounded-2xl bg-[#FAF8F4] dark:bg-white/[0.04] border border-black/6 dark:border-white/8 p-2.5 sm:p-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-1 text-xs">
                      <span className="text-[#5E6B63] dark:text-[#98A69D] font-medium truncate">
                        {isEn ? 'Fullness' : 'ความอิ่ม'}
                      </span>
                      <span
                        className={`font-mono-num font-semibold shrink-0 ${
                          activeCatCare?.isThin
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-[#C26D27]'
                        }`}
                      >
                        {activeCat.fullness}%
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          activeCatCare?.isThin ? 'bg-rose-500' : 'bg-[#D9822B]'
                        }`}
                        style={{ width: `${activeCat.fullness}%` }}
                      />
                    </div>
                    <div className="text-[10px] text-[#5E6B63] dark:text-[#98A69D] truncate">
                      {activeCatBodyLabel}
                    </div>
                  </div>

                  {/* Happiness */}
                  <div className="rounded-2xl bg-[#FAF8F4] dark:bg-white/[0.04] border border-black/6 dark:border-white/8 p-2.5 sm:p-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-1 text-xs">
                      <span className="text-[#5E6B63] dark:text-[#98A69D] font-medium truncate">
                        {isEn ? 'Happiness' : 'ความสุข'}
                      </span>
                      <span className="font-mono-num font-semibold text-[#C44D6D] dark:text-[#E5839E] shrink-0">
                        {activeCat.happiness}%
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#C44D6D] transition-all duration-300"
                        style={{ width: `${activeCat.happiness}%` }}
                      />
                    </div>
                    <div className="text-[10px] text-[#5E6B63] dark:text-[#98A69D] truncate">
                      {activeCat.happiness >= 80
                        ? isEn
                          ? 'Cheerful'
                          : 'ร่าเริง แข็งแรง'
                        : activeCat.happiness >= 50
                        ? isEn
                          ? 'Calm & steady'
                          : 'สบายดี ปกติ'
                        : isEn
                        ? 'Needs a pet'
                        : 'อยากให้เล่นด้วย'}
                    </div>
                  </div>
                </div>

                {/* Row 2: Compact Level (XP) Bar */}
                <div className="rounded-2xl bg-[#FAF8F4] dark:bg-white/[0.04] border border-black/6 dark:border-white/8 px-3 py-2.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-[#5E6B63] dark:text-[#98A69D] font-medium truncate">
                      {isEn ? 'Level (XP)' : 'เลเวล (XP)'} ·{' '}
                      <span className="text-[#1A2620] dark:text-white font-semibold">
                        Lv.{stageInfo.stage} {isEn ? stageInfo.labelEn : stageInfo.labelTh}
                      </span>
                    </span>
                    <span className="font-mono-num font-semibold text-[#2F6B4F] dark:text-[#7AC49D] shrink-0">
                      {stageInfo.nextXp
                        ? `${activeCat.xp}/${stageInfo.nextXp} XP`
                        : `${activeCat.xp} XP (Max)`}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#2F6B4F] transition-all duration-300"
                      style={{
                        width: `${
                          stageInfo.nextXp
                            ? Math.min(
                                100,
                                Math.round(
                                  ((activeCat.xp - stageInfo.minXp) /
                                    Math.max(1, stageInfo.nextXp - stageInfo.minXp)) *
                                    100
                                )
                              )
                            : 100
                        }%`,
                      }}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Linked Goal Section Directly Below Health Scales */}
            {!activeCat.isSecret && activeGoal && (
              <div className="rounded-2xl bg-[#FAF8F4] dark:bg-white/[0.04] border border-black/8 dark:border-white/10 p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="text-[11px] font-medium text-[#5E6B63] dark:text-[#98A69D] flex items-center gap-1">
                      <Target className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                      <span>{isEn ? 'Linked Goal' : 'เป้าหมายที่ดูแลอยู่'}</span>
                    </div>
                    <div className="text-sm sm:text-base font-semibold leading-snug mt-0.5 break-words">
                      {activeGoal.title}
                    </div>
                  </div>
                  <span className="text-sm font-mono-num font-bold text-[#2F6B4F] dark:text-[#7AC49D] whitespace-nowrap shrink-0">
                    {activeGoalEligibility?.progressPct ?? 0}%
                  </span>
                </div>

                <div className="h-2 w-full rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#2F6B4F] transition-all duration-300"
                    style={{ width: `${activeGoalEligibility?.progressPct ?? 0}%` }}
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span className="font-mono-num text-[#5E6B63] dark:text-[#98A69D]">
                    {isEn ? `Due ${activeGoal.targetDate}` : `ครบกำหนด ${activeGoal.targetDate}`}
                  </span>
                  {activeGoalEligibility && (
                    <span
                      className={`font-medium ${
                        activeGoalEligibility.eligible
                          ? 'text-amber-700 dark:text-amber-300'
                          : 'text-[#5E6B63] dark:text-[#98A69D]'
                      }`}
                    >
                      {activeGoalEligibility.eligible
                        ? isEn
                          ? '🏆 Hall of Fame Ready'
                          : '🏆 พร้อมเข้า Hall of Fame'
                        : isEn
                        ? `Needs ≥${HALL_OF_FAME_MIN_PCT}% & fed`
                        : `เข้าคลังเมื่อ ≥${HALL_OF_FAME_MIN_PCT}% & อิ่ม`}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onNavigateGoals(activeCat.goalId)}
                    className="flex-1 min-w-[150px] min-h-[42px] px-4 rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5"
                  >
                    <Target className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Log Goal Progress →' : 'ไปเพิ่มความคืบหน้า →'}</span>
                  </button>
                  {onOpenGoalCompletion && (
                    <button
                      type="button"
                      onClick={() => onOpenGoalCompletion(activeGoal.id)}
                      className={`flex-1 min-w-[180px] min-h-[42px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
                        activeGoalEligibility?.eligible
                          ? 'bg-amber-600 hover:bg-amber-700 text-white'
                          : 'bg-white dark:bg-[#17211C] border border-black/12 dark:border-white/15 hover:border-amber-500 text-[#1A2620] dark:text-white'
                      }`}
                    >
                      <Trophy className="w-3.5 h-3.5" />
                      <span>
                        {isEn
                          ? 'Renew / Hall of Fame'
                          : 'ต่ออายุเป้า / เก็บเข้า Hall of Fame'}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </section>
          )}
        </div>
      ) : (
        <div className="bg-white dark:bg-[#17211C] border border-dashed border-black/15 dark:border-white/15 rounded-3xl p-10 text-center space-y-3">
          <Sparkles className="w-8 h-8 text-[#2F6B4F] mx-auto" />
          <h3 className="text-base font-semibold">
            {isEn ? 'No cats in your sanctuary yet' : 'ยังไม่มีน้องแมวในบ้าน'}
          </h3>
          <p className="text-sm text-[#5E6B63] dark:text-[#98A69D]">
            {isEn
              ? 'Create your first goal to adopt a companion kitten.'
              : 'ตั้งเป้าหมายแรกของคุณเพื่อรับลูกแมวประจำเป้าหมายมาดูแลได้เลย'}
          </p>
          <button
            type="button"
            onClick={() => onOpenOnboarding()}
            className="min-h-[44px] px-5 rounded-xl bg-[#2F6B4F] text-white text-sm font-medium"
          >
            {isEn ? 'Set Goal & Adopt a Cat' : 'ตั้งเป้าหมายและรับน้องแมว'}
          </button>
        </div>
      )}
          </React.Fragment>
        );
      })}

      {/* Cat Room Shop & Decor Modal (Opened via "Shop & Decor" button on the Scene) */}
      {showShopModal && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => {
            setShowShopModal(false);
            setSelectedShopItemId(null);
          }}
          role="dialog"
          aria-modal="true"
          aria-label={isEn ? 'Cat Room Toy & Decor Shop' : 'ร้านค้า & แต่งห้องแมว'}
        >
          <div
            className="w-full sm:max-w-xl max-h-[88vh] overflow-y-auto bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/12 rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drag Handle on Mobile */}
            <div className="w-10 h-1.5 rounded-full bg-black/15 dark:bg-white/20 mx-auto sm:hidden -mt-1" />

            {/* Modal Header (2-Row Mobile-Safe Structure) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2.5">
                <h2 className="flex-1 min-w-0 text-base sm:text-lg font-semibold flex items-center gap-2">
                  <ShoppingBag className="w-4 h-4 text-[#B5721A] dark:text-[#F0B45A] shrink-0" />
                  <span className="truncate">{isEn ? 'Cat Room Shop & Decor' : 'ร้านค้า & ของใช้แต่งห้องแมว'}</span>
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setShowShopModal(false);
                    setSelectedShopItemId(null);
                  }}
                  aria-label={isEn ? 'Close shop' : 'ปิดร้านค้า'}
                  className="shrink-0 min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="flex-1 min-w-[160px] text-xs text-[#5E6B63] dark:text-[#98A69D] leading-snug break-words">
                  {isEn
                    ? 'Tap any item below to inspect, redeem with Milestone coins, or place in your scene.'
                    : 'แตะสินค้าเพื่อดูรายละเอียด แลกซื้อด้วยเหรียญ Milestone หรือวางแต่งห้องแมวได้เลย'}
                </p>
                <div className="inline-flex items-center gap-1 text-xs font-mono-num font-semibold text-[#9A6012] dark:text-[#F0B45A] bg-[#FFF6E6] dark:bg-[#2B2314] border border-[#D99B38]/35 px-2.5 py-1.5 rounded-xl whitespace-nowrap shrink-0">
                  <Coins className="w-3.5 h-3.5 shrink-0" />
                  <span>{availableMilestoneCoins.toLocaleString(locale)}</span>
                </div>
              </div>
            </div>

            {shopFeedback && (
              <div className="px-3.5 py-2.5 rounded-xl bg-[#2F6B4F]/10 text-[#2F6B4F] dark:text-[#7AC49D] text-xs font-medium flex items-center justify-between gap-2">
                <span>{shopFeedback}</span>
              </div>
            )}

            {/* 8-Item Visual Grid */}
            <div className="grid grid-cols-4 gap-2 sm:gap-2.5">
              {CAT_ROOM_SHOP_ITEMS.map((item) => {
                const isOwned = ownedRoomItems.includes(item.id);
                const isPlaced = placedRoomItems.includes(item.id);
                const canAfford = availableMilestoneCoins >= item.priceCoins;
                const isInspected = selectedShopItemId === item.id;
                const itemName = isEn ? item.nameEn : item.nameTh;

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedShopItemId(item.id)}
                    className={`relative rounded-2xl border p-2.5 flex flex-col items-center justify-between gap-1.5 text-center transition-all active:scale-[0.98] min-h-[104px] ${
                      isInspected
                        ? 'ring-2 ring-[#2F6B4F] border-[#2F6B4F] bg-[#2F6B4F]/10'
                        : isPlaced
                        ? 'bg-[#2F6B4F]/8 border-[#2F6B4F]/40 dark:bg-[#2F6B4F]/18'
                        : isOwned
                        ? 'bg-[#FAF8F4] dark:bg-white/[0.05] border-[#2F6B4F]/25'
                        : canAfford
                        ? 'bg-[#FAF8F4]/70 dark:bg-white/[0.02] border-black/8 dark:border-white/10 hover:border-[#B5721A]/50'
                        : 'bg-transparent border-black/8 dark:border-white/10 opacity-75 hover:opacity-100'
                    }`}
                    aria-label={itemName}
                  >
                    <ShopItemIllustration itemId={item.id} size={46} />
                    <span className="text-[11px] font-semibold leading-tight line-clamp-1 w-full">
                      {itemName}
                    </span>
                    {isOwned ? (
                      <span
                        className={`text-[10px] font-semibold leading-none inline-flex items-center gap-0.5 ${
                          isPlaced
                            ? 'text-[#2F6B4F] dark:text-[#7AC49D]'
                            : 'text-[#5E6B63] dark:text-[#98A69D]'
                        }`}
                      >
                        {isPlaced ? (
                          <>
                            <Check className="w-2.5 h-2.5" />
                            <span>{isEn ? 'Placed' : 'ในห้อง'}</span>
                          </>
                        ) : (
                          <span>{isEn ? 'Owned' : 'ในคลัง'}</span>
                        )}
                      </span>
                    ) : (
                      <span className="text-[10px] font-mono-num font-semibold text-[#9A6012] dark:text-[#F0B45A] inline-flex items-center gap-0.5 leading-none">
                        <Coins className="w-2.5 h-2.5" />
                        <span>{item.priceCoins}</span>
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Selected Shop Item Inspector & Purchase/Place Action */}
            {(() => {
              const activeItem =
                CAT_ROOM_SHOP_ITEMS.find((i) => i.id === selectedShopItemId) ||
                CAT_ROOM_SHOP_ITEMS[0];
              if (!activeItem) return null;
              const isOwned = ownedRoomItems.includes(activeItem.id);
              const isPlaced = placedRoomItems.includes(activeItem.id);
              const canAfford = availableMilestoneCoins >= activeItem.priceCoins;
              const itemName = isEn ? activeItem.nameEn : activeItem.nameTh;
              const itemDesc = isEn ? activeItem.descEn : activeItem.descTh;

              return (
                <div className="rounded-2xl bg-[#FAF8F4] dark:bg-white/[0.04] border border-black/8 dark:border-white/10 p-4 space-y-3">
                  <div className="flex items-center gap-3.5">
                    <div className="w-16 h-16 rounded-2xl bg-white dark:bg-[#17211C] border border-black/6 dark:border-white/10 flex items-center justify-center shrink-0">
                      <ShopItemIllustration itemId={activeItem.id} size={56} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm sm:text-base font-semibold truncate">{itemName}</h3>
                        <span className="text-xs font-mono-num font-semibold text-[#9A6012] dark:text-[#F0B45A] shrink-0">
                          {isOwned
                            ? isPlaced
                              ? isEn
                                ? '✓ In Room'
                                : '✓ วางในห้องแล้ว'
                              : isEn
                              ? 'In Inventory'
                              : 'เก็บในคลัง'
                            : isEn
                            ? `${activeItem.priceCoins} coins`
                            : `${activeItem.priceCoins} เหรียญ`}
                        </span>
                      </div>
                      <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] mt-1 leading-relaxed">
                        {itemDesc}
                      </p>
                    </div>
                  </div>

                  {isOwned ? (
                    <button
                      type="button"
                      onClick={() => {
                        const willPlace = !isPlaced;
                        onTogglePlaceRoomItem?.(activeItem.id);
                        if (willPlace) {
                          setShowShopModal(false);
                          setSelectedShopItemId(null);
                          triggerRoomSparkle(activeItem.id);
                          onActionToast?.(
                            isEn ? `Placed ${itemName} in room` : `วาง "${itemName}" ในห้องแมวแล้ว`,
                            isEn ? 'Check out the living room!' : 'ดูเอฟเฟกต์ปิ๊งๆ ในห้องนั่งเล่นได้เลย'
                          );
                        } else {
                          onActionToast?.(
                            isEn ? `Stored ${itemName}` : `เก็บ "${itemName}" เข้าคลังแล้ว`
                          );
                        }
                      }}
                      className={`w-full min-h-[44px] rounded-xl text-sm font-semibold transition-colors ${
                        isPlaced
                          ? 'bg-white dark:bg-[#17211C] border border-black/12 dark:border-white/15 hover:border-rose-500/50'
                          : 'bg-[#2F6B4F] text-white hover:bg-[#25573F]'
                      }`}
                    >
                      {isPlaced
                        ? isEn
                          ? 'Store in Inventory'
                          : 'เก็บเข้าคลังชั่วคราว'
                        : isEn
                        ? 'Place in Cat Room'
                        : 'นำมาวางในห้องแมว'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={!canAfford || !onBuyRoomItem}
                      onClick={() => {
                        if (!onBuyRoomItem) return;
                        const ok = onBuyRoomItem(activeItem.id);
                        if (ok) {
                          const feedbackMsg = isEn
                            ? `Bought "${itemName}"! Placed in your cat living room.`
                            : `ซื้อ "${itemName}" เรียบร้อยแล้ว! วางในห้องนั่งเล่นให้น้องแมวแล้วนะ`;
                          setShopFeedback(feedbackMsg);
                          setTimeout(() => setShopFeedback(''), 4200);
                          setShowShopModal(false);
                          setSelectedShopItemId(null);
                          triggerRoomSparkle(activeItem.id);
                          onActionToast?.(
                            isEn ? `Purchased ${itemName}! ✨` : `ซื้อ "${itemName}" สำเร็จ! ✨`,
                            isEn ? 'Placed in the Cat Living Room' : 'เด้งไปวางในห้องแมวพร้อมประกายปิ๊งๆ แล้ว'
                          );
                        }
                      }}
                      className={`w-full min-h-[44px] rounded-xl text-sm font-semibold transition-colors ${
                        canAfford
                          ? 'bg-[#B5721A] text-white hover:bg-[#965C12]'
                          : 'bg-black/6 dark:bg-white/6 text-[#5E6B63] dark:text-[#98A69D] opacity-70 cursor-not-allowed'
                      }`}
                    >
                      {canAfford
                        ? isEn
                          ? `Redeem for ${activeItem.priceCoins} coins`
                          : `แลกซื้อ (${activeItem.priceCoins} เหรียญ)`
                        : isEn
                        ? `Need ${activeItem.priceCoins - availableMilestoneCoins} more coins`
                        : `ต้องการอีก ${activeItem.priceCoins - availableMilestoneCoins} เหรียญ`}
                    </button>
                  )}
                </div>
              );
            })()}
          </div>
        </div>
      )}
        </>
      )}
    </div>
  );
};
