import React, { useEffect, useMemo, useRef, useState } from 'react';
import { DismissibleHint } from './DismissibleHint';
import { PeekingEdgeCat, SleepingCatEmptyState } from './CozyCatAccents';
import {
  Activity,
  ArrowDown,
  ArrowUp,
  BarChart3,
  BookOpen,
  CalendarClock,
  CalendarDays,
  Cat,
  Check,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  CloudSun,
  Eye,
  EyeOff,
  Fish,
  Flower2,
  FolderKanban,
  Gem,
  Heart,
  HeartPulse,
  HelpCircle,
  Home,
  LayoutGrid,
  Leaf,
  Lock,
  MessageCircleHeart,
  Mic,
  Palette,
  PenLine,
  Plus,
  RefreshCw,
  ShoppingCart,
  Smile,
  Sparkles,
  Target,
  Timer,
  Wallet,
  X,
} from 'lucide-react';
import {
  AUSPICIOUS_COLORS_BY_DAY,
  DIMENSION_MAP,
  JOURNAL_CATEGORY_THEMES,
  MOOD_LEVELS,
  MOOD_META,
  SUB_EMOTION_GROUPS,
  formatSubEmotionLabel,
  getCanonicalCatDimension,
  getCatAgeStageFromProgress,
  getCatBodyCondition,
  getCatBodyScore,
  getCatCareStatus,
  getCatCoatMeta,
  getCatStageInfo,
  getEffectiveCatGoalProgressPercent,
  getJournalCategoryGroup,
  inferAutoTags,
  normalizeDashboardWidgets,
  normalizeTimePeriodSchedule,
  resolveValidLinkedGoalForCat,
} from '../data/dimensions';
import { isGoogleCalendarEventHidden } from '../services/googleWorkspace';
import { SATURDAY_SISTER_CARDS } from '../data/tarotDeckData';
import { getCrystalForTarotCard } from '../data/tarotCrystalPairing';
import { getTarotBackSvg, getTarotCardSvg } from '../data/saturdaySisterArt';
import { PageTipBanner } from './PageTipBanner';
import {
  FOOD_PORTIONS,
  previewGoalFoodAward,
  type FeedPortionType,
} from '../hooks/useJournalStore';
import { CAT_TOY_META, resolveCatToyType } from '../data/catToys';
import { CatBodyShapeGauge, CatCareActionBar } from './UnifiedCatCareControls';
import {
  formatHealthSourceLabel,
  getDailyJournalNotes,
  getEffectiveDailyHealthMetrics,
  getTodayPendingScheduleSummary,
  summarizeTransactions,
} from '../utils/journalMetrics';
import { getSisterAvatarUrl } from '../data/githubAssets';
import {
  getLogicalTodayDate,
  getLogicalTodayKey,
  getPreviousDateKey,
  isInLateNightCarryover,
} from '../utils/logicalDate';
import { WIDGET_LABELS } from '../data/i18n';
import type {
  AppState,
  BuJoEntry,
  CatCoat,
  CatStage,
  CompanionCat,
  DashboardWidgetId,
  FamilyRoom,
  FinanceTransaction,
  Goal,
  LifeDimension,
} from '../types/journal';
import { CatLivingRoom } from './CatLivingRoom';
import { CatHouseRulesPanel } from './CatHouseRulesGuide';
import { UnifiedCatAvatar } from './UnifiedCatAvatar';
import { ArticleReaderModal } from './ArticleReaderModal';
import {
  getArticleDisplaySummary,
  getEntryPreviewImages,
} from '../utils/richTextHtml';
import {
  resolveCatDisplayProfile,
  resolveFamilyGoalCatDisplayProfile,
} from '../utils/catDisplay';
import { SubEmotionPicker } from './SubEmotionPicker';
import { detectCurrentTimePeriod, type TimePeriod } from './TimeAssistantModal';
import type { ProPaywallReason } from '../services/proEntitlement';
import {
  formatFamilyGoalProgressLabel,
  formatPersonalGoalProgressLabel,
  getFamilyGoalPeriodStatus,
  getGoalDisplayUnit,
  getGoalPeriodStatus,
  getGoalQuickActionDisplay,
  getGoalTodayDisplayProgress,
  getSmartGoalStep,
  isActiveFamilyGoalForToday,
  isActivePersonalGoal,
  isFamilyGoalSnoozedForToday,
  isGoalSnoozedForToday,
  sortGoalsByPriority,
  sortMixedTodayGoalsByPriority,
} from '../utils/goalPeriod';
import {
  FAMILY_PARK_TREAT_COST,
  computeCoopGoalCatStats,
  getFamilyGoalCatCareKey,
  getRoomCoopStats,
} from '../services/familySyncService';
import {
  detectAdaptiveEmotionalTone,
  getDailyMindfulNote,
} from '../utils/sisterPsychology';
import { buildHomeSisterTeaser } from '../utils/sisterMessageEngine';
import { HomeGoalQuickModal, type HomeGoalModalTarget } from './HomeGoalQuickModal';
import { TodayGoalsDeck, type TodayGoalDeckItem } from './TodayGoalsDeck';
import { MinimalPlannerBoard } from './MinimalPlannerBoard';
import { resolveGoalAccentColor, resolveGoalIcon } from '../utils/goalAppearance';
import { FamilyCareCompactCard } from './FamilyMemberStatusWidgets';
import { FamilyStackedProgressBar } from './FamilyStackedProgressBar';
import { normalizeAppFontSize } from './FirstTimeFontSizeModal';
import {
  HEALTH_DIARY_NOTE_TAG,
  formatSleepDuration,
  formatWeatherConditionDisplay,
  formatWeatherLocationDisplay,
  isWeatherSnapshotFresh,
  resolveSleepMinutes,
} from '../services/weatherAndHealth';
import type { NativeHealthConnectSyncResult } from '../services/healthConnectService';
import type { InsightsTopicId } from './HistoryInsightsModal';
import {
  FEATURE_HUB_UPDATED_EVENT,
  recordFeatureUsage,
  resolveTopFeatureShortcutIds,
  type FeatureShortcutId,
} from '../utils/featureShortcuts';

export type DashboardPeriod = 'day' | 'week' | 'month' | 'year';

const formatCatNameTh = (name?: string | null, fallback = 'น้องแมว'): string => {
  const trimmed = (name || '').trim();
  if (!trimmed) return fallback;
  return trimmed.startsWith('น้อง') ? trimmed : `น้อง${trimmed}`;
};

export interface DirectFeatureHeaderConfig {
  id:
    | 'finance'
    | 'mood'
    | 'period'
    | 'diary'
    | 'shopping'
    | 'todo'
    | 'collection'
    | 'calendar'
    | 'appointments';
  titleTh: string;
  titleEn: string;
  emoji: string;
  returnTab: 'dashboard' | 'more';
}

export interface PlannerLaunchTarget {
  horizon?:
    | 'day'
    | 'week'
    | 'month'
    | 'year'
    | 'notes'
    | 'finance'
    | 'mood'
    | 'period'
    | 'appointments';
  date?: string;
  searchQuery?: string;
  folder?: string;
  diaryMode?: boolean;
  directView?: DirectFeatureHeaderConfig;
}

interface DashboardViewProps {
  state: AppState;
  minimalMode?: boolean;
  customizeMode: boolean;
  onExitCustomizeMode: () => void;
  availableMilestoneCoins?: number;
  alertedCats?: CompanionCat[];
  heroCelebrateTick?: number;
  onWelcomeAllCatsBack?: () => void;
  onOpenTimeAssistant: (
    period?: TimePeriod,
    morningTab?: 'focus' | 'dream' | 'tarot' | 'colors'
  ) => void;
  onAddBuJoEntry: (entry: Omit<BuJoEntry, 'id' | 'createdAt' | 'status'>) => void;
  onCompleteTask: (id: string) => void;
  onToggleTodoItem?: (id: string) => void;
  onRescheduleTask: (id: string, targetDate: string, reminderTime?: string) => void;
  onAwardTaskXp: (xpAmount?: number) => void;
  onLogGoalProgress: (goalId: string, amount: number) => void;
  onSnoozeGoalToday?: (goalId: string) => void;
  onUnsnoozeGoalToday?: (goalId: string) => void;
  onUpdateDailyLog: (
    dateKey: string,
    patch: Partial<{
      moodScore: 1 | 2 | 3 | 4 | 5;
      subEmotions: string[];
      activities: string[];
      noSpendingDay: boolean;
    }>
  ) => void;
  onToggleRestDay?: (enabled?: boolean) => void;
  onMarkYesterdayRestDay?: (yesterdayKey: string) => void;
  onOpenYesterdayCatchup?: (yesterdayKey: string) => void;
  onAddTransaction: (tx: Omit<FinanceTransaction, 'id'>) => void;
  onPetCat: (catId: string) => void;
  onFeedCat?: (catId: string, portion: FeedPortionType) => void;
  onFeedCatQuick?: (catId: string) => boolean;
  onPlayWithCat?: (catId: string) => void;
  onToggleWidget: (id: DashboardWidgetId) => void;
  onMoveWidget: (id: DashboardWidgetId, direction: 'up' | 'down') => void;
  onOpenOnboarding: (dimension?: LifeDimension) => void;
  onNavigateTab: (tab: 'dashboard' | 'goals' | 'planner' | 'garden' | 'more') => void;
  onNavigateGoal?: (goalId: string) => void;
  onOpenTarotDirect?: () => void;
  onOpenMoodModal?: () => void;
  onOpenQuickTransaction?: () => void;
  onOpenLuckyColorsDirect?: () => void;
  onOpenFamilyStatusOrManage?: () => void;
  onOpenFocusTimer?: () => void;
  onFocusCat?: (catId: string) => void;
  onOpenPlannerTarget: (target: PlannerLaunchTarget) => void;
  onActionToast?: (title: string, detail?: string) => void;
  familyRoom?: FamilyRoom | null;
  currentFamilyUid?: string;
  currentUserName?: string;
  onLogFamilyGoalProgress?: (goalId: string, delta: number) => Promise<void>;
  onSendFamilyCheer?: (input: {
    emoji: string;
    message: string;
    toUid?: string;
    toName?: string;
    goalTitle?: string;
  }) => Promise<void>;
  sharedTreats?: number;
  onCareFamilyGoalCat?: (
    goalId: string,
    action: 'pet' | 'treat' | 'play',
    portion?: FeedPortionType
  ) => Promise<void> | void;
  onOpenFamilyManage?: () => void;
  onToggleGoalHealthConnect?: (goalId: string, enabled: boolean) => void;
  onSyncHealthConnectGoalsNow?: (
    dateKey?: string,
    forceGoalId?: string
  ) => {
    hasData: boolean;
    updatedGoalTitles: string[];
    completedGoalTitles: string[];
    coinsEarned: number;
    recordDate?: string;
  } | void;
  onOpenHistoryInsights?: (topic?: InsightsTopicId) => void;
  onOpenVoiceNote?: () => void;
  onOpenQuickNote?: () => void;
  onSyncNativeHealthConnect?: (
    requestPermissions?: boolean
  ) => Promise<NativeHealthConnectSyncResult | null>;
  nativeHealthSyncBusy?: boolean;
  onOpenManualHealthEntry?: (dateKey?: string) => void;
  onSaveHealthToDiary?: (dateKey: string) => {
    saved: boolean;
    updated: boolean;
    summaryText?: string;
  };
  isPro?: boolean;
  onRequestPro?: (reason: ProPaywallReason) => void;
  isDemoMode?: boolean;
  weatherLoading?: boolean;
  onRefreshWeather?: () => Promise<void> | void;
}

const SleepingCatOnPillowIllustration: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 180 120"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    className={className}
  >
    {/* Soft pillow shadow */}
    <ellipse cx="90" cy="106" rx="68" ry="8" fill="#2F6B4F" fillOpacity="0.12" />
    {/* Cozy plush pillow */}
    <rect
      x="18"
      y="64"
      width="144"
      height="40"
      rx="20"
      fill="#DCECE2"
      stroke="#2F6B4F"
      strokeOpacity="0.22"
      strokeWidth="2"
    />
    {/* Subtle pillow highlight */}
    <path
      d="M36 74C56 69 124 69 144 74"
      stroke="#FFFFFF"
      strokeOpacity="0.7"
      strokeWidth="3"
      strokeLinecap="round"
    />
    {/* Curled tail */}
    <path
      d="M126 76C140 76 146 66 138 58C133 53 125 56 124 62"
      stroke="#E8B88A"
      strokeWidth="9"
      strokeLinecap="round"
    />
    {/* Curled sleeping cat body */}
    <ellipse cx="94" cy="64" rx="40" ry="25" fill="#F6DFC2" />
    {/* Soft tabby stripes on back */}
    <path
      d="M84 42C86 48 86 52 84 56M96 40C98 47 98 52 96 57M108 43C109 49 109 53 107 57"
      stroke="#D9A372"
      strokeWidth="3"
      strokeLinecap="round"
    />
    {/* Cat head tucked warmly */}
    <circle cx="62" cy="62" r="20" fill="#F9E7CE" />
    {/* Ears */}
    <path d="M46 50L44 35L57 44Z" fill="#F6DFC2" />
    <path d="M47 47L46 39L54 44Z" fill="#F2B8BE" />
    <path d="M68 44L78 35L79 50Z" fill="#F6DFC2" />
    <path d="M70 45L76 39L77 47Z" fill="#F2B8BE" />
    {/* Peaceful closed eyes */}
    <path
      d="M52 62C54 65 57 65 59 62"
      stroke="#5C4636"
      strokeWidth="2.2"
      strokeLinecap="round"
    />
    <path
      d="M65 62C67 65 70 65 72 62"
      stroke="#5C4636"
      strokeWidth="2.2"
      strokeLinecap="round"
    />
    {/* Tiny pink nose & gentle smile */}
    <ellipse cx="62" cy="66.5" rx="2.4" ry="1.6" fill="#E28D97" />
    <path
      d="M59.5 69C60.8 70.5 63.2 70.5 64.5 69"
      stroke="#5C4636"
      strokeWidth="1.6"
      strokeLinecap="round"
    />
    {/* Warm cheek blush */}
    <ellipse cx="51" cy="67" rx="3.8" ry="2.2" fill="#F29CB8" fillOpacity="0.45" />
    <ellipse cx="73" cy="67" rx="3.8" ry="2.2" fill="#F29CB8" fillOpacity="0.45" />
    {/* Tucked front paw */}
    <ellipse cx="52" cy="79" rx="9" ry="5.5" fill="#FFF4E6" />
    {/* Gentle floating Zzz */}
    <text
      x="118"
      y="30"
      fill="#2F6B4F"
      fillOpacity="0.55"
      fontSize="13"
      fontWeight="700"
      fontFamily="sans-serif"
    >
      z
    </text>
    <text
      x="130"
      y="20"
      fill="#2F6B4F"
      fillOpacity="0.38"
      fontSize="16"
      fontWeight="700"
      fontFamily="sans-serif"
    >
      z
    </text>
    <text
      x="144"
      y="12"
      fill="#2F6B4F"
      fillOpacity="0.24"
      fontSize="11"
      fontWeight="700"
      fontFamily="sans-serif"
    >
      z
    </text>
  </svg>
);

function getOneTapHabitStep(goal: Goal, periodTarget?: number): number {
  const effectiveTarget =
    periodTarget ??
    (goal.trackingMode === 'periodic'
      ? goal.periodTarget || goal.dailyTarget || goal.totalTarget
      : goal.dailyTarget || goal.totalTarget);
  return getSmartGoalStep(goal.unit, effectiveTarget);
}

