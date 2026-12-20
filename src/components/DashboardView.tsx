import React, { useEffect, useMemo, useRef, useState } from 'react';
import { DismissibleHint } from './DismissibleHint';
import {
  Activity,
  ArrowDown,
  ArrowUp,
  BarChart3,
  BookOpen,
  CalendarDays,
  Check,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock3,
  CloudSun,
  Eye,
  EyeOff,
  Fish,
  Gem,
  Heart,
  HelpCircle,
  LayoutGrid,
  Leaf,
  Lock,
  MessageCircleHeart,
  Mic,
  PenLine,
  Plus,
  RefreshCw,
  Send,
  Smile,
  Sparkles,
  Target,
  Wallet,
  X,
} from 'lucide-react';
import {
  AUSPICIOUS_COLORS_BY_DAY,
  DIMENSION_MAP,
  JOURNAL_CATEGORY_THEMES,
  MOOD_META,
  SUB_EMOTION_GROUPS,
  formatLocalDateKey,
  formatSubEmotionLabel,
  getAllActivityItems,
  getCanonicalCatDimension,
  getCatAgeStageFromProgress,
  getCatBodyCondition,
  getCatBodyScore,
  getCatCoatMeta,
  getCatStageInfo,
  getEffectiveCatGoalProgressPercent,
  getFinanceCategoryLabel,
  getJournalCategoryGroup,
  inferAutoTags,
  inferDefaultExpenseCategory,
  normalizeDashboardWidgets,
  normalizeTimePeriodSchedule,
  resolveValidLinkedGoalForCat,
  sortGoalsByPriorityAndDimension,
} from '../data/dimensions';
import { SATURDAY_SISTER_CARDS } from '../data/tarotDeckData';
import { getCrystalForTarotCard } from '../data/tarotCrystalPairing';
import { getTarotBackSvg, getTarotCardSvg } from '../data/saturdaySisterArt';
import { PageTipBanner } from './PageTipBanner';
import { doesEntryOccurOnDate, isEntryDoneOnDate } from '../utils/recurrence';
import { getSisterAvatarUrl } from '../data/githubAssets';
import {
  getLogicalTodayDate,
  getLogicalTodayKey,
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
import { CatSvg } from './CatSvg';
import { SubEmotionPicker } from './SubEmotionPicker';
import { detectCurrentTimePeriod, type TimePeriod } from './TimeAssistantModal';
import type { ProPaywallReason } from '../services/proEntitlement';
import {
  getFamilyGoalPeriodStatus,
  getGoalPeriodStatus,
  getSmartGoalStep,
  isFamilyGoalSnoozedForToday,
  isGoalSnoozedForToday,
} from '../utils/goalPeriod';
import {
  computeCoopGoalCatStats,
  getFamilyGoalCatCareKey,
  getRoomCoopStats,
} from '../services/familySyncService';
import {
  detectAdaptiveEmotionalTone,
  getSisterConversation,
} from '../utils/sisterPsychology';
import { buildHomeSisterTeaser } from '../utils/sisterMessageEngine';
import { UnifiedSwipeCard } from './UnifiedSwipeCard';
import { UnifiedGoalCard } from './UnifiedGoalCard';
import { HomeGoalQuickModal, type HomeGoalModalTarget } from './HomeGoalQuickModal';
import { TodayGoalsDeck, type TodayGoalDeckItem } from './TodayGoalsDeck';
import { FamilyCareCompactCard } from './FamilyMemberStatusWidgets';
import { normalizeAppFontSize } from './FirstTimeFontSizeModal';
import {
  HEALTH_DIARY_NOTE_TAG,
  formatSleepHoursReadable,
  formatWeatherConditionDisplay,
  formatWeatherLocationDisplay,
  isWeatherSnapshotFresh,
} from '../services/weatherAndHealth';
import type { NativeHealthConnectSyncResult } from '../services/healthConnectService';
import type { InsightsTopicId } from './HistoryInsightsModal';

export type DashboardPeriod = 'day' | 'week' | 'month' | 'year';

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
  onAddTransaction: (tx: Omit<FinanceTransaction, 'id'>) => void;
  onPetCat: (catId: string) => void;
  onFeedCatQuick?: (catId: string) => boolean;
  onToggleWidget: (id: DashboardWidgetId) => void;
  onMoveWidget: (id: DashboardWidgetId, direction: 'up' | 'down') => void;
  onOpenOnboarding: (dimension?: LifeDimension) => void;
  onNavigateTab: (tab: 'dashboard' | 'goals' | 'planner' | 'garden' | 'more') => void;
  onNavigateGoal?: (goalId: string) => void;
  onOpenTarotDirect?: () => void;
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

function getNextMondayKey(base: Date): string {
  const d = new Date(base);
  const day = d.getDay();
  const delta = day === 0 ? 1 : 8 - day;
  d.setDate(d.getDate() + delta);
  return formatLocalDateKey(d);
}

function parseSmartExpenseInput(raw: string): { note: string; amount: number } | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  // Support "กาแฟ 85", "ค่าห้อง 1,250", "กาแฟ 85.50 บาท", or "85 กาแฟ"
  const numPattern = '(\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?|\\d+(?:\\.\\d+)?)';
  const trailingMatch = trimmed.match(new RegExp(`^(.+?)\\s+${numPattern}\\s*(?:บาท|บ\\.|thb|฿)?$`, 'i'));
  if (trailingMatch) {
    const amount = Number(trailingMatch[2].replace(/,/g, ''));
    if (Number.isFinite(amount) && amount > 0) return { note: trailingMatch[1].trim(), amount };
  }
  const leadingMatch = trimmed.match(new RegExp(`^(?:฿)?${numPattern}\\s*(?:บาท|บ\\.|thb)?\\s+(.+)$`, 'i'));
  if (leadingMatch) {
    const amount = Number(leadingMatch[1].replace(/,/g, ''));
    if (Number.isFinite(amount) && amount > 0) return { note: leadingMatch[2].trim(), amount };
  }
  const onlyNumberMatch = trimmed.match(new RegExp(numPattern));
  if (onlyNumberMatch) {
    const onlyNumber = Number(onlyNumberMatch[1].replace(/,/g, ''));
    if (Number.isFinite(onlyNumber) && onlyNumber > 0) {
      const noteText =
        trimmed
          .replace(onlyNumberMatch[0], '')
          .replace(/บาท|บ\.|thb|฿/gi, '')
          .trim() || 'ค่าใช้จ่ายทั่วไป';
      return { note: noteText, amount: onlyNumber };
    }
  }
  return null;
}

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

const QUICK_MOOD_ACTIVITIES = [
  { id: 'act-work', labelTh: 'งาน', labelEn: 'Work', emoji: '💻' },
  { id: 'act-relax', labelTh: 'พักผ่อน', labelEn: 'Rest', emoji: '🛋️' },
  { id: 'act-family', labelTh: 'ครอบครัว', labelEn: 'Family', emoji: '🏠' },
  { id: 'act-exercise', labelTh: 'ออกกำลัง', labelEn: 'Workout', emoji: '🏃' },
  { id: 'act-coffee', labelTh: 'คาเฟ่/กินอร่อย', labelEn: 'Good food', emoji: '☕' },
  { id: 'act-cat', labelTh: 'เล่นกับแมว', labelEn: 'With cats', emoji: '🐾' },
];

