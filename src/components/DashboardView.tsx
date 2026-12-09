import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowDown,
  ArrowUp,
  BookOpen,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock3,
  Eye,
  EyeOff,
  Fish,
  Heart,
  Leaf,
  Lock,
  Mic,
  PenLine,
  Plus,
  RefreshCw,
  Send,
  Smile,
  Sparkles,
  Wallet,
  X,
} from 'lucide-react';
import {
  DIMENSION_MAP,
  MOOD_META,
  SUB_EMOTION_GROUPS,
  formatLocalDateKey,
  formatSubEmotionLabel,
  getAllActivityItems,
  getCatCoatMeta,
  getCatStageInfo,
  inferAutoTags,
  inferDefaultExpenseCategory,
  normalizeDashboardWidgets,
  normalizeTimePeriodSchedule,
  sortGoalsByPriorityAndDimension,
} from '../data/dimensions';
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
  detectAdaptiveEmotionalTone,
  getSisterConversation,
} from '../utils/sisterPsychology';
import { UnifiedSwipeCard } from './UnifiedSwipeCard';
import { UnifiedGoalCard } from './UnifiedGoalCard';
import {
  HEALTH_DIARY_NOTE_TAG,
  formatSleepHoursReadable,
  getLatestHealthRecordForDate,
} from '../services/weatherAndHealth';
import type { NativeHealthConnectSyncResult } from '../services/healthConnectService';
import type { InsightsTopicId } from './HistoryInsightsModal';

export type DashboardPeriod = 'day' | 'week' | 'month' | 'year';