function parseClockTimeToMinutes(raw?: string | null): number | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  const m = trimmed.match(/^(\d{1,2})[:.](\d{2})/);
  if (!m) return null;
  const hh = Number(m[1]);
  const mm = Number(m[2]);
  if (!Number.isFinite(hh) || !Number.isFinite(mm) || hh < 0 || hh > 23 || mm < 0 || mm > 59) {
    return null;
  }
  return hh * 60 + mm;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  state,
  minimalMode = false,
  customizeMode,
  onExitCustomizeMode,
  heroCelebrateTick = 0,
  onWelcomeAllCatsBack,
  onOpenTimeAssistant,
  onAddBuJoEntry,
  onCompleteTask,
  onToggleTodoItem,
  onLogGoalProgress,
  onSnoozeGoalToday,
  onUnsnoozeGoalToday,
  onUpdateDailyLog,
  onToggleRestDay,
  onMarkYesterdayRestDay,
  onOpenYesterdayCatchup,
  onPetCat,
  onFeedCat,
  onFeedCatQuick,
  onPlayWithCat,
  onToggleWidget,
  onMoveWidget,
  onOpenOnboarding,
  onNavigateTab,
  onNavigateGoal,
  onOpenTarotDirect,
  onOpenMoodModal,
  onOpenQuickTransaction,
  onOpenLuckyColorsDirect,
  onOpenFamilyStatusOrManage,
  onOpenFocusTimer,
  onFocusCat,
  onOpenPlannerTarget,
  onActionToast,
  familyRoom = null,
  currentFamilyUid = '',
  currentUserName = '',
  onLogFamilyGoalProgress,
  onSendFamilyCheer,
  sharedTreats = state.sharedTreats ?? 0,
  onCareFamilyGoalCat,
  onOpenFamilyManage,
  onToggleGoalHealthConnect,
  onSyncHealthConnectGoalsNow,
  onOpenHistoryInsights,
  onOpenVoiceNote,
  onOpenQuickNote,
  onSyncNativeHealthConnect,
  nativeHealthSyncBusy = false,
  onOpenManualHealthEntry,
  onSaveHealthToDiary,
  isPro = false,
  onRequestPro,
  isDemoMode = false,
  weatherLoading = false,
  onRefreshWeather,
}) => {
  const isEn = state.language === 'en';
  const isSeniorMode = normalizeAppFontSize(state.fontSize) === 'elderly';
  const locale = isEn ? 'en-US' : 'th-TH';
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [mindfulOffset, setMindfulOffset] = useState(0);
  const [heroHeartBurst, setHeroHeartBurst] = useState<{ catId: string; tick: number } | null>(null);
  const [risingHearts, setRisingHearts] = useState<{ id: number; goalId: string }[]>([]);
  const [readingArticle, setReadingArticle] = useState<BuJoEntry | null>(null);

  // Restore Dashboard Daily Sister card if a previous version saved a dismissal key
  useEffect(() => {
    try {
      localStorage.removeItem('cattery_sister_greeting_dismissed_v1');
    } catch {
      // ignore storage errors
    }
  }, []);

  // Quick Habit confirmation + cat reward banner
  const [habitConfirm, setHabitConfirm] = useState<{
    id: number;
    goalId: string;
    goalTitle: string;
    loggedText: string;
    totalText: string;
    catRewardText: string;
    catName?: string;
    catCoat?: CatCoat;
    catId?: string;
    catStage?: CatStage;
    earnedFood: number;
    unlockedCat: boolean;
  } | null>(null);
  const habitConfirmTimerRef = useRef<number | null>(null);
  const animSeqRef = useRef<number>(0);
  const [showGoalsDuringRest, setShowGoalsDuringRest] = useState(false);
  const [locallyDoneFamilyGoalIds, setLocallyDoneFamilyGoalIds] = useState<string[]>([]);
  const [familyCatBusy, setFamilyCatBusy] = useState(false);
  const [familyCatAnim, setFamilyCatAnim] = useState<'idle' | 'jumping' | 'eating'>('idle');

  // Rest Day sub-emotion picker toggle & Feature Shortcuts Hub reactivity
  const [subEmotionOpen, setSubEmotionOpen] = useState(false);
  const [featureHubVersion, setFeatureHubVersion] = useState(0);
  useEffect(() => {
    const onHubUpdate = () => setFeatureHubVersion((v) => v + 1);
    window.addEventListener(FEATURE_HUB_UPDATED_EVENT, onHubUpdate);
    return () => window.removeEventListener(FEATURE_HUB_UPDATED_EVENT, onHubUpdate);
  }, []);
  const topFeatureShortcutIds = useMemo(
    () =>
      resolveTopFeatureShortcutIds({
        periodEnabled: state.periodSettings?.enabled !== false,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [featureHubVersion, state.periodSettings?.enabled]
  );

  // Cattery Mini-Widget live room interaction state
  const [selectedMiniCatId, setSelectedMiniCatId] = useState<string>('');
  const [miniPettedCatId, setMiniPettedCatId] = useState<string | null>(null);
  const [miniEatingCatId, setMiniEatingCatId] = useState<string | null>(null);
  const [miniCatReaction, setMiniCatReaction] = useState('');
  const [showCatRules, setShowCatRules] = useState(false);
  const miniCatTimerRef = useRef<number | null>(null);
  const [dashboardCatModal, setDashboardCatModal] = useState<
    | { kind: 'personal'; catId: string }
    | { kind: 'family'; goalId: string }
    | null
  >(null);
  const [modalCatReaction, setModalCatReaction] = useState<{
    catId: string;
    kind: 'pet' | 'feed' | 'info';
    message: string;
    tick: number;
  } | null>(null);
  const [homeGoalModalTarget, setHomeGoalModalTarget] = useState<HomeGoalModalTarget | null>(null);

  // Rest Day low-stimulus Quick Actions & Exit Confirmation states
  const [showExtraRestTools, setShowExtraRestTools] = useState(false);
  const [showRestNoteComposer, setShowRestNoteComposer] = useState(false);
  const [restNoteText, setRestNoteText] = useState('');
  const [confirmExitRestDayOpen, setConfirmExitRestDayOpen] = useState(false);
  const restMoodSectionRef = useRef<HTMLElement | null>(null);

  // Support Android System Back Gesture & Escape for Dashboard local modals
  useEffect(() => {
    if (!confirmExitRestDayOpen && !dashboardCatModal && !showRestNoteComposer) return;
    const handleCloseTopmost = (e: Event) => {
      if (e.defaultPrevented) return;
      if (confirmExitRestDayOpen) {
        setConfirmExitRestDayOpen(false);
        e.preventDefault();
        return;
      }
      if (dashboardCatModal) {
        setDashboardCatModal(null);
        e.preventDefault();
        return;
      }
      if (showRestNoteComposer) {
        setShowRestNoteComposer(false);
        e.preventDefault();
      }
    };
    window.addEventListener('cattery:close-topmost-modal', handleCloseTopmost);
    return () => window.removeEventListener('cattery:close-topmost-modal', handleCloseTopmost);
  }, [confirmExitRestDayOpen, dashboardCatModal, showRestNoteComposer]);

  const nowDate = new Date();
  const periodSchedule = normalizeTimePeriodSchedule(state.timePeriodSchedule);
  const todayDate = getLogicalTodayDate(state.customDayStart, nowDate);
  const todayKey = getLogicalTodayKey(state.customDayStart, nowDate);
  const currentPeriod = detectCurrentTimePeriod(nowDate, periodSchedule, state.customDayStart);
  const isLateNight = isInLateNightCarryover(state.customDayStart, nowDate);

  const todayLog = state.dailyLogs[todayKey] || {
    date: todayKey,
    goalProgress: {},
    moodTags: [],
    focusDimensions: [],
    activities: [],
  };
  const isRestDayToday = Boolean(todayLog.restDay);

  const yesterdayKey = getPreviousDateKey(todayKey);
  const YESTERDAY_PROMPT_DISMISSED_KEY = 'cattery_yesterday_prompt_dismissed_v1';
  const [yesterdayPromptDismissed, setYesterdayPromptDismissed] = useState<boolean>(() => {
    try {
      return (
        typeof window !== 'undefined' &&
        window.localStorage.getItem(YESTERDAY_PROMPT_DISMISSED_KEY) === todayKey
      );
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      const dismissedDate =
        typeof window !== 'undefined'
          ? window.localStorage.getItem(YESTERDAY_PROMPT_DISMISSED_KEY)
          : null;
      setYesterdayPromptDismissed(dismissedDate === todayKey);
    } catch {
      setYesterdayPromptDismissed(false);
    }
  }, [todayKey]);

  const dismissYesterdayPromptForToday = () => {
    setYesterdayPromptDismissed(true);
    try {
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(YESTERDAY_PROMPT_DISMISSED_KEY, todayKey);
      }
    } catch {
      // Ignore storage errors in private browsing
    }
  };

  const showYesterdaySoftBanner = useMemo(() => {
    if (customizeMode || yesterdayPromptDismissed) return false;

    const yLog = state.dailyLogs[yesterdayKey];
    const hasYesterdayDailyRecord = Boolean(
      yLog &&
        (Boolean(yLog.moodScore) ||
          Boolean(yLog.restDay) ||
          Boolean(yLog.tarotDraw) ||
          Object.values(yLog.goalProgress || {}).some((v) => Number(v) > 0))
    );
    if (hasYesterdayDailyRecord) return false;

    const hasYesterdayEntry = state.bujoEntries.some(
      (e) => e.date === yesterdayKey && (e.status === 'done' || e.content.trim().length > 0)
    );
    if (hasYesterdayEntry) return false;

    const hasYesterdayTx = state.transactions.some((tx) => tx.date === yesterdayKey);
    if (hasYesterdayTx) return false;

    // Only prompt returning users who have prior usage history BEFORE yesterday
    // so brand-new / first-day users are never asked about yesterday.
    const hasPriorLog = Object.entries(state.dailyLogs).some(([dk, log]) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dk) || dk >= yesterdayKey || !log) return false;
      return (
        Boolean(log.moodScore) ||
        Boolean(log.restDay) ||
        Boolean(log.tarotDraw) ||
        Object.values(log.goalProgress || {}).some((v) => Number(v) > 0)
      );
    });
    const hasPriorEntry = state.bujoEntries.some(
      (e) => /^\d{4}-\d{2}-\d{2}$/.test(e.date) && e.date < yesterdayKey
    );
    const hasPriorTx = state.transactions.some(
      (tx) => /^\d{4}-\d{2}-\d{2}$/.test(tx.date) && tx.date < yesterdayKey
    );
    const hasPriorGoal = state.goals.some((g) => {
      const createdDay = typeof g.createdAt === 'string' ? g.createdAt.slice(0, 10) : '';
      return /^\d{4}-\d{2}-\d{2}$/.test(createdDay) && createdDay < yesterdayKey;
    });
    const hasPriorCat = state.cats.some((c) => {
      if (!c.unlocked) return false;
      const dates = [c.unlockedAt, c.lastFedAt, c.lastProgressAt];
      return dates.some((d) => {
        const day = typeof d === 'string' ? d.slice(0, 10) : '';
        return /^\d{4}-\d{2}-\d{2}$/.test(day) && day < yesterdayKey;
      });
    });

    return hasPriorLog || hasPriorEntry || hasPriorTx || hasPriorGoal || hasPriorCat;
  }, [
    customizeMode,
    yesterdayPromptDismissed,
    yesterdayKey,
    state.dailyLogs,
    state.bujoEntries,
    state.transactions,
    state.goals,
    state.cats,
  ]);

  const yesterdayShortLabel = useMemo(() => {
    const [yy, mm, dd] = yesterdayKey.split('-').map(Number);
    const dt = new Date(yy, (mm || 1) - 1, dd || 1);
    if (isEn) {
      return dt.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
    }
    const thaiMonths = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
    return `${dt.getDate()} ${thaiMonths[dt.getMonth()] || ''}`;
  }, [yesterdayKey, isEn]);

  useEffect(() => {
    if (isRestDayToday) {
      setShowGoalsDuringRest(false);
    }
  }, [isRestDayToday]);

  // Active goals & currently owned present companion cats
  const activeGoals = useMemo(
    () =>
      sortGoalsByPriority(
        state.goals.filter((g) => isActivePersonalGoal(g)),
        state.dailyLogs,
        todayKey
      ),
    [state.goals, state.dailyLogs, todayKey]
  );

  const activeCats = useMemo(
    () => state.cats.filter((c) => !c.inHallOfFame && !c.archivedRetired),
    [state.cats]
  );

  const unlockedRoomCats = useMemo(
    () =>
      activeCats.filter(
        (c) => Boolean(c.unlocked) && !(c as { isLocked?: boolean }).isLocked
      ),
    [activeCats]
  );

  const ownedCurrentCats = useMemo(
    () => unlockedRoomCats.filter((c) => !c.isRunaway),
    [unlockedRoomCats]
  );

  const totalUnlockedCatCount = useMemo(
    () => state.cats.filter((c) => Boolean(c.unlocked)).length,
    [state.cats]
  );

  const primaryCat = useMemo(
    () => ownedCurrentCats[0] || unlockedRoomCats[0] || activeCats.find((c) => Boolean(c.unlocked)),
    [ownedCurrentCats, unlockedRoomCats, activeCats]
  );

  const focusedMiniCat = useMemo(() => {
    if (ownedCurrentCats.length === 0) return undefined;
    return ownedCurrentCats.find((c) => c.id === selectedMiniCatId) || ownedCurrentCats[0];
  }, [ownedCurrentCats, selectedMiniCatId]);

  // Partition habits strictly by period completion (Day / Week / Month / Cumulative) + unified dismissal.
  // Periodic goals (e.g. 3x/week) remain active at 1/3 and 2/3, then move to Completed immediately at 3/3.
  const completedHabitsList = useMemo(
    () =>
      activeGoals.filter((g) => getGoalTodayDisplayProgress(g, state.dailyLogs, todayKey).isDone),
    [activeGoals, state.dailyLogs, todayKey]
  );

  const pendingHabitsList = useMemo(
    () =>
      activeGoals.filter((g) => {
        const isDone = getGoalTodayDisplayProgress(g, state.dailyLogs, todayKey).isDone;
        return (
          !isDone &&
          !isGoalSnoozedForToday(g, state.dailyLogs, todayKey, state.snoozedGoalsUntil)
        );
      }),
    [activeGoals, state.dailyLogs, state.snoozedGoalsUntil, todayKey]
  );

  const completedGoalsToday = completedHabitsList.length;

  // 3-Tier Priority Summary for Today's To-Do & Appointments Card
  // Tier 1: Today's appointments, reminders, or timed tasks coming up within the next 3 hours (max 2)
  // Tier 2: Remaining pending appointments / tasks / To-Do items for today (max 2)
  // Tier 3: Empty state ("วันนี้ไม่มีนัดหมายหรือรายการค้างแล้ว")
  const todayScheduleSummary = useMemo(
    () =>
      getTodayPendingScheduleSummary({
        calendarEvents: state.calendarEvents.filter(
          (ev) => !isGoogleCalendarEventHidden(ev, state.hiddenGoogleEventIds)
        ),
        familyCalendarItems: familyRoom?.sharedCalendarItems,
        bujoEntries: state.bujoEntries,
        todoList: state.todoList,
        todayKey,
        nowDate,
      }),
    [
      state.calendarEvents,
      state.hiddenGoogleEventIds,
      state.bujoEntries,
      state.todoList,
      familyRoom?.sharedCalendarItems,
      todayKey,
      nowDate,
    ]
  );

  // Today's Journal entries (Single Source of Truth matching PlannerView & DailyDiaryView)
  const todayJournalEntries = useMemo(
    () => getDailyJournalNotes(state.bujoEntries, todayKey),
    [state.bujoEntries, todayKey]
  );

  // Today's transactions & totals for Home Quick Finance summary (Single Source of Truth)
  const todayTransactions = useMemo(
    () => state.transactions.filter((tx) => tx.date === todayKey),
    [state.transactions, todayKey]
  );

  const todayFinanceSummary = useMemo(
    () => summarizeTransactions(todayTransactions),
    [todayTransactions]
  );
  const todayExpenseTotal = todayFinanceSummary.expense;
  const todayIncomeTotal = todayFinanceSummary.income;
  const todaySavingTotal = todayFinanceSummary.saving;

  // Strictly today's logged mood only (never leak yesterday's mood onto Home)
  const todayMoodScore = todayLog.moodScore;

  // Normalized dashboard widget order (always includes Health Connect below todayFocus)
  const orderedWidgets = useMemo(
    () => normalizeDashboardWidgets(state.dashboardConfig),
    [state.dashboardConfig]
  );

  const todayEffectiveHealth = useMemo(
    () => getEffectiveDailyHealthMetrics(todayKey, state.dailyLogs, state.healthData, state.goals),
    [todayKey, state.dailyLogs, state.healthData, state.goals]
  );

  // Adaptive emotional tone linked to today's mood check-in, merged sleep hours, Rest Day, onboarding tone, and goal momentum
  const adaptiveTone = useMemo(
    () =>
      detectAdaptiveEmotionalTone({
        todayLog,
        sleepMinutes: todayEffectiveHealth.sleepMinutes,
        completedGoalsToday,
        totalActiveGoals: activeGoals.length,
        onboardingProfile: state.onboardingProfile,
      }),
    [
      todayLog,
      todayEffectiveHealth.sleepMinutes,
      completedGoalsToday,
      activeGoals.length,
      state.onboardingProfile,
    ]
  );

  // Pure read-only mindful note exclusively for Rest Day Sanctuary when user taps for an extra cozy line
  // (Never calls getSisterConversation on Home mount, so localStorage visitDates/slotCache/shownMilestones stay untouched)
  const restDayExtraNote = useMemo(() => {
    if (!isRestDayToday || mindfulOffset <= 0) return '';
    const note = getDailyMindfulNote(todayKey, adaptiveTone.tone, mindfulOffset - 1);
    return isEn ? note.quoteEn : note.quoteTh;
  }, [isRestDayToday, mindfulOffset, todayKey, adaptiveTone.tone, isEn]);

  // Short 1–2 line Home card teaser from a separate pool so opening Daily Sister modal never repeats the same copy
  const homeSisterTeaser = useMemo(
    () =>
      buildHomeSisterTeaser({
        period: currentPeriod,
        tone: adaptiveTone.tone,
        dateKey: todayKey,
        language: state.language,
        isRestDay: isRestDayToday,
        userContext: {
          userName: state.userName || currentUserName,
          cats: state.cats,
          dailyLogs: state.dailyLogs,
          bujoEntries: state.bujoEntries,
          transactions: state.transactions,
          todayLog,
          healthData: state.healthData,
          weather: todayLog.weatherSnapshot,
          completedGoalsToday,
          totalActiveGoals: activeGoals.length,
          moodScore: todayMoodScore,
          firstActiveDate: state.firstActiveDate,
          isDemoMode,
          isPro,
          onboardingProfile: state.onboardingProfile,
        },
      }),
    [
      currentPeriod,
      adaptiveTone.tone,
      todayKey,
      state.language,
      isRestDayToday,
      state.userName,
      currentUserName,
      state.cats,
      state.dailyLogs,
      state.bujoEntries,
      state.transactions,
      todayLog,
      state.healthData,
      state.firstActiveDate,
      state.onboardingProfile,
      isDemoMode,
      isPro,
      completedGoalsToday,
      activeGoals.length,
      todayMoodScore,
    ]
  );

  // Handlers
  const handleLogHabitAmount = (goal: Goal, rawAmount: number) => {
    const amount = Number.isFinite(rawAmount) && rawAmount !== 0 ? rawAmount : getOneTapHabitStep(goal);
    const prevToday = todayLog.goalProgress[goal.id] || 0;
    const prevDisplay = getGoalTodayDisplayProgress(goal, state.dailyLogs, todayKey);
    const prevLogged = prevDisplay.logged;
    const target = Math.max(1, prevDisplay.target);
    const nextLogged = Number(Math.max(0, prevLogged + amount).toFixed(2));
    const periodLabel = isEn ? prevDisplay.labelEn : prevDisplay.labelTh;

    const unitLabel = getGoalDisplayUnit(goal);

    // Negative adjustment (undo / fixing over-entry): subtract directly with ZERO fish/food rewards
    if (amount < 0) {
      if (prevToday <= 0 && goal.currentProgress <= 0) return;
      onLogGoalProgress(goal.id, amount);
      const adjustedText = `${amount.toLocaleString(locale)} ${unitLabel}`;
      const totalText = formatPersonalGoalProgressLabel(goal, state.dailyLogs, todayKey, isEn, {
        overrideLogged: nextLogged,
      });
      onActionToast?.(
        isEn
          ? `Adjusted "${goal.title}" (${adjustedText})`
          : `ปรับลดยอด "${goal.title}" (${adjustedText})`,
        `${periodLabel}: ${totalText}`
      );
      return;
    }

    // Positive progress (amount > 0): calculate exact rewards matching useJournalStore
    const earnedFood = previewGoalFoodAward(state, goal, amount, todayKey);
    const justCompletedTarget = prevLogged < target && nextLogged >= target;

    const linkedCat =
      state.cats.find((c) => !c.archivedRetired && !c.inHallOfFame && c.goalId === goal.id) ||
      state.cats.find((c) => c.goalId === goal.id);
    const unlockedCat = Boolean(
      linkedCat && !linkedCat.unlocked && prevToday === 0 && goal.currentProgress === 0
    );

    onLogGoalProgress(goal.id, amount);

    // Visual-First feedback: launch rising heart toward Hero Cattery Room & bounce linked cat
    animSeqRef.current += 1;
    const heartSeq = Date.now() * 1000 + (animSeqRef.current % 1000);
    setRisingHearts((prev) => [...prev.slice(-4), { id: heartSeq, goalId: goal.id }]);
    window.setTimeout(() => {
      setRisingHearts((prev) => prev.filter((h) => h.id !== heartSeq));
    }, 1100);
    if (linkedCat && linkedCat.unlocked) {
      setHeroHeartBurst({ catId: linkedCat.id, tick: heartSeq });
      setSelectedMiniCatId(linkedCat.id);
    }

    const catDisplayName = linkedCat?.name || (isEn ? 'your companion cat' : 'น้องแมวคู่ใจ');
    const catDisplayNameTh = formatCatNameTh(linkedCat?.name, 'น้องแมวคู่ใจ');
    let catRewardText = '';
    if (unlockedCat) {
      catRewardText = isEn
        ? `Unlocked ${catDisplayName}! +30 welcome cat food`
        : `ปลดล็อก${catDisplayNameTh}เข้าบ้านแมวแล้ว! (+30 อาหารต้อนรับ)`;
    } else if (earnedFood > 0) {
      catRewardText = justCompletedTarget
        ? isEn
          ? `${catDisplayName} earned +${earnedFood} food (incl. +25 goal bonus!)`
          : `${catDisplayNameTh}ได้รับอาหาร +${earnedFood} หน่วย (รวมโบนัสครบเป้า +25!)`
        : isEn
        ? `${catDisplayName} earned +${earnedFood} food`
        : `${catDisplayNameTh}ได้รับอาหาร +${earnedFood} หน่วย`;
    } else {
      catRewardText = isEn
        ? `Goal target complete! ${catDisplayName} is super proud of you`
        : `ครบเป้าหมายรอบนี้แล้ว! ${catDisplayNameTh}ภูมิใจในตัวคุณมาก`;
    }

    const loggedText =
      target <= 1 && nextLogged >= target
        ? isEn
          ? 'Done ✓'
          : 'ทำครบแล้ว ✓'
        : `+${amount.toLocaleString(locale)} ${unitLabel}`;
    const totalText = formatPersonalGoalProgressLabel(goal, state.dailyLogs, todayKey, isEn, {
      overrideLogged: nextLogged,
    });
    const confirmId = heartSeq;

    if (!unlockedCat) {
      setHabitConfirm({
        id: confirmId,
        goalId: goal.id,
        goalTitle: goal.title,
        loggedText,
        totalText,
        catRewardText,
        catName: linkedCat?.name,
        catCoat: linkedCat?.coat,
        catId: linkedCat?.id,
        catStage: linkedCat ? getCatStageInfo(linkedCat.xp).stage : 1,
        earnedFood,
        unlockedCat: false,
      });

      if (habitConfirmTimerRef.current) {
        window.clearTimeout(habitConfirmTimerRef.current);
      }
      habitConfirmTimerRef.current = window.setTimeout(() => {
        setHabitConfirm((prev) => (prev?.id === confirmId ? null : prev));
      }, 4500);

      onActionToast?.(
        isEn
          ? `Saved ${goal.title} · ${totalText}`
          : `บันทึก "${goal.title}" · ${totalText}`,
        catRewardText
      );
    }
  };

  const handleMiniCatInteract = () => {
    const targetCat = focusedMiniCat;
    if (!targetCat) {
      onNavigateTab('goals');
      return;
    }
    const fed = onFeedCatQuick ? onFeedCatQuick(targetCat.id) : false;
    if (miniCatTimerRef.current) {
      window.clearTimeout(miniCatTimerRef.current);
    }
    if (fed) {
      setMiniEatingCatId(targetCat.id);
      setMiniPettedCatId(null);
      setMiniCatReaction(
        isEn
          ? `Yum! ${targetCat.name} is happy (+Happiness)`
          : `งั่มๆ ${targetCat.name} ชอบมาก! (+ความสุข)`
      );
    } else {
      onPetCat(targetCat.id);
      setMiniPettedCatId(targetCat.id);
      setMiniEatingCatId(null);
      setMiniCatReaction(
        isEn
          ? `Purr~ ${targetCat.name} loves your pets (+8 Happiness)`
          : `เมี้ยว~ ${targetCat.name} อารมณ์ดีมาก (+8 ความสุข)`
      );
    }
    miniCatTimerRef.current = window.setTimeout(() => {
      setMiniEatingCatId(null);
      setMiniPettedCatId(null);
      setMiniCatReaction('');
    }, 2000);
  };

  // Render helper wrapping each card with Customization Mode controls
  const renderCardWrapper = (
    id: DashboardWidgetId,
    index: number,
    visible: boolean,
    content: React.ReactNode
  ) => {
    if (!visible && !customizeMode) return null;
    const labelMeta = WIDGET_LABELS[id];
    return (
      <div
        key={id}
        id={`widget-${id}`}
        className={`relative transition-all ${
          customizeMode
            ? visible
              ? 'ring-2 ring-[#2F6B4F]/35 rounded-3xl p-2 bg-[#2F6B4F]/[0.03]'
              : 'ring-1 ring-dashed ring-black/20 dark:ring-white/20 rounded-3xl p-2 opacity-55'
            : ''
        }`}
      >
        {customizeMode && (
          <div className="flex items-center justify-between gap-2 px-2 pb-2 mb-1.5 border-b border-black/8 dark:border-white/10">
            <span className="text-xs font-semibold text-[#1A2620] dark:text-[#EDF2EE] leading-snug break-words">
              {index + 1}. {isEn ? labelMeta.en : labelMeta.th}
            </span>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                disabled={index === 0}
                onClick={() => onMoveWidget(id, 'up')}
                aria-label={isEn ? 'Move card up' : 'เลื่อนขึ้น'}
                className="w-8 h-8 rounded-lg border border-black/10 dark:border-white/15 bg-white dark:bg-[#17211C] flex items-center justify-center disabled:opacity-30 shrink-0"
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={index === orderedWidgets.length - 1}
                onClick={() => onMoveWidget(id, 'down')}
                aria-label={isEn ? 'Move card down' : 'เลื่อนลง'}
                className="w-8 h-8 rounded-lg border border-black/10 dark:border-white/15 bg-white dark:bg-[#17211C] flex items-center justify-center disabled:opacity-30 shrink-0"
              >
                <ArrowDown className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                role="switch"
                aria-checked={visible}
                onClick={() => onToggleWidget(id)}
                aria-label={visible ? (isEn ? 'Hide card' : 'ซ่อนการ์ด') : isEn ? 'Show card' : 'แสดงการ์ด'}
                className={`h-8 px-2.5 rounded-lg text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors ${
                  visible
                    ? 'bg-[#2F6B4F] text-white'
                    : 'bg-white dark:bg-[#17211C] border border-black/15 dark:border-white/15 text-[#5E6B63]'
                }`}
              >
                {visible ? <Eye className="w-3.5 h-3.5 shrink-0" /> : <EyeOff className="w-3.5 h-3.5 shrink-0" />}
                <span>{visible ? (isEn ? 'Shown' : 'แสดง') : isEn ? 'Hidden' : 'ซ่อน'}</span>
              </button>
            </div>
          </div>
        )}
        <div className={customizeMode && !visible ? 'pointer-events-none select-none' : ''}>
          {content}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4 max-w-4xl mx-auto">
      {/* First-Time Contextual Tip Banner (Home) */}
      {!customizeMode && !isRestDayToday && (
        <PageTipBanner tipId="home" language={state.language} />
      )}

      {/* Soft Banner: Gentle Yesterday Backfill / Rest Day Check-In (Non-blocking) */}
      {showYesterdaySoftBanner && (
        <section
          aria-label={isEn ? 'Yesterday check-in reminder' : 'ชวนบันทึกย้อนหลังเมื่อวาน'}
          className="rounded-2xl sm:rounded-3xl bg-gradient-to-r from-[#FAF6EC] via-[#F4F9F3] to-[#EEF7F0] dark:from-[#1B251F] dark:via-[#17231C] dark:to-[#142019] border border-[#2F6B4F]/20 dark:border-[#7AC49D]/25 px-4 py-3.5 shadow-2xs space-y-3"
        >
          <div className="flex items-start gap-2.5">
            <div
              aria-hidden="true"
              className="w-8 h-8 rounded-xl bg-[#2F6B4F]/12 dark:bg-[#7AC49D]/15 text-[#2F6B4F] dark:text-[#86CEA6] flex items-center justify-center shrink-0 mt-0.5"
            >
              <CalendarDays className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0 space-y-0.5">
              <div className="text-[11px] font-semibold text-[#2F6B4F] dark:text-[#86CEA6]">
                {isEn
                  ? `Yesterday · ${yesterdayShortLabel}`
                  : `บันทึกย้อนหลังเมื่อวาน · ${yesterdayShortLabel}`}
              </div>
              <p className="text-sm font-medium text-[#1A2620] dark:text-[#EDF2EE] leading-relaxed break-words">
                {isEn
                  ? 'Was yesterday a busy day? Would you like to log yesterday or mark it as a Rest Day?'
                  : 'เมื่อวานยุ่งๆ หรือเปล่าคะ? อยากแวะไปบันทึกย้อนหลัง หรือตั้งเมื่อวานเป็นวันพักใจไหม?'}
              </p>
            </div>
            <button
              type="button"
              onClick={dismissYesterdayPromptForToday}
              aria-label={isEn ? 'Skip for today' : 'ข้ามสำหรับวันนี้'}
              className="min-h-[34px] min-w-[34px] rounded-xl text-[#5E6B63] dark:text-[#98A69D] hover:bg-black/5 dark:hover:bg-white/8 flex items-center justify-center shrink-0 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 pl-0 sm:pl-10">
            <button
              type="button"
              onClick={() => {
                if (onOpenYesterdayCatchup) {
                  onOpenYesterdayCatchup(yesterdayKey);
                } else {
                  onOpenPlannerTarget({
                    horizon: 'day',
                    date: yesterdayKey,
                    diaryMode: false,
                  });
                }
              }}
              className="min-h-[38px] px-3.5 rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs sm:text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors active:scale-[0.98]"
            >
              <PenLine className="w-3.5 h-3.5 shrink-0" />
              <span>{isEn ? 'Log Yesterday' : 'จดย้อนหลังเมื่อวาน'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onMarkYesterdayRestDay?.(yesterdayKey);
                dismissYesterdayPromptForToday();
              }}
              className="min-h-[38px] px-3.5 rounded-xl bg-white/95 dark:bg-[#17211C] border border-[#2F6B4F]/30 dark:border-[#7AC49D]/30 text-[#23593E] dark:text-[#86CEA6] hover:bg-[#EEF7F1] dark:hover:bg-[#1C2D23] text-xs sm:text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors active:scale-[0.98]"
            >
              <Leaf className="w-3.5 h-3.5 shrink-0" />
              <span>{isEn ? 'Mark as Rest Day' : 'ตั้งเป็นวันพักใจ'}</span>
            </button>

            <button
              type="button"
              onClick={dismissYesterdayPromptForToday}
              className="min-h-[38px] px-3 rounded-xl text-xs font-medium text-[#5E6B63] dark:text-[#98A69D] hover:bg-black/5 dark:hover:bg-white/8 inline-flex items-center justify-center gap-1 transition-colors"
            >
              <X className="w-3.5 h-3.5 shrink-0" />
              <span>{isEn ? 'Skip' : 'ข้าม'}</span>
            </button>
          </div>
        </section>
      )}

      {/* Customization Mode Active Banner */}
      {customizeMode && (
        <div className="rounded-2xl bg-[#2F6B4F] text-white px-4 py-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 shadow-sm">
          <div className="flex-1 min-w-0">
            <div className="text-xs sm:text-sm font-semibold break-words">
              {isEn ? 'Customize Home Layout' : 'โหมดแก้ไขหน้าหลัก'}
            </div>
            <p className="text-[11px] opacity-90 break-words">
              {isEn
                ? 'Toggle cards ON/OFF or reorder them with arrows. Changes save automatically.'
                : 'แตะเปิด-ปิด หรือกดลูกศรขึ้น-ลงเพื่อจัดลำดับการ์ด ระบบบันทึกให้อัตโนมัติ'}
            </p>
          </div>
          <button
            type="button"
            onClick={onExitCustomizeMode}
            className="min-h-[38px] px-4 rounded-xl bg-white text-[#2F6B4F] text-xs font-semibold whitespace-nowrap shrink-0"
          >
            {isEn ? 'Done' : 'เสร็จสิ้น'}
          </button>
        </div>
      )}

      {/* Minimalist Rest Day / Low-Energy Healing Sanctuary Dashboard */}
      {isRestDayToday && !customizeMode && (
        <div className="space-y-4">
          {/* 1. Dedicated Rest Day Sanctuary Card with Sleeping Cat on Pillow */}
          <section className="rounded-3xl bg-gradient-to-br from-[#EAF6EE] via-[#F2FAF5] to-[#E4F3E9] dark:from-[#15281E] dark:via-[#14231B] dark:to-[#111E17] border border-[#2F6B4F]/25 dark:border-[#7AC49D]/25 p-5 sm:p-6 space-y-5 shadow-xs">
            {/* Top Bar: Rest Mode Title + Calm Switch-Back */}
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#23593E] dark:text-[#86CEA6]">
                <Leaf className="w-4 h-4 shrink-0" />
                <span>
                  {isEn ? 'Rest Day · Healing Sanctuary' : 'โหมดวันนี้ขอพักใจ'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setConfirmExitRestDayOpen(true)}
                className="min-h-[40px] px-3.5 rounded-xl border border-[#2F6B4F]/25 dark:border-[#7AC49D]/25 bg-white/90 dark:bg-[#17211C] text-[#324039] dark:text-[#D1DDD6] hover:border-[var(--accent)] hover:text-[var(--accent)] dark:hover:text-[var(--accent-dark-text)] text-xs font-semibold transition-colors whitespace-nowrap"
              >
                {isEn ? 'Return to Normal Mode' : 'กลับมาโหมดปกติ'}
              </button>
            </div>

            {/* Centerpiece: User's Real Companion Cat Sleeping with zZz + Comforting Message */}
            {(() => {
              const restCompanionCat = focusedMiniCat || primaryCat;
              const rawCatName = restCompanionCat?.name?.trim() || '';
              const restCatNameTh = rawCatName
                ? rawCatName.startsWith('น้อง')
                  ? rawCatName
                  : `น้อง${rawCatName}`
                : 'น้องแมว';
              const restCatNameEn = rawCatName || 'your cat';

              return (
                <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-6 text-center sm:text-left">
                  <div className="relative w-32 h-32 sm:w-36 sm:h-36 shrink-0 flex flex-col items-center justify-end overflow-visible">
                    {restCompanionCat ? (
                      <>
                        {/* Soft pillow shadow underneath the sleeping cat */}
                        <div
                          aria-hidden="true"
                          className="absolute bottom-1.5 inset-x-3 h-7 rounded-full bg-[#D5EBDD] dark:bg-[#1D3528] border border-[#2F6B4F]/15 dark:border-[#7AC49D]/20 shadow-inner"
                        />
                        {/* Floating animated zZz sleep effect */}
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute top-0 right-2 flex items-end gap-0.5 select-none font-bold text-[#2F6B4F] dark:text-[#86CEA6]"
                        >
                          <span className="text-xs cat-anim-zzz">z</span>
                          <span
                            className="text-sm cat-anim-zzz"
                            style={{ animationDelay: '0.45s' }}
                          >
                            Z
                          </span>
                          <span
                            className="text-[11px] cat-anim-zzz"
                            style={{ animationDelay: '0.9s' }}
                          >
                            z
                          </span>
                        </div>
                        <UnifiedCatAvatar
                          cat={restCompanionCat}
                          goals={state.goals}
                          allCats={state.cats}
                          animState="sleeping"
                          size={120}
                          language={state.language}
                          className="relative z-10 drop-shadow-xs"
                        />
                      </>
                    ) : (
                      <>
                        {/* Floating animated zZz sleep effect for default pillow illustration */}
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute top-0 right-2 flex items-end gap-0.5 select-none font-bold text-[#2F6B4F] dark:text-[#86CEA6]"
                        >
                          <span className="text-xs cat-anim-zzz">z</span>
                          <span
                            className="text-sm cat-anim-zzz"
                            style={{ animationDelay: '0.45s' }}
                          >
                            Z
                          </span>
                          <span
                            className="text-[11px] cat-anim-zzz"
                            style={{ animationDelay: '0.9s' }}
                          >
                            z
                          </span>
                        </div>
                        <SleepingCatOnPillowIllustration className="w-full h-auto drop-shadow-2xs" />
                      </>
                    )}
                  </div>

                  <div className="min-w-0 flex-1 space-y-2.5">
                    <div className="flex items-center justify-center sm:justify-start gap-2.5">
                      {!avatarFailed ? (
                        <img
                          src={getSisterAvatarUrl({ pose: 'comfort' })}
                          alt={isEn ? 'Daily Sister' : 'พี่สาวประจำวัน'}
                          referrerPolicy="no-referrer"
                          onError={() => setAvatarFailed(true)}
                          className="w-10 h-10 rounded-full object-cover border-2 border-white dark:border-[#17211C] shadow-xs shrink-0"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent-dark-text)] flex items-center justify-center text-base shrink-0">
                          🌿
                        </div>
                      )}
                      <span className="text-xs font-semibold text-[#5E6B63] dark:text-[#98A69D]">
                        {isEn ? 'A quiet note from Daily Sister' : 'ข้อความอุ่นๆ จากพี่สาวประจำวัน'}
                      </span>
                    </div>
                    <h2 className="text-lg sm:text-xl font-bold text-[#1A2620] dark:text-white leading-snug break-words">
                      {isEn ? 'Today is our Rest Day' : 'วันนี้เป็นวันพักใจของเรา'}
                    </h2>
                    <p className="text-sm text-[#324039] dark:text-[#D1DDD6] leading-relaxed break-words">
                      {isEn
                        ? `Today ${restCatNameEn} is resting quietly beside you. I've protected your Self-Care Days and kept ${restCatNameEn} fed and cozy.`
                        : `วันนี้${restCatNameTh}กำลังนอนพักผ่อนอยู่เป็นเพื่อนนะ พี่ช่วยรักษาวันดูแลตัวเองต่อเนื่องและดูแลความอิ่มให้น้องเรียบร้อยแล้ว`}
                    </p>
                    {mindfulOffset > 0 && restDayExtraNote && (
                      <p className="text-xs sm:text-sm text-[#23593E] dark:text-[#86CEA6] leading-relaxed break-words pt-1 border-t border-[#2F6B4F]/15 dark:border-[#7AC49D]/15">
                        {restDayExtraNote}
                      </p>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* Compact Family Care Alert (when another member is on Rest Day or stressed/tired today) */}
            <FamilyCareCompactCard
              familyRoom={familyRoom}
              currentFamilyUid={currentFamilyUid}
              todayKey={todayKey}
              language={state.language}
              onSendFamilyCheer={onSendFamilyCheer}
            />

            {/* Calm Zero-Pressure Quick Actions for Rest Day */}
            <div className="space-y-2.5">
              <div className={`grid gap-2.5 ${onOpenVoiceNote ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-2'}`}>
                {onOpenVoiceNote && (
                  <button
                    type="button"
                    onClick={onOpenVoiceNote}
                    className="min-h-[46px] px-3.5 rounded-2xl bg-white dark:bg-[#17211C] border border-[var(--accent-border)] text-xs sm:text-[13px] font-semibold text-[#1A2620] dark:text-[#EDF2EE] hover:border-[var(--accent)] transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap"
                  >
                    <Mic className="w-4 h-4 text-[var(--accent)] dark:text-[var(--accent-dark-text)] shrink-0" />
                    <span>{isEn ? 'Voice Note' : 'บันทึกเสียง'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setShowRestNoteComposer((prev) => !prev)}
                  className={`min-h-[46px] px-3.5 rounded-2xl border text-xs sm:text-[13px] font-semibold transition-colors inline-flex items-center justify-center gap-2 ${
                    showRestNoteComposer
                      ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
                      : 'bg-white dark:bg-[#17211C] border-[var(--accent-border)] text-[#1A2620] dark:text-[#EDF2EE] hover:border-[var(--accent)]'
                  }`}
                >
                  <PenLine className="w-4 h-4 shrink-0" />
                  <span>{isEn ? 'Light Note' : 'จดเบาๆ'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    restMoodSectionRef.current?.scrollIntoView({
                      behavior: 'smooth',
                      block: 'center',
                    });
                  }}
                  className={`min-h-[46px] px-3.5 rounded-2xl bg-white dark:bg-[#17211C] border border-[var(--accent-border)] text-xs sm:text-[13px] font-semibold text-[#1A2620] dark:text-[#EDF2EE] hover:border-[var(--accent)] transition-colors inline-flex items-center justify-center gap-2 ${
                    onOpenVoiceNote ? 'col-span-2 sm:col-span-1' : ''
                  }`}
                >
                  <Smile className="w-4 h-4 text-[var(--accent)] dark:text-[var(--accent-dark-text)] shrink-0" />
                  <span>{isEn ? 'Mood Check-in' : 'เช็กอินความรู้สึก'}</span>
                </button>
              </div>

              {showRestNoteComposer && (
                <div className="p-3.5 rounded-2xl bg-white/95 dark:bg-[#17211C] border border-[var(--accent-border)] space-y-2.5">
                  <textarea
                    rows={3}
                    value={restNoteText}
                    onChange={(e) => setRestNoteText(e.target.value)}
                    placeholder={
                      isEn
                        ? 'Write anything light on your mind today...'
                        : 'อยากเขียนระบาย หรือบันทึกเรื่องราวเบาๆ อะไรวันนี้ไหมคะ...'
                    }
                    className="w-full rounded-xl border border-black/10 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] p-3 text-sm focus:outline-none focus:border-[var(--accent)]"
                  />
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowRestNoteComposer(false)}
                      className="min-h-[38px] px-3 rounded-xl text-xs font-medium text-[#5E6B63] dark:text-[#98A69D] hover:bg-black/5 dark:hover:bg-white/5"
                    >
                      {isEn ? 'Cancel' : 'ยกเลิก'}
                    </button>
                    <button
                      type="button"
                      disabled={!restNoteText.trim()}
                      onClick={() => {
                        const content = restNoteText.trim();
                        if (!content) return;
                        onAddBuJoEntry({
                          date: todayKey,
                          type: 'note',
                          content,
                          topic: 'บันทึกวันพักใจ',
                          folder: 'หน้าหลัก',
                          tags: inferAutoTags({
                            type: 'note',
                            topic: 'บันทึกวันพักใจ',
                            folder: 'หน้าหลัก',
                            content,
                          }),
                          dimension: 'mental',
                          reminderEnabled: false,
                        });
                        setRestNoteText('');
                        setShowRestNoteComposer(false);
                        onActionToast?.(
                          isEn ? 'Note saved gently' : 'บันทึกโน้ตเรียบร้อยแล้วค่ะ',
                          content
                        );
                      }}
                      className="min-h-[38px] px-4 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-45 text-white text-xs font-semibold transition-colors"
                    >
                      {isEn ? 'Save Note' : 'บันทึกโน้ต'}
                    </button>
                  </div>
                </div>
              )}

              {/* Subtle Footer Links: Chat More & Optional Extra Tools */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowExtraRestTools((prev) => !prev)}
                  className="min-h-[36px] px-2.5 rounded-xl text-xs font-medium text-[#5E6B63] dark:text-[#98A69D] hover:text-[var(--accent)] dark:hover:text-[var(--accent-dark-text)] inline-flex items-center gap-1 transition-colors"
                >
                  {showExtraRestTools ? (
                    <ChevronUp className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>
                    {showExtraRestTools
                      ? isEn
                        ? 'Hide quiet tools'
                        : 'ซ่อนเครื่องมือเบาๆ'
                      : isEn
                      ? 'Tarot & lucky colors'
                      : 'เปิดไพ่ & สีมงคล'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setMindfulOffset((prev) => prev + 1)}
                  className="min-h-[36px] px-3 rounded-xl text-xs font-medium text-[var(--accent)] dark:text-[var(--accent-dark-text)] hover:bg-[var(--accent-soft)] transition-colors whitespace-nowrap shrink-0"
                >
                  {isEn ? '✨ Another comforting note' : '✨ ฟังคำปลอบใจอีกนิด'}
                </button>
              </div>

              {showExtraRestTools && (
                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={() => onOpenTimeAssistant(currentPeriod, 'tarot')}
                    className="min-h-[38px] px-3 rounded-xl bg-white/85 dark:bg-[#17211C] border border-black/10 dark:border-white/15 text-xs font-medium text-[#1A2620] dark:text-[#EDF2EE] hover:border-[var(--accent)] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <span aria-hidden="true">🔮</span>
                    <span>{isEn ? 'Daily Tarot' : 'ไพ่ทาโรต์'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenTimeAssistant(currentPeriod, 'colors')}
                    className="min-h-[38px] px-3 rounded-xl bg-white/85 dark:bg-[#17211C] border border-black/10 dark:border-white/15 text-xs font-medium text-[#1A2620] dark:text-[#EDF2EE] hover:border-[var(--accent)] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <span aria-hidden="true">🎨</span>
                    <span>{isEn ? 'Lucky Colors' : 'สีมงคล'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenTimeAssistant()}
                    className="min-h-[38px] px-3 rounded-xl bg-white/85 dark:bg-[#17211C] border border-black/10 dark:border-white/15 text-xs font-medium text-[var(--accent)] dark:text-[var(--accent-dark-text)] hover:border-[var(--accent)] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                    <span>{isEn ? 'Daily Sister' : 'คุยกับพี่สาวประจำวัน'}</span>
                  </button>
                </div>
              )}
            </div>
          </section>

          {/* 2. Minimal 3-Second Mood Check-In */}
          <section
            ref={restMoodSectionRef}
            data-pastel-card="mood"
            className="rounded-3xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-4 sm:p-5 space-y-3 scroll-mt-20"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[#1A2620] dark:text-white">
                {isEn ? '3-Second Gentle Mood Check-In' : 'เช็กอินความรู้สึก 3 วินาที'}
              </h3>
              <DismissibleHint
                storageKey="cattery_hint_rest_mood_tap"
                dismissLabel={isEn ? 'Dismiss hint' : 'ปิดคำแนะนำ'}
                text={isEn ? 'Tap how you feel right now' : 'แตะเลือกความรู้สึกตอนนี้'}
              />
            </div>
            <div className="grid grid-cols-5 gap-1">
              {MOOD_LEVELS.map((meta) => {
                const score = meta.score;
                const active = todayLog.moodScore === score;
                return (
                  <button
                    key={score}
                    type="button"
                    onClick={() => {
                      const validSubIds = new Set(
                        SUB_EMOTION_GROUPS[score].options.map((o) => o.id)
                      );
                      const preservedSubs = (todayLog.subEmotions || []).filter((id) =>
                        validSubIds.has(id)
                      );
                      onUpdateDailyLog(todayKey, { moodScore: score, subEmotions: preservedSubs });
                      setSubEmotionOpen(true);
                      onActionToast?.(
                        isEn
                          ? `Mood saved: ${meta.emoji} ${meta.shortEn}`
                          : `บันทึกอารมณ์แล้ว: ${meta.emoji} ${meta.shortTh}`
                      );
                    }}
                    className={`min-h-[60px] px-0.5 rounded-2xl border-2 flex flex-col items-center justify-center gap-1 transition-all ${
                      active
                        ? 'shadow-sm'
                        : 'border-black/8 dark:border-white/10 bg-[#FAF8F4]/70 dark:bg-white/5 hover:border-black/20'
                    }`}
                    style={
                      active
                        ? {
                            borderColor: meta.colorHex,
                            backgroundColor: `${meta.colorHex}1F`,
                          }
                        : undefined
                    }
                  >
                    <span className="text-xl sm:text-2xl leading-none" aria-hidden="true">
                      {meta.emoji}
                    </span>
                    <span className="text-[11px] font-medium leading-tight text-center whitespace-nowrap">
                      {isEn ? meta.shortEn : meta.shortTh}
                    </span>
                  </button>
                );
              })}
            </div>
            {todayLog.moodScore && (
              <SubEmotionPicker
                moodScore={todayLog.moodScore}
                selected={todayLog.subEmotions || []}
                isOpen={subEmotionOpen}
                language={state.language}
                compact
                onChange={(nextSubs) => onUpdateDailyLog(todayKey, { subEmotions: nextSubs })}
                onSkip={() => setSubEmotionOpen(false)}
                onDone={() => setSubEmotionOpen(false)}
              />
            )}
          </section>

          {/* 3. Healing Cat Living Room Corner */}
          <section className="rounded-3xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-4 sm:p-5 space-y-3.5 overflow-hidden">
            <div className="flex flex-wrap sm:flex-nowrap items-start justify-between gap-2">
              <div className="flex-1 min-w-[180px]">
                <h3 className="text-sm sm:text-base font-semibold break-words">
                  {isEn ? 'Healing Cattery Corner' : 'มุมฮีลใจห้องแมว'}
                  {ownedCurrentCats.length > 0 && (
                    <span className="ml-1.5 text-xs font-mono-num font-normal text-[#5E6B63] dark:text-[#98A69D]">
                      ({ownedCurrentCats.length} {isEn ? 'cats resting with you' : 'ตัวพักอยู่เป็นเพื่อน'})
                    </span>
                  )}
                </h3>
                <p className="text-xs text-[#2F6B4F] dark:text-[#86CEA6] mt-0.5 break-words">
                  {isEn
                    ? 'All cats are napping gently beside you — their energy is safe all day.'
                    : 'น้องแมวทุกตัวกำลังนอนพักเป็นเพื่อนคุณ พี่ช่วยดูแลพลังงานให้น้องไม่ลดตลอดวันนี้แล้วค่ะ'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('garden')}
                className="min-h-[36px] px-3 rounded-xl border border-black/10 dark:border-white/12 text-xs font-semibold text-[#2F6B4F] dark:text-[#7AC49D] inline-flex items-center gap-1 hover:border-[#2F6B4F] whitespace-nowrap shrink-0"
              >
                <span>{isEn ? 'Cat House' : 'เข้าบ้านแมว'}</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="relative w-full max-w-full overflow-hidden rounded-xl">
              {miniCatReaction && (
                <div className="pointer-events-none absolute top-2.5 left-2.5 z-20 px-3 py-1.5 rounded-xl bg-white/95 dark:bg-[#17211C]/95 border border-[#C4557A]/35 text-xs font-medium text-[#A83E62] dark:text-[#F29CB9] shadow-sm">
                  {miniCatReaction}
                </div>
              )}
              <CatLivingRoom
                embedded
                cats={unlockedRoomCats}
                goals={state.goals}
                unlockedCatCount={totalUnlockedCatCount}
                isPro={isPro}
                onRequestPro={onRequestPro}
                selectedCatId={focusedMiniCat?.id || ''}
                onSelectCat={(catId) => setSelectedMiniCatId(catId)}
                pettedCatId={miniPettedCatId}
                eatingCatId={miniEatingCatId}
                isRestDay={isRestDayToday}
                todayKey={todayKey}
                dailyLogs={state.dailyLogs}
                placedItems={state.placedCatRoomItems}
                language={state.language}
              />
            </div>

            {!focusedMiniCat && (
              <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] text-center px-1">
                {activeCats.length > 0
                  ? isEn
                    ? 'Log progress on your goal to welcome your companion cat'
                    : 'บันทึกความคืบหน้าเป้าหมายเพื่อเปิดตัวน้องแมวเข้าบ้าน'
                  : isEn
                  ? 'Create a goal to welcome a companion cat (1 goal = 1 cat)'
                  : 'สร้างเป้าหมายเพื่อรับน้องแมวคู่ใจเข้าบ้าน (1 เป้าหมาย = 1 ตัว)'}
              </p>
            )}

            <button
              type="button"
              data-senior-full-btn="true"
              onClick={handleMiniCatInteract}
              className="w-full min-h-[44px] px-4 rounded-2xl bg-[#2F6B4F] text-white text-sm font-semibold hover:bg-[#25573F] transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <Heart className="w-4 h-4 fill-current shrink-0" />
              <span>
                {focusedMiniCat
                  ? isEn
                    ? `Cuddle ${focusedMiniCat.name} (+Happiness)`
                    : `ลูบหัว${formatCatNameTh(focusedMiniCat.name)} (+ความสุข)`
                  : isEn
                  ? 'Visit Cat House'
                  : 'แวะเยี่ยมชมบ้านแมว'}
              </span>
            </button>
          </section>

          {/* 4. Optional Collapsible Toggle to Peek at Today's Goals & Top 3 Focus if Needed */}
          <section className="rounded-2xl bg-[#EEF7F1] dark:bg-[#13221A]/85 border border-[#2F6B4F]/20 px-4 py-2.5">
            <button
              type="button"
              onClick={() => setShowGoalsDuringRest((prev) => !prev)}
              className="w-full min-h-[40px] flex items-center justify-between gap-2.5 text-left text-xs font-semibold text-[#23593E] dark:text-[#86CEA6]"
            >
              <span className="min-w-0 leading-snug">
                {showGoalsDuringRest
                  ? isEn
                    ? "Tuck Today's Goals & Top 3 Focus back away"
                    : 'พับซ่อนเป้าหมายวันนี้ & โฟกัส 3 งานสำคัญกลับไว้พักใจ'
                  : isEn
                  ? "Today's Goals & Top 3 Focus are paused · Tap to view if needed"
                  : 'ซ่อนเป้าหมายวันนี้ & โฟกัส 3 งานสำคัญไว้ชั่วคราว · กดดูได้หากจำเป็น'}
              </span>
              {showGoalsDuringRest ? (
                <ChevronUp className="w-4 h-4 shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 shrink-0" />
              )}
            </button>
          </section>
        </div>
      )}

      {minimalMode && !isRestDayToday && !customizeMode && (
        <MinimalPlannerBoard
          state={state}
          dateKey={todayKey}
          onLogGoalProgress={(goalId, amount) => {
            const targetGoal = state.goals.find((g) => g.id === goalId);
            if (targetGoal) {
              handleLogHabitAmount(targetGoal, amount);
            } else {
              onLogGoalProgress(goalId, amount);
            }
          }}
          onSelectGoal={(goal) => setHomeGoalModalTarget({ kind: 'personal', goalId: goal.id })}
          onCompleteBuJoEntry={(id) => onCompleteTask(id)}
          onToggleTodoItem={onToggleTodoItem}
          onAddQuickTask={(input) =>
            onAddBuJoEntry({
              date: input.date,
              type: input.type,
              content: input.content,
              topic: input.topic,
              time: input.time,
            })
          }
        />
      )}

      {(!isRestDayToday || customizeMode || showGoalsDuringRest) &&
        orderedWidgets
          .filter((widget) =>
            isRestDayToday && !customizeMode
              ? widget.id === 'quickHabits' || widget.id === 'todayFocus'
              : true
          )
          .map((widget, idx) => {
        // ------------------------------------------------------------------
        // HEALTH CONNECT SUMMARY CARD (Sortable & Toggleable in Dashboard Layout)
        // ------------------------------------------------------------------
        if (widget.id === 'healthConnect') {
          const todayHealth = todayEffectiveHealth;
          const targetHealthDate = todayKey;
          const stepsVal = todayHealth.stepsOrZero;
          const sleepMinutesVal = todayHealth.sleepMinutesOrZero;
          const workoutVal = todayHealth.workoutMinutesOrZero;
          const hasAnyMetric = stepsVal > 0 || sleepMinutesVal > 0 || workoutVal > 0;
          const healthOrigin = todayHealth.overallSource;
          const healthOriginLabel = formatHealthSourceLabel(healthOrigin, isEn);
          const alreadySavedDiary = state.bujoEntries.some(
            (e) =>
              e.date === targetHealthDate &&
              e.type === 'note' &&
              (e.tags?.includes(HEALTH_DIARY_NOTE_TAG) ||
                e.content.startsWith('บันทึกสุขภาพ:') ||
                e.content.startsWith('Health Summary:'))
          );
          const healthConnected = Boolean(
            state.healthData?.enabled ||
              state.healthData?.nativeAutoSyncEnabled ||
              hasAnyMetric
          );
          if (!customizeMode && !healthConnected && !widget.visible) return null;

          return renderCardWrapper(
            widget.id,
            idx,
            widget.visible,
            <section className="rounded-2xl bg-white/95 dark:bg-[#17211C]/95 border border-black/8 dark:border-white/10 px-3.5 py-2.5 space-y-2 shadow-2xs">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onOpenHistoryInsights?.('activity')}
                  className="flex-1 min-w-0 flex items-center gap-2.5 text-left text-xs text-[#324039] dark:text-[#D1DDD6] hover:text-[#2F6B4F] dark:hover:text-[#7AC49D] transition-colors"
                >
                  <span className="w-8 h-8 rounded-xl bg-[#2F6B4F]/10 text-[#2F6B4F] dark:text-[#7AC49D] flex items-center justify-center shrink-0">
                    <Activity className="w-4 h-4" />
                  </span>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-semibold text-[#5E6B63] dark:text-[#98A69D]">
                        {isEn ? "Today's Health Summary" : 'สรุปสุขภาพวันนี้'}
                      </span>
                      {healthOrigin && healthOriginLabel && (
                        <span
                          className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[9.5px] font-semibold leading-none ${
                            healthOrigin === 'manual'
                              ? 'bg-amber-500/12 text-amber-800 dark:text-amber-300 border border-amber-500/25'
                              : healthOrigin === 'demo'
                              ? 'bg-stone-500/10 text-stone-600 dark:text-stone-300 border border-stone-400/25'
                              : healthOrigin === 'health_connect'
                              ? 'bg-emerald-500/12 text-[#2F6B4F] dark:text-[#7AC49D] border border-emerald-500/25'
                              : 'bg-sky-500/12 text-sky-800 dark:text-sky-300 border border-sky-500/25'
                          }`}
                        >
                          {healthOrigin === 'manual' ? (
                            <PenLine className="w-2.5 h-2.5 shrink-0" />
                          ) : healthOrigin === 'demo' ? null : (
                            <RefreshCw className="w-2.5 h-2.5 shrink-0" />
                          )}
                          <span>{healthOriginLabel}</span>
                        </span>
                      )}
                    </div>
                    {hasAnyMetric ? (
                      <div className="min-w-0 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono-num tabular-nums text-xs">
                        <span className="whitespace-nowrap">
                          👟{' '}
                          <strong className="text-[#1A2620] dark:text-white">
                            {stepsVal.toLocaleString(locale)}
                          </strong>
                          {isEn ? ' steps' : ' ก้าว'}
                        </span>
                        <span className="text-black/25 dark:text-white/25" aria-hidden="true">·</span>
                        <span className="whitespace-nowrap">
                          😴{' '}
                          {sleepMinutesVal > 0 ? (
                            <strong className="text-[#1A2620] dark:text-white">
                              {formatSleepDuration(sleepMinutesVal, isEn)}
                            </strong>
                          ) : (
                            <span className="font-sans text-[11px] text-[#7A8780] dark:text-[#8E9B94]">
                              {isEn ? 'Not logged' : 'ยังไม่ได้บันทึก'}
                            </span>
                          )}
                        </span>
                        <span className="text-black/25 dark:text-white/25" aria-hidden="true">·</span>
                        <span className="whitespace-nowrap">
                          🏃{' '}
                          <strong className="text-[#1A2620] dark:text-white">
                            {workoutVal}
                            {isEn ? 'm' : ' น.'}
                          </strong>
                        </span>
                      </div>
                    ) : (
                      <div className="text-[11px] text-[#7A8780] dark:text-[#8E9B94]">
                        {isEn ? 'Not logged yet today' : 'ยังไม่ได้บันทึกข้อมูลสุขภาพวันนี้'}
                      </div>
                    )}
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#5E6B63] dark:text-[#98A69D] shrink-0" />
                </button>

                <div className="flex items-center gap-1.5 shrink-0">
                  {onOpenManualHealthEntry && (
                    <button
                      type="button"
                      data-elderly-compact="true"
                      onClick={() => onOpenManualHealthEntry(todayKey)}
                      aria-label={isEn ? 'Log health manually' : 'กรอกข้อมูลสุขภาพเอง'}
                      title={isEn ? 'Log health manually' : 'กรอกข้อมูลสุขภาพเอง'}
                      className="min-h-[34px] px-2 rounded-xl border border-black/8 dark:border-white/12 bg-[#FAF8F4] dark:bg-white/5 text-[#5E6B63] dark:text-[#C5D1CA] hover:border-[#2F6B4F] hover:text-[#2F6B4F] dark:hover:text-[#7AC49D] inline-flex items-center justify-center gap-1 text-[10px] font-semibold transition-colors"
                    >
                      <PenLine className="w-3 h-3 shrink-0" />
                      <span className="hidden sm:inline">{isEn ? 'Log' : 'กรอกเอง'}</span>
                    </button>
                  )}

                  {onSyncNativeHealthConnect && (
                    <button
                      type="button"
                      data-elderly-compact="true"
                      disabled={nativeHealthSyncBusy}
                      onClick={() => {
                        if (!isPro) {
                          onRequestPro?.('sync');
                          return;
                        }
                        void onSyncNativeHealthConnect(true);
                      }}
                      aria-label={
                        !isPro
                          ? isEn
                            ? 'Sync Health Connect (Cattery Pro)'
                            : 'ซิงก์ Health Connect (Cattery Pro)'
                          : isEn
                          ? 'Sync Health Connect'
                          : 'ซิงก์ Health Connect'
                      }
                      title={
                        !isPro
                          ? isEn
                            ? '🔒 Sync Health Connect (Cattery Pro)'
                            : '🔒 ซิงก์ Health Connect (Cattery Pro)'
                          : isEn
                          ? 'Sync Health Connect'
                          : 'ซิงก์ Health Connect'
                      }
                      className={`min-h-[34px] rounded-xl border flex items-center justify-center gap-1 shrink-0 disabled:opacity-50 transition-colors ${
                        !isPro
                          ? 'px-2.5 border-[#D99B38]/45 bg-[#FFF6E6] dark:bg-[#2B2314] text-[#9A6012] dark:text-[#F0B45A] hover:bg-[#FCEFD2] dark:hover:bg-[#352B19] text-[10px] font-bold'
                          : 'min-w-[34px] border-black/8 dark:border-white/12 bg-[#FAF8F4] dark:bg-white/5 text-[#2F6B4F] dark:text-[#7AC49D] hover:border-[#2F6B4F]'
                      }`}
                    >
                      {!isPro ? (
                        <>
                          <Lock className="w-3 h-3 shrink-0" />
                          <span>Pro</span>
                        </>
                      ) : (
                        <RefreshCw
                          className={`w-3.5 h-3.5 ${nativeHealthSyncBusy ? 'animate-spin' : ''}`}
                        />
                      )}
                    </button>
                  )}
                </div>
              </div>

              {hasAnyMetric && onSaveHealthToDiary && (
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pt-2 border-t border-black/6 dark:border-white/8">
                  <span className="text-[11px] sm:text-[10px] leading-snug text-[#536159] dark:text-[#A6B4AB] break-words">
                    {isEn
                      ? 'Stored on-device · Save a summary to sync with your Journal'
                      : 'เก็บเฉพาะในเครื่อง · กดสรุปลงไดอารี่เพื่อเก็บเป็นความทรงจำ'}
                  </span>
                  <button
                    type="button"
                    onClick={() => onSaveHealthToDiary(targetHealthDate)}
                    className={`w-full sm:w-auto min-h-[38px] sm:min-h-[32px] px-3 rounded-xl text-xs sm:text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                      alreadySavedDiary
                        ? 'bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D] border border-[#2F6B4F]/25 hover:bg-[#2F6B4F]/20'
                        : 'bg-[#2F6B4F] hover:bg-[#24543D] text-white'
                    }`}
                  >
                    {alreadySavedDiary ? (
                      <>
                        <Check className="w-3.5 h-3.5 sm:w-3 sm:h-3 shrink-0" />
                        <span>{isEn ? 'Saved · Update Journal' : 'บันทึกแล้ว · อัปเดตไดอารี่'}</span>
                      </>
                    ) : (
                      <>
                        <BookOpen className="w-3.5 h-3.5 sm:w-3 sm:h-3 shrink-0" />
                        <span>{isEn ? 'Save to Journal' : 'บันทึกลงไดอารี่'}</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </section>
          );
        }

        // ------------------------------------------------------------------
        // 1. TOP ZONE (HERO / QUICK ACTION): คำทักทายจากพี่สาว + ปุ่มบันทึกด่วน 2 ปุ่ม + ปุ่มวันนี้ขอพักใจ
        // ------------------------------------------------------------------
        if (widget.id === 'heroAssistant') {
          const isComfortMood =
            adaptiveTone.tone === 'compassion' ||
            (todayMoodScore !== undefined && todayMoodScore <= 2);

          return renderCardWrapper(
            widget.id,
            idx,
            widget.visible,
            <section
              data-minimal-hide={customizeMode ? undefined : 'true'}
              className={`relative overflow-visible rounded-3xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-4 sm:p-5 space-y-3.5 shadow-2xs ${
                !customizeMode ? 'mt-2' : ''
              }`}
            >
              {!customizeMode && (
                <PeekingEdgeCat
                  cat={ownedCurrentCats[0] || activeCats[0] || null}
                  goals={state.goals}
                  allCats={state.cats}
                  language={state.language}
                  size={52}
                  className="absolute -top-6 right-4"
                />
              )}
              {/* Row 1: Locked-Large Daily Sister Portrait (Top-Left) + Rest Day Button (Top-Right) */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <button
                    type="button"
                    data-elderly-compact="true"
                    onClick={() => !customizeMode && onOpenTimeAssistant()}
                    className="shrink-0 group focus:outline-none"
                    aria-label={isEn ? 'Talk to Daily Sister' : 'เปิดหน้าพี่สาวประจำวัน'}
                  >
                    {!avatarFailed ? (
                      <img
                        src={getSisterAvatarUrl({
                          isRestDay: isRestDayToday,
                          moodScore: todayMoodScore,
                          isCelebrating:
                            adaptiveTone.tone === 'momentum' ||
                            (todayMoodScore !== undefined && todayMoodScore >= 4),
                          pose: isComfortMood ? 'comfort' : undefined,
                        })}
                        alt={isEn ? 'Daily Sister' : 'พี่สาวประจำวัน'}
                        referrerPolicy="no-referrer"
                        onError={() => setAvatarFailed(true)}
                        data-senior-lock-media="true"
                        className={`w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-2xl object-cover border-2 shadow-2xs transition-transform group-hover:scale-[1.03] shrink-0 ${
                          isComfortMood
                            ? 'border-amber-400/60'
                            : 'border-[var(--accent-border)]'
                        }`}
                      />
                    ) : (
                      <div
                        data-senior-lock-media="true"
                        className="w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent-dark-text)] flex items-center justify-center font-semibold text-3xl shrink-0"
                      >
                        🌿
                      </div>
                    )}
                  </button>

                  {onToggleRestDay && !customizeMode && (
                    <button
                      type="button"
                      onClick={() => onToggleRestDay(true)}
                      aria-label={isEn ? 'Activate Rest Day Mode' : 'เปิดโหมดวันนี้ขอพักใจ'}
                      className="min-h-[44px] px-3.5 rounded-2xl bg-[#EEF7F1] dark:bg-[#13221A] border border-[var(--accent-border)] text-[15px] font-semibold text-[var(--accent)] dark:text-[var(--accent-dark-text)] hover:bg-[var(--accent-soft)] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 active:scale-[0.98]"
                    >
                      <Leaf className="w-4 h-4 shrink-0" />
                      <span>{isEn ? 'Rest Day' : 'ขอพักใจ'}</span>
                    </button>
                  )}
                </div>

                {/* Clear Current Date + Full-Width Card Title (Zero Mid-Word Wrapping in Standard & Senior Modes) */}
                {(() => {
                  const todayDateObj = getLogicalTodayDate(state.customDayStart);
                  const thaiWeekdays = [
                    'วันอาทิตย์',
                    'วันจันทร์',
                    'วันอังคาร',
                    'วันพุธ',
                    'วันพฤหัสบดี',
                    'วันศุกร์',
                    'วันเสาร์',
                  ];
                  const thaiShortMonths = [
                    'ม.ค.',
                    'ก.พ.',
                    'มี.ค.',
                    'เม.ย.',
                    'พ.ค.',
                    'มิ.ย.',
                    'ก.ค.',
                    'ส.ค.',
                    'ก.ย.',
                    'ต.ค.',
                    'พ.ย.',
                    'ธ.ค.',
                  ];
                  const heroTodayDateLabel = isEn
                    ? todayDateObj.toLocaleDateString('en-US', {
                        weekday: 'long',
                        month: 'short',
                        day: 'numeric',
                      })
                    : `${thaiWeekdays[todayDateObj.getDay()]}ที่ ${todayDateObj.getDate()} ${
                        thaiShortMonths[todayDateObj.getMonth()]
                      }`;

                  return (
                    <button
                      type="button"
                      onClick={() => !customizeMode && onOpenTimeAssistant()}
                      className="w-full text-left focus:outline-none space-y-1"
                    >
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#FAF8F4] dark:bg-white/8 border border-black/8 dark:border-white/10 text-[14px] sm:text-[15px] font-bold text-[#1A2620] dark:text-[#EDF2EE]">
                        <CalendarDays className="w-4 h-4 text-[var(--accent)] dark:text-[var(--accent-dark-text)] shrink-0" />
                        <span>{heroTodayDateLabel}</span>
                      </div>
                      <h2 className="w-full text-[22px] font-bold text-[#1A1A1A] dark:text-white leading-snug break-keep">
                        {isEn ? 'Daily Sister' : 'พี่สาวประจำวัน'}
                      </h2>
                      <p className="w-full text-[15px] font-medium text-[#5E6B63] dark:text-[#A4B3AA] leading-snug">
                        {isEn ? 'Warm daily companion' : 'ผู้ช่วยดูแลใจและเป้าหมาย'}
                      </p>
                    </button>
                  );
                })()}
              </div>

              {/* Row 1.5: Full Live Weather Strip (Zero Truncation / Zero ...) */}
              {(() => {
                const rawW = todayLog.weatherSnapshot;
                const liveW =
                  rawW &&
                  typeof rawW.temperatureC === 'number' &&
                  Number.isFinite(rawW.temperatureC) &&
                  typeof rawW.fetchedAtMs === 'number' &&
                  Number.isFinite(rawW.fetchedAtMs) &&
                  rawW.conditionTh?.trim() &&
                  (!weatherLoading || isWeatherSnapshotFresh(rawW))
                    ? rawW
                    : null;
                return (
                  <div className="px-3.5 py-2.5 rounded-2xl bg-sky-50/75 dark:bg-sky-950/25 border border-sky-200/70 dark:border-sky-500/20 flex items-start justify-between gap-2 text-[15px]">
                    <div className="flex items-start gap-2.5 min-w-0 flex-1">
                      <CloudSun className="w-5 h-5 text-sky-600 dark:text-sky-300 shrink-0 mt-0.5" />
                      {liveW ? (
                        <div className="min-w-0 flex-1 leading-relaxed text-[#1A1A1A] dark:text-[#EDF2EE] break-words">
                          <span className="font-mono-num font-bold whitespace-nowrap">
                            {liveW.temperatureC}°C
                          </span>
                          <span className="mx-1.5 text-black/30 dark:text-white/30" aria-hidden="true">·</span>
                          <span className="font-semibold">
                            {formatWeatherConditionDisplay(liveW, isEn)}
                          </span>{' '}
                          <span className="text-[#4E5E55] dark:text-[#A4B3AA]">
                            ({formatWeatherLocationDisplay(liveW, isEn)})
                          </span>
                        </div>
                      ) : (
                        <span className="text-[#5E6B63] dark:text-[#98A69D] leading-relaxed">
                          {isEn ? 'Updating weather...' : 'กำลังอัปเดตสภาพอากาศ...'}
                        </span>
                      )}
                    </div>
                    {onRefreshWeather && (
                      <button
                        type="button"
                        disabled={weatherLoading}
                        onClick={() => void onRefreshWeather()}
                        aria-label={isEn ? 'Refresh weather' : 'รีเฟรชสภาพอากาศ'}
                        title={isEn ? 'Refresh weather' : 'รีเฟรชสภาพอากาศ'}
                        data-elderly-compact="true"
                        className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-sky-700 dark:text-sky-300 shrink-0 disabled:opacity-50 transition-colors"
                      >
                        <RefreshCw className={`w-4 h-4 ${weatherLoading ? 'animate-spin' : ''}`} />
                      </button>
                    )}
                  </div>
                );
              })()}

              {/* Row 2: Full Sister Greeting Box (Zero line-clamp / Zero ...) */}
              <button
                type="button"
                onClick={() => !customizeMode && onOpenTimeAssistant()}
                className="w-full rounded-2xl bg-[#FAF8F4] dark:bg-[#111915] border border-black/6 dark:border-white/8 hover:border-[var(--accent-border)] px-4 py-3.5 text-left transition-colors focus:outline-none"
              >
                <p className="text-[16px] sm:text-[17px] font-medium text-[#1A1A1A] dark:text-[#EDF2EE] leading-relaxed break-words">
                  {homeSisterTeaser}
                </p>
              </button>

              {/* Compact Family Care Alert (when another member is on Rest Day or stressed/tired today) */}
              {!customizeMode && (
                <FamilyCareCompactCard
                  familyRoom={familyRoom}
                  currentFamilyUid={currentFamilyUid}
                  todayKey={todayKey}
                  language={state.language}
                  onSendFamilyCheer={onSendFamilyCheer}
                />
              )}

              {/* Row 3: Paired Primary Buttons (Side-by-side in Standard, Auto-Stacked Vertical in Senior Mode) */}
              {!customizeMode && (
                <div
                  data-senior-stack-buttons="true"
                  className={`grid gap-2.5 sm:gap-3 ${isSeniorMode ? 'grid-cols-1' : 'grid-cols-2'}`}
                >
                  <button
                    type="button"
                    onClick={() => onOpenTimeAssistant()}
                    className={`${
                      isSeniorMode ? 'min-h-[58px]' : 'min-h-[54px]'
                    } px-3 rounded-2xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-[15px] sm:text-[16px] font-bold transition-colors inline-flex items-center justify-center gap-1.5 sm:gap-2 whitespace-nowrap shadow-2xs active:scale-[0.99] cursor-pointer`}
                  >
                    <MessageCircleHeart className="w-4.5 h-4.5 sm:w-5 sm:h-5 shrink-0" strokeWidth={2.2} />
                    <span className="whitespace-nowrap">{isEn ? 'Talk to Sister' : 'คุยกับพี่สาว'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (onOpenVoiceNote) {
                        onOpenVoiceNote();
                      } else {
                        onOpenPlannerTarget({ horizon: 'day', date: todayKey });
                      }
                    }}
                    className={`${
                      isSeniorMode ? 'min-h-[58px]' : 'min-h-[54px]'
                    } px-3 rounded-2xl bg-[#FAF8F4] dark:bg-[#111915] border border-black/12 dark:border-white/15 hover:border-[var(--accent)] text-[#1A1A1A] dark:text-[#EDF2EE] text-[15px] sm:text-[16px] font-bold transition-colors inline-flex items-center justify-center gap-1.5 sm:gap-2 whitespace-nowrap active:scale-[0.99] cursor-pointer`}
                  >
                    <Mic className="w-4.5 h-4.5 sm:w-5 sm:h-5 text-[var(--accent)] dark:text-[var(--accent-dark-text)] shrink-0" strokeWidth={2.2} />
                    <span className="whitespace-nowrap">{isEn ? 'Voice Note' : 'บันทึกเสียง'}</span>
                  </button>
                </div>
              )}
            </section>
          );
        }

        // ------------------------------------------------------------------
        // 1.5 TODAY'S JOURNAL: บันทึกวันนี้ (Real-time sync with Planner "3. บันทึกวันนี้")
        // ------------------------------------------------------------------
        if (widget.id === 'todayJournal') {
          const previewEntries = todayJournalEntries.slice(0, 3);
          const remainingCount = Math.max(0, todayJournalEntries.length - previewEntries.length);
          const shortCategoryLabels: Record<string, { th: string; en: string }> = {
            article: { th: 'บทความ', en: 'Article' },
            meal: { th: 'มื้ออาหาร', en: 'Meal' },
            dream: { th: 'บันทึกความฝัน', en: 'Dream' },
            idea: { th: 'ไอเดีย', en: 'Idea' },
            health: { th: 'สุขภาพ', en: 'Health' },
            finance: { th: 'การเงิน', en: 'Finance' },
            work: { th: 'งาน', en: 'Work' },
            general: { th: 'บันทึกทั่วไป', en: 'General Note' },
          };

          const handleOpenQuickJournalNote = () => {
            if (onOpenQuickNote) {
              onOpenQuickNote();
            } else {
              onOpenPlannerTarget({ horizon: 'day', date: todayKey });
            }
          };

          return renderCardWrapper(
            widget.id,
            idx,
            widget.visible,
            <section className="rounded-3xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-4 sm:p-5 space-y-3 shadow-2xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-8 h-8 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent-dark-text)] flex items-center justify-center shrink-0">
                    <BookOpen className="w-4 h-4" />
                  </span>
                  <h2 className="text-[20px] sm:text-[22px] font-bold text-[#1A1A1A] dark:text-white leading-snug">
                    {isEn
                      ? `Today's Journal (${todayJournalEntries.length})`
                      : `บันทึกวันนี้ (${todayJournalEntries.length} รายการ)`}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenPlannerTarget({ horizon: 'day', date: todayKey })}
                  className="text-xs font-semibold text-[var(--accent)] dark:text-[var(--accent-dark-text)] hover:underline whitespace-nowrap shrink-0"
                >
                  {isEn ? 'View Journal →' : 'ดูสมุดไดอารี่ →'}
                </button>
              </div>

              {previewEntries.length === 0 ? (
                <SleepingCatEmptyState
                  cat={ownedCurrentCats[0] || activeCats[0] || null}
                  goals={state.goals}
                  allCats={state.cats}
                  language={state.language}
                  compact
                  title={
                    isEn
                      ? "Nothing on today's page yet — take it easy~"
                      : 'วันนี้ยังไม่มีรายการ พักผ่อนให้สบายใจนะ~'
                  }
                  subtitle={
                    isEn
                      ? 'Jot a quick thought, meal, or dream whenever you feel ready.'
                      : 'อยากจดเรื่องราว มื้ออาหาร หรือความฝันสั้นๆ เมื่อไรก็แวะมาจดได้เลย'
                  }
                  action={
                    <button
                      type="button"
                      onClick={handleOpenQuickJournalNote}
                      className="min-h-[36px] px-3.5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5 shrink-0" />
                      <span>{isEn ? 'Add Note' : 'จดบันทึก'}</span>
                    </button>
                  }
                />
              ) : (
                <div className="space-y-2">
                  <div className="rounded-2xl bg-[#FAF8F4]/90 dark:bg-white/[0.03] border border-black/6 dark:border-white/8 divide-y divide-black/6 dark:divide-white/8 overflow-hidden">
                    {previewEntries.map((entry) => {
                      const groupId = getJournalCategoryGroup(entry);
                      const theme = JOURNAL_CATEGORY_THEMES[groupId];
                      const shortCat = shortCategoryLabels[groupId] || {
                        th: theme.labelTh,
                        en: theme.labelEn,
                      };
                      const cleanedContent = entry.content.trim();
                      const articleSummary = getArticleDisplaySummary(entry);
                      const articleThumb = articleSummary.isArticle
                        ? getEntryPreviewImages(entry)[0] || null
                        : null;

                      return (
                        <button
                          key={entry.id}
                          type="button"
                          onClick={() => {
                            if (articleSummary.isArticle) {
                              setReadingArticle(entry);
                            } else {
                              onOpenPlannerTarget({ horizon: 'day', date: todayKey });
                            }
                          }}
                          className="w-full px-3 py-2.5 flex items-start justify-between gap-2.5 text-left hover:bg-black/[0.025] dark:hover:bg-white/[0.04] transition-colors"
                        >
                          <div className="min-w-0 flex-1 flex items-start gap-2">
                            <span className="text-base leading-snug shrink-0" aria-hidden="true">
                              {theme.emoji}
                            </span>
                            {articleSummary.isArticle ? (
                              <div className="min-w-0 flex-1 flex items-start justify-between gap-2">
                                <div className="min-w-0 flex-1 space-y-0.5">
                                  {articleSummary.title && (
                                    <div className="text-xs sm:text-[13px] font-bold text-[#1A2620] dark:text-white leading-snug line-clamp-1 break-words">
                                      {articleSummary.title}
                                    </div>
                                  )}
                                  {articleSummary.previewText && (
                                    <p className="text-xs leading-relaxed text-[#5E6B63] dark:text-[#A4B3AA] line-clamp-2 break-words">
                                      {articleSummary.previewText}
                                    </p>
                                  )}
                                  {!articleSummary.title && !articleSummary.previewText && articleThumb && (
                                    <div className="text-xs font-medium text-[#5E6B63] dark:text-[#A4B3AA]">
                                      {isEn ? 'Photo article' : 'บทความพร้อมรูปภาพ'}
                                    </div>
                                  )}
                                </div>
                                {articleThumb && (
                                  <img
                                    src={articleThumb}
                                    alt=""
                                    className="w-10 h-10 rounded-lg object-cover border border-black/10 dark:border-white/15 shrink-0"
                                  />
                                )}
                              </div>
                            ) : (
                              <div className="min-w-0 flex-1 text-xs sm:text-[13px] leading-relaxed text-[#1A2620] dark:text-[#EDF2EE] line-clamp-2 break-words">
                                <span className={`font-semibold ${theme.badgeTextClass}`}>
                                  {isEn ? shortCat.en : shortCat.th}:
                                </span>{' '}
                                <span>{cleanedContent}</span>
                              </div>
                            )}
                          </div>
                          {entry.expenseAmount && entry.expenseAmount > 0 && (
                            <span className="text-[11px] font-mono-num font-bold text-[#8E4A7D] dark:text-[#DFA0CE] whitespace-nowrap shrink-0 mt-0.5">
                              -฿
                              {state.privacy.hideFinancialAmounts
                                ? '•••'
                                : entry.expenseAmount.toLocaleString(locale)}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    {remainingCount > 0 ? (
                      <button
                        type="button"
                        onClick={() => onOpenPlannerTarget({ horizon: 'day', date: todayKey })}
                        className="text-[11px] font-medium text-[#5E6B63] dark:text-[#98A69D] hover:text-[var(--accent)] hover:underline"
                      >
                        {isEn
                          ? `+${remainingCount} more in journal`
                          : `และอีก ${remainingCount} รายการในสมุดไดอารี่`}
                      </button>
                    ) : (
                      <span className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                        {isEn ? 'Synced live with Journal' : 'ซิงก์อัตโนมัติกับหน้าสมุดไดอารี่'}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={handleOpenQuickJournalNote}
                      className="min-h-[30px] px-2.5 rounded-lg border border-black/10 dark:border-white/15 bg-white dark:bg-white/5 hover:border-[var(--accent)] text-[11px] font-semibold text-[#1A2620] dark:text-[#EDF2EE] inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
                    >
                      <Plus className="w-3 h-3 text-[var(--accent)] dark:text-[var(--accent-dark-text)]" />
                      <span>{isEn ? 'Add Note' : 'จดบันทึก'}</span>
                    </button>
                  </div>
                </div>
              )}
            </section>
          );
        }

        // ------------------------------------------------------------------
        // 2. TODAY'S TO-DO & APPOINTMENTS CARD (3-Tier Priority At-a-Glance)
        //    Tier 1: Upcoming within 3 hrs (max 2)
        //    Tier 2: Pending today (max 2)
        //    Tier 3: Calm empty message ("วันนี้ไม่มีนัดหมายหรือรายการค้างแล้ว")
        // ------------------------------------------------------------------
        if (widget.id === 'todayFocus') {
          const openTodoDirect = () =>
            onOpenPlannerTarget({
              horizon: 'notes',
              folder: 'todo',
              date: todayKey,
              directView: {
                id: 'todo',
                titleTh: 'To-Do List',
                titleEn: 'To-Do List',
                emoji: '✅',
                returnTab: 'dashboard',
              },
            });

          const openCalendarDirect = () =>
            onOpenPlannerTarget({
              horizon: 'day',
              date: todayKey,
              diaryMode: false,
              directView: {
                id: 'calendar',
                titleTh: 'ปฏิทิน & นัดหมาย',
                titleEn: 'Calendar & Schedule',
                emoji: '📅',
                returnTab: 'dashboard',
              },
            });

          const defaultCardAction =
            todayScheduleSummary.tier === 'upcoming_3h' ||
            todayScheduleSummary.items[0]?.kind === 'event'
              ? openCalendarDirect
              : openTodoDirect;

          const formatCountdown = (mins: number) => {
            if (mins <= 1) return isEn ? 'Now' : 'ถึงเวลาแล้ว';
            if (mins < 60) return isEn ? `in ${mins}m` : `อีก ${mins} นาที`;
            const hrs = Math.floor(mins / 60);
            const rem = mins % 60;
            if (rem === 0) return isEn ? `in ${hrs}h` : `อีก ${hrs} ชม.`;
            return isEn ? `in ${hrs}h ${rem}m` : `อีก ${hrs} ชม. ${rem} น.`;
          };

          return renderCardWrapper(
            widget.id,
            idx,
            widget.visible,
            <section
              data-minimal-hide={customizeMode ? undefined : 'true'}
              className="rounded-3xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-4 sm:p-5 space-y-3 shadow-2xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-2">
                <button
                  type="button"
                  onClick={defaultCardAction}
                  className="flex items-center gap-2.5 min-w-0 flex-1 text-left group cursor-pointer"
                >
                  <span className="w-10 h-10 rounded-2xl bg-emerald-500/12 text-[#2F6B4F] dark:text-[#7AC49D] flex items-center justify-center shrink-0">
                    <CheckSquare className="w-5 h-5" strokeWidth={2.1} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h2 className="text-[19px] sm:text-[21px] font-bold text-[#1A1A1A] dark:text-white leading-snug group-hover:text-[var(--accent)] transition-colors break-words">
                      {isEn ? 'Schedule & To-Do' : 'นัดหมาย & To-Do'}
                    </h2>
                    {todayScheduleSummary.tier === 'upcoming_3h' && (
                      <div className="text-[14px] font-semibold text-[#C26D27] dark:text-[#F0B47A] leading-snug">
                        {isEn ? 'Coming up within 3 hours' : 'กำลังจะถึงภายใน 3 ชั่วโมงข้างหน้า'}
                      </div>
                    )}
                    {todayScheduleSummary.tier === 'pending_today' && (
                      <div className="text-[14px] font-medium text-[#5E6B63] dark:text-[#A4B3AA] leading-snug">
                        {isEn
                          ? `${todayScheduleSummary.totalPendingCount} pending today`
                          : `รายการค้างวันนี้ ${todayScheduleSummary.totalPendingCount} รายการ`}
                      </div>
                    )}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={openCalendarDirect}
                  className="min-h-[40px] px-3 rounded-xl bg-[#FAF8F4] dark:bg-[#111915] border border-black/10 dark:border-white/12 hover:border-[var(--accent)] text-[14px] font-semibold text-[#1A1A1A] dark:text-[#EDF2EE] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                >
                  <CalendarDays className="w-4 h-4 text-[var(--accent)] dark:text-[var(--accent-dark-text)] shrink-0" />
                  <span className="whitespace-nowrap">{isEn ? 'Calendar' : 'ปฏิทิน'}</span>
                </button>
              </div>

              {todayScheduleSummary.tier === 'empty' ? (
                <button
                  type="button"
                  onClick={openTodoDirect}
                  className="w-full rounded-2xl bg-[#FAF8F4] dark:bg-[#111915] border border-black/6 dark:border-white/8 hover:border-[var(--accent)] px-4 py-3.5 flex items-center justify-between gap-3 text-left transition-colors group"
                >
                  <span className="text-[16px] font-medium text-[#4B5A52] dark:text-[#B3C1B8] leading-snug break-words">
                    {isEn ? 'No pending items' : 'ไม่มีรายการค้าง'}
                  </span>
                  <ChevronRight className="w-5 h-5 text-[#5E6B63] dark:text-[#98A69D] shrink-0 group-hover:translate-x-0.5 transition-transform" />
                </button>
              ) : (
                <div className="space-y-2">
                  {todayScheduleSummary.items.map((item) => {
                    const isEvent = item.kind === 'event';
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={isEvent ? openCalendarDirect : openTodoDirect}
                        className="w-full rounded-2xl bg-[#FAF8F4] dark:bg-[#111915] border border-black/8 dark:border-white/10 hover:border-[var(--accent)] px-3.5 py-3 flex items-center justify-between gap-3 text-left transition-colors group"
                      >
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="text-[16px] font-bold text-[#1A1A1A] dark:text-[#EDF2EE] leading-snug break-words">
                            {item.title}
                          </div>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[14px] font-semibold text-[#5E6B63] dark:text-[#A4B3AA]">
                            <span>
                              {isEvent
                                ? isEn
                                  ? 'Appointment'
                                  : 'นัดหมาย'
                                : 'To-Do'}
                            </span>
                            {item.timeLabel && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono-num tabular-nums text-[#2F6B4F] dark:text-[#7AC49D]">
                                  {item.timeLabel} {isEn ? '' : 'น.'}
                                </span>
                              </>
                            )}
                            {todayScheduleSummary.tier === 'upcoming_3h' &&
                              item.minutesUntil !== null && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="text-[#C26D27] dark:text-[#F0B47A]">
                                    {formatCountdown(item.minutesUntil)}
                                  </span>
                                </>
                              )}
                          </div>
                        </div>
                        <ChevronRight className="w-5 h-5 text-[var(--accent)] dark:text-[var(--accent-dark-text)] shrink-0 group-hover:translate-x-0.5 transition-transform" />
                      </button>
                    );
                  })}

                  {todayScheduleSummary.totalPendingCount > todayScheduleSummary.items.length && (
                    <button
                      type="button"
                      onClick={openTodoDirect}
                      className="w-full text-right text-[14px] font-semibold text-[var(--accent)] dark:text-[var(--accent-dark-text)] hover:underline pt-0.5 px-1"
                    >
                      {isEn
                        ? `View all ${todayScheduleSummary.totalPendingCount} items →`
                        : `ดูทั้งหมด ${todayScheduleSummary.totalPendingCount} รายการ →`}
                    </button>
                  )}
                </div>
              )}
            </section>
          );
        }

        // ------------------------------------------------------------------
        // 3. MIDDLE ZONE (TODAY'S GOALS): การ์ดสไลด์วนคิว (Circular Swipeable Card Deck)
        //    แสดงสรุป "เป้าหมายวันนี้: ทำแล้ว X/Y รายการ" + หลอดความคืบหน้า
        //    และแสดงเป้าหมายที่ยังค้างอยู่ของวันนี้ทีละ 1 การ์ดเด่นๆ (เห็นขอบการ์ดถัดไปทางขวา)
        // ------------------------------------------------------------------
        if (widget.id === 'quickHabits') {
          const allFamilyGoals = (familyRoom?.sharedGoals || []).filter((g) =>
            isActiveFamilyGoalForToday(g, todayKey)
          );
          const isFamilyGoalDoneForToday = (g: FamilyRoom['sharedGoals'][number]) => {
            const famStatus = getFamilyGoalPeriodStatus(g, todayKey);
            if (famStatus.isComplete) return true;
            if (locallyDoneFamilyGoalIds.includes(`${g.id}:${famStatus.periodKey}`)) return true;
            return false;
          };

          // Single source of truth for goals actually shown in Today's Goals (Personal + Family).
          // Excludes snoozed-and-incomplete goals so the header denominator (X/Y) ALWAYS matches
          // the exact rendered goals in both Normal Mode and Minimal Mode.
          const visibleTodayPersonalGoals = activeGoals.filter((g) => {
            const isDone = getGoalTodayDisplayProgress(g, state.dailyLogs, todayKey).isDone;
            return (
              isDone ||
              !isGoalSnoozedForToday(g, state.dailyLogs, todayKey, state.snoozedGoalsUntil)
            );
          });
          const visibleTodayFamilyGoals = allFamilyGoals.filter((g) => {
            const isDone = isFamilyGoalDoneForToday(g);
            return (
              isDone ||
              !isFamilyGoalSnoozedForToday(g, state.dailyLogs, todayKey, state.snoozedGoalsUntil)
            );
          });

          const sortedTodayEntries = sortMixedTodayGoalsByPriority(
            [
              ...visibleTodayPersonalGoals.map((goal) => ({
                kind: 'personal' as const,
                goal,
              })),
              ...visibleTodayFamilyGoals.map((familyGoal) => ({
                kind: 'family' as const,
                familyGoal,
              })),
            ],
            state.dailyLogs,
            todayKey,
            locallyDoneFamilyGoalIds
          );

          const totalGoalsCount = sortedTodayEntries.length;
          const totalCompletedCount = sortedTodayEntries.filter((entry) =>
            entry.kind === 'personal'
              ? getGoalTodayDisplayProgress(entry.goal, state.dailyLogs, todayKey).isDone
              : isFamilyGoalDoneForToday(entry.familyGoal)
          ).length;
          const progressPercent =
            totalGoalsCount > 0
              ? Math.min(100, Math.round((totalCompletedCount / totalGoalsCount) * 100))
              : 0;
          const hasAnyGoals = totalGoalsCount > 0;

          const deckItems: TodayGoalDeckItem[] = sortedTodayEntries
            .filter((entry) =>
              entry.kind === 'personal'
                ? !getGoalTodayDisplayProgress(entry.goal, state.dailyLogs, todayKey).isDone
                : !isFamilyGoalDoneForToday(entry.familyGoal)
            )
            .map((entry): TodayGoalDeckItem => {
              if (entry.kind === 'personal') {
                const goal = entry.goal;
                const todayDisp = getGoalTodayDisplayProgress(goal, state.dailyLogs, todayKey);
                const stepAmt = getOneTapHabitStep(goal, todayDisp.target);
                const linkedCat =
                  state.cats.find(
                    (c) => !c.archivedRetired && !c.inHallOfFame && c.goalId === goal.id
                  ) || state.cats.find((c) => c.goalId === goal.id);
                const dimMeta = DIMENSION_MAP[goal.dimension];
                const trimmedTitle = goal.title.trim();
                const trimmedAction = (goal.actionPlanTitle || '').trim();
                const catProfile = resolveCatDisplayProfile({
                  cat: linkedCat,
                  fallbackGoal: goal,
                  goals: state.goals,
                  allCats: state.cats,
                  isEn,
                });
                const isCatLocked = linkedCat
                  ? catProfile.locked
                  : (goal.currentProgress || 0) <= 0 && todayDisp.logged <= 0;
                return {
                  key: `personal:${goal.id}`,
                  kind: 'personal',
                  id: goal.id,
                  title: trimmedTitle || trimmedAction,
                  subtitle: undefined,
                  unit: goal.unit,
                  logged: todayDisp.logged,
                  target: todayDisp.target,
                  stepAmount: stepAmt,
                  isCompleteAfterOneStep: todayDisp.logged + stepAmt >= todayDisp.target,
                  catCoat: catProfile.coat || dimMeta?.defaultCatCoat,
                  catStage: isCatLocked ? 1 : catProfile.stage,
                  catProgressPercent: isCatLocked ? undefined : catProfile.progressPercent,
                  catSecretId: catProfile.secretId,
                  catBodyScore: catProfile.bodyScore,
                  catFullness: catProfile.fullness,
                  catThin: catProfile.thin,
                  catName: linkedCat?.name,
                  catLocked: isCatLocked,
                  dimensionEmoji: '🎯',
                  periodLabel: isEn ? todayDisp.labelEn : todayDisp.labelTh,
                  periodKind: todayDisp.isCumulative ? 'day' : todayDisp.periodStatus.periodKind,
                  rawGoal: goal,
                };
              }

              const fg = entry.familyGoal;
              const famStatus = getFamilyGoalPeriodStatus(fg, todayKey);
              const stepAmt = fg.dailyStepHint && fg.dailyStepHint > 0 ? fg.dailyStepHint : 1;
              const dimMeta = DIMENSION_MAP[fg.dimension];
              const isCatLocked = (fg.currentTotal || 0) <= 0 && famStatus.periodLogged <= 0;
              const coopStats = familyRoom ? getRoomCoopStats(familyRoom) : null;
              const fgCare = coopStats?.sharedCatCare?.[getFamilyGoalCatCareKey(fg.id)];
              const fgProfile = resolveFamilyGoalCatDisplayProfile({
                goal: fg,
                care: fgCare,
                isEn,
              });
              return {
                key: `family:${fg.id}`,
                kind: 'family',
                id: fg.id,
                title: fg.title,
                unit: fg.unit,
                logged: famStatus.periodLogged,
                target: famStatus.periodTarget,
                stepAmount: stepAmt,
                isCompleteAfterOneStep: famStatus.periodLogged + stepAmt >= famStatus.periodTarget,
                catCoat: fgProfile.coat || dimMeta?.defaultCatCoat,
                catStage: isCatLocked ? 1 : fgProfile.stage,
                catProgressPercent: isCatLocked ? undefined : fgProfile.progressPercent,
                catBodyScore: fgProfile.bodyScore,
                catFullness: fgProfile.fullness,
                catThin: fgProfile.thin,
                catName: fg.catName,
                catLocked: isCatLocked,
                dimensionEmoji: '🏠',
                periodLabel: isEn ? 'Shared Goal' : 'เป้าหมายครอบครัว',
                periodKind: famStatus.trackingMode === 'cumulative' ? 'day' : famStatus.periodKind,
                rawFamilyGoal: fg,
              };
            });

          return renderCardWrapper(
            widget.id,
            idx,
            widget.visible,
            <section
              className={`relative overflow-visible rounded-3xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-4 sm:p-5 space-y-3.5 shadow-2xs ${
                !customizeMode ? 'mt-2' : ''
              }`}
            >
              {!customizeMode && (
                <PeekingEdgeCat
                  cat={ownedCurrentCats[1] || ownedCurrentCats[0] || activeCats[0] || null}
                  goals={state.goals}
                  allCats={state.cats}
                  language={state.language}
                  size={54}
                  className="absolute -top-6 right-4"
                />
              )}
              {/* Clickable Progress Summary Header -> Opens Full Goals Page */}
              <button
                type="button"
                onClick={() => onNavigateTab('goals')}
                className="w-full text-left space-y-2.5 group focus:outline-none cursor-pointer"
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-start gap-2.5 min-w-0 flex-1">
                    <span className="w-10 h-10 rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent-dark-text)] flex items-center justify-center shrink-0 mt-0.5">
                      <Target className="w-5 h-5" strokeWidth={2.2} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <h2 className="text-[19px] sm:text-[21px] font-bold text-[#1A1A1A] dark:text-white leading-snug break-words group-hover:text-[var(--accent)] transition-colors">
                        {hasAnyGoals
                          ? isEn
                            ? `Today's Goals (${totalCompletedCount}/${totalGoalsCount})`
                            : `เป้าหมายวันนี้ (${totalCompletedCount}/${totalGoalsCount})`
                          : isEn
                          ? "Today's Goals"
                          : 'เป้าหมายวันนี้'}
                      </h2>
                      <div
                        data-minimal-subtitle="true"
                        className="text-[14px] font-semibold text-[var(--accent)] dark:text-[var(--accent-dark-text)] leading-snug"
                      >
                        {isEn ? 'View all ›' : 'ดูทั้งหมด ›'}
                      </div>
                    </div>
                  </div>
                </div>

                {hasAnyGoals && (
                  <div className="h-3 w-full rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[var(--accent)] transition-all duration-300"
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>
                )}
              </button>

              {/* Micro Save Feedback Banner */}
              {habitConfirm && (
                <div
                  key={habitConfirm.id}
                  role="status"
                  aria-live="polite"
                  className="rounded-2xl bg-[var(--accent-soft)] border border-[var(--accent-border)] px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-[14px]"
                >
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <span aria-hidden="true" className="text-base shrink-0">❤️</span>
                    <span className="font-semibold text-[#1A2620] dark:text-[#EDF2EE] break-words">
                      {habitConfirm.goalTitle} · {habitConfirm.totalText}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setHabitConfirm(null)}
                    aria-label={isEn ? 'Dismiss' : 'ปิด'}
                    className="p-1 rounded-lg text-[#5E6B63] hover:text-[#1A2620] dark:hover:text-white shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* Circular Swipeable Card Deck for Pending Goals */}
              {!hasAnyGoals ? (
                <button
                  type="button"
                  onClick={() => onOpenOnboarding()}
                  className="w-full min-h-[52px] rounded-2xl border border-dashed border-[var(--accent-border)] bg-[#FAF8F4] dark:bg-[#111915] text-[15px] font-semibold text-[var(--accent)] dark:text-[var(--accent-dark-text)] flex items-center justify-center gap-2"
                >
                  <Plus className="w-4 h-4 shrink-0" />
                  <span>{isEn ? 'Create your first daily goal' : 'สร้างเป้าหมายแรกของคุณ'}</span>
                </button>
              ) : minimalMode ? (
                <div className="space-y-1.5">
                  {deckItems.length === 0 && (
                    <div className="rounded-2xl bg-[#EEF7F1] dark:bg-[#13221A] border border-[var(--accent-border)] px-3.5 py-2.5 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[var(--accent)] dark:text-[var(--accent-dark-text)] shrink-0" />
                      <span className="text-sm font-semibold text-[#1A1A1A] dark:text-[#EDF2EE] break-words">
                        {isEn
                          ? 'All goals done for today! 💛'
                          : 'ทำเป้าหมายวันนี้ครบเรียบร้อยแล้ว เก่งมากค่ะ 💛'}
                      </span>
                    </div>
                  )}
                  {sortedTodayEntries.map((entry) => {
                    if (entry.kind === 'personal') {
                      const goal = entry.goal;
                      const todayDisp = getGoalTodayDisplayProgress(goal, state.dailyLogs, todayKey);
                      const stepAmt = getOneTapHabitStep(goal, todayDisp.target);
                      const isDone = todayDisp.isDone;
                      const goalIcon = resolveGoalIcon(goal);
                      const accentHex = resolveGoalAccentColor(goal);
                      const progressText = formatPersonalGoalProgressLabel(
                        goal,
                        state.dailyLogs,
                        todayKey,
                        isEn,
                        { includeUnit: false }
                      );
                      const quickAction = getGoalQuickActionDisplay(
                        {
                          target: todayDisp.target,
                          step: stepAmt,
                          isDone,
                          unit: goal.unit,
                          goalTitle: goal.title,
                        },
                        isEn
                      );
                      return (
                        <div
                          key={`personal:${goal.id}`}
                          className="flex items-center gap-2.5 px-2.5 py-2 rounded-2xl bg-[#FAF8F4] dark:bg-[#111915] border border-black/6 dark:border-white/8"
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setHomeGoalModalTarget({ kind: 'personal', goalId: goal.id })
                            }
                            className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
                          >
                            <span
                              className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 text-base leading-none"
                              style={{ backgroundColor: `${accentHex}1A`, color: accentHex }}
                              aria-hidden="true"
                            >
                              {goalIcon}
                            </span>
                            <span className="min-w-0 flex-1 flex flex-col gap-0.5">
                              <span
                                className={`text-sm font-semibold leading-snug line-clamp-2 break-words ${
                                  isDone
                                    ? 'line-through text-[#829086] dark:text-[#78877D]'
                                    : 'text-[#1A2620] dark:text-[#EDF2EE]'
                                }`}
                              >
                                {goal.title}
                              </span>
                              <span className="text-xs font-mono-num tabular-nums font-semibold leading-tight text-[#5E6B63] dark:text-[#98A69D]">
                                {progressText}
                              </span>
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleLogHabitAmount(goal, stepAmt)}
                            aria-label={quickAction.ariaActionLabel}
                            title={quickAction.wideButtonLabel}
                            className={`min-w-9 h-9 px-1.5 rounded-xl flex items-center justify-center shrink-0 font-mono-num text-[11px] font-bold transition-all active:scale-95 ${
                              isDone
                                ? 'bg-[#2F6B4F]/15 text-[#2F6B4F] dark:text-[#7AC49D]'
                                : 'bg-[var(--accent)] text-white hover:opacity-95'
                            }`}
                          >
                            {quickAction.showCheckIcon ? (
                              <Check className="w-4 h-4 stroke-[2.5]" />
                            ) : (
                              <span>{quickAction.stepLabel}</span>
                            )}
                          </button>
                        </div>
                      );
                    }

                    const fg = entry.familyGoal;
                    const famStatus = getFamilyGoalPeriodStatus(fg, todayKey);
                    const isDone = isFamilyGoalDoneForToday(fg);
                    const stepAmt = fg.dailyStepHint && fg.dailyStepHint > 0 ? fg.dailyStepHint : 1;
                    const effectiveTarget =
                      famStatus.trackingMode === 'cumulative'
                        ? Math.max(
                            1,
                            fg.dailyStepHint && fg.dailyStepHint > 0
                              ? fg.dailyStepHint
                              : Math.round(Math.max(1, Number(fg.targetTotal) || 1) / 30)
                          )
                        : famStatus.periodTarget;
                    const progressText = formatFamilyGoalProgressLabel(fg, todayKey, isEn, {
                      includeUnit: false,
                    });
                    const quickAction = getGoalQuickActionDisplay(
                      {
                        target: effectiveTarget,
                        step: stepAmt,
                        isDone,
                        unit: fg.unit,
                        goalTitle: fg.title,
                      },
                      isEn
                    );
                    return (
                      <div
                        key={`family:${fg.id}`}
                        className="flex items-center gap-2.5 px-2.5 py-2 rounded-2xl bg-[#FAF8F4] dark:bg-[#111915] border border-amber-500/20 dark:border-amber-400/15"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setHomeGoalModalTarget({ kind: 'family', goalId: fg.id })
                          }
                          className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
                        >
                          <span
                            className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 text-base leading-none bg-amber-500/15 text-[#B45309] dark:text-[#F5B971]"
                            aria-hidden="true"
                          >
                            🏠
                          </span>
                          <span className="min-w-0 flex-1 flex flex-col gap-0.5">
                            <span
                              className={`text-sm font-semibold leading-snug line-clamp-2 break-words ${
                                isDone
                                  ? 'line-through text-[#829086] dark:text-[#78877D]'
                                  : 'text-[#1A2620] dark:text-[#EDF2EE]'
                              }`}
                            >
                              {fg.title}
                            </span>
                            <span className="text-xs font-mono-num tabular-nums font-semibold leading-tight text-[#5E6B63] dark:text-[#98A69D]">
                              {progressText} · {isEn ? 'Family' : 'ครอบครัว'}
                            </span>
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (!onLogFamilyGoalProgress) return;
                            if (famStatus.periodLogged + stepAmt >= famStatus.periodTarget) {
                              const doneKey = `${fg.id}:${famStatus.periodKey}`;
                              setLocallyDoneFamilyGoalIds((prev) =>
                                prev.includes(doneKey) ? prev : [...prev, doneKey]
                              );
                            }
                            void onLogFamilyGoalProgress(fg.id, stepAmt);
                          }}
                          aria-label={quickAction.ariaActionLabel}
                          title={quickAction.wideButtonLabel}
                          className={`min-w-9 h-9 px-1.5 rounded-xl flex items-center justify-center shrink-0 font-mono-num text-[11px] font-bold transition-all active:scale-95 ${
                            isDone
                              ? 'bg-[#2F6B4F]/15 text-[#2F6B4F] dark:text-[#7AC49D]'
                              : 'bg-[#D27D2C] text-white hover:opacity-95'
                          }`}
                        >
                          {quickAction.showCheckIcon ? (
                            <Check className="w-4 h-4 stroke-[2.5]" />
                          ) : (
                            <span>{quickAction.stepLabel}</span>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              ) : deckItems.length === 0 ? (
                <div className="rounded-2xl bg-[#EEF7F1] dark:bg-[#13221A] border border-[var(--accent-border)] px-4 py-3.5 flex items-center gap-2.5">
                  <CheckCircle2 className="w-5 h-5 text-[var(--accent)] dark:text-[var(--accent-dark-text)] shrink-0" />
                  <span className="text-[15px] font-semibold text-[#1A1A1A] dark:text-[#EDF2EE] break-words">
                    {isEn
                      ? 'All goals done for today! 💛'
                      : 'ทำเป้าหมายวันนี้ครบเรียบร้อยแล้ว เก่งมากค่ะ 💛'}
                  </span>
                </div>
              ) : (
                <TodayGoalsDeck
                  items={deckItems}
                  language={state.language}
                  risingHearts={risingHearts}
                  onQuickLog={(item) => {
                    if (item.kind === 'personal' && item.rawGoal) {
                      handleLogHabitAmount(item.rawGoal, item.stepAmount);
                    } else if (
                      item.kind === 'family' &&
                      item.rawFamilyGoal &&
                      onLogFamilyGoalProgress
                    ) {
                      const fg = item.rawFamilyGoal;
                      const famStatus = getFamilyGoalPeriodStatus(fg, todayKey);
                      if (item.isCompleteAfterOneStep) {
                        const doneKey = `${fg.id}:${famStatus.periodKey}`;
                        setLocallyDoneFamilyGoalIds((prev) =>
                          prev.includes(doneKey) ? prev : [...prev, doneKey]
                        );
                      }
                      void onLogFamilyGoalProgress(fg.id, item.stepAmount);
                    }
                  }}
                  onOpenDetail={(item) => {
                    setHomeGoalModalTarget({ kind: item.kind, goalId: item.id });
                  }}
                />
              )}
            </section>
          );
        }

        // ------------------------------------------------------------------
        // 4. COMPACT 3-SECOND CHECK-IN: สรุปสถานะอารมณ์ & รายจ่ายวันนี้แบบกระชับ
        // ------------------------------------------------------------------
        if (widget.id === 'quickCheckin') {
          const selectedMood = todayLog.moodScore;
          const selectedMoodMeta = selectedMood ? MOOD_META[selectedMood] : null;
          const selectedActivitiesCount = (todayLog.activities || []).length;
          const selectedSubLabels = (todayLog.subEmotions || [])
            .slice(0, 2)
            .map((id) => formatSubEmotionLabel(id, state.language));

          const moodHeadline = selectedMoodMeta
            ? `${selectedMoodMeta.emoji} ${isEn ? selectedMoodMeta.shortEn : selectedMoodMeta.shortTh}${
                selectedActivitiesCount > 0
                  ? isEn
                    ? ` · ${selectedActivitiesCount} ${selectedActivitiesCount === 1 ? 'activity' : 'activities'}`
                    : ` · กิจกรรม ${selectedActivitiesCount} อย่าง`
                  : selectedSubLabels.length > 0
                  ? ` · ${selectedSubLabels.join(', ')}`
                  : ''
              }`
            : isEn
            ? 'Mood not checked in yet'
            : 'ยังไม่ได้เช็กอินอารมณ์';

          const moodSubtitle = selectedMoodMeta
            ? selectedActivitiesCount > 0 && selectedSubLabels.length > 0
              ? `${isEn ? "Today's mood" : 'อารมณ์วันนี้'} · ${selectedSubLabels.join(', ')}`
              : todayLog.moodReason?.trim()
              ? `${isEn ? "Today's mood" : 'อารมณ์วันนี้'} · ${todayLog.moodReason.trim()}`
              : isEn
              ? "Today's mood · Tap to edit"
              : 'อารมณ์วันนี้ · แตะเพื่อแก้ไข'
            : isEn
            ? "Today's mood · Tap to check in"
            : 'อารมณ์วันนี้ · แตะเพื่อเช็กอินอารมณ์และกิจกรรม';

          const expenseDisplay = state.privacy.hideFinancialAmounts
            ? '฿••••'
            : `฿${todayExpenseTotal.toLocaleString(locale)}`;

          const financeSubParts: string[] = [];
          if (todayFinanceSummary.expenseCount > 0) {
            financeSubParts.push(
              isEn
                ? `${todayFinanceSummary.expenseCount} ${todayFinanceSummary.expenseCount === 1 ? 'expense' : 'expenses'}`
                : `จ่าย ${todayFinanceSummary.expenseCount} รายการ`
            );
          } else if (todayFinanceSummary.totalCount > 0) {
            financeSubParts.push(
              isEn
                ? `${todayFinanceSummary.totalCount} ${todayFinanceSummary.totalCount === 1 ? 'entry' : 'entries'}`
                : `${todayFinanceSummary.totalCount} รายการ`
            );
          }
          if (todayIncomeTotal > 0) {
            financeSubParts.push(
              isEn
                ? `In +฿${state.privacy.hideFinancialAmounts ? '•••' : todayIncomeTotal.toLocaleString(locale)}`
                : `รับ +฿${state.privacy.hideFinancialAmounts ? '•••' : todayIncomeTotal.toLocaleString(locale)}`
            );
          }
          if (todaySavingTotal > 0) {
            financeSubParts.push(
              isEn
                ? `Saved ฿${state.privacy.hideFinancialAmounts ? '•••' : todaySavingTotal.toLocaleString(locale)}`
                : `ออม ฿${state.privacy.hideFinancialAmounts ? '•••' : todaySavingTotal.toLocaleString(locale)}`
            );
          }
          if (todayLog.noSpendingDay) {
            financeSubParts.push(isEn ? 'No-spend day ✓' : 'ไม่มีรายจ่ายฟุ่มเฟือย ✓');
          }
          const financeSubtitle =
            financeSubParts.length > 0
              ? financeSubParts.join(' · ')
              : isEn
              ? 'Tap to quickly log expense or income'
              : 'แตะเพื่อจดรายรับ-รายจ่ายด่วน';

          const recentTodayTxPreview = todayTransactions
            .slice(0, 2)
            .map((tx) => {
              const label =
                tx.note?.trim() ||
                tx.category?.trim() ||
                (tx.type === 'income'
                  ? isEn
                    ? 'Income'
                    : 'รายรับ'
                  : tx.type === 'saving'
                  ? isEn
                    ? 'Saving'
                    : 'ออมเงิน'
                  : isEn
                  ? 'Expense'
                  : 'รายจ่าย');
              if (state.privacy.hideFinancialAmounts) {
                return label;
              }
              const prefix = tx.type === 'income' ? '+' : '';
              return `${label} ${prefix}฿${tx.amount.toLocaleString(locale)}`;
            })
            .filter(Boolean);

          return renderCardWrapper(
            widget.id,
            idx,
            widget.visible,
            <section className="rounded-3xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 overflow-hidden divide-y divide-black/6 dark:divide-white/8">
              {/* Row 1: Today's Mood Status */}
              <button
                type="button"
                data-pastel-card="mood"
                onClick={() =>
                  onOpenMoodModal
                    ? onOpenMoodModal()
                    : onOpenPlannerTarget({ horizon: 'mood', date: todayKey })
                }
                className="w-full px-4 py-3.5 flex items-center gap-3 text-left hover:bg-[#FAF8F4]/80 dark:hover:bg-white/[0.03] transition-colors active:bg-[#FAF8F4] dark:active:bg-white/[0.05]"
              >
                <span
                  className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 border ${
                    selectedMoodMeta
                      ? 'border-transparent'
                      : 'bg-[#FFF5EC] dark:bg-[#2C2017] border-[#E7C9AE]/50 dark:border-white/10 text-[#C26D27] dark:text-[#F0B47A]'
                  }`}
                  style={
                    selectedMoodMeta
                      ? { backgroundColor: `${selectedMoodMeta.colorHex}24` }
                      : undefined
                  }
                >
                  {selectedMoodMeta ? (
                    <span className="text-xl leading-none" aria-hidden="true">
                      {selectedMoodMeta.emoji}
                    </span>
                  ) : (
                    <Smile className="w-5 h-5" strokeWidth={2} />
                  )}
                </span>

                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-[#1A2620] dark:text-[#EDF2EE] leading-snug break-words">
                    {moodHeadline}
                  </div>
                  <div className="text-xs text-[#5E6B63] dark:text-[#98A69D] leading-snug break-words mt-0.5">
                    {moodSubtitle}
                  </div>
                </div>

                <ChevronRight
                  className="w-4 h-4 text-[#9AA69F] dark:text-[#6E7C74] shrink-0"
                  aria-hidden="true"
                />
              </button>

              {/* Row 2: Today's Expense Status */}
              <button
                type="button"
                data-pastel-card="finance"
                onClick={() =>
                  onOpenQuickTransaction
                    ? onOpenQuickTransaction()
                    : onOpenPlannerTarget({ horizon: 'finance', date: todayKey })
                }
                className="w-full px-4 py-3.5 flex items-center gap-3 text-left hover:bg-[#FAF8F4]/80 dark:hover:bg-white/[0.03] transition-colors active:bg-[#FAF8F4] dark:active:bg-white/[0.05]"
              >
                <span className="w-10 h-10 rounded-2xl bg-[#FBF2F8] dark:bg-[#2B1B26] border border-[#8E4A7D]/15 dark:border-[#DFA0CE]/20 text-[#8E4A7D] dark:text-[#DFA0CE] flex items-center justify-center shrink-0">
                  <Wallet className="w-5 h-5" strokeWidth={2} />
                </span>

                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-[#1A2620] dark:text-[#EDF2EE] leading-snug flex flex-wrap items-baseline gap-x-1.5">
                    <span>{isEn ? "Today's expense" : 'รายจ่ายวันนี้'}</span>
                    <span className="font-mono-num font-bold text-[#8E4A7D] dark:text-[#DFA0CE]">
                      {expenseDisplay}
                    </span>
                  </div>
                  <div className="text-xs text-[#5E6B63] dark:text-[#98A69D] leading-snug break-words mt-0.5">
                    {financeSubtitle}
                  </div>
                  {recentTodayTxPreview.length > 0 && (
                    <div className="text-[11px] text-[#7A6A76] dark:text-[#C5AEBF] leading-snug truncate mt-0.5">
                      {isEn ? 'Latest: ' : 'ล่าสุด: '}
                      {recentTodayTxPreview.join(' · ')}
                    </div>
                  )}
                </div>

                <ChevronRight
                  className="w-4 h-4 text-[#9AA69F] dark:text-[#6E7C74] shrink-0"
                  aria-hidden="true"
                />
              </button>
            </section>
          );
        }

        // ------------------------------------------------------------------
        // 5. BOTTOM ZONE: สถานะบ้านแมว จับคู่สมดุลกับการ์ดไพ่ประจำวัน & หิน/สีมงคล
        // ------------------------------------------------------------------
        if (widget.id === 'catteryMini') {
          const dayOfWeek = todayDate.getDay();
          const todayColors = AUSPICIOUS_COLORS_BY_DAY[dayOfWeek] || AUSPICIOUS_COLORS_BY_DAY[0];
          const drawnTarotCard =
            todayLog.tarotDraw !== undefined
              ? SATURDAY_SISTER_CARDS[todayLog.tarotDraw.cardId] || SATURDAY_SISTER_CARDS[0]
              : null;
          const pairedCrystal = drawnTarotCard
            ? getCrystalForTarotCard(drawnTarotCard)
            : null;
          const highlightSwatches = [
            ...(todayColors.fortune || []).slice(0, 2),
            ...(todayColors.wealth || []).slice(0, 1),
          ].slice(0, 3);

          return renderCardWrapper(
            widget.id,
            idx,
            widget.visible,
            <div className="space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-stretch">
                {/* Left Paired Card (7 cols): Companion Cat Sanctuary Status */}
                <section className="md:col-span-7 min-w-0 overflow-hidden rounded-3xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-4 flex flex-col justify-between gap-3 shadow-2xs">
                  <div className="space-y-3 min-w-0 w-full">
                    <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 px-0.5">
                      <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 shrink-0">
                        <h2 className="text-[20px] sm:text-[22px] font-bold text-[#1A1A1A] dark:text-white leading-tight whitespace-nowrap shrink-0">
                          {isEn ? 'Cat House' : 'บ้านแมว'}
                        </h2>
                        <button
                          type="button"
                          onClick={() => setShowCatRules((prev) => !prev)}
                          aria-expanded={showCatRules}
                          aria-label={isEn ? 'How fish and cat care work' : 'กติกาบ้านแมวและระบบปลา'}
                          title={isEn ? 'How fish & cat care work' : 'กติกาบ้านแมว & รางวัลปลา'}
                          className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full inline-flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
                            showCatRules
                              ? 'bg-[var(--accent)] text-white'
                              : 'bg-[#FAF8F4] dark:bg-[#111915] border border-black/10 dark:border-white/15 text-[#5E6B63] dark:text-[#98A69D] hover:text-[var(--accent)] hover:border-[var(--accent)]'
                          }`}
                        >
                          <HelpCircle className="w-4 h-4" />
                        </button>
                        {ownedCurrentCats.length > 0 && (
                          <span className="text-[14px] sm:text-[15px] font-mono-num tabular-nums font-semibold text-[#5E6B63] dark:text-[#A4B3AA] whitespace-nowrap shrink-0">
                            {ownedCurrentCats.length} {isEn ? 'cats' : 'ตัว'}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        data-minimal-icon-only="true"
                        aria-label={isEn ? 'Open Cat House' : 'เข้าบ้านแมว'}
                        title={isEn ? 'Open Cat House' : 'เข้าบ้านแมว'}
                        onClick={() => onNavigateTab('garden')}
                        className="min-h-[40px] px-2.5 sm:px-3 rounded-xl text-[14px] sm:text-[15px] font-semibold text-[var(--accent)] dark:text-[var(--accent-dark-text)] inline-flex items-center gap-1 hover:bg-[var(--accent-soft)] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                      >
                        <span className="whitespace-nowrap">{isEn ? 'Open' : 'เข้าบ้านแมว'}</span>
                        <ChevronRight className="w-4 h-4 shrink-0" />
                      </button>
                    </div>

                    {showCatRules && (
                      <CatHouseRulesPanel
                        language={state.language}
                        onClose={() => setShowCatRules(false)}
                      />
                    )}

                    <div className="relative w-full max-w-full overflow-hidden rounded-xl">
                      {miniCatReaction && (
                        <div className="pointer-events-none absolute top-2.5 left-2.5 z-20 px-3 py-1.5 rounded-xl bg-white/95 dark:bg-[#17211C]/95 border border-[var(--accent-border)] text-xs font-medium text-[var(--accent)] dark:text-[var(--accent-dark-text)] shadow-sm">
                          {miniCatReaction}
                        </div>
                      )}

                      <CatLivingRoom
                        embedded
                        visualMoodIcons
                        celebrateAllTick={heroCelebrateTick}
                        heartBurst={heroHeartBurst}
                        cats={unlockedRoomCats}
                        goals={state.goals}
                        unlockedCatCount={totalUnlockedCatCount}
                        isPro={isPro}
                        onRequestPro={onRequestPro}
                        selectedCatId={focusedMiniCat?.id || ''}
                        onSelectCat={(catId) => {
                          setSelectedMiniCatId(catId);
                          setHeroHeartBurst({ catId, tick: Date.now() });
                          setModalCatReaction(null);
                          window.setTimeout(() => {
                            setDashboardCatModal({ kind: 'personal', catId });
                          }, 120);
                        }}
                        pettedCatId={miniPettedCatId}
                        eatingCatId={miniEatingCatId}
                        isRestDay={isRestDayToday}
                        todayKey={todayKey}
                        dailyLogs={state.dailyLogs}
                        placedItems={state.placedCatRoomItems}
                        language={state.language}
                      />
                    </div>
                  </div>

                  {/* Clean Single-Row Sanctuary Status & Primary Action */}
                  <div
                    data-senior-action-stack="true"
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-2.5 border-t border-black/6 dark:border-white/8"
                  >
                    <div className="min-w-0 px-0.5">
                      {focusedMiniCat ? (() => {
                        const focusedMiniCatCare = getCatCareStatus(focusedMiniCat, todayKey, {
                          isRestDay: isRestDayToday,
                          dailyLogs: state.dailyLogs,
                        });
                        const focusedMiniCatProfile = resolveCatDisplayProfile({
                          cat: focusedMiniCat,
                          goals: state.goals,
                          allCats: state.cats,
                          isThinCare: focusedMiniCatCare.isThin,
                          isRunaway: focusedMiniCatCare.isRunaway,
                          isEn,
                        });
                        return (
                          <button
                            type="button"
                            onClick={() => {
                              setModalCatReaction(null);
                              setDashboardCatModal({ kind: 'personal', catId: focusedMiniCat.id });
                            }}
                            className="text-left space-y-0.5 group cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--accent)] rounded-xl"
                          >
                            <div className="text-[16px] font-bold text-[#1A1A1A] dark:text-[#EDF2EE] group-hover:text-[var(--accent)] transition-colors leading-snug break-words">
                              {isEn ? focusedMiniCat.name : formatCatNameTh(focusedMiniCat.name)}
                            </div>
                            <div className="text-[14px] font-mono-num tabular-nums text-[#4B5A52] dark:text-[#A4B3AA]">
                              {isEn
                                ? `Full ${focusedMiniCatProfile.fullness}% · Happy ${focusedMiniCatProfile.happiness}%`
                                : `อิ่ม ${focusedMiniCatProfile.fullness}% · ความสุข ${focusedMiniCatProfile.happiness}%`}
                            </div>
                          </button>
                        );
                      })() : (
                        <span className="text-[15px] text-[#5E6B63] dark:text-[#98A69D] break-words">
                          {isEn
                            ? 'Log a goal to welcome your companion cat'
                            : 'เริ่มบันทึกเป้าหมายเพื่อพาน้องแมวเข้าบ้าน'}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      data-senior-full-btn="true"
                      onClick={handleMiniCatInteract}
                      className="min-h-[46px] px-4 rounded-2xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-[15px] font-bold transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 active:scale-[0.98]"
                    >
                      <Heart className="w-4 h-4 fill-current shrink-0" />
                      <span>
                        {focusedMiniCat
                          ? isEn
                            ? 'Pet / Feed'
                            : 'ลูบหัว / ป้อนขนม'
                          : isEn
                          ? 'Adopt Cat'
                          : 'รับน้องแมว'}
                      </span>
                    </button>
                  </div>
                </section>

                {/* Right Paired Card (5 cols): Daily Tarot & Healing Crystal with Locked Large Artwork */}
                <section className="md:col-span-5 rounded-3xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-4 sm:p-5 flex flex-col justify-between gap-3.5 shadow-2xs">
                  {/* Unified Header: 20-22px Bold Title + Clickable Lucky Color Dots */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-[20px] sm:text-[22px] font-bold text-[#1A1A1A] dark:text-white inline-flex items-center gap-2 min-w-0">
                      <Sparkles className="w-5 h-5 text-[var(--accent)] dark:text-[var(--accent-dark-text)] shrink-0" />
                      <span className="leading-tight">
                        {isEn ? 'Tarot & Crystals' : 'ไพ่ทาโรต์ & หิน'}
                      </span>
                    </h3>

                    <button
                      type="button"
                      onClick={() => onOpenTimeAssistant(currentPeriod, 'colors')}
                      aria-label={
                        isEn
                          ? `View lucky colors for ${todayColors.dayNameEn}`
                          : `ดูรายละเอียดสีมงคลประจำ${todayColors.dayNameTh}`
                      }
                      title={
                        isEn
                          ? 'Tap to see all lucky colors'
                          : 'แตะเพื่อดูรายละเอียดสีมงคลทั้งหมด'
                      }
                      className="min-h-[38px] px-3 rounded-xl bg-[#FAF8F4] dark:bg-[#111915] border border-black/10 dark:border-white/12 hover:border-[var(--accent)] inline-flex items-center gap-2 transition-colors shrink-0"
                    >
                      <span className="text-[14px] font-semibold text-[#1A1A1A] dark:text-[#D1DDD6] whitespace-nowrap">
                        {isEn ? todayColors.dayNameEn : todayColors.dayNameTh}
                      </span>
                      <span className="inline-flex items-center gap-1" aria-hidden="true">
                        {highlightSwatches.map((swatch) => (
                          <span
                            key={swatch.name}
                            title={isEn ? swatch.nameEn || swatch.name : swatch.name}
                            className="w-4 h-4 rounded-full border border-black/15 dark:border-white/25 shadow-2xs"
                            style={{ backgroundColor: swatch.hex }}
                          />
                        ))}
                      </span>
                    </button>
                  </div>

                  {/* Compact At-a-Glance Tarot & Crystal Body (Artwork + Card Name + Crystal Name Only, Tap for Full Meaning) */}
                  {!drawnTarotCard || !pairedCrystal ? (
                    <div className="flex-1 flex flex-col justify-between gap-3.5 rounded-2xl bg-[#FAF8F4] dark:bg-[#111915] border border-black/6 dark:border-white/10 p-4">
                      <div className={`flex ${isSeniorMode ? 'flex-col items-start' : 'items-center'} gap-3.5`}>
                        <div
                          aria-hidden="true"
                          data-senior-lock-media="true"
                          className="w-[76px] h-[118px] rounded-xl overflow-hidden border border-black/10 dark:border-white/15 shadow-sm shrink-0 [&>svg]:w-full [&>svg]:h-full [&>svg]:block"
                          dangerouslySetInnerHTML={{ __html: getTarotBackSvg('home-tarot-back') }}
                        />
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="text-[16px] font-bold text-[#1A1A1A] dark:text-[#EDF2EE] leading-snug">
                            {isEn ? 'Draw 1 card today' : 'เปิดไพ่รับพลังใจวันนี้'}
                          </div>
                          <p className="text-[14px] text-[#5E6B63] dark:text-[#A4B3AA] leading-snug break-words">
                            {isEn ? 'Tap to reveal your card & crystal' : 'แตะเพื่อเปิดไพ่และหินคู่ใจ'}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          onOpenTarotDirect
                            ? onOpenTarotDirect()
                            : onOpenTimeAssistant(currentPeriod, 'tarot')
                        }
                        className="w-full min-h-[52px] px-4 rounded-2xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-[16px] font-bold transition-colors inline-flex items-center justify-center gap-2 shadow-2xs active:scale-[0.99]"
                      >
                        <Sparkles className="w-5 h-5 shrink-0" />
                        <span>{isEn ? "Draw Today's Tarot" : 'เปิดไพ่ประจำวัน'}</span>
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        onOpenTarotDirect
                          ? onOpenTarotDirect()
                          : onOpenTimeAssistant(currentPeriod, 'tarot')
                      }
                      className="flex-1 w-full text-left rounded-2xl bg-[#FAF8F4] dark:bg-[#111915] border border-black/8 dark:border-white/10 hover:border-[var(--accent)] p-4 flex flex-col justify-between gap-3 transition-colors group active:scale-[0.99]"
                    >
                      <div
                        className={`flex ${
                          isSeniorMode ? 'flex-col items-start' : 'items-center'
                        } gap-3.5 w-full`}
                      >
                        <div
                          aria-hidden="true"
                          data-senior-lock-media="true"
                          className="w-[78px] h-[120px] rounded-xl overflow-hidden border border-black/12 dark:border-white/15 shadow-sm shrink-0 [&>svg]:w-full [&>svg]:h-full [&>svg]:block"
                          dangerouslySetInnerHTML={{
                            __html: getTarotCardSvg(
                              drawnTarotCard.id,
                              drawnTarotCard.n,
                              `home-tarot-${drawnTarotCard.id}`
                            ),
                          }}
                        />

                        <div className="min-w-0 flex-1 space-y-2.5 w-full">
                          <div className="space-y-0.5">
                            <div className="text-[13px] font-semibold text-[#5E6B63] dark:text-[#A4B3AA]">
                              {isEn ? "Today's Card" : 'ไพ่ประจำวัน'}
                            </div>
                            <div className="text-[18px] font-bold text-[#1A1A1A] dark:text-[#EDF2EE] leading-snug break-words">
                              {drawnTarotCard.n}
                            </div>
                          </div>

                          <div className="flex items-center gap-2.5 pt-2 border-t border-black/6 dark:border-white/8">
                            <span
                              aria-hidden="true"
                              className="w-9 h-9 rounded-xl shrink-0 border border-black/10 dark:border-white/15 flex items-center justify-center"
                              style={{ backgroundColor: `${pairedCrystal.gemHex}26` }}
                            >
                              <Gem className="w-4 h-4" style={{ color: pairedCrystal.gemHex }} />
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="text-[13px] font-semibold text-[#5E6B63] dark:text-[#A4B3AA]">
                                {isEn ? 'Lucky Crystal' : 'หินคู่ใจ'}
                              </div>
                              <div className="text-[16px] font-bold text-[#1A1A1A] dark:text-[#EDF2EE] leading-snug break-words">
                                {isEn ? pairedCrystal.nameEn : pairedCrystal.nameTh}
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-end text-[14px] font-semibold text-[var(--accent)] dark:text-[var(--accent-dark-text)] pt-1">
                        <span className="whitespace-nowrap">
                          {isEn ? 'Read full reading ›' : 'อ่านคำทำนายเต็ม ›'}
                        </span>
                      </div>
                    </button>
                  )}
                </section>
              </div>
            </div>
          );
        }

        return null;
      })}

      {/* Compact Feature Shortcuts Hub (Top 5 Auto/Manual + Fixed Slot 6 "More") */}
      {!customizeMode && !isRestDayToday && (
        <section className="pt-1">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1 mb-2.5">
            <h3 className="text-[18px] font-bold text-[#1A1A1A] dark:text-white min-w-0">
              {isEn ? 'Quick Shortcuts' : 'ศูนย์รวมฟีเจอร์'}
            </h3>
            <button
              type="button"
              onClick={() => onNavigateTab('more')}
              className="text-[14px] font-semibold text-[var(--accent)] dark:text-[var(--accent-dark-text)] hover:underline whitespace-nowrap shrink-0 ml-auto"
            >
              {isEn ? 'All menus →' : 'เมนูทั้งหมด →'}
            </button>
          </div>
          <div
            data-senior-grid-cols="2"
            className={`grid gap-2.5 ${
              isSeniorMode ? 'grid-cols-2' : 'grid-cols-3 sm:grid-cols-6'
            }`}
          >
            {(() => {
              const buildShortcutTile = (id: FeatureShortcutId) => {
                switch (id) {
                  case 'focus':
                    return {
                      id,
                      label: isEn ? 'Focus' : 'โฟกัส',
                      icon: <Timer className="w-6 h-6" strokeWidth={2} />,
                      tone: 'bg-[#EAF4EE] text-[#2F6B4F] dark:bg-[#193024] dark:text-[#7AC49D]',
                      onClick: () => {
                        recordFeatureUsage('focus');
                        onOpenFocusTimer?.();
                      },
                    };
                  case 'diary':
                    return {
                      id,
                      label: isEn ? 'Journal' : 'ไดอารี่',
                      icon: <BookOpen className="w-6 h-6" strokeWidth={2} />,
                      tone: 'bg-emerald-500/12 text-[#2F6B4F] dark:text-[#7AC49D]',
                      onClick: () =>
                        onOpenPlannerTarget({
                          horizon: 'day',
                          date: todayKey,
                          diaryMode: true,
                          directView: {
                            id: 'diary',
                            titleTh: 'สมุดไดอารี่',
                            titleEn: 'Journal',
                            emoji: '📖',
                            returnTab: 'dashboard',
                          },
                        }),
                    };
                  case 'finance':
                    return {
                      id,
                      label: isEn ? 'Finance' : 'การเงิน',
                      icon: <Wallet className="w-6 h-6" strokeWidth={2} />,
                      tone: 'bg-amber-500/14 text-amber-800 dark:text-amber-300',
                      onClick: () =>
                        onOpenPlannerTarget({
                          horizon: 'finance',
                          date: todayKey,
                          directView: {
                            id: 'finance',
                            titleTh: 'การเงิน',
                            titleEn: 'Finance',
                            emoji: '💰',
                            returnTab: 'dashboard',
                          },
                        }),
                    };
                  case 'mood':
                    return {
                      id,
                      label: isEn ? 'Mood' : 'อารมณ์',
                      icon: <Smile className="w-6 h-6" strokeWidth={2} />,
                      tone: 'bg-[#FFF1EA] text-[#C26D27] dark:bg-[#2E1E14] dark:text-[#F0B47A]',
                      onClick: () =>
                        onOpenPlannerTarget({
                          horizon: 'mood',
                          date: todayKey,
                          directView: {
                            id: 'mood',
                            titleTh: 'อารมณ์',
                            titleEn: 'Mood',
                            emoji: '😊',
                            returnTab: 'dashboard',
                          },
                        }),
                    };
                  case 'period':
                    return {
                      id,
                      label: isEn ? 'Cycle' : 'รอบเดือน',
                      icon: <Flower2 className="w-6 h-6" strokeWidth={2} />,
                      tone: 'bg-[#FFF0F5] text-[#C4557A] dark:bg-[#2A1820] dark:text-[#F095B4]',
                      onClick: () =>
                        onOpenPlannerTarget({
                          horizon: 'period',
                          date: todayKey,
                          directView: {
                            id: 'period',
                            titleTh: 'รอบเดือน',
                            titleEn: 'Cycle',
                            emoji: '🌸',
                            returnTab: 'dashboard',
                          },
                        }),
                    };
                  case 'tarot':
                    return {
                      id,
                      label: isEn ? 'Tarot & Crystals' : 'ไพ่ทาโรต์ & หิน',
                      icon: <Sparkles className="w-6 h-6" strokeWidth={2} />,
                      tone: 'bg-violet-500/12 text-violet-700 dark:text-violet-300',
                      onClick: () =>
                        onOpenTarotDirect
                          ? onOpenTarotDirect()
                          : onOpenTimeAssistant(currentPeriod, 'tarot'),
                    };
                  case 'stats':
                    return {
                      id,
                      label: isEn ? 'Insights' : 'สถิติ',
                      icon: <BarChart3 className="w-6 h-6" strokeWidth={2} />,
                      tone: 'bg-sky-500/12 text-sky-700 dark:text-sky-300',
                      onClick: () =>
                        onOpenHistoryInsights
                          ? onOpenHistoryInsights('all')
                          : onNavigateTab('goals'),
                    };
                  case 'shopping':
                    return {
                      id,
                      label: isEn ? 'Shopping List' : 'ช้อปปิ้ง',
                      icon: <ShoppingCart className="w-6 h-6" strokeWidth={2} />,
                      tone: 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300',
                      onClick: () =>
                        onOpenPlannerTarget({
                          horizon: 'notes',
                          folder: 'shopping',
                          directView: {
                            id: 'shopping',
                            titleTh: 'ช้อปปิ้งลิสต์',
                            titleEn: 'Shopping List',
                            emoji: '🛒',
                            returnTab: 'dashboard',
                          },
                        }),
                    };
                  case 'todo':
                    return {
                      id,
                      label: 'To-Do',
                      icon: <CheckSquare className="w-6 h-6" strokeWidth={2} />,
                      tone: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300',
                      onClick: () =>
                        onOpenPlannerTarget({
                          horizon: 'notes',
                          folder: 'todo',
                          directView: {
                            id: 'todo',
                            titleTh: 'To-Do List',
                            titleEn: 'To-Do List',
                            emoji: '✅',
                            returnTab: 'dashboard',
                          },
                        }),
                    };
                  case 'appointments':
                    return {
                      id,
                      label: isEn ? 'Appointments' : 'นัดหมาย',
                      icon: <CalendarClock className="w-6 h-6" strokeWidth={2} />,
                      tone: 'bg-sky-50 text-sky-700 dark:bg-sky-950/50 dark:text-sky-300',
                      onClick: () =>
                        onOpenPlannerTarget({
                          horizon: 'appointments',
                          date: todayKey,
                          directView: {
                            id: 'appointments',
                            titleTh: 'นัดหมาย',
                            titleEn: 'Appointments',
                            emoji: '📅',
                            returnTab: 'dashboard',
                          },
                        }),
                    };
                  case 'collections':
                    return {
                      id,
                      label: isEn ? 'Collections' : 'คลังของสะสม',
                      icon: <FolderKanban className="w-6 h-6" strokeWidth={2} />,
                      tone: 'bg-teal-50 text-teal-700 dark:bg-teal-950/50 dark:text-teal-300',
                      onClick: () =>
                        onOpenPlannerTarget({
                          horizon: 'notes',
                          folder: '__hub__',
                          directView: {
                            id: 'collection',
                            titleTh: 'คลังของสะสม',
                            titleEn: 'Collections',
                            emoji: '🗂️',
                            returnTab: 'dashboard',
                          },
                        }),
                    };
                  case 'health':
                    return {
                      id,
                      label: isEn ? 'Health' : 'สุขภาพ',
                      icon: <HeartPulse className="w-6 h-6" strokeWidth={2} />,
                      tone: 'bg-rose-50 text-rose-600 dark:bg-rose-950/45 dark:text-rose-300',
                      onClick: () =>
                        onOpenHistoryInsights
                          ? onOpenHistoryInsights('activity')
                          : onNavigateTab('goals'),
                    };
                  case 'lucky-colors':
                    return {
                      id,
                      label: isEn ? 'Lucky Colors' : 'สีประจำวัน',
                      icon: <Palette className="w-6 h-6" strokeWidth={2} />,
                      tone: 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300',
                      onClick: () =>
                        onOpenLuckyColorsDirect
                          ? onOpenLuckyColorsDirect()
                          : onOpenTimeAssistant(currentPeriod, 'colors'),
                    };
                  case 'sister':
                    return {
                      id,
                      label: isEn ? 'Daily Sister' : 'พี่สาว',
                      icon: <MessageCircleHeart className="w-6 h-6" strokeWidth={2} />,
                      tone: 'bg-[#FFF3E8] text-[#B85D38] dark:bg-[#2F1E18] dark:text-[#F2B397]',
                      onClick: () => onOpenTimeAssistant(currentPeriod),
                    };
                  case 'family':
                    return {
                      id,
                      label: isEn ? 'Family' : 'ครอบครัว',
                      icon: <Home className="w-6 h-6" strokeWidth={2} />,
                      tone: 'bg-rose-50 text-rose-600 dark:bg-rose-950/45 dark:text-rose-300',
                      onClick: () => {
                        if (onOpenFamilyStatusOrManage) {
                          onOpenFamilyStatusOrManage();
                        } else {
                          recordFeatureUsage('family');
                          onOpenFamilyManage?.();
                        }
                      },
                    };
                  case 'cat-house':
                    return {
                      id,
                      label: isEn ? 'Cat House' : 'บ้านแมว',
                      icon: <Cat className="w-6 h-6" strokeWidth={2} />,
                      tone: 'bg-[#F9EFE4] text-[#9A5A2B] dark:bg-[#2B1F16] dark:text-[#E8B88A]',
                      onClick: () => {
                        recordFeatureUsage('cat-house');
                        onNavigateTab('garden');
                      },
                    };
                }
              };

              const dynamicTiles = topFeatureShortcutIds.map(buildShortcutTile);
              const allTiles = [
                ...dynamicTiles,
                {
                  id: 'more',
                  label: isEn ? 'More' : 'เพิ่มเติม',
                  icon: <LayoutGrid className="w-6 h-6" strokeWidth={2} />,
                  tone: 'bg-black/6 dark:bg-white/10 text-[#1A1A1A] dark:text-white',
                  onClick: () => onNavigateTab('more'),
                },
              ];

              return allTiles.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.onClick}
                  className="rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 hover:border-[var(--accent)] px-2 py-3 flex flex-col items-center justify-center gap-2 shadow-2xs transition-colors active:scale-[0.98]"
                >
                  <span
                    className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${item.tone}`}
                  >
                    {item.icon}
                  </span>
                  <span className="text-[13px] sm:text-[14px] font-semibold text-[#1A1A1A] dark:text-[#EDF2EE] text-center leading-tight line-clamp-2">
                    {item.label}
                  </span>
                </button>
              ));
            })()}
          </div>
        </section>
      )}

      {/* In-place Cat Detail Modal Overlay (keeps exact Dashboard scroll position on close) */}
      {dashboardCatModal && (() => {
        if (dashboardCatModal.kind === 'personal') {
          const cat = state.cats.find((c) => c.id === dashboardCatModal.catId);
          if (!cat) return null;
          const linkedGoal = resolveValidLinkedGoalForCat(cat, state.goals, state.cats);
          const catCare = getCatCareStatus(cat, todayKey, {
            isRestDay: isRestDayToday,
            dailyLogs: state.dailyLogs,
          });
          const catProfile = resolveCatDisplayProfile({
            cat,
            goals: state.goals,
            allCats: state.cats,
            isThinCare: catCare.isThin,
            isRunaway: catCare.isRunaway,
            isEn,
          });
          const dimMeta = DIMENSION_MAP[getCanonicalCatDimension(cat)];
          const periodStatus = linkedGoal
            ? getGoalPeriodStatus(linkedGoal, state.dailyLogs, todayKey)
            : null;
          const goalPct = catProfile.progressPercent ?? 0;

          const activeReaction =
            modalCatReaction && modalCatReaction.catId === cat.id ? modalCatReaction : null;
          const isReactingPositive =
            activeReaction?.kind === 'pet' || activeReaction?.kind === 'feed';

          return (
            <div
              role="dialog"
              aria-modal="true"
              aria-label={cat.unlocked ? cat.name : isEn ? 'Companion Cat' : 'น้องแมวคู่ใจ'}
              className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-3 sm:p-4"
              onClick={() => {
                setModalCatReaction(null);
                setDashboardCatModal(null);
              }}
            >
              <div
                className="w-full max-w-md max-h-[90dvh] overflow-y-auto overscroll-contain rounded-3xl bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/15 shadow-2xl p-5 pb-safe space-y-4"
                onClick={(e) => e.stopPropagation()}
              >
                {/* Header: Cat Name + Breed + Level Badge + Close X */}
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-[22px] sm:text-[24px] font-bold text-[#1A1A1A] dark:text-white leading-snug break-words">
                        {cat.unlocked
                          ? isEn
                            ? cat.name
                            : formatCatNameTh(cat.name)
                          : isEn
                          ? 'Mystery Companion Cat'
                          : 'น้องแมวปริศนา (รอเปิดตัว)'}
                      </h3>
                      {cat.unlocked && (
                        <span className="px-2.5 py-0.5 rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent-dark-text)] text-[14px] font-bold font-mono-num tabular-nums whitespace-nowrap shrink-0">
                          {catProfile.levelLabel}
                        </span>
                      )}
                    </div>
                    <p className="text-[15px] font-medium text-[#5E6B63] dark:text-[#A4B3AA] leading-snug break-words">
                      {cat.unlocked
                        ? catProfile.isSecret
                          ? `${catProfile.specialBadgeLabel} · ${catProfile.breedLabel}`
                          : `${catProfile.coatShortLabel} · ${
                              isEn ? dimMeta.labelEn : dimMeta.labelTh
                            }`
                        : isEn
                        ? 'Log progress once on this goal to welcome your cat home.'
                        : 'บันทึกความคืบหน้าเป้าหมายนี้ครั้งแรก เพื่อพาน้องกลับบ้านแมว'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setModalCatReaction(null);
                      setDashboardCatModal(null);
                    }}
                    aria-label={isEn ? 'Close' : 'ปิดหน้าต่าง'}
                    className="w-11 h-11 rounded-xl bg-[#F3F0E9] dark:bg-white/10 text-[#1A2620] dark:text-[#EDF2EE] flex items-center justify-center shrink-0 hover:bg-black/10 dark:hover:bg-white/20 transition-colors cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Large Cat Artwork Stage with Live Reaction Feedback */}
                <div className="relative rounded-2xl bg-[#FAF8F4] dark:bg-[#101814] border border-black/6 dark:border-white/8 pt-5 pb-4 px-4 flex flex-col items-center justify-center gap-2 overflow-visible">
                  {isReactingPositive && activeReaction && (
                    <div
                      key={`modal-hearts-${activeReaction.tick}`}
                      aria-hidden="true"
                      className="pointer-events-none absolute top-3 right-6 flex items-center gap-1"
                    >
                      <span className="cat-heart-burst text-lg">❤️</span>
                      <span
                        className="cat-heart-burst text-base -mt-2"
                        style={{ animationDelay: '120ms' }}
                      >
                        💛
                      </span>
                    </div>
                  )}
                  <div
                    data-senior-keep-size="true"
                    className={`w-36 h-36 flex items-end justify-center overflow-visible transition-transform duration-200 ${
                      isReactingPositive ? 'scale-105 -translate-y-1' : ''
                    }`}
                  >
                    <UnifiedCatAvatar
                      profile={catProfile}
                      animState={
                        activeReaction?.kind === 'pet'
                          ? 'jumping'
                          : activeReaction?.kind === 'feed'
                          ? 'eating'
                          : 'idle'
                      }
                      fillHeight
                      language={state.language}
                    />
                  </div>
                  {activeReaction ? (
                    <div
                      role="status"
                      aria-live="polite"
                      className={`text-[14px] font-bold text-center px-3 py-1 rounded-xl ${
                        activeReaction.kind === 'info'
                          ? 'bg-amber-500/15 text-amber-900 dark:text-amber-200'
                          : 'bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent-dark-text)]'
                      }`}
                    >
                      {activeReaction.message}
                    </div>
                  ) : (
                    cat.unlocked && (
                      <div className="text-[14px] font-medium text-[#5E6B63] dark:text-[#A4B3AA] text-center">
                        {catProfile.isSecret ? (
                          <>
                            {catProfile.specialBadgeLabel} ·{' '}
                            {isEn ? 'Always cheerful' : 'อารมณ์ดีเสมอ'}
                          </>
                        ) : (
                          <>
                            {isEn ? catProfile.ageStage.labelEn : catProfile.ageStage.labelTh} ({goalPct}%)
                            {catProfile.ageStage.hasCrown ? ' 👑' : ''} ·{' '}
                            {catProfile.bodyConditionLabel} ({catProfile.bodyScore}/100)
                          </>
                        )}
                      </div>
                    )
                  )}
                </div>

                {/* Fullness (%), Happiness (%) & Gradient Body Shape Gauge */}
                {cat.unlocked && (
                  <div className="space-y-2.5">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/6 dark:border-white/10 p-3 space-y-2">
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="text-[15px] font-bold text-[#46564E] dark:text-[#B4C3BA]">
                            {isEn ? 'Fullness' : 'ความอิ่ม'}
                          </span>
                          <span className="text-[16px] font-mono-num tabular-nums font-bold text-[#1A1A1A] dark:text-white">
                            {Math.round(catProfile.fullness)}%
                          </span>
                        </div>
                        <div className="h-3 rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-amber-500 transition-all duration-300"
                            style={{ width: `${Math.min(100, Math.max(0, catProfile.fullness))}%` }}
                          />
                        </div>
                      </div>
                      <div className="rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/6 dark:border-white/10 p-3 space-y-2">
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="text-[15px] font-bold text-[#46564E] dark:text-[#B4C3BA]">
                            {isEn ? 'Happiness' : 'ความสุข'}
                          </span>
                          <span className="text-[16px] font-mono-num tabular-nums font-bold text-[#1A1A1A] dark:text-white">
                            {Math.round(catProfile.happiness)}%
                          </span>
                        </div>
                        <div className="h-3 rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#2F6B4F] transition-all duration-300"
                            style={{ width: `${Math.min(100, Math.max(0, catProfile.happiness))}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    {!catProfile.isSecret && (
                      <CatBodyShapeGauge
                        bodyScore={catProfile.bodyScore}
                        bodyCondition={catProfile.bodyCondition}
                        bodyLabel={catProfile.bodyConditionLabel}
                        ageStageLabel={
                          isEn ? catProfile.ageStage.labelEn : catProfile.ageStage.labelTh
                        }
                        growthPct={goalPct}
                        hasCrown={catProfile.ageStage.hasCrown}
                        language={state.language}
                      />
                    )}
                  </div>
                )}

                {/* Linked Goal Section */}
                {linkedGoal && (
                  <div className="rounded-2xl bg-[#F5F8F6] dark:bg-[#122019] border border-[#2F6B4F]/15 p-3.5 space-y-2">
                    <div className="text-[13px] font-semibold text-[#5E6B63] dark:text-[#98A69D]">
                      🎯 {isEn ? 'Linked Goal' : 'เป้าหมายที่ดูแลอยู่'}
                    </div>
                    <div className="text-[17px] font-bold text-[#1A1A1A] dark:text-[#EDF2EE] leading-snug break-words">
                      {linkedGoal.title}
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[14px] text-[#5E6B63] dark:text-[#A4B3AA]">
                      <span className="font-mono-num tabular-nums">
                        {periodStatus
                          ? isEn
                            ? `${periodStatus.periodLogged.toLocaleString(locale)}/${periodStatus.periodTarget.toLocaleString(locale)} ${linkedGoal.unit}`
                            : `รอบนี้ ${periodStatus.periodLogged.toLocaleString(locale)}/${periodStatus.periodTarget.toLocaleString(locale)} ${linkedGoal.unit}`
                          : ''}
                      </span>
                      <span className="font-mono-num tabular-nums font-bold text-[#2F6B4F] dark:text-[#7AC49D]">
                        {goalPct}%
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#2F6B4F] transition-all duration-300"
                        style={{ width: `${goalPct}%` }}
                      />
                    </div>
                  </div>
                )}

                {/* Unified 4-Portion Feed + Pet + Toy Play + Link to Full Cat House */}
                {cat.unlocked ? (
                  (() => {
                    const availableFood = cat.isSecret ? sharedTreats : cat.foodUnits;
                    const toyType = resolveCatToyType(cat);
                    const toyMeta = CAT_TOY_META[toyType] || CAT_TOY_META.wand;
                    return (
                      <div className="space-y-2.5 pt-1">
                        <div className="flex items-center justify-between gap-2 text-[12px] text-[#5E6B63] dark:text-[#98A69D] px-0.5">
                          <span className="inline-flex items-center gap-1 font-medium">
                            <Fish className="w-3.5 h-3.5 text-amber-600 dark:text-amber-300 shrink-0" />
                            <span>
                              {cat.isSecret
                                ? isEn
                                  ? 'Shared Treats'
                                  : 'ขนมส่วนกลาง'
                                : isEn
                                ? 'Cat Food'
                                : 'อาหารแมว'}
                            </span>
                          </span>
                          <span className="font-mono-num font-bold text-[#1A2620] dark:text-[#EDF2EE]">
                            {availableFood.toLocaleString(locale)}
                          </span>
                        </div>
                        <CatCareActionBar
                          catName={cat.name}
                          availableFood={availableFood}
                          isSharedTreats={Boolean(cat.isSecret)}
                          isChubby={catProfile.chubby}
                          toyType={toyType}
                          language={state.language}
                          onFeedPortion={(portion) => {
                            const spec = FOOD_PORTIONS[portion];
                            setSelectedMiniCatId(cat.id);
                            if (availableFood < spec.cost) {
                              setModalCatReaction({
                                catId: cat.id,
                                kind: 'info',
                                message: isEn
                                  ? `Need ${spec.cost} food (have ${availableFood})`
                                  : `อาหารแมวไม่พอ (ต้องใช้ ${spec.cost} · มี ${availableFood})`,
                                tick: Date.now(),
                              });
                              return;
                            }
                            if (onFeedCat) {
                              onFeedCat(cat.id, portion);
                              setHeroHeartBurst({ catId: cat.id, tick: Date.now() });
                              setModalCatReaction({
                                catId: cat.id,
                                kind: 'feed',
                                message: isEn
                                  ? `Yum! ${spec.labelEn} (+${spec.fullnessGain}% fullness) 🐟`
                                  : `งั่มๆ ${spec.labelTh}! อิ่มขึ้น +${spec.fullnessGain}% 🐟`,
                                tick: Date.now(),
                              });
                            } else if (onFeedCatQuick) {
                              const ok = onFeedCatQuick(cat.id);
                              if (ok) {
                                setHeroHeartBurst({ catId: cat.id, tick: Date.now() });
                                setModalCatReaction({
                                  catId: cat.id,
                                  kind: 'feed',
                                  message: isEn
                                    ? 'Yum! Fullness & happiness boosted 🐟'
                                    : 'งั่มๆ อร่อยจัง! น้องอิ่มขึ้นแล้ว 🐟',
                                  tick: Date.now(),
                                });
                              }
                            }
                          }}
                          onPet={() => {
                            onPetCat(cat.id);
                            setSelectedMiniCatId(cat.id);
                            setHeroHeartBurst({ catId: cat.id, tick: Date.now() });
                            setModalCatReaction({
                              catId: cat.id,
                              kind: 'pet',
                              message: isEn
                                ? 'Purr~ Happiness increased! 💛'
                                : 'เมี๊ยว~ อารมณ์ดีขึ้นแล้ว (+ความสุข)',
                              tick: Date.now(),
                            });
                          }}
                          onPlay={
                            onPlayWithCat
                              ? () => {
                                  onPlayWithCat(cat.id);
                                  setSelectedMiniCatId(cat.id);
                                  setHeroHeartBurst({ catId: cat.id, tick: Date.now() });
                                  setModalCatReaction({
                                    catId: cat.id,
                                    kind: 'pet',
                                    message: isEn
                                      ? `Fun playtime with ${toyMeta.nameEn}! ${toyMeta.emoji}`
                                      : `สนุกจังเลย! เล่น${toyMeta.nameTh}เพลินเลย ${toyMeta.emoji}`,
                                    tick: Date.now(),
                                  });
                                }
                              : undefined
                          }
                        />

                        <button
                          type="button"
                          onClick={() => {
                            setModalCatReaction(null);
                            setDashboardCatModal(null);
                            if (onFocusCat) {
                              onFocusCat(cat.id);
                            } else {
                              onNavigateTab('garden');
                            }
                          }}
                          className="w-full min-h-[44px] rounded-xl text-[15px] font-bold text-[var(--accent)] dark:text-[var(--accent-dark-text)] hover:bg-[var(--accent-soft)] inline-flex items-center justify-center gap-1 transition-colors cursor-pointer"
                        >
                          <span>{isEn ? 'View in Full Cat House →' : 'ดูในบ้านแมวเต็มรูปแบบ →'}</span>
                        </button>
                      </div>
                    );
                  })()
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setModalCatReaction(null);
                      setDashboardCatModal(null);
                    }}
                    className="w-full min-h-[48px] px-4 py-2 rounded-2xl bg-[#F3F0E9] dark:bg-white/10 text-[16px] font-bold text-[#1A2620] dark:text-[#EDF2EE] cursor-pointer"
                  >
                    {isEn ? 'Got it' : 'เข้าใจแล้ว'}
                  </button>
                )}
              </div>
            </div>
          );
        }

        // Family Goal Cat Modal (Unified with GoalsView & CatSanctuaryView)
        const fg = (familyRoom?.sharedGoals || []).find((g) => g.id === dashboardCatModal.goalId);
        if (!fg) return null;
        const dimMeta = DIMENSION_MAP[fg.dimension] || DIMENSION_MAP.relationships;
        const coopStats = familyRoom ? getRoomCoopStats(familyRoom) : null;
        const fgCare = coopStats?.sharedCatCare?.[getFamilyGoalCatCareKey(fg.id)];
        const fgStats = computeCoopGoalCatStats(fg, fgCare);
        const fgProfile = resolveFamilyGoalCatDisplayProfile({
          goal: fg,
          care: fgCare,
          isEn,
        });
        const isPending = fgProfile.locked;
        const catDisplayName = fgProfile.name;
        const totalPct = fgStats.progressPct;

        const handleCareDashboardFamilyCat = async (
          action: 'pet' | 'treat' | 'play',
          portion?: FeedPortionType
        ) => {
          if (!onCareFamilyGoalCat || familyCatBusy) return;
          setFamilyCatBusy(true);
          setFamilyCatAnim(action === 'treat' ? 'eating' : 'jumping');
          try {
            await onCareFamilyGoalCat(fg.id, action, portion);
          } finally {
            setFamilyCatBusy(false);
            window.setTimeout(() => setFamilyCatAnim('idle'), 950);
          }
        };

        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={isPending ? (isEn ? 'Shared Goal Cat' : 'น้องแมวครอบครัว') : catDisplayName}
            className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setDashboardCatModal(null)}
          >
            <div
              className="w-full max-w-md max-h-[88dvh] overflow-y-auto overscroll-contain rounded-3xl bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/15 shadow-2xl p-5 pb-safe space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header: Name + Lv/Bond Badge + Breed/Dimension + Family Tag + Close X */}
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h3 className="text-base font-bold text-[#1A2620] dark:text-[#EDF2EE] break-words">
                      {isPending
                        ? isEn
                          ? 'Mystery Family Cat'
                          : 'น้องแมวปริศนา (รอเปิดตัว)'
                        : catDisplayName}
                    </h3>
                    {!isPending && (
                      <span className="px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent-dark-text)] text-xs font-semibold font-mono-num">
                        {isEn
                          ? `${fgProfile.levelLabel} · ${fgProfile.bondXp} Bond`
                          : `${fgProfile.levelLabel} · ${fgProfile.bondXp} แต้มความผูกพัน`}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] break-words">
                    {isPending
                      ? isEn
                        ? 'Log the first family step to welcome this cat to the shared park.'
                        : 'ช่วยกันบันทึกความคืบหน้าครั้งแรก เพื่อรับน้องเข้าสวนส่วนกลาง'
                      : `${fgProfile.coatShortLabel} · ${
                          isEn ? dimMeta.labelEn : dimMeta.labelTh
                        }`}
                  </p>
                  <div className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-800 dark:text-amber-300 pt-0.5">
                    <span>🏠</span>
                    <span>
                      {isEn ? 'Shared Goal' : 'เป้าหมายร่วมครอบครัว'} ·{' '}
                      {isEn ? `By ${fg.createdByName}` : `สร้างโดย ${fg.createdByName}`}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDashboardCatModal(null)}
                  aria-label={isEn ? 'Close' : 'ปิด'}
                  className="w-9 h-9 rounded-xl bg-[#F3F0E9] dark:bg-white/10 text-[#1A2620] dark:text-[#EDF2EE] flex items-center justify-center shrink-0 hover:bg-black/10 dark:hover:bg-white/20 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Cat Artwork + Age Stage & Body Condition Caption */}
              <div className="rounded-2xl bg-[#FAF8F4] dark:bg-[#101814] border border-black/6 dark:border-white/8 pt-5 pb-4 px-4 flex flex-col items-center justify-center gap-2 overflow-visible">
                <div className="w-28 h-28 flex items-end justify-center overflow-visible">
                  <UnifiedCatAvatar
                    profile={fgProfile}
                    animState={isPending ? 'idle' : familyCatAnim}
                    fillHeight
                    language={state.language}
                  />
                </div>
                <div className="text-xs font-medium text-[#5E6B63] dark:text-[#98A69D] text-center">
                  {isPending
                    ? isEn
                      ? 'Log the first family step to reveal this cat!'
                      : 'ช่วยกันบันทึกก้าวแรกของบ้านเพื่อเปิดตัวน้อง!'
                    : `${isEn ? fgProfile.ageStage.labelEn : fgProfile.ageStage.labelTh} (${fgStats.growthProgress}%)${
                        fgProfile.ageStage.hasCrown ? ' 👑' : ''
                      } · ${fgProfile.bodyConditionLabel} (${fgProfile.bodyScore}/100)`}
                </div>
              </div>

              {/* Fullness, Happiness & Gradient Body Shape Gauge */}
              {!isPending && (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/6 dark:border-white/10 p-2.5 space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#5E6B63] dark:text-[#98A69D]">
                          {isEn ? 'Fullness' : 'ความอิ่ม'}
                        </span>
                        <span className="font-mono-num font-semibold text-[#1A2620] dark:text-[#EDF2EE]">
                          {fgStats.fullness}%
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            fgStats.isHungry ? 'bg-rose-500' : 'bg-amber-500'
                          }`}
                          style={{ width: `${Math.min(100, Math.max(0, fgStats.fullness))}%` }}
                        />
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/6 dark:border-white/10 p-2.5 space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#5E6B63] dark:text-[#98A69D]">
                          {isEn ? 'Happiness' : 'ความสุข'}
                        </span>
                        <span className="font-mono-num font-semibold text-[#1A2620] dark:text-[#EDF2EE]">
                          {fgStats.happiness}%
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#2F6B4F] transition-all"
                          style={{ width: `${Math.min(100, Math.max(0, fgStats.happiness))}%` }}
                        />
                      </div>
                    </div>
                  </div>
                  <CatBodyShapeGauge
                    bodyScore={fgProfile.bodyScore}
                    bodyCondition={fgProfile.bodyCondition}
                    bodyLabel={fgProfile.bodyConditionLabel}
                    ageStageLabel={isEn ? fgProfile.ageStage.labelEn : fgProfile.ageStage.labelTh}
                    growthPct={fgStats.growthProgress}
                    hasCrown={fgProfile.ageStage.hasCrown}
                    language={state.language}
                  />
                </div>
              )}

              {/* Linked Goal Card */}
              <div className="rounded-2xl bg-[#F5F8F6] dark:bg-[#122019] border border-[#2F6B4F]/15 p-3 space-y-1.5">
                <div className="text-[11px] font-medium text-[#5E6B63] dark:text-[#98A69D]">
                  {isEn ? 'Linked Goal' : 'เป้าหมายที่ดูแลอยู่'}
                </div>
                <div className="text-xs font-semibold text-[#1A2620] dark:text-[#EDF2EE] break-words">
                  🎯 {fg.title}
                </div>
                <div className="flex items-center justify-between gap-2 text-xs text-[#5E6B63] dark:text-[#98A69D]">
                  <span className="font-mono-num">
                    {fg.currentTotal.toLocaleString(locale)}/{fg.targetTotal.toLocaleString(locale)}{' '}
                    {fg.unit} ({totalPct}%)
                  </span>
                  <span className="font-mono-num font-semibold text-[#2F6B4F] dark:text-[#7AC49D]">
                    {totalPct}%
                  </span>
                </div>
                <FamilyStackedProgressBar
                  goal={fg}
                  familyRoom={familyRoom}
                  isEn={isEn}
                  heightClass="h-2"
                  showLegend
                />
              </div>

              {/* Unified 4-Portion Feed + Pet + Feather Wand Controls */}
              {!isPending && onCareFamilyGoalCat ? (
                <div className="space-y-2 pt-1">
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[#5E6B63] dark:text-[#98A69D] px-0.5">
                    <span className="inline-flex items-center gap-1 font-medium">
                      <Fish className="w-3.5 h-3.5 text-amber-600 dark:text-amber-300 shrink-0" />
                      <span>{isEn ? 'Shared Treats' : 'คลังขนมส่วนกลาง'}</span>
                    </span>
                    <span className="font-mono-num font-bold text-[#1A2620] dark:text-[#EDF2EE]">
                      {sharedTreats.toLocaleString(locale)}
                    </span>
                  </div>
                  <CatCareActionBar
                    catName={catDisplayName}
                    availableFood={sharedTreats}
                    isSharedTreats
                    isChubby={fgProfile.chubby}
                    toyType="wand"
                    disabled={familyCatBusy}
                    language={state.language}
                    onFeedPortion={(portion) =>
                      void handleCareDashboardFamilyCat('treat', portion)
                    }
                    onPet={() => void handleCareDashboardFamilyCat('pet')}
                    onPlay={() => void handleCareDashboardFamilyCat('play')}
                  />
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setDashboardCatModal(null)}
                  className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-[#F3F0E9] dark:bg-white/10 text-xs font-semibold text-[#1A2620] dark:text-[#EDF2EE]"
                >
                  {isEn ? 'Close' : 'ปิดหน้าต่าง'}
                </button>
              )}
            </div>
          </div>
        );
      })()}

      {/* Floating Modal / Bottom Sheet for Today's Goals on Home */}
      <HomeGoalQuickModal
        target={homeGoalModalTarget}
        goals={state.goals}
        cats={state.cats}
        dailyLogs={state.dailyLogs}
        todayKey={todayKey}
        language={state.language}
        snoozedGoalsUntil={state.snoozedGoalsUntil}
        healthData={state.healthData}
        isPro={isPro}
        onRequestPro={onRequestPro}
        onClose={() => setHomeGoalModalTarget(null)}
        onLogGoalProgress={(goal, amount) => handleLogHabitAmount(goal, amount)}
        onSnoozeGoalToday={
          onSnoozeGoalToday
            ? (goalId) => {
                onSnoozeGoalToday(goalId);
                const g = state.goals.find((item) => item.id === goalId);
                onActionToast?.(
                  isEn ? 'Snoozed until tomorrow ➡️' : 'เลื่อนไปทำวันพรุ่งนี้แล้ว ➡️',
                  g?.title
                );
              }
            : undefined
        }
        onUnsnoozeGoalToday={
          onUnsnoozeGoalToday
            ? (goalId) => {
                onUnsnoozeGoalToday(goalId);
                const g = state.goals.find((item) => item.id === goalId);
                onActionToast?.(
                  isEn ? 'Restored to today ↩️' : 'ดึงกลับมาทำวันนี้แล้ว ↩️',
                  g?.title
                );
              }
            : undefined
        }
        onEditGoal={(goalId) => {
          if (onNavigateGoal) {
            onNavigateGoal(goalId);
          } else {
            onNavigateTab('goals');
          }
        }}
        onFocusCat={(catId) => {
          const targetCat = state.cats.find((c) => c.id === catId);
          if (targetCat?.unlocked) {
            setSelectedMiniCatId(catId);
          }
          setDashboardCatModal({ kind: 'personal', catId });
        }}
        onToggleHealthConnectAutoSync={onToggleGoalHealthConnect}
        onSyncHealthConnectGoal={
          onSyncHealthConnectGoalsNow
            ? (goalId) => {
                if (!isPro) {
                  onRequestPro?.('sync');
                  return;
                }
                const g = state.goals.find((item) => item.id === goalId);
                const res = onSyncHealthConnectGoalsNow(todayKey, goalId);
                const updatedCount =
                  res && typeof res === 'object' ? res.updatedGoalTitles.length : 0;
                onActionToast?.(
                  isEn ? 'Synced from Health Connect' : 'ซิงก์จาก Health Connect แล้ว',
                  updatedCount > 0
                    ? g?.title
                    : isEn
                    ? 'Already up to date'
                    : 'ยอดตรงกับ Health Connect ล่าสุดแล้ว'
                );
              }
            : undefined
        }
        familyRoom={familyRoom}
        currentFamilyUid={currentFamilyUid}
        currentUserName={currentUserName}
        onLogFamilyGoalProgress={
          onLogFamilyGoalProgress
            ? (fg, delta) => {
                void onLogFamilyGoalProgress(fg.id, delta);
              }
            : undefined
        }
        onSendFamilyCheer={onSendFamilyCheer}
        onFocusFamilyPark={(goalId) => setDashboardCatModal({ kind: 'family', goalId })}
        onActionToast={onActionToast}
      />

      {/* Confirm Dialog before exiting Rest Day Mode */}
      {confirmExitRestDayOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setConfirmExitRestDayOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="exit-rest-day-title"
            className="my-auto w-full max-w-sm max-h-[85dvh] overflow-y-auto overscroll-contain pb-safe rounded-3xl bg-[#FAF8F4] dark:bg-[#17211C] border border-black/10 dark:border-white/12 shadow-xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1.5 text-center">
              <div className="text-2xl" aria-hidden="true">
                🌿
              </div>
              <h3
                id="exit-rest-day-title"
                className="text-base font-bold text-[#1A2620] dark:text-white leading-snug"
              >
                {isEn
                  ? 'Ready to show your goals normally again?'
                  : 'ต้องการกลับมาแสดงเป้าหมายตามปกติแล้วใช่ไหมคะ?'}
              </h3>
              <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] leading-relaxed">
                {isEn
                  ? 'Your daily goals and task lists will reappear right away.'
                  : 'รายการเป้าหมายและงานประจำวันจะกลับมาแสดงตามปกติค่ะ'}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setConfirmExitRestDayOpen(false)}
                className="min-h-[42px] px-3 rounded-2xl border border-black/10 dark:border-white/15 bg-white dark:bg-white/5 text-xs sm:text-sm font-semibold text-[#324039] dark:text-[#D1DDD6] hover:border-[var(--accent)] transition-colors"
              >
                {isEn ? 'Keep Resting' : 'พักต่ออีกหน่อย'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmExitRestDayOpen(false);
                  setShowExtraRestTools(false);
                  setShowRestNoteComposer(false);
                  onToggleRestDay?.(false);
                }}
                className="min-h-[42px] px-3 rounded-2xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs sm:text-sm font-semibold transition-colors shadow-2xs"
              >
                {isEn ? 'Switch Back' : 'กลับมาโหมดปกติ'}
              </button>
            </div>
          </div>
        </div>
      )}
      <ArticleReaderModal
        entry={readingArticle}
        language={state.language}
        onClose={() => setReadingArticle(null)}
        onEdit={(target) => {
          setReadingArticle(null);
          onOpenPlannerTarget({ horizon: 'day', date: target.date || todayKey });
        }}
      />
    </div>
  );
};
