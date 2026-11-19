import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  Bell,
  Calendar,
  CalendarCheck2,
  Check,
  CheckCircle2,
  ChevronRight,
  CloudSun,
  Droplets,
  Fish,
  Folder,
  GripVertical,
  Mail,
  Moon,
  Palette,
  RefreshCw,
  Search,
  Sparkles,
  Sun,
  Sunset,
  Target,
  TrendingUp,
  Wind,
  X,
} from 'lucide-react';
import {
  ACTIVITY_CATEGORY_META,
  AUSPICIOUS_COLORS_BY_DAY,
  CAT_COATS,
  DIMENSION_MAP,
  MOOD_META,
  SISTER_AVATAR_URL,
  formatLocalDateKey,
  getActivityById,
  getCatStageInfo,
  getFolderLabel,
  getGoalCoachPrompt,
  getTagLabel,
  getThaiFullDate,
  isCatChubby,
  sortGoalsByPriorityAndDimension,
} from '../data/dimensions';
import { getT } from '../data/i18n';
import { SATURDAY_SISTER_CARDS } from '../data/tarotDeckData';
import { fetchLiveWeather } from '../services/weatherAndHealth';
import type {
  AppState,
  DashboardWidgetId,
  Goal,
  LifeDimension,
  WeatherSnapshot,
} from '../types/journal';
import { CatSvg } from './CatSvg';
import { MilestonesSection } from './MilestonesSection';
import { WeeklyInsightsModule } from './WeeklyInsightsModule';
import { detectCurrentTimePeriod, type TimePeriod } from './TimeAssistantModal';

export type DashboardPeriod = 'day' | 'week' | 'month' | 'year';

export interface PlannerLaunchTarget {
  horizon?: 'day' | 'week' | 'month' | 'year' | 'notes';
  date?: string;
  searchQuery?: string;
  folder?: string;
}

interface DashboardViewProps {
  state: AppState;
  onOpenTimeAssistant: (period?: TimePeriod, morningTab?: 'focus' | 'dream' | 'tarot' | 'colors') => void;
  onOpenTarotDirect: () => void;
  onOpenMoodModal: () => void;
  onSelectGoalDetail: (goal: Goal) => void;
  onOpenOnboarding: (dimension?: LifeDimension) => void;
  onChallengeGoalUpgrade?: (goalId: string) => void;
  onDismissChubbyChallenge?: (catId: string) => void;
  onScaleGoalTarget?: (goalId: string, mode: 'up' | 'down' | 'mini_today') => void;
  onDismissGoalCoach?: (goalId: string) => void;
  onLogGoalProgress?: (goalId: string, amount: number) => void;
  onEditGoal?: (goal: Goal) => void;
  onReorderWidgets: (sourceId: DashboardWidgetId, targetId: DashboardWidgetId) => void;
  onMoveWidget: (id: DashboardWidgetId, direction: 'up' | 'down') => void;
  onOpenSettings?: () => void;
  onNavigateTab: (tab: 'dashboard' | 'goals' | 'planner' | 'garden') => void;
  onOpenPlannerTarget: (target: PlannerLaunchTarget) => void;
}

const LONG_PRESS_MS = 2000;

