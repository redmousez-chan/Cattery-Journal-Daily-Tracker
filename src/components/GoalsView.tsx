import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Award,
  BarChart3,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  Eye,
  EyeOff,
  Fish,
  Heart,
  Info,
  LayoutGrid,
  List,
  Lock,
  Plus,
  RotateCcw,
  Tag,
  Target,
  Trophy,
  X,
} from 'lucide-react';
import {
  FAMILY_MAX_GOALS,
  FREE_MAX_GOALS,
  countPersonalGoalsForQuota,
  type ProPaywallReason,
} from '../services/proEntitlement';
import {
  DEFAULT_GOALS_SECTIONS,
  DIMENSIONS,
  DIMENSION_MAP,
  GOALS_SECTION_LABELS,
  HORIZON_META,
  getCanonicalCatDimension,
  getCatAgeStageFromProgress,
  getCatBodyCondition,
  getCatBodyConditionLabel,
  getCatBodyScore,
  getCatCareStatus,
  getCatCoatMeta,
  getCatStageInfo,
  getEffectiveCatGoalProgressPercent,
  getGentleSisterCheckinFeedback,
  getGoalProgressPercent,
  resolveValidLinkedGoalForCat,
} from '../data/dimensions';
import { getLogicalTodayKey } from '../utils/logicalDate';
import {
  FOOD_PORTIONS,
  previewGoalFoodAward,
  type FeedPortionType,
} from '../hooks/useJournalStore';
import { CAT_TOY_META, resolveCatToyType } from '../data/catToys';
import { CatBodyShapeGauge, CatCareActionBar } from './UnifiedCatCareControls';
import { getT } from '../data/i18n';
import type {
  AppLanguage,
  AppState,
  CompanionCat,
  DailyTrackerLog,
  FamilyGoalEditPatch,
  FamilyRoom,
  Goal,
  GoalHorizon,
  GoalsSectionConfig,
  GoalsSectionId,
  HealthDailyRecord,
  LifeDimension,
} from '../types/journal';
import { UnifiedCatAvatar } from './UnifiedCatAvatar';
import {
  resolveCatDisplayProfile,
  resolveFamilyGoalCatDisplayProfile,
} from '../utils/catDisplay';
import { PageTipBanner } from './PageTipBanner';
import { WeeklyInsightsModule } from './WeeklyInsightsModule';
import { MilestonesSection } from './MilestonesSection';
import {
  FamilyBalanceInsightsPanel,
  FamilyMilestonesPanel,
} from './FamilyInsightsAndMilestones';
import {
  formatGoalFrequencyTarget,
  getFamilyGoalPeriodStatus,
  getGoalPeriodStatus,
  isActivePersonalGoal,
  isFamilyGoalSnoozedForToday,
  isGoalSnoozedForToday,
  sortFamilyGoalsByPriority,
  sortGoalsByPriority,
} from '../utils/goalPeriod';
import { UnifiedGoalCard } from './UnifiedGoalCard';
import { GoalOverviewGridCard } from './GoalOverviewGridCard';
import { GoalDetailModal } from './GoalDetailModal';
import { FamilyStackedProgressBar } from './FamilyStackedProgressBar';
import {
  FAMILY_PARK_TREAT_COST,
  MAX_FAMILY_MEMBERS,
  computeCoopGoalCatStats,
  getApprovedFamilyMemberCount,
  getFamilyGoalCatCareKey,
  getRoomCoopStats,
} from '../services/familySyncService';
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
  onFeedCat?: (catId: string, portion: FeedPortionType) => void;
  onFeedCatQuick?: (catId: string) => boolean;
  onPlayWithCat?: (catId: string) => void;
  onQuickNoteForGoal?: (goal: Goal, mode: 'note' | 'event') => void;
  onQuickFinanceForGoal?: (goal: Goal) => void;
  onViewGoalStats?: (goal: Goal) => void;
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
  onUpdateFamilyGoal?: (goalId: string, patch: FamilyGoalEditPatch) => Promise<void>;
  onRenewFamilyGoal?: (goalId: string) => Promise<void>;
  onDeleteFamilyGoal?: (goalId: string) => Promise<void>;
  onSubmitFamilyGoalChangeRequest?: (
    goalId: string,
    input: { reason: string; proposedPatch: FamilyGoalEditPatch }
  ) => Promise<void>;
  onResolveFamilyGoalChangeRequest?: (
    goalId: string,
    requestId: string,
    decision: 'approved' | 'rejected'
  ) => Promise<void>;
  sharedTreats?: number;
  onCareFamilyGoalCat?: (
    goalId: string,
    action: 'pet' | 'treat' | 'play',
    portion?: FeedPortionType
  ) => Promise<void>;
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
  onOpenRewardHistory?: (filter?: 'all' | 'coins' | 'treats') => void;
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
  onPetCat,
  onFeedCat,
  onFeedCatQuick,
  onPlayWithCat,
  onQuickNoteForGoal,
  onQuickFinanceForGoal,
  onViewGoalStats,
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
  onUpdateFamilyGoal,
  onRenewFamilyGoal,
  onDeleteFamilyGoal,
  onSubmitFamilyGoalChangeRequest,
  onResolveFamilyGoalChangeRequest,
  sharedTreats = 0,
  onCareFamilyGoalCat,
  onSendFamilyCheer,
  onSyncHealthConnectGoalsNow,
  onToggleGoalHealthConnect,
  isPro = false,
  onRequestPro,
  onOpenRewardHistory,
}) => {
  const isEn = language === 'en';
  const locale = isEn ? 'en-US' : 'th-TH';
  const t = getT(language);
  const [scopeView, setScopeView] = useState<'personal' | 'family' | 'all'>(
    initialScope || 'personal'
  );
  const [showFamilyRules, setShowFamilyRules] = useState(false);
  const [showCompletedPersonalGoals, setShowCompletedPersonalGoals] = useState(false);
  const [showSnoozedPersonalGoals, setShowSnoozedPersonalGoals] = useState(false);
  const [showCompletedFamilyGoals, setShowCompletedFamilyGoals] = useState(false);
  const [showSnoozedFamilyGoals, setShowSnoozedFamilyGoals] = useState(false);
  const [locallyDoneFamilyGoalIds, setLocallyDoneFamilyGoalIds] = useState<string[]>([]);
  const [goalCatModal, setGoalCatModal] = useState<
    { kind: 'personal'; catId: string } | { kind: 'family'; goalId: string } | null
  >(null);
  const [familyCatBusy, setFamilyCatBusy] = useState(false);
  const [familyCatAnim, setFamilyCatAnim] = useState<'idle' | 'jumping' | 'eating'>('idle');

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
  const [goalsViewMode, setGoalsViewMode] = useState<'list' | 'overview'>(() => {
    try {
      return localStorage.getItem('cattery_goals_view_mode') === 'overview' ? 'overview' : 'list';
    } catch {
      return 'list';
    }
  });
  const [heatmapRange, setHeatmapRange] = useState<14 | 28>(() => {
    try {
      return localStorage.getItem('cattery_goals_heatmap_days') === '28' ? 28 : 14;
    } catch {
      return 14;
    }
  });
  const [overviewDetailGoalId, setOverviewDetailGoalId] = useState<string | null>(null);
  const [overviewDetailFamilyGoalId, setOverviewDetailFamilyGoalId] = useState<string | null>(null);
  const [horizonFilter, setHorizonFilter] = useState<GoalHorizon | 'all'>('all');
  const [dimensionFilter, setDimensionFilter] = useState<LifeDimension | 'all'>('all');
  const [openFilterMenu, setOpenFilterMenu] = useState<'horizon' | 'dimension' | null>(null);
  const [openMenuGoalId, setOpenMenuGoalId] = useState<string | null>(null);
  const [logFeedback, setLogFeedback] = useState<string>('');
  const [highlightedGoalId, setHighlightedGoalId] = useState<string | null>(null);

  const handleSetGoalsViewMode = (mode: 'list' | 'overview') => {
    setGoalsViewMode(mode);
    try {
      localStorage.setItem('cattery_goals_view_mode', mode);
    } catch {
      // ignore storage errors
    }
  };

  const handleSetHeatmapRange = (days: 14 | 28) => {
    setHeatmapRange(days);
    try {
      localStorage.setItem('cattery_goals_heatmap_days', String(days));
    } catch {
      // ignore storage errors
    }
  };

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

  // Support Android System Back Gesture & Escape for GoalsView local modals & menus
  useEffect(() => {
    if (!goalCatModal && !overviewDetailGoalId && !openMenuGoalId && !openFilterMenu) return;
    const handleCloseTopmost = (e: Event) => {
      if (e.defaultPrevented) return;
      if (overviewDetailGoalId) {
        setOverviewDetailGoalId(null);
        e.preventDefault();
        return;
      }
      if (goalCatModal) {
        setGoalCatModal(null);
        e.preventDefault();
        return;
      }
      if (openMenuGoalId || openFilterMenu) {
        setOpenMenuGoalId(null);
        setOpenFilterMenu(null);
        e.preventDefault();
      }
    };
    window.addEventListener('cattery:close-topmost-modal', handleCloseTopmost);
    return () => window.removeEventListener('cattery:close-topmost-modal', handleCloseTopmost);
  }, [goalCatModal, overviewDetailGoalId, openMenuGoalId, openFilterMenu]);

  useEffect(() => {
    if (!focusedGoalId) return;
    setSubTab('goals');
    setHorizonFilter('all');
    setDimensionFilter('all');
    setHighlightedGoalId(focusedGoalId);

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

  const activeGoals = useMemo(() => goals.filter((g) => isActivePersonalGoal(g)), [goals]);
  const endedGoals = useMemo(() => goals.filter((g) => g.trackingEnded), [goals]);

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
    return sortGoalsByPriority(activeGoals, dailyLogs, todayKey).filter((g) => {
      if (horizonFilter !== 'all' && g.horizon !== horizonFilter) return false;
      if (dimensionFilter !== 'all' && g.dimension !== dimensionFilter) return false;
      return true;
    });
  }, [activeGoals, dailyLogs, todayKey, horizonFilter, dimensionFilter]);

  const handleLogWithFeedback = (goal: Goal, amount: number) => {
    if (!Number.isFinite(amount) || amount === 0) return;
    const prevToday = todayLog?.goalProgress?.[goal.id] || 0;

    if (amount < 0) {
      if (prevToday <= 0 && goal.currentProgress <= 0) return;
      onLogGoalProgress(goal.id, amount);
      const nextTotalPct = getGoalProgressPercent({
        ...goal,
        currentProgress: Math.max(0, goal.currentProgress + amount),
      });
      const detail = `${amount.toLocaleString(locale)} ${goal.unit} → ${nextTotalPct}%`;
      setLogFeedback(
        isEn ? `Adjusted progress (${detail})` : `ปรับลดความคืบหน้าแล้ว (${detail})`
      );
      onActionToast?.(
        isEn ? `Adjusted: ${goal.title}` : `ปรับลดยอด "${goal.title}" แล้ว`,
        detail
      );
      setTimeout(() => setLogFeedback(''), 4000);
      return;
    }

    const earnedFood = previewGoalFoodAward(
      state ?? {
        goals,
        cats,
        dailyLogs,
        weeklyBonusKeys: [],
        customDayStart: undefined,
      },
      goal,
      amount,
      todayKey
    );
    const nextTotalPct = getGoalProgressPercent({
      ...goal,
      currentProgress: Math.max(0, goal.currentProgress + amount),
    });
    const isMini = goal.miniHabitModeDate === todayKey;

    onLogGoalProgress(goal.id, amount);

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

  const renderHorizonDropdown = () => {
    const isSelected = horizonFilter !== 'all';
    const isMenuOpen = openFilterMenu === 'horizon';
    const selectedLabel = isSelected
      ? isEn
        ? HORIZON_META[horizonFilter].shortEn
        : HORIZON_META[horizonFilter].shortTh
      : isEn
      ? 'All Horizons'
      : 'ทุกช่วงเวลา';
    const buttonAriaLabel = isEn
      ? `Filter by time horizon: ${selectedLabel}`
      : `ตัวกรองช่วงเวลา: ${selectedLabel}`;

    return (
      <div
        className="relative shrink-0"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          data-no-elderly-wrap="true"
          className={`min-h-[42px] rounded-xl inline-flex items-center transition-colors border ${
            isSelected
              ? 'bg-[#1A2620] text-white dark:bg-[#EDF2EE] dark:text-[#101714] border-transparent shadow-xs'
              : 'bg-white dark:bg-[#17211C] border-black/10 dark:border-white/12 text-[#1A2620] dark:text-[#EDF2EE] hover:border-[#2F6B4F]'
          }`}
        >
          <button
            type="button"
            data-elderly-compact="true"
            data-no-elderly-wrap="true"
            aria-haspopup="listbox"
            aria-expanded={isMenuOpen}
            aria-label={buttonAriaLabel}
            title={buttonAriaLabel}
            onClick={() =>
              setOpenFilterMenu((prev) => (prev === 'horizon' ? null : 'horizon'))
            }
            className="min-h-[42px] px-2.5 sm:px-3 inline-flex items-center justify-center gap-1 text-xs font-medium whitespace-nowrap cursor-pointer"
          >
            <Calendar className="w-4 h-4 shrink-0" />
            {isSelected && (
              <span
                className="w-2 h-2 rounded-full bg-emerald-400 dark:bg-[#2F6B4F] shrink-0"
                aria-hidden="true"
              />
            )}
            <ChevronDown
              className={`w-3.5 h-3.5 shrink-0 opacity-75 transition-transform ${
                isMenuOpen ? 'rotate-180' : ''
              }`}
            />
          </button>
          {isSelected && (
            <button
              type="button"
              data-elderly-compact="true"
              onClick={() => {
                setHorizonFilter('all');
                setOpenFilterMenu(null);
              }}
              aria-label={isEn ? 'Reset horizon filter' : 'ล้างตัวกรองช่วงเวลา'}
              title={isEn ? 'Reset horizon filter' : 'ล้างตัวกรองช่วงเวลา'}
              className="w-7 min-h-[42px] shrink-0 flex items-center justify-center border-l border-white/20 dark:border-black/15 hover:bg-black/10 rounded-r-xl cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {isMenuOpen && (
          <div
            role="listbox"
            aria-label={isEn ? 'Filter by horizon' : 'ตัวกรองช่วงเวลา'}
            className="absolute left-0 top-full mt-1.5 z-50 min-w-[200px] max-w-[calc(100vw-2rem)] rounded-2xl bg-white dark:bg-[#1B2620] border border-black/10 dark:border-white/15 shadow-xl p-1.5 space-y-0.5"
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
                {isEn ? 'All Horizons' : 'ทุกช่วงเวลา'}
              </span>
              <span className="inline-flex items-center gap-1.5 shrink-0">
                <span
                  className={`text-[11px] font-mono-num tabular-nums ${
                    horizonFilter === 'all' ? 'opacity-85' : 'text-[#5E6B63] dark:text-[#98A69D]'
                  }`}
                >
                  {activeGoals.length}
                </span>
                {horizonFilter === 'all' && <Check className="w-3.5 h-3.5 shrink-0" />}
              </span>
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
    const activeDimMeta = isSelected ? DIMENSION_MAP[dimensionFilter] : null;
    const selectedLabel = activeDimMeta
      ? isEn
        ? activeDimMeta.labelEn
        : activeDimMeta.labelTh
      : isEn
      ? 'All Dimensions'
      : 'ทุกมิติ';
    const buttonAriaLabel = isEn
      ? `Filter by life dimension: ${selectedLabel}`
      : `ตัวกรองมิติชีวิต: ${selectedLabel}`;

    return (
      <div
        className="relative shrink-0"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          data-no-elderly-wrap="true"
          className={`min-h-[42px] rounded-xl inline-flex items-center transition-colors border ${
            isSelected
              ? 'bg-white dark:bg-[#17211C] text-[#1A2620] dark:text-[#EDF2EE] shadow-xs border-2'
              : 'bg-white dark:bg-[#17211C] border-black/10 dark:border-white/12 text-[#1A2620] dark:text-[#EDF2EE] hover:border-[#2F6B4F]'
          }`}
          style={activeDimMeta ? { borderColor: activeDimMeta.accentHex } : undefined}
        >
          <button
            type="button"
            data-elderly-compact="true"
            data-no-elderly-wrap="true"
            aria-haspopup="listbox"
            aria-expanded={isMenuOpen}
            aria-label={buttonAriaLabel}
            title={buttonAriaLabel}
            onClick={() =>
              setOpenFilterMenu((prev) => (prev === 'dimension' ? null : 'dimension'))
            }
            className="min-h-[40px] px-2.5 sm:px-3 inline-flex items-center justify-center gap-1 text-xs font-medium whitespace-nowrap cursor-pointer"
          >
            <Tag
              className="w-4 h-4 shrink-0"
              style={activeDimMeta ? { color: activeDimMeta.accentHex } : undefined}
            />
            {activeDimMeta && (
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: activeDimMeta.accentHex }}
                aria-hidden="true"
              />
            )}
            <ChevronDown
              className={`w-3.5 h-3.5 shrink-0 opacity-75 transition-transform ${
                isMenuOpen ? 'rotate-180' : ''
              }`}
            />
          </button>
          {isSelected && (
            <button
              type="button"
              data-elderly-compact="true"
              onClick={() => {
                setDimensionFilter('all');
                setOpenFilterMenu(null);
              }}
              aria-label={isEn ? 'Reset dimension filter' : 'ล้างตัวกรองมิติชีวิต'}
              title={isEn ? 'Reset dimension filter' : 'ล้างตัวกรองมิติชีวิต'}
              className="w-7 min-h-[40px] shrink-0 flex items-center justify-center border-l border-black/10 dark:border-white/12 hover:bg-black/5 dark:hover:bg-white/8 rounded-r-xl cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {isMenuOpen && (
          <div
            role="listbox"
            aria-label={isEn ? 'Filter by life dimension' : 'ตัวกรอง 6 มิติชีวิต'}
            className="absolute left-0 top-full mt-1.5 z-50 min-w-[200px] max-w-[calc(100vw-2rem)] rounded-2xl bg-white dark:bg-[#1B2620] border border-black/10 dark:border-white/15 shadow-xl p-1.5 space-y-0.5"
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
              const personalDimCount = activeGoals.filter((g) => g.dimension === d.id).length;
              const familyDimCount = (familyRoom?.sharedGoals || []).filter(
                (fg) => fg.dimension === d.id
              ).length;
              const count =
                scopeView === 'family'
                  ? familyDimCount
                  : scopeView === 'all'
                  ? personalDimCount + familyDimCount
                  : personalDimCount;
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
                  <span className="inline-flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: active ? '#FFFFFF' : d.accentHex }}
                      aria-hidden="true"
                    />
                    <span className="truncate whitespace-nowrap">
                      {isEn ? d.labelEn : d.labelTh}
                    </span>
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

  const renderViewModeSwitcher = () => (
    <div
      role="group"
      data-no-elderly-wrap="true"
      aria-label={isEn ? 'Switch goals view mode' : 'สลับมุมมองรายการและภาพรวม'}
      className="inline-flex items-center p-1 rounded-xl bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/12 shrink-0 min-h-[42px] ml-auto"
    >
      <button
        type="button"
        data-elderly-compact="true"
        data-senior-keep-size="true"
        data-minimal-icon-only="true"
        aria-label={isEn ? 'List view' : 'มุมมองรายการ'}
        title={isEn ? 'List view' : 'มุมมองรายการ'}
        onClick={() => handleSetGoalsViewMode('list')}
        aria-pressed={goalsViewMode === 'list'}
        className={`min-h-[32px] px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap transition-colors cursor-pointer ${
          goalsViewMode === 'list'
            ? 'bg-[var(--accent)] text-white shadow-2xs'
            : 'text-[#5E6B63] dark:text-[#98A69D] hover:text-[#1A2620] dark:hover:text-white'
        }`}
      >
        <List className="w-3.5 h-3.5 shrink-0" />
        <span data-senior-keep-size="true">{isEn ? 'List' : 'รายการ'}</span>
      </button>
      <button
        type="button"
        data-elderly-compact="true"
        data-senior-keep-size="true"
        data-minimal-icon-only="true"
        aria-label={isEn ? 'Overview Grid view' : 'มุมมองภาพรวม'}
        title={isEn ? 'Overview Grid view' : 'มุมมองภาพรวม'}
        onClick={() => handleSetGoalsViewMode('overview')}
        aria-pressed={goalsViewMode === 'overview'}
        className={`min-h-[32px] px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap transition-colors cursor-pointer ${
          goalsViewMode === 'overview'
            ? 'bg-[var(--accent)] text-white shadow-2xs'
            : 'text-[#5E6B63] dark:text-[#98A69D] hover:text-[#1A2620] dark:hover:text-white'
        }`}
      >
        <LayoutGrid className="w-3.5 h-3.5 shrink-0" />
        <span data-senior-keep-size="true">{isEn ? 'Overview' : 'ภาพรวม'}</span>
      </button>
    </div>
  );

  const renderHeatmapLegendBar = () => (
    <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
        <span className="inline-flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-[3px] bg-[var(--accent)] inline-block" />
          <span>{isEn ? 'Done' : 'ทำสำเร็จ'}</span>
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-[3px] bg-[#DFF2E6] dark:bg-[#1E3B2B] inline-flex items-center justify-center">
            <span className="w-1 h-1 rounded-full bg-[#3A8F66] dark:bg-[#7AC49D]" />
          </span>
          <span>{isEn ? 'Rest Day' : 'วันพักใจ'}</span>
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-[3px] bg-black/[0.11] dark:bg-white/[0.15] inline-block" />
          <span>{isEn ? 'Not yet' : 'ยังไม่ทำ'}</span>
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-[3px] bg-stone-200/35 dark:bg-white/[0.04] border border-dashed border-black/20 dark:border-white/20 opacity-60 inline-block" />
          <span>{isEn ? 'Out of range' : 'นอกช่วงเวลา'}</span>
        </span>
      </div>

      <div
        role="group"
        data-no-elderly-wrap="true"
        aria-label={isEn ? 'Heatmap time range' : 'ช่วงเวลาย้อนหลัง'}
        className="inline-flex items-center p-0.5 rounded-xl bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/12 shrink-0"
      >
        {([14, 28] as const).map((days) => {
          const active = heatmapRange === days;
          return (
            <button
              key={days}
              type="button"
              data-elderly-compact="true"
              data-senior-keep-size="true"
              onClick={() => handleSetHeatmapRange(days)}
              aria-pressed={active}
              className={`min-h-[28px] px-2.5 rounded-lg text-[11px] font-mono-num font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                active
                  ? 'bg-[var(--accent)] text-white shadow-2xs'
                  : 'text-[#5E6B63] dark:text-[#98A69D] hover:text-[#1A2620] dark:hover:text-white'
              }`}
            >
              {days} {isEn ? 'days' : 'วัน'}
            </button>
          );
        })}
      </div>
    </div>
  );

  const renderSection = (sectionId: GoalsSectionId) => {
    switch (sectionId) {
      case 'horizonFilter':
        return (
          <div
            key="horizonFilter"
            data-senior-filter-wrap="true"
            className="flex flex-wrap items-center justify-between gap-2"
          >
            {renderHorizonDropdown()}
            {renderViewModeSwitcher()}
          </div>
        );

      case 'dimensionFilter':
        return (
          <div
            key="dimensionFilter"
            data-senior-filter-wrap="true"
            className="flex flex-wrap items-center justify-between gap-2"
          >
            {renderDimensionDropdown()}
            {renderViewModeSwitcher()}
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
                  <div className="flex items-center justify-between gap-2 min-w-0">
                    <span className="text-xs sm:text-sm font-bold text-[#4A3525] dark:text-[#F4ECE4] min-w-0">
                      {isEn ? 'Overall Progress' : 'ความคืบหน้าภาพรวม'}
                    </span>
                    <span className="text-xs font-mono-num font-bold text-[var(--accent)] dark:text-[var(--accent-dark-text)] whitespace-nowrap shrink-0">
                      {doneCount}/{totalCount} ({overallPct}%)
                    </span>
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
                {(() => {
                  const totalPersonalGoalCount = countPersonalGoalsForQuota(goals, cats);
                  const atFreeCap = !isPro && totalPersonalGoalCount >= FREE_MAX_GOALS;
                  return (
                    <button
                      type="button"
                      onClick={() =>
                        onOpenOnboarding(dimensionFilter !== 'all' ? dimensionFilter : undefined)
                      }
                      className="min-h-[40px] px-4 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      {atFreeCap ? (
                        <Lock className="w-3.5 h-3.5 shrink-0" />
                      ) : (
                        <Plus className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span>
                        {isEn ? 'Create Goal' : 'สร้างเป้าหมายใหม่'}
                        {!isPro
                          ? ` (${Math.min(totalPersonalGoalCount, FREE_MAX_GOALS)}/${FREE_MAX_GOALS}${atFreeCap ? ' · Pro' : ''})`
                          : ''}
                      </span>
                    </button>
                  );
                })()}
              </div>
            ) : goalsViewMode === 'overview' ? (
              <div className="space-y-3">
                {/* Routine at a Glance Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                  {filteredGoals.map((goal) => {
                    const isSnoozedToday = isGoalSnoozedForToday(
                      goal,
                      dailyLogs,
                      todayKey,
                      state?.snoozedGoalsUntil
                    );
                    return (
                      <GoalOverviewGridCard
                        key={goal.id}
                        goal={goal}
                        dailyLogs={dailyLogs}
                        todayKey={todayKey}
                        rangeDays={heatmapRange}
                        language={language}
                        isSnoozed={isSnoozedToday}
                        onSelectGoal={(g) => setOverviewDetailGoalId(g.id)}
                        onQuickLog={(g, amount) => handleLogWithFeedback(g, amount)}
                      />
                    );
                  })}
                </div>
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
                const linkedCat =
                  cats.find((c) => !c.archivedRetired && !c.inHallOfFame && c.goalId === goal.id) ||
                  cats.find((c) => c.goalId === goal.id);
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
                      allGoals={goals}
                      allCats={cats}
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
                      onViewStats={onViewGoalStats}
                      onScaleTarget={onScaleGoalTarget}
                      onOpenCompletion={onOpenGoalCompletion}
                      onShareGoal={onShareGoal}
                      onActionToast={onActionToast}
                      healthData={state?.healthData}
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
                              : `กำลังค่อยๆ ทำในรอบนี้ (${incompleteGoals.length})`}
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
              <p
                data-minimal-subtitle="true"
                className="text-xs text-[#5E6B63] dark:text-[#98A69D] break-words"
              >
                {isEn
                  ? 'Goals that finished tracking in this category. Renew anytime or dismiss permanently.'
                  : 'เป้าหมายที่จบการติดตามแล้วในหมวดนี้ สามารถกดต่ออายุเพื่อกลับมาทำต่อ หรือปิดทิ้งไม่ให้แสดงอีกได้'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredEndedGoals.map((goal) => {
              const dim = DIMENSION_MAP[goal.dimension];
              const pct = getGoalProgressPercent(goal);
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

      case 'addGoalCta': {
        const totalPersonalGoalCount = countPersonalGoalsForQuota(goals, cats);
        const atFreeCap = !isPro && totalPersonalGoalCount >= FREE_MAX_GOALS;
        return (
          <div key="addGoalCta" className="flex justify-center pt-1">
            <button
              type="button"
              onClick={() =>
                onOpenOnboarding(dimensionFilter === 'all' ? undefined : dimensionFilter)
              }
              className="w-full sm:w-auto min-h-[46px] px-6 rounded-2xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-2xs transition-colors whitespace-nowrap"
            >
              {atFreeCap ? (
                <Lock className="w-4 h-4 shrink-0" />
              ) : (
                <Plus className="w-4 h-4 shrink-0" />
              )}
              <span>
                {t.goalsCreateBtn}
                {!isPro
                  ? ` (${Math.min(totalPersonalGoalCount, FREE_MAX_GOALS)}/${FREE_MAX_GOALS}${atFreeCap ? ' · Pro' : ''})`
                  : ''}
              </span>
            </button>
          </div>
        );
      }
    }
  };

  return (
    <div className="space-y-3.5 sm:space-y-4 pb-28">
      {/* First-Time Contextual Tip Banner (Goals) */}
      {!customizeMode && <PageTipBanner tipId="goals" language={language} />}

      {/* Balanced 2-Row Responsive Header (prevents overlap on iPad / Mobile / Desktop) */}
      {(() => {
        const visibleSections = effectiveSections.filter(
          (s) => s.visible || (s.id === 'activeGoals' && Boolean(highlightedGoalId))
        );
        const showHorizon =
          scopeView !== 'family' && visibleSections.some((s) => s.id === 'horizonFilter');
        const showDimension =
          scopeView === 'family' || visibleSections.some((s) => s.id === 'dimensionFilter');
        const hasAnyGoalForOverview =
          (scopeView !== 'family' && filteredGoals.length > 0) ||
          (scopeView !== 'personal' && (familyRoom?.sharedGoals?.length || 0) > 0);

        return (
          <div data-tour="goals-section" className="space-y-2.5 sm:space-y-3 min-w-0">
            {/* Row 1: Page Title (left) + Goals | Charts | Badges switcher (right) */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 min-w-0">
              <h1 className="text-xl sm:text-2xl font-semibold break-words shrink-0">
                {t.goalsPageTitle}
              </h1>

              {state && (
                <div
                  role="tablist"
                  data-senior-tab-grid="3"
                  aria-label={isEn ? 'Goals sections' : 'มุมมองหน้าเป้าหมาย'}
                  className="w-full md:w-auto max-w-full grid grid-cols-3 gap-1.5 p-1.5 rounded-2xl bg-[#FFFDF9] dark:bg-[#1E1A17] border border-[#E5D4C1] dark:border-white/10 shrink-0"
                >
                  {(
                    [
                      {
                        id: 'goals' as const,
                        label: isEn ? 'Goals' : 'เป้าหมาย',
                        icon: Target,
                      },
                      {
                        id: 'insights' as const,
                        label: isEn ? 'Charts' : 'กราฟสมดุล',
                        icon: BarChart3,
                      },
                      {
                        id: 'milestones' as const,
                        label: isEn ? 'Badges' : 'รางวัล',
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
                        data-elderly-compact="true"
                        aria-selected={active}
                        onClick={() => setSubTab(tab.id)}
                        className={`justify-center min-w-0 min-h-[50px] sm:min-h-[42px] px-1.5 sm:px-3.5 rounded-xl text-xs sm:text-[14px] font-semibold inline-flex flex-col sm:flex-row items-center gap-1 sm:gap-2 whitespace-nowrap transition-colors cursor-pointer ${
                          active
                            ? 'bg-[var(--accent)] text-white shadow-xs'
                            : 'text-[#5C4433] dark:text-[#D5C3B3] hover:text-[#1A2620] dark:hover:text-white'
                        }`}
                      >
                        <Icon className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" strokeWidth={2} />
                        <span data-senior-keep-size="true" className="whitespace-nowrap">
                          {tab.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Row 2: Scope Switcher Personal | Family | All (left) + Filters & List/Overview Switcher (right) */}
            <div
              data-senior-filter-row="true"
              data-senior-filter-wrap="true"
              className="flex flex-wrap items-center justify-between gap-2 min-w-0"
            >
              <div
                role="group"
                data-senior-scope-row="true"
                aria-label={isEn ? 'Personal or Family view' : 'สลับมุมมองส่วนตัวและครอบครัว'}
                className="w-full sm:w-auto max-w-full flex flex-nowrap items-center gap-1 p-1 rounded-xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 shrink-0"
              >
                <button
                  type="button"
                  onClick={() => changeScopeView('personal')}
                  className={`flex-[1.05] sm:flex-none min-w-0 min-h-[36px] px-2.5 sm:px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1 whitespace-nowrap transition-colors cursor-pointer ${
                    scopeView === 'personal'
                      ? 'bg-[var(--accent)] text-white'
                      : 'text-[#5E6B63] dark:text-[#98A69D] hover:text-[#1A2620] dark:hover:text-white'
                  }`}
                >
                  <span aria-hidden="true" className="shrink-0">👤</span>
                  <span className="whitespace-nowrap">{isEn ? 'Personal' : 'ส่วนตัว'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => changeScopeView('family')}
                  className={`flex-[1.25] sm:flex-none min-w-0 min-h-[36px] px-2.5 sm:px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1 whitespace-nowrap transition-colors cursor-pointer ${
                    scopeView === 'family'
                      ? 'bg-amber-600 text-white'
                      : 'text-[#5E6B63] dark:text-[#98A69D] hover:text-[#1A2620] dark:hover:text-white'
                  }`}
                >
                  <span aria-hidden="true" className="shrink-0">🏠</span>
                  <span className="whitespace-nowrap">{isEn ? 'Family' : 'ครอบครัว'}</span>
                  {familyRoom && familyRoom.sharedGoals.length > 0 && (
                    <span className="font-mono-num text-[10px] opacity-90 whitespace-nowrap shrink-0">
                      ({familyRoom.sharedGoals.length})
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => changeScopeView('all')}
                  className={`flex-[0.75] sm:flex-none min-w-0 min-h-[36px] px-2.5 sm:px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center whitespace-nowrap transition-colors cursor-pointer ${
                    scopeView === 'all'
                      ? 'bg-[var(--accent)] text-white'
                      : 'text-[#5E6B63] dark:text-[#98A69D] hover:text-[#1A2620] dark:hover:text-white'
                  }`}
                >
                  <span className="whitespace-nowrap">{isEn ? 'All' : 'รวม'}</span>
                </button>
              </div>

              {subTab === 'goals' && (
                <div className="w-full sm:w-auto flex flex-wrap items-center justify-between sm:justify-end gap-2 shrink-0 sm:ml-auto">
                  {(showHorizon || showDimension) && (
                    <div data-no-elderly-wrap="true" className="flex flex-wrap items-center gap-2 shrink-0">
                      {showHorizon && renderHorizonDropdown()}
                      {showDimension && renderDimensionDropdown()}
                    </div>
                  )}
                  {renderViewModeSwitcher()}
                </div>
              )}
            </div>

            {subTab === 'goals' &&
              goalsViewMode === 'overview' &&
              hasAnyGoalForOverview &&
              renderHeatmapLegendBar()}
          </div>
        );
      })()}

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
                    <div className="font-medium leading-snug break-words">{isEn ? meta.en : meta.th}</div>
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

      {subTab === 'goals' && (scopeView === 'family' || scopeView === 'all') && (
        <section className="space-y-3">
          {!familyRoom ? (
            scopeView === 'family' && (
              <div className="rounded-3xl bg-gradient-to-br from-[#FFFBF3] to-[#F4FAF6] dark:from-[#211C13] dark:to-[#15221B] border-2 border-amber-400/40 p-6 text-center space-y-3">
                <div className="text-3xl">🏡🐾</div>
                <h2 className="text-base font-bold">
                  {isEn ? 'Start Your Shared Goals' : 'เริ่มสร้างเป้าหมายร่วมกับครอบครัว'}
                </h2>
                <p className="text-xs sm:text-sm text-[#5E6B63] dark:text-[#98A69D] max-w-md mx-auto leading-relaxed">
                  {isEn
                    ? 'Create a Family Space for a 6-digit invite code or join an existing one to track shared goals and send warm cheers together.'
                    : 'สร้างบ้านครอบครัวเพื่อรับรหัสเชิญ 6 หลัก หรือกรอกรหัสเข้าร่วมกับคนรักและครอบครัว เพื่อช่วยกันทำเป้าหมายและส่งกำลังใจให้กัน'}
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  {onOpenFamilyManage && (
                    <button
                      type="button"
                      onClick={onOpenFamilyManage}
                      className="min-h-[42px] px-4 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-semibold"
                    >
                      ⚙️ {isEn ? 'Manage Family Space' : 'จัดการบ้านครอบครัว / รับรหัสเชิญ'}
                    </button>
                  )}
                  {onCreateFamilyGoal && (
                    <button
                      type="button"
                      onClick={() => {
                        if (!isPro) {
                          onRequestPro?.('family');
                          return;
                        }
                        onCreateFamilyGoal();
                      }}
                      className="min-h-[42px] px-4 rounded-xl border border-[#2F6B4F]/35 text-[#2F6B4F] dark:text-[#7AC49D] hover:bg-[#2F6B4F]/8 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {!isPro && <Lock className="w-3.5 h-3.5 shrink-0" />}
                      <span>
                        {!isPro
                          ? isEn
                            ? 'Create Shared Goal · PRO'
                            : 'สร้างเป้าหมายครอบครัว · PRO'
                          : isEn
                          ? '+ Create Shared Goal'
                          : '+ สร้างเป้าหมายครอบครัวแรก'}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            )
          ) : (
            <>
              <div className="rounded-2xl bg-[#FFF9ED] dark:bg-[#211C13] border border-amber-400/45 px-4 py-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="min-w-0">
                    <div className="text-sm font-bold flex items-center gap-2 flex-wrap">
                      <span>🏠 {familyRoom.roomName}</span>
                      <span className="text-[11px] font-mono-num px-2 py-0.5 rounded-lg bg-white/85 dark:bg-white/10 text-amber-800 dark:text-amber-300 border border-amber-400/30">
                        {familyRoom.inviteCode}
                      </span>
                    </div>
                    <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] mt-0.5 leading-snug">
                      <span className="font-mono-num font-semibold whitespace-nowrap">
                        {getApprovedFamilyMemberCount(familyRoom)}/{MAX_FAMILY_MEMBERS}{' '}
                        {isEn ? 'members' : 'คน'}
                      </span>{' '}
                      · <span className="font-mono-num font-semibold">{familyRoom.sharedGoals.length}/{FAMILY_MAX_GOALS}</span>{' '}
                      {isEn ? 'shared goals' : 'เป้าหมายร่วมกัน'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {onCreateFamilyGoal && familyRoom.sharedGoals.length < FAMILY_MAX_GOALS && (
                      <button
                        type="button"
                        onClick={() => {
                          if (!isPro) {
                            onRequestPro?.('family');
                            return;
                          }
                          onCreateFamilyGoal();
                        }}
                        className="min-h-[36px] px-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                      >
                        {!isPro ? <Lock className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                        <span>
                          {!isPro
                            ? isEn
                              ? 'New Shared Goal · PRO'
                              : 'เพิ่มเป้าหมายครอบครัว · PRO'
                            : isEn
                            ? 'New Shared Goal'
                            : 'เพิ่มเป้าหมายครอบครัว'}
                        </span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowFamilyRules((v) => !v)}
                      aria-expanded={showFamilyRules}
                      className={`min-h-[36px] px-2.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors ${
                        showFamilyRules
                          ? 'bg-amber-600 text-white border-amber-600'
                          : 'bg-white/90 dark:bg-[#101714] border-amber-400/40 hover:border-amber-500 text-amber-900 dark:text-amber-200'
                      }`}
                    >
                      <Info className="w-3.5 h-3.5 shrink-0" />
                      <span>{isEn ? 'Rules' : 'กติกา'}</span>
                    </button>
                    {onOpenFamilyManage && (
                      <button
                        type="button"
                        onClick={onOpenFamilyManage}
                        className="min-h-[36px] px-3 rounded-xl bg-white dark:bg-[#101714] border border-amber-400/40 hover:border-amber-500 text-xs font-semibold whitespace-nowrap cursor-pointer"
                      >
                        ⚙️ {isEn ? 'Manage Space' : 'จัดการบ้านครอบครัว'}
                      </button>
                    )}
                  </div>
                </div>

                {/* Warm Family Goals Rules Card (Expanded via "กติกา" button OR subtle inline guide) */}
                {showFamilyRules && (
                  <div className="rounded-xl bg-white/90 dark:bg-[#17211C]/90 border border-amber-400/35 px-3.5 py-2.5 text-xs text-[#425249] dark:text-[#C5D1CA] leading-relaxed space-y-1">
                    <div className="font-semibold text-amber-900 dark:text-amber-200">
                      🏡 {isEn ? 'Family Goals Guide' : 'กติกาเป้าหมายครอบครัว'}
                    </div>
                    <p>
                      {isEn
                        ? `Each Family Space has up to ${FAMILY_MAX_GOALS} shared goals total (including completed ones), regardless of how many Pro members are in the room. Once completed, tap "Renew Goal" to keep going together — and invited members can join and check in for free!`
                        : `แต่ละห้องครอบครัวมีเป้าหมายร่วมกันได้สูงสุด ${FAMILY_MAX_GOALS} ข้อ (นับรวมที่ทำจบแล้ว) ไม่ว่าในห้องจะมีสมาชิก Pro กี่คนก็ตาม เมื่อทำจบแล้วสามารถกด "ต่ออายุเป้าหมายเดิม" เพื่อลุยต่อด้วยกันได้ — ส่วนสมาชิกที่ถูกชวนเข้าร่วมและเช็กอินได้ฟรีเลย!`}
                    </p>
                    <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                      {isEn
                        ? '🐾 Note: Family goal cat breeds can duplicate your personal cats.'
                        : '🐾 หมายเหตุ: สายพันธุ์น้องแมวประจำเป้าหมายครอบครัวสามารถซ้ำกับน้องแมวส่วนตัวได้นะ'}
                    </p>
                  </div>
                )}

                {familyRoom.sharedGoals.length >= FAMILY_MAX_GOALS ? (
                  <div className="rounded-xl bg-amber-100/80 dark:bg-amber-950/45 border border-amber-400/50 px-3.5 py-2 text-xs font-medium text-amber-950 dark:text-amber-100 leading-relaxed">
                    {isEn
                      ? `Quota reached (${FAMILY_MAX_GOALS}/${FAMILY_MAX_GOALS} goals) — renew a completed goal or create more in Personal Goals!`
                      : `ครบโควตา ${FAMILY_MAX_GOALS} เป้าหมายแล้ว — กดต่ออายุเป้าหมายเดิม หรือสร้างเป้าหมายส่วนตัวเพิ่มได้นะ`}
                  </div>
                ) : (
                  !showFamilyRules && (
                    <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] leading-relaxed">
                      {isEn
                        ? `Up to ${FAMILY_MAX_GOALS} shared goals per home (including completed) · Renew completed goals anytime · Invited members join & check in free · Family cat breeds can match personal cats.`
                        : `แต่ละห้องมีเป้าหมายร่วมกันได้สูงสุด ${FAMILY_MAX_GOALS} ข้อ (นับรวมที่ทำจบแล้ว) · กดต่ออายุเป้าหมายเดิมได้หลังทำจบ · สมาชิกที่ถูกชวนเข้าร่วมและเช็กอินได้ฟรี · สายพันธุ์แมวครอบครัวซ้ำกับแมวส่วนตัวได้`}
                    </p>
                  )
                )}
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
                        onClick={() => {
                          if (!isPro) {
                            onRequestPro?.('family');
                            return;
                          }
                          onCreateFamilyGoal();
                        }}
                        className="min-h-[38px] px-4 rounded-xl bg-amber-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {!isPro && <Lock className="w-3.5 h-3.5" />}
                        <span>
                          {!isPro
                            ? isEn
                              ? 'Create Shared Goal · PRO'
                              : 'สร้างเป้าหมายครอบครัว · PRO'
                            : isEn
                            ? '+ Create First Shared Goal'
                            : '+ สร้างเป้าหมายร่วมกับครอบครัว'}
                        </span>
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

                const filteredFamilyGoals = familyRoom.sharedGoals.filter((fg) => {
                  if (dimensionFilter !== 'all' && fg.dimension !== dimensionFilter) return false;
                  return true;
                });

                const sortedFamilyGoals = sortFamilyGoalsByPriority(
                  filteredFamilyGoals,
                  todayKey,
                  locallyDoneFamilyGoalIds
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

                if (sortedFamilyGoals.length === 0) {
                  return scopeView === 'family' ? (
                    <div className="bg-[#FFFDF9] dark:bg-[#1E1A17] border border-dashed border-amber-400/35 rounded-3xl p-6 text-center space-y-2">
                      <div className="text-sm font-semibold text-[#4A3525] dark:text-[#F4ECE4]">
                        {isEn
                          ? 'No shared goals in this dimension'
                          : 'ยังไม่มีเป้าหมายครอบครัวในมิติที่เลือก'}
                      </div>
                    </div>
                  ) : null;
                }

                // Shared Overview Grid / 14-28d Member-Colored Heatmap for Family Goals
                if (goalsViewMode === 'overview') {
                  return (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                      {sortedFamilyGoals.map((fg) => {
                        const isSnoozedToday = isFamilyGoalSnoozedForToday(
                          fg,
                          dailyLogs,
                          todayKey,
                          state?.snoozedGoalsUntil
                        );
                        return (
                          <GoalOverviewGridCard
                            key={fg.id}
                            variant="family"
                            familyGoal={fg}
                            familyRoom={familyRoom}
                            dailyLogs={dailyLogs}
                            todayKey={todayKey}
                            rangeDays={heatmapRange}
                            language={language}
                            isSnoozed={isSnoozedToday}
                            isDoneOverride={isFamilyGoalDone(fg)}
                            onSelectFamilyGoal={(selected) =>
                              setOverviewDetailFamilyGoalId(selected.id)
                            }
                            onQuickLogFamily={
                              onLogFamilyGoalProgress
                                ? (selected, delta) => handleLogCoopCard(selected, delta)
                                : undefined
                            }
                          />
                        );
                      })}
                    </div>
                  );
                }

                const completedFamilyCards = sortedFamilyGoals.filter((fg) =>
                  isFamilyGoalDone(fg)
                );
                const snoozedFamilyCards = sortedFamilyGoals.filter(
                  (fg) =>
                    !isFamilyGoalDone(fg) &&
                    isFamilyGoalSnoozedForToday(fg, dailyLogs, todayKey, state?.snoozedGoalsUntil)
                );
                const activeFamilyCards = sortedFamilyGoals.filter(
                  (fg) =>
                    !isFamilyGoalDone(fg) &&
                    !isFamilyGoalSnoozedForToday(fg, dailyLogs, todayKey, state?.snoozedGoalsUntil)
                );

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
                      onRenewFamilyGoal={onRenewFamilyGoal}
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
                      onOpenDetailSheet={() => setOverviewDetailFamilyGoalId(fg.id)}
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
                              : `กำลังค่อยๆ ทำในรอบนี้ (${activeFamilyCards.length})`}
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

      {subTab === 'goals' && (scopeView === 'personal' || scopeView === 'all') && (
        <>
          {scopeView === 'all' && (
            <div className="pt-1 flex items-center gap-2 text-xs font-semibold text-[#5E6B63] dark:text-[#98A69D]">
              <span>👤 {isEn ? 'Personal Goals' : 'เป้าหมายส่วนตัวของคุณ'}</span>
            </div>
          )}
          {(() => {
            const visibleSections = effectiveSections.filter(
              (s) =>
                s.id !== 'horizonFilter' &&
                s.id !== 'dimensionFilter' &&
                (s.visible || (s.id === 'activeGoals' && Boolean(highlightedGoalId)))
            );

            return (
              <div className="space-y-4 pb-24">
                {visibleSections.map((s) => renderSection(s.id))}
              </div>
            );
          })()}
        </>
      )}

      {subTab === 'insights' && state && (
        <div className="space-y-4 pb-24">
          {(scopeView === 'family' || scopeView === 'all') && (
            <FamilyBalanceInsightsPanel
              familyRoom={familyRoom}
              language={language}
              todayKey={todayKey}
              showEmptyCta={scopeView === 'family'}
              onOpenFamilyManage={onOpenFamilyManage}
              onCreateFamilyGoal={
                onCreateFamilyGoal
                  ? () => {
                      if (familyRoom) {
                        const existingTotal =
                          (familyRoom.sharedGoals?.length || 0) +
                          (familyRoom.completedGoalsCount || 0);
                        if (existingTotal >= FAMILY_MAX_GOALS) {
                          setLogFeedback(
                            isEn
                              ? `Family Space supports up to ${FAMILY_MAX_GOALS} shared goals in total.`
                              : `บ้านครอบครัวสร้างเป้าหมายส่วนกลางได้สูงสุด ${FAMILY_MAX_GOALS} ข้อ`
                          );
                          return;
                        }
                      }
                      onCreateFamilyGoal();
                    }
                  : undefined
              }
            />
          )}
          {(scopeView === 'personal' || scopeView === 'all') && (
            <WeeklyInsightsModule
              state={state}
              onNavigateTab={(tab) => onNavigateTab?.(tab)}
              onOpenOnboarding={onOpenOnboarding}
              isPro={isPro}
              onRequestPro={onRequestPro}
            />
          )}
        </div>
      )}

      {subTab === 'milestones' && state && (
        <div className="space-y-4 pb-24">
          {(scopeView === 'family' || scopeView === 'all') && (
            <FamilyMilestonesPanel
              familyRoom={familyRoom}
              sharedTreats={sharedTreats}
              language={language}
              showEmptyCta={scopeView === 'family'}
              onOpenFamilyManage={onOpenFamilyManage}
              onNavigateGarden={onNavigateTab ? () => onNavigateTab('garden') : undefined}
              onOpenRewardHistory={onOpenRewardHistory}
            />
          )}
          {(scopeView === 'personal' || scopeView === 'all') && (
            <MilestonesSection
              state={state}
              isPro={isPro}
              onRequestPro={onRequestPro}
              onNavigateCatShop={
                !isPro
                  ? () => onRequestPro?.('shop')
                  : onNavigateTab
                  ? () => onNavigateTab('garden')
                  : undefined
              }
              onOpenRewardHistory={onOpenRewardHistory}
            />
          )}
        </div>
      )}

      {/* In-place Goal Detail & Check-in Modal (opened when tapping a Personal or Family card) */}
      {(overviewDetailGoalId || overviewDetailFamilyGoalId) && (() => {
        if (overviewDetailFamilyGoalId && familyRoom) {
          const selectedFamilyGoal =
            familyRoom.sharedGoals.find((fg) => fg.id === overviewDetailFamilyGoalId) || null;
          if (!selectedFamilyGoal) return null;
          return (
            <GoalDetailModal
              goal={null}
              familyGoal={selectedFamilyGoal}
              familyRoom={familyRoom}
              currentFamilyUid={currentFamilyUid}
              dailyLogs={dailyLogs}
              todayKey={todayKey}
              todayLogged={0}
              language={language}
              onLogGoalProgress={onLogGoalProgress}
              onLogFamilyProgress={
                onLogFamilyGoalProgress
                  ? async (goalId, delta) => {
                      const famStatus = getFamilyGoalPeriodStatus(selectedFamilyGoal, todayKey);
                      if (famStatus.periodLogged + delta >= famStatus.periodTarget) {
                        const doneToken = `${goalId}:${famStatus.periodKey}`;
                        setLocallyDoneFamilyGoalIds((prev) =>
                          prev.includes(doneToken) ? prev : [...prev, doneToken]
                        );
                      }
                      await onLogFamilyGoalProgress(goalId, delta);
                    }
                  : undefined
              }
              onUpdateFamilyGoal={onUpdateFamilyGoal}
              onRenewFamilyGoal={onRenewFamilyGoal}
              onDeleteFamilyGoal={
                onDeleteFamilyGoal
                  ? async (goalId) => {
                      await onDeleteFamilyGoal(goalId);
                      setOverviewDetailFamilyGoalId(null);
                    }
                  : undefined
              }
              onSubmitFamilyGoalChangeRequest={onSubmitFamilyGoalChangeRequest}
              onResolveFamilyGoalChangeRequest={onResolveFamilyGoalChangeRequest}
              onEditGoal={onEditGoal}
              onNavigateGoals={() => setOverviewDetailFamilyGoalId(null)}
              onActionToast={onActionToast}
              onClose={() => setOverviewDetailFamilyGoalId(null)}
            />
          );
        }

        const selectedGoal = goals.find((g) => g.id === overviewDetailGoalId) || null;
        if (!selectedGoal) return null;
        const linkedCat =
          cats.find((c) => !c.archivedRetired && !c.inHallOfFame && c.goalId === selectedGoal.id) ||
          cats.find((c) => c.goalId === selectedGoal.id);
        return (
          <GoalDetailModal
            goal={selectedGoal}
            cat={linkedCat}
            goals={goals}
            cats={cats}
            dailyLogs={dailyLogs}
            todayKey={todayKey}
            todayLogged={dailyLogs[todayKey]?.goalProgress?.[selectedGoal.id] || 0}
            language={language}
            onLogGoalProgress={(goalId, amount) => {
              const target = goals.find((g) => g.id === goalId);
              if (target) {
                handleLogWithFeedback(target, amount);
              } else {
                onLogGoalProgress(goalId, amount);
              }
            }}
            onScaleGoalTarget={onScaleGoalTarget}
            onEditGoal={onEditGoal}
            onShareGoal={onShareGoal}
            onOpenGoalCompletion={onOpenGoalCompletion}
            onNavigateGoals={() => setOverviewDetailGoalId(null)}
            onActionToast={onActionToast}
            onClose={() => setOverviewDetailGoalId(null)}
          />
        );
      })()}

      {/* In-place Cat Detail Modal Overlay (keeps user on Goals page & exact scroll position on close) */}
      {goalCatModal && (() => {
        if (goalCatModal.kind === 'personal') {
          const cat = cats.find((c) => c.id === goalCatModal.catId);
          if (!cat) return null;
          const linkedGoal = resolveValidLinkedGoalForCat(cat, goals, cats);
          const isRestDayToday = Boolean(dailyLogs[todayKey]?.restDay);
          const catCare = getCatCareStatus(cat, todayKey, { isRestDay: isRestDayToday, dailyLogs });
          const catProfile = resolveCatDisplayProfile({
            cat,
            goals,
            allCats: cats,
            isEn,
            isThinCare: catCare.isThin,
            isRunaway: catCare.isRunaway,
          });
          const dimMeta = DIMENSION_MAP[getCanonicalCatDimension(cat)];
          const periodStatus = linkedGoal
            ? getGoalPeriodStatus(linkedGoal, dailyLogs, todayKey)
            : null;
          const goalPct = catProfile.progressPercent ?? 0;

          return (
            <div
              role="dialog"
              aria-modal="true"
              aria-label={cat.unlocked ? cat.name : isEn ? 'Companion Cat' : 'น้องแมวคู่ใจ'}
              className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
              onClick={() => setGoalCatModal(null)}
            >
              <div
                className="w-full max-w-md max-h-[88dvh] overflow-y-auto overscroll-contain rounded-3xl bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/15 shadow-2xl p-5 pb-safe space-y-4"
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
                          {isEn
                            ? `${catProfile.levelLabel} · ${catProfile.bondXp} Bond`
                            : `${catProfile.levelLabel} · ${catProfile.bondXp} แต้มความผูกพัน`}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] mt-0.5 break-words">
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
                    onClick={() => setGoalCatModal(null)}
                    aria-label={isEn ? 'Close' : 'ปิด'}
                    className="w-9 h-9 rounded-xl bg-[#F3F0E9] dark:bg-white/10 text-[#1A2620] dark:text-[#EDF2EE] flex items-center justify-center shrink-0 hover:bg-black/10 dark:hover:bg-white/20 transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="rounded-2xl bg-[#FAF8F4] dark:bg-[#101814] border border-black/6 dark:border-white/8 pt-5 pb-4 px-4 flex flex-col items-center justify-center gap-2 overflow-visible">
                  <div className="w-28 h-28 flex items-end justify-center overflow-visible">
                    <UnifiedCatAvatar
                      profile={catProfile}
                      fillHeight
                      language={language}
                    />
                  </div>
                  {cat.unlocked && (
                    <div className="text-xs font-medium text-[#5E6B63] dark:text-[#98A69D] text-center">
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
                  )}
                </div>

                {cat.unlocked && (
                  <div className="space-y-2.5">
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/6 dark:border-white/10 p-2.5 space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-[#5E6B63] dark:text-[#98A69D]">
                            {isEn ? 'Fullness' : 'ความอิ่ม'}
                          </span>
                          <span className="font-mono-num font-semibold text-[#1A2620] dark:text-[#EDF2EE]">
                            {catProfile.fullness}%
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-amber-500 transition-all"
                            style={{ width: `${catProfile.fullness}%` }}
                          />
                        </div>
                      </div>
                      <div className="rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/6 dark:border-white/10 p-2.5 space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-[#5E6B63] dark:text-[#98A69D]">
                            {isEn ? 'Happiness' : 'ความสุข'}
                          </span>
                          <span className="font-mono-num font-semibold text-[#1A2620] dark:text-[#EDF2EE]">
                            {catProfile.happiness}%
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#2F6B4F] transition-all"
                            style={{ width: `${catProfile.happiness}%` }}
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
                        language={language}
                      />
                    )}
                  </div>
                )}

                {linkedGoal && (
                  <div className="rounded-2xl bg-[#F5F8F6] dark:bg-[#122019] border border-[#2F6B4F]/15 p-3 space-y-1.5">
                    <div className="text-xs font-semibold text-[#1A2620] dark:text-[#EDF2EE] break-words">
                      🎯 {linkedGoal.title}
                    </div>
                    <div className="text-[11px] font-mono-num text-[#5E6B63] dark:text-[#98A69D]">
                      {formatGoalFrequencyTarget(linkedGoal, isEn, { prefix: 'target' })}
                    </div>
                    <div className="flex items-center justify-between gap-2 text-xs text-[#5E6B63] dark:text-[#98A69D]">
                      <span>
                        {periodStatus
                          ? isEn
                            ? `${periodStatus.periodLabelEn}: ${periodStatus.periodLogged.toLocaleString()}/${periodStatus.periodTarget.toLocaleString()} ${linkedGoal.unit}`
                            : `${periodStatus.periodLabelTh}: ${periodStatus.periodLogged.toLocaleString()}/${periodStatus.periodTarget.toLocaleString()} ${linkedGoal.unit}`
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
                  (() => {
                    const availableFood = cat.isSecret ? sharedTreats : cat.foodUnits;
                    const toyType = resolveCatToyType(cat);
                    const toyMeta = CAT_TOY_META[toyType] || CAT_TOY_META.wand;
                    return (
                      <div className="space-y-2 pt-1">
                        <div className="flex items-center justify-between gap-2 text-[11px] text-[#5E6B63] dark:text-[#98A69D] px-0.5">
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
                          language={language}
                          onFeedPortion={(portion) => {
                            const spec = FOOD_PORTIONS[portion];
                            if (availableFood < spec.cost) {
                              onActionToast?.(
                                isEn ? 'Not enough cat food' : 'อาหารแมวไม่พอ',
                                isEn
                                  ? `Need ${spec.cost} food (have ${availableFood})`
                                  : `ต้องใช้ ${spec.cost} ปลา (ตอนนี้มี ${availableFood})`
                              );
                              return;
                            }
                            if (onFeedCat) {
                              onFeedCat(cat.id, portion);
                              onActionToast?.(
                                isEn
                                  ? `Fed ${cat.name} (${spec.labelEn}) 🐟`
                                  : `ป้อน${spec.labelTh}ให้น้อง${cat.name}แล้ว 🐟`,
                                isEn
                                  ? `Fullness +${spec.fullnessGain}% · Bond +${spec.xpGain}`
                                  : `ความอิ่ม +${spec.fullnessGain}% · ผูกพัน +${spec.xpGain}`
                              );
                            } else if (onFeedCatQuick) {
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
                            }
                          }}
                          onPet={() => {
                            onPetCat?.(cat.id);
                            onActionToast?.(
                              isEn ? `Petted ${cat.name} 💛` : `ลูบหัวน้อง${cat.name}แล้ว 💛`,
                              isEn ? 'Purr~ Feeling happy!' : 'เมี๊ยว~ อารมณ์ดีขึ้นเลย'
                            );
                          }}
                          onPlay={
                            onPlayWithCat
                              ? () => {
                                  onPlayWithCat(cat.id);
                                  onActionToast?.(
                                    isEn
                                      ? `Played with ${cat.name} ${toyMeta.emoji}`
                                      : `เล่น${toyMeta.nameTh}กับน้อง${cat.name}แล้ว ${toyMeta.emoji}`,
                                    isEn
                                      ? 'Happy playtime! Staying fit and cheerful'
                                      : 'สนุกจังเลย! น้องร่าเริงและแข็งแรงขึ้น'
                                  );
                                }
                              : undefined
                          }
                        />
                      </div>
                    );
                  })()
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

        // Family Goal Cat Modal (Unified with Personal Cat Modal layout & atomic family care actions)
        const fg = (familyRoom?.sharedGoals || []).find((g) => g.id === goalCatModal.goalId);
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

        const handleCareFamilyModalCat = async (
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
            onClick={() => setGoalCatModal(null)}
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
                  onClick={() => setGoalCatModal(null)}
                  aria-label={isEn ? 'Close' : 'ปิด'}
                  className="w-9 h-9 rounded-xl bg-[#F3F0E9] dark:bg-white/10 text-[#1A2620] dark:text-[#EDF2EE] flex items-center justify-center shrink-0 hover:bg-black/10 dark:hover:bg-white/20 transition-colors"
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
                    language={language}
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
                    language={language}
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
                    language={language}
                    onFeedPortion={(portion) => void handleCareFamilyModalCat('treat', portion)}
                    onPet={() => void handleCareFamilyModalCat('pet')}
                    onPlay={() => void handleCareFamilyModalCat('play')}
                  />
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
      })()}
    </div>
  );
};
