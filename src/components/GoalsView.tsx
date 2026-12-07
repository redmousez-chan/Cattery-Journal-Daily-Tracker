import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Award,
  BarChart3,
  Bell,
  BellOff,
  CalendarPlus,
  Check,
  CheckCircle2,
  ChevronDown,
  Crown,
  Eye,
  EyeOff,
  Fish,
  Heart,
  Lock,
  MoreVertical,
  NotebookPen,
  Pencil,
  Plus,
  RotateCcw,
  Share2,
  Sparkles,
  Target,
  Trash2,
  Trophy,
  Wallet,
  X,
} from 'lucide-react';
import { FREE_MAX_GOALS, type ProPaywallReason } from '../services/proEntitlement';
import {
  CAT_COATS,
  DEFAULT_GOALS_SECTIONS,
  DIMENSIONS,
  DIMENSION_MAP,
  GOALS_SECTION_LABELS,
  HORIZON_META,
  formatLocalDateKey,
  getCatCareStatus,
  getCatCoatMeta,
  getCatPlumpness,
  getCatStageInfo,
  getGentleSisterCheckinFeedback,
  getGoalMiniAmount,
  isGoalReadyForCompletionDecision,
  sortGoalsByPriorityAndDimension,
} from '../data/dimensions';
import { getLogicalTodayKey } from '../utils/logicalDate';
import { getT } from '../data/i18n';
import type {
  AppLanguage,
  AppState,
  CompanionCat,
  DailyTrackerLog,
  FamilyRoom,
  Goal,
  GoalHorizon,
  GoalsSectionConfig,
  GoalsSectionId,
  HealthDailyRecord,
  LifeDimension,
} from '../types/journal';
import { CatSvg } from './CatSvg';
import { WeeklyInsightsModule } from './WeeklyInsightsModule';
import { MilestonesSection } from './MilestonesSection';
import {
  DONE_WATERMARK_URL,
  formatGoalReminderSummary,
  getFamilyGoalPeriodStatus,
  getFamilyGoalSwipeIncrement,
  getGoalPeriodStatus,
  getGoalSwipeIncrement,
  getSmartGoalStep,
  isFamilyGoalSnoozedForToday,
  isGoalSnoozedForToday,
} from '../utils/goalPeriod';
import { UnifiedSwipeCard } from './UnifiedSwipeCard';
import { UnifiedGoalCard } from './UnifiedGoalCard';
import type { NativeHealthConnectSyncResult } from '../services/healthConnectService';

interface GoalsViewProps {
  state?: AppState;
  goals: Goal[];
  cats: CompanionCat[];
  dailyLogs: Record<string, DailyTrackerLog>;
  goalsConfig?: GoalsSectionConfig[];
  customizeMode?: boolean;
  onExitCustomizeMode?: () => void;
  onToggleSection?: (id: GoalsSectionId) => void;
  onMoveSection?: (id: GoalsSectionId, direction: 'up' | 'down') => void;
  onResetLayout?: () => void;
  focusedGoalId?: string | null;
  onClearFocusedGoal?: () => void;
  language?: AppLanguage;
  onNavigateTab?: (tab: 'dashboard' | 'goals' | 'planner' | 'garden') => void;
  onFocusCat?: (catId: string) => void;
  onPetCat?: (catId: string) => void;
  onFeedCatQuick?: (catId: string) => boolean;
  onQuickNoteForGoal?: (goal: Goal, mode: 'note' | 'event') => void;
  onQuickFinanceForGoal?: (goal: Goal) => void;
  onOpenOnboarding: (dimension?: LifeDimension) => void;
  onEditGoal: (goal: Goal) => void;
  onDeleteGoal: (goalId: string) => void;
  onLogGoalProgress: (goalId: string, amount: number) => void;
  onSnoozeGoalToday?: (goalId: string) => void;
  onUnsnoozeGoalToday?: (goalId: string) => void;
  onScaleGoalTarget?: (goalId: string, mode: 'up' | 'down' | 'mini_today') => void;
  onShareGoal?: (goal: Goal, cat: CompanionCat) => void;
  onOpenGoalCompletion?: (goalId: string) => void;
  onDismissGoalCompletionAlert?: (goalId: string, permanent?: boolean) => void;
  onActionToast?: (title: string, detail?: string) => void;
  familyRoom?: FamilyRoom | null;
  currentFamilyUid?: string;
  currentUserName?: string;
  initialScope?: 'personal' | 'family' | 'all';
  onScopeChange?: (scope: 'personal' | 'family' | 'all') => void;
  onOpenFamilyManage?: () => void;
  onCreateFamilyGoal?: () => void;
  onLogFamilyGoalProgress?: (goalId: string, delta: number) => Promise<void>;
  onSendFamilyCheer?: (input: {
    emoji: string;
    message: string;
    toUid?: string;
    toName?: string;
    goalTitle?: string;
  }) => Promise<void>;
  onImportHealthConnect?: (
    records: HealthDailyRecord[],
    meta: { source: string; fileName?: string; targetDateKey?: string }
  ) => {
    daysImported: number;
    updatedGoalTitles: string[];
    completedGoalTitles: string[];
    coinsEarned: number;
    latestRecord: HealthDailyRecord | null;
  } | void;
  onSetHealthConnectSettings?: (patch: {
    enabled?: boolean;
    autoSyncGoals?: boolean;
    nativeAutoSyncEnabled?: boolean;
  }) => void;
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
  onSyncNativeHealthConnect?: (
    requestPermissions?: boolean
  ) => Promise<NativeHealthConnectSyncResult | null>;
  nativeHealthSyncBusy?: boolean;
  isAndroidNativeHealthConnect?: boolean;
  onToggleGoalHealthConnect?: (goalId: string, enabled: boolean) => void;
  isPro?: boolean;
  onRequestPro?: (reason: ProPaywallReason) => void;
}

const DIMENSION_CARD_TONE: Record<LifeDimension, string> = {
  physical:
    'bg-[#F2FAF5] dark:bg-[#13221A] border border-[#2F6B4F]/22 dark:border-[#7AC49D]/22',
  mental:
    'bg-[#F6F3FB] dark:bg-[#1C1826] border border-[#7B61B8]/22 dark:border-[#B7A3EA]/22',
  work:
    'bg-[#F2F7FB] dark:bg-[#131D26] border border-[#3B6D96]/22 dark:border-[#84B4DC]/22',
  finance:
    'bg-[#FDF8EE] dark:bg-[#231D13] border border-[#C58A2B]/25 dark:border-[#E8BC6B]/22',
  relationships:
    'bg-[#FDF3F6] dark:bg-[#24161B] border border-[#C45874]/22 dark:border-[#E998AE]/22',
  growth:
    'bg-[#F1F9F8] dark:bg-[#132120] border border-[#2E8279]/22 dark:border-[#75C7BE]/22',
};

function formatLastUpdatedDate(
  dateKey: string | undefined,
  todayKey: string,
  isEn: boolean
): string {
  if (!dateKey) return isEn ? 'Not updated yet' : 'ยังไม่เคยอัปเดต';
  if (dateKey === todayKey) return isEn ? 'Today' : 'วันนี้';
  const todayParts = todayKey.split('-').map(Number);
  const logicalToday =
    todayParts.length === 3 && !todayParts.some((n) => Number.isNaN(n))
      ? new Date(todayParts[0], todayParts[1] - 1, todayParts[2])
      : new Date();
  const yesterday = new Date(logicalToday);
  yesterday.setDate(yesterday.getDate() - 1);
  if (dateKey === formatLocalDateKey(yesterday)) {
    return isEn ? 'Yesterday' : 'เมื่อวาน';
  }
  const parts = dateKey.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return dateKey;
  const parsed = new Date(parts[0], parts[1] - 1, parts[2]);
  return parsed.toLocaleDateString(isEn ? 'en-US' : 'th-TH', {
    day: 'numeric',
    month: 'short',
    year: parts[0] !== logicalToday.getFullYear() ? '2-digit' : undefined,
  });
}

function getQuickGoalStep(goal: Goal, periodTarget?: number): number {
  const effectiveTarget =
    periodTarget ??
    (goal.trackingMode === 'cumulative'
      ? goal.totalTarget
      : goal.periodTarget || goal.dailyTarget || goal.totalTarget);
  return getSmartGoalStep(goal.unit, effectiveTarget);
}

