import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Award,
  BarChart3,
  BookOpen,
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
  Home,
  Lock,
  Maximize2,
  Minimize2,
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
  getCatCoatMeta,
  getCatPlumpness,
  getCatStageInfo,
  getHallOfFameEligibility,
  isCatChubby,
  pickUniqueCatName,
  rollRandomCatCoat,
} from '../data/dimensions';
import { getT } from '../data/i18n';
import { FOOD_PORTIONS, type FeedPortionType } from '../hooks/useJournalStore';
import type {
  AppLanguage,
  CatCoat,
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
  computeCoopGoalCatStats,
  getFamilyGoalCatCareKey,
  getRoomCoopStats,
} from '../services/familySyncService';
import { getLogicalTodayKey } from '../utils/logicalDate';
import { CatComparisonWorkspace } from './CatComparisonWorkspace';
import { CatLivingRoom } from './CatLivingRoom';
import { CatSvg, type CatAnimState } from './CatSvg';
import { UnifiedSwipeCard } from './UnifiedSwipeCard';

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
  onRenameCat: (catId: string, name: string) => void;
  onChallengeGoalUpgrade: (goalId: string) => void;
  onDismissChubbyChallenge: (catId: string) => void;
  onBuyRoomItem?: (itemId: string) => boolean;
  onTogglePlaceRoomItem?: (itemId: string) => void;
  onTogglePlaceParkItem?: (itemId: string) => void;
  onEditGoal: (goal: Goal) => void;
  onNavigateGoals: (goalId?: string) => void;
  onOpenOnboarding: (dimension?: LifeDimension) => void;
  onShareCat?: (cat: CompanionCat) => void;
  onActionToast?: (title: string, detail?: string) => void;
  onMoveCatPosition?: (
    catId: string,
    scene: 'room' | 'garden' | 'bedroom',
    xPercent: number,
    bottomPx: number
  ) => void;
  onResetCatPositions?: (scene: 'room' | 'garden' | 'bedroom') => void;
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
  onCareFamilyCat?: (secretId: SecretCatId, action: 'pet' | 'treat') => Promise<void>;
  onCareFamilyGoalCat?: (goalId: string, action: 'pet' | 'treat') => Promise<void>;
  onUpdateFamilyGoalCat?: (
    goalId: string,
    patch: { catName?: string; catCoat?: CatCoat }
  ) => Promise<void>;
  onOpenFamilyGoalOnboarding?: () => void;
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
    case 'donut_bed':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <ellipse cx="32" cy="52" rx="22" ry="4" fill="#00000014" />
          <ellipse cx="32" cy="39" rx="22" ry="12" fill="#F3C5A2" stroke="#A66B44" strokeWidth="2" />
          <ellipse cx="32" cy="38" rx="12" ry="6" fill="#FFF3E6" stroke="#C6895E" strokeWidth="1.6" />
        </svg>
      );
    case 'ceramic_bowl':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <ellipse cx="22" cy="48" rx="12" ry="3.5" fill="#00000014" />
          <ellipse cx="44" cy="48" rx="12" ry="3.5" fill="#00000014" />
          <rect x="10" y="34" width="22" height="12" rx="6" fill="#73A8C8" stroke="#366582" strokeWidth="2" />
          <ellipse cx="21" cy="35" rx="9" ry="3" fill="#C97E4B" />
          <rect x="34" y="34" width="22" height="12" rx="6" fill="#89C2B3" stroke="#2F6B5D" strokeWidth="2" />
          <ellipse cx="45" cy="35" rx="9" ry="3" fill="#BCE3F7" />
        </svg>
      );
    case 'air_plant':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <ellipse cx="32" cy="54" rx="15" ry="3.5" fill="#00000014" />
          <polygon points="20,36 44,36 40,52 24,52" fill="#EFE4D2" stroke="#8C735B" strokeWidth="2" />
          <path d="M26 36 C19 20 23 11 28 24 C30 9 35 10 34 26 C40 13 45 20 36 36 Z" fill="#4E9465" stroke="#28593B" strokeWidth="1.8" />
        </svg>
      );
    case 'soft_rug':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <ellipse cx="32" cy="50" rx="23" ry="4" fill="#00000014" />
          <rect x="10" y="26" width="44" height="22" rx="11" fill="#F8DFC8" stroke="#C7926A" strokeWidth="2" strokeDasharray="5 3" />
          <circle cx="24" cy="37" r="3" fill="#E8A988" />
          <circle cx="32" cy="37" r="3" fill="#E8A988" />
          <circle cx="40" cy="37" r="3" fill="#E8A988" />
        </svg>
      );
    case 'photo_frame':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <rect x="12" y="16" width="40" height="32" rx="5" fill="#FFFDF8" stroke="#9C734B" strokeWidth="2.6" />
          <circle cx="26" cy="32" r="6" fill="#E89A9D" />
          <circle cx="38" cy="32" r="6" fill="#F4A656" />
          <path d="M28 40 Q32 43 36 40" stroke="#7A5233" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'scratch_post':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <ellipse cx="32" cy="54" rx="18" ry="3.5" fill="#00000014" />
          <rect x="16" y="46" width="32" height="7" rx="3" fill="#A67C52" stroke="#5E4028" strokeWidth="2" />
          <rect x="27" y="18" width="10" height="28" fill="#DFC394" stroke="#5E4028" strokeWidth="2" />
          <ellipse cx="32" cy="18" rx="13" ry="4.5" fill="#E9C79B" stroke="#5E4028" strokeWidth="2" />
        </svg>
      );
    case 'bookshelf':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <rect x="14" y="12" width="36" height="42" rx="4" fill="#B5835A" stroke="#6E472B" strokeWidth="2" />
          <line x1="16" y1="26" x2="48" y2="26" stroke="#6E472B" strokeWidth="2" />
          <line x1="16" y1="40" x2="48" y2="40" stroke="#6E472B" strokeWidth="2" />
          <rect x="19" y="16" width="6" height="9" fill="#D97757" />
          <rect x="27" y="17" width="6" height="8" fill="#5D9B7E" />
          <rect x="35" y="15" width="7" height="10" fill="#E8B95B" />
          <rect x="21" y="30" width="7" height="9" fill="#6F8F7D" />
          <rect x="31" y="31" width="7" height="8" fill="#D58FA3" />
        </svg>
      );
    case 'window_hammock':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <line x1="14" y1="16" x2="10" y2="38" stroke="#8C6239" strokeWidth="2" />
          <line x1="50" y1="16" x2="54" y2="38" stroke="#8C6239" strokeWidth="2" />
          <circle cx="14" cy="16" r="3" fill="#9FD7EC" stroke="#4D8FA8" strokeWidth="1.5" />
          <circle cx="50" cy="16" r="3" fill="#9FD7EC" stroke="#4D8FA8" strokeWidth="1.5" />
          <path d="M10 38 Q32 52 54 38 L48 30 Q32 40 16 30 Z" fill="#F2DEC4" stroke="#9B7550" strokeWidth="2" />
        </svg>
      );
    case 'teepee_tent':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <ellipse cx="32" cy="54" rx="20" ry="3.5" fill="#00000014" />
          <polygon points="32,12 12,52 52,52" fill="#F7EBD7" stroke="#A67C52" strokeWidth="2" />
          <polygon points="32,28 22,52 42,52" fill="#634832" />
          <line x1="27" y1="8" x2="37" y2="16" stroke="#8C6239" strokeWidth="2.2" />
          <line x1="37" y1="8" x2="27" y2="16" stroke="#8C6239" strokeWidth="2.2" />
        </svg>
      );
    case 'garden_swing':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <line x1="16" y1="14" x2="10" y2="52" stroke="#7A5233" strokeWidth="2.5" />
          <line x1="48" y1="14" x2="54" y2="52" stroke="#7A5233" strokeWidth="2.5" />
          <line x1="12" y1="14" x2="52" y2="14" stroke="#7A5233" strokeWidth="3" />
          <line x1="22" y1="16" x2="22" y2="38" stroke="#B6936B" strokeWidth="1.8" />
          <line x1="42" y1="16" x2="42" y2="38" stroke="#B6936B" strokeWidth="1.8" />
          <rect x="18" y="37" width="28" height="8" rx="3" fill="#D59A66" stroke="#7A4E2A" strokeWidth="1.8" />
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
  dailyLogs = {},
  totalCatPets = 0,
  foodUnits,
  points,
  availableMilestoneCoins = 0,
  ownedRoomItems = [],
  placedRoomItems = [],
  placedParkItems = [],
  language = 'th',
  onFeedCat,
  onPetCat,
  onRenameCat,
  onChallengeGoalUpgrade,
  onDismissChubbyChallenge,
  onBuyRoomItem,
  onTogglePlaceRoomItem,
  onTogglePlaceParkItem,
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
  familyRoom = null,
  currentFamilyUid: _currentFamilyUid = '',
  familyParkCelebration = null,
  onOpenFamilyManage,
  onCareFamilyCat,
  onCareFamilyGoalCat,
  onUpdateFamilyGoalCat,
  onOpenFamilyGoalOnboarding,
}) => {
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
  const [parkReaction, setParkReaction] = useState<{ id: string; text: string } | null>(null);
  const [spontaneousParkAction, setSpontaneousParkAction] = useState<{
    key: string;
    anim: CatAnimState;
  } | null>(null);
  const [dismissedCelebrationId, setDismissedCelebrationId] = useState<number | null>(null);

  const activeParkCelebration =
    familyParkCelebration &&
    familyParkCelebration.id !== dismissedCelebrationId &&
    Date.now() - familyParkCelebration.timestamp < 120_000
      ? familyParkCelebration
      : null;
  const [sanctuaryTab, setSanctuaryTab] = useState<'active' | 'overview' | 'hallOfFame' | 'catdex'>('active');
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
  const [pettedRoomCatId, setPettedRoomCatId] = useState<string | null>(null);
  const [reactionText, setReactionText] = useState<string>('');
  const [foodDeltaBadge, setFoodDeltaBadge] = useState<{ id: number; amount: number } | null>(null);
  const [catCardMode, setCatCardMode] = useState<'compact' | 'large'>('compact');
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState('');
  const [highlightedFeedCatId, setHighlightedFeedCatId] = useState<string | null>(null);
  const focusScrollTimerRef = useRef<number | null>(null);
  const focusAnimTimerRef = useRef<number | null>(null);
  const focusHighlightTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (focusScrollTimerRef.current) window.clearTimeout(focusScrollTimerRef.current);
      if (focusAnimTimerRef.current) window.clearTimeout(focusAnimTimerRef.current);
      if (focusHighlightTimerRef.current) window.clearTimeout(focusHighlightTimerRef.current);
    };
  }, []);

  // Auto-select, switch to Personal Sanctuary or Family Park, expand details & highlight feed bar for a newly revealed/returned cat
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
    if (highlightedFeedCatId === activeCat.id) {
      setHighlightedFeedCatId(null);
    }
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
      badgeSeqRef.current += 1;
      const badgeId = Date.now() * 1000 + (badgeSeqRef.current % 1000);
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
    badgeSeqRef.current += 1;
    const badgeId = Date.now() * 1000 + (badgeSeqRef.current % 1000);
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

  const familyCoopStats = useMemo(() => getRoomCoopStats(familyRoom), [familyRoom]);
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
    mode: 'tap' | 'pet' | 'treat'
  ): string => {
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
    action: 'pet' | 'treat'
  ) => {
    if (!onCareFamilyGoalCat) return;
    if (action === 'treat' && sharedTreats < FAMILY_PARK_TREAT_COST) {
      setFamilyGoalCareFeedback({
        goalId: goal.id,
        anim: 'idle',
        text: isEn
          ? `Need ${FAMILY_PARK_TREAT_COST} shared treats — log family goal progress to earn more!`
          : `ขนมส่วนกลางยังไม่พอ (ใช้ ${FAMILY_PARK_TREAT_COST} ชิ้น) — บันทึกเป้าหมายร่วมเพื่อสะสมขนมเพิ่มนะ!`,
      });
      return;
    }
    await onCareFamilyGoalCat(goal.id, action);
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
        const pct = g.totalTarget > 0 ? (g.currentProgress / g.totalTarget) * 100 : 0;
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
      const reflectionDays = logs.filter(
        (l) => l.moodScore != null || Boolean(l.bedtimeStory && l.bedtimeStory.trim().length > 0)
      ).length;
      return {
        cur: Math.min(14, reflectionDays),
        max: 14,
        unit: isEn ? 'days' : 'วัน',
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
        pose: ParkPoseSpot;
      };

  const parkCats = useMemo<ParkCatItem[]>(() => {
    if (!familyRoom) return [];
    // Well-spaced outdoor park poses mirroring CatLivingRoom (stone path stroll, wooden bench nap, sunlit grass belly-up, playing, grooming, ear scratching, jumping)
    const goalPoses: ParkPoseSpot[] = [
      { left: 24, bottom: 26, activity: 'walking', roam: true },
      { left: 53, bottom: 39, activity: 'sleepingCurled' },
      { left: 79, bottom: 26, activity: 'playing' },
      { left: 37, bottom: 11, activity: 'grooming' },
      { left: 67, bottom: 12, activity: 'scratchingEar' },
      { left: 17, bottom: 46, activity: 'sleepingBellyUp' },
      { left: 84, bottom: 45, activity: 'lickingBody' },
      { left: 50, bottom: 8, activity: 'jumping' },
    ];
    const secretPoses: ParkPoseSpot[] = [
      { left: 35, bottom: 47, activity: 'playing' },
      { left: 68, bottom: 47, activity: 'grooming' },
      { left: 50, bottom: 22, activity: 'walking', roam: true },
    ];

    const items: ParkCatItem[] = [];
    const sharedGoals = familyRoom.sharedGoals || [];
    const nowMs = Date.now();

    sharedGoals.slice(0, 8).forEach((goal, idx) => {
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

      const pose = goalPoses[idx % goalPoses.length];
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
      const pose = secretPoses[idx % secretPoses.length];
      const name = isEn ? meta.nameEn : meta.nameTh;
      items.push({
        kind: 'secret',
        key: `secret-${sid}`,
        secretId: sid,
        coat: meta.baseCoat,
        catName: name,
        label: `✨ ${name}`,
        pose,
      });
    });

    return items;
  }, [familyRoom, familyCoopStats.sharedCatCare, unlockedFamilySecretSet, isEn]);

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

  const selectedFamilyGoal = useMemo(
    () =>
      selectedFamilyGoalId
        ? (familyRoom?.sharedGoals || []).find((g) => g.id === selectedFamilyGoalId) || null
        : null,
    [familyRoom?.sharedGoals, selectedFamilyGoalId]
  );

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
    <div className="space-y-6">
      {/* Clean Cat Sanctuary Header + Compact Personal / Family Park Switcher */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-2xl font-semibold">
            {sanctuaryScope === 'family'
              ? isEn
                ? 'Public Family Cat Park'
                : 'สวนแมวส่วนกลาง'
              : isEn
              ? 'My Cat Sanctuary'
              : 'บ้านแมวของฉัน'}
          </h1>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div
              role="group"
              aria-label={isEn ? 'Personal or Family cat park' : 'สลับบ้านแมวส่วนตัวและสวนแมวส่วนกลาง'}
              className="inline-flex items-center gap-1 p-1 rounded-xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 shrink-0"
            >
              <button
                type="button"
                onClick={() => setSanctuaryScope('personal')}
                className={`min-h-[32px] px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap transition-colors ${
                  sanctuaryScope === 'personal'
                    ? 'bg-[#2F6B4F] text-white'
                    : 'text-[#5E6B63] dark:text-[#98A69D] hover:text-[#1A2620] dark:hover:text-white'
                }`}
              >
                <span>👤</span>
                <span>{isEn ? 'Personal' : 'บ้านแมวส่วนตัว'}</span>
              </button>
              <button
                type="button"
                onClick={() => setSanctuaryScope('family')}
                className={`min-h-[32px] px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap transition-colors ${
                  sanctuaryScope === 'family'
                    ? 'bg-[#2F6B4F] text-white'
                    : 'text-[#5E6B63] dark:text-[#98A69D] hover:text-[#1A2620] dark:hover:text-white'
                }`}
              >
                <span>🌳</span>
                <span>{isEn ? 'Family Park' : 'สวนแมวส่วนกลาง'}</span>
              </button>
            </div>
          </div>
        </div>
        <p className="text-sm text-[#5E6B63] dark:text-[#98A69D]">
          {sanctuaryScope === 'family'
            ? isEn
              ? 'An outdoor green park where your Family Co-op Goal cats and unlocked Family Secret Cats stroll together. Tap any cat to pet or share treats!'
              : 'สวนสาธารณะกลางแจ้งที่น้องแมวจากเป้าหมายร่วมครอบครัวและแมวซีเคร็ตมาเดินเล่นด้วยกัน แตะตัวน้องแมวเพื่อลูบหัวหรือป้อนขนมส่วนกลางได้เลย'
            : isEn
            ? 'Each goal earns food exclusively for its companion cat — tap or swipe below to care for them.'
            : 'แต้มอาหารจากแต่ละเป้าหมายจะเก็บแยกเฉพาะตัวแมวของเป้าหมายนั้น แตะหรือปัดการ์ดด้านล่างเพื่อดูแลน้องได้เลย'}
        </p>
      </div>

      {sanctuaryScope === 'family' ? (
        <section className="space-y-4">
          {!familyRoom ? (
            <div className="rounded-3xl bg-gradient-to-b from-[#E5F4EC] via-[#F7FBF8] to-white dark:from-[#162720] dark:via-[#17211C] dark:to-[#131B17] border border-[#2F6B4F]/25 p-6 text-center space-y-3">
              <div className="flex justify-center -space-x-2">
                <CatSvg coat="white_cream" secretId="secret_harmony_twins" size={64} animState="happy" />
                <CatSvg coat="calico" secretId="secret_cozy_homemaker" size={60} animState="idle" />
                <CatSvg coat="ginger" secretId="secret_active_buddy" size={60} animState="idle" />
              </div>
              <h2 className="text-base font-bold">
                {isEn ? 'Open Your Family Cat Park 🌳' : 'เปิดสวนแมวส่วนกลางของครอบครัว 🌳'}
              </h2>
              <p className="text-xs sm:text-sm text-[#5E6B63] dark:text-[#98A69D] max-w-md mx-auto leading-relaxed">
                {isEn
                  ? 'Create or join a Family Home to watch everyone’s cats play in the outdoor park and unlock 3 Family Secret Cats together.'
                  : 'สร้างหรือเข้าร่วมบ้านครอบครัวเพื่อพาน้องแมวของทุกคนมาเดินเล่นในสวนสาธารณะด้วยกัน พร้อมปลดล็อกแมวซีเคร็ตสายพันธุ์ครอบครัว 3 ตัว'}
              </p>
              {onOpenFamilyManage && (
                <button
                  type="button"
                  onClick={onOpenFamilyManage}
                  className="min-h-[42px] px-4 rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5"
                >
                  <Settings className="w-4 h-4" />
                  <span>{isEn ? 'Set Up Family Home' : 'จัดการบ้านครอบครัว'}</span>
                </button>
              )}
            </div>
          ) : (
            <>
              {/* OUTDOOR PUBLIC CAT PARK SCENE */}
              <div className="relative rounded-3xl overflow-hidden border border-[#72A97B]/45 dark:border-[#396245]/60 shadow-sm min-h-[300px] sm:min-h-[340px] select-none bg-gradient-to-b from-[#BCE4FA] via-[#DFF4EC] to-[#A6DC9B] dark:from-[#122234] dark:via-[#19303A] dark:to-[#1C3828]">
                {/* Illustrated Park Backdrop SVG (Sky, Sun, Clouds, Trees, Hills, Stone Path, Wooden Bench, Wildflowers) */}
                <svg
                  viewBox="0 0 800 340"
                  preserveAspectRatio="xMidYMid slice"
                  className="absolute inset-0 w-full h-full pointer-events-none"
                  aria-hidden="true"
                >
                  <defs>
                    <radialGradient id="parkSunGlow" cx="50%" cy="50%" r="50%">
                      <stop offset="0%" stopColor="#FFF4B8" stopOpacity="0.95" />
                      <stop offset="60%" stopColor="#FFE28A" stopOpacity="0.35" />
                      <stop offset="100%" stopColor="#FFE28A" stopOpacity="0" />
                    </radialGradient>
                    <linearGradient id="parkLawnBack" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#8ED08B" />
                      <stop offset="100%" stopColor="#6BB474" />
                    </linearGradient>
                    <linearGradient id="parkLawnFront" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#77C278" />
                      <stop offset="100%" stopColor="#4F9A5E" />
                    </linearGradient>
                  </defs>

                  {/* Warm Sun */}
                  <circle cx="675" cy="64" r="56" fill="url(#parkSunGlow)" />
                  <circle cx="675" cy="64" r="24" fill="#FFE694" opacity="0.95" />

                  {/* Fluffy Clouds */}
                  <g fill="#FFFFFF" opacity="0.72">
                    <ellipse cx="145" cy="58" rx="36" ry="14" />
                    <ellipse cx="168" cy="50" rx="24" ry="13" />
                    <ellipse cx="122" cy="56" rx="20" ry="10" />
                    <ellipse cx="450" cy="46" rx="42" ry="15" />
                    <ellipse cx="478" cy="39" rx="25" ry="12" />
                    <ellipse cx="422" cy="48" rx="22" ry="10" />
                  </g>

                  {/* Distant Rolling Meadow Hills */}
                  <path
                    d="M0 185 Q180 132 390 170 T800 160 L800 340 L0 340 Z"
                    fill="url(#parkLawnBack)"
                  />

                  {/* Left Shade Tree */}
                  <g>
                    <rect x="64" y="128" width="16" height="66" rx="6" fill="#7D5438" />
                    <circle cx="72" cy="108" r="38" fill="#468D57" />
                    <circle cx="48" cy="120" r="26" fill="#55A064" />
                    <circle cx="96" cy="120" r="27" fill="#3C7D4C" />
                    <circle cx="74" cy="86" r="25" fill="#63B271" />
                  </g>

                  {/* Right Shade Tree */}
                  <g>
                    <rect x="712" y="132" width="15" height="62" rx="6" fill="#7D5438" />
                    <circle cx="720" cy="112" r="34" fill="#489159" />
                    <circle cx="696" cy="124" r="24" fill="#5BA86B" />
                    <circle cx="744" cy="124" r="24" fill="#3B7B4A" />
                  </g>

                  {/* Foreground Green Grass Lawn */}
                  <path
                    d="M0 212 Q240 176 470 202 T800 194 L800 340 L0 340 Z"
                    fill="url(#parkLawnFront)"
                  />

                  {/* Curved Warm Stone Park Walkway */}
                  <path
                    d="M250 340 Q320 272 412 246 T610 192 L650 198 Q490 254 432 278 T348 340 Z"
                    fill="#EFE4CE"
                    opacity="0.88"
                  />
                  {/* Stepping Stones Accent */}
                  <ellipse cx="348" cy="306" rx="18" ry="6" fill="#E2D2B4" opacity="0.85" />
                  <ellipse cx="404" cy="272" rx="15" ry="5" fill="#E2D2B4" opacity="0.85" />
                  <ellipse cx="478" cy="240" rx="14" ry="4.5" fill="#E2D2B4" opacity="0.85" />

                  {/* Wooden Park Bench */}
                  <g transform="translate(335, 166)">
                    <rect x="0" y="0" width="96" height="9" rx="3" fill="#B87D4B" stroke="#7A4E2A" strokeWidth="1.5" />
                    <rect x="0" y="12" width="96" height="9" rx="3" fill="#C78A56" stroke="#7A4E2A" strokeWidth="1.5" />
                    <rect x="-4" y="25" width="104" height="10" rx="3" fill="#D59A66" stroke="#7A4E2A" strokeWidth="1.5" />
                    <rect x="10" y="35" width="7" height="16" rx="2" fill="#5D3D24" />
                    <rect x="79" y="35" width="7" height="16" rx="2" fill="#5D3D24" />
                  </g>

                  {/* Cozy Wildflowers on Grass */}
                  <g>
                    <circle cx="122" cy="248" r="4" fill="#FFF2A6" />
                    <circle cx="136" cy="256" r="3.5" fill="#FFB8C6" />
                    <circle cx="215" cy="285" r="4" fill="#FFFFFF" />
                    <circle cx="578" cy="286" r="4" fill="#FFF2A6" />
                    <circle cx="595" cy="278" r="3.5" fill="#FFB8C6" />
                    <circle cx="688" cy="256" r="4" fill="#FFFFFF" />
                    <circle cx="704" cy="264" r="3.5" fill="#FFF2A6" />
                  </g>

                  {/* === USER-PLACED PARK DECOR ITEMS === */}
                  {placedParkItems.includes('garden_swing') && (
                    <g transform="translate(132, 134)">
                      <line x1="8" y1="0" x2="0" y2="68" stroke="#7A5233" strokeWidth="3.2" />
                      <line x1="76" y1="0" x2="84" y2="68" stroke="#7A5233" strokeWidth="3.2" />
                      <line x1="4" y1="2" x2="80" y2="2" stroke="#7A5233" strokeWidth="3.6" />
                      <line x1="22" y1="4" x2="22" y2="44" stroke="#C5A37B" strokeWidth="1.8" />
                      <line x1="62" y1="4" x2="62" y2="44" stroke="#C5A37B" strokeWidth="1.8" />
                      <rect x="16" y="42" width="52" height="10" rx="4" fill="#D59A66" stroke="#7A4E2A" strokeWidth="1.8" />
                    </g>
                  )}
                  {placedParkItems.includes('teepee_tent') && (
                    <g transform="translate(572, 160)">
                      <polygon points="40,0 4,68 76,68" fill="#F7EBD7" stroke="#A67C52" strokeWidth="2.2" />
                      <polygon points="40,26 26,68 54,68" fill="#634832" />
                      <line x1="34" y1="-7" x2="46" y2="8" stroke="#8C6239" strokeWidth="2.2" />
                      <line x1="46" y1="-7" x2="34" y2="8" stroke="#8C6239" strokeWidth="2.2" />
                    </g>
                  )}
                  {placedParkItems.includes('cat_tree') && (
                    <g transform="translate(656, 134)">
                      <rect x="8" y="88" width="60" height="10" rx="4" fill="#A67C52" stroke="#5E4028" strokeWidth="1.8" />
                      <rect x="30" y="28" width="12" height="60" fill="#DFC394" stroke="#5E4028" strokeWidth="1.8" />
                      <rect x="16" y="22" width="40" height="10" rx="5" fill="#E9C79B" stroke="#5E4028" strokeWidth="1.8" />
                      <rect x="38" y="48" width="32" height="22" rx="4" fill="#C99A70" stroke="#5E4028" strokeWidth="1.8" />
                      <circle cx="54" cy="59" r="6" fill="#5E4028" />
                    </g>
                  )}
                  {placedParkItems.includes('warm_lamp') && (
                    <g transform="translate(446, 128)">
                      <circle cx="16" cy="20" r="32" fill="#FFE08A" opacity="0.34" />
                      <line x1="16" y1="28" x2="16" y2="86" stroke="#5D4029" strokeWidth="3.2" />
                      <ellipse cx="16" cy="88" rx="12" ry="4" fill="#5D4029" />
                      <polygon points="4,28 28,28 24,8 8,8" fill="#F7D488" stroke="#8C6239" strokeWidth="1.8" />
                    </g>
                  )}
                  {placedParkItems.includes('water_fountain') && (
                    <g transform="translate(262, 224)">
                      <ellipse cx="20" cy="22" rx="20" ry="8" fill="#82BCE0" stroke="#35699E" strokeWidth="1.8" />
                      <rect x="4" y="10" width="32" height="11" rx="5" fill="#EBF6FC" stroke="#35699E" strokeWidth="1.8" />
                      <path d="M20 10 Q20 0 14 4 M20 10 Q20 0 26 4" stroke="#5AA7DA" strokeWidth="2" fill="none" strokeLinecap="round" />
                    </g>
                  )}
                  {placedParkItems.includes('catnip_pot') && (
                    <g transform="translate(226, 198)">
                      <path d="M10 26 Q2 10 14 4 Q22 14 16 26" fill="#5FA380" />
                      <path d="M16 26 Q16 6 28 8 Q32 18 22 26" fill="#2F6B4F" />
                      <polygon points="6,26 30,26 26,40 10,40" fill="#D5865E" stroke="#6E4735" strokeWidth="1.6" />
                    </g>
                  )}
                  {placedParkItems.includes('air_plant') && (
                    <g transform="translate(492, 186)">
                      <polygon points="6,28 28,28 24,42 10,42" fill="#EFE4D2" stroke="#8C735B" strokeWidth="1.6" />
                      <path d="M14 28 C9 12 13 4 17 16 C19 4 23 6 22 20 C27 8 31 14 23 28 Z" fill="#4E9465" stroke="#28593B" strokeWidth="1.4" />
                    </g>
                  )}
                  {placedParkItems.includes('soft_rug') && (
                    <g transform="translate(154, 276)">
                      <rect x="0" y="0" width="96" height="24" rx="12" fill="#F8DFC8" opacity="0.92" stroke="#C7926A" strokeWidth="1.8" strokeDasharray="5 3" />
                    </g>
                  )}
                  {placedParkItems.includes('plush_bed') && (
                    <g transform="translate(174, 250)">
                      <ellipse cx="30" cy="18" rx="30" ry="13" fill="#F8E7CE" stroke="#C59D73" strokeWidth="2" />
                      <ellipse cx="30" cy="17" rx="19" ry="8" fill="#FFF7EB" stroke="#DFC09C" strokeWidth="1.4" />
                    </g>
                  )}
                  {placedParkItems.includes('donut_bed') && (
                    <g transform="translate(502, 272)">
                      <ellipse cx="28" cy="16" rx="28" ry="12" fill="#F3C5A2" stroke="#A66B44" strokeWidth="1.8" />
                      <ellipse cx="28" cy="15" rx="15" ry="6" fill="#FFF3E6" stroke="#C6895E" strokeWidth="1.4" />
                    </g>
                  )}
                  {placedParkItems.includes('cat_tunnel') && (
                    <g transform="translate(598, 252)">
                      <rect x="10" y="6" width="66" height="30" rx="15" fill="#E998A9" stroke="#8C4859" strokeWidth="1.8" />
                      <ellipse cx="14" cy="21" rx="9" ry="15" fill="#63323F" stroke="#8C4859" strokeWidth="1.8" />
                      <ellipse cx="74" cy="21" rx="9" ry="15" fill="#F4B6C2" stroke="#8C4859" strokeWidth="1.8" />
                    </g>
                  )}
                  {placedParkItems.includes('cardboard_fort') && (
                    <g transform="translate(46, 232)">
                      <rect x="0" y="14" width="58" height="38" rx="4" fill="#D4A673" stroke="#7A5632" strokeWidth="1.8" />
                      <polygon points="0,14 12,2 46,2 58,14" fill="#C49460" stroke="#7A5632" strokeWidth="1.8" />
                      <path d="M18 52 V34 Q29 22 40 34 V52 Z" fill="#5A3E24" />
                    </g>
                  )}
                  {placedParkItems.includes('ball_track') && (
                    <g transform="translate(436, 294)">
                      <ellipse cx="24" cy="20" rx="24" ry="8" fill="#64A586" stroke="#2F6B4F" strokeWidth="1.6" />
                      <ellipse cx="24" cy="13" rx="17" ry="6" fill="#7AC49D" stroke="#2F6B4F" strokeWidth="1.6" />
                      <circle cx="14" cy="19" r="3.4" fill="#F4A656" />
                      <circle cx="33" cy="12" r="3" fill="#E66983" />
                    </g>
                  )}
                  {placedParkItems.includes('ceramic_bowl') && (
                    <g transform="translate(302, 296)">
                      <ellipse cx="14" cy="10" rx="12" ry="5" fill="#73A8C8" stroke="#366582" strokeWidth="1.6" />
                      <ellipse cx="14" cy="8" rx="8.5" ry="3" fill="#C97E4B" />
                      <ellipse cx="40" cy="10" rx="12" ry="5" fill="#89C2B3" stroke="#2F6B5D" strokeWidth="1.6" />
                      <ellipse cx="40" cy="8" rx="8.5" ry="3" fill="#BCE3F7" />
                    </g>
                  )}
                  {placedParkItems.includes('scratch_post') && (
                    <g transform="translate(524, 200)">
                      <rect x="4" y="42" width="34" height="8" rx="3" fill="#A67C52" stroke="#5E4028" strokeWidth="1.6" />
                      <rect x="16" y="8" width="10" height="36" fill="#DFC394" stroke="#5E4028" strokeWidth="1.6" />
                      <ellipse cx="21" cy="8" rx="11" ry="4" fill="#E9C79B" stroke="#5E4028" strokeWidth="1.6" />
                    </g>
                  )}
                  {placedParkItems.includes('bookshelf') && (
                    <g transform="translate(274, 152)">
                      <rect x="0" y="0" width="40" height="50" rx="4" fill="#B5835A" stroke="#6E472B" strokeWidth="1.8" />
                      <line x1="2" y1="18" x2="38" y2="18" stroke="#6E472B" strokeWidth="1.6" />
                      <line x1="2" y1="34" x2="38" y2="34" stroke="#6E472B" strokeWidth="1.6" />
                      <rect x="6" y="6" width="7" height="11" fill="#D97757" />
                      <rect x="15" y="7" width="7" height="10" fill="#5D9B7E" />
                      <rect x="24" y="21" width="8" height="12" fill="#E8B95B" />
                    </g>
                  )}
                  {placedParkItems.includes('photo_frame') && (
                    <g transform="translate(476, 152)">
                      <rect x="0" y="0" width="28" height="22" rx="4" fill="#FFFDF8" stroke="#9C734B" strokeWidth="2" />
                      <circle cx="14" cy="11" r="5" fill="#F2B880" />
                      <line x1="14" y1="22" x2="14" y2="38" stroke="#7D5A3B" strokeWidth="2.4" />
                    </g>
                  )}
                  {placedParkItems.includes('window_hammock') && (
                    <g transform="translate(38, 166)">
                      <line x1="6" y1="0" x2="2" y2="24" stroke="#7D5A3B" strokeWidth="1.8" />
                      <line x1="56" y1="0" x2="60" y2="24" stroke="#7D5A3B" strokeWidth="1.8" />
                      <path d="M2 24 Q31 38 60 24 L54 16 Q31 26 8 16 Z" fill="#F2DEC4" stroke="#9B7550" strokeWidth="1.8" />
                    </g>
                  )}
                </svg>

                {/* Top Park Banner Strip (with compact Decor Shop & Manage Home buttons neatly inside top-right) */}
                <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 p-3 sm:p-4">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-2xl bg-white/88 dark:bg-[#121D17]/88 backdrop-blur-sm border border-black/8 dark:border-white/12 shadow-sm max-w-full">
                    <span className="text-sm shrink-0">🏡</span>
                    <span className="text-xs sm:text-sm font-bold text-[#1A2620] dark:text-white truncate">
                      {familyRoom.roomName}
                    </span>
                    <span className="text-[11px] font-mono-num text-[#2F6B4F] dark:text-[#7AC49D] whitespace-nowrap shrink-0">
                      · {Object.keys(familyRoom.members || {}).length} {isEn ? 'members' : 'คน'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-2xl bg-white/88 dark:bg-[#121D17]/88 backdrop-blur-sm border border-black/8 dark:border-white/12 text-[11px] font-semibold text-[#1A2620] dark:text-white shadow-sm whitespace-nowrap">
                      <span>🔥 {familyCoopStats.streakDays} {isEn ? 'd' : 'วัน'}</span>
                      <span className="opacity-35">|</span>
                      <span>🐟 {sharedTreats}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedShopItemId(CAT_ROOM_SHOP_ITEMS[0]?.id || null);
                        setShowShopModal(true);
                      }}
                      title={isEn ? 'Decorate Park & Room' : 'แต่งสวน & ห้องแมว'}
                      aria-label={isEn ? 'Decorate Park & Room' : 'แต่งสวน & ห้องแมว'}
                      className="min-h-[30px] px-2.5 py-1 rounded-2xl bg-white/90 dark:bg-[#121D17]/90 hover:bg-white dark:hover:bg-[#17241D] backdrop-blur-sm border border-black/10 dark:border-white/15 hover:border-[#B5721A] text-[11px] font-semibold text-[#1A2620] dark:text-white inline-flex items-center gap-1 shadow-sm whitespace-nowrap shrink-0 transition-colors"
                    >
                      <ShoppingBag className="w-3.5 h-3.5 text-[#B5721A] dark:text-[#F0B45A] shrink-0" />
                      <span className="hidden sm:inline">{isEn ? 'Decor' : 'แต่งสวน'}</span>
                    </button>
                    {onOpenFamilyManage && (
                      <button
                        type="button"
                        onClick={onOpenFamilyManage}
                        title={isEn ? 'Manage Family Home' : 'จัดการบ้านครอบครัว'}
                        aria-label={isEn ? 'Manage Family Home' : 'จัดการบ้านครอบครัว'}
                        className="min-h-[30px] px-2.5 py-1 rounded-2xl bg-white/90 dark:bg-[#121D17]/90 hover:bg-white dark:hover:bg-[#17241D] backdrop-blur-sm border border-black/10 dark:border-white/15 hover:border-[#2F6B4F] text-[11px] font-semibold text-[#1A2620] dark:text-white inline-flex items-center gap-1 shadow-sm whitespace-nowrap shrink-0 transition-colors"
                      >
                        <Settings className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                        <span className="hidden sm:inline">{isEn ? 'Manage' : 'จัดการบ้าน'}</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Live Celebration Banner + Floating Hearts when a Family Co-op Goal was recently updated */}
                {activeParkCelebration && (
                  <div
                    onClick={() => setDismissedCelebrationId(activeParkCelebration.id)}
                    className="relative z-20 mx-3 sm:mx-4 mb-1 px-3 py-2 rounded-2xl bg-white/92 dark:bg-[#15241C]/92 backdrop-blur-sm border border-rose-300/60 dark:border-rose-400/35 shadow-md flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <div className="min-w-0 flex items-center gap-2 text-xs">
                      <span className="text-base animate-bounce shrink-0">💕</span>
                      <span className="font-medium text-[#1A2620] dark:text-white truncate">
                        {isEn
                          ? `${activeParkCelebration.actorName} logged +${activeParkCelebration.delta} ${activeParkCelebration.unit} on "${activeParkCelebration.goalTitle}" (+${activeParkCelebration.treatsEarned} 🐟 · +${activeParkCelebration.xpEarned} XP)`
                          : `เย้! ${activeParkCelebration.actorName} ช่วยทำ "${activeParkCelebration.goalTitle}" +${activeParkCelebration.delta} ${activeParkCelebration.unit} (+${activeParkCelebration.treatsEarned} ขนม · +${activeParkCelebration.xpEarned} XP)`}
                      </span>
                    </div>
                    <X className="w-3.5 h-3.5 text-[#5E6B63] shrink-0" />
                  </div>
                )}

                {/* Strolling Co-op Goal Cats & Unlocked Family Secret Cats in the Park */}
                <div className="relative z-10 h-[240px] sm:h-[270px] w-full">
                  {parkCats.length === 0 ? (
                    <div className="absolute inset-0 flex items-center justify-center p-4">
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
                            {isEn ? '+ Create Family Goal' : '+ สร้างเป้าหมายร่วมครอบครัว'}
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

                        return (
                          <button
                            key={pc.key}
                            type="button"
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
                            }}
                            className={`absolute -translate-x-1/2 flex flex-col items-center group focus:outline-none transition-transform hover:scale-105 active:scale-95 ${
                              shouldRoam ? 'cat-roam-x' : ''
                            }`}
                          >
                            {isReacting && parkReaction && (
                              <div className="mb-1 px-2.5 py-1 rounded-xl bg-white/95 dark:bg-[#16211B]/95 border border-[#2F6B4F]/30 shadow-md text-[10px] sm:text-[11px] font-medium text-[#1A2620] dark:text-white whitespace-nowrap max-w-[210px] truncate animate-bounce">
                                {parkReaction.text}
                              </div>
                            )}
                            {showCelebrationOnCat && !isPendingGoalCat && (
                              <div className="mb-1 px-2.5 py-1 rounded-xl bg-rose-50/95 dark:bg-rose-950/90 border border-rose-300/70 shadow-md text-[10px] sm:text-[11px] font-semibold text-rose-700 dark:text-rose-200 whitespace-nowrap animate-bounce">
                                {isEn ? '💕 Yay! Treats & XP!' : '💕 เย้! ได้ขนมและ XP แล้ว!'}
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
                              className={
                                isReacting || activeParkCelebration
                                  ? 'scale-105 transition-transform'
                                  : ''
                              }
                            >
                              <CatSvg
                                coat={pc.coat}
                                secretId={pc.kind === 'secret' ? pc.secretId : undefined}
                                stage={pc.kind === 'goal' ? pc.stage : 3}
                                locked={isPendingGoalCat}
                                thin={isHungryGoalCat}
                                variantSeed={pc.kind === 'goal' ? pc.goal.id : pc.secretId}
                                size={isSecret ? 70 : 76}
                                animState={parkAnim}
                              />
                            </div>
                            <div
                              className={`-mt-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold shadow-sm backdrop-blur-sm border flex items-center gap-1 max-w-[175px] sm:max-w-[215px] ${
                                isPendingGoalCat
                                  ? 'bg-[#25302B]/95 text-[#F6E6B4] border-white/15'
                                  : isSecret
                                  ? 'bg-amber-100/95 dark:bg-amber-900/90 text-amber-900 dark:text-amber-200 border-amber-400/60'
                                  : isHungryGoalCat
                                  ? 'bg-amber-50/95 dark:bg-[#231B12]/95 text-amber-900 dark:text-amber-200 border-amber-500/50'
                                  : 'bg-white/92 dark:bg-[#141F19]/92 text-[#1A2620] dark:text-[#EDF2EE] border-amber-500/35 dark:border-amber-400/30'
                              }`}
                            >
                              <span className="truncate">{pc.label}</span>
                              {pc.kind === 'goal' && isHungryGoalCat && (
                                <span className="shrink-0 text-[9px] text-amber-700 dark:text-amber-300 font-semibold">
                                  · {isEn ? 'Hungry' : 'อ้อนหิว'}
                                </span>
                              )}
                              {pc.kind === 'goal' && !isPendingGoalCat && (
                                <span className="shrink-0 px-1 py-0.2 rounded-full bg-amber-500/18 text-amber-800 dark:text-amber-200 text-[9px] font-mono-num">
                                  Lv.{pc.stats.level}
                                </span>
                              )}
                            </div>
                          </button>
                        );
                      })}

                      {(familyRoom.sharedGoals || []).length === 0 && (
                        <div className="absolute bottom-2.5 inset-x-3 flex justify-center">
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
                const prog = getFamilySecretProgress(sid);
                const pct = Math.min(100, Math.round((prog.cur / prog.max) * 100));

                return (
                  <div
                    role="dialog"
                    aria-modal="true"
                    onClick={() => setSelectedFamilySecretId(null)}
                    className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
                  >
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="w-full max-w-sm rounded-3xl bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/12 shadow-2xl p-5 space-y-4"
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
                                ? `Family Bonding: ${care?.bondingXp || 0} XP`
                                : `ความผูกพันครอบครัว: ${care?.bondingXp || 0} XP`}
                            </span>
                            {care?.lastCaredByName && (
                              <span className="truncate max-w-[150px]">
                                {isEn ? `Last: ${care.lastCaredByName}` : `ล่าสุด: ${care.lastCaredByName}`}
                              </span>
                            )}
                          </div>
                          {onCareFamilyCat && (
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => void onCareFamilyCat(sid, 'pet')}
                                className="flex-1 min-h-[40px] px-3 rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/10 dark:border-white/15 hover:border-[#2F6B4F] text-xs font-semibold whitespace-nowrap"
                              >
                                🤍 {isEn ? 'Pet' : 'ลูบหัว'} ({care?.petCount || 0})
                              </button>
                              <button
                                type="button"
                                disabled={sharedTreats <= 0}
                                onClick={() => void onCareFamilyCat(sid, 'treat')}
                                className="flex-1 min-h-[40px] px-3 rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs font-semibold whitespace-nowrap disabled:opacity-45"
                              >
                                🐟 {isEn ? 'Feed Treat' : 'ป้อนขนม'} ({care?.treatCount || 0})
                              </button>
                            </div>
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
                const xpPct = Math.min(100, Math.round((stats.xpInLevel / stats.xpPerLevel) * 100));
                const activeFeedback =
                  familyGoalCareFeedback?.goalId === goal.id ? familyGoalCareFeedback : null;
                const speechLine =
                  activeFeedback?.text ||
                  (isEn
                    ? `Meow~ Let's complete "${goal.title}" together! Tap below to pet, share treats, or customize my look 🐾`
                    : `เมี้ยว~ มาช่วยกันทำเป้าหมาย "${goal.title}" ให้สำเร็จไปด้วยกันนะ ลูบหัว ป้อนขนม หรือเปลี่ยนชื่อและลายให้หนูได้เลย 🐾`);

                if (isPendingReveal) {
                  const dimMeta = DIMENSION_MAP[goal.dimension];
                  return (
                    <div
                      role="dialog"
                      aria-modal="true"
                      onClick={() => setSelectedFamilyGoalId(null)}
                      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
                    >
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="w-full max-w-sm rounded-3xl bg-white dark:bg-[#17211C] border border-amber-500/30 dark:border-amber-400/25 shadow-2xl p-5 space-y-4 text-center"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-amber-800 dark:text-amber-300">
                            🏠 {isEn ? 'Family Co-op · Pending Reveal' : 'เป้าหมายร่วมครอบครัว · รอเปิดตัว'}
                          </span>
                          <button
                            type="button"
                            onClick={() => setSelectedFamilyGoalId(null)}
                            aria-label={isEn ? 'Close' : 'ปิด'}
                            className="p-1.5 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 text-[#5E6B63]"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="rounded-2xl bujo-dots bg-[#FAF6EC] dark:bg-[#111915] border border-dashed border-black/15 dark:border-white/15 py-6 flex flex-col items-center justify-center gap-2">
                          <CatSvg coat={coatMeta.id} locked size={116} />
                          <div className="text-sm font-bold text-[#1A2620] dark:text-white">
                            {isEn ? 'Mystery Cat (Pending Reveal)' : 'น้องแมวปริศนา (รอเปิดตัว)'}
                          </div>
                          <div className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
                            {isEn
                              ? `${dimMeta.labelEn} · Mystery Breed`
                              : `มิติ${dimMeta.labelTh} · สายพันธุ์ปริศนา`}
                          </div>
                        </div>

                        <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] leading-relaxed">
                          {isEn
                            ? `Log the first progress on "${goal.title}" to unbox & reveal this family cat!`
                            : `บันทึกความคืบหน้าของเป้าหมาย "${goal.title}" เป็นครั้งแรก เพื่อเปิดกล่องเปิดตัวน้องแมวกันเถอะ ✨`}
                        </p>

                        <button
                          type="button"
                          onClick={() => {
                            setSelectedFamilyGoalId(null);
                            onNavigateGoals();
                          }}
                          className="w-full min-h-[44px] rounded-2xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2"
                        >
                          <Target className="w-4 h-4" />
                          <span>
                            {isEn ? 'Log First Progress to Reveal' : 'ไปบันทึกครั้งแรกเพื่อเปิดตัวน้องแมว'}
                          </span>
                        </button>
                      </div>
                    </div>
                  );
                }

                return (
                  <div
                    role="dialog"
                    aria-modal="true"
                    onClick={() => setSelectedFamilyGoalId(null)}
                    className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
                  >
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="w-full max-w-sm max-h-[90vh] overflow-y-auto rounded-3xl bg-white dark:bg-[#17211C] border border-amber-500/30 dark:border-amber-400/25 shadow-2xl p-5 space-y-4"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-amber-500/15 text-amber-800 dark:text-amber-300 text-[11px] font-bold">
                          🏠 {isEn ? 'Family Co-op Goal Cat' : 'น้องแมวเป้าหมายร่วมครอบครัว'}
                        </span>
                        <div className="flex items-center gap-1">
                          {onUpdateFamilyGoalCat && !editingFamilyCat && (
                            <button
                              type="button"
                              onClick={() => {
                                setDraftFamilyCatName(catName);
                                setDraftFamilyCatCoat(getCatCoatMeta(goal.catCoat).id);
                                setEditingFamilyCat(true);
                              }}
                              className="px-2.5 py-1 rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/10 dark:border-white/15 hover:border-[#2F6B4F] text-[11px] font-semibold inline-flex items-center gap-1 text-[#1A2620] dark:text-white transition-colors"
                            >
                              <Edit3 className="w-3 h-3" />
                              <span>{isEn ? 'Edit' : 'แก้ไข'}</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setSelectedFamilyGoalId(null)}
                            aria-label={isEn ? 'Close' : 'ปิด'}
                            className="p-1.5 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 text-[#5E6B63]"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-col items-center text-center gap-2">
                        <div className="relative w-28 h-28 rounded-full flex items-center justify-center border-2 bg-gradient-to-br from-[#FFF9EB] to-[#EBF7F0] dark:from-[#241E14] dark:to-[#18271F] border-amber-400/70 shadow-inner">
                          <CatSvg
                            coat={coatMeta.id}
                            variantSeed={goal.id}
                            size={88}
                            animState={activeFeedback?.anim || (editingFamilyCat ? 'happy' : 'idle')}
                          />
                          <span className="absolute -bottom-1 px-2 py-0.5 rounded-full bg-amber-500 text-white text-[10px] font-bold font-mono-num shadow">
                            Lv.{stats.level}
                          </span>
                        </div>

                        <div className="space-y-1">
                          <h3 className="text-base font-bold text-[#1A2620] dark:text-white">
                            {editingFamilyCat ? draftFamilyCatName || catName : catName}
                          </h3>
                          <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                            {isEn ? coatMeta.breedEn : coatMeta.breedTh}
                          </div>
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-amber-500/10 text-amber-900 dark:text-amber-200 text-xs font-semibold max-w-full">
                            <span>🎯</span>
                            <span className="truncate">{goal.title}</span>
                          </div>
                        </div>

                        {!editingFamilyCat && (
                          <div className="w-full rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 px-3 py-2 text-xs text-[#1A2620] dark:text-[#EDF2EE] leading-relaxed">
                            “{speechLine}”
                          </div>
                        )}
                      </div>

                      {/* Inline Rename & 18-Breed Switcher */}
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
                        /* Goal Progress + Cat Level & Happiness Stats */
                        <div className="space-y-2.5 pt-2 border-t border-black/8 dark:border-white/10">
                          <div className="grid grid-cols-2 gap-2 text-xs">
                            <div className="rounded-xl bg-[#FAF8F4] dark:bg-white/5 p-2.5 space-y-1">
                              <div className="flex items-center justify-between text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                                <span>✨ {isEn ? 'Level' : 'เลเวล'}</span>
                                <span className="font-mono-num font-semibold text-[#1A2620] dark:text-white">
                                  Lv.{stats.level} ({stats.xpInLevel}/{stats.xpPerLevel})
                                </span>
                              </div>
                              <div className="h-1.5 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-[#2F6B4F] transition-all duration-500"
                                  style={{ width: `${xpPct}%` }}
                                />
                              </div>
                            </div>

                            <div className="rounded-xl bg-[#FAF8F4] dark:bg-white/5 p-2.5 space-y-1">
                              <div className="flex items-center justify-between text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                                <span>💛 {isEn ? 'Happiness' : 'ความสุข'}</span>
                                <span className="font-mono-num font-semibold text-[#1A2620] dark:text-white">
                                  {stats.happiness}%
                                </span>
                              </div>
                              <div className="h-1.5 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-amber-500 transition-all duration-500"
                                  style={{ width: `${stats.happiness}%` }}
                                />
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                            <span className="font-mono-num">
                              {isEn ? 'Goal:' : 'เป้าหมาย:'} {goal.currentTotal.toLocaleString()}/
                              {goal.targetTotal.toLocaleString()} {goal.unit} ({stats.progressPct}%)
                            </span>
                            <span>
                              🐟 {isEn ? 'Shared Treats:' : 'ขนมส่วนกลาง:'} {sharedTreats}
                            </span>
                          </div>

                          {stats.lastCaredByName && (
                            <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                              {isEn
                                ? `Last cared by ${stats.lastCaredByName}`
                                : `ดูแลล่าสุดโดย ${stats.lastCaredByName}`}
                            </div>
                          )}

                          {onCareFamilyGoalCat && (
                            <div className="flex items-center gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() => void handleCareSelectedFamilyGoalCat(goal, catName, 'pet')}
                                className="flex-1 min-h-[42px] px-3 rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/10 dark:border-white/15 hover:border-[#2F6B4F] text-xs font-semibold whitespace-nowrap transition-colors"
                              >
                                🤍 {isEn ? 'Pet' : 'ลูบหัว'} ({stats.petCount})
                              </button>
                              <button
                                type="button"
                                disabled={sharedTreats < FAMILY_PARK_TREAT_COST}
                                onClick={() =>
                                  void handleCareSelectedFamilyGoalCat(goal, catName, 'treat')
                                }
                                className="flex-1 min-h-[42px] px-3 rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs font-semibold whitespace-nowrap disabled:opacity-45 transition-colors"
                              >
                                🐟 {isEn ? `Feed (-${FAMILY_PARK_TREAT_COST})` : `ป้อนขนม (-${FAMILY_PARK_TREAT_COST})`}{' '}
                                ({stats.treatCount})
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}
            </>
          )}
        </section>
      ) : (
        <>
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
        /* Dedicated Tab 4: Compact 3-Column Catalog Grid (Sticker-Album Catdex + Unified Secret Cats + Detail Modal) */
        <section className="space-y-4">
          {(() => {
            const familyCoats = new Set(
              (familyRoom?.sharedGoals || [])
                .filter((g) => g.currentTotal > 0)
                .map((g) => g.catCoat)
            );
            const unlockedBreedCount = ALL_CAT_COATS.filter(
              (coatId) =>
                cats.some((c) => c.coat === coatId && c.unlocked) ||
                familyCoats.has(coatId)
            ).length;
            const unlockedAllSecretsCount = SECRET_CATS.filter((meta) =>
              meta.isFamilyCoop
                ? unlockedFamilySecretSet.has(meta.id)
                : cats.some((c) => c.secretId === meta.id && c.unlocked)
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
                          {isEn ? 'Catdex Catalog' : 'สมุดสายพันธุ์แมว (Catdex)'}
                        </span>
                      </h2>
                      <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] mt-0.5">
                        {isEn
                          ? 'Tap any cat sticker to view skills, story & unlock progress.'
                          : 'แตะช่องน้องแมวแต่ละตัวเพื่อดูสกิล นิสัย และเงื่อนไขการปลดล็อก'}
                      </p>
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
                      <div className="flex items-center justify-between px-1">
                        <h3 className="text-xs font-bold text-[#5E6B63] dark:text-[#98A69D] uppercase tracking-wide">
                          {isEn
                            ? `6 Life Dimensions · ${unlockedBreedCount}/${ALL_CAT_COATS.length}`
                            : `สายพันธุ์ 6 มิติชีวิต · ${unlockedBreedCount}/${ALL_CAT_COATS.length}`}
                        </h3>
                      </div>
                    )}

                    <div className="grid grid-cols-3 gap-2.5">
                      {DIMENSIONS.flatMap((dim) =>
                        dim.catCoats.map((coatId) => {
                          const coatMeta = getCatCoatMeta(coatId);
                          const ownedPersonal = cats.filter((c) => c.coat === coatId);
                          const unlockedPersonal = ownedPersonal.filter((c) => c.unlocked);
                          const hasFamily = familyCoats.has(coatId);
                          const isBreedUnlocked = unlockedPersonal.length > 0 || hasFamily;
                          const highestStage = unlockedPersonal.reduce(
                            (max, c) => Math.max(max, getCatStageInfo(c.xp).stage),
                            hasFamily ? 2 : 1
                          );

                          return (
                            <button
                              key={coatId}
                              type="button"
                              onClick={() =>
                                setSelectedCatalogItem({ kind: 'coat', coatId })
                              }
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
                              {hasFamily && unlockedPersonal.length === 0 && (
                                <span className="absolute top-1.5 right-1.5 text-[9px] px-1 py-0.2 rounded-md bg-amber-500/15 text-amber-800 dark:text-amber-300 font-bold">
                                  🏠
                                </span>
                              )}

                              {/* Cat Sticker Avatar */}
                              <div className="relative flex-1 flex items-center justify-center">
                                <CatSvg
                                  coat={coatId}
                                  stage={(highestStage || 1) as 1 | 2 | 3 | 4}
                                  locked={!isBreedUnlocked}
                                  size={58}
                                />
                                {!isBreedUnlocked && (
                                  <span className="absolute bottom-0 right-0 w-4 h-4 rounded-full bg-[#1A2620] text-amber-300 text-[10px] font-extrabold flex items-center justify-center shadow">
                                    ?
                                  </span>
                                )}
                              </div>

                              {/* Short 1-line breed name (hidden as Mystery Cat until unlocked) */}
                              <div className="w-full space-y-0.5">
                                <div
                                  className={`text-[11px] font-semibold truncate ${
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
                                <div className="flex items-center justify-center gap-1 text-[9px] font-medium text-[#5E6B63] dark:text-[#98A69D]">
                                  <span
                                    className="w-1.5 h-1.5 rounded-full shrink-0"
                                    style={{
                                      backgroundColor: isBreedUnlocked
                                        ? dim.accentHex
                                        : '#9CA3AF',
                                    }}
                                  />
                                  <span className="truncate">
                                    {unlockedPersonal.length > 0
                                      ? isEn
                                        ? `${unlockedPersonal.length} owned`
                                        : `เลี้ยง ${unlockedPersonal.length}`
                                      : hasFamily
                                      ? isEn
                                        ? 'In Park'
                                        : 'ในสวน'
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
                    <div className="flex items-center justify-between px-1">
                      <h3 className="text-xs font-bold text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {isEn
                            ? `All Secret Cats (Personal & Family) · ${unlockedAllSecretsCount}/${SECRET_CATS.length}`
                            : `แมวซีเคร็ตทั้งหมด (ส่วนตัว & ครอบครัว) · ${unlockedAllSecretsCount}/${SECRET_CATS.length}`}
                        </span>
                      </h3>
                    </div>

                    <div className="grid grid-cols-3 gap-2.5">
                      {SECRET_CATS.map((meta) => {
                        const ownedPersonalSecret = cats.find(
                          (c) => c.secretId === meta.id && c.unlocked
                        );
                        const isFamilySecret = Boolean(meta.isFamilyCoop);
                        const isUnlocked = isFamilySecret
                          ? unlockedFamilySecretSet.has(meta.id)
                          : Boolean(ownedPersonalSecret);
                        const prog = getSecretCatProgress(meta.id);
                        const pct = Math.min(100, Math.round((prog.cur / prog.max) * 100));
                        const bonding = ownedPersonalSecret
                          ? getBondingInfo(ownedPersonalSecret.bondingXp ?? 0)
                          : null;

                        return (
                          <button
                            key={meta.id}
                            type="button"
                            onClick={() =>
                              setSelectedCatalogItem({ kind: 'secret', secretId: meta.id })
                            }
                            className={`relative aspect-square rounded-2xl p-2 border flex flex-col items-center justify-between text-center transition-all hover:-translate-y-0.5 active:scale-[0.98] ${
                              isUnlocked
                                ? 'bg-gradient-to-b from-[#FFFDF4] to-[#F1FAF4] dark:from-[#262014] dark:to-[#16261E] border-amber-400/80 ring-1 ring-amber-400/25 shadow-sm'
                                : 'bg-[#E5E3DD]/90 dark:bg-[#0D1310] border-stone-400/50 dark:border-stone-700/70 opacity-85 hover:opacity-100 hover:border-amber-400/50'
                            }`}
                          >
                            {/* Family tag badge for the 3 family co-op secret cats */}
                            {isFamilySecret && (
                              <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-md bg-rose-500/15 text-rose-700 dark:text-rose-300 text-[9px] font-bold leading-none">
                                🏠 {isEn ? 'Family' : 'ครอบครัว'}
                              </span>
                            )}

                            {/* Cat Sticker Avatar */}
                            <div className="relative flex-1 flex items-center justify-center pt-1">
                              <CatSvg
                                coat={meta.baseCoat}
                                secretId={meta.id}
                                stage={4}
                                locked={!isUnlocked}
                                animState={isUnlocked ? 'happy' : 'idle'}
                                size={56}
                              />
                              {!isUnlocked ? (
                                <span className="absolute bottom-0 right-0 w-4 h-4 rounded-full bg-[#1A2620] text-amber-300 text-[10px] font-extrabold flex items-center justify-center shadow">
                                  ?
                                </span>
                              ) : (
                                <span className="absolute bottom-0 right-0 w-4 h-4 rounded-full bg-amber-400 text-[#1A2620] text-[9px] font-bold flex items-center justify-center shadow">
                                  ✨
                                </span>
                              )}
                            </div>

                            {/* Short 1-line title + tiny progress bar or unlocked level */}
                            <div className="w-full space-y-1">
                              <div
                                className={`text-[11px] font-semibold truncate ${
                                  isUnlocked
                                    ? 'text-[#1A2620] dark:text-[#EDF2EE]'
                                    : 'text-stone-600 dark:text-stone-400'
                                }`}
                              >
                                {isUnlocked
                                  ? isEn
                                    ? meta.nameEn
                                    : meta.nameTh
                                  : isEn
                                  ? 'Mystery Cat'
                                  : 'แมวปริศนา'}
                              </div>
                              {isUnlocked ? (
                                <div className="text-[9px] font-semibold text-[#2F6B4F] dark:text-[#7AC49D] font-mono-num">
                                  {bonding
                                    ? `✨ Lv.${bonding.level}`
                                    : isEn
                                    ? '✨ Unlocked'
                                    : '✨ ปลดล็อกแล้ว'}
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
                                  <span className="text-[9px] font-mono-num text-[#5E6B63] dark:text-[#98A69D] shrink-0">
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
                    const ownedPersonal = cats.filter((c) => c.coat === coatMeta.id);
                    const unlockedPersonal = ownedPersonal.filter((c) => c.unlocked);
                    const familyMatches = (familyRoom?.sharedGoals || []).filter(
                      (g) => g.currentTotal > 0 && g.catCoat === coatMeta.id
                    );
                    const isUnlocked = unlockedPersonal.length > 0 || familyMatches.length > 0;
                    const highestStage = unlockedPersonal.reduce(
                      (max, c) => Math.max(max, getCatStageInfo(c.xp).stage),
                      familyMatches.length > 0 ? 2 : 1
                    );

                    return (
                      <div
                        role="dialog"
                        aria-modal="true"
                        onClick={() => setSelectedCatalogItem(null)}
                        className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
                      >
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="w-full max-w-sm max-h-[88vh] overflow-y-auto rounded-3xl bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/15 shadow-2xl p-5 space-y-4"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-[11px] font-bold"
                              style={{
                                color: dim.accentHex,
                                backgroundColor: `${dim.accentHex}18`,
                              }}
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
                              className={`relative w-32 h-32 rounded-full flex items-center justify-center border-2 ${
                                isUnlocked
                                  ? 'bg-gradient-to-br from-[#FFFBF0] to-[#ECF7F1] dark:from-[#231D14] dark:to-[#15251D] border-[#2F6B4F]/45 shadow-inner'
                                  : 'bg-[#222B26] dark:bg-[#0D1310] border-black/15 dark:border-white/15'
                              }`}
                            >
                              <CatSvg
                                coat={coatMeta.id}
                                stage={(highestStage || 1) as 1 | 2 | 3 | 4}
                                locked={!isUnlocked}
                                animState={isUnlocked ? 'happy' : 'idle'}
                                size={102}
                              />
                              {!isUnlocked && (
                                <span className="absolute bottom-1 right-1 w-7 h-7 rounded-full bg-[#1A2620] text-amber-300 border border-white/25 text-sm font-extrabold flex items-center justify-center shadow">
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
                                    ? coatMeta.nameEn
                                    : coatMeta.nameTh
                                  : isEn
                                  ? `${dim.labelEn} Dimension Companion · Locked`
                                  : `น้องแมวประจำมิติ${dim.labelTh} · ยังไม่เปิดเผยสายพันธุ์`}
                              </p>
                            </div>
                          </div>

                          {isUnlocked ? (
                            <>
                              {/* Story / Personality */}
                              <div className="rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 p-3 space-y-1">
                                <div className="text-[11px] font-bold text-[#5E6B63] dark:text-[#98A69D]">
                                  📖 {isEn ? 'Breed Story & Personality' : 'เรื่องราวและนิสัยของสายพันธุ์'}
                                </div>
                                <p className="text-xs text-[#1A2620] dark:text-[#EDF2EE] leading-relaxed">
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
                                  : 'ปลดล็อกน้องแมวตัวนี้เพื่อเปิดเผยชื่อสายพันธุ์ ลวดลายที่แท้จริง และเรื่องราวของน้องนะ ✨'}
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
                            {!isUnlocked && ownedPersonal.length === 0 && (
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedCatalogItem(null);
                                  onOpenOnboarding(dim.id);
                                }}
                                className="w-full min-h-[42px] rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs font-semibold"
                              >
                                +{' '}
                                {isEn
                                  ? `Create ${dim.labelEn} Goal`
                                  : `ตั้งเป้าหมายมิติ${dim.labelTh}`}
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  }

                  // Secret Cat Detail Modal (Both Personal & Family Secret Cats)
                  const meta = SECRET_CAT_MAP[selectedCatalogItem.secretId];
                  const isFamilySecret = Boolean(meta.isFamilyCoop);
                  const ownedPersonalSecret = cats.find(
                    (c) => c.secretId === meta.id && c.unlocked
                  );
                  const isUnlocked = isFamilySecret
                    ? unlockedFamilySecretSet.has(meta.id)
                    : Boolean(ownedPersonalSecret);
                  const prog = getSecretCatProgress(meta.id);
                  const pct = Math.min(100, Math.round((prog.cur / prog.max) * 100));
                  const familyCare = familyCoopStats.sharedCatCare?.[meta.id];

                  return (
                    <div
                      role="dialog"
                      aria-modal="true"
                      onClick={() => setSelectedCatalogItem(null)}
                      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
                    >
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="w-full max-w-sm max-h-[88vh] overflow-y-auto rounded-3xl bg-white dark:bg-[#17211C] border border-amber-400/45 shadow-2xl p-5 space-y-4"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-amber-500/15 text-amber-800 dark:text-amber-300 text-[11px] font-bold">
                              ✨ {isEn ? 'Secret Cat' : 'แมวซีเคร็ต'}
                            </span>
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
                            className={`relative w-32 h-32 rounded-full flex items-center justify-center border-2 ${
                              isUnlocked
                                ? 'bg-gradient-to-br from-[#FFF9E8] to-[#ECF7F1] dark:from-[#262013] dark:to-[#16251D] border-amber-400/80 shadow-inner'
                                : 'bg-[#222B26] dark:bg-[#0D1310] border-black/15 dark:border-white/15'
                            }`}
                          >
                            <CatSvg
                              coat={meta.baseCoat}
                              secretId={meta.id}
                              stage={4}
                              locked={!isUnlocked}
                              animState={isUnlocked ? 'happy' : 'idle'}
                              size={104}
                            />
                            {!isUnlocked ? (
                              <span className="absolute bottom-1 right-1 w-7 h-7 rounded-full bg-[#1A2620] text-amber-300 border border-white/25 text-sm font-extrabold flex items-center justify-center shadow">
                                ?
                              </span>
                            ) : (
                              <span className="absolute bottom-1 right-1 w-7 h-7 rounded-full bg-amber-400 text-[#1A2620] text-xs font-bold flex items-center justify-center shadow">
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
                                ⚡ {isEn ? 'Passive Skill' : 'สกิลติดตัว (Passive Skill)'}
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
                                  <div className="flex items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() => void onCareFamilyCat(meta.id, 'pet')}
                                      className="flex-1 min-h-[38px] rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/10 dark:border-white/15 hover:border-[#2F6B4F] text-xs font-semibold"
                                    >
                                      🤍 {isEn ? 'Pet' : 'ลูบหัว'} ({familyCare?.petCount ?? 0})
                                    </button>
                                    <button
                                      type="button"
                                      disabled={sharedTreats < FAMILY_PARK_TREAT_COST}
                                      onClick={() => void onCareFamilyCat(meta.id, 'treat')}
                                      className="flex-1 min-h-[38px] rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold disabled:opacity-45"
                                    >
                                      🐟 {isEn ? 'Treat' : 'ป้อนขนม'} ({familyCare?.treatCount ?? 0})
                                    </button>
                                  </div>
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
                          ? `${cat.name} went out for a little stroll and is waiting for you`
                          : `น้อง ${cat.name} แอบออกไปเดินเล่นข้างนอก รอคุณแวะมาทักทายอยู่นะ`}
                      </div>
                      <p className="text-sm font-medium mt-1 leading-relaxed break-words">
                        {isEn ? (
                          <>
                            Whenever you feel ready, even a tiny 2-minute step on{' '}
                            <strong>&ldquo;{linkedGoal?.title || cat.goalTitle}&rdquo;</strong> will
                            bring {cat.name} happily bounding straight back home.
                          </>
                        ) : (
                          <>
                            เมื่อไหร่ที่สะดวก แค่แวะขยับเป้าหมาย{' '}
                            <strong>&ldquo;{linkedGoal?.title || cat.goalTitle}&rdquo;</strong>{' '}
                            เบาๆ สักนิด น้อง {cat.name} ก็พร้อมวิ่งกลับมากอดด้วยความดีใจทันทีนะ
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
                      aria-label={isEn ? 'Dismiss alert for today' : 'ปิดข้อความนี้สำหรับวันนี้'}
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
                    {isEn ? 'Take a Tiny Step to Call Home →' : 'ขยับก้าวเล็กๆ เรียกน้องกลับบ้าน →'}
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
          aria-label={isEn ? 'Gentle Cat Care Reminder' : 'น้องแมวแอบคิดถึงคุณ'}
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
                          ? `${cat.name} is peeking at the bowl and missing you (${care.daysUntilRunaway}d gentle heads-up)`
                          : `น้อง ${cat.name} เริ่มคิดถึงและแอบมองชามข้าวแล้วนะ (อีก ${care.daysUntilRunaway} วันอาจออกไปเดินเล่น)`}
                      </div>
                      <p className="text-sm font-medium mt-1 leading-relaxed break-words">
                        {isEn ? (
                          <>
                            Whenever you have a calm moment, a light step on{' '}
                            <strong>&ldquo;{linkedGoal?.title || cat.goalTitle}&rdquo;</strong> or a
                            little snack will keep {cat.name} cozy and purring at home.
                          </>
                        ) : (
                          <>
                            ถ้าวันนี้พอมีเวลาสัก 2 นาที แวะขยับเป้าหมาย{' '}
                            <strong>&ldquo;{linkedGoal?.title || cat.goalTitle}&rdquo;</strong>{' '}
                            หรือป้อนขนมให้น้อง {cat.name} สักหน่อยนะ (ถ้าวันนี้เหนื่อย เปิดโหมดพักใจได้เสมอเลย)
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

      {/* Assistant Challenge Prompt if any cat became chubby/overfed (Max 2 visible, Swipe to Snooze/Dismiss, Snooze All) */}
      {chubbyCatsNeedingPrompt.length > 0 && (() => {
        const visibleChallenges = showAllChallengePrompts
          ? chubbyCatsNeedingPrompt
          : chubbyCatsNeedingPrompt.slice(0, 2);

        return (
          <section
            aria-label={
              isEn ? 'Challenge Level-Up Advisor' : 'ผู้ช่วยแนะนำปรับระดับความท้าทาย'
            }
            className="rounded-3xl bg-[#FFF6E9] dark:bg-[#262015] border border-[#D9822B]/35 p-3.5 sm:p-4 space-y-2.5"
          >
            {/* Compact Header with Title + "ไว้ถามทีหลังทั้งหมด" button */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#A85917] dark:text-[#F4B96A]">
                  <TrendingUp className="w-4 h-4 shrink-0" />
                  <span className="truncate">
                    {isEn
                      ? `Challenge Level-Up Advisor (${chubbyCatsNeedingPrompt.length})`
                      : `ผู้ช่วยแนะนำปรับระดับความท้าทาย (${chubbyCatsNeedingPrompt.length})`}
                  </span>
                </div>
                <p className="text-[11px] text-[#7A6147] dark:text-[#BBA58A] mt-0.5">
                  {isEn
                    ? 'Swipe right = Ask later ➡️ · Swipe left = Skip round ⬅️'
                    : 'ปัดขวา = ไว้ถามทีหลัง ➡️ · ปัดซ้าย = ข้ามรอบนี้ ⬅️'}
                </p>
              </div>

              <button
                type="button"
                onClick={handleSnoozeAllChallenges}
                className="min-h-[32px] px-2.5 rounded-xl bg-white/90 dark:bg-[#17211C]/90 border border-[#D9822B]/35 text-[11px] font-semibold text-[#A85917] dark:text-[#F4B96A] hover:bg-[#D9822B]/12 transition-colors inline-flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <Clock className="w-3.5 h-3.5 shrink-0" />
                <span>{isEn ? 'Ask all later' : 'ไว้ถามทีหลังทั้งหมด'}</span>
              </button>
            </div>

            {/* Max 2 visible cards (expandable) with Swipe Right (Snooze) & Swipe Left (Dismiss Round) */}
            <div className="space-y-2.5">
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
                    <div className="relative rounded-2xl bg-white/92 dark:bg-[#1B1914]/95 border border-[#D9822B]/25 p-3.5 space-y-2.5">
                      {/* Quick Close (✕) Button at Top-Right */}
                      <button
                        type="button"
                        onClick={() => handleSnoozeChallengeCard(chubbyCat)}
                        aria-label={isEn ? 'Snooze this suggestion' : 'ซ่อนคำแนะนำนี้ไว้ถามทีหลัง'}
                        title={isEn ? 'Ask later' : 'ไว้ถามทีหลัง'}
                        className="absolute top-2.5 right-2.5 min-h-[28px] min-w-[28px] rounded-lg flex items-center justify-center text-[#7A6147] dark:text-[#BBA58A] hover:text-[#1A2620] dark:hover:text-white hover:bg-black/6 dark:hover:bg-white/10 transition-colors"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>

                      <div className="flex items-start gap-2.5 pr-7">
                        <div className="w-9 h-9 rounded-xl bg-[#D9822B]/15 text-[#C26D27] flex items-center justify-center shrink-0 mt-0.5">
                          <TrendingUp className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-[11px] font-semibold text-[#C26D27] dark:text-[#F4B96A]">
                            {isEn
                              ? `${chubbyCat.name} is getting pleasantly chubby!`
                              : `${chubbyCat.name} เริ่มอ้วนตุ้ยนุ้ยแล้ว!`}
                          </div>
                          <p className="text-xs sm:text-sm font-medium mt-0.5 leading-relaxed break-words text-[#1A2620] dark:text-[#EDF2EE]">
                            {isEn ? (
                              <>
                                Ready to gently level up{' '}
                                <strong>
                                  &ldquo;{linkedGoal?.title || chubbyCat.goalTitle}&rdquo;
                                </strong>
                                ?
                              </>
                            ) : (
                              <>
                                น้องได้รางวัลจาก{' '}
                                <strong>
                                  &ldquo;{linkedGoal?.title || chubbyCat.goalTitle}&rdquo;
                                </strong>{' '}
                                เยอะเลย อยากปรับเป้าหมายให้ท้าทายขึ้นไหม?
                              </>
                            )}
                          </p>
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
                              className="min-h-[34px] px-3 rounded-xl bg-[#2F6B4F] text-white text-xs font-medium hover:bg-[#25573F]"
                            >
                              {isEn ? 'Level Up +25%' : 'เพิ่มความท้าทาย +25%'}
                            </button>
                            <button
                              type="button"
                              onClick={() => onEditGoal(linkedGoal)}
                              className="min-h-[34px] px-3 rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/12 dark:border-white/15 text-xs font-medium"
                            >
                              {isEn ? 'Edit Target' : 'ปรับเป้าหมายเอง'}
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => handleSnoozeChallengeCard(chubbyCat)}
                          className="min-h-[34px] px-2.5 rounded-xl text-xs text-[#5E6B63] dark:text-[#98A69D] hover:bg-black/5 dark:hover:bg-white/5 ml-auto"
                        >
                          {isEn ? 'Later' : 'ไว้ทีหลัง'}
                        </button>
                      </div>
                    </div>
                  </UnifiedSwipeCard>
                );
              })}
            </div>

            {/* Show All / Collapse Toggle when > 2 suggestions */}
            {chubbyCatsNeedingPrompt.length > 2 && (
              <button
                type="button"
                onClick={() => setShowAllChallengePrompts((prev) => !prev)}
                className="w-full min-h-[34px] rounded-xl bg-white/75 dark:bg-white/[0.06] border border-[#D9822B]/25 text-xs font-semibold text-[#A85917] dark:text-[#F4B96A] hover:bg-white dark:hover:bg-white/10 transition-colors flex items-center justify-center gap-1.5"
              >
                {showAllChallengePrompts ? (
                  <>
                    <span>{isEn ? 'Collapse suggestions' : 'ย่อคำแนะนำลง'}</span>
                    <ChevronUp className="w-3.5 h-3.5" />
                  </>
                ) : (
                  <>
                    <span>
                      {isEn
                        ? `View all suggestions (${chubbyCatsNeedingPrompt.length})`
                        : `ดูคำแนะนำทั้งหมด (${chubbyCatsNeedingPrompt.length})`}
                    </span>
                    <ChevronDown className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            )}
          </section>
        );
      })()}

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
                    onResetCatPositions('bedroom');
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
                unlockedCatCount={cats.filter((c) => c.unlocked).length}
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
                              ? 'Mystery Cat (Pending Reveal)'
                              : 'น้องแมวปริศนา (รอเปิดตัว)'}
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
                    : `มิติ${DIMENSION_MAP[activeCat.dimension].labelTh} · สายพันธุ์ปริศนา`}
                </div>
                <h2 className="text-xl font-semibold mt-0.5 break-words">
                  {isEn ? 'Mystery Cat (Pending Reveal)' : 'น้องแมวปริศนา (รอเปิดตัว)'}
                </h2>
              </div>
              <span className="text-xs font-medium text-[#C26D27] whitespace-nowrap shrink-0">
                {isEn ? 'Pending reveal (?)' : 'รอเปิดตัว (?)'}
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
                  ? 'Log your first progress on this goal to unbox & reveal this mystery cat and receive +30 exclusive cat food!'
                  : 'ลงมือทำและบันทึกความคืบหน้าครั้งแรกในเป้าหมายนี้ เพื่อเปิดกล่องเปิดตัวน้องแมวและรับอาหารเฉพาะตัว +30 หน่วย ✨'}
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
                <span>{isEn ? 'Log First Progress to Reveal' : 'ไปบันทึกความคืบหน้าเพื่อเปิดตัวน้องแมว'}</span>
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
                  <div className="flex flex-col items-end gap-1.5 shrink-0 relative z-10">
                    {highlightedFeedCatId === activeCat.id && (
                      <div className="px-2.5 py-1 rounded-xl bg-amber-500 text-white text-[11px] font-semibold shadow-md animate-bounce whitespace-nowrap">
                        {isEn ? '🎁 Tap to give a welcome treat!' : '🎁 แตะให้ขนมต้อนรับน้องเลย!'}
                      </div>
                    )}
                    <div
                      role="group"
                      aria-label={isEn ? 'Feed snacks, meals, or play with cat' : 'ปุ่มขนม อาหาร และเล่นกับแมว'}
                      className={`flex flex-col items-center gap-2 rounded-2xl transition-all ${
                        highlightedFeedCatId === activeCat.id
                          ? 'p-1.5 ring-2 ring-amber-400 bg-amber-50/85 dark:bg-amber-950/35 shadow-md'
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

            {/* 18-Item Scrollable Visual Grid */}
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 sm:gap-2.5 max-h-[270px] overflow-y-auto pr-1">
              {CAT_ROOM_SHOP_ITEMS.map((item) => {
                const isOwned = ownedRoomItems.includes(item.id);
                const isPlacedRoom = placedRoomItems.includes(item.id);
                const isPlacedPark = placedParkItems.includes(item.id);
                const isPlacedAnywhere = isPlacedRoom || isPlacedPark;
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
                        : isPlacedAnywhere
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
                          isPlacedAnywhere
                            ? 'text-[#2F6B4F] dark:text-[#7AC49D]'
                            : 'text-[#5E6B63] dark:text-[#98A69D]'
                        }`}
                      >
                        {isPlacedRoom && isPlacedPark ? (
                          <span>🏠🌳 {isEn ? 'Both' : 'ทั้งคู่'}</span>
                        ) : isPlacedRoom ? (
                          <span>🏠 {isEn ? 'Room' : 'ในห้อง'}</span>
                        ) : isPlacedPark ? (
                          <span>🌳 {isEn ? 'Park' : 'ในสวน'}</span>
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

            {/* Selected Shop Item Inspector & Dual Room/Park Placement Selector */}
            {(() => {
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
                            ? isPlacedRoom && isPlacedPark
                              ? isEn
                                ? '✓ Room & Park'
                                : '✓ ห้อง & สวน'
                              : isPlacedRoom
                              ? isEn
                                ? '✓ In Room'
                                : '✓ วางในห้อง'
                              : isPlacedPark
                              ? isEn
                                ? '✓ In Park'
                                : '✓ วางในสวน'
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
                    <div className="space-y-2">
                      <div className="text-[11px] font-semibold text-[#5E6B63] dark:text-[#98A69D]">
                        {isEn ? 'Choose where to display:' : 'เลือกสถานที่ที่จะวางตกแต่ง:'}
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            const willPlace = !isPlacedRoom;
                            onTogglePlaceRoomItem?.(activeItem.id);
                            if (willPlace) {
                              triggerRoomSparkle(activeItem.id);
                              onActionToast?.(
                                isEn ? `Placed ${itemName} in Private Room` : `วาง "${itemName}" ในห้องนั่งเล่นส่วนตัวแล้ว`
                              );
                            } else {
                              onActionToast?.(
                                isEn ? `Removed ${itemName} from Private Room` : `เก็บ "${itemName}" ออกจากห้องนั่งเล่นแล้ว`
                              );
                            }
                          }}
                          className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold border transition-colors flex items-center justify-center gap-1.5 ${
                            isPlacedRoom
                              ? 'bg-[#2F6B4F] text-white border-[#2F6B4F]'
                              : 'bg-white dark:bg-[#17211C] text-[#1A2620] dark:text-[#EDF2EE] border-black/12 dark:border-white/15 hover:border-[#2F6B4F]/60'
                          }`}
                        >
                          <span>🏠</span>
                          <span className="truncate">
                            {isPlacedRoom
                              ? isEn
                                ? 'Private Room ✓'
                                : 'ห้องส่วนตัว ✓'
                              : isEn
                              ? 'Private Room'
                              : 'วางห้องส่วนตัว'}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            const willPlace = !isPlacedPark;
                            onTogglePlaceParkItem?.(activeItem.id);
                            if (willPlace) {
                              onActionToast?.(
                                isEn ? `Placed ${itemName} in Cat Park` : `วาง "${itemName}" ในสวนแมวส่วนกลางแล้ว 🌳`
                              );
                            } else {
                              onActionToast?.(
                                isEn ? `Removed ${itemName} from Cat Park` : `เก็บ "${itemName}" ออกจากสวนแมวส่วนกลางแล้ว`
                              );
                            }
                          }}
                          className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold border transition-colors flex items-center justify-center gap-1.5 ${
                            isPlacedPark
                              ? 'bg-[#2F6B4F] text-white border-[#2F6B4F]'
                              : 'bg-white dark:bg-[#17211C] text-[#1A2620] dark:text-[#EDF2EE] border-black/12 dark:border-white/15 hover:border-[#2F6B4F]/60'
                          }`}
                        >
                          <span>🌳</span>
                          <span className="truncate">
                            {isPlacedPark
                              ? isEn
                                ? 'Cat Park ✓'
                                : 'สวนแมวส่วนกลาง ✓'
                              : isEn
                              ? 'Cat Park'
                              : 'วางสวนแมวกลาง'}
                          </span>
                        </button>
                      </div>
                    </div>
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
        </>
      )}
    </div>
  );
};
