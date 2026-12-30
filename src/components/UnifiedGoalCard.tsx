import React, { useMemo, useState } from 'react';
import {
  Activity,
  Award,
  BarChart2,
  Check,
  ChevronDown,
  ChevronRight,
  Lock,
  Minus,
  NotebookPen,
  Pencil,
  RefreshCw,
  RotateCcw,
  Send,
  Share2,
  Trash2,
  Wallet,
} from 'lucide-react';
import type { ProPaywallReason } from '../services/proEntitlement';
import {
  DIMENSION_MAP,
  getGoalMiniAmount,
  getGoalProgressPercent,
} from '../data/dimensions';
import type {
  AppLanguage,
  CompanionCat,
  DailyTrackerLog,
  FamilyRoom,
  FamilySharedGoal,
  Goal,
  HealthConnectData,
  LifeDimension,
} from '../types/journal';
import {
  formatHealthSyncTimestamp,
  inferHealthConnectMetricForGoal,
  resolveSleepMinutes,
} from '../services/weatherAndHealth';
import { isDemoHealthSourceLabel } from '../utils/journalMetrics';
import {
  formatFamilyGoalProgressLabel,
  formatPersonalGoalProgressLabel,
  getFamilyGoalPeriodStatus,
  getFamilyGoalSwipeIncrement,
  getGoalDisplayUnit,
  getGoalQuickActionDisplay,
  getGoalSwipeIncrement,
  getGoalTodayDisplayProgress,
  getSmartGoalStep,
  isDailySingleCheckDoneToday,
  type GoalPeriodKind,
} from '../utils/goalPeriod';
import {
  getFamilyGoalCatCareKey,
  getRoomCoopStats,
} from '../services/familySyncService';
import {
  resolveCatDisplayProfile,
  resolveFamilyGoalCatDisplayProfile,
} from '../utils/catDisplay';
import { UnifiedCatAvatar } from './UnifiedCatAvatar';
import { FamilyStackedProgressBar } from './FamilyStackedProgressBar';
import { UnifiedSwipeCard } from './UnifiedSwipeCard';
import { buildFamilyGoalStackedProgress } from '../utils/familyMemberColors';
import {
  buildGoalColorVars,
  hexToRgba,
  resolveGoalAccentColor,
  resolveGoalIcon,
} from '../utils/goalAppearance';

const DIMENSION_ACCENT: Record<
  LifeDimension,
  { bar: string; border: string; softBg: string; text: string }
> = {
  physical: {
    bar: 'bg-[#2F6B4F] dark:bg-[#7AC49D]',
    border: 'border-[#2F6B4F]/22 dark:border-[#7AC49D]/22',
    softBg: 'bg-[#F5FBF7] dark:bg-[#132019]',
    text: 'text-[#2F6B4F] dark:text-[#7AC49D]',
  },
  mental: {
    bar: 'bg-[#7B61B8] dark:bg-[#B7A3EA]',
    border: 'border-[#7B61B8]/22 dark:border-[#B7A3EA]/22',
    softBg: 'bg-[#F8F6FC] dark:bg-[#1A1624]',
    text: 'text-[#6A4FA8] dark:text-[#C4B3F0]',
  },
  work: {
    bar: 'bg-[#3B6D96] dark:bg-[#84B4DC]',
    border: 'border-[#3B6D96]/22 dark:border-[#84B4DC]/22',
    softBg: 'bg-[#F4F8FC] dark:bg-[#131C24]',
    text: 'text-[#2D5A80] dark:text-[#8EBCE3]',
  },
  finance: {
    bar: 'bg-[#C58A2B] dark:bg-[#E8BC6B]',
    border: 'border-[#C58A2B]/25 dark:border-[#E8BC6B]/22',
    softBg: 'bg-[#FCF9F1] dark:bg-[#201A12]',
    text: 'text-[#9F6A16] dark:text-[#ECC276]',
  },
  relationships: {
    bar: 'bg-[#C45874] dark:bg-[#E998AE]',
    border: 'border-[#C45874]/22 dark:border-[#E998AE]/22',
    softBg: 'bg-[#FCF5F7] dark:bg-[#22151A]',
    text: 'text-[#A83E5B] dark:text-[#F0A4B8]',
  },
  growth: {
    bar: 'bg-[#357C73] dark:bg-[#77C7BC]',
    border: 'border-[#357C73]/22 dark:border-[#77C7BC]/22',
    softBg: 'bg-[#F3FAF9] dark:bg-[#12201E]',
    text: 'text-[#28665E] dark:text-[#82D0C5]',
  },
};

export interface UnifiedPersonalGoalCardProps {
  variant: 'personal';
  mode: 'dashboard' | 'goals';
  goal: Goal;
  cat?: CompanionCat;
  allGoals?: Goal[];
  allCats?: CompanionCat[];
  dailyLogs: Record<string, DailyTrackerLog>;
  todayKey: string;
  language: AppLanguage;
  isFocusedDimension?: boolean;
  isSnoozed?: boolean;
  highlighted?: boolean;
  enableSwipe?: boolean;
  onLogProgress: (goalId: string, amount: number) => void;
  onFocusCat?: (catId: string) => void;
  onSnoozeToday?: (goalId: string) => void;
  onUnsnoozeToday?: (goalId: string) => void;
  onEdit?: (goal: Goal) => void;
  onDelete?: (goalId: string) => void;
  onQuickNote?: (goal: Goal, mode: 'note' | 'event') => void;
  onQuickFinance?: (goal: Goal) => void;
  onViewStats?: (goal: Goal) => void;
  onScaleTarget?: (goalId: string, mode: 'up' | 'down' | 'mini_today') => void;
  onOpenCompletion?: (goalId: string) => void;
  onShareGoal?: (goal: Goal, cat: CompanionCat) => void;
  onActionToast?: (title: string, detail?: string) => void;
  healthData?: HealthConnectData;
  onToggleHealthConnectAutoSync?: (goalId: string, enabled: boolean) => void;
  onSyncHealthConnectGoal?: (goalId: string) => void;
  isPro?: boolean;
  onRequestPro?: (reason: ProPaywallReason) => void;
  onOpenDetailSheet?: () => void;
}

export interface UnifiedFamilyGoalCardProps {
  variant: 'family';
  mode: 'dashboard' | 'goals';
  familyGoal: FamilySharedGoal;
  familyRoom: FamilyRoom;
  currentFamilyUid?: string;
  currentUserName?: string;
  todayKey: string;
  language: AppLanguage;
  isSnoozed?: boolean;
  enableSwipe?: boolean;
  onLogFamilyProgress?: (goalId: string, delta: number) => Promise<void>;
  onRenewFamilyGoal?: (goalId: string) => Promise<void>;
  onSendFamilyCheer?: (input: {
    emoji: string;
    message: string;
    toUid?: string;
    toName?: string;
    goalTitle?: string;
  }) => Promise<void>;
  onFocusFamilyPark?: () => void;
  onSnoozeToday?: (familyGoalId: string) => void;
  onUnsnoozeToday?: (familyGoalId: string) => void;
  onActionToast?: (title: string, detail?: string) => void;
  onOpenDetailSheet?: () => void;
}