export const GoalsView: React.FC<GoalsViewProps> = ({
  state,
  goals,
  cats,
  dailyLogs,
  goalsConfig,
  customizeMode = false,
  onExitCustomizeMode,
  onToggleSection,
  onMoveSection,
  onResetLayout,
  focusedGoalId,
  onClearFocusedGoal,
  language = 'th',
  onNavigateTab,
  onFocusCat,
  onPetCat,
  onFeedCatQuick,
  onQuickNoteForGoal,
  onQuickFinanceForGoal,
  onOpenOnboarding,
  onEditGoal,
  onDeleteGoal,
  onLogGoalProgress,
  onSnoozeGoalToday,
  onUnsnoozeGoalToday,
  onScaleGoalTarget,
  onShareGoal,
  onOpenGoalCompletion,
  onDismissGoalCompletionAlert,
  onActionToast,
  familyRoom = null,
  currentFamilyUid = '',
  currentUserName = '',
  initialScope,
  onScopeChange,
  onOpenFamilyManage,
  onCreateFamilyGoal,
  onLogFamilyGoalProgress,
  onSendFamilyCheer,
  onSyncHealthConnectGoalsNow,
  onToggleGoalHealthConnect,
  isPro = false,
  onRequestPro,
}) => {
  const isEn = language === 'en';
  const locale = isEn ? 'en-US' : 'th-TH';
  const t = getT(language);
  const [scopeView, setScopeView] = useState<'personal' | 'family' | 'all'>(
    initialScope || 'personal'
  );
  const [familyCustomAmounts, setFamilyCustomAmounts] = useState<Record<string, string>>({});
  const [showCompletedPersonalGoals, setShowCompletedPersonalGoals] = useState(false);
  const [showSnoozedPersonalGoals, setShowSnoozedPersonalGoals] = useState(false);
  const [showCompletedFamilyGoals, setShowCompletedFamilyGoals] = useState(false);
  const [showSnoozedFamilyGoals, setShowSnoozedFamilyGoals] = useState(false);
  const [locallyDoneFamilyGoalIds, setLocallyDoneFamilyGoalIds] = useState<string[]>([]);
  const [goalCatModal, setGoalCatModal] = useState<
    { kind: 'personal'; catId: string } | { kind: 'family'; goalId: string } | null
  >(null);

  const changeScopeView = (next: 'personal' | 'family' | 'all') => {
    setScopeView(next);
    onScopeChange?.(next);
  };

  useEffect(() => {
    if (initialScope && initialScope !== scopeView) {
      setScopeView(initialScope);
    }
  }, [initialScope]);
  const [subTab, setSubTab] = useState<'goals' | 'insights' | 'milestones'>('goals');
  const [horizonFilter, setHorizonFilter] = useState<GoalHorizon | 'all'>('all');
  const [dimensionFilter, setDimensionFilter] = useState<LifeDimension | 'all'>('all');
  const [openFilterMenu, setOpenFilterMenu] = useState<'horizon' | 'dimension' | null>(null);
  const [customAmounts, setCustomAmounts] = useState<Record<string, string>>({});
  const [expandedGoalId, setExpandedGoalId] = useState<string | null>(null);
  const [expandedFamilyGoalId, setExpandedFamilyGoalId] = useState<string | null>(null);
  const [openMenuGoalId, setOpenMenuGoalId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [logFeedback, setLogFeedback] = useState<string>('');
  const [highlightedGoalId, setHighlightedGoalId] = useState<string | null>(null);
  const [sparklingGoalId, setSparklingGoalId] = useState<string | null>(null);

  const lastUpdatedByGoalId = useMemo(() => {
    const map: Record<string, string> = {};
    for (const [dateKey, log] of Object.entries(dailyLogs)) {
      const progressMap = log?.goalProgress;
      if (!progressMap) continue;
      for (const [goalId, val] of Object.entries(progressMap)) {
        if ((val || 0) > 0 && (!map[goalId] || dateKey > map[goalId])) {
          map[goalId] = dateKey;
        }
      }
    }
    for (const cat of cats) {
      if (cat.goalId && cat.lastProgressAt) {
        const key = cat.lastProgressAt.slice(0, 10);
        if (!map[cat.goalId] || key > map[cat.goalId]) {
          map[cat.goalId] = key;
        }
      }
    }
    return map;
  }, [dailyLogs, cats]);

  // Close 3-dot card action menu or filter dropdowns when clicking outside or pressing Escape
  useEffect(() => {
    if (!openMenuGoalId && !openFilterMenu) return;
    const handleOutsideClick = () => {
      setOpenMenuGoalId(null);
      setOpenFilterMenu(null);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenuGoalId(null);
        setOpenFilterMenu(null);
      }
    };
    window.addEventListener('click', handleOutsideClick);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('click', handleOutsideClick);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [openMenuGoalId, openFilterMenu]);

  useEffect(() => {
    if (!focusedGoalId) return;
    setSubTab('goals');
    setHorizonFilter('all');
    setDimensionFilter('all');
    setHighlightedGoalId(focusedGoalId);
    setExpandedGoalId(focusedGoalId);

    const scrollTimer = window.setTimeout(() => {
      const cardEl = document.getElementById(`goal-card-${focusedGoalId}`);
      if (cardEl) {
        cardEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      const inputEl = document.getElementById(
        `goal-input-${focusedGoalId}`
      ) as HTMLInputElement | null;
      if (inputEl) {
        inputEl.focus({ preventScroll: true });
      }
    }, 90);

    const clearTimer = window.setTimeout(() => {
      setHighlightedGoalId((prev) => (prev === focusedGoalId ? null : prev));
      onClearFocusedGoal?.();
    }, 4500);

    return () => {
      window.clearTimeout(scrollTimer);
      window.clearTimeout(clearTimer);
    };
  }, [focusedGoalId, onClearFocusedGoal]);

  const effectiveSections = useMemo(
    () => (goalsConfig && goalsConfig.length > 0 ? goalsConfig : DEFAULT_GOALS_SECTIONS),
    [goalsConfig]
  );

  const todayKey = getLogicalTodayKey(state?.customDayStart);
  const todayLog = dailyLogs[todayKey];

  const activeGoals = useMemo(() => goals.filter((g) => !g.trackingEnded), [goals]);
  const endedGoals = useMemo(() => goals.filter((g) => g.trackingEnded), [goals]);

  const renewalPromptGoals = useMemo(
    () =>
      activeGoals.filter((g) => {
        if (g.completionAlertPermanentlyDismissed) return false;
        if (!isGoalReadyForCompletionDecision(g, todayKey)) return false;
        if (dimensionFilter !== 'all' && g.dimension !== dimensionFilter) return false;
        if (horizonFilter !== 'all' && g.horizon !== horizonFilter) return false;
        return true;
      }),
    [activeGoals, todayKey, dimensionFilter, horizonFilter]
  );

  const filteredEndedGoals = useMemo(
    () =>
      endedGoals.filter((g) => {
        if (g.completionAlertPermanentlyDismissed) return false;
        if (dimensionFilter !== 'all' && g.dimension !== dimensionFilter) return false;
        return true;
      }),
    [endedGoals, dimensionFilter]
  );

  const filteredGoals = useMemo(() => {
    return sortGoalsByPriorityAndDimension(activeGoals).filter((g) => {
      if (horizonFilter !== 'all' && g.horizon !== horizonFilter) return false;
      if (dimensionFilter !== 'all' && g.dimension !== dimensionFilter) return false;
      return true;
    });
  }, [activeGoals, horizonFilter, dimensionFilter]);

  const handleLogWithFeedback = (goal: Goal, amount: number) => {
    if (!amount || amount <= 0) return;
    const prevToday = todayLog?.goalProgress?.[goal.id] || 0;
    const nextToday = prevToday + amount;
    const target = Math.max(1, goal.dailyTarget);
    const prevFood = Math.min(100, Math.round((prevToday / target) * 100)) + (prevToday >= target ? 25 : 0);
    const nextFood = Math.min(100, Math.round((nextToday / target) * 100)) + (nextToday >= target ? 25 : 0);
    const earnedFood = Math.max(0, nextFood - prevFood);
    const nextTotalPct = Math.min(
      100,
      Math.round(((goal.currentProgress + amount) / Math.max(1, goal.totalTarget)) * 100)
    );
    const isMini = goal.miniHabitModeDate === todayKey;

    onLogGoalProgress(goal.id, amount);
    setSparklingGoalId(goal.id);
    window.setTimeout(() => {
      setSparklingGoalId((prev) => (prev === goal.id ? null : prev));
    }, 1700);

    const sisterMsg = isEn
      ? isMini
        ? 'Even on a low-energy day, you showed up! Proud of you.'
        : 'Well done! Every small step counts.'
      : getGentleSisterCheckinFeedback(isMini);

    const detail = `+${amount.toLocaleString(locale)} ${goal.unit} → ${nextTotalPct}%${
      earnedFood > 0 ? (isEn ? ` · Cat Food +${earnedFood}` : ` · ได้อาหารแมว +${earnedFood} หน่วย`) : ''
    }`;
    setLogFeedback(`${sisterMsg} (${detail})`);
    onActionToast?.(
      isEn ? `Logged progress: ${goal.title}` : `บันทึกความคืบหน้า "${goal.title}" แล้ว`,
      detail
    );
    setTimeout(() => setLogFeedback(''), 5000);
  };

  const handleSubmitCustom = (goal: Goal, e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(customAmounts[goal.id]);
    if (!val || val <= 0) return;
    handleLogWithFeedback(goal, val);
    setCustomAmounts((prev) => ({ ...prev, [goal.id]: '' }));
  };

  const renderHorizonDropdown = () => {
    const isSelected = horizonFilter !== 'all';
    const isMenuOpen = openFilterMenu === 'horizon';
    const selectedLabel = isSelected
      ? isEn
        ? HORIZON_META[horizonFilter].shortEn
        : HORIZON_META[horizonFilter].shortTh
      : isEn
      ? `All Horizons (${activeGoals.length})`
      : `ทุกระยะเวลา (${activeGoals.length})`;

    return (
      <div
        className="relative min-w-0"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className={`w-full min-h-[42px] rounded-xl flex items-center transition-colors border ${
            isSelected
              ? 'bg-[#1A2620] text-white dark:bg-[#EDF2EE] dark:text-[#101714] border-transparent shadow-xs'
              : 'bg-white dark:bg-[#17211C] border-black/10 dark:border-white/12 text-[#1A2620] dark:text-[#EDF2EE] hover:border-[#2F6B4F]'
          }`}
        >
          <button
            type="button"
            aria-haspopup="listbox"
            aria-expanded={isMenuOpen}
            onClick={() =>
              setOpenFilterMenu((prev) => (prev === 'horizon' ? null : 'horizon'))
            }
            className="flex-1 min-w-0 min-h-[42px] px-2.5 sm:px-3 flex items-center justify-between gap-1.5 text-xs font-medium whitespace-nowrap cursor-pointer"
          >
            <span className="truncate whitespace-nowrap">{selectedLabel}</span>
            <ChevronDown
              className={`w-3.5 h-3.5 shrink-0 opacity-75 transition-transform ${
                isMenuOpen ? 'rotate-180' : ''
              }`}
            />
          </button>
          {isSelected && (
            <button
              type="button"
              onClick={() => {
                setHorizonFilter('all');
                setOpenFilterMenu(null);
              }}
              aria-label={isEn ? 'Reset horizon filter' : 'ล้างตัวกรองระยะเวลา'}
              title={isEn ? 'All Horizons' : 'ทุกระยะเวลา'}
              className="w-8 min-h-[42px] shrink-0 flex items-center justify-center border-l border-white/20 dark:border-black/15 hover:bg-black/10 dark:hover:bg-black/10 rounded-r-xl cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {isMenuOpen && (
          <div
            role="listbox"
            aria-label={isEn ? 'Filter by horizon' : 'ตัวกรองระยะเวลา'}
            className="absolute left-0 top-full mt-1.5 z-40 min-w-full w-48 sm:w-52 rounded-2xl bg-white dark:bg-[#1B2620] border border-black/10 dark:border-white/15 shadow-xl p-1.5 space-y-0.5"
          >
            <button
              type="button"
              role="option"
              aria-selected={horizonFilter === 'all'}
              onClick={() => {
                setHorizonFilter('all');
                setOpenFilterMenu(null);
              }}
              className={`w-full min-h-[38px] px-2.5 rounded-xl text-xs font-medium flex items-center justify-between gap-2 whitespace-nowrap transition-colors ${
                horizonFilter === 'all'
                  ? 'bg-[#1A2620] text-white dark:bg-[#EDF2EE] dark:text-[#101714]'
                  : 'text-[#1A2620] dark:text-[#EDF2EE] hover:bg-black/5 dark:hover:bg-white/8'
              }`}
            >
              <span className="truncate whitespace-nowrap">
                {isEn ? `All Horizons (${activeGoals.length})` : `ทุกระยะเวลา (${activeGoals.length})`}
              </span>
              {horizonFilter === 'all' && <Check className="w-3.5 h-3.5 shrink-0" />}
            </button>

            {(['life', 'year', 'month', 'week', 'day'] as GoalHorizon[]).map((h) => {
              const count = activeGoals.filter((g) => g.horizon === h).length;
              const active = horizonFilter === h;
              return (
                <button
                  key={h}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => {
                    setHorizonFilter(h);
                    setOpenFilterMenu(null);
                  }}
                  className={`w-full min-h-[38px] px-2.5 rounded-xl text-xs font-medium flex items-center justify-between gap-2 whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-[#1A2620] text-white dark:bg-[#EDF2EE] dark:text-[#101714]'
                      : 'text-[#1A2620] dark:text-[#EDF2EE] hover:bg-black/5 dark:hover:bg-white/8'
                  }`}
                >
                  <span className="truncate whitespace-nowrap">
                    {isEn ? HORIZON_META[h].shortEn : HORIZON_META[h].shortTh}
                  </span>
                  <span className="inline-flex items-center gap-1.5 shrink-0">
                    <span
                      className={`text-[11px] font-mono-num tabular-nums ${
                        active ? 'opacity-85' : 'text-[#5E6B63] dark:text-[#98A69D]'
                      }`}
                    >
                      {count}
                    </span>
                    {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  const renderDimensionDropdown = () => {
    const isSelected = dimensionFilter !== 'all';
    const isMenuOpen = openFilterMenu === 'dimension';
    const selectedLabel = isSelected
      ? isEn
        ? DIMENSION_MAP[dimensionFilter].labelEn
        : DIMENSION_MAP[dimensionFilter].labelTh
      : isEn
      ? 'All Dimensions'
      : 'ทุกมิติ';

    return (
      <div
        className="relative min-w-0"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className={`w-full min-h-[42px] rounded-xl flex items-center transition-colors border ${
            isSelected
              ? 'bg-[#2F6B4F] text-white border-transparent shadow-xs'
              : 'bg-white dark:bg-[#17211C] border-black/10 dark:border-white/12 text-[#1A2620] dark:text-[#EDF2EE] hover:border-[#2F6B4F]'
          }`}
        >
          <button
            type="button"
            aria-haspopup="listbox"
            aria-expanded={isMenuOpen}
            onClick={() =>
              setOpenFilterMenu((prev) => (prev === 'dimension' ? null : 'dimension'))
            }
            className="flex-1 min-w-0 min-h-[42px] px-2.5 sm:px-3 flex items-center justify-between gap-1.5 text-xs font-medium whitespace-nowrap cursor-pointer"
          >
            <span className="truncate whitespace-nowrap">{selectedLabel}</span>
            <ChevronDown
              className={`w-3.5 h-3.5 shrink-0 opacity-75 transition-transform ${
                isMenuOpen ? 'rotate-180' : ''
              }`}
            />
          </button>
          {isSelected && (
            <button
              type="button"
              onClick={() => {
                setDimensionFilter('all');
                setOpenFilterMenu(null);
              }}
              aria-label={isEn ? 'Reset dimension filter' : 'ล้างตัวกรองมิติชีวิต'}
              title={isEn ? 'All Dimensions' : 'ทุกมิติ'}
              className="w-8 min-h-[42px] shrink-0 flex items-center justify-center border-l border-white/25 hover:bg-black/10 rounded-r-xl cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {isMenuOpen && (
          <div
            role="listbox"
            aria-label={isEn ? 'Filter by life dimension' : 'ตัวกรอง 6 มิติชีวิต'}
            className="absolute right-0 top-full mt-1.5 z-40 min-w-full w-48 sm:w-52 rounded-2xl bg-white dark:bg-[#1B2620] border border-black/10 dark:border-white/15 shadow-xl p-1.5 space-y-0.5"
          >
            <button
              type="button"
              role="option"
              aria-selected={dimensionFilter === 'all'}
              onClick={() => {
                setDimensionFilter('all');
                setOpenFilterMenu(null);
              }}
              className={`w-full min-h-[38px] px-2.5 rounded-xl text-xs font-medium flex items-center justify-between gap-2 whitespace-nowrap transition-colors ${
                dimensionFilter === 'all'
                  ? 'bg-[#2F6B4F] text-white'
                  : 'text-[#1A2620] dark:text-[#EDF2EE] hover:bg-black/5 dark:hover:bg-white/8'
              }`}
            >
              <span className="truncate whitespace-nowrap">
                {isEn ? 'All Dimensions' : 'ทุกมิติ'}
              </span>
              {dimensionFilter === 'all' && <Check className="w-3.5 h-3.5 shrink-0" />}
            </button>

            {DIMENSIONS.map((d) => {
              const count = activeGoals.filter((g) => g.dimension === d.id).length;
              const active = dimensionFilter === d.id;
              return (
                <button
                  key={d.id}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => {
                    setDimensionFilter(d.id);
                    setOpenFilterMenu(null);
                  }}
                  className={`w-full min-h-[38px] px-2.5 rounded-xl text-xs font-medium flex items-center justify-between gap-2 whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-[#2F6B4F] text-white'
                      : 'text-[#1A2620] dark:text-[#EDF2EE] hover:bg-black/5 dark:hover:bg-white/8'
                  }`}
                >
                  <span className="truncate whitespace-nowrap">
                    {isEn ? d.labelEn : d.labelTh}
                  </span>
                  <span className="inline-flex items-center gap-1.5 shrink-0">
                    <span
                      className={`text-[11px] font-mono-num tabular-nums ${
                        active ? 'opacity-85' : 'text-[#5E6B63] dark:text-[#98A69D]'
                      }`}
                    >
                      {count}
                    </span>
                    {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  const renderSection = (sectionId: GoalsSectionId) => {
    switch (sectionId) {
      case 'horizonFilter':
        return (
          <div key="horizonFilter" className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {renderHorizonDropdown()}
          </div>
        );

      case 'dimensionFilter':
        return (
          <div key="dimensionFilter" className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {renderDimensionDropdown()}
          </div>
        );

      case 'activeGoals':
        return (
          <div key="activeGoals" className="space-y-3.5">
            {/* Compact Overall Progress Summary Bar (Replaces stacked alert banners; goals appear immediately below) */}
            {filteredGoals.length > 0 && (() => {
              const totalCount = filteredGoals.length;
              const doneCount = filteredGoals.filter(
                (g) => getGoalPeriodStatus(g, dailyLogs, todayKey).isComplete
              ).length;
              const overallPct = Math.round((doneCount / Math.max(1, totalCount)) * 100);
              return (
                <div className="rounded-2xl bg-[#FFFDF9] dark:bg-[#231B16] border border-[#E5D4C1] dark:border-[#3A2E26] px-4 py-3 space-y-2 shadow-2xs">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <span className="text-xs sm:text-sm font-bold text-[#4A3525] dark:text-[#F4ECE4]">
                        {isEn ? 'Overall Progress' : 'ความคืบหน้าภาพรวม'}
                      </span>
                      <span className="text-xs font-mono-num font-bold text-[var(--accent)] dark:text-[var(--accent-dark-text)] whitespace-nowrap">
                        {doneCount}/{totalCount} ({overallPct}%)
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenOnboarding(dimensionFilter !== 'all' ? dimensionFilter : undefined)}
                      className="min-h-[34px] px-3 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold inline-flex items-center justify-center gap-1 whitespace-nowrap self-start sm:self-auto shrink-0 transition-colors"
                    >
                      {!isPro &&
                      goals.filter((g) => !g.completedAt && !g.completionOutcome).length >= FREE_MAX_GOALS ? (
                        <Lock className="w-3.5 h-3.5 shrink-0" />
                      ) : (
                        <Plus className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span>
                        {isEn ? 'New Goal' : 'เพิ่มเป้า'}
                        {!isPro
                          ? ` (${goals.filter((g) => !g.completedAt && !g.completionOutcome).length}/${FREE_MAX_GOALS})`
                          : ''}
                      </span>
                    </button>
                  </div>
                  <div className="h-2 rounded-full bg-[#EFE5D8] dark:bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[var(--accent)] transition-all duration-500"
                      style={{ width: `${overallPct}%` }}
                    />
                  </div>
                </div>
              );
            })()}

            {filteredGoals.length === 0 ? (
              <div className="bg-[#FFFDF9] dark:bg-[#1E1A17] border border-dashed border-[#DFCBB8] dark:border-white/15 rounded-3xl p-8 text-center space-y-3">
                <Target className="w-8 h-8 text-[var(--accent)] mx-auto" />
                <h3 className="text-sm font-semibold text-[#4A3525] dark:text-[#F4ECE4]">
                  {isEn ? 'No goals in this filter yet' : 'ยังไม่มีเป้าหมายในหมวดที่เลือก'}
                </h3>
                <button
                  type="button"
                  onClick={() => onOpenOnboarding(dimensionFilter !== 'all' ? dimensionFilter : undefined)}
                  className="min-h-[40px] px-4 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Create Goal' : 'สร้างเป้าหมายใหม่'}</span>
                </button>
              </div>
            ) : (() => {
              const completedInPeriodGoals = filteredGoals.filter(
                (g) => getGoalPeriodStatus(g, dailyLogs, todayKey).isComplete
              );
              const snoozedGoals = filteredGoals.filter(
                (g) =>
                  !getGoalPeriodStatus(g, dailyLogs, todayKey).isComplete &&
                  isGoalSnoozedForToday(g, dailyLogs, todayKey, state?.snoozedGoalsUntil)
              );
              const incompleteGoals = filteredGoals.filter(
                (g) =>
                  !getGoalPeriodStatus(g, dailyLogs, todayKey).isComplete &&
                  !isGoalSnoozedForToday(g, dailyLogs, todayKey, state?.snoozedGoalsUntil)
              );

              const renderGoalCard = (goal: Goal) => {
                const linkedCat = cats.find((c) => c.goalId === goal.id);
                const isHighlighted = highlightedGoalId === goal.id;
                const isSnoozedToday = isGoalSnoozedForToday(
                  goal,
                  dailyLogs,
                  todayKey,
                  state?.snoozedGoalsUntil
                );

                return (
                  <div key={goal.id} id={`goal-card-${goal.id}`} className="scroll-mt-24">
                    <UnifiedGoalCard
                      variant="personal"
                      mode="goals"
                      goal={goal}
                      cat={linkedCat}
                      dailyLogs={dailyLogs}
                      todayKey={todayKey}
                      language={language}
                      isSnoozed={isSnoozedToday}
                      highlighted={isHighlighted}
                      enableSwipe={!customizeMode}
                      onLogProgress={(_goalId, amount) => handleLogWithFeedback(goal, amount)}
                      onFocusCat={(catId) => {
                        setGoalCatModal({ kind: 'personal', catId });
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
                      onUnsnoozeToday={
                        onUnsnoozeGoalToday
                          ? (goalId) => {
                              onUnsnoozeGoalToday(goalId);
                              onActionToast?.(
                                isEn ? 'Restored to today ↩️' : 'ดึงกลับมาทำวันนี้แล้ว ↩️',
                                goal.title
                              );
                            }
                          : undefined
                      }
                      onEdit={onEditGoal}
                      onDelete={(goalId) => {
                        onDeleteGoal(goalId);
                        onActionToast?.(isEn ? 'Goal deleted' : 'ลบเป้าหมายแล้ว', goal.title);
                      }}
                      onQuickNote={onQuickNoteForGoal}
                      onQuickFinance={onQuickFinanceForGoal}
                      onScaleTarget={onScaleGoalTarget}
                      onOpenCompletion={onOpenGoalCompletion}
                      onShareGoal={onShareGoal}
                      onActionToast={onActionToast}
                      healthData={state?.healthData}
                      onToggleHealthConnectAutoSync={onToggleGoalHealthConnect}
                      onSyncHealthConnectGoal={
                        onSyncHealthConnectGoalsNow
                          ? (goalId) => {
                              const res = onSyncHealthConnectGoalsNow(todayKey, goalId);
                              const updatedCount =
                                res && typeof res === 'object' ? res.updatedGoalTitles.length : 0;
                              onActionToast?.(
                                isEn ? 'Synced from Health Connect' : 'ซิงก์จาก Health Connect แล้ว',
                                updatedCount > 0
                                  ? goal.title
                                  : isEn
                                  ? 'Already up to date with Health Connect'
                                  : 'ยอดเป้าหมายตรงกับข้อมูลล่าสุดใน Health Connect แล้ว'
                              );
                            }
                          : undefined
                      }
                    />
                  </div>
                );
              };

              return (
                <div className="space-y-5">
                  {/* TOP ZONE: Incomplete goals for the current period (excludes snoozed-until-tomorrow) */}
                  <div className="space-y-2.5">
                    {(completedInPeriodGoals.length > 0 || snoozedGoals.length > 0) && (
                      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-1">
                        <h3 className="text-xs sm:text-sm font-semibold text-[#1A2620] dark:text-[#EDF2EE] flex items-center gap-1.5">
                          <Target className="w-3.5 h-3.5 text-[var(--accent)] dark:text-[var(--accent-dark-text)]" />
                          <span>
                            {isEn
                              ? `In Progress (${incompleteGoals.length})`
                              : `ยังไม่ครบเป้าในรอบนี้ (${incompleteGoals.length})`}
                          </span>
                        </h3>
                      </div>
                    )}
                    {incompleteGoals.length > 0 ? (
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                        {incompleteGoals.map(renderGoalCard)}
                      </div>
                    ) : (
                      <div className="rounded-2xl bg-[#EDF7F0] dark:bg-[#13261C] border border-[#2F6B4F]/30 px-4 py-4 flex items-center gap-2.5 text-sm font-medium text-[#2F6B4F] dark:text-[#7AC49D]">
                        <CheckCircle2 className="w-5 h-5 shrink-0" />
                        <span>
                          {snoozedGoals.length > 0 && completedInPeriodGoals.length === 0
                            ? isEn
                              ? 'All remaining goals have been snoozed to tomorrow. Take a calm breather!'
                              : 'เคลียร์รายการวันนี้เรียบร้อยแล้ว! เป้าหมายที่เลื่อนไว้จะกลับมาในวันพรุ่งนี้'
                            : snoozedGoals.length > 0
                            ? isEn
                              ? `All active goals for today are complete (${snoozedGoals.length} snoozed to tomorrow)!`
                              : `ยอดเยี่ยม! ทำเป้าหมายที่เหลือของวันนี้ครบแล้ว (และมี ${snoozedGoals.length} รายการเลื่อนไปพรุ่งนี้)`
                            : isEn
                            ? 'Amazing! All active goals are complete for this period!'
                            : 'สุดยอดเลย! ทำเป้าหมายครบทุกรายการในรอบเวลานี้แล้ว'}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* COMPLETED COLLAPSIBLE ZONE: Done in current period */}
                  {completedInPeriodGoals.length > 0 && (
                    <div className="space-y-2.5 pt-2 border-t border-black/8 dark:border-white/10">
                      <button
                        type="button"
                        onClick={() => setShowCompletedPersonalGoals((v) => !v)}
                        className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-[#EDF7F0]/90 dark:bg-[#13241B] border border-[#2F6B4F]/25 text-xs sm:text-sm font-semibold text-[#2F6B4F] dark:text-[#7AC49D] hover:bg-[#E2F3E8] dark:hover:bg-[#172E22] transition-colors"
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                          <span>
                            {isEn
                              ? `✅ Completed This Period (${completedInPeriodGoals.length})`
                              : `✅ ทำสำเร็จแล้วในรอบนี้ (${completedInPeriodGoals.length})`}
                          </span>
                        </span>
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium opacity-85 shrink-0">
                          <span className="hidden sm:inline">
                            {isEn ? 'Resets next period' : 'กรอกเพิ่มได้ · รีเซ็ตรอบใหม่'}
                          </span>
                          <ChevronDown
                            className={`w-4 h-4 transition-transform ${
                              showCompletedPersonalGoals ? 'rotate-180' : ''
                            }`}
                          />
                        </span>
                      </button>
                      {showCompletedPersonalGoals && (
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                          {completedInPeriodGoals.map(renderGoalCard)}
                        </div>
                      )}
                    </div>
                  )}

                  {/* SNOOZED COLLAPSIBLE ZONE: Moved to tomorrow (auto-returns next logical day) */}
                  {snoozedGoals.length > 0 && (
                    <div className="space-y-2.5">
                      <button
                        type="button"
                        onClick={() => setShowSnoozedPersonalGoals((v) => !v)}
                        className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-[#FAF6EE] dark:bg-[#1E1A14] border border-amber-500/25 text-xs sm:text-sm font-semibold text-[#8A5A1E] dark:text-[#E8BE82] hover:bg-[#F5EDE0] dark:hover:bg-[#262017] transition-colors"
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <span>
                            {isEn
                              ? `➡️ Snoozed to Tomorrow (${snoozedGoals.length})`
                              : `➡️ เลื่อนไปทำพรุ่งนี้ (${snoozedGoals.length})`}
                          </span>
                        </span>
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium opacity-80 shrink-0">
                          <span className="hidden sm:inline">
                            {isEn ? 'Returns automatically tomorrow' : 'กลับมาแสดงอัตโนมัติพรุ่งนี้'}
                          </span>
                          <ChevronDown
                            className={`w-4 h-4 transition-transform ${
                              showSnoozedPersonalGoals ? 'rotate-180' : ''
                            }`}
                          />
                        </span>
                      </button>
                      {showSnoozedPersonalGoals && (
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                          {snoozedGoals.map(renderGoalCard)}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        );

      case 'endedArchive':
        if (filteredEndedGoals.length === 0) return null;
        return (
          <section
            key="endedArchive"
            className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-4 sm:p-5 space-y-3"
          >
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <h2 className="text-sm sm:text-base font-semibold flex items-center gap-2">
                <Trophy className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <span className="break-words">
                  {isEn
                    ? `Ended Goals Archive (${filteredEndedGoals.length})`
                    : `คลังเป้าหมายที่สิ้นสุดการติดตาม (${filteredEndedGoals.length})`}
                </span>
              </h2>
              <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] break-words">
                {isEn
                  ? 'Goals that finished tracking in this category. Renew anytime or dismiss permanently.'
                  : 'เป้าหมายที่จบการติดตามแล้วในหมวดนี้ สามารถกดต่ออายุเพื่อกลับมาทำต่อ หรือปิดทิ้งไม่ให้แสดงอีกได้'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredEndedGoals.map((goal) => {
              const dim = DIMENSION_MAP[goal.dimension];
              const pct = Math.min(
                100,
                Math.round((goal.currentProgress / Math.max(1, goal.totalTarget)) * 100)
              );
              const isHof = goal.completionOutcome === 'hall_of_fame';
              return (
                <div
                  key={goal.id}
                  data-senior-stack="true"
                  className={`rounded-2xl border p-3.5 flex flex-col gap-2.5 ${
                    isHof
                      ? 'bg-[#FFFDF5] dark:bg-[#231D12] border-amber-400/45'
                      : 'bg-[#FAF8F4] dark:bg-white/[0.04] border-black/8 dark:border-white/10'
                  }`}
                >
                  <div className="w-full min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span className="font-medium" style={{ color: dim.accentHex }}>
                        {isEn ? dim.labelEn : dim.labelTh}
                      </span>
                      <span>·</span>
                      <span
                        className={`font-semibold ${
                          isHof
                            ? 'text-amber-700 dark:text-amber-300'
                            : 'text-[#5E6B63] dark:text-[#98A69D]'
                        }`}
                      >
                        {isHof
                          ? isEn
                            ? '🏆 Hall of Fame'
                            : '🏆 เข้าหอเกียรติยศ'
                          : isEn
                          ? 'Ended (Not Hall of Fame)'
                          : 'จบเป้า (ไม่เข้าเกณฑ์คลัง)'}
                      </span>
                    </div>
                    <div className="text-sm font-semibold whitespace-normal break-words leading-snug">
                      {goal.title}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-black/6 dark:border-white/8">
                    <div className="text-[11px] font-mono-num text-[#5E6B63] dark:text-[#98A69D]">
                      {pct}% · {goal.completedAt || goal.targetDate}
                    </div>
                    <div
                      data-senior-ended-actions="true"
                      className="flex items-center gap-1.5 shrink-0"
                    >
                      {onOpenGoalCompletion && (
                        <button
                          type="button"
                          onClick={() => onOpenGoalCompletion(goal.id)}
                          className="min-h-[36px] px-3 rounded-xl bg-white dark:bg-[#17211C] border border-black/12 dark:border-white/15 hover:border-[#2F6B4F] text-xs font-medium inline-flex items-center gap-1.5 shrink-0"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>{isEn ? 'Renew' : 'ต่ออายุ'}</span>
                        </button>
                      )}
                      {onDismissGoalCompletionAlert && (
                        <button
                          type="button"
                          onClick={() => {
                            onDismissGoalCompletionAlert(goal.id, true);
                            onActionToast?.(
                              isEn ? 'Ended goal card dismissed' : 'ปิดการ์ดเป้าหมายที่สิ้นสุดแล้ว',
                              goal.title
                            );
                          }}
                          aria-label={isEn ? 'Hide permanently' : 'ปิดทิ้ง ไม่ต้องแสดงอีก'}
                          title={isEn ? 'Hide permanently' : 'ปิดทิ้ง ไม่ต้องแสดงอีก'}
                          className="min-h-[36px] min-w-[36px] rounded-xl bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/15 text-[#5E6B63] hover:text-rose-600 hover:border-rose-400/50 flex items-center justify-center shrink-0 transition-colors"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
        );

      case 'addGoalCta':
        return (
          <div key="addGoalCta" className="flex justify-center pt-1">
            <button
              type="button"
              onClick={() =>
                onOpenOnboarding(dimensionFilter === 'all' ? undefined : dimensionFilter)
              }
              className="w-full sm:w-auto min-h-[46px] px-6 rounded-2xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-2xs transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>{t.goalsCreateBtn}</span>
            </button>
          </div>
        );
    }
  };

  return (
    <div className="space-y-3.5 sm:space-y-4 pb-24">
      {/* Header + Segmented View Switcher (Goals / Weekly & Radar Analytics / Milestones) */}
      <div
        data-tour="goals-section"
        className="flex flex-col lg:flex-row lg:items-end justify-between gap-2.5 sm:gap-3 min-w-0"
      >
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h1 className="text-xl sm:text-2xl font-semibold break-words">{t.goalsPageTitle}</h1>
            <div className="w-full sm:w-auto">
              <div
                role="group"
                aria-label={isEn ? 'Personal or Family view' : 'สลับมุมมองส่วนตัวและครอบครัว'}
                className="w-full sm:w-auto inline-flex flex-nowrap items-center gap-1 p-1 rounded-xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10"
              >
                <button
                  type="button"
                  onClick={() => changeScopeView('personal')}
                  className={`flex-1 sm:flex-none min-h-[34px] px-2.5 sm:px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1 whitespace-nowrap transition-colors cursor-pointer ${
                    scopeView === 'personal'
                      ? 'bg-[var(--accent)] text-white'
                      : 'text-[#5E6B63] dark:text-[#98A69D] hover:text-[#1A2620] dark:hover:text-white'
                  }`}
                >
                  <span aria-hidden="true">👤</span>
                  <span>{isEn ? 'Personal' : 'ส่วนตัว'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => changeScopeView('family')}
                  className={`flex-1 sm:flex-none min-h-[34px] px-2.5 sm:px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1 whitespace-nowrap transition-colors cursor-pointer ${
                    scopeView === 'family'
                      ? 'bg-amber-600 text-white'
                      : 'text-[#5E6B63] dark:text-[#98A69D] hover:text-[#1A2620] dark:hover:text-white'
                  }`}
                >
                  <span aria-hidden="true">🏠</span>
                  <span>{isEn ? 'Family' : 'ครอบครัว'}</span>
                  {familyRoom && familyRoom.sharedGoals.length > 0 && (
                    <span className="font-mono-num text-[10px] opacity-90">
                      ({familyRoom.sharedGoals.length})
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => changeScopeView('all')}
                  className={`flex-1 sm:flex-none min-h-[34px] px-2.5 sm:px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center whitespace-nowrap transition-colors cursor-pointer ${
                    scopeView === 'all'
                      ? 'bg-[var(--accent)] text-white'
                      : 'text-[#5E6B63] dark:text-[#98A69D] hover:text-[#1A2620] dark:hover:text-white'
                  }`}
                >
                  <span>{isEn ? 'All' : 'รวม'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {state && scopeView !== 'family' && (
          <div
            role="tablist"
            aria-label={isEn ? 'Goals sections' : 'มุมมองหน้าเป้าหมาย'}
            className="w-full lg:w-auto max-w-full grid grid-cols-3 items-center gap-1 p-1 rounded-2xl bg-[#FFFDF9] dark:bg-[#1E1A17] border border-[#E5D4C1] dark:border-white/10 shrink-0"
          >
            {(
              [
                {
                  id: 'goals' as const,
                  label: isEn ? 'My Goals' : 'เป้าหมาย',
                  icon: Target,
                },
                {
                  id: 'insights' as const,
                  label: isEn ? 'Charts' : 'กราฟ & สมดุล',
                  icon: BarChart3,
                },
                {
                  id: 'milestones' as const,
                  label: isEn ? 'Badges' : 'เหรียญรางวัล',
                  icon: Award,
                },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = subTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSubTab(tab.id)}
                  className={`min-w-0 justify-center min-h-[36px] px-1.5 sm:px-3 rounded-xl text-[10.5px] sm:text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-[var(--accent)] text-white'
                      : 'text-[#7A5E48] dark:text-[#C8B7A6] hover:text-[#4A3525] dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate whitespace-nowrap">{tab.label}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Context-Aware Customize Mode Banner for Goals Screen */}
      {customizeMode && (
        <div className="rounded-3xl bg-[#EEF6F0] dark:bg-[#15281E] border border-[#2F6B4F]/40 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-sm font-semibold text-[#2F6B4F] dark:text-[#7AC49D]">
                {isEn ? 'Customize Goals Screen' : 'โหมดแก้ไขหน้าจอ: เป้าหมาย'}
              </div>
              <p className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
                {isEn
                  ? 'Show, hide, or reorder sections on your Goals page.'
                  : 'เลือกซ่อน แสดง หรือจัดลำดับส่วนประกอบในหน้าเป้าหมายได้ทันที'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {onResetLayout && (
                <button
                  type="button"
                  onClick={onResetLayout}
                  className="min-h-[34px] px-3 rounded-xl border border-black/10 dark:border-white/15 bg-white dark:bg-[#17211C] text-xs font-medium inline-flex items-center gap-1"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Reset' : 'รีเซ็ต'}</span>
                </button>
              )}
              {onExitCustomizeMode && (
                <button
                  type="button"
                  onClick={onExitCustomizeMode}
                  className="min-h-[34px] px-3.5 rounded-xl bg-[#2F6B4F] text-white text-xs font-semibold"
                >
                  {isEn ? 'Done' : 'เสร็จสิ้น'}
                </button>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            {effectiveSections.map((sec, idx) => {
              const meta = GOALS_SECTION_LABELS[sec.id];
              return (
                <div
                  key={sec.id}
                  className={`flex items-center justify-between gap-2 rounded-2xl px-3 py-2 border text-xs ${
                    sec.visible
                      ? 'bg-white dark:bg-[#17211C] border-black/8 dark:border-white/10'
                      : 'bg-black/[0.03] dark:bg-white/[0.03] border-dashed border-black/15 dark:border-white/15 opacity-65'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-medium truncate">{isEn ? meta.en : meta.th}</div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {onMoveSection && (
                      <>
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => onMoveSection(sec.id, 'up')}
                          aria-label={isEn ? 'Move up' : 'เลื่อนขึ้น'}
                          className="w-7 h-7 rounded-lg border border-black/10 dark:border-white/12 flex items-center justify-center disabled:opacity-30"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === effectiveSections.length - 1}
                          onClick={() => onMoveSection(sec.id, 'down')}
                          aria-label={isEn ? 'Move down' : 'เลื่อนลง'}
                          className="w-7 h-7 rounded-lg border border-black/10 dark:border-white/12 flex items-center justify-center disabled:opacity-30"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                    {onToggleSection && (
                      <button
                        type="button"
                        onClick={() => onToggleSection(sec.id)}
                        className={`min-h-[28px] px-2.5 rounded-lg font-medium inline-flex items-center gap-1 ${
                          sec.visible
                            ? 'bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D]'
                            : 'bg-black/8 dark:bg-white/10 text-[#5E6B63] dark:text-[#98A69D]'
                        }`}
                      >
                        {sec.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                        <span>{sec.visible ? (isEn ? 'Shown' : 'แสดง') : isEn ? 'Hidden' : 'ซ่อน'}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {logFeedback && (
        <div className="p-3.5 rounded-2xl bg-[#2F6B4F]/10 border border-[#2F6B4F]/20 text-xs sm:text-sm font-medium text-[#2F6B4F] dark:text-[#7AC49D]">
          {logFeedback}
        </div>
      )}

      {(scopeView === 'family' || scopeView === 'all') && (
        <section className="space-y-3">
          {!familyRoom ? (
            scopeView === 'family' && (
              <div className="rounded-3xl bg-gradient-to-br from-[#FFFBF3] to-[#F4FAF6] dark:from-[#211C13] dark:to-[#15221B] border-2 border-amber-400/40 p-6 text-center space-y-3">
                <div className="text-3xl">🏡🐾</div>
                <h2 className="text-base font-bold">
                  {isEn ? 'Start Your Family Co-op Goals' : 'เริ่มสร้างเป้าหมายร่วมกับครอบครัว'}
                </h2>
                <p className="text-xs sm:text-sm text-[#5E6B63] dark:text-[#98A69D] max-w-md mx-auto leading-relaxed">
                  {isEn
                    ? 'Create a family home for a 6-digit invite code or join an existing one to track shared goals and send warm cheers together.'
                    : 'สร้างบ้านครอบครัวเพื่อรับรหัสเชิญ 6 หลัก หรือกรอกรหัสเข้าร่วมกับคนรักและครอบครัว เพื่อช่วยกันทำเป้าหมายและส่งกำลังใจให้กัน'}
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  {onOpenFamilyManage && (
                    <button
                      type="button"
                      onClick={onOpenFamilyManage}
                      className="min-h-[42px] px-4 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-semibold"
                    >
                      ⚙️ {isEn ? 'Manage Family Home' : 'จัดการบ้านครอบครัว / รับรหัสเชิญ'}
                    </button>
                  )}
                  {onCreateFamilyGoal && (
                    <button
                      type="button"
                      onClick={onCreateFamilyGoal}
                      className="min-h-[42px] px-4 rounded-xl border border-[#2F6B4F]/35 text-[#2F6B4F] dark:text-[#7AC49D] hover:bg-[#2F6B4F]/8 text-xs sm:text-sm font-semibold"
                    >
                      + {isEn ? 'Create Co-op Goal' : 'สร้างเป้าหมายครอบครัวแรก'}
                    </button>
                  )}
                </div>
              </div>
            )
          ) : (
            <>
              <div className="rounded-2xl bg-[#FFF9ED] dark:bg-[#211C13] border border-amber-400/45 px-4 py-3 flex flex-wrap items-center justify-between gap-2.5">
                <div className="min-w-0">
                  <div className="text-sm font-bold flex items-center gap-2 flex-wrap">
                    <span>🏠 {familyRoom.roomName}</span>
                    <span className="text-[11px] font-mono-num px-2 py-0.5 rounded-lg bg-white/85 dark:bg-white/10 text-amber-800 dark:text-amber-300 border border-amber-400/30">
                      {familyRoom.inviteCode}
                    </span>
                  </div>
                  <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] mt-0.5">
                    {Object.keys(familyRoom.members || {}).length}{' '}
                    {isEn ? 'members' : 'สมาชิกในบ้าน'} · {familyRoom.sharedGoals.length}{' '}
                    {isEn ? 'shared goals' : 'เป้าหมายร่วมกัน'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {onCreateFamilyGoal && (
                    <button
                      type="button"
                      onClick={onCreateFamilyGoal}
                      className="min-h-[36px] px-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{isEn ? 'New Co-op Goal' : 'เพิ่มเป้าหมายครอบครัว'}</span>
                    </button>
                  )}
                  {onOpenFamilyManage && (
                    <button
                      type="button"
                      onClick={onOpenFamilyManage}
                      className="min-h-[36px] px-3 rounded-xl bg-white dark:bg-[#101714] border border-amber-400/40 hover:border-amber-500 text-xs font-semibold whitespace-nowrap"
                    >
                      ⚙️ {isEn ? 'Manage Home' : 'จัดการบ้านครอบครัว'}
                    </button>
                  )}
                </div>
              </div>

              {familyRoom.sharedGoals.length === 0 ? (
                scopeView === 'family' && (
                  <div className="rounded-3xl bg-white dark:bg-[#17211C] border border-dashed border-amber-400/40 p-6 text-center space-y-2.5">
                    <div className="text-2xl">🌱🐾</div>
                    <div className="text-sm font-semibold">
                      {isEn ? 'No shared goals yet' : 'ยังไม่มีเป้าหมายที่ทำร่วมกัน'}
                    </div>
                    {onCreateFamilyGoal && (
                      <button
                        type="button"
                        onClick={onCreateFamilyGoal}
                        className="min-h-[38px] px-4 rounded-xl bg-amber-600 text-white text-xs font-semibold"
                      >
                        + {isEn ? 'Create First Co-op Goal' : 'สร้างเป้าหมายร่วมกับครอบครัว'}
                      </button>
                    )}
                  </div>
                )
              ) : (() => {
                const isFamilyGoalDone = (fg: FamilyRoom['sharedGoals'][number]) => {
                  const famStatus = getFamilyGoalPeriodStatus(fg, todayKey);
                  if (famStatus.isComplete) return true;
                  if (locallyDoneFamilyGoalIds.includes(`${fg.id}:${famStatus.periodKey}`)) return true;
                  return false;
                };

                const completedFamilyCards = familyRoom.sharedGoals.filter((fg) =>
                  isFamilyGoalDone(fg)
                );
                const snoozedFamilyCards = familyRoom.sharedGoals.filter(
                  (fg) =>
                    !isFamilyGoalDone(fg) &&
                    isFamilyGoalSnoozedForToday(fg, dailyLogs, todayKey, state?.snoozedGoalsUntil)
                );
                const activeFamilyCards = familyRoom.sharedGoals.filter(
                  (fg) =>
                    !isFamilyGoalDone(fg) &&
                    !isFamilyGoalSnoozedForToday(fg, dailyLogs, todayKey, state?.snoozedGoalsUntil)
                );

                const handleLogCoopCard = (
                  fg: FamilyRoom['sharedGoals'][number],
                  delta: number
                ) => {
                  const famStatus = getFamilyGoalPeriodStatus(fg, todayKey);
                  if (famStatus.periodLogged + delta >= famStatus.periodTarget) {
                    const doneToken = `${fg.id}:${famStatus.periodKey}`;
                    setLocallyDoneFamilyGoalIds((prev) =>
                      prev.includes(doneToken) ? prev : [...prev, doneToken]
                    );
                  }
                  void onLogFamilyGoalProgress?.(fg.id, delta);
                };

                const renderFamilyGoalCard = (
                  fg: FamilyRoom['sharedGoals'][number],
                  inCompletedZone: boolean
                ) => {
                  const isSnoozedToday = isFamilyGoalSnoozedForToday(
                    fg,
                    dailyLogs,
                    todayKey,
                    state?.snoozedGoalsUntil
                  );

                  return (
                    <UnifiedGoalCard
                      key={fg.id}
                      variant="family"
                      mode="goals"
                      familyGoal={fg}
                      familyRoom={familyRoom}
                      currentFamilyUid={currentFamilyUid}
                      currentUserName={currentUserName}
                      todayKey={todayKey}
                      language={language}
                      isSnoozed={isSnoozedToday}
                      enableSwipe={!customizeMode && !inCompletedZone}
                      onLogFamilyProgress={
                        onLogFamilyGoalProgress
                          ? async (_goalId, delta) => {
                              handleLogCoopCard(fg, delta);
                            }
                          : undefined
                      }
                      onSendFamilyCheer={onSendFamilyCheer}
                      onFocusFamilyPark={() => setGoalCatModal({ kind: 'family', goalId: fg.id })}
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
                      onUnsnoozeToday={
                        onUnsnoozeGoalToday
                          ? () => {
                              onUnsnoozeGoalToday(`family:${fg.id}`);
                              onActionToast?.(
                                isEn ? 'Restored to today ↩️' : 'ดึงกลับมาทำวันนี้แล้ว ↩️',
                                fg.title
                              );
                            }
                          : undefined
                      }
                      onActionToast={onActionToast}
                    />
                  );
                };

                return (
                  <div className="space-y-4">
                    {/* Active Family Goals ("ยังไม่ครบเป้าในรอบนี้") */}
                    {activeFamilyCards.length > 0 ? (
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between px-1">
                          <span className="text-xs font-semibold text-amber-800 dark:text-amber-300">
                            {isEn
                              ? `In progress (${activeFamilyCards.length})`
                              : `ยังไม่ครบเป้าในรอบนี้ (${activeFamilyCards.length})`}
                          </span>
                        </div>
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                          {activeFamilyCards.map((fg) => renderFamilyGoalCard(fg, false))}
                        </div>
                      </div>
                    ) : (
                      (completedFamilyCards.length > 0 || snoozedFamilyCards.length > 0) && (
                        <div className="rounded-2xl bg-[#EDF7F0] dark:bg-[#13261C] border border-emerald-500/35 px-4 py-3 text-xs sm:text-sm font-medium text-[#2F6B4F] dark:text-[#7AC49D] flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                          <span>
                            {snoozedFamilyCards.length > 0 && completedFamilyCards.length === 0
                              ? isEn
                                ? 'All family goals for today are snoozed to tomorrow!'
                                : 'เคลียร์เป้าหมายครอบครัววันนี้แล้ว รายการที่เลื่อนไว้จะกลับมาในวันพรุ่งนี้'
                              : isEn
                              ? 'Every Family Co-op goal is completed for this round! 🎉'
                              : 'เป้าหมายร่วมครอบครัวในรอบนี้ทำครบทุกข้อแล้ว เยี่ยมมากเลยทั้งบ้าน! 🎉'}
                          </span>
                        </div>
                      )
                    )}

                    {/* Completed Family Goals Collapsible Zone */}
                    {completedFamilyCards.length > 0 && (
                      <div className="space-y-2.5 pt-1">
                        <button
                          type="button"
                          onClick={() => setShowCompletedFamilyGoals((v) => !v)}
                          className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-[#EDF7F0]/90 dark:bg-[#13241B] border border-emerald-500/30 text-xs font-semibold text-[#2F6B4F] dark:text-[#7AC49D] hover:bg-[#E2F3E8] dark:hover:bg-[#172E22] transition-colors"
                        >
                          <span className="inline-flex items-center gap-1.5">
                            <CheckCircle2 className="w-4 h-4 shrink-0" />
                            <span>
                              {isEn
                                ? `✅ Completed This Period (${completedFamilyCards.length})`
                                : `✅ ทำสำเร็จแล้วในรอบนี้ (${completedFamilyCards.length})`}
                            </span>
                          </span>
                          <ChevronDown
                            className={`w-4 h-4 transition-transform ${
                              showCompletedFamilyGoals ? 'rotate-180' : ''
                            }`}
                          />
                        </button>
                        {showCompletedFamilyGoals && (
                          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                            {completedFamilyCards.map((fg) => renderFamilyGoalCard(fg, true))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Snoozed Family Goals Collapsible Zone */}
                    {snoozedFamilyCards.length > 0 && (
                      <div className="space-y-2.5">
                        <button
                          type="button"
                          onClick={() => setShowSnoozedFamilyGoals((v) => !v)}
                          className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-[#FAF6EE] dark:bg-[#1E1A14] border border-amber-500/25 text-xs font-semibold text-[#8A5A1E] dark:text-[#E8BE82] hover:bg-[#F5EDE0] dark:hover:bg-[#262017] transition-colors"
                        >
                          <span className="inline-flex items-center gap-1.5">
                            <span>
                              {isEn
                                ? `➡️ Snoozed to Tomorrow (${snoozedFamilyCards.length})`
                                : `➡️ เลื่อนไปทำพรุ่งนี้ (${snoozedFamilyCards.length})`}
                            </span>
                          </span>
                          <ChevronDown
                            className={`w-4 h-4 transition-transform ${
                              showSnoozedFamilyGoals ? 'rotate-180' : ''
                            }`}
                          />
                        </button>
                        {showSnoozedFamilyGoals && (
                          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                            {snoozedFamilyCards.map((fg) => renderFamilyGoalCard(fg, false))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })()}
            </>
          )}
        </section>
      )}

      {(scopeView === 'personal' || scopeView === 'all') && (
        <>
          {scopeView === 'all' && (
            <div className="pt-1 flex items-center gap-2 text-xs font-semibold text-[#5E6B63] dark:text-[#98A69D]">
              <span>👤 {isEn ? 'Personal Goals' : 'เป้าหมายส่วนตัวของคุณ'}</span>
            </div>
          )}
          {subTab === 'goals' && (() => {
            const visibleSections = effectiveSections.filter(
              (s) => s.visible || (s.id === 'activeGoals' && Boolean(highlightedGoalId))
            );
            const hasHorizon = visibleSections.some((s) => s.id === 'horizonFilter');
            const hasDimension = visibleSections.some((s) => s.id === 'dimensionFilter');
            let renderedCombinedFilterRow = false;

            return (
              <div className="space-y-4">
                {visibleSections.map((s) => {
                  if (
                    hasHorizon &&
                    hasDimension &&
                    (s.id === 'horizonFilter' || s.id === 'dimensionFilter')
                  ) {
                    if (renderedCombinedFilterRow) return null;
                    renderedCombinedFilterRow = true;
                    return (
                      <div
                        key="combinedFilterRow"
                        className="grid grid-cols-2 gap-2 items-center"
                      >
                        {renderHorizonDropdown()}
                        {renderDimensionDropdown()}
                      </div>
                    );
                  }
                  return renderSection(s.id);
                })}
              </div>
            );
          })()}

          {subTab === 'insights' && state && (
            <div className="relative">
              {!isPro && (
                <div className="mb-4 rounded-3xl bg-[#FAF8F4] dark:bg-[#16201B] border border-[#C98827]/45 shadow-md p-5 text-center space-y-3">
                  <div className="w-11 h-11 rounded-2xl bg-[#B87318]/15 text-[#9A5E0F] dark:text-[#F2C078] flex items-center justify-center mx-auto">
                    <Crown className="w-6 h-6" />
                  </div>
                  <div className="space-y-1 max-w-md mx-auto">
                    <h3 className="text-base font-bold text-[#1A2620] dark:text-[#EDF2EE]">
                      {isEn
                        ? 'Unlock 6-Dimension Life Balance & Deep Analytics'
                        : 'ปลดล็อกกราฟสมดุลชีวิต 6 ด้าน และรายงานเชิงลึก'}
                    </h3>
                    <p className="text-xs sm:text-sm text-[#54635B] dark:text-[#A3B2A9] leading-relaxed">
                      {isEn
                        ? 'See your complete 6-dimension radar, long-term goal momentum, and export PDF / CSV reports with Cattery Pro.'
                        : 'ดูกราฟสมดุลชีวิตครบทั้ง 6 ด้าน แนวโน้มความสม่ำเสมอระยะยาว และส่งออกรายงาน PDF / CSV ได้ถาวรด้วย Cattery Pro'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRequestPro?.('insights')}
                    className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#2F6B4F] hover:bg-[#24543D] text-white text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Sparkles className="w-4 h-4 shrink-0" />
                    <span>{isEn ? 'Unlock Cattery Pro' : 'ปลดล็อก Cattery Pro ถาวร'}</span>
                  </button>
                </div>
              )}
              <div
                className={
                  !isPro ? 'blur-[5px] pointer-events-none select-none opacity-75' : undefined
                }
              >
                <WeeklyInsightsModule
                  state={state}
                  onNavigateTab={(tab) => onNavigateTab?.(tab)}
                  onOpenOnboarding={onOpenOnboarding}
                />
              </div>
            </div>
          )}

          {subTab === 'milestones' && state && (
            <MilestonesSection
              state={state}
              onNavigateCatShop={onNavigateTab ? () => onNavigateTab('garden') : undefined}
            />
          )}
        </>
      )}

      {/* In-place Cat Detail Modal Overlay (keeps user on Goals page & exact scroll position on close) */}
      {goalCatModal && (() => {
        if (goalCatModal.kind === 'personal') {
          const cat = cats.find((c) => c.id === goalCatModal.catId);
          if (!cat) return null;
          const linkedGoal = goals.find((g) => g.id === cat.goalId);
          const coatMeta = getCatCoatMeta(cat.coat);
          const stageInfo = getCatStageInfo(cat.xp);
          const dimMeta = DIMENSION_MAP[cat.dimension];
          const periodStatus = linkedGoal
            ? getGoalPeriodStatus(linkedGoal, dailyLogs, todayKey)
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
              onClick={() => setGoalCatModal(null)}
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
                    onClick={() => setGoalCatModal(null)}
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
                    {onPetCat && (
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
                    )}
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
                    onClick={() => setGoalCatModal(null)}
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
        const fg = (familyRoom?.sharedGoals || []).find((g) => g.id === goalCatModal.goalId);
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
            onClick={() => setGoalCatModal(null)}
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
                  onClick={() => setGoalCatModal(null)}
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
                onClick={() => setGoalCatModal(null)}
                className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-[#F3F0E9] dark:bg-white/10 text-xs font-semibold text-[#1A2620] dark:text-[#EDF2EE]"
              >
                {isEn ? 'Close' : 'ปิดหน้าต่าง'}
              </button>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
