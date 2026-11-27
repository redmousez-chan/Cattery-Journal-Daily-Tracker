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
  Eye,
  EyeOff,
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
import {
  CAT_COATS,
  DEFAULT_GOALS_SECTIONS,
  DIMENSIONS,
  DIMENSION_MAP,
  GOALS_SECTION_LABELS,
  HORIZON_META,
  formatLocalDateKey,
  getCatCareStatus,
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
  isFamilyGoalSnoozedForToday,
  isGoalSnoozedForToday,
} from '../utils/goalPeriod';
import { UnifiedSwipeCard } from './UnifiedSwipeCard';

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

function getQuickGoalStep(goal: Goal): number {
  const unit = goal.unit.trim().toLowerCase();
  if (/ml|มล/.test(unit)) {
    return Math.max(200, Math.min(250, Math.round(goal.dailyTarget / 8) || 250));
  }
  if (/ก้าว|step/.test(unit)) {
    return Math.max(500, Math.round(goal.dailyTarget / 10 / 100) * 100 || 500);
  }
  if (/บาท|thb|฿/.test(unit)) {
    return Math.max(20, Math.round(goal.dailyTarget / 2));
  }
  if (/นาที|min/.test(unit)) {
    return Math.max(5, Math.min(15, Math.round(goal.dailyTarget / 2) || 10));
  }
  return Math.max(1, getGoalMiniAmount(goal));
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
            {/* Ended/Achieved Goal Renewal Prompt Cards — scoped to their own dimension category and permanently dismissible */}
            {renewalPromptGoals.length > 0 && (
              <div className="space-y-2.5">
                {renewalPromptGoals.map((goal) => {
                  const dim = DIMENSION_MAP[goal.dimension];
                  const linkedCat = cats.find((c) => c.goalId === goal.id);
                  const pct = Math.min(
                    100,
                    Math.round((goal.currentProgress / Math.max(1, goal.totalTarget)) * 100)
                  );
                  const isReached100 = pct >= 100;
                  return (
                    <div
                      key={`renewal-prompt-${goal.id}`}
                      role="status"
                      className="rounded-2xl bg-gradient-to-r from-[#FFF9E8] to-[#FDF2D4] dark:from-[#262013] dark:to-[#1F1A10] border border-amber-400/50 p-4 flex flex-col gap-3 shadow-sm"
                    >
                      <div className="flex items-start justify-between gap-2.5 w-full">
                        <div className="flex items-start gap-2.5 min-w-0 flex-1">
                          <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0 mt-0.5">
                            <Trophy className="w-4 h-4" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5 mb-1">
                              <span
                                className="inline-flex items-center px-2 py-0.5 rounded-lg text-[10px] font-semibold"
                                style={{
                                  color: dim.accentHex,
                                  backgroundColor: `${dim.accentHex}1F`,
                                }}
                              >
                                {isEn ? dim.labelEn : dim.labelTh}
                              </span>
                            </div>
                            <div className="text-xs sm:text-sm font-semibold text-amber-900 dark:text-amber-200 leading-snug break-words">
                              {isReached100
                                ? isEn
                                  ? `Goal Achieved (${pct}%): "${goal.title}"`
                                  : `บรรลุเป้าหมายแล้ว (${pct}%): "${goal.title}"`
                                : isEn
                                ? `Goal Period Ended (${pct}%): "${goal.title}"`
                                : `ถึงกำหนดสิ้นสุดเป้าหมาย (${pct}%): "${goal.title}"`}
                            </div>
                            <p className="text-xs text-amber-900/85 dark:text-amber-200/85 mt-1 leading-relaxed break-words">
                              {isEn
                                ? `Choose whether to renew & level up this goal, or conclude tracking and archive ${linkedCat?.name || 'your cat'} to the Hall of Fame.`
                                : `เลือกได้ว่าจะต่ออายุและเพิ่มระดับเป้าหมาย หรือจบการติดตามเพื่อเก็บ ${linkedCat?.name || 'น้องแมว'} เข้าหอเกียรติยศ Hall of Fame`}
                            </p>
                          </div>
                        </div>
                        {onDismissGoalCompletionAlert && (
                          <button
                            type="button"
                            onClick={() => {
                              onDismissGoalCompletionAlert(goal.id, true);
                              onActionToast?.(
                                isEn ? 'Renewal card hidden' : 'ปิดการ์ดถามต่ออายุถาวรแล้ว',
                                goal.title
                              );
                            }}
                            aria-label={isEn ? 'Dismiss permanently' : 'ปิดทิ้ง ไม่ต้องแสดงอีก'}
                            title={isEn ? 'Dismiss permanently' : 'ปิดทิ้ง ไม่ต้องแสดงอีก'}
                            className="min-h-[34px] min-w-[34px] rounded-xl text-amber-900/70 dark:text-amber-200/70 hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-center shrink-0 -mt-1 -mr-1"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {onOpenGoalCompletion && (
                          <button
                            type="button"
                            onClick={() => onOpenGoalCompletion(goal.id)}
                            className="min-h-[38px] px-4 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition-colors"
                          >
                            {isEn ? 'Renew / Hall of Fame' : 'เลือกต่ออายุ / เก็บเข้าคลัง'}
                          </button>
                        )}
                        {onDismissGoalCompletionAlert && (
                          <button
                            type="button"
                            onClick={() => {
                              onDismissGoalCompletionAlert(goal.id, true);
                              onActionToast?.(
                                isEn ? 'Renewal card hidden' : 'ปิดการ์ดถามต่ออายุถาวรแล้ว',
                                goal.title
                              );
                            }}
                            className="min-h-[38px] px-3.5 rounded-xl bg-white/80 dark:bg-white/10 border border-amber-500/30 text-amber-900 dark:text-amber-200 hover:bg-white dark:hover:bg-white/15 text-xs font-medium transition-colors"
                          >
                            {isEn ? "Don't show again" : 'ปิดทิ้ง ไม่แสดงอีก'}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {filteredGoals.length === 0 ? (
              <div className="bg-white dark:bg-[#17211C] border border-dashed border-black/15 dark:border-white/15 rounded-3xl p-10 text-center space-y-3">
                <Target className="w-8 h-8 text-[#5E6B63] mx-auto" />
                <h3 className="text-base font-semibold">
                  {isEn ? 'No goals in this filter yet' : 'ยังไม่มีเป้าหมายในหมวดที่เลือก'}
                </h3>
                <p className="text-sm text-[#5E6B63] dark:text-[#98A69D]">
                  {isEn
                    ? 'Create a gentle goal with your own pace and action plan below.'
                    : 'ให้ผู้ช่วยพาคุณตั้งเป้าหมายและย่อยเป็น Action Plan ตามความถี่ที่ต้องการได้เลย'}
                </p>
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
              const dim = DIMENSION_MAP[goal.dimension];
              const coatMeta = CAT_COATS[goal.catCoat];
              const linkedCat = cats.find((c) => c.goalId === goal.id);
              const isCatUnlocked = linkedCat ? linkedCat.unlocked : goal.currentProgress > 0;
              const catStage = linkedCat ? getCatStageInfo(linkedCat.xp) : null;
              const care = linkedCat ? getCatCareStatus(linkedCat, todayKey) : null;
              const plumpness = linkedCat ? getCatPlumpness(linkedCat, care?.isThin) : 0;
              const totalPct = Math.min(
                100,
                Math.round((goal.currentProgress / Math.max(1, goal.totalTarget)) * 100)
              );
              const periodStatus = getGoalPeriodStatus(goal, dailyLogs, todayKey);
              const todayVal = periodStatus.todayLogged;
              const weeklyTargetVal = goal.weeklyTarget ?? goal.dailyTarget * 7;
              const quickStep = getQuickGoalStep(goal);
              const isHighlighted = highlightedGoalId === goal.id;
              const isMenuOpen = openMenuGoalId === goal.id;

              const freqShortLabel =
                goal.frequency === 'weekly_once'
                  ? isEn
                    ? 'Weekly'
                    : 'รายสัปดาห์'
                  : goal.frequency === 'custom_weekly'
                  ? isEn
                    ? `${goal.daysPerWeek || 3}d/wk`
                    : `${goal.daysPerWeek || 3} วัน/สัปดาห์`
                  : goal.frequency === 'monthly'
                  ? isEn
                    ? 'Monthly'
                    : 'รายเดือน'
                  : isEn
                  ? 'Daily'
                  : 'เป้ารายวัน';

              const periodDone = periodStatus.isComplete;
              const todayDone = periodDone;
              const todayLoggedPartial = todayVal > 0 && !periodDone;
              const isSparkling = sparklingGoalId === goal.id;
              const lastUpdatedKey = lastUpdatedByGoalId[goal.id];
              const lastUpdatedText = formatLastUpdatedDate(lastUpdatedKey, todayKey, isEn);
              const dimCardTone = DIMENSION_CARD_TONE[goal.dimension];
              const reminderLabel = formatGoalReminderSummary(goal, isEn);
              const isSnoozedToday = isGoalSnoozedForToday(
                goal,
                dailyLogs,
                todayKey,
                state?.snoozedGoalsUntil
              );
              const swipeInfo = getGoalSwipeIncrement(goal, periodStatus, quickStep);

              return (
                <UnifiedSwipeCard
                  key={goal.id}
                  language={language}
                  roundedClass="rounded-3xl"
                  disabled={customizeMode || periodDone}
                  animateExit
                  animateExitOnComplete={swipeInfo.willComplete || isSnoozedToday}
                  snoozeLabel={isEn ? 'Tomorrow ➡️' : 'เลื่อนไปพรุ่งนี้ ➡️'}
                  completeLabel={
                    swipeInfo.willComplete
                      ? isEn
                        ? '⬅️ Done'
                        : '⬅️ ทำเสร็จแล้ว'
                      : isEn
                      ? `⬅️ +${swipeInfo.delta} ${goal.unit}`
                      : `⬅️ +${swipeInfo.delta} ${goal.unit}`
                  }
                  onSnoozeTomorrow={
                    onSnoozeGoalToday && !isSnoozedToday
                      ? () => {
                          onSnoozeGoalToday(goal.id);
                          onActionToast?.(
                            isEn ? 'Snoozed until tomorrow ➡️' : 'เลื่อนไปทำวันพรุ่งนี้แล้ว ➡️',
                            goal.actionPlanTitle || goal.title
                          );
                        }
                      : undefined
                  }
                  onComplete={() => handleLogWithFeedback(goal, swipeInfo.delta)}
                >
                <article
                  id={`goal-card-${goal.id}`}
                  className={`relative overflow-hidden rounded-3xl p-4 space-y-3 scroll-mt-24 transition-all ${
                    periodDone
                      ? 'bg-[#EDF7F0]/90 dark:bg-[#13261C]/90 border border-[#2F6B4F]/40 ring-1 ring-[#2F6B4F]/20'
                      : dimCardTone
                  } ${
                    isSparkling
                      ? 'goal-sparkle-pop ring-2 ring-[#2F6B4F] border-[#2F6B4F]'
                      : isHighlighted
                      ? 'border-2 border-[#2F6B4F] ring-4 ring-[#2F6B4F]/20 shadow-lg'
                      : ''
                  }`}
                >
                  {/* Subtle Green Grunge DONE Watermark Stamp when complete for current day/week/month */}
                  {periodDone && (
                    <img
                      src={DONE_WATERMARK_URL}
                      alt=""
                      aria-hidden="true"
                      className="pointer-events-none select-none absolute bottom-14 right-3 w-28 sm:w-32 -rotate-6 opacity-20 dark:opacity-25 z-0 object-contain"
                    />
                  )}

                  {/* "ปิ๊งๆ" Sparkle Celebration Overlay on Goal Save */}
                  {isSparkling && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 overflow-visible z-20"
                    >
                      <Sparkles className="sparkle-burst absolute -top-2.5 right-14 w-5 h-5 text-amber-400 drop-shadow-xs" />
                      <Sparkles
                        className="sparkle-burst absolute top-3 right-3 w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D]"
                        style={{ animationDelay: '120ms' }}
                      />
                      <span
                        className="sparkle-burst absolute -top-2 left-10 text-sm"
                        style={{ animationDelay: '70ms' }}
                      >
                        ✨
                      </span>
                    </div>
                  )}

                  {isHighlighted && (
                    <div className="rounded-xl bg-[#2F6B4F]/10 border border-[#2F6B4F]/25 px-3 py-1.5 text-xs font-semibold text-[#2F6B4F] dark:text-[#7AC49D] flex items-center gap-1.5">
                      <Target className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {!isCatUnlocked
                          ? isEn
                            ? 'Selected cat goal — log progress below to unlock!'
                            : 'เป้าหมายของน้องแมวที่คุณเลือก — กรอกยอดด้านล่างเพื่อปลดล็อคได้เลย!'
                          : isEn
                          ? 'Selected cat goal — log progress below!'
                          : 'เป้าหมายของน้องแมวที่คุณเลือก — กรอกความคืบหน้าด้านล่างได้เลย!'}
                      </span>
                    </div>
                  )}

                  {/* 1. HEADER: Balanced 2-row micro-header so long titles always span full card width */}
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex-1 min-w-[120px] flex flex-wrap items-center gap-1.5">
                        <span
                          className="inline-flex items-center px-2 py-0.5 rounded-lg text-[11px] font-semibold whitespace-nowrap"
                          style={{
                            color: dim.accentHex,
                            backgroundColor: `${dim.accentHex}18`,
                          }}
                        >
                          {isEn ? dim.labelEn : dim.labelTh}
                        </span>
                        <span className="inline-flex items-center px-2 py-0.5 rounded-lg text-[10px] font-semibold bg-black/5 dark:bg-white/10 text-[#425249] dark:text-[#C5D1CA] whitespace-nowrap">
                          {periodStatus.trackingMode === 'cumulative' ? '🎯' : '🔄'}{' '}
                          {isEn ? periodStatus.frequencyBadgeEn : periodStatus.frequencyBadgeTh}
                        </span>
                        <span className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] whitespace-nowrap">
                          · {isEn ? HORIZON_META[goal.horizon].shortEn : HORIZON_META[goal.horizon].shortTh}
                        </span>
                        {todayDone && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#2F6B4F]/15 text-[11px] font-semibold text-[#2F6B4F] dark:text-[#7AC49D] whitespace-nowrap">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              ✓ {isEn ? periodStatus.doneLabelEn : periodStatus.doneLabelTh}
                            </span>
                          </span>
                        )}
                        {!todayDone && isSnoozedToday && (
                          <button
                            type="button"
                            onClick={() => {
                              onUnsnoozeGoalToday?.(goal.id);
                              onActionToast?.(
                                isEn ? 'Restored to today ↩️' : 'ดึงกลับมาทำวันนี้แล้ว ↩️',
                                goal.actionPlanTitle || goal.title
                              );
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-[#FCECD2] dark:bg-[#3B2A14] hover:bg-[#F8DFB6] dark:hover:bg-[#4C361A] border border-amber-400/35 text-[11px] font-semibold text-[#9A5512] dark:text-[#F6C586] whitespace-nowrap transition-colors"
                          >
                            <span>
                              {isEn ? '↩️ Restore Today' : '↩️ ดึงกลับมาทำวันนี้'}
                            </span>
                          </button>
                        )}
                        {todayLoggedPartial && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#2F6B4F] dark:text-[#7AC49D] whitespace-nowrap">
                            <Check className="w-3 h-3 shrink-0" />
                            <span>{isEn ? 'Logged today' : 'บันทึกวันนี้แล้ว'}</span>
                          </span>
                        )}
                      </div>

                      {/* Right cluster: Contextual Quick-Add Icons + Clickable Cat Avatar + 3-Dot Menu */}
                      <div className="flex items-center gap-1 shrink-0">
                        {/* Subtle contextual icon shortcuts matched to goal dimension */}
                        {goal.dimension === 'finance' && onQuickFinanceForGoal && (
                          <button
                            type="button"
                            onClick={() => onQuickFinanceForGoal(goal)}
                            aria-label={isEn ? 'Log income/expense for this goal' : 'บันทึกรับ-จ่ายสำหรับเป้าหมายนี้'}
                            title={isEn ? 'Quick Finance Entry' : 'บันทึกรับ-จ่าย / ออมเงิน'}
                            className="w-7 h-7 rounded-xl bg-[#FAF8F4] dark:bg-white/[0.05] border border-black/8 dark:border-white/10 text-[#5E6B63] dark:text-[#98A69D] hover:text-[#2F6B4F] hover:border-[#2F6B4F]/45 flex items-center justify-center transition-colors"
                          >
                            <Wallet className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {onQuickNoteForGoal && (
                          <button
                            type="button"
                            onClick={() => onQuickNoteForGoal(goal, 'note')}
                            aria-label={isEn ? 'Quick note for this goal' : 'จดโน้ตเกี่ยวกับเป้าหมายนี้'}
                            title={isEn ? 'Quick Note' : 'จดโน้ตเรื่องนี้'}
                            className="w-7 h-7 rounded-xl bg-[#FAF8F4] dark:bg-white/[0.05] border border-black/8 dark:border-white/10 text-[#5E6B63] dark:text-[#98A69D] hover:text-[#2F6B4F] hover:border-[#2F6B4F]/45 flex items-center justify-center transition-colors"
                          >
                            <NotebookPen className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {goal.dimension !== 'finance' && onQuickNoteForGoal && (
                          <button
                            type="button"
                            onClick={() => onQuickNoteForGoal(goal, 'event')}
                            aria-label={isEn ? 'Schedule appointment for this goal' : 'เพิ่มนัดหมายเกี่ยวกับเป้าหมายนี้'}
                            title={isEn ? 'Add Appointment / Reminder' : 'เพิ่มนัดหมายเรื่องนี้'}
                            className="w-7 h-7 rounded-xl bg-[#FAF8F4] dark:bg-white/[0.05] border border-black/8 dark:border-white/10 text-[#5E6B63] dark:text-[#98A69D] hover:text-[#2F6B4F] hover:border-[#2F6B4F]/45 flex items-center justify-center transition-colors"
                          >
                            <CalendarPlus className="w-3.5 h-3.5" />
                          </button>
                        )}

                        {/* Clickable Cat Avatar Chip -> navigates directly to this cat in Cat House to feed */}
                        <button
                          type="button"
                          onClick={() => {
                            if (linkedCat && isCatUnlocked) {
                              if (onFocusCat) {
                                onFocusCat(linkedCat.id);
                              } else {
                                onNavigateTab?.('garden');
                              }
                            } else {
                              onActionToast?.(
                                isEn ? 'Log progress to reveal cat' : 'บันทึกครั้งแรกเพื่อเปิดตัวน้องแมว',
                                isEn
                                  ? 'Once revealed, tap this cat icon to feed them directly.'
                                  : 'เมื่อเปิดตัวแล้ว แตะไอคอนน้องแมวตรงนี้เพื่อไปให้อาหารได้ทันทีเลย'
                              );
                            }
                          }}
                          title={
                            isCatUnlocked && linkedCat
                              ? isEn
                                ? `Go feed ${linkedCat.name} (Lv.${catStage?.stage || 1})`
                                : `ไปให้อาหาร ${linkedCat.name} (Lv.${catStage?.stage || 1})`
                              : isEn
                              ? 'Mystery Cat — Log first progress to reveal (?)'
                              : 'รอเปิดตัว (?) — บันทึกครั้งแรกเพื่อเฉลยสายพันธุ์น้องแมว'
                          }
                          className={`flex items-center gap-1.5 px-2 py-1 rounded-xl border transition-all active:scale-95 ${
                            isSparkling
                              ? 'bg-[#FFF9E6] dark:bg-[#2A2414] border-amber-400 shadow-xs'
                              : isCatUnlocked && linkedCat
                              ? 'bg-[#FAF8F4] dark:bg-white/[0.05] border-black/8 dark:border-white/10 hover:border-[#2F6B4F]/60 hover:bg-[#EEF6F0] dark:hover:bg-[#192B21] cursor-pointer'
                              : 'bg-[#FAF8F4] dark:bg-white/[0.05] border-black/8 dark:border-white/10'
                          }`}
                        >
                          {care?.isRunaway ? (
                            <div className="w-7 h-7 rounded-lg bg-rose-500/12 border border-dashed border-rose-500/40 flex items-center justify-center text-sm">
                              🐾
                            </div>
                          ) : (
                            <CatSvg
                              coat={goal.catCoat}
                              stage={catStage ? catStage.stage : 1}
                              locked={!isCatUnlocked}
                              thin={care?.isThin}
                              plumpness={plumpness}
                              animState={isSparkling ? 'happy' : care?.isThin ? 'hungry' : 'idle'}
                              variantSeed={linkedCat?.id || goal.id}
                              size={30}
                            />
                          )}
                          <div className="pr-0.5 text-left leading-tight">
                            <div
                              className={`text-[11px] font-semibold max-w-[60px] truncate ${
                                care?.isRunaway
                                  ? 'text-rose-600 dark:text-rose-300'
                                  : care?.isWarningBeforeRunaway
                                  ? 'text-amber-700 dark:text-amber-300'
                                  : 'text-[#1A2620] dark:text-[#EDF2EE]'
                              }`}
                            >
                              {care?.isRunaway
                                ? isEn
                                  ? 'Away'
                                  : 'หนีเที่ยว'
                                : isCatUnlocked
                                ? linkedCat
                                  ? linkedCat.name
                                  : isEn
                                  ? coatMeta.nameEn
                                  : coatMeta.nameTh
                                : isEn
                                ? 'Pending'
                                : 'รอเปิดตัว'}
                            </div>
                            <div className="text-[10px] font-mono-num font-semibold text-[#2F6B4F] dark:text-[#7AC49D]">
                              {isCatUnlocked ? `Lv.${catStage?.stage || 1}` : '?'}
                            </div>
                          </div>
                        </button>

                        {/* 3-Dot Overflow Menu Button */}
                        <div className="relative" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => setOpenMenuGoalId((prev) => (prev === goal.id ? null : goal.id))}
                            aria-label={isEn ? 'Goal options' : 'เมนูจัดการเป้าหมาย'}
                            aria-expanded={isMenuOpen}
                            aria-haspopup="menu"
                            className="w-8 h-8 rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/10 dark:border-white/12 flex items-center justify-center text-[#5E6B63] dark:text-[#98A69D] hover:text-[#1A2620] dark:hover:text-white hover:border-black/20 transition-colors"
                          >
                            <MoreVertical className="w-4 h-4" />
                          </button>

                        {isMenuOpen && (
                          <div
                            role="menu"
                            className="absolute right-0 top-10 z-30 w-48 rounded-2xl bg-white dark:bg-[#1C2822] border border-black/10 dark:border-white/15 shadow-xl py-1.5 text-xs"
                          >
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setOpenMenuGoalId(null);
                                onEditGoal(goal);
                              }}
                              className="w-full px-3.5 py-2.5 text-left flex items-center gap-2.5 text-[#1A2620] dark:text-[#EDF2EE] hover:bg-black/5 dark:hover:bg-white/8"
                            >
                              <Pencil className="w-3.5 h-3.5 text-[#5E6B63]" />
                              <span>{isEn ? 'Edit goal' : 'แก้ไขเป้าหมาย'}</span>
                            </button>

                            {onShareGoal && isCatUnlocked && (
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setOpenMenuGoalId(null);
                                  onShareGoal(
                                    goal,
                                    linkedCat || {
                                      id: `cat-${goal.id}`,
                                      name: isEn ? coatMeta.defaultNameEn : coatMeta.defaultNameTh,
                                      coat: goal.catCoat,
                                      dimension: goal.dimension,
                                      goalId: goal.id,
                                      goalTitle: goal.title,
                                      unlocked: true,
                                      xp: totalPct * 2,
                                      fullness: 80,
                                      happiness: 90,
                                      mealsEaten: 1,
                                      foodUnits: 0,
                                      createdAt: goal.createdAt,
                                    }
                                  );
                                }}
                                className="w-full px-3.5 py-2.5 text-left flex items-center gap-2.5 text-[#2F6B4F] dark:text-[#7AC49D] hover:bg-black/5 dark:hover:bg-white/8"
                              >
                                <Share2 className="w-3.5 h-3.5" />
                                <span>{t.shareGoalBtn}</span>
                              </button>
                            )}

                            {onOpenGoalCompletion && (
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setOpenMenuGoalId(null);
                                  onOpenGoalCompletion(goal.id);
                                }}
                                className="w-full px-3.5 py-2.5 text-left flex items-center gap-2.5 text-amber-700 dark:text-amber-300 hover:bg-black/5 dark:hover:bg-white/8"
                              >
                                <Trophy className="w-3.5 h-3.5" />
                                <span>
                                  {isEn ? 'Renew / Hall of Fame' : 'ต่ออายุ / จบเป้าหมาย'}
                                </span>
                              </button>
                            )}

                            {onScaleGoalTarget && (
                              <>
                                <div className="my-1 border-t border-black/6 dark:border-white/10" />
                                <button
                                  type="button"
                                  role="menuitem"
                                  onClick={() => {
                                    setOpenMenuGoalId(null);
                                    onScaleGoalTarget(goal.id, 'down');
                                    const msg = isEn
                                      ? 'Lowered target gently — keep a comfortable pace!'
                                      : 'ลดเป้าลงให้เบาขึ้นแล้วนะ ค่อยๆ ไปแบบไม่เหนื่อยเกินไป';
                                    setLogFeedback(msg);
                                    onActionToast?.(
                                      isEn ? 'Target adjusted down' : 'ปรับลดเป้าลงแล้ว',
                                      goal.title
                                    );
                                    setTimeout(() => setLogFeedback(''), 4000);
                                  }}
                                  className="w-full px-3.5 py-2 text-left flex items-center gap-2.5 text-[#5E6B63] dark:text-[#C5D1CA] hover:bg-black/5 dark:hover:bg-white/8"
                                >
                                  <ArrowDown className="w-3.5 h-3.5" />
                                  <span>{isEn ? 'Make target easier' : 'ปรับเป้าให้เบาลง'}</span>
                                </button>
                                <button
                                  type="button"
                                  role="menuitem"
                                  onClick={() => {
                                    setOpenMenuGoalId(null);
                                    onScaleGoalTarget(goal.id, 'up');
                                    const msg = isEn
                                      ? 'Leveled up target slightly — great momentum!'
                                      : 'ขยับเป้าเพิ่มขึ้นอีกนิดแล้วนะ เก่งมากเลย!';
                                    setLogFeedback(msg);
                                    onActionToast?.(
                                      isEn ? 'Target leveled up' : 'ขยับเป้าเพิ่มขึ้นแล้ว',
                                      goal.title
                                    );
                                    setTimeout(() => setLogFeedback(''), 4000);
                                  }}
                                  className="w-full px-3.5 py-2 text-left flex items-center gap-2.5 text-[#2F6B4F] dark:text-[#7AC49D] hover:bg-black/5 dark:hover:bg-white/8"
                                >
                                  <ArrowUp className="w-3.5 h-3.5" />
                                  <span>{isEn ? 'Step up target' : 'ขยับเป้าเพิ่มขึ้น'}</span>
                                </button>
                              </>
                            )}

                            <div className="my-1 border-t border-black/6 dark:border-white/10" />
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setOpenMenuGoalId(null);
                                setConfirmDeleteId((prev) => (prev === goal.id ? null : goal.id));
                              }}
                              className="w-full px-3.5 py-2.5 text-left flex items-center gap-2.5 text-rose-600 dark:text-rose-400 hover:bg-rose-500/8"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>{isEn ? 'Delete goal' : 'ลบเป้าหมาย'}</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                    </div>

                    {/* Full-width balanced goal title — never squeezed by right cluster */}
                    <div className="space-y-1">
                      <h2 className="text-base sm:text-[17px] font-bold text-[#1A2620] dark:text-[#EDF2EE] leading-snug break-words">
                        {goal.title}
                      </h2>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                        <span className="inline-flex items-center gap-1">
                          {goal.reminderDisabled ? (
                            <BellOff className="w-3 h-3 shrink-0 opacity-70" />
                          ) : (
                            <Bell className="w-3 h-3 shrink-0 text-[#2F6B4F] dark:text-[#7AC49D]" />
                          )}
                          <span>{reminderLabel}</span>
                        </span>
                        {periodStatus.periodKind !== 'day' && (
                          <span className="font-mono-num">
                            · {isEn ? periodStatus.periodLabelEn : periodStatus.periodLabelTh}:{' '}
                            {periodStatus.periodLogged.toLocaleString(locale)}/
                            {periodStatus.periodTarget.toLocaleString(locale)} {goal.unit}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Inline Delete Confirmation (only when Delete chosen from 3-dot menu) */}
                  {confirmDeleteId === goal.id && (
                    <div className="rounded-2xl bg-rose-500/10 border border-rose-500/25 px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="flex-1 min-w-[140px] text-rose-700 dark:text-rose-300 font-medium break-words">
                        {isEn ? 'Delete this goal?' : 'ต้องการลบเป้าหมายนี้ใช่ไหม?'}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="min-h-[32px] px-2.5 rounded-lg bg-white dark:bg-[#17211C] border border-black/10 whitespace-nowrap shrink-0"
                        >
                          {isEn ? 'Cancel' : 'ยกเลิก'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteGoal(goal.id);
                            setConfirmDeleteId(null);
                            onActionToast?.(
                              isEn ? 'Goal deleted' : 'ลบเป้าหมายแล้ว',
                              goal.title
                            );
                          }}
                          className="min-h-[32px] px-2.5 rounded-lg bg-rose-600 text-white font-medium"
                        >
                          {isEn ? 'Delete' : 'ยืนยันลบ'}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* 2. PROGRESS SUMMARY: Explicit Period / Cumulative Label + Progress Bar */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono-num font-semibold text-[#1A2620] dark:text-[#EDF2EE]">
                        {isEn ? periodStatus.periodLabelEn : periodStatus.periodLabelTh}:{' '}
                        {periodStatus.periodLogged.toLocaleString(locale)} /{' '}
                        {periodStatus.periodTarget.toLocaleString(locale)} {goal.unit}
                      </span>
                      <span
                        className="font-mono-num font-bold shrink-0"
                        style={{ color: dim.accentHex }}
                      >
                        • {periodStatus.progressPct}%
                      </span>
                    </div>

                    <div className="h-2.5 w-full rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${periodStatus.progressPct}%`,
                          backgroundColor: periodDone ? '#16A34A' : dim.accentHex,
                        }}
                      />
                    </div>

                    <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                      <div className="text-xs text-[#5E6B63] dark:text-[#98A69D] font-mono-num leading-snug break-words">
                        {periodStatus.trackingMode === 'periodic' ? (
                          <>
                            {isEn ? 'All-time' : 'สะสมทั้งหมด'}:{' '}
                            {goal.currentProgress.toLocaleString(locale)} /{' '}
                            {goal.totalTarget.toLocaleString(locale)} {goal.unit} ({totalPct}%)
                          </>
                        ) : (
                          <>
                            {isEn ? 'Today' : 'วันนี้'}: {todayVal.toLocaleString(locale)}{' '}
                            {goal.unit} · {freqShortLabel}
                          </>
                        )}
                        {!isCatUnlocked && (
                          <span className="ml-1.5 text-[#2F6B4F] dark:text-[#7AC49D] font-sans font-medium">
                            · {isEn ? 'Pending reveal (?) — log first step' : 'รอเปิดตัว (?) · บันทึกครั้งแรกเพื่อเฉลยน้องแมว'}
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] text-[#5E6B63]/80 dark:text-[#98A69D]/80 whitespace-nowrap ml-auto">
                        {isEn ? `Updated: ${lastUpdatedText}` : `อัปเดตล่าสุด: ${lastUpdatedText}`}
                      </span>
                    </div>
                  </div>

                  {/* 3. COMPACT HYBRID INPUT BAR: 1 Quick-Add Preset Button + Decimal Input + Dark Green Save */}
                  <form
                    onSubmit={(e) => handleSubmitCustom(goal, e)}
                    className="flex items-center gap-1.5 sm:gap-2 pt-0.5"
                  >
                    <button
                      type="button"
                      onClick={() => handleLogWithFeedback(goal, quickStep)}
                      title={
                        isEn
                          ? `Quick add +${quickStep.toLocaleString(locale)} ${goal.unit}`
                          : `บวกด่วน +${quickStep.toLocaleString(locale)} ${goal.unit}`
                      }
                      className="min-h-[42px] px-3 rounded-xl bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D] hover:bg-[#2F6B4F]/20 text-xs sm:text-sm font-mono-num font-semibold whitespace-nowrap shrink-0 transition-colors"
                    >
                      +{quickStep.toLocaleString(locale)}
                    </button>

                    <input
                      id={`goal-input-${goal.id}`}
                      type="number"
                      inputMode="decimal"
                      min={0.1}
                      step="any"
                      value={customAmounts[goal.id] || ''}
                      onChange={(e) =>
                        setCustomAmounts((prev) => ({ ...prev, [goal.id]: e.target.value }))
                      }
                      aria-label={
                        isEn
                          ? `Enter amount for ${goal.title} in ${goal.unit}`
                          : `ระบุตัวเลขสำหรับ ${goal.title} (${goal.unit})`
                      }
                      placeholder={
                        isEn
                          ? `Amount (${goal.unit})`
                          : `ระบุตัวเลข (${goal.unit})`
                      }
                      className="flex-1 min-w-0 min-h-[42px] rounded-xl border border-black/12 dark:border-white/15 bg-white/85 dark:bg-[#101714]/85 px-3 text-sm font-mono-num text-[#1A2620] dark:text-white focus:outline-none focus:border-[#2F6B4F]"
                    />

                    <button
                      type="submit"
                      className="min-h-[42px] px-3.5 sm:px-4 rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors"
                    >
                      <Check className="w-3.5 h-3.5 shrink-0" />
                      <span>{isEn ? 'Save' : 'บันทึก'}</span>
                    </button>
                  </form>
                </article>
                </UnifiedSwipeCard>
              );
              };

              return (
                <div className="space-y-5">
                  {/* TOP ZONE: Incomplete goals for the current period (excludes snoozed-until-tomorrow) */}
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-1">
                      {(completedInPeriodGoals.length > 0 || snoozedGoals.length > 0) ? (
                        <h3 className="text-xs sm:text-sm font-semibold text-[#1A2620] dark:text-[#EDF2EE] flex items-center gap-1.5">
                          <Target className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D]" />
                          <span>
                            {isEn
                              ? `In Progress (${incompleteGoals.length})`
                              : `ยังไม่ครบเป้าในรอบนี้ (${incompleteGoals.length})`}
                          </span>
                        </h3>
                      ) : (
                        <span />
                      )}
                      {incompleteGoals.length > 0 && (
                        <span className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                          {isEn
                            ? 'Swipe right = Tomorrow ➡️ · Swipe left = Done ⬅️'
                            : 'ปัดขวา = เลื่อนไปพรุ่งนี้ ➡️ · ปัดซ้าย = ทำเสร็จแล้ว ⬅️'}
                        </span>
                      )}
                    </div>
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
            <div>
              <h2 className="text-sm sm:text-base font-semibold flex items-center gap-2">
                <Trophy className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                <span>
                  {isEn
                    ? `Ended Goals Archive (${filteredEndedGoals.length})`
                    : `คลังเป้าหมายที่สิ้นสุดการติดตาม (${filteredEndedGoals.length})`}
                </span>
              </h2>
              <p className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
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
                  className={`rounded-2xl border p-3.5 flex items-center justify-between gap-3 ${
                    isHof
                      ? 'bg-[#FFFDF5] dark:bg-[#231D12] border-amber-400/45'
                      : 'bg-[#FAF8F4] dark:bg-white/[0.04] border-black/8 dark:border-white/10'
                  }`}
                >
                  <div className="min-w-0 flex-1">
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
                    <div className="text-sm font-semibold truncate mt-0.5">{goal.title}</div>
                    <div className="text-[11px] font-mono-num text-[#5E6B63] dark:text-[#98A69D]">
                      {pct}% · {goal.completedAt || goal.targetDate}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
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
              );
            })}
          </div>
        </section>
        );

      case 'addGoalCta':
        return (
          <div
            key="addGoalCta"
            className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div>
              <h3 className="text-sm font-semibold">
                {isEn ? 'Want to add another goal?' : 'ต้องการตั้งเป้าหมายเพิ่มเติมไหม?'}
              </h3>
              <p className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
                {isEn
                  ? 'Create a new goal with your preferred schedule and adopt a new companion cat.'
                  : 'สร้างเป้าหมายใหม่พร้อมกำหนดความถี่เองและรับน้องแมวตัวใหม่'}
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                onOpenOnboarding(dimensionFilter === 'all' ? undefined : dimensionFilter)
              }
              className="min-h-[46px] px-5 rounded-xl bg-[#2F6B4F] text-white text-sm font-medium flex items-center justify-center gap-2 hover:bg-[#25573F] shrink-0"
            >
              <Plus className="w-4 h-4" />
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
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h1 className="text-xl sm:text-2xl font-semibold break-words">{t.goalsPageTitle}</h1>
            <div className="flex flex-wrap items-center gap-1.5">
              <div
                role="group"
                aria-label={isEn ? 'Personal or Family view' : 'สลับมุมมองส่วนตัวและครอบครัว'}
                className="inline-flex items-center gap-1 p-1 rounded-xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 shrink-0"
              >
                <button
                  type="button"
                  onClick={() => changeScopeView('personal')}
                  className={`min-h-[32px] px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap transition-colors ${
                    scopeView === 'personal'
                      ? 'bg-[#2F6B4F] text-white'
                      : 'text-[#5E6B63] dark:text-[#98A69D] hover:text-[#1A2620] dark:hover:text-white'
                  }`}
                >
                  <span>👤</span>
                  <span>{isEn ? 'Personal' : 'เป้าหมายส่วนตัว'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => changeScopeView('family')}
                  className={`min-h-[32px] px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap transition-colors ${
                    scopeView === 'family'
                      ? 'bg-amber-600 text-white'
                      : 'text-[#5E6B63] dark:text-[#98A69D] hover:text-[#1A2620] dark:hover:text-white'
                  }`}
                >
                  <span>🏠</span>
                  <span>{isEn ? 'Family' : 'เป้าหมายร่วมครอบครัว'}</span>
                  {familyRoom && familyRoom.sharedGoals.length > 0 && (
                    <span className="font-mono-num text-[10px] opacity-90">
                      ({familyRoom.sharedGoals.length})
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => changeScopeView('all')}
                  className={`min-h-[32px] px-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap transition-colors ${
                    scopeView === 'all'
                      ? 'bg-[#2F6B4F] text-white'
                      : 'text-[#5E6B63] dark:text-[#98A69D] hover:text-[#1A2620] dark:hover:text-white'
                  }`}
                >
                  <span>{isEn ? 'All' : 'รวม'}</span>
                </button>
              </div>
            </div>
          </div>
          <p className="text-xs sm:text-sm text-[#5E6B63] dark:text-[#98A69D] break-words">
            {scopeView === 'family'
              ? isEn
                ? 'Track shared goals together, celebrate each member’s steps, and send warm cat cheers.'
                : 'ช่วยกันขยับหลอดเป้าหมายครอบครัว ดูสัดส่วนความตั้งใจของแต่ละคน และส่งกำลังใจให้กันได้ทันที'
              : scopeView === 'all'
              ? isEn
                ? 'Viewing both your Family Co-op goals and Personal goals side-by-side.'
                : 'แสดงเป้าหมายร่วมครอบครัวและเป้าหมายส่วนตัวรวมไว้ในหน้าเดียว'
              : subTab === 'goals'
              ? isEn
                ? 'Log your progress directly to update goals and earn food for each companion cat.'
                : 'กรอกตัวเลขความคืบหน้าที่ทำได้จริงลงช่องได้เลย เพื่ออัปเดตเป้าและรับอาหารเฉพาะแมวของเป้านั้น'
              : subTab === 'insights'
              ? isEn
                ? 'Weekly trends, mood vs. goal progress, and your 6-dimension life balance radar.'
                : 'กราฟแนวโน้มรายสัปดาห์ คะแนนอารมณ์ และ Radar Chart สมดุล 6 มิติชีวิต'
              : isEn
              ? 'Long-term milestone badges and reward coins for cat room toys.'
              : 'เหรียญความสำเร็จระยะยาวและเหรียญรางวัลสำหรับซื้อของเล่นให้น้องแมว'}
          </p>
        </div>

        {state && scopeView !== 'family' && (
          <div
            role="tablist"
            aria-label={isEn ? 'Goals sections' : 'มุมมองหน้าเป้าหมาย'}
            className="w-full lg:w-auto max-w-full grid grid-cols-3 items-center gap-1 p-1 rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 shrink-0"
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
                  className={`min-w-0 justify-center min-h-[38px] px-1.5 sm:px-3.5 rounded-xl text-[11px] sm:text-xs font-medium inline-flex items-center gap-1 sm:gap-1.5 whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-[#2F6B4F] text-white'
                      : 'text-[#5E6B63] dark:text-[#98A69D] hover:text-[#1A2620] dark:hover:text-white'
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
                  <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] mt-0.5">
                    {isEn
                      ? 'Swipe right = Tomorrow ➡️ · Swipe left = Done ⬅️'
                      : 'ปัดขวา = เลื่อนไปพรุ่งนี้ ➡️ · ปัดซ้าย = ทำเสร็จแล้ว ⬅️'}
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
                  const famStatus = getFamilyGoalPeriodStatus(fg, todayKey);
                  const famSwipe = getFamilyGoalSwipeIncrement(fg, famStatus);
                  const pct = famStatus.progressPct;
                  const isFullyReached = famStatus.isComplete;
                  const dim = DIMENSION_MAP[fg.dimension];
                  const step =
                    famStatus.trackingMode === 'periodic' && famStatus.periodTarget <= 12
                      ? 1
                      : fg.dailyStepHint || Math.max(1, Math.round(fg.targetTotal / 20));
                  const isSnoozedToday = isFamilyGoalSnoozedForToday(
                    fg,
                    dailyLogs,
                    todayKey,
                    state?.snoozedGoalsUntil
                  );
                  const memberList = Object.values(familyRoom.members || {});
                  const partner = memberList.find((m) => m.uid !== currentFamilyUid);
                  const periodContribs =
                    famStatus.trackingMode === 'periodic'
                      ? fg.memberPeriodContributions?.[famStatus.periodKey]
                      : undefined;
                  const memberShares = memberList.map((m) => ({
                    uid: m.uid,
                    emoji: m.avatarEmoji || '🐾',
                    label:
                      m.uid === currentFamilyUid
                        ? isEn
                          ? 'You'
                          : 'คุณ'
                        : m.displayName,
                    amount:
                      periodContribs !== undefined
                        ? periodContribs[m.uid] ?? 0
                        : fg.contributions?.[m.uid]?.amount ?? 0,
                  }));

                  const cardInner = (
                    <article
                      className={`relative overflow-hidden rounded-3xl p-4 space-y-3 border-2 shadow-xs transition-all ${
                        isFullyReached || inCompletedZone
                          ? 'bg-[#EDF7F0]/95 dark:bg-[#13261C]/95 border-emerald-500/45 ring-1 ring-emerald-500/15'
                          : isSnoozedToday
                          ? 'bg-[#FAF8F4]/90 dark:bg-[#171E1A]/90 border-amber-400/35 opacity-80'
                          : 'bg-gradient-to-br from-[#FFFBF3] via-white to-[#F4FAF6] dark:from-[#221D14] dark:via-[#17211C] dark:to-[#13221A] border-amber-400/55 dark:border-amber-400/35'
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex-1 min-w-[120px] flex flex-wrap items-center gap-1.5">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-bold bg-amber-500/18 text-amber-800 dark:text-amber-300 border border-amber-400/35 whitespace-nowrap">
                              🏠 {isEn ? 'Family' : 'ครอบครัว'}
                            </span>
                            <span className="inline-flex items-center px-2 py-0.5 rounded-lg text-[10px] font-semibold bg-black/5 dark:bg-white/10 text-[#425249] dark:text-[#C5D1CA] whitespace-nowrap">
                              {famStatus.trackingMode === 'cumulative' ? '🎯' : '🔄'}{' '}
                              {isEn ? famStatus.frequencyBadgeEn : famStatus.frequencyBadgeTh}
                            </span>
                            {dim && (
                              <span
                                className="inline-flex items-center px-2 py-0.5 rounded-lg text-[11px] font-semibold whitespace-nowrap"
                                style={{
                                  color: dim.accentHex,
                                  backgroundColor: `${dim.accentHex}18`,
                                }}
                              >
                                {isEn ? dim.labelEn : dim.labelTh}
                              </span>
                            )}
                            {(isFullyReached || inCompletedZone) && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#2F6B4F]/15 text-[11px] font-semibold text-[#2F6B4F] dark:text-[#7AC49D] whitespace-nowrap">
                                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                <span>
                                  {isEn ? famStatus.doneLabelEn : famStatus.doneLabelTh}
                                </span>
                              </span>
                            )}
                            {!inCompletedZone && !isFullyReached && isSnoozedToday && (
                              <button
                                type="button"
                                onClick={() => {
                                  onUnsnoozeGoalToday?.(`family:${fg.id}`);
                                  onActionToast?.(
                                    isEn ? 'Restored to today ↩️' : 'ดึงกลับมาทำวันนี้แล้ว ↩️',
                                    fg.title
                                  );
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-amber-500/15 border border-amber-400/35 text-[11px] font-semibold text-amber-800 dark:text-amber-300 whitespace-nowrap hover:bg-amber-500/25 transition-colors"
                                title={isEn ? 'Restore to today' : 'ดึงกลับมาทำวันนี้'}
                              >
                                <span>
                                  {isEn ? '↩️ Restore Today' : '↩️ ดึงกลับมาทำวันนี้'}
                                </span>
                              </button>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {onSendFamilyCheer && (
                              <button
                                type="button"
                                onClick={() => {
                                  const sender =
                                    currentUserName?.trim() ||
                                    (isEn ? 'Your partner' : 'สมาชิกในบ้าน');
                                  void onSendFamilyCheer({
                                    emoji: '🐾',
                                    message: isEn
                                      ? `${sender} sent a happy cat high-five on "${fg.title}"!`
                                      : `${sender} ส่งน้องแมวมาแปะมือส่งกำลังใจในเป้าหมาย "${fg.title}"!`,
                                    toUid: partner?.uid,
                                    toName: partner?.displayName,
                                    goalTitle: fg.title,
                                  });
                                }}
                                className="min-h-[30px] px-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-400/50 text-amber-800 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/50 text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap"
                              >
                                <span>🐾</span>
                                <span>{isEn ? 'Cheer' : 'ส่งกำลังใจ'}</span>
                              </button>
                            )}
                            <div
                              title={
                                fg.currentTotal <= 0
                                  ? isEn
                                    ? 'Mystery Cat — Pending reveal (?)'
                                    : 'น้องแมวปริศนา — รอเปิดตัว (?)'
                                  : undefined
                              }
                              className="flex items-center gap-1 px-1.5 py-1 rounded-xl bg-white dark:bg-[#101714] border border-amber-400/35 shrink-0"
                            >
                              <CatSvg
                                coat={fg.catCoat || 'calico'}
                                locked={fg.currentTotal <= 0}
                                size={30}
                                animState={isFullyReached || inCompletedZone ? 'happy' : 'idle'}
                              />
                              {fg.currentTotal <= 0 && (
                                <span className="text-[10px] font-semibold text-[#5E6B63] dark:text-[#98A69D] pr-1 whitespace-nowrap">
                                  {isEn ? 'Pending' : 'รอเปิดตัว'}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <h2 className="text-base sm:text-[17px] font-bold text-[#1A2620] dark:text-[#EDF2EE] leading-snug break-words">
                          {fg.title}
                        </h2>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-mono-num font-semibold text-[#1A2620] dark:text-[#EDF2EE]">
                            {isEn ? famStatus.periodLabelEn : famStatus.periodLabelTh}:{' '}
                            {famStatus.periodLogged.toLocaleString(locale)} /{' '}
                            {famStatus.periodTarget.toLocaleString(locale)} {fg.unit}
                          </span>
                          <span className="font-mono-num font-bold text-amber-700 dark:text-amber-300 shrink-0">
                            • {pct}%
                          </span>
                        </div>

                        <div className="h-2.5 w-full rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-500"
                            style={{
                              width: `${pct}%`,
                              backgroundColor:
                                isFullyReached || inCompletedZone ? '#16A34A' : '#D97706',
                            }}
                          />
                        </div>

                        {memberShares.length > 0 && (
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#425249] dark:text-[#B8C7BE] pt-0.5">
                            {memberShares.map((ms, idx) => (
                              <React.Fragment key={ms.uid}>
                                {idx > 0 && <span className="text-[#8FA095]">•</span>}
                                <span className="inline-flex items-center gap-1 whitespace-nowrap">
                                  <span>{ms.emoji}</span>
                                  <span className="font-medium">
                                    {ms.label}:{' '}
                                    <span className="font-mono-num font-semibold text-[#1A2620] dark:text-white">
                                      {ms.amount.toLocaleString(locale)} {fg.unit}
                                    </span>
                                  </span>
                                </span>
                              </React.Fragment>
                            ))}
                          </div>
                        )}
                      </div>

                      {onLogFamilyGoalProgress && !(famStatus.trackingMode === 'cumulative' && isFullyReached) && (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            const rawVal = Number(familyCustomAmounts[fg.id]);
                            const delta = rawVal > 0 ? rawVal : step;
                            handleLogCoopCard(fg, delta);
                            setFamilyCustomAmounts((prev) => ({ ...prev, [fg.id]: '' }));
                          }}
                          className="flex items-center gap-1.5 sm:gap-2 pt-0.5"
                        >
                          <button
                            type="button"
                            onClick={() => handleLogCoopCard(fg, step)}
                            title={
                              isEn
                                ? `Quick add +${step.toLocaleString(locale)} ${fg.unit}`
                                : `บวกด่วน +${step.toLocaleString(locale)} ${fg.unit}`
                            }
                            className="min-h-[42px] px-3 rounded-xl bg-amber-500/14 text-amber-800 dark:text-amber-300 hover:bg-amber-500/22 text-xs sm:text-sm font-mono-num font-semibold whitespace-nowrap shrink-0 transition-colors"
                          >
                            +{step.toLocaleString(locale)}
                          </button>

                          <input
                            type="number"
                            inputMode="decimal"
                            min={0.1}
                            step="any"
                            value={familyCustomAmounts[fg.id] || ''}
                            onChange={(e) =>
                              setFamilyCustomAmounts((prev) => ({
                                ...prev,
                                [fg.id]: e.target.value,
                              }))
                            }
                            aria-label={
                              isEn
                                ? `Enter progress for ${fg.title} in ${fg.unit}`
                                : `ระบุตัวเลขสำหรับ ${fg.title} (${fg.unit})`
                            }
                            placeholder={
                              isEn ? `Amount (${fg.unit})` : `ระบุตัวเลข (${fg.unit})`
                            }
                            className="flex-1 min-w-0 min-h-[42px] rounded-xl border border-amber-400/40 dark:border-amber-400/25 bg-white/90 dark:bg-[#101714]/85 px-3 text-sm font-mono-num text-[#1A2620] dark:text-white focus:outline-none focus:border-[#2F6B4F]"
                          />

                          <button
                            type="submit"
                            className="min-h-[42px] px-3.5 sm:px-4 rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors"
                          >
                            <Check className="w-3.5 h-3.5 shrink-0" />
                            <span>{isEn ? 'Save' : 'บันทึก'}</span>
                          </button>
                        </form>
                      )}
                    </article>
                  );

                  if (inCompletedZone) {
                    return <div key={`fam-done-${fg.id}`}>{cardInner}</div>;
                  }

                  return (
                    <UnifiedSwipeCard
                      key={fg.id}
                      language={language}
                      roundedClass="rounded-3xl"
                      animateExit
                      animateExitOnComplete={famSwipe.willComplete || isSnoozedToday}
                      snoozeLabel={isEn ? 'Tomorrow ➡️' : 'เลื่อนไปพรุ่งนี้ ➡️'}
                      completeLabel={
                        famSwipe.willComplete
                          ? isEn
                            ? '⬅️ Done'
                            : '⬅️ ทำเสร็จแล้ว'
                          : `⬅️ +${famSwipe.delta} ${fg.unit}`
                      }
                      onSnoozeTomorrow={
                        onSnoozeGoalToday && !isSnoozedToday
                          ? () => {
                              onSnoozeGoalToday(`family:${fg.id}`);
                              onActionToast?.(
                                isEn ? 'Snoozed until tomorrow ➡️' : 'เลื่อนไปทำวันพรุ่งนี้แล้ว ➡️',
                                fg.title
                              );
                            }
                          : undefined
                      }
                      onComplete={
                        onLogFamilyGoalProgress
                          ? () => {
                              handleLogCoopCard(fg, famSwipe.delta);
                            }
                          : undefined
                      }
                    >
                      {cardInner}
                    </UnifiedSwipeCard>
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
            <WeeklyInsightsModule
              state={state}
              onNavigateTab={(tab) => onNavigateTab?.(tab)}
              onOpenOnboarding={onOpenOnboarding}
            />
          )}

          {subTab === 'milestones' && state && (
            <MilestonesSection
              state={state}
              onNavigateCatShop={onNavigateTab ? () => onNavigateTab('garden') : undefined}
            />
          )}
        </>
      )}
    </div>
  );
};