export type UnifiedGoalCardProps =
  | UnifiedPersonalGoalCardProps
  | UnifiedFamilyGoalCardProps;

const FAMILY_CHEER_PRESETS_TH = [
  { emoji: '🐾', text: 'สู้ๆ นะ เยี่ยมมากเลย!' },
  { emoji: '💛', text: 'เก่งมาก ทำด้วยกันต่อนะ!' },
  { emoji: '🎉', text: 'ใกล้ครบเป้าแล้ว ลุย!' },
];
const FAMILY_CHEER_PRESETS_EN = [
  { emoji: '🐾', text: 'Way to go! Keep it up!' },
  { emoji: '💛', text: 'Awesome teamwork!' },
  { emoji: '🎉', text: 'Almost there, let us go!' },
];

export const UnifiedGoalCard: React.FC<UnifiedGoalCardProps> = (props) => {
  const { mode, language, todayKey, isSnoozed = false, enableSwipe = true } = props;
  const isEn = language === 'en';
  const numLocale = isEn ? 'en-US' : 'th-TH';

  const [expanded, setExpanded] = useState(false);
  const [customAmount, setCustomAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [cheerOpen, setCheerOpen] = useState(false);

  // Derived data for Personal vs Family
  const derived = useMemo(() => {
    if (props.variant === 'personal') {
      const { goal, cat, dailyLogs } = props;
      const todayDisplay = getGoalTodayDisplayProgress(goal, dailyLogs, todayKey);
      const periodStatus = todayDisplay.periodStatus;

      // Dashboard context: ALWAYS today's / current period progress
      const dashLogged = todayDisplay.logged;
      const dashTarget = todayDisplay.target;
      const dashPct = todayDisplay.pct;
      const dashDone = todayDisplay.isDone;

      // Goals context: ALWAYS overall cumulative total progress
      const totalLogged = Math.max(0, goal.currentProgress || 0);
      const totalTarget = Math.max(1, goal.totalTarget || 1);
      const totalPct = getGoalProgressPercent(goal);
      const isOverall100 = totalPct >= 100;

      const quickStep = getSmartGoalStep(goal.unit, dashTarget);
      const swipeInfo = getGoalSwipeIncrement(goal, periodStatus, getGoalMiniAmount(goal));
      const dimMeta = DIMENSION_MAP[goal.dimension];
      const accent = DIMENSION_ACCENT[goal.dimension] || DIMENSION_ACCENT.physical;
      const catProfile = resolveCatDisplayProfile({
        cat,
        fallbackGoal: goal,
        goals: props.allGoals,
        allCats: props.allCats,
        isEn,
      });
      const isCatLocked = cat
        ? catProfile.locked
        : totalLogged <= 0 && dashLogged <= 0;
      const resolvedCatProfile =
        isCatLocked !== catProfile.locked
          ? { ...catProfile, locked: isCatLocked, progressPercent: isCatLocked ? undefined : catProfile.progressPercent }
          : catProfile;
      const catAnimState = isCatLocked
        ? ('idle' as const)
        : dashDone
        ? ('happy' as const)
        : resolvedCatProfile.thin
        ? ('hungry' as const)
        : ('idle' as const);

      const periodLabel = isEn ? todayDisplay.labelEn : todayDisplay.labelTh;

      const healthMetric = inferHealthConnectMetricForGoal(goal);
      const todayLog = dailyLogs[todayKey];
      const exactTodayHealthRec = props.healthData?.recordsByDate?.[todayKey];
      const healthMetricValue =
        healthMetric === 'steps'
          ? exactTodayHealthRec?.steps ?? todayLog?.googleFitSteps
          : healthMetric === 'sleep'
          ? resolveSleepMinutes(exactTodayHealthRec) ?? resolveSleepMinutes(todayLog) ?? undefined
          : healthMetric === 'workout'
          ? exactTodayHealthRec?.workoutMinutes ?? todayLog?.workoutMinutes
          : undefined;
      const healthUpdatedAt =
        todayLog?.healthConnectUpdatedAt ||
        exactTodayHealthRec?.updatedAt ||
        props.healthData?.lastSyncedAt;
      const isHealthConnectEnabled = Boolean(
        props.healthData?.enabled || props.healthData?.nativeAutoSyncEnabled
      );
      const isDemoHealth =
        exactTodayHealthRec?.sourceOrigin === 'demo' ||
        isDemoHealthSourceLabel(exactTodayHealthRec?.source) ||
        isDemoHealthSourceLabel(props.healthData?.primarySource) ||
        isDemoHealthSourceLabel(todayLog?.healthConnectSource) ||
        todayLog?.healthDataSource === 'demo';
      const isHealthSynced = Boolean(
        !isDemoHealth &&
          isHealthConnectEnabled &&
          healthMetric &&
          goal.healthConnectAutoSync !== false &&
          (goal.healthConnectAutoSync ||
            (todayLog?.healthConnectSource && healthMetricValue !== undefined)) &&
          healthUpdatedAt
      );

      return {
        isFamily: false,
        id: goal.id,
        title: goal.title,
        unit: getGoalDisplayUnit(goal),
        miniStepText: goal.miniHabitLabel || goal.actionPlanTitle || '',
        dimensionLabel: isEn ? dimMeta.labelEn : dimMeta.labelTh,
        accent,
        dashLogged,
        dashTarget,
        dashPct,
        dashDone,
        totalLogged,
        totalTarget,
        totalPct,
        isOverall100,
        quickStep,
        swipeDelta: swipeInfo.delta,
        periodLabel,
        periodKind: (todayDisplay.isCumulative ? 'day' : periodStatus.periodKind) as GoalPeriodKind,
        periodProgressLabel: formatPersonalGoalProgressLabel(goal, dailyLogs, todayKey, isEn),
        catId: cat?.id,
        catName: isCatLocked
          ? isEn
            ? 'Mystery Cat (Log your first progress to unlock)'
            : 'น้องแมวปริศนา (เริ่มบันทึกครั้งแรกเพื่อปลดล็อกน้องแมว)'
          : cat?.name || (isEn ? 'Companion Cat' : 'น้องแมวประจำเป้า'),
        catProfile: resolvedCatProfile,
        catAnimState,
        isCatLocked,
        isPeriodComplete: periodStatus.isComplete,
        healthMetric,
        isHealthConnectEnabled,
        healthAutoSync: Boolean(goal.healthConnectAutoSync),
        healthMetricValue,
        healthUpdatedAt,
        isHealthSynced,
      };
    }

    // Family goal
    const { familyGoal } = props;
    const famStatus = getFamilyGoalPeriodStatus(familyGoal, todayKey);
    const isCumulative = famStatus.trackingMode === 'cumulative';
    const todayRaw = Number(familyGoal.periodLogs?.[todayKey] || 0);
    const fallbackDailyTarget = Math.max(
      1,
      familyGoal.dailyStepHint && familyGoal.dailyStepHint > 0
        ? familyGoal.dailyStepHint
        : Math.round(Math.max(1, familyGoal.targetTotal || 1) / 30)
    );

    // Dashboard context: today's / current period progress
    const dashLogged = isCumulative ? todayRaw : famStatus.periodLogged;
    const dashTarget = isCumulative ? fallbackDailyTarget : famStatus.periodTarget;
    const dashPct = Math.min(100, Math.round((dashLogged / Math.max(1, dashTarget)) * 100));
    const dashDone = isCumulative ? dashLogged >= dashTarget || famStatus.isComplete : famStatus.isComplete;

    // Goals context: overall cumulative progress
    const totalLogged = Math.max(0, familyGoal.currentTotal || 0);
    const totalTarget = Math.max(1, familyGoal.targetTotal || 1);
    const totalPct = Math.min(100, Math.round((totalLogged / totalTarget) * 100));
    const isOverall100 = totalPct >= 100;

    const quickStep = getSmartGoalStep(familyGoal.unit, dashTarget);
    const swipeInfo = getFamilyGoalSwipeIncrement(familyGoal, famStatus);
    const isCatLocked = totalLogged <= 0 && dashLogged <= 0;
    const coopStats = getRoomCoopStats(props.familyRoom);
    const fgCare = coopStats.sharedCatCare?.[getFamilyGoalCatCareKey(familyGoal.id)];
    const fgProfile = resolveFamilyGoalCatDisplayProfile({
      goal: familyGoal,
      care: fgCare,
      isEn,
    });
    const resolvedFgProfile =
      isCatLocked !== fgProfile.locked
        ? { ...fgProfile, locked: isCatLocked, progressPercent: isCatLocked ? undefined : fgProfile.progressPercent }
        : fgProfile;
    const catAnimState = isCatLocked
      ? ('idle' as const)
      : resolvedFgProfile.thin
      ? ('hungry' as const)
      : dashDone || isOverall100
      ? ('happy' as const)
      : ('idle' as const);

    const periodLabel =
      isCumulative || famStatus.periodKind === 'day'
        ? isEn
          ? 'Today'
          : 'วันนี้'
        : isEn
        ? famStatus.periodLabelEn
        : famStatus.periodLabelTh;

    return {
      isFamily: true,
      id: familyGoal.id,
      title: familyGoal.title,
      unit: getGoalDisplayUnit(familyGoal),
      miniStepText: familyGoal.dailyStepHint
        ? isEn
          ? `Suggested step: +${familyGoal.dailyStepHint.toLocaleString(numLocale)} ${familyGoal.unit}`
          : `ก้าวเล็กๆ วันนี้: +${familyGoal.dailyStepHint.toLocaleString(numLocale)} ${familyGoal.unit}`
        : isEn
        ? 'Log progress together with family'
        : 'ช่วยกันบันทึกความคืบหน้าร่วมกับครอบครัว',
      dimensionLabel: isEn ? 'Family' : 'ครอบครัว',
      accent: {
        bar: 'bg-[#D27D2C] dark:bg-[#F0B46E]',
        border: 'border-amber-500/30 dark:border-amber-400/25',
        softBg: 'bg-[#FFFBF4] dark:bg-[#1E1A14]',
        text: 'text-[#A85A14] dark:text-[#F0B46E]',
      },
      dashLogged,
      dashTarget,
      dashPct,
      dashDone,
      totalLogged,
      totalTarget,
      totalPct,
      isOverall100,
      quickStep,
      swipeDelta: swipeInfo.delta,
      periodLabel,
      periodKind: (isCumulative ? 'day' : famStatus.periodKind) as GoalPeriodKind,
      periodProgressLabel: formatFamilyGoalProgressLabel(familyGoal, todayKey, isEn),
      catId: undefined,
      catName: isCatLocked
        ? isEn
          ? 'Mystery Cat (Log progress to reveal)'
          : 'น้องแมวปริศนา (บันทึกครั้งแรกเพื่อเปิดตัว)'
        : familyGoal.catName || (isEn ? 'Family Cat' : 'น้องแมวครอบครัว'),
      catProfile: resolvedFgProfile,
      catAnimState,
      isCatLocked,
      isPeriodComplete: famStatus.isComplete,
      familyPeriodKey: isCumulative ? todayKey : famStatus.periodKey,
      healthMetric: null as null,
      healthAutoSync: false,
      healthMetricValue: undefined as number | undefined,
      healthUpdatedAt: undefined as string | undefined,
      isHealthSynced: false,
    };
  }, [props, todayKey, isEn, numLocale]);

  const familyBarPeriodOpts = useMemo(() => {
    if (props.variant !== 'family') return undefined;
    const isPeriodic = props.familyGoal.trackingMode === 'periodic';
    if (mode === 'dashboard' || isPeriodic) {
      return {
        isEn,
        periodKey: 'familyPeriodKey' in derived ? derived.familyPeriodKey : undefined,
        periodLogged: derived.dashLogged,
        periodTarget: derived.dashTarget,
      };
    }
    return { isEn };
  }, [props, mode, isEn, derived]);

  // Member breakdown for family goals (Single Source of Truth matching FamilyStackedProgressBar)
  const familyContributions = useMemo(() => {
    if (props.variant !== 'family') return [];
    return buildFamilyGoalStackedProgress(
      props.familyGoal,
      props.familyRoom,
      familyBarPeriodOpts
    ).segments;
  }, [props, familyBarPeriodOpts]);

  const isLockedDoneToday =
    props.variant === 'personal' &&
    isDailySingleCheckDoneToday(props.goal, props.dailyLogs, todayKey);

  const handleLogAmount = async (amount: number) => {
    const safeVal = Number(amount);
    if (!Number.isFinite(safeVal) || safeVal === 0 || busy) return;
    if (props.variant === 'personal') {
      if (safeVal > 0 && isLockedDoneToday) {
        props.onActionToast?.(
          isEn ? 'Completed today ✓' : 'บันทึกวันนี้แล้ว ✓',
          isEn
            ? `${props.goal.title} is already logged today (use -1 to undo)`
            : `${props.goal.title} บันทึกครบวันนี้แล้ว (กด -1 หากต้องการแก้ไข)`
        );
        return;
      }
      if (safeVal < 0 && derived.dashLogged <= 0 && derived.totalLogged <= 0) {
        return;
      }
      props.onLogProgress(props.goal.id, safeVal);
      if (safeVal < 0) {
        props.onActionToast?.(
          isEn ? 'Progress adjusted' : 'ปรับลดความคืบหน้าแล้ว',
          `${props.goal.title} (${safeVal.toLocaleString(numLocale)} ${props.goal.unit})`
        );
      } else {
        props.onActionToast?.(
          isEn ? 'Progress saved' : 'บันทึกความคืบหน้าแล้ว',
          `${props.goal.title} (+${safeVal.toLocaleString(numLocale)} ${props.goal.unit})`
        );
      }
    } else if (props.onLogFamilyProgress) {
      if (safeVal <= 0) return;
      setBusy(true);
      try {
        await props.onLogFamilyProgress(props.familyGoal.id, safeVal);
      } finally {
        setBusy(false);
      }
    }
  };

  const handleCustomSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(customAmount);
    if (!Number.isFinite(parsed) || parsed === 0) return;
    if (props.variant !== 'personal' && parsed <= 0) return;
    await handleLogAmount(parsed);
    setCustomAmount('');
  };

  const handleCatTap = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (props.variant === 'personal') {
      if (derived.catId && props.onFocusCat) {
        props.onFocusCat(derived.catId);
      }
    } else {
      props.onFocusFamilyPark?.();
    }
  };

  const handleQuickButtonClick = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isLockedDoneToday) return;
    const step =
      derived.dashDone && derived.quickStep <= 1
        ? 1
        : Math.max(1, derived.quickStep);
    await handleLogAmount(step);
  };

  const handleSendCheer = async (emoji: string, message: string) => {
    if (props.variant !== 'family' || !props.onSendFamilyCheer) return;
    setBusy(true);
    try {
      await props.onSendFamilyCheer({
        emoji,
        message,
        goalTitle: props.familyGoal.title,
      });
      setCheerOpen(false);
    } finally {
      setBusy(false);
    }
  };

  // Context-aware collapsed readout (always includes weekly/monthly period suffix via shared helper)
  const isWeeklyOrMonthly = derived.periodKind === 'week' || derived.periodKind === 'month';
  const collapsedBarPct =
    mode === 'dashboard' || isWeeklyOrMonthly ? derived.dashPct : derived.totalPct;
  const collapsedDone =
    mode === 'dashboard' || isWeeklyOrMonthly ? derived.dashDone : derived.isOverall100;

  const collapsedProgressLabel =
    mode === 'dashboard'
      ? derived.periodProgressLabel
      : isWeeklyOrMonthly
      ? derived.totalTarget === derived.dashTarget
        ? `${derived.periodProgressLabel} (${derived.totalPct}%)`
        : `${derived.periodProgressLabel} · ${isEn ? 'Total' : 'สะสม'} ${derived.totalPct}%`
      : `${derived.totalLogged.toLocaleString(numLocale)} / ${derived.totalTarget.toLocaleString(
          numLocale
        )} ${derived.unit} (${derived.totalPct}%)`;

  const quickAction = getGoalQuickActionDisplay(
    {
      target: derived.dashTarget,
      step: derived.quickStep,
      isDone: derived.dashDone,
      isLockedDoneToday,
      unit: derived.unit,
      goalTitle: derived.title,
    },
    isEn
  );
  const isSimpleSingleCheck = !derived.dashDone && quickAction.isSingleCheckTarget;
  const quickBtnLabel = quickAction.stepLabel;

  const personalAccentHex =
    props.variant === 'personal' ? resolveGoalAccentColor(props.goal) : null;
  const personalIcon = props.variant === 'personal' ? resolveGoalIcon(props.goal) : null;
  const personalColorVars = useMemo(
    () => (personalAccentHex ? buildGoalColorVars(personalAccentHex) : undefined),
    [personalAccentHex]
  );

  const cardSurfaceClass = isSnoozed
    ? 'bg-[#F8F6F1] dark:bg-white/[0.03] border border-dashed border-black/15 dark:border-white/15 opacity-85'
    : collapsedDone
    ? 'bg-[#EFF8F2] dark:bg-[#13241B] border border-[#2F6B4F]/30 dark:border-[#7AC49D]/30'
    : 'bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 shadow-2xs';

  const highlightRing =
    props.variant === 'personal' && props.highlighted
      ? 'ring-2 ring-[#2F6B4F] dark:ring-[#7AC49D]'
      : '';

  const cardContent = (
    <div
      data-goal-pastel-card={props.variant === 'personal' && !isSnoozed ? 'true' : undefined}
      data-minimal-goal-card="true"
      style={personalColorVars as React.CSSProperties | undefined}
      className={`rounded-2xl transition-all duration-200 ${cardSurfaceClass} ${highlightRing}`}
    >
      {/* COLLAPSED HEADER ROW (Standardized everywhere) */}
      <div
        role="button"
        tabIndex={0}
        aria-expanded={props.onOpenDetailSheet ? undefined : expanded}
        onClick={() => {
          if (props.onOpenDetailSheet) {
            props.onOpenDetailSheet();
          } else {
            setExpanded((v) => !v);
          }
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            if (props.onOpenDetailSheet) {
              props.onOpenDetailSheet();
            } else {
              setExpanded((v) => !v);
            }
          }
        }}
        data-elderly-goal-row="true"
        data-minimal-goal-row="true"
        data-no-elderly-wrap="true"
        className={`w-full ${
          mode === 'dashboard'
            ? 'px-3 py-2.5 gap-2.5 sm:px-3.5 sm:py-3 sm:gap-3'
            : 'px-3 py-2.5 gap-2.5'
        } flex flex-nowrap items-center cursor-pointer select-none text-left`}
      >
        {/* Left: Compact Circular Check / Quick-Add Button */}
        <button
          type="button"
          data-elderly-goal-plus="true"
          data-minimal-goal-plus="true"
          data-elderly-compact="true"
          data-senior-keep-size="true"
          disabled={busy || isLockedDoneToday}
          onClick={handleQuickButtonClick}
          aria-label={quickAction.ariaActionLabel}
          title={quickAction.wideButtonLabel}
          className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F6B4F] ${
            isLockedDoneToday
              ? 'bg-[#2F6B4F] text-white shadow-xs cursor-default'
              : derived.dashDone
              ? 'bg-[#2F6B4F] text-white shadow-xs active:scale-95'
              : derived.isFamily
              ? 'bg-white dark:bg-[#1A241E] border-2 border-[#D27D2C] text-[#A85A14] dark:text-[#F0B46E] hover:bg-[#D27D2C] hover:text-white active:scale-95'
              : 'bg-white dark:bg-[#1A241E] border-2 border-[#2F6B4F]/65 dark:border-[#7AC49D]/70 text-[#2F6B4F] dark:text-[#7AC49D] hover:bg-[#2F6B4F] hover:text-white active:scale-95'
          }`}
          style={
            !derived.isFamily && personalAccentHex
              ? isLockedDoneToday || derived.dashDone
                ? { backgroundColor: personalAccentHex, color: '#FFFFFF' }
                : {
                    borderColor: hexToRgba(personalAccentHex, 0.72),
                    color: personalAccentHex,
                  }
              : undefined
          }
        >
          {isLockedDoneToday ? (
            <Check className="w-4 h-4 stroke-[2.5] shrink-0" />
          ) : derived.dashDone ? (
            <Check className="w-4 h-4 stroke-[2.5] shrink-0" />
          ) : isSimpleSingleCheck ? (
            <Check className="w-4 h-4 opacity-55 shrink-0" />
          ) : (
            <span
              data-senior-keep-size="true"
              className={`font-mono-num ${
                quickBtnLabel.length >= 4 ? 'text-[11px]' : 'text-xs'
              } font-bold leading-none px-0.5 whitespace-nowrap`}
            >
              {quickBtnLabel}
            </span>
          )}
        </button>

        {/* Middle: Compact Tag + Goal Title + Context Progress & Slim Bar */}
        <div
          data-elderly-goal-body="true"
          data-minimal-goal-body="true"
          className="flex-1 min-w-0 overflow-hidden space-y-1.5"
        >
          <div data-minimal-goal-title-wrap="true" className="flex items-center gap-1.5 min-w-0 flex-wrap">
            {derived.isFamily && (
              <span
                data-minimal-hide="true"
                className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-amber-500/15 text-[#9C5410] dark:text-[#F2C078] shrink-0 whitespace-nowrap"
              >
                <span>🏠</span>
                <span>{isEn ? 'Family' : 'ครอบครัว'}</span>
              </span>
            )}
            {mode === 'dashboard' && props.variant === 'personal' && props.isFocusedDimension && !derived.dashDone && !isSnoozed && (
              <span
                data-minimal-hide="true"
                className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0 whitespace-nowrap"
              >
                ★ {isEn ? 'Focus' : 'โฟกัสวันนี้'}
              </span>
            )}
            {isLockedDoneToday && !isSnoozed && (
              <span
                data-minimal-hide="true"
                className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-[#2F6B4F]/15 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0 whitespace-nowrap"
              >
                {isEn ? 'Completed today ✓' : 'บันทึกวันนี้แล้ว ✓'}
              </span>
            )}
            {isSnoozed && (
              <span
                data-minimal-hide="true"
                className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-medium bg-black/8 dark:bg-white/10 text-[#5E6B63] dark:text-[#98A69D] shrink-0 whitespace-nowrap"
              >
                {isEn ? 'Tomorrow' : 'เลื่อนไปพรุ่งนี้'}
              </span>
            )}
            <span
              data-elderly-title="true"
              data-minimal-goal-title="true"
              className={`${
                mode === 'dashboard'
                  ? 'text-[16px] sm:text-[17px] font-bold leading-snug'
                  : 'text-sm font-semibold leading-snug'
              } line-clamp-2 break-words min-w-0 ${
                (derived.dashDone && mode === 'dashboard') || isLockedDoneToday
                  ? 'text-[#1F563C] dark:text-[#9CD9B8]'
                  : 'text-[#1A1A1A] dark:text-[#EDF2EE]'
              }`}
            >
              {(personalIcon || derived.isFamily) && (
                <span className="mr-1.5 inline-block" aria-hidden="true">
                  {derived.isFamily ? '🏠' : personalIcon}
                </span>
              )}
              {derived.title}
            </span>
          </div>

          {/* Progress Slim Bar + Compact Numbers (never collides with enlarged cat frame) */}
          <div data-minimal-goal-progress-wrap="true" className="space-y-1 min-w-0">
            <div data-minimal-hide="true">
              {props.variant === 'family' ? (
                <FamilyStackedProgressBar
                  goal={props.familyGoal}
                  familyRoom={props.familyRoom}
                  isEn={isEn}
                  heightClass={mode === 'dashboard' ? 'h-2' : 'h-1.5'}
                  periodKey={familyBarPeriodOpts?.periodKey}
                  periodLogged={familyBarPeriodOpts?.periodLogged}
                  periodTarget={familyBarPeriodOpts?.periodTarget}
                />
              ) : (
                <div
                  className={`w-full ${
                    mode === 'dashboard' ? 'h-2' : 'h-1.5'
                  } rounded-full bg-black/8 dark:bg-white/10 overflow-hidden`}
                >
                  <div
                    style={{
                      width: `${collapsedBarPct}%`,
                      ...(personalAccentHex ? { backgroundColor: personalAccentHex } : {}),
                    }}
                    className={`h-full rounded-full transition-all duration-300 ${
                      collapsedDone ? 'bg-[#2F6B4F] dark:bg-[#7AC49D]' : derived.accent.bar
                    }`}
                  />
                </div>
              )}
            </div>
            <div
              data-goal-progress-label="true"
              data-minimal-goal-counter="true"
              data-senior-keep-size="true"
              className={`text-xs sm:text-[13px] font-mono-num font-semibold leading-snug break-words min-w-0 ${
                collapsedDone
                  ? 'text-[#2F6B4F] dark:text-[#7AC49D]'
                  : 'text-[#4B5A52] dark:text-[#BAC7BF]'
              }`}
            >
              {collapsedProgressLabel}
            </div>
          </div>

          {derived.isHealthSynced && (
            <div data-minimal-hide="true" className="flex flex-wrap items-center gap-1.5 pt-0.5">
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-emerald-500/12 text-[#2F6B4F] dark:text-[#7AC49D] text-[10px] font-semibold">
                <Activity className="w-2.5 h-2.5 shrink-0" />
                <span>{isEn ? 'Synced from Health Connect' : 'ซิงก์จาก Health Connect'}</span>
              </span>
              {derived.healthUpdatedAt && (
                <span className="text-[10px] text-[#5E6B63] dark:text-[#98A69D]">
                  {formatHealthSyncTimestamp(derived.healthUpdatedAt, isEn)}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Right: Enlarged Goal Companion Cat Frame (tap -> view cat) + Chevron */}
        <div
          data-no-elderly-wrap="true"
          data-minimal-goal-trailing="true"
          className="flex items-center gap-1 shrink-0"
        >
          <button
            type="button"
            data-elderly-compact="true"
            data-minimal-hide="true"
            onClick={handleCatTap}
            title={
              isEn
                ? `View ${derived.catName}`
                : `ดูข้อมูล${derived.catName}`
            }
            aria-label={
              isEn
                ? `View companion cat ${derived.catName}`
                : `ดูข้อมูลน้องแมว ${derived.catName}`
            }
            className="w-14 h-14 sm:w-16 sm:h-16 p-1 rounded-2xl bg-white/85 dark:bg-white/5 border border-black/8 dark:border-white/10 flex items-end justify-center overflow-visible shrink-0 hover:scale-105 active:scale-95 transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F6B4F]"
          >
            <UnifiedCatAvatar
              profile={derived.catProfile}
              animState={derived.catAnimState}
              fillHeight
              language={language}
            />
          </button>
          {props.onOpenDetailSheet ? (
            <ChevronRight
              className="w-4 h-4 sm:w-5 sm:h-5 text-[#6B7A71] dark:text-[#98A69D] shrink-0"
              aria-hidden="true"
            />
          ) : (
            <ChevronDown
              className={`w-4 h-4 text-[#6B7A71] dark:text-[#98A69D] transition-transform duration-200 shrink-0 ${
                expanded ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          )}
        </div>
      </div>

      {/* EXPANDED DETAILS PANEL (Skipped when onOpenDetailSheet floating modal is used) */}
      {!props.onOpenDetailSheet && expanded && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="px-3.5 pb-3.5 pt-2.5 border-t border-black/8 dark:border-white/10 space-y-3"
        >
          {/* Context summary row (Goals view shows current cycle progress only; miniHabit is reserved for Goal Details & Reminders) */}
          {mode !== 'dashboard' && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#46564E] dark:text-[#C5D1CA]">
              <div className="min-w-0">
                <span className="font-semibold text-[#1A2620] dark:text-white">
                  {isEn ? `${derived.periodLabel}:` : `รอบ${derived.periodLabel}:`}
                </span>{' '}
                <span className="font-mono-num font-semibold text-[#2F6B4F] dark:text-[#7AC49D]">
                  {derived.dashLogged.toLocaleString(numLocale)}/
                  {derived.dashTarget.toLocaleString(numLocale)} {derived.unit}
                </span>
                {derived.dashDone && (
                  <span className="ml-1.5 text-xs font-semibold text-[#2F6B4F] dark:text-[#7AC49D]">
                    ✓
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Locked Companion Cat Banner (only shown if a legacy/free-cap cat is still awaiting unlock) */}
          {!derived.isFamily && derived.isCatLocked && (
            <div className="rounded-xl bg-amber-500/8 dark:bg-amber-500/12 border border-dashed border-amber-500/35 px-3 py-2 flex items-center gap-2 text-xs text-[#7A4B14] dark:text-[#F4CA86] leading-relaxed">
              <span className="shrink-0">🐾</span>
              <div className="min-w-0">
                <span className="font-semibold">
                  {isEn ? 'Companion Cat:' : 'น้องแมวคู่ใจประจำเป้า:'}
                </span>{' '}
                <span>
                  {isEn
                    ? 'Log progress on this goal to welcome your companion cat'
                    : 'บันทึกความคืบหน้าเพื่อเปิดตัวน้องแมวคู่ใจเข้าบ้าน'}
                </span>
              </div>
            </div>
          )}

          {/* Health Connect Auto-Sync Control for Health Goals (hidden when Health Connect is disabled) */}
          {props.variant === 'personal' &&
            derived.isHealthConnectEnabled &&
            derived.healthMetric && (() => {
            const isProActive = props.isPro !== false;
            return (
            <div className="rounded-xl bg-[#F3FAF6] dark:bg-[#13221A] border border-[#2F6B4F]/22 px-3 py-2.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="flex items-center gap-2 text-xs font-semibold text-[#1A2620] dark:text-[#EDF2EE] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isProActive && derived.healthAutoSync}
                    onChange={(e) => {
                      if (!isProActive) {
                        props.onRequestPro?.('sync');
                        return;
                      }
                      props.onToggleHealthConnectAutoSync?.(props.goal.id, e.target.checked);
                    }}
                    className="w-4 h-4 accent-[#2F6B4F] shrink-0"
                  />
                  <span className="inline-flex items-center gap-1.5 flex-wrap">
                    <span>
                      {isEn
                        ? 'Auto-sync from Health Connect'
                        : 'ซิงก์ข้อมูลอัตโนมัติจาก Health Connect'}
                    </span>
                    {!isProActive && (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-amber-500/15 text-amber-800 dark:text-amber-300 text-[10px] font-semibold">
                        <Lock className="w-2.5 h-2.5 shrink-0" />
                        <span>Pro</span>
                      </span>
                    )}
                  </span>
                </label>
                {props.onSyncHealthConnectGoal && (
                  <button
                    type="button"
                    onClick={() => {
                      if (!isProActive) {
                        props.onRequestPro?.('sync');
                        return;
                      }
                      props.onSyncHealthConnectGoal?.(props.goal.id);
                    }}
                    className={`min-h-[32px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                      !isProActive
                        ? 'bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-900 dark:text-amber-200'
                        : 'bg-[#2F6B4F] hover:bg-[#25573F] text-white'
                    }`}
                  >
                    {!isProActive ? (
                      <Lock className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span>
                      {!isProActive
                        ? isEn
                          ? 'Sync Health Connect · Pro'
                          : 'ซิงก์ Health Connect · Pro'
                        : isEn
                        ? 'Sync Health Connect'
                        : 'ซิงก์ Health Connect'}
                    </span>
                  </button>
                )}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-1 text-xs text-[#5E6B63] dark:text-[#98A69D]">
                <span>
                  {derived.healthMetricValue !== undefined
                    ? isEn
                      ? `Latest Health Connect value: ${derived.healthMetricValue.toLocaleString(numLocale)}`
                      : `ค่าล่าสุดจาก Health Connect: ${derived.healthMetricValue.toLocaleString(numLocale)}`
                    : isEn
                    ? 'Import Health Connect data in Sync & Backup to auto-fill progress.'
                    : 'นำเข้าข้อมูล Health Connect ในหน้าซิงก์ เพื่ออัปเดตหลอดความคืบหน้าอัตโนมัติ'}
                </span>
                {derived.healthUpdatedAt && (
                  <span className="font-mono-num">
                    {formatHealthSyncTimestamp(derived.healthUpdatedAt, isEn)}
                  </span>
                )}
              </div>
            </div>
            );
          })()}

          {/* Family Member Contributions Breakdown */}
          {props.variant === 'family' && familyContributions.length > 0 && (
            <div className="rounded-xl bg-white/80 dark:bg-black/20 border border-black/6 dark:border-white/8 p-2.5 space-y-2">
              <div className="text-xs font-semibold text-[#5E6B63] dark:text-[#98A69D]">
                {isEn ? 'Family Member Contributions' : 'สัดส่วนการทำของสมาชิกในครอบครัว'}
              </div>
              <FamilyStackedProgressBar
                goal={props.familyGoal}
                familyRoom={props.familyRoom}
                isEn={isEn}
                heightClass="h-2"
                periodKey={familyBarPeriodOpts?.periodKey}
                periodLogged={familyBarPeriodOpts?.periodLogged}
                periodTarget={familyBarPeriodOpts?.periodTarget}
              />
              <div className="space-y-1.5">
                {familyContributions.map((m) => (
                  <div key={m.uid} className="space-y-1">
                    <div className="flex items-start justify-between gap-2 text-xs">
                      <span className="inline-flex items-center gap-1.5 font-medium leading-snug break-words min-w-0 text-[#1A2620] dark:text-[#EDF2EE]">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: m.colorHex }}
                          aria-hidden="true"
                        />
                        <span className="break-words min-w-0">
                          {m.avatar} {m.name}
                        </span>
                      </span>
                      <span className="font-mono-num text-xs text-[#5E6B63] dark:text-[#98A69D] whitespace-nowrap shrink-0">
                        {m.amount.toLocaleString(numLocale)} {derived.unit} ({m.sharePct}%)
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                      <div
                        style={{ width: `${m.sharePct}%`, backgroundColor: m.colorHex }}
                        className="h-full rounded-full transition-all duration-300"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Daily Single-Check Completed Notice */}
          {isLockedDoneToday && (
            <div className="px-3 py-2 rounded-xl bg-[#2F6B4F]/10 dark:bg-[#2F6B4F]/20 border border-[#2F6B4F]/25 text-[11px] font-medium text-[#23543D] dark:text-[#98D9B6]">
              {isEn
                ? '✓ Completed today — use -1 or a negative value to undo if needed'
                : '✓ บันทึกวันนี้แล้ว — กด -1 หรือกรอกค่าติดลบได้หากต้องการแก้ไข'}
            </div>
          )}

          {/* Custom Numeric Progress Input + (-1) Undo + Save Button */}
          {(() => {
            const parsedCustom = Number(customAmount);
            const canSubmitCustom =
              Boolean(customAmount.trim()) &&
              Number.isFinite(parsedCustom) &&
              parsedCustom !== 0 &&
              (props.variant === 'personal'
                ? !(isLockedDoneToday && parsedCustom > 0)
                : parsedCustom > 0);
            const canUndoOne =
              props.variant === 'personal' &&
              (derived.dashLogged > 0 || derived.totalLogged > 0);

            return (
              <form onSubmit={handleCustomSubmit} className="flex items-center gap-2">
                {props.variant === 'personal' && (
                  <button
                    type="button"
                    disabled={busy || !canUndoOne}
                    onClick={() => void handleLogAmount(-1)}
                    aria-label={isEn ? 'Undo (-1)' : 'ลดยอด 1 (-1)'}
                    title={isEn ? 'Subtract 1 (undo)' : 'ลดยอด 1 กรณีกดผิด (-1)'}
                    className="min-h-[40px] px-3 rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-white/6 hover:bg-rose-50 dark:hover:bg-rose-500/15 hover:border-rose-300 dark:hover:border-rose-500/40 text-[#5E6B63] dark:text-[#BAC7BF] hover:text-rose-700 dark:hover:text-rose-300 disabled:opacity-40 text-xs font-mono-num font-bold inline-flex items-center gap-0.5 whitespace-nowrap shrink-0 transition-colors"
                  >
                    <Minus className="w-3 h-3 shrink-0" />
                    <span>1</span>
                  </button>
                )}
                <input
                  type="number"
                  min={props.variant === 'personal' ? undefined : '0.1'}
                  step="any"
                  value={customAmount}
                  onChange={(e) => setCustomAmount(e.target.value)}
                  placeholder={
                    isLockedDoneToday
                      ? isEn
                        ? 'Enter -1 to undo'
                        : 'กรอก -1 เพื่อลดยอด'
                      : isEn
                      ? `Enter amount (${derived.unit})`
                      : `กรอกจำนวน (${derived.unit})`
                  }
                  aria-label={isEn ? `Enter amount (${derived.unit})` : `กรอกจำนวน (${derived.unit})`}
                  className="flex-1 min-w-0 min-h-[40px] rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-3 text-xs font-mono-num text-[#1A2620] dark:text-white focus:outline-none focus:border-[#2F6B4F]"
                />
                <button
                  type="submit"
                  disabled={busy || !canSubmitCustom}
                  className="min-h-[40px] px-4 rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] disabled:opacity-45 text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
                >
                  {isEn ? 'Save' : 'บันทึก'}
                </button>
              </form>
            );
          })()}

          {/* Family Cheer Quick Bar */}
          {derived.isFamily && cheerOpen && (
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {(isEn ? FAMILY_CHEER_PRESETS_EN : FAMILY_CHEER_PRESETS_TH).map((c) => (
                <button
                  key={c.text}
                  type="button"
                  disabled={busy}
                  onClick={() => handleSendCheer(c.emoji, c.text)}
                  className="min-h-[34px] px-2.5 rounded-xl bg-amber-500/12 hover:bg-amber-500/20 border border-amber-500/30 text-[#8F4B0C] dark:text-[#F4C47C] text-xs font-medium transition-colors"
                >
                  {c.emoji} {c.text}
                </button>
              ))}
            </div>
          )}

          {/* Action Buttons Strip */}
          {mode === 'dashboard' ? (
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              {derived.isFamily && props.variant === 'family' && props.onSendFamilyCheer && (
                <button
                  type="button"
                  onClick={() => setCheerOpen((v) => !v)}
                  className="min-h-[36px] px-3 rounded-xl bg-amber-500/12 border border-amber-500/30 text-[#9C5410] dark:text-[#F2C078] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap hover:bg-amber-500/20 transition-colors"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Send Cheer' : 'ส่งกำลังใจ'}</span>
                </button>
              )}

              {isSnoozed
                ? props.onUnsnoozeToday && (
                    <button
                      type="button"
                      onClick={() => props.onUnsnoozeToday?.(derived.id)}
                      className="min-h-[36px] px-3 rounded-xl bg-white dark:bg-white/5 border border-black/12 dark:border-white/15 text-xs font-medium text-[#2F6B4F] dark:text-[#7AC49D] inline-flex items-center gap-1.5 whitespace-nowrap hover:border-[#2F6B4F] transition-colors"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>{isEn ? 'Bring back today' : 'ดึงกลับมาทำวันนี้'}</span>
                    </button>
                  )
                : props.onSnoozeToday && (
                    <button
                      type="button"
                      onClick={() => props.onSnoozeToday?.(derived.id)}
                      className="min-h-[36px] px-3 rounded-xl bg-white dark:bg-white/5 border border-black/12 dark:border-white/15 text-xs font-medium text-[#5E6B63] dark:text-[#C5D1CA] inline-flex items-center gap-1.5 whitespace-nowrap hover:border-[#2F6B4F] transition-colors"
                    >
                      <span>➡️</span>
                      <span>{isEn ? 'Move to tomorrow' : 'เลื่อนไปพรุ่งนี้'}</span>
                    </button>
                  )}
            </div>
          ) : (
            /* GOALS PAGE MANAGEMENT ACTIONS */
            <div className="space-y-2 pt-0.5">
              {/* 100% Completion Exclusive Actions (STRICTLY HIDDEN BELOW 100%) */}
              {props.variant === 'personal' && derived.isOverall100 && (
                <div className="flex flex-wrap items-center gap-2">
                  {props.onOpenCompletion && (
                    <button
                      type="button"
                      onClick={() => props.onOpenCompletion?.(props.goal.id)}
                      className="min-h-[38px] px-3.5 rounded-xl bg-[#2F6B4F] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap hover:bg-[#25573F] transition-colors"
                    >
                      <Award className="w-3.5 h-3.5" />
                      <span>{isEn ? 'Renew / Conclude' : 'ต่ออายุ / จบเป้า'}</span>
                    </button>
                  )}
                  {props.onShareGoal && props.cat && (
                    <button
                      type="button"
                      onClick={() => props.onShareGoal?.(props.goal, props.cat!)}
                      className="min-h-[38px] px-3.5 rounded-xl bg-[#FAF8F4] dark:bg-white/8 border border-[#2F6B4F]/35 text-[#2F6B4F] dark:text-[#7AC49D] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap hover:bg-[#2F6B4F]/10 transition-colors"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span>{isEn ? 'Share Achievement' : 'แชร์ความสำเร็จ'}</span>
                    </button>
                  )}
                </div>
              )}

              {props.variant === 'family' &&
                props.familyGoal.completed &&
                props.onRenewFamilyGoal && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void props.onRenewFamilyGoal?.(props.familyGoal.id)}
                      className="min-h-[38px] px-3.5 rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                      <span>{isEn ? 'Renew Goal' : 'ต่ออายุเป้าหมายเดิม'}</span>
                    </button>
                  </div>
                )}

              <div className="flex flex-wrap items-center gap-1.5">
                {derived.isFamily && props.variant === 'family' && props.onSendFamilyCheer && (
                  <button
                    type="button"
                    onClick={() => setCheerOpen((v) => !v)}
                    className="min-h-[36px] px-3 rounded-xl bg-amber-500/12 border border-amber-500/30 text-[#9C5410] dark:text-[#F2C078] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap hover:bg-amber-500/20"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Send Cheer' : 'ส่งกำลังใจ'}</span>
                  </button>
                )}

                {props.variant === 'personal' && props.onViewStats && (
                  <button
                    type="button"
                    onClick={() => props.onViewStats?.(props.goal)}
                    aria-label={isEn ? 'View goal stats' : 'ดูสถิติเป้าหมายนี้'}
                    title={isEn ? 'View history' : 'ดูสถิติย้อนหลัง'}
                    className="min-h-[36px] px-2.5 rounded-xl bg-[#2F6B4F]/8 dark:bg-[#2F6B4F]/15 border border-[#2F6B4F]/25 text-xs font-semibold text-[#2F6B4F] dark:text-[#7AC49D] inline-flex items-center gap-1 whitespace-nowrap hover:bg-[#2F6B4F]/15 transition-colors"
                  >
                    <BarChart2 className="w-3.5 h-3.5 shrink-0" />
                    <span>{isEn ? 'View history' : 'ดูสถิติย้อนหลัง'}</span>
                  </button>
                )}

                {props.variant === 'personal' && props.onEdit && (
                  <button
                    type="button"
                    onClick={() => props.onEdit?.(props.goal)}
                    className="min-h-[36px] px-2.5 rounded-xl bg-white dark:bg-white/5 border border-black/10 dark:border-white/12 text-xs font-medium text-[#1A2620] dark:text-[#EDF2EE] inline-flex items-center gap-1 whitespace-nowrap hover:border-[#2F6B4F]"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Edit' : 'แก้ไข'}</span>
                  </button>
                )}

                {isSnoozed
                  ? props.onUnsnoozeToday && (
                      <button
                        type="button"
                        onClick={() => props.onUnsnoozeToday?.(derived.id)}
                        className="min-h-[36px] px-2.5 rounded-xl bg-white dark:bg-white/5 border border-black/10 dark:border-white/12 text-xs font-medium text-[#2F6B4F] dark:text-[#7AC49D] inline-flex items-center gap-1 whitespace-nowrap hover:border-[#2F6B4F]"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>{isEn ? 'Restore today' : 'ดึงกลับมาทำวันนี้'}</span>
                      </button>
                    )
                  : props.onSnoozeToday && (
                      <button
                        type="button"
                        onClick={() => props.onSnoozeToday?.(derived.id)}
                        className="min-h-[36px] px-2.5 rounded-xl bg-white dark:bg-white/5 border border-black/10 dark:border-white/12 text-xs font-medium text-[#5E6B63] dark:text-[#C5D1CA] inline-flex items-center gap-1 whitespace-nowrap hover:border-[#2F6B4F]"
                      >
                        <span>➡️</span>
                        <span>{isEn ? 'Tomorrow' : 'เลื่อนไปพรุ่งนี้'}</span>
                      </button>
                    )}

                {props.variant === 'personal' && props.onQuickNote && (
                  <button
                    type="button"
                    onClick={() => props.onQuickNote?.(props.goal, 'note')}
                    className="min-h-[36px] px-2.5 rounded-xl bg-white dark:bg-white/5 border border-black/10 dark:border-white/12 text-xs font-medium text-[#1A2620] dark:text-[#EDF2EE] inline-flex items-center gap-1 whitespace-nowrap hover:border-[#2F6B4F]"
                  >
                    <NotebookPen className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Note' : 'จดโน้ต'}</span>
                  </button>
                )}

                {props.variant === 'personal' &&
                  props.goal.dimension === 'finance' &&
                  props.onQuickFinance && (
                    <button
                      type="button"
                      onClick={() => props.onQuickFinance?.(props.goal)}
                      className="min-h-[36px] px-2.5 rounded-xl bg-white dark:bg-white/5 border border-black/10 dark:border-white/12 text-xs font-medium text-[#9F6A16] dark:text-[#ECC276] inline-flex items-center gap-1 whitespace-nowrap hover:border-[#C58A2B]"
                    >
                      <Wallet className="w-3.5 h-3.5" />
                      <span>{isEn ? 'Log ฿' : 'ลงบัญชี'}</span>
                    </button>
                  )}

                {props.variant === 'personal' && props.onScaleTarget && (
                  <>
                    <button
                      type="button"
                      onClick={() => props.onScaleTarget?.(props.goal.id, 'down')}
                      className="min-h-[36px] px-2.5 rounded-xl bg-white dark:bg-white/5 border border-black/10 dark:border-white/12 text-xs font-medium text-[#5E6B63] dark:text-[#C5D1CA] whitespace-nowrap hover:border-[#2F6B4F]"
                    >
                      {isEn ? 'Ease (-20%)' : 'เบาลง'}
                    </button>
                    <button
                      type="button"
                      onClick={() => props.onScaleTarget?.(props.goal.id, 'up')}
                      className="min-h-[36px] px-2.5 rounded-xl bg-white dark:bg-white/5 border border-black/10 dark:border-white/12 text-xs font-medium text-[#2F6B4F] dark:text-[#7AC49D] whitespace-nowrap hover:border-[#2F6B4F]"
                    >
                      {isEn ? 'Boost (+20%)' : 'เพิ่มเป้า'}
                    </button>
                  </>
                )}

                {props.variant === 'personal' && props.onDelete && (
                  confirmDelete ? (
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          props.onDelete?.(props.goal.id);
                          setConfirmDelete(false);
                        }}
                        className="min-h-[36px] px-2.5 rounded-xl bg-rose-600 text-white text-xs font-semibold whitespace-nowrap"
                      >
                        {isEn ? 'Confirm Delete' : 'ยืนยันลบ'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(false)}
                        className="min-h-[36px] px-2.5 rounded-xl border border-black/12 dark:border-white/15 text-xs font-medium whitespace-nowrap"
                      >
                        {isEn ? 'Cancel' : 'ยกเลิก'}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(true)}
                      className="min-h-[36px] px-2.5 rounded-xl bg-white dark:bg-white/5 border border-rose-500/25 text-xs font-medium text-rose-600 dark:text-rose-400 inline-flex items-center gap-1 whitespace-nowrap hover:bg-rose-500/10"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{isEn ? 'Delete' : 'ลบ'}</span>
                    </button>
                  )
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );

  const canSwipe = enableSwipe && !expanded && !isSnoozed && !derived.dashDone && !isLockedDoneToday;

  if (!canSwipe) {
    return cardContent;
  }

  return (
    <UnifiedSwipeCard
      disabled={!canSwipe}
      roundedClass="rounded-2xl"
      language={language}
      completeLabel={
        isEn
          ? `⬅️ +${derived.swipeDelta.toLocaleString(numLocale)} ${derived.unit}`
          : `⬅️ +${derived.swipeDelta.toLocaleString(numLocale)} ${derived.unit}`
      }
      snoozeLabel={isEn ? 'Tomorrow ➡️' : 'เลื่อนไปพรุ่งนี้ ➡️'}
      onComplete={() => {
        void handleLogAmount(derived.swipeDelta);
      }}
      onSnoozeTomorrow={
        props.onSnoozeToday
          ? () => props.onSnoozeToday?.(derived.id)
          : undefined
      }
    >
      {cardContent}
    </UnifiedSwipeCard>
  );
};
