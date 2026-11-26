import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bell,
  BellOff,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock3,
  Eye,
  EyeOff,
  Fish,
  Flame,
  Heart,
  Leaf,
  Plus,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  Wallet,
  X,
} from 'lucide-react';
import {
  DEFAULT_DASHBOARD_WIDGETS,
  DIMENSION_MAP,
  MOOD_META,
  SISTER_AVATAR_URL,
  formatLocalDateKey,
  getAllActivityItems,
  getCatStageInfo,
  getGoalMiniAmount,
  inferAutoTags,
  inferDefaultExpenseCategory,
  normalizeTimePeriodSchedule,
  sortGoalsByPriorityAndDimension,
} from '../data/dimensions';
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
  DashboardWidgetId,
  FinanceTransaction,
  Goal,
  LifeDimension,
} from '../types/journal';
import { CatLivingRoom } from './CatLivingRoom';
import { CatSvg } from './CatSvg';
import { detectCurrentTimePeriod, type TimePeriod } from './TimeAssistantModal';
import {
  DONE_WATERMARK_URL,
  formatGoalReminderSummary,
  getGoalPeriodStatus,
  isGoalDismissedToday,
} from '../utils/goalPeriod';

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
    patch: Partial<{ moodScore: 1 | 2 | 3 | 4 | 5; activities: string[]; noSpendingDay: boolean }>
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
}

interface SwipeableRowProps {
  children: React.ReactNode;
  onSwipeLeft?: () => void;
  onSwipeRight?: () => void;
  leftLabel?: string;
  rightLabel?: string;
  rightTone?: 'complete' | 'snooze';
  disabled?: boolean;
  roundedClass?: string;
}

const SwipeableRow: React.FC<SwipeableRowProps> = ({
  children,
  onSwipeLeft,
  onSwipeRight,
  leftLabel = 'เลื่อนไปพรุ่งนี้',
  rightLabel = 'เสร็จแล้ว',
  rightTone = 'complete',
  disabled = false,
  roundedClass = 'rounded-2xl',
}) => {
  const [offsetX, setOffsetX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const offsetXRef = useRef(0);
  const cooldownUntilRef = useRef(0);
  const gestureRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    locked: 'h' | 'v' | null;
  } | null>(null);

  const SWIPE_THRESHOLD = 72;

  const setSwipeOffset = (value: number) => {
    offsetXRef.current = value;
    setOffsetX(value);
  };

  const releaseCaptureSafely = (el: HTMLDivElement, pointerId: number) => {
    try {
      if (el.hasPointerCapture?.(pointerId)) {
        el.releasePointerCapture(pointerId);
      }
    } catch {
      // Ignore release errors on unsupported devices
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || (!onSwipeLeft && !onSwipeRight)) return;
    if (Date.now() < cooldownUntilRef.current) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('input, textarea, select, button, a, [data-no-swipe="true"]')) {
      return;
    }
    gestureRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      locked: null,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = gestureRef.current;
    if (!g || g.pointerId !== e.pointerId) return;
    const dx = e.clientX - g.startX;
    const dy = e.clientY - g.startY;

    if (!g.locked) {
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
      if (Math.abs(dx) > Math.abs(dy) * 1.2) {
        g.locked = 'h';
        setDragging(true);
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Ignore capture errors on unsupported devices
        }
      } else {
        g.locked = 'v';
        return;
      }
    }

    if (g.locked === 'h') {
      let clamped = dx;
      if (!onSwipeLeft && clamped < 0) clamped = 0;
      if (!onSwipeRight && clamped > 0) clamped = 0;
      clamped = Math.max(-120, Math.min(120, clamped));
      setSwipeOffset(clamped);
    }
  };

  const handlePointerCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = gestureRef.current;
    if (!g || g.pointerId !== e.pointerId) return;
    releaseCaptureSafely(e.currentTarget, e.pointerId);
    gestureRef.current = null;
    setDragging(false);
    setSwipeOffset(0);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = gestureRef.current;
    if (!g || g.pointerId !== e.pointerId) return;
    const wasHorizontal = g.locked === 'h';
    const finalOffset = offsetXRef.current;
    releaseCaptureSafely(e.currentTarget, e.pointerId);
    gestureRef.current = null;
    setDragging(false);
    setSwipeOffset(0);

    if (!wasHorizontal) return;

    if (finalOffset <= -SWIPE_THRESHOLD && onSwipeLeft) {
      cooldownUntilRef.current = Date.now() + 350;
      onSwipeLeft();
      return;
    }
    if (finalOffset >= SWIPE_THRESHOLD && onSwipeRight) {
      cooldownUntilRef.current = Date.now() + 350;
      onSwipeRight();
      return;
    }
  };

  const showLeftReveal = offsetX < -8 && Boolean(onSwipeLeft);
  const showRightReveal = offsetX > 8 && Boolean(onSwipeRight);

  return (
    <div
      className={`relative overflow-hidden ${roundedClass}`}
      style={{ touchAction: 'pan-y' }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
    >
      {/* Reveal background when swiping left or right */}
      {(showLeftReveal || showRightReveal) && (
        <div
          className={`absolute inset-0 flex items-center px-4 text-xs font-semibold select-none pointer-events-none ${
            showLeftReveal
              ? 'justify-end bg-[#F4E6CE] dark:bg-[#3A2B18] text-[#8E5316] dark:text-[#F4C488]'
              : rightTone === 'snooze'
              ? 'justify-start bg-[#F4E6CE] dark:bg-[#3A2B18] text-[#8E5316] dark:text-[#F4C488]'
              : 'justify-start bg-[#DFF1E6] dark:bg-[#193426] text-[#23563D] dark:text-[#8CD6AE]'
          }`}
        >
          {showLeftReveal ? (
            <span className="inline-flex items-center gap-1.5">
              <Clock3 className="w-3.5 h-3.5 shrink-0" />
              <span>{leftLabel}</span>
            </span>
          ) : rightTone === 'snooze' ? (
            <span className="inline-flex items-center gap-1.5">
              <Clock3 className="w-3.5 h-3.5 shrink-0" />
              <span>{rightLabel}</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5 shrink-0" />
              <span>{rightLabel}</span>
            </span>
          )}
        </div>
      )}

      <div
        className={dragging ? '' : 'transition-transform duration-200 ease-out'}
        style={{ transform: offsetX !== 0 ? `translateX(${offsetX}px)` : undefined }}
      >
        {children}
      </div>
    </div>
  );
};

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