interface SearchCardShortcut {
  id: string;
  title: string;
  subtitle: string;
  keywords: string[];
  widgetId?: DashboardWidgetId;
  action: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  state,
  onOpenTimeAssistant,
  onOpenTarotDirect,
  onOpenMoodModal,
  onSelectGoalDetail,
  onOpenOnboarding,
  onChallengeGoalUpgrade,
  onDismissChubbyChallenge,
  onScaleGoalTarget,
  onDismissGoalCoach,
  onLogGoalProgress,
  onEditGoal,
  onReorderWidgets,
  onMoveWidget,
  onOpenSettings,
  onNavigateTab,
  onOpenPlannerTarget,
}) => {
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [dashPeriod, setDashPeriod] = useState<DashboardPeriod>('day');

  // Live weather state for native Weather card
  const [weather, setWeather] = useState<WeatherSnapshot | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState('');

  // Top Global Search bar state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const searchContainerRef = useRef<HTMLDivElement | null>(null);

  // 2-Second Long-Press Drag-to-Reorder state
  const [holdingWidgetId, setHoldingWidgetId] = useState<DashboardWidgetId | null>(null);
  const [reorderMode, setReorderMode] = useState(false);
  const [draggingWidgetId, setDraggingWidgetId] = useState<DashboardWidgetId | null>(null);
  const [dragOverWidgetId, setDragOverWidgetId] = useState<DashboardWidgetId | null>(null);
  const holdTimerRef = useRef<number | null>(null);
  const holdStartPosRef = useRef<{ x: number; y: number } | null>(null);
  const suppressClickUntilRef = useRef<number>(0);

  const t = getT(state.language);
  const isEn = state.language === 'en';

  const DASHBOARD_PERIODS: { id: DashboardPeriod; label: string }[] = [
    { id: 'day', label: t.periodDay },
    { id: 'week', label: t.periodWeek },
    { id: 'month', label: t.periodMonth },
    { id: 'year', label: t.periodYear },
  ];

  const todayDate = new Date();
  const todayKey = formatLocalDateKey(todayDate);
  const auspicious = AUSPICIOUS_COLORS_BY_DAY[todayDate.getDay()];

  const todayLog = state.dailyLogs[todayKey] || {
    date: todayKey,
    goalProgress: {},
    moodTags: [],
    activities: [],
    focusDimensions: [],
  };

  // Fetch live weather once when Weather card is visible
  const weatherVisible = state.dashboardConfig.some((w) => w.id === 'weather' && w.visible);
  const loadWeather = () => {
    setWeatherLoading(true);
    setWeatherError('');
    fetchLiveWeather()
      .then((snap) => setWeather(snap))
      .catch(() => setWeatherError(isEn ? 'Unable to load weather' : 'เชื่อมต่อข้อมูลอากาศไม่ได้'))
      .finally(() => setWeatherLoading(false));
  };

  useEffect(() => {
    if (!weatherVisible || weather) return;
    loadWeather();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [weatherVisible]);

  // Close search dropdown when clicking outside
  useEffect(() => {
    if (!searchOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(e.target as Node)
      ) {
        setSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [searchOpen]);

  // Global pointer listeners while actively dragging a widget card
  useEffect(() => {
    if (!draggingWidgetId) return;

    const handlePointerMove = (e: PointerEvent) => {
      const el = document.elementFromPoint(e.clientX, e.clientY);
      const targetCard = el?.closest('[data-widget-id]') as HTMLElement | null;
      const targetId = targetCard?.dataset.widgetId as DashboardWidgetId | undefined;
      if (targetId && targetId !== draggingWidgetId) {
        setDragOverWidgetId(targetId);
        onReorderWidgets(draggingWidgetId, targetId);
      }
    };

    const handlePointerEnd = () => {
      setDraggingWidgetId(null);
      setDragOverWidgetId(null);
      suppressClickUntilRef.current = Date.now() + 250;
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerup', handlePointerEnd);
    window.addEventListener('pointercancel', handlePointerEnd);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerEnd);
      window.removeEventListener('pointercancel', handlePointerEnd);
    };
  }, [draggingWidgetId, onReorderWidgets]);

  // Cleanup hold timer on unmount
  useEffect(() => {
    return () => {
      if (holdTimerRef.current) window.clearTimeout(holdTimerRef.current);
    };
  }, []);

  const cancelHoldTimer = () => {
    if (holdTimerRef.current) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    holdStartPosRef.current = null;
    setHoldingWidgetId(null);
  };

  const handleWidgetPointerDown = (
    widgetId: DashboardWidgetId,
    e: React.PointerEvent<HTMLDivElement>
  ) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;

    // If already in reorder mode, pressing immediately starts dragging (except on action buttons)
    const target = e.target as HTMLElement;
    if (reorderMode) {
      if (target.closest('button[data-reorder-control="true"]')) return;
      setDraggingWidgetId(widgetId);
      return;
    }

    holdStartPosRef.current = { x: e.clientX, y: e.clientY };
    setHoldingWidgetId(widgetId);
    if (holdTimerRef.current) window.clearTimeout(holdTimerRef.current);

    holdTimerRef.current = window.setTimeout(() => {
      holdTimerRef.current = null;
      setHoldingWidgetId(null);
      setReorderMode(true);
      setDraggingWidgetId(widgetId);
      suppressClickUntilRef.current = Date.now() + 600;
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        try {
          navigator.vibrate(25);
        } catch {
          // ignore vibration errors
        }
      }
    }, LONG_PRESS_MS);
  };

  const handleWidgetPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!holdTimerRef.current || !holdStartPosRef.current) return;
    const dx = Math.abs(e.clientX - holdStartPosRef.current.x);
    const dy = Math.abs(e.clientY - holdStartPosRef.current.y);
    if (dx > 10 || dy > 10) {
      cancelHoldTimer();
    }
  };

  const handleWidgetPointerUpOrLeave = () => {
    if (holdTimerRef.current) {
      cancelHoldTimer();
    }
  };

  const isClickSuppressed = () => Date.now() < suppressClickUntilRef.current || reorderMode;

  const currentPeriod = detectCurrentTimePeriod();
  const PeriodIcon =
    currentPeriod === 'morning'
      ? Sun
      : currentPeriod === 'midday'
      ? CloudSun
      : currentPeriod === 'evening'
      ? Sunset
      : currentPeriod === 'weekend'
      ? CalendarCheck2
      : Moon;

  const greetingHeading = isEn
    ? currentPeriod === 'morning'
      ? `Good Morning · ${todayDate.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}`
      : currentPeriod === 'midday'
      ? 'Take a gentle breath — how is your day going?'
      : currentPeriod === 'evening'
      ? 'You made it through today — ready for a gentle check-in?'
      : currentPeriod === 'weekend'
      ? 'Happy Weekend! Take it slow and enjoy today.'
      : 'Tired today? Rest well and let us check in gently.'
    : currentPeriod === 'morning'
    ? `อรุณสวัสดิ์นะ วันนี้${getThaiFullDate(todayDate)} ค่อยๆ ไปด้วยกันนะ`
    : currentPeriod === 'midday'
    ? 'แวะมาทักทายตอนกลางวันนะ วันนี้เป็นยังไงบ้าง ดื่มน้ำบ้างหรือยัง?'
    : currentPeriod === 'evening'
    ? 'เย็นแล้วนะ เหนื่อยไหมวันนี้? แวะมาจดอะไรเบาๆ กันหน่อยไหม'
    : currentPeriod === 'weekend'
    ? 'สวัสดีวันหยุดนะ วันนี้พักผ่อนให้สบายใจ หรือมีอะไรอยากทำเบาๆ ไหม?'
    : 'ดึกแล้วนะ วันนี้เหนื่อยไหม? เล่าอะไรให้พี่ฟังก่อนนอนได้เสมอนะ';

  const periodKeys = useMemo(() => {
    const now = new Date();
    const keys: string[] = [];
    if (dashPeriod === 'day') {
      keys.push(todayKey);
    } else if (dashPeriod === 'week') {
      for (let i = 6; i >= 0; i--) {
        const d = new Date(now);
        d.setDate(d.getDate() - i);
        keys.push(formatLocalDateKey(d));
      }
    } else if (dashPeriod === 'month') {
      const daysInMonth = now.getDate();
      for (let day = 1; day <= daysInMonth; day++) {
        const d = new Date(now.getFullYear(), now.getMonth(), day);
        keys.push(formatLocalDateKey(d));
      }
    } else {
      const yearPrefix = todayKey.slice(0, 4);
      Object.keys(state.dailyLogs)
        .filter((k) => k.startsWith(yearPrefix))
        .sort()
        .forEach((k) => keys.push(k));
      if (!keys.includes(todayKey)) keys.push(todayKey);
    }
    return keys;
  }, [dashPeriod, todayKey, state.dailyLogs]);

  const isDateInPeriod = useMemo(() => {
    const keySet = new Set(periodKeys);
    const monthPrefix = todayKey.slice(0, 7);
    const yearPrefix = todayKey.slice(0, 4);
    return (dateStr: string) => {
      if (dashPeriod === 'day' || dashPeriod === 'week') return keySet.has(dateStr);
      if (dashPeriod === 'month') return dateStr.startsWith(monthPrefix);
      return dateStr.startsWith(yearPrefix);
    };
  }, [dashPeriod, periodKeys, todayKey]);

  const periodLabel =
    DASHBOARD_PERIODS.find((p) => p.id === dashPeriod)?.label || t.periodWeek;

  // Ordered goals: first-created first, same-dimension goals grouped consecutively
  const orderedGoals = useMemo(
    () => sortGoalsByPriorityAndDimension(state.goals),
    [state.goals]
  );

  // Active dimensions ordered by first-created goal priority
  const activeDimensionStats = useMemo(() => {
    const dimOrder: LifeDimension[] = [];
    for (const g of orderedGoals) {
      if (!dimOrder.includes(g.dimension)) dimOrder.push(g.dimension);
    }

    return dimOrder.map((dimId) => {
      const dim = DIMENSION_MAP[dimId];
      const dimGoals = orderedGoals.filter((g) => g.dimension === dimId);
      const dimCats = state.cats.filter((c) => c.dimension === dimId);
      const avgGoalPct = Math.round(
        dimGoals.reduce((acc, g) => {
          if (dashPeriod === 'year') {
            return acc + Math.min(100, (g.currentProgress / Math.max(1, g.totalTarget)) * 100);
          }
          const sumLogged = Object.entries(state.dailyLogs).reduce((sum, [dateStr, log]) => {
            if (!isDateInPeriod(dateStr)) return sum;
            return sum + (log.goalProgress?.[g.id] || 0);
          }, 0);
          const target =
            dashPeriod === 'day'
              ? Math.max(1, g.dailyTarget)
              : dashPeriod === 'week'
              ? Math.max(1, g.weeklyTarget || g.dailyTarget * 7)
              : Math.max(1, g.monthlyTarget || g.dailyTarget * 30);
          return acc + Math.min(100, (sumLogged / target) * 100);
        }, 0) / dimGoals.length
      );

      return {
        dim,
        goalCount: dimGoals.length,
        catCount: dimCats.length,
        progressPct: avgGoalPct,
      };
    });
  }, [orderedGoals, state.cats, state.dailyLogs, dashPeriod, isDateInPeriod]);

  // Mood Tracker Color Overview across selected period
  const moodOverview = useMemo(() => {
    const counts: Record<1 | 2 | 3 | 4 | 5, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    const entries: { date: string; score?: 1 | 2 | 3 | 4 | 5 }[] = [];

    if (dashPeriod === 'year') {
      const yearPrefix = todayKey.slice(0, 4);
      Object.entries(state.dailyLogs)
        .filter(([k]) => k.startsWith(yearPrefix))
        .sort(([a], [b]) => a.localeCompare(b))
        .forEach(([date, log]) => {
          if (log.moodScore) counts[log.moodScore] += 1;
          entries.push({ date, score: log.moodScore });
        });
    } else {
      periodKeys.forEach((date) => {
        const log = state.dailyLogs[date];
        if (log?.moodScore) counts[log.moodScore] += 1;
        entries.push({ date, score: log?.moodScore });
      });
    }

    const totalLogged = counts[5] + counts[4] + counts[3] + counts[2] + counts[1];
    const weightedSum =
      counts[5] * 5 + counts[4] * 4 + counts[3] * 3 + counts[2] * 2 + counts[1] * 1;
    const avgScore = totalLogged > 0 ? Number((weightedSum / totalLogged).toFixed(1)) : null;

    let dominantScore: 1 | 2 | 3 | 4 | 5 | null = null;
    let maxCount = 0;
    for (const s of [5, 4, 3, 2, 1] as const) {
      if (counts[s] > maxCount) {
        maxCount = counts[s];
        dominantScore = s;
      }
    }

    return { counts, entries, totalLogged, avgScore, dominantScore };
  }, [state.dailyLogs, dashPeriod, periodKeys, todayKey]);

  const financeSummary = useMemo(() => {
    const periodTx = state.transactions.filter((tx) => isDateInPeriod(tx.date));
    const income = periodTx
      .filter((tx) => tx.type === 'income')
      .reduce((s, tx) => s + tx.amount, 0);
    const expense = periodTx
      .filter((tx) => tx.type === 'expense')
      .reduce((s, tx) => s + tx.amount, 0);
    const saving = periodTx
      .filter((tx) => tx.type === 'saving')
      .reduce((s, tx) => s + tx.amount, 0);
    return { income, expense, saving };
  }, [state.transactions, isDateInPeriod]);

  const todayEvents = useMemo(
    () => state.calendarEvents.filter((e) => e.date === todayKey),
    [state.calendarEvents, todayKey]
  );

  const todayOpenTasks = useMemo(
    () =>
      state.bujoEntries.filter(
        (e) =>
          e.date === todayKey &&
          (e.type === 'task' || e.type === 'priority') &&
          e.status === 'open'
      ),
    [state.bujoEntries, todayKey]
  );

  const activeReminders = useMemo(
    () =>
      [...state.bujoEntries]
        .filter((e) => e.reminderEnabled && e.status !== 'canceled' && e.status !== 'done')
        .sort((a, b) => (a.reminderDate || a.date).localeCompare(b.reminderDate || b.date)),
    [state.bujoEntries]
  );

  const chubbyCatsPrompt = useMemo(
    () =>
      state.cats.filter((c) => isCatChubby(c) && c.challengeDismissedAt !== todayKey),
    [state.cats, todayKey]
  );

  const todayTarotCard = useMemo(() => {
    if (!todayLog.tarotDraw) return null;
    return SATURDAY_SISTER_CARDS[todayLog.tarotDraw.cardId] || null;
  }, [todayLog.tarotDraw]);

  const formatMoney = (val: number) =>
    state.privacy.hideFinancialAmounts
      ? '•••'
      : isEn
      ? `${val.toLocaleString('en-US')} THB`
      : `${val.toLocaleString('th-TH')} บาท`;

  const scrollToWidgetOrFallback = (widgetId: DashboardWidgetId, fallback?: () => void) => {
    const el = document.querySelector(`[data-widget-id="${widgetId}"]`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } else if (fallback) {
      fallback();
    }
  };

  // Searchable Cards / Windows shortcuts
  const cardShortcuts: SearchCardShortcut[] = useMemo(
    () => [
      {
        id: 'card-tarot',
        title: isEn ? 'Daily Tarot (78-Card Deck)' : 'ไพ่ประจำวัน (Tarot 78 ใบ)',
        subtitle: isEn
          ? 'Draw your daily Saturday Sister tarot card right away'
          : 'เปิดไพ่ Saturday Sister วันละใบทันที',
        keywords: ['ไพ่', 'ไพ่ประจำวัน', 'ทาโรต์', 'tarot', 'ดูดวง', 'saturday', 'card'],
        widgetId: 'tarot',
        action: () => onOpenTarotDirect(),
      },
      {
        id: 'card-colors',
        title: isEn
          ? `Lucky Colors · ${auspicious.dayNameEn}`
          : `สีประจำวัน · สีมงคล${auspicious.dayNameTh}`,
        subtitle: isEn
          ? 'Work, wealth, love, and color to avoid today'
          : 'สีเสริมงาน การเงิน ความรัก และสีควรเลี่ยงวันนี้',
        keywords: ['สี', 'สีประจำวัน', 'สีมงคล', 'color', 'lucky', 'เสื้อ'],
        widgetId: 'auspiciousColors',
        action: () =>
          scrollToWidgetOrFallback('auspiciousColors', () =>
            onOpenTimeAssistant('morning', 'colors')
          ),
      },
      {
        id: 'card-weather',
        title: isEn ? "Today's Weather (Live)" : 'อากาศวันนี้ (Live Weather)',
        subtitle: isEn
          ? 'Temperature, sky condition, humidity, and wind'
          : 'อุณหภูมิ สภาพอากาศ ความชื้น และลม',
        keywords: ['อากาศ', 'สภาพอากาศ', 'ฝน', 'แดด', 'weather', 'อุณหภูมิ'],
        widgetId: 'weather',
        action: () =>
          scrollToWidgetOrFallback('weather', () => onOpenTimeAssistant('morning')),
      },
      {
        id: 'card-mood',
        title: isEn ? 'Mood & Daily Activities' : 'บันทึกอารมณ์ & กิจกรรมประจำวัน',
        subtitle: isEn
          ? 'Log your mood color and activities with cute emojis'
          : 'เลือก Emoji อารมณ์และกิจกรรมสไตล์ Daylio',
        keywords: ['อารมณ์', 'mood', 'กิจกรรม', 'emoji', 'ความรู้สึก', 'นอน', 'activity'],
        widgetId: 'mood',
        action: () => onOpenMoodModal(),
      },
      {
        id: 'card-notes-lib',
        title: isEn ? 'Notes & Folders (Smart Journal)' : 'คลังโน้ต & โฟลเดอร์ (Smart Journal)',
        subtitle: isEn
          ? 'Search past notes, folders, pins, and reminders'
          : 'ค้นหาโน้ตย้อนหลัง จัดโฟลเดอร์ ปักหมุด แจ้งเตือน',
        keywords: ['โน้ต', 'โน๊ต', 'โฟลเดอร์', 'สมุด', 'notes', 'folder', 'journal', 'ค้นหา'],
        action: () => onOpenPlannerTarget({ horizon: 'notes', searchQuery }),
      },
      {
        id: 'card-todo',
        title: isEn ? 'To-Do List (Smart Journal)' : 'To-Do List (รายการสิ่งที่ต้องทำ)',
        subtitle: isEn
          ? 'Manage daily checklists, priorities, and #tags'
          : 'จัดการเช็กลิสต์สิ่งที่ต้องทำ ระดับความสำคัญ และ #แท็ก',
        keywords: ['todo', 'to-do', 'to do', 'checklist', 'สิ่งที่ต้องทำ', 'รายการงาน', 'เช็กลิสต์'],
        action: () => onOpenPlannerTarget({ horizon: 'notes', folder: 'todo' }),
      },
      {
        id: 'card-shopping',
        title: isEn ? 'Shopping List (Smart Journal)' : 'รายการซื้อของ (Shopping List)',
        subtitle: isEn
          ? 'Track groceries, home essentials, and cat supplies'
          : 'จดรายการของต้องซื้อ ของใช้ในบ้าน และของน้องแมว',
        keywords: ['ซื้อของ', 'shopping', 'list', 'ของใช้', 'ตลาด', 'ของกิน'],
        action: () => onOpenPlannerTarget({ horizon: 'notes', folder: 'shopping' }),
      },
      {
        id: 'card-cats',
        title: isEn ? 'My Cat House (Living Room)' : 'บ้านแมวของฉัน (ห้องนั่งเล่น)',
        subtitle: isEn
          ? 'Visit all your cats, feed them, and decorate with toys'
          : 'ดูน้องแมวทุกตัว ให้อาหาร และเล่นกับน้อง',
        keywords: ['แมว', 'บ้านแมว', 'อาหารแมว', 'cat', 'ห้องนั่งเล่น', 'toy', 'ของเล่น'],
        widgetId: 'cats',
        action: () => onNavigateTab('garden'),
      },
      {
        id: 'card-goals',
        title: isEn ? 'Goals & Action Plans' : 'เป้าหมาย & Action Plan',
        subtitle: isEn
          ? 'Manage goals across dimensions and log daily progress'
          : 'จัดการเป้าหมายทุกมิติและบันทึกความคืบหน้า',
        keywords: ['เป้าหมาย', 'goal', 'progress', 'tracker', 'มิติ'],
        widgetId: 'dailyTrackers',
        action: () => onNavigateTab('goals'),
      },
      {
        id: 'card-finance',
        title: isEn ? 'Finance & Savings Summary' : 'สรุปการเงิน & บันทึกรายรับ-จ่าย',
        subtitle: isEn
          ? 'Savings, expenses, and income for the selected period'
          : 'ออมเงิน รายจ่าย รายรับประจำช่วงเวลา',
        keywords: ['การเงิน', 'เงิน', 'ออมเงิน', 'รายจ่าย', 'finance', 'money'],
        widgetId: 'finance',
        action: () => scrollToWidgetOrFallback('finance', () => onNavigateTab('planner')),
      },
      {
        id: 'card-weekly',
        title: isEn ? 'Weekly Insights (7-Day Charts)' : 'Weekly Insights (กราฟแนวโน้ม 7 วัน)',
        subtitle: isEn
          ? '7-day mood, habits, and 6 life dimensions balance'
          : 'สรุปแนวโน้มอารมณ์ กิจวัตร และ 6 มิติชีวิต',
        keywords: ['weekly', 'insights', 'กราฟ', 'สรุปสัปดาห์', 'สถิติ'],
        widgetId: 'weeklyInsights',
        action: () => scrollToWidgetOrFallback('weeklyInsights'),
      },
      {
        id: 'card-milestones',
        title: isEn ? 'Milestones & Reward Coins' : 'Milestones & เหรียญความสำเร็จ',
        subtitle: isEn
          ? 'Earned badges and reward coins for cat room toys'
          : 'ความสำเร็จสะสมและป้ายรางวัลที่ปลดล็อค',
        keywords: ['milestone', 'เหรียญ', 'รางวัล', 'ความสำเร็จ', 'streak', 'coin'],
        widgetId: 'milestones',
        action: () => scrollToWidgetOrFallback('milestones'),
      },
      {
        id: 'card-settings',
        title: isEn
          ? 'Settings · Language · Theme · Layout'
          : 'ตั้งค่า · ภาษา · ธีมสี · ซ่อน/แสดงการ์ด',
        subtitle: isEn
          ? 'Switch language, accent color, export data, and app lock'
          : 'เลือกภาษา ธีมสี ส่งออกข้อมูล และล็อกความเป็นส่วนตัว',
        keywords: ['ตั้งค่า', 'settings', 'ธีม', 'ภาษา', 'export', 'ซ่อนการ์ด'],
        action: () => onOpenSettings?.(),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [auspicious.dayNameTh, auspicious.dayNameEn, searchQuery, isEn]
  );

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const matchedCards = q
      ? cardShortcuts.filter(
          (c) =>
            c.title.toLowerCase().includes(q) ||
            c.subtitle.toLowerCase().includes(q) ||
            c.keywords.some((k) => k.toLowerCase().includes(q))
        )
      : cardShortcuts.slice(0, 5);

    const matchedGoals = q
      ? orderedGoals.filter(
          (g) =>
            g.title.toLowerCase().includes(q) ||
            DIMENSION_MAP[g.dimension].labelTh.toLowerCase().includes(q) ||
            g.actionPlanTitle.toLowerCase().includes(q)
        )
      : [];

    const allFolders = Array.from(
      new Set([
        ...state.customFolders,
        ...state.bujoEntries.map((e) => e.folder || 'หน้าหลัก'),
      ])
    );
    const matchedFolders = q
      ? allFolders.filter((f) => f.toLowerCase().includes(q))
      : allFolders.slice(0, 6);

    const matchedNotes = [...state.bujoEntries]
      .filter((e) => {
        if (!q) return true;
        const cleanQ = q.replace(/^#/, '');
        const tagHit = (e.tags || []).some(
          (tg) =>
            tg.toLowerCase().includes(cleanQ) ||
            getTagLabel(tg, 'en').toLowerCase().includes(cleanQ) ||
            `#${tg.toLowerCase()}`.includes(q)
        );
        return (
          e.content.toLowerCase().includes(q) ||
          e.topic.toLowerCase().includes(q) ||
          (e.folder || '').toLowerCase().includes(q) ||
          e.date.includes(q) ||
          tagHit
        );
      })
      .sort((a, b) => {
        if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
        return b.date.localeCompare(a.date);
      })
      .slice(0, q ? 8 : 4);

    return { matchedCards, matchedGoals, matchedFolders, matchedNotes };
  }, [searchQuery, cardShortcuts, orderedGoals, state.customFolders, state.bujoEntries]);

  const DAILY_ONLY_WIDGETS: DashboardWidgetId[] = ['weather', 'auspiciousColors', 'tarot'];

  // Period-aware widget filtering: hide daily-only cards (weather, lucky colors, daily tarot) in week/month/year views
  const visibleWidgets = state.dashboardConfig.filter((w) => {
    if (!w.visible) return false;
    if (dashPeriod !== 'day' && DAILY_ONLY_WIDGETS.includes(w.id)) return false;
    return true;
  });

  // Older-sister caring coach prompt (2-3d recovery / 7d progressive scaling / 21d SMART goal)
  const goalCoachPrompt = useMemo(
    () => getGoalCoachPrompt(state.goals, state.dailyLogs, todayKey),
    [state.goals, state.dailyLogs, todayKey]
  );

  // Full Month Calendar grid cells for Monthly Mood Calendar
  const monthMoodCalendar = useMemo(() => {
    const year = todayDate.getFullYear();
    const month = todayDate.getMonth();
    const firstDow = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: (null | { day: number; dateKey: string; score?: 1 | 2 | 3 | 4 | 5 })[] = [];
    for (let i = 0; i < firstDow; i++) cells.push(null);
    for (let day = 1; day <= daysInMonth; day++) {
      const dateKey = formatLocalDateKey(new Date(year, month, day));
      cells.push({
        day,
        dateKey,
        score: state.dailyLogs[dateKey]?.moodScore,
      });
    }
    return {
      monthLabel: todayDate.toLocaleDateString(isEn ? 'en-US' : 'th-TH', {
        month: 'long',
        year: 'numeric',
      }),
      cells,
    };
  }, [todayKey, state.dailyLogs, isEn]);

  const getWidgetSpanClass = (widgetId: DashboardWidgetId): string => {
    switch (widgetId) {
      case 'weather':
      case 'auspiciousColors':
      case 'tarot':
        return 'lg:col-span-4';
      case 'mood':
        return dashPeriod === 'month' ? 'lg:col-span-6' : 'lg:col-span-4';
      case 'dailyTrackers':
        return dashPeriod === 'month' ? 'lg:col-span-6' : 'lg:col-span-5';
      case 'cats':
      case 'finance':
      case 'reminders':
      case 'calendarEmail':
        return 'lg:col-span-3';
      case 'dimensions':
      case 'milestones':
      case 'weeklyInsights':
        return 'lg:col-span-12';
    }
  };

  const renderWidgetInner = (widgetId: DashboardWidgetId): React.ReactNode => {
    switch (widgetId) {
      case 'weather':
        return (
          <section className="h-full bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-4 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <CloudSun className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                <h2 className="text-sm font-semibold truncate">{t.weatherTitle}</h2>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  loadWeather();
                }}
                aria-label="รีเฟรชสภาพอากาศ"
                className="p-1.5 rounded-lg text-[#5E6B63] hover:bg-black/5 dark:hover:bg-white/10"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${weatherLoading ? 'animate-spin' : ''}`} />
              </button>
            </div>

            {weather ? (
              <div className="space-y-2">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-2xl font-mono-num font-semibold tracking-tight">
                    {weather.temperatureC}°C
                  </span>
                  <span className="text-xs font-medium text-[#2F6B4F] dark:text-[#7AC49D] truncate">
                    {weather.conditionTh}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                  <span className="truncate">{weather.locationLabel}</span>
                  <span className="inline-flex items-center gap-1 font-mono-num">
                    <Droplets className="w-3 h-3" />
                    {weather.humidityPercent}%
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono-num">
                    <Wind className="w-3 h-3" />
                    {weather.windKmh} km/h
                  </span>
                </div>
              </div>
            ) : weatherError ? (
              <div className="text-xs text-rose-600 dark:text-rose-400">{weatherError}</div>
            ) : (
              <div className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
                {isEn ? 'Updating live weather...' : 'กำลังอัปเดตสภาพอากาศล่าสุด...'}
              </div>
            )}

            <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] pt-2 border-t border-black/6 dark:border-white/8 truncate">
              {getThaiFullDate(todayDate, state.language)}
            </div>
          </section>
        );

      case 'auspiciousColors':
        return (
          <section className="h-full bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-4 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Palette className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                <h2 className="text-sm font-semibold truncate">{t.auspiciousColorsTitle}</h2>
              </div>
              <span className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] shrink-0">
                {isEn ? auspicious.dayNameEn : auspicious.dayNameTh}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="space-y-1">
                <div className="text-[10px] text-[#5E6B63] dark:text-[#98A69D]">
                  {isEn ? 'Work' : 'การงาน'}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {auspicious.luckyWork.map((c) => (
                    <span key={c.name} className="inline-flex items-center gap-1 text-[11px]">
                      <span
                        className="w-3 h-3 rounded-full border border-black/15 shrink-0"
                        style={{ backgroundColor: c.hex }}
                      />
                      <span>{isEn ? c.nameEn || c.name : c.name}</span>
                    </span>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <div className="text-[10px] text-[#5E6B63] dark:text-[#98A69D]">
                  {isEn ? 'Wealth' : 'การเงิน'}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {auspicious.luckyWealth.map((c) => (
                    <span key={c.name} className="inline-flex items-center gap-1 text-[11px]">
                      <span
                        className="w-3 h-3 rounded-full border border-black/15 shrink-0"
                        style={{ backgroundColor: c.hex }}
                      />
                      <span>{isEn ? c.nameEn || c.name : c.name}</span>
                    </span>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <div className="text-[10px] text-[#5E6B63] dark:text-[#98A69D]">
                  {isEn ? 'Love / Charm' : 'เมตตา/ความรัก'}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {auspicious.luckyLove.map((c) => (
                    <span key={c.name} className="inline-flex items-center gap-1 text-[11px]">
                      <span
                        className="w-3 h-3 rounded-full border border-black/15 shrink-0"
                        style={{ backgroundColor: c.hex }}
                      />
                      <span>{isEn ? c.nameEn || c.name : c.name}</span>
                    </span>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <div className="text-[10px] text-[#5E6B63] dark:text-[#98A69D]">
                  {isEn ? 'Avoid' : 'ควรเลี่ยง'}
                </div>
                <span className="inline-flex items-center gap-1 text-[11px]">
                  <span
                    className="w-3 h-3 rounded-full border border-black/15 shrink-0"
                    style={{ backgroundColor: auspicious.avoid.hex }}
                  />
                  <span>{isEn ? auspicious.avoid.nameEn || auspicious.avoid.name : auspicious.avoid.name}</span>
                </span>
              </div>
            </div>
          </section>
        );

      case 'tarot':
        return (
          <section
            onClick={() => {
              if (!isClickSuppressed()) onOpenTarotDirect();
            }}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                if (!isClickSuppressed()) onOpenTarotDirect();
              }
            }}
            className="h-full bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 hover:border-[#2F6B4F] transition-colors rounded-3xl p-4 flex flex-col justify-between gap-2.5 cursor-pointer text-left"
          >
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Sparkles className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                  <h2 className="text-sm font-semibold truncate">{t.tarotTitle}</h2>
                </div>
                <span className="text-[11px] text-[#2F6B4F] dark:text-[#7AC49D] font-medium shrink-0">
                  {isEn ? '78 cards' : '78 ใบ'}
                </span>
              </div>
              {todayTarotCard ? (
                <div>
                  <div className="text-xs font-display font-semibold">{todayTarotCard.n}</div>
                  <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] line-clamp-2 mt-0.5">
                    {isEn ? todayTarotCard.generalEn : todayTarotCard.generalTh}
                  </p>
                </div>
              ) : (
                <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] leading-relaxed">
                  {isEn
                    ? 'Tap to draw your daily Saturday Sister tarot card right away'
                    : 'แตะการ์ดนี้เพื่อสุ่มเปิดไพ่ Saturday Sister วันละใบได้ทันที'}
                </p>
              )}
            </div>
            <div className="flex items-center justify-between text-xs font-medium text-[#2F6B4F] dark:text-[#7AC49D] pt-2 border-t border-black/6 dark:border-white/8">
              <span>
                {todayTarotCard
                  ? isEn
                    ? 'Tap for full reading'
                    : 'แตะเพื่ออ่านคำทำนายเต็ม'
                  : isEn
                  ? "Tap to draw today's card"
                  : 'แตะเพื่อเปิดไพ่วันนี้'}
              </span>
              <ChevronRight className="w-4 h-4" />
            </div>
          </section>
        );

      case 'mood': {
        const todayMoodMeta = todayLog.moodScore ? MOOD_META[todayLog.moodScore] : null;
        const todayActs = (todayLog.activities || [])
          .map((id) => getActivityById(id, state.customActivities))
          .filter((a): a is NonNullable<typeof a> => Boolean(a));

        return (
          <section
            onClick={() => {
              if (!isClickSuppressed()) onOpenMoodModal();
            }}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                if (!isClickSuppressed()) onOpenMoodModal();
              }
            }}
            className="h-full bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 hover:border-[#2F6B4F] transition-colors rounded-3xl p-4 flex flex-col justify-between gap-3 cursor-pointer text-left"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h2 className="text-base font-semibold truncate">
                  {t.moodColorTitle} ({dashPeriod === 'month' ? monthMoodCalendar.monthLabel : periodLabel})
                </h2>
                <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                  {moodOverview.totalLogged > 0
                    ? isEn
                      ? `${moodOverview.totalLogged} days · Avg ${moodOverview.avgScore}/5`
                      : `${moodOverview.totalLogged} วัน · เฉลี่ย ${moodOverview.avgScore}/5`
                    : isEn
                    ? "Tap to log today's mood & activities"
                    : 'แตะการ์ดเพื่อบันทึกอารมณ์และกิจกรรมวันนี้'}
                </p>
              </div>
              {todayMoodMeta && (
                <div
                  className="flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-xl border-2 shrink-0"
                  style={{
                    borderColor: todayMoodMeta.colorHex,
                    backgroundColor: `${todayMoodMeta.colorHex}1C`,
                  }}
                >
                  <span className="text-base leading-none" aria-hidden="true">
                    {todayMoodMeta.emoji}
                  </span>
                  <span>{isEn ? todayMoodMeta.shortEn : todayMoodMeta.shortTh}</span>
                </div>
              )}
            </div>

            <div className="space-y-2.5">
              {/* Period Mood Color Distribution Bar */}
              <div className="h-3 w-full rounded-full overflow-hidden flex bg-black/6 dark:bg-white/10">
                {moodOverview.totalLogged > 0 ? (
                  ([5, 4, 3, 2, 1] as const).map((score) => {
                    const cnt = moodOverview.counts[score];
                    if (cnt === 0) return null;
                    const widthPct = (cnt / moodOverview.totalLogged) * 100;
                    return (
                      <div
                        key={score}
                        style={{
                          width: `${widthPct}%`,
                          backgroundColor: MOOD_META[score].colorHex,
                        }}
                        title={`${MOOD_META[score].emoji} ${
                          isEn ? MOOD_META[score].labelEn : MOOD_META[score].labelTh
                        }: ${cnt} ${isEn ? 'days' : 'วัน'}`}
                      />
                    );
                  })
                ) : (
                  <div className="w-full h-full bg-black/5 dark:bg-white/5" />
                )}
              </div>

              {/* Monthly View -> Full Calendar Grid with Color-Framed Emojis */}
              {dashPeriod === 'month' ? (
                <div className="space-y-2">
                  <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-medium text-[#5E6B63] dark:text-[#98A69D]">
                    {(isEn
                      ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
                      : ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส']
                    ).map((d) => (
                      <span key={d}>{d}</span>
                    ))}
                  </div>
                  <div className="grid grid-cols-7 gap-1">
                    {monthMoodCalendar.cells.map((cell, idx) => {
                      if (!cell) return <div key={`empty-${idx}`} className="h-8" />;
                      const meta = cell.score ? MOOD_META[cell.score] : null;
                      const isToday = cell.dateKey === todayKey;
                      return (
                        <div
                          key={cell.dateKey}
                          title={`${cell.dateKey}: ${
                            meta
                              ? `${meta.emoji} ${isEn ? meta.labelEn : meta.labelTh}`
                              : isEn
                              ? 'Not logged'
                              : 'ยังไม่บันทึก'
                          }`}
                          className={`h-8 rounded-xl border-2 flex flex-col items-center justify-center leading-none ${
                            isToday ? 'ring-1 ring-[#1A2620] dark:ring-white' : ''
                          }`}
                          style={{
                            borderColor: meta ? meta.colorHex : 'rgba(128,128,128,0.16)',
                            backgroundColor: meta ? `${meta.colorHex}22` : 'transparent',
                          }}
                        >
                          {meta ? (
                            <span className="text-sm leading-none" aria-hidden="true">
                              {meta.emoji}
                            </span>
                          ) : (
                            <span className="text-[10px] font-mono-num text-[#5E6B63] dark:text-[#98A69D]">
                              {cell.day}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  {/* Color Legend Counts for Month */}
                  <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[10px] text-[#5E6B63] dark:text-[#98A69D]">
                    {([5, 4, 3, 2, 1] as const).map((score) => {
                      const meta = MOOD_META[score];
                      const count = moodOverview.counts[score];
                      return (
                        <span key={score} className="inline-flex items-center gap-1 font-mono-num">
                          <span
                            className="w-4 h-4 rounded-full border-2 flex items-center justify-center text-[9px]"
                            style={{
                              borderColor: meta.colorHex,
                              backgroundColor: `${meta.colorHex}20`,
                            }}
                          >
                            {meta.emoji}
                          </span>
                          <span>{count}</span>
                        </span>
                      );
                    })}
                  </div>
                </div>
              ) : (
                /* Day / Week / Year Color-Framed Mood Emoji Tiles */
                <div className="flex flex-wrap gap-1.5">
                  {moodOverview.entries.slice(-14).map((item) => {
                    const meta = item.score ? MOOD_META[item.score] : null;
                    return (
                      <div
                        key={item.date}
                        title={`${item.date}: ${
                          meta
                            ? `${meta.emoji} ${isEn ? meta.labelEn : meta.labelTh}`
                            : isEn
                            ? 'Not logged'
                            : 'ยังไม่ได้บันทึก'
                        }`}
                        className="w-7 h-7 rounded-xl border-2 flex items-center justify-center text-xs"
                        style={{
                          backgroundColor: meta ? `${meta.colorHex}24` : 'transparent',
                          borderColor: meta ? meta.colorHex : 'rgba(128,128,128,0.18)',
                        }}
                      >
                        {meta ? (
                          <span aria-hidden="true">{meta.emoji}</span>
                        ) : (
                          <span className="text-[9px] font-mono-num text-[#5E6B63]">
                            {Number(item.date.slice(-2))}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Today's Topic-Colored Emoji Activities Preview */}
              {todayActs.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[11px]">
                  {todayActs.slice(0, 6).map((act) => {
                    const catMeta = ACTIVITY_CATEGORY_META[act.category] || ACTIVITY_CATEGORY_META.routine;
                    return (
                      <span
                        key={act.id}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border font-medium"
                        style={{
                          borderColor: `${catMeta.colorHex}55`,
                          backgroundColor: `${catMeta.colorHex}16`,
                          color: catMeta.colorHex,
                        }}
                      >
                        <span aria-hidden="true">{act.emoji}</span>
                        <span>{isEn ? act.labelEn || act.labelTh : act.labelTh}</span>
                      </span>
                    );
                  })}
                  {todayActs.length > 6 && (
                    <span className="font-mono-num text-[#5E6B63]">+{todayActs.length - 6}</span>
                  )}
                </div>
              )}
            </div>

            <div className="pt-2 border-t border-black/6 dark:border-white/8 flex items-center justify-between text-[11px]">
              <span className="text-[#5E6B63] dark:text-[#98A69D]">
                {isEn
                  ? `Sleep ${todayLog.sleepHours ?? 7.2}h`
                  : `นอน ${todayLog.sleepHours ?? 7.2} ชม. (${todayLog.sleepQuality || 'ดี'})`}
              </span>
              <span className="text-[#2F6B4F] dark:text-[#7AC49D] font-medium inline-flex items-center gap-0.5">
                <span>{isEn ? 'Log mood' : 'แตะเพื่อบันทึกอารมณ์'}</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </span>
            </div>
          </section>
        );
      }

      case 'dailyTrackers':
        return (
          <section className="h-full bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-4 space-y-3 flex flex-col">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold">{t.dailyTrackerTitle}</h2>
                <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                  {isEn
                    ? 'Tap any goal to view details & log progress'
                    : 'เรียงตามเป้าแรกและจัดกลุ่มมิติเดียวกัน · แตะที่เป้าหมายเพื่อบันทึกความคืบหน้า'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!isClickSuppressed()) onNavigateTab('goals');
                }}
                className="text-xs font-medium text-[#2F6B4F] dark:text-[#7AC49D] flex items-center gap-1 min-h-[36px] px-2 shrink-0"
              >
                <span>{t.viewAll}</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {orderedGoals.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center py-6 space-y-2">
                <p className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
                  ยังไม่มีเป้าหมาย กดปุ่ม + มุมขวาล่างเพื่อสร้างเป้าหมายแรก
                </p>
              </div>
            ) : (
              <div className="divide-y divide-black/6 dark:divide-white/8">
                {orderedGoals.map((goal) => {
                  const todayVal = todayLog.goalProgress[goal.id] || 0;
                  const dailyPct = Math.min(
                    100,
                    Math.round((todayVal / Math.max(1, goal.dailyTarget)) * 100)
                  );
                  const totalPct = Math.min(
                    100,
                    Math.round((goal.currentProgress / Math.max(1, goal.totalTarget)) * 100)
                  );
                  const dim = DIMENSION_MAP[goal.dimension];
                  const linkedCat = state.cats.find((c) => c.goalId === goal.id);
                  const isCatUnlocked = linkedCat ? linkedCat.unlocked : goal.currentProgress > 0;

                  return (
                    <button
                      key={goal.id}
                      type="button"
                      onClick={() => {
                        if (!isClickSuppressed()) onSelectGoalDetail(goal);
                      }}
                      className="w-full py-2.5 first:pt-0 last:pb-0 text-left space-y-1.5 group hover:bg-[#FAF8F4]/80 dark:hover:bg-white/5 rounded-xl px-1.5 -mx-1.5 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 text-[11px] text-[#5E6B63] dark:text-[#98A69D] truncate">
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: dim.accentHex }}
                            />
                            <span className="font-medium" style={{ color: dim.accentHex }}>
                              {isEn ? dim.labelEn : dim.labelTh}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="truncate">
                              {isCatUnlocked
                                ? linkedCat?.name ||
                                  (isEn ? CAT_COATS[goal.catCoat].nameEn : CAT_COATS[goal.catCoat].nameTh)
                                : isEn
                                ? 'Mystery Cat'
                                : 'แมวปริศนา'}
                            </span>
                          </div>
                          <div className="text-xs sm:text-sm font-semibold truncate group-hover:text-[#2F6B4F] dark:group-hover:text-[#7AC49D] transition-colors">
                            {goal.title}
                          </div>
                        </div>

                        <div className="text-right shrink-0 flex items-center gap-1.5">
                          <div>
                            <div className="text-xs font-mono-num font-semibold">
                              {dailyPct}%
                            </div>
                            <div className="text-[10px] font-mono-num text-[#5E6B63] dark:text-[#98A69D]">
                              {isEn ? `Total ${totalPct}%` : `รวม ${totalPct}%`}
                            </div>
                          </div>
                          <ChevronRight className="w-4 h-4 text-[#5E6B63] group-hover:translate-x-0.5 transition-transform" />
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-[11px] font-mono-num text-[#5E6B63] dark:text-[#98A69D]">
                        <span>
                          {isEn ? 'Today' : 'วันนี้'}{' '}
                          {todayVal.toLocaleString(isEn ? 'en-US' : 'th-TH')} /{' '}
                          {goal.dailyTarget.toLocaleString(isEn ? 'en-US' : 'th-TH')} {goal.unit}
                        </span>
                        {isCatUnlocked && linkedCat && (
                          <span className="text-[#C26D27]">
                            {isEn ? 'Food' : 'อาหาร'} {linkedCat.foodUnits ?? 0}
                          </span>
                        )}
                      </div>

                      <div className="h-1.5 w-full rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${dailyPct}%`,
                            backgroundColor: dim.accentHex,
                          }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        );

      case 'cats': {
        const totalCats = state.cats.length;
        const catSize = totalCats > 6 ? 40 : totalCats > 3 ? 48 : 56;
        return (
          <section
            onClick={() => {
              if (!isClickSuppressed()) onNavigateTab('garden');
            }}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                if (!isClickSuppressed()) onNavigateTab('garden');
              }
            }}
            className="h-full bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 hover:border-[#2F6B4F] transition-colors rounded-3xl p-4 flex flex-col justify-between gap-3 cursor-pointer text-left overflow-hidden"
          >
            <div>
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold">
                  {t.catHouseTitle} ({totalCats})
                </h2>
                <span className="text-xs font-mono-num text-[#C26D27] font-semibold flex items-center gap-1">
                  <Fish className="w-3.5 h-3.5" />
                  <span>{state.foodUnits}</span>
                </span>
              </div>
              <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] truncate">
                {isEn
                  ? 'Tap to visit the living room & feed your cats'
                  : 'แตะเพื่อเข้าห้องนั่งเล่นและให้อาหารน้องแมว'}
              </p>
            </div>

            <div className="rounded-2xl overflow-hidden isolate bujo-dots bg-[#FAF6EC] dark:bg-[#111A15] border border-black/6 dark:border-white/8 p-2 flex flex-wrap items-center justify-center gap-x-2 gap-y-2 min-h-[108px]">
              {state.cats.map((cat) => {
                const stage = getCatStageInfo(cat.xp).stage;
                const chubby = isCatChubby(cat);
                const anim = cat.fullness < 35 ? 'hungry' : 'idle';
                return (
                  <div
                    key={cat.id}
                    title={
                      cat.unlocked
                        ? isEn
                          ? `${cat.name} · Exclusive food: ${cat.foodUnits ?? 0}`
                          : `${cat.name} · อาหารเฉพาะตัว ${cat.foodUnits ?? 0} หน่วย`
                        : isEn
                        ? 'Log progress to unlock'
                        : 'รอเริ่มเป้าเพื่อปลดล็อค'
                    }
                    className="flex flex-col items-center overflow-hidden"
                  >
                    <CatSvg
                      coat={cat.coat}
                      stage={stage}
                      animState={anim}
                      chubby={chubby}
                      locked={!cat.unlocked}
                      size={catSize}
                    />
                    <span className="text-[10px] font-medium truncate max-w-[60px]">
                      {cat.unlocked ? cat.name : isEn ? 'Locked' : 'รอปลดล็อค'}
                    </span>
                    {cat.unlocked && (
                      <span className="text-[9px] font-mono-num text-[#C26D27]">
                        {chubby ? (isEn ? 'Chubby · ' : 'อ้วน · ') : ''}
                        {cat.foodUnits ?? 0}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-between text-xs font-medium text-[#2F6B4F] dark:text-[#7AC49D] pt-1">
              <span>{t.enterCatHouseBtn}</span>
              <ChevronRight className="w-4 h-4" />
            </div>
          </section>
        );
      }

      case 'finance':
        return (
          <section
            onClick={() => {
              if (!isClickSuppressed()) onNavigateTab('planner');
            }}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                if (!isClickSuppressed()) onNavigateTab('planner');
              }
            }}
            className="h-full bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 hover:border-[#2F6B4F] transition-colors rounded-3xl p-4 flex flex-col justify-between gap-2.5 cursor-pointer text-left"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">
                {t.financeTitle} ({periodLabel})
              </h3>
              <ChevronRight className="w-4 h-4 text-[#5E6B63]" />
            </div>
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-[#5E6B63] dark:text-[#98A69D]">{t.savingLabel}</span>
                <span className="font-mono-num font-semibold text-purple-700 dark:text-purple-300">
                  {formatMoney(financeSummary.saving)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#5E6B63] dark:text-[#98A69D]">{t.expenseLabel}</span>
                <span className="font-mono-num font-medium">
                  {formatMoney(financeSummary.expense)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#5E6B63] dark:text-[#98A69D]">{t.incomeLabel}</span>
                <span className="font-mono-num font-medium">
                  {formatMoney(financeSummary.income)}
                </span>
              </div>
            </div>
          </section>
        );

      case 'reminders':
        return (
          <section
            onClick={() => {
              if (!isClickSuppressed()) onOpenPlannerTarget({ horizon: 'notes' });
            }}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                if (!isClickSuppressed()) onOpenPlannerTarget({ horizon: 'notes' });
              }
            }}
            className="h-full bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 hover:border-[#2F6B4F] transition-colors rounded-3xl p-4 flex flex-col justify-between gap-2.5 cursor-pointer text-left"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold flex items-center gap-1.5">
                <Bell className="w-3.5 h-3.5 text-[#2F6B4F]" />
                <span>
                  {t.remindersTitle} ({activeReminders.length})
                </span>
              </h3>
              <ChevronRight className="w-4 h-4 text-[#5E6B63]" />
            </div>
            <div className="space-y-1.5 text-xs flex-1">
              {activeReminders.length === 0 ? (
                <p className="text-[#5E6B63] dark:text-[#98A69D]">
                  {isEn ? 'No scheduled note reminders' : 'ยังไม่มีโน้ตที่เปิดแจ้งเตือน'}
                </p>
              ) : (
                activeReminders.slice(0, 3).map((item) => (
                  <div key={item.id} className="flex items-center justify-between gap-2">
                    <span className="truncate">{item.content}</span>
                    <span className="font-mono-num text-[11px] text-[#C26D27] shrink-0">
                      {(item.reminderDate || item.date).slice(5)} {item.reminderTime || '09:00'}
                    </span>
                  </div>
                ))
              )}
            </div>
          </section>
        );

      case 'calendarEmail':
        return (
          <section
            onClick={() => {
              if (!isClickSuppressed()) onNavigateTab('planner');
            }}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                if (!isClickSuppressed()) onNavigateTab('planner');
              }
            }}
            className="h-full bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 hover:border-[#2F6B4F] transition-colors rounded-3xl p-4 flex flex-col justify-between gap-2.5 cursor-pointer text-left"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">{t.calendarEmailTitle}</h3>
              <ChevronRight className="w-4 h-4 text-[#5E6B63]" />
            </div>
            <div className="space-y-1.5 text-xs">
              <div className="flex items-center gap-2">
                <Calendar className="w-3.5 h-3.5 text-[#2F6B4F] shrink-0" />
                <span className="truncate">
                  {isEn
                    ? `${todayEvents.length} events today`
                    : `วันนี้มี ${todayEvents.length} กิจกรรม`}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Mail className="w-3.5 h-3.5 text-[#2F6B4F] shrink-0" />
                <span className="truncate">
                  {state.emailAccounts.length > 0
                    ? isEn
                      ? `${state.emailAccounts.length} accounts connected`
                      : `เชื่อม ${state.emailAccounts.length} บัญชี (${state.emailAccounts
                          .map((a) => (a.role === 'work' ? 'งาน' : 'ส่วนตัว'))
                          .join(' / ')})`
                    : isEn
                    ? 'No email connected'
                    : 'ยังไม่เชื่อมบัญชีอีเมล'}
                </span>
              </div>
              {todayOpenTasks[0] && (
                <div className="flex items-center gap-2 text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{todayOpenTasks[0].content}</span>
                </div>
              )}
            </div>
          </section>
        );

      case 'dimensions':
        return (
          <section className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold">
                {t.activeDimensionsTitle} ({activeDimensionStats.length} · {periodLabel})
              </h2>
              <button
                type="button"
                onClick={() => {
                  if (!isClickSuppressed()) onNavigateTab('goals');
                }}
                className="text-xs font-medium text-[#2F6B4F] dark:text-[#7AC49D] flex items-center gap-1 min-h-[36px] px-2"
              >
                <span>{t.viewAll}</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {activeDimensionStats.length === 0 ? (
              <div className="bg-white dark:bg-[#17211C] border border-dashed border-black/15 dark:border-white/15 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-sm text-[#5E6B63] dark:text-[#98A69D]">
                  {isEn
                    ? 'No goals created yet. Add your first goal to unlock summary charts and a companion cat.'
                    : 'ยังไม่มีเป้าหมายที่ตั้งไว้ เริ่มตั้งเป้าหมายแรกเพื่อแสดงผลสรุปและรับน้องแมวคู่ใจ'}
                </p>
                <button
                  type="button"
                  onClick={() => onOpenOnboarding()}
                  className="min-h-[44px] px-4 rounded-xl bg-[#2F6B4F] text-white text-xs font-medium shrink-0"
                >
                  + {t.addGoalBtn}
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {activeDimensionStats.map(({ dim, goalCount, catCount, progressPct }) => {
                  const radius = 17;
                  const circumference = 2 * Math.PI * radius;
                  const dashOffset = circumference - (progressPct / 100) * circumference;

                  return (
                    <button
                      key={dim.id}
                      type="button"
                      onClick={() => {
                        if (!isClickSuppressed()) onNavigateTab('goals');
                      }}
                      className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 hover:border-[#2F6B4F] transition-colors rounded-2xl px-4 py-3 flex items-center justify-between gap-3 text-left"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: dim.accentHex }}
                          />
                          <h3 className="text-sm font-semibold truncate">
                            {isEn ? dim.labelEn : dim.labelTh}
                          </h3>
                        </div>
                        <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] mt-0.5 truncate">
                          {isEn
                            ? `${goalCount} goals · ${catCount} cats · ${
                                state.cats.some((c) => c.dimension === dim.id && c.unlocked)
                                  ? CAT_COATS[dim.defaultCatCoat].nameEn
                                  : 'Locked cat'
                              }`
                            : `${goalCount} เป้าหมาย · แมว ${catCount} ตัว · ${
                                state.cats.some((c) => c.dimension === dim.id && c.unlocked)
                                  ? CAT_COATS[dim.defaultCatCoat].nameTh
                                  : 'รอปลดล็อคแมว'
                              }`}
                        </p>
                      </div>

                      <div className="relative w-11 h-11 shrink-0 flex items-center justify-center">
                        <svg className="w-11 h-11 -rotate-90" viewBox="0 0 42 42">
                          <circle
                            cx="21"
                            cy="21"
                            r={radius}
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="3.5"
                            className="text-black/8 dark:text-white/10"
                          />
                          <circle
                            cx="21"
                            cy="21"
                            r={radius}
                            fill="none"
                            stroke={dim.accentHex}
                            strokeWidth="3.5"
                            strokeLinecap="round"
                            strokeDasharray={circumference}
                            strokeDashoffset={dashOffset}
                          />
                        </svg>
                        <span className="absolute text-[10px] font-mono-num font-semibold">
                          {progressPct}%
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        );

      case 'milestones':
        return (
          <MilestonesSection
            state={state}
            onNavigateCatShop={() => onNavigateTab('garden')}
          />
        );

      case 'weeklyInsights':
        return (
          <WeeklyInsightsModule
            state={state}
            onNavigateTab={onNavigateTab}
            onOpenOnboarding={onOpenOnboarding}
          />
        );
    }
  };

  return (
    <div className="space-y-4">
      {/* Compact Top Assistant Hero + Global Period Switcher */}
      <section
        data-tour="dashboard-assistant"
        className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-4 sm:p-5 space-y-3.5"
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3.5">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-2xl overflow-hidden border border-black/10 dark:border-white/15 shrink-0 bg-[#EFECE3]">
              {!avatarFailed ? (
                <img
                  src={SISTER_AVATAR_URL}
                  alt="พี่สาวผู้ช่วย Saturday Sister"
                  onError={() => setAvatarFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-[#2F6B4F]">
                  <PeriodIcon className="w-5 h-5" />
                </div>
              )}
            </div>
            <div className="min-w-0 space-y-0.5">
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                <PeriodIcon className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D]" />
                <span>{isEn ? 'Caring Sister Assistant' : 'พี่สาวผู้ช่วยที่ใส่ใจ'}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num text-[#C26D27] font-medium">
                  {isEn ? 'Cat food' : 'อาหารแมว'}{' '}
                  {state.foodUnits.toLocaleString(isEn ? 'en-US' : 'th-TH')}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num">
                  {state.points.toLocaleString(isEn ? 'en-US' : 'th-TH')} {isEn ? 'pts' : 'แต้ม'}
                </span>
              </div>
              <h1 className="text-lg sm:text-xl font-semibold text-balance leading-snug truncate">
                {greetingHeading}
              </h1>
              <p className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
                {isEn
                  ? `${todayOpenTasks.length} open tasks · ${todayEvents.length} events · ${activeReminders.length} note reminders`
                  : `วันนี้ ${todayOpenTasks.length} งานค้าง · ${todayEvents.length} กิจกรรม · แจ้งเตือนโน้ต ${activeReminders.length} รายการ`}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onOpenTimeAssistant(currentPeriod)}
              className="min-h-[42px] px-4 rounded-xl bg-[#2F6B4F] text-white text-xs sm:text-sm font-medium hover:bg-[#25573F] transition-colors whitespace-nowrap"
            >
              {t.talkToAssistant}
            </button>
          </div>
        </div>

        {/* Period Switcher (No "จัดลำดับหน้า" button — long-press 2s on any card to reorder!) */}
        <div className="pt-3 border-t border-black/6 dark:border-white/8 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 overflow-x-auto">
            <span className="text-xs font-medium text-[#5E6B63] dark:text-[#98A69D] whitespace-nowrap">
              {t.summaryPeriodLabel}
            </span>
            <div className="inline-flex rounded-xl bg-[#FAF8F4] dark:bg-white/5 p-1 border border-black/8 dark:border-white/10">
              {DASHBOARD_PERIODS.map((p) => {
                const active = dashPeriod === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setDashPeriod(p.id)}
                    className={`min-h-[34px] px-3 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                      active
                        ? 'bg-[#2F6B4F] text-white'
                        : 'text-[#5E6B63] dark:text-[#98A69D] hover:text-[#1A2620] dark:hover:text-white'
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
          </div>

          <span className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
            {isEn
              ? 'Hold any card 2s to drag & reorder'
              : 'แตะค้าง 2 วิ ที่การ์ดเพื่อเลื่อนจัดลำดับ'}
          </span>
        </div>
      </section>

      {/* Top Global Search Bar (Notes, Folders, Goals & Cards/Windows like ไพ่ประจำวัน, สีประจำวัน) */}
      <div ref={searchContainerRef} className="relative z-20">
        <div className="flex items-center gap-2 bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/12 focus-within:border-[#2F6B4F] rounded-2xl px-3.5 py-1.5 transition-colors">
          <button
            type="button"
            onClick={() => {
              setSearchOpen(true);
              searchInputRef.current?.focus();
            }}
            aria-label="ค้นหาโน้ต โฟลเดอร์ หรือการ์ด"
            className="min-h-[38px] min-w-[34px] flex items-center justify-center text-[#2F6B4F] dark:text-[#7AC49D] shrink-0"
          >
            <Search className="w-4 h-4" />
          </button>
          <input
            ref={searchInputRef}
            type="search"
            value={searchQuery}
            onFocus={() => setSearchOpen(true)}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setSearchOpen(true);
            }}
            placeholder={
              isEn
                ? 'Search notes, #tags, To-Do, or cards (Tarot, Lucky Colors, Weather)...'
                : 'ค้นหาโน้ตย้อนหลัง, #แท็ก, To-Do หรือการ์ด เช่น ไพ่ประจำวัน, สีประจำวัน...'
            }
            className="flex-1 min-w-0 bg-transparent text-sm py-2 focus:outline-none placeholder:text-[#5E6B63]/80 dark:placeholder:text-[#98A69D]/75"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                searchInputRef.current?.focus();
              }}
              aria-label="ล้างคำค้นหา"
              className="p-1.5 rounded-lg text-[#5E6B63] hover:bg-black/5 dark:hover:bg-white/10"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Live Search Overlay (Notes Library + Cards/Windows) */}
        {searchOpen && (
          <div className="absolute left-0 right-0 mt-2 bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/15 rounded-3xl shadow-2xl p-4 max-h-[70vh] overflow-y-auto space-y-4">
            {/* Cards & Windows */}
            {searchResults.matchedCards.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold text-[#5E6B63] dark:text-[#98A69D] px-1">
                  {isEn ? 'Quick Cards & Windows' : 'หน้าต่างและการ์ดด่วน'}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {searchResults.matchedCards.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setSearchOpen(false);
                        item.action();
                      }}
                      className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-2xl bg-[#FAF8F4] dark:bg-white/5 hover:border-[#2F6B4F] border border-black/6 dark:border-white/8 text-left transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">{item.title}</div>
                        <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] truncate">
                          {item.subtitle}
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Matching Goals */}
            {searchResults.matchedGoals.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold text-[#5E6B63] dark:text-[#98A69D] px-1">
                  {isEn
                    ? `Goals (${searchResults.matchedGoals.length})`
                    : `เป้าหมาย (${searchResults.matchedGoals.length})`}
                </div>
                <div className="space-y-1">
                  {searchResults.matchedGoals.map((goal) => (
                    <button
                      key={goal.id}
                      type="button"
                      onClick={() => {
                        setSearchOpen(false);
                        onSelectGoalDetail(goal);
                      }}
                      className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl hover:bg-[#FAF8F4] dark:hover:bg-white/5 text-left"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Target
                          className="w-3.5 h-3.5 shrink-0"
                          style={{ color: DIMENSION_MAP[goal.dimension].accentHex }}
                        />
                        <span className="text-xs font-medium truncate">{goal.title}</span>
                      </div>
                      <span className="text-[11px] font-mono-num text-[#5E6B63] shrink-0">
                        {isEn
                          ? DIMENSION_MAP[goal.dimension].labelEn
                          : DIMENSION_MAP[goal.dimension].labelTh}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Matching Folders */}
            {searchResults.matchedFolders.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold text-[#5E6B63] dark:text-[#98A69D] px-1">
                  {isEn ? 'Note Folders' : 'โฟลเดอร์โน้ต'}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {searchResults.matchedFolders.map((folder) => {
                    const count = state.bujoEntries.filter(
                      (e) => (e.folder || 'หน้าหลัก') === folder
                    ).length;
                    return (
                      <button
                        key={folder}
                        type="button"
                        onClick={() => {
                          setSearchOpen(false);
                          onOpenPlannerTarget({ horizon: 'notes', folder });
                        }}
                        className="min-h-[34px] px-3 rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 hover:border-[#2F6B4F] text-xs font-medium flex items-center gap-1.5"
                      >
                        <Folder className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D]" />
                        <span>{getFolderLabel(folder, state.language)}</span>
                        <span className="text-[10px] font-mono-num text-[#5E6B63]">({count})</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Matching Notes (Notes Library Preview) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between px-1">
                <span className="text-[11px] font-semibold text-[#5E6B63] dark:text-[#98A69D]">
                  {searchQuery.trim()
                    ? isEn
                      ? 'Matching Notes'
                      : 'โน้ตและบันทึกที่ตรงกัน'
                    : isEn
                    ? 'Recent Notes'
                    : 'โน้ตล่าสุดในคลัง'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setSearchOpen(false);
                    onOpenPlannerTarget({ horizon: 'notes', searchQuery });
                  }}
                  className="text-[11px] font-medium text-[#2F6B4F] dark:text-[#7AC49D] hover:underline"
                >
                  {isEn ? 'Open all notes →' : 'เปิดคลังโน้ตทั้งหมด →'}
                </button>
              </div>
              {searchResults.matchedNotes.length === 0 ? (
                <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] px-2 py-2">
                  {isEn
                    ? `No notes matching "${searchQuery}"`
                    : `ไม่พบโน้ตที่ตรงกับ "${searchQuery}"`}
                </p>
              ) : (
                <div className="divide-y divide-black/6 dark:divide-white/8">
                  {searchResults.matchedNotes.map((entry) => (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() => {
                        setSearchOpen(false);
                        onOpenPlannerTarget({
                          horizon: 'notes',
                          searchQuery: searchQuery.trim() || entry.content.slice(0, 18),
                          folder: entry.folder || 'หน้าหลัก',
                        });
                      }}
                      className="w-full py-2 px-2 flex items-center justify-between gap-2 hover:bg-[#FAF8F4] dark:hover:bg-white/5 rounded-xl text-left"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-medium truncate">{entry.content}</div>
                        <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] truncate">
                          {entry.date} · {getFolderLabel(entry.folder || 'หน้าหลัก', state.language)}
                          {entry.tags && entry.tags.length > 0 && (
                            <span className="text-[#2F6B4F] dark:text-[#7AC49D]">
                              {' · '}
                              {entry.tags.map((tg) => `#${getTagLabel(tg, state.language)}`).join(' ')}
                            </span>
                          )}
                        </div>
                      </div>
                      <ChevronRight className="w-3.5 h-3.5 text-[#5E6B63] shrink-0" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Reorder Mode Active Bar (Triggered by 2-second long-press on any card) */}
      {reorderMode && (
        <div className="sticky top-16 z-20 rounded-2xl bg-[#1A2620] text-white dark:bg-[#EDF2EE] dark:text-[#101714] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 shadow-lg">
          <div className="flex items-center gap-2 text-xs sm:text-sm font-medium">
            <GripVertical className="w-4 h-4 shrink-0" />
            <span>
              {isEn
                ? 'Reorder Mode — Drag cards or tap arrows to rearrange'
                : 'โหมดจัดลำดับการ์ด · ลากการ์ดเพื่อสลับตำแหน่ง หรือกดลูกศรเลื่อน'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setReorderMode(false);
              setDraggingWidgetId(null);
              setDragOverWidgetId(null);
            }}
            className="min-h-[34px] px-3.5 rounded-xl bg-[#2F6B4F] text-white text-xs font-semibold flex items-center gap-1"
          >
            <Check className="w-3.5 h-3.5" />
            <span>{isEn ? 'Done' : 'เสร็จสิ้น'}</span>
          </button>
        </div>
      )}

      {/* Caring Older-Sister Goal Coach Banner (Recovery / 7-Day Scaling / 21-Day SMART Goal) */}
      {goalCoachPrompt && (
        <section
          aria-label="ข้อความจากพี่สาวผู้ช่วย"
          className="rounded-3xl bg-[#F2F7F4] dark:bg-[#16241D] border border-[#2F6B4F]/25 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-3 min-w-0">
            <img
              src={SISTER_AVATAR_URL}
              alt="พี่สาวผู้ช่วย Saturday Sister"
              className="w-10 h-10 rounded-2xl object-cover border border-black/10 shrink-0"
            />
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-[#2F6B4F] dark:text-[#7AC49D]">
                {goalCoachPrompt.titleTh}
              </div>
              <p className="text-xs sm:text-sm leading-relaxed mt-0.5">
                “{goalCoachPrompt.messageTh}”
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                if (goalCoachPrompt.kind === 'recovery') {
                  onScaleGoalTarget?.(goalCoachPrompt.goal.id, 'mini_today');
                  onLogGoalProgress?.(goalCoachPrompt.goal.id, goalCoachPrompt.miniAmount);
                } else if (goalCoachPrompt.kind === 'scale_7d') {
                  onScaleGoalTarget?.(goalCoachPrompt.goal.id, 'up');
                } else if (goalCoachPrompt.kind === 'smart_21d') {
                  onEditGoal?.(goalCoachPrompt.goal);
                }
              }}
              className="min-h-[38px] px-3.5 rounded-xl bg-[#2F6B4F] text-white text-xs font-medium hover:bg-[#25573F] whitespace-nowrap"
            >
              {goalCoachPrompt.primaryLabelTh}
            </button>
            <button
              type="button"
              onClick={() => onDismissGoalCoach?.(goalCoachPrompt.goal.id)}
              className="min-h-[38px] px-3 rounded-xl bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/15 text-xs text-[#5E6B63] dark:text-[#98A69D] whitespace-nowrap"
            >
              {goalCoachPrompt.secondaryLabelTh}
            </button>
          </div>
        </section>
      )}

      {/* Assistant Challenge Prompt when any cat is chubby/overfed */}
      {chubbyCatsPrompt.length > 0 && (
        <section
          aria-label="ผู้ช่วยแนะนำปรับความท้าทายเป้าหมาย"
          className="rounded-3xl bg-[#FFF6E9] dark:bg-[#262015] border border-[#D9822B]/35 p-4 space-y-2.5"
        >
          {chubbyCatsPrompt.map((cat) => {
            const linkedGoal = state.goals.find((g) => g.id === cat.goalId);
            return (
              <div
                key={cat.id}
                className="flex flex-col md:flex-row md:items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-2xl bg-[#D9822B]/15 text-[#C26D27] flex items-center justify-center shrink-0">
                    <TrendingUp className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold text-[#C26D27]">
                      {isEn
                        ? `Assistant Note · ${cat.name} is getting chubby!`
                        : `คำถามจากผู้ช่วย · ${cat.name} เริ่มอ้วนตุ้ยนุ้ยแล้ว!`}
                    </div>
                    <p className="text-xs sm:text-sm font-medium mt-0.5 leading-snug">
                      {isEn ? (
                        <>
                          Your goal <strong>&ldquo;{linkedGoal?.title || cat.goalTitle}&rdquo;</strong>{' '}
                          has earned lots of treats. Ready to make it a bit more challenging?
                        </>
                      ) : (
                        <>
                          เป้าหมาย{' '}
                          <strong>&ldquo;{linkedGoal?.title || cat.goalTitle}&rdquo;</strong>{' '}
                          ให้รางวัลเยอะจนน้องอ้วนเลย อยากปรับเป้าหมายให้ท้าทายขึ้นอีกหน่อยไหม?
                        </>
                      )}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {linkedGoal && onChallengeGoalUpgrade && (
                    <button
                      type="button"
                      onClick={() => onChallengeGoalUpgrade(linkedGoal.id)}
                      className="min-h-[36px] px-3 rounded-xl bg-[#2F6B4F] text-white text-xs font-medium hover:bg-[#25573F]"
                    >
                      {isEn ? 'Boost +25%' : 'ท้าทายเพิ่ม +25%'}
                    </button>
                  )}
                  {linkedGoal && onEditGoal && (
                    <button
                      type="button"
                      onClick={() => onEditGoal(linkedGoal)}
                      className="min-h-[36px] px-3 rounded-xl bg-white dark:bg-[#17211C] border border-black/12 dark:border-white/15 text-xs font-medium"
                    >
                      {isEn ? 'Adjust Target' : 'ปรับเป้าเอง'}
                    </button>
                  )}
                  {onDismissChubbyChallenge && (
                    <button
                      type="button"
                      onClick={() => onDismissChubbyChallenge(cat.id)}
                      className="min-h-[36px] px-2.5 rounded-xl text-xs text-[#5E6B63] dark:text-[#98A69D] hover:bg-black/5 dark:hover:bg-white/5"
                    >
                      {isEn ? 'Skip today' : 'ข้ามวันนี้'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* Ordered & Visibility-Controlled Dashboard Widgets (Present -> Future) */}
      {visibleWidgets.length === 0 ? (
        <div className="bg-white dark:bg-[#17211C] border border-dashed border-black/15 dark:border-white/15 rounded-3xl p-8 text-center space-y-3">
          <p className="text-sm text-[#5E6B63] dark:text-[#98A69D]">
            {isEn
              ? 'All dashboard sections are currently hidden.'
              : 'คุณได้ซ่อนมุมมองทั้งหมดบนหน้า Dashboard ไว้'}
          </p>
          {onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="min-h-[42px] px-4 rounded-xl bg-[#2F6B4F] text-white text-xs font-medium"
            >
              {isEn ? 'Open Settings' : 'เปิดมุมมองหน้า Dashboard'}
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          {visibleWidgets.map((w, idx) => {
            const isHolding = holdingWidgetId === w.id;
            const isDragging = draggingWidgetId === w.id;
            const isDragOver = dragOverWidgetId === w.id;

            return (
              <div
                key={w.id}
                id={`widget-${w.id}`}
                data-widget-id={w.id}
                onPointerDown={(e) => handleWidgetPointerDown(w.id, e)}
                onPointerMove={handleWidgetPointerMove}
                onPointerUp={handleWidgetPointerUpOrLeave}
                onPointerCancel={handleWidgetPointerUpOrLeave}
                className={`${getWidgetSpanClass(w.id)} scroll-mt-20 relative transition-transform duration-150 ${
                  reorderMode ? 'select-none touch-none cursor-grab active:cursor-grabbing' : ''
                } ${
                  isDragging
                    ? 'scale-[0.98] opacity-75 ring-2 ring-[#2F6B4F] rounded-3xl z-10'
                    : isDragOver
                    ? 'ring-2 ring-dashed ring-[#2F6B4F]/70 rounded-3xl'
                    : reorderMode
                    ? 'ring-1 ring-[#2F6B4F]/40 rounded-3xl'
                    : ''
                }`}
              >
                {/* 2-Second Long-Press Charging Bar */}
                {isHolding && !reorderMode && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute top-0 left-5 right-5 h-1 rounded-full bg-[#2F6B4F]/15 overflow-hidden z-20"
                  >
                    <div
                      className="h-full bg-[#2F6B4F] origin-left"
                      style={{
                        animation: `longPressCharge ${LONG_PRESS_MS}ms linear forwards`,
                      }}
                    />
                  </div>
                )}

                {/* Reorder Controls Overlay when in Reorder Mode */}
                {reorderMode && (
                  <div className="absolute top-2.5 right-2.5 z-20 flex items-center gap-1 bg-white/95 dark:bg-[#17211C]/95 backdrop-blur-sm border border-black/10 dark:border-white/15 rounded-xl p-1 shadow-sm">
                    <span className="px-1.5 text-[10px] font-medium text-[#2F6B4F] dark:text-[#7AC49D] flex items-center gap-0.5">
                      <GripVertical className="w-3 h-3" />
                      <span>{isEn ? 'Drag' : 'ลาก'}</span>
                    </span>
                    <button
                      type="button"
                      data-reorder-control="true"
                      disabled={idx === 0}
                      onClick={(e) => {
                        e.stopPropagation();
                        onMoveWidget(w.id, 'up');
                      }}
                      aria-label="เลื่อนขึ้น"
                      className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-30"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      data-reorder-control="true"
                      disabled={idx === visibleWidgets.length - 1}
                      onClick={(e) => {
                        e.stopPropagation();
                        onMoveWidget(w.id, 'down');
                      }}
                      aria-label="เลื่อนลง"
                      className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-30"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {renderWidgetInner(w.id)}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