export interface PlannerLaunchTarget {
  horizon?: 'day' | 'week' | 'month' | 'year' | 'notes' | 'finance' | 'mood' | 'period';
  date?: string;
  searchQuery?: string;
  folder?: string;
  diaryMode?: boolean;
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
  onNavigateTab: (tab: 'dashboard' | 'goals' | 'planner' | 'garden') => void;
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
}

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
  // Support "กาแฟ 85", "กาแฟ 85.50 บาท", or "85 กาแฟ"
  const trailingMatch = trimmed.match(/^(.+?)\s+(\d+(?:[.,]\d+)?)\s*(?:บาท|บ\.|thb|฿)?$/i);
  if (trailingMatch) {
    const amount = Number(trailingMatch[2].replace(',', '.'));
    if (amount > 0) return { note: trailingMatch[1].trim(), amount };
  }
  const leadingMatch = trimmed.match(/^(?:฿)?(\d+(?:[.,]\d+)?)\s*(?:บาท|บ\.|thb)?\s+(.+)$/i);
  if (leadingMatch) {
    const amount = Number(leadingMatch[1].replace(',', '.'));
    if (amount > 0) return { note: leadingMatch[2].trim(), amount };
  }
  const onlyNumber = Number(trimmed.replace(/[^\d.]/g, ''));
  if (!Number.isNaN(onlyNumber) && onlyNumber > 0) {
    const noteText = trimmed.replace(/[\d.,฿]+/g, '').trim() || 'ค่าใช้จ่ายทั่วไป';
    return { note: noteText, amount: onlyNumber };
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
  onSyncNativeHealthConnect,
  nativeHealthSyncBusy = false,
  onSaveHealthToDiary,
  isPro = false,
  onRequestPro,
}) => {
  const isEn = state.language === 'en';
  const isSeniorMode = state.fontSize === 'elderly';
  const locale = isEn ? 'en-US' : 'th-TH';
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [mindfulOffset, setMindfulOffset] = useState(0);
  const [sisterBubbleSnoozedKey, setSisterBubbleSnoozedKey] = useState<string | null>(null);
  const [heroHeartBurst, setHeroHeartBurst] = useState<{ catId: string; tick: number } | null>(null);
  const [risingHearts, setRisingHearts] = useState<{ id: number; goalId: string }[]>([]);
  const [sisterCardDismissedKey, setSisterCardDismissedKey] = useState<string | null>(null);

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
  const [showCompletedFamilyGoals, setShowCompletedFamilyGoals] = useState(false);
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
  const miniCatTimerRef = useRef<number | null>(null);
  const [dashboardCatModal, setDashboardCatModal] = useState<
    | { kind: 'personal'; catId: string }
    | { kind: 'family'; goalId: string }
    | null
  >(null);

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
    () => activeCats.filter((c) => c.unlocked && !c.isRunaway),
    [activeCats]
  );

  const primaryCat = useMemo(
    () => ownedCurrentCats[0] || activeCats.find((c) => c.unlocked) || activeCats[0],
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

  // Top 3 open tasks for today (priority first, then tasks)
  const openTasksToday = useMemo(() => {
    return state.bujoEntries
      .filter(
        (e) =>
          e.date === todayKey &&
          (e.type === 'task' || e.type === 'priority') &&
          e.status === 'open'
      )
      .sort((a, b) => {
        if (a.type === 'priority' && b.type !== 'priority') return -1;
        if (b.type === 'priority' && a.type !== 'priority') return 1;
        return 0;
      });
  }, [state.bujoEntries, todayKey]);

  const top3Tasks = openTasksToday.slice(0, 3);

  // Today's total expense for 3-Second Finance tab
  const todayExpenseTotal = useMemo(
    () =>
      state.transactions
        .filter((tx) => tx.date === todayKey && tx.type === 'expense')
        .reduce((sum, tx) => sum + tx.amount, 0),
    [state.transactions, todayKey]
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

  // Single natural spoken message from Daily Sister (silently adapted to time, mood, sleep & Rest Day)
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
      }),
    [
      currentPeriod,
      adaptiveTone.tone,
      isLateNight,
      todayLog.sleepHours,
      todayLog.subEmotions,
      isRestDayToday,
      todayKey,
      state.language,
      mindfulOffset,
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
      isEn ? '+10 XP sent to your cat!' : 'เสร็จแล้ว! ส่ง +10 XP ให้น้องแมวแล้ว',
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
    const amount = Number.isFinite(rawAmount) && rawAmount > 0 ? rawAmount : getOneTapHabitStep(goal);
    const prevToday = todayLog.goalProgress[goal.id] || 0;
    const nextToday = prevToday + amount;
    const target = Math.max(1, goal.dailyTarget);

    // Match exact cat food reward calculation from useJournalStore / GoalsView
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
      `${parsed.note} · ฿${parsed.amount.toLocaleString(locale)} (${category})`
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

      {/* Minimalist Rest Day / Low-Energy Mode Dashboard */}
      {isRestDayToday && !customizeMode && (
        <div className="space-y-4">
          {/* 1. Warm Comforting Sister Rest Card (Large-Font safe vertical stack header) */}
          <section className="rounded-3xl bg-gradient-to-br from-[#F2F8F4] via-[#FAF8F4] to-[#EDF5EF] dark:from-[#16241C] dark:via-[#15201A] dark:to-[#121D17] border border-[var(--accent-border)] p-5 sm:p-6 space-y-4 shadow-sm">
            <div className="flex flex-col gap-3">
              <div className="flex items-start gap-3 min-w-0">
                {!avatarFailed ? (
                  <img
                    src={getSisterAvatarUrl({ pose: 'comfort' })}
                    alt={isEn ? 'Daily Sister' : 'พี่สาวประจำวัน'}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarFailed(true)}
                    className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl object-cover border-2 border-white dark:border-[#17211C] shadow-sm shrink-0"
                  />
                ) : (
                  <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent-dark-text)] flex items-center justify-center font-semibold text-lg shrink-0">
                    🌿
                  </div>
                )}
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent)] dark:text-[var(--accent-dark-text)]">
                    <Leaf className="w-3.5 h-3.5 shrink-0" />
                    <span className="break-words">
                      {isEn
                        ? 'Rest Day · Low-Energy Mode'
                        : 'โหมดวันนี้ขอพักใจ (Rest Day)'}
                    </span>
                  </div>
                  <h2 className="text-base sm:text-lg font-bold text-[#1A2620] dark:text-white leading-snug break-words">
                    {isEn
                      ? 'Take a slow breath — you have done enough'
                      : 'วันนี้พักให้เต็มที่นะ ไม่ต้องฝืนทำอะไรเลย'}
                  </h2>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmExitRestDayOpen(true)}
                  className="w-full sm:w-auto min-h-[38px] px-3.5 rounded-xl border border-[var(--accent-border)] bg-white/90 dark:bg-[#17211C] text-[var(--accent)] dark:text-[var(--accent-dark-text)] text-xs font-semibold hover:bg-[var(--accent)] hover:text-white transition-colors whitespace-nowrap"
                >
                  {isEn ? 'Return to Normal Mode' : 'กลับมาโหมดปกติ'}
                </button>
              </div>
            </div>

            <div className="rounded-2xl bg-white/85 dark:bg-[#101714]/70 border border-[var(--accent-border)] px-4 py-3.5 space-y-2">
              <p className="text-sm sm:text-base font-medium text-[#1A2620] dark:text-[#EDF2EE] leading-relaxed break-words">
                {sisterChat.primary}
              </p>
              {sisterChat.secondary && (
                <p className="text-xs sm:text-sm text-[#324039] dark:text-[#D1DDD6] leading-relaxed break-words">
                  {sisterChat.secondary}
                </p>
              )}
              <div className="flex justify-end pt-0.5">
                <button
                  type="button"
                  onClick={() => setMindfulOffset((prev) => prev + 1)}
                  className="min-h-[34px] px-3 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent-dark-text)] text-xs font-medium transition-colors whitespace-nowrap shrink-0"
                >
                  {isEn ? '✨ Chat a bit more' : '✨ คุยต่ออีกนิด'}
                </button>
              </div>
            </div>

            {/* 3 Calm Quick Actions for Rest Day */}
            <div className="space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    restMoodSectionRef.current?.scrollIntoView({
                      behavior: 'smooth',
                      block: 'center',
                    });
                  }}
                  className="min-h-[44px] px-3.5 rounded-2xl bg-white dark:bg-[#17211C] border border-[var(--accent-border)] text-xs sm:text-[13px] font-semibold text-[#1A2620] dark:text-[#EDF2EE] hover:border-[var(--accent)] transition-colors inline-flex items-center justify-center gap-2 shadow-2xs"
                >
                  <Smile className="w-4 h-4 text-[var(--accent)] dark:text-[var(--accent-dark-text)] shrink-0" />
                  <span>{isEn ? 'Mood Check-in' : 'เช็กอินความรู้สึก'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowRestNoteComposer((prev) => !prev)}
                  className={`min-h-[44px] px-3.5 rounded-2xl border text-xs sm:text-[13px] font-semibold transition-colors inline-flex items-center justify-center gap-2 shadow-2xs ${
                    showRestNoteComposer
                      ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
                      : 'bg-white dark:bg-[#17211C] border-[var(--accent-border)] text-[#1A2620] dark:text-[#EDF2EE] hover:border-[var(--accent)]'
                  }`}
                >
                  <PenLine className="w-4 h-4 shrink-0" />
                  <span>{isEn ? '+ Note' : '+ โน้ต'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigateTab('garden')}
                  className="min-h-[44px] px-3.5 rounded-2xl bg-white dark:bg-[#17211C] border border-[var(--accent-border)] text-xs sm:text-[13px] font-semibold text-[#1A2620] dark:text-[#EDF2EE] hover:border-[var(--accent)] transition-colors inline-flex items-center justify-center gap-2 shadow-2xs"
                >
                  <Heart className="w-4 h-4 text-[#C44D6D] shrink-0" />
                  <span>{isEn ? 'Pet Your Cats' : 'ไปลูบหัวน้องแมว'}</span>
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
                      className="min-h-[36px] px-3 rounded-xl text-xs font-medium text-[#5E6B63] dark:text-[#98A69D] hover:bg-black/5 dark:hover:bg-white/5"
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
                      className="min-h-[36px] px-4 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-45 text-white text-xs font-semibold transition-colors"
                    >
                      {isEn ? 'Save Note' : 'บันทึกโน้ต'}
                    </button>
                  </div>
                </div>
              )}

              {/* Collapsible Extra Tools (Tarot, Lucky Colors, Talk to Sister) */}
              <div className="pt-0.5 space-y-2">
                <button
                  type="button"
                  onClick={() => setShowExtraRestTools((prev) => !prev)}
                  className="min-h-[32px] px-2.5 rounded-xl text-[11px] font-medium text-[#5E6B63] dark:text-[#98A69D] hover:text-[var(--accent)] dark:hover:text-[var(--accent-dark-text)] inline-flex items-center gap-1 transition-colors"
                >
                  {showExtraRestTools ? (
                    <ChevronUp className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>
                    {showExtraRestTools
                      ? isEn
                        ? 'Hide other tools'
                        : 'ซ่อนเครื่องมืออื่น'
                      : isEn
                      ? 'More tools'
                      : 'ดูเครื่องมืออื่น'}
                  </span>
                </button>

                {showExtraRestTools && (
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={() => onOpenTimeAssistant(currentPeriod, 'tarot')}
                      className="min-h-[36px] px-3 rounded-xl bg-white/85 dark:bg-[#17211C] border border-black/10 dark:border-white/15 text-xs font-medium text-[#1A2620] dark:text-[#EDF2EE] hover:border-[var(--accent)] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <span aria-hidden="true">🔮</span>
                      <span>{isEn ? 'Tarot' : 'ไพ่ทาโรต์'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenTimeAssistant(currentPeriod, 'colors')}
                      className="min-h-[36px] px-3 rounded-xl bg-white/85 dark:bg-[#17211C] border border-black/10 dark:border-white/15 text-xs font-medium text-[#1A2620] dark:text-[#EDF2EE] hover:border-[var(--accent)] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <span aria-hidden="true">🎨</span>
                      <span>{isEn ? 'Lucky Colors' : 'สีมงคล'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenTimeAssistant()}
                      className="min-h-[36px] px-3 rounded-xl bg-white/85 dark:bg-[#17211C] border border-black/10 dark:border-white/15 text-xs font-medium text-[var(--accent)] dark:text-[var(--accent-dark-text)] hover:border-[var(--accent)] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Sparkles className="w-3.5 h-3.5 shrink-0" />
                      <span>{isEn ? 'Open Daily Sister' : 'หน้าพี่สาวประจำวัน'}</span>
                    </button>
                  </div>
                )}
              </div>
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
              <span className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                {isEn ? 'No pressure — tap how you feel' : 'แตะบอกความรู้สึกตอนนี้ได้เลย'}
              </span>
            </div>
            <div className="grid grid-cols-5 gap-1.5">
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
                    className={`min-h-[60px] rounded-2xl border-2 flex flex-col items-center justify-center gap-1 transition-all ${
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
                    <span className="text-[10px] font-medium truncate max-w-full px-1">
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
          <section className="rounded-3xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-4 sm:p-5 space-y-3.5">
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

            <div className="relative">
              {miniCatReaction && (
                <div className="pointer-events-none absolute top-3 right-3 z-20 px-3 py-1.5 rounded-xl bg-white/95 dark:bg-[#17211C]/95 border border-[#C4557A]/35 text-xs font-medium text-[#A83E62] dark:text-[#F29CB9] shadow-sm">
                  {miniCatReaction}
                </div>
              )}
              <CatLivingRoom
                embedded
                cats={ownedCurrentCats}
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
        </div>
      )}

      {(!isRestDayToday || customizeMode) &&
        orderedWidgets.map((widget, idx) => {
        // ------------------------------------------------------------------
        // HEALTH CONNECT SUMMARY CARD (Sortable & Toggleable in Dashboard Layout)
        // ------------------------------------------------------------------
        if (widget.id === 'healthConnect') {
          const todayRec = state.healthData?.recordsByDate?.[todayKey] || getLatestHealthRecordForDate(state.healthData, todayKey).record;
          const isTodayHealthRec = Boolean(state.healthData?.recordsByDate?.[todayKey]);
          const targetHealthDate = isTodayHealthRec ? todayKey : todayRec?.date || todayKey;
          const stepsVal = (isTodayHealthRec ? todayRec?.steps : undefined) ?? todayLog?.googleFitSteps ?? todayRec?.steps ?? 0;
          const sleepVal = (isTodayHealthRec ? todayRec?.sleepHours : undefined) ?? todayLog?.sleepHours ?? todayRec?.sleepHours ?? 0;
          const workoutVal = (isTodayHealthRec ? todayRec?.workoutMinutes : undefined) ?? todayLog?.workoutMinutes ?? todayRec?.workoutMinutes ?? 0;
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
                    <div className="min-w-0 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 font-mono-num tabular-nums text-xs">
                      <span className="whitespace-nowrap">
                        👟{' '}
                        <strong className="text-[#1A2620] dark:text-white">
                          {stepsVal > 0 ? stepsVal.toLocaleString(locale) : '—'}
                        </strong>
                        {stepsVal > 0 ? (isEn ? ' steps' : ' ก้าว') : ''}
                      </span>
                      <span className="text-black/25 dark:text-white/25" aria-hidden="true">·</span>
                      <span className="whitespace-nowrap">
                        😴{' '}
                        <strong className="text-[#1A2620] dark:text-white">
                          {sleepVal > 0 ? formatSleepHoursReadable(sleepVal, isEn) : '—'}
                        </strong>
                      </span>
                      <span className="text-black/25 dark:text-white/25" aria-hidden="true">·</span>
                      <span className="whitespace-nowrap">
                        🏃{' '}
                        <strong className="text-[#1A2620] dark:text-white">
                          {workoutVal > 0 ? `${workoutVal}${isEn ? 'm' : ' น.'}` : '—'}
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
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-black/6 dark:border-white/8">
                  <span className="text-[10px] text-[#536159] dark:text-[#A6B4AB]">
                    {isEn
                      ? 'Stored on-device · Save a summary to sync with your Diary'
                      : 'เก็บเฉพาะในเครื่อง · กดสรุปลงไดอารี่เพื่อเก็บเป็นความทรงจำ'}
                  </span>
                  <button
                    type="button"
                    onClick={() => onSaveHealthToDiary(targetHealthDate)}
                    className={`min-h-[30px] px-2.5 rounded-xl text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap transition-colors ${
                      alreadySavedDiary
                        ? 'bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D] border border-[#2F6B4F]/25 hover:bg-[#2F6B4F]/20'
                        : 'bg-[#2F6B4F] hover:bg-[#24543D] text-white'
                    }`}
                  >
                    {alreadySavedDiary ? (
                      <>
                        <Check className="w-3 h-3 shrink-0" />
                        <span>{isEn ? 'Saved · Update Diary' : 'บันทึกแล้ว · อัปเดตไดอารี่'}</span>
                      </>
                    ) : (
                      <>
                        <BookOpen className="w-3 h-3 shrink-0" />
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
        // 1. COMPACT OLDER SISTER SPEECH BUBBLE: พี่สาวแวะมาสะกิด (2 ปุ่มเล็กเท่านั้น)
        // ------------------------------------------------------------------
        if (widget.id === 'heroAssistant') {
          const periodSessionKey = `${todayKey}_${currentPeriod}`;
          if (sisterCardDismissedKey === periodSessionKey && !customizeMode) {
            return null;
          }
          const isBubbleResting = sisterBubbleSnoozedKey === periodSessionKey && !customizeMode;
          const isComfortMood =
            adaptiveTone.tone === 'compassion' ||
            (latestMoodScore !== undefined && latestMoodScore <= 2);
          const moodExpressionBadge = isComfortMood ? '🤍' : '✨';

          if (isBubbleResting) {
            return renderCardWrapper(
              widget.id,
              idx,
              widget.visible,
              <div className="relative rounded-2xl bg-[#FFFDF9] dark:bg-[#1E1A17] border border-black/10 dark:border-white/12 px-3.5 py-2.5 space-y-2">
                <button
                  type="button"
                  onClick={() => setSisterCardDismissedKey(periodSessionKey)}
                  aria-label={isEn ? 'Hide Sister card' : 'ปิดการ์ดพี่สาว'}
                  className="absolute top-2 right-2 min-h-[28px] min-w-[28px] rounded-lg flex items-center justify-center text-[#5E6B63] dark:text-[#98A69D] hover:text-[#1A2620] dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onOpenTimeAssistant()}
                  className="flex items-center gap-2.5 min-w-0 text-left w-full pr-7"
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
                      className="w-8 h-8 rounded-full object-cover border border-black/10 dark:border-white/15 shrink-0"
                    />
                  ) : (
                    <span className="w-8 h-8 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent-dark-text)] text-xs font-bold flex items-center justify-center shrink-0">
                      SS
                    </span>
                  )}
                  <span className="text-xs font-medium text-[#324039] dark:text-[#D1DDD6] break-words">
                    {isEn
                      ? 'Daily Sister is ready · Tap to open'
                      : 'พี่สาวประจำวันพร้อมคุยเสมอ · แตะเปิดผู้ช่วย'}
                  </span>
                </button>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => onOpenTimeAssistant(currentPeriod, 'tarot')}
                    className="min-h-[34px] px-2.5 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent-dark-text)] text-xs font-semibold inline-flex items-center justify-center gap-1 whitespace-nowrap min-w-0"
                  >
                    <span aria-hidden="true" className="shrink-0">🔮</span>
                    <span className="truncate">{isEn ? 'Tarot' : 'ไพ่ทาโรต์'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenTimeAssistant(currentPeriod, 'colors')}
                    className="min-h-[34px] px-2.5 rounded-xl bg-[#FAF8F4] dark:bg-white/6 border border-black/10 dark:border-white/12 text-[#324039] dark:text-[#D1DDD6] text-xs font-semibold inline-flex items-center justify-center gap-1 whitespace-nowrap min-w-0"
                  >
                    <span aria-hidden="true" className="shrink-0">🎨</span>
                    <span className="truncate">{isEn ? 'Colors' : 'สีมงคล'}</span>
                  </button>
                </div>
              </div>
            );
          }

          return renderCardWrapper(
            widget.id,
            idx,
            widget.visible,
            <section className="flex items-start gap-2.5 sm:gap-3">
              {/* Sister Avatar with subtle mood expression badge */}
              <button
                type="button"
                onClick={() => !customizeMode && onOpenTimeAssistant()}
                aria-label={isEn ? 'Open Daily Sister' : 'เปิดผู้ช่วยพี่สาวประจำวัน'}
                className="relative shrink-0 mt-0.5 group focus:outline-none"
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
                    className={`w-12 h-12 rounded-full object-cover border-2 shadow-xs transition-transform group-hover:scale-105 ${
                      isComfortMood
                        ? 'border-amber-400/70'
                        : 'border-[var(--accent)]'
                    }`}
                  />
                ) : (
                  <div className="w-12 h-12 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent-dark-text)] flex items-center justify-center font-semibold text-sm border-2 border-white shadow-xs">
                    SS
                  </div>
                )}
                <span
                  aria-hidden="true"
                  className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/15 flex items-center justify-center text-[10px] shadow-2xs"
                >
                  {moodExpressionBadge}
                </span>
              </button>

              {/* Compact Speech Bubble + Dismiss X + 2-Column Tarot & Lucky Colors */}
              <div className="relative flex-1 min-w-0 rounded-2xl rounded-tl-sm bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/12 px-3.5 py-3 shadow-2xs space-y-2.5">
                {!customizeMode && (
                  <button
                    type="button"
                    onClick={() => setSisterCardDismissedKey(periodSessionKey)}
                    aria-label={isEn ? 'Hide Sister card' : 'ปิดการ์ดพี่สาว'}
                    className="absolute top-2 right-2 min-h-[28px] min-w-[28px] rounded-lg flex items-center justify-center text-[#5E6B63] dark:text-[#98A69D] hover:text-[#1A2620] dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}

                <p
                  onClick={() => !customizeMode && onOpenTimeAssistant()}
                  className="pr-7 text-[13px] sm:text-sm font-medium text-[#1A2620] dark:text-[#EDF2EE] leading-snug break-words cursor-pointer"
                >
                  {sisterChat.primary}
                </p>

                {!customizeMode && (
                  <div className="space-y-2">
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => onOpenTimeAssistant(currentPeriod, 'tarot')}
                        className="min-h-[36px] px-2.5 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent-dark-text)] hover:opacity-90 text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1 whitespace-nowrap min-w-0"
                      >
                        <span aria-hidden="true" className="shrink-0">🔮</span>
                        <span className="truncate">{isEn ? 'Tarot' : 'ไพ่ทาโรต์'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenTimeAssistant(currentPeriod, 'colors')}
                        className="min-h-[36px] px-2.5 rounded-xl border border-black/10 dark:border-white/15 bg-[#FAF8F4] dark:bg-white/5 text-[#324039] dark:text-[#D1DDD6] hover:border-[var(--accent)] text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1 whitespace-nowrap min-w-0"
                      >
                        <span aria-hidden="true" className="shrink-0">🎨</span>
                        <span className="truncate">{isEn ? 'Colors' : 'สีมงคล'}</span>
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onOpenTimeAssistant()}
                        className="min-h-[34px] px-3.5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 active:scale-[0.98]"
                      >
                        {isEn ? 'Do it ✓' : 'ทำเลย ✓'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setSisterBubbleSnoozedKey(periodSessionKey)}
                        className="min-h-[34px] px-2.5 rounded-xl text-[#5E6B63] dark:text-[#98A69D] hover:bg-black/5 dark:hover:bg-white/8 text-xs font-medium transition-colors whitespace-nowrap shrink-0"
                      >
                        {isEn ? 'Rest first' : 'พักก่อน'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </section>
          );
        }

        // ------------------------------------------------------------------
        // 2. TODAY'S FOCUS: โฟกัส 3 งานสำคัญวันนี้ (+10 XP animation & defer)
        // ------------------------------------------------------------------
        if (widget.id === 'todayFocus') {
          return renderCardWrapper(
            widget.id,
            idx,
            widget.visible,
            <section className="relative rounded-3xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-4 sm:p-5 space-y-3">
              {/* Floating +10 XP Cat Reward Micro-Animation */}
              {xpPopId && (
                <div
                  key={xpPopId}
                  className="pointer-events-none absolute top-3 right-4 z-10 px-3 py-1 rounded-xl bg-[#2F6B4F] text-white text-xs font-semibold shadow-md animate-bounce"
                >
                  +10 XP 🐾 {primaryCat ? `→ ${primaryCat.name}` : ''}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex-1 min-w-[140px]">
                  <h2 className="text-sm sm:text-base font-semibold break-words">
                    {isEn ? "Today's Top 3 Focus" : 'โฟกัส 3 งานสำคัญวันนี้'}
                  </h2>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setAddingTaskOpen((v) => !v)}
                    className="min-h-[34px] px-2.5 rounded-xl bg-[#2F6B4F]/10 text-[#2F6B4F] dark:text-[#7AC49D] text-xs font-semibold inline-flex items-center gap-1 hover:bg-[#2F6B4F]/18 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5 shrink-0" />
                    <span>{isEn ? 'Add' : 'เพิ่มงาน'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenPlannerTarget({ horizon: 'day', date: todayKey })}
                    className="min-h-[34px] px-2 text-xs font-medium text-[#5E6B63] dark:text-[#98A69D] hover:text-[#2F6B4F] whitespace-nowrap"
                  >
                    {isEn ? 'See all →' : 'ดูทั้งหมด →'}
                  </button>
                </div>
              </div>

              {addingTaskOpen && (
                <form onSubmit={handleQuickAddFocusTask} className="flex items-center gap-2">
                  <input
                    type="text"
                    autoFocus
                    value={newTaskTitle}
                    onChange={(e) => setNewTaskTitle(e.target.value)}
                    placeholder={
                      isEn ? 'Type a focus task for today...' : 'พิมพ์งานสำคัญที่อยากทำให้เสร็จวันนี้...'
                    }
                    className="flex-1 min-w-0 min-h-[42px] rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-3 text-sm"
                  />
                  <button
                    type="submit"
                    className="min-h-[42px] px-3.5 rounded-xl bg-[#2F6B4F] text-white text-xs font-semibold shrink-0"
                  >
                    {isEn ? 'Save' : 'เพิ่ม'}
                  </button>
                </form>
              )}

              {top3Tasks.length === 0 && (!familyRoom || familyRoom.sharedGoals.length === 0) ? (
                <div className="py-3 text-center text-xs sm:text-sm text-[#5E6B63] dark:text-[#98A69D]">
                  {isEn
                    ? 'All caught up! Add up to 3 priority tasks or enjoy your calm day.'
                    : 'ยอดเยี่ยมมาก! เคลียร์งานสำคัญวันนี้ครบแล้ว แตะ "+ เพิ่มงาน" หากมีรายการเพิ่มเติม'}
                </div>
              ) : top3Tasks.length > 0 ? (
                <div className="space-y-1.5">
                  <div className="space-y-1.5">
                    {top3Tasks.map((task) => {
                      const isPriority = task.type === 'priority';
                      const isRescheduling = rescheduleTaskId === task.id;
                      return (
                        <div key={task.id} className="space-y-2">
                          <UnifiedSwipeCard
                            disabled={customizeMode}
                            roundedClass="rounded-xl"
                            language={state.language}
                            animateExit
                            snoozeLabel={isEn ? 'Tomorrow ➡️' : 'เลื่อนไปพรุ่งนี้ ➡️'}
                            completeLabel={isEn ? '⬅️ Done (+10 XP)' : '⬅️ ทำเสร็จแล้ว (+10 XP)'}
                            onSnoozeTomorrow={() => {
                              onRescheduleTask(task.id, tomorrowKey);
                              setRescheduleTaskId(null);
                              onActionToast?.(
                                isEn ? 'Moved to tomorrow' : 'เลื่อนไปวันพรุ่งนี้แล้ว',
                                task.content
                              );
                            }}
                            onComplete={() => handleCompleteFocusTask(task)}
                          >
                            <div className="flex items-center gap-2.5 py-1 px-1 bg-white dark:bg-[#17211C]">
                              <button
                                type="button"
                                onClick={() => handleCompleteFocusTask(task)}
                                aria-label={isEn ? `Complete ${task.content}` : `ติ๊กเสร็จ ${task.content}`}
                                className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center shrink-0 transition-colors ${
                                  isPriority
                                    ? 'border-[#C44D6D] text-[#C44D6D] hover:bg-[#C44D6D] hover:text-white'
                                    : 'border-[#2F6B4F]/60 text-[#2F6B4F] hover:bg-[#2F6B4F] hover:text-white'
                                }`}
                              >
                                <Check className="w-3.5 h-3.5 opacity-40 hover:opacity-100" />
                              </button>
                              <div className="min-w-0 flex-1">
                                <div className="text-sm font-medium leading-snug break-words">
                                  {task.content}
                                </div>
                                {(task.time || task.migratedFromDate) && (
                                  <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] font-mono-num">
                                    {task.time ? `${task.time}` : ''}
                                    {task.migratedFromDate
                                      ? `${task.time ? ' · ' : ''}${isEn ? 'From' : 'ยกยอดจาก'} ${task.migratedFromDate}`
                                      : ''}
                                  </div>
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  if (isRescheduling) {
                                    setRescheduleTaskId(null);
                                  } else {
                                    setRescheduleTaskId(task.id);
                                    setCustomRescheduleDate(tomorrowKey);
                                  }
                                }}
                                title={isEn ? 'Move to another day' : 'เลื่อนไปแสดงวันหลัง'}
                                aria-label={isEn ? 'Reschedule task' : 'เลื่อนวันทำงาน'}
                                className="min-h-[36px] min-w-[36px] rounded-xl text-[#5E6B63] dark:text-[#98A69D] hover:text-[#2F6B4F] hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-center shrink-0"
                              >
                                <CalendarDays className="w-4 h-4" />
                              </button>
                            </div>
                          </UnifiedSwipeCard>

                        {isRescheduling && (
                          <div className="pl-8 flex flex-wrap items-center gap-1.5 text-xs">
                            <button
                              type="button"
                              onClick={() => {
                                onRescheduleTask(task.id, tomorrowKey);
                                setRescheduleTaskId(null);
                                onActionToast?.(
                                  isEn ? 'Moved to tomorrow' : 'เลื่อนไปวันพรุ่งนี้แล้ว',
                                  task.content
                                );
                              }}
                              className="min-h-[32px] px-2.5 rounded-lg bg-[#FAF8F4] dark:bg-white/5 border border-black/10 dark:border-white/12 hover:border-[#2F6B4F]"
                            >
                              {isEn ? 'Tomorrow' : 'พรุ่งนี้'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onRescheduleTask(task.id, nextMondayKey);
                                setRescheduleTaskId(null);
                                onActionToast?.(
                                  isEn ? 'Moved to next Monday' : 'เลื่อนไปวันจันทร์หน้าแล้ว',
                                  task.content
                                );
                              }}
                              className="min-h-[32px] px-2.5 rounded-lg bg-[#2F6B4F]/10 text-[#2F6B4F] dark:text-[#7AC49D] font-medium"
                            >
                              {isEn ? 'Next Mon' : 'วันจันทร์หน้า'}
                            </button>
                            <input
                              type="date"
                              value={customRescheduleDate}
                              min={tomorrowKey}
                              onChange={(e) => setCustomRescheduleDate(e.target.value)}
                              className="h-[32px] px-2 rounded-lg border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] font-mono-num text-[11px]"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                if (!customRescheduleDate) return;
                                onRescheduleTask(task.id, customRescheduleDate);
                                setRescheduleTaskId(null);
                                onActionToast?.(
                                  isEn ? `Moved to ${customRescheduleDate}` : `เลื่อนไปวันที่ ${customRescheduleDate} แล้ว`,
                                  task.content
                                );
                              }}
                              className="min-h-[32px] px-2.5 rounded-lg bg-[#1A2620] text-white dark:bg-[#EDF2EE] dark:text-[#101714] font-medium"
                            >
                              {isEn ? 'Move' : 'ย้าย'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setRescheduleTaskId(null)}
                              aria-label={isEn ? 'Cancel' : 'ปิด'}
                              className="p-1 text-[#5E6B63]"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              {openTasksToday.length > 3 && (
                <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] pt-1">
                  {isEn
                    ? `+ ${openTasksToday.length - 3} more tasks in Journal`
                    : `และอีก ${openTasksToday.length - 3} รายการในสมุดบันทึก`}
                </div>
              )}

              {/* Integrated Family Co-op Focus Goals (visually distinct warm amber cards with standard swipe gestures) */}
              {familyRoom && familyRoom.sharedGoals.length > 0 && (() => {
                const isFamilyGoalDoneForToday = (g: FamilyRoom['sharedGoals'][number]) => {
                  const famStatus = getFamilyGoalPeriodStatus(g, todayKey);
                  if (famStatus.isComplete) return true;
                  if (locallyDoneFamilyGoalIds.includes(`${g.id}:${famStatus.periodKey}`)) return true;
                  return false;
                };

                const snoozedFamilyGoals = familyRoom.sharedGoals.filter(
                  (g) =>
                    !isFamilyGoalDoneForToday(g) &&
                    isFamilyGoalSnoozedForToday(
                      g,
                      state.dailyLogs,
                      todayKey,
                      state.snoozedGoalsUntil
                    )
                );
                const completedFamilyGoals = familyRoom.sharedGoals.filter((g) =>
                  isFamilyGoalDoneForToday(g)
                );
                const pendingFamilyGoals = familyRoom.sharedGoals.filter(
                  (g) =>
                    !isFamilyGoalDoneForToday(g) &&
                    !isFamilyGoalSnoozedForToday(
                      g,
                      state.dailyLogs,
                      todayKey,
                      state.snoozedGoalsUntil
                    )
                );
                const prioritizedFamilyGoals = pendingFamilyGoals.slice(0, 3);

                const markFamilyGoalLogged = (fg: FamilyRoom['sharedGoals'][number], delta: number) => {
                  const famStatus = getFamilyGoalPeriodStatus(fg, todayKey);
                  if (famStatus.periodLogged + delta >= famStatus.periodTarget) {
                    const doneToken = `${fg.id}:${famStatus.periodKey}`;
                    setLocallyDoneFamilyGoalIds((prev) =>
                      prev.includes(doneToken) ? prev : [...prev, doneToken]
                    );
                  }
                  void onLogFamilyGoalProgress?.(fg.id, delta);
                };

                return (
                  <div className="pt-2.5 mt-1 border-t border-amber-400/25 space-y-2">
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-800 dark:text-amber-300 min-w-0 flex-1">
                          <span className="shrink-0">🏠</span>
                          <span className="break-words">
                            {isEn
                              ? `Family Co-op (${familyRoom.roomName})`
                              : `เป้าหมายร่วมครอบครัว · ${familyRoom.roomName}`}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => onNavigateTab('goals')}
                            className="text-[11px] font-medium text-amber-700 dark:text-amber-300 hover:underline whitespace-nowrap"
                          >
                            {isEn ? 'All goals →' : 'ดูทั้งหมด →'}
                          </button>
                          {onOpenFamilyManage && (
                            <button
                              type="button"
                              onClick={onOpenFamilyManage}
                              className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] hover:text-[#2F6B4F] whitespace-nowrap"
                              title={isEn ? 'Manage Family Home' : 'จัดการบ้านครอบครัว'}
                            >
                              ⚙️
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    {prioritizedFamilyGoals.length > 0 ? (
                      <div className="space-y-2">
                        {prioritizedFamilyGoals.map((fg) => (
                          <UnifiedGoalCard
                            key={fg.id}
                            variant="family"
                            mode="dashboard"
                            familyGoal={fg}
                            familyRoom={familyRoom}
                            currentFamilyUid={currentFamilyUid}
                            currentUserName={currentUserName}
                            todayKey={todayKey}
                            language={state.language}
                            enableSwipe={!customizeMode}
                            onLogFamilyProgress={
                              onLogFamilyGoalProgress
                                ? async (_goalId, delta) => {
                                    markFamilyGoalLogged(fg, delta);
                                  }
                                : undefined
                            }
                            onSendFamilyCheer={onSendFamilyCheer}
                            onFocusFamilyPark={() =>
                              setDashboardCatModal({ kind: 'family', goalId: fg.id })
                            }
                            onSnoozeToday={
                              onSnoozeGoalToday
                                ? () => {
                                    onSnoozeGoalToday(`family:${fg.id}`);
                                    onActionToast?.(
                                      isEn
                                        ? 'Snoozed until tomorrow ➡️'
                                        : 'เลื่อนไปทำวันพรุ่งนี้แล้ว ➡️',
                                      fg.title
                                    );
                                  }
                                : undefined
                            }
                            onActionToast={onActionToast}
                          />
                        ))}
                      </div>
                    ) : (
                      completedFamilyGoals.length > 0 && (
                        <div className="rounded-2xl bg-[#EDF7F0]/90 dark:bg-[#14251C] border border-[#2F6B4F]/25 px-3 py-2 text-xs text-[#2F6B4F] dark:text-[#7AC49D] font-medium flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                          <span>
                            {isEn
                              ? 'All Family Co-op goals are cleared for today! 🐾'
                              : 'เป้าหมายร่วมครอบครัววันนี้ครบเรียบร้อยแล้ว เก่งมากเลยทั้งบ้าน! 🐾'}
                          </span>
                        </div>
                      )
                    )}

                    {/* Collapsible Completed / Logged-Today Family Goals Zone */}
                    {completedFamilyGoals.length > 0 && (
                      <div className="pt-0.5">
                        <button
                          type="button"
                          onClick={() => setShowCompletedFamilyGoals((v) => !v)}
                          className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-[#2F6B4F]/8 dark:bg-[#2F6B4F]/15 text-[11px] font-semibold text-[#2F6B4F] dark:text-[#7AC49D] hover:bg-[#2F6B4F]/14 transition-colors"
                        >
                          <span className="inline-flex items-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              {isEn
                                ? `Completed / Logged today (${completedFamilyGoals.length})`
                                : `สำเร็จแล้วในรอบนี้ (${completedFamilyGoals.length})`}
                            </span>
                          </span>
                          <ChevronDown
                            className={`w-3.5 h-3.5 transition-transform ${
                              showCompletedFamilyGoals ? 'rotate-180' : ''
                            }`}
                          />
                        </button>
                        {showCompletedFamilyGoals && (
                          <div className="mt-1.5 space-y-2">
                            {completedFamilyGoals.map((fg) => (
                              <UnifiedGoalCard
                                key={`done-fg-${fg.id}`}
                                variant="family"
                                mode="dashboard"
                                familyGoal={fg}
                                familyRoom={familyRoom}
                                currentFamilyUid={currentFamilyUid}
                                currentUserName={currentUserName}
                                todayKey={todayKey}
                                language={state.language}
                                enableSwipe={false}
                                onLogFamilyProgress={
                                  onLogFamilyGoalProgress
                                    ? async (_goalId, delta) => {
                                        markFamilyGoalLogged(fg, delta);
                                      }
                                    : undefined
                                }
                                onSendFamilyCheer={onSendFamilyCheer}
                                onFocusFamilyPark={() =>
                                  setDashboardCatModal({ kind: 'family', goalId: fg.id })
                                }
                                onActionToast={onActionToast}
                              />
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {snoozedFamilyGoals.length > 0 && (
                      <div className="space-y-2 pt-1">
                        <div className="text-[11px] font-medium text-[#5E6B63] dark:text-[#98A69D]">
                          {isEn
                            ? `➡️ Snoozed to tomorrow (${snoozedFamilyGoals.length})`
                            : `➡️ เลื่อนไปทำพรุ่งนี้ (${snoozedFamilyGoals.length})`}
                        </div>
                        {snoozedFamilyGoals.map((fg) => (
                          <UnifiedGoalCard
                            key={`snoozed-fg-${fg.id}`}
                            variant="family"
                            mode="dashboard"
                            familyGoal={fg}
                            familyRoom={familyRoom}
                            currentFamilyUid={currentFamilyUid}
                            currentUserName={currentUserName}
                            todayKey={todayKey}
                            language={state.language}
                            isSnoozed
                            enableSwipe={false}
                            onLogFamilyProgress={
                              onLogFamilyGoalProgress
                                ? async (_goalId, delta) => {
                                    markFamilyGoalLogged(fg, delta);
                                  }
                                : undefined
                            }
                            onSendFamilyCheer={onSendFamilyCheer}
                            onFocusFamilyPark={() =>
                              setDashboardCatModal({ kind: 'family', goalId: fg.id })
                            }
                            onUnsnoozeToday={() => {
                              onUnsnoozeGoalToday?.(`family:${fg.id}`);
                              onActionToast?.(
                                isEn ? 'Restored to today ↩️' : 'ดึงกลับมาทำวันนี้แล้ว ↩️',
                                fg.title
                              );
                            }}
                            onActionToast={onActionToast}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}
            </section>
          );
        }

        // ------------------------------------------------------------------
        // 3. ONE-TAP COMPACT HABIT CHECKLIST: กิจวัตรวันนี้ (แถวเดียวกระชับ + หัวใจลอยขึ้นบ้านแมว)
        // ------------------------------------------------------------------
        if (widget.id === 'quickHabits') {
          return renderCardWrapper(
            widget.id,
            idx,
            widget.visible,
            <section className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                <div className="flex items-baseline gap-2 min-w-0">
                  <h2 className="text-sm sm:text-base font-semibold text-[#1A2620] dark:text-[#EDF2EE]">
                    {isEn ? "Today's Habits" : 'กิจวัตรวันนี้'}
                  </h2>
                  {activeGoals.length > 0 && (
                    <span className="text-xs font-mono-num text-[#5E6B63] dark:text-[#98A69D] whitespace-nowrap">
                      {completedGoalsToday}/{activeGoals.length}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateTab('goals')}
                  className="text-xs font-semibold text-[var(--accent)] dark:text-[var(--accent-dark-text)] hover:underline whitespace-nowrap shrink-0"
                >
                  {isEn ? 'All goals →' : 'เป้าหมายทั้งหมด →'}
                </button>
              </div>

              {/* Compact Save Feedback Pill (optional micro confirmation) */}
              {habitConfirm && (
                <div
                  key={habitConfirm.id}
                  role="status"
                  aria-live="polite"
                  className="rounded-2xl bg-[var(--accent-soft)] border border-[var(--accent-border)] px-3.5 py-2 flex items-center justify-between gap-2.5 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <span aria-hidden="true" className="text-sm shrink-0">❤️</span>
                    <span className="line-clamp-2 font-medium text-[#1A2620] dark:text-[#EDF2EE]">
                      {habitConfirm.goalTitle} ({habitConfirm.loggedText})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setHabitConfirm(null)}
                    aria-label={isEn ? 'Dismiss' : 'ปิด'}
                    className="p-1 rounded-lg text-[#5E6B63] hover:text-[#1A2620] dark:hover:text-white shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {activeGoals.length === 0 ? (
                <button
                  type="button"
                  onClick={() => onOpenOnboarding()}
                  className="w-full min-h-[56px] rounded-2xl border border-dashed border-[var(--accent-border)] bg-white dark:bg-[#17211C] text-xs sm:text-sm font-medium text-[var(--accent)] dark:text-[var(--accent-dark-text)] flex items-center justify-center gap-2"
                >
                  <Plus className="w-4 h-4 shrink-0" />
                  <span>{isEn ? 'Create your first daily habit' : 'สร้างเป้าหมายกิจวัตรแรกของคุณ'}</span>
                </button>
              ) : pendingHabitsList.length === 0 ? (
                <div className="rounded-2xl bg-white dark:bg-[#17211C] border border-[var(--accent-border)] px-4 py-3.5 flex items-center gap-2.5">
                  <CheckCircle2 className="w-5 h-5 text-[var(--accent)] dark:text-[var(--accent-dark-text)] shrink-0" />
                  <span className="text-sm font-semibold text-[#1A2620] dark:text-[#EDF2EE] break-words">
                    {snoozedHabitsList.length === 0
                      ? isEn
                        ? 'All daily habits done!'
                        : 'ทำกิจวัตรครบทุกข้อของวันนี้แล้ว 💛'
                      : isEn
                      ? "Today's list is clear!"
                      : 'เคลียร์กิจวัตรหน้าหลักวันนี้เรียบร้อยแล้ว'}
                  </span>
                </div>
              ) : (
                <div className="space-y-2">
                  {pendingHabitsList.map((goal) => {
                    const linkedCat = state.cats.find((c) => c.goalId === goal.id);
                    const rowHearts = risingHearts.filter((h) => h.goalId === goal.id);
                    const isFocusedDim = (todayLog.focusDimensions || []).includes(goal.dimension);

                    return (
                      <div key={goal.id} className="relative">
                        {rowHearts.map((h) => (
                          <span
                            key={h.id}
                            aria-hidden="true"
                            className="habit-heart-rise pointer-events-none absolute left-7 top-2 z-40 text-xl select-none drop-shadow-sm"
                          >
                            ❤️
                          </span>
                        ))}

                        <UnifiedGoalCard
                          variant="personal"
                          mode="dashboard"
                          goal={goal}
                          cat={linkedCat}
                          dailyLogs={state.dailyLogs}
                          todayKey={todayKey}
                          language={state.language}
                          isFocusedDimension={isFocusedDim}
                          enableSwipe={!customizeMode}
                          onLogProgress={(_goalId, amount) => handleLogHabitAmount(goal, amount)}
                          onFocusCat={(catId) => {
                            if (linkedCat?.unlocked) {
                              setSelectedMiniCatId(catId);
                            }
                            setDashboardCatModal({ kind: 'personal', catId });
                          }}
                          onSnoozeToday={
                            onSnoozeGoalToday
                              ? (goalId) => {
                                  onSnoozeGoalToday(goalId);
                                  onActionToast?.(
                                    isEn
                                      ? 'Snoozed until tomorrow ➡️'
                                      : 'เลื่อนไปทำวันพรุ่งนี้แล้ว ➡️',
                                    goal.title
                                  );
                                }
                              : undefined
                          }
                          onActionToast={onActionToast}
                          healthData={state.healthData}
                          isPro={isPro}
                          onRequestPro={onRequestPro}
                          onToggleHealthConnectAutoSync={onToggleGoalHealthConnect}
                          onSyncHealthConnectGoal={
                            onSyncHealthConnectGoalsNow
                              ? (goalId) => {
                                  if (!isPro) {
                                    onRequestPro?.('sync');
                                    return;
                                  }
                                  const res = onSyncHealthConnectGoalsNow(todayKey, goalId);
                                  const updatedCount =
                                    res && typeof res === 'object'
                                      ? res.updatedGoalTitles.length
                                      : 0;
                                  onActionToast?.(
                                    isEn ? 'Synced from Health Connect' : 'ซิงก์จาก Health Connect แล้ว',
                                    updatedCount > 0
                                      ? goal.title
                                      : isEn
                                      ? 'Already up to date'
                                      : 'ยอดตรงกับ Health Connect ล่าสุดแล้ว'
                                  );
                                }
                              : undefined
                          }
                        />
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Bottom Zone: Completed in this period & Snoozed (ALL using Unified Expandable Compact Card) */}
              {(completedHabitsList.length > 0 || snoozedHabitsList.length > 0) && (
                <div className="rounded-2xl bg-[#EDF7F0]/75 dark:bg-[#13261C]/75 border border-[#2F6B4F]/25 px-3.5 py-3 space-y-2.5">
                  <button
                    type="button"
                    onClick={() => setShowClearedHabits((v) => !v)}
                    className="w-full flex items-center justify-between gap-2 text-xs text-[#2F6B4F] dark:text-[#7AC49D]"
                  >
                    <span className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-left">
                      {completedHabitsList.length > 0 && (
                        <span className="inline-flex items-center gap-1 font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {isEn
                              ? `Completed this period (${completedHabitsList.length})`
                              : `ทำครบแล้วในรอบนี้ (${completedHabitsList.length})`}
                          </span>
                        </span>
                      )}
                      {snoozedHabitsList.length > 0 && (
                        <span className="inline-flex items-center gap-1 font-medium text-[#8E5316] dark:text-[#F4C488]">
                          <Clock3 className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {isEn
                              ? `Snoozed (${snoozedHabitsList.length})`
                              : `เลื่อนไปพรุ่งนี้ (${snoozedHabitsList.length})`}
                          </span>
                        </span>
                      )}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium shrink-0">
                      <span>{showClearedHabits ? (isEn ? 'Hide' : 'ซ่อน') : (isEn ? 'View' : 'ดูรายการ')}</span>
                      <ChevronDown
                        className={`w-4 h-4 shrink-0 transition-transform ${
                          showClearedHabits ? 'rotate-180' : ''
                        }`}
                      />
                    </span>
                  </button>

                  {showClearedHabits && (
                    <div className="pt-2 border-t border-[#2F6B4F]/15 space-y-2">
                      {completedHabitsList.map((g) => {
                        const linkedCat = state.cats.find((c) => c.goalId === g.id);
                        return (
                          <UnifiedGoalCard
                            key={`done-${g.id}`}
                            variant="personal"
                            mode="dashboard"
                            goal={g}
                            cat={linkedCat}
                            dailyLogs={state.dailyLogs}
                            todayKey={todayKey}
                            language={state.language}
                            enableSwipe={false}
                            onLogProgress={(_goalId, amount) => handleLogHabitAmount(g, amount)}
                            onFocusCat={(catId) => {
                              if (linkedCat?.unlocked) {
                                setSelectedMiniCatId(catId);
                              }
                              setDashboardCatModal({ kind: 'personal', catId });
                            }}
                            onActionToast={onActionToast}
                            healthData={state.healthData}
                            isPro={isPro}
                            onRequestPro={onRequestPro}
                            onToggleHealthConnectAutoSync={onToggleGoalHealthConnect}
                            onSyncHealthConnectGoal={
                              onSyncHealthConnectGoalsNow
                                ? (goalId) => {
                                    if (!isPro) {
                                      onRequestPro?.('sync');
                                      return;
                                    }
                                    onSyncHealthConnectGoalsNow(todayKey, goalId);
                                    onActionToast?.(
                                      isEn ? 'Synced from Health Connect' : 'ซิงก์จาก Health Connect แล้ว',
                                      g.title
                                    );
                                  }
                                : undefined
                            }
                          />
                        );
                      })}

                      {snoozedHabitsList.map((g) => {
                        const linkedCat = state.cats.find((c) => c.goalId === g.id);
                        return (
                          <UnifiedGoalCard
                            key={`snoozed-${g.id}`}
                            variant="personal"
                            mode="dashboard"
                            goal={g}
                            cat={linkedCat}
                            dailyLogs={state.dailyLogs}
                            todayKey={todayKey}
                            language={state.language}
                            isSnoozed
                            enableSwipe={false}
                            onLogProgress={(_goalId, amount) => handleLogHabitAmount(g, amount)}
                            onFocusCat={(catId) => {
                              if (linkedCat?.unlocked) {
                                setSelectedMiniCatId(catId);
                              }
                              setDashboardCatModal({ kind: 'personal', catId });
                            }}
                            onUnsnoozeToday={
                              onUnsnoozeGoalToday
                                ? (goalId) => {
                                    onUnsnoozeGoalToday(goalId);
                                    onActionToast?.(
                                      isEn ? 'Restored to today ↩️' : 'ดึงกลับมาทำวันนี้แล้ว ↩️',
                                      g.title
                                    );
                                  }
                                : undefined
                            }
                            onActionToast={onActionToast}
                            healthData={state.healthData}
                            isPro={isPro}
                            onRequestPro={onRequestPro}
                            onToggleHealthConnectAutoSync={onToggleGoalHealthConnect}
                            onSyncHealthConnectGoal={
                              onSyncHealthConnectGoalsNow
                                ? (goalId) => {
                                    if (!isPro) {
                                      onRequestPro?.('sync');
                                      return;
                                    }
                                    onSyncHealthConnectGoalsNow(todayKey, goalId);
                                    onActionToast?.(
                                      isEn ? 'Synced from Health Connect' : 'ซิงก์จาก Health Connect แล้ว',
                                      g.title
                                    );
                                  }
                                : undefined
                            }
                          />
                        );
                      })}
                    </div>
                  )}
                </div>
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
            <section className="rounded-3xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-4 sm:p-5 space-y-3.5">
              {/* Top Row: Segmented Tabs + Today's Expense Total on Finance Tab */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center p-1 rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/6 dark:border-white/10">
                  <button
                    type="button"
                    onClick={() => setCheckinTab('mood')}
                    className={`min-h-[36px] px-3.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                      checkinTab === 'mood'
                        ? 'bg-white dark:bg-[#17211C] text-[#1A2620] dark:text-white shadow-sm'
                        : 'text-[#5E6B63] dark:text-[#98A69D]'
                    }`}
                  >
                    {isEn ? 'Mood Now' : 'อารมณ์ตอนนี้'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCheckinTab('finance')}
                    className={`min-h-[36px] px-3.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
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
                    onClick={() => onOpenPlannerTarget({ horizon: 'finance' })}
                    className="inline-flex items-center gap-1.5 text-xs text-[#5E6B63] dark:text-[#98A69D] hover:text-[#2F6B4F]"
                  >
                    <Wallet className="w-3.5 h-3.5 text-[#8E4A7D] dark:text-[#DFA0CE]" />
                    <span>{isEn ? 'Today:' : 'ใช้จ่ายวันนี้'}</span>
                    <strong className="font-mono-num text-sm text-[#1A2620] dark:text-white">
                      {state.privacy.hideFinancialAmounts
                        ? '฿••••'
                        : `฿${todayExpenseTotal.toLocaleString(locale)}`}
                    </strong>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onOpenPlannerTarget({ horizon: 'mood' })}
                    className="text-xs font-medium text-[#5E6B63] dark:text-[#98A69D] hover:text-[#2F6B4F]"
                  >
                    {isEn ? 'Mood Calendar →' : 'ดูปฏิทินอารมณ์ →'}
                  </button>
                )}
              </div>

              {/* Tab 1: 5-Level Mood Emojis + 2-Step Contextual Sub-Emotions + Activity Tags */}
              {checkinTab === 'mood' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-5 gap-1.5">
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
                          className={`min-h-[60px] rounded-2xl border-2 flex flex-col items-center justify-center gap-1 transition-all ${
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
                          <span className="text-[10px] font-medium truncate max-w-full px-1">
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
            </section>
          );
        }

        // ------------------------------------------------------------------
        // 5. HERO CATTERY ROOM: บ้านแมวด้านบนสุด + การ์ดต้อนรับกลับมารวมใบเดียว
        // ------------------------------------------------------------------
        if (widget.id === 'catteryMini') {
          const leadAlertCat = alertedCats[0];
          const extraAlertCount = Math.max(0, alertedCats.length - 1);

          return renderCardWrapper(
            widget.id,
            idx,
            widget.visible,
            <div className="space-y-3">
              <section className="rounded-3xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-3.5 sm:p-4 space-y-3 shadow-2xs">
                {/* Large-Font Safe Hero Header (stacks cleanly instead of squeezing text) */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-0.5">
                  <div className="flex flex-wrap items-baseline gap-2 min-w-0">
                    <h2 className="text-sm sm:text-base font-bold text-[#1A2620] dark:text-[#EDF2EE]">
                      {isEn ? 'Cattery Room' : 'บ้านแมววันนี้'}
                    </h2>
                    {ownedCurrentCats.length > 0 && (
                      <span className="text-xs font-mono-num text-[#5E6B63] dark:text-[#98A69D] whitespace-nowrap">
                        {ownedCurrentCats.length} {isEn ? 'cats' : 'ตัว'}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {onToggleRestDay && !customizeMode && (
                      <button
                        type="button"
                        onClick={() => {
                          onToggleRestDay(true);
                        }}
                        title={isEn ? 'Rest Day Mode' : 'โหมดวันนี้ขอพักใจ'}
                        className="min-h-[34px] px-2.5 rounded-xl bg-[#FAF8F4] dark:bg-white/6 border border-black/10 dark:border-white/15 text-[11px] font-medium text-[#324039] dark:text-[#D1DDD6] hover:border-[var(--accent)] transition-colors inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                      >
                        <span aria-hidden="true">🌿</span>
                        <span>{isEn ? 'Rest' : 'พักใจ'}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onNavigateTab('garden')}
                      className="min-h-[34px] px-3 rounded-xl border border-[var(--accent-border)] text-xs font-semibold text-[var(--accent)] dark:text-[var(--accent-dark-text)] inline-flex items-center gap-1 hover:bg-[var(--accent-soft)] whitespace-nowrap shrink-0 transition-colors"
                    >
                      <span>{isEn ? 'Cat House' : 'เข้าบ้านแมว'}</span>
                      <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                    </button>
                  </div>
                </div>

                {/* Live Visual-First Cattery Room Hero Canvas */}
                <div className="relative">
                  {miniCatReaction && (
                    <div className="pointer-events-none absolute top-3 right-3 z-20 px-3 py-1.5 rounded-xl bg-white/95 dark:bg-[#17211C]/95 border border-[var(--accent-border)] text-xs font-medium text-[var(--accent)] dark:text-[var(--accent-dark-text)] shadow-sm">
                      {miniCatReaction}
                    </div>
                  )}

                  <CatLivingRoom
                    embedded
                    visualMoodIcons
                    celebrateAllTick={heroCelebrateTick}
                    heartBurst={heroHeartBurst}
                    cats={ownedCurrentCats}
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

                {/* Large-Font Safe quick interact bar */}
                <div
                  data-senior-action-stack="true"
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-0.5"
                >
                  <span className="text-xs text-[#5E6B63] dark:text-[#98A69D] line-clamp-2 break-words px-1">
                    {focusedMiniCat
                      ? isEn
                        ? `Tap ${focusedMiniCat.name} to cuddle`
                        : `น้อง${focusedMiniCat.name}รอให้ลูบหัวอยู่`
                      : activeCats.length > 0
                      ? isEn
                        ? 'Log your first goal progress to unlock your cat'
                        : 'บันทึกเป้าหมายแรกเพื่อปลดล็อกน้องแมว'
                      : isEn
                      ? 'Set your first goal to welcome a companion cat'
                      : 'ตั้งเป้าหมายแรกเพื่อรับน้องแมวเข้าบ้าน'}
                  </span>
                  <button
                    type="button"
                    data-senior-full-btn="true"
                    onClick={handleMiniCatInteract}
                    className="min-h-[42px] px-4 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 active:scale-[0.98]"
                  >
                    <Heart className="w-3.5 h-3.5 fill-current shrink-0" />
                    <span>
                      {focusedMiniCat
                        ? isEn
                          ? 'Pet / Treat'
                          : 'ลูบหัว / ป้อนขนม'
                        : isEn
                        ? 'Adopt Cat'
                        : 'รับน้องแมว'}
                    </span>
                  </button>
                </div>

                {/* Simplified Senior-Mode-only 1-Tap Full-Width Voice Note Button */}
                {isSeniorMode && onOpenVoiceNote && (
                  <button
                    type="button"
                    data-senior-full-btn="true"
                    onClick={onOpenVoiceNote}
                    className="w-full min-h-[54px] px-5 py-3 rounded-2xl bg-[#FFF6E8] dark:bg-[#292116] border-2 border-[#D48A3B]/45 text-[#9A5312] dark:text-[#F4C27D] font-bold inline-flex items-center justify-center gap-2.5 shadow-xs active:scale-[0.99] transition-all"
                  >
                    <Mic className="w-5 h-5 shrink-0" />
                    <span>{isEn ? 'Record by Voice' : 'บันทึกด้วยเสียง (พูดได้เลย)'}</span>
                  </button>
                )}
              </section>

              {/* SINGLE Consolidated Welcome Card (strictly 1 card max when any cats missed user) */}
              {alertedCats.length > 0 && leadAlertCat && !customizeMode && (
                <section
                  role="status"
                  className="rounded-2xl bg-white dark:bg-[#17211C] border border-[var(--accent-border)] px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <span
                      aria-hidden="true"
                      className="w-10 h-10 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent-dark-text)] flex items-center justify-center text-lg shrink-0"
                    >
                      💛
                    </span>
                    <p className="text-[13px] sm:text-sm font-medium text-[#1A2620] dark:text-[#EDF2EE] leading-snug line-clamp-2 break-words">
                      {isEn
                        ? extraAlertCount > 0
                          ? `Welcome back! ${leadAlertCat.name} and ${extraAlertCount} friend${extraAlertCount > 1 ? 's' : ''} missed you so much. Say hi?`
                          : `Welcome back! ${leadAlertCat.name} missed you so much. Say a quick hello?`
                        : extraAlertCount > 0
                        ? `ยินดีต้อนรับกลับมานะ! น้อง${leadAlertCat.name}และเพื่อนๆ คิดถึงคุณจัง แวะทักทายน้องสักนิดไหม?`
                        : `ยินดีต้อนรับกลับมานะ! น้อง${leadAlertCat.name}คิดถึงคุณจัง แวะทักทายน้องสักนิดไหม?`}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onWelcomeAllCatsBack?.()}
                    className="min-h-[44px] px-4 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs sm:text-sm font-semibold transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 active:scale-[0.98]"
                  >
                    <Heart className="w-4 h-4 fill-current shrink-0" />
                    <span>{isEn ? 'Hug & Welcome Cats' : 'กอดต้อนรับน้องๆ'}</span>
                  </button>
                </section>
              )}
            </div>
          );
        }

        return null;
      })}

      {/* In-place Cat Detail Modal Overlay (keeps exact Dashboard scroll position on close) */}
      {dashboardCatModal && (() => {
        if (dashboardCatModal.kind === 'personal') {
          const cat = state.cats.find((c) => c.id === dashboardCatModal.catId);
          if (!cat) return null;
          const linkedGoal = state.goals.find((g) => g.id === cat.goalId);
          const coatMeta = getCatCoatMeta(cat.coat);
          const stageInfo = getCatStageInfo(cat.xp);
          const dimMeta = DIMENSION_MAP[cat.dimension];
          const periodStatus = linkedGoal
            ? getGoalPeriodStatus(linkedGoal, state.dailyLogs, todayKey)
            : null;
          const goalPct =
            linkedGoal && linkedGoal.totalTarget > 0
              ? Math.min(100, Math.round((linkedGoal.currentProgress / linkedGoal.totalTarget) * 100))
              : 0;

          return (
            <div
              role="dialog"
              aria-modal="true"
              aria-label={cat.unlocked ? cat.name : isEn ? 'Companion Cat' : 'น้องแมวคู่ใจ'}
              className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
              onClick={() => setDashboardCatModal(null)}
            >
              <div
                className="w-full max-w-md max-h-[88vh] overflow-y-auto rounded-3xl bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/15 shadow-2xl p-5 space-y-4"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h3 className="text-base font-bold text-[#1A2620] dark:text-[#EDF2EE] break-words">
                        {cat.unlocked
                          ? cat.name
                          : isEn
                          ? 'Mystery Companion Cat'
                          : 'น้องแมวปริศนา (รอเปิดตัว)'}
                      </h3>
                      {cat.unlocked && (
                        <span className="px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent-dark-text)] text-xs font-semibold font-mono-num">
                          Lv.{stageInfo.stage} · {cat.xp} XP
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] mt-0.5 break-words">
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
                    onClick={() => setDashboardCatModal(null)}
                    aria-label={isEn ? 'Close' : 'ปิด'}
                    className="w-9 h-9 rounded-xl bg-[#F3F0E9] dark:bg-white/10 text-[#1A2620] dark:text-[#EDF2EE] flex items-center justify-center shrink-0 hover:bg-black/10 dark:hover:bg-white/20 transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="rounded-2xl bg-[#FAF8F4] dark:bg-[#101814] border border-black/6 dark:border-white/8 p-4 flex flex-col items-center justify-center gap-2">
                  <div className="w-28 h-28 flex items-center justify-center">
                    <CatSvg
                      coat={cat.coat}
                      stage={stageInfo.stage}
                      locked={!cat.unlocked}
                      thin={cat.fullness < 35}
                      variantSeed={cat.id}
                      fillHeight
                    />
                  </div>
                  {cat.unlocked && (
                    <div className="text-xs font-medium text-[#5E6B63] dark:text-[#98A69D]">
                      {isEn ? stageInfo.labelEn : stageInfo.labelTh}
                    </div>
                  )}
                </div>

                {cat.unlocked && (
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/6 dark:border-white/10 p-2.5 space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#5E6B63] dark:text-[#98A69D]">
                          {isEn ? 'Fullness' : 'ความอิ่ม'}
                        </span>
                        <span className="font-mono-num font-semibold text-[#1A2620] dark:text-[#EDF2EE]">
                          {Math.round(cat.fullness)}%
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-amber-500 transition-all"
                          style={{ width: `${Math.min(100, Math.max(0, cat.fullness))}%` }}
                        />
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/6 dark:border-white/10 p-2.5 space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#5E6B63] dark:text-[#98A69D]">
                          {isEn ? 'Happiness' : 'ความสุข'}
                        </span>
                        <span className="font-mono-num font-semibold text-[#1A2620] dark:text-[#EDF2EE]">
                          {Math.round(cat.happiness)}%
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#2F6B4F] transition-all"
                          style={{ width: `${Math.min(100, Math.max(0, cat.happiness))}%` }}
                        />
                      </div>
                    </div>
                  </div>
                )}

                {linkedGoal && (
                  <div className="rounded-2xl bg-[#F5F8F6] dark:bg-[#122019] border border-[#2F6B4F]/15 p-3 space-y-1.5">
                    <div className="text-xs font-semibold text-[#1A2620] dark:text-[#EDF2EE] break-words">
                      🎯 {linkedGoal.title}
                    </div>
                    <div className="flex items-center justify-between gap-2 text-xs text-[#5E6B63] dark:text-[#98A69D]">
                      <span>
                        {periodStatus
                          ? isEn
                            ? `This period: ${periodStatus.periodLogged.toLocaleString()}/${periodStatus.periodTarget.toLocaleString()} ${linkedGoal.unit}`
                            : `รอบนี้: ${periodStatus.periodLogged.toLocaleString()}/${periodStatus.periodTarget.toLocaleString()} ${linkedGoal.unit}`
                          : ''}
                      </span>
                      <span className="font-mono-num font-semibold text-[#2F6B4F] dark:text-[#7AC49D]">
                        {goalPct}%
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#2F6B4F] transition-all"
                        style={{ width: `${goalPct}%` }}
                      />
                    </div>
                  </div>
                )}

                {cat.unlocked ? (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        onPetCat(cat.id);
                        onActionToast?.(
                          isEn ? `Petted ${cat.name} 💛` : `ลูบหัวน้อง${cat.name}แล้ว 💛`,
                          isEn ? 'Purr~ Feeling happy!' : 'เมี๊ยว~ อารมณ์ดีขึ้นเลย'
                        );
                      }}
                      className="flex-1 min-h-[42px] px-3.5 py-2 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Heart className="w-3.5 h-3.5 fill-current shrink-0" />
                      <span>{isEn ? 'Pet Cat' : 'ลูบหัว'}</span>
                    </button>
                    {onFeedCatQuick && (
                      <button
                        type="button"
                        onClick={() => {
                          const ok = onFeedCatQuick(cat.id);
                          onActionToast?.(
                            ok
                              ? isEn
                                ? `Fed ${cat.name} 🐟`
                                : `ป้อนอาหารน้อง${cat.name}แล้ว 🐟`
                              : isEn
                              ? 'Not enough cat food'
                              : 'อาหารแมวไม่พอ',
                            ok
                              ? isEn
                                ? 'Yum! Fullness restored'
                                : 'อร่อยจัง! น้องอิ่มขึ้นแล้ว'
                              : isEn
                              ? 'Log goals to earn more food'
                              : 'บันทึกเป้าหมายเพื่อรับอาหารแมวเพิ่มนะ'
                          );
                        }}
                        className="flex-1 min-h-[42px] px-3.5 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-800 dark:text-amber-300 border border-amber-500/30 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <Fish className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {isEn ? `Feed (${cat.foodUnits})` : `ป้อนอาหาร (${cat.foodUnits})`}
                        </span>
                      </button>
                    )}
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setDashboardCatModal(null)}
                    className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-[#F3F0E9] dark:bg-white/10 text-xs font-semibold text-[#1A2620] dark:text-[#EDF2EE]"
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
        const totalPct =
          fg.targetTotal > 0 ? Math.min(100, Math.round((fg.currentTotal / fg.targetTotal) * 100)) : 0;
        const level = Math.max(1, Math.min(8, Math.floor(totalPct / 15) + 1));
        const stage = Math.min(4, Math.max(1, Math.ceil(level / 2))) as 1 | 2 | 3 | 4;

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
                    : isEn
                    ? coatMeta.nameEn
                    : coatMeta.nameTh}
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