function getOneTapHabitStep(goal: Goal): number {
  const unit = goal.unit.trim().toLowerCase();
  if (/ml|มล/.test(unit)) return Math.max(200, Math.min(250, Math.round(goal.dailyTarget / 8) || 250));
  if (/ก้าว|step/.test(unit)) return Math.max(500, Math.round(goal.dailyTarget / 4));
  if (/บาท|thb|฿/.test(unit)) return Math.max(20, Math.round(goal.dailyTarget / 2));
  return Math.max(1, getGoalMiniAmount(goal));
}

const DIMENSION_EMOJI: Record<LifeDimension, string> = {
  physical: '💧',
  mental: '🧘',
  work: '💼',
  finance: '💰',
  relationships: '🫶',
  growth: '📚',
};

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
  onFocusCat,
  onOpenPlannerTarget,
  onActionToast,
}) => {
  const isEn = state.language === 'en';
  const locale = isEn ? 'en-US' : 'th-TH';
  const [avatarFailed, setAvatarFailed] = useState(false);

  // Today's Focus states
  const [addingTaskOpen, setAddingTaskOpen] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [xpPopId, setXpPopId] = useState<number | null>(null);
  const [rescheduleTaskId, setRescheduleTaskId] = useState<string | null>(null);
  const [customRescheduleDate, setCustomRescheduleDate] = useState('');

  // Quick Habit numeric inputs & confirmation + cat reward banner
  const [habitAmounts, setHabitAmounts] = useState<Record<string, string>>({});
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
  const [showClearedHabits, setShowClearedHabits] = useState(false);

  // 3-Second Check-in states
  const [checkinTab, setCheckinTab] = useState<'mood' | 'finance'>('mood');
  const [smartExpenseText, setSmartExpenseText] = useState('');
  const [smartExpenseError, setSmartExpenseError] = useState('');

  // Cattery Mini-Widget live room interaction state
  const [selectedMiniCatId, setSelectedMiniCatId] = useState<string>('');
  const [miniPettedCatId, setMiniPettedCatId] = useState<string | null>(null);
  const [miniEatingCatId, setMiniEatingCatId] = useState<string | null>(null);
  const [miniCatReaction, setMiniCatReaction] = useState('');
  const miniCatTimerRef = useRef<number | null>(null);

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

  // Partition habits using period-aware completion (Day / Week / Month) + unified dismissal.
  // Multi-count daily goals stay in pendingHabitsList until today's dailyTarget is reached;
  // single-count goals logged today or period-completed goals move cleanly to completedHabitsList.
  const completedHabitsList = useMemo(
    () =>
      activeGoals.filter((g) => {
        const status = getGoalPeriodStatus(g, state.dailyLogs, todayKey);
        return status.isComplete || (status.isTodayLogged && !status.isMultiPerDay);
      }),
    [activeGoals, state.dailyLogs, todayKey]
  );

  const snoozedHabitsList = useMemo(
    () =>
      activeGoals.filter((g) => {
        const status = getGoalPeriodStatus(g, state.dailyLogs, todayKey);
        const doneOrLogged = status.isComplete || (status.isTodayLogged && !status.isMultiPerDay);
        return !doneOrLogged && isGoalDismissedToday(g, state.dailyLogs, todayKey);
      }),
    [activeGoals, state.dailyLogs, todayKey]
  );

  const pendingHabitsList = useMemo(
    () =>
      activeGoals.filter((g) => {
        const status = getGoalPeriodStatus(g, state.dailyLogs, todayKey);
        const doneOrLogged = status.isComplete || (status.isTodayLogged && !status.isMultiPerDay);
        return !doneOrLogged && !isGoalDismissedToday(g, state.dailyLogs, todayKey);
      }),
    [activeGoals, state.dailyLogs, todayKey]
  );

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

  // Normalized dashboard widget order (always guaranteed to contain the 5 Command Center cards)
  const orderedWidgets = useMemo(() => {
    const validIds = new Set(DEFAULT_DASHBOARD_WIDGETS.map((w) => w.id));
    const existing = (state.dashboardConfig || []).filter((w) => validIds.has(w.id));
    if (existing.length === 0) return DEFAULT_DASHBOARD_WIDGETS;
    const missing = DEFAULT_DASHBOARD_WIDGETS.filter(
      (def) => !existing.some((ex) => ex.id === def.id)
    );
    return [...existing, ...missing];
  }, [state.dashboardConfig]);

  // Warm greeting copy by time of day (including gentle late-night check-in after midnight)
  const sisterGreeting = useMemo(() => {
    if (isLateNight) {
      return isEn
        ? "It's past midnight — still awake? Wrap up gently and get some rest tonight 🌙"
        : 'ดึกมากแล้วนะ ยังไม่นอนอีกเหรอคนเก่ง? วางมือถือแล้วรีบเข้านอนพักผ่อนนะ 🌙';
    }
    if (isEn) {
      if (currentPeriod === 'morning') return 'Good morning! Take today one calm step at a time.';
      if (currentPeriod === 'midday') return 'How is your day going? Don’t forget a quick water break.';
      if (currentPeriod === 'evening') return 'You did well today. Let’s wrap up gently and unwind.';
      if (currentPeriod === 'night') return 'Set everything down for tonight and rest easy.';
      return 'Happy weekend! Enjoy a gentle, unhurried pace today.';
    }
    if (currentPeriod === 'morning') return 'อรุณสวัสดิ์นะคนเก่ง ค่อยๆ เริ่มวันใหม่ทีละก้าวไปด้วยกันนะ';
    if (currentPeriod === 'midday') return 'ช่วงกลางวันเป็นยังไงบ้าง? แวะดื่มน้ำพักสายตาสักนิดนะ';
    if (currentPeriod === 'evening') return 'เก่งมากที่ผ่านวันนี้มาได้นะ เคลียร์อีกนิดแล้วพักผ่อนกัน';
    if (currentPeriod === 'night') return 'คืนนี้วางเรื่องเหนื่อยๆ ไว้ก่อน แล้วพักผ่อนให้เต็มอิ่มนะ';
    return 'สุขสันต์วันหยุดนะ เติมพลังให้ใจสบายๆ ในจังหวะของตัวเองได้เลย';
  }, [currentPeriod, isLateNight, isEn]);

  // Handlers
  const handleCompleteFocusTask = (task: BuJoEntry) => {
    onCompleteTask(task.id);
    onAwardTaskXp(10);
    const burst = Date.now();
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
    const confirmId = Date.now();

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
      earnedFood: unlockedCat ? Math.max(30, earnedFood) : earnedFood,
      unlockedCat,
    });

    if (habitConfirmTimerRef.current) {
      window.clearTimeout(habitConfirmTimerRef.current);
    }
    habitConfirmTimerRef.current = window.setTimeout(() => {
      setHabitConfirm((prev) => (prev?.id === confirmId ? null : prev));
    }, 6500);

    onActionToast?.(
      isEn
        ? `Saved ${goal.actionPlanTitle || goal.title} (${loggedText})`
        : `บันทึก "${goal.actionPlanTitle || goal.title}" (${loggedText}) แล้ว`,
      catRewardText
    );
  };

  const handleSubmitHabitInput = (e: React.FormEvent, goal: Goal) => {
    e.preventDefault();
    const raw = (habitAmounts[goal.id] ?? '').trim();
    const parsed = raw === '' ? getOneTapHabitStep(goal) : Number(raw.replace(',', '.'));
    if (!Number.isFinite(parsed) || parsed <= 0) return;
    handleLogHabitAmount(goal, parsed);
    setHabitAmounts((prev) => ({ ...prev, [goal.id]: '' }));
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
                className="w-8 h-8 rounded-lg border border-black/10 dark:border-white/15 bg-white dark:bg-[#17211C] flex items-center justify-center disabled:opacity-30"
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={index === orderedWidgets.length - 1}
                onClick={() => onMoveWidget(id, 'down')}
                aria-label={isEn ? 'Move card down' : 'เลื่อนลง'}
                className="w-8 h-8 rounded-lg border border-black/10 dark:border-white/15 bg-white dark:bg-[#17211C] flex items-center justify-center disabled:opacity-30"
              >
                <ArrowDown className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                role="switch"
                aria-checked={visible}
                onClick={() => onToggleWidget(id)}
                aria-label={visible ? (isEn ? 'Hide card' : 'ซ่อนการ์ด') : isEn ? 'Show card' : 'แสดงการ์ด'}
                className={`h-8 px-2.5 rounded-lg text-xs font-medium inline-flex items-center gap-1 transition-colors ${
                  visible
                    ? 'bg-[#2F6B4F] text-white'
                    : 'bg-white dark:bg-[#17211C] border border-black/15 dark:border-white/15 text-[#5E6B63]'
                }`}
              >
                {visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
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
          {/* 1. Warm Comforting Sister Rest Card */}
          <section className="rounded-3xl bg-gradient-to-br from-[#F2F8F4] via-[#FAF8F4] to-[#EDF5EF] dark:from-[#16241C] dark:via-[#15201A] dark:to-[#121D17] border border-[#2F6B4F]/25 dark:border-[#7AC49D]/25 p-5 sm:p-6 space-y-4 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0 flex-1">
                {!avatarFailed ? (
                  <img
                    src={SISTER_AVATAR_URL}
                    alt={isEn ? 'Daily Sister' : 'พี่สาวประจำวัน'}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarFailed(true)}
                    className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl object-cover border-2 border-white dark:border-[#17211C] shadow-sm shrink-0"
                  />
                ) : (
                  <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-[#2F6B4F]/15 text-[#2F6B4F] dark:text-[#7AC49D] flex items-center justify-center font-semibold text-lg shrink-0">
                    🌿
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2F6B4F] dark:text-[#86CEA6]">
                    <Leaf className="w-3.5 h-3.5" />
                    <span>
                      {isEn
                        ? 'Rest Day · Low-Energy Mode Active'
                        : 'โหมดวันนี้ขอพักใจ (Rest Day Mode)'}
                    </span>
                  </div>
                  <h2 className="text-base sm:text-lg font-bold text-[#1A2620] dark:text-white mt-0.5 leading-snug">
                    {isEn
                      ? 'Take a slow breath — you have done enough'
                      : 'วันนี้พักให้เต็มที่นะ ไม่ต้องฝืนทำอะไรเลย'}
                  </h2>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  onToggleRestDay?.(false);
                  onActionToast?.(
                    isEn ? 'Returned to Normal Mode' : 'กลับมาโหมดปกติแล้ว',
                    isEn
                      ? 'Your tasks and goals are visible again.'
                      : 'แสดงรายการงานและเป้าหมายตามปกติแล้วค่ะ'
                  );
                }}
                className="min-h-[38px] px-3.5 rounded-xl border border-[#2F6B4F]/35 bg-white/90 dark:bg-[#17211C] text-[#2F6B4F] dark:text-[#86CEA6] text-xs font-semibold hover:bg-[#2F6B4F] hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                {isEn ? 'Return to Normal Mode' : 'กลับมาโหมดปกติ'}
              </button>
            </div>

            <div className="rounded-2xl bg-white/85 dark:bg-[#101714]/70 border border-[#2F6B4F]/15 px-4 py-3.5">
              <p className="text-sm sm:text-base font-medium text-[#1A2620] dark:text-[#EDF2EE] leading-relaxed">
                {isEn
                  ? '“Tasks and goals are gently tucked away for today. Your cats’ fullness & happiness are safely frozen, and your streak is protected. Just rest, sip some warm water, and cuddle the cats.”'
                  : '“พี่สาวซ่อนรายการงานและเป้าหมายทั้งหมดให้ชั่วคราวแล้วนะ แช่แข็งความอิ่มของน้องแมวทุกตัวและรักษาสถิติต่อเนื่องให้เรียบร้อย วันนี้แค่พักผ่อนให้สบายใจและแวะลูบหัวน้องแมวก็เก่งมากแล้วค่ะ”'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#86CEA6] font-medium">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {isEn ? 'Cat Hunger & Mood Frozen Today' : 'แช่แข็งความอิ่มและอารมณ์น้องแมวทั้งวัน'}
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/12 text-amber-800 dark:text-amber-300 font-medium">
                <Flame className="w-3.5 h-3.5 shrink-0" />
                <span>{isEn ? 'Streak Freeze Protected' : 'รักษาสถิติต่อเนื่อง (Streak Freeze)'}</span>
              </span>
              <button
                type="button"
                onClick={() => onOpenTimeAssistant()}
                className="ml-auto text-xs font-semibold text-[#2F6B4F] dark:text-[#86CEA6] hover:underline inline-flex items-center gap-1"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{isEn ? 'Talk to Daily Sister' : 'คุยกับพี่สาว / เปิดไพ่ฮีลใจ'}</span>
              </button>
            </div>
          </section>

          {/* 2. Minimal 3-Second Mood Check-In */}
          <section className="rounded-3xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[#1A2620] dark:text-white">
                {isEn ? '3-Second Gentle Mood Check-In' : 'เช็กอินอารมณ์ 3 วินาที'}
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
                      onUpdateDailyLog(todayKey, { moodScore: score });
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
                    ? 'All cats are cozy and their hunger is paused for your Rest Day.'
                    : 'น้องแมวทุกตัวกำลังนอนพักเป็นเพื่อน ความอิ่มและความสุขถูกแช่แข็งไว้อย่างปลอดภัย'}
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
                selectedCatId={focusedMiniCat?.id || ''}
                onSelectCat={(catId) => setSelectedMiniCatId(catId)}
                pettedCatId={miniPettedCatId}
                eatingCatId={miniEatingCatId}
                placedItems={state.placedCatRoomItems}
                language={state.language}
              />
            </div>

            <button
              type="button"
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
        // 1. HERO CARD: พี่สาวประจำวัน (สะอาดตา กล่องข้อความขยายตามขนาดฟอนต์)
        // ------------------------------------------------------------------
        if (widget.id === 'heroAssistant') {
          const moodMeta = latestMoodScore ? MOOD_META[latestMoodScore] : null;

          return renderCardWrapper(
            widget.id,
            idx,
            widget.visible,
            <section
              role="button"
              tabIndex={0}
              onClick={() => !customizeMode && onOpenTimeAssistant()}
              onKeyDown={(e) => {
                if (!customizeMode && (e.key === 'Enter' || e.key === ' ')) {
                  e.preventDefault();
                  onOpenTimeAssistant();
                }
              }}
              className="w-full text-left rounded-3xl bg-gradient-to-br from-[#FBF5EC] via-[#FFFDF9] to-[#EFF6F0] dark:from-[#1B251F] dark:via-[#17211C] dark:to-[#142019] border border-[#E7DEC9] dark:border-white/10 p-4 sm:p-5 space-y-3.5 transition-transform active:scale-[0.995] cursor-pointer group"
            >
              {/* Header row: Sister Portrait + Title + Launch Chevron */}
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  {!avatarFailed ? (
                    <img
                      src={SISTER_AVATAR_URL}
                      alt={isEn ? 'Daily Sister Assistant' : 'พี่สาวประจำวัน'}
                      referrerPolicy="no-referrer"
                      onError={() => setAvatarFailed(true)}
                      className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl object-cover border-2 border-white dark:border-[#17211C] shadow-sm shrink-0"
                    />
                  ) : (
                    <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-[#2F6B4F]/15 text-[#2F6B4F] dark:text-[#7AC49D] flex items-center justify-center font-semibold text-lg border-2 border-white dark:border-[#17211C] shrink-0">
                      SS
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-sm sm:text-base font-semibold text-[#2F6B4F] dark:text-[#7AC49D] flex-wrap">
                      <Sparkles className="w-4 h-4 shrink-0" />
                      <span className="break-words">
                        {isEn ? 'Daily Sister' : 'พี่สาวประจำวัน'}
                      </span>
                    </div>
                    <div className="text-xs text-[#5E6B63] dark:text-[#98A69D] mt-0.5 break-words">
                      {isEn ? 'Tap to chat, draw tarot, or review your day' : 'แตะเพื่อคุยกับพี่สาว ดูไพ่ประจำวัน หรือวางแผน'}
                    </div>
                  </div>
                </div>

                <ChevronRight className="w-5 h-5 text-[#5E6B63] dark:text-[#98A69D] group-hover:translate-x-0.5 transition-transform shrink-0" />
              </div>

              {/* Auto-expanding full-width greeting box — never clips at Large / Extra-Large font sizes */}
              <div className="w-full rounded-2xl bg-white/80 dark:bg-[#101714]/65 border border-[#E7DEC9]/80 dark:border-white/10 px-4 py-3">
                <p className="text-sm sm:text-base font-medium text-[#1A2620] dark:text-[#EDF2EE] leading-relaxed break-words whitespace-normal">
                  “{sisterGreeting}”
                </p>
              </div>

              {/* Clean Wrapping Status Strip + Rest Day Toggle */}
              <div className="pt-1 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 text-xs sm:text-sm text-[#324039] dark:text-[#C5D1CA]">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="text-[#5E6B63] dark:text-[#98A69D]">
                      {isEn ? 'Goals today' : 'เป้าหมายวันนี้'}
                    </span>
                    <strong className="font-mono-num text-[#2F6B4F] dark:text-[#7AC49D]">
                      {completedGoalsToday}/{activeGoals.length}
                    </strong>
                  </span>

                  <span className="inline-flex items-center gap-1.5">
                    {moodMeta ? (
                      <>
                        <span aria-hidden="true">{moodMeta.emoji}</span>
                        <span className="font-medium">
                          {isEn ? moodMeta.shortEn : moodMeta.shortTh}
                        </span>
                      </>
                    ) : (
                      <span className="text-[#5E6B63] dark:text-[#98A69D]">
                        {isEn ? 'Mood: Not logged' : 'อารมณ์: ยังไม่จด'}
                      </span>
                    )}
                  </span>
                </div>

                {onToggleRestDay && !customizeMode && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleRestDay(true);
                      onActionToast?.(
                        isEn ? '🌿 Rest Day Mode enabled' : '🌿 เปิดโหมดวันนี้ขอพักใจแล้ว',
                        isEn
                          ? 'Cat hunger & streak are safely frozen for today.'
                          : 'แช่แข็งความอิ่มน้องแมวและรักษาสถิติให้ตลอดวันนี้แล้ว พักให้สบายนะคะ'
                      );
                    }}
                    className="min-h-[34px] px-3 rounded-xl border border-[#2F6B4F]/30 bg-[#EAF4EE] dark:bg-[#193024] text-[#2F6B4F] dark:text-[#8AD0AA] text-xs font-semibold hover:bg-[#2F6B4F] hover:text-white transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <span aria-hidden="true">🌿</span>
                    <span>{isEn ? 'Rest Day' : 'วันนี้ขอพักใจ'}</span>
                  </button>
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

              {top3Tasks.length === 0 ? (
                <div className="py-3 text-center text-xs sm:text-sm text-[#5E6B63] dark:text-[#98A69D]">
                  {isEn
                    ? 'All caught up! Add up to 3 priority tasks or enjoy your calm day.'
                    : 'ยอดเยี่ยมมาก! เคลียร์งานสำคัญวันนี้ครบแล้ว แตะ "+ เพิ่มงาน" หากมีรายการเพิ่มเติม'}
                </div>
              ) : (
                <div className="space-y-1.5">
                  <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] flex items-center justify-between gap-2">
                    <span>
                      {isEn
                        ? 'Swipe left to move to tomorrow · Swipe right to complete'
                        : 'ปัดซ้ายเพื่อเลื่อนไปพรุ่งนี้ · ปัดขวาเพื่อติ๊กเสร็จทันที'}
                    </span>
                  </div>
                  <div className="divide-y divide-black/6 dark:divide-white/8">
                    {top3Tasks.map((task) => {
                      const isPriority = task.type === 'priority';
                      const isRescheduling = rescheduleTaskId === task.id;
                      return (
                        <div key={task.id} className="py-1.5 first:pt-0 last:pb-0 space-y-2">
                          <SwipeableRow
                            disabled={customizeMode}
                            roundedClass="rounded-xl"
                            leftLabel={isEn ? 'Tomorrow' : 'เลื่อนไปพรุ่งนี้'}
                            rightLabel={isEn ? 'Done +10 XP' : 'เสร็จแล้ว +10 XP'}
                            onSwipeLeft={() => {
                              onRescheduleTask(task.id, tomorrowKey);
                              setRescheduleTaskId(null);
                              onActionToast?.(
                                isEn ? 'Moved to tomorrow' : 'เลื่อนไปวันพรุ่งนี้แล้ว',
                                task.content
                              );
                            }}
                            onSwipeRight={() => handleCompleteFocusTask(task)}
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
                          </SwipeableRow>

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
              )}

              {openTasksToday.length > 3 && (
                <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] pt-1">
                  {isEn
                    ? `+ ${openTasksToday.length - 3} more tasks in Journal`
                    : `และอีก ${openTasksToday.length - 3} รายการในสมุดบันทึก`}
                </div>
              )}
            </section>
          );
        }

        // ------------------------------------------------------------------
        // 3. QUICK HABIT CHECK-IN: เช็กอินกิจวัตร (ระบุตัวเลขง่าย + ยืนยัน + รางวัลแมว)
        // ------------------------------------------------------------------
        if (widget.id === 'quickHabits') {
          return renderCardWrapper(
            widget.id,
            idx,
            widget.visible,
            <section className="space-y-3">
              <div className="flex items-start justify-between gap-2 px-1">
                <div className="flex-1 min-w-0">
                  <h2 className="text-sm sm:text-base font-semibold break-words">
                    {isEn ? 'Habit Check-in' : 'เช็คอินกิจวัตร'}
                  </h2>
                  <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] mt-0.5 break-words">
                    {isEn
                      ? 'Swipe right to snooze for today · Completed habits clear automatically'
                      : 'ปัดขวาเพื่อเลื่อนไปพรุ่งนี้ · รายการที่ทำครบวันนี้จะเคลียร์ออกให้อัตโนมัติ'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateTab('goals')}
                  className="text-xs font-medium text-[#2F6B4F] dark:text-[#7AC49D] hover:underline whitespace-nowrap shrink-0 pt-0.5"
                >
                  {isEn ? 'All goals →' : 'หน้าเป้าหมาย →'}
                </button>
              </div>

              {/* Save Confirmation & Cat Reward Banner */}
              {habitConfirm && (
                <div
                  key={habitConfirm.id}
                  role="status"
                  aria-live="polite"
                  className="goal-sparkle-pop relative rounded-2xl bg-[#EEF6F0] dark:bg-[#15281E] border border-[#2F6B4F]/45 px-3.5 py-3 flex items-start gap-3 shadow-sm"
                >
                  <Sparkles
                    aria-hidden="true"
                    className="sparkle-burst pointer-events-none absolute -top-2 right-10 w-4 h-4 text-amber-400"
                  />
                  {habitConfirm.catCoat ? (
                    <button
                      type="button"
                      onClick={() => {
                        if (habitConfirm.catId && onFocusCat) {
                          onFocusCat(habitConfirm.catId);
                        } else {
                          onNavigateTab('garden');
                        }
                      }}
                      title={isEn ? 'Open this cat to feed' : 'ไปที่การ์ดน้องแมวตัวนี้เพื่อให้อาหาร'}
                      className="w-11 h-11 rounded-xl bg-white/95 dark:bg-[#101714] border border-[#2F6B4F]/30 hover:border-[#2F6B4F] flex items-center justify-center shrink-0 overflow-hidden transition-transform active:scale-95"
                    >
                      <CatSvg
                        coat={habitConfirm.catCoat}
                        stage={habitConfirm.catStage || 1}
                        animState="happy"
                        variantSeed={habitConfirm.catId}
                        size={42}
                      />
                    </button>
                  ) : (
                    <CheckCircle2 className="w-5 h-5 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0 mt-0.5" />
                  )}

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#1A2620] dark:text-[#EDF2EE] break-words">
                      <CheckCircle2 className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                      <span>
                        {isEn
                          ? `Saved "${habitConfirm.goalTitle}" ${habitConfirm.loggedText}`
                          : `บันทึก "${habitConfirm.goalTitle}" ${habitConfirm.loggedText} แล้ว`}
                      </span>
                    </div>
                    <div className="text-xs text-[#324039] dark:text-[#C5D1CA] font-mono-num">
                      {isEn ? 'Today total:' : 'รวมวันนี้:'} {habitConfirm.totalText}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (habitConfirm.catId && onFocusCat) {
                          onFocusCat(habitConfirm.catId);
                        } else {
                          onNavigateTab('garden');
                        }
                      }}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9E5317] dark:text-[#F4B97B] bg-[#FFF5E6] dark:bg-[#2C2014] border border-[#E7C697]/70 dark:border-[#6A4A24] hover:border-[#C26D27] rounded-xl px-2.5 py-1 break-words transition-colors"
                    >
                      <Fish className="w-3.5 h-3.5 shrink-0" />
                      <span>{habitConfirm.catRewardText}</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setHabitConfirm(null)}
                    aria-label={isEn ? 'Dismiss confirmation' : 'ปิดข้อความยืนยัน'}
                    className="p-1 rounded-lg text-[#5E6B63] hover:text-[#1A2620] dark:hover:text-white shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {activeGoals.length === 0 ? (
                <button
                  type="button"
                  onClick={() => onOpenOnboarding()}
                  className="w-full min-h-[68px] rounded-2xl border border-dashed border-[#2F6B4F]/40 bg-white dark:bg-[#17211C] text-xs sm:text-sm font-medium text-[#2F6B4F] dark:text-[#7AC49D] flex items-center justify-center gap-2"
                >
                  <Plus className="w-4 h-4" />
                  <span>{isEn ? 'Create your first daily habit' : 'สร้างเป้าหมายกิจวัตรแรกของคุณ'}</span>
                </button>
              ) : pendingHabitsList.length === 0 ? (
                <div className="rounded-2xl bg-[#EEF6F0] dark:bg-[#15281E] border border-[#2F6B4F]/25 px-4 py-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 flex-1 min-w-0">
                    <CheckCircle2 className="w-5 h-5 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-semibold text-[#1A2620] dark:text-[#EDF2EE] break-words">
                        {snoozedHabitsList.length === 0
                          ? isEn
                            ? 'All daily habits completed!'
                            : 'เยี่ยมมาก! ทำกิจวัตรครบทุกข้อของวันนี้แล้ว'
                          : isEn
                          ? 'Today’s habit queue is clear!'
                          : 'เคลียร์รายการกิจวัตรหน้าหลักวันนี้เรียบร้อยแล้ว'}
                      </div>
                      <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] mt-0.5 break-words">
                        {isEn
                          ? 'Completed & snoozed items are tucked away for a calm Home screen.'
                          : 'รายการที่ทำครบหรือเลื่อนไปวันอื่นถูกเก็บไว้อย่างเป็นระเบียบแล้ว'}
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {pendingHabitsList.slice(0, 6).map((goal) => {
                    const todayVal = todayLog.goalProgress[goal.id] || 0;
                    const target = Math.max(1, goal.dailyTarget);
                    const pct = Math.min(100, Math.round((todayVal / target) * 100));
                    const step = getOneTapHabitStep(goal);
                    const dimMeta = DIMENSION_MAP[goal.dimension];
                    const linkedCat = state.cats.find((c) => c.goalId === goal.id);
                    const inputVal = habitAmounts[goal.id] ?? '';
                    const isJustSaved = habitConfirm?.goalId === goal.id;
                    const r = 17;
                    const c = 2 * Math.PI * r;
                    const dashOffset = c - (pct / 100) * c;

                    const handleSnoozeThisGoal = () => {
                      onSnoozeGoalToday?.(goal.id);
                      onActionToast?.(
                        isEn ? 'Snoozed until tomorrow' : 'เลื่อนการแจ้งเตือนไปพรุ่งนี้แล้ว',
                        goal.actionPlanTitle || goal.title
                      );
                    };

                    return (
                      <SwipeableRow
                        key={goal.id}
                        disabled={customizeMode || !onSnoozeGoalToday}
                        roundedClass="rounded-2xl"
                        rightLabel={isEn ? 'Snooze today' : 'เลื่อนไปพรุ่งนี้'}
                        rightTone="snooze"
                        onSwipeRight={onSnoozeGoalToday ? handleSnoozeThisGoal : undefined}
                      >
                        <div
                          className={`rounded-2xl border p-3.5 flex flex-col justify-between gap-3 transition-colors ${
                            isJustSaved
                              ? 'bg-[#EEF6F0] dark:bg-[#16291F] border-[#2F6B4F]'
                              : 'bg-white dark:bg-[#17211C] border-black/8 dark:border-white/10'
                          }`}
                        >
                          {/* Top info row */}
                          <div className="flex items-start gap-3">
                            <div className="relative w-11 h-11 flex items-center justify-center shrink-0">
                              <svg className="w-11 h-11 -rotate-90" viewBox="0 0 42 42" aria-hidden="true">
                                <circle
                                  cx="21"
                                  cy="21"
                                  r={r}
                                  fill="none"
                                  stroke="currentColor"
                                  className="text-black/8 dark:text-white/12"
                                  strokeWidth="3.5"
                                />
                                <circle
                                  cx="21"
                                  cy="21"
                                  r={r}
                                  fill="none"
                                  stroke={dimMeta.accentHex}
                                  strokeWidth="3.5"
                                  strokeLinecap="round"
                                  strokeDasharray={c}
                                  strokeDashoffset={dashOffset}
                                  className="transition-all duration-300"
                                />
                              </svg>
                              <span className="absolute text-base leading-none" aria-hidden="true">
                                {DIMENSION_EMOJI[goal.dimension]}
                              </span>
                            </div>

                            <div className="min-w-0 flex-1 space-y-0.5">
                              <div className="flex items-start justify-between gap-1.5">
                                <div className="flex-1 min-w-0 text-sm font-semibold text-[#1A2620] dark:text-[#EDF2EE] leading-snug break-words">
                                  {goal.actionPlanTitle || goal.title}
                                </div>
                                {onSnoozeGoalToday && (
                                  <button
                                    type="button"
                                    onClick={handleSnoozeThisGoal}
                                    title={isEn ? 'Snooze until tomorrow' : 'ยังไม่ได้ทำวันนี้ · เลื่อนไปพรุ่งนี้'}
                                    aria-label={isEn ? 'Snooze until tomorrow' : 'เลื่อนไปพรุ่งนี้'}
                                    className="w-7 h-7 -mt-0.5 -mr-1 rounded-lg text-[#5E6B63] dark:text-[#98A69D] hover:text-[#8E5316] hover:bg-[#F4E6CE]/60 dark:hover:bg-white/10 flex items-center justify-center shrink-0 transition-colors"
                                  >
                                    <Clock3 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                                {(() => {
                                  const ps = getGoalPeriodStatus(goal, state.dailyLogs, todayKey);
                                  return (
                                    <>
                                      <span className="font-mono-num text-[#324039] dark:text-[#C5D1CA] font-medium">
                                        {ps.periodLogged.toLocaleString(locale)}/
                                        {ps.periodTarget.toLocaleString(locale)} {goal.unit}
                                      </span>
                                      <span className="font-mono-num text-[#2F6B4F] dark:text-[#7AC49D] font-semibold">
                                        ({ps.progressPct}%)
                                      </span>
                                    </>
                                  );
                                })()}
                              </div>
                              <div className="text-[10px] text-[#5E6B63] dark:text-[#98A69D] flex items-center gap-1">
                                {goal.reminderDisabled ? (
                                  <BellOff className="w-2.5 h-2.5 shrink-0" />
                                ) : (
                                  <Bell className="w-2.5 h-2.5 shrink-0 text-[#2F6B4F] dark:text-[#7AC49D]" />
                                )}
                                <span className="truncate">{formatGoalReminderSummary(goal, isEn)}</span>
                              </div>
                              {linkedCat && (
                                <div className="text-[11px] text-[#8E5724] dark:text-[#EBB87E] flex items-center gap-1 break-words">
                                  <Fish className="w-3 h-3 shrink-0" />
                                  <span>
                                    {linkedCat.unlocked
                                      ? isEn
                                        ? `Rewards ${linkedCat.name}`
                                        : `อาหารให้น้อง${linkedCat.name}`
                                      : isEn
                                      ? `Log to unlock ${linkedCat.name}`
                                      : `บันทึกเพื่อปลดล็อกน้อง${linkedCat.name}`}
                                  </span>
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Bottom easy entry bar: Quick 1-Tap step + Direct Numeric Input + Save */}
                          <form
                            onSubmit={(e) => handleSubmitHabitInput(e, goal)}
                            className="flex items-center gap-1.5"
                          >
                            <button
                              type="button"
                              onClick={() => handleLogHabitAmount(goal, step)}
                              title={
                                isEn
                                  ? `Quick add +${step} ${goal.unit}`
                                  : `บวกด่วน +${step} ${goal.unit}`
                              }
                              className="min-h-[40px] px-2.5 rounded-xl bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D] hover:bg-[#2F6B4F]/20 text-xs font-mono-num font-semibold whitespace-nowrap shrink-0 transition-colors"
                            >
                              +{step.toLocaleString(locale)}
                            </button>

                            <div className="relative flex-1 min-w-0">
                              <input
                                type="number"
                                inputMode="decimal"
                                step="any"
                                min="0.1"
                                value={inputVal}
                                onChange={(e) =>
                                  setHabitAmounts((prev) => ({
                                    ...prev,
                                    [goal.id]: e.target.value,
                                  }))
                                }
                                aria-label={
                                  isEn
                                    ? `Amount for ${goal.actionPlanTitle || goal.title} in ${goal.unit}`
                                    : `ระบุจำนวน ${goal.actionPlanTitle || goal.title} (${goal.unit})`
                                }
                                placeholder={`${step} ${goal.unit}`}
                                className="w-full min-h-[40px] rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-2.5 text-sm font-mono-num text-[#1A2620] dark:text-white focus:outline-none focus:border-[#2F6B4F]"
                              />
                            </div>

                            <button
                              type="submit"
                              className="min-h-[40px] px-3 rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs font-semibold inline-flex items-center gap-1 shrink-0 transition-colors"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>{isEn ? 'Save' : 'บันทึก'}</span>
                            </button>
                          </form>
                        </div>
                      </SwipeableRow>
                    );
                  })}
                </div>
              )}

              {/* Bottom Zone: Completed in this period (soft green + DONE watermark + bonus logging) & Snoozed */}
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
                      <span>{showClearedHabits ? (isEn ? 'Hide' : 'ซ่อน') : (isEn ? 'Log more' : 'ดู / กรอกเพิ่ม')}</span>
                      <ChevronDown
                        className={`w-4 h-4 shrink-0 transition-transform ${
                          showClearedHabits ? 'rotate-180' : ''
                        }`}
                      />
                    </span>
                  </button>

                  {showClearedHabits && (
                    <div className="pt-2 border-t border-[#2F6B4F]/15 space-y-2.5">
                      {completedHabitsList.map((g) => {
                        const ps = getGoalPeriodStatus(g, state.dailyLogs, todayKey);
                        const step = getOneTapHabitStep(g);
                        const inputVal = habitAmounts[g.id] ?? '';
                        return (
                          <div
                            key={`done-${g.id}`}
                            className="relative overflow-hidden rounded-2xl bg-white/85 dark:bg-[#17211C]/90 border border-[#2F6B4F]/30 p-3 space-y-2"
                          >
                            <img
                              src={DONE_WATERMARK_URL}
                              alt=""
                              aria-hidden="true"
                              className="pointer-events-none select-none absolute -bottom-1 right-2 w-20 -rotate-6 opacity-20 dark:opacity-25 z-0 object-contain"
                            />
                            <div className="relative z-10 flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#2F6B4F] dark:text-[#7AC49D]">
                                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                  <span className="truncate">{g.actionPlanTitle || g.title}</span>
                                </div>
                                <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] mt-0.5 flex flex-wrap items-center gap-1.5">
                                  <span className="font-semibold text-[#2F6B4F] dark:text-[#7AC49D]">
                                    ✓ {isEn ? ps.doneLabelEn : ps.doneLabelTh}
                                  </span>
                                  <span className="font-mono-num">
                                    · {ps.periodLogged.toLocaleString(locale)}/
                                    {ps.periodTarget.toLocaleString(locale)} {g.unit}
                                  </span>
                                </div>
                              </div>
                            </div>

                            {/* Still allow logging bonus progress today */}
                            <form
                              onSubmit={(e) => handleSubmitHabitInput(e, g)}
                              className="relative z-10 flex items-center gap-1.5"
                            >
                              <button
                                type="button"
                                onClick={() => handleLogHabitAmount(g, step)}
                                className="min-h-[34px] px-2.5 rounded-xl bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D] hover:bg-[#2F6B4F]/20 text-xs font-mono-num font-semibold shrink-0"
                              >
                                +{step.toLocaleString(locale)}
                              </button>
                              <input
                                type="number"
                                inputMode="decimal"
                                step="any"
                                min="0.1"
                                value={inputVal}
                                onChange={(e) =>
                                  setHabitAmounts((prev) => ({
                                    ...prev,
                                    [g.id]: e.target.value,
                                  }))
                                }
                                placeholder={
                                  isEn ? `Log extra (${g.unit})` : `กรอกเพิ่มได้ (${g.unit})`
                                }
                                className="flex-1 min-w-0 min-h-[34px] rounded-xl border border-black/10 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-2.5 text-xs font-mono-num"
                              />
                              <button
                                type="submit"
                                className="min-h-[34px] px-3 rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs font-medium shrink-0"
                              >
                                {isEn ? 'Add' : 'เพิ่ม'}
                              </button>
                            </form>
                          </div>
                        );
                      })}

                      {snoozedHabitsList.map((g) => (
                        <div
                          key={`snoozed-${g.id}`}
                          className="flex items-center justify-between gap-2 text-xs py-1"
                        >
                          <span className="inline-flex items-center gap-1.5 text-[#5E6B63] dark:text-[#98A69D] min-w-0">
                            <Clock3 className="w-3.5 h-3.5 shrink-0 text-[#B47024] dark:text-[#F4C488]" />
                            <span className="truncate">{g.actionPlanTitle || g.title}</span>
                          </span>
                          {onUnsnoozeGoalToday && (
                            <button
                              type="button"
                              onClick={() => {
                                onUnsnoozeGoalToday(g.id);
                                onActionToast?.(
                                  isEn ? 'Restored to today' : 'นำกลับมาแสดงวันนี้แล้ว',
                                  g.actionPlanTitle || g.title
                                );
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium text-[#2F6B4F] dark:text-[#7AC49D] bg-[#2F6B4F]/10 hover:bg-[#2F6B4F]/18 shrink-0"
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>{isEn ? 'Restore' : 'นำกลับมา'}</span>
                            </button>
                          )}
                        </div>
                      ))}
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

              {/* Tab 1: 5-Level Mood Emojis in 1 Row + Instant Activity Tags */}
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
                            onUpdateDailyLog(todayKey, { moodScore: score });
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
        // 5. CATTERY MINI-WIDGET: มุมฮีลใจประจำวัน (แสดงภาพแมวที่มีอยู่ปัจจุบันจริง)
        // ------------------------------------------------------------------
        if (widget.id === 'catteryMini') {
          return renderCardWrapper(
            widget.id,
            idx,
            widget.visible,
            <section className="rounded-3xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-4 sm:p-5 space-y-3.5">
              <div className="flex flex-wrap sm:flex-nowrap items-start justify-between gap-2">
                <div className="flex-1 min-w-[160px]">
                  <h2 className="text-sm sm:text-base font-semibold break-words">
                    {isEn ? 'Daily Cattery Corner' : 'มุมฮีลใจประจำวัน'}
                    {ownedCurrentCats.length > 0 && (
                      <span className="ml-1.5 text-xs font-mono-num font-normal text-[#5E6B63] dark:text-[#98A69D]">
                        ({ownedCurrentCats.length} {isEn ? 'cats' : 'ตัว'})
                      </span>
                    )}
                  </h2>
                  <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] mt-0.5 break-words">
                    {focusedMiniCat
                      ? isEn
                        ? `${focusedMiniCat.name} · Happiness ${focusedMiniCat.happiness}% · Fullness ${focusedMiniCat.fullness}%`
                        : `${focusedMiniCat.name} · ความสุข ${focusedMiniCat.happiness}% · อิ่ม ${focusedMiniCat.fullness}%`
                      : isEn
                      ? 'Check in on a goal to welcome your first cat'
                      : 'เช็คอินเป้าหมายแรกเพื่อต้อนรับน้องแมวตัวแรกเข้าบ้าน'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateTab('garden')}
                  className="min-h-[36px] px-3 rounded-xl border border-black/10 dark:border-white/12 text-xs font-semibold text-[#2F6B4F] dark:text-[#7AC49D] inline-flex items-center gap-1 hover:border-[#2F6B4F] whitespace-nowrap shrink-0"
                >
                  <span>{isEn ? 'Cat House' : 'เข้าบ้านแมว'}</span>
                  <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                </button>
              </div>

              {/* Actual Living Room featuring ONLY the user's current unlocked cats & placed items */}
              <div className="relative">
                {miniCatReaction && (
                  <div className="pointer-events-none absolute top-3 right-3 z-20 px-3 py-1.5 rounded-xl bg-white/95 dark:bg-[#17211C]/95 border border-[#C4557A]/35 text-xs font-medium text-[#A83E62] dark:text-[#F29CB9] shadow-sm">
                    {miniCatReaction}
                  </div>
                )}

                <CatLivingRoom
                  embedded
                  cats={ownedCurrentCats}
                  selectedCatId={focusedMiniCat?.id || ''}
                  onSelectCat={(catId) => setSelectedMiniCatId(catId)}
                  pettedCatId={miniPettedCatId}
                  eatingCatId={miniEatingCatId}
                  placedItems={state.placedCatRoomItems}
                  language={state.language}
                />
              </div>

              {/* Interactive Care Button targeting the selected current cat */}
              <button
                type="button"
                onClick={handleMiniCatInteract}
                className="w-full min-h-[44px] px-4 rounded-2xl bg-[#2F6B4F] text-white text-sm font-semibold hover:bg-[#25573F] transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap"
              >
                <Heart className="w-4 h-4 fill-current shrink-0" />
                <span>
                  {focusedMiniCat
                    ? isEn
                      ? 'Play with Cat (+Happiness)'
                      : 'เล่นกับน้อง (+ความสุข)'
                    : isEn
                    ? 'Set a Goal to Adopt a Cat'
                    : 'ไปตั้งเป้าเพื่อรับน้องแมว'}
                </span>
              </button>
            </section>
          );
        }

        return null;
      })}
    </div>
  );
};
