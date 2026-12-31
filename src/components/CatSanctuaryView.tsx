import React, { useEffect, useMemo, useRef, useState } from 'react';
import { DismissibleHint } from './DismissibleHint';
import {
  FamilyMembersStatusModal,
  type FamilyCheerSenderInput,
} from './FamilyMemberStatusWidgets';
import { FamilyStackedProgressBar } from './FamilyStackedProgressBar';
import {
  countMembersRestingToday,
  getApprovedFamilyMembersStatus,
} from '../utils/familyMemberStatus';
import { buildGoalColorVars } from '../utils/goalAppearance';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Award,
  BarChart3,
  BookOpen,
  Cat,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Coins,
  Cookie,
  Crown,
  Dices,
  Edit3,
  Eye,
  EyeOff,
  Fish,
  Heart,
  HelpCircle,
  History,
  Lock,
  Maximize2,
  RotateCcw,
  Settings,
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
  ALL_CAT_COATS,
  CAT_BEDROOM_UNLOCK_THRESHOLD,
  CAT_COATS,
  CAT_GARDEN_UNLOCK_THRESHOLD,
  CAT_ROOM_SHOP_ITEMS,
  CAT_STUDY_UNLOCK_THRESHOLD,
  CATTERY_SECTION_LABELS,
  DEFAULT_CATTERY_SECTIONS,
  DIMENSIONS,
  DIMENSION_MAP,
  HALL_OF_FAME_MIN_FULLNESS,
  HALL_OF_FAME_MIN_PCT,
  SECRET_CATS,
  SECRET_CAT_MAP,
  getAvailableUnassignedGoalsForCat,
  getBondingInfo,
  getCanonicalCatDimension,
  getCatAgeStageFromProgress,
  getCatBodyCondition,
  getCatBodyConditionLabel,
  getCatBodyScore,
  getCatCareStatus,
  getCatCoatMeta,
  getCatPlumpness,
  getCatStageInfo,
  getEffectiveCatGoalProgressPercent,
  getGoalProgressPercent,
  getHallOfFameEligibility,
  getSecretCatGrowthProgressPercent,
  isCatChubby,
  pickUniqueCatName,
  resolveValidLinkedGoalForCat,
  rollRandomCatCoat,
} from '../data/dimensions';
import {
  ROOM_ITEM_PLACEMENTS,
  SCENE_BACKDROPS,
  getItemDedicatedScene,
  getRoomItemImageUrl,
  getSceneDepthZIndex,
} from '../data/githubAssets';
import { getT } from '../data/i18n';
import { CAT_TOY_META, resolveCatToyType } from '../data/catToys';
import { CatToyOverlay } from './CatToyOverlay';
import { resolveCatDisplayProfile } from '../utils/catDisplay';
import { UnifiedCatAvatar } from './UnifiedCatAvatar';
import { PageTipBanner } from './PageTipBanner';
import {
  FREE_MAX_GOALS,
  FREE_MAX_STARTER_CATS,
  countPersonalGoalsForQuota,
  countUnlockedStarterCats,
  type ProPaywallReason,
} from '../services/proEntitlement';
import { FOOD_PORTIONS, type FeedPortionType } from '../hooks/useJournalStore';
import {
  formatGoalFrequencyTarget,
  formatPersonalGoalProgressLabel,
  getGoalDisplayUnit,
  getGoalTargetSpec,
} from '../utils/goalPeriod';
import type {
  AppLanguage,
  CatCoat,
  CatSanctuaryScene,
  CatterySectionConfig,
  CatterySectionId,
  CompanionCat,
  CustomDayStartSettings,
  DailyTrackerLog,
  FamilyRoom,
  FamilySharedGoal,
  Goal,
  LifeDimension,
  SecretCatId,
  TimePeriodSchedule,
} from '../types/journal';
import {
  FAMILY_PARK_TREAT_COST,
  FAMILY_SECRET_CAT_IDS,
  MAX_FAMILY_MEMBERS,
  computeCoopGoalCatStats,
  getApprovedFamilyMemberCount,
  getFamilyGoalCatCareKey,
  getRoomCoopStats,
} from '../services/familySyncService';
import { getLogicalTodayKey } from '../utils/logicalDate';
import { useShopAffordableBadge } from '../utils/shopBadge';
import { CatComparisonWorkspace } from './CatComparisonWorkspace';
import {
  CatLivingRoom,
  MAX_CATS_PER_SCENE,
  type CatZoneAssignment,
} from './CatLivingRoom';
import { CatSvg, type CatAnimState } from './CatSvg';
import { CatHouseRulesPanel } from './CatHouseRulesGuide';
import { UnifiedSwipeCard } from './UnifiedSwipeCard';
import { CatCareActionBar } from './UnifiedCatCareControls';

export interface FamilyParkCelebration {
  id: number;
  actorName: string;
  goalTitle: string;
  delta: number;
  unit: string;
  treatsEarned: number;
  xpEarned: number;
  justCompleted?: boolean;
  timestamp: number;
}

interface CatSanctuaryViewProps {
  cats: CompanionCat[];
  goals: Goal[];
  dailyLogs?: Record<string, DailyTrackerLog>;
  totalCatPets?: number;
  foodUnits: number;
  sharedTreats?: number;
  points: number;
  availableMilestoneCoins?: number;
  ownedRoomItems?: string[];
  placedRoomItems?: string[];
  placedParkItems?: string[];
  language?: AppLanguage;
  catteryConfig?: CatterySectionConfig[];
  customizeMode?: boolean;
  onExitCustomizeMode?: () => void;
  onToggleSection?: (id: CatterySectionId) => void;
  onMoveSection?: (id: CatterySectionId, direction: 'up' | 'down') => void;
  onResetLayout?: () => void;
  onFeedCat: (catId: string, portion: FeedPortionType) => void;
  onPetCat: (catId: string) => void;
  onPlayWithCat?: (catId: string) => void;
  onRenameCat: (catId: string, name: string) => void;
  onChallengeGoalUpgrade: (goalId: string) => void;
  onDismissChubbyChallenge: (catId: string) => void;
  onBuyRoomItem?: (itemId: string) => boolean;
  onTogglePlaceRoomItem?: (itemId: string) => void;
  onTogglePlaceParkItem?: (itemId: string) => void;
  onEditGoal: (goal: Goal) => void;
  onScaleGoalTarget?: (goalId: string, mode: 'up' | 'down' | 'mini_today') => void;
  onLogGoalProgress?: (goalId: string, amount?: number) => void;
  onNavigateGoals: (goalId?: string) => void;
  onOpenOnboarding: (
    dimension?: LifeDimension,
    forceFamily?: boolean,
    template?: null,
    bindCatId?: string
  ) => void;
  onBindGoalToCat?: (catId: string, goalId: string) => boolean;
  onShareCat?: (cat: CompanionCat) => void;
  onActionToast?: (title: string, detail?: string) => void;
  onMoveCatPosition?: (
    catId: string,
    scene: CatSanctuaryScene,
    xPercent: number,
    bottomPercent: number
  ) => void;
  onResetCatPositions?: (scene: CatSanctuaryScene) => void;
  onAssignCatScene?: (catId: string, scene: CatSanctuaryScene) => void;
  onOpenGoalCompletion?: (goalId: string) => void;
  onDismissRunawayAlert?: (catId: string) => void;
  timePeriodSchedule?: TimePeriodSchedule;
  customDayStart?: CustomDayStartSettings;
  focusedCatId?: string | null;
  onClearFocusedCat?: () => void;
  familyRoom?: FamilyRoom | null;
  currentFamilyUid?: string;
  familyParkCelebration?: FamilyParkCelebration | null;
  onOpenFamilyManage?: () => void;
  onSendFamilyCheer?: (input: FamilyCheerSenderInput) => Promise<void> | void;
  onCareFamilyCat?: (
    secretId: SecretCatId,
    action: 'pet' | 'treat' | 'play',
    portion?: FeedPortionType
  ) => Promise<void>;
  onCareFamilyGoalCat?: (
    goalId: string,
    action: 'pet' | 'treat' | 'play',
    portion?: FeedPortionType
  ) => Promise<void>;
  onUpdateFamilyGoalCat?: (
    goalId: string,
    patch: { catName?: string; catCoat?: CatCoat }
  ) => Promise<void>;
  onOpenFamilyGoalOnboarding?: () => void;
  launchTab?: 'active' | 'overview' | 'hallOfFame' | 'catdex' | null;
  onConsumeLaunchTab?: () => void;
  isPro?: boolean;
  onRequestPro?: (reason: ProPaywallReason) => void;
  onOpenRewardHistory?: (filter?: 'all' | 'coins' | 'treats') => void;
}

const ShopItemIllustration: React.FC<{ itemId: string; size?: number }> = ({
  itemId,
  size = 54,
}) => {
  return (
    <div
      style={{ width: size, height: size }}
      className="relative flex items-center justify-center overflow-hidden shrink-0"
    >
      <img
        src={getRoomItemImageUrl(itemId)}
        alt=""
        width={size}
        height={size}
        draggable={false}
        referrerPolicy="no-referrer"
        className="w-full h-full object-contain object-center scale-[1.2] select-none pointer-events-none drop-shadow-[0_2px_3px_rgba(0,0,0,0.14)]"
      />
    </div>
  );
};

export const CatSanctuaryView: React.FC<CatSanctuaryViewProps> = ({
  cats,
  goals,
  dailyLogs = {},
  totalCatPets = 0,
  availableMilestoneCoins = 0,
  ownedRoomItems = [],
  placedRoomItems = [],
  placedParkItems = [],
  language = 'th',
  onFeedCat,
  onPetCat,
  onPlayWithCat,
  onRenameCat,
  onChallengeGoalUpgrade,
  onDismissChubbyChallenge,
  onBuyRoomItem,
  onTogglePlaceRoomItem,
  onTogglePlaceParkItem,
  onEditGoal,
  onScaleGoalTarget,
  onLogGoalProgress,
  onNavigateGoals,
  onOpenOnboarding,
  onBindGoalToCat,
  onShareCat,
  onActionToast,
  onMoveCatPosition,
  onResetCatPositions,
  onAssignCatScene,
  onOpenGoalCompletion,
  onDismissRunawayAlert: _onDismissRunawayAlert,
  customDayStart,
  focusedCatId,
  onClearFocusedCat,
  launchTab,
  onConsumeLaunchTab,
  sharedTreats = 0,
  catteryConfig,
  customizeMode = false,
  onExitCustomizeMode,
  onToggleSection,
  onMoveSection,
  onResetLayout,
  familyRoom = null,
  currentFamilyUid = '',
  familyParkCelebration = null,
  onOpenFamilyManage,
  onSendFamilyCheer,
  onCareFamilyCat,
  onCareFamilyGoalCat,
  onUpdateFamilyGoalCat,
  onOpenFamilyGoalOnboarding,
  isPro = false,
  onRequestPro,
  onOpenRewardHistory,
}) => {
  const [showFamilyMembersModal, setShowFamilyMembersModal] = useState(false);
  const isEn = language === 'en';
  const locale = isEn ? 'en-US' : 'th-TH';
  const t = getT(language);
  const livingRoomRef = useRef<HTMLDivElement | null>(null);
  const detailCardRef = useRef<HTMLDivElement | null>(null);
  const detailSwipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const sparkleTimerRef = useRef<number | null>(null);
  const speechTimerRef = useRef<number | null>(null);
  const parkReactionTimerRef = useRef<number | null>(null);
  const goalCareAnimTimerRef = useRef<number | null>(null);
  const badgeSeqRef = useRef<number>(0);

  const [sanctuaryScope, setSanctuaryScope] = useState<'personal' | 'family'>('personal');
  const [selectedFamilySecretId, setSelectedFamilySecretId] = useState<SecretCatId | null>(null);
  const [selectedFamilyGoalId, setSelectedFamilyGoalId] = useState<string | null>(null);
  const [editingFamilyCat, setEditingFamilyCat] = useState(false);
  const [draftFamilyCatName, setDraftFamilyCatName] = useState('');
  const [draftFamilyCatCoat, setDraftFamilyCatCoat] = useState<CatCoat>('ginger');
  const [savingFamilyCat, setSavingFamilyCat] = useState(false);
  const [familyGoalCareFeedback, setFamilyGoalCareFeedback] = useState<{
    goalId: string;
    anim: CatAnimState;
    text: string;
  } | null>(null);
  const [familyFoodDeltaBadge, setFamilyFoodDeltaBadge] = useState<{
    id: number;
    amount: number;
  } | null>(null);
  const [familyHeartBurst, setFamilyHeartBurst] = useState<{
    goalId: string;
    tick: number;
  } | null>(null);
  const [familyToyGameActive, setFamilyToyGameActive] = useState(false);
  const [familyToyFunScore, setFamilyToyFunScore] = useState(0);
  const [familyToyPointerPos, setFamilyToyPointerPos] = useState<{ x: number; y: number }>({
    x: 66,
    y: 34,
  });
  const [familyToyCatState, setFamilyToyCatState] = useState<{
    x: number;
    jumpY: number;
    facing: 1 | -1;
    tilt: number;
    leanDeg: number;
    pounceSquash: boolean;
    rollDeg: number;
    bounceTick: number;
  }>({
    x: 50,
    jumpY: 0,
    facing: 1,
    tilt: 0,
    leanDeg: 0,
    pounceSquash: false,
    rollDeg: 0,
    bounceTick: 0,
  });
  const [familyToySparkles, setFamilyToySparkles] = useState<
    Array<{ id: number; x: number; y: number; emoji: string }>
  >([]);
  const familyToyStageRef = useRef<HTMLDivElement | null>(null);
  const familyToyLastPointerRef = useRef<{ x: number; y: number; time: number } | null>(null);
  const familyToyCatXRef = useRef<number>(50);
  const familyToyLastNearEffectRef = useRef<number>(0);
  const familyToyScoreAccumRef = useRef<number>(0);
  const familyToyCompletedRef = useRef<boolean>(false);
  const familyToyJumpResetTimerRef = useRef<number | null>(null);
  const familyToySparkleSeqRef = useRef<number>(0);
  const familyDetailSwipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const [parkReaction, setParkReaction] = useState<{ id: string; text: string } | null>(null);
  const [spontaneousParkAction, setSpontaneousParkAction] = useState<{
    key: string;
    anim: CatAnimState;
  } | null>(null);
  const [dismissedCelebrationId, setDismissedCelebrationId] = useState<number | null>(null);
  const [catZoneMap, setCatZoneMap] = useState<Record<string, CatZoneAssignment>>({});
  const [focusSceneRequest, setFocusSceneRequest] = useState<{
    scene: CatSanctuaryScene;
    tick: number;
  } | null>(null);
  const [parkActiveKeys, setParkActiveKeys] = useState<string[]>([]);
  const [parkPoseOffset, setParkPoseOffset] = useState(0);

  const activeParkCelebration =
    familyParkCelebration &&
    familyParkCelebration.id !== dismissedCelebrationId &&
    Date.now() - familyParkCelebration.timestamp < 120_000
      ? familyParkCelebration
      : null;
  const [sanctuaryTab, setSanctuaryTab] = useState<'active' | 'overview' | 'hallOfFame' | 'catdex'>(
    launchTab || 'active'
  );

  useEffect(() => {
    if (!launchTab) return;
    setSanctuaryTab(launchTab);
    onConsumeLaunchTab?.();
  }, [launchTab, onConsumeLaunchTab]);
  const [catdexFilter, setCatdexFilter] = useState<'all' | 'dimensions' | 'secret'>('all');
  const [selectedCatalogItem, setSelectedCatalogItem] = useState<
    | { kind: 'coat'; coatId: CatCoat }
    | { kind: 'secret'; secretId: SecretCatId }
    | null
  >(null);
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
  const [pettedRoomCatId] = useState<string | null>(null);
  const [eatingRoomCatId, setEatingRoomCatId] = useState<string | null>(null);
  const [feedHeartBurst, setFeedHeartBurst] = useState<{ catId: string; tick: number } | null>(null);
  const [cardFeedBubble, setCardFeedBubble] = useState<{
    catId: string;
    tick: number;
    text: string;
  } | null>(null);
  const [reactionText, setReactionText] = useState<string>('');
  const [foodDeltaBadge, setFoodDeltaBadge] = useState<{ id: number; amount: number } | null>(null);
  const [catCardMode, setCatCardMode] = useState<'compact' | 'large'>('large');
  const [sanctuaryCelebrateTick, setSanctuaryCelebrateTick] = useState(0);
  const [catDetailModalOpen, setCatDetailModalOpen] = useState(false);
  const [showAllCatsInGrid, setShowAllCatsInGrid] = useState(false);
  const [advisorExpanded, setAdvisorExpanded] = useState(false);
  const [showCatRules, setShowCatRules] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState('');
  const [highlightedFeedCatId, setHighlightedFeedCatId] = useState<string | null>(null);
  const [toyGameActive, setToyGameActive] = useState(false);
  const [toyFunScore, setToyFunScore] = useState(0);
  const [toyPointerPos, setToyPointerPos] = useState<{ x: number; y: number }>({ x: 64, y: 36 });
  const [toyCatState, setToyCatState] = useState<{
    x: number;
    jumpY: number;
    facing: 1 | -1;
    tilt: number;
    leanDeg: number;
    pounceSquash: boolean;
    rollDeg: number;
    bounceTick: number;
  }>({
    x: 50,
    jumpY: 0,
    facing: 1,
    tilt: 0,
    leanDeg: 0,
    pounceSquash: false,
    rollDeg: 0,
    bounceTick: 0,
  });
  const [toySparkles, setToySparkles] = useState<
    Array<{ id: number; x: number; y: number; emoji: string }>
  >([]);
  const toyStageRef = useRef<HTMLDivElement | null>(null);
  const toyLastPointerRef = useRef<{ x: number; y: number; time: number } | null>(null);
  const toyCatXRef = useRef<number>(50);
  const toyLastNearEffectRef = useRef<number>(0);
  const toyScoreAccumRef = useRef<number>(0);
  const toyCompletedRef = useRef<boolean>(false);
  const toyJumpResetTimerRef = useRef<number | null>(null);
  const toySparkleSeqRef = useRef<number>(0);
  const focusScrollTimerRef = useRef<number | null>(null);
  const focusAnimTimerRef = useRef<number | null>(null);
  const focusHighlightTimerRef = useRef<number | null>(null);
  const feedRoomAnimTimerRef = useRef<number | null>(null);
  const cardBubbleTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (focusScrollTimerRef.current) window.clearTimeout(focusScrollTimerRef.current);
      if (focusAnimTimerRef.current) window.clearTimeout(focusAnimTimerRef.current);
      if (focusHighlightTimerRef.current) window.clearTimeout(focusHighlightTimerRef.current);
      if (feedRoomAnimTimerRef.current) window.clearTimeout(feedRoomAnimTimerRef.current);
      if (cardBubbleTimerRef.current) window.clearTimeout(cardBubbleTimerRef.current);
      if (toyJumpResetTimerRef.current) window.clearTimeout(toyJumpResetTimerRef.current);
      if (familyToyJumpResetTimerRef.current) {
        window.clearTimeout(familyToyJumpResetTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    setFamilyToyGameActive(false);
    setFamilyToyFunScore(0);
    setFamilyToySparkles([]);
    familyToyLastPointerRef.current = null;
    familyToyScoreAccumRef.current = 0;
    familyToyCompletedRef.current = false;
    familyToyCatXRef.current = 50;
    familyToyLastNearEffectRef.current = 0;
    if (familyToyJumpResetTimerRef.current) {
      window.clearTimeout(familyToyJumpResetTimerRef.current);
      familyToyJumpResetTimerRef.current = null;
    }
    setFamilyToyCatState({
      x: 50,
      jumpY: 0,
      facing: 1,
      tilt: 0,
      leanDeg: 0,
      pounceSquash: false,
      rollDeg: 0,
      bounceTick: 0,
    });
  }, [selectedFamilyGoalId, editingFamilyCat]);

  // Support Android System Back Gesture & Escape for Cat Sanctuary local modals
  useEffect(() => {
    if (!showShopModal && !selectedCatalogItem && !catDetailModalOpen) return;
    const handleCloseTopmost = (e: Event) => {
      if (e.defaultPrevented) return;
      if (showShopModal) {
        setShowShopModal(false);
        e.preventDefault();
        return;
      }
      if (selectedCatalogItem) {
        setSelectedCatalogItem(null);
        e.preventDefault();
        return;
      }
      if (catDetailModalOpen) {
        setCatDetailModalOpen(false);
        e.preventDefault();
      }
    };
    window.addEventListener('cattery:close-topmost-modal', handleCloseTopmost);
    return () => window.removeEventListener('cattery:close-topmost-modal', handleCloseTopmost);
  }, [showShopModal, selectedCatalogItem, catDetailModalOpen]);

  // Auto-select, switch to Personal Sanctuary or Family Park, open detail modal & highlight feed bar for a newly revealed/returned cat
  useEffect(() => {
    if (!focusedCatId) return;
    if (focusedCatId.startsWith('family-goal:')) {
      const targetFamilyGoalId = focusedCatId.slice('family-goal:'.length);
      setSanctuaryScope('family');
      setSelectedFamilyGoalId(targetFamilyGoalId);
      onClearFocusedCat?.();
      return;
    }
    setSanctuaryScope('personal');
    setSanctuaryTab('active');
    setStatusFilter('all');
    setSelectedCatId(focusedCatId);
    setCatCardMode('large');
    setCatDetailModalOpen(true);
    setAnimAction('happy');
    setHighlightedFeedCatId(focusedCatId);

    if (focusScrollTimerRef.current) window.clearTimeout(focusScrollTimerRef.current);
    if (focusAnimTimerRef.current) window.clearTimeout(focusAnimTimerRef.current);
    if (focusHighlightTimerRef.current) window.clearTimeout(focusHighlightTimerRef.current);

    focusScrollTimerRef.current = window.setTimeout(() => {
      detailCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      focusScrollTimerRef.current = null;
    }, 180);
    focusAnimTimerRef.current = window.setTimeout(() => {
      setAnimAction('idle');
      focusAnimTimerRef.current = null;
    }, 2400);
    focusHighlightTimerRef.current = window.setTimeout(() => {
      setHighlightedFeedCatId(null);
      focusHighlightTimerRef.current = null;
    }, 6500);

    onClearFocusedCat?.();
  }, [focusedCatId, onClearFocusedCat]);

  const todayKey = getLogicalTodayKey(customDayStart);
  const isTodayRestDay = Boolean(dailyLogs[todayKey]?.restDay);

  const familyCoopStats = useMemo(() => getRoomCoopStats(familyRoom), [familyRoom]);

  // Keep unlocked family secret cats' growth (bondingXp / bondingLevel) synced between
  // Personal House and Shared Park using the higher value so cat size never mismatches.
  const syncedCats = useMemo(() => {
    const sharedCare = familyCoopStats.sharedCatCare;
    if (!sharedCare) return cats;
    return cats.map((c) => {
      if (!c.isSecret || !c.secretId || !c.unlocked) return c;
      if (!FAMILY_SECRET_CAT_IDS.includes(c.secretId)) return c;
      const sharedXp = sharedCare[c.secretId]?.bondingXp ?? 0;
      const personalXp = c.bondingXp ?? 0;
      if (sharedXp <= personalXp) return c;
      return {
        ...c,
        xp: sharedXp,
        bondingXp: sharedXp,
        bondingLevel: getBondingInfo(sharedXp).level,
      };
    });
  }, [cats, familyCoopStats.sharedCatCare]);

  const getSyncedFamilySecretBondXp = (sid: SecretCatId): number => {
    const sharedXp = familyCoopStats.sharedCatCare?.[sid]?.bondingXp ?? 0;
    const personalCat = cats.find((c) => c.isSecret && c.secretId === sid && c.unlocked);
    const personalXp = personalCat?.bondingXp ?? 0;
    return Math.max(sharedXp, personalXp);
  };

  const activeCats = useMemo(
    () => syncedCats.filter((c) => !c.inHallOfFame && !c.archivedRetired),
    [syncedCats]
  );

  const hungryActiveCats = useMemo(
    () =>
      activeCats.filter((c) => {
        if (!c.unlocked || c.isSecret || isTodayRestDay) return false;
        const care = getCatCareStatus(c, todayKey, { isRestDay: isTodayRestDay, dailyLogs });
        return care.isRunaway || care.isThin || c.fullness < 55;
      }),
    [activeCats, todayKey, isTodayRestDay, dailyLogs]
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
    if (displayCats.length <= 1 || editingName || toyGameActive) return;
    const touch = e.touches[0];
    if (!touch) return;
    detailSwipeStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleDetailSwipeEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const start = detailSwipeStartRef.current;
    detailSwipeStartRef.current = null;
    if (!start || displayCats.length <= 1 || editingName || toyGameActive) return;
    const touch = e.changedTouches[0];
    if (!touch) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      handleStepActiveCat(dx < 0 ? 1 : -1);
    }
  };

  const activeGoal = useMemo(() => {
    const resolved = resolveValidLinkedGoalForCat(activeCat, goals, cats);
    if (resolved) return resolved;
    if (activeCat && !activeCat.isSecret && activeCat.isRunaway && activeCat.goalId) {
      return goals.find((g) => g.id === activeCat.goalId);
    }
    return undefined;
  }, [activeCat, goals, cats]);

  const availableUnassignedGoalsForActiveCat = useMemo(
    () =>
      activeCat && !activeCat.isSecret && !activeGoal
        ? getAvailableUnassignedGoalsForCat(goals, cats, activeCat.id)
        : [],
    [activeCat, activeGoal, goals, cats]
  );

  const activeGoalEligibility = useMemo(() => {
    if (!activeGoal || !activeCat) return null;
    return getHallOfFameEligibility(activeGoal, activeCat, todayKey, {
      isRestDay: isTodayRestDay,
      dailyLogs,
    });
  }, [activeGoal, activeCat, todayKey, isTodayRestDay, dailyLogs]);

  // Track challenge suggestions skipped for the current 7-day round (Swipe Left = ข้ามรอบนี้)
  const [challengeRoundSkipped, setChallengeRoundSkipped] = useState<Record<string, number>>(() => {
    try {
      const raw = localStorage.getItem('cattery_chubby_skipped_round_v1');
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  });
  const [showAllChallengePrompts, setShowAllChallengePrompts] = useState(false);

  const handleSnoozeChallengeCard = (cat: CompanionCat) => {
    onDismissChubbyChallenge(cat.id);
    onActionToast?.(
      isEn ? 'Snoozed until tomorrow' : 'เลื่อนไว้ถามทีหลังแล้ว',
      cat.name
    );
  };

  const handleSkipChallengeRound = (cat: CompanionCat) => {
    const expiresAt = Date.now() + 7 * 24 * 60 * 60 * 1000;
    setChallengeRoundSkipped((prev) => {
      const next: Record<string, number> = {};
      const now = Date.now();
      for (const [k, exp] of Object.entries(prev)) {
        if (typeof exp === 'number' && exp > now) {
          next[k] = exp;
        }
      }
      next[cat.id] = expiresAt;
      try {
        localStorage.setItem('cattery_chubby_skipped_round_v1', JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
    onDismissChubbyChallenge(cat.id);
    onActionToast?.(
      isEn ? 'Skipped for this round' : 'ข้ามคำแนะนำสำหรับรอบนี้แล้ว',
      cat.name
    );
  };

  const chubbyCatsNeedingPrompt = useMemo(() => {
    const now = Date.now();
    return activeCats.filter((c) => {
      if (!isCatChubby(c)) return false;
      if (c.challengeDismissedAt === todayKey) return false;
      const skippedUntil = challengeRoundSkipped[c.id];
      if (typeof skippedUntil === 'number' && skippedUntil > now) return false;
      return true;
    });
  }, [activeCats, todayKey, challengeRoundSkipped]);

  const handleSnoozeAllChallenges = () => {
    const count = chubbyCatsNeedingPrompt.length;
    if (count === 0) return;
    chubbyCatsNeedingPrompt.forEach((c) => onDismissChubbyChallenge(c.id));
    setShowAllChallengePrompts(false);
    onActionToast?.(
      isEn ? `Snoozed all ${count} suggestions` : `เลื่อนคำแนะนำทั้งหมด ${count} รายการไว้ถามทีหลังแล้ว`
    );
  };

  const handleCareAllCats = () => {
    const presentCats = activeCats.filter(
      (c) => Boolean(c.unlocked) && !(c as { isLocked?: boolean }).isLocked && !c.isRunaway
    );
    if (presentCats.length === 0) {
      onActionToast?.(
        isEn ? 'No cats ready in the room yet' : 'ยังไม่มีน้องแมวในห้องตอนนี้นะ',
        isEn ? 'Log a goal step to welcome your first cat!' : 'ลองบันทึกเป้าหมายเพื่อรับน้องแมวเข้าบ้านกัน'
      );
      return;
    }
    const snackCost = FOOD_PORTIONS.snack.cost;
    let petCount = 0;
    let fedCount = 0;
    let remainingShared = sharedTreats;

    presentCats.forEach((cat) => {
      onPetCat(cat.id);
      petCount += 1;
      if (cat.isSecret) {
        if (remainingShared >= snackCost) {
          onFeedCat(cat.id, 'snack');
          remainingShared -= snackCost;
          fedCount += 1;
        }
      } else if ((cat.foodUnits ?? 0) >= snackCost && cat.fullness < 95) {
        onFeedCat(cat.id, 'snack');
        fedCount += 1;
      }
    });

    setSanctuaryCelebrateTick((n) => n + 1);
    onActionToast?.(
      isEn
        ? fedCount > 0
          ? `Petted ${petCount} & gave snacks to ${fedCount} cats!`
          : `Petted all ${petCount} cats!`
        : fedCount > 0
        ? `ลูบหัว ${petCount} ตัว และป้อนขนม ${fedCount} ตัวแล้ว 🐾`
        : `ลูบหัวน้องแมวครบทั้ง ${petCount} ตัวแล้ว 🐾`,
      isEn ? 'Purr~ Everyone feels loved!' : 'เมี้ยว~ น้องๆ อารมณ์ดีกันถ้วนหน้าเลย'
    );
  };

  const activeCatCare = activeCat
    ? getCatCareStatus(activeCat, todayKey, { isRestDay: isTodayRestDay, dailyLogs })
    : null;
  const activeCatProfile = activeCat
    ? resolveCatDisplayProfile({
        cat: activeCat,
        goals,
        allCats: cats,
        isEn,
        isThinCare: activeCatCare?.isThin,
        isRunaway: activeCatCare?.isRunaway,
      })
    : null;
  const activeCatChubby = Boolean(activeCatProfile?.chubby);
  const activeCatPlumpness = activeCatProfile?.plumpness ?? 0;
  const activeCatBodyScore = activeCatProfile?.bodyScore ?? 50;
  const activeCatBodyCondition = activeCatProfile?.bodyCondition ?? 'healthy';
  const activeCatGoalPct =
    activeCatProfile?.progressPercent ??
    getEffectiveCatGoalProgressPercent(activeCat, goals, cats) ??
    0;
  const activeCatAgeStage =
    activeCatProfile?.ageStage ?? getCatAgeStageFromProgress(activeCatGoalPct);
  const activeCatBodyLabel = activeCat?.isSecret
    ? isEn
      ? 'Always Cheerful'
      : 'อารมณ์ดีเสมอ'
    : activeCatProfile?.bodyConditionLabel ?? '';
  const activeCatFood = activeCat?.foodUnits ?? 0;
  const activeSecretMeta = activeCat?.secretId ? SECRET_CAT_MAP[activeCat.secretId] : null;
  const activeBondingInfo = activeCat?.isSecret
    ? getBondingInfo(activeCat.bondingXp ?? 0)
    : null;
  const effectiveTreatBank = activeCat?.isSecret ? sharedTreats : activeCatFood;
  const activeCatToyType = resolveCatToyType(activeCat);
  const activeCatToyMeta = CAT_TOY_META[activeCatToyType];

  useEffect(() => {
    setToyGameActive(false);
    setToyFunScore(0);
    setToySparkles([]);
    toyLastPointerRef.current = null;
    toyCatXRef.current = 50;
    toyLastNearEffectRef.current = 0;
    toyScoreAccumRef.current = 0;
    toyCompletedRef.current = false;
    setToyCatState({
      x: 50,
      jumpY: 0,
      facing: 1,
      tilt: 0,
      leanDeg: 0,
      pounceSquash: false,
      rollDeg: 0,
      bounceTick: 0,
    });
  }, [activeCat?.id, catDetailModalOpen]);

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

  const stageInfo = activeCat
    ? getCatStageInfo(activeCat.isSecret ? activeCat.bondingXp ?? 0 : activeCat.xp)
    : null;
  const effectiveAnim: CatAnimState =
    animAction !== 'idle'
      ? animAction
      : isTodayRestDay
      ? 'sleepingCurled'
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

  const triggerFeedCelebration = (catId: string, bubbleText: string) => {
    const nextTick = Date.now();
    setEatingRoomCatId(catId);
    setFeedHeartBurst({ catId, tick: nextTick });
    setSpeechBubble({ catId, text: bubbleText });
    setCardFeedBubble({ catId, tick: nextTick, text: bubbleText });

    if (feedRoomAnimTimerRef.current) window.clearTimeout(feedRoomAnimTimerRef.current);
    feedRoomAnimTimerRef.current = window.setTimeout(() => {
      setEatingRoomCatId(null);
      feedRoomAnimTimerRef.current = null;
    }, 2400);

    if (speechTimerRef.current) window.clearTimeout(speechTimerRef.current);
    speechTimerRef.current = window.setTimeout(() => {
      setSpeechBubble((prev) => (prev?.catId === catId ? null : prev));
      speechTimerRef.current = null;
    }, 3400);

    if (cardBubbleTimerRef.current) window.clearTimeout(cardBubbleTimerRef.current);
    cardBubbleTimerRef.current = window.setTimeout(() => {
      setCardFeedBubble((prev) => (prev?.tick === nextTick ? null : prev));
      cardBubbleTimerRef.current = null;
    }, 3400);
  };

  const handleFeed = (portion: FeedPortionType) => {
    if (!activeCat) return;
    if (highlightedFeedCatId === activeCat.id) {
      setHighlightedFeedCatId(null);
    }
    const item = FOOD_PORTIONS[portion];
    const cuteFeedSpeech = isEn
      ? 'Yum! Thank you for taking care of yourself 💛'
      : 'งั่มๆ อร่อยจัง! ขอบคุณที่ดูแลตัวเองนะ 💛';
    if (activeCat.isSecret) {
      if (sharedTreats < item.cost) {
        setReactionText(
          isEn
            ? `Not enough Shared Treats yet — write journal notes, log moods, draw tarot, or log goals to earn more!`
            : `แต้มขนมส่วนกลางยังไม่พอค่ะ — จดสมุดบันทึก เช็กอินอารมณ์ เปิดไพ่ หรืออัปเดตเป้าหมายเพื่อสะสมแต้มขนมนะคะ`
        );
        setTimeout(() => setReactionText(''), 3000);
        return;
      }
      onFeedCat(activeCat.id, portion);
      badgeSeqRef.current += 1;
      const badgeId = Date.now() * 1000 + (badgeSeqRef.current % 1000);
      setFoodDeltaBadge({ id: badgeId, amount: item.cost });
      window.setTimeout(() => {
        setFoodDeltaBadge((prev) => (prev?.id === badgeId ? null : prev));
      }, 1400);
      const msg = isEn
        ? `Purr~ ${activeCat.name} loved the special treat! (+${item.xpGain} Bond)`
        : `เมี้ยว~ ${activeCat.name} ชอบขนมมากเลย! (+${item.xpGain} แต้มความผูกพัน)`;
      triggerReaction('eating', msg);
      triggerFeedCelebration(activeCat.id, cuteFeedSpeech);
      onActionToast?.(
        isEn ? `Gave treat to ${activeCat.name}` : `ให้ขนม ${activeCat.name} แล้ว`,
        `-${item.cost} ${isEn ? 'shared treats' : 'แต้มขนมส่วนกลาง'} · +${item.xpGain} ${isEn ? 'Bond' : 'แต้มความผูกพัน'}`
      );
      return;
    }

    if (activeCatFood < item.cost) {
      setReactionText(
        isEn
          ? `Not enough food for ${activeCat.name} yet — log progress on "${activeGoal?.title || activeCat.goalTitle}" to earn more!`
          : `อาหารเฉพาะของ ${activeCat.name} ยังไม่พอค่ะ — ลองไปทำเป้าหมาย "${activeGoal?.title || activeCat.goalTitle}" เพิ่มนะคะ`
      );
      setTimeout(() => setReactionText(''), 2800);
      return;
    }
    const willOverfeed = activeCat.fullness >= 85;
    onFeedCat(activeCat.id, portion);
    badgeSeqRef.current += 1;
    const badgeId = Date.now() * 1000 + (badgeSeqRef.current % 1000);
    setFoodDeltaBadge({ id: badgeId, amount: item.cost });
    window.setTimeout(() => {
      setFoodDeltaBadge((prev) => (prev?.id === badgeId ? null : prev));
    }, 1400);
    const msg = willOverfeed
      ? isEn
        ? `Yum! ${activeCat.name} is getting extra chubby! (+${item.xpGain} Bond)`
        : `งั่มๆ ${activeCat.name} อิ่มมากจนเริ่มตุ้ยนุ้ยแล้ว! (+${item.xpGain} แต้มความผูกพัน)`
      : isEn
      ? `Yummy! ${activeCat.name} gained +${item.xpGain} Bond & +${item.fullnessGain}% fullness`
      : `งั่มๆ อร่อยจัง! ${activeCat.name} ได้ +${item.xpGain} แต้มความผูกพัน และอิ่มขึ้น +${item.fullnessGain}%`;
    triggerReaction('eating', msg);
    triggerFeedCelebration(activeCat.id, cuteFeedSpeech);
    onActionToast?.(
      isEn ? `Fed ${activeCat.name}` : `ให้อาหาร ${activeCat.name} แล้ว`,
      `-${item.cost} ${isEn ? 'food' : 'หน่วย'} · +${item.xpGain} ${isEn ? 'Bond' : 'แต้มความผูกพัน'} · ${isEn ? 'Fullness' : 'อิ่ม'} +${item.fullnessGain}%`
    );
  };

  const handlePet = () => {
    if (!activeCat) return;
    onPetCat(activeCat.id);
    setFeedHeartBurst({ catId: activeCat.id, tick: Date.now() });
    triggerReaction(
      'happy',
      activeCat.isSecret
        ? isEn
          ? `Sparkle purr~ ${activeCat.name} feels closer to you! (+Bond)`
          : `เมี้ยว~ ${activeCat.name} คลอเคลียอย่างมีความสุข (+แต้มความผูกพัน)`
        : isEn
        ? `Purr~ ${activeCat.name} loves the pets! (+8 Happiness)`
        : `เมี้ยว~ ${activeCat.name} อารมณ์ดีมาก (+8 ความสุข)`
    );
  };

  const finishToyMiniGame = () => {
    if (!activeCat || toyCompletedRef.current) return;
    toyCompletedRef.current = true;
    setToyGameActive(false);
    setToyFunScore(0);
    setToySparkles([]);
    toyLastPointerRef.current = null;
    toyScoreAccumRef.current = 0;
    if (toyJumpResetTimerRef.current) {
      window.clearTimeout(toyJumpResetTimerRef.current);
      toyJumpResetTimerRef.current = null;
    }
    toyCatXRef.current = 50;
    toyLastNearEffectRef.current = 0;
    setToyCatState({
      x: 50,
      jumpY: 0,
      facing: 1,
      tilt: 0,
      leanDeg: 0,
      pounceSquash: false,
      rollDeg: 0,
      bounceTick: 0,
    });

    const prevScore = getCatBodyScore(activeCat);
    if (onPlayWithCat) {
      onPlayWithCat(activeCat.id);
    } else {
      onPetCat(activeCat.id);
    }
    const nextTick = Date.now();
    setFeedHeartBurst({ catId: activeCat.id, tick: nextTick });

    const toyMeta = CAT_TOY_META[resolveCatToyType(activeCat)];
    const playSpeech = isEn
      ? prevScore > 75
        ? toyMeta.thanksChubbyEn
        : toyMeta.thanksEn
      : prevScore > 75
      ? toyMeta.thanksChubbyTh
      : toyMeta.thanksTh;

    setSpeechBubble({ catId: activeCat.id, text: playSpeech });
    setCardFeedBubble({ catId: activeCat.id, tick: nextTick, text: playSpeech });
    if (speechTimerRef.current) window.clearTimeout(speechTimerRef.current);
    speechTimerRef.current = window.setTimeout(() => {
      setSpeechBubble((prev) => (prev?.catId === activeCat.id ? null : prev));
      speechTimerRef.current = null;
    }, 3400);
    if (cardBubbleTimerRef.current) window.clearTimeout(cardBubbleTimerRef.current);
    cardBubbleTimerRef.current = window.setTimeout(() => {
      setCardFeedBubble((prev) => (prev?.tick === nextTick ? null : prev));
      cardBubbleTimerRef.current = null;
    }, 3400);

    const drop = activeCat.isSecret
      ? 0
      : prevScore > 75
      ? 10
      : prevScore > 40
      ? Math.min(8, prevScore - 35)
      : prevScore >= 30
      ? Math.min(3, prevScore - 30)
      : 0;

    const toyLabel = isEn ? toyMeta.nameEn : toyMeta.nameTh;
    const msg = activeCat.isSecret
      ? isEn
        ? `${toyMeta.emoji} ${activeCat.name} loved playing with ${toyLabel}! (+Bond)`
        : `${toyMeta.emoji} ${activeCat.name} เล่น${toyLabel}อย่างมีความสุข (+แต้มความผูกพัน)`
      : drop > 0
      ? isEn
        ? `Great exercise with ${toyLabel}! (-${drop} Body Score · +10 Happiness)`
        : `เล่น${toyLabel}สนุกมาก! ${activeCat.name} หุ่นฟิตขึ้น (-${drop} รูปร่าง · +10 ความสุข)`
      : isEn
      ? `Fun playtime with ${toyLabel}! (+10 Happiness)`
      : `เล่น${toyLabel}สนุกมาก! ${activeCat.name} อารมณ์ดีสุดๆ (+10 ความสุข)`;

    triggerReaction('happy', msg);
    onActionToast?.(
      isEn
        ? `Played ${toyLabel} with ${activeCat.name} ${toyMeta.emoji}`
        : `เล่น${toyLabel}กับ ${activeCat.name} แล้ว ${toyMeta.emoji}`,
      drop > 0
        ? isEn
          ? `Body Score -${drop} · Happiness +10`
          : `คะแนนรูปร่าง -${drop} · ความสุข +10`
        : isEn
        ? 'Happiness +10'
        : 'ความสุข +10'
    );
  };

  const handlePlayWithToy = () => {
    if (!activeCat || !activeCat.unlocked || activeCatCare?.isRunaway) return;
    if (catCardMode === 'compact') {
      setCatCardMode('large');
    }
    toyCompletedRef.current = false;
    toyScoreAccumRef.current = 0;
    toyLastPointerRef.current = null;
    setToyFunScore(0);
    setToySparkles([]);
    setCardFeedBubble(null);
    setReactionText('');
    setToyPointerPos(
      activeCatToyType === 'yarn'
        ? { x: 72, y: 84 }
        : activeCatToyType === 'laser'
        ? { x: 74, y: 74 }
        : { x: 66, y: 34 }
    );
    toyCatXRef.current = 42;
    toyLastNearEffectRef.current = 0;
    setToyCatState({
      x: 42,
      jumpY: 0,
      facing: 1,
      tilt: 0,
      leanDeg: 0,
      pounceSquash: false,
      rollDeg: 0,
      bounceTick: 0,
    });
    setToyGameActive(true);
  };

  const spawnToySparkle = (xPct: number, yPct: number, emoji: string) => {
    toySparkleSeqRef.current += 1;
    const id = Date.now() * 1000 + (toySparkleSeqRef.current % 1000);
    setToySparkles((prev) => [...prev.slice(-6), { id, x: xPct, y: yPct, emoji }]);
    window.setTimeout(() => {
      setToySparkles((prev) => prev.filter((s) => s.id !== id));
    }, 900);
  };

  const updateToyFromPointer = (clientX: number, clientY: number, isInitialTap = false) => {
    if (!toyGameActive || toyCompletedRef.current || !toyStageRef.current) return;
    const rect = toyStageRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const rawX = ((clientX - rect.left) / rect.width) * 100;
    const rawY = ((clientY - rect.top) / rect.height) * 100;
    const xPct = Math.max(8, Math.min(92, rawX));
    const yPct = Math.max(10, Math.min(90, rawY));

    setToyPointerPos({ x: xPct, y: yPct });

    const now = performance.now();
    const prev = toyLastPointerRef.current;
    toyLastPointerRef.current = { x: xPct, y: yPct, time: now };

    const dx = prev ? xPct - prev.x : 0;
    const dy = prev ? yPct - prev.y : 0;
    const dist = isInitialTap ? 8 : Math.hypot(dx, dy);

    const prevCatX = toyCatXRef.current;
    const nearCatDist = Math.hypot(xPct - prevCatX, yPct - 58);
    const isNearCat = nearCatDist < 28;

    // Distinct cat animation & physics per personal toyType (expressive bounce + left-right lean for ALL body shapes)
    setToyCatState((prevCat) => {
      const catTargetX =
        activeCatToyType === 'laser'
          ? Math.max(14, Math.min(86, xPct))
          : activeCatToyType === 'yarn'
          ? Math.max(16, Math.min(84, xPct - Math.sign(dx || 1) * 6))
          : Math.max(18, Math.min(82, xPct));

      toyCatXRef.current = catTargetX;

      const facing: 1 | -1 =
        Math.abs(xPct - prevCat.x) > 1.5
          ? xPct >= prevCat.x
            ? 1
            : -1
          : prevCat.facing;

      let nextJumpY = prevCat.jumpY;
      let nextPounceSquash = false;
      let nextBounceTick = prevCat.bounceTick;
      const nextRollDeg =
        activeCatToyType === 'yarn' ? prevCat.rollDeg + dx * 6.5 : prevCat.rollDeg;
      const nextTilt = Math.max(-28, Math.min(28, dx * 3.2));
      // Playful left-right body lean toward toy position (works in world space regardless of flip)
      const rawLean = (xPct - prevCat.x) * 0.42 + dx * 1.1;
      const nextLeanDeg = Math.max(-13, Math.min(13, rawLean || facing * 5));

      if (activeCatToyType === 'wand') {
        // Feather wand: joyful mid-air bounce/jump to swat dangling feather
        if (dist > 1.8 || yPct < 58 || isNearCat) {
          nextJumpY = -24 - Math.min(12, Math.round(dist * 0.9) + (isNearCat ? 4 : 0));
          nextBounceTick += 1;
        }
      } else if (activeCatToyType === 'laser') {
        // Red laser: rapid left-right sprint + excited hops chasing the dot
        nextJumpY = dist > 3 || isNearCat ? -12 : -6;
        if (dist > 4 || isNearCat) nextBounceTick += 1;
      } else if (activeCatToyType === 'yarn') {
        // Yarn ball: bouncy floor chase + playful floor pounce
        nextJumpY = isNearCat ? -14 : dist > 3.5 ? -9 : -3;
        nextPounceSquash = Math.abs(xPct - prevCat.x) < 18 && dist > 1.5;
        if (nextPounceSquash || isNearCat) nextBounceTick += 1;
      } else {
        // Fish plush: bouncy jump-chomp + rising hearts
        if (dist > 1.8 || isInitialTap || isNearCat) {
          nextJumpY = -22 - Math.min(10, Math.round(dist * 0.8) + (isNearCat ? 4 : 0));
          nextBounceTick += 1;
        }
      }

      return {
        x: catTargetX,
        jumpY: nextJumpY,
        facing,
        tilt: nextTilt,
        leanDeg: nextLeanDeg,
        pounceSquash: nextPounceSquash,
        rollDeg: nextRollDeg,
        bounceTick: nextBounceTick,
      };
    });

    if (toyJumpResetTimerRef.current) window.clearTimeout(toyJumpResetTimerRef.current);
    toyJumpResetTimerRef.current = window.setTimeout(() => {
      setToyCatState((prevCat) => ({
        ...prevCat,
        jumpY: 0,
        tilt: 0,
        leanDeg: 0,
        pounceSquash: false,
      }));
    }, activeCatToyType === 'laser' ? 150 : 250);

    // Accumulate Fun meter (0..100) — extra boost when toy approaches close to the cat
    if (dist > 0.6 || isNearCat) {
      const prevAccum = toyScoreAccumRef.current;
      const baseGain = Math.min(5.5, Math.max(isNearCat ? 1.8 : 0, dist * 0.42));
      const gain = isNearCat ? Math.min(6.8, baseGain * 1.35) : baseGain;
      const nextAccum = Math.min(100, prevAccum + gain);
      toyScoreAccumRef.current = nextAccum;
      const rounded = Math.min(100, Math.round(nextAccum));
      setToyFunScore(rounded);

      // Spawn floating hearts (♡), sparkles (✨), or music notes (♪) around the cat when toy comes near
      const nearPool =
        activeCatToyType === 'fish'
          ? ['♡', '❤️', '✨', '♪', '💛']
          : ['♡', '✨', '♪'];

      if (isNearCat && now - toyLastNearEffectRef.current > 220) {
        toyLastNearEffectRef.current = now;
        const idx = toySparkleSeqRef.current % nearPool.length;
        const offsetX = ((toySparkleSeqRef.current % 3) - 1) * 12;
        const spawnX = Math.max(12, Math.min(88, toyCatXRef.current + offsetX));
        const spawnY = 24 + (toySparkleSeqRef.current % 3) * 10;
        spawnToySparkle(spawnX, spawnY, nearPool[idx]);
      } else {
        const prevBucket = Math.floor(prevAccum / (activeCatToyType === 'fish' ? 12 : 18));
        const nextBucket = Math.floor(nextAccum / (activeCatToyType === 'fish' ? 12 : 18));
        if (nextBucket > prevBucket) {
          const sparkleEmoji = nearPool[nextBucket % nearPool.length];
          spawnToySparkle(
            Math.max(12, Math.min(88, toyCatXRef.current)),
            Math.max(16, Math.min(48, yPct - 10)),
            sparkleEmoji
          );
        }
      }

      if (rounded >= 100) {
        window.setTimeout(() => {
          finishToyMiniGame();
        }, 160);
      }
    }
  };

  const handleToyPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!toyGameActive) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore pointer capture errors on synthetic events
    }
    updateToyFromPointer(e.clientX, e.clientY, true);
  };

  const handleToyPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!toyGameActive) return;
    // Allow mouse hover OR active touch/pointer drag
    if (e.pointerType !== 'mouse' && e.buttons === 0) return;
    updateToyFromPointer(e.clientX, e.clientY, false);
  };

  const buildCatSpeechLine = (cat: CompanionCat): string => {
    if (!cat.unlocked) {
      return isEn ? 'Peek-a-boo! Log progress to unlock me~' : 'แอบอยู่ตรงนี้~ มาทำเป้าปลดล็อกกันนะ!';
    }
    if (isTodayRestDay) {
      return isEn
        ? 'Rest Day~ Napping right beside you today 🌿'
        : 'วันพักใจ~ นอนพักเป็นเพื่อนคุณอยู่นะ พลังไม่ลดเลย 🌿';
    }
    const care = getCatCareStatus(cat, todayKey, { isRestDay: isTodayRestDay, dailyLogs });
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
    setCatCardMode('large');
    setCatDetailModalOpen(true);
    const target = cats.find((c) => c.id === catId);
    if (target) {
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
    setCatCardMode('large');
    setCatDetailModalOpen(true);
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

  const unlockedFamilySecretSet = useMemo(() => {
    const s = new Set<SecretCatId>(familyRoom?.unlockedFamilySecretCats || []);
    cats.forEach((c) => {
      if (c.isSecret && c.unlocked && c.secretId) {
        s.add(c.secretId);
      }
    });
    return s;
  }, [familyRoom?.unlockedFamilySecretCats, cats]);

  const buildCoopGoalCatSpeech = (
    catName: string,
    goalTitle: string,
    mode: 'tap' | 'pet' | 'treat' | 'play'
  ): string => {
    if (mode === 'play') {
      const pool = isEn
        ? [
            `Yay~ Leaping for the feather wand was so fun! Let's cheer on "${goalTitle}"! 🪶`,
            `Zoomies! Playing with ${catName} powered up "${goalTitle}"! 🪶✨`,
          ]
        : [
            `เย้~ กระโดดตะปบไม้ตกแมวสนุกจัง! มาสู้เป้าหมาย "${goalTitle}" ด้วยกันนะ 🪶`,
            `ฟินมากเลย~ เล่นกับ ${catName} แล้วมีแรงลุย "${goalTitle}" เต็มร้อย! 🪶✨`,
          ];
      return pool[Math.floor(Math.random() * pool.length)];
    }
    if (mode === 'treat') {
      const pool = isEn
        ? [
            `Yum! Thanks for the shared treat — let's keep rocking "${goalTitle}"! 🐟💕`,
            `Purr~ So tasty! ${catName} is powered up for "${goalTitle}"! ✨`,
          ]
        : [
            `งั่มๆ อร่อยจัง! ได้ขนมแล้ว มาสู้เป้าหมาย "${goalTitle}" ด้วยกันต่อนะ! 🐟💕`,
            `เมี้ยว~ ขอบคุณขนมส่วนกลางนะ ${catName} มีแรงเชียร์ "${goalTitle}" เต็มร้อยเลย! ✨`,
          ];
      return pool[Math.floor(Math.random() * pool.length)];
    }
    if (mode === 'pet') {
      const pool = isEn
        ? [
            `Purr~ Love the head pets! Cheering everyone on "${goalTitle}"! 💛`,
            `Meow~ So cozy! Let's finish "${goalTitle}" together! 🐾`,
          ]
        : [
            `เมี้ยว~ ชอบให้ลูบหัวจัง! ช่วยกันทำ "${goalTitle}" ต่อไปนะทุกคน 💛`,
            `ครืดๆ ฟินจัง~ ${catName} เป็นกำลังใจให้เป้าหมาย "${goalTitle}" นะ! 🐾`,
          ];
      return pool[Math.floor(Math.random() * pool.length)];
    }
    const pool = isEn
      ? [
          `Meow~ ${catName} is cheering on "${goalTitle}"! 🐾`,
          `Let's grow together with "${goalTitle}"! ☀️`,
          `Purr~ Tap to pet or share treats with me! 💕`,
        ]
      : [
          `เมี้ยว~ ${catName} กำลังเชียร์ "${goalTitle}" อยู่น้า! 🐾`,
          `มาช่วยกันทำ "${goalTitle}" ให้โตไปด้วยกันนะ! ☀️`,
          `แวะมาลูบหัวหรือป้อนขนม ${catName} ได้เลยนะ 💕`,
        ];
    return pool[Math.floor(Math.random() * pool.length)];
  };

  const triggerParkCatReaction = (catKey: string, label: string, customText?: string) => {
    const phrases = isEn
      ? [
          `Purr~ ${label} loves sunny park strolls! ☀️`,
          `Meow! Happy to play together! 💕`,
          `*rolls on the soft grass* 🌿`,
          `Purrr... so cozy outdoors! 🐾`,
        ]
      : [
          `เมี้ยว~ ${label} ชอบมาเดินเล่นในสวนจัง! ☀️`,
          `ดีใจที่ได้มาเจอเพื่อนๆ ทุกคนเลย 💕`,
          `*กลิ้งเล่นบนสนามหญ้านุ่มๆ* 🌿`,
          `ฟินมากเลย แดดอุ่นสบายจัง 🐾`,
        ];
    const picked = customText || phrases[Math.floor(Math.random() * phrases.length)];
    setParkReaction({ id: catKey, text: picked });
    if (parkReactionTimerRef.current) {
      window.clearTimeout(parkReactionTimerRef.current);
    }
    parkReactionTimerRef.current = window.setTimeout(() => {
      setParkReaction(null);
    }, 2800);
  };

  const handleCareSelectedFamilyGoalCat = async (
    goal: FamilySharedGoal,
    catName: string,
    action: 'pet' | 'treat' | 'play',
    portion?: FeedPortionType
  ) => {
    if (!onCareFamilyGoalCat) return;
    const cost =
      action === 'treat'
        ? portion
          ? FOOD_PORTIONS[portion].cost
          : FAMILY_PARK_TREAT_COST
        : 0;
    if (action === 'treat' && sharedTreats < cost) {
      setFamilyGoalCareFeedback({
        goalId: goal.id,
        anim: 'idle',
        text: isEn
          ? `Need ${cost} shared treats — log family goal progress to earn more!`
          : `ขนมส่วนกลางยังไม่พอ (ใช้ ${cost} ชิ้น) — บันทึกเป้าหมายร่วมเพื่อสะสมขนมเพิ่มนะ!`,
      });
      if (goalCareAnimTimerRef.current) {
        window.clearTimeout(goalCareAnimTimerRef.current);
      }
      goalCareAnimTimerRef.current = window.setTimeout(() => {
        setFamilyGoalCareFeedback((prev) => (prev?.goalId === goal.id ? null : prev));
      }, 2800);
      return;
    }
    await onCareFamilyGoalCat(goal.id, action, portion);
    if (action === 'treat' && cost > 0) {
      badgeSeqRef.current += 1;
      const badgeId = Date.now() * 1000 + (badgeSeqRef.current % 1000);
      setFamilyFoodDeltaBadge({ id: badgeId, amount: cost });
      window.setTimeout(() => {
        setFamilyFoodDeltaBadge((prev) => (prev?.id === badgeId ? null : prev));
      }, 1400);
    }
    setFamilyHeartBurst({ goalId: goal.id, tick: Date.now() });
    const line = buildCoopGoalCatSpeech(catName, goal.title, action);
    setFamilyGoalCareFeedback({
      goalId: goal.id,
      anim: action === 'treat' ? 'eating' : 'happy',
      text: line,
    });
    triggerParkCatReaction(`goal-${goal.id}`, catName, line);
    if (goalCareAnimTimerRef.current) {
      window.clearTimeout(goalCareAnimTimerRef.current);
    }
    goalCareAnimTimerRef.current = window.setTimeout(() => {
      setFamilyGoalCareFeedback((prev) =>
        prev && prev.goalId === goal.id ? { ...prev, anim: 'idle' } : prev
      );
    }, 2400);
  };

  const spawnFamilyToySparkle = (xPct: number, yPct: number, emoji: string) => {
    familyToySparkleSeqRef.current += 1;
    const id = Date.now() * 1000 + (familyToySparkleSeqRef.current % 1000);
    setFamilyToySparkles((prev) => [...prev.slice(-6), { id, x: xPct, y: yPct, emoji }]);
    window.setTimeout(() => {
      setFamilyToySparkles((prev) => prev.filter((s) => s.id !== id));
    }, 900);
  };

  const finishFamilyToyMiniGame = (goal: FamilySharedGoal, catName: string) => {
    if (familyToyCompletedRef.current) return;
    familyToyCompletedRef.current = true;
    setFamilyToyGameActive(false);
    setFamilyToyFunScore(0);
    setFamilyToySparkles([]);
    familyToyLastPointerRef.current = null;
    familyToyScoreAccumRef.current = 0;
    if (familyToyJumpResetTimerRef.current) {
      window.clearTimeout(familyToyJumpResetTimerRef.current);
      familyToyJumpResetTimerRef.current = null;
    }
    familyToyCatXRef.current = 50;
    familyToyLastNearEffectRef.current = 0;
    setFamilyToyCatState({
      x: 50,
      jumpY: 0,
      facing: 1,
      tilt: 0,
      leanDeg: 0,
      pounceSquash: false,
      rollDeg: 0,
      bounceTick: 0,
    });
    void handleCareSelectedFamilyGoalCat(goal, catName, 'play');
  };

  const startFamilyToyMiniGame = () => {
    familyToyCompletedRef.current = false;
    familyToyScoreAccumRef.current = 0;
    familyToyLastPointerRef.current = null;
    setFamilyToyFunScore(0);
    setFamilyToySparkles([]);
    setFamilyToyPointerPos({ x: 66, y: 34 });
    familyToyCatXRef.current = 42;
    familyToyLastNearEffectRef.current = 0;
    setFamilyToyCatState({
      x: 42,
      jumpY: 0,
      facing: 1,
      tilt: 0,
      leanDeg: 0,
      pounceSquash: false,
      rollDeg: 0,
      bounceTick: 0,
    });
    setFamilyToyGameActive(true);
  };

  const updateFamilyToyFromPointer = (
    clientX: number,
    clientY: number,
    goal: FamilySharedGoal,
    catName: string,
    isInitialTap = false
  ) => {
    if (!familyToyGameActive || familyToyCompletedRef.current || !familyToyStageRef.current) return;
    const rect = familyToyStageRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const rawX = ((clientX - rect.left) / rect.width) * 100;
    const rawY = ((clientY - rect.top) / rect.height) * 100;
    const xPct = Math.max(8, Math.min(92, rawX));
    const yPct = Math.max(10, Math.min(90, rawY));
    setFamilyToyPointerPos({ x: xPct, y: yPct });

    const now = performance.now();
    const prev = familyToyLastPointerRef.current;
    familyToyLastPointerRef.current = { x: xPct, y: yPct, time: now };

    const dx = prev ? xPct - prev.x : 0;
    const dy = prev ? yPct - prev.y : 0;
    const dist = isInitialTap ? 8 : Math.hypot(dx, dy);

    const prevCatX = familyToyCatXRef.current;
    const nearCatDist = Math.hypot(xPct - prevCatX, yPct - 58);
    const isNearCat = nearCatDist < 28;

    setFamilyToyCatState((prevCat) => {
      const catTargetX = Math.max(18, Math.min(82, xPct));
      familyToyCatXRef.current = catTargetX;
      const facing: 1 | -1 =
        Math.abs(xPct - prevCat.x) > 1.5
          ? xPct >= prevCat.x
            ? 1
            : -1
          : prevCat.facing;
      let nextJumpY = prevCat.jumpY;
      let nextBounceTick = prevCat.bounceTick;
      const nextTilt = Math.max(-28, Math.min(28, dx * 3.2));
      const rawLean = (xPct - prevCat.x) * 0.42 + dx * 1.1;
      const nextLeanDeg = Math.max(-13, Math.min(13, rawLean || facing * 5));

      if (dist > 1.8 || yPct < 58 || isNearCat) {
        nextJumpY = -24 - Math.min(12, Math.round(dist * 0.9) + (isNearCat ? 4 : 0));
        nextBounceTick += 1;
      }

      return {
        x: catTargetX,
        jumpY: nextJumpY,
        facing,
        tilt: nextTilt,
        leanDeg: nextLeanDeg,
        pounceSquash: false,
        rollDeg: prevCat.rollDeg,
        bounceTick: nextBounceTick,
      };
    });

    if (familyToyJumpResetTimerRef.current) {
      window.clearTimeout(familyToyJumpResetTimerRef.current);
    }
    familyToyJumpResetTimerRef.current = window.setTimeout(() => {
      setFamilyToyCatState((prevCat) => ({
        ...prevCat,
        jumpY: 0,
        tilt: 0,
        leanDeg: 0,
        pounceSquash: false,
      }));
    }, 250);

    if (dist > 0.6 || isNearCat) {
      const prevAccum = familyToyScoreAccumRef.current;
      const baseGain = Math.min(5.5, Math.max(isNearCat ? 1.8 : 0, dist * 0.42));
      const gain = isNearCat ? Math.min(6.8, baseGain * 1.35) : baseGain;
      const nextAccum = Math.min(100, prevAccum + gain);
      familyToyScoreAccumRef.current = nextAccum;
      const rounded = Math.min(100, Math.round(nextAccum));
      setFamilyToyFunScore(rounded);

      const nearPool = ['♡', '✨', '♪'];
      if (isNearCat && now - familyToyLastNearEffectRef.current > 220) {
        familyToyLastNearEffectRef.current = now;
        const idx = familyToySparkleSeqRef.current % nearPool.length;
        const offsetX = ((familyToySparkleSeqRef.current % 3) - 1) * 12;
        const spawnX = Math.max(12, Math.min(88, familyToyCatXRef.current + offsetX));
        const spawnY = 24 + (familyToySparkleSeqRef.current % 3) * 10;
        spawnFamilyToySparkle(spawnX, spawnY, nearPool[idx]);
      } else {
        const prevBucket = Math.floor(prevAccum / 18);
        const nextBucket = Math.floor(nextAccum / 18);
        if (nextBucket > prevBucket) {
          spawnFamilyToySparkle(
            Math.max(12, Math.min(88, familyToyCatXRef.current)),
            Math.max(16, Math.min(48, yPct - 10)),
            nearPool[nextBucket % nearPool.length]
          );
        }
      }

      if (rounded >= 100) {
        window.setTimeout(() => {
          finishFamilyToyMiniGame(goal, catName);
        }, 160);
      }
    }
  };

  const getFamilySecretProgress = (sid: SecretCatId) => {
    if (sid === 'secret_harmony_twins') {
      return {
        cur: Math.min(7, familyCoopStats.streakDays),
        max: 7,
        unit: isEn ? 'days' : 'วัน',
        cond: isEn
          ? 'Complete family co-op goals 7 days in a row'
          : 'ทำเป้าหมายครอบครัวต่อเนื่องครบ 7 วัน',
      };
    }
    if (sid === 'secret_cozy_homemaker') {
      return {
        cur: Math.min(15, familyCoopStats.choreCheckIns),
        max: 15,
        unit: isEn ? 'times' : 'ครั้ง',
        cond: isEn
          ? 'Complete 15 household/chore goals together'
          : 'ช่วยกันทำงานบ้าน/จัดบ้านครบ 15 ครั้ง',
      };
    }
    return {
      cur: Math.min(10, familyCoopStats.activeCheckIns),
      max: 10,
      unit: isEn ? 'times' : 'ครั้ง',
      cond: isEn
        ? 'Complete 10 exercise/walking goals together'
        : 'ชวนกันออกกำลังกาย/เดินวิ่งครบ 10 ครั้ง',
    };
  };

  const getSecretCatProgress = (sid: SecretCatId) => {
    if (sid === 'secret_crystal') {
      return {
        cur: isPro ? 1 : 0,
        max: 1,
        unit: 'Pro',
        cond: isEn
          ? 'Unlocked automatically as an instant gift for Cattery Pro'
          : 'ปลดล็อกอัตโนมัติทันทีเป็นของขวัญสำหรับผู้ใช้ Cattery Pro',
      };
    }
    if (
      sid === 'secret_harmony_twins' ||
      sid === 'secret_cozy_homemaker' ||
      sid === 'secret_active_buddy'
    ) {
      return getFamilySecretProgress(sid);
    }
    if (sid === 'secret_harmony') {
      const allDims: LifeDimension[] = [
        'work',
        'finance',
        'relationships',
        'growth',
        'physical',
        'mental',
      ];
      const doneDims = allDims.filter(
        (dim) =>
          cats.some((c) => !c.isSecret && c.dimension === dim && c.inHallOfFame) ||
          goals.some((g) => g.dimension === dim && g.completionOutcome === 'hall_of_fame')
      ).length;
      return {
        cur: Math.min(6, doneDims),
        max: 6,
        unit: isEn ? 'dims' : 'มิติ',
        cond: isEn
          ? 'Graduate 1 goal into Hall of Fame in all 6 life dimensions'
          : 'พิชิตเป้าหมายเข้า Hall of Fame ให้ครบทั้ง 6 มิติชีวิต',
      };
    }
    if (sid === 'secret_phoenix') {
      const comebackDone = goals.some((g) => {
        const pct = getGoalProgressPercent(g);
        const isCompleted = pct >= 100 || g.completionOutcome === 'hall_of_fame';
        if (!isCompleted) return false;
        const linkedCat = cats.find((c) => !c.isSecret && c.goalId === g.id);
        return Boolean(linkedCat?.returnedAt || g.lastScaledAt);
      })
        ? 1
        : 0;
      return {
        cur: comebackDone,
        max: 1,
        unit: isEn ? 'goal' : 'เป้า',
        cond: isEn
          ? 'Complete a renewed, rescaled, or returned-cat goal'
          : 'กลับมาดูแลเป้าหมายที่เคยหยุดชะงักหรือปรับเป้าจนสำเร็จ',
      };
    }
    if (sid === 'secret_mystic') {
      const logs = Object.values(dailyLogs || {});
      const hasTarot = logs.some((l) => Boolean(l.tarotDraw));
      const reflectionDays = logs.filter(
        (l) => l.moodScore != null || Boolean(l.bedtimeStory && l.bedtimeStory.trim().length > 0)
      ).length;
      const clampedDays = Math.min(14, reflectionDays);
      return {
        cur: clampedDays + (hasTarot ? 1 : 0),
        max: 15,
        unit: isEn ? 'steps' : 'เงื่อนไข',
        customLabel: isEn
          ? `Reflections ${clampedDays}/14 days · Tarot ${hasTarot ? '1/1 ✓' : '0/1'}`
          : `บันทึกใจ ${clampedDays}/14 วัน · เปิดไพ่ ${hasTarot ? '1/1 ✓' : '0/1'}`,
        cond: isEn
          ? 'Draw Daily Tarot & log bedtime mood/reflections for 14 days'
          : 'เปิดไพ่พี่สาวประจำวันและบันทึกใจก่อนนอนครบ 14 วัน',
      };
    }
    if (sid === 'secret_maneki') {
      const noSpendDays = Object.values(dailyLogs || {}).filter((l) =>
        Boolean(l.noSpendingDay)
      ).length;
      return {
        cur: Math.min(10, noSpendDays),
        max: 10,
        unit: isEn ? 'days' : 'วัน',
        cond: isEn
          ? 'Complete 10 No Spending Days'
          : 'พิชิตวันงดช้อปปิ้ง (No Spending Day) ครบ 10 วัน',
      };
    }
    // secret_shadow
    return {
      cur: Math.min(100, totalCatPets),
      max: 100,
      unit: isEn ? 'pets' : 'ครั้ง',
      cond: isEn
        ? 'Pet cats in the living room 100 times'
        : 'ลูบหัวน้องแมวในห้องนั่งเล่นสะสมครบ 100 ครั้ง',
    };
  };

  interface ParkPoseSpot {
    left: number;
    bottom: number;
    activity: CatAnimState;
    roam?: boolean;
  }

  type ParkCatItem =
    | {
        kind: 'goal';
        key: string;
        goal: FamilySharedGoal;
        coat: CompanionCat['coat'];
        catName: string;
        label: string;
        stats: ReturnType<typeof computeCoopGoalCatStats>;
        stage: 1 | 2 | 3 | 4;
        isPendingReveal: boolean;
        isHungry: boolean;
        pose: ParkPoseSpot;
      }
    | {
        kind: 'secret';
        key: string;
        secretId: SecretCatId;
        coat: CompanionCat['coat'];
        catName: string;
        label: string;
        stage: 1 | 2 | 3 | 4;
        bondingXp: number;
        bondingLevel: number;
        growthProgress: number;
        pose: ParkPoseSpot;
      };

  const parkBasePoses = useMemo<ParkPoseSpot[]>(
    () => [
      { left: 11, bottom: 7, activity: 'walking', roam: true },
      { left: 89, bottom: 8, activity: 'playing' },
      { left: 26, bottom: 13, activity: 'sleepingCurled' },
      { left: 74, bottom: 13, activity: 'scratchingEar' },
      { left: 43, bottom: 5, activity: 'jumping' },
      { left: 59, bottom: 11, activity: 'grooming' },
    ],
    []
  );

  const allParkCats = useMemo<ParkCatItem[]>(() => {
    if (!familyRoom) return [];
    const items: ParkCatItem[] = [];
    const sharedGoals = familyRoom.sharedGoals || [];
    const nowMs = Date.now();

    sharedGoals.forEach((goal, idx) => {
      const coatMeta = getCatCoatMeta(goal.catCoat);
      const isPendingReveal = goal.currentTotal <= 0;
      const catName =
        goal.catName?.trim() || (isEn ? coatMeta.defaultNameEn : coatMeta.defaultNameTh);
      const care = familyCoopStats.sharedCatCare?.[getFamilyGoalCatCareKey(goal.id)];
      const stats = computeCoopGoalCatStats(goal, care);
      const stage = Math.min(4, Math.max(1, Math.ceil(stats.level / 2))) as 1 | 2 | 3 | 4;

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
      const isHungry =
        !isPendingReveal &&
        !goal.completed &&
        daysSinceLastContrib >= 2 &&
        stats.happiness < 80;

      const pose = parkBasePoses[idx % parkBasePoses.length];
      items.push({
        kind: 'goal',
        key: `goal-${goal.id}`,
        goal,
        coat: coatMeta.id,
        catName,
        label: isPendingReveal
          ? `${isEn ? 'Pending (?)' : 'รอเปิดตัว (?)'} • ${goal.title}`
          : `${catName} • ${goal.title}`,
        stats,
        stage,
        isPendingReveal,
        isHungry,
        pose,
      });
    });

    // Unlocked family secret cats also stroll & play in the outdoor park!
    FAMILY_SECRET_CAT_IDS.forEach((sid, idx) => {
      if (!unlockedFamilySecretSet.has(sid)) return;
      const meta = SECRET_CAT_MAP[sid];
      const pose = parkBasePoses[(sharedGoals.length + idx) % parkBasePoses.length];
      const name = isEn ? meta.nameEn : meta.nameTh;
      const secretCareXp = getSyncedFamilySecretBondXp(sid);
      items.push({
        kind: 'secret',
        key: `secret-${sid}`,
        secretId: sid,
        coat: meta.baseCoat,
        catName: name,
        label: `✨ ${name}`,
        stage: getCatStageInfo(secretCareXp).stage,
        bondingXp: secretCareXp,
        bondingLevel: getBondingInfo(secretCareXp).level,
        growthProgress: getSecretCatGrowthProgressPercent(secretCareXp),
        pose,
      });
    });

    return items;
  }, [familyRoom, familyCoopStats.sharedCatCare, cats, unlockedFamilySecretSet, isEn, parkBasePoses]);

  // Filter out locked/pending mystery cats from the Shared Park room scene (they still appear as silhouette cards in the list below)
  const unlockedParkCats = useMemo(
    () => allParkCats.filter((item) => !(item.kind === 'goal' && item.isPendingReveal)),
    [allParkCats]
  );

  const unlockedParkCatKeysSig = useMemo(
    () => unlockedParkCats.map((item) => item.key).join('|'),
    [unlockedParkCats]
  );

  // Maintain up to MAX_CATS_PER_SCENE (6) active unlocked park cats with fresh random selection on session start
  useEffect(() => {
    const keys = unlockedParkCats.map((item) => item.key);
    if (keys.length === 0) {
      setParkActiveKeys([]);
      return;
    }
    setParkActiveKeys((prev) => {
      const keySet = new Set(keys);
      const kept = prev.filter((k) => keySet.has(k)).slice(0, MAX_CATS_PER_SCENE);
      if (kept.length >= Math.min(MAX_CATS_PER_SCENE, keys.length)) {
        return kept;
      }
      const keptSet = new Set(kept);
      const candidates = keys.filter((k) => !keptSet.has(k));
      for (let i = candidates.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = candidates[i];
        candidates[i] = candidates[j];
        candidates[j] = tmp;
      }
      return [...kept, ...candidates].slice(0, MAX_CATS_PER_SCENE);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unlockedParkCatKeysSig]);

  const handleShuffleParkCats = () => {
    setParkPoseOffset((prev) => prev + 1);
    const keys = unlockedParkCats.map((item) => item.key);
    if (keys.length <= MAX_CATS_PER_SCENE) {
      const copy = [...keys];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = copy[i];
        copy[i] = copy[j];
        copy[j] = tmp;
      }
      setParkActiveKeys(copy);
      return;
    }
    setParkActiveKeys((prev) => {
      const prevSet = new Set(prev);
      const resting = keys.filter((k) => !prevSet.has(k));
      const active = keys.filter((k) => prevSet.has(k));
      const shuffle = (arr: string[]) => {
        const c = [...arr];
        for (let i = c.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          const tmp = c[i];
          c[i] = c[j];
          c[j] = tmp;
        }
        return c;
      };
      // Prioritize resting cats so Dice shuffle immediately brings resting cats out into the park
      return [...shuffle(resting), ...shuffle(active)].slice(0, MAX_CATS_PER_SCENE);
    });
  };

  const parkCats = useMemo<ParkCatItem[]>(() => {
    if (unlockedParkCats.length === 0) return [];
    const byKey = new Map(unlockedParkCats.map((item) => [item.key, item]));
    const selected: ParkCatItem[] = [];
    const usedKeys = new Set<string>();

    // Ensure any currently celebrating unlocked goal cat is visible in the park
    if (activeParkCelebration) {
      const celebrated = unlockedParkCats.find(
        (pc) => pc.kind === 'goal' && pc.goal.title === activeParkCelebration.goalTitle
      );
      if (celebrated) {
        selected.push(celebrated);
        usedKeys.add(celebrated.key);
      }
    }

    for (const k of parkActiveKeys) {
      if (selected.length >= MAX_CATS_PER_SCENE) break;
      if (usedKeys.has(k)) continue;
      const found = byKey.get(k);
      if (found) {
        selected.push(found);
        usedKeys.add(k);
      }
    }
    for (const item of unlockedParkCats) {
      if (selected.length >= MAX_CATS_PER_SCENE) break;
      if (usedKeys.has(item.key)) continue;
      selected.push(item);
      usedKeys.add(item.key);
    }

    return selected.map((item, idx) => ({
      ...item,
      pose: parkBasePoses[(idx + parkPoseOffset) % parkBasePoses.length],
    }));
  }, [unlockedParkCats, parkActiveKeys, parkPoseOffset, parkBasePoses, activeParkCelebration]);

  const restingParkCatCount = Math.max(0, unlockedParkCats.length - parkCats.length);

  const unlockedPersonalCount = useMemo(
    () => cats.filter((c) => c.unlocked).length,
    [cats]
  );
  const unlockedStarterCatCount = useMemo(
    () => countUnlockedStarterCats(cats),
    [cats]
  );
  const freeStarterCapReached = !isPro && unlockedStarterCatCount >= FREE_MAX_STARTER_CATS;
  const bedroomRoomUnlocked = unlockedPersonalCount >= CAT_BEDROOM_UNLOCK_THRESHOLD;
  const gardenRoomUnlocked = unlockedPersonalCount >= CAT_GARDEN_UNLOCK_THRESHOLD;
  const studyRoomUnlocked = unlockedPersonalCount >= CAT_STUDY_UNLOCK_THRESHOLD;

  const isDedicatedSceneUnlocked = (s: CatSanctuaryScene): boolean => {
    if (s === 'bedroom') return bedroomRoomUnlocked;
    if (s === 'garden') return gardenRoomUnlocked;
    if (s === 'study') return studyRoomUnlocked;
    return true;
  };
  const { showShopBadge: showShopAffordableBadge, markShopSeen: markShopViewedInSession } =
    useShopAffordableBadge({
      isPro,
      ownedRoomItems,
      availableCoins: availableMilestoneCoins,
      unlockedCatCount: unlockedPersonalCount,
    });

  const getDedicatedSceneUnlockThreshold = (s: CatSanctuaryScene): number => {
    if (s === 'bedroom') return CAT_BEDROOM_UNLOCK_THRESHOLD;
    if (s === 'garden') return CAT_GARDEN_UNLOCK_THRESHOLD;
    if (s === 'study') return CAT_STUDY_UNLOCK_THRESHOLD;
    return 1;
  };

  const getSceneEmoji = (s: CatSanctuaryScene): string =>
    s === 'bedroom' ? '🛏️' : s === 'garden' ? '🌿' : s === 'study' ? '💻' : '🛋️';

  const getSceneLabel = (s: CatSanctuaryScene) =>
    s === 'garden'
      ? isEn
        ? 'Garden'
        : 'สวนส่วนตัว'
      : s === 'bedroom'
      ? isEn
        ? 'Bedroom'
        : 'ห้องนอน'
      : s === 'study'
      ? isEn
        ? 'Study Room'
        : 'ห้องทำงาน'
      : isEn
      ? 'Living Room'
      : 'ห้องนั่งเล่น';

  const handleAssignCatToRoom = (cat: CompanionCat, targetScene: CatSanctuaryScene) => {
    if (!isDedicatedSceneUnlocked(targetScene)) {
      const threshold = getDedicatedSceneUnlockThreshold(targetScene);
      const sceneName = getSceneLabel(targetScene);
      onActionToast?.(
        isEn ? `🔒 ${sceneName} is locked` : `🔒 "${sceneName}" ยังไม่ปลดล็อก`,
        isEn
          ? `Collect at least ${threshold} cats to unlock (${unlockedPersonalCount}/${threshold} cats).`
          : `ต้องมีน้องแมวอย่างน้อย ${threshold} ตัวเพื่อปลดล็อก (ตอนนี้มี ${unlockedPersonalCount}/${threshold} ตัว)`
      );
      return;
    }

    const currentInTarget = activeCats.filter(
      (c) => c.id !== cat.id && catZoneMap[c.id] === targetScene
    ).length;
    onAssignCatScene?.(cat.id, targetScene);
    setFocusSceneRequest({ scene: targetScene, tick: Date.now() });
    const sceneName = getSceneLabel(targetScene);
    onActionToast?.(
      isEn ? `Moved ${cat.name} to ${sceneName}` : `ย้าย ${cat.name} ไปที่${sceneName}แล้ว`,
      currentInTarget >= MAX_CATS_PER_SCENE
        ? isEn
          ? 'Swapped an unlocked cat out to rest temporarily (max 6 per room)'
          : 'สลับน้องแมวที่ไม่ได้ล็อกตำแหน่งออกไปพักชั่วคราว (ห้องละสูงสุด 6 ตัว)'
        : undefined
    );
  };

  const renderCatHomeRoomSelector = (cat: CompanionCat) => {
    if (!onAssignCatScene || cat.inHallOfFame || cat.archivedRetired) return null;
    const currentZone = catZoneMap[cat.id];
    const isRestingNow = currentZone === 'resting';
    const assignedRoom: CatSanctuaryScene | undefined =
      cat.preferredScene || (currentZone && currentZone !== 'resting' ? currentZone : undefined);

    const roomOptions: {
      id: CatSanctuaryScene;
      emoji: string;
      label: string;
      unlocked: boolean;
      unlockAt: number;
    }[] = [
      {
        id: 'room',
        emoji: '🛋️',
        label: isEn ? 'Living' : 'ห้องนั่งเล่น',
        unlocked: true,
        unlockAt: 1,
      },
      {
        id: 'bedroom',
        emoji: '🛏️',
        label: isEn ? 'Bedroom' : 'ห้องนอน',
        unlocked: bedroomRoomUnlocked,
        unlockAt: CAT_BEDROOM_UNLOCK_THRESHOLD,
      },
      {
        id: 'garden',
        emoji: '🌿',
        label: isEn ? 'Garden' : 'สวนส่วนตัว',
        unlocked: gardenRoomUnlocked,
        unlockAt: CAT_GARDEN_UNLOCK_THRESHOLD,
      },
      {
        id: 'study',
        emoji: '💻',
        label: isEn ? 'Study' : 'ห้องทำงาน',
        unlocked: studyRoomUnlocked,
        unlockAt: CAT_STUDY_UNLOCK_THRESHOLD,
      },
    ];

    const activeRoomForBadge: CatSanctuaryScene | undefined =
      currentZone && currentZone !== 'resting' ? currentZone : assignedRoom;

    return (
      <div className="rounded-2xl bg-[#FAF8F4] dark:bg-white/[0.04] border border-black/8 dark:border-white/10 p-2.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[11px]">
          <span className="font-semibold text-[#1A2620] dark:text-[#EDF2EE] inline-flex items-center gap-1 whitespace-nowrap shrink-0">
            <span aria-hidden="true">🏠</span>
            <span>{isEn ? 'Home Room' : 'ห้องประจำของน้อง'}</span>
          </span>
          <span
            className={`text-[11px] font-medium px-2 py-0.5 rounded-lg whitespace-normal break-words leading-snug ${
              isRestingNow
                ? 'bg-amber-100/80 dark:bg-amber-950/50 text-amber-800 dark:text-amber-200'
                : 'bg-[#2F6B4F]/10 text-[#2F6B4F] dark:text-[#7AC49D]'
            }`}
          >
            {isRestingNow
              ? isEn
                ? '💤 Resting · Tap a room'
                : '💤 พักชั่วคราว · เลือกห้อง'
              : activeRoomForBadge
              ? isEn
                ? `In ${getSceneLabel(activeRoomForBadge)}`
                : `เดินเล่นใน${getSceneLabel(activeRoomForBadge)}`
              : isEn
              ? 'Auto-rotated'
              : 'หมุนเวียนอัตโนมัติ'}
          </span>
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {roomOptions.map((opt) => {
            const isSelectedRoom = assignedRoom === opt.id && !isRestingNow;
            const isPinnedHome = cat.preferredScene === opt.id;
            const isActiveBtn = isSelectedRoom || isPinnedHome;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleAssignCatToRoom(cat, opt.id)}
                aria-label={opt.label}
                title={
                  opt.unlocked
                    ? isEn
                      ? `Move ${cat.name} to ${opt.label}`
                      : `ย้าย ${cat.name} ไปที่${opt.label}`
                    : isEn
                    ? `${opt.label} (Unlock with Cattery Pro)`
                    : `${opt.label} (ปลดล็อกด้วย Cattery Pro)`
                }
                className={`relative min-h-[38px] px-2 py-1.5 rounded-xl border inline-flex items-center justify-center transition-all cursor-pointer ${
                  isActiveBtn
                    ? 'bg-[var(--accent)] text-white border-[var(--accent)] shadow-2xs'
                    : opt.unlocked
                    ? 'bg-white dark:bg-[#17211C] border-black/10 dark:border-white/15 text-[#1A2620] dark:text-[#EDF2EE] hover:border-[var(--accent)]'
                    : 'bg-black/[0.03] dark:bg-white/[0.02] border-dashed border-black/10 dark:border-white/10 text-[#7A8780] opacity-70'
                }`}
              >
                <span aria-hidden="true" className="text-base leading-none">
                  {opt.emoji}
                </span>
                {!opt.unlocked && (
                  <Lock className="w-2.5 h-2.5 absolute top-1 right-1 opacity-80" />
                )}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  // Spontaneous lively outdoor park animation loop (identical rhythm to CatLivingRoom)
  useEffect(() => {
    if (sanctuaryScope !== 'family' || parkCats.length === 0) {
      setSpontaneousParkAction(null);
      return;
    }
    const spontaneousPool: CatAnimState[] = [
      'jumping',
      'playing',
      'scratchingEar',
      'scratching',
      'grooming',
      'lickingBody',
      'happy',
      'sleepingCurled',
    ];
    let clearTimer: number | null = null;
    const interval = window.setInterval(() => {
      const candidate = parkCats[Math.floor(Math.random() * parkCats.length)];
      if (!candidate) return;
      if (candidate.kind === 'goal' && candidate.isHungry) return;
      const pickedAnim =
        spontaneousPool[Math.floor(Math.random() * spontaneousPool.length)];
      setSpontaneousParkAction({ key: candidate.key, anim: pickedAnim });
      if (clearTimer) window.clearTimeout(clearTimer);
      clearTimer = window.setTimeout(() => {
        setSpontaneousParkAction(null);
      }, 2500);
    }, 4200);

    return () => {
      window.clearInterval(interval);
      if (clearTimer) window.clearTimeout(clearTimer);
    };
  }, [sanctuaryScope, parkCats]);

  const familyGoalList = useMemo(
    () => familyRoom?.sharedGoals || [],
    [familyRoom?.sharedGoals]
  );

  const selectedFamilyGoal = useMemo(
    () =>
      selectedFamilyGoalId
        ? familyGoalList.find((g) => g.id === selectedFamilyGoalId) || null
        : null,
    [familyGoalList, selectedFamilyGoalId]
  );

  const selectedFamilyGoalIndex = useMemo(() => {
    if (!selectedFamilyGoal) return 0;
    const idx = familyGoalList.findIndex((g) => g.id === selectedFamilyGoal.id);
    return idx >= 0 ? idx : 0;
  }, [familyGoalList, selectedFamilyGoal]);

  const handleStepFamilyGoal = (direction: -1 | 1) => {
    if (familyGoalList.length <= 1) return;
    const nextIdx =
      (selectedFamilyGoalIndex + direction + familyGoalList.length) % familyGoalList.length;
    setSelectedFamilyGoalId(familyGoalList[nextIdx].id);
    setEditingFamilyCat(false);
    setFamilyGoalCareFeedback(null);
  };

  const handleFamilyDetailSwipeStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (familyGoalList.length <= 1 || editingFamilyCat || familyToyGameActive) return;
    const touch = e.touches[0];
    if (!touch) return;
    familyDetailSwipeStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleFamilyDetailSwipeEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const start = familyDetailSwipeStartRef.current;
    familyDetailSwipeStartRef.current = null;
    if (!start || familyGoalList.length <= 1 || editingFamilyCat || familyToyGameActive) return;
    const touch = e.changedTouches[0];
    if (!touch) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      handleStepFamilyGoal(dx < 0 ? 1 : -1);
    }
  };

  // Sync draft name & coat whenever the selected family goal cat changes
  useEffect(() => {
    if (!selectedFamilyGoal) {
      setEditingFamilyCat(false);
      return;
    }
    const coatMeta = getCatCoatMeta(selectedFamilyGoal.catCoat);
    setDraftFamilyCatName(
      selectedFamilyGoal.catName?.trim() ||
        (isEn ? coatMeta.defaultNameEn : coatMeta.defaultNameTh)
    );
    setDraftFamilyCatCoat(coatMeta.id);
    setEditingFamilyCat(false);
  }, [selectedFamilyGoal, isEn]);

  const allExistingCatNames = useMemo(() => {
    const list: string[] = [];
    cats.forEach((c) => {
      if (c.name?.trim()) list.push(c.name.trim());
    });
    (familyRoom?.sharedGoals || []).forEach((g) => {
      if (g.catName?.trim()) list.push(g.catName.trim());
    });
    return list;
  }, [cats, familyRoom?.sharedGoals]);

  return (
    <div className="space-y-3.5 pb-24">
      {/* First-Time Contextual Tip Banner (Cat Room) */}
      {!customizeMode && <PageTipBanner tipId="cat_room" language={language} />}

      {/* Topmost 2-Button Mode Switcher (Personal House | Family Park) */}
      <div
        role="group"
        aria-label={isEn ? 'Personal or Family cat park' : 'สลับบ้านส่วนตัวและสวนส่วนกลาง'}
        className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#FFFDF9] dark:bg-[#231B16] border border-[#E5D4C1] dark:border-[#3A2E26] shadow-2xs"
      >
        <button
          type="button"
          onClick={() => setSanctuaryScope('personal')}
          className={`min-h-[40px] px-3 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
            sanctuaryScope === 'personal'
              ? 'bg-[var(--accent)] text-white shadow-xs'
              : 'text-[#7A5E48] dark:text-[#C8B7A6] hover:text-[#4A3525] dark:hover:text-white'
          }`}
        >
          <span aria-hidden="true">🏠</span>
          <span>{isEn ? 'Private House' : 'บ้านส่วนตัว'}</span>
        </button>
        <button
          type="button"
          onClick={() => setSanctuaryScope('family')}
          className={`min-h-[40px] px-3 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
            sanctuaryScope === 'family'
              ? 'bg-[var(--accent)] text-white shadow-xs'
              : 'text-[#7A5E48] dark:text-[#C8B7A6] hover:text-[#4A3525] dark:hover:text-white'
          }`}
        >
          <span aria-hidden="true">🌳</span>
          <span>{isEn ? 'Shared Park' : 'สวนส่วนกลาง'}</span>
        </button>
      </div>

      {sanctuaryScope === 'family' ? (
        <section className="space-y-4">
          {!familyRoom ? (
            <div className="space-y-3.5">
              <div className="rounded-3xl bg-gradient-to-b from-[#E5F4EC] via-[#F7FBF8] to-white dark:from-[#162720] dark:via-[#17211C] dark:to-[#131B17] border border-[#2F6B4F]/25 p-6 text-center space-y-3">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/90 dark:bg-[#17211C]/90 border border-black/8 dark:border-white/10 text-xs font-semibold text-[#2F6B4F] dark:text-[#7AC49D]">
                  <span aria-hidden="true">🐾</span>
                  <span>
                    {isEn ? 'Shared Park Cats (0)' : 'น้องแมวในสวนส่วนกลาง (0)'}
                  </span>
                </div>
                <h2 className="text-base font-bold">
                  {isEn ? 'No cats in the shared park yet 🌳' : 'ยังไม่มีน้องแมวในสวนส่วนกลาง 🌳'}
                </h2>
                <p className="text-xs sm:text-sm text-[#5E6B63] dark:text-[#98A69D] max-w-md mx-auto leading-relaxed">
                  {isEn
                    ? 'Create or join a Family Space to welcome your first shared cats into the park and unlock 3 Family Secret Cats together.'
                    : 'สร้างหรือเข้าร่วมบ้านครอบครัวเพื่อพาน้องแมวของทุกคนมาเดินเล่นในสวนส่วนกลางด้วยกัน พร้อมปลดล็อกแมวซีเคร็ตสายพันธุ์ครอบครัว 3 ตัว'}
                </p>
                {onOpenFamilyManage && (
                  <button
                    type="button"
                    onClick={onOpenFamilyManage}
                    className="min-h-[42px] px-4 rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5"
                  >
                    <Settings className="w-4 h-4" />
                    <span>{isEn ? 'Set Up Family Space' : 'จัดการบ้านครอบครัว'}</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            <>
              {/* External Top Park Control Bar (positioned outside above the 16:9 park canvas) */}
              <div className="relative z-20 flex flex-wrap items-center justify-between gap-2 px-0.5 mb-2">
                {(() => {
                  const approvedCount = getApprovedFamilyMemberCount(familyRoom);
                  const restingCount = countMembersRestingToday(familyRoom, todayKey);
                  return (
                    <button
                      type="button"
                      onClick={() => setShowFamilyMembersModal(true)}
                      aria-label={
                        isEn
                          ? 'View family members status and send cheers'
                          : 'ดูสถานะสมาชิกในบ้านและส่งกำลังใจ'
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded-2xl bg-white/95 dark:bg-[#17211C]/95 hover:bg-white dark:hover:bg-[#1E2B24] border border-black/10 dark:border-white/15 hover:border-[#2F6B4F] shadow-2xs max-w-[70%] sm:max-w-full active:scale-[0.98] transition-all cursor-pointer"
                    >
                      <span className="text-xs sm:text-sm shrink-0">🏡</span>
                      <span className="text-xs sm:text-sm font-bold text-[#1A2620] dark:text-white leading-snug break-words">
                        {familyRoom.roomName}
                      </span>
                      <span className="text-[10px] sm:text-[11px] font-mono-num text-[#2F6B4F] dark:text-[#7AC49D] whitespace-nowrap shrink-0">
                        · {approvedCount}/{MAX_FAMILY_MEMBERS} {isEn ? 'members' : 'คน'}
                      </span>
                      {restingCount > 0 && (
                        <span className="text-[10px] sm:text-[11px] font-mono-num font-semibold text-emerald-700 dark:text-emerald-300 whitespace-nowrap shrink-0">
                          · 🍃 {restingCount}
                        </span>
                      )}
                      <ChevronDown className="w-3.5 h-3.5 text-[#5E6B63] dark:text-[#98A69D] shrink-0" />
                    </button>
                  );
                })()}
                <div className="relative z-20 flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onOpenRewardHistory?.('treats')}
                    title={isEn ? 'View Coin & Treat History' : 'ดูประวัติเหรียญและขนมแมว'}
                    aria-label={isEn ? 'View Coin & Treat History' : 'ดูประวัติเหรียญและขนมแมว'}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-2xl bg-white/95 dark:bg-[#17211C]/95 hover:bg-white dark:hover:bg-[#1E2B24] border border-black/8 dark:border-white/12 hover:border-[#2F6B4F] text-[11px] font-semibold text-[#1A2620] dark:text-white shadow-2xs whitespace-nowrap transition-colors cursor-pointer"
                  >
                    <span>🔥 {familyCoopStats.streakDays} {isEn ? 'd' : 'วัน'}</span>
                    <span className="opacity-35">|</span>
                    <span>🐟 {sharedTreats}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleShuffleParkCats}
                    title={
                      restingParkCatCount > 0
                        ? isEn
                          ? `Rotate park cats (${restingParkCatCount} resting)`
                          : `สุ่มสลับชุดน้องแมวในสวน (พักอยู่ ${restingParkCatCount} ตัว)`
                        : isEn
                        ? 'Shuffle park cat spots'
                        : 'สุ่มจัดวางน้องแมวในสวน'
                    }
                    aria-label={
                      restingParkCatCount > 0
                        ? isEn
                          ? `Rotate park cats (${restingParkCatCount} resting)`
                          : `สุ่มสลับชุดน้องแมวในสวน (พักอยู่ ${restingParkCatCount} ตัว)`
                        : isEn
                        ? 'Shuffle park cat spots'
                        : 'สุ่มจัดวางน้องแมวในสวน'
                    }
                    className="relative z-20 min-w-[44px] min-h-[44px] rounded-2xl bg-white/95 dark:bg-[#17211C]/95 hover:bg-white dark:hover:bg-[#1E2B24] border border-black/10 dark:border-white/15 hover:border-[#2F6B4F] text-base inline-flex items-center justify-center shadow-2xs shrink-0 active:scale-95 transition-all cursor-pointer"
                  >
                    <span aria-hidden="true">🎲</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      markShopViewedInSession();
                      setShowShopModal(true);
                      setSelectedShopItemId((prev) => prev || CAT_ROOM_SHOP_ITEMS[0]?.id || null);
                    }}
                    title={
                      !isPro
                        ? isEn
                          ? '🔒 Shop & Home Decor (Cattery Pro)'
                          : '🔒 ร้านค้า & ของแต่งบ้าน (Cattery Pro)'
                        : isEn
                        ? 'Shop & Home Decor'
                        : 'ร้านค้า & ของแต่งบ้าน'
                    }
                    aria-label={
                      !isPro
                        ? isEn
                          ? 'Shop & Home Decor (Pro)'
                          : 'ร้านค้า & ของแต่งบ้าน (Pro)'
                        : isEn
                        ? 'Shop & Home Decor'
                        : 'ร้านค้า & ของแต่งบ้าน'
                    }
                    className="relative z-20 min-w-[44px] min-h-[44px] px-3 rounded-2xl bg-white/95 dark:bg-[#17211C]/95 hover:bg-white dark:hover:bg-[#1E2B24] border border-[#D99B38]/50 hover:border-[#B5721A] text-xs font-semibold text-[#1A2620] dark:text-white inline-flex items-center justify-center gap-1.5 shadow-2xs whitespace-nowrap shrink-0 active:scale-95 transition-all cursor-pointer"
                  >
                    {!isPro ? (
                      <Lock className="w-3.5 h-3.5 text-[#B5721A] dark:text-[#F0B45A] shrink-0" />
                    ) : (
                      <ShoppingBag className="w-4 h-4 text-[#B5721A] dark:text-[#F0B45A] shrink-0" />
                    )}
                    <span className="hidden sm:inline">
                      {!isPro
                        ? isEn
                          ? 'Shop (Pro)'
                          : 'ร้านค้า (Pro)'
                        : isEn
                        ? 'Decor'
                        : 'แต่งสวน'}
                    </span>
                    {showShopAffordableBadge && (
                      <span
                        aria-hidden="true"
                        className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-amber-500 ring-2 ring-white dark:ring-[#17211C] animate-pulse shadow-xs"
                      />
                    )}
                  </button>
                  {onOpenFamilyManage && (
                    <button
                      type="button"
                      onClick={onOpenFamilyManage}
                      title={isEn ? 'Manage Family Space' : 'จัดการบ้านครอบครัว'}
                      aria-label={isEn ? 'Manage Family Space' : 'จัดการบ้านครอบครัว'}
                      className="relative z-20 min-w-[44px] min-h-[44px] px-3 rounded-2xl bg-white/95 dark:bg-[#17211C]/95 hover:bg-white dark:hover:bg-[#1E2B24] border border-black/10 dark:border-white/15 hover:border-[#2F6B4F] text-xs font-semibold text-[#1A2620] dark:text-white inline-flex items-center justify-center gap-1.5 shadow-2xs whitespace-nowrap shrink-0 active:scale-95 transition-all cursor-pointer"
                    >
                      <Settings className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                      <span className="hidden sm:inline">{isEn ? 'Manage' : 'จัดการบ้าน'}</span>
                    </button>
                  )}
                </div>
              </div>

              {/* OUTDOOR PUBLIC CAT PARK SCENE (Full 16:9 widescreen canvas with responsive % scaling) */}
              <div className="relative w-full aspect-video rounded-3xl overflow-hidden border border-[#72A97B]/45 dark:border-[#396245]/60 shadow-sm select-none bg-[#BCE4FA] dark:bg-[#122234]">
                {/* Real GitHub Illustrated Public Park Backdrop */}
                <img
                  src={SCENE_BACKDROPS.park}
                  alt=""
                  draggable={false}
                  loading="eager"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none select-none z-0"
                />

                {/* Floor-Aligned Real PNG Park Decor Items from GitHub (max 5 clean non-overlapping slots) */}
                {placedParkItems.slice(0, 5).map((itemId, slotIdx) => {
                  const placement = ROOM_ITEM_PLACEMENTS.park[itemId];
                  if (!placement) return null;
                  const nonOverlappingXSlots = [13, 31, 50, 69, 87];
                  const slotX = nonOverlappingXSlots[slotIdx] ?? placement.xPercent;
                  return (
                    <div
                      key={itemId}
                      aria-hidden="true"
                      style={{
                        left: `${slotX}%`,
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
                        draggable={false}
                        loading="eager"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="h-full w-auto max-w-none object-contain object-bottom drop-shadow-[0_2px_4px_rgba(0,0,0,0.2)]"
                      />
                    </div>
                  );
                })}

                {/* Live Celebration Banner + Floating Hearts when a Family Co-op Goal was recently updated */}
                {activeParkCelebration && (
                  <div
                    onClick={() => setDismissedCelebrationId(activeParkCelebration.id)}
                    className="absolute top-2.5 inset-x-3 sm:inset-x-4 z-48 px-3 py-2 rounded-2xl bg-white/92 dark:bg-[#15241C]/92 backdrop-blur-sm border border-rose-300/60 dark:border-rose-400/35 shadow-md flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <div className="min-w-0 flex items-center gap-2 text-xs">
                      <span className="text-base animate-bounce shrink-0">💕</span>
                      <span className="font-medium text-[#1A2620] dark:text-white leading-snug break-words">
                        {isEn
                          ? `${activeParkCelebration.actorName} logged +${activeParkCelebration.delta} ${activeParkCelebration.unit} on "${activeParkCelebration.goalTitle}" (+${activeParkCelebration.treatsEarned} 🐟 · +${activeParkCelebration.xpEarned} Bond)`
                          : `เย้! ${activeParkCelebration.actorName} ช่วยทำ "${activeParkCelebration.goalTitle}" +${activeParkCelebration.delta} ${activeParkCelebration.unit} (+${activeParkCelebration.treatsEarned} ขนม · +${activeParkCelebration.xpEarned} แต้มความผูกพัน)`}
                      </span>
                    </div>
                    <X className="w-3.5 h-3.5 text-[#5E6B63] shrink-0" />
                  </div>
                )}

                {/* Strolling Co-op Goal Cats & Unlocked Family Secret Cats in the 16:9 Park (shares depth stacking context with decor) */}
                <div className="absolute inset-0 pointer-events-none">
                  {parkCats.length === 0 ? (
                    <div className="pointer-events-auto absolute inset-0 flex items-center justify-center p-4">
                      <div className="max-w-sm rounded-2xl bg-white/90 dark:bg-[#14221B]/92 backdrop-blur-sm border border-[#2F6B4F]/25 shadow-md px-5 py-4 text-center space-y-3">
                        <div className="text-2xl">🌱🐾</div>
                        <p className="text-xs sm:text-sm font-medium text-[#1A2620] dark:text-[#EDF2EE] leading-relaxed">
                          {isEn
                            ? 'Create a shared family goal to welcome your first cat into this park 🌱'
                            : 'สร้างเป้าหมายร่วมกับครอบครัว เพื่อรับน้องแมวตัวแรกเข้ามาเดินเล่นในสวนนี้กันเถอะ 🌱'}
                        </p>
                        <button
                          type="button"
                          onClick={() =>
                            onOpenFamilyGoalOnboarding
                              ? onOpenFamilyGoalOnboarding()
                              : onOpenOnboarding()
                          }
                          className="min-h-[38px] px-4 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm transition-colors"
                        >
                          <span>🏠</span>
                          <span>
                            {isEn ? '+ Create Shared Goal' : '+ สร้างเป้าหมายร่วมครอบครัว'}
                          </span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      {parkCats.map((pc, idx) => {
                        const isReacting = parkReaction?.id === pc.key;
                        const isCelebratingTarget = Boolean(
                          activeParkCelebration &&
                            ((pc.kind === 'goal' &&
                              pc.goal.title === activeParkCelebration.goalTitle) ||
                              idx === 0)
                        );
                        const showCelebrationOnCat = isCelebratingTarget && !isReacting;
                        const isSecret = pc.kind === 'secret';
                        const isPendingGoalCat = pc.kind === 'goal' && pc.isPendingReveal;
                        const isHungryGoalCat = pc.kind === 'goal' && pc.isHungry && !isPendingGoalCat;
                        const isJustFed =
                          pc.kind === 'goal' &&
                          !isPendingGoalCat &&
                          familyGoalCareFeedback?.goalId === pc.goal.id &&
                          familyGoalCareFeedback.anim === 'eating';
                        const spontaneousMatch =
                          !isPendingGoalCat && spontaneousParkAction?.key === pc.key
                            ? spontaneousParkAction.anim
                            : null;

                        let parkAnim: CatAnimState = isPendingGoalCat ? 'idle' : pc.pose.activity;
                        if (isJustFed) {
                          parkAnim = 'eating';
                        } else if (isCelebratingTarget && !isPendingGoalCat) {
                          parkAnim = 'jumping';
                        } else if ((isReacting || activeParkCelebration) && !isPendingGoalCat) {
                          parkAnim = 'happy';
                        } else if (isHungryGoalCat) {
                          parkAnim = 'hungry';
                        } else if (spontaneousMatch) {
                          parkAnim = spontaneousMatch;
                        }

                        const shouldRoam =
                          !isPendingGoalCat &&
                          Boolean(pc.pose.roam) &&
                          parkAnim === 'walking' &&
                          !isReacting &&
                          !activeParkCelebration &&
                          !isHungryGoalCat;

                        const isSleepPose =
                          parkAnim === 'sleeping' || parkAnim === 'sleepingCurled';
                        const catHeightPercent = isPendingGoalCat
                          ? 23
                          : isSleepPose
                          ? 22
                          : isSecret
                          ? 25
                          : 26;
                        const catWidthPercent =
                          Math.round(((catHeightPercent * 9) / 16) * 100) / 100;

                        return (
                          <button
                            key={pc.key}
                            type="button"
                            data-elderly-compact="true"
                            onClick={() => {
                              if (pc.kind === 'goal') {
                                if (!isPendingGoalCat) {
                                  triggerParkCatReaction(
                                    pc.key,
                                    pc.catName,
                                    buildCoopGoalCatSpeech(pc.catName, pc.goal.title, 'tap')
                                  );
                                }
                                setFamilyGoalCareFeedback(null);
                                setSelectedFamilyGoalId(pc.goal.id);
                              } else {
                                triggerParkCatReaction(pc.key, pc.catName);
                                setSelectedFamilySecretId(pc.secretId);
                              }
                            }}
                            style={{
                              left: `${pc.pose.left}%`,
                              bottom: `${pc.pose.bottom}%`,
                              width: `${catWidthPercent}%`,
                              height: `${catHeightPercent}%`,
                              zIndex: isReacting
                                ? 40
                                : getSceneDepthZIndex(pc.pose.bottom, { isCat: true }),
                            }}
                            className={`pointer-events-auto absolute -translate-x-1/2 flex flex-col items-center justify-end group focus:outline-none transition-transform hover:scale-105 active:scale-95 ${
                              shouldRoam ? 'cat-roam-x' : ''
                            }`}
                          >
                            {isReacting && parkReaction && (
                              <div className="absolute bottom-full mb-1 px-2.5 py-1 rounded-xl bg-white/95 dark:bg-[#16211B]/95 border border-[#2F6B4F]/30 shadow-md text-[10px] sm:text-[11px] font-medium text-[#1A2620] dark:text-white whitespace-nowrap max-w-[210px] truncate animate-bounce z-30">
                                {parkReaction.text}
                              </div>
                            )}
                            {showCelebrationOnCat && !isPendingGoalCat && (
                              <div className="absolute bottom-full mb-1 px-2.5 py-1 rounded-xl bg-rose-50/95 dark:bg-rose-950/90 border border-rose-300/70 shadow-md text-[10px] sm:text-[11px] font-semibold text-rose-700 dark:text-rose-200 whitespace-nowrap animate-bounce z-30">
                                {isEn ? '💕 Yay! Treats & Bond!' : '💕 เย้! ได้ขนมและแต้มความผูกพันแล้ว!'}
                              </div>
                            )}
                            {activeParkCelebration && !isPendingGoalCat && (
                              <span
                                aria-hidden="true"
                                className="pointer-events-none absolute -top-3 right-0 text-sm animate-ping"
                              >
                                💖
                              </span>
                            )}
                            <div
                              className={`w-full h-full flex items-end justify-center ${
                                isReacting || activeParkCelebration
                                  ? 'scale-105 transition-transform'
                                  : ''
                              }`}
                            >
                              <CatSvg
                                coat={pc.coat}
                                secretId={pc.kind === 'secret' ? pc.secretId : undefined}
                                stage={pc.kind === 'goal' ? pc.stats.stage : pc.stage}
                                progressPercent={
                                  pc.kind === 'goal'
                                    ? !isPendingGoalCat
                                      ? pc.stats.growthProgress
                                      : undefined
                                    : pc.growthProgress
                                }
                                bodyScore={pc.kind === 'goal' ? pc.stats.bodyScore : undefined}
                                fullness={pc.kind === 'goal' ? pc.stats.fullness : undefined}
                                locked={isPendingGoalCat}
                                thin={isHungryGoalCat}
                                variantSeed={pc.kind === 'goal' ? pc.goal.id : pc.secretId}
                                fillHeight
                                animState={parkAnim}
                              />
                            </div>
                          </button>
                        );
                      })}
                      {restingParkCatCount > 0 && (
                        <button
                          type="button"
                          onClick={handleShuffleParkCats}
                          title={
                            isEn
                              ? 'Tap to rotate resting park cats out to play'
                              : 'แตะเพื่อสลับน้องแมวในสวนที่กำลังพักออกมาเดินเล่น'
                          }
                          className="pointer-events-auto absolute bottom-2 left-2 z-20 px-2.5 py-1 rounded-xl bg-white/85 dark:bg-[#121D17]/85 backdrop-blur-md border border-black/10 dark:border-white/15 shadow-2xs text-[10px] font-semibold text-[#1A2620] dark:text-[#E5ECE8] hover:border-[#2F6B4F] inline-flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          <span aria-hidden="true">💤</span>
                          <span>
                            {isEn
                              ? `${restingParkCatCount} resting · Swap`
                              : `พักอยู่ ${restingParkCatCount} ตัว · สลับ`}
                          </span>
                        </button>
                      )}

                      {(familyRoom.sharedGoals || []).length === 0 && (
                        <div className="pointer-events-auto absolute bottom-2.5 inset-x-3 flex justify-center">
                          <div className="inline-flex flex-wrap items-center justify-center gap-2 px-3 py-1.5 rounded-2xl bg-white/90 dark:bg-[#14221B]/90 backdrop-blur-sm border border-[#2F6B4F]/25 shadow-sm text-[11px] text-[#1A2620] dark:text-[#EDF2EE]">
                            <span>
                              {isEn
                                ? 'Create a shared family goal to welcome your first goal cat 🌱'
                                : 'สร้างเป้าหมายร่วมกับครอบครัว เพื่อรับน้องแมวตัวแรกเข้ามาเดินเล่นในสวนนี้กันเถอะ 🌱'}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                onOpenFamilyGoalOnboarding
                                  ? onOpenFamilyGoalOnboarding()
                                  : onOpenOnboarding()
                              }
                              className="px-2.5 py-0.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold whitespace-nowrap"
                            >
                              {isEn ? '+ Add Goal' : '+ สร้างเป้าหมาย'}
                            </button>
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>

              {/* Shared Park Cats Card List (cleanly displays count (0+) and names, owners & levels below the park scene) */}
              <div className="rounded-3xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-3.5 sm:p-4 space-y-2.5 shadow-2xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs sm:text-sm font-bold text-[#1A2620] dark:text-[#EDF2EE]">
                    🐾{' '}
                    {isEn
                      ? `Shared Park Cats (${allParkCats.length})`
                      : `น้องแมวในสวนส่วนกลาง (${allParkCats.length})`}
                  </h3>
                  {allParkCats.length > 0 && (
                    <DismissibleHint
                      storageKey="cattery_hint_park_cats_tap"
                      dismissLabel={isEn ? 'Dismiss hint' : 'ปิดคำแนะนำ'}
                      text={
                        isEn
                          ? 'Tap a cat card to care & view'
                          : 'แตะการ์ดเพื่อดูและดูแลน้องแมว'
                      }
                    />
                  )}
                </div>
                {allParkCats.length === 0 ? (
                  <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] py-3 text-center">
                    {isEn
                      ? 'No cats in the shared park yet — create a shared family goal above to welcome your first cat.'
                      : 'ยังไม่มีน้องแมวในสวนส่วนกลาง — สร้างเป้าหมายร่วมกับครอบครัวด้านบนเพื่อรับน้องแมวตัวแรกเข้ามาเล่นได้เลย'}
                  </p>
                ) : (
                  <div
                    data-senior-grid-2="true"
                    className="grid grid-cols-3 items-stretch gap-2 sm:gap-2.5"
                  >
                    {allParkCats.map((pc) => {
                      const isPending = pc.kind === 'goal' && pc.isPendingReveal;
                      const isHungry = pc.kind === 'goal' && pc.stats.isHungry;
                      const isChubby =
                        pc.kind === 'goal' && !isPending && pc.stats.bodyCondition === 'chubby';
                      const isSecret = pc.kind === 'secret';
                      const ownerLabel =
                        pc.kind === 'goal'
                          ? isEn
                            ? `By ${pc.goal.createdByName}`
                            : `บ้าน ${pc.goal.createdByName}`
                          : isEn
                          ? '✨ Special'
                          : '✨ พิเศษ';

                      const bar1Pct = isSecret
                        ? 100
                        : isPending
                        ? 0
                        : Math.min(100, Math.max(0, pc.stats.fullness));
                      const bar2Pct = isSecret
                        ? Math.min(100, Math.max(0, pc.growthProgress))
                        : isPending
                        ? 0
                        : Math.min(
                            100,
                            Math.max(
                              0,
                              Math.round((pc.stats.xpInLevel / Math.max(1, pc.stats.xpPerLevel)) * 100)
                            )
                          );

                      let statusBadge: { label: string; cls: string } | null = null;
                      if (isPending) {
                        statusBadge = null;
                      } else if (isSecret) {
                        statusBadge = {
                          label: '👑',
                          cls: 'bg-[#FFF4CF] text-[#9A6510] border-[#E5B852] dark:bg-[#3A2D14] dark:text-[#F6CB6C] dark:border-[#B68934]',
                        };
                      } else if (isHungry || bar1Pct < 50) {
                        statusBadge = {
                          label: '🥣',
                          cls: 'bg-[#FFF3E0] text-[#B86320] border-[#F0CFA8] dark:bg-[#332414] dark:text-[#F4B96A] dark:border-[#5C3D1F]',
                        };
                      } else if (isChubby) {
                        statusBadge = {
                          label: '✨',
                          cls: 'bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent-border)] dark:text-[var(--accent-dark-text)]',
                        };
                      }

                      return (
                        <button
                          key={`park-card-${pc.key}`}
                          type="button"
                          data-senior-mycat-card="true"
                          onClick={() => {
                            if (pc.kind === 'secret') {
                              setSelectedFamilySecretId(pc.secretId);
                            } else {
                              setSelectedFamilyGoalId(pc.goal.id);
                            }
                          }}
                          className={`relative h-full flex flex-col text-left rounded-2xl border p-2 sm:p-2.5 transition-all active:scale-[0.98] cursor-pointer gap-1.5 min-w-0 ${
                            isSecret
                              ? 'bg-gradient-to-br from-[#FFF9E6] via-[#FFF2CC] to-[#FCE5A6] dark:from-[#2F2513] dark:via-[#261E10] dark:to-[#1E170C] border-[#D9A441] dark:border-[#C7963A]/85 hover:border-[#B87E1A] shadow-2xs'
                              : isPending
                              ? 'bg-[#FFFDF9] dark:bg-[#231B16] border-dashed border-[#E5D4C1] dark:border-[#3A2E26] hover:border-[var(--accent)]'
                              : 'bg-[#FFFDF9] dark:bg-[#231B16] border-[#E5D4C1] dark:border-[#3A2E26] hover:border-[var(--accent)]'
                          }`}
                        >
                          {statusBadge && (
                            <span
                              className={`absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-full border text-[10px] font-semibold leading-none whitespace-nowrap ${statusBadge.cls}`}
                            >
                              {statusBadge.label}
                            </span>
                          )}

                          {/* Compact Cat Avatar */}
                          <div className="flex items-center justify-center pt-1">
                            <CatSvg
                              coat={pc.coat}
                              secretId={pc.kind === 'secret' ? pc.secretId : undefined}
                              stage={pc.kind === 'goal' ? pc.stats.stage : pc.stage}
                              progressPercent={
                                pc.kind === 'goal'
                                  ? !isPending
                                    ? pc.stats.growthProgress
                                    : undefined
                                  : pc.growthProgress
                              }
                              bodyScore={pc.kind === 'goal' ? pc.stats.bodyScore : undefined}
                              fullness={pc.kind === 'goal' ? pc.stats.fullness : undefined}
                              locked={isPending}
                              thin={isHungry}
                              variantSeed={pc.kind === 'goal' ? pc.goal.id : pc.secretId}
                              size={48}
                            />
                          </div>

                          {/* Name + House Owner Tag */}
                          <div className="text-center min-w-0 space-y-0.5">
                            <div
                              className={`text-[12px] sm:text-[13px] font-bold break-words leading-snug ${
                                isSecret
                                  ? 'text-[#6A450A] dark:text-[#FCE1A0]'
                                  : 'text-[#4A3525] dark:text-[#F4ECE4]'
                              }`}
                            >
                              {isPending
                                ? isEn
                                  ? 'Mystery'
                                  : 'แมวปริศนา'
                                : pc.catName}
                            </div>
                            <div
                              className={`text-[11px] leading-snug break-words ${
                                isSecret
                                  ? 'text-[#9A6819] dark:text-[#E2BC6D] font-medium'
                                  : 'text-[#8A705B] dark:text-[#B8A595]'
                              }`}
                            >
                              {isPending
                                ? isEn
                                  ? 'Locked'
                                  : 'รอเปิดตัว'
                                : ownerLabel}
                            </div>
                          </div>

                          {/* Compact Fullness/Mood + Level Bars pinned to bottom (matching Personal House cards) */}
                          <div className="mt-auto w-full space-y-1 pt-1">
                            <div data-no-elderly-wrap="true" className="flex items-center gap-1">
                              <span className="text-[10px] text-[#8A705B] dark:text-[#B8A595] shrink-0 whitespace-nowrap">
                                {isSecret ? (isEn ? 'Mood' : 'สุข') : isEn ? 'Full' : 'อิ่ม'}
                              </span>
                              <div className="flex-1 h-1.5 rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                                <div
                                  className={`h-full rounded-full transition-all ${
                                    isSecret
                                      ? 'bg-[#D4942A]'
                                      : isHungry || bar1Pct <= 25
                                      ? 'bg-rose-500'
                                      : bar1Pct < 45
                                      ? 'bg-amber-500'
                                      : 'bg-[var(--accent)]'
                                  }`}
                                  style={{ width: `${bar1Pct}%` }}
                                />
                              </div>
                            </div>
                            <div data-no-elderly-wrap="true" className="flex items-center gap-1">
                              <span className="text-[10px] text-[#8A705B] dark:text-[#B8A595] shrink-0 font-mono-num whitespace-nowrap">
                                {isSecret
                                  ? `Lv.${pc.bondingLevel}`
                                  : isPending
                                  ? 'Lv.1'
                                  : `Lv.${pc.stats.level}`}
                              </span>
                              <div className="flex-1 h-1.5 rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                                <div
                                  className={`h-full rounded-full transition-all ${
                                    isSecret
                                      ? 'bg-[#B37514] dark:bg-[#E7B657]'
                                      : 'bg-[#8D6E63] dark:bg-[#B8927B]'
                                  }`}
                                  style={{ width: `${isPending ? 8 : Math.max(8, bar2Pct)}%` }}
                                />
                              </div>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Compact Catdex Link beneath the Public Cat Park (keeps the park clean & uncluttered) */}
              <button
                type="button"
                onClick={() => {
                  setSanctuaryScope('personal');
                  setSanctuaryTab('catdex');
                  setCatdexFilter('secret');
                }}
                className="w-full rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 hover:border-amber-400/60 px-4 py-3 flex items-center justify-between gap-2 text-left transition-colors shadow-2xs"
              >
                <span className="text-xs sm:text-sm font-semibold text-[#1A2620] dark:text-[#EDF2EE]">
                  📖{' '}
                  {isEn
                    ? 'View all secret cat clues in Catdex →'
                    : 'ดูเบาะแสแมวซีเคร็ตทั้งหมดในสมุดสายพันธุ์ →'}
                </span>
                <span className="text-[11px] font-mono-num font-semibold text-amber-700 dark:text-amber-300 shrink-0">
                  {unlockedFamilySecretSet.size}/{FAMILY_SECRET_CAT_IDS.length}{' '}
                  {isEn ? 'Family' : 'ครอบครัว'}
                </span>
              </button>

              {/* FAMILY SECRET CAT DETAIL POPUP MODAL */}
              {selectedFamilySecretId && (() => {
                const sid = selectedFamilySecretId;
                const meta = SECRET_CAT_MAP[sid];
                const isUnlocked = unlockedFamilySecretSet.has(sid);
                const care = familyCoopStats.sharedCatCare?.[sid];
                const syncedBondXp = getSyncedFamilySecretBondXp(sid);
                const prog = getFamilySecretProgress(sid);
                const pct = Math.min(100, Math.round((prog.cur / Math.max(1, prog.max)) * 100));

                return (
                  <div
                    role="dialog"
                    aria-modal="true"
                    onClick={() => setSelectedFamilySecretId(null)}
                    className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
                  >
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="my-auto w-full max-w-sm max-h-[85dvh] overflow-y-auto overscroll-contain pb-safe rounded-3xl bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/12 shadow-2xl p-5 space-y-4"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-amber-500/15 text-amber-800 dark:text-amber-300 text-[11px] font-bold">
                          🏠 {isEn ? 'Family Secret Cat' : 'แมวซีเคร็ตสายพันธุ์ครอบครัว'}
                        </span>
                        <button
                          type="button"
                          onClick={() => setSelectedFamilySecretId(null)}
                          aria-label={isEn ? 'Close' : 'ปิด'}
                          className="p-1.5 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 text-[#5E6B63]"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="flex flex-col items-center text-center gap-2.5">
                        <div
                          className={`relative w-28 h-28 rounded-full flex items-center justify-center border-2 ${
                            isUnlocked
                              ? 'bg-gradient-to-br from-[#FFF8E6] to-[#EBF7F0] dark:from-[#241E14] dark:to-[#18271F] border-amber-400/75'
                              : 'bg-[#222B26] dark:bg-[#0D1310] border-black/15 dark:border-white/15'
                          }`}
                        >
                          <CatSvg
                            coat={meta.baseCoat}
                            secretId={sid}
                            stage={
                              isUnlocked ? getCatStageInfo(syncedBondXp).stage : 1
                            }
                            progressPercent={
                              isUnlocked
                                ? getSecretCatGrowthProgressPercent(syncedBondXp)
                                : undefined
                            }
                            locked={!isUnlocked}
                            size={86}
                            animState={isUnlocked ? 'happy' : 'idle'}
                          />
                          {!isUnlocked && (
                            <span className="absolute bottom-1 right-1 w-7 h-7 rounded-full bg-[#1A2620] text-amber-300 border border-white/25 text-sm font-extrabold flex items-center justify-center shadow">
                              ?
                            </span>
                          )}
                        </div>
                        <h3 className="text-base font-bold">
                          {isEn ? meta.nameEn : meta.nameTh}
                        </h3>
                        <span className="text-xs font-semibold px-3 py-1 rounded-xl bg-[#2F6B4F]/10 text-[#2F6B4F] dark:text-[#7AC49D]">
                          ✨ {isEn ? meta.buffShortEn : meta.buffShortTh}
                        </span>
                        <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] leading-relaxed">
                          {isUnlocked
                            ? isEn
                              ? meta.buffEn
                              : meta.buffTh
                            : prog.cond}
                        </p>
                      </div>

                      {isUnlocked ? (
                        <div className="space-y-2.5 pt-3 border-t border-black/8 dark:border-white/10">
                          <div className="flex items-center justify-between text-xs text-[#5E6B63] dark:text-[#98A69D]">
                            <span>
                              {isEn
                                ? `Family Bond: ${syncedBondXp} pts`
                                : `แต้มความผูกพันครอบครัว: ${syncedBondXp} แต้ม`}
                            </span>
                            {care?.lastCaredByName && (
                              <span className="break-words">
                                {isEn ? `Last: ${care.lastCaredByName}` : `ล่าสุด: ${care.lastCaredByName}`}
                              </span>
                            )}
                          </div>
                          {onCareFamilyCat && (
                            <CatCareActionBar
                              catName={isEn ? meta.nameEn : meta.nameTh}
                              availableFood={sharedTreats}
                              isSharedTreats
                              toyType="wand"
                              language={language}
                              onFeedPortion={(portion) =>
                                void onCareFamilyCat(sid, 'treat', portion)
                              }
                              onPet={() => void onCareFamilyCat(sid, 'pet')}
                              onPlay={() => void onCareFamilyCat(sid, 'play')}
                            />
                          )}
                        </div>
                      ) : (
                        <div className="space-y-2 pt-3 border-t border-black/8 dark:border-white/10">
                          <div className="flex justify-between text-xs font-mono-num text-[#5E6B63] dark:text-[#98A69D]">
                            <span>{isEn ? 'Unlock Progress' : 'ความคืบหน้าปลดล็อก'}</span>
                            <span className="font-semibold text-[#1A2620] dark:text-white">
                              {prog.cur} / {prog.max} {prog.unit} ({pct}%)
                            </span>
                          </div>
                          <div className="h-2.5 rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all duration-500"
                              style={{ width: `${pct}%`, backgroundColor: meta.accentHex }}
                            />
                          </div>
                          <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] text-center">
                            {isEn
                              ? `Passive buff once unlocked: ${meta.buffEn}`
                              : `บัฟพิเศษเมื่อปลดล็อก: ${meta.buffTh}`}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}

              {/* FAMILY CO-OP GOAL CAT CARE & CUSTOMIZE POPUP MODAL */}
              {selectedFamilyGoal && (() => {
                const goal = selectedFamilyGoal;
                const isPendingReveal = goal.currentTotal <= 0;
                const previewCoat = editingFamilyCat ? draftFamilyCatCoat : goal.catCoat;
                const coatMeta = getCatCoatMeta(previewCoat);
                const catName =
                  goal.catName?.trim() || (isEn ? coatMeta.defaultNameEn : coatMeta.defaultNameTh);
                const care = familyCoopStats.sharedCatCare?.[getFamilyGoalCatCareKey(goal.id)];
                const stats = computeCoopGoalCatStats(goal, care);
                const ageStage = getCatAgeStageFromProgress(stats.growthProgress);
                const xpPct = Math.min(
                  100,
                  Math.round((stats.xpInLevel / Math.max(1, stats.xpPerLevel)) * 100)
                );
                const activeFeedback =
                  familyGoalCareFeedback?.goalId === goal.id ? familyGoalCareFeedback : null;

                if (isPendingReveal) {
                  const dimMeta = DIMENSION_MAP[goal.dimension];
                  return (
                    <div
                      role="dialog"
                      aria-modal="true"
                      onClick={() => setSelectedFamilyGoalId(null)}
                      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
                    >
                      <div
                        onClick={(e) => e.stopPropagation()}
                        onTouchStart={
                          familyGoalList.length > 1 ? handleFamilyDetailSwipeStart : undefined
                        }
                        onTouchEnd={
                          familyGoalList.length > 1 ? handleFamilyDetailSwipeEnd : undefined
                        }
                        className="my-auto w-full max-w-sm max-h-[85dvh] overflow-y-auto overscroll-contain pb-safe rounded-3xl bg-white dark:bg-[#17211C] border border-amber-500/30 dark:border-amber-400/25 shadow-2xl p-5 space-y-4 text-center"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5 min-w-0 text-left">
                            {familyGoalList.length > 1 && (
                              <div
                                data-no-elderly-wrap="true"
                                className="inline-flex flex-nowrap items-center gap-1 shrink-0"
                              >
                                <button
                                  type="button"
                                  data-elderly-compact="true"
                                  onClick={() => handleStepFamilyGoal(-1)}
                                  aria-label={
                                    isEn ? 'Previous family cat' : 'ดูน้องแมวครอบครัวตัวก่อนหน้า'
                                  }
                                  className="min-h-[32px] min-w-[32px] rounded-xl bg-[#FFFDF9] dark:bg-[#231B16] border border-[#E5D4C1] dark:border-[#3A2E26] flex items-center justify-center hover:border-[var(--accent)] cursor-pointer"
                                >
                                  <ChevronLeft className="w-4 h-4 text-[#4A3525] dark:text-[#F4ECE4]" />
                                </button>
                                <span
                                  data-senior-keep-size="true"
                                  className="px-1.5 font-mono-num text-xs font-semibold text-[#6A5240] dark:text-[#C8B7A6] whitespace-nowrap"
                                >
                                  {selectedFamilyGoalIndex + 1}/{familyGoalList.length}
                                </span>
                                <button
                                  type="button"
                                  data-elderly-compact="true"
                                  onClick={() => handleStepFamilyGoal(1)}
                                  aria-label={
                                    isEn ? 'Next family cat' : 'ดูน้องแมวครอบครัวตัวถัดไป'
                                  }
                                  className="min-h-[32px] min-w-[32px] rounded-xl bg-[#FFFDF9] dark:bg-[#231B16] border border-[#E5D4C1] dark:border-[#3A2E26] flex items-center justify-center hover:border-[var(--accent)] cursor-pointer"
                                >
                                  <ChevronRight className="w-4 h-4 text-[#4A3525] dark:text-[#F4ECE4]" />
                                </button>
                              </div>
                            )}
                            <span className="text-xs font-semibold text-amber-800 dark:text-amber-300">
                              🏠 {isEn ? 'Family Co-op · Pending Reveal' : 'เป้าหมายร่วมครอบครัว · รอเปิดตัว'}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setSelectedFamilyGoalId(null)}
                            aria-label={isEn ? 'Close' : 'ปิด'}
                            className="p-1.5 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 text-[#5E6B63] shrink-0"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="rounded-2xl bujo-dots bg-[#FAF6EC] dark:bg-[#111915] border border-dashed border-black/15 dark:border-white/15 py-6 flex flex-col items-center justify-center gap-2">
                          <CatSvg coat={coatMeta.id} locked size={116} />
                          <div className="text-sm font-bold text-[#1A2620] dark:text-white">
                            {isEn ? 'Mystery Cat' : 'น้องแมวปริศนา'}
                          </div>
                          <div className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
                            {isEn ? dimMeta.labelEn : `มิติ${dimMeta.labelTh}`}
                          </div>
                        </div>

                        <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] leading-relaxed">
                          {isEn
                            ? `Log your first progress on "${goal.title}" to welcome this family cat ✨`
                            : `บันทึกความคืบหน้าครั้งแรกของเป้าหมาย "${goal.title}" เพื่อรับน้องแมวเข้าบ้าน ✨`}
                        </p>

                        <button
                          type="button"
                          onClick={() => {
                            setSelectedFamilyGoalId(null);
                            onNavigateGoals();
                          }}
                          className="w-full min-h-[44px] px-3 sm:px-4 rounded-2xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-sm font-semibold transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                        >
                          <Target className="w-4 h-4 shrink-0" />
                          <span>{isEn ? 'Log to Unlock →' : 'บันทึกเพื่อปลดล็อก →'}</span>
                        </button>
                      </div>
                    </div>
                  );
                }

                const bodyLabel = getCatBodyConditionLabel(stats.bodyCondition, isEn);

                const handleShareFamilyCat = () => {
                  if (!onShareCat) return;
                  const virtualCat: CompanionCat = {
                    id: `family-goal-cat-${goal.id}`,
                    name: catName,
                    dimension: goal.dimension,
                    goalId: goal.id,
                    goalTitle: goal.title,
                    coat: coatMeta.id,
                    xp: stats.totalXp,
                    foodUnits: sharedTreats,
                    mealsEaten: care?.treatCount || 0,
                    fullness: stats.fullness,
                    happiness: stats.happiness,
                    bodyScore: stats.bodyScore,
                    unlocked: true,
                    createdAt: goal.createdAt,
                  };
                  onShareCat(virtualCat);
                };

                return (
                  <div
                    role="dialog"
                    aria-modal="true"
                    aria-label={catName}
                    onClick={() => setSelectedFamilyGoalId(null)}
                    className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
                  >
                    <div
                      onClick={(e) => e.stopPropagation()}
                      onTouchStart={
                        familyGoalList.length > 1 ? handleFamilyDetailSwipeStart : undefined
                      }
                      onTouchEnd={
                        familyGoalList.length > 1 ? handleFamilyDetailSwipeEnd : undefined
                      }
                      className="my-auto w-full max-w-lg max-h-[88dvh] overflow-y-auto overscroll-contain pb-safe bg-[#FAF5EC] dark:bg-[#191512] border border-[#E5D4C1] dark:border-[#3A2E26] rounded-3xl p-3.5 sm:p-4 shadow-2xl space-y-2.5"
                    >
                      {/* Modal Header: Stepper (< 1/5 >) + Family Co-op Badge + Close (X) */}
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                          {familyGoalList.length > 1 && (
                            <div
                              data-no-elderly-wrap="true"
                              className="inline-flex flex-nowrap items-center gap-1 shrink-0"
                            >
                              <button
                                type="button"
                                data-elderly-compact="true"
                                onClick={() => handleStepFamilyGoal(-1)}
                                aria-label={
                                  isEn ? 'Previous family cat' : 'ดูน้องแมวครอบครัวตัวก่อนหน้า'
                                }
                                className="min-h-[32px] min-w-[32px] rounded-xl bg-[#FFFDF9] dark:bg-[#231B16] border border-[#E5D4C1] dark:border-[#3A2E26] flex items-center justify-center hover:border-[var(--accent)] cursor-pointer"
                              >
                                <ChevronLeft className="w-4 h-4 text-[#4A3525] dark:text-[#F4ECE4]" />
                              </button>
                              <span
                                data-senior-keep-size="true"
                                className="px-2 font-mono-num text-xs font-semibold text-[#6A5240] dark:text-[#C8B7A6] whitespace-nowrap"
                              >
                                {selectedFamilyGoalIndex + 1}/{familyGoalList.length}
                              </span>
                              <button
                                type="button"
                                data-elderly-compact="true"
                                onClick={() => handleStepFamilyGoal(1)}
                                aria-label={
                                  isEn ? 'Next family cat' : 'ดูน้องแมวครอบครัวตัวถัดไป'
                                }
                                className="min-h-[32px] min-w-[32px] rounded-xl bg-[#FFFDF9] dark:bg-[#231B16] border border-[#E5D4C1] dark:border-[#3A2E26] flex items-center justify-center hover:border-[var(--accent)] cursor-pointer"
                              >
                                <ChevronRight className="w-4 h-4 text-[#4A3525] dark:text-[#F4ECE4]" />
                              </button>
                            </div>
                          )}
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-500/15 text-amber-800 dark:text-amber-300 text-[11px] font-bold">
                            🏠 {isEn ? 'Family Co-op' : 'แมวส่วนกลางครอบครัว'} ·{' '}
                            {isEn ? `By ${goal.createdByName}` : `บ้าน ${goal.createdByName}`}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedFamilyGoalId(null)}
                          aria-label={isEn ? 'Close cat details' : 'ปิดหน้าต่างน้องแมว'}
                          className="min-h-[32px] min-w-[32px] rounded-xl bg-[#FFFDF9] dark:bg-[#231B16] border border-[#E5D4C1] dark:border-[#3A2E26] flex items-center justify-center text-[#7A5E48] dark:text-[#C8B7A6] hover:text-[#4A3525] shrink-0 cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      {/* Inner Card (Mirrors Personal House Cat Detail Modal) */}
                      <section className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-3.5 sm:p-4 space-y-3 overflow-hidden">
                        {/* Identity Header: Name + Edit + Share, Line 2 = Breed · Age · Body Condition */}
                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1 min-w-0">
                              <h2 className="text-lg sm:text-xl font-bold text-[#1E2A22] dark:text-[#EDF2EE] leading-tight break-words">
                                {editingFamilyCat ? draftFamilyCatName || catName : catName}
                              </h2>
                              {onUpdateFamilyGoalCat && !editingFamilyCat && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setDraftFamilyCatName(catName);
                                    setDraftFamilyCatCoat(getCatCoatMeta(goal.catCoat).id);
                                    setEditingFamilyCat(true);
                                  }}
                                  aria-label={isEn ? 'Edit family cat' : 'แก้ไขชื่อและลายแมว'}
                                  className="shrink-0 p-1.5 rounded-lg text-[#5E6B63] dark:text-[#98A69D] hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>

                            {onShareCat && (
                              <button
                                type="button"
                                onClick={handleShareFamilyCat}
                                aria-label={t.shareCatBtn}
                                title={t.shareCatBtn}
                                className="shrink-0 min-h-[34px] min-w-[34px] rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/10 dark:border-white/12 flex items-center justify-center hover:border-[#2F6B4F] transition-colors cursor-pointer"
                              >
                                <Share2 className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D]" />
                              </button>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs leading-snug text-[#5E6B63] dark:text-[#98A69D]">
                            <span className="whitespace-nowrap">
                              {isEn ? coatMeta.breedEn : coatMeta.breedTh}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-medium text-[#2F6B4F] dark:text-[#7AC49D] whitespace-nowrap">
                              {isEn ? ageStage.labelEn : ageStage.labelTh}
                              {ageStage.hasCrown ? ' 👑' : ''}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={`font-medium whitespace-nowrap ${
                                stats.bodyCondition === 'slim'
                                  ? 'text-rose-600 dark:text-rose-300'
                                  : stats.bodyCondition === 'chubby'
                                  ? 'text-[#C26D27]'
                                  : 'text-[#1E2A22] dark:text-[#EDF2EE]'
                              }`}
                            >
                              {bodyLabel} ({stats.bodyScore}/100)
                            </span>
                          </div>
                        </div>

                        {/* Cat Stage Canvas + Top Shared Treats / Last Cared Badge + House-Style Care Bar */}
                        <div className="rounded-2xl bujo-dots bg-[#FAF6EC] dark:bg-[#111915] border border-black/6 dark:border-white/8 p-2.5 sm:p-3 relative overflow-hidden space-y-2">
                          <div className="flex items-center justify-between gap-2 relative z-10">
                            {familyToyGameActive ? (
                              <>
                                <div
                                  data-no-elderly-wrap="true"
                                  className="inline-flex flex-nowrap items-center gap-1.5 px-2 py-1 rounded-xl bg-white/95 dark:bg-[#17211C]/95 border border-[#2F6B4F]/30 shadow-2xs max-w-full min-w-0"
                                >
                                  <span aria-hidden="true" className="text-xs leading-none shrink-0">
                                    {CAT_TOY_META.wand.emoji}
                                  </span>
                                  <span
                                    data-senior-keep-size="true"
                                    data-senior-allow-truncate="true"
                                    className="text-xs font-semibold text-[#2F6B4F] dark:text-[#7AC49D] leading-none truncate"
                                  >
                                    {isEn ? CAT_TOY_META.wand.nameEn : CAT_TOY_META.wand.nameTh}
                                  </span>
                                </div>
                                <div
                                  data-no-elderly-wrap="true"
                                  className="inline-flex flex-nowrap items-center gap-1 px-2 py-1 rounded-xl bg-white/95 dark:bg-[#17211C]/95 border border-amber-400/40 shadow-2xs shrink-0 max-w-full ml-auto"
                                >
                                  <span
                                    data-senior-keep-size="true"
                                    className="text-xs font-semibold text-[#5E6B63] dark:text-[#98A69D] leading-none whitespace-nowrap"
                                  >
                                    {isEn ? 'Fun' : 'ความเพลิดเพลิน'}
                                  </span>
                                  <span
                                    data-senior-keep-size="true"
                                    className="text-xs font-mono-num tabular-nums font-bold text-[#2F6B4F] dark:text-[#7AC49D] leading-none whitespace-nowrap"
                                  >
                                    {familyToyFunScore}/100
                                  </span>
                                </div>
                              </>
                            ) : (
                              <>
                                <div
                                  aria-live="polite"
                                  data-no-elderly-wrap="true"
                                  className="inline-flex flex-nowrap items-center gap-1 px-2.5 py-1 rounded-xl bg-white/95 dark:bg-[#17211C]/95 border border-[#D9822B]/30 shadow-2xs shrink-0"
                                >
                                  <span aria-hidden="true" className="text-sm leading-none">
                                    🐟
                                  </span>
                                  <span
                                    data-senior-keep-size="true"
                                    className="text-xs font-mono-num font-bold text-[#C26D27] leading-none"
                                  >
                                    {sharedTreats.toLocaleString(locale)}
                                  </span>
                                  {familyFoodDeltaBadge && (
                                    <span
                                      key={familyFoodDeltaBadge.id}
                                      data-senior-keep-size="true"
                                      className="ml-0.5 text-[11px] font-mono-num font-bold text-rose-600 dark:text-rose-400 animate-bounce leading-none"
                                    >
                                      -{familyFoodDeltaBadge.amount}
                                    </span>
                                  )}
                                </div>

                                {stats.lastCaredByName && (
                                  <div className="px-2.5 py-1 rounded-xl bg-white/95 dark:bg-[#1D2822]/95 border border-black/10 dark:border-white/15 text-[11px] font-medium shadow-2xs text-right max-w-[200px] sm:max-w-xs truncate">
                                    {isEn
                                      ? `Last cared by ${stats.lastCaredByName}`
                                      : `ดูแลล่าสุดโดย ${stats.lastCaredByName}`}
                                  </div>
                                )}
                              </>
                            )}
                          </div>

                          {/* Optional compact speech / play hint row strictly above cat */}
                          {(familyToyGameActive || activeFeedback?.text) && (
                            <div className="flex items-center justify-center relative z-10 px-1">
                              <div className="max-w-[94%] px-3 py-1 rounded-2xl bg-white/95 dark:bg-[#1D2822]/95 border border-black/10 dark:border-white/15 text-[11px] font-medium text-[#1A2620] dark:text-[#EDF2EE] shadow-2xs text-center">
                                <span className="block whitespace-normal break-words leading-snug line-clamp-2">
                                  {familyToyGameActive
                                    ? isEn
                                      ? CAT_TOY_META.wand.hintEn
                                      : CAT_TOY_META.wand.hintTh
                                    : activeFeedback?.text}
                                </span>
                              </div>
                            </div>
                          )}

                          <div
                            ref={familyToyStageRef}
                            onPointerDown={
                              familyToyGameActive
                                ? (e) => {
                                    try {
                                      e.currentTarget.setPointerCapture(e.pointerId);
                                    } catch {
                                      // ignore synthetic pointer errors
                                    }
                                    updateFamilyToyFromPointer(
                                      e.clientX,
                                      e.clientY,
                                      goal,
                                      catName,
                                      true
                                    );
                                  }
                                : undefined
                            }
                            onPointerMove={
                              familyToyGameActive
                                ? (e) => {
                                    if (e.pointerType !== 'mouse' && e.buttons === 0) return;
                                    updateFamilyToyFromPointer(
                                      e.clientX,
                                      e.clientY,
                                      goal,
                                      catName,
                                      false
                                    );
                                  }
                                : undefined
                            }
                            className={`flex flex-col items-center justify-center relative h-[144px] rounded-xl ${
                              familyToyGameActive
                                ? 'touch-none select-none cursor-crosshair bg-white/35 dark:bg-white/[0.02]'
                                : ''
                            }`}
                          >
                            <div
                              style={
                                familyToyGameActive
                                  ? {
                                      left: `${familyToyCatState.x}%`,
                                      transform: `translateX(-50%) scale(${
                                        familyToyCatState.jumpY < -10 ? 0.78 : 1
                                      })`,
                                    }
                                  : undefined
                              }
                              className={`w-36 h-5 rounded-full bg-[#E8DEC8]/75 dark:bg-white/5 absolute bottom-1 ${
                                familyToyGameActive ? 'transition-all duration-150 ease-out' : ''
                              }`}
                            />

                            {familyToyGameActive && (
                              <CatToyOverlay
                                toyType="wand"
                                xPct={familyToyPointerPos.x}
                                yPct={familyToyPointerPos.y}
                                tiltDeg={familyToyCatState.tilt}
                                rollDeg={familyToyCatState.rollDeg}
                                bounceTick={familyToyCatState.bounceTick}
                              />
                            )}

                            {familyToyGameActive &&
                              familyToySparkles.map((s) => (
                                <span
                                  key={s.id}
                                  aria-hidden="true"
                                  style={{ left: `${s.x}%`, top: `${s.y}%` }}
                                  className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-40 text-base font-bold cat-heart-burst drop-shadow-xs ${
                                    s.emoji === '♡'
                                      ? 'text-rose-500'
                                      : s.emoji === '♪'
                                      ? 'text-[#2F6B4F] dark:text-[#7AC49D]'
                                      : ''
                                  }`}
                                >
                                  {s.emoji}
                                </span>
                              ))}

                            {!familyToyGameActive && familyHeartBurst?.goalId === goal.id && (
                              <div
                                key={`fam-hearts-${familyHeartBurst.tick}`}
                                aria-hidden="true"
                                className="pointer-events-none absolute -top-1 left-1/2 -translate-x-1/2 z-30 flex items-center gap-4"
                              >
                                <span
                                  className="cat-heart-burst text-base drop-shadow-xs"
                                  style={{ animationDelay: '0ms' }}
                                >
                                  ❤️
                                </span>
                                <span
                                  className="cat-heart-burst text-sm drop-shadow-xs -mt-2"
                                  style={{ animationDelay: '130ms' }}
                                >
                                  💛
                                </span>
                                <span
                                  className="cat-heart-burst text-base drop-shadow-xs"
                                  style={{ animationDelay: '250ms' }}
                                >
                                  🩷
                                </span>
                              </div>
                            )}

                            {familyToyGameActive ? (
                              <div
                                style={{
                                  left: `${familyToyCatState.x}%`,
                                  transform: `translate(-50%, ${familyToyCatState.jumpY}px) rotate(${familyToyCatState.leanDeg}deg) scaleX(${familyToyCatState.facing})`,
                                }}
                                className="pointer-events-none absolute bottom-1 z-20 flex items-center justify-center transition-all duration-150 ease-out"
                              >
                                <CatSvg
                                  coat={coatMeta.id}
                                  stage={stats.stage}
                                  progressPercent={stats.growthProgress}
                                  bodyScore={stats.bodyScore}
                                  fullness={stats.fullness}
                                  thin={stats.isHungry}
                                  variantSeed={goal.id}
                                  size={134}
                                  animState="playing"
                                  forcePose={
                                    stats.bodyScore >= 30 && stats.bodyScore <= 75
                                      ? 'happy'
                                      : undefined
                                  }
                                />
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  if (!editingFamilyCat) {
                                    void handleCareSelectedFamilyGoalCat(goal, catName, 'pet');
                                  }
                                }}
                                title={
                                  isEn
                                    ? 'Tap to pet your family cat'
                                    : 'แตะเพื่อลูบหัวน้องแมวครอบครัว'
                                }
                                className="cursor-pointer transition-transform active:scale-95 focus:outline-none relative z-10"
                              >
                                <CatSvg
                                  coat={coatMeta.id}
                                  stage={stats.stage}
                                  progressPercent={stats.growthProgress}
                                  bodyScore={stats.bodyScore}
                                  fullness={stats.fullness}
                                  thin={stats.isHungry}
                                  variantSeed={goal.id}
                                  size={134}
                                  animState={
                                    activeFeedback?.anim || (editingFamilyCat ? 'happy' : 'idle')
                                  }
                                />
                              </button>
                            )}
                          </div>

                          {/* Bottom Stage Controls (Mirrors Cat House: 4 Portions + Heart Pet, and Feather Wand Toy Bar) */}
                          {!editingFamilyCat && onCareFamilyGoalCat && (
                            <div className="space-y-1.5 relative z-10">
                              {familyToyGameActive ? (
                                <div className="space-y-2 py-1">
                                  <div className="space-y-1">
                                    <div
                                      data-no-elderly-wrap="true"
                                      className="flex items-center justify-between text-[11px] font-semibold"
                                    >
                                      <span
                                        data-senior-keep-size="true"
                                        className="text-[#5E6B63] dark:text-[#98A69D]"
                                      >
                                        {isEn ? 'Play Fun' : 'ความเพลิดเพลิน'}
                                      </span>
                                      <span
                                        data-senior-keep-size="true"
                                        className="font-mono-num text-[#2F6B4F] dark:text-[#7AC49D]"
                                      >
                                        {familyToyFunScore}/100
                                      </span>
                                    </div>
                                    <div className="h-2.5 w-full rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                                      <div
                                        className="h-full rounded-full bg-gradient-to-r from-[#2F6B4F] to-[#4CA77B] transition-all duration-100 ease-out"
                                        style={{ width: `${familyToyFunScore}%` }}
                                      />
                                    </div>
                                  </div>

                                  <button
                                    type="button"
                                    data-elderly-compact="true"
                                    data-cat-care-play-btn="true"
                                    onClick={() => finishFamilyToyMiniGame(goal, catName)}
                                    className="w-full min-h-[42px] px-3 py-1.5 rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs font-semibold flex items-center justify-center gap-1.5 shadow-xs transition-all active:scale-[0.99] cursor-pointer whitespace-nowrap"
                                  >
                                    <Check className="w-4 h-4 shrink-0" />
                                    <span data-senior-keep-size="true">
                                      {isEn ? 'Done Playing' : 'เสร็จสิ้น'}
                                    </span>
                                  </button>
                                </div>
                              ) : (
                                <>
                                  <div
                                    role="group"
                                    data-cat-care-feed-grid="true"
                                    aria-label={
                                      isEn
                                        ? 'Feed snacks, meals, or pet family cat'
                                        : 'ปุ่มให้อาหารและลูบหัวน้องแมวครอบครัว'
                                    }
                                    className="grid grid-cols-5 gap-1.5 rounded-2xl transition-all"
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
                                      const affordable = sharedTreats >= portion.cost;
                                      const label = isEn ? portion.labelEn : portion.labelTh;
                                      return (
                                        <button
                                          key={key}
                                          type="button"
                                          data-elderly-compact="true"
                                          data-cat-care-feed-btn="true"
                                          onClick={() =>
                                            void handleCareSelectedFamilyGoalCat(
                                              goal,
                                              catName,
                                              'treat',
                                              key
                                            )
                                          }
                                          aria-label={`${label} (+${portion.cost})`}
                                          title={`${label} (-${portion.cost} ${
                                            isEn ? 'shared treats' : 'ขนมส่วนกลาง'
                                          } · +${portion.xpGain} ${
                                            isEn ? 'Bond' : 'แต้มความผูกพัน'
                                          })`}
                                          className={`min-h-[42px] px-1 py-1 rounded-xl border flex flex-col items-center justify-center gap-0.5 transition-all active:scale-95 cursor-pointer ${
                                            affordable
                                              ? 'bg-white/95 dark:bg-[#17211C]/95 border-black/10 dark:border-white/15 hover:border-[#2F6B4F] shadow-2xs'
                                              : 'bg-white/50 dark:bg-[#17211C]/40 border-black/8 dark:border-white/8 opacity-45'
                                          }`}
                                        >
                                          <Icon className={`w-3.5 h-3.5 ${tint}`} />
                                          <span
                                            data-senior-keep-size="true"
                                            className="text-[10px] font-mono-num font-bold leading-none text-[#1A2620] dark:text-[#EDF2EE]"
                                          >
                                            +{portion.cost}
                                          </span>
                                        </button>
                                      );
                                    })}

                                    {/* Pet Cat Button (♥) */}
                                    <button
                                      type="button"
                                      data-elderly-compact="true"
                                      data-cat-care-feed-btn="true"
                                      onClick={() =>
                                        void handleCareSelectedFamilyGoalCat(goal, catName, 'pet')
                                      }
                                      aria-label={isEn ? `Pet ${catName}` : `ลูบหัว ${catName}`}
                                      title={
                                        isEn
                                          ? `Pet ${catName} (+8 Happiness)`
                                          : `ลูบหัว ${catName} (+8 ความสุข)`
                                      }
                                      className="min-h-[42px] px-1 py-1 rounded-xl bg-[#C44D6D] hover:bg-[#AD3E5C] text-white shadow-2xs flex items-center justify-center transition-all active:scale-95 cursor-pointer"
                                    >
                                      <Heart className="w-4 h-4 fill-current" />
                                    </button>
                                  </div>

                                  {/* Row 2: Dedicated Feather Wand Play Button */}
                                  <button
                                    type="button"
                                    data-elderly-compact="true"
                                    data-cat-care-play-btn="true"
                                    onClick={startFamilyToyMiniGame}
                                    className={`w-full min-h-[42px] px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-all active:scale-[0.99] cursor-pointer whitespace-nowrap ${
                                      stats.bodyCondition === 'chubby'
                                        ? 'bg-[#2F6B4F] hover:bg-[#25573F] text-white shadow-xs'
                                        : 'bg-white/95 dark:bg-[#17211C]/95 border border-[#2F6B4F]/30 text-[#2F6B4F] dark:text-[#7AC49D] hover:border-[#2F6B4F]'
                                    }`}
                                  >
                                    <span
                                      aria-hidden="true"
                                      className="text-sm leading-none shrink-0"
                                    >
                                      {CAT_TOY_META.wand.emoji}
                                    </span>
                                    <span data-senior-keep-size="true">
                                      {isEn
                                        ? stats.bodyCondition === 'chubby'
                                          ? CAT_TOY_META.wand.buttonChubbyEn
                                          : CAT_TOY_META.wand.buttonEn
                                        : stats.bodyCondition === 'chubby'
                                        ? CAT_TOY_META.wand.buttonChubbyTh
                                        : CAT_TOY_META.wand.buttonTh}
                                    </span>
                                  </button>
                                </>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Inline Rename & 18-Breed Switcher OR Full Personal-Style Status & Goal Panels */}
                        {editingFamilyCat && onUpdateFamilyGoalCat ? (
                          <div className="space-y-3 pt-2 border-t border-black/8 dark:border-white/10">
                            <div className="space-y-1">
                              <label className="text-[11px] font-semibold text-[#5E6B63] dark:text-[#98A69D] block">
                                {isEn ? 'Cat Nickname' : 'ชื่อเล่นน้องแมว'}
                              </label>
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="text"
                                  value={draftFamilyCatName}
                                  onChange={(e) => setDraftFamilyCatName(e.target.value)}
                                  maxLength={24}
                                  placeholder={isEn ? 'e.g. Mochi, Matcha' : 'เช่น ถุงทอง, กะทิ, โมจิ'}
                                  className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[#FAF8F4] dark:bg-[#0F1512] border border-black/15 dark:border-white/15 text-xs focus:outline-none focus:ring-2 focus:ring-[#2F6B4F]"
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDraftFamilyCatName(
                                      pickUniqueCatName(
                                        [...allExistingCatNames, draftFamilyCatName],
                                        language
                                      )
                                    )
                                  }
                                  title={isEn ? 'Random cute name' : 'สุ่มชื่อน่ารัก'}
                                  className="min-h-[36px] px-2.5 rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/15 dark:border-white/15 hover:border-[#2F6B4F] text-xs font-semibold"
                                >
                                  🎲
                                </button>
                              </div>
                            </div>

                            <div className="space-y-1.5">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[11px] font-semibold text-[#5E6B63] dark:text-[#98A69D]">
                                  {isEn ? 'Breed & Coat (18)' : 'สายพันธุ์และสีขน (18 สายพันธุ์)'}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const next = rollRandomCatCoat(draftFamilyCatCoat, undefined, true);
                                    setDraftFamilyCatCoat(next);
                                    setFamilyGoalCareFeedback({
                                      goalId: goal.id,
                                      anim: 'jumping',
                                      text: isEn ? 'New coat rolled!' : 'สุ่มลายใหม่แล้ว!',
                                    });
                                  }}
                                  className="px-2.5 py-1 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-900 dark:text-amber-200 text-[11px] font-semibold inline-flex items-center gap-1 transition-colors"
                                >
                                  <Dices className="w-3.5 h-3.5" />
                                  <span>{isEn ? 'Random Coat' : 'สุ่มลายแมวใหม่'}</span>
                                </button>
                              </div>

                              <div className="grid grid-cols-2 gap-1.5 max-h-40 overflow-y-auto pr-1">
                                {ALL_CAT_COATS.map((coatId) => {
                                  const c = getCatCoatMeta(coatId);
                                  const selected = draftFamilyCatCoat === c.id;
                                  return (
                                    <button
                                      key={c.id}
                                      type="button"
                                      onClick={() => setDraftFamilyCatCoat(c.id)}
                                      className={`px-2 py-1.5 rounded-xl border text-left flex items-center gap-1.5 text-[11px] transition-colors ${
                                        selected
                                          ? 'bg-[#2F6B4F]/12 border-[#2F6B4F] font-semibold text-[#1A2620] dark:text-white'
                                          : 'bg-[#FAF8F4] dark:bg-white/5 border-black/8 dark:border-white/10 text-[#5E6B63] dark:text-[#98A69D] hover:border-[#2F6B4F]/40'
                                      }`}
                                    >
                                      <span
                                        className="w-3.5 h-3.5 rounded-full shrink-0 border border-black/15"
                                        style={{
                                          background: `linear-gradient(135deg, ${c.baseHex} 50%, ${c.patchHex} 50%)`,
                                        }}
                                      />
                                      <span className="truncate">{isEn ? c.breedEn : c.breedTh}</span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            <div className="flex items-center gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() => setEditingFamilyCat(false)}
                                className="flex-1 min-h-[40px] rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/10 dark:border-white/15 text-xs font-semibold"
                              >
                                {isEn ? 'Cancel' : 'ยกเลิก'}
                              </button>
                              <button
                                type="button"
                                disabled={savingFamilyCat}
                                onClick={async () => {
                                  setSavingFamilyCat(true);
                                  try {
                                    await onUpdateFamilyGoalCat(goal.id, {
                                      catName: draftFamilyCatName.trim() || catName,
                                      catCoat: draftFamilyCatCoat,
                                    });
                                    setEditingFamilyCat(false);
                                  } finally {
                                    setSavingFamilyCat(false);
                                  }
                                }}
                                className="flex-1 min-h-[40px] rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs font-semibold disabled:opacity-50"
                              >
                                {isEn ? 'Save Changes' : 'บันทึกการเปลี่ยนแปลง'}
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            {/* Status Scales (Exact match with Personal Cat Detail Modal) */}
                            <div
                              aria-label={isEn ? 'Cat Health Scales' : 'สเกลแสดงสถานะแมว'}
                              className="space-y-2"
                            >
                              {/* Row 1: Fullness & Happiness Side-by-Side */}
                              <div className="grid grid-cols-2 gap-2">
                                <div className="rounded-xl bg-[#FAF8F4] dark:bg-white/[0.04] border border-black/6 dark:border-white/8 px-2.5 py-2 space-y-1.5">
                                  <div className="flex items-center justify-between gap-1 text-xs">
                                    <span className="text-[#5E6B63] dark:text-[#98A69D] font-medium whitespace-nowrap">
                                      {isEn ? 'Fullness' : 'ความอิ่ม'}
                                    </span>
                                    <span
                                      className={`font-mono-num font-bold shrink-0 ${
                                        stats.isHungry
                                          ? 'text-rose-600 dark:text-rose-400'
                                          : 'text-[#C26D27]'
                                      }`}
                                    >
                                      {stats.fullness}%
                                    </span>
                                  </div>
                                  <div className="h-2 rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                                    <div
                                      className={`h-full rounded-full transition-all duration-300 ${
                                        stats.isHungry ? 'bg-rose-500' : 'bg-[#D9822B]'
                                      }`}
                                      style={{ width: `${stats.fullness}%` }}
                                    />
                                  </div>
                                </div>

                                <div className="rounded-xl bg-[#FAF8F4] dark:bg-white/[0.04] border border-black/6 dark:border-white/8 px-2.5 py-2 space-y-1.5">
                                  <div className="flex items-center justify-between gap-1 text-xs">
                                    <span className="text-[#5E6B63] dark:text-[#98A69D] font-medium whitespace-nowrap">
                                      {isEn ? 'Happiness' : 'ความสุข'}
                                    </span>
                                    <span className="font-mono-num font-bold text-[#C44D6D] dark:text-[#E5839E] shrink-0">
                                      {stats.happiness}%
                                    </span>
                                  </div>
                                  <div className="h-2 rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                                    <div
                                      className="h-full rounded-full bg-[#C44D6D] transition-all duration-300"
                                      style={{ width: `${stats.happiness}%` }}
                                    />
                                  </div>
                                </div>
                              </div>

                              {/* Row 1.5: Body Shape Gradient Gauge (0..100) */}
                              <div className="rounded-xl bg-[#FAF8F4] dark:bg-white/[0.04] border border-black/6 dark:border-white/8 px-3 py-2 space-y-1.5">
                                <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs">
                                  <span className="font-semibold text-[#1A2620] dark:text-white inline-flex items-baseline gap-1.5 min-w-0">
                                    <span>{isEn ? 'Body Shape' : 'รูปร่างน้องแมว'}</span>
                                    <span className="text-[11px] font-bold text-[#5E6B63] dark:text-[#98A69D] inline-flex items-baseline gap-1 whitespace-nowrap">
                                      <span className="font-mono-num">{stats.bodyScore}/100</span>
                                      <span aria-hidden="true">·</span>
                                      <span>
                                        {isEn ? ageStage.labelEn : ageStage.labelTh} (
                                        <span className="font-mono-num">{stats.growthProgress}%</span>)
                                        {ageStage.hasCrown ? ' 👑' : ''}
                                      </span>
                                    </span>
                                  </span>
                                  <span
                                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold whitespace-nowrap shrink-0 ${
                                      stats.bodyCondition === 'slim'
                                        ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                                        : stats.bodyCondition === 'chubby'
                                        ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                                        : 'bg-[#2F6B4F]/15 text-[#2F6B4F] dark:text-[#7AC49D]'
                                    }`}
                                  >
                                    {bodyLabel}
                                  </span>
                                </div>
                                <div
                                  className="relative py-1.5"
                                  role="meter"
                                  aria-label={isEn ? 'Cat body shape gauge' : 'แถบรูปร่างน้องแมว'}
                                  aria-valuemin={0}
                                  aria-valuemax={100}
                                  aria-valuenow={stats.bodyScore}
                                >
                                  <div className="h-2.5 w-full rounded-full bg-[linear-gradient(90deg,#E05A5A_0%,#EA9B4C_24%,#41A16D_34%,#2F855A_52%,#41A16D_70%,#EA9B4C_80%,#E05A5A_100%)] shadow-inner" />
                                  <div
                                    className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-white dark:bg-[#101714] border-2 shadow-sm flex items-center justify-center transition-all duration-300 ${
                                      stats.bodyCondition === 'slim'
                                        ? 'border-rose-500'
                                        : stats.bodyCondition === 'chubby'
                                        ? 'border-amber-500'
                                        : 'border-[#2F6B4F] dark:border-[#7AC49D]'
                                    }`}
                                    style={{
                                      left: `${Math.max(3, Math.min(97, stats.bodyScore))}%`,
                                    }}
                                    aria-hidden="true"
                                  >
                                    <span
                                      className={`w-1.5 h-1.5 rounded-full ${
                                        stats.bodyCondition === 'slim'
                                          ? 'bg-rose-500'
                                          : stats.bodyCondition === 'chubby'
                                          ? 'bg-amber-500'
                                          : 'bg-[#2F6B4F] dark:bg-[#7AC49D]'
                                      }`}
                                    />
                                  </div>
                                </div>
                              </div>

                              {/* Row 2: Stage / Level & XP Bar */}
                              <div className="rounded-xl bg-[#FAF8F4] dark:bg-white/[0.04] border border-black/6 dark:border-white/8 px-3 py-2 space-y-1.5">
                                <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-xs">
                                  <span className="font-semibold text-[#1A2620] dark:text-white whitespace-normal break-words leading-snug">
                                    <span>
                                      {isEn
                                        ? `Stage ${stats.stage}/4 · Lv.${stats.level}`
                                        : `ระยะ ${stats.stage}/4 · Lv.${stats.level}`}
                                    </span>
                                    <span
                                      aria-hidden="true"
                                      className="mx-1.5 text-[#5E6B63] dark:text-[#98A69D]"
                                    >
                                      ·
                                    </span>
                                    <span className="font-mono-num text-[#2F6B4F] dark:text-[#7AC49D]">
                                      {stats.xpInLevel}/{stats.xpPerLevel}
                                    </span>{' '}
                                    <span className="text-[#2F6B4F] dark:text-[#7AC49D]">XP</span>
                                  </span>
                                  <span className="text-[11px] font-mono-num text-[#5E6B63] dark:text-[#98A69D]">
                                    {isEn
                                      ? `${stats.totalXp} total pts`
                                      : `รวม ${stats.totalXp} แต้ม`}
                                  </span>
                                </div>
                                <div className="h-2 rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                                  <div
                                    className="h-full rounded-full bg-[#2F6B4F] transition-all duration-300"
                                    style={{ width: `${xpPct}%` }}
                                  />
                                </div>
                              </div>
                            </div>

                            {/* Linked Goal Section Directly Below Status Bars */}
                            <div className="rounded-2xl bg-[#FAF8F4] dark:bg-white/[0.04] border border-black/8 dark:border-white/10 p-3 space-y-2">
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex-1 min-w-0">
                                  <div className="text-[11px] font-medium text-[#5E6B63] dark:text-[#98A69D] flex items-center gap-1">
                                    <Target className="w-3 h-3 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                                    <span>{isEn ? 'Linked Goal' : 'เป้าหมายที่ดูแลอยู่'}</span>
                                  </div>
                                  <div className="text-sm font-semibold leading-snug mt-0.5 break-words">
                                    {goal.title}
                                  </div>
                                </div>
                                <span className="text-xs font-mono-num font-bold text-[#2F6B4F] dark:text-[#7AC49D] whitespace-nowrap shrink-0 mt-0.5">
                                  {stats.progressPct}%
                                </span>
                              </div>

                              <FamilyStackedProgressBar
                                goal={goal}
                                familyRoom={familyRoom}
                                isEn={isEn}
                                heightClass="h-2"
                                showLegend
                              />

                              <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] font-mono-num text-[#5E6B63] dark:text-[#98A69D]">
                                <span>
                                  {goal.currentTotal.toLocaleString(locale)}/
                                  {goal.targetTotal.toLocaleString(locale)} {goal.unit}
                                </span>
                                {goal.targetDate && (
                                  <span>
                                    {isEn ? `Due ${goal.targetDate}` : `ครบกำหนด ${goal.targetDate}`}
                                  </span>
                                )}
                              </div>

                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedFamilyGoalId(null);
                                  onNavigateGoals(goal.id);
                                }}
                                className="w-full min-h-[40px] px-4 rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
                              >
                                <Target className="w-3.5 h-3.5 shrink-0" />
                                <span>
                                  {isEn ? 'Log Goal Progress →' : 'ไปเพิ่มความคืบหน้า →'}
                                </span>
                              </button>
                            </div>
                          </>
                        )}
                      </section>
                    </div>
                  </div>
                );
              })()}
            </>
          )}
        </section>
      ) : (
        <>
          {/* Clean 4-Button Sub-Menu Bar: Large Icons + Concise 1-2 Word Labels (40+ Friendly) */}
          <nav
            aria-label={isEn ? 'Cat House Views' : 'เมนูหน้าบ้านแมว'}
            data-senior-tab-grid="2"
            className="grid grid-cols-2 sm:grid-cols-4 gap-2"
          >
            <button
              type="button"
              onClick={() => setSanctuaryTab('active')}
              className={`min-h-[48px] px-3 rounded-2xl text-[14px] sm:text-[15px] font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer ${
                sanctuaryTab === 'active'
                  ? 'bg-[var(--accent)] text-white shadow-xs'
                  : 'bg-[#FFFDF9] dark:bg-[#231B16] border border-[#E5D4C1] dark:border-[#3A2E26] text-[#5C4433] dark:text-[#D5C3B3] hover:border-[var(--accent)]'
              }`}
            >
              <Cat className="w-5 h-5 shrink-0" strokeWidth={2} />
              <span>{isEn ? 'House' : 'บ้านแมว'}</span>
            </button>

            <button
              type="button"
              onClick={() => setSanctuaryTab('overview')}
              className={`min-h-[48px] px-3 rounded-2xl text-[14px] sm:text-[15px] font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer ${
                sanctuaryTab === 'overview'
                  ? 'bg-[var(--accent)] text-white shadow-xs'
                  : 'bg-[#FFFDF9] dark:bg-[#231B16] border border-[#E5D4C1] dark:border-[#3A2E26] text-[#5C4433] dark:text-[#D5C3B3] hover:border-[var(--accent)]'
              }`}
            >
              <BarChart3 className="w-5 h-5 shrink-0" strokeWidth={2} />
              <span>{isEn ? 'Stats' : 'สถิติแมว'}</span>
            </button>

            <button
              type="button"
              onClick={() => setSanctuaryTab('hallOfFame')}
              className={`min-h-[48px] px-3 rounded-2xl text-[14px] sm:text-[15px] font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer ${
                sanctuaryTab === 'hallOfFame'
                  ? 'bg-[var(--accent)] text-white shadow-xs'
                  : 'bg-[#FFFDF9] dark:bg-[#231B16] border border-[#E5D4C1] dark:border-[#3A2E26] text-[#5C4433] dark:text-[#D5C3B3] hover:border-[var(--accent)]'
              }`}
            >
              <Trophy className="w-5 h-5 shrink-0" strokeWidth={2} />
              <span>{isEn ? 'Awards' : 'รางวัล'}</span>
            </button>

            <button
              type="button"
              onClick={() => setSanctuaryTab('catdex')}
              className={`min-h-[48px] px-3 rounded-2xl text-[14px] sm:text-[15px] font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-normal sm:whitespace-nowrap text-center leading-tight cursor-pointer ${
                sanctuaryTab === 'catdex'
                  ? 'bg-[var(--accent)] text-white shadow-xs'
                  : 'bg-[#FFFDF9] dark:bg-[#231B16] border border-[#E5D4C1] dark:border-[#3A2E26] text-[#5C4433] dark:text-[#D5C3B3] hover:border-[var(--accent)]'
              }`}
            >
              <BookOpen className="w-5 h-5 shrink-0" strokeWidth={2} />
              <span>{isEn ? 'Cat Breeds' : 'สายพันธุ์แมว'}</span>
            </button>
          </nav>

      {sanctuaryTab === 'overview' ? (
        <CatComparisonWorkspace
          cats={activeCats}
          quotaCats={cats}
          goals={goals}
          dailyLogs={dailyLogs}
          todayKey={todayKey}
          isRestDay={isTodayRestDay}
          language={language}
          isPro={isPro}
          onSelectCatForCare={handleSelectCatFromComparison}
          onOpenOnboarding={() => onOpenOnboarding()}
        />
      ) : sanctuaryTab === 'catdex' ? (
        /* Dedicated Tab 4: Compact 3-Column Catalog Grid (Sticker-Album Catdex + Unified Secret Cats + Detail Modal) */
        <section className="space-y-4">
          {(() => {
            const regularCats = cats.filter((c) => !c.isSecret);
            const familyCoats = new Set(
              (familyRoom?.sharedGoals || [])
                .filter((g) => g.currentTotal > 0)
                .map((g) => g.catCoat)
            );
            const unlockedBreedCount = ALL_CAT_COATS.filter(
              (coatId) =>
                regularCats.some((c) => c.coat === coatId && c.unlocked) ||
                familyCoats.has(coatId)
            ).length;
            const unlockedAllSecretsCount = SECRET_CATS.filter((meta) =>
              meta.isFamilyCoop
                ? unlockedFamilySecretSet.has(meta.id)
                : cats.some((c) => c.isSecret && c.secretId === meta.id && c.unlocked)
            ).length;
            const totalCatalogCount = ALL_CAT_COATS.length + SECRET_CATS.length;
            const totalUnlockedCount = unlockedBreedCount + unlockedAllSecretsCount;

            return (
              <>
                {/* Compact Header + 3-Option Filter Bar */}
                <div className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="text-base sm:text-lg font-semibold flex items-center gap-2">
                        <BookOpen className="w-5 h-5 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                        <span>
                          {isEn ? 'Catdex Catalog' : 'สมุดสายพันธุ์แมว'}
                        </span>
                      </h2>
                      <DismissibleHint
                        storageKey="cattery_hint_catdex_tap"
                        dismissLabel={isEn ? 'Dismiss hint' : 'ปิดคำแนะนำ'}
                        className="mt-0.5"
                        text={
                          isEn
                            ? 'Tap any cat for skills & unlock info'
                            : 'แตะน้องแมวเพื่อดูสกิลและเงื่อนไข'
                        }
                      />
                    </div>
                    <div className="px-2.5 py-1 rounded-xl bg-[#2F6B4F]/10 text-[#2F6B4F] dark:text-[#7AC49D] text-xs font-mono-num font-bold shrink-0">
                      {totalUnlockedCount}/{totalCatalogCount}
                    </div>
                  </div>

                  {/* Compact Filter Tabs: All / 6 Dimensions / Secret Cats */}
                  <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-[#FAF8F4] dark:bg-[#101714] border border-black/6 dark:border-white/8">
                    {(
                      [
                        {
                          id: 'all',
                          label: isEn
                            ? `All (${totalCatalogCount})`
                            : `ทั้งหมด (${totalCatalogCount})`,
                        },
                        {
                          id: 'dimensions',
                          label: isEn
                            ? `6 Dimensions (${ALL_CAT_COATS.length})`
                            : `6 มิติชีวิต (${ALL_CAT_COATS.length})`,
                        },
                        {
                          id: 'secret',
                          label: isEn
                            ? `✨ Secret (${SECRET_CATS.length})`
                            : `✨ แมวซีเคร็ต (${SECRET_CATS.length})`,
                        },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setCatdexFilter(tab.id)}
                        className={`min-h-[34px] px-2 rounded-xl text-[11px] sm:text-xs font-semibold truncate transition-colors ${
                          catdexFilter === tab.id
                            ? tab.id === 'secret'
                              ? 'bg-amber-600 text-white shadow-xs'
                              : 'bg-[#2F6B4F] text-white shadow-xs'
                            : 'text-[#5E6B63] dark:text-[#98A69D] hover:text-[#1A2620] dark:hover:text-white'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* SECTION A: 6 LIFE DIMENSIONS (18 BREEDS) — COMPACT 3-COLUMN STICKER GRID */}
                {(catdexFilter === 'all' || catdexFilter === 'dimensions') && (
                  <div className="space-y-2.5">
                    {catdexFilter === 'all' && (
                      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                        <h3 className="text-xs font-bold text-[#5E6B63] dark:text-[#98A69D] uppercase tracking-wide">
                          {isEn
                            ? `6 Life Dimensions · ${unlockedBreedCount}/${ALL_CAT_COATS.length}`
                            : `สายพันธุ์ 6 มิติชีวิต · ${unlockedBreedCount}/${ALL_CAT_COATS.length}`}
                        </h3>
                        {!isPro && (
                          <button
                            type="button"
                            onClick={() => onRequestPro?.('cats')}
                            className="text-[11px] font-semibold font-mono-num text-[#9A5E0F] dark:text-[#F2C078] hover:underline inline-flex items-center gap-1"
                          >
                            <Lock className="w-3 h-3 shrink-0" />
                            <span>
                              {isEn
                                ? `Free: ${Math.min(unlockedStarterCatCount, FREE_MAX_STARTER_CATS)}/${FREE_MAX_STARTER_CATS} cats`
                                : `ฟรี ${Math.min(unlockedStarterCatCount, FREE_MAX_STARTER_CATS)}/${FREE_MAX_STARTER_CATS} ตัว · Pro ไม่จำกัด`}
                            </span>
                          </button>
                        )}
                      </div>
                    )}

                    <div data-senior-grid-2="true" className="grid grid-cols-3 gap-2.5">
                      {DIMENSIONS.flatMap((dim) =>
                        dim.catCoats.map((coatId) => {
                          const coatMeta = getCatCoatMeta(coatId);
                          const ownedPersonal = regularCats.filter((c) => c.coat === coatId);
                          const unlockedPersonal = ownedPersonal.filter((c) => c.unlocked);
                          const familyMatches = (familyRoom?.sharedGoals || []).filter(
                            (g) => g.currentTotal > 0 && g.catCoat === coatId
                          );
                          const hasFamily = familyMatches.length > 0;
                          const isBreedUnlocked = unlockedPersonal.length > 0 || hasFamily;
                          const isStarterProLocked = !isBreedUnlocked && freeStarterCapReached;
                          const personalMaxStage = unlockedPersonal.reduce(
                            (max, c) => Math.max(max, getCatStageInfo(c.xp).stage),
                            0
                          );
                          const familyMaxStage = familyMatches.reduce((max, fg) => {
                            const care =
                              familyCoopStats.sharedCatCare?.[getFamilyGoalCatCareKey(fg.id)];
                            return Math.max(max, computeCoopGoalCatStats(fg, care).stage);
                          }, 0);
                          const highestStage = Math.max(1, personalMaxStage, familyMaxStage);
                          const personalMaxGrowthPct = unlockedPersonal.reduce(
                            (max, c) =>
                              Math.max(
                                max,
                                getEffectiveCatGoalProgressPercent(c, goals, cats) ?? 0
                              ),
                            0
                          );
                          const familyMaxGrowthPct = familyMatches.reduce((max, fg) => {
                            const care =
                              familyCoopStats.sharedCatCare?.[getFamilyGoalCatCareKey(fg.id)];
                            return Math.max(max, computeCoopGoalCatStats(fg, care).growthProgress);
                          }, 0);
                          const highestGrowthPct = Math.max(
                            personalMaxGrowthPct,
                            familyMaxGrowthPct
                          );

                          return (
                            <button
                              key={coatId}
                              type="button"
                              data-senior-catdex-card="true"
                              onClick={() => {
                                if (isStarterProLocked) {
                                  onRequestPro?.('cats');
                                  return;
                                }
                                setSelectedCatalogItem({ kind: 'coat', coatId });
                              }}
                              className={`relative aspect-square rounded-2xl p-2 border flex flex-col items-center justify-between text-center transition-all hover:-translate-y-0.5 active:scale-[0.98] ${
                                isBreedUnlocked
                                  ? 'bg-white dark:bg-[#192820] border-[#2F6B4F]/45 ring-1 ring-[#2F6B4F]/15 shadow-sm hover:border-[#2F6B4F]/75'
                                  : 'bg-[#E5E3DD]/90 dark:bg-[#0D1310] border-stone-400/50 dark:border-stone-700/70 opacity-85 hover:opacity-100 hover:border-stone-500/60'
                              }`}
                            >
                              {/* Top dimension color dot */}
                              <span
                                aria-hidden="true"
                                className="absolute top-2 left-2 w-2 h-2 rounded-full"
                                style={{
                                  backgroundColor: isBreedUnlocked ? dim.accentHex : '#78716C',
                                }}
                              />
                              {isStarterProLocked && (
                                <span
                                  data-senior-catdex-badge="true"
                                  data-senior-keep-size="true"
                                  className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-md bg-[#FFF3DB] dark:bg-[#2F2412] text-[#9A5E0F] dark:text-[#F2C078] text-[10px] font-bold inline-flex items-center gap-0.5"
                                >
                                  <Lock className="w-2.5 h-2.5 shrink-0" />
                                  <span>Pro</span>
                                </span>
                              )}
                              {hasFamily && unlockedPersonal.length === 0 && (
                                <span
                                  data-senior-catdex-badge="true"
                                  data-senior-keep-size="true"
                                  className="absolute top-1.5 right-1.5 text-[10px] px-1 py-0.2 rounded-md bg-amber-500/15 text-amber-800 dark:text-amber-300 font-bold"
                                >
                                  🏠
                                </span>
                              )}

                              {/* Cat Sticker Avatar */}
                              <div className="relative flex-1 flex items-center justify-center">
                                <CatSvg
                                  coat={coatId}
                                  stage={highestStage as 1 | 2 | 3 | 4}
                                  progressPercent={isBreedUnlocked ? highestGrowthPct : undefined}
                                  locked={!isBreedUnlocked}
                                  size={58}
                                />
                                {!isBreedUnlocked && (
                                  <span className="absolute bottom-0 right-0 w-4 h-4 rounded-full bg-[#1A2620] text-amber-300 text-[10px] font-extrabold flex items-center justify-center shadow">
                                    {isStarterProLocked ? '🔒' : '?'}
                                  </span>
                                )}
                              </div>

                              {/* Full readable breed name (hidden as Mystery Cat until unlocked) */}
                              <div className="w-full space-y-0.5">
                                <div
                                  className={`text-[12px] font-semibold leading-snug break-words ${
                                    isBreedUnlocked
                                      ? 'text-[#1A2620] dark:text-[#EDF2EE]'
                                      : 'text-stone-600 dark:text-stone-400'
                                  }`}
                                >
                                  {isBreedUnlocked
                                    ? isEn
                                      ? coatMeta.breedEn
                                      : coatMeta.breedTh
                                    : isEn
                                    ? 'Mystery Cat'
                                    : 'แมวปริศนา'}
                                </div>
                                {isBreedUnlocked && (
                                  <div
                                    data-senior-keep-size="true"
                                    className="senior-only-block text-[13px] font-medium text-[#5E6B63] dark:text-[#98A69D] leading-snug break-words"
                                  >
                                    {isEn ? coatMeta.breedTh : coatMeta.breedEn}
                                  </div>
                                )}
                                <div className="flex items-center justify-center gap-1 text-[11px] font-medium text-[#5E6B63] dark:text-[#98A69D] leading-snug">
                                  <span
                                    className="w-1.5 h-1.5 rounded-full shrink-0"
                                    style={{
                                      backgroundColor: isBreedUnlocked
                                        ? dim.accentHex
                                        : '#9CA3AF',
                                    }}
                                  />
                                  <span className="break-words">
                                    {unlockedPersonal.length > 0
                                      ? isEn
                                        ? `Unlocked · ${unlockedPersonal.length}`
                                        : `ปลดล็อกแล้ว · ${unlockedPersonal.length}`
                                      : hasFamily
                                      ? isEn
                                        ? 'Unlocked · Park'
                                        : 'ปลดล็อกแล้ว · สวน'
                                      : isEn
                                      ? dim.labelEn
                                      : dim.labelTh}
                                  </span>
                                </div>
                              </div>
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}

                {/* SECTION B: UNIFIED SECRET CATS (5 PERSONAL + 3 FAMILY) — COMPACT 3-COLUMN STICKER GRID */}
                {(catdexFilter === 'all' || catdexFilter === 'secret') && (
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                      <h3 className="text-xs font-bold text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {isEn
                            ? `All Secret Cats (Personal & Family) · ${unlockedAllSecretsCount}/${SECRET_CATS.length}`
                            : `แมวซีเคร็ตทั้งหมด (ส่วนตัว & ครอบครัว) · ${unlockedAllSecretsCount}/${SECRET_CATS.length}`}
                        </span>
                      </h3>
                      {!isPro && (
                        <button
                          type="button"
                          onClick={() => onRequestPro?.('cats')}
                          className="text-[11px] font-semibold text-[#9A5E0F] dark:text-[#F2C078] hover:underline inline-flex items-center gap-1"
                        >
                          <Lock className="w-3 h-3 shrink-0" />
                          <span>{isEn ? 'Unlock with Pro' : 'ปลดล็อกด้วย Cattery Pro'}</span>
                        </button>
                      )}
                    </div>

                    <div data-senior-grid-2="true" className="grid grid-cols-3 gap-2.5">
                      {SECRET_CATS.map((meta) => {
                        const ownedPersonalSecret = cats.find(
                          (c) => c.isSecret && c.secretId === meta.id && c.unlocked
                        );
                        const isFamilySecret = Boolean(meta.isFamilyCoop);
                        const isProGiftSecret = Boolean(meta.isProGift);
                        const isUnlocked = isFamilySecret
                          ? unlockedFamilySecretSet.has(meta.id)
                          : Boolean(ownedPersonalSecret);
                        const isSecretProLocked = !isPro && !isUnlocked;
                        const prog = getSecretCatProgress(meta.id);
                        const pct = Math.min(
                          100,
                          Math.round((prog.cur / Math.max(1, prog.max)) * 100)
                        );
                        const bonding = ownedPersonalSecret
                          ? getBondingInfo(ownedPersonalSecret.bondingXp ?? 0)
                          : null;

                        return (
                          <button
                            key={meta.id}
                            type="button"
                            data-senior-catdex-card="true"
                            onClick={() => {
                              if (isSecretProLocked) {
                                onRequestPro?.('cats');
                                return;
                              }
                              setSelectedCatalogItem({ kind: 'secret', secretId: meta.id });
                            }}
                            className={`relative aspect-square rounded-2xl p-2 border flex flex-col items-center justify-between text-center transition-all hover:-translate-y-0.5 active:scale-[0.98] ${
                              isUnlocked
                                ? isProGiftSecret
                                  ? 'bg-gradient-to-b from-[#F3FBFF] to-[#EEF7F2] dark:from-[#14252E] dark:to-[#16261E] border-sky-400/80 ring-1 ring-sky-400/25 shadow-sm'
                                  : 'bg-gradient-to-b from-[#FFFDF4] to-[#F1FAF4] dark:from-[#262014] dark:to-[#16261E] border-amber-400/80 ring-1 ring-amber-400/25 shadow-sm'
                                : 'bg-[#E5E3DD]/90 dark:bg-[#0D1310] border-stone-400/50 dark:border-stone-700/70 opacity-90 hover:opacity-100 hover:border-amber-400/60'
                            }`}
                          >
                            {/* Family tag badge for the 3 family co-op secret cats */}
                            {isFamilySecret && (
                              <span
                                data-senior-catdex-badge="true"
                                data-senior-keep-size="true"
                                className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-md bg-rose-500/15 text-rose-700 dark:text-rose-300 text-[10px] font-bold leading-none"
                              >
                                🏠 {isEn ? 'Family' : 'ครอบครัว'}
                              </span>
                            )}
                            {/* Pro Gift badge for Crystal Cat */}
                            {isProGiftSecret && isUnlocked && (
                              <span
                                data-senior-catdex-badge="true"
                                data-senior-keep-size="true"
                                className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-md bg-sky-500/15 text-sky-800 dark:text-sky-200 text-[10px] font-bold leading-none"
                              >
                                🎁 Pro
                              </span>
                            )}
                            {isSecretProLocked && (
                              <span
                                data-senior-catdex-badge="true"
                                data-senior-keep-size="true"
                                className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-md bg-[#FFF3DB] dark:bg-[#2F2412] text-[#9A5E0F] dark:text-[#F2C078] text-[10px] font-bold inline-flex items-center gap-0.5 leading-none"
                              >
                                <Lock className="w-2.5 h-2.5 shrink-0" />
                                <span>
                                  {isProGiftSecret
                                    ? isEn
                                      ? 'Pro Gift'
                                      : 'ของขวัญ Pro'
                                    : 'Pro'}
                                </span>
                              </span>
                            )}

                            {/* Cat Sticker Avatar */}
                            <div className="relative flex-1 flex items-center justify-center pt-1">
                              {(() => {
                                const secretBondXp = Math.max(
                                  ownedPersonalSecret?.bondingXp ?? 0,
                                  familyCoopStats.sharedCatCare?.[meta.id]?.bondingXp ?? 0
                                );
                                return (
                                  <CatSvg
                                    coat={meta.baseCoat}
                                    secretId={meta.id}
                                    stage={
                                      isUnlocked ? getCatStageInfo(secretBondXp).stage : 1
                                    }
                                    progressPercent={
                                      isUnlocked
                                        ? getSecretCatGrowthProgressPercent(secretBondXp)
                                        : undefined
                                    }
                                    locked={!isUnlocked}
                                    animState={isUnlocked ? 'happy' : 'idle'}
                                    size={56}
                                  />
                                );
                              })()}
                              {!isUnlocked ? (
                                <span className="absolute bottom-0 right-0 w-4 h-4 rounded-full bg-[#1A2620] text-amber-300 text-[10px] font-extrabold flex items-center justify-center shadow">
                                  {isSecretProLocked ? '🔒' : '?'}
                                </span>
                              ) : (
                                <span className="absolute bottom-0 right-0 w-4 h-4 rounded-full bg-amber-400 text-[#1A2620] text-[10px] font-bold flex items-center justify-center shadow">
                                  ✨
                                </span>
                              )}
                            </div>

                            {/* Full readable title + tiny progress bar or unlocked level */}
                            <div className="w-full space-y-1">
                              <div
                                className={`text-[12px] font-semibold leading-snug break-words ${
                                  isUnlocked
                                    ? 'text-[#1A2620] dark:text-[#EDF2EE]'
                                    : 'text-stone-700 dark:text-stone-300'
                                }`}
                              >
                                {isUnlocked || isProGiftSecret
                                  ? isEn
                                    ? meta.nameEn
                                    : meta.nameTh
                                  : isEn
                                  ? 'Mystery Cat'
                                  : 'แมวปริศนา'}
                              </div>
                              {isUnlocked && (
                                <div
                                  data-senior-keep-size="true"
                                  className="senior-only-block text-[13px] font-medium text-[#5E6B63] dark:text-[#98A69D] leading-snug break-words"
                                >
                                  {isEn ? meta.nameTh : meta.nameEn}
                                </div>
                              )}
                              {isUnlocked ? (
                                <div className="text-[10px] font-semibold text-[#2F6B4F] dark:text-[#7AC49D] font-mono-num">
                                  {bonding
                                    ? `✨ Lv.${bonding.level}`
                                    : isProGiftSecret
                                    ? isEn
                                      ? '🎁 Pro Gift'
                                      : '🎁 ของขวัญ Pro'
                                    : isEn
                                    ? '✨ Unlocked'
                                    : '✨ ปลดล็อกแล้ว'}
                                </div>
                              ) : isProGiftSecret ? (
                                <div className="text-[10px] font-semibold text-[#9A5E0F] dark:text-[#F2C078] truncate">
                                  🔒 {isEn ? 'Gift for Pro' : 'ของขวัญสำหรับ Pro'}
                                </div>
                              ) : (
                                <div className="w-full flex items-center gap-1">
                                  <div className="flex-1 h-1.5 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                                    <div
                                      className="h-full rounded-full transition-all duration-500"
                                      style={{
                                        width: `${pct}%`,
                                        backgroundColor: meta.accentHex,
                                      }}
                                    />
                                  </div>
                                  <span className="text-[10px] font-mono-num text-[#5E6B63] dark:text-[#98A69D] shrink-0">
                                    {prog.cur}/{prog.max}
                                  </span>
                                </div>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* CAT DETAIL POPUP MODAL (Rich inspection for both 18 Breeds & 8 Secret Cats) */}
                {selectedCatalogItem && (() => {
                  if (selectedCatalogItem.kind === 'coat') {
                    const coatMeta = getCatCoatMeta(selectedCatalogItem.coatId);
                    const dim = DIMENSION_MAP[coatMeta.dimension];
                    const ownedPersonal = regularCats.filter((c) => c.coat === coatMeta.id);
                    const unlockedPersonal = ownedPersonal.filter((c) => c.unlocked);
                    const familyMatches = (familyRoom?.sharedGoals || []).filter(
                      (g) => g.currentTotal > 0 && g.catCoat === coatMeta.id
                    );
                    const isUnlocked = unlockedPersonal.length > 0 || familyMatches.length > 0;
                    const personalMaxStage = unlockedPersonal.reduce(
                      (max, c) => Math.max(max, getCatStageInfo(c.xp).stage),
                      0
                    );
                    const familyMaxStage = familyMatches.reduce((max, fg) => {
                      const care = familyCoopStats.sharedCatCare?.[getFamilyGoalCatCareKey(fg.id)];
                      return Math.max(max, computeCoopGoalCatStats(fg, care).stage);
                    }, 0);
                    const highestStage = Math.max(1, personalMaxStage, familyMaxStage);
                    const personalMaxGrowthPct = unlockedPersonal.reduce(
                      (max, c) =>
                        Math.max(max, getEffectiveCatGoalProgressPercent(c, goals, cats) ?? 0),
                      0
                    );
                    const familyMaxGrowthPct = familyMatches.reduce((max, fg) => {
                      const care = familyCoopStats.sharedCatCare?.[getFamilyGoalCatCareKey(fg.id)];
                      return Math.max(max, computeCoopGoalCatStats(fg, care).growthProgress);
                    }, 0);
                    const highestGrowthPct = Math.max(personalMaxGrowthPct, familyMaxGrowthPct);

                    return (
                      <div
                        role="dialog"
                        aria-modal="true"
                        onClick={() => setSelectedCatalogItem(null)}
                        className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
                      >
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="w-full max-w-sm max-h-[88dvh] overflow-y-auto overscroll-contain rounded-3xl bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/15 shadow-2xl p-5 pb-safe space-y-4"
                        >
                          <div data-no-elderly-wrap="true" className="flex items-center justify-between gap-2">
                            <span
                              className="goal-accent-chip inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-[11px] font-bold"
                              style={buildGoalColorVars(dim.accentHex) as React.CSSProperties}
                            >
                              <span>{isEn ? dim.labelEn : `มิติ${dim.labelTh}`}</span>
                            </span>
                            <button
                              type="button"
                              onClick={() => setSelectedCatalogItem(null)}
                              aria-label={isEn ? 'Close' : 'ปิด'}
                              className="p-1.5 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 text-[#5E6B63]"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>

                          {/* Large Cat Portrait */}
                          <div className="flex flex-col items-center text-center gap-2">
                            <div
                              className={`relative w-36 h-36 rounded-full flex items-center justify-center overflow-hidden border-2 ${
                                isUnlocked
                                  ? 'bg-gradient-to-br from-[#FFFBF0] to-[#ECF7F1] dark:from-[#231D14] dark:to-[#15251D] border-[#2F6B4F]/45 shadow-inner'
                                  : 'bg-[#222B26] dark:bg-[#0D1310] border-black/15 dark:border-white/15'
                              }`}
                            >
                              <div className="scale-110 flex items-center justify-center">
                                <CatSvg
                                  coat={coatMeta.id}
                                  stage={highestStage as 1 | 2 | 3 | 4}
                                  progressPercent={isUnlocked ? highestGrowthPct : undefined}
                                  locked={!isUnlocked}
                                  animState={isUnlocked ? 'happy' : 'idle'}
                                  size={136}
                                />
                              </div>
                              {!isUnlocked && (
                                <span className="absolute bottom-1.5 right-1.5 w-7 h-7 rounded-full bg-[#1A2620] text-amber-300 border border-white/25 text-sm font-extrabold flex items-center justify-center shadow">
                                  ?
                                </span>
                              )}
                            </div>

                            <div>
                              <h3 className="text-lg font-bold text-[#1A2620] dark:text-white">
                                {isUnlocked
                                  ? isEn
                                    ? coatMeta.breedEn
                                    : coatMeta.breedTh
                                  : isEn
                                  ? 'Mystery Cat'
                                  : 'แมวปริศนา'}
                              </h3>
                              <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] mt-0.5">
                                {isUnlocked
                                  ? isEn
                                    ? `${coatMeta.breedTh} · Unlocked`
                                    : `${coatMeta.breedEn} · ปลดล็อกแล้ว`
                                  : isEn
                                  ? `${dim.labelEn} Dimension Companion · Locked`
                                  : `น้องแมวประจำมิติ${dim.labelTh} · ยังไม่เปิดเผยสายพันธุ์`}
                              </p>
                            </div>
                          </div>

                          {isUnlocked ? (
                            <>
                              {/* Story / Personality & Coat Appearance */}
                              <div className="rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 p-3 space-y-1.5">
                                <div className="text-[11px] font-bold text-[#5E6B63] dark:text-[#98A69D]">
                                  📖 {isEn ? 'Breed Story & Personality' : 'เรื่องราวและนิสัยของสายพันธุ์'}
                                </div>
                                <p className="text-xs text-[#1A2620] dark:text-[#EDF2EE] leading-relaxed">
                                  <span className="font-semibold text-[#2F6B4F] dark:text-[#7AC49D]">
                                    {isEn ? 'Coat & Traits: ' : 'ลักษณะและสีขน: '}
                                  </span>
                                  {isEn ? coatMeta.appearanceEn : coatMeta.appearanceTh}
                                </p>
                                <p className="text-xs text-[#4B5A52] dark:text-[#C5D1CA] leading-relaxed">
                                  {isEn ? coatMeta.taglineEn : coatMeta.taglineTh}
                                </p>
                              </div>

                              {/* Passive Trait / Dimension Bond */}
                              <div className="rounded-2xl bg-[#2F6B4F]/8 dark:bg-[#2F6B4F]/15 border border-[#2F6B4F]/25 p-3 space-y-1">
                                <div className="text-[11px] font-bold text-[#2F6B4F] dark:text-[#7AC49D]">
                                  ✨ {isEn ? 'Companion Specialty' : 'ความสามารถประจำสายพันธุ์'}
                                </div>
                                <p className="text-xs text-[#1A2620] dark:text-[#EDF2EE] leading-relaxed">
                                  {isEn
                                    ? `Grows stronger from every ${dim.labelEn} goal log and evolves through 4 stages up to Hall of Fame.`
                                    : `เติบโตและเก็บเลเวลจากทุกความคืบหน้าในมิติ${dim.labelTh} พร้อมพัฒนาครบ 4 ช่วงวัยสู่หอเกียรติยศ`}
                                </p>
                              </div>
                            </>
                          ) : (
                            <div className="rounded-2xl bg-stone-100 dark:bg-stone-900/60 border border-stone-300/60 dark:border-stone-700/70 p-3.5 text-center space-y-1">
                              <div className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                                🔒 {isEn ? 'Breed Identity Hidden' : 'ยังไม่เปิดเผยสายพันธุ์'}
                              </div>
                              <p className="text-[11px] text-stone-600 dark:text-stone-400 leading-relaxed">
                                {isEn
                                  ? 'Unlock this companion to reveal its true breed name, personality story, and special traits.'
                                  : 'ปลดล็อกน้องแมวตัวนี้เพื่อเปิดเผยชื่อสายพันธุ์ ลวดลายที่แท้จริง และเรื่องราวของน้องนะคะ ✨'}
                              </p>
                            </div>
                          )}

                          {/* Unlock Condition & Progress */}
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-[#5E6B63] dark:text-[#98A69D]">
                                {isEn ? 'Unlock Status' : 'สถานะการปลดล็อก'}
                              </span>
                              <span className="font-semibold text-[#1A2620] dark:text-white">
                                {isUnlocked
                                  ? isEn
                                    ? `Unlocked (${unlockedPersonal.length + familyMatches.length})`
                                    : `ปลดล็อกแล้ว (${unlockedPersonal.length + familyMatches.length} ตัว)`
                                  : isEn
                                  ? 'Locked'
                                  : 'ยังไม่ปลดล็อก'}
                              </span>
                            </div>
                            <div className="h-2 rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                              <div
                                className="h-full rounded-full transition-all duration-500"
                                style={{
                                  width: isUnlocked ? '100%' : ownedPersonal.length > 0 ? '40%' : '0%',
                                  backgroundColor: dim.accentHex,
                                }}
                              />
                            </div>
                            {!isUnlocked && (
                              <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                                {isEn
                                  ? `Create a ${dim.labelEn} goal (or roll this coat) and log your first progress to welcome this breed.`
                                  : `สร้างเป้าหมายในมิติ${dim.labelTh} (หรือสุ่มเลือกลายนี้) แล้วบันทึกความคืบหน้าครั้งแรกเพื่อรับน้องเข้าบ้าน`}
                              </p>
                            )}
                          </div>

                          {/* Action Buttons */}
                          <div className="flex flex-col gap-2 pt-1">
                            {unlockedPersonal.length > 0 && (
                              <button
                                type="button"
                                onClick={() => {
                                  const targetId = unlockedPersonal[0].id;
                                  setSelectedCatalogItem(null);
                                  handleSelectCatFromComparison(targetId);
                                }}
                                className="w-full min-h-[42px] rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs font-semibold transition-colors"
                              >
                                ✨ {isEn ? 'Call to Home / Care Now' : 'เรียกเข้าบ้าน / ไปดูแลน้อง'}
                              </button>
                            )}
                            {familyMatches.length > 0 && (
                              <button
                                type="button"
                                onClick={() => {
                                  const goalId = familyMatches[0].id;
                                  setSelectedCatalogItem(null);
                                  setSanctuaryScope('family');
                                  setSelectedFamilyGoalId(goalId);
                                }}
                                className="w-full min-h-[42px] rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition-colors"
                              >
                                🌳 {isEn ? 'Walk in Family Cat Park' : 'พาไปเดินเล่นในสวนแมวส่วนกลาง'}
                              </button>
                            )}
                            {!isUnlocked && ownedPersonal.length > 0 && (
                              <button
                                type="button"
                                onClick={() => {
                                  const goalId = ownedPersonal[0]?.goalId;
                                  setSelectedCatalogItem(null);
                                  onNavigateGoals(goalId);
                                }}
                                className="w-full min-h-[42px] rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs font-semibold"
                              >
                                🎯 {isEn ? 'Log Goal to Unlock' : 'ทำเป้าหมายเพื่อปลดล็อกน้อง'}
                              </button>
                            )}
                            {!isUnlocked && ownedPersonal.length === 0 && (() => {
                              const atFreeGoalCap =
                                !isPro &&
                                countPersonalGoalsForQuota(goals, cats) >= FREE_MAX_GOALS;
                              return (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedCatalogItem(null);
                                    onOpenOnboarding(dim.id);
                                  }}
                                  className={`w-full min-h-[42px] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
                                    atFreeGoalCap
                                      ? 'bg-amber-600 hover:bg-amber-700 text-white'
                                      : 'bg-[#2F6B4F] hover:bg-[#25573F] text-white'
                                  }`}
                                >
                                  {atFreeGoalCap && <Lock className="w-3.5 h-3.5 shrink-0" />}
                                  <span>
                                    {atFreeGoalCap
                                      ? isEn
                                        ? `Create ${dim.labelEn} Goal (${FREE_MAX_GOALS}/${FREE_MAX_GOALS} · Pro)`
                                        : `ตั้งเป้าหมายมิติ${dim.labelTh} (${FREE_MAX_GOALS}/${FREE_MAX_GOALS} · Pro)`
                                      : isEn
                                      ? `+ Create ${dim.labelEn} Goal`
                                      : `+ ตั้งเป้าหมายมิติ${dim.labelTh}`}
                                  </span>
                                </button>
                              );
                            })()}
                          </div>
                        </div>
                      </div>
                    );
                  }

                  // Secret Cat Detail Modal (Both Personal & Family Secret Cats)
                  const meta = SECRET_CAT_MAP[selectedCatalogItem.secretId];
                  const isFamilySecret = Boolean(meta.isFamilyCoop);
                  const isProGiftSecret = Boolean(meta.isProGift);
                  const ownedPersonalSecret = cats.find(
                    (c) => c.isSecret && c.secretId === meta.id && c.unlocked
                  );
                  const isUnlocked = isFamilySecret
                    ? unlockedFamilySecretSet.has(meta.id)
                    : Boolean(ownedPersonalSecret);
                  const prog = getSecretCatProgress(meta.id);
                  const pct = Math.min(
                    100,
                    Math.round((prog.cur / Math.max(1, prog.max)) * 100)
                  );
                  const familyCare = familyCoopStats.sharedCatCare?.[meta.id];

                  return (
                    <div
                      role="dialog"
                      aria-modal="true"
                      onClick={() => setSelectedCatalogItem(null)}
                      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
                    >
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="my-auto w-full max-w-sm max-h-[88dvh] overflow-y-auto overscroll-contain pb-safe rounded-3xl bg-white dark:bg-[#17211C] border border-amber-400/45 shadow-2xl p-5 space-y-4"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-amber-500/15 text-amber-800 dark:text-amber-300 text-[11px] font-bold">
                              ✨ {isEn ? 'Secret Cat' : 'แมวซีเคร็ต'}
                            </span>
                            {!isPro && !isUnlocked && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#FFF6E6] dark:bg-[#2B2314] border border-[#D99B38]/45 text-[#9A6012] dark:text-[#F0B45A] text-[11px] font-bold">
                                <Lock className="w-2.5 h-2.5 shrink-0" />
                                <span>Pro</span>
                              </span>
                            )}
                            {isProGiftSecret && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-sky-500/15 text-sky-800 dark:text-sky-200 text-[11px] font-bold">
                                🎁 {isEn ? 'Cattery Pro Gift' : 'ของขวัญสำหรับ Pro'}
                              </span>
                            )}
                            {isFamilySecret && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-rose-500/15 text-rose-700 dark:text-rose-300 text-[11px] font-bold">
                                🏠 {isEn ? 'Family' : 'ครอบครัว'}
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => setSelectedCatalogItem(null)}
                            aria-label={isEn ? 'Close' : 'ปิด'}
                            className="p-1.5 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 text-[#5E6B63]"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>

                        {/* Large Secret Cat Portrait */}
                        <div className="flex flex-col items-center text-center gap-2">
                          <div
                            className={`relative w-36 h-36 rounded-full flex items-center justify-center overflow-hidden border-2 ${
                              isUnlocked
                                ? 'bg-gradient-to-br from-[#FFF9E8] to-[#ECF7F1] dark:from-[#262013] dark:to-[#16251D] border-amber-400/80 shadow-inner'
                                : 'bg-[#222B26] dark:bg-[#0D1310] border-black/15 dark:border-white/15'
                            }`}
                          >
                            <div className="scale-110 flex items-center justify-center">
                              {(() => {
                                const secretBondXp = Math.max(
                                  ownedPersonalSecret?.bondingXp ?? 0,
                                  familyCare?.bondingXp ?? 0
                                );
                                return (
                                  <CatSvg
                                    coat={meta.baseCoat}
                                    secretId={meta.id}
                                    stage={
                                      isUnlocked ? getCatStageInfo(secretBondXp).stage : 1
                                    }
                                    progressPercent={
                                      isUnlocked
                                        ? getSecretCatGrowthProgressPercent(secretBondXp)
                                        : undefined
                                    }
                                    locked={!isUnlocked}
                                    animState={isUnlocked ? 'happy' : 'idle'}
                                    size={136}
                                  />
                                );
                              })()}
                            </div>
                            {!isUnlocked ? (
                              <span className="absolute bottom-1.5 right-1.5 w-7 h-7 rounded-full bg-[#1A2620] text-amber-300 border border-white/25 text-sm font-extrabold flex items-center justify-center shadow">
                                ?
                              </span>
                            ) : (
                              <span className="absolute bottom-1.5 right-1.5 w-7 h-7 rounded-full bg-amber-400 text-[#1A2620] text-xs font-bold flex items-center justify-center shadow">
                                ✨
                              </span>
                            )}
                          </div>

                          <div>
                            <h3 className="text-lg font-bold text-[#1A2620] dark:text-white">
                              {isUnlocked
                                ? isEn
                                  ? meta.nameEn
                                  : meta.nameTh
                                : isEn
                                ? 'Mystery Secret Cat'
                                : 'น้องแมวปริศนา'}
                            </h3>
                            <p className="text-xs text-amber-700 dark:text-amber-300 font-medium mt-0.5">
                              {isUnlocked
                                ? isEn
                                  ? meta.breedEn
                                  : meta.breedTh
                                : isFamilySecret
                                ? isEn
                                  ? 'Family Co-op Guardian'
                                  : 'สายพันธุ์พิเศษประจำครอบครัว'
                                : isEn
                                ? 'Hidden Guardian Breed'
                                : 'สายพันธุ์ลับเฉพาะตัว'}
                            </p>
                          </div>
                        </div>

                        {isUnlocked ? (
                          <>
                            {/* Passive Skill */}
                            <div className="rounded-2xl bg-amber-500/10 border border-amber-400/35 p-3 space-y-1">
                              <div className="text-[11px] font-bold text-amber-800 dark:text-amber-300">
                                ⚡ {isEn ? 'Passive Skill' : 'สกิลติดตัว'}
                              </div>
                              <p className="text-xs text-[#1A2620] dark:text-[#EDF2EE] leading-relaxed">
                                {isEn ? meta.buffEn : meta.buffTh}
                              </p>
                            </div>

                            {/* Breed Story / Personality */}
                            <div className="rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 p-3 space-y-1">
                              <div className="text-[11px] font-bold text-[#5E6B63] dark:text-[#98A69D]">
                                📖 {isEn ? 'Story & Personality' : 'เรื่องราวและนิสัยของสายพันธุ์'}
                              </div>
                              <p className="text-xs text-[#1A2620] dark:text-[#EDF2EE] leading-relaxed">
                                {isEn ? meta.titleEn : meta.titleTh}
                              </p>
                            </div>
                          </>
                        ) : (
                          <div className="rounded-2xl bg-stone-100 dark:bg-stone-900/60 border border-stone-300/60 dark:border-stone-700/70 p-3.5 text-center space-y-1">
                            <div className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                              🔒 {isEn ? 'Secret Skill & Breed Hidden' : 'ความสามารถและสายพันธุ์ยังเป็นความลับ'}
                            </div>
                            <p className="text-[11px] text-stone-600 dark:text-stone-400 leading-relaxed">
                              {isEn
                                ? 'Complete the milestone below to welcome this secret cat and reveal its passive skill.'
                                : 'ทำเงื่อนไขด้านล่างให้สำเร็จเพื่อปลดล็อกน้องแมวปริศนาและเปิดเผยสกิลพิเศษ ✨'}
                            </p>
                          </div>
                        )}

                        {/* Unlock Condition + Live Progress Bar */}
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-[#5E6B63] dark:text-[#98A69D]">
                              {isEn ? 'Unlock Progress' : 'เงื่อนไขการปลดล็อก'}
                            </span>
                            <span className="font-mono-num font-bold text-[#1A2620] dark:text-white">
                              {isUnlocked
                                ? isEn
                                  ? 'Unlocked ✨'
                                  : 'ปลดล็อกแล้ว ✨'
                                : 'customLabel' in prog && prog.customLabel
                                ? `${prog.customLabel} (${pct}%)`
                                : `${prog.cur} / ${prog.max} ${prog.unit} (${pct}%)`}
                            </span>
                          </div>
                          <div className="h-2.5 rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all duration-500"
                              style={{
                                width: `${isUnlocked ? 100 : pct}%`,
                                backgroundColor: meta.accentHex,
                              }}
                            />
                          </div>
                          <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] leading-relaxed">
                            {isEn ? meta.hintEn : meta.hintTh}
                          </p>
                        </div>

                        {/* Action Buttons */}
                        <div className="space-y-2 pt-1">
                          {isUnlocked ? (
                            isFamilySecret ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedCatalogItem(null);
                                    setSanctuaryScope('family');
                                    setSelectedFamilySecretId(meta.id);
                                  }}
                                  className="w-full min-h-[42px] rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs font-semibold transition-colors"
                                >
                                  🌳{' '}
                                  {isEn
                                    ? 'Walk & Play in Family Park'
                                    : 'พาไปเดินเล่นในสวนแมวส่วนกลาง'}
                                </button>
                                {onCareFamilyCat && (
                                  <CatCareActionBar
                                    catName={isEn ? meta.nameEn : meta.nameTh}
                                    availableFood={sharedTreats}
                                    isSharedTreats
                                    toyType="wand"
                                    language={language}
                                    onFeedPortion={(portion) =>
                                      void onCareFamilyCat(meta.id, 'treat', portion)
                                    }
                                    onPet={() => void onCareFamilyCat(meta.id, 'pet')}
                                    onPlay={() => void onCareFamilyCat(meta.id, 'play')}
                                  />
                                )}
                              </>
                            ) : ownedPersonalSecret ? (
                              <button
                                type="button"
                                onClick={() => {
                                  const targetId = ownedPersonalSecret.id;
                                  setSelectedCatalogItem(null);
                                  handleSelectCatFromComparison(targetId);
                                }}
                                className="w-full min-h-[42px] rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs font-semibold transition-colors"
                              >
                                ✨{' '}
                                {isEn
                                  ? 'Call to Home & Care Now'
                                  : 'เรียกเข้าบ้าน / ไปดูแลน้อง'}
                              </button>
                            ) : isProGiftSecret ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedCatalogItem(null);
                                  setSanctuaryScope('personal');
                                  setSanctuaryTab('active');
                                  const crystalInHouse = cats.find((c) => c.secretId === meta.id);
                                  if (crystalInHouse) {
                                    handleSelectCatFromComparison(crystalInHouse.id);
                                  }
                                }}
                                className="w-full min-h-[42px] rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs font-semibold transition-colors"
                              >
                                ✨{' '}
                                {isEn
                                  ? 'Visit Crystal Cat in Living Room'
                                  : 'ไปหาน้องคริสตัลในห้องแมว'}
                              </button>
                            ) : null
                          ) : isFamilySecret ? (
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedCatalogItem(null);
                                setSanctuaryScope('family');
                              }}
                              className="w-full min-h-[42px] rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition-colors"
                            >
                              🏠{' '}
                              {isEn
                                ? 'Go to Family Cat Park'
                                : 'ไปที่สวนแมวส่วนกลางของครอบครัว'}
                            </button>
                          ) : !isPro ? (
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedCatalogItem(null);
                                onRequestPro?.('cats');
                              }}
                              className="w-full min-h-[42px] rounded-xl bg-[#FFF6E6] dark:bg-[#2B2314] border border-[#D99B38]/50 text-[#9A6012] dark:text-[#F0B45A] hover:bg-[#FCEFD2] dark:hover:bg-[#352B19] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
                            >
                              <Lock className="w-3.5 h-3.5 shrink-0" />
                              <span>
                                {isEn
                                  ? 'Unlock Secret Cat with Cattery Pro'
                                  : 'ปลดล็อกแมวลับด้วย Cattery Pro'}
                              </span>
                            </button>
                          ) : (
                            <div className="rounded-xl bg-black/[0.04] dark:bg-white/[0.04] px-3 py-2.5 text-[11px] text-[#5E6B63] dark:text-[#98A69D] text-center">
                              {isEn
                                ? 'Unlocks automatically as soon as the condition is completed!'
                                : 'ปลดล็อกและเรียกเข้าบ้านให้อัตโนมัติทันทีที่ทำเงื่อนไขสำเร็จ!'}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </>
            );
          })()}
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
                    {isEn ? 'Cat Hall of Fame' : 'หอเกียรติยศแมว'}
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
                const dim = DIMENSION_MAP[getCanonicalCatDimension(cat)];
                const hofProfile = resolveCatDisplayProfile({
                  cat,
                  goals,
                  allCats: cats,
                  isEn,
                });
                const linkedGoal = goals.find((g) => g.id === cat.goalId);
                return (
                  <article
                    key={cat.id}
                    className="rounded-3xl bg-white dark:bg-[#17211C] border-2 border-amber-400/45 p-4 flex flex-col justify-between gap-3 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <span
                          className="goal-accent-text text-[11px] font-semibold"
                          style={
                            buildGoalColorVars(
                              hofProfile.isSecret ? '#B47A16' : dim.accentHex
                            ) as React.CSSProperties
                          }
                        >
                          {hofProfile.isSecret
                            ? hofProfile.specialBadgeLabel
                            : isEn
                            ? dim.labelEn
                            : dim.labelTh}
                        </span>
                        <h3 className="text-base font-semibold leading-snug break-words">{cat.name}</h3>
                        <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] break-words">
                          {hofProfile.breedLabel} ·{' '}
                          {hofProfile.isSecret
                            ? hofProfile.levelLabel
                            : `${hofProfile.levelLabel} · ${hofProfile.stageLabel}`}
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100 dark:bg-amber-900/45 text-amber-800 dark:text-amber-300 text-[11px] font-mono-num font-bold whitespace-nowrap shrink-0">
                        <Trophy className="w-3 h-3 shrink-0" />
                        <span>{cat.hallOfFameFinalPct ?? 100}%</span>
                      </span>
                    </div>

                    <div className="rounded-2xl bujo-dots bg-gradient-to-b from-[#FFFDF5] to-[#FAF1D6] dark:from-[#1B1912] dark:to-[#131814] border border-amber-400/25 pt-5 pb-4 flex items-center justify-center overflow-visible">
                      <UnifiedCatAvatar
                        profile={hofProfile}
                        animState="happy"
                        size={112}
                        language={language}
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
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold leading-snug break-words">{cat.name}</div>
                        <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] leading-snug break-words">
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
      {/* Visual-First Hero: Stacked pink/orange alert banners removed; Living Room starts immediately at top */}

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
                    onResetCatPositions('bedroom');
                    onResetCatPositions('garden');
                    onResetCatPositions('study');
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
            {catterySections
              .filter((sec) => sec.id !== 'secretBuffs')
              .map((sec, idx, visibleList) => {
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
                          disabled={idx === visibleList.length - 1}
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
          const unlockedRoomCats = activeCats.filter(
            (c) => Boolean(c.unlocked) && !(c as { isLocked?: boolean }).isLocked
          );
          const presentCatsCount = unlockedRoomCats.filter((c) => !c.isRunaway).length;
          return (
            <div
              key="roomScene"
              ref={livingRoomRef}
              data-tour="cat-living-room"
              className="scroll-mt-20 space-y-2.5"
            >
              {isTodayRestDay && (
                <div
                  role="status"
                  className="rounded-2xl bg-[#EEF6F1] dark:bg-[#182720] border border-[#2F6B4F]/28 dark:border-[#7AC49D]/30 px-3.5 py-2.5 flex items-center gap-2.5 text-xs sm:text-[13px] text-[#1E3B2B] dark:text-[#D9EFE2] shadow-2xs"
                >
                  <span
                    aria-hidden="true"
                    className="w-7 h-7 rounded-xl bg-white/85 dark:bg-white/10 border border-[#2F6B4F]/20 flex items-center justify-center text-sm shrink-0"
                  >
                    🌿
                  </span>
                  <div className="min-w-0 leading-snug">
                    <span className="font-semibold">
                      {isEn
                        ? 'Rest Mode active: Your cats are napping peacefully beside you — Self-Care Days & cat fullness are safely cared for 🌿'
                        : 'โหมดพักใจทำงานอยู่: วันนี้น้องแมวนอนพักเป็นเพื่อนคุณ ระบบช่วยรักษาวันดูแลตัวเองต่อเนื่องและความอิ่มให้น้องเรียบร้อยแล้ว 🌿'}
                    </span>
                  </div>
                </div>
              )}

              {/* Compact 3-Line Fish & Cat Care Rules Toggle */}
              <div className="space-y-2">
                <div data-no-elderly-wrap="true" className="flex items-center gap-2 px-1">
                  <button
                    type="button"
                    data-minimal-icon-only="true"
                    aria-label={isEn ? 'Cat House Rules' : 'กติกาบ้านแมว'}
                    title={isEn ? 'Cat House Rules' : 'กติกาบ้านแมว'}
                    onClick={() => setShowCatRules((prev) => !prev)}
                    aria-expanded={showCatRules}
                    className={`min-h-[34px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                      showCatRules
                        ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
                        : 'bg-white dark:bg-[#17211C] border-black/10 dark:border-white/12 text-[#324039] dark:text-[#D1DDD6] hover:border-[var(--accent)] hover:text-[var(--accent)]'
                    }`}
                  >
                    <HelpCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{isEn ? 'Rules' : 'กติกา'}</span>
                  </button>
                  {onOpenRewardHistory && (
                    <button
                      type="button"
                      data-minimal-icon-only="true"
                      aria-label={isEn ? 'Coin & Treat History' : 'ประวัติเหรียญและขนมแมว'}
                      title={isEn ? 'Coin & Treat History' : 'ประวัติเหรียญและขนมแมว'}
                      onClick={() => onOpenRewardHistory('all')}
                      className="min-h-[34px] px-3 rounded-xl bg-[#F4F8F5] dark:bg-[#1A2B22] border border-[#CFE2D6] dark:border-[#2C4637] text-[#23593E] dark:text-[#86CEA6] hover:bg-[#E7F3EC] dark:hover:bg-[#21362A] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
                    >
                      <History className="w-3.5 h-3.5 shrink-0" />
                      <span>{isEn ? 'History' : 'ประวัติ'}</span>
                    </button>
                  )}
                </div>
                {showCatRules && (
                  <CatHouseRulesPanel
                    language={language}
                    onClose={() => setShowCatRules(false)}
                  />
                )}
              </div>

              <CatLivingRoom
                cats={unlockedRoomCats}
                goals={goals}
                unlockedCatCount={cats.filter((c) => c.unlocked).length}
                isPro={isPro}
                onRequestPro={onRequestPro}
                selectedCatId={activeCat?.id || ''}
                onSelectCat={handleLivingRoomSelect}
                onMoveCatPosition={onMoveCatPosition}
                onResetCatPositions={onResetCatPositions}
                onZonesChange={setCatZoneMap}
                focusSceneRequest={focusSceneRequest}
                pettedCatId={pettedRoomCatId}
                eatingCatId={eatingRoomCatId}
                heartBurst={feedHeartBurst}
                isRestDay={isTodayRestDay}
                todayKey={todayKey}
                dailyLogs={dailyLogs}
                speechBubble={speechBubble}
                placedItems={placedRoomItems}
                sparkleItemId={sparkleItemId}
                shopCoins={availableMilestoneCoins}
                showShopBadge={showShopAffordableBadge}
                onOpenShop={() => {
                  markShopViewedInSession();
                  setShowShopModal(true);
                  setSelectedShopItemId((prev) => prev || CAT_ROOM_SHOP_ITEMS[0]?.id || null);
                }}
                language={language}
                visualMoodIcons
                celebrateAllTick={sanctuaryCelebrateTick}
              />

              {/* Single Primary Action Row Directly Below Scene (Quota merged into button) */}
              <button
                type="button"
                data-senior-full-btn="true"
                onClick={handleCareAllCats}
                disabled={presentCatsCount === 0}
                className="w-full min-h-[44px] px-4 rounded-2xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-45 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shadow-xs transition-colors cursor-pointer"
              >
                <span aria-hidden="true">🤍</span>
                <span>{isEn ? 'Pet / Feed All Cats' : 'ลูบหัว / ป้อนขนมทั้งหมด'}</span>
                <span className="px-2 py-0.5 rounded-lg bg-white/20 text-xs font-mono-num font-bold">
                  {presentCatsCount}/{presentCatsCount}
                </span>
              </button>

              {!isPro && (
                <button
                  type="button"
                  onClick={() => {
                    markShopViewedInSession();
                    setShowShopModal(true);
                    setSelectedShopItemId((prev) => prev || CAT_ROOM_SHOP_ITEMS[0]?.id || null);
                  }}
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-[#FFF9EC] dark:bg-[#2B2314]/85 border border-[#D99B38]/45 hover:border-[#B5721A] text-left flex items-center justify-between gap-2.5 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-8 h-8 rounded-xl bg-[#D99B38]/20 text-[#9A6012] dark:text-[#F0B45A] flex items-center justify-center shrink-0">
                      <Coins className="w-4 h-4" />
                    </span>
                    <span className="text-xs font-semibold text-[#1A2620] dark:text-[#F4ECE4] leading-snug break-words">
                      {isEn
                        ? `You've earned ${availableMilestoneCoins.toLocaleString('en-US')} coins — upgrade to Pro to start decorating your Cat House`
                        : `คุณมีเหรียญสะสมแล้ว ${availableMilestoneCoins.toLocaleString('th-TH')} เหรียญ — อัปเกรด Pro เพื่อเริ่มแต่งบ้านแมว`}
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-600 text-white text-[10px] font-bold whitespace-nowrap shrink-0">
                    <Crown className="w-3 h-3" />
                    <span>PRO</span>
                  </span>
                </button>
              )}
            </div>
          );
        }

        if (sec.id === 'secretBuffs') {
          return null;
        }

        if (sec.id !== 'catDetailCard') return null;

        return (
          <React.Fragment key="catDetailCard">
      {activeCats.length === 0 ? (
        (() => {
          const atFreeGoalCap =
            !isPro && countPersonalGoalsForQuota(goals, cats) >= FREE_MAX_GOALS;
          return (
            <div className="bg-[#FFFDF9] dark:bg-[#231B16] border border-dashed border-[#DFCBB8] dark:border-[#3A2E26] rounded-3xl p-10 text-center space-y-3">
              <Sparkles className="w-8 h-8 text-[var(--accent)] mx-auto" />
              <h3 className="text-base font-semibold text-[#4A3525] dark:text-[#F4ECE4]">
                {isEn ? 'No cats in your sanctuary yet' : 'ยังไม่มีน้องแมวในบ้าน'}
              </h3>
              <p className="text-sm text-[#7A5E48] dark:text-[#C8B7A6]">
                {atFreeGoalCap
                  ? isEn
                    ? `Free plan includes up to ${FREE_MAX_GOALS} lifetime goals (including Hall of Fame). Upgrade to Cattery Pro for unlimited goals & cats.`
                    : `แพ็กเกจฟรีตั้งเป้าหมายได้สูงสุด ${FREE_MAX_GOALS} ข้อ (นับรวมหอเกียรติยศ) อัปเกรดเป็น Cattery Pro เพื่อรับน้องแมวได้ไม่จำกัด`
                  : isEn
                  ? 'Create your first goal to adopt a companion kitten.'
                  : 'ตั้งเป้าหมายแรกของคุณเพื่อรับลูกแมวประจำเป้าหมายมาดูแลได้เลย'}
              </p>
              <button
                type="button"
                onClick={() => onOpenOnboarding()}
                className={`min-h-[44px] px-5 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
                  atFreeGoalCap
                    ? 'bg-amber-500/15 hover:bg-amber-500/25 text-amber-800 dark:text-amber-300 border border-amber-500/35'
                    : 'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white'
                }`}
              >
                {atFreeGoalCap && <Lock className="w-4 h-4 shrink-0" />}
                <span>
                  {atFreeGoalCap
                    ? isEn
                      ? `Adopt New Cat (${FREE_MAX_GOALS}/${FREE_MAX_GOALS} · Pro)`
                      : `รับน้องแมวเพิ่ม (${FREE_MAX_GOALS}/${FREE_MAX_GOALS} · Pro)`
                    : isEn
                    ? 'Set Goal & Adopt a Cat'
                    : 'ตั้งเป้าหมายและรับน้องแมว'}
                </span>
              </button>
            </div>
          );
        })()
      ) : (
        <div ref={detailCardRef} className="space-y-3 scroll-mt-20">
          {/* Compact Grid Header + Filter Chips */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-1">
            <h2 className="text-sm font-bold text-[#4A3525] dark:text-[#F4ECE4]">
              {isEn ? `My Cats (${displayCats.length})` : `น้องแมวของฉัน (${displayCats.length})`}
            </h2>
            <div
              role="group"
              aria-label={isEn ? 'Filter cats by status' : 'กรองสถานะน้องแมว'}
              className="inline-flex flex-wrap items-center p-0.5 rounded-xl bg-[#FAF5EC] dark:bg-[#2B221C] border border-[#E5D4C1] dark:border-[#3A2E26] self-start sm:self-auto"
            >
              <button
                type="button"
                onClick={() => setStatusFilter('all')}
                className={`min-h-[30px] px-2.5 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-colors ${
                  statusFilter === 'all'
                    ? 'bg-[var(--accent)] text-white shadow-xs'
                    : 'text-[#7A5E48] dark:text-[#C8B7A6]'
                }`}
              >
                {isEn ? `All (${activeCats.length})` : `ทั้งหมด (${activeCats.length})`}
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('hungry')}
                disabled={hungryActiveCats.length === 0}
                className={`min-h-[30px] px-2.5 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-colors ${
                  statusFilter === 'hungry'
                    ? 'bg-[var(--accent)] text-white shadow-xs'
                    : hungryActiveCats.length > 0
                    ? 'text-[var(--accent)] dark:text-[var(--accent-dark-text)]'
                    : 'text-[#8A705B]/45 cursor-not-allowed'
                }`}
              >
                {isEn ? `Hungry (${hungryActiveCats.length})` : `หิว (${hungryActiveCats.length})`}
              </button>
              {chubbyActiveCats.length > 0 && (
                <button
                  type="button"
                  onClick={() => setStatusFilter('chubby')}
                  className={`min-h-[30px] px-2.5 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-colors ${
                    statusFilter === 'chubby'
                      ? 'bg-[var(--accent)] text-white shadow-xs'
                      : 'text-[var(--accent)] dark:text-[var(--accent-dark-text)]'
                  }`}
                >
                  {isEn ? `Chubby (${chubbyActiveCats.length})` : `อ้วน (${chubbyActiveCats.length})`}
                </button>
              )}
            </div>
          </div>

          {/* Compact 3-Column Cat Grid (Initially shows first 2 rows / 6 cats, expandable) */}
          <div data-senior-grid-2="true" className="grid grid-cols-3 items-stretch gap-2 sm:gap-2.5">
            {(showAllCatsInGrid ? displayCats : displayCats.slice(0, 6)).map((cat) => {
              const catCare = getCatCareStatus(cat, todayKey, {
                isRestDay: isTodayRestDay,
                dailyLogs,
              });
              const catProfile = resolveCatDisplayProfile({
                cat,
                goals,
                allCats: cats,
                isEn,
                isThinCare: catCare.isThin,
                isRunaway: catCare.isRunaway,
              });
              const catStage = getCatStageInfo(cat.isSecret ? cat.bondingXp ?? 0 : cat.xp);
              const catBreed = getCatCoatMeta(cat.coat);
              const catChubby = catProfile.chubby;
              const catPlump = catProfile.plumpness;
              const catBodyScore = catProfile.bodyScore;
              const catGoalPct = catProfile.progressPercent;
              const catBond = catProfile.bondingInfo ?? null;
              const isSelected = activeCat?.id === cat.id;

              const bar1Pct = catProfile.isSecret ? catProfile.happiness : catProfile.fullness;
              const stageXpPct = catStage.nextXp
                ? Math.min(
                    100,
                    Math.max(
                      0,
                      Math.round(
                        ((cat.xp - catStage.minXp) / Math.max(1, catStage.nextXp - catStage.minXp)) *
                          100
                      )
                    )
                  )
                : 100;
              const bar2Pct = cat.isSecret
                ? catBond?.pct ?? 0
                : typeof catGoalPct === 'number'
                ? catGoalPct
                : stageXpPct;

              const isGoldenSpecial = Boolean(cat.isSecret || cat.secretId);
              let statusBadge: { label: string; cls: string } | null = null;
              if (!cat.unlocked) {
                statusBadge = null;
              } else if (isGoldenSpecial) {
                statusBadge = {
                  label: '👑',
                  cls: 'bg-[#FFF4CF] text-[#9A6510] border-[#E5B852] dark:bg-[#3A2D14] dark:text-[#F6CB6C] dark:border-[#B68934]',
                };
              } else if (catCare.isRunaway) {
                statusBadge = {
                  label: '💛',
                  cls: 'bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent-border)] dark:text-[var(--accent-dark-text)]',
                };
              } else if (!cat.isSecret && (catCare.isThin || cat.fullness < 50)) {
                statusBadge = {
                  label: '🥣',
                  cls: 'bg-[#FFF3E0] text-[#B86320] border-[#F0CFA8] dark:bg-[#332414] dark:text-[#F4B96A] dark:border-[#5C3D1F]',
                };
              } else if (catChubby) {
                statusBadge = {
                  label: '✨',
                  cls: 'bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent-border)] dark:text-[var(--accent-dark-text)]',
                };
              }

              return (
                <button
                  key={cat.id}
                  type="button"
                  data-senior-mycat-card="true"
                  onClick={() => {
                    setSelectedCatId(cat.id);
                    setCatCardMode('large');
                    setEditingName(false);
                    setReactionText('');
                    setCatDetailModalOpen(true);
                  }}
                  className={`relative h-full flex flex-col text-left rounded-2xl border p-2 sm:p-2.5 transition-all active:scale-[0.98] cursor-pointer gap-1.5 min-w-0 ${
                    isGoldenSpecial && cat.unlocked
                      ? isSelected
                        ? 'bg-gradient-to-br from-[#FFF9E6] via-[#FFF2CC] to-[#FCE5A6] dark:from-[#2F2513] dark:via-[#261E10] dark:to-[#1E170C] border-[#C9912A] ring-1 ring-[#D9A441] shadow-xs'
                        : 'bg-gradient-to-br from-[#FFF9E6] via-[#FFF2CC] to-[#FCE5A6] dark:from-[#2F2513] dark:via-[#261E10] dark:to-[#1E170C] border-[#D9A441] dark:border-[#C7963A]/85 hover:border-[#B87E1A] shadow-2xs'
                      : isSelected
                      ? 'bg-[#FFFDF9] dark:bg-[#231B16] border-[var(--accent)] ring-1 ring-[var(--accent)]'
                      : 'bg-[#FFFDF9] dark:bg-[#231B16] border-[#E5D4C1] dark:border-[#3A2E26] hover:border-[var(--accent)]'
                  }`}
                >
                  {statusBadge && (
                    <span
                      className={`absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-full border text-[10px] font-semibold leading-none whitespace-nowrap ${statusBadge.cls}`}
                    >
                      {statusBadge.label}
                    </span>
                  )}

                  {/* Compact Cat Avatar */}
                  <div className="flex items-center justify-center pt-1">
                    {!cat.unlocked ? (
                      <CatSvg
                        coat={cat.coat}
                        stage={1}
                        locked
                        size={48}
                        animState="idle"
                        secretId={cat.secretId}
                      />
                    ) : catCare.isRunaway ? (
                      <div className="w-[46px] h-[46px] rounded-xl bg-[var(--accent-soft)] flex items-center justify-center text-xl">
                        🐾
                      </div>
                    ) : (
                      <CatSvg
                        coat={cat.coat}
                        stage={catProfile.stage}
                        size={48}
                        animState="idle"
                        chubby={catChubby}
                        bodyScore={catBodyScore}
                        progressPercent={catGoalPct}
                        plumpness={catPlump}
                        thin={catCare.isThin}
                        fullness={cat.fullness}
                        secretId={cat.secretId}
                      />
                    )}
                  </div>

                  {/* Name + Breed (full wrapping without ellipsis truncation) */}
                  <div className="text-center min-w-0 space-y-0.5">
                    <div
                      className={`text-[12px] sm:text-[13px] font-bold break-words leading-snug ${
                        isGoldenSpecial && cat.unlocked
                          ? 'text-[#6A450A] dark:text-[#FCE1A0]'
                          : 'text-[#4A3525] dark:text-[#F4ECE4]'
                      }`}
                    >
                      {cat.unlocked
                        ? cat.name
                        : isEn
                        ? 'Mystery'
                        : 'แมวปริศนา'}
                    </div>
                    <div
                      className={`text-[11px] leading-snug break-words ${
                        isGoldenSpecial && cat.unlocked
                          ? 'text-[#9A6819] dark:text-[#E2BC6D] font-medium'
                          : 'text-[#8A705B] dark:text-[#B8A595]'
                      }`}
                    >
                      {!cat.unlocked
                        ? isEn
                          ? 'Locked'
                          : 'รอเปิดตัว'
                        : cat.isSecret
                        ? isEn
                          ? '✨ Special'
                          : '✨ พิเศษ'
                        : isEn
                        ? catBreed.nameEn
                        : catBreed.nameTh}
                    </div>
                  </div>

                  {/* Compact Fullness + Level Bars pinned to bottom for uniform alignment */}
                  <div className="mt-auto w-full space-y-1 pt-1">
                    <div data-no-elderly-wrap="true" className="flex items-center gap-1">
                      <span className="text-[10px] sm:text-[10px] text-[#8A705B] dark:text-[#B8A595] shrink-0 whitespace-nowrap">
                        {cat.isSecret ? (isEn ? 'Mood' : 'สุข') : isEn ? 'Full' : 'อิ่ม'}
                      </span>
                      <div className="flex-1 h-1.5 rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            isGoldenSpecial
                              ? 'bg-[#D4942A]'
                              : catBodyScore < 30 || bar1Pct <= 25
                              ? 'bg-rose-500'
                              : bar1Pct < 45
                              ? 'bg-amber-500'
                              : 'bg-[var(--accent)]'
                          }`}
                          style={{ width: `${bar1Pct}%` }}
                        />
                      </div>
                    </div>
                    <div data-no-elderly-wrap="true" className="flex items-center gap-1">
                      <span className="text-[10px] sm:text-[10px] text-[#8A705B] dark:text-[#B8A595] shrink-0 font-mono-num whitespace-nowrap">
                        {cat.isSecret
                          ? `Lv.${catBond?.level ?? 1}`
                          : `Lv.${catStage.stage}`}
                      </span>
                      <div className="flex-1 h-1.5 rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            isGoldenSpecial
                              ? 'bg-[#B37514] dark:bg-[#E7B657]'
                              : 'bg-[#8D6E63] dark:bg-[#B8927B]'
                          }`}
                          style={{ width: `${Math.max(8, bar2Pct)}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {displayCats.length > 6 && (
            <button
              type="button"
              onClick={() => setShowAllCatsInGrid((prev) => !prev)}
              className="w-full min-h-[38px] px-4 rounded-2xl bg-[#FFFDF9] dark:bg-[#231B16] border border-[#E5D4C1] dark:border-[#3A2E26] hover:border-[var(--accent)] text-xs font-semibold text-[#6A5240] dark:text-[#D5C3B3] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              {showAllCatsInGrid ? (
                <>
                  <span>{isEn ? 'Show fewer cats' : 'พับเก็บรายการแมว'}</span>
                  <ChevronUp className="w-3.5 h-3.5 shrink-0" />
                </>
              ) : (
                <>
                  <span>
                    {isEn
                      ? `View all cats (${displayCats.length})`
                      : `ดูแมวทั้งหมด (${displayCats.length})`}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                </>
              )}
            </button>
          )}

          {/* Cat Detail Modal (Centered Popup on Tap) */}
          {catDetailModalOpen && activeCat && stageInfo && (
            <div
              className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
              onClick={() => setCatDetailModalOpen(false)}
              role="dialog"
              aria-modal="true"
              aria-label={isEn ? 'Cat Care & Details' : 'รายละเอียดและดูแลน้องแมว'}
            >
              <div
                data-cat-care-modal="true"
                onClick={(e) => e.stopPropagation()}
                onTouchStart={handleDetailSwipeStart}
                onTouchEnd={handleDetailSwipeEnd}
                className="w-full max-w-lg max-h-[88dvh] overflow-y-auto overscroll-contain bg-[#FAF5EC] dark:bg-[#191512] border border-[#E5D4C1] dark:border-[#3A2E26] rounded-3xl p-3.5 sm:p-4 pb-safe shadow-2xl space-y-2.5"
              >

                {/* Modal Header: Stepper (< 15/23 >) + Close (✕) ONLY — No duplicate cat name */}
                <div
                  data-no-elderly-wrap="true"
                  className="flex flex-nowrap items-center justify-between gap-2"
                >
                  <div
                    data-no-elderly-wrap="true"
                    className="inline-flex flex-nowrap items-center gap-1"
                  >
                    {displayCats.length > 1 ? (
                      <>
                        <button
                          type="button"
                          data-elderly-compact="true"
                          onClick={() => handleStepActiveCat(-1)}
                          aria-label={isEn ? 'Previous cat' : 'ดูน้องแมวตัวก่อนหน้า'}
                          className="min-h-[32px] min-w-[32px] rounded-xl bg-[#FFFDF9] dark:bg-[#231B16] border border-[#E5D4C1] dark:border-[#3A2E26] flex items-center justify-center hover:border-[var(--accent)] cursor-pointer"
                        >
                          <ChevronLeft className="w-4 h-4 text-[#4A3525] dark:text-[#F4ECE4]" />
                        </button>
                        <span
                          data-senior-keep-size="true"
                          className="px-2 font-mono-num text-xs font-semibold text-[#6A5240] dark:text-[#C8B7A6] whitespace-nowrap"
                        >
                          {activeCatIndex + 1}/{displayCats.length}
                        </span>
                        <button
                          type="button"
                          data-elderly-compact="true"
                          onClick={() => handleStepActiveCat(1)}
                          aria-label={isEn ? 'Next cat' : 'ดูน้องแมวตัวถัดไป'}
                          className="min-h-[32px] min-w-[32px] rounded-xl bg-[#FFFDF9] dark:bg-[#231B16] border border-[#E5D4C1] dark:border-[#3A2E26] flex items-center justify-center hover:border-[var(--accent)] cursor-pointer"
                        >
                          <ChevronRight className="w-4 h-4 text-[#4A3525] dark:text-[#F4ECE4]" />
                        </button>
                      </>
                    ) : (
                      <span
                        data-senior-keep-size="true"
                        className="font-mono-num text-xs font-semibold text-[#6A5240] dark:text-[#C8B7A6] px-1"
                      >
                        1/1
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    data-elderly-compact="true"
                    onClick={() => setCatDetailModalOpen(false)}
                    aria-label={isEn ? 'Close cat details' : 'ปิดหน้าต่างน้องแมว'}
                    className="min-h-[32px] min-w-[32px] rounded-xl bg-[#FFFDF9] dark:bg-[#231B16] border border-[#E5D4C1] dark:border-[#3A2E26] flex items-center justify-center text-[#7A5E48] dark:text-[#C8B7A6] hover:text-[#4A3525] shrink-0 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

          {catCardMode === 'compact' ? (
            /* === COMPACT QUICK-VIEW CAT CARD (Full-Width Balanced Text, Zero Cramping) === */
            (() => {
              const dimMeta = DIMENSION_MAP[getCanonicalCatDimension(activeCat)];
              const coatMeta = getCatCoatMeta(activeCat.coat);
              const goalPct = activeGoal ? getGoalProgressPercent(activeGoal) : 0;
              const snackCost = FOOD_PORTIONS.snack.cost;

              return (
                <section className="rounded-3xl border border-[#2F6B4F]/25 dark:border-[#7AC49D]/25 bg-white dark:bg-[#17211C] p-3.5 sm:p-4 shadow-xs space-y-3 overflow-visible">
                  {/* Top Summary Row: Avatar on Left, Full-Width Identity & Inline Expand on Right */}
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      onClick={() => setCatCardMode('large')}
                      title={isEn ? 'Open full cat card & health charts' : 'ขยายดูรูปแมวใหญ่และชาร์ตสุขภาพ'}
                      className="w-14 h-14 p-1 rounded-2xl bujo-dots bg-[#FAF6EC] dark:bg-[#111915] border border-black/8 dark:border-white/10 flex items-end justify-center overflow-visible shrink-0 hover:border-[#2F6B4F] transition-colors relative"
                    >
                      {activeCatCare?.isRunaway ? (
                        <span className="text-2xl self-center" aria-hidden="true">
                          🐾
                        </span>
                      ) : (
                        <UnifiedCatAvatar
                          cat={activeCat}
                          goals={goals}
                          allCats={cats}
                          isThinCare={Boolean(activeCatCare?.isThin)}
                          isRunaway={Boolean(activeCatCare?.isRunaway)}
                          animState={effectiveAnim}
                          size={48}
                          language={language}
                        />
                      )}
                    </button>

                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex flex-wrap items-baseline gap-x-1.5 min-w-0 flex-1">
                          <h2 className="text-sm sm:text-base font-bold text-[#1A2620] dark:text-white leading-snug break-words">
                            {activeCat.unlocked
                              ? activeCat.name
                              : isEn
                              ? 'Mystery Cat'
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

                      <div className="text-xs text-[#5E6B63] dark:text-[#98A69D] flex flex-wrap items-center gap-x-1.5 gap-y-1 leading-snug">
                        {activeCat.isSecret && activeSecretMeta ? (
                          <>
                            <span className="inline-flex items-center gap-1 font-semibold text-amber-700 dark:text-amber-300 whitespace-nowrap">
                              <Sparkles className="w-3 h-3 text-amber-500 shrink-0" />
                              <span>{isEn ? 'Secret Cat' : 'สายพันธุ์พิเศษ'}</span>
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="whitespace-nowrap">
                              {isEn ? activeSecretMeta.breedEn : activeSecretMeta.breedTh}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-medium text-[#2F6B4F] dark:text-[#7AC49D] whitespace-nowrap">
                              {isEn ? activeCatAgeStage.labelEn : activeCatAgeStage.labelTh}
                              {activeCatAgeStage.hasCrown ? ' 👑' : ''}
                            </span>
                          </>
                        ) : (
                          <>
                            <span className="inline-flex items-center gap-1.5 font-medium text-[#3C4A42] dark:text-[#C5D2CA] whitespace-nowrap">
                              <span
                                className="w-2 h-2 rounded-full shrink-0"
                                style={{ backgroundColor: dimMeta.accentHex }}
                              />
                              <span>{isEn ? dimMeta.labelEn : dimMeta.labelTh}</span>
                            </span>
                            <span aria-hidden="true">·</span>
                            {activeCat.unlocked ? (
                              <>
                                <span className="whitespace-nowrap">
                                  {isEn ? coatMeta.breedEn : coatMeta.breedTh}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span className="font-medium text-[#2F6B4F] dark:text-[#7AC49D] whitespace-nowrap">
                                  {isEn ? activeCatAgeStage.labelEn : activeCatAgeStage.labelTh}
                                  {activeCatAgeStage.hasCrown ? ' 👑' : ''}
                                </span>
                              </>
                            ) : (
                              <span className="whitespace-nowrap">
                                {isEn
                                  ? 'Log 1st progress to reveal'
                                  : 'บันทึกความคืบหน้าครั้งแรกเพื่อปลดล็อก'}
                              </span>
                            )}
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
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-amber-800 dark:text-amber-300 inline-flex items-center gap-1.5 min-w-0">
                          <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                          <span className="break-words">{isEn ? 'Passive Skill' : 'สกิลติดตัว'}</span>
                        </span>
                        <span className="text-[11px] font-medium text-[#2F6B4F] dark:text-[#7AC49D] shrink-0">
                          {isEn ? 'Never gets hungry' : 'อารมณ์ดีเสมอ · ไม่หิวโซ'}
                        </span>
                      </div>
                      <p className="text-xs font-medium text-[#1A2620] dark:text-[#EDF2EE] leading-relaxed break-words">
                        {isEn ? activeSecretMeta.buffEn : activeSecretMeta.buffTh}
                      </p>
                      <div className="space-y-1 pt-0.5">
                        <div className="flex items-center justify-between gap-2 text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                          <span className="min-w-0 flex-1 break-words">
                            {isEn ? 'Bonding' : 'ความสนิท'} Lv.{activeBondingInfo.level} ·{' '}
                            {isEn ? activeBondingInfo.titleEn : activeBondingInfo.titleTh}
                          </span>
                          <span className="font-mono-num font-semibold text-[#2F6B4F] dark:text-[#7AC49D] whitespace-nowrap shrink-0">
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
                          <span className="leading-snug break-words">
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
                              {formatPersonalGoalProgressLabel(
                                activeGoal,
                                dailyLogs,
                                todayKey,
                                isEn
                              )}
                            </span>
                            <span>
                              {formatGoalFrequencyTarget(activeGoal, isEn, { prefix: 'target' })}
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
                              ? 'Bond Points'
                              : 'แต้มความผูกพัน'}
                          </div>
                          <div className="text-xs font-mono-num font-semibold text-[#2F6B4F] dark:text-[#7AC49D]">
                            {activeCat.isSecret && activeBondingInfo
                              ? `Lv.${activeBondingInfo.level}`
                              : isEn
                              ? `${activeCat.xp} Bond`
                              : `${activeCat.xp} แต้ม`}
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
                            {activeCat.isSecret
                              ? `✨ ${activeCatProfile?.fullness ?? 100}%`
                              : `${activeCatProfile?.fullness ?? activeCat.fullness}%`}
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

                      {/* Fixed-height reserved feedback slot so compact action buttons never shift vertically */}
                      <div
                        data-cat-care-compact-status="true"
                        aria-live="polite"
                        className="h-[46px] flex items-center justify-center overflow-hidden"
                      >
                        {cardFeedBubble?.catId === activeCat.id ? (
                          <div
                            key={`compact-bubble-${cardFeedBubble.tick}`}
                            role="status"
                            data-no-elderly-wrap="true"
                            className="w-full max-w-full flex flex-nowrap items-center justify-between gap-2 text-xs font-semibold text-[#1A2620] dark:text-[#EDF2EE] bg-amber-50 dark:bg-amber-950/35 border border-amber-300/60 dark:border-amber-700/50 rounded-xl px-3 py-1"
                          >
                            <span
                              data-senior-keep-size="true"
                              data-cat-care-clamp="true"
                              className="min-w-0 flex-1 whitespace-normal break-words leading-snug line-clamp-2"
                            >
                              💬 {cardFeedBubble.text}
                            </span>
                            <span aria-hidden="true" className="shrink-0">
                              ❤️💛
                            </span>
                          </div>
                        ) : reactionText ? (
                          <div
                            role="status"
                            data-senior-keep-size="true"
                            data-cat-care-clamp="true"
                            className="w-full max-w-full text-xs font-medium text-center text-[#2F6B4F] dark:text-[#86CEA6] bg-[#2F6B4F]/10 rounded-xl px-3 py-1 whitespace-normal break-words leading-snug line-clamp-2"
                          >
                            {reactionText}
                          </div>
                        ) : null}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                        <button
                          type="button"
                          onClick={handlePet}
                          aria-label={isEn ? `Pet ${activeCat.name}` : `ลูบหัว ${activeCat.name}`}
                          className="min-h-[38px] px-3 rounded-xl bg-[#C44D6D] hover:bg-[#AD3E5C] text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                        >
                          <Heart className="w-3.5 h-3.5 fill-current shrink-0" />
                          <span>{isEn ? 'Pet' : 'ลูบหัว'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={handlePlayWithToy}
                          aria-label={
                            isEn
                              ? `${activeCatToyMeta.buttonEn} with ${activeCat.name}`
                              : `${activeCatToyMeta.buttonTh}กับ ${activeCat.name}`
                          }
                          className={`min-h-[38px] px-3 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                            activeCatChubby
                              ? 'bg-[#2F6B4F] hover:bg-[#25573F] text-white shadow-xs'
                              : 'bg-[#EEF6F1] dark:bg-[#1E3328] text-[#2F6B4F] dark:text-[#7AC49D] border border-[#2F6B4F]/25 hover:border-[#2F6B4F]'
                          }`}
                        >
                          <span aria-hidden="true">{activeCatToyMeta.emoji}</span>
                          <span>
                            {isEn ? activeCatToyMeta.buttonEn : activeCatToyMeta.buttonTh}
                          </span>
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
                            onClick={() =>
                              activeGoal
                                ? onNavigateGoals(activeGoal.id)
                                : onOpenOnboarding(
                                    getCanonicalCatDimension(activeCat),
                                    false,
                                    null,
                                    activeCat.id
                                  )
                            }
                            className="min-h-[38px] px-2.5 rounded-xl text-xs font-semibold text-[#2F6B4F] dark:text-[#7AC49D] hover:bg-[#2F6B4F]/10 ml-auto whitespace-nowrap"
                          >
                            {activeGoal
                              ? isEn
                                ? 'Go to Goal →'
                                : 'ไปเป้าหมาย →'
                              : isEn
                              ? '+ Create Goal →'
                              : '+ สร้างเป้าหมาย →'}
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
                          : 'เริ่มบันทึกความคืบหน้าครั้งแรกของเป้าหมายนี้เพื่อปลดล็อกน้องแมวเลย'}
                      </p>
                      <button
                        type="button"
                        onClick={() => onNavigateGoals(activeCat.goalId)}
                        className="min-h-[36px] px-3.5 rounded-xl bg-[#2F6B4F] text-white text-xs font-medium shrink-0 whitespace-nowrap"
                      >
                        {isEn ? 'Unlock Now' : 'ไปปลดล็อก'}
                      </button>
                    </div>
                  )}

                  {renderCatHomeRoomSelector(activeCat)}
                </section>
              );
            })()
          ) : !activeCat.unlocked ? (
          <section className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-5 sm:p-6 space-y-5 overflow-hidden">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex-1 min-w-[160px]">
                <div className="text-xs text-[#5E6B63] dark:text-[#98A69D] break-words">
                  {isEn
                    ? DIMENSION_MAP[getCanonicalCatDimension(activeCat)].labelEn
                    : `มิติ${DIMENSION_MAP[getCanonicalCatDimension(activeCat)].labelTh}`}
                </div>
                <h2 className="text-xl font-semibold mt-0.5 break-words">
                  {isEn ? 'Mystery Cat' : 'น้องแมวปริศนา'}
                </h2>
              </div>
              <span className="text-xs font-medium text-[#C26D27] whitespace-nowrap shrink-0">
                {isEn ? 'Pending reveal' : 'รอเปิดตัว'}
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
                  ? 'Log your first progress to welcome this cat and receive +30 treats ✨'
                  : 'บันทึกความคืบหน้าครั้งแรก เพื่อรับน้องแมวและอาหาร +30 ชิ้น ✨'}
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
                className="w-full min-h-[44px] px-3 sm:px-4 rounded-2xl bg-[#2F6B4F] text-white text-sm font-medium hover:bg-[#25573F] transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <Target className="w-4 h-4 shrink-0" />
                <span>{isEn ? 'Log to Unlock →' : 'บันทึกเพื่อปลดล็อก →'}</span>
              </button>
            </div>
          </section>
        ) : (
          <section
            data-cat-care-card="true"
            className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-3.5 sm:p-4 space-y-3 overflow-hidden"
          >
            {/* Compact De-duplicated Identity Header: Line 1 = Name + Edit + Share, Line 2 = Concise Single-Row Metadata */}
            <div className="space-y-1">
              {editingName ? (
                <form onSubmit={handleSaveRename} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    maxLength={24}
                    autoFocus
                    className="flex-1 min-w-0 h-9 px-3 rounded-xl border border-black/15 dark:border-white/20 bg-white dark:bg-[#101714] text-sm font-semibold"
                  />
                  <button
                    type="submit"
                    aria-label={isEn ? 'Save cat name' : 'บันทึกชื่อแมว'}
                    className="shrink-0 h-9 px-3 rounded-xl bg-[#2F6B4F] text-white text-xs font-semibold inline-flex items-center gap-1"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Save' : 'บันทึก'}</span>
                  </button>
                </form>
              ) : (
                <>
                  <div
                    data-no-elderly-wrap="true"
                    className="flex flex-nowrap items-center justify-between gap-2"
                  >
                    <div
                      data-no-elderly-wrap="true"
                      className="flex flex-nowrap items-center gap-1 min-w-0"
                    >
                      <h2
                        data-senior-keep-size="true"
                        data-cat-care-name="true"
                        className="text-lg sm:text-xl font-bold text-[#1E2A22] dark:text-[#EDF2EE] leading-tight break-words min-w-0"
                      >
                        {activeCat.name}
                      </h2>
                      <button
                        type="button"
                        data-elderly-compact="true"
                        onClick={handleStartRename}
                        aria-label={isEn ? 'Rename cat' : 'เปลี่ยนชื่อแมว'}
                        className="shrink-0 p-1.5 rounded-lg text-[#5E6B63] dark:text-[#98A69D] hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {onShareCat && (
                      <button
                        type="button"
                        data-elderly-compact="true"
                        onClick={() => onShareCat(activeCat)}
                        aria-label={t.shareCatBtn}
                        title={t.shareCatBtn}
                        className="shrink-0 min-h-[34px] min-w-[34px] rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/10 dark:border-white/12 flex items-center justify-center hover:border-[#2F6B4F] transition-colors cursor-pointer"
                      >
                        <Share2 className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D]" />
                      </button>
                    )}
                  </div>

                  {/* Naturally Wrapping Metadata (Breed · Age Stage · Body Status) — No Ellipsis Truncation */}
                  <div
                    data-senior-keep-size="true"
                    data-cat-care-meta="true"
                    className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs leading-snug text-[#5E6B63] dark:text-[#98A69D]"
                  >
                    {activeCat.isSecret && activeSecretMeta ? (
                      <>
                        <span className="text-amber-700 dark:text-amber-300 font-semibold whitespace-nowrap">
                          ✨ {isEn ? 'Special' : 'สายพันธุ์พิเศษ'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="whitespace-nowrap">
                          {isEn ? activeSecretMeta.breedEn : activeSecretMeta.breedTh}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-medium text-[#2F6B4F] dark:text-[#7AC49D] whitespace-nowrap">
                          {isEn ? activeCatAgeStage.labelEn : activeCatAgeStage.labelTh}
                          {activeCatAgeStage.hasCrown ? ' 👑' : ''}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="whitespace-nowrap">
                          {isEn ? 'Always cheerful' : 'อารมณ์ดีเสมอ'}
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="whitespace-nowrap">
                          {isEn
                            ? getCatCoatMeta(activeCat.coat).breedEn
                            : getCatCoatMeta(activeCat.coat).breedTh}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-medium text-[#2F6B4F] dark:text-[#7AC49D] whitespace-nowrap">
                          {isEn ? activeCatAgeStage.labelEn : activeCatAgeStage.labelTh}
                          {activeCatAgeStage.hasCrown ? ' 👑' : ''}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={`font-medium whitespace-nowrap ${
                            activeCatBodyCondition === 'slim'
                              ? 'text-rose-600 dark:text-rose-300'
                              : activeCatBodyCondition === 'chubby'
                              ? 'text-[#C26D27]'
                              : 'text-[#1E2A22] dark:text-[#EDF2EE]'
                          }`}
                        >
                          {activeCatBodyLabel} ({activeCatBodyScore}/100)
                        </span>
                      </>
                    )}
                  </div>
                </>
              )}
            </div>

            {/* Compact Cat Stage + Fixed Reserved Message Zone Above Cat + Interactive Personal Toy Mini-Game */}
            <div
              data-cat-care-stage="true"
              className={`rounded-2xl bujo-dots bg-[#FAF6EC] dark:bg-[#111915] border p-2.5 sm:p-3 relative overflow-hidden space-y-1.5 transition-colors ${
                toyGameActive
                  ? 'border-[#2F6B4F]/45 dark:border-[#7AC49D]/45 ring-2 ring-[#2F6B4F]/15'
                  : 'border-black/6 dark:border-white/8'
              }`}
            >
              {/* Row 1: Fixed header — Fish/Treats badge (or responsive Toy Name + Fun badge during mini-game without clipping) */}
              <div
                data-no-elderly-wrap={toyGameActive ? undefined : 'true'}
                className={`flex items-center justify-between gap-1.5 relative z-10 min-w-0 ${
                  toyGameActive ? 'flex-wrap min-h-[32px]' : 'flex-nowrap h-[32px]'
                }`}
              >
                {toyGameActive ? (
                  <>
                    <div
                      data-no-elderly-wrap="true"
                      className="inline-flex flex-nowrap items-center gap-1.5 px-2 py-1 rounded-xl bg-white/95 dark:bg-[#17211C]/95 border border-[#2F6B4F]/30 shadow-2xs max-w-full min-w-0"
                    >
                      <span aria-hidden="true" className="text-xs leading-none shrink-0">
                        {activeCatToyMeta.emoji}
                      </span>
                      <span
                        data-senior-keep-size="true"
                        data-senior-allow-truncate="true"
                        className="text-xs font-semibold text-[#2F6B4F] dark:text-[#7AC49D] leading-none truncate"
                      >
                        {isEn ? activeCatToyMeta.nameEn : activeCatToyMeta.nameTh}
                      </span>
                    </div>
                    <div
                      data-no-elderly-wrap="true"
                      className="inline-flex flex-nowrap items-center gap-1 px-2 py-1 rounded-xl bg-white/95 dark:bg-[#17211C]/95 border border-amber-400/40 shadow-2xs shrink-0 max-w-full ml-auto"
                    >
                      <span
                        data-senior-keep-size="true"
                        className="text-xs font-semibold text-[#5E6B63] dark:text-[#98A69D] leading-none whitespace-nowrap"
                      >
                        {isEn ? 'Fun' : 'ความเพลิดเพลิน'}
                      </span>
                      <span
                        data-senior-keep-size="true"
                        className="text-xs font-mono-num tabular-nums font-bold text-[#2F6B4F] dark:text-[#7AC49D] leading-none whitespace-nowrap"
                      >
                        {toyFunScore}/100
                      </span>
                    </div>
                  </>
                ) : (
                  <>
                    <div
                      aria-live="polite"
                      data-no-elderly-wrap="true"
                      className="inline-flex flex-nowrap items-center gap-1 px-2.5 py-1 rounded-xl bg-white/95 dark:bg-[#17211C]/95 border border-[#D9822B]/30 shadow-2xs shrink-0"
                    >
                      <span aria-hidden="true" className="text-sm leading-none">
                        {activeCat.isSecret ? '🍪' : '🐟'}
                      </span>
                      <span
                        data-senior-keep-size="true"
                        className="text-xs font-mono-num font-bold text-[#C26D27] leading-none"
                      >
                        {effectiveTreatBank.toLocaleString(locale)}
                      </span>
                      {foodDeltaBadge && (
                        <span
                          key={foodDeltaBadge.id}
                          data-senior-keep-size="true"
                          className="ml-0.5 text-[11px] font-mono-num font-bold text-rose-600 dark:text-rose-400 animate-bounce leading-none"
                        >
                          -{foodDeltaBadge.amount}
                        </span>
                      )}
                    </div>

                    {reactionText && cardFeedBubble?.catId === activeCat.id && (
                      <div
                        role="status"
                        data-senior-keep-size="true"
                        data-senior-allow-truncate="true"
                        data-cat-care-status-pill="true"
                        className="min-w-0 max-w-full px-2.5 py-1 rounded-xl bg-white/95 dark:bg-[#1D2822]/95 border border-black/10 dark:border-white/15 text-[11px] font-medium shadow-2xs text-right truncate"
                      >
                        {reactionText}
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* Row 2: Permanent Fixed-Height Message & Speech Bubble Zone strictly ABOVE the cat (Zero Layout Shift & Never Covers Cat/Ears) */}
              <div
                data-cat-care-message-zone="true"
                aria-live="polite"
                className="h-[64px] w-full flex items-center justify-center px-1 pb-1.5 relative z-20 shrink-0"
              >
                {toyGameActive ? (
                  <div
                    role="status"
                    data-senior-keep-size="true"
                    data-cat-care-reaction-banner="true"
                    className="max-w-[94%] px-3 py-1.5 rounded-2xl bg-[#2F6B4F]/10 dark:bg-[#7AC49D]/15 border border-[#2F6B4F]/25 text-[11.5px] sm:text-xs font-semibold text-[#1F4B36] dark:text-[#C5E8D5] text-center"
                  >
                    <span
                      data-senior-keep-size="true"
                      data-cat-care-clamp="true"
                      className="block whitespace-normal break-words leading-snug line-clamp-2"
                    >
                      {activeCatToyMeta.emoji}{' '}
                      {isEn ? activeCatToyMeta.hintEn : activeCatToyMeta.hintTh}
                    </span>
                  </div>
                ) : cardFeedBubble?.catId === activeCat.id ? (
                  <div
                    key={`card-bubble-${cardFeedBubble.tick}`}
                    role="status"
                    className="pointer-events-none w-full flex flex-col items-center justify-center"
                  >
                    <div
                      data-senior-keep-size="true"
                      data-cat-care-bubble="true"
                      className="relative max-w-[92%] px-3 py-1.5 rounded-2xl bg-white dark:bg-[#1D2822] border border-amber-400/50 dark:border-amber-400/40 text-[11px] sm:text-xs font-semibold text-[#1A2620] dark:text-[#EDF2EE] shadow-md text-center"
                    >
                      <span
                        data-senior-keep-size="true"
                        data-cat-care-clamp="true"
                        className="block whitespace-normal break-words leading-snug line-clamp-2"
                      >
                        {cardFeedBubble.text}
                      </span>
                      <span
                        aria-hidden="true"
                        className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-2.5 h-2.5 rotate-45 bg-white dark:bg-[#1D2822] border-r border-b border-amber-400/50 dark:border-amber-400/40"
                      />
                    </div>
                  </div>
                ) : reactionText ? (
                  <div
                    role="status"
                    data-senior-keep-size="true"
                    data-cat-care-reaction-banner="true"
                    className="max-w-[94%] px-3 py-1.5 rounded-2xl bg-white/95 dark:bg-[#1D2822]/95 border border-black/10 dark:border-white/15 text-[11.5px] sm:text-xs font-medium text-[#1A2620] dark:text-[#EDF2EE] shadow-2xs text-center"
                  >
                    <span
                      data-senior-keep-size="true"
                      data-cat-care-clamp="true"
                      className="block whitespace-normal break-words leading-snug line-clamp-2"
                    >
                      {reactionText}
                    </span>
                  </div>
                ) : null}
              </div>

              {/* Row 3: Cat Illustration Canvas (strictly below the reserved message zone; touch-none ONLY while mini-game is active) */}
              <div
                ref={toyStageRef}
                data-cat-care-canvas="true"
                onPointerDown={toyGameActive ? handleToyPointerDown : undefined}
                onPointerMove={toyGameActive ? handleToyPointerMove : undefined}
                className={`flex flex-col items-center justify-center relative h-[138px] rounded-xl ${
                  toyGameActive
                    ? 'touch-none select-none cursor-crosshair bg-white/35 dark:bg-white/[0.02]'
                    : ''
                }`}
              >
                <div
                  style={
                    toyGameActive
                      ? {
                          left: `${toyCatState.x}%`,
                          transform: `translateX(-50%) scale(${
                            toyCatState.jumpY < -10 ? 0.78 : 1
                          })`,
                        }
                      : undefined
                  }
                  className={`w-36 h-5 rounded-full bg-[#E8DEC8]/75 dark:bg-white/5 absolute bottom-1 ${
                    toyGameActive
                      ? activeCatToyType === 'laser'
                        ? 'transition-all duration-75 ease-out'
                        : 'transition-all duration-150 ease-out'
                      : ''
                  }`}
                />

                {/* Interactive Toy Visual (wand / laser / yarn / fish) */}
                {toyGameActive && (
                  <CatToyOverlay
                    toyType={activeCatToyType}
                    xPct={toyPointerPos.x}
                    yPct={toyPointerPos.y}
                    tiltDeg={toyCatState.tilt}
                    rollDeg={toyCatState.rollDeg}
                    bounceTick={toyCatState.bounceTick}
                  />
                )}

                {/* Playtime Floating Effects (♡, ✨, ♪, hearts) around the cat */}
                {toyGameActive &&
                  toySparkles.map((s) => (
                    <span
                      key={s.id}
                      aria-hidden="true"
                      style={{ left: `${s.x}%`, top: `${s.y}%` }}
                      className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-40 text-base font-bold cat-heart-burst drop-shadow-xs ${
                        s.emoji === '♡'
                          ? 'text-rose-500'
                          : s.emoji === '♪'
                          ? 'text-[#2F6B4F] dark:text-[#7AC49D]'
                          : ''
                      }`}
                    >
                      {s.emoji}
                    </span>
                  ))}

                {!toyGameActive && feedHeartBurst?.catId === activeCat.id && (
                  <div
                    key={`card-hearts-${feedHeartBurst.tick}`}
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2 z-30 flex items-center gap-4"
                  >
                    <span
                      className="cat-heart-burst text-base drop-shadow-xs"
                      style={{ animationDelay: '0ms' }}
                    >
                      ❤️
                    </span>
                    <span
                      className="cat-heart-burst text-sm drop-shadow-xs -mt-2"
                      style={{ animationDelay: '130ms' }}
                    >
                      💛
                    </span>
                    <span
                      className="cat-heart-burst text-base drop-shadow-xs"
                      style={{ animationDelay: '250ms' }}
                    >
                      🩷
                    </span>
                  </div>
                )}

                {toyGameActive ? (
                  <div
                    style={{
                      left: `${toyCatState.x}%`,
                      transform: `translate(-50%, ${toyCatState.jumpY}px) rotate(${toyCatState.leanDeg}deg) scaleX(${
                        toyCatState.facing
                      }) scaleY(${toyCatState.pounceSquash ? 0.91 : 1})`,
                    }}
                    className={`pointer-events-none absolute bottom-1 z-20 flex items-center justify-center ${
                      activeCatToyType === 'laser'
                        ? 'transition-all duration-75 ease-out'
                        : 'transition-all duration-150 ease-out'
                    }`}
                  >
                    <div data-cat-care-svg-wrap="true" className="flex items-center justify-center">
                      <CatSvg
                        coat={activeCat.coat}
                        stage={stageInfo.stage}
                        animState="playing"
                        forcePose={
                          activeCat.isSecret ||
                          (activeCatBodyScore >= 30 && activeCatBodyScore <= 75)
                            ? 'happy'
                            : undefined
                        }
                        chubby={activeCatChubby}
                        bodyScore={activeCatBodyScore}
                        progressPercent={activeCatGoalPct}
                        plumpness={activeCatPlumpness}
                        thin={Boolean(activeCatCare?.isThin)}
                        fullness={activeCat.fullness}
                        variantSeed={activeCat.id}
                        secretId={activeCat.secretId}
                        size={134}
                      />
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    data-elderly-compact="true"
                    data-cat-care-sprite-btn="true"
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
                    className="cursor-pointer transition-transform active:scale-95 focus:outline-none relative z-10 flex items-center justify-center"
                  >
                    {activeCatCare?.isRunaway ? (
                      <div className="flex flex-col items-center gap-1.5 py-2 px-3 text-center">
                        <span className="text-4xl" aria-hidden="true">
                          🐾
                        </span>
                        <div className="text-xs font-semibold text-rose-700 dark:text-rose-300">
                          {isEn
                            ? `${activeCat.name} wandered off`
                            : `${activeCat.name} แอบหนีเที่ยว`}
                        </div>
                        <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] max-w-[210px]">
                          {isEn
                            ? 'Log progress on their goal to call them home!'
                            : 'เพิ่มความคืบหน้าในเป้าหมายด้านล่างเพื่อเรียกน้องกลับบ้าน'}
                        </p>
                      </div>
                    ) : (
                      <div data-cat-care-svg-wrap="true" className="flex items-center justify-center">
                        <CatSvg
                          coat={activeCat.coat}
                          stage={stageInfo.stage}
                          animState={effectiveAnim}
                          chubby={activeCatChubby}
                          bodyScore={activeCatBodyScore}
                          progressPercent={activeCatGoalPct}
                          plumpness={activeCatPlumpness}
                          thin={Boolean(activeCatCare?.isThin)}
                          fullness={activeCat.fullness}
                          variantSeed={activeCat.id}
                          secretId={activeCat.secretId}
                          size={134}
                        />
                      </div>
                    )}
                  </button>
                )}
              </div>

              {/* Bottom Stage Controls: Live Fun Meter + Done button during mini-game, OR Feed & Personal Toy controls */}
              {!activeCatCare?.isRunaway && (
                <div className="space-y-1.5 relative z-10">
                  {toyGameActive ? (
                    <div className="space-y-2 py-1">
                      <div className="space-y-1">
                        <div
                          data-no-elderly-wrap="true"
                          className="flex items-center justify-between text-[11px] font-semibold"
                        >
                          <span
                            data-senior-keep-size="true"
                            className="text-[#5E6B63] dark:text-[#98A69D]"
                          >
                            {isEn ? 'Play Fun' : 'ความเพลิดเพลิน'}
                          </span>
                          <span
                            data-senior-keep-size="true"
                            className="font-mono-num text-[#2F6B4F] dark:text-[#7AC49D]"
                          >
                            {toyFunScore}/100
                          </span>
                        </div>
                        <div className="h-2.5 w-full rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#2F6B4F] to-[#4CA77B] transition-all duration-100 ease-out"
                            style={{ width: `${toyFunScore}%` }}
                          />
                        </div>
                      </div>

                      <button
                        type="button"
                        data-elderly-compact="true"
                        data-cat-care-play-btn="true"
                        onClick={finishToyMiniGame}
                        className="w-full min-h-[42px] px-3 py-1.5 rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs font-semibold flex items-center justify-center gap-1.5 shadow-xs transition-all active:scale-[0.99] cursor-pointer whitespace-nowrap"
                      >
                        <Check className="w-4 h-4 shrink-0" />
                        <span data-senior-keep-size="true">
                          {isEn ? 'Done Playing' : 'เสร็จสิ้น'}
                        </span>
                      </button>
                    </div>
                  ) : (
                    <>
                      {highlightedFeedCatId === activeCat.id && (
                        <div className="text-center">
                          <span
                            data-senior-keep-size="true"
                            className="inline-block px-2.5 py-0.5 rounded-xl bg-amber-500 text-white text-[10px] font-semibold shadow-sm animate-bounce whitespace-nowrap"
                          >
                            {isEn ? '🎁 Tap to give a welcome treat!' : '🎁 แตะให้ขนมต้อนรับน้องเลย!'}
                          </span>
                        </div>
                      )}
                      <div
                        role="group"
                        data-cat-care-feed-grid="true"
                        aria-label={isEn ? 'Feed snacks, meals, or play with cat' : 'ปุ่มให้อาหารและลูบหัวน้องแมว'}
                        className={`grid grid-cols-5 gap-1.5 rounded-2xl transition-all ${
                          highlightedFeedCatId === activeCat.id
                            ? 'p-1 ring-2 ring-amber-400 bg-amber-50/85 dark:bg-amber-950/35'
                            : ''
                        }`}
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
                              data-elderly-compact="true"
                              data-cat-care-feed-btn="true"
                              onClick={() => handleFeed(key)}
                              aria-label={`${label} (+${portion.cost})`}
                              title={
                                activeCat.isSecret
                                  ? `${label} (-${portion.cost} ${isEn ? 'shared treats' : 'ขนมส่วนกลาง'} · +${portion.xpGain} ${isEn ? 'Bond' : 'แต้มความผูกพัน'})`
                                  : `${label} (-${portion.cost} ${isEn ? 'food' : 'ปลา'} · ${isEn ? 'Fullness' : 'อิ่ม'} +${portion.fullnessGain}%)`
                              }
                              className={`min-h-[42px] px-1 py-1 rounded-xl border flex flex-col items-center justify-center gap-0.5 transition-all active:scale-95 cursor-pointer ${
                                affordable
                                  ? 'bg-white/95 dark:bg-[#17211C]/95 border-black/10 dark:border-white/15 hover:border-[#2F6B4F] shadow-2xs'
                                  : 'bg-white/50 dark:bg-[#17211C]/40 border-black/8 dark:border-white/8 opacity-45'
                              }`}
                            >
                              <Icon className={`w-3.5 h-3.5 ${tint}`} />
                              <span
                                data-senior-keep-size="true"
                                className="text-[10px] font-mono-num font-bold leading-none text-[#1A2620] dark:text-[#EDF2EE]"
                              >
                                +{portion.cost}
                              </span>
                            </button>
                          );
                        })}

                        {/* Pet Cat Button (❤️) */}
                        <button
                          type="button"
                          data-elderly-compact="true"
                          data-cat-care-feed-btn="true"
                          onClick={handlePet}
                          aria-label={isEn ? `Pet ${activeCat.name}` : `ลูบหัว ${activeCat.name}`}
                          title={isEn ? `Pet ${activeCat.name} (+8 Happiness)` : `ลูบหัว ${activeCat.name} (+8 ความสุข)`}
                          className="min-h-[42px] px-1 py-1 rounded-xl bg-[#C44D6D] hover:bg-[#AD3E5C] text-white shadow-2xs flex items-center justify-center transition-all active:scale-95 cursor-pointer"
                        >
                          <Heart className="w-4 h-4 fill-current" />
                        </button>
                      </div>

                      {/* Dedicated Personal Play Toy Button (displays cat's own toyType & launches interactive mini-game) */}
                      <button
                        type="button"
                        data-elderly-compact="true"
                        data-cat-care-play-btn="true"
                        onClick={handlePlayWithToy}
                        className={`w-full min-h-[42px] px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-all active:scale-[0.99] cursor-pointer whitespace-nowrap ${
                          activeCatChubby
                            ? 'bg-[#2F6B4F] hover:bg-[#25573F] text-white shadow-xs'
                            : 'bg-white/95 dark:bg-[#17211C]/95 border border-[#2F6B4F]/30 text-[#2F6B4F] dark:text-[#7AC49D] hover:border-[#2F6B4F]'
                        }`}
                      >
                        <span aria-hidden="true" className="text-sm leading-none shrink-0">
                          {activeCatToyMeta.emoji}
                        </span>
                        <span data-senior-keep-size="true">
                          {isEn
                            ? activeCatChubby
                              ? activeCatToyMeta.buttonChubbyEn
                              : activeCatToyMeta.buttonEn
                            : activeCatChubby
                            ? activeCatToyMeta.buttonChubbyTh
                            : activeCatToyMeta.buttonTh}
                        </span>
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>

            {/* Compact Status Bars (Fullness + Happiness + Level) & Special Skill Banner for Secret Cats */}
            <div
              aria-label={isEn ? 'Cat Health Scales' : 'สเกลแสดงสถานะแมว'}
              className="space-y-2"
            >
              {/* Row 1: Fullness & Happiness Side-by-Side (Clean, No Redundant Sub-captions) */}
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-xl bg-[#FAF8F4] dark:bg-white/[0.04] border border-black/6 dark:border-white/8 px-2.5 py-2 space-y-1.5">
                  <div className="flex items-center justify-between gap-1 text-xs">
                    <span className="text-[#5E6B63] dark:text-[#98A69D] font-medium whitespace-nowrap">
                      {isEn ? 'Fullness' : 'ความอิ่ม'}
                    </span>
                    <span
                      className={`font-mono-num font-bold shrink-0 ${
                        !activeCat.isSecret && activeCatCare?.isThin
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-[#C26D27]'
                      }`}
                    >
                      {activeCatProfile?.fullness ?? (activeCat.isSecret ? 100 : activeCat.fullness)}%
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        !activeCat.isSecret && activeCatCare?.isThin
                          ? 'bg-rose-500'
                          : 'bg-[#D9822B]'
                      }`}
                      style={{
                        width: `${activeCatProfile?.fullness ?? (activeCat.isSecret ? 100 : activeCat.fullness)}%`,
                      }}
                    />
                  </div>
                </div>

                <div className="rounded-xl bg-[#FAF8F4] dark:bg-white/[0.04] border border-black/6 dark:border-white/8 px-2.5 py-2 space-y-1.5">
                  <div className="flex items-center justify-between gap-1 text-xs">
                    <span className="text-[#5E6B63] dark:text-[#98A69D] font-medium whitespace-nowrap">
                      {isEn ? 'Happiness' : 'ความสุข'}
                    </span>
                    <span className="font-mono-num font-bold text-[#C44D6D] dark:text-[#E5839E] shrink-0">
                      {activeCatProfile?.happiness ?? (activeCat.isSecret ? 100 : activeCat.happiness)}%
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#C44D6D] transition-all duration-300"
                      style={{
                        width: `${activeCatProfile?.happiness ?? (activeCat.isSecret ? 100 : activeCat.happiness)}%`,
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* Row 1.5: Body Condition Gradient Gauge (0..100) & Age Stage (Goal %) */}
              {!activeCat.isSecret && (
                <div className="rounded-xl bg-[#FAF8F4] dark:bg-white/[0.04] border border-black/6 dark:border-white/8 px-3 py-2 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs">
                    <span className="font-semibold text-[#1A2620] dark:text-white inline-flex items-baseline gap-1.5 min-w-0">
                      <span>{isEn ? 'Body Shape' : 'รูปร่างน้องแมว'}</span>
                      <span className="text-[11px] font-bold text-[#5E6B63] dark:text-[#98A69D] inline-flex items-baseline gap-1 whitespace-nowrap">
                        <span className="font-mono-num">{activeCatBodyScore}/100</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {isEn ? activeCatAgeStage.labelEn : activeCatAgeStage.labelTh} (
                          <span className="font-mono-num">{activeCatGoalPct}%</span>)
                          {activeCatAgeStage.hasCrown ? ' 👑' : ''}
                        </span>
                      </span>
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold whitespace-nowrap shrink-0 ${
                        activeCatBodyCondition === 'slim'
                          ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                          : activeCatBodyCondition === 'chubby'
                          ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                          : 'bg-[#2F6B4F]/15 text-[#2F6B4F] dark:text-[#7AC49D]'
                      }`}
                    >
                      {activeCatBodyLabel}
                    </span>
                  </div>
                  <div
                    className="relative py-1.5"
                    role="meter"
                    aria-label={isEn ? 'Cat body shape gauge' : 'แถบรูปร่างน้องแมว'}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={activeCatBodyScore}
                  >
                    <div className="h-2.5 w-full rounded-full bg-[linear-gradient(90deg,#E05A5A_0%,#EA9B4C_24%,#41A16D_34%,#2F855A_52%,#41A16D_70%,#EA9B4C_80%,#E05A5A_100%)] shadow-inner" />
                    <div
                      className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-white dark:bg-[#101714] border-2 shadow-sm flex items-center justify-center transition-all duration-300 ${
                        activeCatBodyCondition === 'slim'
                          ? 'border-rose-500'
                          : activeCatBodyCondition === 'chubby'
                          ? 'border-amber-500'
                          : 'border-[#2F6B4F] dark:border-[#7AC49D]'
                      }`}
                      style={{
                        left: `${Math.max(3, Math.min(97, activeCatBodyScore))}%`,
                      }}
                      aria-hidden="true"
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          activeCatBodyCondition === 'slim'
                            ? 'bg-rose-500'
                            : activeCatBodyCondition === 'chubby'
                            ? 'bg-amber-500'
                            : 'bg-[#2F6B4F] dark:bg-[#7AC49D]'
                        }`}
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Row 2: Short Non-Truncating Level / Bonding Bar */}
              {activeCat.isSecret && activeBondingInfo ? (
                <div className="rounded-xl bg-[#FAF8F4] dark:bg-white/[0.04] border border-black/6 dark:border-white/8 px-3 py-2 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-xs">
                    <span className="font-semibold text-[#1A2620] dark:text-white whitespace-nowrap">
                      {isEn
                        ? `Bonding Lv.${activeBondingInfo.level}`
                        : `ความสนิท Lv.${activeBondingInfo.level}`}
                    </span>
                    <span className="inline-flex items-baseline gap-1 text-xs font-semibold text-amber-700 dark:text-amber-300 whitespace-nowrap shrink-0">
                      {activeBondingInfo.level >= 10 ? (
                        <>
                          <span className="font-mono-num">{activeCat.bondingXp ?? 0}</span>
                          <span>{isEn ? 'pts (Max)' : 'แต้ม (สูงสุด)'}</span>
                        </>
                      ) : (
                        <>
                          <span className="font-mono-num">
                            {activeBondingInfo.currentInLevel}/{activeBondingInfo.neededForNext}
                          </span>
                          <span>{isEn ? 'pts' : 'แต้ม'}</span>
                        </>
                      )}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-amber-500 transition-all duration-300"
                      style={{ width: `${activeBondingInfo.pct}%` }}
                    />
                  </div>
                </div>
              ) : (
                <div className="rounded-xl bg-[#FAF8F4] dark:bg-white/[0.04] border border-black/6 dark:border-white/8 px-3 py-2 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-xs">
                    <span className="font-semibold text-[#1A2620] dark:text-white whitespace-normal break-words leading-snug">
                      <span>{isEn ? `Stage ${stageInfo.stage}/4` : `ระยะ ${stageInfo.stage}/4`}</span>
                      <span aria-hidden="true" className="mx-1.5 text-[#5E6B63] dark:text-[#98A69D]">
                        ·
                      </span>
                      <span className="font-mono-num text-[#2F6B4F] dark:text-[#7AC49D]">
                        {stageInfo.nextXp
                          ? `${activeCat.xp}/${stageInfo.nextXp}`
                          : activeCat.xp}
                      </span>{' '}
                      <span className="text-[#2F6B4F] dark:text-[#7AC49D]">
                        {stageInfo.nextXp
                          ? isEn
                            ? 'pts'
                            : 'แต้ม'
                          : isEn
                          ? 'pts (Max)'
                          : 'แต้ม (สูงสุด)'}
                      </span>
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
              )}

              {/* Special Skill Soft-Gold Box (Shown ONLY for Special / Secret Cats) */}
              {activeCat.isSecret && activeSecretMeta && (
                <div className="rounded-2xl bg-gradient-to-r from-[#FFF8E1] via-[#FFF2C6] to-[#FCE8AD] dark:from-[#2D2413] dark:via-[#261E10] dark:to-[#1F180C] border border-[#DFB04C]/70 px-3 py-2.5 space-y-1">
                  <div className="text-xs font-bold text-[#8A5A0A] dark:text-[#F6CB6C] flex items-center gap-1.5">
                    <span aria-hidden="true">✨</span>
                    <span>{isEn ? 'Special Skill' : 'สกิลพิเศษ'}</span>
                  </div>
                  <p className="text-xs font-medium text-[#4A3516] dark:text-[#F5E7C4] leading-snug">
                    {isEn ? activeSecretMeta.buffEn : activeSecretMeta.buffTh}
                  </p>
                </div>
              )}
            </div>

            {/* Clean Linked Goal Section Directly Below Status Bars */}
            {!activeCat.isSecret && activeGoal ? (
              <div
                className={`rounded-2xl p-3 space-y-2 border ${
                  activeCatCare?.isRunaway
                    ? 'bg-rose-50/55 dark:bg-rose-950/20 border-rose-300/70 dark:border-rose-700/50'
                    : 'bg-[#FAF8F4] dark:bg-white/[0.04] border-black/8 dark:border-white/10'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="text-[11px] font-medium text-[#5E6B63] dark:text-[#98A69D] flex items-center gap-1">
                      <Target className="w-3 h-3 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                      <span>
                        {activeCatCare?.isRunaway
                          ? isEn
                            ? 'Original Linked Goal'
                            : 'เป้าหมายเดิมที่ผูกไว้'
                          : isEn
                          ? 'Linked Goal'
                          : 'เป้าหมายที่ดูแลอยู่'}
                      </span>
                    </div>
                    <div className="text-sm font-semibold leading-snug mt-0.5 break-words">
                      {activeGoal.title}
                    </div>
                  </div>
                  <span className="text-xs font-mono-num font-bold text-[#2F6B4F] dark:text-[#7AC49D] whitespace-nowrap shrink-0 mt-0.5">
                    {activeGoalEligibility?.progressPct ?? 0}%
                  </span>
                </div>

                <div className="h-2 w-full rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#2F6B4F] transition-all duration-300"
                    style={{ width: `${activeGoalEligibility?.progressPct ?? 0}%` }}
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[11px] font-mono-num text-[#5E6B63] dark:text-[#98A69D]">
                  <span className="font-semibold text-[#1A2620] dark:text-[#EDF2EE]">
                    {formatPersonalGoalProgressLabel(activeGoal, dailyLogs, todayKey, isEn)}
                  </span>
                  <span>
                    {formatGoalFrequencyTarget(activeGoal, isEn, { prefix: 'target' })}
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[11px] font-mono-num text-[#5E6B63] dark:text-[#98A69D]">
                  <span>
                    {isEn ? 'Total: ' : 'สะสมรวม: '}
                    {activeGoal.currentProgress.toLocaleString(locale)} /{' '}
                    {activeGoal.totalTarget.toLocaleString(locale)} {getGoalDisplayUnit(activeGoal)}
                  </span>
                  <span>
                    {isEn ? `Due ${activeGoal.targetDate}` : `ครบกำหนด ${activeGoal.targetDate}`}
                  </span>
                </div>

                {activeCatCare?.isRunaway ? (
                  <div className="space-y-2 pt-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      {onScaleGoalTarget && (
                        <button
                          type="button"
                          onClick={() => {
                            const currentSpec = getGoalTargetSpec(activeGoal);
                            const nextTarget = Math.max(
                              1,
                              Math.min(
                                currentSpec.targetAmount - 1,
                                Math.floor(currentSpec.targetAmount * 0.8)
                              )
                            );
                            const nextSummary = formatGoalFrequencyTarget(activeGoal, isEn, {
                              prefix: 'none',
                              overrideAmount: nextTarget,
                            });
                            onScaleGoalTarget(activeGoal.id, 'down');
                            onActionToast?.(
                              isEn ? 'Goal eased (-20%)' : 'ปรับเป้าให้เบาลงแล้ว (-20%)',
                              isEn
                                ? `${activeGoal.title} · now ${nextSummary}`
                                : `${activeGoal.title} · เหลือ${nextSummary}`
                            );
                          }}
                          className="min-h-[40px] px-3.5 rounded-xl bg-white dark:bg-[#17211C] border border-black/15 dark:border-white/15 hover:border-[#2F6B4F] text-xs font-semibold text-[#1A2620] dark:text-[#EDF2EE] transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          <span>{isEn ? 'Ease (-20%)' : 'เบาลง'}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          if (onLogGoalProgress) {
                            const stepAmt = Math.max(
                              1,
                              activeGoal.miniHabitTarget ||
                                Math.min(activeGoal.dailyTarget || 1, 1)
                            );
                            onLogGoalProgress(activeGoal.id, stepAmt);
                            onActionToast?.(
                              isEn
                                ? `${activeCat.name} came back home!`
                                : `เรียกน้อง${activeCat.name}กลับบ้านแล้ว!`,
                              isEn
                                ? `Logged +${stepAmt} ${activeGoal.unit} on "${activeGoal.title}"`
                                : `บันทึก +${stepAmt} ${activeGoal.unit} ใน "${activeGoal.title}"`
                            );
                          } else {
                            onNavigateGoals(activeGoal.id);
                          }
                        }}
                        className="flex-1 min-h-[40px] px-3.5 rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Target className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {isEn
                            ? 'Log Progress / Call Home'
                            : 'เพิ่มความคืบหน้า / เรียกน้องกลับบ้าน'}
                        </span>
                      </button>
                    </div>

                    {onOpenGoalCompletion && (activeGoalEligibility?.progressPct ?? 0) >= 100 && (
                      <button
                        type="button"
                        onClick={() => onOpenGoalCompletion(activeGoal.id)}
                        className="w-full min-h-[38px] px-3.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Trophy className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {isEn
                            ? 'Renew / Hall of Fame'
                            : 'ต่ออายุเป้า / เก็บเข้า Hall of Fame'}
                        </span>
                      </button>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-black/6 dark:border-white/10">
                      <button
                        type="button"
                        onClick={() => onNavigateGoals(activeGoal.id)}
                        className="text-[11px] font-medium text-[#2F6B4F] dark:text-[#7AC49D] hover:underline cursor-pointer"
                      >
                        {isEn ? 'Open on Goals page →' : 'ไปดูที่หน้าเป้าหมาย →'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setCatDetailModalOpen(false);
                          onOpenOnboarding(
                            getCanonicalCatDimension(activeCat),
                            false,
                            null,
                            activeCat.id
                          );
                        }}
                        className="text-[11px] font-medium text-[#5E6B63] dark:text-[#98A69D] hover:text-[#1A2620] dark:hover:text-white hover:underline cursor-pointer"
                      >
                        {isEn ? 'Create new goal' : 'สร้างเป้าหมายใหม่'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={() => onNavigateGoals(activeCat.goalId)}
                      className="flex-1 min-h-[40px] px-4 rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Target className="w-3.5 h-3.5 shrink-0" />
                      <span>{isEn ? 'Log Goal Progress →' : 'ไปเพิ่มความคืบหน้า →'}</span>
                    </button>
                    {onOpenGoalCompletion && (activeGoalEligibility?.progressPct ?? 0) >= 100 && (
                      <button
                        type="button"
                        onClick={() => onOpenGoalCompletion(activeGoal.id)}
                        className="flex-1 min-h-[40px] px-3.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Trophy className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {isEn
                            ? 'Renew / Hall of Fame'
                            : 'ต่ออายุเป้า / เก็บเข้า Hall of Fame'}
                        </span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            ) : !activeCat.isSecret ? (
              <div className="rounded-2xl bg-[#FAF8F4] dark:bg-white/[0.04] border border-dashed border-[#2F6B4F]/30 dark:border-[#7AC49D]/30 p-3 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="text-[11px] font-medium text-[#5E6B63] dark:text-[#98A69D] flex items-center gap-1">
                      <Target className="w-3 h-3 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                      <span>{isEn ? 'Linked Goal' : 'เป้าหมายที่ดูแลอยู่'}</span>
                    </div>
                    <div className="text-sm font-semibold leading-snug mt-0.5 text-[#1A2620] dark:text-[#EDF2EE]">
                      {isEn
                        ? 'No linked goal yet (Tap to create a new goal)'
                        : 'ยังไม่ได้ผูกเป้าหมาย (กดสร้างเป้าหมายใหม่)'}
                    </div>
                  </div>
                  <span className="text-xs font-mono-num font-bold text-[#5E6B63] dark:text-[#98A69D] whitespace-nowrap shrink-0 mt-0.5">
                    0%
                  </span>
                </div>

                <div className="h-2 w-full rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                  <div className="h-full rounded-full bg-[#2F6B4F] transition-all duration-300" style={{ width: '0%' }} />
                </div>

                <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] leading-snug">
                  {isEn
                    ? `${activeCat.name} starts as a Kitten (0%) and grows with a brand-new goal you create.`
                    : `น้อง${activeCat.name}เริ่มต้นที่วัยลูกแมว (0%) และจะเติบโตตามความคืบหน้าจริงของเป้าหมายใหม่ที่คุณสร้าง`}
                </p>

                <button
                  type="button"
                  onClick={() => {
                    setCatDetailModalOpen(false);
                    onOpenOnboarding(getCanonicalCatDimension(activeCat), false, null, activeCat.id);
                  }}
                  className="w-full min-h-[40px] px-4 rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Target className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {isEn
                      ? `Create New Goal for ${activeCat.name}`
                      : `สร้างเป้าหมายใหม่ให้น้อง${activeCat.name}`}
                  </span>
                </button>

                {onBindGoalToCat && availableUnassignedGoalsForActiveCat.length > 0 && (
                  <div className="pt-1.5 border-t border-black/6 dark:border-white/10 space-y-1.5">
                    <div className="text-[11px] font-medium text-[#5E6B63] dark:text-[#98A69D]">
                      {isEn
                        ? 'Or link an unassigned unfinished goal:'
                        : 'หรือผูกกับเป้าหมายที่ยังทำไม่เสร็จและยังไม่มีน้องแมวดูแล:'}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {availableUnassignedGoalsForActiveCat.slice(0, 3).map((unassignedGoal) => {
                        const pct = getGoalProgressPercent(unassignedGoal);
                        return (
                          <button
                            key={unassignedGoal.id}
                            type="button"
                            onClick={() => {
                              const ok = onBindGoalToCat(activeCat.id, unassignedGoal.id);
                              if (ok) {
                                onActionToast?.(
                                  isEn ? 'Goal linked!' : 'ผูกเป้าหมายเรียบร้อยแล้ว',
                                  isEn
                                    ? `${activeCat.name} now cares for "${unassignedGoal.title}" (${pct}%)`
                                    : `น้อง${activeCat.name}เริ่มดูแล "${unassignedGoal.title}" (${pct}%) แล้ว`
                                );
                              }
                            }}
                            className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#17211C] border border-[#2F6B4F]/25 hover:border-[#2F6B4F] text-xs font-medium text-[#1A2620] dark:text-[#EDF2EE] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <span className="shrink-0">🎯</span>
                            <span className="leading-snug break-words text-left">{unassignedGoal.title}</span>
                            <span className="font-mono-num text-[11px] text-[#2F6B4F] dark:text-[#7AC49D]">
                              ({pct}%)
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            ) : null}

            {/* Home Room Selector placed cleanly at the bottom of the Cat Detail Modal */}
            {renderCatHomeRoomSelector(activeCat)}
          </section>
          )}
              </div>
            </div>
          )}
        </div>
      )}
          </React.Fragment>
        );
      })}

      {/* Compact 1-Line Expandable Level-Up Alert Bar */}
      {chubbyCatsNeedingPrompt.length > 0 && (() => {
        const visibleChallenges = showAllChallengePrompts
          ? chubbyCatsNeedingPrompt
          : chubbyCatsNeedingPrompt.slice(0, 2);

        return (
          <section
            aria-label={
              isEn ? 'Challenge Level-Up Advisor' : 'ผู้ช่วยแนะนำปรับระดับความท้าทาย'
            }
            className="rounded-2xl bg-[#FFFDF9] dark:bg-[#231B16] border border-[#E5D4C1] dark:border-[#3A2E26] overflow-hidden"
          >
            <button
              type="button"
              onClick={() => setAdvisorExpanded((prev) => !prev)}
              aria-expanded={advisorExpanded}
              className="w-full min-h-[42px] px-3.5 py-2 flex items-center justify-between gap-2 text-left hover:bg-[#FAF5EC]/70 dark:hover:bg-white/[0.03] transition-colors cursor-pointer"
            >
              <span className="text-xs font-semibold text-[var(--accent)] dark:text-[var(--accent-dark-text)] truncate">
                {isEn
                  ? `✨ ${chubbyCatsNeedingPrompt.length} goal${chubbyCatsNeedingPrompt.length > 1 ? 's' : ''} ready to level up — Tap to view`
                  : `✨ มีเป้าหมายพร้อมอัปเลเวล (${chubbyCatsNeedingPrompt.length}) — แตะเพื่อดู`}
              </span>
              {advisorExpanded ? (
                <ChevronUp className="w-4 h-4 text-[#8A705B] shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 text-[#8A705B] shrink-0" />
              )}
            </button>

            {advisorExpanded && (
              <div className="px-3.5 pb-3.5 pt-2 border-t border-[#E5D4C1]/70 dark:border-[#3A2E26] space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#6A5240] dark:text-[#C8B7A6] min-w-0 flex-1">
                    <TrendingUp className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                    <span className="break-words">
                      {isEn
                        ? `Level-Up Suggestions (${chubbyCatsNeedingPrompt.length})`
                        : `รายการเป้าหมายพร้อมอัปเลเวล (${chubbyCatsNeedingPrompt.length})`}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleSnoozeAllChallenges}
                    className="min-h-[30px] px-2.5 rounded-xl bg-[#FAF5EC] dark:bg-[#2B221C] border border-[#E5D4C1] dark:border-[#3A2E26] text-[11px] font-semibold text-[#7A5E48] dark:text-[#C8B7A6] hover:border-[var(--accent)] transition-colors inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Clock className="w-3 h-3 shrink-0" />
                    <span>{isEn ? 'Ask all later' : 'ไว้ถามทีหลังทั้งหมด'}</span>
                  </button>
                </div>

                <div className="space-y-2">
                  {visibleChallenges.map((chubbyCat) => {
                    const linkedGoal = goals.find((g) => g.id === chubbyCat.goalId);
                    return (
                      <UnifiedSwipeCard
                        key={chubbyCat.id}
                        language={language}
                        roundedClass="rounded-2xl"
                        animateExit
                        snoozeIcon="clock"
                        completeVariant="dismiss"
                        snoozeLabel={isEn ? 'Ask later ➡️' : 'ไว้ถามทีหลัง ➡️'}
                        completeLabel={isEn ? '⬅️ Skip round' : '⬅️ ข้ามรอบนี้'}
                        onSnoozeTomorrow={() => handleSnoozeChallengeCard(chubbyCat)}
                        onComplete={() => handleSkipChallengeRound(chubbyCat)}
                      >
                        <div className="relative rounded-2xl bg-[#FAF5EC] dark:bg-[#2B221C] border border-[#E5D4C1] dark:border-[#3A2E26] p-3 space-y-2">
                          <button
                            type="button"
                            onClick={() => handleSnoozeChallengeCard(chubbyCat)}
                            aria-label={isEn ? 'Snooze this suggestion' : 'ซ่อนคำแนะนำนี้ไว้ถามทีหลัง'}
                            className="absolute top-2 right-2 min-h-[28px] min-w-[28px] rounded-lg flex items-center justify-center text-[#8A705B] hover:text-[#4A3525] dark:hover:text-white transition-colors"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>

                          <div className="pr-7">
                            <div className="text-xs font-semibold text-[#4A3525] dark:text-[#F4ECE4] break-words">
                              {isEn
                                ? `${chubbyCat.name} is thriving! Level up "${linkedGoal?.title || chubbyCat.goalTitle}"?`
                                : `${chubbyCat.name} อ้วนตุ้ยนุ้ยแล้ว! ปรับเป้า "${linkedGoal?.title || chubbyCat.goalTitle}" เพิ่มไหม?`}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            {linkedGoal && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    onChallengeGoalUpgrade(linkedGoal.id);
                                    onActionToast?.(
                                      isEn
                                        ? 'Goal target leveled up +25%'
                                        : 'ปรับเป้าหมายท้าทายขึ้น +25% แล้ว',
                                      linkedGoal.title
                                    );
                                  }}
                                  className="min-h-[34px] px-3 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold whitespace-nowrap"
                                >
                                  {isEn ? 'Level Up +25%' : 'เพิ่มเป้า +25%'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onEditGoal(linkedGoal)}
                                  className="min-h-[34px] px-3 rounded-xl bg-[#FFFDF9] dark:bg-[#231B16] border border-[#E5D4C1] dark:border-[#3A2E26] text-xs font-medium text-[#4A3525] dark:text-[#F4ECE4] whitespace-nowrap"
                                >
                                  {isEn ? 'Edit Target' : 'ปรับเอง'}
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      </UnifiedSwipeCard>
                    );
                  })}
                </div>

                {chubbyCatsNeedingPrompt.length > 2 && (
                  <button
                    type="button"
                    onClick={() => setShowAllChallengePrompts((prev) => !prev)}
                    className="w-full min-h-[34px] rounded-xl bg-[#FAF5EC] dark:bg-[#2B221C] border border-[#E5D4C1] dark:border-[#3A2E26] text-xs font-semibold text-[var(--accent)] dark:text-[var(--accent-dark-text)] flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    {showAllChallengePrompts ? (
                      <>
                        <span>{isEn ? 'Collapse' : 'ย่อลง'}</span>
                        <ChevronUp className="w-3.5 h-3.5" />
                      </>
                    ) : (
                      <>
                        <span>
                          {isEn
                            ? `View all (${chubbyCatsNeedingPrompt.length})`
                            : `ดูทั้งหมด (${chubbyCatsNeedingPrompt.length})`}
                        </span>
                        <ChevronDown className="w-3.5 h-3.5" />
                      </>
                    )}
                  </button>
                )}
              </div>
            )}
          </section>
        );
      })()}
        </>
      )}
        </>
      )}

      {/* Shared Cat Room & Park Shop Modal (Single shared modal for both Private House & Shared Park) */}
      {showShopModal && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => {
            setShowShopModal(false);
            setSelectedShopItemId(null);
          }}
          role="dialog"
          aria-modal="true"
          aria-label={isEn ? 'Cat House Toy & Decor Shop' : 'ร้านค้า & แต่งห้องแมว'}
        >
          <div
            className="w-full sm:max-w-xl max-h-[88dvh] flex flex-col overflow-hidden bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/12 rounded-t-3xl sm:rounded-3xl shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Sticky Header (Drag Handle + Full Title + Coins + Compact Clock Icon + Close X) */}
            <div className="shrink-0 px-4 sm:px-6 pt-3.5 pb-3 border-b border-black/8 dark:border-white/10 space-y-2">
              <div className="w-10 h-1.5 rounded-full bg-black/15 dark:bg-white/20 mx-auto sm:hidden" />

              <div data-no-elderly-wrap="true" className="flex items-center justify-between gap-2">
                <h2 className="flex-1 min-w-0 text-base sm:text-lg font-semibold flex items-center gap-1.5">
                  <ShoppingBag className="w-4 h-4 text-[#B5721A] dark:text-[#F0B45A] shrink-0" />
                  <span className="whitespace-nowrap">{isEn ? 'Cat Shop' : 'ร้านค้า'}</span>
                  <span className="hidden sm:inline text-sm font-medium text-[#5E6B63] dark:text-[#98A69D] truncate">
                    · {isEn ? 'Home Decor' : 'ของแต่งบ้าน'}
                  </span>
                </h2>
                <div data-no-elderly-wrap="true" className="inline-flex items-center gap-1.5 shrink-0">
                  <div
                    data-senior-keep-size="true"
                    className="inline-flex items-center gap-1 text-xs font-mono-num font-semibold text-[#9A6012] dark:text-[#F0B45A] bg-[#FFF6E6] dark:bg-[#2B2314] border border-[#D99B38]/35 px-2.5 py-1.5 rounded-xl whitespace-nowrap"
                  >
                    <Coins className="w-3.5 h-3.5 shrink-0" />
                    <span data-senior-keep-size="true">{availableMilestoneCoins.toLocaleString(locale)}</span>
                  </div>
                  {onOpenRewardHistory && (
                    <button
                      type="button"
                      data-elderly-compact="true"
                      data-senior-keep-size="true"
                      onClick={() => onOpenRewardHistory('coins')}
                      aria-label={isEn ? 'Coin & Treat History' : 'ประวัติเหรียญและขนมแมว'}
                      title={isEn ? 'Coin & Treat History' : 'ประวัติเหรียญและขนมแมว'}
                      className="min-h-[34px] min-w-[34px] w-[34px] h-[34px] rounded-xl bg-[#F4F8F5] dark:bg-[#1A2B22] border border-[#CFE2D6] dark:border-[#2C4637] text-[#23593E] dark:text-[#86CEA6] hover:bg-[#E7F3EC] dark:hover:bg-[#21362A] inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                    >
                      <History className="w-4 h-4 shrink-0" />
                    </button>
                  )}
                  <button
                    type="button"
                    data-elderly-compact="true"
                    onClick={() => {
                      setShowShopModal(false);
                      setSelectedShopItemId(null);
                    }}
                    aria-label={isEn ? 'Close shop' : 'ปิดร้านค้า'}
                    className="min-h-[34px] min-w-[34px] w-[34px] h-[34px] rounded-xl flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Single-layer Scrollable Content Body */}
            <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6 pb-safe space-y-4">
            {shopFeedback && isPro && (
              <div className="px-3.5 py-2.5 rounded-xl bg-[#2F6B4F]/10 text-[#2F6B4F] dark:text-[#7AC49D] text-xs font-medium flex items-center justify-between gap-2">
                <span>{shopFeedback}</span>
              </div>
            )}

            <div
              className={`relative space-y-4 ${
                !isPro ? 'max-h-[380px] overflow-hidden rounded-2xl' : ''
              }`}
            >
              {/* 21-Item Visual Grid (blurred teaser for Free users) */}
              <div
                data-senior-shop-grid="true"
                aria-hidden={!isPro}
                className={`grid grid-cols-3 sm:grid-cols-4 gap-2 sm:gap-2.5 ${
                  !isPro ? 'blur-md pointer-events-none select-none opacity-85' : ''
                }`}
              >
                {CAT_ROOM_SHOP_ITEMS.map((item) => {
                  const isOwned = ownedRoomItems.includes(item.id);
                  const isPlacedRoom = placedRoomItems.includes(item.id);
                  const isPlacedPark = placedParkItems.includes(item.id);
                  const isPlacedAnywhere = isPlacedRoom || isPlacedPark;
                  const canAfford = availableMilestoneCoins >= item.priceCoins;
                  const isInspected = selectedShopItemId === item.id;
                  const itemName = isEn ? item.nameEn : item.nameTh;
                  const dedicatedScene = getItemDedicatedScene(item.id);
                  const sceneUnlocked = isDedicatedSceneUnlocked(dedicatedScene);
                  const sceneLabel = getSceneLabel(dedicatedScene);
                  const isLockedForPurchase = !isOwned && !sceneUnlocked;

                  return (
                    <button
                      key={item.id}
                      type="button"
                      tabIndex={isPro ? 0 : -1}
                      data-senior-shop-item="true"
                      onClick={() => isPro && setSelectedShopItemId(item.id)}
                      className={`relative rounded-2xl border px-1.5 py-2 flex flex-col items-center justify-center gap-1 text-center transition-all active:scale-[0.98] min-h-[100px] ${
                        isInspected && isPro
                          ? 'ring-2 ring-[#2F6B4F] border-[#2F6B4F] bg-[#2F6B4F]/10'
                          : isLockedForPurchase
                          ? 'bg-black/[0.025] dark:bg-white/[0.02] border-dashed border-black/12 dark:border-white/12 opacity-75 hover:opacity-100'
                          : isPlacedAnywhere
                          ? 'bg-[#2F6B4F]/8 border-[#2F6B4F]/40 dark:bg-[#2F6B4F]/18'
                          : isOwned
                          ? 'bg-[#FAF8F4] dark:bg-white/[0.05] border-[#2F6B4F]/25'
                          : canAfford
                          ? 'bg-[#FAF8F4]/70 dark:bg-white/[0.02] border-black/8 dark:border-white/10 hover:border-[#B5721A]/50'
                          : 'bg-transparent border-black/8 dark:border-white/10 opacity-75 hover:opacity-100'
                      }`}
                      aria-label={`${itemName} (${sceneLabel})`}
                    >
                      <ShopItemIllustration itemId={item.id} size={56} />
                      <span className="text-xs font-semibold leading-tight break-words w-full">
                        {itemName}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Free Blurred Teaser Overlay Card */}
              {!isPro && (
                <div className="absolute inset-0 z-10 flex items-center justify-center p-3 sm:p-5">
                  <div className="w-full max-w-sm rounded-3xl bg-white/95 dark:bg-[#17211C]/95 backdrop-blur-md border border-[#D99B38]/55 shadow-2xl p-5 text-center space-y-3">
                    <div className="w-12 h-12 rounded-2xl bg-amber-500/15 text-[#B5721A] dark:text-[#F0B45A] flex items-center justify-center mx-auto">
                      <Lock className="w-6 h-6" />
                    </div>
                    <h3 className="text-base font-bold text-[#1A2620] dark:text-[#F4ECE4]">
                      {isEn
                        ? 'Unlock Cat Shop with Cattery Pro'
                        : '🔒 ปลดล็อกร้านค้าด้วย Cattery Pro'}
                    </h3>
                    <p className="text-xs sm:text-sm text-[#5E6B63] dark:text-[#B8C7BE] leading-relaxed break-words">
                      {isEn
                        ? `You've earned ${availableMilestoneCoins.toLocaleString('en-US')} coins — upgrade to Pro to view and unlock Cat House decor`
                        : `คุณมีเหรียญสะสมแล้ว ${availableMilestoneCoins.toLocaleString('th-TH')} เหรียญ — อัปเกรด Pro เพื่อเปิดดูและแลกซื้อของแต่งบ้านแมว`}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Selected Shop Item Inspector (Pro) OR Upgrade CTA (Free) */}
            {!isPro ? (
              <div className="sticky bottom-0 pt-2 pb-1 bg-gradient-to-t from-white via-white/95 to-transparent dark:from-[#17211C] dark:via-[#17211C]/95">
                <button
                  type="button"
                  onClick={() => {
                    setShowShopModal(false);
                    setSelectedShopItemId(null);
                    onRequestPro?.('shop');
                  }}
                  className="w-full min-h-[48px] px-5 rounded-2xl bg-gradient-to-r from-[#B5721A] to-[#D99B38] hover:from-[#965C12] hover:to-[#C0862A] text-white text-sm font-bold shadow-md inline-flex items-center justify-center gap-2 transition-all active:scale-[0.99] cursor-pointer"
                >
                  <Crown className="w-4 h-4 shrink-0" />
                  <span>{isEn ? 'Upgrade to Cattery Pro' : 'อัปเกรด Cattery Pro'}</span>
                </button>
              </div>
            ) : (() => {
              const activeItem =
                CAT_ROOM_SHOP_ITEMS.find((i) => i.id === selectedShopItemId) ||
                CAT_ROOM_SHOP_ITEMS[0];
              if (!activeItem) return null;
              const isOwned = ownedRoomItems.includes(activeItem.id);
              const isPlacedRoom = placedRoomItems.includes(activeItem.id);
              const isPlacedPark = placedParkItems.includes(activeItem.id);
              const canAfford = availableMilestoneCoins >= activeItem.priceCoins;
              const itemName = isEn ? activeItem.nameEn : activeItem.nameTh;
              const itemDesc = isEn ? activeItem.descEn : activeItem.descTh;
              const dedicatedScene = getItemDedicatedScene(activeItem.id);
              const sceneUnlocked = isDedicatedSceneUnlocked(dedicatedScene);
              const sceneUnlockAt = getDedicatedSceneUnlockThreshold(dedicatedScene);
              const sceneEmoji = getSceneEmoji(dedicatedScene);
              const sceneLabel = getSceneLabel(dedicatedScene);

              return (
                <div className="rounded-2xl bg-[#FAF8F4] dark:bg-white/[0.04] border border-black/8 dark:border-white/10 p-3.5 sm:p-4 space-y-3">
                  <div data-senior-shop-detail="true" className="flex items-start gap-2.5 sm:gap-3">
                    <div className="w-14 h-14 sm:w-16 sm:h-16 p-1 rounded-2xl bg-white dark:bg-[#17211C] border border-black/6 dark:border-white/10 flex items-center justify-center overflow-hidden shrink-0">
                      <ShopItemIllustration itemId={activeItem.id} size={52} />
                    </div>
                    <div data-senior-shop-info="true" className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <h3 className="text-sm sm:text-base font-semibold break-words leading-snug">{itemName}</h3>
                        {!isOwned && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-500/12 text-xs font-mono-num font-semibold text-[#9A6012] dark:text-[#F0B45A] shrink-0">
                            <Coins className="w-3 h-3 shrink-0" />
                            <span>
                              {isEn
                                ? `${activeItem.priceCoins} coins`
                                : `${activeItem.priceCoins} เหรียญ`}
                            </span>
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 w-full">
                        <span
                          data-senior-shop-room-badge="true"
                          data-senior-keep-size="true"
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-semibold ${
                            sceneUnlocked
                              ? 'bg-[#2F6B4F]/10 text-[#2F6B4F] dark:text-[#7AC49D]'
                              : 'bg-amber-500/15 text-amber-800 dark:text-amber-200'
                          }`}
                        >
                          <span aria-hidden="true">{sceneUnlocked ? sceneEmoji : '🔒'}</span>
                          <span>
                            {isEn ? `Dedicated Scene: ${sceneLabel}` : `ฉากประจำ: ${sceneLabel}`}
                          </span>
                          {!sceneUnlocked && (
                            <span className="font-mono-num opacity-80">
                              ({unlockedPersonalCount}/{sceneUnlockAt})
                            </span>
                          )}
                        </span>
                      </div>
                      <p
                        data-senior-shop-desc="true"
                        className="text-xs text-[#5E6B63] dark:text-[#98A69D] leading-relaxed break-words"
                      >
                        {itemDesc}
                      </p>
                    </div>
                  </div>

                  {isOwned ? (
                    <div className="space-y-2">
                      <div className="text-[11px] font-semibold text-[#5E6B63] dark:text-[#98A69D]">
                        {isEn ? 'Choose where to display:' : 'เลือกสถานที่ที่จะวางตกแต่ง:'}
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          disabled={!sceneUnlocked && !isPlacedRoom}
                          onClick={() => {
                            if (!sceneUnlocked && !isPlacedRoom) return;
                            const willPlace = !isPlacedRoom;
                            onTogglePlaceRoomItem?.(activeItem.id);
                            if (willPlace) {
                              setFocusSceneRequest({ scene: dedicatedScene, tick: Date.now() });
                              triggerRoomSparkle(activeItem.id);
                              onActionToast?.(
                                isEn
                                  ? `Placed ${itemName} in ${sceneLabel}`
                                  : `วาง "${itemName}" ใน${sceneLabel}แล้ว`
                              );
                            } else {
                              onActionToast?.(
                                isEn
                                  ? `Removed ${itemName} from ${sceneLabel}`
                                  : `เก็บ "${itemName}" ออกจาก${sceneLabel}แล้ว`
                              );
                            }
                          }}
                          className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold border transition-colors flex items-center justify-center gap-1.5 ${
                            !sceneUnlocked && !isPlacedRoom
                              ? 'bg-black/5 dark:bg-white/5 text-[#5E6B63] dark:text-[#98A69D] border-black/10 dark:border-white/10 opacity-70 cursor-not-allowed'
                              : isPlacedRoom
                              ? 'bg-[#2F6B4F] text-white border-[#2F6B4F]'
                              : 'bg-white dark:bg-[#17211C] text-[#1A2620] dark:text-[#EDF2EE] border-black/12 dark:border-white/15 hover:border-[#2F6B4F]/60'
                          }`}
                        >
                          <span>{sceneUnlocked ? sceneEmoji : '🔒'}</span>
                          <span className="truncate">
                            {isPlacedRoom ? `${sceneLabel} ✓` : sceneLabel}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            const MAX_SHARED_PARK_ITEMS = 5;
                            const willPlace = !isPlacedPark;
                            if (willPlace && placedParkItems.length >= MAX_SHARED_PARK_ITEMS) {
                              const limitMsg = isEn
                                ? `Shared Park can hold up to ${MAX_SHARED_PARK_ITEMS} items. Please remove an existing item first.`
                                : `วางของตกแต่งในสวนส่วนกลางได้สูงสุด ${MAX_SHARED_PARK_ITEMS} ชิ้น กรุณาถอดชิ้นเดิมออกก่อนวางชิ้นใหม่นะ 🌳`;
                              setShopFeedback(limitMsg);
                              setTimeout(() => setShopFeedback(''), 4200);
                              onActionToast?.(
                                isEn ? 'Shared Park is full (5/5)' : 'สวนส่วนกลางวางครบ 5 ชิ้นแล้ว',
                                isEn ? 'Remove an existing item first' : 'กรุณาถอดชิ้นเดิมออกก่อนวางชิ้นใหม่'
                              );
                              return;
                            }
                            onTogglePlaceParkItem?.(activeItem.id);
                            if (willPlace) {
                              onActionToast?.(
                                isEn
                                  ? `Placed ${itemName} in Shared Park (${placedParkItems.length + 1}/${MAX_SHARED_PARK_ITEMS})`
                                  : `วาง "${itemName}" ในสวนส่วนกลางแล้ว (${placedParkItems.length + 1}/${MAX_SHARED_PARK_ITEMS}) 🌳`
                              );
                            } else {
                              onActionToast?.(
                                isEn
                                  ? `Removed ${itemName} from Shared Park`
                                  : `เก็บ "${itemName}" ออกจากสวนส่วนกลางแล้ว`
                              );
                            }
                          }}
                          className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold border transition-colors flex items-center justify-center gap-1.5 ${
                            isPlacedPark
                              ? 'bg-[#2F6B4F] text-white border-[#2F6B4F]'
                              : placedParkItems.length >= 5
                              ? 'bg-black/[0.03] dark:bg-white/[0.04] text-[#5E6B63] dark:text-[#98A69D] border-black/10 dark:border-white/12 hover:border-amber-500/50'
                              : 'bg-white dark:bg-[#17211C] text-[#1A2620] dark:text-[#EDF2EE] border-black/12 dark:border-white/15 hover:border-[#2F6B4F]/60'
                          }`}
                        >
                          <span>🌳</span>
                          <span className="whitespace-nowrap">
                            {isPlacedPark
                              ? isEn
                                ? `Shared Park ✓ (${placedParkItems.length}/5)`
                                : `สวนส่วนกลาง ✓ (${placedParkItems.length}/5)`
                              : isEn
                              ? `Shared Park (${placedParkItems.length}/5)`
                              : `สวนส่วนกลาง (${placedParkItems.length}/5)`}
                          </span>
                        </button>
                      </div>
                    </div>
                  ) : !sceneUnlocked ? (
                    <button
                      type="button"
                      disabled
                      className="w-full min-h-[44px] px-3 rounded-xl text-xs sm:text-sm font-semibold bg-black/6 dark:bg-white/6 text-[#5E6B63] dark:text-[#98A69D] border border-dashed border-black/12 dark:border-white/12 opacity-85 cursor-not-allowed inline-flex items-center justify-center gap-1.5"
                    >
                      <span>🔒</span>
                      <span>
                        {isEn
                          ? `Unlock ${sceneLabel} first (${unlockedPersonalCount}/${sceneUnlockAt})`
                          : `ปลดล็อกฉาก${sceneLabel}ก่อน (${unlockedPersonalCount}/${sceneUnlockAt})`}
                      </span>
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
                            ? `Bought "${itemName}"! Placed in ${sceneLabel}.`
                            : `ซื้อ "${itemName}" เรียบร้อยแล้ว! วางใน${sceneLabel}ให้น้องแมวแล้วนะ`;
                          setShopFeedback(feedbackMsg);
                          setTimeout(() => setShopFeedback(''), 4200);
                          setShowShopModal(false);
                          setSelectedShopItemId(null);
                          setFocusSceneRequest({ scene: dedicatedScene, tick: Date.now() });
                          triggerRoomSparkle(activeItem.id);
                          onActionToast?.(
                            isEn ? `Purchased ${itemName}! ✨` : `ซื้อ "${itemName}" สำเร็จ! ✨`,
                            isEn
                              ? `Placed in ${sceneLabel}`
                              : `เด้งไปวางใน${sceneLabel}พร้อมประกายปิ๊งๆ แล้ว`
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
        </div>
      )}

      {/* Family Members Mood & Rest Day Status Modal */}
      <FamilyMembersStatusModal
        isOpen={showFamilyMembersModal}
        onClose={() => setShowFamilyMembersModal(false)}
        familyRoom={familyRoom}
        currentFamilyUid={currentFamilyUid}
        todayKey={todayKey}
        language={language}
        onSendFamilyCheer={onSendFamilyCheer}
        onOpenFamilyManage={onOpenFamilyManage}
      />
    </div>
  );
};