export const DashboardView: React.FC<DashboardViewProps> = ({
  state,
  customizeMode,
  onExitCustomizeMode,
  alertedCats = [],
  heroCelebrateTick = 0,
  onWelcomeAllCatsBack,
  onOpenTimeAssistant,
  onAddBuJoEntry,
  onCompleteTask,
  onRescheduleTask,
  onAwardTaskXp,
  onLogGoalProgress,
  onSnoozeGoalToday,
  onUnsnoozeGoalToday,
  onUpdateDailyLog,
  onToggleRestDay,
  onAddTransaction,
  onPetCat,
  onFeedCatQuick,
  onToggleWidget,
  onMoveWidget,
  onOpenOnboarding,
  onNavigateTab,
  onNavigateGoal,
  onOpenTarotDirect,
  onFocusCat,
  onOpenPlannerTarget,
  onActionToast,
  familyRoom = null,
  currentFamilyUid = '',
  currentUserName = '',
  onLogFamilyGoalProgress,
  onSendFamilyCheer,
  onOpenFamilyManage,
  onToggleGoalHealthConnect,
  onSyncHealthConnectGoalsNow,
  onOpenHistoryInsights,
  onOpenVoiceNote,
  onOpenQuickNote,
  onSyncNativeHealthConnect,
  nativeHealthSyncBusy = false,
  onSaveHealthToDiary,
  isPro = true,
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

  // Restore Dashboard Daily Sister card if a previous version saved a dismissal key
  useEffect(() => {
    try {
      localStorage.removeItem('cattery_sister_greeting_dismissed_v1');
    } catch {
      // ignore storage errors
    }
  }, []);

  // Today's Focus states
  const [addingTaskOpen, setAddingTaskOpen] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [xpPopId, setXpPopId] = useState<number | null>(null);
  const [rescheduleTaskId, setRescheduleTaskId] = useState<string | null>(null);
  const [customRescheduleDate, setCustomRescheduleDate] = useState('');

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
  const [showClearedHabits, setShowClearedHabits] = useState(false);
  const [showRemainingHabits, setShowRemainingHabits] = useState(false);
  const [showGoalsDuringRest, setShowGoalsDuringRest] = useState(false);
  const [locallyDoneFamilyGoalIds, setLocallyDoneFamilyGoalIds] = useState<string[]>([]);

  // 3-Second Check-in states
  const [checkinTab, setCheckinTab] = useState<'mood' | 'finance'>('mood');
  const [subEmotionOpen, setSubEmotionOpen] = useState(false);
  const [smartExpenseText, setSmartExpenseText] = useState('');
  const [smartExpenseError, setSmartExpenseError] = useState('');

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
  const tomorrowDate = new Date(todayDate);
  tomorrowDate.setDate(tomorrowDate.getDate() + 1);
  const tomorrowKey = formatLocalDateKey(tomorrowDate);
  const nextMondayKey = getNextMondayKey(todayDate);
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

  useEffect(() => {
    if (isRestDayToday) {
      setShowGoalsDuringRest(false);
    }
  }, [isRestDayToday]);

  // Active goals & currently owned present companion cats
  const activeGoals = useMemo(
    () => sortGoalsByPriorityAndDimension(state.goals.filter((g) => !g.trackingEnded)),
    [state.goals]
  );

  const activeCats = useMemo(
    () => state.cats.filter((c) => !c.inHallOfFame && !c.archivedRetired),
    [state.cats]
  );

  const ownedCurrentCats = useMemo(
    () =>
      activeCats.filter(
        (c) => Boolean(c.unlocked) && !(c as { isLocked?: boolean }).isLocked && !c.isRunaway
      ),
    [activeCats]
  );

  const primaryCat = useMemo(
    () => ownedCurrentCats[0] || activeCats.find((c) => Boolean(c.unlocked)),
    [ownedCurrentCats, activeCats]
  );

  const focusedMiniCat = useMemo(() => {
    if (ownedCurrentCats.length === 0) return undefined;
    return ownedCurrentCats.find((c) => c.id === selectedMiniCatId) || ownedCurrentCats[0];
  }, [ownedCurrentCats, selectedMiniCatId]);

  // Partition habits strictly by period completion (Day / Week / Month / Cumulative) + unified dismissal.
  // Periodic goals (e.g. 3x/week) remain active at 1/3 and 2/3, then move to Completed immediately at 3/3.
  const completedHabitsList = useMemo(
    () =>
      activeGoals.filter((g) => getGoalPeriodStatus(g, state.dailyLogs, todayKey).isComplete),
    [activeGoals, state.dailyLogs, todayKey]
  );

  const snoozedHabitsList = useMemo(
    () =>
      activeGoals.filter((g) => {
        const status = getGoalPeriodStatus(g, state.dailyLogs, todayKey);
        return (
          !status.isComplete &&
          isGoalSnoozedForToday(g, state.dailyLogs, todayKey, state.snoozedGoalsUntil)
        );
      }),
    [activeGoals, state.dailyLogs, state.snoozedGoalsUntil, todayKey]
  );

  const pendingHabitsList = useMemo(() => {
    const focusDims = todayLog.focusDimensions || [];
    return activeGoals
      .filter((g) => {
        const status = getGoalPeriodStatus(g, state.dailyLogs, todayKey);
        return (
          !status.isComplete &&
          !isGoalSnoozedForToday(g, state.dailyLogs, todayKey, state.snoozedGoalsUntil)
        );
      })
      .sort((a, b) => {
        const aFocused = focusDims.includes(a.dimension) ? 0 : 1;
        const bFocused = focusDims.includes(b.dimension) ? 0 : 1;
        return aFocused - bFocused;
      });
  }, [activeGoals, state.dailyLogs, state.snoozedGoalsUntil, todayKey, todayLog.focusDimensions]);

  const completedGoalsToday = completedHabitsList.length;

  // 3-Tier Priority Summary for Today's To-Do & Appointments Card
  // Tier 1: Today's appointments, reminders, or timed tasks coming up within the next 3 hours (max 2)
  // Tier 2: Remaining pending appointments / tasks / To-Do items for today (max 2)
  // Tier 3: Empty state ("วันนี้ไม่มีนัดหมายหรือรายการค้างแล้ว")
  const todayScheduleSummary = useMemo(() => {
    type ScheduleItem = {
      id: string;
      title: string;
      kind: 'event' | 'todo' | 'task';
      timeLabel?: string;
      minutesFromMidnight: number | null;
      priorityRank: number; // lower = higher priority
      minutesUntil: number | null;
    };

    const nowMins = nowDate.getHours() * 60 + nowDate.getMinutes();
    const allItems: ScheduleItem[] = [];
    const seenKeys = new Set<string>();

    const pushUnique = (item: ScheduleItem) => {
      const dedupeKey = `${item.kind}:${item.title.trim().toLowerCase()}:${item.timeLabel || ''}`;
      if (seenKeys.has(dedupeKey)) return;
      seenKeys.add(dedupeKey);
      allItems.push(item);
    };

    // 1. Calendar events today
    (state.calendarEvents || [])
      .filter((ev) => ev.date === todayKey && ev.title?.trim())
      .forEach((ev) => {
        const mins = parseClockTimeToMinutes(ev.startTime);
        pushUnique({
          id: `cal-${ev.id}`,
          title: ev.title.trim(),
          kind: 'event',
          timeLabel: mins !== null ? ev.startTime.slice(0, 5) : undefined,
          minutesFromMidnight: mins,
          priorityRank: 1,
          minutesUntil: mins !== null ? mins - nowMins : null,
        });
      });

    // 2. Family shared calendar events today
    (familyRoom?.sharedCalendarItems || [])
      .filter((ev) => ev.date === todayKey && ev.title?.trim())
      .forEach((ev) => {
        const mins = parseClockTimeToMinutes(ev.time);
        pushUnique({
          id: `famcal-${ev.id}`,
          title: ev.title.trim(),
          kind: 'event',
          timeLabel: mins !== null && ev.time ? ev.time.slice(0, 5) : undefined,
          minutesFromMidnight: mins,
          priorityRank: 1,
          minutesUntil: mins !== null ? mins - nowMins : null,
        });
      });

    // 3. Today's open BuJo tasks, priorities, events & reminders (including recurring routines!)
    state.bujoEntries
      .filter(
        (e) =>
          doesEntryOccurOnDate(e, todayKey) &&
          !isEntryDoneOnDate(e, todayKey) &&
          e.status !== 'canceled' &&
          e.status !== 'migrated' &&
          (e.type === 'event' || e.type === 'priority' || e.type === 'task' || e.reminderEnabled)
      )
      .forEach((e) => {
        const rawTime = e.reminderTime || e.time;
        const mins = parseClockTimeToMinutes(rawTime);
        const kind: ScheduleItem['kind'] =
          e.type === 'event' || e.reminderEnabled ? 'event' : 'task';
        pushUnique({
          id: `bujo-${e.id}`,
          title: e.content.trim(),
          kind,
          timeLabel: mins !== null && rawTime ? rawTime.slice(0, 5) : undefined,
          minutesFromMidnight: mins,
          priorityRank: e.type === 'priority' ? 0 : kind === 'event' ? 1 : 2,
          minutesUntil: mins !== null ? mins - nowMins : null,
        });
      });

    // 4. Open To-Do list items due today or undated
    (state.todoList || [])
      .filter((t) => !t.done && (!t.dueDate || t.dueDate <= todayKey) && t.title?.trim())
      .forEach((t) => {
        pushUnique({
          id: `todo-${t.id}`,
          title: t.title.trim(),
          kind: 'todo',
          timeLabel: undefined,
          minutesFromMidnight: null,
          priorityRank: t.priority === 'high' ? 0 : t.priority === 'medium' ? 2 : 3,
          minutesUntil: null,
        });
      });

    // Tier 1: Upcoming within the next 3 hours (0..180 mins from now)
    const upcoming3h = allItems
      .filter((it) => it.minutesUntil !== null && it.minutesUntil >= 0 && it.minutesUntil <= 180)
      .sort((a, b) => (a.minutesUntil ?? 999) - (b.minutesUntil ?? 999));

    if (upcoming3h.length > 0) {
      return {
        tier: 'upcoming_3h' as const,
        items: upcoming3h.slice(0, 2),
        totalPendingCount: allItems.length,
      };
    }

    // Tier 2: Pending appointments / tasks / To-Do items today (prefer upcoming later today, then high-priority/events/todos)
    const remainingPending = [...allItems].sort((a, b) => {
      const aFuture = a.minutesUntil !== null && a.minutesUntil >= 0 ? 0 : 1;
      const bFuture = b.minutesUntil !== null && b.minutesUntil >= 0 ? 0 : 1;
      if (aFuture !== bFuture) return aFuture - bFuture;
      if (aFuture === 0 && a.minutesUntil !== null && b.minutesUntil !== null) {
        return a.minutesUntil - b.minutesUntil;
      }
      if (a.priorityRank !== b.priorityRank) return a.priorityRank - b.priorityRank;
      return 0;
    });

    if (remainingPending.length > 0) {
      return {
        tier: 'pending_today' as const,
        items: remainingPending.slice(0, 2),
        totalPendingCount: remainingPending.length,
      };
    }

    // Tier 3: Nothing remaining today
    return {
      tier: 'empty' as const,
      items: [] as ScheduleItem[],
      totalPendingCount: 0,
    };
  }, [state.calendarEvents, state.bujoEntries, state.todoList, familyRoom?.sharedCalendarItems, todayKey, nowDate]);

  // Today's Journal entries (matches "3. บันทึกวันนี้" in Planner Timeline in real time)
  const todayJournalEntries = useMemo(
    () =>
      state.bujoEntries.filter(
        (e) =>
          e.date === todayKey &&
          e.type !== 'task' &&
          e.type !== 'priority' &&
          e.type !== 'event' &&
          e.status !== 'canceled'
      ),
    [state.bujoEntries, todayKey]
  );

  // Today's transactions & totals for Home Quick Finance summary
  const todayTransactions = useMemo(
    () => state.transactions.filter((tx) => tx.date === todayKey),
    [state.transactions, todayKey]
  );

  const todayExpenseTotal = useMemo(
    () =>
      todayTransactions
        .filter((tx) => tx.type === 'expense')
        .reduce((sum, tx) => sum + tx.amount, 0),
    [todayTransactions]
  );

  const todayIncomeTotal = useMemo(
    () =>
      todayTransactions
        .filter((tx) => tx.type === 'income')
        .reduce((sum, tx) => sum + tx.amount, 0),
    [todayTransactions]
  );

  const recentTodayTransactions = useMemo(
    () => todayTransactions.slice(0, 2),
    [todayTransactions]
  );

  // Latest mood score (today or most recent logged day)
  const latestMoodScore = useMemo(() => {
    if (todayLog.moodScore) return todayLog.moodScore;
    const recent = Object.values(state.dailyLogs)
      .filter((l) => Boolean(l.moodScore))
      .sort((a, b) => b.date.localeCompare(a.date))[0];
    return recent?.moodScore;
  }, [todayLog.moodScore, state.dailyLogs]);

  // Normalized dashboard widget order (always includes Health Connect below todayFocus)
  const orderedWidgets = useMemo(
    () => normalizeDashboardWidgets(state.dashboardConfig),
    [state.dashboardConfig]
  );

  // Adaptive emotional tone linked to today's mood check-in, sleep hours, Rest Day, and goal momentum
  const adaptiveTone = useMemo(
    () =>
      detectAdaptiveEmotionalTone({
        todayLog,
        completedGoalsToday,
        totalActiveGoals: activeGoals.length,
      }),
    [todayLog, completedGoalsToday, activeGoals.length]
  );

  // Single natural spoken message from Daily Sister (silently adapted to time, mood, sleep, weather, steps & milestones)
  const sisterChat = useMemo(
    () =>
      getSisterConversation({
        period: currentPeriod,
        tone: adaptiveTone.tone,
        isLateNight,
        sleepHours: todayLog.sleepHours,
        subEmotions: todayLog.subEmotions,
        isRestDay: isRestDayToday,
        dateKey: todayKey,
        language: state.language,
        chatOffset: mindfulOffset,
        userContext: {
          userName: state.userName || currentUserName,
          cats: state.cats,
          dailyLogs: state.dailyLogs,
          todayLog,
          healthData: state.healthData,
          weather: todayLog.weatherSnapshot,
          completedGoalsToday,
          totalActiveGoals: activeGoals.length,
          moodScore: latestMoodScore,
          firstActiveDate: state.firstActiveDate,
          isDemoMode,
        },
      }),
    [
      currentPeriod,
      adaptiveTone.tone,
      isLateNight,
      todayLog,
      isRestDayToday,
      todayKey,
      state.language,
      state.userName,
      currentUserName,
      state.cats,
      state.dailyLogs,
      state.healthData,
      state.firstActiveDate,
      isDemoMode,
      completedGoalsToday,
      activeGoals.length,
      latestMoodScore,
      mindfulOffset,
    ]
  );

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
          todayLog,
          healthData: state.healthData,
          weather: todayLog.weatherSnapshot,
          completedGoalsToday,
          totalActiveGoals: activeGoals.length,
          moodScore: latestMoodScore,
          firstActiveDate: state.firstActiveDate,
          isDemoMode,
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
      todayLog,
      state.healthData,
      state.firstActiveDate,
      isDemoMode,
      completedGoalsToday,
      activeGoals.length,
      latestMoodScore,
    ]
  );

  // Handlers
  const handleCompleteFocusTask = (task: BuJoEntry) => {
    onCompleteTask(task.id);
    onAwardTaskXp(10);
    animSeqRef.current += 1;
    const burst = Date.now() * 1000 + (animSeqRef.current % 1000);
    setXpPopId(burst);
    window.setTimeout(() => {
      setXpPopId((prev) => (prev === burst ? null : prev));
    }, 1500);
    onActionToast?.(
      isEn
        ? '+10 Bond Points sent to your cat!'
        : 'เสร็จแล้ว! ส่ง +10 แต้มความผูกพันให้น้องแมวแล้ว',
      task.content
    );
  };

  const handleQuickAddFocusTask = (e: React.FormEvent) => {
    e.preventDefault();
    const content = newTaskTitle.trim();
    if (!content) return;
    onAddBuJoEntry({
      date: todayKey,
      type: 'priority',
      content,
      topic: 'โฟกัสวันนี้',
      folder: 'หน้าหลัก',
      tags: inferAutoTags({ type: 'priority', topic: 'โฟกัสวันนี้', folder: 'หน้าหลัก', content }),
      reminderEnabled: false,
    });
    setNewTaskTitle('');
    setAddingTaskOpen(false);
    onActionToast?.(isEn ? 'Added to Today’s Focus' : 'เพิ่มลงโฟกัสวันนี้แล้ว', content);
  };

  const handleLogHabitAmount = (goal: Goal, rawAmount: number) => {
    const amount = Number.isFinite(rawAmount) && rawAmount !== 0 ? rawAmount : getOneTapHabitStep(goal);
    const prevToday = todayLog.goalProgress[goal.id] || 0;
    const nextToday = Number(Math.max(0, prevToday + amount).toFixed(2));
    const target = Math.max(1, goal.dailyTarget);

    // Negative adjustment (undo / fixing over-entry): subtract directly with ZERO fish/food rewards
    if (amount < 0) {
      if (prevToday <= 0 && goal.currentProgress <= 0) return;
      onLogGoalProgress(goal.id, amount);
      const adjustedText = `${amount.toLocaleString(locale)} ${goal.unit}`;
      const totalText = `${nextToday.toLocaleString(locale)}/${target.toLocaleString(locale)} ${goal.unit}`;
      onActionToast?.(
        isEn
          ? `Adjusted "${goal.actionPlanTitle || goal.title}" (${adjustedText})`
          : `ปรับลดยอด "${goal.actionPlanTitle || goal.title}" (${adjustedText})`,
        isEn ? `Today: ${totalText}` : `วันนี้: ${totalText}`
      );
      return;
    }

    // Positive progress (amount > 0): calculate rewards & feedback
    const prevFood =
      Math.min(100, Math.round((prevToday / target) * 100)) + (prevToday >= target ? 25 : 0);
    const nextFood =
      Math.min(100, Math.round((nextToday / target) * 100)) + (nextToday >= target ? 25 : 0);
    const earnedFood = Math.max(0, nextFood - prevFood);
    const justCompletedTarget = prevToday < target && nextToday >= target;

    const linkedCat = state.cats.find((c) => c.goalId === goal.id);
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
    let catRewardText = '';
    if (unlockedCat) {
      catRewardText = isEn
        ? `Unlocked ${catDisplayName}! +30 welcome cat food`
        : `ปลดล็อกน้อง${catDisplayName}เข้าบ้านแมวแล้ว! (+30 อาหารต้อนรับ)`;
    } else if (earnedFood > 0) {
      catRewardText = justCompletedTarget
        ? isEn
          ? `${catDisplayName} earned +${earnedFood} food (incl. +25 goal bonus!)`
          : `น้อง${catDisplayName}ได้รับอาหาร +${earnedFood} หน่วย (รวมโบนัสครบเป้า +25!)`
        : isEn
        ? `${catDisplayName} earned +${earnedFood} food`
        : `น้อง${catDisplayName}ได้รับอาหาร +${earnedFood} หน่วย`;
    } else {
      catRewardText = isEn
        ? `Daily goal complete! ${catDisplayName} is super proud of you`
        : `ครบเป้าหมายวันนี้แล้ว! น้อง${catDisplayName}ภูมิใจในตัวคุณมาก`;
    }

    const loggedText = `+${amount.toLocaleString(locale)} ${goal.unit}`;
    const totalText = `${nextToday.toLocaleString(locale)}/${target.toLocaleString(locale)} ${goal.unit}`;
    const confirmId = heartSeq;

    if (!unlockedCat) {
      setHabitConfirm({
        id: confirmId,
        goalId: goal.id,
        goalTitle: goal.actionPlanTitle || goal.title,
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
          ? `Saved ${goal.actionPlanTitle || goal.title} (${loggedText})`
          : `บันทึก "${goal.actionPlanTitle || goal.title}" (${loggedText}) แล้ว`,
        catRewardText
      );
    }
  };

  const handleToggleQuickActivity = (actId: string) => {
    const current = todayLog.activities || [];
    const next = current.includes(actId)
      ? current.filter((x) => x !== actId)
      : [...current, actId];
    onUpdateDailyLog(todayKey, { activities: next });
  };

  const handleSmartExpenseSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseSmartExpenseInput(smartExpenseText);
    if (!parsed) {
      setSmartExpenseError(
        isEn ? 'Try e.g. "Coffee 85" or "Lunch 120"' : 'ลองพิมพ์เช่น "กาแฟ 85" หรือ "ข้าวกลางวัน 120"'
      );
      return;
    }
    setSmartExpenseError('');
    const category = inferDefaultExpenseCategory({
      type: 'note',
      folder: 'การเงิน',
      topic: 'ค่าใช้จ่าย',
      content: parsed.note,
    });
    onAddTransaction({
      date: todayKey,
      type: 'expense',
      amount: parsed.amount,
      category,
      note: parsed.note,
    });
    setSmartExpenseText('');
    onActionToast?.(
      isEn ? 'Expense logged' : 'จดรายจ่ายด่วนเรียบร้อย',
      `${parsed.note} · ฿${parsed.amount.toLocaleString(locale)} (${getFinanceCategoryLabel(category, state.language)})`
    );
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

  const allActivities = useMemo(
    () => getAllActivityItems(state.customActivities),
    [state.customActivities]
  );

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
            <span className="text-xs font-semibold text-[#1A2620] dark:text-[#EDF2EE] truncate">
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
                  {isEn ? 'Rest Day · Healing Sanctuary' : 'โหมดวันนี้ขอพักใจ (Rest Day)'}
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
                  <div className="relative w-36 h-32 sm:w-40 sm:h-36 shrink-0 flex flex-col items-center justify-end">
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
                        <CatSvg
                          coat={restCompanionCat.coat}
                          stage={getCatStageInfo(restCompanionCat.xp).stage}
                          progressPercent={
                            !restCompanionCat.isSecret
                              ? getEffectiveCatGoalProgressPercent(
                                  restCompanionCat,
                                  state.goals,
                                  state.cats
                                )
                              : undefined
                          }
                          secretId={restCompanionCat.secretId}
                          fullness={restCompanionCat.fullness}
                          animState="sleeping"
                          size={120}
                          className="relative z-10 drop-shadow-xs"
                        />
                      </>
                    ) : (
                      <SleepingCatOnPillowIllustration className="w-full h-auto drop-shadow-2xs" />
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
                    {mindfulOffset > 0 && (
                      <p className="text-xs sm:text-sm text-[#23593E] dark:text-[#86CEA6] leading-relaxed break-words pt-1 border-t border-[#2F6B4F]/15 dark:border-[#7AC49D]/15">
                        {sisterChat.primary}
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
              {([5, 4, 3, 2, 1] as const).map((score) => {
                const meta = MOOD_META[score];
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
                cats={ownedCurrentCats}
                goals={state.goals}
                isPro={isPro}
                onRequestPro={onRequestPro}
                selectedCatId={focusedMiniCat?.id || ''}
                onSelectCat={(catId) => setSelectedMiniCatId(catId)}
                pettedCatId={miniPettedCatId}
                eatingCatId={miniEatingCatId}
                isRestDay={isRestDayToday}
                placedItems={state.placedCatRoomItems}
                language={state.language}
              />
            </div>

            {!focusedMiniCat && (
              <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] text-center px-1">
                {activeCats.length > 0
                  ? isEn
                    ? 'Log progress on your first goal to unlock your companion cat'
                    : 'บันทึกเป้าหมายแรกเพื่อปลดล็อกน้องแมวเข้าบ้าน'
                  : isEn
                  ? 'Set your first goal to welcome a companion cat'
                  : 'ตั้งเป้าหมายแรกเพื่อรับน้องแมวเข้าบ้าน'}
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
                    : `ลูบหัวน้อง${focusedMiniCat.name} (+ความสุข)`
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
          const todayRec = state.healthData?.recordsByDate?.[todayKey] || null;
          const targetHealthDate = todayKey;
          const stepsVal = Math.max(0, Math.round(todayRec?.steps ?? 0));
          const sleepVal = Math.max(0, todayRec?.sleepHours ?? 0);
          const workoutVal = Math.max(0, Math.round(todayRec?.workoutMinutes ?? 0));
          const hasAnyMetric = stepsVal > 0 || sleepVal > 0 || workoutVal > 0;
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
              <div className="flex items-center justify-between gap-2.5">
                <button
                  type="button"
                  onClick={() => onOpenHistoryInsights?.('activity')}
                  className="flex-1 min-w-0 flex items-center gap-2.5 text-left text-xs text-[#324039] dark:text-[#D1DDD6] hover:text-[#2F6B4F] dark:hover:text-[#7AC49D] transition-colors"
                >
                  <span className="w-8 h-8 rounded-xl bg-[#2F6B4F]/10 text-[#2F6B4F] dark:text-[#7AC49D] flex items-center justify-center shrink-0">
                    <Activity className="w-4 h-4" />
                  </span>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="text-[11px] font-semibold text-[#5E6B63] dark:text-[#98A69D]">
                      {isEn ? 'Health Connect Today' : 'สรุปสุขภาพ Health Connect วันนี้'}
                    </div>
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
                        <strong className="text-[#1A2620] dark:text-white">
                          {sleepVal > 0
                            ? formatSleepHoursReadable(sleepVal, isEn)
                            : isEn
                            ? '0h 0m'
                            : '0 ชม. 0 นาที'}
                        </strong>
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
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#5E6B63] dark:text-[#98A69D] shrink-0" />
                </button>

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

              {hasAnyMetric && onSaveHealthToDiary && (
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pt-2 border-t border-black/6 dark:border-white/8">
                  <span className="text-[11px] sm:text-[10px] leading-snug text-[#536159] dark:text-[#A6B4AB] break-words">
                    {isEn
                      ? 'Stored on-device · Save a summary to sync with your Diary'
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
                        <span>{isEn ? 'Saved · Update Diary' : 'บันทึกแล้ว · อัปเดตไดอารี่'}</span>
                      </>
                    ) : (
                      <>
                        <BookOpen className="w-3.5 h-3.5 sm:w-3 sm:h-3 shrink-0" />
                        <span>{isEn ? 'Save to Diary' : 'บันทึกลงไดอารี่'}</span>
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
            (latestMoodScore !== undefined && latestMoodScore <= 2);

          return renderCardWrapper(
            widget.id,
            idx,
            widget.visible,
            <section className="rounded-3xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-4 sm:p-5 space-y-3.5 shadow-2xs">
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
                          moodScore: latestMoodScore,
                          isCelebrating:
                            adaptiveTone.tone === 'momentum' ||
                            (latestMoodScore !== undefined && latestMoodScore >= 4),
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
                  {isEn ? 'View Journal →' : 'ดูสมุดบันทึก →'}
                </button>
              </div>

              {previewEntries.length === 0 ? (
                <div className="rounded-2xl bg-[#FAF8F4] dark:bg-white/[0.03] border border-dashed border-black/12 dark:border-white/12 px-3.5 py-3 flex flex-wrap items-center justify-between gap-2.5">
                  <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] leading-relaxed flex-1 min-w-[180px]">
                    {isEn
                      ? 'No journal notes yet today — jot a quick thought, meal, or dream.'
                      : 'วันนี้ยังไม่มีบันทึก ลองจดเรื่องราว มื้ออาหาร หรือความฝันสั้นๆ เก็บไว้ได้เลย'}
                  </p>
                  <button
                    type="button"
                    onClick={handleOpenQuickJournalNote}
                    className="min-h-[36px] px-3.5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5 shrink-0" />
                    <span>{isEn ? 'Add Note' : 'จดบันทึก'}</span>
                  </button>
                </div>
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

                      return (
                        <button
                          key={entry.id}
                          type="button"
                          onClick={() => onOpenPlannerTarget({ horizon: 'day', date: todayKey })}
                          className="w-full px-3 py-2.5 flex items-start justify-between gap-2.5 text-left hover:bg-black/[0.025] dark:hover:bg-white/[0.04] transition-colors"
                        >
                          <div className="min-w-0 flex-1 flex items-start gap-2">
                            <span className="text-base leading-snug shrink-0" aria-hidden="true">
                              {theme.emoji}
                            </span>
                            <div className="min-w-0 flex-1 text-xs sm:text-[13px] leading-relaxed text-[#1A2620] dark:text-[#EDF2EE] line-clamp-2 break-words">
                              <span className={`font-semibold ${theme.badgeTextClass}`}>
                                {isEn ? shortCat.en : shortCat.th}:
                              </span>{' '}
                              <span>{cleanedContent}</span>
                            </div>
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
                          : `และอีก ${remainingCount} รายการในสมุดบันทึก`}
                      </button>
                    ) : (
                      <span className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                        {isEn ? 'Synced live with Daily Journal' : 'ซิงก์อัตโนมัติกับหน้าสมุดบันทึก'}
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
            <section className="rounded-3xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-4 sm:p-5 space-y-3 shadow-2xs">
              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-2">
                <button
                  type="button"
                  onClick={defaultCardAction}
                  className="flex items-center gap-2.5 min-w-[215px] flex-1 text-left group cursor-pointer"
                >
                  <span className="w-10 h-10 rounded-2xl bg-emerald-500/12 text-[#2F6B4F] dark:text-[#7AC49D] flex items-center justify-center shrink-0">
                    <CheckSquare className="w-5 h-5" strokeWidth={2.1} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h2 className="text-[19px] sm:text-[21px] font-bold text-[#1A1A1A] dark:text-white leading-snug group-hover:text-[var(--accent)] transition-colors whitespace-nowrap">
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
          const allFamilyGoals = familyRoom?.sharedGoals || [];
          const isFamilyGoalDoneForToday = (g: FamilyRoom['sharedGoals'][number]) => {
            const famStatus = getFamilyGoalPeriodStatus(g, todayKey);
            if (famStatus.isComplete) return true;
            if (locallyDoneFamilyGoalIds.includes(`${g.id}:${famStatus.periodKey}`)) return true;
            return false;
          };

          const completedFamilyGoals = allFamilyGoals.filter((g) =>
            isFamilyGoalDoneForToday(g)
          );
          const pendingFamilyGoals = allFamilyGoals.filter(
            (g) =>
              !isFamilyGoalDoneForToday(g) &&
              !isFamilyGoalSnoozedForToday(g, state.dailyLogs, todayKey, state.snoozedGoalsUntil)
          );
          const totalGoalsCount = activeGoals.length + allFamilyGoals.length;
          const totalCompletedCount = completedHabitsList.length + completedFamilyGoals.length;
          const progressPercent =
            totalGoalsCount > 0
              ? Math.min(100, Math.round((totalCompletedCount / totalGoalsCount) * 100))
              : 0;
          const hasAnyGoals = totalGoalsCount > 0;

          const deckItems: TodayGoalDeckItem[] = [
            ...pendingHabitsList.map((goal): TodayGoalDeckItem => {
              const pStatus = getGoalPeriodStatus(goal, state.dailyLogs, todayKey);
              const stepAmt = getOneTapHabitStep(goal, pStatus.periodTarget);
              const linkedCat = state.cats.find((c) => c.goalId === goal.id);
              const dimMeta = DIMENSION_MAP[goal.dimension];
              const trimmedTitle = goal.title.trim();
              const trimmedAction = (goal.actionPlanTitle || '').trim();
              const isCatLocked = linkedCat
                ? !linkedCat.unlocked
                : (goal.currentProgress || 0) <= 0 && pStatus.periodLogged <= 0;
              const catStage: CatStage =
                !isCatLocked && linkedCat ? getCatStageInfo(linkedCat.xp).stage : 1;
              const catProgressPercent =
                !isCatLocked && linkedCat && !linkedCat.isSecret
                  ? getEffectiveCatGoalProgressPercent(linkedCat, state.goals, state.cats)
                  : undefined;
              return {
                key: `personal:${goal.id}`,
                kind: 'personal',
                id: goal.id,
                title: trimmedTitle || trimmedAction,
                subtitle:
                  trimmedAction && trimmedAction !== trimmedTitle ? trimmedAction : undefined,
                unit: goal.unit,
                logged: pStatus.periodLogged,
                target: pStatus.periodTarget,
                stepAmount: stepAmt,
                isCompleteAfterOneStep: pStatus.periodLogged + stepAmt >= pStatus.periodTarget,
                catCoat: linkedCat?.coat || dimMeta?.defaultCatCoat,
                catStage,
                catProgressPercent,
                catSecretId: linkedCat?.secretId,
                catFullness: linkedCat?.fullness ?? 80,
                catName: linkedCat?.name,
                catLocked: isCatLocked,
                dimensionEmoji: '🎯',
                periodLabel: isEn
                  ? pStatus.periodLabelEn || 'Today'
                  : pStatus.periodLabelTh || 'เป้าหมายวันนี้',
                rawGoal: goal,
              };
            }),
            ...pendingFamilyGoals.map((fg): TodayGoalDeckItem => {
              const famStatus = getFamilyGoalPeriodStatus(fg, todayKey);
              const stepAmt = fg.dailyStepHint && fg.dailyStepHint > 0 ? fg.dailyStepHint : 1;
              const dimMeta = DIMENSION_MAP[fg.dimension];
              const isCatLocked = (fg.currentTotal || 0) <= 0 && famStatus.periodLogged <= 0;
              const coopStats = familyRoom ? getRoomCoopStats(familyRoom) : null;
              const fgCare = coopStats?.sharedCatCare?.[getFamilyGoalCatCareKey(fg.id)];
              const fgStats = computeCoopGoalCatStats(fg, fgCare);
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
                catCoat: fg.catCoat || dimMeta?.defaultCatCoat,
                catStage: isCatLocked ? 1 : fgStats.stage,
                catProgressPercent: isCatLocked ? undefined : fgStats.growthProgress,
                catFullness: 85,
                catName: fg.catName,
                catLocked: isCatLocked,
                dimensionEmoji: '🏠',
                periodLabel: isEn ? 'Family Goal' : 'เป้าหมายครอบครัว',
                rawFamilyGoal: fg,
              };
            }),
          ];

          return renderCardWrapper(
            widget.id,
            idx,
            widget.visible,
            <section className="rounded-3xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-4 sm:p-5 space-y-3.5 shadow-2xs">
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
                      <div className="text-[14px] font-semibold text-[var(--accent)] dark:text-[var(--accent-dark-text)] leading-snug">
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
                      {habitConfirm.goalTitle} ({habitConfirm.loggedText})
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
        // 4. 3-SECOND CHECK-IN: กล่องบันทึกด่วนแบบสลับแท็บ (Mood | Finance)
        // ------------------------------------------------------------------
        if (widget.id === 'quickCheckin') {
          const selectedMood = todayLog.moodScore;
          const selectedActivities = todayLog.activities || [];

          return renderCardWrapper(
            widget.id,
            idx,
            widget.visible,
            <section className="rounded-3xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-4 sm:p-5 space-y-3.5 overflow-hidden">
              {/* Top Row: Segmented Tabs + Today's Expense Total on Finance Tab */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div
                  data-checkin-tab-bar="true"
                  data-no-elderly-wrap="true"
                  className="inline-flex items-center p-1 max-w-full rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/6 dark:border-white/10"
                >
                  <button
                    type="button"
                    data-senior-keep-size="true"
                    onClick={() => setCheckinTab('mood')}
                    className={`min-h-[36px] px-2 sm:px-3.5 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap ${
                      checkinTab === 'mood'
                        ? 'bg-white dark:bg-[#17211C] text-[#1A2620] dark:text-white shadow-sm'
                        : 'text-[#5E6B63] dark:text-[#98A69D]'
                    }`}
                  >
                    {isEn ? 'Mood Now' : 'อารมณ์ตอนนี้'}
                  </button>
                  <button
                    type="button"
                    data-senior-keep-size="true"
                    onClick={() => setCheckinTab('finance')}
                    className={`min-h-[36px] px-2 sm:px-3.5 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap ${
                      checkinTab === 'finance'
                        ? 'bg-white dark:bg-[#17211C] text-[#1A2620] dark:text-white shadow-sm'
                        : 'text-[#5E6B63] dark:text-[#98A69D]'
                    }`}
                  >
                    {isEn ? 'Quick Expense' : 'จดเงินด่วน'}
                  </button>
                </div>

                {checkinTab === 'finance' ? (
                  <button
                    type="button"
                    onClick={() => onOpenPlannerTarget({ horizon: 'finance', date: todayKey })}
                    className="inline-flex items-center gap-1.5 text-xs text-[#5E6B63] dark:text-[#98A69D] hover:text-[#2F6B4F]"
                  >
                    <Wallet className="w-3.5 h-3.5 text-[#8E4A7D] dark:text-[#DFA0CE]" />
                    <span>{isEn ? "Today's Expense:" : 'รายจ่ายวันนี้:'}</span>
                    <strong className="font-mono-num text-sm text-[#8E4A7D] dark:text-[#DFA0CE]">
                      {state.privacy.hideFinancialAmounts
                        ? '฿••••'
                        : todayExpenseTotal > 0
                        ? `-฿${todayExpenseTotal.toLocaleString(locale)}`
                        : '฿0'}
                    </strong>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onOpenPlannerTarget({ horizon: 'mood', date: todayKey })}
                    className={`text-xs transition-colors whitespace-nowrap ${
                      selectedMood
                        ? 'font-semibold text-[#2F6B4F] dark:text-[#7AC49D] hover:underline'
                        : 'font-medium text-[#5E6B63] dark:text-[#98A69D] hover:text-[#2F6B4F]'
                    }`}
                  >
                    {selectedMood
                      ? isEn
                        ? 'Edit / Calendar →'
                        : 'แก้ไข / ดูปฏิทิน →'
                      : isEn
                      ? 'Mood Calendar →'
                      : 'ดูปฏิทินอารมณ์ →'}
                  </button>
                )}
              </div>

              {/* Tab 1: 5-Level Mood Emojis + 2-Step Contextual Sub-Emotions + Activity Tags */}
              {checkinTab === 'mood' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-5 gap-1">
                    {([5, 4, 3, 2, 1] as const).map((score) => {
                      const meta = MOOD_META[score];
                      const active = selectedMood === score;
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
                            onUpdateDailyLog(todayKey, {
                              moodScore: score,
                              subEmotions: preservedSubs,
                            });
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

                  {/* Step 2: Contextual Sub-Emotion Picker (Smooth Expand with Skip / Done) */}
                  {selectedMood && (
                    <SubEmotionPicker
                      moodScore={selectedMood}
                      selected={todayLog.subEmotions || []}
                      isOpen={subEmotionOpen}
                      language={state.language}
                      compact
                      onChange={(nextSubs) =>
                        onUpdateDailyLog(todayKey, { subEmotions: nextSubs })
                      }
                      onSkip={() => setSubEmotionOpen(false)}
                      onDone={() => {
                        setSubEmotionOpen(false);
                        if ((todayLog.subEmotions || []).length > 0) {
                          onActionToast?.(
                            isEn ? 'Detailed mood saved' : 'บันทึกความรู้สึกย่อยแล้ว'
                          );
                        }
                      }}
                    />
                  )}

                  {/* Selected Sub-Emotions Compact Summary Row when picker is closed */}
                  {selectedMood && !subEmotionOpen && (
                    <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/6 dark:border-white/10 text-xs">
                      <div className="min-w-0 truncate text-[#1A2620] dark:text-[#EDF2EE]">
                        <span className="font-semibold">
                          {MOOD_META[selectedMood].emoji}{' '}
                          {isEn
                            ? MOOD_META[selectedMood].shortEn
                            : MOOD_META[selectedMood].shortTh}
                        </span>
                        {(todayLog.subEmotions || []).length > 0 && (
                          <span className="text-[#5E6B63] dark:text-[#98A69D]">
                            {' • '}
                            {(todayLog.subEmotions || [])
                              .map((id) => formatSubEmotionLabel(id, state.language))
                              .join(', ')}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => setSubEmotionOpen(true)}
                        className="text-[11px] font-semibold text-[#2F6B4F] dark:text-[#7AC49D] hover:underline whitespace-nowrap shrink-0"
                      >
                        {(todayLog.subEmotions || []).length > 0
                          ? isEn
                            ? 'Edit feelings'
                            : 'ปรับความรู้สึก'
                          : isEn
                          ? '+ Detail feelings'
                          : '+ เลือกรายละเอียดอารมณ์'}
                      </button>
                    </div>
                  )}

                  {/* Reveal short activity tags once a mood is chosen */}
                  {selectedMood && (
                    <div className="pt-1 space-y-1.5">
                      <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                        {isEn
                          ? 'What were you doing? (1-tap save)'
                          : 'ทำกิจกรรมอะไรอยู่? (แตะเลือกได้เลย บันทึกทันที)'}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {QUICK_MOOD_ACTIVITIES.map((act) => {
                          const realAct = allActivities.find((a) => a.id === act.id);
                          const idToUse = realAct ? realAct.id : act.id;
                          const active = selectedActivities.includes(idToUse);
                          return (
                            <button
                              key={act.id}
                              type="button"
                              onClick={() => handleToggleQuickActivity(idToUse)}
                              className={`min-h-[34px] px-2.5 rounded-xl text-xs font-medium border inline-flex items-center gap-1 transition-colors ${
                                active
                                  ? 'bg-[#2F6B4F] text-white border-[#2F6B4F]'
                                  : 'bg-[#FAF8F4] dark:bg-white/5 border-black/10 dark:border-white/12 text-[#324039] dark:text-[#C5D1CA]'
                              }`}
                            >
                              <span aria-hidden="true">{act.emoji}</span>
                              <span>{isEn ? act.labelEn : act.labelTh}</span>
                            </button>
                          );
                        })}
                      </div>

                      <div className="pt-1.5 flex items-center justify-end">
                        <button
                          type="button"
                          onClick={() => onOpenPlannerTarget({ horizon: 'mood', date: todayKey })}
                          className="min-h-[34px] px-3 rounded-xl bg-[#2F6B4F]/10 hover:bg-[#2F6B4F]/16 text-[#2F6B4F] dark:text-[#7AC49D] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                        >
                          <span>{isEn ? 'Edit / View Calendar →' : 'แก้ไข / ดูปฏิทิน →'}</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Tab 2: Smart 1-Line Expense Input */}
              {checkinTab === 'finance' && (
                <form onSubmit={handleSmartExpenseSubmit} className="space-y-2">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={smartExpenseText}
                      onChange={(e) => {
                        setSmartExpenseText(e.target.value);
                        if (smartExpenseError) setSmartExpenseError('');
                      }}
                      placeholder={
                        isEn
                          ? 'Type e.g. "Coffee 85" or "Lunch 120"...'
                          : 'พิมพ์สั้นๆ เช่น "กาแฟ 85" หรือ "ค่าเดินทาง 45"...'
                      }
                      className="flex-1 min-w-0 min-h-[44px] rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-3.5 text-sm"
                    />
                    <button
                      type="submit"
                      className="min-h-[44px] px-4 rounded-xl bg-[#2F6B4F] text-white text-xs font-semibold hover:bg-[#25573F] inline-flex items-center gap-1.5 shrink-0"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{isEn ? 'Save' : 'บันทึก'}</span>
                    </button>
                  </div>
                  {smartExpenseError ? (
                    <p className="text-xs text-rose-600 dark:text-rose-400">{smartExpenseError}</p>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                      <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                        {isEn
                          ? 'Auto-splits item name, amount, and category in one tap.'
                          : 'ระบบแยกชื่อรายการ จำนวนเงิน และหมวดหมู่ให้อัตโนมัติ'}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateDailyLog(todayKey, { noSpendingDay: true });
                          onActionToast?.(
                            isEn ? 'No-Spending Day logged!' : 'บันทึก "วันนี้ไม่มีรายจ่ายฟุ่มเฟือย" แล้ว!',
                            isEn
                              ? 'Great financial mindfulness today.'
                              : 'เยี่ยมมากเลยค่ะ รักษาวินัยการเงินได้ดีสุดๆ'
                          );
                        }}
                        className={`min-h-[32px] px-2.5 rounded-xl border text-[11px] font-semibold transition-colors inline-flex items-center gap-1 shrink-0 ${
                          todayLog.noSpendingDay
                            ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                            : 'border-[#2F6B4F]/30 bg-[#FAF8F4] dark:bg-white/5 text-[#2F6B4F] dark:text-[#7AC49D] hover:border-[#2F6B4F]'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {todayLog.noSpendingDay
                            ? isEn
                              ? 'No-Spend Day ✓'
                              : 'วันนี้ไม่มีรายจ่ายฟุ่มเฟือย ✓'
                            : isEn
                            ? 'No Impulse Spending Today'
                            : 'วันนี้ไม่มีรายจ่ายฟุ่มเฟือย'}
                        </span>
                      </button>
                    </div>
                  )}
                </form>
              )}

              {/* Live Today's Finance Summary Bar + Latest 1-2 Transactions (Links directly to Finance tab) */}
              <div className="pt-2.5 border-t border-black/6 dark:border-white/8 space-y-2">
                <button
                  type="button"
                  onClick={() => onOpenPlannerTarget({ horizon: 'finance', date: todayKey })}
                  className="w-full flex items-center justify-between gap-2 text-left group"
                >
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs min-w-0">
                    <span className="inline-flex items-center gap-1.5 font-medium text-[#5E6B63] dark:text-[#98A69D]">
                      <Wallet className="w-3.5 h-3.5 text-[#8E4A7D] dark:text-[#DFA0CE] shrink-0" />
                      <span>{isEn ? "Today's Expense:" : 'รายจ่ายวันนี้:'}</span>
                    </span>
                    <strong className="font-mono-num text-xs sm:text-sm text-[#8E4A7D] dark:text-[#DFA0CE] whitespace-nowrap">
                      {state.privacy.hideFinancialAmounts
                        ? '฿••••'
                        : todayExpenseTotal > 0
                        ? `-฿${todayExpenseTotal.toLocaleString(locale)}`
                        : '฿0'}
                    </strong>
                    {todayIncomeTotal > 0 && (
                      <span className="font-mono-num text-[11px] font-semibold text-[#1F5A3F] dark:text-[#86D3AB] whitespace-nowrap">
                        · {isEn ? 'In' : 'รับ'} +฿
                        {state.privacy.hideFinancialAmounts
                          ? '•••'
                          : todayIncomeTotal.toLocaleString(locale)}
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] font-semibold text-[#2F6B4F] dark:text-[#7AC49D] group-hover:underline inline-flex items-center gap-0.5 whitespace-nowrap shrink-0">
                    <span>{isEn ? 'Finance' : 'หน้าการเงิน'}</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </span>
                </button>

                {recentTodayTransactions.length > 0 && (
                  <div className="rounded-2xl bg-[#FAF8F4]/90 dark:bg-white/[0.03] border border-black/6 dark:border-white/8 divide-y divide-black/6 dark:divide-white/8 overflow-hidden">
                    {recentTodayTransactions.map((tx) => {
                      const isIncome = tx.type === 'income';
                      const isSaving = tx.type === 'saving';
                      const amountPrefix = isIncome || isSaving ? '+฿' : '-฿';
                      const amountColor = isIncome
                        ? 'text-[#1F5A3F] dark:text-[#86D3AB]'
                        : isSaving
                        ? 'text-[#8C5E0B] dark:text-[#EDCA72]'
                        : 'text-[#8E4A7D] dark:text-[#DFA0CE]';

                      return (
                        <button
                          key={tx.id}
                          type="button"
                          onClick={() => onOpenPlannerTarget({ horizon: 'finance', date: todayKey })}
                          className="w-full px-3 py-2 flex items-center justify-between gap-2.5 text-left hover:bg-black/[0.025] dark:hover:bg-white/[0.04] transition-colors"
                        >
                          <div className="min-w-0 flex-1 flex items-center gap-1.5 text-xs">
                            <span className="font-medium text-[#1A2620] dark:text-[#EDF2EE] truncate">
                              {tx.note || getFinanceCategoryLabel(tx.category, state.language)}
                            </span>
                            <span className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] truncate shrink-0">
                              · {getFinanceCategoryLabel(tx.category, state.language)}
                            </span>
                          </div>
                          <span
                            className={`text-xs font-mono-num font-bold whitespace-nowrap shrink-0 ${amountColor}`}
                          >
                            {amountPrefix}
                            {state.privacy.hideFinancialAmounts
                              ? '•••'
                              : tx.amount.toLocaleString(locale)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>
          );
        }

        // ------------------------------------------------------------------
        // 5. BOTTOM ZONE: สถานะบ้านแมว จับคู่สมดุลกับการ์ดไพ่ประจำวัน & หิน/สีมงคล
        // ------------------------------------------------------------------
        if (widget.id === 'catteryMini') {
          const leadAlertCat = alertedCats[0];
          const extraAlertCount = Math.max(0, alertedCats.length - 1);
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
                        cats={ownedCurrentCats}
                        goals={state.goals}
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
                      {focusedMiniCat ? (
                        <button
                          type="button"
                          onClick={() => {
                            setModalCatReaction(null);
                            setDashboardCatModal({ kind: 'personal', catId: focusedMiniCat.id });
                          }}
                          className="text-left space-y-0.5 group cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--accent)] rounded-xl"
                        >
                          <div className="text-[16px] font-bold text-[#1A1A1A] dark:text-[#EDF2EE] group-hover:text-[var(--accent)] transition-colors truncate">
                            {isEn ? focusedMiniCat.name : `น้อง${focusedMiniCat.name}`}
                          </div>
                          <div className="text-[14px] font-mono-num tabular-nums text-[#4B5A52] dark:text-[#A4B3AA]">
                            {isEn
                              ? `Full ${Math.round(focusedMiniCat.fullness)}% · Happy ${Math.round(focusedMiniCat.happiness)}%`
                              : `อิ่ม ${Math.round(focusedMiniCat.fullness)}% · ความสุข ${Math.round(focusedMiniCat.happiness)}%`}
                          </div>
                        </button>
                      ) : (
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
                        {isEn ? 'Tarot & Crystal' : 'ไพ่ทาโรต์ & หิน'}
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

      {/* Compact Feature Shortcuts Hub (Always sits cleanly at bottom of Home & opens Direct View at top) */}
      {!customizeMode && !isRestDayToday && (
        <section className="pt-1">
          <div className="flex items-center justify-between px-1 mb-2.5">
            <h3 className="text-[18px] font-bold text-[#1A1A1A] dark:text-white">
              {isEn ? 'Quick Shortcuts' : 'ศูนย์รวมฟีเจอร์'}
            </h3>
            <button
              type="button"
              onClick={() => onNavigateTab('more')}
              className="text-[14px] font-semibold text-[var(--accent)] dark:text-[var(--accent-dark-text)] hover:underline whitespace-nowrap"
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
            {[
              {
                id: 'diary',
                label: isEn ? 'Diary' : 'ไดอารี่',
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
                      titleEn: 'Daily Diary',
                      emoji: '📖',
                      returnTab: 'dashboard',
                    },
                  }),
              },
              {
                id: 'finance',
                label: isEn ? 'Finance' : 'การเงิน',
                icon: <Wallet className="w-6 h-6" strokeWidth={2} />,
                tone: 'bg-amber-500/14 text-amber-800 dark:text-amber-300',
                onClick: () =>
                  onOpenPlannerTarget({
                    horizon: 'finance',
                    date: todayKey,
                    directView: {
                      id: 'finance',
                      titleTh: 'การเงิน & รายงาน',
                      titleEn: 'Finance & Reports',
                      emoji: '💰',
                      returnTab: 'dashboard',
                    },
                  }),
              },
              {
                id: 'mood',
                label: isEn ? 'Mood' : 'อารมณ์',
                icon: <Smile className="w-6 h-6" strokeWidth={2} />,
                tone: 'bg-rose-500/12 text-rose-700 dark:text-rose-300',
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
              },
              {
                id: 'tarot',
                label: isEn ? 'Tarot' : 'ไพ่ทาโรต์',
                icon: <Sparkles className="w-6 h-6" strokeWidth={2} />,
                tone: 'bg-violet-500/12 text-violet-700 dark:text-violet-300',
                onClick: () =>
                  onOpenTarotDirect
                    ? onOpenTarotDirect()
                    : onOpenTimeAssistant(currentPeriod, 'tarot'),
              },
              {
                id: 'stats',
                label: isEn ? 'Insights' : 'สถิติ',
                icon: <BarChart3 className="w-6 h-6" strokeWidth={2} />,
                tone: 'bg-sky-500/12 text-sky-700 dark:text-sky-300',
                onClick: () =>
                  onOpenHistoryInsights
                    ? onOpenHistoryInsights()
                    : onNavigateTab('goals'),
              },
              {
                id: 'more',
                label: isEn ? 'More' : 'เพิ่มเติม',
                icon: <LayoutGrid className="w-6 h-6" strokeWidth={2} />,
                tone: 'bg-black/6 dark:bg-white/10 text-[#1A1A1A] dark:text-white',
                onClick: () => onNavigateTab('more'),
              },
            ].map((item) => (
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
                <span className="text-[14px] sm:text-[15px] font-semibold text-[#1A1A1A] dark:text-[#EDF2EE] whitespace-nowrap leading-tight">
                  {item.label}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* In-place Cat Detail Modal Overlay (keeps exact Dashboard scroll position on close) */}
      {dashboardCatModal && (() => {
        if (dashboardCatModal.kind === 'personal') {
          const cat = state.cats.find((c) => c.id === dashboardCatModal.catId);
          if (!cat) return null;
          const linkedGoal = resolveValidLinkedGoalForCat(cat, state.goals, state.cats);
          const coatMeta = getCatCoatMeta(cat.coat);
          const stageInfo = getCatStageInfo(cat.xp);
          const dimMeta = DIMENSION_MAP[getCanonicalCatDimension(cat)];
          const periodStatus = linkedGoal
            ? getGoalPeriodStatus(linkedGoal, state.dailyLogs, todayKey)
            : null;
          const goalPct = getEffectiveCatGoalProgressPercent(cat, state.goals, state.cats) ?? 0;
          const modalAgeStage = getCatAgeStageFromProgress(goalPct);
          const modalBodyScore = getCatBodyScore(cat);
          const modalBodyCond = getCatBodyCondition(cat);

          const catLevel = cat.isSecret ? cat.bondingLevel || 1 : stageInfo.stage;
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
                className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-3xl bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/15 shadow-2xl p-5 space-y-4"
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
                            : `น้อง${cat.name}`
                          : isEn
                          ? 'Mystery Companion Cat'
                          : 'น้องแมวปริศนา (รอเปิดตัว)'}
                      </h3>
                      {cat.unlocked && (
                        <span className="px-2.5 py-0.5 rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent-dark-text)] text-[14px] font-bold font-mono-num tabular-nums whitespace-nowrap shrink-0">
                          Lv.{catLevel}
                        </span>
                      )}
                    </div>
                    <p className="text-[15px] font-medium text-[#5E6B63] dark:text-[#A4B3AA] leading-snug break-words">
                      {cat.unlocked
                        ? `${isEn ? coatMeta.nameEn : coatMeta.nameTh} · ${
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
                <div className="relative rounded-2xl bg-[#FAF8F4] dark:bg-[#101814] border border-black/6 dark:border-white/8 p-4 flex flex-col items-center justify-center gap-2 overflow-hidden">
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
                    className={`w-36 h-36 flex items-center justify-center transition-transform duration-200 ${
                      isReactingPositive ? 'scale-105 -translate-y-1' : ''
                    }`}
                  >
                    <CatSvg
                      coat={cat.coat}
                      stage={stageInfo.stage}
                      animState={
                        activeReaction?.kind === 'pet'
                          ? 'jumping'
                          : activeReaction?.kind === 'feed'
                          ? 'eating'
                          : 'idle'
                      }
                      locked={!cat.unlocked}
                      bodyScore={modalBodyScore}
                      progressPercent={cat.unlocked && !cat.isSecret ? goalPct : undefined}
                      fullness={cat.fullness}
                      thin={modalBodyCond === 'slim' || cat.fullness < 35}
                      secretId={cat.secretId}
                      variantSeed={cat.id}
                      fillHeight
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
                      <div className="text-[14px] font-medium text-[#5E6B63] dark:text-[#A4B3AA]">
                        {isEn ? modalAgeStage.labelEn : modalAgeStage.labelTh} ({goalPct}%)
                        {modalAgeStage.hasCrown ? ' 👑' : ''}
                      </div>
                    )
                  )}
                </div>

                {/* Fullness (%) & Happiness (%) Status Bars */}
                {cat.unlocked && (
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/6 dark:border-white/10 p-3 space-y-2">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="text-[15px] font-bold text-[#46564E] dark:text-[#B4C3BA]">
                          {isEn ? 'Fullness' : 'ความอิ่ม'}
                        </span>
                        <span className="text-[16px] font-mono-num tabular-nums font-bold text-[#1A1A1A] dark:text-white">
                          {Math.round(cat.fullness)}%
                        </span>
                      </div>
                      <div className="h-3 rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-amber-500 transition-all duration-300"
                          style={{ width: `${Math.min(100, Math.max(0, cat.fullness))}%` }}
                        />
                      </div>
                    </div>
                    <div className="rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/6 dark:border-white/10 p-3 space-y-2">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="text-[15px] font-bold text-[#46564E] dark:text-[#B4C3BA]">
                          {isEn ? 'Happiness' : 'ความสุข'}
                        </span>
                        <span className="text-[16px] font-mono-num tabular-nums font-bold text-[#1A1A1A] dark:text-white">
                          {Math.round(cat.happiness)}%
                        </span>
                      </div>
                      <div className="h-3 rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#2F6B4F] transition-all duration-300"
                          style={{ width: `${Math.min(100, Math.max(0, cat.happiness))}%` }}
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* Linked Goal Section */}
                {linkedGoal && (
                  <div className="rounded-2xl bg-[#F5F8F6] dark:bg-[#122019] border border-[#2F6B4F]/15 p-3.5 space-y-2">
                    <div className="text-[13px] font-semibold text-[#5E6B63] dark:text-[#98A69D]">
                      🎯 {isEn ? 'Linked Goal' : 'เป้าหมายที่ดูแลอยู่'}
                    </div>
                    <div className="text-[17px] font-bold text-[#1A1A1A] dark:text-[#EDF2EE] leading-snug break-words">
                      {linkedGoal.actionPlanTitle || linkedGoal.title}
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[14px] text-[#5E6B63] dark:text-[#A4B3AA]">
                      <span className="font-mono-num tabular-nums">
                        {periodStatus
                          ? isEn
                            ? `${periodStatus.periodLogged.toLocaleString()}/${periodStatus.periodTarget.toLocaleString()} ${linkedGoal.unit}`
                            : `รอบนี้ ${periodStatus.periodLogged.toLocaleString()}/${periodStatus.periodTarget.toLocaleString()} ${linkedGoal.unit}`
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

                {/* Interactive Pet & Feed Buttons + Link to Full Cat House */}
                {cat.unlocked ? (
                  <div className="space-y-2.5 pt-1">
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => {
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
                        className="min-h-[52px] px-3 rounded-2xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-[16px] font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-all active:scale-[0.98] cursor-pointer"
                      >
                        <span aria-hidden="true">🤍</span>
                        <span className="whitespace-nowrap">{isEn ? 'Pet' : 'ลูบหัว'}</span>
                      </button>

                      {onFeedCatQuick && (
                        <button
                          type="button"
                          onClick={() => {
                            const ok = onFeedCatQuick(cat.id);
                            setSelectedMiniCatId(cat.id);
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
                            } else {
                              setModalCatReaction({
                                catId: cat.id,
                                kind: 'info',
                                message:
                                  cat.fullness >= 95
                                    ? isEn
                                      ? 'Already full right now!'
                                      : 'น้องอิ่มแปล้แล้วค่ะ ลูบหัวแทนได้นะ'
                                    : isEn
                                    ? `Need 20 food (have ${cat.foodUnits})`
                                    : `ขนมแมวไม่พอ (มี ${cat.foodUnits}/20)`,
                                tick: Date.now(),
                              });
                            }
                          }}
                          className="min-h-[52px] px-3 rounded-2xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-900 dark:text-amber-200 border border-amber-500/35 text-[16px] font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-all active:scale-[0.98] cursor-pointer"
                        >
                          <span aria-hidden="true">🐟</span>
                          <span className="whitespace-nowrap">
                            {isEn ? 'Feed Snack' : 'ป้อนขนม'}
                          </span>
                        </button>
                      )}
                    </div>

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

        // Family Goal Cat Modal
        const fg = (familyRoom?.sharedGoals || []).find((g) => g.id === dashboardCatModal.goalId);
        if (!fg) return null;
        const coatMeta = getCatCoatMeta(fg.catCoat);
        const isPending = fg.currentTotal <= 0;
        const catDisplayName =
          fg.catName?.trim() || (isEn ? coatMeta.defaultNameEn : coatMeta.defaultNameTh);
        const coopStats = familyRoom ? getRoomCoopStats(familyRoom) : null;
        const fgCare = coopStats?.sharedCatCare?.[getFamilyGoalCatCareKey(fg.id)];
        const fgStats = computeCoopGoalCatStats(fg, fgCare);
        const fgAgeStage = getCatAgeStageFromProgress(fgStats.growthProgress);
        const totalPct = fgStats.progressPct;
        const level = fgStats.level;
        const stage = fgStats.stage;

        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={isPending ? (isEn ? 'Family Goal Cat' : 'น้องแมวครอบครัว') : catDisplayName}
            className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setDashboardCatModal(null)}
          >
            <div
              className="w-full max-w-md max-h-[88vh] overflow-y-auto rounded-3xl bg-white dark:bg-[#17211C] border border-amber-500/30 shadow-2xl p-5 space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h3 className="text-base font-bold text-[#1A2620] dark:text-[#EDF2EE] break-words">
                      {isPending
                        ? isEn
                          ? 'Pending Family Cat (?)'
                          : 'รอเปิดตัวน้องแมวครอบครัว (?)'
                        : catDisplayName}
                    </h3>
                    {!isPending && (
                      <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-800 dark:text-amber-300 text-xs font-semibold font-mono-num">
                        Lv.{level}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] mt-0.5 break-words">
                    🏠 {isEn ? 'Family Co-op Goal' : 'เป้าหมายร่วมครอบครัว'} ·{' '}
                    {isEn ? `By ${fg.createdByName}` : `สร้างโดย ${fg.createdByName}`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDashboardCatModal(null)}
                  aria-label={isEn ? 'Close' : 'ปิด'}
                  className="w-9 h-9 rounded-xl bg-[#F3F0E9] dark:bg-white/10 text-[#1A2620] dark:text-[#EDF2EE] flex items-center justify-center shrink-0 hover:bg-black/10 dark:hover:bg-white/20 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="rounded-2xl bg-[#FDF9F0] dark:bg-[#1F1A12] border border-amber-500/20 p-4 flex flex-col items-center justify-center gap-2">
                <div className="w-28 h-28 flex items-center justify-center">
                  <CatSvg
                    coat={coatMeta.id}
                    stage={stage}
                    progressPercent={isPending ? undefined : fgStats.growthProgress}
                    locked={isPending}
                    variantSeed={fg.id}
                    fillHeight
                  />
                </div>
                <div className="text-xs font-medium text-[#7A5E48] dark:text-[#C8B7A6]">
                  {isPending
                    ? isEn
                      ? 'Log the first family step to reveal this cat!'
                      : 'ช่วยกันบันทึกก้าวแรกของบ้านเพื่อเปิดตัวน้อง!'
                    : `${isEn ? coatMeta.nameEn : coatMeta.nameTh} · ${
                        isEn ? fgAgeStage.labelEn : fgAgeStage.labelTh
                      }${fgAgeStage.hasCrown ? ' 👑' : ''}`}
                </div>
              </div>

              <div className="rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 p-3 space-y-1.5">
                <div className="text-xs font-semibold text-[#1A2620] dark:text-[#EDF2EE] break-words">
                  🎯 {fg.title}
                </div>
                <div className="flex items-center justify-between gap-2 text-xs text-[#5E6B63] dark:text-[#98A69D]">
                  <span className="font-mono-num">
                    {fg.currentTotal.toLocaleString()}/{fg.targetTotal.toLocaleString()} {fg.unit}
                  </span>
                  <span className="font-mono-num font-semibold text-amber-700 dark:text-amber-300">
                    {totalPct}%
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-amber-500 transition-all"
                    style={{ width: `${totalPct}%` }}
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() => setDashboardCatModal(null)}
                className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-[#F3F0E9] dark:bg-white/10 text-xs font-semibold text-[#1A2620] dark:text-[#EDF2EE]"
              >
                {isEn ? 'Close' : 'ปิดหน้าต่าง'}
              </button>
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
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setConfirmExitRestDayOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="exit-rest-day-title"
            className="w-full max-w-sm rounded-3xl bg-[#FAF8F4] dark:bg-[#17211C] border border-black/10 dark:border-white/12 shadow-xl p-5 space-y-4"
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
    </div>
  );
};
