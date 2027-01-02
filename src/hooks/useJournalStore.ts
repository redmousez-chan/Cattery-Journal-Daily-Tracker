import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { resolveCatToyType } from '../data/catToys';
import { applyRootFontSizeToDocument } from '../components/FirstTimeFontSizeModal';
import { isRecurringEntry } from '../utils/recurrence';
import {
  clearStoredAppPin,
  hashAppPinSync,
  isValidFourDigitPin,
  isValidPinHash,
  normalizeAutoLockMinutes,
  readStoredAppPinHash,
  writeStoredAppPinHash,
} from '../services/appPinStorage';
import {
  canUnlockMoreStarterCats,
  readIsProStored,
} from '../services/proEntitlement';
import {
  isGoogleCalendarEventHidden,
  readHiddenGoogleEventIds,
  writeHiddenGoogleEventIds,
} from '../services/googleWorkspace';
import {
  readSisterShownMilestones,
  writeSisterShownMilestones,
} from '../utils/sisterMessageEngine';
import {
  applyBackupAuxiliaryData,
  type BackupAuxiliaryData,
} from '../utils/backupSerializer';
import {
  ACCENT_THEMES,
  CAT_BEDROOM_UNLOCK_THRESHOLD,
  CAT_COATS,
  CAT_GARDEN_UNLOCK_THRESHOLD,
  CAT_ROOM_SHOP_MAP,
  CAT_STUDY_UNLOCK_THRESHOLD,
  DEFAULT_CAT_BODY_SCORE,
  DEFAULT_CATTERY_SECTIONS,
  DEFAULT_DASHBOARD_WIDGETS,
  DEFAULT_GOALS_SECTIONS,
  DEFAULT_JOURNAL_TAGS,
  DEFAULT_NOTION_FOLDERS,
  DEFAULT_PLANNER_SECTIONS,
  DIMENSION_MAP,
  SECRET_CATS,
  SECRET_CAT_MAP,
  createEmptyAppState,
  createInitialAppState,
  detectMealPeriod,
  formatLocalDateKey,
  getBondingInfo,
  getCatBodyScore,
  getDaysBetweenDateKeys,
  getGoalProgressPercent,
  getHallOfFameEligibility,
  getIsoWeekKey,
  inferAutoTags,
  inferDefaultExpenseCategory,
  isGoalAlreadyCompleted,
  normalizeDashboardWidgets,
  normalizeTimePeriodSchedule,
  pickDiverseCatCoat,
  pickUniqueCatName,
  resolveCatCoatForDimension,
  resolveValidLinkedGoalForCat,
} from '../data/dimensions';
import { getItemDedicatedScene } from '../data/githubAssets';
import {
  DEMO_SEED_VERSION,
  buildDemoAppState,
  isDemoModeStored,
  isDemoStateSnapshot,
  readDemoProfileStored,
  readDemoStateFromStorage,
  saveDemoStateToStorage,
} from '../data/demoSeedData';
import { clearMemoryTokens, type GoogleFitDailySummary } from '../services/googleWorkspace';
import {
  HEALTH_DIARY_NOTE_TAG,
  deriveSleepQuality,
  evaluateSleepGoalSyncValue,
  evaluateWorkoutGoalSyncValue,
  formatHealthSummaryForDiary,
  getLatestHealthRecordForDate,
  inferHealthConnectMetricForGoal,
  isHealthConnectMetricCompatibleWithUnit,
  isHealthConnectSourceLabel,
  isHourGoalUnit,
  isMinuteGoalUnit,
  isStepGoalUnit,
  mergeLocalHealthFieldsIntoDailyLogs,
  parseExplicitDailyTargetFromTitle,
  resolveSleepMinutes,
} from '../services/weatherAndHealth';
import {
  getEffectiveDailyHealthMetrics,
  isDemoHealthSourceLabel,
  isWaterGlassGoal,
} from '../utils/journalMetrics';
import { computeMilestones } from '../utils/milestones';
import {
  formatGoalFrequencyTarget,
  getGoalPeriodStatus,
  getGoalTargetSpec,
  isDailySingleCheckDoneToday,
  isDailySingleCheckGoal,
  resolveGoalTargetForDate,
} from '../utils/goalPeriod';
import { DEFAULT_PERIOD_SETTINGS } from '../utils/periodTracker';
import {
  findAutoLinkTargets,
  isNoSpendingEntryText,
  type AutoLinkCategory,
  type AutoLinkNotification,
} from '../utils/smartAutoLink';
import {
  DEFAULT_THEME_SCHEDULE_END,
  DEFAULT_THEME_SCHEDULE_START,
  isScheduledDarkTime,
  normalizeThemeScheduleTime,
  readStoredThemeSchedule,
  writeStoredThemeSchedule,
} from '../utils/themeSchedule';
import {
  formatCalendarDateKey,
  getLogicalTodayDate,
  getLogicalTodayKey,
  getNextDateKey,
  isInLateNightCarryover,
  normalizeCustomDayStart,
  setActiveLogicalDaySettings,
} from '../utils/logicalDate';
import { saveOnboardingLifestyleProfile } from '../utils/onboardingProfile';
import { appendRewardLogs, normalizeRewardHistory } from '../utils/rewardHistory';
import type {
  AccentTheme,
  AppFontSize,
  AppLanguage,
  AppState,
  BudgetSettings,
  BuJoEntry,
  BuJoStatus,
  CalendarEventItem,
  CatCoat,
  CatterySectionConfig,
  CatterySectionId,
  CompanionCat,
  ConnectedEmailAccount,
  CustomActivityItem,
  CustomDayStartSettings,
  DailyTrackerLog,
  DashboardWidgetConfig,
  DashboardWidgetId,
  FamilyPrivacySettings,
  FamilyRoom,
  FinanceTransaction,
  FolderDatabaseConfig,
  Goal,
  GoalsSectionConfig,
  GoalsSectionId,
  GoalTargetHistoryEntry,
  HealthConnectData,
  HealthDailyRecord,
  HealthDataOrigin,
  HealthSyncConflict,
  HealthSyncConflictMetric,
  LifeDimension,
  OnboardingLifestyleProfile,
  PeriodCycleEntry,
  PeriodTrackerSettings,
  PlannerDefaultView,
  PlannerSectionConfig,
  PlannerSectionId,
  RewardLogItem,
  SecretCatId,
  ShoppingCategory,
  ShoppingItem,
  TarotDraw,
  TimePeriodSchedule,
  TodoItem,
  TodoPriority,
} from '../types/journal';

const STORAGE_KEY = 'bloomnote_journal_state_v1';
export const FONT_SIZE_STORAGE_KEY = 'cattery_font_size_v1';
export const HAS_SELECTED_INITIAL_FONT_KEY = 'hasSelectedInitialFontSize';

export interface FocusRewardBreakdown {
  personalFish: number;
  sharedTreatsGain: number;
  totalFish: number;
  targetCatId?: string;
  targetCatName?: string;
  isSecretTarget: boolean;
}

export function computeFocusRewardBreakdown(
  cats: CompanionCat[],
  payload: {
    fishAmount: number;
    catId?: string;
    linkedGoalId?: string;
  }
): FocusRewardBreakdown {
  const fish = Math.max(0, Math.round(payload.fishAmount));
  if (fish <= 0) {
    return {
      personalFish: 0,
      sharedTreatsGain: 0,
      totalFish: 0,
      isSecretTarget: false,
    };
  }

  const preferredCat =
    (payload.catId ? cats.find((c) => c.id === payload.catId && c.unlocked) : undefined) ||
    (payload.linkedGoalId
      ? cats.find((c) => c.goalId === payload.linkedGoalId && c.unlocked)
      : undefined) ||
    cats.find((c) => c.unlocked && !c.isSecret && !c.inHallOfFame && !c.archivedRetired) ||
    cats.find((c) => c.unlocked && !c.inHallOfFame && !c.archivedRetired);

  if (!preferredCat) {
    return {
      personalFish: 0,
      sharedTreatsGain: fish,
      totalFish: fish,
      isSecretTarget: false,
    };
  }

  if (preferredCat.isSecret) {
    return {
      personalFish: 0,
      sharedTreatsGain: fish,
      totalFish: fish,
      targetCatId: preferredCat.id,
      targetCatName: preferredCat.name,
      isSecretTarget: true,
    };
  }

  const sharedTreatsGain = Math.max(1, Math.round(fish * 0.2));
  return {
    personalFish: fish,
    sharedTreatsGain,
    totalFish: fish + sharedTreatsGain,
    targetCatId: preferredCat.id,
    targetCatName: preferredCat.name,
    isSecretTarget: false,
  };
}

function isValidAppFontSize(value: unknown): value is AppFontSize {
  return (
    value === 'compact' ||
    value === 'small' ||
    value === 'normal' ||
    value === 'large' ||
    value === 'xlarge' ||
    value === 'xxlarge' ||
    value === 'elderly'
  );
}

function readStoredFontSize(): AppFontSize | null {
  try {
    const raw = localStorage.getItem(FONT_SIZE_STORAGE_KEY);
    return isValidAppFontSize(raw) ? raw : null;
  } catch {
    return null;
  }
}

function extractIsoDatePrefix(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const match = raw.trim().match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : null;
}

/**
 * Preserves historical fairness whenever a goal's target amount or frequency changes:
 * - Strictly past dates (`dateKey < todayKey`) that already logged progress keep their
 *   previous target & completion snapshot so 100%-completed past days never regress.
 * - `goal.targetHistory` records the old specification for past dates and the new specification
 *   starting from `todayKey` onward.
 * - Today (`todayKey`) is immediately refreshed to evaluate against the new target/frequency.
 */
function preserveGoalHistoryOnChange(
  prevGoal: Goal,
  nextGoal: Goal,
  dailyLogs: Record<string, DailyTrackerLog>,
  todayKey: string
): { goal: Goal; dailyLogs: Record<string, DailyTrackerLog> } {
  const prevSpec = getGoalTargetSpec(prevGoal);
  const nextSpec = getGoalTargetSpec(nextGoal);
  const prevFreq = prevGoal.frequency || 'daily';
  const nextFreq = nextGoal.frequency || 'daily';

  const didChange =
    prevSpec.targetAmount !== nextSpec.targetAmount ||
    prevSpec.periodKind !== nextSpec.periodKind ||
    prevSpec.trackingMode !== nextSpec.trackingMode ||
    prevFreq !== nextFreq;

  if (!didChange) {
    return { goal: nextGoal, dailyLogs };
  }

  const prevDailyTarget = Math.max(
    1,
    prevSpec.periodKind === 'day'
      ? prevSpec.targetAmount
      : Number(prevGoal.dailyTarget) || 1
  );
  const nextDailyTarget = Math.max(
    1,
    nextSpec.periodKind === 'day'
      ? nextSpec.targetAmount
      : Number(nextGoal.dailyTarget) || 1
  );

  // Build updated targetHistory (seeded with prevGoal's spec before todayKey)
  const existingHistory = Array.isArray(prevGoal.targetHistory)
    ? prevGoal.targetHistory.filter((e) => Boolean(e && e.effectiveFrom))
    : [];
  const nextHistory: GoalTargetHistoryEntry[] = [...existingHistory];

  if (nextHistory.length === 0) {
    const rawStart =
      extractIsoDatePrefix(prevGoal.createdAt) || extractIsoDatePrefix(prevGoal.createdAtIso);
    const seedEffectiveFrom = rawStart && rawStart < todayKey ? rawStart : '1970-01-01';
    nextHistory.push({
      effectiveFrom: seedEffectiveFrom,
      trackingMode: prevSpec.trackingMode,
      frequency: prevFreq,
      periodKind: prevSpec.periodKind,
      targetAmount: prevSpec.targetAmount,
      dailyTarget: prevDailyTarget,
    });
  }

  const todayEntry: GoalTargetHistoryEntry = {
    effectiveFrom: todayKey,
    trackingMode: nextSpec.trackingMode,
    frequency: nextFreq,
    periodKind: nextSpec.periodKind,
    targetAmount: nextSpec.targetAmount,
    dailyTarget: nextDailyTarget,
  };
  const todayIdx = nextHistory.findIndex((e) => e.effectiveFrom === todayKey);
  if (todayIdx >= 0) {
    nextHistory[todayIdx] = todayEntry;
  } else {
    nextHistory.push(todayEntry);
  }
  nextHistory.sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom));
  const boundedHistory = nextHistory.slice(-30);

  // Freeze strictly past dates (`dk < todayKey`) and refresh `todayKey`
  let logsChanged = false;
  const nextDailyLogs: Record<string, DailyTrackerLog> = { ...dailyLogs };
  const goalId = prevGoal.id;

  for (const [dk, log] of Object.entries(dailyLogs)) {
    if (!log) continue;
    const logged = Number(log.goalProgress?.[goalId] || 0);

    if (dk < todayKey) {
      if (logged <= 0) continue;
      const hasTargetSnap =
        log.goalTargetSnapshot && log.goalTargetSnapshot[goalId] !== undefined;
      const hasCompletedSnap =
        log.goalCompletedSnapshot && log.goalCompletedSnapshot[goalId] !== undefined;
      if (hasTargetSnap && hasCompletedSnap) continue;

      const resolvedPast = resolveGoalTargetForDate(prevGoal, dailyLogs, dk, todayKey);
      const frozenCompleted =
        resolvedPast.periodKind === 'day'
          ? logged >= resolvedPast.dailyTarget
          : logged > 0;

      nextDailyLogs[dk] = {
        ...log,
        goalTargetSnapshot: {
          ...(log.goalTargetSnapshot || {}),
          ...(hasTargetSnap ? {} : { [goalId]: resolvedPast.dailyTarget }),
        },
        goalCompletedSnapshot: {
          ...(log.goalCompletedSnapshot || {}),
          ...(hasCompletedSnap ? {} : { [goalId]: frozenCompleted }),
        },
      };
      logsChanged = true;
    } else if (dk === todayKey) {
      const hasAnySnap =
        (log.goalTargetSnapshot && log.goalTargetSnapshot[goalId] !== undefined) ||
        (log.goalCompletedSnapshot && log.goalCompletedSnapshot[goalId] !== undefined);
      if (hasAnySnap || logged > 0) {
        const nextTargetSnaps = { ...(log.goalTargetSnapshot || {}) };
        const nextCompletedSnaps = { ...(log.goalCompletedSnapshot || {}) };
        if (logged > 0) {
          nextTargetSnaps[goalId] = nextDailyTarget;
          nextCompletedSnaps[goalId] =
            nextSpec.periodKind === 'day' ? logged >= nextDailyTarget : true;
        } else {
          delete nextTargetSnaps[goalId];
          delete nextCompletedSnaps[goalId];
        }
        nextDailyLogs[dk] = {
          ...log,
          goalTargetSnapshot: nextTargetSnaps,
          goalCompletedSnapshot: nextCompletedSnaps,
        };
        logsChanged = true;
      }
    }
  }

  return {
    goal: {
      ...nextGoal,
      targetHistory: boundedHistory,
    },
    dailyLogs: logsChanged ? nextDailyLogs : dailyLogs,
  };
}

export const FOOD_PORTIONS = {
  snack: {
    id: 'snack' as const,
    labelTh: 'ขนมกรุบกรอบ (รองท้อง)',
    labelEn: 'Crunchy Snack',
    cost: 12,
    fullnessGain: 8,
    happinessGain: 6,
    xpGain: 12,
  },
  treat: {
    id: 'treat' as const,
    labelTh: 'ขนมแมวเลีย',
    labelEn: 'Creamy Treat',
    cost: 25,
    fullnessGain: 18,
    happinessGain: 12,
    xpGain: 25,
  },
  meal: {
    id: 'meal' as const,
    labelTh: 'อาหารชามโต',
    labelEn: 'Hearty Bowl',
    cost: 50,
    fullnessGain: 38,
    happinessGain: 16,
    xpGain: 55,
  },
  feast: {
    id: 'feast' as const,
    labelTh: 'มื้อแซลมอนพิเศษ',
    labelEn: 'Salmon Feast',
    cost: 100,
    fullnessGain: 75,
    happinessGain: 25,
    xpGain: 120,
  },
};

export type FeedPortionType = keyof typeof FOOD_PORTIONS;

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

function migrateState(rawInput: Partial<AppState> | null | undefined): AppState {
  const initial = createInitialAppState();
  if (!isPlainObject(rawInput)) {
    return initial;
  }

  try {
    const parsed = rawInput as Partial<AppState>;
    const migratedIsEn = parsed.language === 'en';
    const rawGoalsList = Array.isArray(parsed.goals) ? parsed.goals : initial.goals;
    let migratedGoals: Goal[] = rawGoalsList
      .filter((g: unknown): g is Record<string, any> => isPlainObject(g))
      .map((g: any, idx: number) => {
        const dimension: LifeDimension =
          typeof g.dimension === 'string' && g.dimension in DIMENSION_MAP
            ? (g.dimension as LifeDimension)
            : 'physical';
        const rawCoat =
          g.catCoat || DIMENSION_MAP[dimension]?.defaultCatCoat || 'calico';
        const coat: CatCoat =
          typeof rawCoat === 'string' && rawCoat in CAT_COATS ? (rawCoat as CatCoat) : 'calico';
        const dailyTarget = Number.isFinite(Number(g.dailyTarget))
          ? Math.max(1, Number(g.dailyTarget))
          : 1;
        const totalTarget = Number.isFinite(Number(g.totalTarget))
          ? Math.max(1, Number(g.totalTarget))
          : Math.max(1, dailyTarget * 30);
        const currentProgress = Number.isFinite(Number(g.currentProgress))
          ? Math.max(0, Number(g.currentProgress))
          : 0;
        const unit =
          typeof g.unit === 'string' && g.unit.trim()
            ? g.unit
            : migratedIsEn
            ? 'units'
            : 'หน่วย';
        const accentColor =
          typeof g.accentColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(g.accentColor.trim())
            ? g.accentColor.trim()
            : undefined;
        const icon =
          typeof g.icon === 'string' && g.icon.trim().length > 0 ? g.icon.trim() : undefined;
        return {
          ...g,
          id: typeof g.id === 'string' && g.id ? g.id : `goal-migrated-${idx}`,
          title:
            typeof g.title === 'string' && g.title
              ? g.title
              : migratedIsEn
              ? 'My Goal'
              : 'เป้าหมายของฉัน',
          dimension,
          dailyTarget,
          totalTarget,
          currentProgress,
          unit,
          catCoat: coat,
          accentColor,
          icon,
          rewardUnitLabel:
            typeof g.rewardUnitLabel === 'string' && g.rewardUnitLabel
              ? g.rewardUnitLabel
              : migratedIsEn
              ? `Complete ${dailyTarget.toLocaleString('en-US')} ${unit}/day to earn food for ${CAT_COATS[coat].nameEn}`
              : `ทำครบ ${dailyTarget.toLocaleString('th-TH')} ${unit}/วัน รับอาหารให้${CAT_COATS[coat].nameTh}`,
        };
      });

    let migratedCats: CompanionCat[];
    const validRawCats = Array.isArray(parsed.cats)
      ? parsed.cats.filter((c: unknown): c is Record<string, any> => isPlainObject(c))
      : [];
    if (validRawCats.length > 0) {
      const rawCats = validRawCats.map((c: any, idx: number) => {
        const linkedGoal = migratedGoals.find((g) => g.id === c.goalId);
        const isUnlocked =
          typeof c.unlocked === 'boolean'
            ? c.unlocked
            : linkedGoal
            ? linkedGoal.currentProgress > 0
            : true;
        const coat: CatCoat =
          typeof c.coat === 'string' && c.coat in CAT_COATS
            ? (c.coat as CatCoat)
            : linkedGoal?.catCoat || 'calico';
        const fallbackDim: LifeDimension =
          typeof c.dimension === 'string' && c.dimension in DIMENSION_MAP
            ? (c.dimension as LifeDimension)
            : linkedGoal?.dimension || CAT_COATS[coat].dimension;
        // Every non-secret breed has one canonical life dimension (never mix e.g. British Shorthair with Physical)
        const dimension: LifeDimension = c.isSecret ? fallbackDim : CAT_COATS[coat].dimension;
        return {
          ...c,
          id: typeof c.id === 'string' && c.id ? c.id : `cat-migrated-${idx}`,
          name:
            typeof c.name === 'string' && c.name.trim()
              ? c.name
              : CAT_COATS[coat].defaultNameTh,
          coat,
          toyType: resolveCatToyType({ ...(c as CompanionCat), coat, dimension }),
          dimension,
          xp: Number.isFinite(Number(c.xp)) ? Math.max(0, Number(c.xp)) : 0,
          fullness: Number.isFinite(Number(c.fullness))
            ? Math.max(0, Math.min(100, Number(c.fullness)))
            : 65,
          happiness: Number.isFinite(Number(c.happiness))
            ? Math.max(0, Math.min(100, Number(c.happiness)))
            : 80,
          mealsEaten: Number.isFinite(Number(c.mealsEaten))
            ? Math.max(0, Number(c.mealsEaten))
            : 0,
          unlocked: isUnlocked,
          overfedScore: Number.isFinite(Number(c.overfedScore)) ? Number(c.overfedScore) : 0,
          bodyScore: Number.isFinite(Number(c.bodyScore))
            ? Math.max(0, Math.min(100, Math.round(Number(c.bodyScore))))
            : getCatBodyScore(c as CompanionCat),
        };
      });

      const missingFoodUnits = rawCats.some((c: any) => typeof c.foodUnits !== 'number');
      if (missingFoodUnits) {
        const legacyPool =
          typeof parsed.foodUnits === 'number' && Number.isFinite(parsed.foodUnits)
            ? Math.max(0, parsed.foodUnits)
            : initial.foodUnits;
        const unlockedList = rawCats.filter((c: any) => c.unlocked);
        const targets = unlockedList.length > 0 ? unlockedList : rawCats;
        const perCat = targets.length > 0 ? Math.floor(legacyPool / targets.length) : 0;
        let remainder = targets.length > 0 ? legacyPool % targets.length : 0;
        const targetIds = new Set(targets.map((c: any) => c.id));
        migratedCats = rawCats.map((c: any) => {
          if (typeof c.foodUnits === 'number' && Number.isFinite(c.foodUnits)) return c;
          if (!targetIds.has(c.id)) return { ...c, foodUnits: 0 };
          const extra = remainder > 0 ? 1 : 0;
          if (remainder > 0) remainder -= 1;
          return { ...c, foodUnits: perCat + extra };
        });
      } else {
        migratedCats = rawCats;
      }
    } else {
      const legacyPool =
        typeof parsed.foodUnits === 'number' && Number.isFinite(parsed.foodUnits)
          ? Math.max(0, parsed.foodUnits)
          : initial.foodUnits;
      const unlockedCount =
        migratedGoals.filter((g) => g.currentProgress > 0).length || migratedGoals.length;
      const perCat = unlockedCount > 0 ? Math.floor(legacyPool / unlockedCount) : 0;
      migratedCats = migratedGoals.map((g, idx) => {
        const shouldUnlock = idx === 0 || g.currentProgress > 0;
        const resolvedCoat: CatCoat = resolveCatCoatForDimension(g.dimension, g.catCoat);
        return {
          id: `cat-${g.id}-${idx}`,
          name: shouldUnlock ? CAT_COATS[resolvedCoat].defaultNameTh : 'น้องแมวปริศนา',
          coat: resolvedCoat,
          toyType: resolveCatToyType({
            id: `cat-${g.id}-${idx}`,
            coat: resolvedCoat,
            dimension: CAT_COATS[resolvedCoat].dimension,
          }),
          dimension: CAT_COATS[resolvedCoat].dimension,
          goalId: g.id,
          goalTitle: g.title,
          unlocked: shouldUnlock,
          unlockedAt: shouldUnlock ? g.createdAt || getLogicalTodayKey(parsed.customDayStart) : undefined,
          preferredScene: idx === 0 ? 'room' : undefined,
          xp: Math.min(240, Math.round((g.currentProgress / Math.max(1, g.totalTarget)) * 250)),
          fullness: 65,
          happiness: 80,
          mealsEaten: idx === 0 ? 0 : 2,
          foodUnits: shouldUnlock ? Math.max(25, perCat) : 0,
          overfedScore: 0,
          bodyScore: DEFAULT_CAT_BODY_SCORE,
          createdAt: g.createdAt || getLogicalTodayKey(parsed.customDayStart),
        };
      });
    }

    // Ensure the very first starter cat is ALWAYS unlocked in Living Room & Catdex even at 0% progress
    const hasAnyUnlockedRegularCat = migratedCats.some((c) => !c.isSecret && c.unlocked);
    if (!hasAnyUnlockedRegularCat && migratedGoals.length > 0 && migratedCats.length > 0) {
      const firstRegularIdx = migratedCats.findIndex((c) => !c.isSecret);
      if (firstRegularIdx >= 0) {
        const firstCat = migratedCats[firstRegularIdx];
        const fallbackToday = getLogicalTodayKey(parsed.customDayStart);
        migratedCats = migratedCats.map((c, i) =>
          i === firstRegularIdx
            ? {
                ...c,
                unlocked: true,
                unlockedAt: c.unlockedAt || c.createdAt || fallbackToday,
                preferredScene: c.preferredScene || 'room',
                name:
                  !c.name || c.name === 'น้องแมวปริศนา'
                    ? CAT_COATS[firstCat.coat || 'ginger'].defaultNameTh
                    : c.name,
                foodUnits: Math.max(25, c.foodUnits || 0),
              }
            : c
        );
      }
    }

    // 1. Normalize any stale incompatible healthConnectMetric (e.g. 'steps' saved on a minutes-unit goal)
    // 2. Keep periodic daily/weekly/monthly targets coherent and auto-repair goals accidentally shrunk to miniHabitTarget
    migratedGoals = migratedGoals.map((g) => {
      let nextGoal: Goal = g;

      // Fix known Thai typo on gratitude goal title if present in stored user data
      if (nextGoal.title && /จดเรื่องดีๆ\s*ที\s*ขอบคุณ/.test(nextGoal.title)) {
        nextGoal = {
          ...nextGoal,
          title: nextGoal.title.replace(/จดเรื่องดีๆ\s*ที\s*ขอบคุณ/g, 'จดเรื่องดีๆ ที่ขอบคุณ'),
        };
      }

      // Strict Health Connect metric-to-unit repair
      if (nextGoal.healthConnectMetric || nextGoal.healthConnectAutoSync) {
        const currentMetric = nextGoal.healthConnectMetric;
        const isCurrentValid =
          Boolean(currentMetric) &&
          isHealthConnectMetricCompatibleWithUnit(currentMetric, nextGoal.unit);
        if (!isCurrentValid) {
          const repairedMetric = inferHealthConnectMetricForGoal({
            ...nextGoal,
            healthConnectMetric: undefined,
          });
          const validRepaired =
            repairedMetric && isHealthConnectMetricCompatibleWithUnit(repairedMetric, nextGoal.unit)
              ? repairedMetric
              : undefined;
          nextGoal = {
            ...nextGoal,
            healthConnectMetric: validRepaired,
            healthConnectAutoSync: validRepaired ? Boolean(nextGoal.healthConnectAutoSync) : false,
          };
        }
      }

      // Target consistency repair for periodic goals (prevents dailyTarget=3 / weekly=21 / monthly=90 mismatch on a 15-min/day goal
      // and repairs day-unit goals mistakenly multiplied 30x30 = 900 days)
      if (nextGoal.trackingMode !== 'cumulative') {
        const freq = nextGoal.frequency || 'daily';
        const isDayOrNightUnit = /^(วัน|days?|คืน|nights?)$/i.test((nextGoal.unit || '').trim());
        if (freq === 'daily') {
          let canonicalDaily = Math.max(
            1,
            Number(nextGoal.periodTarget ?? nextGoal.dailyTarget) || 1
          );
          if (isDayOrNightUnit) {
            const titleDayMatch = nextGoal.title.match(/(\d+)\s*(?:วัน|days?|คืน|nights?)/i);
            const titleTotalDays = titleDayMatch ? Number(titleDayMatch[1]) : null;
            const inflatedDaily = canonicalDaily > 1 ? canonicalDaily : null;
            const looksDoubleMultiplied =
              inflatedDaily !== null ||
              (titleTotalDays !== null &&
                titleTotalDays > 1 &&
                nextGoal.totalTarget === titleTotalDays * 30);

            if (looksDoubleMultiplied) {
              const restoredTotal =
                titleTotalDays && titleTotalDays >= 1 && titleTotalDays <= 365
                  ? titleTotalDays
                  : inflatedDaily && inflatedDaily <= 365
                  ? inflatedDaily
                  : Math.max(1, Math.round((Number(nextGoal.totalTarget) || 30) / 30));
              nextGoal = {
                ...nextGoal,
                dailyTarget: 1,
                periodTarget: 1,
                weeklyTarget: 7,
                monthlyTarget: Math.min(30, restoredTotal),
                totalTarget: restoredTotal,
              };
            } else if (
              nextGoal.dailyTarget !== 1 ||
              (nextGoal.periodTarget !== undefined && nextGoal.periodTarget !== 1)
            ) {
              nextGoal = {
                ...nextGoal,
                dailyTarget: 1,
                periodTarget: 1,
                weeklyTarget: 7,
                monthlyTarget: Math.min(30, Math.max(1, Number(nextGoal.totalTarget) || 30)),
              };
            }
          } else {
            const explicitDaily = parseExplicitDailyTargetFromTitle(nextGoal.title, nextGoal.unit);
            const miniTarget = Number(nextGoal.miniHabitTarget) || 0;
            if (
              explicitDaily !== null &&
              miniTarget > 0 &&
              canonicalDaily === miniTarget &&
              canonicalDaily < explicitDaily &&
              canonicalDaily <= explicitDaily * 0.4
            ) {
              const oldMonthly = canonicalDaily * 30;
              canonicalDaily = explicitDaily;
              const nextTotal =
                nextGoal.totalTarget === oldMonthly ||
                nextGoal.totalTarget < canonicalDaily * 30
                  ? canonicalDaily * 30
                  : nextGoal.totalTarget;
              nextGoal = {
                ...nextGoal,
                dailyTarget: canonicalDaily,
                periodTarget: canonicalDaily,
                weeklyTarget: canonicalDaily * 7,
                monthlyTarget: canonicalDaily * 30,
                totalTarget: nextTotal,
              };
            } else {
              const expectedWeekly = canonicalDaily * 7;
              const expectedMonthly = canonicalDaily * 30;
              if (
                nextGoal.dailyTarget !== canonicalDaily ||
                (nextGoal.periodTarget !== undefined && nextGoal.periodTarget !== canonicalDaily) ||
                (nextGoal.weeklyTarget !== undefined && nextGoal.weeklyTarget !== expectedWeekly) ||
                (nextGoal.monthlyTarget !== undefined && nextGoal.monthlyTarget !== expectedMonthly)
              ) {
                nextGoal = {
                  ...nextGoal,
                  dailyTarget: canonicalDaily,
                  periodTarget: canonicalDaily,
                  weeklyTarget: expectedWeekly,
                  monthlyTarget: expectedMonthly,
                };
              }
            }
          }
        } else if (freq === 'weekly_once' || freq === 'custom_weekly') {
          const canonicalWeekly = Math.max(
            1,
            Number(nextGoal.periodTarget ?? nextGoal.weeklyTarget ?? nextGoal.dailyTarget) || 1
          );
          if (
            nextGoal.periodTarget !== canonicalWeekly ||
            nextGoal.weeklyTarget !== canonicalWeekly ||
            nextGoal.monthlyTarget !== canonicalWeekly * 4
          ) {
            nextGoal = {
              ...nextGoal,
              periodTarget: canonicalWeekly,
              weeklyTarget: canonicalWeekly,
              monthlyTarget: canonicalWeekly * 4,
            };
          }
        } else if (freq === 'monthly') {
          const canonicalMonthly = Math.max(
            1,
            Number(nextGoal.periodTarget ?? nextGoal.monthlyTarget ?? nextGoal.dailyTarget) || 1
          );
          const expectedWeekly = Math.max(1, Math.ceil(canonicalMonthly / 4));
          if (
            nextGoal.periodTarget !== canonicalMonthly ||
            nextGoal.monthlyTarget !== canonicalMonthly ||
            nextGoal.weeklyTarget !== expectedWeekly
          ) {
            nextGoal = {
              ...nextGoal,
              periodTarget: canonicalMonthly,
              monthlyTarget: canonicalMonthly,
              weeklyTarget: expectedWeekly,
            };
          }
        }
      }

      return nextGoal;
    });

    // Strict 1-Goal-1-Cat & Stage-1 Kitten Integrity:
    // Preserve linked goals for all live active goals and runaway cats; never wipe a runaway cat's goalId.
    const snapshotBeforeSanitize = migratedCats;
    migratedCats = migratedCats.map((c) => {
      if (c.isSecret || c.inHallOfFame || c.archivedRetired) return c;
      const validGoal =
        resolveValidLinkedGoalForCat(c, migratedGoals, snapshotBeforeSanitize) ||
        (c.isRunaway && c.goalId
          ? migratedGoals.find((g) => g.id === c.goalId)
          : undefined);
      if (!validGoal) {
        return {
          ...c,
          goalId: '',
          goalTitle: '',
          hallOfFameFinalPct: undefined,
        };
      }
      return {
        ...c,
        goalTitle: validGoal.title,
        hallOfFameFinalPct: undefined,
      };
    });

    // Self-healing pass: if a runaway or previously active cat lost its goalId during an earlier migration
    // while its original live goal is still sitting orphaned in migratedGoals, safely relink it (1-Goal-1-Cat).
    const claimedGoalIds = new Set(
      migratedCats
        .filter((c) => !c.isSecret && c.goalId)
        .map((c) => c.goalId)
    );
    const liveOrphanGoals = migratedGoals.filter(
      (g) => !g.trackingEnded && !g.completedAt && !g.completionOutcome && !claimedGoalIds.has(g.id)
    );
    if (liveOrphanGoals.length > 0) {
      migratedCats = migratedCats.map((c) => {
        if (
          c.isSecret ||
          c.inHallOfFame ||
          c.archivedRetired ||
          !c.unlocked ||
          c.goalId
        ) {
          return c;
        }
        const candidates = liveOrphanGoals.filter((g) => !claimedGoalIds.has(g.id));
        if (candidates.length === 0) return c;
        const byTitle = c.goalTitle
          ? candidates.find((g) => g.title === c.goalTitle)
          : undefined;
        const byDimAndCoat =
          !byTitle && (c.isRunaway || (c.xp || 0) > 0 || Boolean(c.lastProgressAt))
            ? candidates.find((g) => g.dimension === c.dimension && g.catCoat === c.coat)
            : undefined;
        const sameDimCandidates = candidates.filter((g) => g.dimension === c.dimension);
        const byUniqueDim =
          !byTitle && !byDimAndCoat && c.isRunaway && sameDimCandidates.length === 1
            ? sameDimCandidates[0]
            : undefined;
        const recovered = byTitle || byDimAndCoat || byUniqueDim;
        if (!recovered) return c;
        claimedGoalIds.add(recovered.id);
        return {
          ...c,
          goalId: recovered.id,
          goalTitle: recovered.title,
        };
      });
    }

    const normalizedCustomDayStart = normalizeCustomDayStart(
      isPlainObject(parsed.customDayStart)
        ? (parsed.customDayStart as Partial<CustomDayStartSettings>)
        : undefined
    );
    setActiveLogicalDaySettings(normalizedCustomDayStart);
    const todayKey = getLogicalTodayKey(normalizedCustomDayStart);
    const isHydratingDemo = isDemoModeStored() || isDemoStateSnapshot(parsed as Partial<AppState>);
    const rawDailyLogsInput = isPlainObject(parsed.dailyLogs) ? parsed.dailyLogs : {};
    const rawDailyLogs: Record<string, DailyTrackerLog> = {};
    for (const [dateKey, rawLog] of Object.entries(rawDailyLogsInput)) {
      if (!isPlainObject(rawLog)) continue;
      const log = { ...(rawLog as Record<string, any>) };
      if (!isHydratingDemo) {
        const isDemoOverall =
          log.healthDataSource === 'demo' || isDemoHealthSourceLabel(log.healthConnectSource);
        if (log.stepsDataSource === 'demo' || (isDemoOverall && log.stepsDataSource !== 'manual')) {
          delete log.googleFitSteps;
          delete log.googleFitSyncedSteps;
          delete log.healthConnectSyncedSteps;
          delete log.stepsDataSource;
        }
        if (
          log.sleepDataSource === 'demo' ||
          isDemoHealthSourceLabel(log.sleepSource) ||
          (isDemoOverall && log.sleepDataSource !== 'manual')
        ) {
          delete log.sleepMinutes;
          delete log.sleepHours;
          delete log.sleepQuality;
          delete log.sleepSource;
          delete log.sleepDataSource;
          delete log.healthConnectSyncedSleepMinutes;
          delete log.healthConnectSyncedSleepHours;
        }
        if (
          log.workoutDataSource === 'demo' ||
          (isDemoOverall && log.workoutDataSource !== 'manual')
        ) {
          delete log.workoutMinutes;
          delete log.workoutSessions;
          delete log.workoutTypes;
          delete log.workoutDataSource;
          delete log.healthConnectSyncedWorkoutMinutes;
        }
        if (isDemoOverall) {
          delete log.googleFitBloodPressure;
          delete log.googleFitHeartRateBpm;
          delete log.googleFitCalories;
          delete log.healthConnectSource;
          delete log.healthConnectUpdatedAt;
          if (
            log.stepsDataSource === 'manual' ||
            log.sleepDataSource === 'manual' ||
            log.workoutDataSource === 'manual'
          ) {
            log.healthDataSource = 'manual';
          } else {
            delete log.healthDataSource;
          }
        }
      }
      rawDailyLogs[dateKey] = {
        ...log,
        date: typeof log.date === 'string' && log.date ? log.date : dateKey,
        goalProgress: isPlainObject(log.goalProgress)
          ? { ...(log.goalProgress as Record<string, number>) }
          : {},
        moodTags: Array.isArray(log.moodTags)
          ? log.moodTags.filter((t: unknown): t is string => typeof t === 'string')
          : [],
        focusDimensions: Array.isArray(log.focusDimensions)
          ? (log.focusDimensions.filter(
              (d: unknown): d is LifeDimension => typeof d === 'string' && d in DIMENSION_MAP
            ) as LifeDimension[])
          : [],
      };
    }

    // Auto-sanitize corrupted goal progress caused by historical cross-unit Health Connect syncs
    // (e.g., 8,650 steps leaking into a minutes-unit goal like "ยืดเส้นยืดสายหรือเดินเบาๆ วันละ 15 นาที")
    const rawHealthRecordsForSanitize: Record<string, HealthDailyRecord> =
      isPlainObject(parsed.healthData) &&
      isPlainObject((parsed.healthData as Partial<HealthConnectData>).recordsByDate)
        ? ((parsed.healthData as Partial<HealthConnectData>).recordsByDate as Record<
            string,
            HealthDailyRecord
          >)
        : {};

    migratedGoals = migratedGoals.map((g) => {
      const isMinUnit = isMinuteGoalUnit(g.unit);
      const isHrUnit = isHourGoalUnit(g.unit);
      if (!isMinUnit && !isHrUnit) return g;

      const canonicalDaily = Math.max(1, Number(g.periodTarget ?? g.dailyTarget) || 1);
      let removedTotal = 0;
      let hadCorruptedLog = false;
      let sanitizedLogsSum = 0;

      for (const [dKey, dLog] of Object.entries(rawDailyLogs)) {
        const rawVal = Number(dLog.goalProgress?.[g.id] || 0);
        if (!Number.isFinite(rawVal) || rawVal <= 0) {
          if (dLog.goalProgress && g.id in dLog.goalProgress && !Number.isFinite(rawVal)) {
            delete dLog.goalProgress[g.id];
          }
          continue;
        }

        const hcRec = rawHealthRecordsForSanitize[dKey];
        const daySteps = Math.max(
          Number(hcRec?.steps) || 0,
          Number(dLog.googleFitSteps) || 0,
          Number(dLog.healthConnectSyncedSteps) || 0
        );

        if (isMinUnit) {
          const matchesDaySteps = daySteps > 300 && rawVal >= daySteps * 0.9;
          const exceedsPhysicalDayMins = rawVal > 720; // > 12 hrs/day is impossible for a minute habit
          const matchesStepSpike = rawVal >= 1000 && rawVal >= canonicalDaily * 15;

          if (matchesDaySteps || exceedsPhysicalDayMins || matchesStepSpike) {
            hadCorruptedLog = true;
            const dayWorkout = Math.max(
              Number(hcRec?.workoutMinutes) || 0,
              Number(dLog.workoutMinutes) || 0,
              Number(dLog.healthConnectSyncedWorkoutMinutes) || 0
            );
            let replacement = 0;
            if (matchesDaySteps && rawVal >= daySteps) {
              const residual = Number((rawVal - daySteps).toFixed(1));
              if (residual > 0 && residual <= 240) {
                replacement = residual;
              } else if (g.healthConnectAutoSync && dayWorkout > 0 && dayWorkout <= 360) {
                replacement = dayWorkout;
              }
            } else if (g.healthConnectAutoSync && dayWorkout > 0 && dayWorkout <= 360) {
              replacement = dayWorkout;
            }
            removedTotal += Math.max(0, rawVal - replacement);
            if (replacement > 0) {
              dLog.goalProgress[g.id] = replacement;
              sanitizedLogsSum += replacement;
            } else {
              delete dLog.goalProgress[g.id];
            }
            continue;
          }
          sanitizedLogsSum += rawVal;
        } else if (isHrUnit) {
          // A single day has at most 24 hours; anything > 24 is corrupted (e.g. leaked steps or minutes)
          if (rawVal > 24) {
            hadCorruptedLog = true;
            const daySleepMins = resolveSleepMinutes(hcRec) ?? resolveSleepMinutes(dLog);
            const replacement =
              g.healthConnectAutoSync &&
              g.healthConnectMetric === 'sleep' &&
              daySleepMins !== null &&
              daySleepMins > 0 &&
              daySleepMins <= 1440
                ? Number((daySleepMins / 60).toFixed(2))
                : 0;
            removedTotal += Math.max(0, rawVal - replacement);
            if (replacement > 0) {
              dLog.goalProgress[g.id] = replacement;
              sanitizedLogsSum += replacement;
            } else {
              delete dLog.goalProgress[g.id];
            }
            continue;
          }
          sanitizedLogsSum += rawVal;
        }
      }

      const cleanSum = Math.max(0, Number(sanitizedLogsSum.toFixed(1)));
      let nextProgress = hadCorruptedLog
        ? Math.max(0, Number((g.currentProgress - removedTotal).toFixed(1)))
        : g.currentProgress;

      if (isMinUnit) {
        const absurdCeiling = Math.max(g.totalTarget * 2.5, 1440);
        if (
          (nextProgress > absurdCeiling && nextProgress > cleanSum + 500) ||
          (hadCorruptedLog && nextProgress > cleanSum + 300)
        ) {
          nextProgress = cleanSum;
        }
      } else if (isHrUnit) {
        const absurdHrCeiling = Math.max(g.totalTarget * 3, 720);
        if (
          (nextProgress > absurdHrCeiling && nextProgress > cleanSum + 48) ||
          (hadCorruptedLog && nextProgress > cleanSum + 24)
        ) {
          nextProgress = cleanSum;
        }
      }

      if (nextProgress !== g.currentProgress) {
        return {
          ...g,
          currentProgress: nextProgress,
        };
      }
      return g;
    });

    const isTodayRestDay = Boolean(rawDailyLogs[todayKey]?.restDay);
  const countRestDaysBetween = (startKey: string, endKey: string): number => {
    let count = 0;
    for (const [dKey, log] of Object.entries(rawDailyLogs)) {
      if (log?.restDay && dKey > startKey && dKey <= endKey) {
        count += 1;
      }
    }
    return count;
  };

  const hasPhoenixBuff = migratedCats.some((c) => c.secretId === 'secret_phoenix' && c.unlocked);
  const hasCozyHomemakerBuff = migratedCats.some(
    (c) => c.secretId === 'secret_cozy_homemaker' && c.unlocked
  );
  const normalizedCats: CompanionCat[] = migratedCats.map((c) => {
    // Secret Cats never get hungry, thin, or run away — always cheerful!
    // Sync xp with bondingXp so newly unlocked & existing secret cats grow from Kitten -> Junior -> Adult uniformly.
    if (c.isSecret) {
      const safeBondXp = Number.isFinite(Number(c.bondingXp))
        ? Math.max(0, Number(c.bondingXp))
        : 0;
      return {
        ...c,
        unlocked: true,
        xp: safeBondXp,
        fullness: 100,
        happiness: 100,
        bodyScore: DEFAULT_CAT_BODY_SCORE,
        isRunaway: false,
        bondingXp: safeBondXp,
        bondingLevel: getBondingInfo(safeBondXp).level,
      };
    }
    if (!c.unlocked || c.inHallOfFame || c.archivedRetired) return c;
    // Rest Day Freeze: pause all hunger decay and runaway checks while user is resting today
    if (isTodayRestDay) {
      return {
        ...c,
        lastFullnessDecayDate: todayKey,
      };
    }
    const careDates = [c.lastFedAt, c.lastProgressAt, c.returnedAt, c.unlockedAt, c.createdAt].filter(
      (d): d is string => Boolean(d && /^\d{4}-\d{2}-\d{2}$/.test(d))
    );
    const latestCare = careDates.sort().at(-1) || todayKey;
    const rawDaysSinceCare = getDaysBetweenDateKeys(latestCare, todayKey);
    const restDaysSinceCare = countRestDaysBetween(latestCare, todayKey);
    const daysSinceCare = Math.max(0, rawDaysSinceCare - restDaysSinceCare);

    const lastDecayAnchor = c.lastFullnessDecayDate || latestCare;
    const rawDaysToDecay =
      daysSinceCare > 1 ? getDaysBetweenDateKeys(lastDecayAnchor, todayKey) : 0;
    const restDaysSinceDecay = countRestDaysBetween(lastDecayAnchor, todayKey);
    const daysToDecay = Math.max(0, rawDaysToDecay - restDaysSinceDecay);

    const linkedGoal = migratedGoals.find((g) => g.id === c.goalId);
    const goalFreq = linkedGoal?.frequency || 'daily';
    const goalHorizon = linkedGoal?.horizon || 'month';

    // Period-balanced hunger decay & runaway grace period so weekly/monthly/yearly cats don't starve unfairly
    let baseDecayPerDay = 10;
    let runawayGraceDays = 7;
    let criticalHungerDays = 5;
    if (goalFreq === 'monthly' || goalHorizon === 'year' || goalHorizon === 'life') {
      baseDecayPerDay = 2;
      runawayGraceDays = 21;
      criticalHungerDays = 16;
    } else if (goalFreq === 'weekly_once') {
      baseDecayPerDay = 4;
      runawayGraceDays = 14;
      criticalHungerDays = 11;
    } else if (goalFreq === 'custom_weekly') {
      const dpw = Math.max(1, Math.min(6, linkedGoal?.daysPerWeek || 3));
      baseDecayPerDay = dpw <= 2 ? 5 : 6;
      runawayGraceDays = 10;
      criticalHungerDays = 8;
    }

    let nextFullness = c.fullness;
    let nextBodyScore = getCatBodyScore(c);
    if (!c.isRunaway && daysToDecay > 0) {
      let decayPerDay = hasPhoenixBuff
        ? Math.max(1, Math.round(baseDecayPerDay * 0.75))
        : baseDecayPerDay; // Phoenix Cat reduces hunger decay by 25%
      if (hasCozyHomemakerBuff) {
        decayPerDay = Math.max(1, Math.round(decayPerDay * 0.8)); // Cozy Homemaker reduces hunger decay by 20%
      }
      nextFullness = Math.max(0, c.fullness - daysToDecay * decayPerDay);
      const bodyDecayPerDay =
        nextFullness < 45
          ? Math.max(5, Math.round(decayPerDay * 0.95))
          : Math.max(2, Math.round(decayPerDay * 0.5));
      nextBodyScore = Math.max(10, nextBodyScore - daysToDecay * bodyDecayPerDay);
    }

    const shouldRunAway =
      Boolean(c.isRunaway) ||
      daysSinceCare >= runawayGraceDays ||
      (daysSinceCare >= criticalHungerDays && nextFullness <= 5);

    if (shouldRunAway) {
      return {
        ...c,
        fullness: 0,
        bodyScore: Math.min(nextBodyScore, 18),
        isRunaway: true,
        runawayAt: c.runawayAt || todayKey,
        lastFullnessDecayDate: todayKey,
      };
    }

    return {
      ...c,
      fullness: nextFullness,
      bodyScore: nextBodyScore,
      lastFullnessDecayDate: daysToDecay > 0 ? todayKey : c.lastFullnessDecayDate,
    };
  });

  const totalFoodUnits = normalizedCats.reduce((sum, c) => sum + (c.foodUnits || 0), 0);

  const validAccent: AccentTheme = ACCENT_THEMES.some((t) => t.id === parsed.accentTheme)
    ? (parsed.accentTheme as AccentTheme)
    : 'forest';

  const mergedWidgets: DashboardWidgetConfig[] = normalizeDashboardWidgets(
    Array.isArray(parsed.dashboardConfig) ? parsed.dashboardConfig : undefined
  );

  const normalizeFolderAlias = (name?: string): string | undefined => {
    if (!name) return name;
    const trimmed = name.trim();
    if (!trimmed) return undefined;
    if (trimmed === 'สุขภาพและความดัน') return 'สุขภาพ';
    if (trimmed === 'คอลเลกชัน & รีวิว' || trimmed === 'Collection & Reviews') {
      return 'คลังของสะสม';
    }
    return trimmed;
  };

  const rawFolders =
    Array.isArray(parsed.customFolders) && parsed.customFolders.length > 0
      ? parsed.customFolders
      : DEFAULT_NOTION_FOLDERS;
  const normalizedFolders = Array.from(
    new Set(
      rawFolders
        .map((f) => normalizeFolderAlias(typeof f === 'string' ? f : undefined))
        .filter((f): f is string => Boolean(f))
    )
  );
  if (!normalizedFolders.includes('คลังของสะสม')) {
    const insertIdx = normalizedFolders.indexOf('หน้าหลัก') >= 0 ? 1 : 0;
    normalizedFolders.splice(insertIdx, 0, 'คลังของสะสม');
  }

  const rawFolderDatabases = isPlainObject(parsed.folderDatabases)
    ? (parsed.folderDatabases as Record<string, FolderDatabaseConfig>)
    : {};
  const normalizedFolderDatabases: Record<string, FolderDatabaseConfig> = {};
  Object.entries(rawFolderDatabases).forEach(([rawKey, cfg]) => {
    if (!isPlainObject(cfg)) return;
    const targetKey = normalizeFolderAlias(rawKey) || rawKey;
    const rawParent =
      typeof cfg.parentFolderId === 'string' && cfg.parentFolderId.trim()
        ? normalizeFolderAlias(cfg.parentFolderId) || cfg.parentFolderId.trim()
        : null;
    const safeParent = rawParent && rawParent !== targetKey ? rawParent : null;
    const normalizedCfg: FolderDatabaseConfig = {
      ...cfg,
      parentFolderId: safeParent,
    };
    const existingCfg = normalizedFolderDatabases[targetKey];
    if (!existingCfg) {
      normalizedFolderDatabases[targetKey] = normalizedCfg;
    } else {
      const mergedFields = [...(existingCfg.fields || [])];
      const existingIds = new Set(mergedFields.map((f) => f.id));
      for (const f of normalizedCfg.fields || []) {
        if (!existingIds.has(f.id)) {
          mergedFields.push(f);
          existingIds.add(f.id);
        }
      }
      normalizedFolderDatabases[targetKey] = {
        ...existingCfg,
        parentFolderId: existingCfg.parentFolderId ?? safeParent,
        fields: mergedFields,
      };
    }
  });

  const normalizedTransactions: FinanceTransaction[] = Array.isArray(parsed.transactions)
    ? parsed.transactions.filter((tx: unknown): tx is FinanceTransaction => isPlainObject(tx))
    : [];

  const claimedTxIds = new Set<string>();
  const rawEntries: BuJoEntry[] = (
    Array.isArray(parsed.bujoEntries) ? parsed.bujoEntries : initial.bujoEntries
  )
    .filter((entry: unknown): entry is BuJoEntry => isPlainObject(entry))
    .map((entry: BuJoEntry, idx: number) => {
      const folder = normalizeFolderAlias(entry.folder);
      const folderCfg = folder ? normalizedFolderDatabases[folder] : undefined;
      // Migrate entries inside To-Do template folders from generic 'note' -> 'task' so they sync with To-Do List
      const normalizedType =
        entry.type === 'note' && folderCfg?.templateId === 'todo' ? 'task' : entry.type;
      let linkedTransactionId = entry.linkedTransactionId;
      if (linkedTransactionId) {
        claimedTxIds.add(linkedTransactionId);
      } else if (entry.expenseAmount && entry.expenseAmount > 0) {
        const entryTitle = (entry.content || '').trim().split('\n')[0]?.trim() || '';
        const matched = normalizedTransactions.find(
          (tx) =>
            !claimedTxIds.has(tx.id) &&
            tx.type === 'expense' &&
            tx.date === (entry.date || todayKey) &&
            tx.amount === entry.expenseAmount &&
            (tx.note === (entry.content || '').trim() ||
              (entryTitle && tx.note === entryTitle))
        );
        if (matched) {
          linkedTransactionId = matched.id;
          claimedTxIds.add(matched.id);
        }
      }
      return {
        ...entry,
        type: normalizedType,
        id: typeof entry.id === 'string' && entry.id ? entry.id : `bujo-migrated-${idx}`,
        date: typeof entry.date === 'string' && entry.date ? entry.date : todayKey,
        content: typeof entry.content === 'string' ? entry.content : '',
        tags: Array.isArray(entry.tags)
          ? entry.tags.filter((t): t is string => typeof t === 'string')
          : [],
        folder,
        topic: normalizeFolderAlias(entry.topic) || entry.topic,
        ...(linkedTransactionId ? { linkedTransactionId } : {}),
      };
    });

  // Migrate Shopping List: backfill linkedTransactionId + merge legacy localFamilyRoom.sharedHouseList (kind === 'shopping')
  const baseShoppingList: ShoppingItem[] = (
    Array.isArray(parsed.shoppingList)
      ? parsed.shoppingList.filter((item: unknown): item is ShoppingItem => isPlainObject(item))
      : initial.shoppingList
  ).map((item) => {
    let linkedTransactionId = item.linkedTransactionId;
    if (linkedTransactionId) {
      claimedTxIds.add(linkedTransactionId);
    } else if (item.expenseSynced && item.estimatedPrice && item.estimatedPrice > 0) {
      const expectedNote = item.quantity ? `${item.name} (${item.quantity})` : item.name;
      const matched = normalizedTransactions.find(
        (tx) =>
          !claimedTxIds.has(tx.id) &&
          tx.type === 'expense' &&
          tx.amount === item.estimatedPrice &&
          (tx.note === expectedNote || tx.note === item.name)
      );
      if (matched) {
        linkedTransactionId = matched.id;
        claimedTxIds.add(matched.id);
      }
    }
    return {
      ...item,
      scope: item.scope === 'family' ? 'family' : 'personal',
      ...(linkedTransactionId ? { linkedTransactionId } : {}),
    };
  });

  const legacyFamilyHouseList = isPlainObject(parsed.localFamilyRoom) &&
    Array.isArray((parsed.localFamilyRoom as any).sharedHouseList)
    ? ((parsed.localFamilyRoom as any).sharedHouseList as Array<{
        id?: string;
        title?: string;
        kind?: string;
        checked?: boolean;
        createdAt?: string;
      }>)
    : [];

  const migratedShoppingList: ShoppingItem[] = [...baseShoppingList];
  for (const fItem of legacyFamilyHouseList) {
    if (!fItem || fItem.kind !== 'shopping' || !fItem.title?.trim()) continue;
    const cleanTitle = fItem.title.trim();
    const alreadyExists = migratedShoppingList.some(
      (s) =>
        (fItem.id && s.familyHouseItemId === fItem.id) ||
        (s.scope === 'family' && s.name.trim().toLowerCase() === cleanTitle.toLowerCase())
    );
    if (!alreadyExists) {
      migratedShoppingList.push({
        id: `shop-fam-${fItem.id || Math.random().toString(36).slice(2, 8)}`,
        name: cleanTitle,
        category: 'home',
        scope: 'family',
        checked: Boolean(fItem.checked),
        expenseSynced: false,
        familyHouseItemId: fItem.id,
        createdAt:
          typeof fItem.createdAt === 'string' && fItem.createdAt.length >= 10
            ? fItem.createdAt.slice(0, 10)
            : todayKey,
      });
    }
  }

  // Automatic rollover: if user took no action on unfinished tasks from past days, carry them over to today automatically
  // Never force makeup work for tasks scheduled on a Rest Day
  const shouldAutoRollover = parsed.autoRolloverDate !== todayKey;
  const normalizedBujoEntries: BuJoEntry[] = shouldAutoRollover
    ? rawEntries.map((entry) => {
        if (
          (entry.type === 'task' || entry.type === 'priority') &&
          entry.status === 'open' &&
          entry.date < todayKey &&
          !rawDailyLogs[entry.date]?.restDay
        ) {
          return {
            ...entry,
            migratedFromDate: entry.migratedFromDate || entry.date,
            date: todayKey,
            ...(entry.reminderEnabled && (!entry.reminderDate || entry.reminderDate < todayKey)
              ? { reminderDate: todayKey }
              : {}),
          };
        }
        return entry;
      })
    : rawEntries;

  const rawPrivacy = isPlainObject(parsed.privacy) ? parsed.privacy : {};
  const rawPwaRem = isPlainObject(parsed.pwaReminderSettings)
    ? (parsed.pwaReminderSettings as Partial<NonNullable<AppState['pwaReminderSettings']>>)
    : {};

  const storedSchedule = readStoredThemeSchedule();
  const hydratedThemeScheduleStart = normalizeThemeScheduleTime(
    parsed.themeScheduleStart,
    storedSchedule.themeScheduleStart || DEFAULT_THEME_SCHEDULE_START
  );
  const hydratedThemeScheduleEnd = normalizeThemeScheduleTime(
    parsed.themeScheduleEnd,
    storedSchedule.themeScheduleEnd || DEFAULT_THEME_SCHEDULE_END
  );

  return {
    ...initial,
    ...parsed,
    userName:
      typeof parsed.userName === 'string' && parsed.userName.trim()
        ? parsed.userName
        : initial.userName,
    theme:
      parsed.theme === 'dark' ||
      parsed.theme === 'system' ||
      parsed.theme === 'scheduled'
        ? parsed.theme
        : 'light',
    themeScheduleStart: hydratedThemeScheduleStart,
    themeScheduleEnd: hydratedThemeScheduleEnd,
    points:
      typeof parsed.points === 'number' && Number.isFinite(parsed.points)
        ? Math.max(0, parsed.points)
        : initial.points,
    hasCompletedFirstGoal:
      typeof parsed.hasCompletedFirstGoal === 'boolean'
        ? parsed.hasCompletedFirstGoal
        : migratedGoals.length > 0,
    hasSeenTutorial: typeof parsed.hasSeenTutorial === 'boolean' ? parsed.hasSeenTutorial : false,
    hasCompletedWelcomeOnboarding:
      typeof parsed.hasCompletedWelcomeOnboarding === 'boolean'
        ? parsed.hasCompletedWelcomeOnboarding
        : migratedGoals.length > 0,
    googleFitEnabled: Boolean(parsed.googleFitEnabled),
    lastGoogleFitSyncAt:
      typeof parsed.lastGoogleFitSyncAt === 'string' ? parsed.lastGoogleFitSyncAt : undefined,
    healthData: (() => {
      const rawHd = isPlainObject(parsed.healthData)
        ? (parsed.healthData as Partial<HealthConnectData>)
        : null;
      const rawRecords =
        rawHd && isPlainObject(rawHd.recordsByDate)
          ? (rawHd.recordsByDate as Record<string, HealthDailyRecord>)
          : {};
      const hdPrimaryIsDemo = isDemoHealthSourceLabel(rawHd?.primarySource);
      const sortedKeys = Object.keys(rawRecords)
        .filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k) && isPlainObject(rawRecords[k]))
        .sort((a, b) => (a < b ? 1 : -1))
        .slice(0, 180);
      const boundedRecords: Record<string, HealthDailyRecord> = {};
      sortedKeys.forEach((k) => {
        const rec = rawRecords[k];
        if (!isHydratingDemo) {
          const recIsDemo =
            rec.sourceOrigin === 'demo' ||
            isDemoHealthSourceLabel(rec.source) ||
            hdPrimaryIsDemo;
          if (recIsDemo) {
            const cleaned: HealthDailyRecord = {
              date: rec.date || k,
              source: 'Manual',
              sourceOrigin: 'manual',
              updatedAt: rec.updatedAt || new Date().toISOString(),
            };
            let hasRealMetric = false;
            if (rec.stepsSourceOrigin === 'manual' && typeof rec.steps === 'number') {
              cleaned.steps = rec.steps;
              cleaned.stepsSourceOrigin = 'manual';
              hasRealMetric = true;
            }
            if (
              rec.sleepSourceOrigin === 'manual' &&
              (typeof rec.sleepMinutes === 'number' || typeof rec.sleepHours === 'number')
            ) {
              cleaned.sleepMinutes = rec.sleepMinutes;
              cleaned.sleepHours = rec.sleepHours;
              cleaned.sleepQuality = rec.sleepQuality;
              cleaned.sleepSourceOrigin = 'manual';
              hasRealMetric = true;
            }
            if (rec.workoutSourceOrigin === 'manual' && typeof rec.workoutMinutes === 'number') {
              cleaned.workoutMinutes = rec.workoutMinutes;
              cleaned.workoutSourceOrigin = 'manual';
              hasRealMetric = true;
            }
            if (hasRealMetric) {
              boundedRecords[k] = cleaned;
            }
            return;
          }
        }
        boundedRecords[k] = rec;
      });
      const keptCount = Object.keys(boundedRecords).length;
      const safePrimarySource =
        !isHydratingDemo && hdPrimaryIsDemo
          ? 'Health Connect'
          : typeof rawHd?.primarySource === 'string' && rawHd.primarySource.trim()
          ? rawHd.primarySource
          : 'Health Connect';
      return {
        enabled:
          !isHydratingDemo && hdPrimaryIsDemo && keptCount === 0
            ? false
            : typeof rawHd?.enabled === 'boolean'
            ? rawHd.enabled
            : keptCount > 0,
        autoSyncGoals: typeof rawHd?.autoSyncGoals === 'boolean' ? rawHd.autoSyncGoals : true,
        primarySource: safePrimarySource,
        lastSyncedAt:
          !isHydratingDemo && hdPrimaryIsDemo && keptCount === 0
            ? undefined
            : typeof rawHd?.lastSyncedAt === 'string'
            ? rawHd.lastSyncedAt
            : undefined,
        lastImportedFileName:
          typeof rawHd?.lastImportedFileName === 'string'
            ? rawHd.lastImportedFileName
            : undefined,
        nativeAutoSyncEnabled:
          typeof rawHd?.nativeAutoSyncEnabled === 'boolean'
            ? rawHd.nativeAutoSyncEnabled
            : undefined,
        nativeConnectedAt:
          typeof rawHd?.nativeConnectedAt === 'string' ? rawHd.nativeConnectedAt : undefined,
        lastSyncMode:
          rawHd?.lastSyncMode === 'native_android' ||
          rawHd?.lastSyncMode === 'file_import' ||
          rawHd?.lastSyncMode === 'google_fit'
            ? rawHd.lastSyncMode
            : undefined,
        recordsByDate: boundedRecords,
      };
    })(),
    trackSleepEnabled: typeof parsed.trackSleepEnabled === 'boolean' ? parsed.trackSleepEnabled : true,
    trackStepsEnabled: typeof parsed.trackStepsEnabled === 'boolean' ? parsed.trackStepsEnabled : true,
    notificationsEnabled:
      typeof parsed.notificationsEnabled === 'boolean' ? parsed.notificationsEnabled : true,
    pwaReminderSettings: {
      catFeedingEnabled:
        typeof rawPwaRem.catFeedingEnabled === 'boolean' ? rawPwaRem.catFeedingEnabled : true,
      catFeedingTime:
        typeof rawPwaRem.catFeedingTime === 'string' && /^\d{2}:\d{2}$/.test(rawPwaRem.catFeedingTime)
          ? rawPwaRem.catFeedingTime
          : '12:00',
      dailyTarotEnabled:
        typeof rawPwaRem.dailyTarotEnabled === 'boolean' ? rawPwaRem.dailyTarotEnabled : true,
      dailyTarotTime:
        typeof rawPwaRem.dailyTarotTime === 'string' && /^\d{2}:\d{2}$/.test(rawPwaRem.dailyTarotTime)
          ? rawPwaRem.dailyTarotTime
          : '08:30',
      eveningSummaryEnabled:
        typeof rawPwaRem.eveningSummaryEnabled === 'boolean'
          ? rawPwaRem.eveningSummaryEnabled
          : true,
      eveningSummaryTime:
        typeof rawPwaRem.eveningSummaryTime === 'string' &&
        /^\d{2}:\d{2}$/.test(rawPwaRem.eveningSummaryTime)
          ? rawPwaRem.eveningSummaryTime
          : '20:30',
    },
    goals: migratedGoals,
    cats: normalizedCats,
    dailyLogs: rawDailyLogs,
    bujoEntries: normalizedBujoEntries,
    transactions: normalizedTransactions,
    emailAccounts: Array.isArray(parsed.emailAccounts)
      ? parsed.emailAccounts.filter((acc: unknown): acc is ConnectedEmailAccount =>
          isPlainObject(acc)
        )
      : [],
    ...(() => {
      const hasStateHidden = Array.isArray(parsed.hiddenGoogleEventIds);
      const fromState = hasStateHidden
        ? (parsed.hiddenGoogleEventIds as unknown[])
            .filter((id): id is string => typeof id === 'string')
            .map((id) => id.trim())
            .filter(Boolean)
        : [];
      const mergedHiddenIds = Array.from(
        new Set(hasStateHidden ? fromState : readHiddenGoogleEventIds())
      );
      const rawEvents = Array.isArray(parsed.calendarEvents)
        ? parsed.calendarEvents.filter((ev: unknown): ev is CalendarEventItem => isPlainObject(ev))
        : [];
      return {
        hiddenGoogleEventIds: mergedHiddenIds,
        shownMilestones: (() => {
          const hasStateMilestones = isPlainObject(parsed.shownMilestones);
          const cleanStateMilestones: Record<string, string> = {};
          if (hasStateMilestones) {
            for (const [k, v] of Object.entries(parsed.shownMilestones as Record<string, unknown>)) {
              if (typeof v === 'string' && k.trim() && v.trim()) {
                cleanStateMilestones[k.trim()] = v.trim();
              }
            }
          }
          return hasStateMilestones ? cleanStateMilestones : readSisterShownMilestones();
        })(),
        calendarEvents: rawEvents.filter(
          (ev) => !isGoogleCalendarEventHidden(ev, mergedHiddenIds)
        ),
      };
    })(),
    foodUnits: totalFoodUnits,
    weeklyBonusKeys: Array.isArray(parsed.weeklyBonusKeys)
      ? parsed.weeklyBonusKeys.filter((k: unknown): k is string => typeof k === 'string')
      : [],
    todoList: Array.isArray(parsed.todoList)
      ? parsed.todoList.filter((item: unknown): item is TodoItem => isPlainObject(item))
      : initial.todoList,
    shoppingList: migratedShoppingList,
    privacy: (() => {
      const localPinHash = readStoredAppPinHash();
      const rawHash = isValidPinHash((rawPrivacy as any).pinHash)
        ? String((rawPrivacy as any).pinHash)
        : '';
      const legacyPlainPin = isValidFourDigitPin((rawPrivacy as any).appPin)
        ? String((rawPrivacy as any).appPin)
        : '';
      let effectivePinHash = rawHash || localPinHash;
      if (!effectivePinHash && legacyPlainPin) {
        effectivePinHash = hashAppPinSync(legacyPlainPin);
      }
      const pinEnabled = Boolean(
        ((rawPrivacy as any).pinEnabled ?? Boolean(effectivePinHash)) && effectivePinHash
      );
      if (pinEnabled && effectivePinHash) {
        writeStoredAppPinHash(effectivePinHash);
      }
      return {
        ...initial.privacy,
        ...rawPrivacy,
        appPin: undefined,
        pinHash: pinEnabled ? effectivePinHash : undefined,
        pinEnabled,
        autoLockMinutes: normalizeAutoLockMinutes((rawPrivacy as any).autoLockMinutes),
        biometricEnabled: Boolean(
          (rawPrivacy as any).biometricEnabled && (rawPrivacy as any).biometricCredentialId
        ),
      };
    })(),
    customDayStart: normalizedCustomDayStart,
    timePeriodSchedule: normalizeTimePeriodSchedule(
      isPlainObject(parsed.timePeriodSchedule)
        ? (parsed.timePeriodSchedule as Partial<TimePeriodSchedule>)
        : undefined
    ),
    folderDatabases: normalizedFolderDatabases,
    snoozedGoalsUntil: isPlainObject(parsed.snoozedGoalsUntil)
      ? (parsed.snoozedGoalsUntil as Record<string, string>)
      : {},
    customTopics:
      Array.isArray(parsed.customTopics) && parsed.customTopics.length > 0
        ? parsed.customTopics.filter((t: unknown): t is string => typeof t === 'string')
        : initial.customTopics,
    customFolders: normalizedFolders.length > 0 ? normalizedFolders : DEFAULT_NOTION_FOLDERS,
    customTags:
      Array.isArray(parsed.customTags) && parsed.customTags.length > 0
        ? parsed.customTags.filter((t: unknown): t is string => typeof t === 'string')
        : DEFAULT_JOURNAL_TAGS,
    customActivities: Array.isArray(parsed.customActivities)
      ? parsed.customActivities.filter((a: unknown): a is CustomActivityItem => isPlainObject(a))
      : [],
    ownedCatRoomItems: Array.isArray(parsed.ownedCatRoomItems)
      ? parsed.ownedCatRoomItems.filter((i: unknown): i is string => typeof i === 'string')
      : [],
    placedCatRoomItems: Array.isArray(parsed.placedCatRoomItems)
      ? parsed.placedCatRoomItems.filter((i: unknown): i is string => typeof i === 'string')
      : [],
    placedParkItems: Array.isArray(parsed.placedParkItems)
      ? parsed.placedParkItems.filter((i: unknown): i is string => typeof i === 'string')
      : [],
    routineReminders: Array.isArray(parsed.routineReminders)
      ? parsed.routineReminders.filter((r: unknown): r is string => typeof r === 'string')
      : initial.routineReminders,
    language: parsed.language === 'en' ? 'en' : 'th',
    fontSize: isValidAppFontSize(parsed.fontSize)
      ? parsed.fontSize
      : readStoredFontSize() || 'normal',
    accentTheme: validAccent,
    dashboardConfig: mergedWidgets,
    goalsConfig: (() => {
      const existing = Array.isArray(parsed.goalsConfig)
        ? parsed.goalsConfig.filter((s: any) =>
            DEFAULT_GOALS_SECTIONS.some((ds) => ds.id === s?.id)
          )
        : [];
      return existing.length === 0
        ? DEFAULT_GOALS_SECTIONS.map((s) => ({ ...s }))
        : [
            ...existing,
            ...DEFAULT_GOALS_SECTIONS.filter((ds) => !existing.some((es: any) => es.id === ds.id)),
          ];
    })() as GoalsSectionConfig[],
    plannerConfig: (() => {
      const existing = Array.isArray(parsed.plannerConfig)
        ? parsed.plannerConfig.filter((s: any) =>
            DEFAULT_PLANNER_SECTIONS.some((ds) => ds.id === s?.id)
          )
        : [];
      return existing.length === 0
        ? DEFAULT_PLANNER_SECTIONS.map((s) => ({ ...s }))
        : [
            ...existing,
            ...DEFAULT_PLANNER_SECTIONS.filter(
              (ds) => !existing.some((es: any) => es.id === ds.id)
            ),
          ];
    })() as PlannerSectionConfig[],
    catteryConfig: (() => {
      const existing = Array.isArray(parsed.catteryConfig)
        ? parsed.catteryConfig.filter((s: any) =>
            DEFAULT_CATTERY_SECTIONS.some((ds) => ds.id === s?.id)
          )
        : [];
      return existing.length === 0
        ? DEFAULT_CATTERY_SECTIONS.map((s) => ({ ...s }))
        : [
            ...existing,
            ...DEFAULT_CATTERY_SECTIONS.filter(
              (ds) => !existing.some((es: any) => es.id === ds.id)
            ),
          ];
    })() as CatterySectionConfig[],
    sharedTreats:
      typeof parsed.sharedTreats === 'number' && Number.isFinite(parsed.sharedTreats)
        ? Math.max(0, parsed.sharedTreats)
        : 30,
    totalCatPets:
      typeof parsed.totalCatPets === 'number' && Number.isFinite(parsed.totalCatPets)
        ? Math.max(0, parsed.totalCatPets)
        : 0,
    plannerDefaultView:
      parsed.plannerDefaultView === 'day' ||
      parsed.plannerDefaultView === 'week' ||
      parsed.plannerDefaultView === 'month' ||
      parsed.plannerDefaultView === 'notes' ||
      parsed.plannerDefaultView === 'finance' ||
      parsed.plannerDefaultView === 'mood'
        ? parsed.plannerDefaultView
        : parsed.plannerDefaultView === 'period'
        ? 'mood'
        : 'day',
    periodSettings: {
      ...DEFAULT_PERIOD_SETTINGS,
      ...(isPlainObject(parsed.periodSettings) ? parsed.periodSettings : {}),
    },
    periodLogs: Array.isArray(parsed.periodLogs)
      ? parsed.periodLogs.filter((p: unknown): p is PeriodCycleEntry => isPlainObject(p))
      : [],
    budgetSettings: {
      enabled: false,
      ...(isPlainObject(parsed.budgetSettings) ? parsed.budgetSettings : {}),
    },
    cloudSyncEnabled: Boolean(parsed.cloudSyncEnabled),
    lastCloudSyncAt: typeof parsed.lastCloudSyncAt === 'string' ? parsed.lastCloudSyncAt : undefined,
    cloudAccountEmail:
      typeof parsed.cloudAccountEmail === 'string' ? parsed.cloudAccountEmail : undefined,
    rewardHistory: normalizeRewardHistory(parsed.rewardHistory),
    autoRolloverDate: todayKey,
  };
  } catch {
    return initial;
  }
}

function persistStateByMode(nextState: AppState): void {
  try {
    if (isDemoModeStored() || isDemoStateSnapshot(nextState)) {
      // Strict Data Isolation: Demo Mode NEVER touches real user STORAGE_KEY
      saveDemoStateToStorage(nextState);
      return;
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

function loadState(): AppState {
  try {
    if (isDemoModeStored()) {
      // Strict Data Isolation: In Demo Mode, read strictly from demo_* storage; auto-rebuild if demo seed version updated
      const cachedDemo = readDemoStateFromStorage();
      if (cachedDemo && cachedDemo.version === DEMO_SEED_VERSION) {
        return migrateState(cachedDemo.state);
      }
      const initial = createInitialAppState();
      const storedFont = readStoredFontSize();
      const baseForDemo = storedFont ? { ...initial, fontSize: storedFont } : initial;
      const freshDemo = buildDemoAppState(baseForDemo, baseForDemo.language, readDemoProfileStored());
      saveDemoStateToStorage(freshDemo);
      return migrateState(freshDemo);
    }
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = createInitialAppState();
      const storedFont = readStoredFontSize();
      return storedFont ? { ...initial, fontSize: storedFont } : initial;
    }
    const parsed = JSON.parse(raw) as Partial<AppState>;
    return migrateState(parsed);
  } catch {
    return createInitialAppState();
  }
}

export function computeFoodAward(
  prev: Pick<AppState, 'goals' | 'weeklyBonusKeys'>,
  goal: Goal,
  targetDate: string,
  prevDailyVal: number,
  nextDailyVal: number,
  nextDailyLogs: Record<string, DailyTrackerLog>
) {
  const existingDayLog = nextDailyLogs[targetDate];
  const alreadyAwardedToday = existingDayLog.goalFoodAwarded?.[goal.id] ?? 0;
  const deltaAdded = Math.max(0, nextDailyVal - prevDailyVal);

  const isCumulative = goal.trackingMode === 'cumulative';
  const isMonthly = !isCumulative && goal.frequency === 'monthly';
  const isWeekly =
    !isCumulative && (goal.frequency === 'weekly_once' || goal.frequency === 'custom_weekly');

  // Period-balanced economy:
  // - Daily goals: steady moderate rewards (1.0x, damped slightly if 5+ daily goals active)
  // - Weekly goals: higher per-session & completion bonus (1.6x) to honor stronger weekly commitment
  // - Monthly goals: highest per-session & completion bonus (2.35x) to honor deeper monthly milestones
  // - Cumulative goals: proportional rewards per logged increment + 100% completion celebration bonus
  const activeDailyGoalsCount = prev.goals.filter(
    (g) =>
      !g.trackingEnded &&
      g.trackingMode !== 'cumulative' &&
      (g.frequency || 'daily') === 'daily'
  ).length;

  let periodFoodMult = 1;
  let xpMult = 1;

  if (isMonthly) {
    periodFoodMult = 2.35;
    xpMult = 2.2;
  } else if (isWeekly) {
    periodFoodMult = 1.65;
    xpMult = 1.6;
  } else if (isCumulative) {
    periodFoodMult = 1.35;
    xpMult = 1.3;
  } else if (goal.horizon === 'year' || goal.horizon === 'life') {
    periodFoodMult = 1.5;
    xpMult = 1.4;
  } else if (activeDailyGoalsCount > 4) {
    periodFoodMult = Math.max(0.65, Number((4 / activeDailyGoalsCount).toFixed(2)));
  }

  let foodDelta = 0;
  let newAwardedToday = alreadyAwardedToday;
  let nextWeeklyBonusKeys = prev.weeklyBonusKeys;

  if (isCumulative) {
    const safeTotal = Math.max(1, goal.totalTarget || 1);
    const prevTotal = Math.max(0, goal.currentProgress);
    const nextTotal = prevTotal + deltaAdded;
    const stepShare = Math.min(1, deltaAdded / Math.max(1, goal.dailyTarget || safeTotal / 10));
    const proportionalToTotal = Math.min(1, deltaAdded / safeTotal) * 260;
    const sessionFood = deltaAdded > 0 ? Math.max(30, Math.round(Math.max(stepShare * 85, proportionalToTotal) * periodFoodMult)) : 0;
    const reached100Bonus = prevTotal < safeTotal && nextTotal >= safeTotal ? 180 : 0;
    foodDelta = sessionFood + reached100Bonus;
    newAwardedToday = alreadyAwardedToday + foodDelta;
  } else if (isWeekly) {
    const weekKey = getIsoWeekKey(targetDate);
    const weeklyKey = `${goal.id}:${weekKey}`;
    const pTarget = Math.max(1, goal.periodTarget ?? goal.weeklyTarget ?? goal.dailyTarget ?? 1);
    let weekSum = 0;
    for (const [dKey, log] of Object.entries(nextDailyLogs)) {
      if (getIsoWeekKey(dKey) === weekKey) {
        weekSum += log.goalProgress?.[goal.id] || 0;
      }
    }
    const prevWeekSum = Math.max(0, weekSum - deltaAdded);
    const sessionShare = Math.min(1, deltaAdded / pTarget);
    const baseSessionFood =
      deltaAdded > 0 ? Math.max(45, Math.round(Math.max(0.45, sessionShare) * 110 * periodFoodMult)) : 0;
    foodDelta = baseSessionFood;
    if (
      deltaAdded > 0 &&
      prevWeekSum < pTarget &&
      weekSum >= pTarget &&
      !prev.weeklyBonusKeys.includes(weeklyKey)
    ) {
      foodDelta += Math.round(115 * periodFoodMult);
      nextWeeklyBonusKeys = [...prev.weeklyBonusKeys, weeklyKey];
    }
    newAwardedToday = alreadyAwardedToday + foodDelta;
  } else if (isMonthly) {
    const monthKey = targetDate.slice(0, 7);
    const monthlyBonusKey = `${goal.id}:M:${monthKey}`;
    const pTarget = Math.max(1, goal.periodTarget ?? goal.monthlyTarget ?? goal.dailyTarget ?? 1);
    let monthSum = 0;
    for (const [dKey, log] of Object.entries(nextDailyLogs)) {
      if (dKey.startsWith(monthKey)) {
        monthSum += log.goalProgress?.[goal.id] || 0;
      }
    }
    const prevMonthSum = Math.max(0, monthSum - deltaAdded);
    const sessionShare = Math.min(1, deltaAdded / pTarget);
    const baseSessionFood =
      deltaAdded > 0 ? Math.max(70, Math.round(Math.max(0.5, sessionShare) * 120 * periodFoodMult)) : 0;
    foodDelta = baseSessionFood;
    if (
      deltaAdded > 0 &&
      prevMonthSum < pTarget &&
      monthSum >= pTarget &&
      !prev.weeklyBonusKeys.includes(monthlyBonusKey)
    ) {
      foodDelta += Math.round(145 * periodFoodMult);
      nextWeeklyBonusKeys = [...prev.weeklyBonusKeys, monthlyBonusKey];
    }
    newAwardedToday = alreadyAwardedToday + foodDelta;
  } else {
    // Daily periodic goal
    const targetDaily = Math.max(1, goal.periodTarget ?? goal.dailyTarget ?? 1);
    const ratio = Math.min(1, nextDailyVal / targetDaily);
    const baseEarnedForToday = Math.round(ratio * 90 * periodFoodMult);
    const reachedDailyBonus = nextDailyVal >= targetDaily ? Math.round(25 * periodFoodMult) : 0;
    const totalEntitledToday = baseEarnedForToday + reachedDailyBonus;

    foodDelta = Math.max(0, totalEntitledToday - alreadyAwardedToday);
    newAwardedToday = Math.max(alreadyAwardedToday, totalEntitledToday);

    // Optional weekly consistency milestone for daily habits
    const weekKey = getIsoWeekKey(targetDate);
    const weeklyKey = `${goal.id}:${weekKey}`;
    const weeklyTarget = goal.weeklyTarget ?? targetDaily * 7;
    if (
      weeklyTarget > 0 &&
      nextDailyVal > prevDailyVal &&
      !prev.weeklyBonusKeys.includes(weeklyKey)
    ) {
      let weekSum = 0;
      for (const [dKey, log] of Object.entries(nextDailyLogs)) {
        if (getIsoWeekKey(dKey) === weekKey) {
          weekSum += log.goalProgress?.[goal.id] || 0;
        }
      }
      if (weekSum >= weeklyTarget) {
        const weeklyBonus = Math.round(110 * Math.min(1.5, periodFoodMult));
        foodDelta += weeklyBonus;
        nextWeeklyBonusKeys = [...prev.weeklyBonusKeys, weeklyKey];
      }
    }
  }

  return {
    foodDelta,
    newAwardedToday,
    nextWeeklyBonusKeys,
    xpMult,
  };
}

function hasSecretBuff(cats: CompanionCat[], secretId: SecretCatId): boolean {
  return cats.some((c) => c.isSecret && c.secretId === secretId && c.unlocked);
}

/**
 * Single Source of Truth preview of the exact Cat Food award `logGoalProgress` will grant
 * for logging `amount` on `goal` (including periodic/cumulative multipliers, daily goal damping,
 * secret cat buffs, and first-unlock cat bonus).
 */
export function previewGoalFoodAward(
  state: Pick<AppState, 'goals' | 'cats' | 'dailyLogs' | 'weeklyBonusKeys' | 'customDayStart'>,
  goal: Goal,
  amount: number,
  targetDate?: string
): number {
  const safeAmt = Number(amount);
  if (!Number.isFinite(safeAmt) || safeAmt <= 0) return 0;
  const dateKey = targetDate || getLogicalTodayKey(state.customDayStart);
  const existingDayLog = state.dailyLogs[dateKey] || {
    date: dateKey,
    goalProgress: {},
    moodTags: [],
    focusDimensions: [],
  };
  const prevDailyVal = existingDayLog.goalProgress[goal.id] || 0;
  const nextDailyVal = Number(Math.max(0, prevDailyVal + safeAmt).toFixed(2));
  const provisionalLogs: Record<string, DailyTrackerLog> = {
    ...state.dailyLogs,
    [dateKey]: {
      ...existingDayLog,
      goalProgress: {
        ...existingDayLog.goalProgress,
        [goal.id]: nextDailyVal,
      },
    },
  };
  const { foodDelta } = computeFoodAward(
    state,
    goal,
    dateKey,
    prevDailyVal,
    nextDailyVal,
    provisionalLogs
  );
  const manekiFinanceMult =
    goal.dimension === 'finance' && hasSecretBuff(state.cats, 'secret_maneki') ? 1.1 : 1;
  const activeBuddyFoodMult = hasSecretBuff(state.cats, 'secret_active_buddy') ? 1.1 : 1;
  const wasUnlockedBefore = state.cats.some((c) => c.goalId === goal.id && c.unlocked);
  const canUnlockCatNow = !isGoalAlreadyCompleted(goal) && canUnlockMoreStarterCats(state.cats);
  const willUnlockNow =
    !wasUnlockedBefore &&
    canUnlockCatNow &&
    state.cats.some((c) => c.goalId === goal.id);
  const unlockFoodBonus = willUnlockNow ? 30 : 0;
  const buffedFoodDelta = Math.round(foodDelta * manekiFinanceMult * activeBuddyFoodMult);
  return Math.max(0, buffedFoodDelta + unlockFoodBonus);
}

function evaluateSecretCatUnlocks(nextState: AppState): {
  state: AppState;
  newlyUnlocked: CompanionCat[];
} {
  if (!readIsProStored()) {
    return { state: nextState, newlyUnlocked: [] };
  }
  const existingSecretIds = new Set<string>(
    nextState.cats
      .filter((c) => c.isSecret || Boolean(c.secretId))
      .flatMap((c) => [c.secretId, c.id].filter((v): v is string => Boolean(v)))
  );
  const today = getLogicalTodayKey(nextState.customDayStart);
  const newlyCreated: CompanionCat[] = [];

  const checkCondition = (secretId: SecretCatId): boolean => {
    if (existingSecretIds.has(secretId)) return false;
    switch (secretId) {
      case 'secret_crystal': {
        // Managed exclusively by syncProGiftCat to prevent dual-path duplicate creation
        return false;
      }
      case 'secret_harmony': {
        const allDims: LifeDimension[] = [
          'work',
          'finance',
          'relationships',
          'growth',
          'physical',
          'mental',
        ];
        return allDims.every(
          (dim) =>
            nextState.cats.some((c) => !c.isSecret && c.dimension === dim && c.inHallOfFame) ||
            nextState.goals.some((g) => g.dimension === dim && g.completionOutcome === 'hall_of_fame')
        );
      }
      case 'secret_phoenix': {
        return nextState.goals.some((g) => {
          const pct = getGoalProgressPercent(g);
          const isCompleted = pct >= 100 || g.completionOutcome === 'hall_of_fame';
          if (!isCompleted) return false;
          const linkedCat = nextState.cats.find((c) => !c.isSecret && c.goalId === g.id);
          return Boolean(linkedCat?.returnedAt || g.lastScaledAt);
        });
      }
      case 'secret_mystic': {
        const logs = Object.values(nextState.dailyLogs || {});
        const hasTarot = logs.some((l) => Boolean(l.tarotDraw));
        const reflectionDays = logs.filter(
          (l) => l.moodScore != null || Boolean(l.bedtimeStory && l.bedtimeStory.trim().length > 0)
        ).length;
        return hasTarot && reflectionDays >= 14;
      }
      case 'secret_maneki': {
        const noSpendDays = Object.values(nextState.dailyLogs || {}).filter((l) =>
          Boolean(l.noSpendingDay)
        ).length;
        return noSpendDays >= 10;
      }
      case 'secret_shadow': {
        return (nextState.totalCatPets || 0) >= 100;
      }
      default:
        return false;
    }
  };

  for (const meta of SECRET_CATS) {
    if (checkCondition(meta.id)) {
      const secretCat: CompanionCat = {
        id: meta.id,
        name: meta.nameTh,
        coat: meta.baseCoat,
        dimension: meta.dimension,
        goalId: `secret-${meta.id}`,
        goalTitle: meta.titleTh,
        unlocked: true,
        unlockedAt: today,
        xp: 0,
        fullness: 100,
        happiness: 100,
        bodyScore: DEFAULT_CAT_BODY_SCORE,
        mealsEaten: 0,
        foodUnits: 0,
        isSecret: true,
        secretId: meta.id,
        bondingXp: 0,
        bondingLevel: 1,
        createdAt: today,
      };
      existingSecretIds.add(meta.id);
      newlyCreated.push(secretCat);
    }
  }

  if (newlyCreated.length === 0) {
    return { state: nextState, newlyUnlocked: [] };
  }

  return {
    state: {
      ...nextState,
      cats: [...nextState.cats, ...newlyCreated],
      sharedTreats: (nextState.sharedTreats ?? 0) + newlyCreated.length * 25,
      points: nextState.points + newlyCreated.length * 100,
      rewardHistory: appendRewardLogs(
        nextState.rewardHistory,
        newlyCreated.map((sc) => ({
          assetType: 'treats',
          amount: 25,
          reason: `ปลดล็อกน้องแมวลับ: ${sc.name}`,
          reasonEn: `Unlocked secret cat: ${sc.name}`,
          dateKey: today,
        }))
      ),
    },
    newlyUnlocked: newlyCreated,
  };
}

function appendPendingUnlockCatIds(
  existing: string[] | undefined,
  newlyUnlockedIds: string[]
): string[] | undefined {
  if (newlyUnlockedIds.length === 0) return existing;
  const base = Array.isArray(existing) ? existing : [];
  const seen = new Set(base);
  const next = [...base];
  for (const id of newlyUnlockedIds) {
    if (id && !seen.has(id)) {
      seen.add(id);
      next.push(id);
    }
  }
  return next;
}

function applySmartAutoLink(
  prev: AppState,
  dateKey: string,
  category: AutoLinkCategory
): {
  nextState: AppState;
  triggered: AutoLinkNotification[];
} {
  const existingLog: DailyTrackerLog = prev.dailyLogs[dateKey] || {
    date: dateKey,
    goalProgress: {},
    goalFoodAwarded: {},
    moodTags: [],
    focusDimensions: [],
  };
  const alreadyLinked = Array.isArray(existingLog.autoLinkedGoalIds)
    ? existingLog.autoLinkedGoalIds
    : [];

  const matchedGoals = findAutoLinkTargets(prev.goals, category, alreadyLinked).filter(
    (goal) =>
      !getGoalPeriodStatus(goal, prev.dailyLogs, dateKey).isComplete &&
      !isDailySingleCheckDoneToday(goal, prev.dailyLogs, dateKey)
  );
  if (matchedGoals.length === 0) {
    return { nextState: prev, triggered: [] };
  }

  let nextGoals = prev.goals;
  let nextCats = prev.cats;
  const nextSnoozedGoalsUntil = { ...(prev.snoozedGoalsUntil || {}) };
  let nextDailyLogs: Record<string, DailyTrackerLog> = {
    ...prev.dailyLogs,
    [dateKey]: {
      ...existingLog,
      goalProgress: { ...(existingLog.goalProgress || {}) },
      goalFoodAwarded: { ...(existingLog.goalFoodAwarded || {}) },
      autoLinkedGoalIds: [...alreadyLinked],
      dismissedGoalIds: Array.isArray(existingLog.dismissedGoalIds)
        ? [...existingLog.dismissedGoalIds]
        : [],
    },
  };
  let nextWeeklyBonusKeys = prev.weeklyBonusKeys;
  let nextPoints = prev.points;
  const triggered: AutoLinkNotification[] = [];
  const newlyUnlockedCatIds: string[] = [];

  for (const goal of matchedGoals) {
    const dayLog = nextDailyLogs[dateKey];
    const prevDailyVal = dayLog.goalProgress[goal.id] || 0;
    const incrementAmt = 1;
    const nextDailyVal = prevDailyVal + incrementAmt;

    dayLog.goalProgress[goal.id] = nextDailyVal;
    dayLog.autoLinkedGoalIds = Array.from(new Set([...(dayLog.autoLinkedGoalIds || []), goal.id]));
    if (Array.isArray(dayLog.dismissedGoalIds)) {
      dayLog.dismissedGoalIds = dayLog.dismissedGoalIds.filter((id) => id !== goal.id);
    }
    delete nextSnoozedGoalsUntil[goal.id];

    const foodRes = computeFoodAward(
      { ...prev, weeklyBonusKeys: nextWeeklyBonusKeys },
      goal,
      dateKey,
      prevDailyVal,
      nextDailyVal,
      nextDailyLogs
    );
    nextWeeklyBonusKeys = foodRes.nextWeeklyBonusKeys;
    dayLog.goalFoodAwarded = {
      ...(dayLog.goalFoodAwarded || {}),
      [goal.id]: foodRes.newAwardedToday,
    };

    nextGoals = nextGoals.map((g) =>
      g.id === goal.id
        ? { ...g, currentProgress: Math.max(0, g.currentProgress + incrementAmt), snoozedUntil: undefined }
        : g
    );

    let rolledCoatForAutoLink: CatCoat | null = null;
    const xpBonus = 10;
    nextCats = nextCats.map((c) => {
      if (c.goalId !== goal.id) return c;
      if (!c.unlocked) {
        if (isGoalAlreadyCompleted(goal)) {
          return c;
        }
        if (!canUnlockMoreStarterCats(nextCats)) {
          return c;
        }
        const unlockedPool: CatCoat[] = [
          ...nextCats.filter((x) => x.unlocked && !x.isSecret).map((x) => x.coat),
          ...((prev.localFamilyRoom?.sharedGoals || [])
            .filter((fg) => fg.currentTotal > 0 && fg.catCoat)
            .map((fg) => fg.catCoat)),
        ];
        const freshCoat = pickDiverseCatCoat(c.dimension, unlockedPool);
        rolledCoatForAutoLink = freshCoat;
        const resolvedName =
          c.name === 'น้องแมวปริศนา'
            ? pickUniqueCatName(
                nextCats.map((x) => x.name),
                prev.language
              )
            : c.name;
        newlyUnlockedCatIds.push(c.id);
        return {
          ...c,
          coat: freshCoat,
          name: resolvedName,
          unlocked: true,
          unlockedAt: dateKey,
          lastProgressAt: dateKey,
          lastFullnessDecayDate: dateKey,
          xp: c.xp + xpBonus,
          happiness: Math.min(100, c.happiness + 10),
          foodUnits: (c.foodUnits || 0) + foodRes.foodDelta + 20,
        };
      }
      if (c.isRunaway) {
        return {
          ...c,
          isRunaway: false,
          runawayAt: undefined,
          returnedAt: dateKey,
          lastProgressAt: dateKey,
          lastFedAt: dateKey,
          lastFullnessDecayDate: dateKey,
          runawayWarningDismissedAt: undefined,
          fullness: Math.max(55, c.fullness + 45),
          happiness: Math.min(100, c.happiness + 15),
          bodyScore: Math.max(getCatBodyScore(c), DEFAULT_CAT_BODY_SCORE),
          xp: c.xp + xpBonus,
          foodUnits: (c.foodUnits || 0) + foodRes.foodDelta + 15,
        };
      }
      return {
        ...c,
        lastProgressAt: dateKey,
        xp: c.xp + xpBonus,
        happiness: Math.min(100, c.happiness + 4),
        foodUnits: (c.foodUnits || 0) + foodRes.foodDelta,
      };
    });
    if (rolledCoatForAutoLink) {
      const assignedCoat = rolledCoatForAutoLink;
      nextGoals = nextGoals.map((g) =>
        g.id === goal.id ? { ...g, catCoat: assignedCoat } : g
      );
    }

    nextPoints += xpBonus;
    triggered.push({
      id: Date.now() + triggered.length,
      goalId: goal.id,
      goalTitle: goal.title,
      category,
      xpAwarded: xpBonus,
      dateKey,
    });
  }

  return {
    nextState: {
      ...prev,
      goals: nextGoals,
      cats: nextCats,
      foodUnits: nextCats.reduce((sum, c) => sum + (c.foodUnits || 0), 0),
      dailyLogs: nextDailyLogs,
      weeklyBonusKeys: nextWeeklyBonusKeys,
      points: nextPoints,
      snoozedGoalsUntil: nextSnoozedGoalsUntil,
      pendingUnlockCatIds: appendPendingUnlockCatIds(prev.pendingUnlockCatIds, newlyUnlockedCatIds),
    },
    triggered,
  };
}

export function useJournalStore() {
  const [state, setState] = useState<AppState>(loadState);
  const earnedMilestoneIdsRef = useRef<Set<string> | null>(null);
  const skipNextMilestoneDiffRef = useRef<boolean>(false);
  const [pendingSecretUnlockCats, setPendingSecretUnlockCats] = useState<CompanionCat[]>([]);
  const [recentlyReturnedCat, setRecentlyReturnedCat] = useState<CompanionCat | null>(null);
  const [lastAutoLinkEvent, setLastAutoLinkEvent] = useState<AutoLinkNotification | null>(null);

  const recentlyUnlockedSecretCat = pendingSecretUnlockCats[0] ?? null;

  const enqueueUnlockedSecretCats = useCallback((catsToQueue: CompanionCat[]) => {
    if (!catsToQueue || catsToQueue.length === 0) return;
    setPendingSecretUnlockCats((prev) => {
      const existingIds = new Set(prev.map((c) => c.id));
      const additions = catsToQueue.filter((c) => !existingIds.has(c.id));
      return additions.length > 0 ? [...prev, ...additions] : prev;
    });
  }, []);

  const recentlyUnlockedCat = useMemo<CompanionCat | null>(() => {
    const queue = state.pendingUnlockCatIds;
    if (!Array.isArray(queue) || queue.length === 0) return null;
    for (const id of queue) {
      const found = state.cats.find((c) => c.id === id && c.unlocked);
      if (found) return found;
    }
    return null;
  }, [state.pendingUnlockCatIds, state.cats]);

  const dismissUnlockedCat = useCallback(() => {
    setState((prev) => {
      const queue = prev.pendingUnlockCatIds;
      if (!Array.isArray(queue) || queue.length === 0) return prev;
      const firstMatchIdx = queue.findIndex((id) =>
        prev.cats.some((c) => c.id === id && c.unlocked)
      );
      const remaining =
        firstMatchIdx >= 0 ? queue.slice(firstMatchIdx + 1) : [];
      return {
        ...prev,
        pendingUnlockCatIds: remaining.length > 0 ? remaining : undefined,
      };
    });
  }, []);

  const dismissUnlockedSecretCat = useCallback(() => {
    setPendingSecretUnlockCats((prev) => prev.slice(1));
  }, []);

  const dismissReturnedCat = useCallback(() => {
    setRecentlyReturnedCat(null);
  }, []);

  const dismissAutoLinkEvent = useCallback(() => {
    setLastAutoLinkEvent(null);
  }, []);

  const withSecretUnlockCheck = useCallback((candidate: AppState): AppState => {
    const { state: checked, newlyUnlocked } = evaluateSecretCatUnlocks(candidate);
    if (newlyUnlocked.length > 0) {
      setTimeout(() => enqueueUnlockedSecretCats(newlyUnlocked), 0);
    }
    return checked;
  }, [enqueueUnlockedSecretCats]);

  useEffect(() => {
    setActiveLogicalDaySettings(state.customDayStart);
  }, [state.customDayStart]);

  // Automatic mid-session & resume rollover when crossing Custom Day Start cutoff (e.g. 00:00 or 04:00)
  // Automatically exits yesterday's Rest Day into Normal Mode, keeps goals & streak intact, and resumes cat fullness tracking
  useEffect(() => {
    const checkRollover = () => {
      setState((prev) => {
        const currentLogicalKey = getLogicalTodayKey(prev.customDayStart);
        if (prev.autoRolloverDate === currentLogicalKey) return prev;
        return migrateState(prev);
      });
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        checkRollover();
      }
    };
    checkRollover();
    const timer = window.setInterval(checkRollover, 60000);
    window.addEventListener('focus', checkRollover);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', checkRollover);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [state.customDayStart]);

  useEffect(() => {
    persistStateByMode(state);
  }, [state]);

  // Automatically record Milestone Coin unlocks into rewardHistory without fabricating historical logs
  useEffect(() => {
    const summary = computeMilestones(state);
    const currentEarned = summary.items.filter((m) => m.earned);
    const currentEarnedIds = new Set(currentEarned.map((m) => m.id));

    if (earnedMilestoneIdsRef.current === null || skipNextMilestoneDiffRef.current) {
      earnedMilestoneIdsRef.current = currentEarnedIds;
      skipNextMilestoneDiffRef.current = false;
      return;
    }

    const prevEarnedIds = earnedMilestoneIdsRef.current;
    const newlyUnlocked = currentEarned.filter(
      (m) => m.coinReward > 0 && !prevEarnedIds.has(m.id)
    );
    earnedMilestoneIdsRef.current = currentEarnedIds;

    if (newlyUnlocked.length > 0) {
      const todayKey = getLogicalTodayKey(state.customDayStart);
      setState((prev) => ({
        ...prev,
        rewardHistory: appendRewardLogs(
          prev.rewardHistory,
          newlyUnlocked.map((m) => ({
            assetType: 'coins' as const,
            amount: m.coinReward,
            reason: `ปลดล็อกรางวัล: ${m.titleTh}`,
            reasonEn: `Milestone unlocked: ${m.titleEn}`,
            dateKey: todayKey,
          }))
        ),
      }));
    }
  }, [state]);

  useEffect(() => {
    const root = document.documentElement;
    const applyResolvedDarkClass = (isDark: boolean) => {
      if (isDark) {
        root.classList.add('dark');
      } else {
        root.classList.remove('dark');
      }
    };

    root.dataset.accent = state.accentTheme || 'forest';
    const resolvedFontSize: AppFontSize = isValidAppFontSize(state.fontSize)
      ? state.fontSize
      : 'normal';
    applyRootFontSizeToDocument(resolvedFontSize);
    root.lang = state.language || 'th';
    try {
      localStorage.setItem(FONT_SIZE_STORAGE_KEY, resolvedFontSize);
    } catch {
      // Ignore storage errors
    }

    const resolvedScheduleStart = normalizeThemeScheduleTime(
      state.themeScheduleStart,
      DEFAULT_THEME_SCHEDULE_START
    );
    const resolvedScheduleEnd = normalizeThemeScheduleTime(
      state.themeScheduleEnd,
      DEFAULT_THEME_SCHEDULE_END
    );
    writeStoredThemeSchedule(resolvedScheduleStart, resolvedScheduleEnd);

    if (
      state.theme === 'scheduled' &&
      typeof window !== 'undefined' &&
      typeof document !== 'undefined'
    ) {
      const applyScheduledTheme = () => {
        applyResolvedDarkClass(
          isScheduledDarkTime(resolvedScheduleStart, resolvedScheduleEnd)
        );
      };
      applyScheduledTheme();
      const intervalId = window.setInterval(applyScheduledTheme, 60_000);
      const handleVisibilityOrFocus = () => {
        if (document.visibilityState !== 'hidden') {
          applyScheduledTheme();
        }
      };
      document.addEventListener('visibilitychange', handleVisibilityOrFocus);
      window.addEventListener('focus', handleVisibilityOrFocus);
      return () => {
        window.clearInterval(intervalId);
        document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
        window.removeEventListener('focus', handleVisibilityOrFocus);
      };
    }

    if (state.theme === 'system' && typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
      applyResolvedDarkClass(mediaQuery.matches);
      const handleMediaChange = (e: MediaQueryListEvent) => {
        applyResolvedDarkClass(e.matches);
      };
      if (typeof mediaQuery.addEventListener === 'function') {
        mediaQuery.addEventListener('change', handleMediaChange);
        return () => mediaQuery.removeEventListener('change', handleMediaChange);
      }
      mediaQuery.addListener(handleMediaChange);
      return () => mediaQuery.removeListener(handleMediaChange);
    }

    applyResolvedDarkClass(state.theme === 'dark');
    return undefined;
  }, [
    state.theme,
    state.themeScheduleStart,
    state.themeScheduleEnd,
    state.accentTheme,
    state.language,
    state.fontSize,
  ]);

  const setTheme = useCallback((theme: AppState['theme']) => {
    setState((prev) => ({
      ...prev,
      theme,
      ...(theme === 'scheduled'
        ? {
            themeScheduleStart: normalizeThemeScheduleTime(
              prev.themeScheduleStart,
              DEFAULT_THEME_SCHEDULE_START
            ),
            themeScheduleEnd: normalizeThemeScheduleTime(
              prev.themeScheduleEnd,
              DEFAULT_THEME_SCHEDULE_END
            ),
          }
        : {}),
    }));
  }, []);

  const setThemeSchedule = useCallback((patch: { start?: string; end?: string }) => {
    setState((prev) => {
      const nextStart =
        patch.start !== undefined
          ? normalizeThemeScheduleTime(
              patch.start,
              prev.themeScheduleStart || DEFAULT_THEME_SCHEDULE_START
            )
          : normalizeThemeScheduleTime(
              prev.themeScheduleStart,
              DEFAULT_THEME_SCHEDULE_START
            );
      const nextEnd =
        patch.end !== undefined
          ? normalizeThemeScheduleTime(
              patch.end,
              prev.themeScheduleEnd || DEFAULT_THEME_SCHEDULE_END
            )
          : normalizeThemeScheduleTime(
              prev.themeScheduleEnd,
              DEFAULT_THEME_SCHEDULE_END
            );
      writeStoredThemeSchedule(nextStart, nextEnd);
      return {
        ...prev,
        themeScheduleStart: nextStart,
        themeScheduleEnd: nextEnd,
      };
    });
  }, []);

  const toggleTheme = useCallback(() => {
    setState((prev) => ({
      ...prev,
      theme: prev.theme === 'dark' ? 'light' : 'dark',
    }));
  }, []);

  const setLanguage = useCallback((language: AppLanguage) => {
    setState((prev) => ({ ...prev, language }));
  }, []);

  const setFontSize = useCallback((fontSize: AppFontSize) => {
    applyRootFontSizeToDocument(fontSize);
    try {
      localStorage.setItem(FONT_SIZE_STORAGE_KEY, fontSize);
    } catch {
      // Ignore storage errors
    }
    setState((prev) => ({ ...prev, fontSize }));
  }, []);

  const setAccentTheme = useCallback((accentTheme: AccentTheme) => {
    setState((prev) => ({ ...prev, accentTheme }));
  }, []);

  const toggleDashboardWidget = useCallback((widgetId: DashboardWidgetId) => {
    setState((prev) => ({
      ...prev,
      dashboardConfig: normalizeDashboardWidgets(prev.dashboardConfig).map((w) =>
        w.id === widgetId ? { ...w, visible: !w.visible } : w
      ),
    }));
  }, []);

  const setDashboardWidgetVisible = useCallback(
    (widgetId: DashboardWidgetId, visible: boolean) => {
      setState((prev) => ({
        ...prev,
        dashboardConfig: normalizeDashboardWidgets(prev.dashboardConfig).map((w) =>
          w.id === widgetId ? { ...w, visible } : w
        ),
      }));
    },
    []
  );

  const moveDashboardWidget = useCallback(
    (widgetId: DashboardWidgetId, direction: 'up' | 'down') => {
      setState((prev) => {
        const list = normalizeDashboardWidgets(prev.dashboardConfig);
        const idx = list.findIndex((w) => w.id === widgetId);
        if (idx === -1) return prev;
        const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
        if (swapIdx < 0 || swapIdx >= list.length) return prev;
        const temp = list[idx];
        list[idx] = list[swapIdx];
        list[swapIdx] = temp;
        return { ...prev, dashboardConfig: list };
      });
    },
    []
  );

  const reorderDashboardWidgets = useCallback(
    (fromId: DashboardWidgetId, toId: DashboardWidgetId) => {
      if (fromId === toId) return;
      setState((prev) => {
        const list = normalizeDashboardWidgets(prev.dashboardConfig);
        const fromIdx = list.findIndex((w) => w.id === fromId);
        const toIdx = list.findIndex((w) => w.id === toId);
        if (fromIdx === -1 || toIdx === -1) return prev;
        const [moved] = list.splice(fromIdx, 1);
        list.splice(toIdx, 0, moved);
        return { ...prev, dashboardConfig: list };
      });
    },
    []
  );

  const resetDashboardConfig = useCallback(() => {
    setState((prev) => ({
      ...prev,
      dashboardConfig: DEFAULT_DASHBOARD_WIDGETS.map((w) => ({ ...w })),
    }));
  }, []);

  const toggleGoalsSection = useCallback((sectionId: GoalsSectionId) => {
    setState((prev) => {
      const current = prev.goalsConfig || DEFAULT_GOALS_SECTIONS;
      return {
        ...prev,
        goalsConfig: current.map((s) =>
          s.id === sectionId ? { ...s, visible: !s.visible } : s
        ),
      };
    });
  }, []);

  const moveGoalsSection = useCallback((sectionId: GoalsSectionId, direction: 'up' | 'down') => {
    setState((prev) => {
      const list = [...(prev.goalsConfig || DEFAULT_GOALS_SECTIONS)];
      const idx = list.findIndex((s) => s.id === sectionId);
      if (idx === -1) return prev;
      const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (swapIdx < 0 || swapIdx >= list.length) return prev;
      const temp = list[idx];
      list[idx] = list[swapIdx];
      list[swapIdx] = temp;
      return { ...prev, goalsConfig: list };
    });
  }, []);

  const resetGoalsConfig = useCallback(() => {
    setState((prev) => ({
      ...prev,
      goalsConfig: DEFAULT_GOALS_SECTIONS.map((s) => ({ ...s })),
    }));
  }, []);

  const togglePlannerSection = useCallback((sectionId: PlannerSectionId) => {
    setState((prev) => {
      const current = prev.plannerConfig || DEFAULT_PLANNER_SECTIONS;
      return {
        ...prev,
        plannerConfig: current.map((s) =>
          s.id === sectionId ? { ...s, visible: !s.visible } : s
        ),
      };
    });
  }, []);

  const movePlannerSection = useCallback(
    (sectionId: PlannerSectionId, direction: 'up' | 'down') => {
      setState((prev) => {
        const list = [...(prev.plannerConfig || DEFAULT_PLANNER_SECTIONS)];
        const idx = list.findIndex((s) => s.id === sectionId);
        if (idx === -1) return prev;
        const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
        if (swapIdx < 0 || swapIdx >= list.length) return prev;
        const temp = list[idx];
        list[idx] = list[swapIdx];
        list[swapIdx] = temp;
        return { ...prev, plannerConfig: list };
      });
    },
    []
  );

  const resetPlannerConfig = useCallback(() => {
    setState((prev) => ({
      ...prev,
      plannerConfig: DEFAULT_PLANNER_SECTIONS.map((s) => ({ ...s })),
      plannerDefaultView: 'day',
    }));
  }, []);

  const setPlannerDefaultView = useCallback((plannerDefaultView: PlannerDefaultView) => {
    setState((prev) => ({ ...prev, plannerDefaultView }));
  }, []);

  const toggleCatterySection = useCallback((sectionId: CatterySectionId) => {
    setState((prev) => {
      const current = prev.catteryConfig || DEFAULT_CATTERY_SECTIONS;
      return {
        ...prev,
        catteryConfig: current.map((s) =>
          s.id === sectionId ? { ...s, visible: !s.visible } : s
        ),
      };
    });
  }, []);

  const moveCatterySection = useCallback(
    (sectionId: CatterySectionId, direction: 'up' | 'down') => {
      setState((prev) => {
        const list = [...(prev.catteryConfig || DEFAULT_CATTERY_SECTIONS)];
        const idx = list.findIndex((s) => s.id === sectionId);
        if (idx === -1) return prev;
        const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
        if (swapIdx < 0 || swapIdx >= list.length) return prev;
        const temp = list[idx];
        list[idx] = list[swapIdx];
        list[swapIdx] = temp;
        return { ...prev, catteryConfig: list };
      });
    },
    []
  );

  const resetCatteryConfig = useCallback(() => {
    setState((prev) => ({
      ...prev,
      catteryConfig: DEFAULT_CATTERY_SECTIONS.map((s) => ({ ...s })),
    }));
  }, []);

  const addGoal = useCallback(
    (
      goal: Omit<Goal, 'id' | 'createdAt' | 'currentProgress'> & {
        catName?: string;
        bindToCatId?: string;
      }
    ) => {
      const today = getLogicalTodayKey();
      const nowIso = new Date().toISOString();
      const { catName, bindToCatId, ...goalFields } = goal;
      const goalId = `goal-${Date.now()}`;
      const newGoal: Goal = {
        ...goalFields,
        id: goalId,
        currentProgress: 0,
        createdAt: today,
        createdAtIso: nowIso,
      };
      setState((prev) => {
        const isVeryFirstGoal =
          prev.goals.length === 0 && prev.cats.filter((c) => !c.isSecret).length === 0;
        const existingNames = [
          ...prev.cats.map((c) => c.name),
          ...((prev.localFamilyRoom?.sharedGoals || []).map((g) => g.catName || '')),
        ];
        const resolvedCoat: CatCoat = resolveCatCoatForDimension(
          goalFields.dimension,
          isVeryFirstGoal ? DIMENSION_MAP[goalFields.dimension].defaultCatCoat : goalFields.catCoat
        );

        // If creating a new 0% goal for an existing unlinked cat (explicit bindToCatId or same-breed waiting cat),
        // bind directly to that cat instead of duplicating it.
        const explicitTargetCat = bindToCatId
          ? prev.cats.find(
              (c) =>
                c.id === bindToCatId &&
                !c.isSecret &&
                !c.inHallOfFame &&
                !c.archivedRetired &&
                !resolveValidLinkedGoalForCat(c, prev.goals, prev.cats)
            )
          : undefined;
        const matchingUnlinkedCat =
          explicitTargetCat ||
          prev.cats.find(
            (c) =>
              !c.isSecret &&
              c.unlocked &&
              !c.inHallOfFame &&
              !c.archivedRetired &&
              c.coat === resolvedCoat &&
              !resolveValidLinkedGoalForCat(c, prev.goals, prev.cats)
          );

        if (matchingUnlinkedCat) {
          const boundCoat = matchingUnlinkedCat.coat;
          const finalGoal: Goal = { ...newGoal, catCoat: boundCoat };
          const nextCats = prev.cats.map((c) =>
            c.id === matchingUnlinkedCat.id
              ? {
                  ...c,
                  name: catName?.trim() || c.name,
                  goalId,
                  goalTitle: goalFields.title,
                  hallOfFameFinalPct: undefined,
                }
              : c
          );
          return {
            ...prev,
            hasCompletedFirstGoal: true,
            goals: [...prev.goals, finalGoal],
            cats: nextCats,
            foodUnits: nextCats.reduce((sum, c) => sum + (c.foodUnits || 0), 0),
            points: prev.points + 15,
          };
        }

        const nowTs = Date.now();
        const canUnlockNow = isVeryFirstGoal || canUnlockMoreStarterCats(prev.cats);
        const resolvedName =
          catName?.trim() ||
          (isVeryFirstGoal
            ? prev.language === 'en'
              ? CAT_COATS[resolvedCoat].defaultNameEn
              : CAT_COATS[resolvedCoat].defaultNameTh
            : pickUniqueCatName(existingNames, prev.language));
        const finalGoal: Goal = { ...newGoal, catCoat: resolvedCoat };
        const newCatId = `cat-${nowTs}-${Math.random().toString(36).slice(2, 6)}`;
        const newCat: CompanionCat = {
          id: newCatId,
          name: resolvedName,
          coat: resolvedCoat,
          dimension: CAT_COATS[resolvedCoat].dimension,
          goalId,
          goalTitle: goalFields.title,
          unlocked: canUnlockNow,
          unlockedAt: canUnlockNow ? today : undefined,
          preferredScene: canUnlockNow ? 'room' : undefined,
          lastFullnessDecayDate: canUnlockNow ? today : undefined,
          xp: canUnlockNow ? 25 : 0,
          fullness: canUnlockNow ? 75 : 55,
          happiness: canUnlockNow ? 88 : 78,
          mealsEaten: 0,
          foodUnits: isVeryFirstGoal ? 25 : 0,
          overfedScore: 0,
          bodyScore: DEFAULT_CAT_BODY_SCORE,
          createdAt: today,
        };
        const nextCats = [...prev.cats, newCat];
        const nextPendingUnlockCatIds = canUnlockNow
          ? appendPendingUnlockCatIds(prev.pendingUnlockCatIds, [newCatId])
          : prev.pendingUnlockCatIds;
        return {
          ...prev,
          hasCompletedFirstGoal: true,
          // Append new goals so the first-created goal keeps top priority by default
          goals: [...prev.goals, finalGoal],
          cats: nextCats,
          pendingUnlockCatIds: nextPendingUnlockCatIds,
          foodUnits: nextCats.reduce((sum, c) => sum + (c.foodUnits || 0), 0),
          points: prev.points + (isVeryFirstGoal ? 30 : 15),
          rewardHistory: isVeryFirstGoal
            ? appendRewardLogs(prev.rewardHistory, [
                {
                  assetType: 'treats',
                  amount: 25,
                  reason: 'โบนัสต้อนรับ',
                  reasonEn: 'Welcome bonus',
                  dateKey: today,
                },
              ])
            : prev.rewardHistory,
        };
      });
      return newGoal;
    },
    []
  );

  /**
   * Binds an unlinked companion cat to an unfinished (<100%) goal that currently has no other cat caring for it.
   * Strictly refuses 100%-completed goals and goals already owned by another cat.
   */
  const bindGoalToCat = useCallback((catId: string, goalId: string): boolean => {
    let bound = false;
    setState((prev) => {
      const targetCat = prev.cats.find(
        (c) => c.id === catId && !c.isSecret && !c.inHallOfFame && !c.archivedRetired
      );
      const targetGoal = prev.goals.find((g) => g.id === goalId);
      if (!targetCat || !targetGoal) return prev;
      if (isGoalAlreadyCompleted(targetGoal)) return prev;
      const alreadyOwned = prev.cats.some(
        (c) => !c.isSecret && c.id !== catId && c.goalId === goalId
      );
      if (alreadyOwned) return prev;
      bound = true;
      return {
        ...prev,
        goals: prev.goals.map((g) =>
          g.id === goalId ? { ...g, catCoat: targetCat.coat } : g
        ),
        cats: prev.cats.map((c) =>
          c.id === catId
            ? {
                ...c,
                goalId: targetGoal.id,
                goalTitle: targetGoal.title,
                hallOfFameFinalPct: undefined,
              }
            : c
        ),
      };
    });
    return bound;
  }, []);

  const updateGoal = useCallback(
    (
      goalId: string,
      patch: Partial<Omit<Goal, 'id' | 'createdAt'>> & { catName?: string }
    ) => {
      const { catName, ...goalPatch } = patch;
      setState((prev) => {
        const today = getLogicalTodayKey(prev.customDayStart);
        const existingGoal = prev.goals.find((g) => g.id === goalId);
        const nextDimension: LifeDimension =
          goalPatch.dimension || existingGoal?.dimension || 'mental';
        const resolvedNextCoat: CatCoat | undefined =
          goalPatch.dimension || goalPatch.catCoat
            ? resolveCatCoatForDimension(
                nextDimension,
                goalPatch.catCoat || existingGoal?.catCoat
              )
            : undefined;
        let nextDailyLogs = prev.dailyLogs;
        const updatedGoals = prev.goals.map((g) => {
          if (g.id !== goalId) return g;
          const merged: Goal = {
            ...g,
            ...goalPatch,
            ...(resolvedNextCoat ? { catCoat: resolvedNextCoat } : {}),
            coachDismissedDate: today,
            lastScaledAt: today,
            completionAlertDismissedAt: today,
          };
          // Strictly validate Health Connect metric against the goal's final unit
          if (merged.healthConnectAutoSync || merged.healthConnectMetric) {
            const candidateMetric =
              merged.healthConnectMetric &&
              isHealthConnectMetricCompatibleWithUnit(merged.healthConnectMetric, merged.unit)
                ? merged.healthConnectMetric
                : inferHealthConnectMetricForGoal({ ...merged, healthConnectMetric: undefined });
            const safeMetric =
              candidateMetric && isHealthConnectMetricCompatibleWithUnit(candidateMetric, merged.unit)
                ? candidateMetric
                : undefined;
            merged.healthConnectMetric = safeMetric;
            merged.healthConnectAutoSync = safeMetric ? Boolean(merged.healthConnectAutoSync) : false;
          }
          const preserved = preserveGoalHistoryOnChange(g, merged, nextDailyLogs, today);
          nextDailyLogs = preserved.dailyLogs;
          return preserved.goal;
        });
        const updatedCats = prev.cats.map((c) => {
          if (c.goalId !== goalId) return c;
          const nextCoat = resolvedNextCoat || c.coat;
          return {
            ...c,
            name: catName?.trim() ? catName.trim() : c.name,
            coat: nextCoat,
            dimension: c.isSecret ? nextDimension : CAT_COATS[nextCoat].dimension,
            goalTitle: goalPatch.title || c.goalTitle,
            overfedScore: 0,
            challengeDismissedAt: today,
            runawayWarningDismissedAt: today,
          };
        });
        return {
          ...prev,
          goals: updatedGoals,
          cats: updatedCats,
          dailyLogs: nextDailyLogs,
        };
      });
    },
    []
  );

  const deleteGoal = useCallback((goalId: string) => {
    setState((prev) => {
      const removedCatIds = new Set(
        prev.cats
          .filter((c) => c.goalId === goalId && !c.inHallOfFame && !c.isSecret)
          .map((c) => c.id)
      );
      const nextCats = prev.cats
        .filter((c) => c.goalId !== goalId || Boolean(c.inHallOfFame) || Boolean(c.isSecret))
        .map((c) =>
          c.goalId === goalId && (c.inHallOfFame || c.isSecret)
            ? { ...c, goalId: '' }
            : c
        );
      const nextPending = (prev.pendingUnlockCatIds || []).filter((id) => !removedCatIds.has(id));
      const nextSnoozed = { ...(prev.snoozedGoalsUntil || {}) };
      delete nextSnoozed[goalId];
      return {
        ...prev,
        goals: prev.goals.filter((g) => g.id !== goalId),
        cats: nextCats,
        pendingUnlockCatIds: nextPending.length > 0 ? nextPending : undefined,
        foodUnits: nextCats.reduce((sum, c) => sum + (c.foodUnits || 0), 0),
        weeklyBonusKeys: prev.weeklyBonusKeys.filter((k) => !k.startsWith(`${goalId}:`)),
        snoozedGoalsUntil: nextSnoozed,
      };
    });
  }, []);

  const logGoalProgress = useCallback((goalId: string, amount: number, dateKey?: string) => {
    if (!Number.isFinite(amount) || amount === 0) return;
    setState((prev) => {
      const todayKey = getLogicalTodayKey(prev.customDayStart);
      const targetDate = dateKey || todayKey;
      const isPastDateBackfill = targetDate < todayKey;
      const goal = prev.goals.find((g) => g.id === goalId);
      if (!goal) return prev;

      const existingDayLog: DailyTrackerLog = prev.dailyLogs[targetDate] || {
        date: targetDate,
        goalProgress: {},
        goalFoodAwarded: {},
        moodTags: [],
        focusDimensions: [],
      };
      const prevDailyVal = existingDayLog.goalProgress[goalId] || 0;
      const isSingleCheckDaily = isDailySingleCheckGoal(goal);

      // Daily Single-Check Lock: never allow duplicate positive logging on the same day
      if (amount > 0 && isDailySingleCheckDoneToday(goal, prev.dailyLogs, targetDate)) {
        return prev;
      }

      const effectiveAmount =
        amount > 0 && isSingleCheckDaily
          ? Math.min(amount, Math.max(0, 1 - prevDailyVal))
          : amount;

      if (effectiveAmount === 0) return prev;
      if (effectiveAmount < 0 && prevDailyVal <= 0 && goal.currentProgress <= 0) {
        return prev;
      }

      const nextDailyVal = Number(Math.max(0, prevDailyVal + effectiveAmount).toFixed(2));

      const nextSnoozedGoalsUntil = { ...(prev.snoozedGoalsUntil || {}) };
      if (effectiveAmount > 0 && !isPastDateBackfill) {
        delete nextSnoozedGoalsUntil[goalId];
      }

      const updatedGoals = prev.goals.map((g) =>
        g.id === goalId
          ? {
              ...g,
              currentProgress: Number(Math.max(0, g.currentProgress + effectiveAmount).toFixed(2)),
              ...(effectiveAmount > 0
                ? {
                    coachDismissedDate:
                      !g.coachDismissedDate || targetDate > g.coachDismissedDate
                        ? targetDate
                        : g.coachDismissedDate,
                    ...(!isPastDateBackfill ? { snoozedUntil: undefined } : {}),
                  }
                : nextDailyVal <= 0 && g.coachDismissedDate === targetDate
                ? { coachDismissedDate: undefined }
                : {}),
            }
          : g
      );

      const nextDismissedGoalIds =
        effectiveAmount > 0 && Array.isArray(existingDayLog.dismissedGoalIds)
          ? existingDayLog.dismissedGoalIds.filter((id) => id !== goalId)
          : existingDayLog.dismissedGoalIds;

      const prevAutoLinked = Array.isArray(existingDayLog.autoLinkedGoalIds)
        ? existingDayLog.autoLinkedGoalIds
        : [];
      const nextAutoLinkedGoalIds =
        effectiveAmount > 0 && isSingleCheckDaily && nextDailyVal >= 1
          ? Array.from(new Set([...prevAutoLinked, goalId]))
          : effectiveAmount < 0 && nextDailyVal <= 0
          ? prevAutoLinked.filter((id) => id !== goalId)
          : existingDayLog.autoLinkedGoalIds;

      const resolvedTargetForDate = resolveGoalTargetForDate(
        goal,
        prev.dailyLogs,
        targetDate,
        todayKey
      );
      const isDateCompletedNow =
        nextDailyVal > 0 &&
        (resolvedTargetForDate.periodKind === 'day'
          ? nextDailyVal >= resolvedTargetForDate.dailyTarget
          : true);

      const provisionalLogs: Record<string, DailyTrackerLog> = {
        ...prev.dailyLogs,
        [targetDate]: {
          ...existingDayLog,
          ...(nextDismissedGoalIds ? { dismissedGoalIds: nextDismissedGoalIds } : {}),
          ...(nextAutoLinkedGoalIds !== undefined
            ? { autoLinkedGoalIds: nextAutoLinkedGoalIds }
            : {}),
          goalProgress: {
            ...existingDayLog.goalProgress,
            [goalId]: nextDailyVal,
          },
          goalTargetSnapshot: {
            ...(existingDayLog.goalTargetSnapshot || {}),
            [goalId]: resolvedTargetForDate.dailyTarget,
          },
          goalCompletedSnapshot: {
            ...(existingDayLog.goalCompletedSnapshot || {}),
            [goalId]: isDateCompletedNow,
          },
        },
      };

      const prevAwardedToday = existingDayLog.goalFoodAwarded?.[goalId] ?? 0;
      const { foodDelta, newAwardedToday, nextWeeklyBonusKeys, xpMult } =
        effectiveAmount > 0
          ? computeFoodAward(
              prev,
              goal,
              targetDate,
              prevDailyVal,
              nextDailyVal,
              provisionalLogs
            )
          : {
              foodDelta: 0,
              newAwardedToday: prevAwardedToday,
              nextWeeklyBonusKeys: prev.weeklyBonusKeys,
              xpMult: 1,
            };

      provisionalLogs[targetDate].goalFoodAwarded = {
        ...(existingDayLog.goalFoodAwarded || {}),
        [goalId]: newAwardedToday,
      };

      // Detect No Spending Day goal check-ins automatically for Maneki-Neko
      if (
        effectiveAmount > 0 &&
        /no[\s-]?spend|งดช้อป|ไม่ใช้จ่าย|งดซื้อของ/i.test(`${goal.title} ${goal.actionPlanTitle}`)
      ) {
        provisionalLogs[targetDate].noSpendingDay = true;
      }

      // Single Source of Truth: sync health goal progress (Steps / Sleep / Workout / Water) into dailyLogs & healthData
      let syncedHealthDataForGoal = prev.healthData;
      const linkedHealthMetric = inferHealthConnectMetricForGoal(goal);
      if (
        linkedHealthMetric &&
        isHealthConnectMetricCompatibleWithUnit(linkedHealthMetric, goal.unit)
      ) {
        const dayGoalProg = provisionalLogs[targetDate].goalProgress || {};
        const nowIso = new Date().toISOString();
        const existingHcRec = prev.healthData?.recordsByDate?.[targetDate];

        if (linkedHealthMetric === 'steps' && isStepGoalUnit(goal.unit)) {
          const matchingGoals = updatedGoals.filter(
            (g) =>
              !g.trackingEnded &&
              inferHealthConnectMetricForGoal(g) === 'steps' &&
              isStepGoalUnit(g.unit)
          );
          const totalSteps = matchingGoals.reduce(
            (sum, g) => sum + Math.max(0, Math.round(Number(dayGoalProg[g.id] || 0))),
            0
          );
          provisionalLogs[targetDate] = {
            ...provisionalLogs[targetDate],
            googleFitSteps: totalSteps,
            stepsDataSource: 'manual',
            healthDataSource: 'manual',
          };
          if (prev.healthData && existingHcRec) {
            syncedHealthDataForGoal = {
              ...prev.healthData,
              recordsByDate: {
                ...prev.healthData.recordsByDate,
                [targetDate]: {
                  ...existingHcRec,
                  steps: totalSteps,
                  stepsSourceOrigin: 'manual',
                  updatedAt: nowIso,
                },
              },
            };
          }
        } else if (
          linkedHealthMetric === 'workout' &&
          (isMinuteGoalUnit(goal.unit) || isHourGoalUnit(goal.unit))
        ) {
          const matchingGoals = updatedGoals.filter(
            (g) =>
              !g.trackingEnded &&
              inferHealthConnectMetricForGoal(g) === 'workout' &&
              (isMinuteGoalUnit(g.unit) || isHourGoalUnit(g.unit))
          );
          const totalMins = Math.min(
            1440,
            matchingGoals.reduce((sum, g) => {
              const v = Math.max(0, Number(dayGoalProg[g.id] || 0));
              const isHr = isHourGoalUnit(g.unit);
              return sum + Math.round(isHr ? v * 60 : v);
            }, 0)
          );
          provisionalLogs[targetDate] = {
            ...provisionalLogs[targetDate],
            workoutMinutes: totalMins,
            workoutDataSource: 'manual',
            healthDataSource: 'manual',
          };
          if (prev.healthData && existingHcRec) {
            syncedHealthDataForGoal = {
              ...prev.healthData,
              recordsByDate: {
                ...prev.healthData.recordsByDate,
                [targetDate]: {
                  ...existingHcRec,
                  workoutMinutes: totalMins,
                  workoutSourceOrigin: 'manual',
                  updatedAt: nowIso,
                },
              },
            };
          }
        } else if (
          linkedHealthMetric === 'sleep' &&
          (isHourGoalUnit(goal.unit) || isMinuteGoalUnit(goal.unit))
        ) {
          const matchingGoals = updatedGoals.filter(
            (g) =>
              !g.trackingEnded &&
              inferHealthConnectMetricForGoal(g) === 'sleep' &&
              (isHourGoalUnit(g.unit) || isMinuteGoalUnit(g.unit))
          );
          const maxSleepMins = Math.min(
            1440,
            matchingGoals.reduce((best, g) => {
              const v = Math.max(0, Number(dayGoalProg[g.id] || 0));
              const isHr = isHourGoalUnit(g.unit);
              return Math.max(best, Math.round(isHr ? v * 60 : v));
            }, 0)
          );
          if (maxSleepMins > 0) {
            const hrs = maxSleepMins / 60;
            const quality = deriveSleepQuality(hrs);
            provisionalLogs[targetDate] = {
              ...provisionalLogs[targetDate],
              sleepMinutes: maxSleepMins,
              sleepHours: hrs,
              sleepQuality: quality,
              sleepSource: prev.language === 'en' ? 'Manual' : 'กรอกเอง',
              sleepDataSource: 'manual',
              healthDataSource: 'manual',
            };
            if (prev.healthData && existingHcRec) {
              syncedHealthDataForGoal = {
                ...prev.healthData,
                recordsByDate: {
                  ...prev.healthData.recordsByDate,
                  [targetDate]: {
                    ...existingHcRec,
                    sleepMinutes: maxSleepMins,
                    sleepHours: hrs,
                    sleepQuality: quality,
                    sleepSourceOrigin: 'manual',
                    updatedAt: nowIso,
                  },
                },
              };
            }
          }
        }
      }

      if (isWaterGlassGoal(goal)) {
        const dayGoalProg = provisionalLogs[targetDate].goalProgress || {};
        const totalWaterGlasses = updatedGoals
          .filter((g) => !g.trackingEnded && isWaterGlassGoal(g))
          .reduce((sum, g) => sum + Math.max(0, Math.round(Number(dayGoalProg[g.id] || 0))), 0);
        provisionalLogs[targetDate] = {
          ...provisionalLogs[targetDate],
          waterGlasses: totalWaterGlasses,
        };
      }

      const harmonyMult =
        (hasSecretBuff(prev.cats, 'secret_crystal') ? 1.1 : 1) *
        (hasSecretBuff(prev.cats, 'secret_harmony') ? 1.05 : 1);
      const phoenixBonus = hasSecretBuff(prev.cats, 'secret_phoenix') ? 1.1 : 1;
      const manekiFinanceMult =
        goal.dimension === 'finance' && hasSecretBuff(prev.cats, 'secret_maneki') ? 1.1 : 1;
      const activeBuddyFoodMult = hasSecretBuff(prev.cats, 'secret_active_buddy') ? 1.1 : 1;

      const unlockedCatIds: string[] = [];
      let returnedCatToCelebrate: CompanionCat | null = null;
      let revealedCoatForGoal: CatCoat | null = null;
      const wasUnlockedBefore = prev.cats.some((c) => c.goalId === goalId && c.unlocked);
      const canUnlockCatNow =
        !isGoalAlreadyCompleted(goal) && canUnlockMoreStarterCats(prev.cats);
      const willUnlockNow =
        effectiveAmount > 0 &&
        !wasUnlockedBefore &&
        canUnlockCatNow &&
        prev.cats.some((c) => c.goalId === goalId);
      const unlockFoodBonus = willUnlockNow ? 30 : 0;
      const unlockPointBonus = willUnlockNow ? 35 : 0;
      const buffedFoodDelta = Math.round(foodDelta * manekiFinanceMult * activeBuddyFoodMult);
      const totalCatFoodAward = buffedFoodDelta + unlockFoodBonus;
      // Anti-farming guard: only grant session XP / points / treats / happiness when this log
      // earns fresh daily reward (either foodDelta > 0 or first check-in of targetDate).
      const earnedFreshReward =
        effectiveAmount > 0 && (foodDelta > 0 || prevAwardedToday === 0);
      const catSessionXpGain = earnedFreshReward
        ? Math.round(12 * xpMult * harmonyMult)
        : 0;

      const existingUnlockedCoats: CatCoat[] = [
        ...prev.cats.filter((x) => x.unlocked && !x.isSecret).map((x) => x.coat),
        ...((prev.localFamilyRoom?.sharedGoals || [])
          .filter((fg) => fg.currentTotal > 0 && fg.catCoat)
          .map((fg) => fg.catCoat)),
      ];

      const keepNewerDate = (existing?: string, candidate?: string): string | undefined => {
        if (!existing) return candidate;
        if (!candidate) return existing;
        return candidate > existing ? candidate : existing;
      };

      const updatedCats = prev.cats.map((c) => {
        if (c.goalId !== goalId) return c;
        if (effectiveAmount <= 0) return c;

        if (!c.unlocked) {
          if (isGoalAlreadyCompleted(goal)) {
            return c;
          }
          if (!canUnlockMoreStarterCats(prev.cats)) {
            return c;
          }
          const freshCoat = pickDiverseCatCoat(c.dimension, existingUnlockedCoats);
          revealedCoatForGoal = freshCoat;
          const resolvedName =
            c.name === 'น้องแมวปริศนา'
              ? pickUniqueCatName(
                  prev.cats.map((x) => x.name),
                  prev.language
                )
              : c.name;
          const revealed: CompanionCat = {
            ...c,
            coat: freshCoat,
            name: resolvedName,
            unlocked: true,
            unlockedAt: targetDate,
            lastProgressAt: keepNewerDate(c.lastProgressAt, targetDate),
            lastFullnessDecayDate: keepNewerDate(c.lastFullnessDecayDate, targetDate),
            happiness: Math.min(100, c.happiness + 15),
            xp: c.xp + Math.round(25 * xpMult * harmonyMult),
            foodUnits: (c.foodUnits || 0) + totalCatFoodAward,
          };
          unlockedCatIds.push(revealed.id);
          return revealed;
        }

        if (c.isRunaway) {
          const returned: CompanionCat = {
            ...c,
            isRunaway: false,
            runawayAt: undefined,
            returnedAt: todayKey,
            lastProgressAt: keepNewerDate(c.lastProgressAt, targetDate),
            lastFedAt: keepNewerDate(c.lastFedAt, targetDate),
            lastFullnessDecayDate: keepNewerDate(c.lastFullnessDecayDate, todayKey),
            runawayWarningDismissedAt: undefined,
            fullness: Math.max(55, c.fullness + 45),
            happiness: Math.min(100, c.happiness + Math.round(20 * phoenixBonus)),
            bodyScore: Math.max(getCatBodyScore(c), DEFAULT_CAT_BODY_SCORE),
            xp: c.xp + catSessionXpGain,
            foodUnits: (c.foodUnits || 0) + Math.round((totalCatFoodAward + 15) * phoenixBonus),
          };
          returnedCatToCelebrate = returned;
          return returned;
        }

        return {
          ...c,
          lastProgressAt: keepNewerDate(c.lastProgressAt, targetDate),
          runawayWarningDismissedAt: isPastDateBackfill
            ? c.runawayWarningDismissedAt
            : keepNewerDate(c.runawayWarningDismissedAt, targetDate),
          happiness: earnedFreshReward ? Math.min(100, c.happiness + 4) : c.happiness,
          xp: c.xp + catSessionXpGain,
          foodUnits: (c.foodUnits || 0) + totalCatFoodAward,
        };
      });

      const finalGoals = revealedCoatForGoal
        ? updatedGoals.map((g) =>
            g.id === goalId ? { ...g, catCoat: revealedCoatForGoal as CatCoat } : g
          )
        : updatedGoals;

      if (unlockedCatIds.length === 0 && returnedCatToCelebrate) {
        setTimeout(() => setRecentlyReturnedCat(returnedCatToCelebrate), 0);
      }

      const bonusPoints =
        (earnedFreshReward
          ? Math.round((10 * xpMult + Math.round(buffedFoodDelta / 5)) * phoenixBonus)
          : 0) + unlockPointBonus;
      const sharedTreatGain = earnedFreshReward
        ? Math.round(5 * xpMult * manekiFinanceMult)
        : 0;
      const prevTotalFoodUnits = prev.cats.reduce((sum, c) => sum + (c.foodUnits || 0), 0);
      const nextTotalFoodUnits = updatedCats.reduce((sum, c) => sum + (c.foodUnits || 0), 0);
      const personalCatFoodGain = Math.max(0, nextTotalFoodUnits - prevTotalFoodUnits);
      const totalTreatsLogged = sharedTreatGain + personalCatFoodGain;
      const reachedDailyGoalNow =
        effectiveAmount > 0 &&
        prevDailyVal < Math.max(1, goal.dailyTarget) &&
        nextDailyVal >= Math.max(1, goal.dailyTarget);

      return withSecretUnlockCheck({
        ...prev,
        goals: finalGoals,
        cats: updatedCats,
        foodUnits: nextTotalFoodUnits,
        sharedTreats: (prev.sharedTreats ?? 0) + sharedTreatGain,
        weeklyBonusKeys: nextWeeklyBonusKeys,
        points: prev.points + bonusPoints,
        dailyLogs: provisionalLogs,
        ...(syncedHealthDataForGoal !== prev.healthData
          ? { healthData: syncedHealthDataForGoal }
          : {}),
        snoozedGoalsUntil: nextSnoozedGoalsUntil,
        rewardHistory:
          totalTreatsLogged > 0
            ? appendRewardLogs(prev.rewardHistory, [
                {
                  assetType: 'treats',
                  amount: totalTreatsLogged,
                  reason: willUnlockNow
                    ? `ปลดล็อกน้องแมว: ${goal.title}`
                    : reachedDailyGoalNow
                    ? `ทำเป้าหมายสำเร็จ: ${goal.title}`
                    : `เช็กอินเป้าหมาย: ${goal.title}`,
                  reasonEn: willUnlockNow
                    ? `Cat unlocked: ${goal.title}`
                    : reachedDailyGoalNow
                    ? `Goal completed: ${goal.title}`
                    : `Goal check-in: ${goal.title}`,
                  dateKey: targetDate,
                },
              ])
            : prev.rewardHistory,
        pendingUnlockCatIds: appendPendingUnlockCatIds(
          prev.pendingUnlockCatIds,
          unlockedCatIds
        ),
      });
    });
  }, [withSecretUnlockCheck]);

  const feedCat = useCallback((catId: string, portionType: FeedPortionType) => {
    const portion = FOOD_PORTIONS[portionType];
    if (!portion || portion.cost <= 0) return;
    setState((prev) => {
      const cat = prev.cats.find((c) => c.id === catId);
      if (!cat || !cat.unlocked) return prev;
      const today = getLogicalTodayKey(prev.customDayStart);

      const bondMult =
        (hasSecretBuff(prev.cats, 'secret_crystal') ? 1.1 : 1) *
        (hasSecretBuff(prev.cats, 'secret_harmony') ? 1.05 : 1);

      // Secret Cats eat from Shared Treat Points and grow Bonding Level (never hungry/chubby)
      if (cat.isSecret) {
        const currentShared = Math.max(0, prev.sharedTreats ?? 0);
        if (currentShared < portion.cost) return prev;
        const secretBondGain = Math.round(portion.xpGain * bondMult);
        const nextBondXp = (cat.bondingXp ?? 0) + secretBondGain;
        const nextBondLevel = getBondingInfo(nextBondXp).level;
        const nextCats = prev.cats.map((c) =>
          c.id === catId
            ? {
                ...c,
                xp: nextBondXp,
                bondingXp: nextBondXp,
                bondingLevel: nextBondLevel,
                fullness: 100,
                happiness: 100,
                mealsEaten: c.mealsEaten + 1,
                lastFedAt: today,
              }
            : c
        );
        const prevLog = prev.dailyLogs[today] || {
          date: today,
          goalProgress: {},
          moodTags: [],
          focusDimensions: [],
        };
        return {
          ...prev,
          sharedTreats: Math.max(0, currentShared - portion.cost),
          points: prev.points + 15,
          cats: nextCats,
          rewardHistory: appendRewardLogs(prev.rewardHistory, [
            {
              assetType: 'treats',
              amount: -portion.cost,
              reason: `ป้อนขนมให้น้อง${cat.name}`,
              reasonEn: `Fed treat to ${cat.name}`,
              dateKey: today,
            },
          ]),
          dailyLogs: {
            ...prev.dailyLogs,
            [today]: {
              ...prevLog,
              catFeedings: (prevLog.catFeedings || 0) + 1,
            },
          },
        };
      }

      // Strict goal-isolated feeding: only food earned by this cat's own goal can feed this cat
      if ((cat.foodUnits || 0) < portion.cost) return prev;

      const xpEarned = Math.round(portion.xpGain * bondMult);

      const nextFullness = Math.min(100, cat.fullness + portion.fullnessGain);
      const portionWeightMap: Record<FeedPortionType, number> = {
        snack: 0.25,
        treat: 0.5,
        meal: 1.0,
        feast: 1.8,
      };
      const bodyGainMap: Record<FeedPortionType, number> = {
        snack: 5,
        treat: 9,
        meal: 14,
        feast: 22,
      };
      const currentBodyScore = getCatBodyScore(cat);
      const extraOverfeedBonus = cat.fullness >= 80 ? 3 : 0;
      const thinRecoveryBonus = currentBodyScore < 30 ? 4 : 0;
      const nextBodyScore = Math.min(
        100,
        currentBodyScore + bodyGainMap[portionType] + extraOverfeedBonus + thinRecoveryBonus
      );
      const plumpGain =
        cat.fullness >= 68 || nextFullness >= 82
          ? portionWeightMap[portionType]
          : Math.round(portionWeightMap[portionType] * 0.4 * 100) / 100;
      const nextOverfedScore = Math.min(
        6,
        Math.round(((cat.overfedScore || 0) + plumpGain) * 100) / 100
      );

      const nextCats = prev.cats.map((c) =>
        c.id === catId
          ? {
              ...c,
              xp: c.xp + xpEarned,
              fullness: nextFullness,
              happiness: Math.min(100, c.happiness + portion.happinessGain),
              mealsEaten: c.mealsEaten + 1,
              foodUnits: Math.max(0, (c.foodUnits || 0) - portion.cost),
              overfedScore: nextOverfedScore,
              bodyScore: c.isRunaway
                ? Math.max(nextBodyScore, DEFAULT_CAT_BODY_SCORE)
                : nextBodyScore,
              isRunaway: false,
              runawayAt: undefined,
              returnedAt: c.isRunaway ? today : c.returnedAt,
              runawayWarningDismissedAt: undefined,
              lastFedAt: today,
              lastFullnessDecayDate: today,
            }
          : c
      );

      const prevLog = prev.dailyLogs[today] || {
        date: today,
        goalProgress: {},
        moodTags: [],
        focusDimensions: [],
      };
      return {
        ...prev,
        foodUnits: nextCats.reduce((sum, c) => sum + (c.foodUnits || 0), 0),
        points: prev.points + 15,
        cats: nextCats,
        rewardHistory: appendRewardLogs(prev.rewardHistory, [
          {
            assetType: 'treats',
            amount: -portion.cost,
            reason: `ป้อนขนม/อาหารให้น้อง${cat.name}`,
            reasonEn: `Fed ${cat.name}`,
            dateKey: today,
          },
        ]),
        dailyLogs: {
          ...prev.dailyLogs,
          [today]: {
            ...prevLog,
            catFeedings: (prevLog.catFeedings || 0) + 1,
          },
        },
      };
    });
  }, []);

  const dismissRunawayAlert = useCallback((catId: string) => {
    setState((prev) => {
      const today = getLogicalTodayKey(prev.customDayStart);
      return {
        ...prev,
        cats: prev.cats.map((c) =>
          c.id === catId ? { ...c, runawayWarningDismissedAt: today } : c
        ),
      };
    });
  }, []);

  const welcomeAllCatsBack = useCallback(() => {
    setState((prev) => {
      const today = getLogicalTodayKey(prev.customDayStart);
      return {
        ...prev,
        cats: prev.cats.map((c) => {
          if (!c.unlocked || c.inHallOfFame || c.archivedRetired) return c;
          const validRoomPos =
            c.roomPos &&
            Number.isFinite(c.roomPos.xPercent) &&
            c.roomPos.xPercent >= 5 &&
            c.roomPos.xPercent <= 95
              ? c.roomPos
              : undefined;
          return {
            ...c,
            isRunaway: false,
            runawayAt: undefined,
            returnedAt: c.isRunaway ? today : c.returnedAt,
            runawayWarningDismissedAt: today,
            happiness: Math.min(100, Math.max(c.happiness || 60, 62) + 12),
            fullness: Math.max(c.fullness || 0, 65),
            bodyScore: c.isRunaway
              ? Math.max(getCatBodyScore(c), DEFAULT_CAT_BODY_SCORE)
              : Math.max(getCatBodyScore(c), 45),
            lastFedAt: today,
            lastProgressAt: c.isRunaway
              ? c.lastProgressAt && c.lastProgressAt > today
                ? c.lastProgressAt
                : today
              : c.lastProgressAt,
            lastFullnessDecayDate: today,
            roomPos: validRoomPos,
          };
        }),
      };
    });
  }, []);

  const challengeGoalUpgrade = useCallback((goalId: string, multiplier = 1.25) => {
    setState((prev) => {
      const today = getLogicalTodayKey(prev.customDayStart);
      const targetGoal = prev.goals.find((g) => g.id === goalId);
      if (!targetGoal) return prev;

      const bump = (val: number) => Math.max(val + 1, Math.ceil(val * multiplier));
      const spec = getGoalTargetSpec(targetGoal);
      const nextCanonical = bump(spec.targetAmount);
      const nextDaily =
        spec.periodKind === 'day' ? nextCanonical : bump(targetGoal.dailyTarget);
      const nextPeriod =
        targetGoal.trackingMode === 'cumulative' ? undefined : nextCanonical;
      const nextWeekly =
        spec.periodKind === 'day'
          ? nextCanonical * 7
          : spec.periodKind === 'week'
          ? nextCanonical
          : spec.periodKind === 'month'
          ? Math.max(1, Math.ceil(nextCanonical / 4))
          : targetGoal.weeklyTarget
          ? bump(targetGoal.weeklyTarget)
          : undefined;
      const nextMonthly =
        spec.periodKind === 'day'
          ? nextCanonical * 30
          : spec.periodKind === 'week'
          ? nextCanonical * 4
          : spec.periodKind === 'month'
          ? nextCanonical
          : targetGoal.monthlyTarget
          ? bump(targetGoal.monthlyTarget)
          : undefined;
      const nextTotal =
        spec.periodKind === 'day' && targetGoal.horizon === 'month'
          ? nextCanonical * 30
          : Math.max(nextCanonical, bump(targetGoal.totalTarget));
      const nextYearly = targetGoal.yearlyTarget ? bump(targetGoal.yearlyTarget) : undefined;

      const updatedGoals = prev.goals.map((g) => {
        if (g.id !== goalId) return g;
        const upgradedGoal = {
          ...g,
          dailyTarget: nextDaily,
          periodTarget: nextPeriod,
          totalTarget: nextTotal,
          weeklyTarget: nextWeekly,
          monthlyTarget: nextMonthly,
          yearlyTarget: nextYearly,
          lastScaledAt: today,
          coachDismissedDate: today,
        };
        return {
          ...upgradedGoal,
          rewardUnitLabel:
            prev.language === 'en'
              ? `Complete ${formatGoalFrequencyTarget(upgradedGoal, true)} to earn food for ${CAT_COATS[g.catCoat].nameEn}`
              : `ทำครบ ${formatGoalFrequencyTarget(upgradedGoal, false)} รับอาหารให้${CAT_COATS[g.catCoat].nameTh}`,
        };
      });

      const updatedCats = prev.cats.map((c) =>
        c.goalId === goalId
          ? {
              ...c,
              overfedScore: 0,
              fullness: Math.min(c.fullness, 72),
              happiness: Math.min(100, c.happiness + 10),
              challengeDismissedAt: today,
            }
          : c
      );

      return {
        ...prev,
        goals: updatedGoals,
        cats: updatedCats,
        points: prev.points + 25,
      };
    });
  }, []);

  const dismissChubbyChallenge = useCallback((catId: string) => {
    setState((prev) => {
      const today = getLogicalTodayKey(prev.customDayStart);
      return {
        ...prev,
        cats: prev.cats.map((c) =>
          c.id === catId ? { ...c, challengeDismissedAt: today } : c
        ),
      };
    });
  }, []);

  const scaleGoalTarget = useCallback(
    (goalId: string, mode: 'up' | 'down' | 'mini_today') => {
      setState((prev) => {
        const today = getLogicalTodayKey(prev.customDayStart);
        const targetGoal = prev.goals.find((g) => g.id === goalId);
        if (!targetGoal) return prev;

        if (mode === 'mini_today') {
          return {
            ...prev,
            goals: prev.goals.map((g) =>
              g.id === goalId
                ? { ...g, miniHabitModeDate: today, coachDismissedDate: today }
                : g
            ),
          };
        }

        const factor = mode === 'up' ? 1.2 : 0.8;
        const adjust = (val: number) => {
          if (mode === 'up') return Math.max(val + 1, Math.ceil(val * factor));
          return Math.max(1, Math.min(val - 1, Math.floor(val * factor)));
        };

        const spec = getGoalTargetSpec(targetGoal);
        const nextCanonical = adjust(spec.targetAmount);
        const nextDaily =
          spec.periodKind === 'day' ? nextCanonical : adjust(targetGoal.dailyTarget);
        const nextPeriod =
          targetGoal.trackingMode === 'cumulative' ? undefined : nextCanonical;
        const nextWeekly =
          spec.periodKind === 'day'
            ? nextCanonical * 7
            : spec.periodKind === 'week'
            ? nextCanonical
            : spec.periodKind === 'month'
            ? Math.max(1, Math.ceil(nextCanonical / 4))
            : targetGoal.weeklyTarget
            ? adjust(targetGoal.weeklyTarget)
            : undefined;
        const nextMonthly =
          spec.periodKind === 'day'
            ? nextCanonical * 30
            : spec.periodKind === 'week'
            ? nextCanonical * 4
            : spec.periodKind === 'month'
            ? nextCanonical
            : targetGoal.monthlyTarget
            ? adjust(targetGoal.monthlyTarget)
            : undefined;
        const nextTotal =
          spec.periodKind === 'day' && targetGoal.horizon === 'month'
            ? nextCanonical * 30
            : Math.max(nextCanonical, adjust(targetGoal.totalTarget));
        const nextYearly = targetGoal.yearlyTarget ? adjust(targetGoal.yearlyTarget) : undefined;

        let nextDailyLogs = prev.dailyLogs;
        const nextGoals = prev.goals.map((g) => {
          if (g.id !== goalId) return g;
          const scaledGoal: Goal = {
            ...g,
            dailyTarget: nextDaily,
            periodTarget: nextPeriod,
            totalTarget: nextTotal,
            weeklyTarget: nextWeekly,
            monthlyTarget: nextMonthly,
            yearlyTarget: nextYearly,
            lastScaledAt: today,
            coachDismissedDate: today,
          };
          const scaledWithLabels: Goal = {
            ...scaledGoal,
            rewardUnitLabel:
              prev.language === 'en'
                ? `Complete ${formatGoalFrequencyTarget(scaledGoal, true)} to earn food for ${CAT_COATS[g.catCoat].nameEn}`
                : `ทำครบ ${formatGoalFrequencyTarget(scaledGoal, false)} รับอาหารให้${CAT_COATS[g.catCoat].nameTh}`,
          };
          const preserved = preserveGoalHistoryOnChange(g, scaledWithLabels, nextDailyLogs, today);
          nextDailyLogs = preserved.dailyLogs;
          return preserved.goal;
        });

        return {
          ...prev,
          goals: nextGoals,
          dailyLogs: nextDailyLogs,
        };
      });
    },
    []
  );

  const dismissGoalCoach = useCallback((goalId: string) => {
    setState((prev) => {
      const today = getLogicalTodayKey(prev.customDayStart);
      return {
        ...prev,
        goals: prev.goals.map((g) =>
          g.id === goalId ? { ...g, coachDismissedDate: today } : g
        ),
      };
    });
  }, []);

  const addCustomActivity = useCallback(
    (item: Omit<CustomActivityItem, 'id'>): CustomActivityItem | null => {
      const cleanLabel = item.labelTh.trim();
      if (!cleanLabel) return null;
      const newActivity: CustomActivityItem = {
        id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        emoji: item.emoji || '✨',
        labelTh: cleanLabel,
        category: item.category,
      };
      setState((prev) => ({
        ...prev,
        customActivities: [...(prev.customActivities || []), newActivity],
      }));
      return newActivity;
    },
    []
  );

  const deleteCustomActivity = useCallback((activityId: string) => {
    setState((prev) => ({
      ...prev,
      customActivities: (prev.customActivities || []).filter((a) => a.id !== activityId),
    }));
  }, []);

  const buyCatRoomItem = useCallback((itemId: string): boolean => {
    const shopItem = CAT_ROOM_SHOP_MAP[itemId];
    if (!shopItem) return false;
    const dedicatedScene = getItemDedicatedScene(itemId);
    const requiredUnlockedCats =
      dedicatedScene === 'bedroom'
        ? CAT_BEDROOM_UNLOCK_THRESHOLD
        : dedicatedScene === 'garden'
        ? CAT_GARDEN_UNLOCK_THRESHOLD
        : dedicatedScene === 'study'
        ? CAT_STUDY_UNLOCK_THRESHOLD
        : 0;
    let purchased = false;
    setState((prev) => {
      const owned = prev.ownedCatRoomItems || [];
      if (owned.includes(itemId)) return prev;
      const unlockedPersonalCount = prev.cats.filter((c) => c.unlocked).length;
      if (unlockedPersonalCount < requiredUnlockedCats) return prev;
      const earnedCoins = computeMilestones(prev).totalCoinsEarned;
      const spentCoins = owned.reduce((sum, id) => sum + (CAT_ROOM_SHOP_MAP[id]?.priceCoins || 0), 0);
      const availableCoins = Math.max(0, earnedCoins - spentCoins);
      if (availableCoins < shopItem.priceCoins) return prev;
      purchased = true;
      const placed = prev.placedCatRoomItems || [];
      const todayKey = getLogicalTodayKey(prev.customDayStart);
      return {
        ...prev,
        ownedCatRoomItems: [...owned, itemId],
        placedCatRoomItems: placed.includes(itemId) ? placed : [...placed, itemId],
        rewardHistory: appendRewardLogs(prev.rewardHistory, [
          {
            assetType: 'coins',
            amount: -shopItem.priceCoins,
            reason: `ซื้อของแต่งบ้านแมว: ${shopItem.nameTh}`,
            reasonEn: `Bought decor: ${shopItem.nameEn}`,
            dateKey: todayKey,
          },
        ]),
      };
    });
    return purchased;
  }, []);

  const togglePlaceCatRoomItem = useCallback((itemId: string) => {
    setState((prev) => {
      const owned = prev.ownedCatRoomItems || [];
      if (!owned.includes(itemId)) return prev;
      const placed = prev.placedCatRoomItems || [];
      const isPlaced = placed.includes(itemId);
      return {
        ...prev,
        placedCatRoomItems: isPlaced
          ? placed.filter((id) => id !== itemId)
          : [...placed, itemId],
      };
    });
  }, []);

  const togglePlaceCatParkItem = useCallback((itemId: string) => {
    setState((prev) => {
      const owned = prev.ownedCatRoomItems || [];
      if (!owned.includes(itemId)) return prev;
      const placed = prev.placedParkItems || [];
      const isPlaced = placed.includes(itemId);
      if (!isPlaced && placed.length >= 5) {
        return prev;
      }
      return {
        ...prev,
        placedParkItems: isPlaced
          ? placed.filter((id) => id !== itemId)
          : [...placed, itemId],
      };
    });
  }, []);

  const petCat = useCallback((catId: string) => {
    setState((prev) => {
      const shadowMult = hasSecretBuff(prev.cats, 'secret_shadow') ? 1.15 : 1;
      const bondMult =
        (hasSecretBuff(prev.cats, 'secret_crystal') ? 1.1 : 1) *
        (hasSecretBuff(prev.cats, 'secret_harmony') ? 1.05 : 1);
      const happyGain = Math.round(8 * shadowMult);
      const xpGain = bondMult > 1 ? Math.max(2, Math.ceil(2 * bondMult)) : 2;
      const bondGain = Math.round(6 * shadowMult * bondMult);

      const nextState: AppState = {
        ...prev,
        totalCatPets: (prev.totalCatPets ?? 0) + 1,
        points: prev.points + 2,
        cats: prev.cats.map((c) => {
          if (c.id !== catId || !c.unlocked) return c;
          if (c.isSecret) {
            const nextBondXp = (c.bondingXp ?? 0) + bondGain;
            return {
              ...c,
              xp: nextBondXp,
              fullness: 100,
              happiness: 100,
              bondingXp: nextBondXp,
              bondingLevel: getBondingInfo(nextBondXp).level,
            };
          }
          return {
            ...c,
            happiness: Math.min(100, c.happiness + happyGain),
            xp: c.fullness >= 20 ? c.xp + xpGain : c.xp,
          };
        }),
      };
      return withSecretUnlockCheck(nextState);
    });
  }, [withSecretUnlockCheck]);

  const playWithCat = useCallback(
    (catId: string) => {
      setState((prev) => {
        const today = getLogicalTodayKey(prev.customDayStart);
        const shadowMult = hasSecretBuff(prev.cats, 'secret_shadow') ? 1.15 : 1;
        const bondMult =
          (hasSecretBuff(prev.cats, 'secret_crystal') ? 1.1 : 1) *
          (hasSecretBuff(prev.cats, 'secret_harmony') ? 1.05 : 1);
        const happyGain = Math.round(10 * shadowMult);
        const xpGain = bondMult > 1 ? Math.max(3, Math.ceil(3 * bondMult)) : 3;
        const bondGain = Math.round(8 * shadowMult * bondMult);

        const nextState: AppState = {
          ...prev,
          totalCatPets: (prev.totalCatPets ?? 0) + 1,
          points: prev.points + 3,
          cats: prev.cats.map((c) => {
            if (c.id !== catId || !c.unlocked || c.isRunaway) return c;
            if (c.isSecret) {
              const nextBondXp = (c.bondingXp ?? 0) + bondGain;
              return {
                ...c,
                xp: nextBondXp,
                fullness: 100,
                happiness: 100,
                bodyScore: DEFAULT_CAT_BODY_SCORE,
                bondingXp: nextBondXp,
                bondingLevel: getBondingInfo(nextBondXp).level,
                lastPlayedAt: today,
              };
            }
            const currentScore = getCatBodyScore(c);
            let nextBodyScore = currentScore;
            if (currentScore > 75) {
              nextBodyScore = Math.max(35, currentScore - 10);
            } else if (currentScore > 40) {
              nextBodyScore = Math.max(35, currentScore - 8);
            } else if (currentScore >= 30) {
              nextBodyScore = Math.max(30, currentScore - 3);
            }
            const nextOverfed = Math.max(
              0,
              Math.round(((c.overfedScore || 0) - 0.8) * 100) / 100
            );
            const nextFullness =
              c.fullness > 32 ? Math.max(28, c.fullness - 4) : c.fullness;

            return {
              ...c,
              happiness: Math.min(100, c.happiness + happyGain),
              xp: c.xp + xpGain,
              fullness: nextFullness,
              bodyScore: nextBodyScore,
              overfedScore: nextOverfed,
              lastPlayedAt: today,
            };
          }),
        };
        return withSecretUnlockCheck(nextState);
      });
    },
    [withSecretUnlockCheck]
  );

  const renameCat = useCallback((catId: string, name: string) => {
    const clean = name.trim();
    if (!clean) return;
    setState((prev) => ({
      ...prev,
      cats: prev.cats.map((c) => (c.id === catId ? { ...c, name: clean } : c)),
    }));
  }, []);

  const moveCatPosition = useCallback(
    (
      catId: string,
      scene: 'room' | 'bedroom' | 'garden' | 'study',
      xPercent: number,
      bottomPercent: number
    ) => {
      const clampedX = Math.min(92, Math.max(8, Math.round(xPercent * 10) / 10));
      const clampedBottomPct = Math.min(20, Math.max(3, Math.round(bottomPercent * 10) / 10));
      const posPayload = {
        xPercent: clampedX,
        bottomPx: Math.round(clampedBottomPct * 3),
        bottomPercent: clampedBottomPct,
      };
      setState((prev) => ({
        ...prev,
        cats: prev.cats.map((c) =>
          c.id === catId
            ? scene === 'garden'
              ? { ...c, gardenPos: posPayload }
              : scene === 'bedroom'
              ? { ...c, bedroomPos: posPayload }
              : scene === 'study'
              ? { ...c, studyPos: posPayload }
              : { ...c, roomPos: posPayload }
            : c
        ),
      }));
    },
    []
  );

  const resetCatPositions = useCallback((scene: 'room' | 'bedroom' | 'garden' | 'study') => {
    setState((prev) => ({
      ...prev,
      cats: prev.cats.map((c) =>
        scene === 'garden'
          ? { ...c, gardenPos: undefined }
          : scene === 'bedroom'
          ? { ...c, bedroomPos: undefined }
          : scene === 'study'
          ? { ...c, studyPos: undefined }
          : { ...c, roomPos: undefined }
      ),
    }));
  }, []);

  const assignCatScene = useCallback(
    (catId: string, targetScene: 'room' | 'bedroom' | 'garden' | 'study') => {
      const MAX_SCENE_CATS = 6;
      const now = Date.now();
      setState((prev) => {
        const hasPosLock = (c: CompanionCat, s: 'room' | 'bedroom' | 'garden' | 'study') =>
          Boolean(
            s === 'garden'
              ? c.gardenPos
              : s === 'bedroom'
              ? c.bedroomPos
              : s === 'study'
              ? c.studyPos
              : c.roomPos
          );

        const activeInTarget = prev.cats.filter(
          (c) =>
            c.id !== catId &&
            !c.inHallOfFame &&
            !c.archivedRetired &&
            c.preferredScene === targetScene
        );

        let bumpedCatId: string | null = null;
        if (activeInTarget.length >= MAX_SCENE_CATS) {
          // Prefer bumping a cat that does NOT have a locked custom position in targetScene
          const unlockedCandidates = activeInTarget
            .filter((c) => !hasPosLock(c, targetScene))
            .sort((a, b) => (a.preferredSceneUpdatedAt || 0) - (b.preferredSceneUpdatedAt || 0));
          const fallbackCandidates = [...activeInTarget].sort(
            (a, b) => (a.preferredSceneUpdatedAt || 0) - (b.preferredSceneUpdatedAt || 0)
          );
          bumpedCatId = (unlockedCandidates[0] || fallbackCandidates[0])?.id || null;
        }

        return {
          ...prev,
          cats: prev.cats.map((c) => {
            if (c.id === catId) {
              return {
                ...c,
                preferredScene: targetScene,
                preferredSceneUpdatedAt: now,
              };
            }
            if (bumpedCatId && c.id === bumpedCatId) {
              return {
                ...c,
                preferredScene: undefined,
              };
            }
            return c;
          }),
        };
      });
    },
    []
  );

  const dismissGoalCompletionAlert = useCallback((goalId: string, permanent = false) => {
    setState((prev) => {
      const today = getLogicalTodayKey(prev.customDayStart);
      return {
        ...prev,
        goals: prev.goals.map((g) =>
          g.id === goalId
            ? {
                ...g,
                completionAlertDismissedAt: today,
                ...(permanent ? { completionAlertPermanentlyDismissed: true } : {}),
              }
            : g
        ),
      };
    });
  }, []);

  const renewGoalAndLevelUp = useCallback(
    (
      goalId: string,
      opts?: {
        addDays?: number;
        multiplier?: number;
        customTotalTarget?: number;
        customDailyTarget?: number;
        customTargetDate?: string;
      }
    ) => {
      setState((prev) => {
        const today = getLogicalTodayKey(prev.customDayStart);
        const goal = prev.goals.find((g) => g.id === goalId);
        if (!goal) return prev;

        const addDays = opts?.addDays ?? (goal.horizon === 'week' ? 7 : goal.horizon === 'year' ? 365 : 30);
        const nextDateObj = getLogicalTodayDate(prev.customDayStart);
        nextDateObj.setDate(nextDateObj.getDate() + addDays);
        const nextTargetDate = opts?.customTargetDate || formatLocalDateKey(nextDateObj);

        const mult = opts?.multiplier ?? 1.25;
        const baseForTotal = Math.max(goal.totalTarget, goal.currentProgress);
        const nextTotal =
          opts?.customTotalTarget && opts.customTotalTarget > goal.currentProgress
            ? opts.customTotalTarget
            : Math.max(baseForTotal + Math.max(1, goal.dailyTarget), Math.ceil(baseForTotal * mult));
        const nextDaily =
          opts?.customDailyTarget && opts.customDailyTarget >= 1
            ? opts.customDailyTarget
            : Math.max(goal.dailyTarget + (mult > 1 ? 1 : 0), Math.ceil(goal.dailyTarget * mult));

        return {
          ...prev,
          goals: prev.goals.map((g) =>
            g.id === goalId
              ? {
                  ...g,
                  targetDate: nextTargetDate,
                  totalTarget: nextTotal,
                  dailyTarget: nextDaily,
                  weeklyTarget: g.weeklyTarget ? Math.max(g.weeklyTarget, nextDaily * (g.daysPerWeek || 7)) : undefined,
                  monthlyTarget: g.monthlyTarget ? Math.max(g.monthlyTarget, nextDaily * 30) : undefined,
                  trackingEnded: false,
                  completedAt: undefined,
                  completionOutcome: undefined,
                  completionAlertDismissedAt: today,
                  completionAlertPermanentlyDismissed: undefined,
                  coachDismissedDate: today,
                  lastScaledAt: today,
                  rewardUnitLabel:
                    prev.language === 'en'
                      ? `Complete ${nextDaily.toLocaleString('en-US')} ${g.unit}/day to earn food for ${CAT_COATS[g.catCoat].nameEn}`
                      : `ทำครบ ${nextDaily.toLocaleString('th-TH')} ${g.unit}/วัน รับอาหารให้${CAT_COATS[g.catCoat].nameTh}`,
                }
              : g
          ),
          cats: prev.cats.map((c) =>
            c.goalId === goalId
              ? {
                  ...c,
                  inHallOfFame: false,
                  archivedRetired: false,
                  overfedScore: 0,
                  challengeDismissedAt: today,
                  runawayWarningDismissedAt: today,
                  happiness: Math.min(100, c.happiness + 12),
                  lastProgressAt: today,
                }
              : c
          ),
          points: prev.points + 30,
        };
      });
    },
    []
  );

  const concludeGoalAndArchiveCat = useCallback(
    (
      goalId: string
    ): { outcome: 'hall_of_fame' | 'retired_ineligible'; catName: string; progressPct: number } | null => {
      let result: {
        outcome: 'hall_of_fame' | 'retired_ineligible';
        catName: string;
        progressPct: number;
      } | null = null;

      setState((prev) => {
        const today = getLogicalTodayKey(prev.customDayStart);
        const goal = prev.goals.find((g) => g.id === goalId);
        if (!goal) return prev;
        const linkedCat = prev.cats.find((c) => c.goalId === goalId);
        const eligibility = getHallOfFameEligibility(goal, linkedCat, today, {
          isRestDay: Boolean(prev.dailyLogs[today]?.restDay),
          dailyLogs: prev.dailyLogs,
        });
        const outcome: 'hall_of_fame' | 'retired_ineligible' = eligibility.eligible
          ? 'hall_of_fame'
          : 'retired_ineligible';

        result = {
          outcome,
          catName: linkedCat?.name || CAT_COATS[goal.catCoat].defaultNameTh,
          progressPct: eligibility.progressPct,
        };

        return {
          ...prev,
          goals: prev.goals.map((g) =>
            g.id === goalId
              ? {
                  ...g,
                  trackingEnded: true,
                  completedAt: today,
                  completionOutcome: outcome,
                  completionAlertDismissedAt: today,
                }
              : g
          ),
          cats: prev.cats.map((c) =>
            c.goalId === goalId
              ? outcome === 'hall_of_fame'
                ? {
                    ...c,
                    inHallOfFame: true,
                    archivedRetired: false,
                    isRunaway: false,
                    hallOfFameAt: today,
                    hallOfFameGoalTitle: goal.title,
                    hallOfFameFinalPct: eligibility.progressPct,
                    happiness: 100,
                    xp: c.xp + 40,
                  }
                : {
                    ...c,
                    inHallOfFame: false,
                    archivedRetired: true,
                    hallOfFameGoalTitle: goal.title,
                    hallOfFameFinalPct: eligibility.progressPct,
                  }
              : c
          ),
          points: prev.points + (outcome === 'hall_of_fame' ? 50 : 0),
          sharedTreats: (prev.sharedTreats ?? 0) + (outcome === 'hall_of_fame' ? 20 : 0),
          rewardHistory:
            outcome === 'hall_of_fame'
              ? appendRewardLogs(prev.rewardHistory, [
                  {
                    assetType: 'treats',
                    amount: 20,
                    reason: `ทำเป้าหมายสำเร็จ: ${goal.title}`,
                    reasonEn: `Goal completed: ${goal.title}`,
                    dateKey: today,
                  },
                ])
              : prev.rewardHistory,
        };
      });
      // Evaluate Secret Cat unlocks after Hall of Fame graduation
      setState((curr) => withSecretUnlockCheck(curr));

      return result;
    },
    [withSecretUnlockCheck]
  );

  const addBuJoEntry = useCallback(
    (entry: Omit<BuJoEntry, 'id' | 'createdAt' | 'status'>) => {
      const today = getLogicalTodayKey();
      const rawFolderName = entry.folder?.trim() || 'หน้าหลัก';
      const folderName =
        rawFolderName === 'คอลเลกชัน & รีวิว' || rawFolderName === 'Collection & Reviews'
          ? 'คลังของสะสม'
          : rawFolderName === 'สุขภาพและความดัน'
          ? 'สุขภาพ'
          : rawFolderName;
      const detectedMealPeriod =
        entry.type === 'meal'
          ? detectMealPeriod(entry.content, entry.mealPeriod)
          : entry.mealPeriod;
      const validExpenseAmount =
        entry.expenseAmount && Number.isFinite(entry.expenseAmount) && entry.expenseAmount > 0
          ? entry.expenseAmount
          : undefined;
      const resolvedExpenseCategory = validExpenseAmount
        ? entry.expenseCategory ||
          inferDefaultExpenseCategory({
            type: entry.type,
            folder: folderName,
            topic: entry.topic,
            content: entry.content,
          })
        : undefined;

      const explicitTags = Array.isArray(entry.tags)
        ? Array.from(
            new Set(entry.tags.map((t) => t.trim().replace(/^#+/, '')).filter(Boolean))
          )
        : [];

      const cleanedTags =
        explicitTags.length > 0
          ? explicitTags
          : inferAutoTags({
              type: entry.type,
              topic: entry.topic,
              folder: folderName,
              content: entry.content,
              mealPeriod: detectedMealPeriod,
              existingTags: entry.tags,
              expenseAmount: validExpenseAmount,
            });

      const linkedTxId = validExpenseAmount
        ? `tx-note-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
        : undefined;

      const newEntry: BuJoEntry = {
        ...entry,
        folder: folderName,
        mealPeriod: detectedMealPeriod,
        expenseAmount: validExpenseAmount,
        expenseCategory: resolvedExpenseCategory,
        linkedTransactionId: linkedTxId,
        tags: cleanedTags.length > 0 ? cleanedTags : undefined,
        reminderDate: entry.reminderEnabled
          ? entry.reminderDate || entry.date
          : undefined,
        reminderTime: entry.reminderEnabled ? entry.reminderTime : undefined,
        remindBeforeMinutes: entry.reminderEnabled ? entry.remindBeforeMinutes : undefined,
        recurrenceFreq:
          entry.reminderEnabled && entry.recurrenceFreq && entry.recurrenceFreq !== 'none'
            ? entry.recurrenceFreq
            : undefined,
        recurrenceWeekdays:
          entry.reminderEnabled && entry.recurrenceFreq === 'weekly'
            ? entry.recurrenceWeekdays
            : undefined,
        recurrenceEndType:
          entry.reminderEnabled && entry.recurrenceFreq && entry.recurrenceFreq !== 'none'
            ? entry.recurrenceEndType
            : undefined,
        recurrenceCount:
          entry.reminderEnabled &&
          entry.recurrenceFreq &&
          entry.recurrenceFreq !== 'none' &&
          entry.recurrenceEndType === 'count'
            ? entry.recurrenceCount
            : undefined,
        recurrenceUntil:
          entry.reminderEnabled &&
          entry.recurrenceFreq &&
          entry.recurrenceFreq !== 'none' &&
          entry.recurrenceEndType === 'until'
            ? entry.recurrenceUntil
            : undefined,
        time: entry.reminderEnabled ? entry.time || entry.reminderTime : entry.time,
        id: `bujo-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        status: 'open',
        createdAt: today,
      };

      setState((prev) => {
        const autoTx: FinanceTransaction | null =
          validExpenseAmount && linkedTxId
            ? {
                id: linkedTxId,
                date: entry.date || today,
                type: 'expense',
                amount: validExpenseAmount,
                category: resolvedExpenseCategory || 'ค่าใช้จ่ายทั่วไป',
                note: entry.content,
              }
            : null;

        const entryDateKey = entry.date || today;
        const entryHaystack = `${entry.topic || ''} ${folderName} ${entry.content || ''} ${cleanedTags.join(' ')}`;
        const isNoSpendNote = !validExpenseAmount && isNoSpendingEntryText(entryHaystack);
        const isAutoHealthSummaryNote = cleanedTags.includes(HEALTH_DIARY_NOTE_TAG);

        let workingState: AppState = {
          ...prev,
          bujoEntries: [newEntry, ...prev.bujoEntries],
          transactions: autoTx ? [autoTx, ...prev.transactions] : prev.transactions,
          customTopics: prev.customTopics.includes(entry.topic)
            ? prev.customTopics
            : [...prev.customTopics, entry.topic],
          customFolders: prev.customFolders.includes(folderName)
            ? prev.customFolders
            : [...prev.customFolders, folderName],
          customTags: Array.from(
            new Set([...(prev.customTags || DEFAULT_JOURNAL_TAGS), ...cleanedTags])
          ),
          points: prev.points + 5,
          sharedTreats: (prev.sharedTreats ?? 0) + 10,
          rewardHistory: appendRewardLogs(prev.rewardHistory, [
            {
              assetType: 'treats',
              amount: 10,
              reason: 'จดบันทึกประจำวัน',
              reasonEn: 'Journal note',
              dateKey: entryDateKey,
            },
          ]),
        };

        if (isNoSpendNote) {
          const existingDay = workingState.dailyLogs[entryDateKey] || {
            date: entryDateKey,
            goalProgress: {},
            moodTags: [],
            focusDimensions: [],
          };
          workingState = {
            ...workingState,
            dailyLogs: {
              ...workingState.dailyLogs,
              [entryDateKey]: {
                ...existingDay,
                noSpendingDay: true,
              },
            },
          };
        }

        const firedEvents: AutoLinkNotification[] = [];
        if (validExpenseAmount) {
          const finLink = applySmartAutoLink(workingState, entryDateKey, 'finance_log');
          workingState = finLink.nextState;
          firedEvents.push(...finLink.triggered);
        }
        if (isNoSpendNote) {
          const noSpendLink = applySmartAutoLink(workingState, entryDateKey, 'no_spending');
          workingState = noSpendLink.nextState;
          firedEvents.push(...noSpendLink.triggered);
        }
        if (entry.type === 'dream') {
          const dreamLink = applySmartAutoLink(workingState, entryDateKey, 'dream_log');
          workingState = dreamLink.nextState;
          firedEvents.push(...dreamLink.triggered);
        } else if (
          (entry.type === 'note' || entry.type === 'article') &&
          !isAutoHealthSummaryNote
        ) {
          const journalLink = applySmartAutoLink(workingState, entryDateKey, 'journal_diary');
          workingState = journalLink.nextState;
          firedEvents.push(...journalLink.triggered);
        }

        if (firedEvents.length > 0) {
          const latest = firedEvents[0];
          setTimeout(() => setLastAutoLinkEvent(latest), 0);
        }

        return withSecretUnlockCheck(workingState);
      });
      return newEntry;
    },
    [withSecretUnlockCheck]
  );

  const updateBuJoEntry = useCallback(
    (
      id: string,
      patch: Partial<
        Pick<
          BuJoEntry,
          | 'title'
          | 'content'
          | 'contentHtml'
          | 'type'
          | 'date'
          | 'topic'
          | 'tags'
          | 'folder'
          | 'pinned'
          | 'images'
          | 'imageWidths'
          | 'migratedFromDate'
          | 'time'
          | 'reminderEnabled'
          | 'reminderDate'
          | 'reminderTime'
          | 'remindBeforeMinutes'
          | 'recurrenceFreq'
          | 'recurrenceWeekdays'
          | 'recurrenceEndType'
          | 'recurrenceCount'
          | 'recurrenceUntil'
          | 'completedDates'
          | 'dimension'
          | 'mealPeriod'
          | 'expenseAmount'
          | 'expenseCategory'
          | 'customProps'
        >
      >
    ) => {
      setState((prev) => {
        const existing = prev.bujoEntries.find((e) => e.id === id);
        const rawNextFolder = patch.folder?.trim();
        const nextFolder =
          rawNextFolder === 'คอลเลกชัน & รีวิว' || rawNextFolder === 'Collection & Reviews'
            ? 'คลังของสะสม'
            : rawNextFolder === 'สุขภาพและความดัน'
            ? 'สุขภาพ'
            : rawNextFolder;
        const cleanedTags = patch.tags
          ? Array.from(new Set(patch.tags.map((t) => t.trim().replace(/^#/, '')).filter(Boolean)))
          : undefined;
        const nextPatchBase = {
          ...patch,
          ...(nextFolder !== undefined ? { folder: nextFolder } : {}),
          ...(cleanedTags !== undefined ? { tags: cleanedTags } : {}),
        };

        // Full two-way relation sync for linked expense (create / update / remove in Finance & Reports)
        const prevAmt = existing?.expenseAmount || 0;
        const nextAmt =
          patch.expenseAmount !== undefined
            ? Number.isFinite(patch.expenseAmount) && patch.expenseAmount > 0
              ? patch.expenseAmount
              : 0
            : prevAmt;

        let nextTransactions = prev.transactions;
        let nextLinkedTxId: string | undefined = existing?.linkedTransactionId;
        let newlyCreatedTxDate: string | null = null;

        if (existing) {
          const matchedTx =
            (existing.linkedTransactionId
              ? prev.transactions.find((tx) => tx.id === existing.linkedTransactionId)
              : undefined) ||
            (prevAmt > 0
              ? prev.transactions.find(
                  (tx) =>
                    tx.type === 'expense' &&
                    tx.date === existing.date &&
                    tx.amount === prevAmt &&
                    tx.note === existing.content
                )
              : undefined);

          const resolvedDate =
            patch.date || existing.date || getLogicalTodayKey(prev.customDayStart);
          const resolvedNote = patch.content !== undefined ? patch.content : existing.content;
          const resolvedCat =
            patch.expenseCategory ||
            existing.expenseCategory ||
            inferDefaultExpenseCategory({
              type: patch.type || existing.type,
              folder: nextFolder || existing.folder,
              topic: patch.topic || existing.topic,
              content: resolvedNote,
            });

          if (nextAmt > 0) {
            if (matchedTx) {
              nextLinkedTxId = matchedTx.id;
              nextTransactions = prev.transactions.map((tx) =>
                tx.id === matchedTx.id
                  ? {
                      ...tx,
                      date: resolvedDate,
                      amount: nextAmt,
                      category: resolvedCat,
                      note: resolvedNote,
                    }
                  : tx
              );
            } else {
              const newTxId = `tx-edit-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
              const autoTx: FinanceTransaction = {
                id: newTxId,
                date: resolvedDate,
                type: 'expense',
                amount: nextAmt,
                category: resolvedCat,
                note: resolvedNote,
              };
              nextLinkedTxId = newTxId;
              nextTransactions = [autoTx, ...prev.transactions];
              newlyCreatedTxDate = resolvedDate;
            }
          } else if (patch.expenseAmount !== undefined) {
            // User explicitly cleared the linked expense
            if (matchedTx) {
              nextTransactions = prev.transactions.filter((tx) => tx.id !== matchedTx.id);
            }
            nextLinkedTxId = undefined;
          }
        }

        const nextPatch = {
          ...nextPatchBase,
          ...(patch.expenseAmount !== undefined
            ? {
                expenseAmount: nextAmt > 0 ? nextAmt : undefined,
                expenseCategory: nextAmt > 0 ? nextPatchBase.expenseCategory : undefined,
                linkedTransactionId: nextLinkedTxId,
              }
            : nextLinkedTxId !== existing?.linkedTransactionId
            ? { linkedTransactionId: nextLinkedTxId }
            : {}),
        };

        let nextState: AppState = {
          ...prev,
          bujoEntries: prev.bujoEntries.map((e) => (e.id === id ? { ...e, ...nextPatch } : e)),
          transactions: nextTransactions,
          customFolders:
            nextFolder && !prev.customFolders.includes(nextFolder)
              ? [...prev.customFolders, nextFolder]
              : prev.customFolders,
          customTags:
            cleanedTags && cleanedTags.length > 0
              ? Array.from(new Set([...(prev.customTags || DEFAULT_JOURNAL_TAGS), ...cleanedTags]))
              : prev.customTags,
        };

        if (newlyCreatedTxDate) {
          const finLink = applySmartAutoLink(nextState, newlyCreatedTxDate, 'finance_log');
          nextState = finLink.nextState;
          if (finLink.triggered.length > 0) {
            const latest = finLink.triggered[0];
            setTimeout(() => setLastAutoLinkEvent(latest), 0);
          }
        }

        const finalNextState = withSecretUnlockCheck(nextState);
        persistStateByMode(finalNextState);

        return finalNextState;
      });
    },
    [withSecretUnlockCheck]
  );

  const addCustomFolder = useCallback((folderName: string) => {
    const clean = folderName.trim();
    if (!clean) return;
    setState((prev) => ({
      ...prev,
      customFolders: prev.customFolders.includes(clean)
        ? prev.customFolders
        : [...prev.customFolders, clean],
    }));
  }, []);

  const deleteCustomFolder = useCallback((folderName: string) => {
    const target = folderName.trim();
    if (!target || target === 'หน้าหลัก') return;
    setState((prev) => {
      const remaining = prev.customFolders.filter((f) => f !== target);
      const safeFolders = remaining.length > 0 ? remaining : ['หน้าหลัก'];
      const fallbackFolder = safeFolders.includes('หน้าหลัก') ? 'หน้าหลัก' : safeFolders[0];
      const nextDbs = { ...(prev.folderDatabases || {}) };
      const deletedParent = nextDbs[target]?.parentFolderId ?? null;
      const safePromotedParent =
        deletedParent && deletedParent !== target && safeFolders.includes(deletedParent)
          ? deletedParent
          : null;
      delete nextDbs[target];
      Object.keys(nextDbs).forEach((key) => {
        if (nextDbs[key]?.parentFolderId === target) {
          nextDbs[key] = {
            ...nextDbs[key],
            parentFolderId: safePromotedParent,
          };
        }
      });
      const entryDestination = safePromotedParent || fallbackFolder;
      return {
        ...prev,
        customFolders: safeFolders,
        folderDatabases: nextDbs,
        bujoEntries: prev.bujoEntries.map((entry) =>
          entry.folder === target
            ? {
                ...entry,
                folder: entryDestination,
                topic: entry.topic === target ? entryDestination : entry.topic,
              }
            : entry
        ),
      };
    });
  }, []);

  const updateFolderDatabase = useCallback(
    (folderName: string, config: FolderDatabaseConfig) => {
      const clean = folderName.trim();
      if (!clean) return;
      setState((prev) => {
        const prevDbs = prev.folderDatabases || {};
        let safeParent: string | null =
          typeof config.parentFolderId === 'string' && config.parentFolderId.trim()
            ? config.parentFolderId.trim()
            : null;
        if (safeParent === clean) {
          safeParent = null;
        } else if (safeParent) {
          // Guard against circular folder hierarchies
          const visited = new Set<string>([clean]);
          let cursor: string | null = safeParent;
          while (cursor) {
            if (visited.has(cursor)) {
              safeParent = null;
              break;
            }
            visited.add(cursor);
            cursor = prevDbs[cursor]?.parentFolderId || null;
          }
        }
        return {
          ...prev,
          customFolders: prev.customFolders.includes(clean)
            ? prev.customFolders
            : [...prev.customFolders, clean],
          folderDatabases: {
            ...prevDbs,
            [clean]: {
              ...config,
              parentFolderId: safeParent,
            },
          },
        };
      });
    },
    []
  );

  const addCustomTag = useCallback((tagName: string) => {
    const clean = tagName.trim().replace(/^#/, '');
    if (!clean) return;
    setState((prev) => {
      const current = prev.customTags || DEFAULT_JOURNAL_TAGS;
      if (current.includes(clean)) return prev;
      return {
        ...prev,
        customTags: [...current, clean],
      };
    });
  }, []);

  const toggleRoutineReminder = useCallback((label: string) => {
    const clean = label.trim();
    if (!clean) return;
    setState((prev) => {
      const exists = prev.routineReminders.includes(clean);
      return {
        ...prev,
        routineReminders: exists
          ? prev.routineReminders.filter((r) => r !== clean)
          : [...prev.routineReminders, clean],
      };
    });
  }, []);

  const updateBuJoStatus = useCallback(
    (id: string, status: BuJoStatus, migrateToDate?: string, occurrenceDate?: string) => {
      setState((prev) => {
        const target = prev.bujoEntries.find((e) => e.id === id);
        if (!target) return prev;

        const recurring = isRecurringEntry(target);
        const occKey = occurrenceDate || getLogicalTodayKey(prev.customDayStart);

        let nextEntries: BuJoEntry[];
        let isNewlyDone = false;

        if (recurring && (status === 'done' || status === 'open')) {
          const prevDates = Array.isArray(target.completedDates) ? target.completedDates : [];
          const alreadyDoneOnOcc = prevDates.includes(occKey);
          const nextDates =
            status === 'done'
              ? alreadyDoneOnOcc
                ? prevDates
                : [...prevDates, occKey]
              : prevDates.filter((d) => d !== occKey);
          isNewlyDone = status === 'done' && !alreadyDoneOnOcc;
          nextEntries = prev.bujoEntries.map((e) =>
            e.id === id ? { ...e, status: 'open', completedDates: nextDates } : e
          );
        } else {
          nextEntries = prev.bujoEntries.map((e) =>
            e.id === id ? { ...e, status } : e
          );
          if (status === 'migrated' && migrateToDate) {
            nextEntries = [
              {
                ...target,
                id: `bujo-mig-${Date.now()}`,
                date: migrateToDate,
                status: 'open',
                createdAt: getLogicalTodayKey(prev.customDayStart),
              },
              ...nextEntries,
            ];
          }
          isNewlyDone = target.status !== 'done' && status === 'done';
        }

        const deltaPts = isNewlyDone ? 10 : 0;

        let nextCats = prev.cats;
        if (isNewlyDone && prev.cats.length > 0) {
          const eligibleCats = prev.cats.filter((c) => !c.inHallOfFame && !c.archivedRetired);
          const targetCat =
            (target.dimension
              ? eligibleCats.find((c) => c.dimension === target.dimension && c.unlocked) ||
                eligibleCats.find((c) => c.dimension === target.dimension)
              : undefined) ||
            eligibleCats.find((c) => c.unlocked) ||
            eligibleCats[0];

          if (targetCat) {
            nextCats = prev.cats.map((c) =>
              c.id === targetCat.id
                ? {
                    ...c,
                    xp: c.xp + 10,
                    happiness: Math.min(100, c.happiness + 3),
                  }
                : c
            );
          }
        }

        return {
          ...prev,
          bujoEntries: nextEntries,
          cats: nextCats,
          points: prev.points + deltaPts,
        };
      });
    },
    []
  );

  const rescheduleBuJoEntry = useCallback(
    (id: string, targetDate: string, reminderTime?: string) => {
      setState((prev) => ({
        ...prev,
        bujoEntries: prev.bujoEntries.map((e) =>
          e.id === id
            ? {
                ...e,
                migratedFromDate: e.migratedFromDate || (e.date !== targetDate ? e.date : undefined),
                date: targetDate,
                status: 'open',
                reminderEnabled: true,
                reminderDate: targetDate,
                reminderTime: reminderTime || e.reminderTime || e.time || '09:00',
                time: reminderTime || e.time || e.reminderTime || '09:00',
              }
            : e
        ),
      }));
    },
    []
  );

  const deleteBuJoEntry = useCallback((id: string) => {
    setState((prev) => {
      const target = prev.bujoEntries.find((e) => e.id === id);
      const nextTransactions = target?.linkedTransactionId
        ? prev.transactions.filter((tx) => tx.id !== target.linkedTransactionId)
        : prev.transactions;
      return {
        ...prev,
        bujoEntries: prev.bujoEntries.filter((e) => e.id !== id),
        transactions: nextTransactions,
      };
    });
  }, []);

  const updateDailyLog = useCallback(
    (
      dateKey: string,
      patch: Partial<Omit<DailyTrackerLog, 'date' | 'goalProgress'>>
    ) => {
      setState((prev) => {
        const existing: DailyTrackerLog = prev.dailyLogs[dateKey] || {
          date: dateKey,
          goalProgress: {},
          moodTags: [],
          focusDimensions: [],
        };
        const mysticMult = hasSecretBuff(prev.cats, 'secret_mystic') ? 1.1 : 1;
        let mergedMoodByPeriod: DailyTrackerLog['moodByPeriod'] = patch.moodByPeriod
          ? {
              ...(existing.moodByPeriod || {}),
              ...patch.moodByPeriod,
            }
          : existing.moodByPeriod;

        // Bidirectional consistency: if moodScore is updated directly (e.g. Home, MoodCheckinModal,
        // PlannerMoodWorkspace, or YesterdayCatchupModal) without an explicit moodByPeriod patch,
        // keep the active/latest moodByPeriod slot synchronized so no screen ever shows a stale mood.
        if (patch.moodScore != null && !patch.moodByPeriod) {
          const nowDate = new Date();
          const todayLogicalKey = getLogicalTodayKey(prev.customDayStart, nowDate);
          let targetSlot: 'morning' | 'midday' | 'evening' | 'night' | 'weekend' | null = null;

          if (dateKey === todayLogicalKey) {
            if (isInLateNightCarryover(prev.customDayStart, nowDate)) {
              targetSlot = 'night';
            } else {
              const { morningStart, middayStart, eveningStart, nightStart } =
                normalizeTimePeriodSchedule(prev.timePeriodSchedule);
              const hour = nowDate.getHours();
              if (hour >= morningStart && hour < middayStart) targetSlot = 'morning';
              else if (hour >= middayStart && hour < eveningStart) targetSlot = 'midday';
              else if (hour >= eveningStart && hour < nightStart) targetSlot = 'evening';
              else targetSlot = 'night';
            }
          } else if (existing.moodByPeriod) {
            let latestTs = -1;
            for (const [slotKey, entry] of Object.entries(existing.moodByPeriod)) {
              if (!entry) continue;
              const ts = Date.parse(entry.updatedAt || '');
              const comparableTs = Number.isFinite(ts) ? ts : 0;
              if (comparableTs >= latestTs) {
                latestTs = comparableTs;
                targetSlot = slotKey as 'morning' | 'midday' | 'evening' | 'night' | 'weekend';
              }
            }
          }

          if (targetSlot) {
            mergedMoodByPeriod = {
              ...(existing.moodByPeriod || {}),
              [targetSlot]: {
                score: patch.moodScore,
                note: existing.moodByPeriod?.[targetSlot]?.note,
                updatedAt: nowDate.toISOString(),
              },
            };
          }
        }

        let derivedLatestMoodScore: DailyTrackerLog['moodScore'] = patch.moodScore;
        if (derivedLatestMoodScore == null && patch.moodByPeriod && mergedMoodByPeriod) {
          let latestTs = -1;
          for (const entry of Object.values(mergedMoodByPeriod)) {
            if (!entry || typeof entry.score !== 'number') continue;
            const ts = Date.parse(entry.updatedAt || '');
            const comparableTs = Number.isFinite(ts) ? ts : 0;
            if (comparableTs >= latestTs) {
              latestTs = comparableTs;
              derivedLatestMoodScore = entry.score;
            }
          }
        }
        const newlyLoggedMood =
          (patch.moodScore != null || derivedLatestMoodScore != null) &&
          existing.moodScore == null;
        const newlyLoggedNoSpend = patch.noSpendingDay === true && !existing.noSpendingDay;
        const treatBonus =
          (newlyLoggedMood ? Math.round(15 * mysticMult) : 0) +
          (newlyLoggedNoSpend ? 10 : 0);

        const normalizedSleepPatch: Partial<DailyTrackerLog> = {};
        const hasSleepPatch = 'sleepMinutes' in patch || 'sleepHours' in patch;
        if ('sleepMinutes' in patch) {
          if (
            typeof patch.sleepMinutes === 'number' &&
            Number.isFinite(patch.sleepMinutes) &&
            patch.sleepMinutes > 0
          ) {
            const roundedMins = Math.min(1440, Math.round(patch.sleepMinutes));
            normalizedSleepPatch.sleepMinutes = roundedMins;
            normalizedSleepPatch.sleepHours = roundedMins / 60;
          } else {
            normalizedSleepPatch.sleepMinutes = undefined;
            if (!('sleepHours' in patch)) {
              normalizedSleepPatch.sleepHours = undefined;
            }
          }
        } else if ('sleepHours' in patch) {
          if (
            typeof patch.sleepHours === 'number' &&
            Number.isFinite(patch.sleepHours) &&
            patch.sleepHours > 0
          ) {
            const roundedMins = Math.min(1440, Math.round(patch.sleepHours * 60));
            normalizedSleepPatch.sleepMinutes = roundedMins;
            normalizedSleepPatch.sleepHours = roundedMins / 60;
          } else {
            normalizedSleepPatch.sleepMinutes = undefined;
            normalizedSleepPatch.sleepHours = undefined;
          }
        }

        const hasStepsPatch = 'googleFitSteps' in patch;
        const hasWorkoutPatch = 'workoutMinutes' in patch;
        const hasBedtimePatch = 'sleepBedtime' in patch || 'sleepStartIso' in patch;
        const normalizedHealthMeta: Partial<DailyTrackerLog> = {};

        if (hasSleepPatch) {
          const nextMins = normalizedSleepPatch.sleepMinutes;
          if (typeof nextMins === 'number' && nextMins > 0) {
            const origin: HealthDataOrigin =
              patch.sleepDataSource ??
              (isHealthConnectSourceLabel(patch.sleepSource) ? 'health_connect' : 'manual');
            normalizedHealthMeta.sleepDataSource = origin;
            if (!patch.sleepQuality) {
              normalizedHealthMeta.sleepQuality = deriveSleepQuality(nextMins / 60);
            }
            if (origin === 'manual' && !patch.sleepSource) {
              normalizedHealthMeta.sleepSource = prev.language === 'en' ? 'Manual' : 'กรอกเอง';
            }
          } else if (nextMins === undefined) {
            normalizedHealthMeta.sleepDataSource = undefined;
          }
        }

        if (hasStepsPatch) {
          if (
            typeof patch.googleFitSteps === 'number' &&
            Number.isFinite(patch.googleFitSteps) &&
            patch.googleFitSteps > 0
          ) {
            normalizedHealthMeta.googleFitSteps = Math.round(patch.googleFitSteps);
            normalizedHealthMeta.stepsDataSource = patch.stepsDataSource ?? 'manual';
          } else if (patch.googleFitSteps === undefined || patch.googleFitSteps === 0) {
            normalizedHealthMeta.googleFitSteps = patch.googleFitSteps === 0 ? 0 : undefined;
            normalizedHealthMeta.stepsDataSource =
              patch.googleFitSteps === 0 ? patch.stepsDataSource ?? 'manual' : undefined;
          }
        }

        if (hasWorkoutPatch) {
          if (
            typeof patch.workoutMinutes === 'number' &&
            Number.isFinite(patch.workoutMinutes) &&
            patch.workoutMinutes > 0
          ) {
            normalizedHealthMeta.workoutMinutes = Math.min(1440, Math.round(patch.workoutMinutes));
            normalizedHealthMeta.workoutDataSource = patch.workoutDataSource ?? 'manual';
          } else if (patch.workoutMinutes === undefined || patch.workoutMinutes === 0) {
            normalizedHealthMeta.workoutMinutes = patch.workoutMinutes === 0 ? 0 : undefined;
            normalizedHealthMeta.workoutDataSource =
              patch.workoutMinutes === 0 ? patch.workoutDataSource ?? 'manual' : undefined;
          }
        }

        const mergedDayLog: DailyTrackerLog = {
          ...existing,
          ...patch,
          ...(mergedMoodByPeriod ? { moodByPeriod: mergedMoodByPeriod } : {}),
          ...(derivedLatestMoodScore != null ? { moodScore: derivedLatestMoodScore } : {}),
          ...normalizedSleepPatch,
          ...normalizedHealthMeta,
        };

        if (
          hasSleepPatch ||
          hasStepsPatch ||
          hasWorkoutPatch ||
          patch.healthDataSource !== undefined
        ) {
          if (patch.healthDataSource) {
            mergedDayLog.healthDataSource = patch.healthDataSource;
          } else if (
            mergedDayLog.sleepDataSource === 'manual' ||
            mergedDayLog.stepsDataSource === 'manual' ||
            mergedDayLog.workoutDataSource === 'manual'
          ) {
            mergedDayLog.healthDataSource = 'manual';
          }
        }

        // Mirror edited health metrics into existing healthData.recordsByDate[dateKey]
        // so DashboardView, HistoryInsightsModal, and goal sync immediately reflect manual edits.
        let nextHealthData = prev.healthData;
        const existingHcRec = prev.healthData?.recordsByDate?.[dateKey];
        if (
          prev.healthData &&
          existingHcRec &&
          (hasSleepPatch || hasBedtimePatch || hasStepsPatch || hasWorkoutPatch)
        ) {
          const nowIso = new Date().toISOString();
          const nextSleepOrigin =
            hasSleepPatch || hasBedtimePatch
              ? mergedDayLog.sleepDataSource
              : existingHcRec.sleepSourceOrigin;
          const nextStepsOrigin = hasStepsPatch
            ? mergedDayLog.stepsDataSource
            : existingHcRec.stepsSourceOrigin;
          const nextWorkoutOrigin = hasWorkoutPatch
            ? mergedDayLog.workoutDataSource
            : existingHcRec.workoutSourceOrigin;

          const updatedHcRec: HealthDailyRecord = {
            ...existingHcRec,
            ...(hasSleepPatch || hasBedtimePatch
              ? {
                  sleepMinutes: mergedDayLog.sleepMinutes,
                  sleepHours: mergedDayLog.sleepHours,
                  ...(mergedDayLog.sleepBedtime !== undefined
                    ? { sleepBedtime: mergedDayLog.sleepBedtime }
                    : {}),
                  ...(mergedDayLog.sleepStartIso !== undefined
                    ? { sleepStartIso: mergedDayLog.sleepStartIso }
                    : {}),
                  sleepQuality: mergedDayLog.sleepQuality || existingHcRec.sleepQuality,
                  sleepSourceOrigin: nextSleepOrigin,
                }
              : {}),
            ...(hasStepsPatch
              ? {
                  steps:
                    typeof mergedDayLog.googleFitSteps === 'number'
                      ? mergedDayLog.googleFitSteps
                      : undefined,
                  stepsSourceOrigin: nextStepsOrigin,
                }
              : {}),
            ...(hasWorkoutPatch
              ? {
                  workoutMinutes:
                    typeof mergedDayLog.workoutMinutes === 'number'
                      ? mergedDayLog.workoutMinutes
                      : undefined,
                  workoutSourceOrigin: nextWorkoutOrigin,
                }
              : {}),
            sourceOrigin:
              nextSleepOrigin === 'manual' ||
              nextStepsOrigin === 'manual' ||
              nextWorkoutOrigin === 'manual'
                ? 'manual'
                : existingHcRec.sourceOrigin || 'health_connect',
            updatedAt: nowIso,
          };

          nextHealthData = {
            ...prev.healthData,
            recordsByDate: {
              ...prev.healthData.recordsByDate,
              [dateKey]: updatedHcRec,
            },
          };
        }

        const dailyRewardEntries: Array<{
          assetType: 'treats';
          amount: number;
          reason: string;
          reasonEn: string;
          dateKey: string;
        }> = [];
        if (newlyLoggedMood) {
          dailyRewardEntries.push({
            assetType: 'treats',
            amount: Math.round(15 * mysticMult),
            reason: 'เช็กอินอารมณ์',
            reasonEn: 'Mood check-in',
            dateKey,
          });
        }
        if (newlyLoggedNoSpend) {
          dailyRewardEntries.push({
            assetType: 'treats',
            amount: 10,
            reason: 'บันทึกวันงดช้อปปิ้ง',
            reasonEn: 'No-spending day',
            dateKey,
          });
        }

        // Bidirectional Single Source of Truth: when steps, workout, or sleep are edited manually
        // via updateDailyLog (ManualHealthEntryModal, TimeAssistantModal, MoodCheckinModal, etc.),
        // replace the matching active health goal's daily progress directly (works for both increases and decreases).
        let syncedGoals = prev.goals;
        let syncedCats = prev.cats;
        let syncedWeeklyBonusKeys = prev.weeklyBonusKeys;
        let syncedSnoozedGoalsUntil = prev.snoozedGoalsUntil;
        let extraPoints = 0;
        const todayLogicalKeyForGoals = getLogicalTodayKey(prev.customDayStart);
        const isPastBackfillForGoals = dateKey < todayLogicalKeyForGoals;

        if (hasStepsPatch || hasWorkoutPatch || hasSleepPatch || hasBedtimePatch) {
          const nextGoalProgress: Record<string, number> = {
            ...(mergedDayLog.goalProgress || {}),
          };
          const nextGoalTargetSnapshot: Record<string, number> = {
            ...(mergedDayLog.goalTargetSnapshot || {}),
          };
          const nextGoalCompletedSnapshot: Record<string, boolean> = {
            ...(mergedDayLog.goalCompletedSnapshot || {}),
          };
          const nextGoalFoodAwarded: Record<string, number> = {
            ...(mergedDayLog.goalFoodAwarded || {}),
          };

          const workingGoals = [...prev.goals];
          let workingCats = [...prev.cats];
          let workingWeeklyBonusKeys = prev.weeklyBonusKeys;
          const workingSnoozed = { ...(prev.snoozedGoalsUntil || {}) };
          let anyGoalSynced = false;

          const harmonyMult =
            (hasSecretBuff(prev.cats, 'secret_crystal') ? 1.1 : 1) *
            (hasSecretBuff(prev.cats, 'secret_harmony') ? 1.05 : 1);
          const activeBuddyFoodMult = hasSecretBuff(prev.cats, 'secret_active_buddy') ? 1.1 : 1;

          for (let gi = 0; gi < workingGoals.length; gi += 1) {
            const g = workingGoals[gi];
            if (g.trackingEnded) continue;
            const metric = inferHealthConnectMetricForGoal(g);
            if (!metric || !isHealthConnectMetricCompatibleWithUnit(metric, g.unit)) continue;

            let targetVal: number | null = null;
            if (metric === 'steps' && hasStepsPatch && isStepGoalUnit(g.unit)) {
              targetVal = Math.max(0, Math.round(mergedDayLog.googleFitSteps ?? 0));
            } else if (metric === 'workout' && hasWorkoutPatch) {
              targetVal = evaluateWorkoutGoalSyncValue(g, {
                workoutMinutes: mergedDayLog.workoutMinutes ?? 0,
                workoutSessions: mergedDayLog.workoutSessions,
              });
            } else if (metric === 'sleep' && (hasSleepPatch || hasBedtimePatch)) {
              targetVal = evaluateSleepGoalSyncValue(g, {
                sleepMinutes: mergedDayLog.sleepMinutes ?? (hasSleepPatch ? 0 : null),
                sleepBedtime: mergedDayLog.sleepBedtime,
                sleepStartIso: mergedDayLog.sleepStartIso,
              });
            }

            if (targetVal === null) continue;
            const prevDailyVal = Number(existing.goalProgress?.[g.id] || 0);
            if (targetVal === prevDailyVal) continue;

            anyGoalSynced = true;
            const delta = Number((targetVal - prevDailyVal).toFixed(2));
            nextGoalProgress[g.id] = targetVal;

            const resolvedTarget = resolveGoalTargetForDate(
              g,
              prev.dailyLogs,
              dateKey,
              todayLogicalKeyForGoals
            );
            nextGoalTargetSnapshot[g.id] = resolvedTarget.dailyTarget;
            nextGoalCompletedSnapshot[g.id] =
              targetVal > 0 &&
              (resolvedTarget.periodKind === 'day'
                ? targetVal >= resolvedTarget.dailyTarget
                : true);

            if (delta > 0 && !isPastBackfillForGoals) {
              delete workingSnoozed[g.id];
            }

            workingGoals[gi] = {
              ...g,
              currentProgress: Number(Math.max(0, g.currentProgress + delta).toFixed(2)),
              ...(delta > 0 && !isPastBackfillForGoals ? { snoozedUntil: undefined } : {}),
            };

            if (delta > 0) {
              const provisionalLogsForGoal: Record<string, DailyTrackerLog> = {
                ...prev.dailyLogs,
                [dateKey]: {
                  ...mergedDayLog,
                  goalProgress: nextGoalProgress,
                  goalTargetSnapshot: nextGoalTargetSnapshot,
                  goalCompletedSnapshot: nextGoalCompletedSnapshot,
                  goalFoodAwarded: nextGoalFoodAwarded,
                },
              };
              const awardRes = computeFoodAward(
                { ...prev, weeklyBonusKeys: workingWeeklyBonusKeys },
                g,
                dateKey,
                prevDailyVal,
                targetVal,
                provisionalLogsForGoal
              );
              nextGoalFoodAwarded[g.id] = awardRes.newAwardedToday;
              workingWeeklyBonusKeys = awardRes.nextWeeklyBonusKeys;

              const totalCatFoodAward = Math.round(
                awardRes.foodDelta * harmonyMult * activeBuddyFoodMult
              );
              if (totalCatFoodAward > 0) {
                extraPoints += Math.max(5, Math.round(totalCatFoodAward * 0.5));
                workingCats = workingCats.map((c) =>
                  c.goalId === g.id && c.unlocked
                    ? {
                        ...c,
                        foodUnits: (c.foodUnits || 0) + totalCatFoodAward,
                        xp: c.xp + Math.max(4, Math.round(totalCatFoodAward * 0.4 * awardRes.xpMult)),
                      }
                    : c
                );
              }
            }
          }

          if (anyGoalSynced) {
            mergedDayLog.goalProgress = nextGoalProgress;
            mergedDayLog.goalTargetSnapshot = nextGoalTargetSnapshot;
            mergedDayLog.goalCompletedSnapshot = nextGoalCompletedSnapshot;
            mergedDayLog.goalFoodAwarded = nextGoalFoodAwarded;
            syncedGoals = workingGoals;
            syncedCats = workingCats;
            syncedWeeklyBonusKeys = workingWeeklyBonusKeys;
            syncedSnoozedGoalsUntil = workingSnoozed;
          }
        }

        const nextTotalFoodUnits =
          syncedCats !== prev.cats
            ? syncedCats.reduce((sum, c) => sum + (c.foodUnits || 0), 0)
            : prev.foodUnits;

        let nextWorking: AppState = {
          ...prev,
          goals: syncedGoals,
          cats: syncedCats,
          foodUnits: nextTotalFoodUnits,
          weeklyBonusKeys: syncedWeeklyBonusKeys,
          snoozedGoalsUntil: syncedSnoozedGoalsUntil,
          points: prev.points + extraPoints,
          sharedTreats: (prev.sharedTreats ?? 0) + treatBonus,
          rewardHistory:
            dailyRewardEntries.length > 0
              ? appendRewardLogs(prev.rewardHistory, dailyRewardEntries)
              : prev.rewardHistory,
          dailyLogs: {
            ...prev.dailyLogs,
            [dateKey]: mergedDayLog,
          },
          ...(nextHealthData !== prev.healthData ? { healthData: nextHealthData } : {}),
        };

        const firedEvents: AutoLinkNotification[] = [];
        if (patch.noSpendingDay === true) {
          const noSpendLink = applySmartAutoLink(nextWorking, dateKey, 'no_spending');
          nextWorking = noSpendLink.nextState;
          firedEvents.push(...noSpendLink.triggered);
        }
        if (patch.moodScore != null || derivedLatestMoodScore != null) {
          const moodLink = applySmartAutoLink(nextWorking, dateKey, 'mood_checkin');
          nextWorking = moodLink.nextState;
          firedEvents.push(...moodLink.triggered);
        }
        if (typeof patch.bedtimeStory === 'string' && patch.bedtimeStory.trim().length > 0) {
          const diaryLink = applySmartAutoLink(nextWorking, dateKey, 'journal_diary');
          nextWorking = diaryLink.nextState;
          firedEvents.push(...diaryLink.triggered);
        }

        if (firedEvents.length > 0) {
          const latest = firedEvents[0];
          setTimeout(() => setLastAutoLinkEvent(latest), 0);
        }

        return withSecretUnlockCheck(nextWorking);
      });
    },
    [withSecretUnlockCheck]
  );

  const saveTarotDraw = useCallback((dateKey: string, draw: TarotDraw) => {
    setState((prev) => {
      const existing: DailyTrackerLog = prev.dailyLogs[dateKey] || {
        date: dateKey,
        goalProgress: {},
        moodTags: [],
        focusDimensions: [],
      };
      const mysticMult = hasSecretBuff(prev.cats, 'secret_mystic') ? 1.1 : 1;
      const treatBonus = existing.tarotDraw ? 0 : Math.round(10 * mysticMult);

      return withSecretUnlockCheck({
        ...prev,
        points: existing.tarotDraw ? prev.points : prev.points + 10,
        sharedTreats: (prev.sharedTreats ?? 0) + treatBonus,
        rewardHistory:
          treatBonus > 0
            ? appendRewardLogs(prev.rewardHistory, [
                {
                  assetType: 'treats',
                  amount: treatBonus,
                  reason: 'เปิดไพ่ทาโรต์ประจำวัน',
                  reasonEn: 'Daily Tarot draw',
                  dateKey,
                },
              ])
            : prev.rewardHistory,
        dailyLogs: {
          ...prev.dailyLogs,
          [dateKey]: {
            ...existing,
            tarotDraw: draw,
          },
        },
      });
    });
  }, [withSecretUnlockCheck]);

  const addTransaction = useCallback(
    (tx: Omit<FinanceTransaction, 'id'>) => {
      const newTx: FinanceTransaction = {
        ...tx,
        id: `tx-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      };
      setState((prev) => {
        let updatedGoals = prev.goals;
        let nextLogs = prev.dailyLogs;
        const nextSnoozedGoalsUntil = { ...(prev.snoozedGoalsUntil || {}) };
        let foodDelta = 0;
        let nextWeeklyBonusKeys = prev.weeklyBonusKeys;

        let updatedCats = prev.cats;
        let unlockFoodBonus = 0;
        let unlockPointBonus = 0;
        const txUnlockedCatIds: string[] = [];

        if (tx.type === 'saving' && tx.linkedGoalId) {
          const linkedGoal = prev.goals.find((g) => g.id === tx.linkedGoalId);
          if (linkedGoal) {
            if (tx.amount > 0) {
              delete nextSnoozedGoalsUntil[linkedGoal.id];
            }
            updatedGoals = prev.goals.map((g) =>
              g.id === tx.linkedGoalId
                ? {
                    ...g,
                    currentProgress: Number(Math.max(0, g.currentProgress + tx.amount).toFixed(2)),
                    ...(tx.amount > 0 ? { snoozedUntil: undefined } : {}),
                  }
                : g
            );

            const existingDayLog: DailyTrackerLog = prev.dailyLogs[tx.date] || {
              date: tx.date,
              goalProgress: {},
              goalFoodAwarded: {},
              moodTags: [],
              focusDimensions: [],
            };
            const prevDailyVal = existingDayLog.goalProgress[linkedGoal.id] || 0;
            const nextDailyVal = Number(Math.max(0, prevDailyVal + tx.amount).toFixed(2));

            nextLogs = {
              ...prev.dailyLogs,
              [tx.date]: {
                ...existingDayLog,
                ...(tx.amount > 0 && Array.isArray(existingDayLog.dismissedGoalIds)
                  ? {
                      dismissedGoalIds: existingDayLog.dismissedGoalIds.filter(
                        (id) => id !== linkedGoal.id
                      ),
                    }
                  : {}),
                goalProgress: {
                  ...existingDayLog.goalProgress,
                  [linkedGoal.id]: nextDailyVal,
                },
              },
            };

            const res = computeFoodAward(
              prev,
              linkedGoal,
              tx.date,
              prevDailyVal,
              nextDailyVal,
              nextLogs
            );
            foodDelta = res.foodDelta;
            nextWeeklyBonusKeys = res.nextWeeklyBonusKeys;
            nextLogs[tx.date].goalFoodAwarded = {
              ...(existingDayLog.goalFoodAwarded || {}),
              [linkedGoal.id]: res.newAwardedToday,
            };

            let returnedSavingCat: CompanionCat | null = null;
            let revealedSavingCoat: CatCoat | null = null;
            const canUnlockSavingCat =
              !isGoalAlreadyCompleted(linkedGoal) && canUnlockMoreStarterCats(prev.cats);
            const willUnlockNow =
              canUnlockSavingCat &&
              prev.cats.some((c) => c.goalId === linkedGoal.id && !c.unlocked);
            unlockFoodBonus = willUnlockNow ? 30 : 0;
            unlockPointBonus = willUnlockNow ? 35 : 0;
            const totalCatFoodAward = foodDelta + unlockFoodBonus;

            const existingUnlockedSavingCoats: CatCoat[] = [
              ...prev.cats.filter((x) => x.unlocked && !x.isSecret).map((x) => x.coat),
              ...((prev.localFamilyRoom?.sharedGoals || [])
                .filter((fg) => fg.currentTotal > 0 && fg.catCoat)
                .map((fg) => fg.catCoat)),
            ];

            updatedCats = prev.cats.map((c) => {
              if (c.goalId !== linkedGoal.id) return c;
              if (!c.unlocked) {
                if (!canUnlockSavingCat) {
                  return c;
                }
                const freshCoat = pickDiverseCatCoat(c.dimension, existingUnlockedSavingCoats);
                revealedSavingCoat = freshCoat;
                const resolvedName =
                  c.name === 'น้องแมวปริศนา'
                    ? pickUniqueCatName(
                        prev.cats.map((x) => x.name),
                        prev.language
                      )
                    : c.name;
                const unlockedCat: CompanionCat = {
                  ...c,
                  coat: freshCoat,
                  name: resolvedName,
                  unlocked: true,
                  unlockedAt: tx.date,
                  lastProgressAt: tx.date,
                  lastFullnessDecayDate: tx.date,
                  happiness: Math.min(100, c.happiness + 15),
                  xp: c.xp + 25,
                  foodUnits: (c.foodUnits || 0) + totalCatFoodAward,
                };
                txUnlockedCatIds.push(unlockedCat.id);
                return unlockedCat;
              }
              if (c.isRunaway) {
                const returned: CompanionCat = {
                  ...c,
                  isRunaway: false,
                  runawayAt: undefined,
                  returnedAt: tx.date,
                  lastProgressAt: tx.date,
                  lastFedAt: tx.date,
                  lastFullnessDecayDate: tx.date,
                  runawayWarningDismissedAt: undefined,
                  fullness: Math.max(55, c.fullness + 45),
                  happiness: Math.min(100, c.happiness + 20),
                  bodyScore: Math.max(getCatBodyScore(c), DEFAULT_CAT_BODY_SCORE),
                  foodUnits: (c.foodUnits || 0) + totalCatFoodAward + 15,
                };
                returnedSavingCat = returned;
                return returned;
              }
              return {
                ...c,
                lastProgressAt: tx.date,
                foodUnits: (c.foodUnits || 0) + totalCatFoodAward,
                happiness: Math.min(100, c.happiness + 3),
              };
            });
            if (revealedSavingCoat) {
              const assignedCoat = revealedSavingCoat;
              updatedGoals = updatedGoals.map((g) =>
                g.id === linkedGoal.id ? { ...g, catCoat: assignedCoat } : g
              );
            }
            if (returnedSavingCat) {
              setTimeout(() => setRecentlyReturnedCat(returnedSavingCat), 0);
            }
          }
        }

        const manekiMult =
          tx.type === 'saving' && hasSecretBuff(prev.cats, 'secret_maneki') ? 1.1 : 1;

        const txTreatGain = tx.type === 'saving' ? Math.round(8 * manekiMult) : 3;
        let workingTxState: AppState = {
          ...prev,
          transactions: [newTx, ...prev.transactions],
          goals: updatedGoals,
          cats: updatedCats,
          dailyLogs: nextLogs,
          snoozedGoalsUntil: nextSnoozedGoalsUntil,
          foodUnits: updatedCats.reduce((sum, c) => sum + (c.foodUnits || 0), 0),
          sharedTreats: (prev.sharedTreats ?? 0) + txTreatGain,
          rewardHistory: appendRewardLogs(prev.rewardHistory, [
            {
              assetType: 'treats',
              amount: txTreatGain,
              reason: tx.type === 'saving' ? 'บันทึกเงินออม' : 'บันทึกรายรับ-รายจ่าย',
              reasonEn: tx.type === 'saving' ? 'Logged savings' : 'Logged finance entry',
              dateKey: tx.date || getLogicalTodayKey(prev.customDayStart),
            },
          ]),
          weeklyBonusKeys: nextWeeklyBonusKeys,
          points:
            prev.points +
            Math.round((5 + Math.round(foodDelta / 5)) * manekiMult) +
            unlockPointBonus,
          pendingUnlockCatIds: appendPendingUnlockCatIds(
            prev.pendingUnlockCatIds,
            txUnlockedCatIds
          ),
        };

        // Smart Auto-Link: recording expense or income auto-checks finance-tracking goals (max 1x/day)
        if (tx.type === 'expense' || tx.type === 'income') {
          const finLink = applySmartAutoLink(workingTxState, tx.date, 'finance_log');
          workingTxState = finLink.nextState;
          if (finLink.triggered.length > 0) {
            const latest = finLink.triggered[0];
            setTimeout(() => setLastAutoLinkEvent(latest), 0);
          }
        }

        return withSecretUnlockCheck(workingTxState);
      });
    },
    [withSecretUnlockCheck]
  );

  const updateTransaction = useCallback(
    (
      id: string,
      patch: Partial<Pick<FinanceTransaction, 'date' | 'type' | 'amount' | 'category' | 'note'>>
    ) => {
      setState((prev) => {
        const prevTx = prev.transactions.find((t) => t.id === id);
        if (!prevTx) return prev;
        const nextTx: FinanceTransaction = { ...prevTx, ...patch };
        const isStillExpense = nextTx.type === 'expense' && nextTx.amount > 0;

        // 2-way reverse sync: update linked Vault / Journal entry card date, amount & category
        const nextBujoEntries = prev.bujoEntries.map((entry) => {
          if (entry.linkedTransactionId !== id) return entry;
          if (!isStillExpense) {
            return {
              ...entry,
              expenseAmount: undefined,
              expenseCategory: undefined,
              linkedTransactionId: undefined,
            };
          }
          return {
            ...entry,
            date: nextTx.date,
            expenseAmount: nextTx.amount,
            expenseCategory: nextTx.category || entry.expenseCategory,
          };
        });

        // 2-way reverse sync: update linked Shopping List item estimated price
        const nextShoppingList = (prev.shoppingList || []).map((item) => {
          if (item.linkedTransactionId !== id) return item;
          if (!isStillExpense) {
            return {
              ...item,
              linkedTransactionId: undefined,
              expenseSynced: false,
            };
          }
          return {
            ...item,
            estimatedPrice: nextTx.amount,
          };
        });

        // 2-way reverse sync: reconcile linked saving goal progress when saving tx amount/type/date changes
        let nextGoals = prev.goals;
        let nextDailyLogs = prev.dailyLogs;
        const linkedGoalId = prevTx.linkedGoalId;
        if (linkedGoalId && (prevTx.type === 'saving' || nextTx.type === 'saving')) {
          const prevSavingContribution =
            prevTx.type === 'saving' && Number.isFinite(prevTx.amount) ? Math.max(0, prevTx.amount) : 0;
          const nextSavingContribution =
            nextTx.type === 'saving' && Number.isFinite(nextTx.amount) ? Math.max(0, nextTx.amount) : 0;
          const totalDelta = nextSavingContribution - prevSavingContribution;

          if (totalDelta !== 0 || prevTx.date !== nextTx.date) {
            if (totalDelta !== 0) {
              nextGoals = prev.goals.map((g) =>
                g.id === linkedGoalId
                  ? {
                      ...g,
                      currentProgress: Number(
                        Math.max(0, (Number(g.currentProgress) || 0) + totalDelta).toFixed(2)
                      ),
                    }
                  : g
              );
            }

            const updatedLogs = { ...prev.dailyLogs };
            if (prevTx.date === nextTx.date) {
              if (totalDelta !== 0) {
                const dayLog = updatedLogs[nextTx.date] || {
                  date: nextTx.date,
                  goalProgress: {},
                  moodTags: [],
                  focusDimensions: [],
                };
                const prevDayVal = dayLog.goalProgress?.[linkedGoalId] || 0;
                updatedLogs[nextTx.date] = {
                  ...dayLog,
                  goalProgress: {
                    ...dayLog.goalProgress,
                    [linkedGoalId]: Number(Math.max(0, prevDayVal + totalDelta).toFixed(2)),
                  },
                };
              }
            } else {
              if (prevSavingContribution > 0 && updatedLogs[prevTx.date]) {
                const oldLog = updatedLogs[prevTx.date];
                const oldVal = oldLog.goalProgress?.[linkedGoalId] || 0;
                updatedLogs[prevTx.date] = {
                  ...oldLog,
                  goalProgress: {
                    ...oldLog.goalProgress,
                    [linkedGoalId]: Number(Math.max(0, oldVal - prevSavingContribution).toFixed(2)),
                  },
                };
              }
              if (nextSavingContribution > 0) {
                const newLog = updatedLogs[nextTx.date] || {
                  date: nextTx.date,
                  goalProgress: {},
                  moodTags: [],
                  focusDimensions: [],
                };
                const newVal = newLog.goalProgress?.[linkedGoalId] || 0;
                updatedLogs[nextTx.date] = {
                  ...newLog,
                  goalProgress: {
                    ...newLog.goalProgress,
                    [linkedGoalId]: Number(Math.max(0, newVal + nextSavingContribution).toFixed(2)),
                  },
                };
              }
            }
            nextDailyLogs = updatedLogs;
          }
        }

        return {
          ...prev,
          transactions: prev.transactions.map((tx) => (tx.id === id ? nextTx : tx)),
          bujoEntries: nextBujoEntries,
          shoppingList: nextShoppingList,
          goals: nextGoals,
          dailyLogs: nextDailyLogs,
        };
      });
    },
    []
  );

  const deleteTransaction = useCallback((id: string) => {
    setState((prev) => {
      const targetTx = prev.transactions.find((tx) => tx.id === id);
      let nextGoals = prev.goals;
      let nextDailyLogs = prev.dailyLogs;

      // 2-way reverse sync: roll back linked saving goal progress when deleting a saving transaction
      if (
        targetTx &&
        targetTx.type === 'saving' &&
        targetTx.linkedGoalId &&
        Number.isFinite(targetTx.amount) &&
        targetTx.amount > 0
      ) {
        const gid = targetTx.linkedGoalId;
        const amt = targetTx.amount;
        nextGoals = prev.goals.map((g) =>
          g.id === gid
            ? {
                ...g,
                currentProgress: Number(Math.max(0, (Number(g.currentProgress) || 0) - amt).toFixed(2)),
              }
            : g
        );
        const existingLog = prev.dailyLogs[targetTx.date];
        if (existingLog && existingLog.goalProgress?.[gid]) {
          nextDailyLogs = {
            ...prev.dailyLogs,
            [targetTx.date]: {
              ...existingLog,
              goalProgress: {
                ...existingLog.goalProgress,
                [gid]: Number(Math.max(0, (existingLog.goalProgress[gid] || 0) - amt).toFixed(2)),
              },
            },
          };
        }
      }

      return {
        ...prev,
        transactions: prev.transactions.filter((tx) => tx.id !== id),
        goals: nextGoals,
        dailyLogs: nextDailyLogs,
        // 2-way reverse sync: clear linked expense on Vault/Journal card when deleted from Finance
        bujoEntries: prev.bujoEntries.map((entry) =>
          entry.linkedTransactionId === id
            ? {
                ...entry,
                expenseAmount: undefined,
                expenseCategory: undefined,
                linkedTransactionId: undefined,
              }
            : entry
        ),
        // 2-way reverse sync: unlink Shopping item expense flag when deleted from Finance
        shoppingList: (prev.shoppingList || []).map((item) =>
          item.linkedTransactionId === id
            ? {
                ...item,
                linkedTransactionId: undefined,
                expenseSynced: false,
              }
            : item
        ),
      };
    });
  }, []);

  const upsertEmailAccount = useCallback((account: ConnectedEmailAccount) => {
    setState((prev) => {
      const exists = prev.emailAccounts.some((a) => a.id === account.id);
      return {
        ...prev,
        emailAccounts: exists
          ? prev.emailAccounts.map((a) => (a.id === account.id ? account : a))
          : [...prev.emailAccounts, account],
      };
    });
  }, []);

  const removeEmailAccount = useCallback((accountId: string) => {
    setState((prev) => ({
      ...prev,
      emailAccounts: prev.emailAccounts.filter((a) => a.id !== accountId),
    }));
  }, []);

  const mergeCalendarEvents = useCallback(
    (incoming: CalendarEventItem[], replaceSource?: 'google' | 'ics') => {
      setState((prev) => {
        const hiddenIds = prev.hiddenGoogleEventIds || readHiddenGoogleEventIds();
        const visibleIncoming = incoming.filter(
          (e) => !isGoogleCalendarEventHidden(e, hiddenIds)
        );
        const base = replaceSource
          ? prev.calendarEvents.filter((e) => e.source !== replaceSource)
          : prev.calendarEvents;
        const incomingById = new Map(visibleIncoming.map((e) => [e.id, e]));
        const preserved = base.filter(
          (e) => !incomingById.has(e.id) && !isGoogleCalendarEventHidden(e, hiddenIds)
        );
        return {
          ...prev,
          calendarEvents: [...preserved, ...visibleIncoming],
        };
      });
    },
    []
  );

  const addLocalCalendarEvent = useCallback((ev: Omit<CalendarEventItem, 'id'>) => {
    const newEv: CalendarEventItem = {
      ...ev,
      id: `cal-${Date.now()}`,
    };
    setState((prev) => ({
      ...prev,
      calendarEvents: [...prev.calendarEvents, newEv],
    }));
    return newEv;
  }, []);

  const deleteCalendarEvent = useCallback((eventId: string) => {
    setState((prev) => ({
      ...prev,
      calendarEvents: prev.calendarEvents.filter((e) => e.id !== eventId),
    }));
  }, []);

  const hideGoogleCalendarEvent = useCallback((event: CalendarEventItem) => {
    const targetId = (event?.id || '').trim();
    if (!targetId) return;
    setState((prev) => {
      const existingHidden = prev.hiddenGoogleEventIds || readHiddenGoogleEventIds();
      const nextHidden = Array.from(new Set([...existingHidden, targetId]));
      writeHiddenGoogleEventIds(nextHidden);
      return {
        ...prev,
        hiddenGoogleEventIds: nextHidden,
        calendarEvents: prev.calendarEvents.filter(
          (e) => e.id !== targetId && !isGoogleCalendarEventHidden(e, nextHidden)
        ),
      };
    });
  }, []);

  const restoreHiddenGoogleCalendarEvents = useCallback(() => {
    writeHiddenGoogleEventIds([]);
    setState((prev) => ({
      ...prev,
      hiddenGoogleEventIds: [],
    }));
  }, []);

  const updatePrivacy = useCallback((patch: Partial<AppState['privacy']>) => {
    setState((prev) => {
      const prevPriv: Partial<AppState['privacy']> = prev?.privacy || {};
      const safePrevPrivacy: AppState['privacy'] = {
        pinEnabled: Boolean(prevPriv.pinEnabled),
        appPin: undefined,
        pinHash: isValidPinHash(prevPriv.pinHash) ? prevPriv.pinHash : undefined,
        autoLockMinutes: normalizeAutoLockMinutes(prevPriv.autoLockMinutes),
        biometricEnabled: Boolean(prevPriv.biometricEnabled),
        biometricCredentialId: prevPriv.biometricCredentialId,
        hideFinancialAmounts: Boolean(prevPriv.hideFinancialAmounts),
        localOnlyMode: prevPriv.localOnlyMode ?? true,
      };
      const mergedPrivacy: AppState['privacy'] = {
        ...safePrevPrivacy,
        ...patch,
        autoLockMinutes:
          'autoLockMinutes' in patch
            ? normalizeAutoLockMinutes(patch.autoLockMinutes)
            : safePrevPrivacy.autoLockMinutes,
        appPin: undefined,
      };
      if ('pinEnabled' in patch || 'pinHash' in patch || 'appPin' in patch) {
        let nextPinHash = isValidPinHash(mergedPrivacy.pinHash) ? mergedPrivacy.pinHash : '';
        if (!nextPinHash && isValidFourDigitPin(patch.appPin)) {
          nextPinHash = hashAppPinSync(patch.appPin);
        }
        if (mergedPrivacy.pinEnabled && isValidPinHash(nextPinHash)) {
          mergedPrivacy.pinHash = nextPinHash;
          mergedPrivacy.appPin = undefined;
          writeStoredAppPinHash(nextPinHash);
        } else {
          mergedPrivacy.pinEnabled = false;
          mergedPrivacy.appPin = undefined;
          mergedPrivacy.pinHash = undefined;
          mergedPrivacy.biometricEnabled = false;
          mergedPrivacy.biometricCredentialId = undefined;
          clearStoredAppPin();
        }
      }
      // Enforce invariant: biometric lock cannot be enabled unless a valid 4-digit PIN hash exists
      if (
        patch.biometricEnabled === true &&
        !(mergedPrivacy.pinEnabled && isValidPinHash(mergedPrivacy.pinHash))
      ) {
        mergedPrivacy.biometricEnabled = false;
        mergedPrivacy.biometricCredentialId = undefined;
      }
      const nextState: AppState = {
        ...prev,
        privacy: mergedPrivacy,
      };
      persistStateByMode(nextState);
      return nextState;
    });
  }, []);

  const markFirstGoalDone = useCallback(() => {
    setState((prev) => ({
      ...prev,
      hasCompletedFirstGoal: true,
    }));
  }, []);

  const markTutorialSeen = useCallback(() => {
    setState((prev) => ({
      ...prev,
      hasSeenTutorial: true,
    }));
  }, []);

  const resetTutorial = useCallback(() => {
    setState((prev) => ({
      ...prev,
      hasSeenTutorial: false,
    }));
  }, []);

  const addShoppingItem = useCallback(
    (item: {
      name: string;
      quantity?: string;
      estimatedPrice?: number;
      category?: ShoppingCategory;
      scope?: 'personal' | 'family';
      logExpenseNow?: boolean;
      expenseCategory?: string;
      familyHouseItemId?: string;
      checked?: boolean;
    }) => {
      const trimmed = item.name.trim();
      if (!trimmed) return null;
      const validPrice =
        item.estimatedPrice && Number.isFinite(item.estimatedPrice) && item.estimatedPrice > 0
          ? item.estimatedPrice
          : undefined;
      const today = getLogicalTodayKey();
      const shouldLogNow = Boolean(item.logExpenseNow && validPrice);
      const txId = shouldLogNow
        ? `tx-shop-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`
        : undefined;
      const newItem: ShoppingItem = {
        id: `shop-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: trimmed,
        quantity: item.quantity?.trim() || undefined,
        estimatedPrice: validPrice,
        category: item.category || 'home',
        scope: item.scope || 'personal',
        checked: typeof item.checked === 'boolean' ? item.checked : shouldLogNow,
        expenseSynced: shouldLogNow,
        ...(txId ? { linkedTransactionId: txId } : {}),
        ...(item.familyHouseItemId ? { familyHouseItemId: item.familyHouseItemId } : {}),
        createdAt: today,
      };
      setState((prev) => {
        const autoTx: FinanceTransaction | null =
          shouldLogNow && validPrice && txId
            ? {
                id: txId,
                date: today,
                type: 'expense',
                amount: validPrice,
                category:
                  item.expenseCategory ||
                  inferDefaultExpenseCategory({
                    shoppingCategory: item.category || 'home',
                    content: trimmed,
                  }),
                note: item.quantity ? `${trimmed} (${item.quantity})` : trimmed,
              }
            : null;
        return {
          ...prev,
          shoppingList: [newItem, ...(prev.shoppingList || [])],
          transactions: autoTx ? [autoTx, ...prev.transactions] : prev.transactions,
        };
      });
      return newItem;
    },
    []
  );

  const toggleShoppingItem = useCallback((itemId: string) => {
    setState((prev) => {
      const target = (prev.shoppingList || []).find((i) => i.id === itemId);
      if (!target) return prev;
      const nextChecked = !target.checked;
      let nextTransactions = prev.transactions;
      let nextLinkedTxId = target.linkedTransactionId;
      let nextExpenseSynced = target.expenseSynced;

      if (nextChecked) {
        if (target.estimatedPrice && target.estimatedPrice > 0) {
          const alreadyExists = nextLinkedTxId
            ? prev.transactions.some((tx) => tx.id === nextLinkedTxId)
            : false;
          if (!alreadyExists) {
            const newTxId = `tx-shop-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
            const autoTx: FinanceTransaction = {
              id: newTxId,
              date: getLogicalTodayKey(prev.customDayStart),
              type: 'expense',
              amount: target.estimatedPrice,
              category: inferDefaultExpenseCategory({
                shoppingCategory: target.category,
                content: target.name,
              }),
              note: target.quantity ? `${target.name} (${target.quantity})` : target.name,
            };
            nextTransactions = [autoTx, ...prev.transactions];
            nextLinkedTxId = newTxId;
            nextExpenseSynced = true;
          }
        }
      } else {
        // Unchecking a bought shopping item reverts its linked expense from Finance & Reports
        if (nextLinkedTxId) {
          nextTransactions = prev.transactions.filter((tx) => tx.id !== nextLinkedTxId);
        }
        nextLinkedTxId = undefined;
        nextExpenseSynced = false;
      }

      return {
        ...prev,
        shoppingList: (prev.shoppingList || []).map((item) =>
          item.id === itemId
            ? {
                ...item,
                checked: nextChecked,
                expenseSynced: nextExpenseSynced,
                linkedTransactionId: nextLinkedTxId,
              }
            : item
        ),
        transactions: nextTransactions,
      };
    });
  }, []);

  const setShoppingItemChecked = useCallback((itemId: string, checked: boolean) => {
    setState((prev) => {
      const target = (prev.shoppingList || []).find((i) => i.id === itemId);
      if (!target || Boolean(target.checked) === checked) return prev;
      let nextTransactions = prev.transactions;
      let nextLinkedTxId = target.linkedTransactionId;
      let nextExpenseSynced = target.expenseSynced;

      if (checked) {
        if (target.estimatedPrice && target.estimatedPrice > 0) {
          const alreadyExists = nextLinkedTxId
            ? prev.transactions.some((tx) => tx.id === nextLinkedTxId)
            : false;
          if (!alreadyExists) {
            const newTxId = `tx-shop-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
            const autoTx: FinanceTransaction = {
              id: newTxId,
              date: getLogicalTodayKey(prev.customDayStart),
              type: 'expense',
              amount: target.estimatedPrice,
              category: inferDefaultExpenseCategory({
                shoppingCategory: target.category,
                content: target.name,
              }),
              note: target.quantity ? `${target.name} (${target.quantity})` : target.name,
            };
            nextTransactions = [autoTx, ...prev.transactions];
            nextLinkedTxId = newTxId;
            nextExpenseSynced = true;
          }
        }
      } else {
        if (nextLinkedTxId) {
          nextTransactions = prev.transactions.filter((tx) => tx.id !== nextLinkedTxId);
        }
        nextLinkedTxId = undefined;
        nextExpenseSynced = false;
      }

      return {
        ...prev,
        shoppingList: (prev.shoppingList || []).map((item) =>
          item.id === itemId
            ? {
                ...item,
                checked,
                expenseSynced: nextExpenseSynced,
                linkedTransactionId: nextLinkedTxId,
              }
            : item
        ),
        transactions: nextTransactions,
      };
    });
  }, []);

  const updateShoppingItem = useCallback(
    (
      itemId: string,
      patch: Partial<
        Pick<
          ShoppingItem,
          'name' | 'quantity' | 'estimatedPrice' | 'category' | 'scope' | 'familyHouseItemId' | 'checked'
        >
      >
    ) => {
      setState((prev) => {
        const target = (prev.shoppingList || []).find((i) => i.id === itemId);
        if (!target) return prev;
        const merged: ShoppingItem = { ...target, ...patch };
        let nextTransactions = prev.transactions;
        let nextLinkedTxId = merged.linkedTransactionId;
        let nextExpenseSynced = merged.expenseSynced;

        const validPrice =
          merged.estimatedPrice && Number.isFinite(merged.estimatedPrice) && merged.estimatedPrice > 0
            ? merged.estimatedPrice
            : undefined;
        const txNote = merged.quantity ? `${merged.name} (${merged.quantity})` : merged.name;
        const txCat = inferDefaultExpenseCategory({
          shoppingCategory: merged.category,
          content: merged.name,
        });

        if (merged.checked) {
          if (validPrice) {
            const existingTx = nextLinkedTxId
              ? prev.transactions.find((tx) => tx.id === nextLinkedTxId)
              : undefined;
            if (existingTx) {
              nextTransactions = prev.transactions.map((tx) =>
                tx.id === existingTx.id
                  ? { ...tx, amount: validPrice, note: txNote, category: txCat }
                  : tx
              );
              nextExpenseSynced = true;
            } else {
              const newTxId = `tx-shop-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
              nextTransactions = [
                {
                  id: newTxId,
                  date: getLogicalTodayKey(prev.customDayStart),
                  type: 'expense',
                  amount: validPrice,
                  category: txCat,
                  note: txNote,
                },
                ...prev.transactions,
              ];
              nextLinkedTxId = newTxId;
              nextExpenseSynced = true;
            }
          } else if (nextLinkedTxId) {
            nextTransactions = prev.transactions.filter((tx) => tx.id !== nextLinkedTxId);
            nextLinkedTxId = undefined;
            nextExpenseSynced = false;
          }
        } else if (nextLinkedTxId) {
          nextTransactions = prev.transactions.filter((tx) => tx.id !== nextLinkedTxId);
          nextLinkedTxId = undefined;
          nextExpenseSynced = false;
        }

        return {
          ...prev,
          shoppingList: (prev.shoppingList || []).map((item) =>
            item.id === itemId
              ? {
                  ...merged,
                  estimatedPrice: validPrice,
                  linkedTransactionId: nextLinkedTxId,
                  expenseSynced: nextExpenseSynced,
                }
              : item
          ),
          transactions: nextTransactions,
        };
      });
    },
    []
  );

  const deleteShoppingItem = useCallback((itemId: string) => {
    setState((prev) => {
      const target = (prev.shoppingList || []).find((item) => item.id === itemId);
      const nextTransactions = target?.linkedTransactionId
        ? prev.transactions.filter((tx) => tx.id !== target.linkedTransactionId)
        : prev.transactions;
      return {
        ...prev,
        shoppingList: (prev.shoppingList || []).filter((item) => item.id !== itemId),
        transactions: nextTransactions,
      };
    });
  }, []);

  const clearCheckedShoppingItems = useCallback(() => {
    setState((prev) => ({
      ...prev,
      shoppingList: (prev.shoppingList || []).filter((item) => !item.checked),
    }));
  }, []);

  const addTodoItem = useCallback(
    (item: {
      title: string;
      dueDate?: string;
      reminderTime?: string;
      priority?: TodoPriority;
      tags?: string[];
    }) => {
      const trimmed = item.title.trim();
      if (!trimmed) return null;
      const cleanedTags = inferAutoTags({
        type: item.priority === 'high' ? 'priority' : 'task',
        content: trimmed,
        existingTags: item.tags,
      });
      const newTodo: TodoItem = {
        id: `todo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: trimmed,
        dueDate: item.dueDate?.trim() || undefined,
        reminderTime: item.reminderTime?.trim() || undefined,
        priority: item.priority || 'medium',
        tags: cleanedTags.length > 0 ? cleanedTags : undefined,
        done: false,
        createdAt: getLogicalTodayKey(),
      };
      setState((prev) => ({
        ...prev,
        todoList: [newTodo, ...(prev.todoList || [])],
        customTags:
          cleanedTags.length > 0
            ? Array.from(new Set([...(prev.customTags || DEFAULT_JOURNAL_TAGS), ...cleanedTags]))
            : prev.customTags,
        points: prev.points + 3,
      }));
      return newTodo;
    },
    []
  );

  const updateTodoItem = useCallback(
    (
      todoId: string,
      patch: Partial<Pick<TodoItem, 'title' | 'dueDate' | 'reminderTime' | 'priority' | 'tags'>>
    ) => {
      setState((prev) => ({
        ...prev,
        todoList: (prev.todoList || []).map((item) =>
          item.id === todoId ? { ...item, ...patch } : item
        ),
      }));
    },
    []
  );

  const toggleTodoItem = useCallback((todoId: string) => {
    setState((prev) => {
      const target = (prev.todoList || []).find((t) => t.id === todoId);
      const deltaPts = target && !target.done ? 8 : 0;
      return {
        ...prev,
        todoList: (prev.todoList || []).map((item) =>
          item.id === todoId ? { ...item, done: !item.done } : item
        ),
        points: prev.points + deltaPts,
      };
    });
  }, []);

  const deleteTodoItem = useCallback((todoId: string) => {
    setState((prev) => ({
      ...prev,
      todoList: (prev.todoList || []).filter((item) => item.id !== todoId),
    }));
  }, []);

  const clearCompletedTodos = useCallback(() => {
    setState((prev) => ({
      ...prev,
      todoList: (prev.todoList || []).filter((item) => !item.done),
    }));
  }, []);

  const updateUserName = useCallback((userName: string) => {
    setState((prev) => ({ ...prev, userName }));
  }, []);

  const restoreState = useCallback(
    (
      nextState: AppState,
      options?: {
        replaceMode?: boolean;
        backupExtras?: BackupAuxiliaryData | null;
      }
    ) => {
      try {
        const replaceMode = Boolean(options?.replaceMode);
        skipNextMilestoneDiffRef.current = true;
        setState((prev) => {
          const migrated = migrateState(nextState);
          const migratedPriv: Partial<AppState['privacy']> = migrated?.privacy || {};
          const incomingPinHash = isValidPinHash(migratedPriv.pinHash)
            ? migratedPriv.pinHash
            : isValidFourDigitPin(migratedPriv.appPin)
            ? hashAppPinSync(migratedPriv.appPin)
            : '';
          const localExistingPinHash = isValidPinHash(prev?.privacy?.pinHash)
            ? prev.privacy.pinHash
            : readStoredAppPinHash();
          // Keep device-local hashed PIN intact when restoring a cloud/backup snapshot that strips PIN for security
          const resolvedPinHash = localExistingPinHash || incomingPinHash;
          const pinEnabled = Boolean(
            resolvedPinHash &&
              (localExistingPinHash
                ? prev?.privacy?.pinEnabled ?? true
                : migratedPriv.pinEnabled ?? true)
          );
          if (pinEnabled && resolvedPinHash) {
            writeStoredAppPinHash(resolvedPinHash);
          } else if (!localExistingPinHash) {
            clearStoredAppPin();
          }
          writeHiddenGoogleEventIds(migrated.hiddenGoogleEventIds || []);
          if (options?.backupExtras || replaceMode) {
            const hasShownMilestonesField =
              options?.backupExtras?.hasShownMilestonesField ??
              Boolean(nextState && isPlainObject(nextState.shownMilestones));
            applyBackupAuxiliaryData(
              options?.backupExtras ?? {
                hasShownMilestonesField,
                shownMilestones: hasShownMilestonesField ? migrated.shownMilestones || {} : null,
              },
              { replaceMode }
            );
          } else if (nextState && isPlainObject(nextState.shownMilestones)) {
            writeSisterShownMilestones(migrated.shownMilestones || {});
          }
          // In Replace mode (.json backup restore or exiting Demo Mode), strictly use the incoming dailyLogs/healthData
          // without merging stale or demo local device health telemetry on top.
          const prevHealthIsDemo = isDemoHealthSourceLabel(prev.healthData?.primarySource);
          return {
            ...migrated,
            dailyLogs: replaceMode
              ? migrated.dailyLogs
              : mergeLocalHealthFieldsIntoDailyLogs(migrated.dailyLogs, prev.dailyLogs),
            healthData: replaceMode
              ? migrated.healthData
              : nextState?.healthData
              ? migrated.healthData
              : prevHealthIsDemo
              ? migrated.healthData
              : prev.healthData,
            privacy: {
              pinEnabled,
              appPin: undefined,
              pinHash: pinEnabled ? resolvedPinHash : undefined,
              autoLockMinutes: normalizeAutoLockMinutes(
                prev?.privacy?.autoLockMinutes ?? migratedPriv.autoLockMinutes
              ),
              hideFinancialAmounts: Boolean(migratedPriv.hideFinancialAmounts),
              localOnlyMode: migratedPriv.localOnlyMode ?? true,
              biometricEnabled: Boolean(prev?.privacy?.biometricEnabled),
              biometricCredentialId: prev?.privacy?.biometricCredentialId,
            },
          };
        });
      } catch {
        // Ignore malformed external/cloud snapshot payloads rather than crashing UI
      }
    },
    []
  );

  const resetAllData = useCallback(() => {
    skipNextMilestoneDiffRef.current = true;
    clearMemoryTokens();
    clearStoredAppPin();
    try {
      const PRESERVED_ENTITLEMENT_KEYS = new Set([
        'cattery_pro_entitlement_v1',
        'cattery_pro_receipt_v1',
        'cattery_dev_mode_unlocked_v1',
        'cattery_dev_pro_access_v1',
      ]);
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i += 1) {
        const key = localStorage.key(i);
        if (!key || PRESERVED_ENTITLEMENT_KEYS.has(key)) continue;
        if (
          key === STORAGE_KEY ||
          key.startsWith(`${STORAGE_KEY}_`) ||
          key.startsWith('cattery_') ||
          key.startsWith('bloomnote_') ||
          key.startsWith('calm-bujo') ||
          key.startsWith('demo_') ||
          key.startsWith('diary_') ||
          key.startsWith('google_calendar_') ||
          key === 'hasSelectedInitialFontSize' ||
          /family|community|shared_?cats|park_?cats|tarot|sister|period|mood_hide/i.test(key)
        ) {
          keysToRemove.push(key);
        }
      }
      keysToRemove.forEach((k) => {
        try {
          localStorage.removeItem(k);
        } catch {
          // ignore per-key removal errors
        }
      });
    } catch {
      // ignore localStorage errors
    }
    try {
      sessionStorage.clear();
    } catch {
      // ignore sessionStorage errors
    }
    setState((prev) => {
      const empty = createEmptyAppState({
        language: prev.language,
        theme: prev.theme,
        themeScheduleStart: prev.themeScheduleStart,
        themeScheduleEnd: prev.themeScheduleEnd,
        accentTheme: prev.accentTheme,
        hasSeenTutorial: false,
      });
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(empty));
      } catch {
        // ignore storage errors
      }
      return empty;
    });
  }, []);

  const toggleFocusDimension = useCallback((dateKey: string, dim: LifeDimension) => {
    setState((prev) => {
      const existing: DailyTrackerLog = prev.dailyLogs[dateKey] || {
        date: dateKey,
        goalProgress: {},
        moodTags: [],
        focusDimensions: [],
      };
      const has = existing.focusDimensions.includes(dim);
      const nextDims = has
        ? existing.focusDimensions.filter((d) => d !== dim)
        : [...existing.focusDimensions, dim];
      return {
        ...prev,
        dailyLogs: {
          ...prev.dailyLogs,
          [dateKey]: {
            ...existing,
            focusDimensions: nextDims,
          },
        },
      };
    });
  }, []);

  const updatePeriodSettings = useCallback((patch: Partial<PeriodTrackerSettings>) => {
    setState((prev) => ({
      ...prev,
      periodSettings: {
        ...DEFAULT_PERIOD_SETTINGS,
        ...(prev.periodSettings || {}),
        ...patch,
      },
    }));
  }, []);

  const updateTimePeriodSchedule = useCallback((patch: Partial<TimePeriodSchedule>) => {
    setState((prev) => ({
      ...prev,
      timePeriodSchedule: normalizeTimePeriodSchedule({
        ...(prev.timePeriodSchedule || {}),
        ...patch,
      }),
    }));
  }, []);

  const updateCustomDayStart = useCallback((patch: Partial<CustomDayStartSettings>) => {
    setState((prev) => {
      const next = normalizeCustomDayStart({
        ...(prev.customDayStart || {}),
        ...patch,
      });
      setActiveLogicalDaySettings(next);
      return {
        ...prev,
        customDayStart: next,
      };
    });
  }, []);

  const confirmMorningNewDay = useCallback(() => {
    const realTodayKey = formatCalendarDateKey(new Date());
    setState((prev) => {
      const next = normalizeCustomDayStart({
        ...(prev.customDayStart || {}),
        manualRolloverConfirmedDate: realTodayKey,
      });
      setActiveLogicalDaySettings(next);
      return {
        ...prev,
        customDayStart: next,
      };
    });
  }, []);

  const addPeriodCycle = useCallback(
    (entry: Omit<PeriodCycleEntry, 'id' | 'createdAt'>): PeriodCycleEntry => {
      const created: PeriodCycleEntry = {
        ...entry,
        id: `period-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        createdAt: getLogicalTodayKey(),
      };
      setState((prev) => {
        const existing = prev.periodLogs || [];
        // Prevent duplicate cycle entries on the exact same startDate by updating it instead
        const matchIdx = existing.findIndex((p) => p.startDate === entry.startDate);
        const nextLogs =
          matchIdx >= 0
            ? existing.map((p, idx) =>
                idx === matchIdx
                  ? {
                      ...p,
                      ...entry,
                    }
                  : p
              )
            : [...existing, created];
        return {
          ...prev,
          periodLogs: nextLogs.sort((a, b) => a.startDate.localeCompare(b.startDate)),
        };
      });
      return created;
    },
    []
  );

  const updatePeriodCycle = useCallback(
    (id: string, patch: Partial<Omit<PeriodCycleEntry, 'id' | 'createdAt'>>) => {
      setState((prev) => ({
        ...prev,
        periodLogs: (prev.periodLogs || [])
          .map((p) => (p.id === id ? { ...p, ...patch } : p))
          .sort((a, b) => a.startDate.localeCompare(b.startDate)),
      }));
    },
    []
  );

  const deletePeriodCycle = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      periodLogs: (prev.periodLogs || []).filter((p) => p.id !== id),
    }));
  }, []);

  const dismissPeriodAlertToday = useCallback(() => {
    setState((prev) => {
      const today = getLogicalTodayKey(prev.customDayStart);
      return {
        ...prev,
        periodSettings: {
          ...DEFAULT_PERIOD_SETTINGS,
          ...(prev.periodSettings || {}),
          assistantDismissedDate: today,
        },
      };
    });
  }, []);

  const updateBudgetSettings = useCallback((patch: Partial<BudgetSettings>) => {
    setState((prev) => ({
      ...prev,
      budgetSettings: {
        enabled: false,
        ...(prev.budgetSettings || {}),
        ...patch,
      },
    }));
  }, []);

  const setDriveSyncMeta = useCallback(
    (meta: { lastDriveSyncAt: string; driveBackupFileId?: string }) => {
      setState((prev) => ({
        ...prev,
        lastDriveSyncAt: meta.lastDriveSyncAt,
        driveBackupFileId: meta.driveBackupFileId ?? prev.driveBackupFileId,
      }));
    },
    []
  );

  const setGoogleFitEnabled = useCallback((enabled: boolean) => {
    setState((prev) => ({
      ...prev,
      googleFitEnabled: enabled,
    }));
  }, []);

  const setTrackSleepEnabled = useCallback((enabled: boolean) => {
    setState((prev) => ({
      ...prev,
      trackSleepEnabled: enabled,
    }));
  }, []);

  const setTrackStepsEnabled = useCallback((enabled: boolean) => {
    setState((prev) => ({
      ...prev,
      trackStepsEnabled: enabled,
    }));
  }, []);

  const setNotificationsEnabled = useCallback((enabled: boolean) => {
    setState((prev) => ({
      ...prev,
      notificationsEnabled: enabled,
    }));
  }, []);

  const updatePwaReminderSettings = useCallback(
    (patch: Partial<NonNullable<AppState['pwaReminderSettings']>>) => {
      setState((prev) => ({
        ...prev,
        pwaReminderSettings: {
          catFeedingEnabled: prev.pwaReminderSettings?.catFeedingEnabled ?? true,
          catFeedingTime: prev.pwaReminderSettings?.catFeedingTime ?? '12:00',
          dailyTarotEnabled: prev.pwaReminderSettings?.dailyTarotEnabled ?? true,
          dailyTarotTime: prev.pwaReminderSettings?.dailyTarotTime ?? '08:30',
          eveningSummaryEnabled: prev.pwaReminderSettings?.eveningSummaryEnabled ?? true,
          eveningSummaryTime: prev.pwaReminderSettings?.eveningSummaryTime ?? '20:30',
          ...patch,
        },
      }));
    },
    []
  );

  const toggleRestDay = useCallback((dateKey?: string, explicitValue?: boolean) => {
    setState((prev) => {
      const targetDate = dateKey || getLogicalTodayKey(prev.customDayStart);
      const existing: DailyTrackerLog = prev.dailyLogs[targetDate] || {
        date: targetDate,
        goalProgress: {},
        moodTags: [],
        focusDimensions: [],
      };
      const nextRestDay =
        typeof explicitValue === 'boolean' ? explicitValue : !Boolean(existing.restDay);

      // Freeze cat hunger decay anchor when activating Rest Day (never rewind past an already-newer date)
      const nextCats = nextRestDay
        ? prev.cats.map((c) => {
            if (!c.unlocked || c.inHallOfFame || c.archivedRetired) return c;
            const nextDecayDate =
              !c.lastFullnessDecayDate || targetDate > c.lastFullnessDecayDate
                ? targetDate
                : c.lastFullnessDecayDate;
            return { ...c, lastFullnessDecayDate: nextDecayDate };
          })
        : prev.cats;

      return {
        ...prev,
        cats: nextCats,
        dailyLogs: {
          ...prev.dailyLogs,
          [targetDate]: {
            ...existing,
            restDay: nextRestDay,
          },
        },
      };
    });
  }, []);

  const setCloudSyncMeta = useCallback(
    (patch: {
      cloudSyncEnabled?: boolean;
      lastCloudSyncAt?: string;
      cloudAccountEmail?: string;
    }) => {
      setState((prev) => ({
        ...prev,
        ...(patch.cloudSyncEnabled !== undefined
          ? { cloudSyncEnabled: patch.cloudSyncEnabled }
          : {}),
        ...(patch.lastCloudSyncAt !== undefined ? { lastCloudSyncAt: patch.lastCloudSyncAt } : {}),
        ...(patch.cloudAccountEmail !== undefined
          ? { cloudAccountEmail: patch.cloudAccountEmail }
          : {}),
      }));
    },
    []
  );

  const applyGoogleFitSync = useCallback(
    (
      dateKey: string,
      summary: GoogleFitDailySummary
    ): {
      stepsDelta: number;
      caloriesDelta: number;
      updatedGoalTitles: string[];
    } => {
      let result = {
        stepsDelta: 0,
        caloriesDelta: 0,
        updatedGoalTitles: [] as string[],
      };

      setState((prev) => {
        const existingLog: DailyTrackerLog = prev.dailyLogs[dateKey] || {
          date: dateKey,
          goalProgress: {},
          goalFoodAwarded: {},
          moodTags: [],
          focusDimensions: [],
        };

        const prevDateHealthForFit = prev.healthData?.recordsByDate?.[dateKey];
        const stepsIsManualFit =
          existingLog.stepsDataSource === 'manual' ||
          prevDateHealthForFit?.stepsSourceOrigin === 'manual';
        const sleepIsManualFit =
          existingLog.sleepDataSource === 'manual' ||
          prevDateHealthForFit?.sleepSourceOrigin === 'manual';

        const prevSyncedSteps = existingLog.googleFitSyncedSteps || 0;
        const prevSyncedCalories = existingLog.googleFitSyncedCalories || 0;
        const nextSteps = stepsIsManualFit
          ? existingLog.googleFitSteps
          : typeof summary.steps === 'number'
          ? Math.max(prevSyncedSteps, summary.steps)
          : existingLog.googleFitSteps;
        const nextCalories =
          typeof summary.calories === 'number'
            ? Math.max(prevSyncedCalories, summary.calories)
            : existingLog.googleFitCalories;

        const stepsDelta =
          !stepsIsManualFit && typeof summary.steps === 'number'
            ? Math.max(0, summary.steps - prevSyncedSteps)
            : 0;
        const caloriesDelta =
          typeof summary.calories === 'number'
            ? Math.max(0, summary.calories - prevSyncedCalories)
            : 0;

        const syncedFitSleepMinutes = sleepIsManualFit ? null : resolveSleepMinutes(summary);
        const syncedFitSleepHours =
          syncedFitSleepMinutes !== null ? syncedFitSleepMinutes / 60 : undefined;

        let nextDailyLogs: Record<string, DailyTrackerLog> = {
          ...prev.dailyLogs,
          [dateKey]: {
            ...existingLog,
            ...(syncedFitSleepMinutes !== null
              ? {
                  sleepMinutes: syncedFitSleepMinutes,
                  sleepHours: syncedFitSleepHours,
                  ...(summary.sleepBedtime ? { sleepBedtime: summary.sleepBedtime } : {}),
                  ...(summary.sleepStartIso ? { sleepStartIso: summary.sleepStartIso } : {}),
                  sleepQuality:
                    summary.sleepQuality ||
                    deriveSleepQuality(syncedFitSleepHours) ||
                    existingLog.sleepQuality,
                  sleepSource: 'Google Fit',
                  sleepDataSource: 'health_connect' as HealthDataOrigin,
                }
              : {}),
            ...(!stepsIsManualFit && nextSteps !== undefined
              ? {
                  googleFitSteps: nextSteps,
                  stepsDataSource: 'health_connect' as HealthDataOrigin,
                }
              : {}),
            ...(nextCalories !== undefined ? { googleFitCalories: nextCalories } : {}),
            ...(summary.heartRateBpm !== undefined
              ? { googleFitHeartRateBpm: summary.heartRateBpm }
              : {}),
            ...(summary.bloodPressure !== undefined
              ? { googleFitBloodPressure: summary.bloodPressure }
              : {}),
            googleFitSyncedSteps:
              !stepsIsManualFit && typeof summary.steps === 'number'
                ? Math.max(prevSyncedSteps, summary.steps)
                : prevSyncedSteps,
            googleFitSyncedCalories:
              typeof summary.calories === 'number'
                ? Math.max(prevSyncedCalories, summary.calories)
                : prevSyncedCalories,
          },
        };

        let nextGoals = prev.goals;
        let nextCats = prev.cats;
        let nextWeeklyBonusKeys = prev.weeklyBonusKeys;
        let nextPoints = prev.points;
        const nextSnoozedGoalsUntil = { ...(prev.snoozedGoalsUntil || {}) };
        const updatedGoalTitles: string[] = [];
        const fitUnlockedCatIds: string[] = [];

        const applyDeltaToGoal = (goal: Goal, delta: number) => {
          if (delta <= 0) return;
          delete nextSnoozedGoalsUntil[goal.id];
          const dayLog = nextDailyLogs[dateKey];
          const prevVal = dayLog.goalProgress[goal.id] || 0;
          const nextVal = prevVal + delta;

          nextDailyLogs = {
            ...nextDailyLogs,
            [dateKey]: {
              ...dayLog,
              ...(Array.isArray(dayLog.dismissedGoalIds)
                ? {
                    dismissedGoalIds: dayLog.dismissedGoalIds.filter((id) => id !== goal.id),
                  }
                : {}),
              goalProgress: {
                ...dayLog.goalProgress,
                [goal.id]: nextVal,
              },
            },
          };

          const { foodDelta, newAwardedToday, nextWeeklyBonusKeys: wbKeys } = computeFoodAward(
            { ...prev, weeklyBonusKeys: nextWeeklyBonusKeys },
            goal,
            dateKey,
            prevVal,
            nextVal,
            nextDailyLogs
          );
          nextWeeklyBonusKeys = wbKeys;
          nextDailyLogs[dateKey].goalFoodAwarded = {
            ...(nextDailyLogs[dateKey].goalFoodAwarded || {}),
            [goal.id]: newAwardedToday,
          };

          let fitRolledCoat: CatCoat | null = null;
          let fitRevealedCat: CompanionCat | null = null;
          nextCats = nextCats.map((c) => {
            if (c.goalId !== goal.id) return c;
            if (!c.unlocked) {
              if (isGoalAlreadyCompleted(goal)) {
                return c;
              }
              if (!canUnlockMoreStarterCats(nextCats)) {
                return c;
              }
              const unlockedPool: CatCoat[] = [
                ...nextCats.filter((x) => x.unlocked && !x.isSecret).map((x) => x.coat),
                ...((prev.localFamilyRoom?.sharedGoals || [])
                  .filter((fg) => fg.currentTotal > 0 && fg.catCoat)
                  .map((fg) => fg.catCoat)),
              ];
              const freshCoat = pickDiverseCatCoat(c.dimension, unlockedPool);
              fitRolledCoat = freshCoat;
              const resolvedName =
                c.name === 'น้องแมวปริศนา'
                  ? pickUniqueCatName(
                      nextCats.map((x) => x.name),
                      prev.language
                    )
                  : c.name;
              const revealed: CompanionCat = {
                ...c,
                coat: freshCoat,
                name: resolvedName,
                unlocked: true,
                unlockedAt: dateKey,
                lastProgressAt: dateKey,
                lastFullnessDecayDate: dateKey,
                happiness: Math.min(100, c.happiness + 15),
                xp: c.xp + 25,
                foodUnits: (c.foodUnits || 0) + foodDelta + 30,
              };
              fitRevealedCat = revealed;
              return revealed;
            }
            return {
              ...c,
              unlocked: true,
              unlockedAt: c.unlockedAt || dateKey,
              lastProgressAt: dateKey,
              foodUnits: (c.foodUnits || 0) + foodDelta,
            };
          });
          nextGoals = nextGoals.map((g) =>
            g.id === goal.id
              ? {
                  ...g,
                  currentProgress: Math.max(0, g.currentProgress + delta),
                  snoozedUntil: undefined,
                  ...(fitRolledCoat ? { catCoat: fitRolledCoat } : {}),
                }
              : g
          );
          if (fitRevealedCat) {
            fitUnlockedCatIds.push((fitRevealedCat as CompanionCat).id);
          }
          nextPoints += 10;
          updatedGoalTitles.push(goal.title);
        };

        if (stepsDelta > 0) {
          const stepGoals = prev.goals.filter((g) => {
            if (g.trackingEnded) return false;
            if (!isStepGoalUnit(g.unit) || isMinuteGoalUnit(g.unit) || isHourGoalUnit(g.unit)) {
              return false;
            }
            const metric = inferHealthConnectMetricForGoal(g);
            return metric === 'steps' && isHealthConnectMetricCompatibleWithUnit('steps', g.unit);
          });
          stepGoals.forEach((g) => applyDeltaToGoal(g, stepsDelta));
        }

        if (caloriesDelta > 0) {
          const calorieGoals = prev.goals.filter(
            (g) =>
              !g.trackingEnded &&
              g.dimension === 'physical' &&
              /แคล|kcal|calor|เผาผลาญ|burn/i.test(`${g.title} ${g.actionPlanTitle} ${g.unit}`) &&
              /kcal|แคล|cal/i.test((g.unit || '').trim())
          );
          calorieGoals.forEach((g) => applyDeltaToGoal(g, caloriesDelta));
        }

        if (syncedFitSleepMinutes !== null && syncedFitSleepMinutes > 0) {
          const sleepGoals = prev.goals.filter((g) => {
            if (g.trackingEnded) return false;
            const metric = inferHealthConnectMetricForGoal(g);
            return metric === 'sleep' && isHealthConnectMetricCompatibleWithUnit('sleep', g.unit);
          });
          sleepGoals.forEach((g) => {
            if (isDailySingleCheckDoneToday(g, nextDailyLogs, dateKey)) return;
            const targetVal = evaluateSleepGoalSyncValue(g, {
              sleepMinutes: syncedFitSleepMinutes,
              sleepBedtime: summary.sleepBedtime,
              sleepStartIso: summary.sleepStartIso,
            });
            if (targetVal === null || targetVal <= 0) return;
            const prevVal = nextDailyLogs[dateKey].goalProgress[g.id] || 0;
            const delta = Number((targetVal - prevVal).toFixed(2));
            if (delta > 0) {
              applyDeltaToGoal(g, delta);
            }
          });
        }

        const prevHealth = prev.healthData || {
          enabled: true,
          autoSyncGoals: true,
          primarySource: 'Health Connect',
          recordsByDate: {},
        };
        const prevDateHealth = prevHealth.recordsByDate[dateKey];
        const mergedFitSleepMinutes =
          syncedFitSleepMinutes ?? resolveSleepMinutes(prevDateHealth);
        const mergedFitSleepHours =
          mergedFitSleepMinutes !== null ? mergedFitSleepMinutes / 60 : undefined;
        const mergedFitHealthRecord: HealthDailyRecord = {
          date: dateKey,
          steps: nextSteps ?? prevDateHealth?.steps,
          sleepMinutes: mergedFitSleepMinutes ?? undefined,
          sleepHours: mergedFitSleepHours,
          ...(summary.sleepBedtime || prevDateHealth?.sleepBedtime
            ? { sleepBedtime: summary.sleepBedtime || prevDateHealth?.sleepBedtime }
            : {}),
          ...(summary.sleepStartIso || prevDateHealth?.sleepStartIso
            ? { sleepStartIso: summary.sleepStartIso || prevDateHealth?.sleepStartIso }
            : {}),
          sleepQuality:
            summary.sleepQuality ||
            deriveSleepQuality(mergedFitSleepHours) ||
            prevDateHealth?.sleepQuality,
          workoutMinutes: prevDateHealth?.workoutMinutes,
          workoutSessions: prevDateHealth?.workoutSessions,
          workoutTypes: prevDateHealth?.workoutTypes,
          calories: nextCalories ?? prevDateHealth?.calories,
          heartRateBpm: summary.heartRateBpm ?? prevDateHealth?.heartRateBpm,
          bloodPressure: summary.bloodPressure ?? prevDateHealth?.bloodPressure,
          source: prevDateHealth?.source || 'Google Fit',
          updatedAt: summary.syncedAt,
        };

        const workingFitState: AppState = {
          ...prev,
          goals: nextGoals,
          cats: nextCats,
          foodUnits: nextCats.reduce((sum, c) => sum + (c.foodUnits || 0), 0),
          weeklyBonusKeys: nextWeeklyBonusKeys,
          points: nextPoints,
          dailyLogs: nextDailyLogs,
          snoozedGoalsUntil: nextSnoozedGoalsUntil,
          pendingUnlockCatIds: appendPendingUnlockCatIds(
            prev.pendingUnlockCatIds,
            fitUnlockedCatIds
          ),
          lastGoogleFitSyncAt: summary.syncedAt,
          healthData: {
            ...prevHealth,
            lastSyncedAt: summary.syncedAt,
            recordsByDate: {
              ...prevHealth.recordsByDate,
              [dateKey]: mergedFitHealthRecord,
            },
          },
        };

        result = { stepsDelta, caloriesDelta, updatedGoalTitles };

        return workingFitState;
      });

      return result;
    },
    []
  );

  const setHealthConnectSettings = useCallback(
    (
      patch: Partial<
        Pick<
          HealthConnectData,
          | 'enabled'
          | 'autoSyncGoals'
          | 'primarySource'
          | 'nativeAutoSyncEnabled'
          | 'nativeConnectedAt'
          | 'lastSyncMode'
          | 'lastSyncedAt'
        >
      >
    ) => {
      setState((prev) => {
        const current: HealthConnectData = prev.healthData || {
          enabled: false,
          autoSyncGoals: true,
          primarySource: 'Health Connect',
          recordsByDate: {},
        };
        return {
          ...prev,
          healthData: {
            ...current,
            ...patch,
          },
        };
      });
    },
    []
  );

  const applyHealthConnectToGoalsState = (
    prev: AppState,
    dateKey: string,
    record: HealthDailyRecord,
    opts?: { forceGoalId?: string; onlyEnabledGoals?: boolean }
  ): {
    nextState: AppState;
    updatedGoalTitles: string[];
    completedGoalTitles: string[];
    coinsEarned: number;
    foodEarned: number;
    xpEarned: number;
  } => {
    const existingLog: DailyTrackerLog = prev.dailyLogs[dateKey] || {
      date: dateKey,
      goalProgress: {},
      goalFoodAwarded: {},
      moodTags: [],
      focusDimensions: [],
    };

    let nextDailyLogs: Record<string, DailyTrackerLog> = {
      ...prev.dailyLogs,
      [dateKey]: { ...existingLog },
    };
    let nextGoals = prev.goals;
    let nextCats = prev.cats;
    let nextWeeklyBonusKeys = prev.weeklyBonusKeys;
    let nextPoints = prev.points;
    let coinsEarned = 0;
    let foodEarned = 0;
    let xpEarned = 0;
    const nextSnoozedGoalsUntil = { ...(prev.snoozedGoalsUntil || {}) };
    const updatedGoalTitles: string[] = [];
    const completedGoalTitles: string[] = [];
    const hcUnlockedCatIds: string[] = [];

    const harmonyMult =
      (hasSecretBuff(prev.cats, 'secret_crystal') ? 1.1 : 1) *
      (hasSecretBuff(prev.cats, 'secret_harmony') ? 1.05 : 1);
    const activeBuddyFoodMult = hasSecretBuff(prev.cats, 'secret_active_buddy') ? 1.1 : 1;

    const creditGoalToTargetValue = (goal: Goal, metricValue: number) => {
      if (!Number.isFinite(metricValue) || metricValue <= 0) return;
      if (isDailySingleCheckDoneToday(goal, nextDailyLogs, dateKey)) return;
      const dayLog = nextDailyLogs[dateKey];
      const prevLogged = dayLog.goalProgress[goal.id] || 0;
      const isSingleCheckDaily = isDailySingleCheckGoal(goal);
      const desiredValue = isSingleCheckDaily
        ? Math.min(1, Number(metricValue.toFixed(1)))
        : Number(metricValue.toFixed(1));
      const delta = Number((desiredValue - prevLogged).toFixed(1));
      if (delta <= 0) return;

      delete nextSnoozedGoalsUntil[goal.id];
      const nextVal = Number((prevLogged + delta).toFixed(1));
      const prevAutoLinked = Array.isArray(dayLog.autoLinkedGoalIds)
        ? dayLog.autoLinkedGoalIds
        : [];
      const nextAutoLinked =
        isSingleCheckDaily && nextVal >= 1
          ? Array.from(new Set([...prevAutoLinked, goal.id]))
          : dayLog.autoLinkedGoalIds;

      nextDailyLogs = {
        ...nextDailyLogs,
        [dateKey]: {
          ...dayLog,
          ...(Array.isArray(dayLog.dismissedGoalIds)
            ? {
                dismissedGoalIds: dayLog.dismissedGoalIds.filter((id) => id !== goal.id),
              }
            : {}),
          ...(nextAutoLinked !== undefined ? { autoLinkedGoalIds: nextAutoLinked } : {}),
          goalProgress: {
            ...dayLog.goalProgress,
            [goal.id]: nextVal,
          },
        },
      };

      const {
        foodDelta,
        newAwardedToday,
        nextWeeklyBonusKeys: wbKeys,
        xpMult,
      } = computeFoodAward(
        { ...prev, weeklyBonusKeys: nextWeeklyBonusKeys },
        goal,
        dateKey,
        prevLogged,
        nextVal,
        nextDailyLogs
      );
      nextWeeklyBonusKeys = wbKeys;
      nextDailyLogs[dateKey].goalFoodAwarded = {
        ...(nextDailyLogs[dateKey].goalFoodAwarded || {}),
        [goal.id]: newAwardedToday,
      };

      const targetPerDay = Math.max(1, goal.dailyTarget || goal.periodTarget || 1);
      const justCompletedToday = prevLogged < targetPerDay && nextVal >= targetPerDay;
      const buffedFoodDelta = Math.round(foodDelta * activeBuddyFoodMult);
      const baseSessionXp = justCompletedToday ? 20 : 12;
      const catXpGain = Math.round(baseSessionXp * xpMult * harmonyMult);

      let hcRolledCoat: CatCoat | null = null;
      let hcRevealedCat: CompanionCat | null = null;
      let goalFoodAwardedNow = 0;
      let goalXpAwardedNow = 0;

      nextCats = nextCats.map((c) => {
        if (c.goalId !== goal.id) return c;
        if (!c.unlocked) {
          if (isGoalAlreadyCompleted(goal)) {
            return c;
          }
          if (!canUnlockMoreStarterCats(nextCats)) {
            return c;
          }
          const unlockedPool: CatCoat[] = [
            ...nextCats.filter((x) => x.unlocked && !x.isSecret).map((x) => x.coat),
            ...((prev.localFamilyRoom?.sharedGoals || [])
              .filter((fg) => fg.currentTotal > 0 && fg.catCoat)
              .map((fg) => fg.catCoat)),
          ];
          const freshCoat = pickDiverseCatCoat(c.dimension, unlockedPool);
          const resolvedName =
            c.name === 'น้องแมวปริศนา'
              ? pickUniqueCatName(
                  nextCats.map((x) => x.name),
                  prev.language
                )
              : c.name;
          const unlockFood = buffedFoodDelta + 30;
          const unlockXp = Math.round(25 * xpMult * harmonyMult);
          hcRolledCoat = freshCoat;
          goalFoodAwardedNow += unlockFood;
          goalXpAwardedNow += unlockXp;
          const revealed: CompanionCat = {
            ...c,
            coat: freshCoat,
            name: resolvedName,
            unlocked: true,
            unlockedAt: dateKey,
            lastProgressAt: dateKey,
            lastFullnessDecayDate: dateKey,
            happiness: Math.min(100, c.happiness + 15),
            xp: c.xp + unlockXp,
            foodUnits: (c.foodUnits || 0) + unlockFood,
          };
          hcRevealedCat = revealed;
          return revealed;
        }
        goalFoodAwardedNow += buffedFoodDelta;
        goalXpAwardedNow += catXpGain;
        return {
          ...c,
          unlocked: true,
          unlockedAt: c.unlockedAt || dateKey,
          lastProgressAt: dateKey,
          happiness: Math.min(100, c.happiness + (justCompletedToday ? 10 : 5)),
          xp: c.xp + catXpGain,
          foodUnits: (c.foodUnits || 0) + buffedFoodDelta,
        };
      });

      nextGoals = nextGoals.map((g) =>
        g.id === goal.id
          ? {
              ...g,
              currentProgress: Number(Math.max(0, g.currentProgress + delta).toFixed(1)),
              snoozedUntil: undefined,
              ...(hcRolledCoat ? { catCoat: hcRolledCoat } : {}),
            }
          : g
      );

      if (hcRevealedCat) {
        hcUnlockedCatIds.push((hcRevealedCat as CompanionCat).id);
      }

      const earnedNow = justCompletedToday ? 35 : 15;
      nextPoints += earnedNow;
      coinsEarned += earnedNow;
      foodEarned += goalFoodAwardedNow;
      xpEarned += goalXpAwardedNow;
      updatedGoalTitles.push(goal.title);
      if (justCompletedToday) {
        completedGoalTitles.push(goal.title);
      }
    };

    const isHealthRecordPreGoalCreation = (goal: Goal): boolean => {
      if (goal.createdAt && goal.createdAt > dateKey) return true;
      if (goal.createdAt === dateKey) {
        const isoMs = goal.createdAtIso ? Date.parse(goal.createdAtIso) : NaN;
        const idMatch = /^goal-(\d{13})$/.exec(goal.id);
        const goalCreatedMs = Number.isFinite(isoMs)
          ? isoMs
          : idMatch
          ? Number(idMatch[1])
          : NaN;
        if (Number.isFinite(goalCreatedMs)) {
          const recMs = record.updatedAt ? Date.parse(record.updatedAt) : NaN;
          if (!Number.isFinite(recMs) || recMs <= goalCreatedMs) {
            return true;
          }
        }
      }
      return false;
    };

    // Never auto-sync Demo Data records into goals
    if (record.sourceOrigin === 'demo' || isDemoHealthSourceLabel(record.source)) {
      return {
        nextState: prev,
        updatedGoalTitles: [],
        completedGoalTitles: [],
        coinsEarned: 0,
        foodEarned: 0,
        xpEarned: 0,
      };
    }

    const candidateGoals = prev.goals.filter((g) => {
      if (g.trackingEnded) return false;
      if (g.healthConnectAutoSync !== true) return false;
      if (opts?.forceGoalId && g.id !== opts.forceGoalId) return false;
      if (isHealthRecordPreGoalCreation(g)) return false;
      return true;
    });

    const recSleepMinutes = resolveSleepMinutes(record);
    const recSleepHours = recSleepMinutes !== null ? recSleepMinutes / 60 : undefined;

    candidateGoals.forEach((goal) => {
      const metric = inferHealthConnectMetricForGoal(goal);
      if (!metric || !isHealthConnectMetricCompatibleWithUnit(metric, goal.unit)) {
        return;
      }
      // Strict Unit Guard #1: Steps goals (ก้าว / steps) ONLY accept `record.steps` — NEVER minute/hour goals
      if (
        metric === 'steps' &&
        isStepGoalUnit(goal.unit) &&
        !isMinuteGoalUnit(goal.unit) &&
        !isHourGoalUnit(goal.unit) &&
        typeof record.steps === 'number' &&
        record.steps > 0
      ) {
        creditGoalToTargetValue(goal, record.steps);
      } else if (
        // Strict Unit Guard #2: Sleep goals ONLY accept sleep hours/verified bedtime/explicit duration targets
        metric === 'sleep' &&
        !isStepGoalUnit(goal.unit) &&
        !isMinuteGoalUnit(goal.unit) &&
        recSleepMinutes !== null &&
        recSleepMinutes > 0
      ) {
        const syncedSleepVal = evaluateSleepGoalSyncValue(goal, {
          sleepMinutes: recSleepMinutes,
          sleepBedtime: record.sleepBedtime,
          sleepStartIso: record.sleepStartIso,
        });
        if (syncedSleepVal !== null && syncedSleepVal > 0) {
          creditGoalToTargetValue(goal, syncedSleepVal);
        }
      } else if (
        // Strict Unit Guard #3: Minute/workout goals ONLY accept `record.workoutMinutes` (exerciseMinutes) — NEVER steps
        metric === 'workout' &&
        !isStepGoalUnit(goal.unit) &&
        typeof record.workoutMinutes === 'number' &&
        record.workoutMinutes > 0 &&
        record.workoutMinutes <= 720
      ) {
        const syncedWorkoutVal = evaluateWorkoutGoalSyncValue(goal, {
          workoutMinutes: record.workoutMinutes,
          workoutSessions: record.workoutSessions,
        });
        if (syncedWorkoutVal !== null && syncedWorkoutVal > 0) {
          creditGoalToTargetValue(goal, syncedWorkoutVal);
        }
      }
    });

    // Record synced baselines on the day log while preserving manual user entries
    const existingDayLog = nextDailyLogs[dateKey];
    const existingSleepMins = resolveSleepMinutes(existingDayLog);
    const isManualSleepLog =
      existingDayLog.sleepDataSource === 'manual' ||
      (existingSleepMins !== null &&
        existingDayLog.sleepDataSource !== 'health_connect' &&
        Boolean(existingDayLog.sleepSource) &&
        !isHealthConnectSourceLabel(existingDayLog.sleepSource));
    const isManualStepsLog =
      existingDayLog.stepsDataSource === 'manual' &&
      typeof existingDayLog.googleFitSteps === 'number' &&
      existingDayLog.googleFitSteps > 0;
    const isManualWorkoutLog =
      existingDayLog.workoutDataSource === 'manual' &&
      typeof existingDayLog.workoutMinutes === 'number' &&
      existingDayLog.workoutMinutes > 0;

    nextDailyLogs[dateKey] = {
      ...existingDayLog,
      ...(typeof record.steps === 'number'
        ? {
            ...(!isManualStepsLog
              ? {
                  googleFitSteps: Math.max(existingDayLog.googleFitSteps || 0, record.steps),
                  stepsDataSource: 'health_connect' as const,
                }
              : {}),
            healthConnectSyncedSteps: Math.max(
              existingDayLog.healthConnectSyncedSteps || 0,
              record.steps
            ),
          }
        : {}),
      ...(recSleepMinutes !== null
        ? {
            ...(!isManualSleepLog
              ? {
                  sleepMinutes: recSleepMinutes,
                  sleepHours: recSleepHours,
                  ...(record.sleepBedtime || existingDayLog.sleepBedtime
                    ? { sleepBedtime: record.sleepBedtime || existingDayLog.sleepBedtime }
                    : {}),
                  ...(record.sleepStartIso || existingDayLog.sleepStartIso
                    ? { sleepStartIso: record.sleepStartIso || existingDayLog.sleepStartIso }
                    : {}),
                  sleepQuality: record.sleepQuality || deriveSleepQuality(recSleepHours),
                  sleepSource: record.source || 'Health Connect',
                  sleepDataSource: 'health_connect' as const,
                }
              : {}),
            healthConnectSyncedSleepMinutes: recSleepMinutes,
            healthConnectSyncedSleepHours: recSleepHours,
          }
        : {}),
      ...(typeof record.workoutMinutes === 'number'
        ? {
            ...(!isManualWorkoutLog
              ? {
                  workoutMinutes: record.workoutMinutes,
                  workoutSessions: record.workoutSessions || 1,
                  workoutTypes: record.workoutTypes,
                  workoutDataSource: 'health_connect' as const,
                }
              : {}),
            healthConnectSyncedWorkoutMinutes: record.workoutMinutes,
          }
        : {}),
      ...(typeof record.calories === 'number' ? { googleFitCalories: record.calories } : {}),
      ...(typeof record.heartRateBpm === 'number'
        ? { googleFitHeartRateBpm: record.heartRateBpm }
        : {}),
      ...(record.bloodPressure ? { googleFitBloodPressure: record.bloodPressure } : {}),
      healthConnectSource: record.source || 'Health Connect',
      healthConnectUpdatedAt: record.updatedAt,
    };

    const nextState: AppState = {
      ...prev,
      goals: nextGoals,
      cats: nextCats,
      foodUnits: nextCats.reduce((sum, c) => sum + (c.foodUnits || 0), 0),
      weeklyBonusKeys: nextWeeklyBonusKeys,
      points: nextPoints,
      dailyLogs: nextDailyLogs,
      snoozedGoalsUntil: nextSnoozedGoalsUntil,
      pendingUnlockCatIds: appendPendingUnlockCatIds(
        prev.pendingUnlockCatIds,
        hcUnlockedCatIds
      ),
    };

    return { nextState, updatedGoalTitles, completedGoalTitles, coinsEarned, foodEarned, xpEarned };
  };

  const applyHealthConnectImport = useCallback(
    (
      records: HealthDailyRecord[],
      meta: {
        source: string;
        fileName?: string;
        targetDateKey?: string;
        syncMode?: 'native_android' | 'file_import' | 'google_fit';
        nativeAutoSyncEnabled?: boolean;
        overwriteManual?: boolean;
        onConflicts?: (conflicts: HealthSyncConflict[]) => void;
      }
    ): {
      daysImported: number;
      updatedGoalTitles: string[];
      completedGoalTitles: string[];
      coinsEarned: number;
      foodEarned: number;
      xpEarned: number;
      latestRecord: HealthDailyRecord | null;
      conflicts: HealthSyncConflict[];
      skippedManualCount: number;
    } => {
      let outcome = {
        daysImported: 0,
        updatedGoalTitles: [] as string[],
        completedGoalTitles: [] as string[],
        coinsEarned: 0,
        foodEarned: 0,
        xpEarned: 0,
        latestRecord: null as HealthDailyRecord | null,
        conflicts: [] as HealthSyncConflict[],
        skippedManualCount: 0,
      };

      if (!Array.isArray(records) || records.length === 0) return outcome;

      setState((prev) => {
        const nowIso = new Date().toISOString();
        const todayKey = meta.targetDateKey || getLogicalTodayKey(prev.customDayStart);
        const overwriteManual = Boolean(meta.overwriteManual);
        const prevHealth: HealthConnectData = prev.healthData || {
          enabled: true,
          autoSyncGoals: true,
          primarySource: meta.source || 'Health Connect',
          recordsByDate: {},
        };

        const mergedByDate: Record<string, HealthDailyRecord> = {
          ...prevHealth.recordsByDate,
        };
        const nextDailyLogs: Record<string, DailyTrackerLog> = { ...prev.dailyLogs };
        const conflicts: HealthSyncConflict[] = [];
        let skippedManualCount = 0;

        records.forEach((rec) => {
          const existingRec = mergedByDate[rec.date];
          const existingLog = nextDailyLogs[rec.date];
          const dayConflicts: HealthSyncConflictMetric[] = [];

          // --- Resolve Sleep with manual-source protection ---
          const incomingSleepMins = resolveSleepMinutes(rec);
          const existingLogSleepMins = resolveSleepMinutes(existingLog);
          const existingRecSleepMins = resolveSleepMinutes(existingRec);
          const isManualSleep =
            existingLog?.sleepDataSource === 'manual' ||
            existingRec?.sleepSourceOrigin === 'manual' ||
            (existingRec?.sourceOrigin === 'manual' &&
              existingRec?.sleepSourceOrigin !== 'health_connect' &&
              existingRecSleepMins !== null) ||
            (existingLogSleepMins !== null &&
              existingLog?.sleepDataSource !== 'health_connect' &&
              Boolean(existingLog?.sleepSource) &&
              !isHealthConnectSourceLabel(existingLog?.sleepSource));
          const existingManualSleepMins = existingLogSleepMins ?? existingRecSleepMins;

          let mergedSleepMinutes: number | null = existingLogSleepMins ?? existingRecSleepMins;
          let mergedSleepOrigin: HealthDataOrigin | undefined = isManualSleep
            ? 'manual'
            : existingRec?.sleepSourceOrigin || existingLog?.sleepDataSource;
          let sleepUpdatedByHc = false;

          if (incomingSleepMins !== null && incomingSleepMins > 0) {
            if (isManualSleep && existingManualSleepMins !== null && existingManualSleepMins > 0 && !overwriteManual) {
              mergedSleepMinutes = existingManualSleepMins;
              mergedSleepOrigin = 'manual';
              if (incomingSleepMins !== existingManualSleepMins) {
                dayConflicts.push({
                  metric: 'sleep',
                  manualValue: existingManualSleepMins,
                  healthConnectValue: incomingSleepMins,
                });
              }
            } else {
              mergedSleepMinutes = incomingSleepMins;
              mergedSleepOrigin = 'health_connect';
              sleepUpdatedByHc = true;
            }
          }
          const mergedSleepHours =
            mergedSleepMinutes !== null ? mergedSleepMinutes / 60 : undefined;

          // --- Resolve Steps with manual-source protection ---
          const incomingSteps =
            typeof rec.steps === 'number' && Number.isFinite(rec.steps) && rec.steps > 0
              ? Math.round(rec.steps)
              : undefined;
          const existingLogSteps =
            typeof existingLog?.googleFitSteps === 'number' &&
            Number.isFinite(existingLog.googleFitSteps) &&
            existingLog.googleFitSteps > 0
              ? Math.round(existingLog.googleFitSteps)
              : undefined;
          const existingRecSteps =
            typeof existingRec?.steps === 'number' &&
            Number.isFinite(existingRec.steps) &&
            existingRec.steps > 0
              ? Math.round(existingRec.steps)
              : undefined;
          const isManualSteps =
            existingLog?.stepsDataSource === 'manual' ||
            existingRec?.stepsSourceOrigin === 'manual' ||
            (existingRec?.sourceOrigin === 'manual' &&
              existingRec?.stepsSourceOrigin !== 'health_connect' &&
              existingRecSteps !== undefined);
          const existingManualSteps = existingLogSteps ?? existingRecSteps;

          let mergedSteps: number | undefined = existingRecSteps ?? existingLogSteps;
          let mergedStepsOrigin: HealthDataOrigin | undefined = isManualSteps
            ? 'manual'
            : existingRec?.stepsSourceOrigin || existingLog?.stepsDataSource;

          if (incomingSteps !== undefined) {
            if (isManualSteps && existingManualSteps !== undefined && !overwriteManual) {
              mergedSteps = existingManualSteps;
              mergedStepsOrigin = 'manual';
              if (incomingSteps !== existingManualSteps) {
                dayConflicts.push({
                  metric: 'steps',
                  manualValue: existingManualSteps,
                  healthConnectValue: incomingSteps,
                });
              }
            } else {
              mergedSteps = incomingSteps;
              mergedStepsOrigin = 'health_connect';
            }
          }

          // --- Resolve Workout with manual-source protection ---
          const incomingWorkout =
            typeof rec.workoutMinutes === 'number' &&
            Number.isFinite(rec.workoutMinutes) &&
            rec.workoutMinutes > 0
              ? Math.round(rec.workoutMinutes)
              : undefined;
          const existingLogWorkout =
            typeof existingLog?.workoutMinutes === 'number' &&
            Number.isFinite(existingLog.workoutMinutes) &&
            existingLog.workoutMinutes > 0
              ? Math.round(existingLog.workoutMinutes)
              : undefined;
          const existingRecWorkout =
            typeof existingRec?.workoutMinutes === 'number' &&
            Number.isFinite(existingRec.workoutMinutes) &&
            existingRec.workoutMinutes > 0
              ? Math.round(existingRec.workoutMinutes)
              : undefined;
          const isManualWorkout =
            existingLog?.workoutDataSource === 'manual' ||
            existingRec?.workoutSourceOrigin === 'manual' ||
            (existingRec?.sourceOrigin === 'manual' &&
              existingRec?.workoutSourceOrigin !== 'health_connect' &&
              existingRecWorkout !== undefined);
          const existingManualWorkout = existingLogWorkout ?? existingRecWorkout;

          let mergedWorkout: number | undefined = existingRecWorkout ?? existingLogWorkout;
          let mergedWorkoutOrigin: HealthDataOrigin | undefined = isManualWorkout
            ? 'manual'
            : existingRec?.workoutSourceOrigin || existingLog?.workoutDataSource;
          let workoutUpdatedByHc = false;

          if (incomingWorkout !== undefined) {
            if (isManualWorkout && existingManualWorkout !== undefined && !overwriteManual) {
              mergedWorkout = existingManualWorkout;
              mergedWorkoutOrigin = 'manual';
              if (incomingWorkout !== existingManualWorkout) {
                dayConflicts.push({
                  metric: 'workout',
                  manualValue: existingManualWorkout,
                  healthConnectValue: incomingWorkout,
                });
              }
            } else {
              mergedWorkout = incomingWorkout;
              mergedWorkoutOrigin = 'health_connect';
              workoutUpdatedByHc = true;
            }
          }

          if (dayConflicts.length > 0) {
            skippedManualCount += dayConflicts.length;
            conflicts.push({
              date: rec.date,
              metrics: dayConflicts,
              incomingRecord: rec,
            });
          }

          const hasManualMetric =
            mergedSleepOrigin === 'manual' ||
            mergedStepsOrigin === 'manual' ||
            mergedWorkoutOrigin === 'manual';
          const hasHcMetric =
            mergedSleepOrigin === 'health_connect' ||
            mergedStepsOrigin === 'health_connect' ||
            mergedWorkoutOrigin === 'health_connect';

          const hcSourceLabel = rec.source || meta.source || 'Health Connect';
          const mergedSleepBedtime = sleepUpdatedByHc
            ? rec.sleepBedtime ?? existingRec?.sleepBedtime
            : existingLog?.sleepBedtime ?? existingRec?.sleepBedtime ?? rec.sleepBedtime;
          const mergedSleepStartIso = sleepUpdatedByHc
            ? rec.sleepStartIso ?? existingRec?.sleepStartIso
            : existingLog?.sleepStartIso ?? existingRec?.sleepStartIso ?? rec.sleepStartIso;

          const mergedRec: HealthDailyRecord = {
            date: rec.date,
            steps: mergedSteps,
            sleepMinutes: mergedSleepMinutes ?? undefined,
            sleepHours: mergedSleepHours,
            ...(mergedSleepBedtime ? { sleepBedtime: mergedSleepBedtime } : {}),
            ...(mergedSleepStartIso ? { sleepStartIso: mergedSleepStartIso } : {}),
            sleepQuality: sleepUpdatedByHc
              ? rec.sleepQuality || deriveSleepQuality(mergedSleepHours) || existingRec?.sleepQuality
              : existingLog?.sleepQuality ||
                existingRec?.sleepQuality ||
                deriveSleepQuality(mergedSleepHours),
            workoutMinutes: mergedWorkout,
            workoutSessions: workoutUpdatedByHc
              ? rec.workoutSessions ?? existingRec?.workoutSessions
              : existingRec?.workoutSessions ?? existingLog?.workoutSessions,
            workoutTypes: workoutUpdatedByHc
              ? rec.workoutTypes && rec.workoutTypes.length > 0
                ? rec.workoutTypes
                : existingRec?.workoutTypes
              : existingRec?.workoutTypes ?? existingLog?.workoutTypes,
            calories: rec.calories ?? existingRec?.calories,
            heartRateBpm: rec.heartRateBpm ?? existingRec?.heartRateBpm,
            bloodPressure: rec.bloodPressure ?? existingRec?.bloodPressure,
            source: hcSourceLabel,
            sourceOrigin: hasHcMetric
              ? 'health_connect'
              : hasManualMetric
              ? 'manual'
              : 'health_connect',
            sleepSourceOrigin: mergedSleepOrigin,
            stepsSourceOrigin: mergedStepsOrigin,
            workoutSourceOrigin: mergedWorkoutOrigin,
            updatedAt: nowIso,
          };
          mergedByDate[rec.date] = mergedRec;

          const dayLog: DailyTrackerLog = existingLog || {
            date: rec.date,
            goalProgress: {},
            goalFoodAwarded: {},
            moodTags: [],
            focusDimensions: [],
          };
          nextDailyLogs[rec.date] = {
            ...dayLog,
            ...(mergedRec.steps !== undefined
              ? {
                  googleFitSteps: mergedRec.steps,
                  ...(mergedStepsOrigin ? { stepsDataSource: mergedStepsOrigin } : {}),
                }
              : {}),
            ...(mergedSleepMinutes !== null
              ? {
                  sleepMinutes: mergedSleepMinutes,
                  sleepHours: mergedSleepHours,
                  ...(mergedRec.sleepBedtime ? { sleepBedtime: mergedRec.sleepBedtime } : {}),
                  ...(mergedRec.sleepStartIso ? { sleepStartIso: mergedRec.sleepStartIso } : {}),
                  sleepQuality: mergedRec.sleepQuality || dayLog.sleepQuality,
                  sleepSource: sleepUpdatedByHc
                    ? hcSourceLabel
                    : dayLog.sleepSource || (mergedSleepOrigin === 'manual' ? (prev.language === 'en' ? 'Manual' : 'กรอกเอง') : hcSourceLabel),
                  ...(mergedSleepOrigin ? { sleepDataSource: mergedSleepOrigin } : {}),
                }
              : {}),
            ...(mergedRec.workoutMinutes !== undefined
              ? {
                  workoutMinutes: mergedRec.workoutMinutes,
                  workoutSessions: mergedRec.workoutSessions || dayLog.workoutSessions || 1,
                  workoutTypes: mergedRec.workoutTypes,
                  ...(mergedWorkoutOrigin ? { workoutDataSource: mergedWorkoutOrigin } : {}),
                }
              : {}),
            ...(mergedRec.calories !== undefined ? { googleFitCalories: mergedRec.calories } : {}),
            ...(mergedRec.heartRateBpm !== undefined
              ? { googleFitHeartRateBpm: mergedRec.heartRateBpm }
              : {}),
            ...(mergedRec.bloodPressure ? { googleFitBloodPressure: mergedRec.bloodPressure } : {}),
            healthDataSource: hasManualMetric && !hasHcMetric ? 'manual' : hasManualMetric ? dayLog.healthDataSource || 'manual' : 'health_connect',
            healthConnectSource: hcSourceLabel,
            healthConnectUpdatedAt: nowIso,
          };
        });

        // Keep the latest 180 dates bounded for Firestore efficiency
        const boundedDates = Object.keys(mergedByDate)
          .sort((a, b) => (a < b ? 1 : -1))
          .slice(0, 180);
        const boundedRecords: Record<string, HealthDailyRecord> = {};
        boundedDates.forEach((d) => {
          boundedRecords[d] = mergedByDate[d];
        });

        const resolvedSyncMode = meta.syncMode || (meta.fileName ? 'file_import' : prevHealth.lastSyncMode);
        const nextHealthData: HealthConnectData = {
          enabled: true,
          autoSyncGoals: prevHealth.autoSyncGoals !== false,
          primarySource: meta.source || prevHealth.primarySource || 'Health Connect',
          lastSyncedAt: nowIso,
          lastImportedFileName: meta.fileName || prevHealth.lastImportedFileName,
          nativeAutoSyncEnabled:
            meta.nativeAutoSyncEnabled !== undefined
              ? meta.nativeAutoSyncEnabled
              : prevHealth.nativeAutoSyncEnabled,
          nativeConnectedAt:
            resolvedSyncMode === 'native_android'
              ? prevHealth.nativeConnectedAt || nowIso
              : prevHealth.nativeConnectedAt,
          lastSyncMode: resolvedSyncMode,
          recordsByDate: boundedRecords,
        };

        let workingState: AppState = {
          ...prev,
          dailyLogs: nextDailyLogs,
          healthData: nextHealthData,
        };

        const todayRec = boundedRecords[todayKey] || null;
        const latestRec = todayRec || boundedRecords[boundedDates[0]] || null;
        let updatedGoalTitles: string[] = [];
        let completedGoalTitles: string[] = [];
        let coinsEarned = 0;
        let foodEarned = 0;
        let xpEarned = 0;

        // Credit today's Health goals strictly from today's Health Connect record so yesterday's steps never leak into today
        if (todayRec && nextHealthData.autoSyncGoals) {
          const applied = applyHealthConnectToGoalsState(workingState, todayKey, todayRec, {
            onlyEnabledGoals: false,
          });
          workingState = applied.nextState;
          updatedGoalTitles = applied.updatedGoalTitles;
          completedGoalTitles = applied.completedGoalTitles;
          coinsEarned = applied.coinsEarned;
          foodEarned = applied.foodEarned;
          xpEarned = applied.xpEarned;
        }

        outcome = {
          daysImported: records.length,
          updatedGoalTitles,
          completedGoalTitles,
          coinsEarned,
          foodEarned,
          xpEarned,
          latestRecord: latestRec,
          conflicts,
          skippedManualCount,
        };

        if (conflicts.length > 0 && meta.onConflicts) {
          const captured = conflicts;
          queueMicrotask(() => {
            meta.onConflicts?.(captured);
          });
        }

        return workingState;
      });

      return outcome;
    },
    []
  );

  const syncHealthConnectGoalsNow = useCallback(
    (
      dateKey?: string,
      forceGoalId?: string
    ): {
      hasData: boolean;
      updatedGoalTitles: string[];
      completedGoalTitles: string[];
      coinsEarned: number;
      foodEarned: number;
      xpEarned: number;
      recordDate?: string;
    } => {
      let outcome = {
        hasData: false,
        updatedGoalTitles: [] as string[],
        completedGoalTitles: [] as string[],
        coinsEarned: 0,
        foodEarned: 0,
        xpEarned: 0,
        recordDate: undefined as string | undefined,
      };

      setState((prev) => {
        const targetDate = dateKey || getLogicalTodayKey(prev.customDayStart);
        const exactTodayRec = prev.healthData?.recordsByDate?.[targetDate] || null;
        const todayLog = prev.dailyLogs[targetDate];
        const isDemoHealth =
          exactTodayRec?.sourceOrigin === 'demo' ||
          isDemoHealthSourceLabel(exactTodayRec?.source) ||
          isDemoHealthSourceLabel(prev.healthData?.primarySource) ||
          todayLog?.healthDataSource === 'demo' ||
          isDemoHealthSourceLabel(todayLog?.healthConnectSource);
        if (isDemoHealth) return prev;

        const dayLogSteps =
          todayLog?.stepsDataSource !== 'manual' && todayLog?.stepsDataSource !== 'demo'
            ? todayLog?.googleFitSteps
            : undefined;
        const resolvedSteps =
          typeof exactTodayRec?.steps === 'number' && exactTodayRec.steps > 0
            ? exactTodayRec.steps
            : typeof dayLogSteps === 'number' && dayLogSteps > 0
            ? dayLogSteps
            : undefined;
        const dayLogWorkout =
          todayLog?.workoutDataSource !== 'manual' && todayLog?.workoutDataSource !== 'demo'
            ? todayLog?.workoutMinutes
            : undefined;
        const resolvedWorkout =
          typeof exactTodayRec?.workoutMinutes === 'number' && exactTodayRec.workoutMinutes > 0
            ? exactTodayRec.workoutMinutes
            : typeof dayLogWorkout === 'number' && dayLogWorkout > 0
            ? dayLogWorkout
            : undefined;

        const record: HealthDailyRecord | null = exactTodayRec
          ? {
              ...exactTodayRec,
              ...(typeof resolvedSteps === 'number' && resolvedSteps > 0
                ? { steps: resolvedSteps }
                : {}),
              ...(typeof resolvedWorkout === 'number' && resolvedWorkout > 0
                ? { workoutMinutes: resolvedWorkout }
                : {}),
            }
          : (typeof resolvedSteps === 'number' && resolvedSteps > 0) ||
            (typeof resolvedWorkout === 'number' && resolvedWorkout > 0)
          ? {
              date: targetDate,
              ...(typeof resolvedSteps === 'number' && resolvedSteps > 0
                ? { steps: resolvedSteps }
                : {}),
              ...(typeof resolvedWorkout === 'number' && resolvedWorkout > 0
                ? { workoutMinutes: resolvedWorkout }
                : {}),
              source: todayLog?.healthConnectSource || 'Health Connect',
              updatedAt:
                todayLog?.healthConnectUpdatedAt ||
                prev.healthData?.lastSyncedAt ||
                new Date().toISOString(),
            }
          : null;

        if (!record) return prev;

        const applied = applyHealthConnectToGoalsState(prev, targetDate, record, {
          forceGoalId,
          onlyEnabledGoals: !forceGoalId,
        });
        outcome = {
          hasData: true,
          updatedGoalTitles: applied.updatedGoalTitles,
          completedGoalTitles: applied.completedGoalTitles,
          coinsEarned: applied.coinsEarned,
          foodEarned: applied.foodEarned,
          xpEarned: applied.xpEarned,
          recordDate: record.date,
        };
        return {
          ...applied.nextState,
          healthData: prev.healthData
            ? {
                ...prev.healthData,
                enabled: true,
                lastSyncedAt: prev.healthData.lastSyncedAt || new Date().toISOString(),
              }
            : undefined,
        };
      });

      return outcome;
    },
    []
  );

  /**
   * User-initiated action: converts a specific day's on-device Health Connect metrics
   * into a human-readable Daily Note (`BuJoEntry`) so the user can preserve it as a
   * diary memory and sync it alongside their journal.
   */
  const saveHealthSummaryToDiary = useCallback(
    (
      dateKey: string
    ): {
      saved: boolean;
      updated: boolean;
      summaryText?: string;
    } => {
      let result: { saved: boolean; updated: boolean; summaryText?: string } = {
        saved: false,
        updated: false,
      };

      setState((prev) => {
        const isEn = prev.language === 'en';
        const effective = getEffectiveDailyHealthMetrics(
          dateKey,
          prev.dailyLogs,
          prev.healthData,
          prev.goals
        );
        const summaryText = formatHealthSummaryForDiary(
          {
            steps: effective.steps ?? undefined,
            sleepMinutes: effective.sleepMinutes ?? undefined,
            workoutMinutes: effective.workoutMinutes ?? undefined,
          },
          isEn
        );
        if (!summaryText) return prev;

        const existingIndex = prev.bujoEntries.findIndex(
          (e) =>
            e.date === dateKey &&
            e.type === 'note' &&
            (e.tags?.includes(HEALTH_DIARY_NOTE_TAG) ||
              e.content.startsWith('บันทึกสุขภาพ:') ||
              e.content.startsWith('Health Summary:'))
        );

        const now = new Date();
        const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(
          now.getMinutes()
        ).padStart(2, '0')}`;

        if (existingIndex >= 0) {
          const existing = prev.bujoEntries[existingIndex];
          const updatedEntries = [...prev.bujoEntries];
          updatedEntries[existingIndex] = {
            ...existing,
            content: summaryText,
            topic: 'สุขภาพ',
            dimension: 'physical',
            tags: Array.from(
              new Set([...(existing.tags || []), 'สุขภาพ', HEALTH_DIARY_NOTE_TAG])
            ),
          };
          result = { saved: true, updated: true, summaryText };
          return {
            ...prev,
            bujoEntries: updatedEntries,
          };
        }

        const newEntry: BuJoEntry = {
          id: `bujo_health_${dateKey}_${Date.now().toString(36)}`,
          date: dateKey,
          type: 'note',
          status: 'open',
          content: summaryText,
          topic: 'สุขภาพ',
          tags: ['สุขภาพ', HEALTH_DIARY_NOTE_TAG],
          dimension: 'physical',
          time: hhmm,
          createdAt: now.toISOString(),
        };
        result = { saved: true, updated: false, summaryText };
        return {
          ...prev,
          bujoEntries: [newEntry, ...prev.bujoEntries],
        };
      });

      return result;
    },
    []
  );

  const dismissGoalReminderToday = useCallback((goalId: string, dateKey?: string) => {
    setState((prev) => {
      const targetDate = dateKey || getLogicalTodayKey(prev.customDayStart);
      const tomorrowKey = getNextDateKey(targetDate);
      const existing: DailyTrackerLog = prev.dailyLogs[targetDate] || {
        date: targetDate,
        goalProgress: {},
        moodTags: [],
        focusDimensions: [],
      };
      const prevDismissed = Array.isArray(existing.dismissedGoalIds)
        ? existing.dismissedGoalIds
        : [];
      const nextDismissed = prevDismissed.includes(goalId)
        ? prevDismissed
        : [...prevDismissed, goalId];

      const nextSnoozedGoalsUntil = {
        ...(prev.snoozedGoalsUntil || {}),
        [goalId]: tomorrowKey,
      };

      const isFamilyId = goalId.startsWith('family:');
      const rawFamilyId = isFamilyId ? goalId.slice('family:'.length) : null;
      const nextLocalFamilyRoom =
        rawFamilyId && prev.localFamilyRoom
          ? {
              ...prev.localFamilyRoom,
              sharedGoals: prev.localFamilyRoom.sharedGoals.map((fg) =>
                fg.id === rawFamilyId ? { ...fg, snoozedUntil: tomorrowKey } : fg
              ),
            }
          : prev.localFamilyRoom;

      return {
        ...prev,
        goals: prev.goals.map((g) =>
          g.id === goalId ? { ...g, snoozedUntil: tomorrowKey, coachDismissedDate: targetDate } : g
        ),
        localFamilyRoom: nextLocalFamilyRoom,
        snoozedGoalsUntil: nextSnoozedGoalsUntil,
        dailyLogs: {
          ...prev.dailyLogs,
          [targetDate]: {
            ...existing,
            dismissedGoalIds: nextDismissed,
          },
        },
      };
    });
  }, []);

  const restoreGoalReminderToday = useCallback((goalId: string, dateKey?: string) => {
    setState((prev) => {
      const targetDate = dateKey || getLogicalTodayKey(prev.customDayStart);
      const existing: DailyTrackerLog | undefined = prev.dailyLogs[targetDate];
      const nextDismissed = (existing?.dismissedGoalIds || []).filter((id) => id !== goalId);

      const nextSnoozedGoalsUntil = { ...(prev.snoozedGoalsUntil || {}) };
      delete nextSnoozedGoalsUntil[goalId];

      const isFamilyId = goalId.startsWith('family:');
      const rawFamilyId = isFamilyId ? goalId.slice('family:'.length) : null;
      const nextLocalFamilyRoom =
        rawFamilyId && prev.localFamilyRoom
          ? {
              ...prev.localFamilyRoom,
              sharedGoals: prev.localFamilyRoom.sharedGoals.map((fg) =>
                fg.id === rawFamilyId ? { ...fg, snoozedUntil: undefined } : fg
              ),
            }
          : prev.localFamilyRoom;

      return {
        ...prev,
        goals: prev.goals.map((g) =>
          g.id === goalId
            ? {
                ...g,
                snoozedUntil: undefined,
                coachDismissedDate: g.coachDismissedDate === targetDate ? undefined : g.coachDismissedDate,
              }
            : g
        ),
        localFamilyRoom: nextLocalFamilyRoom,
        snoozedGoalsUntil: nextSnoozedGoalsUntil,
        ...(existing
          ? {
              dailyLogs: {
                ...prev.dailyLogs,
                [targetDate]: {
                  ...existing,
                  dismissedGoalIds: nextDismissed,
                },
              },
            }
          : {}),
      };
    });
  }, []);

  const dismissWelcomeOnboarding = useCallback(() => {
    setState((prev) => ({
      ...prev,
      hasCompletedWelcomeOnboarding: true,
      hasSeenTutorial: true,
    }));
  }, []);

  const updateOnboardingProfile = useCallback((profile: OnboardingLifestyleProfile) => {
    const normalized = saveOnboardingLifestyleProfile(profile);
    setState((prev) => ({
      ...prev,
      onboardingProfile: {
        ...(prev.onboardingProfile || {}),
        ...normalized,
      },
    }));
  }, []);

  const completeFirstTimeOnboarding = useCallback(
    (payload: {
      goal?: Omit<Goal, 'id' | 'createdAt' | 'currentProgress'>;
      catName?: string;
      goals?: Array<{
        goal: Omit<Goal, 'id' | 'createdAt' | 'currentProgress'>;
        catName?: string;
      }>;
      initialAmount?: number;
      fedFirstMeal?: boolean;
      welcomeFishAmount?: number;
      onboardingProfile?: OnboardingLifestyleProfile;
      triggerFirstCatReveal?: boolean;
      includeCrystalWelcomeCat?: boolean;
    }) => {
      const normalizedProfile = payload.onboardingProfile
        ? saveOnboardingLifestyleProfile(payload.onboardingProfile)
        : undefined;

      setState((prev) => {
        // Strict duplicate guard: if onboarding already created starter goals, only update profile & flags
        if (prev.hasCompletedWelcomeOnboarding && prev.goals.length > 0) {
          return {
            ...prev,
            ...(normalizedProfile
              ? {
                  onboardingProfile: {
                    ...(prev.onboardingProfile || {}),
                    ...normalizedProfile,
                  },
                }
              : {}),
          };
        }

        const targetDate = getLogicalTodayKey(prev.customDayStart);
        const nowTs = Date.now();
        const nowIso = new Date(nowTs).toISOString();
        const starterEntries =
          Array.isArray(payload.goals) && payload.goals.length > 0
            ? payload.goals.slice(0, 3)
            : payload.goal
            ? [{ goal: payload.goal, catName: payload.catName }]
            : [];

        const existingDayLog: DailyTrackerLog = prev.dailyLogs[targetDate] || {
          date: targetDate,
          goalProgress: {},
          goalFoodAwarded: {},
          moodTags: [],
          focusDimensions: [],
        };

        const usesCustomWelcomeFish = typeof payload.welcomeFishAmount === 'number';
        const initialAmt = Math.max(0, payload.initialAmount || 0);
        const fedFirstMeal = Boolean(payload.fedFirstMeal);
        const firstCatEarnedFood = usesCustomWelcomeFish
          ? Math.max(0, payload.welcomeFishAmount || 0)
          : initialAmt > 0
          ? 55
          : 25;
        const firstMealCost = fedFirstMeal ? 25 : 0;
        const firstCatRemainingFood = Math.max(0, firstCatEarnedFood - firstMealCost);

        const usedCoats: CatCoat[] = prev.cats.filter((c) => !c.isSecret).map((c) => c.coat);
        const usedNames: string[] = prev.cats.map((c) => c.name);
        const createdGoals: Goal[] = [];
        const createdCats: CompanionCat[] = [];
        const goalProgressPatch: Record<string, number> = {};
        const goalFoodAwardedPatch: Record<string, number> = {};

        starterEntries.forEach((entry, idx) => {
          const isPrimaryStarter = idx === 0;
          const goalId = `goal-${nowTs}-${idx}`;
          const resolvedCoat: CatCoat = entry.goal.catCoat
            ? resolveCatCoatForDimension(entry.goal.dimension, entry.goal.catCoat)
            : pickDiverseCatCoat(entry.goal.dimension, usedCoats);
          const canonicalDimension = CAT_COATS[resolvedCoat].dimension;
          const catName =
            entry.catName?.trim() ||
            pickUniqueCatName(usedNames, prev.language);

          usedCoats.push(resolvedCoat);
          usedNames.push(catName);

          const entryInitialAmt = isPrimaryStarter ? initialAmt : 0;
          const newGoal: Goal = {
            ...entry.goal,
            dimension: canonicalDimension,
            catCoat: resolvedCoat,
            id: goalId,
            currentProgress: entryInitialAmt,
            createdAt: targetDate,
            createdAtIso: nowIso,
          };

          const newCat: CompanionCat = {
            id: `cat-${nowTs}-${idx}`,
            name: catName,
            coat: resolvedCoat,
            dimension: canonicalDimension,
            goalId,
            goalTitle: entry.goal.title,
            unlocked: true,
            unlockedAt: targetDate,
            preferredScene: 'room',
            lastProgressAt: entryInitialAmt > 0 ? targetDate : undefined,
            lastFedAt: isPrimaryStarter && fedFirstMeal ? targetDate : undefined,
            lastFullnessDecayDate: targetDate,
            xp: isPrimaryStarter && fedFirstMeal ? 50 : 25,
            fullness: isPrimaryStarter && fedFirstMeal ? 88 : 76,
            happiness: isPrimaryStarter && fedFirstMeal ? 96 : 88,
            mealsEaten: isPrimaryStarter && fedFirstMeal ? 1 : 0,
            foodUnits: isPrimaryStarter ? firstCatRemainingFood : 0,
            overfedScore: 0,
            bodyScore: isPrimaryStarter && fedFirstMeal ? 56 : DEFAULT_CAT_BODY_SCORE,
            createdAt: targetDate,
          };

          createdGoals.push(newGoal);
          createdCats.push(newCat);

          if (entryInitialAmt > 0) {
            goalProgressPatch[goalId] = entryInitialAmt;
            goalFoodAwardedPatch[goalId] = Math.min(
              100,
              Math.round((entryInitialAmt / Math.max(1, newGoal.dailyTarget)) * 100)
            );
          }
        });

        const nextFocusDims = normalizedProfile?.focusDimensions?.length
          ? Array.from(
              new Set([
                ...(existingDayLog.focusDimensions || []),
                ...normalizedProfile.focusDimensions,
              ])
            )
          : existingDayLog.focusDimensions || [];

        const nextDailyLogs: Record<string, DailyTrackerLog> = {
          ...prev.dailyLogs,
          [targetDate]: {
            ...existingDayLog,
            focusDimensions: nextFocusDims,
            goalProgress: {
              ...existingDayLog.goalProgress,
              ...goalProgressPatch,
            },
            goalFoodAwarded: {
              ...(existingDayLog.goalFoodAwarded || {}),
              ...goalFoodAwardedPatch,
            },
          },
        };

        // Ensure Crystal welcome cat exists at most once (matching Step 4 summary & unboxing count 100%)
        let baseCats = [...prev.cats];
        if (payload.includeCrystalWelcomeCat) {
          const crystalMeta = SECRET_CAT_MAP.secret_crystal;
          const hasCrystal = baseCats.some(
            (c) => c.secretId === 'secret_crystal' || c.id === 'secret_crystal'
          );
          if (!hasCrystal && crystalMeta) {
            baseCats.push({
              id: crystalMeta.id,
              name: crystalMeta.nameTh || 'น้องคริสตัล',
              coat: crystalMeta.baseCoat,
              dimension: crystalMeta.dimension,
              goalId: `secret-${crystalMeta.id}`,
              goalTitle: crystalMeta.titleTh,
              unlocked: true,
              unlockedAt: targetDate,
              xp: 0,
              fullness: 100,
              happiness: 100,
              bodyScore: DEFAULT_CAT_BODY_SCORE,
              mealsEaten: 0,
              foodUnits: 0,
              isSecret: true,
              secretId: crystalMeta.id,
              bondingXp: 0,
              bondingLevel: 1,
              createdAt: targetDate,
            });
          }
        }

        const nextCats = [...baseCats, ...createdCats];
        const firstCreatedCat = createdCats[0];
        const existingQueue = prev.pendingUnlockCatIds || [];
        const nextPendingUnlockCatIds =
          payload.triggerFirstCatReveal && firstCreatedCat
            ? [...existingQueue.filter((id) => id !== firstCreatedCat.id), firstCreatedCat.id]
            : existingQueue;

        return {
          ...prev,
          hasCompletedFirstGoal: createdGoals.length > 0 ? true : prev.hasCompletedFirstGoal,
          hasCompletedWelcomeOnboarding: true,
          hasSeenTutorial: true,
          ...(normalizedProfile
            ? {
                onboardingProfile: {
                  ...(prev.onboardingProfile || {}),
                  ...normalizedProfile,
                },
              }
            : {}),
          goals: [...prev.goals, ...createdGoals],
          cats: nextCats,
          pendingUnlockCatIds: nextPendingUnlockCatIds,
          foodUnits: nextCats.reduce((sum, c) => sum + (c.foodUnits || 0), 0),
          sharedTreats: (prev.sharedTreats ?? 0) + (usesCustomWelcomeFish ? 0 : 10),
          rewardHistory:
            usesCustomWelcomeFish && firstCatRemainingFood > 0
              ? appendRewardLogs(prev.rewardHistory, [
                  {
                    assetType: 'treats',
                    amount: firstCatRemainingFood,
                    reason: 'ปลาต้อนรับเข้าบ้านแมว',
                    reasonEn: 'Welcome fish gift',
                    dateKey: targetDate,
                  },
                ])
              : !usesCustomWelcomeFish
              ? appendRewardLogs(prev.rewardHistory, [
                  {
                    assetType: 'treats',
                    amount: 10,
                    reason: 'โบนัสต้อนรับ',
                    reasonEn: 'Welcome bonus',
                    dateKey: targetDate,
                  },
                ])
              : prev.rewardHistory,
          points: prev.points + (createdGoals.length > 0 ? 50 : 0),
          dailyLogs: nextDailyLogs,
        };
      });
    },
    []
  );

  const awardCatTaskXp = useCallback((xpAmount: number = 10) => {
    setState((prev) => {
      const targetCat =
        prev.cats.find((c) => c.unlocked && !c.inHallOfFame && !c.archivedRetired) ||
        prev.cats.find((c) => !c.inHallOfFame && !c.archivedRetired);
      if (!targetCat) {
        return { ...prev, points: prev.points + xpAmount };
      }
      return {
        ...prev,
        points: prev.points + xpAmount,
        cats: prev.cats.map((c) =>
          c.id === targetCat.id
            ? {
                ...c,
                xp: c.xp + xpAmount,
                happiness: Math.min(100, c.happiness + 2),
              }
            : c
        ),
      };
    });
  }, []);

  const awardFocusReward = useCallback(
    (payload: {
      fishAmount: number;
      actualMinutes: number;
      catId?: string;
      linkedGoalId?: string;
      linkedGoalTitle?: string;
    }) => {
      const fish = Math.max(0, Math.round(payload.fishAmount));
      const mins = Math.max(1, Math.round(payload.actualMinutes));
      if (fish <= 0) return;

      setState((prev) => {
        const todayKey = getLogicalTodayKey(prev.customDayStart);
        const breakdown = computeFocusRewardBreakdown(prev.cats, payload);
        const preferredCat = breakdown.targetCatId
          ? prev.cats.find((c) => c.id === breakdown.targetCatId)
          : undefined;

        const xpGain = Math.max(5, Math.round(mins * 0.6));

        const nextCats = prev.cats.map((c) => {
          if (!preferredCat || c.id !== preferredCat.id) return c;
          if (c.isSecret) {
            return {
              ...c,
              bondingXp: (c.bondingXp ?? 0) + xpGain,
              xp: (c.xp || 0) + xpGain,
              happiness: Math.min(100, c.happiness + 6),
            };
          }
          return {
            ...c,
            foodUnits: (c.foodUnits || 0) + breakdown.personalFish,
            xp: c.xp + xpGain,
            happiness: Math.min(100, c.happiness + 6),
          };
        });

        const nextTotalFoodUnits = nextCats.reduce((sum, c) => sum + (c.foodUnits || 0), 0);

        const goalSuffixTh = payload.linkedGoalTitle ? ` (${payload.linkedGoalTitle})` : '';
        const goalSuffixEn = payload.linkedGoalTitle ? ` (${payload.linkedGoalTitle})` : '';

        const rewardEntries: Array<{
          assetType: 'treats';
          amount: number;
          reason: string;
          reasonEn: string;
          dateKey: string;
        }> = [];

        if (breakdown.personalFish > 0) {
          rewardEntries.push({
            assetType: 'treats',
            amount: breakdown.personalFish,
            reason: `โฟกัสครบ ${mins} นาที · ปลาส่วนตัว${goalSuffixTh}`,
            reasonEn: `Focused ${mins}m · Cat fish${goalSuffixEn}`,
            dateKey: todayKey,
          });
        }
        if (breakdown.sharedTreatsGain > 0) {
          rewardEntries.push({
            assetType: 'treats',
            amount: breakdown.sharedTreatsGain,
            reason: `โฟกัสครบ ${mins} นาที · ขนมส่วนกลาง${goalSuffixTh}`,
            reasonEn: `Focused ${mins}m · Shared treats${goalSuffixEn}`,
            dateKey: todayKey,
          });
        }

        return {
          ...prev,
          cats: nextCats,
          foodUnits: nextTotalFoodUnits,
          sharedTreats: (prev.sharedTreats ?? 0) + breakdown.sharedTreatsGain,
          points: prev.points + breakdown.personalFish + breakdown.sharedTreatsGain,
          rewardHistory:
            rewardEntries.length > 0
              ? appendRewardLogs(prev.rewardHistory, rewardEntries)
              : prev.rewardHistory,
        };
      });
    },
    []
  );

  const updateFamilyPrivacy = useCallback((patch: Partial<FamilyPrivacySettings>) => {
    setState((prev) => {
      const current: FamilyPrivacySettings = prev.familyPrivacy || {
        shareMood: true,
        shareRestDay: true,
        shareSharedGoals: true,
        shareFamilyCalendarAndList: true,
        shareCatsHighlight: true,
      };
      return {
        ...prev,
        familyPrivacy: { ...current, ...patch },
      };
    });
  }, []);

  const awardCoopGoalTreats = useCallback((baseTreats = 25) => {
    setState((prev) => {
      const hasTwinsBuff = hasSecretBuff(prev.cats, 'secret_harmony_twins');
      const bonusTreats = Math.round(baseTreats * (hasTwinsBuff ? 1.2 : 1));
      const todayKey = getLogicalTodayKey(prev.customDayStart);
      return {
        ...prev,
        sharedTreats: (prev.sharedTreats ?? 0) + bonusTreats,
        points: prev.points + bonusTreats,
        rewardHistory: appendRewardLogs(prev.rewardHistory, [
          {
            assetType: 'family_treats',
            amount: bonusTreats,
            reason: 'รางวัลเป้าหมายครอบครัว',
            reasonEn: 'Family goal reward',
            dateKey: todayKey,
          },
        ]),
      };
    });
  }, []);

  const spendSharedTreats = useCallback((amount: number) => {
    const cost = Math.max(0, Math.round(amount));
    if (cost <= 0) return;
    setState((prev) => {
      const todayKey = getLogicalTodayKey(prev.customDayStart);
      return {
        ...prev,
        sharedTreats: Math.max(0, (prev.sharedTreats ?? 0) - cost),
        rewardHistory: appendRewardLogs(prev.rewardHistory, [
          {
            assetType: 'family_treats',
            amount: -cost,
            reason: 'ป้อนขนมให้น้องแมวสวนครอบครัว',
            reasonEn: 'Fed family park cat',
            dateKey: todayKey,
          },
        ]),
      };
    });
  }, []);

  const setFamilyAvatarEmoji = useCallback((emoji: string) => {
    setState((prev) => ({
      ...prev,
      familyAvatarEmoji: emoji.slice(0, 8) || '🐱',
    }));
  }, []);

  const setFamilyMemberColor = useCallback((colorHex: string) => {
    const trimmed = String(colorHex || '').trim();
    setState((prev) => ({
      ...prev,
      familyMemberColor: trimmed ? trimmed.slice(0, 24) : undefined,
    }));
  }, []);

  const setFamilyRoomLink = useCallback((roomId?: string, inviteCode?: string) => {
    setState((prev) => ({
      ...prev,
      familyRoomId: roomId,
      familyInviteCode: inviteCode,
      ...(roomId ? { pendingFamilyJoin: null } : {}),
    }));
  }, []);

  const setPendingFamilyJoin = useCallback(
    (pending: AppState['pendingFamilyJoin']) => {
      setState((prev) => ({
        ...prev,
        pendingFamilyJoin: pending ?? null,
      }));
    },
    []
  );

  const setLocalFamilyRoom = useCallback(
    (updater: FamilyRoom | null | ((prev: FamilyRoom | null) => FamilyRoom | null)) => {
      setState((prev) => {
        const current = prev.localFamilyRoom ?? null;
        const nextRoom = typeof updater === 'function' ? updater(current) : updater;
        return {
          ...prev,
          localFamilyRoom: nextRoom,
        };
      });
    },
    []
  );

  const linkGoalToFamily = useCallback((goalId: string, familyGoalId?: string) => {
    setState((prev) => ({
      ...prev,
      goals: prev.goals.map((g) =>
        g.id === goalId
          ? {
              ...g,
              isFamilyShared: Boolean(familyGoalId),
              linkedFamilyGoalId: familyGoalId,
            }
          : g
      ),
    }));
  }, []);

  const unlockFamilySecretCats = useCallback(
    (secretIds: SecretCatId[]) => {
      if (!secretIds || secretIds.length === 0) return;
      if (!readIsProStored()) return;
      let createdBatch: CompanionCat[] = [];
      setState((prev) => {
        const existingIds = new Set<string>(
          prev.cats
            .filter((c) => c.isSecret || Boolean(c.secretId))
            .flatMap((c) => [c.secretId, c.id].filter((v): v is string => Boolean(v)))
        );
        const today = getLogicalTodayKey(prev.customDayStart);
        const created: CompanionCat[] = [];

        for (const secretId of secretIds) {
          if (existingIds.has(secretId)) continue;
          const meta = SECRET_CAT_MAP[secretId];
          if (!meta) continue;
          const newCat: CompanionCat = {
            id: meta.id,
            name: meta.nameTh,
            coat: meta.baseCoat,
            dimension: meta.dimension,
            goalId: `secret-${meta.id}`,
            goalTitle: meta.titleTh,
            unlocked: true,
            unlockedAt: today,
            xp: 0,
            fullness: 100,
            happiness: 100,
            bodyScore: DEFAULT_CAT_BODY_SCORE,
            mealsEaten: 0,
            foodUnits: 0,
            isSecret: true,
            secretId: meta.id,
            bondingXp: 0,
            bondingLevel: 1,
            createdAt: today,
          };
          existingIds.add(secretId);
          created.push(newCat);
        }

        if (created.length === 0) return prev;
        createdBatch = created;
        return {
          ...prev,
          cats: [...prev.cats, ...created],
          sharedTreats: (prev.sharedTreats ?? 0) + created.length * 30,
          points: prev.points + created.length * 120,
          rewardHistory: appendRewardLogs(
            prev.rewardHistory,
            created.map((sc) => ({
              assetType: 'family_treats',
              amount: 30,
              reason: `ปลดล็อกน้องแมวครอบครัว: ${sc.name}`,
              reasonEn: `Unlocked family cat: ${sc.name}`,
              dateKey: today,
            }))
          ),
        };
      });
      setTimeout(() => {
        if (createdBatch.length > 0) {
          enqueueUnlockedSecretCats(createdBatch);
        }
      }, 0);
    },
    [enqueueUnlockedSecretCats]
  );

  const syncProGiftCat = useCallback((isProActive: boolean) => {
    setState((prev) => {
      const meta = SECRET_CAT_MAP.secret_crystal;
      const canonicalName = meta?.nameTh || 'น้องคริสตัล';
      const matchingIndices: number[] = [];
      prev.cats.forEach((c, idx) => {
        if (c.secretId === 'secret_crystal' || c.id === 'secret_crystal') {
          matchingIndices.push(idx);
        }
      });

      if (isProActive) {
        if (matchingIndices.length > 0) {
          const primaryIdx = matchingIndices[0];
          const existing = prev.cats[primaryIdx];
          const needsNameSync = existing.name === 'คริสตัล';
          const hasDuplicates = matchingIndices.length > 1;
          if (
            existing.unlocked &&
            existing.isSecret &&
            existing.secretId === 'secret_crystal' &&
            !needsNameSync &&
            !hasDuplicates
          ) {
            return prev;
          }
          const updatedPrimary: CompanionCat = {
            ...existing,
            id: 'secret_crystal',
            name: needsNameSync ? canonicalName : existing.name,
            unlocked: true,
            isSecret: true,
            secretId: 'secret_crystal',
          };
          const dedupedCats = prev.cats.filter(
            (_, idx) => idx === primaryIdx || !matchingIndices.includes(idx)
          );
          dedupedCats[primaryIdx] = updatedPrimary;
          return { ...prev, cats: dedupedCats };
        }
        if (!meta) return prev;
        const today = getLogicalTodayKey(prev.customDayStart);
        const crystalCat: CompanionCat = {
          id: meta.id,
          name: canonicalName,
          coat: meta.baseCoat,
          dimension: meta.dimension,
          goalId: `secret-${meta.id}`,
          goalTitle: meta.titleTh,
          unlocked: true,
          unlockedAt: today,
          xp: 0,
          fullness: 100,
          happiness: 100,
          bodyScore: DEFAULT_CAT_BODY_SCORE,
          mealsEaten: 0,
          foodUnits: 0,
          isSecret: true,
          secretId: meta.id,
          bondingXp: 0,
          bondingLevel: 1,
          createdAt: today,
        };
        return {
          ...prev,
          cats: [...prev.cats, crystalCat],
        };
      }

      // Free tier: ensure Pro gift cat is locked (not in unlocked cats list)
      if (matchingIndices.length === 0) return prev;
      return {
        ...prev,
        cats: prev.cats.filter(
          (c) => c.secretId !== 'secret_crystal' && c.id !== 'secret_crystal'
        ),
      };
    });
  }, []);

  return {
    state,
    recentlyUnlockedCat,
    dismissUnlockedCat,
    recentlyUnlockedSecretCat,
    dismissUnlockedSecretCat,
    recentlyReturnedCat,
    dismissReturnedCat,
    dismissRunawayAlert,
    welcomeAllCatsBack,
    toggleTheme,
    setTheme,
    setThemeSchedule,
    setLanguage,
    setFontSize,
    setAccentTheme,
    toggleDashboardWidget,
    setDashboardWidgetVisible,
    moveDashboardWidget,
    reorderDashboardWidgets,
    resetDashboardConfig,
    toggleGoalsSection,
    moveGoalsSection,
    resetGoalsConfig,
    togglePlannerSection,
    movePlannerSection,
    resetPlannerConfig,
    toggleCatterySection,
    moveCatterySection,
    resetCatteryConfig,
    setPlannerDefaultView,
    addGoal,
    bindGoalToCat,
    updateGoal,
    deleteGoal,
    logGoalProgress,
    feedCat,
    petCat,
    playWithCat,
    awardCatTaskXp,
    awardFocusReward,
    renameCat,
    moveCatPosition,
    resetCatPositions,
    assignCatScene,
    renewGoalAndLevelUp,
    concludeGoalAndArchiveCat,
    dismissGoalCompletionAlert,
    challengeGoalUpgrade,
    dismissChubbyChallenge,
    scaleGoalTarget,
    dismissGoalCoach,
    addCustomActivity,
    deleteCustomActivity,
    buyCatRoomItem,
    togglePlaceCatRoomItem,
    togglePlaceCatParkItem,
    addBuJoEntry,
    updateBuJoEntry,
    addCustomFolder,
    deleteCustomFolder,
    updateFolderDatabase,
    addCustomTag,
    toggleRoutineReminder,
    updateBuJoStatus,
    rescheduleBuJoEntry,
    deleteBuJoEntry,
    updateDailyLog,
    saveTarotDraw,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    updateBudgetSettings,
    setDriveSyncMeta,
    upsertEmailAccount,
    removeEmailAccount,
    mergeCalendarEvents,
    addLocalCalendarEvent,
    deleteCalendarEvent,
    hideGoogleCalendarEvent,
    restoreHiddenGoogleCalendarEvents,
    updatePrivacy,
    markFirstGoalDone,
    markTutorialSeen,
    resetTutorial,
    addShoppingItem,
    updateShoppingItem,
    toggleShoppingItem,
    setShoppingItemChecked,
    deleteShoppingItem,
    clearCheckedShoppingItems,
    addTodoItem,
    updateTodoItem,
    toggleTodoItem,
    deleteTodoItem,
    clearCompletedTodos,
    updateUserName,
    restoreState,
    resetAllData,
    toggleFocusDimension,
    updatePeriodSettings,
    updateTimePeriodSchedule,
    updateCustomDayStart,
    confirmMorningNewDay,
    addPeriodCycle,
    updatePeriodCycle,
    deletePeriodCycle,
    dismissPeriodAlertToday,
    setGoogleFitEnabled,
    setHealthConnectSettings,
    applyHealthConnectImport,
    syncHealthConnectGoalsNow,
    saveHealthSummaryToDiary,
    setTrackSleepEnabled,
    setTrackStepsEnabled,
    setNotificationsEnabled,
    updatePwaReminderSettings,
    applyGoogleFitSync,
    dismissGoalReminderToday,
    restoreGoalReminderToday,
    dismissWelcomeOnboarding,
    updateOnboardingProfile,
    completeFirstTimeOnboarding,
    toggleRestDay,
    setCloudSyncMeta,
    updateFamilyPrivacy,
    awardCoopGoalTreats,
    spendSharedTreats,
    setFamilyAvatarEmoji,
    setFamilyMemberColor,
    setFamilyRoomLink,
    setPendingFamilyJoin,
    setLocalFamilyRoom,
    linkGoalToFamily,
    unlockFamilySecretCats,
    syncProGiftCat,
    lastAutoLinkEvent,
    dismissAutoLinkEvent,
  };
}
