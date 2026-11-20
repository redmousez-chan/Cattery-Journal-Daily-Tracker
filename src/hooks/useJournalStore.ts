import { useCallback, useEffect, useState } from 'react';
import {
  ACCENT_THEMES,
  CAT_COATS,
  CAT_ROOM_SHOP_MAP,
  DEFAULT_DASHBOARD_WIDGETS,
  DEFAULT_JOURNAL_TAGS,
  DEFAULT_NOTION_FOLDERS,
  DIMENSION_MAP,
  createEmptyAppState,
  createInitialAppState,
  formatLocalDateKey,
  getIsoWeekKey,
} from '../data/dimensions';
import { clearMemoryTokens } from '../services/googleWorkspace';
import { computeMilestones } from '../utils/milestones';
import type {
  AccentTheme,
  AppLanguage,
  AppState,
  BuJoEntry,
  BuJoStatus,
  CalendarEventItem,
  CatCoat,
  CompanionCat,
  ConnectedEmailAccount,
  CustomActivityItem,
  DailyTrackerLog,
  DashboardWidgetConfig,
  DashboardWidgetId,
  FinanceTransaction,
  Goal,
  LifeDimension,
  ShoppingCategory,
  ShoppingItem,
  TarotDraw,
  TodoItem,
  TodoPriority,
} from '../types/journal';

const STORAGE_KEY = 'bloomnote_journal_state_v1';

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

function migrateState(parsed: Partial<AppState>): AppState {
  const initial = createInitialAppState();
  const migratedGoals: Goal[] = (Array.isArray(parsed.goals) ? parsed.goals : initial.goals).map(
    (g: any) => {
      const rawCoat =
        g.catCoat || DIMENSION_MAP[g.dimension as LifeDimension]?.defaultCatCoat || 'calico';
      const coat: CatCoat = rawCoat in CAT_COATS ? (rawCoat as CatCoat) : 'calico';
      return {
        ...g,
        catCoat: coat,
        rewardUnitLabel:
          g.rewardUnitLabel ||
          `ทำครบ ${Number(g.dailyTarget || 1).toLocaleString('th-TH')} ${g.unit || 'หน่วย'}/วัน รับอาหารให้${CAT_COATS[coat].nameTh}`,
      };
    }
  );

  let migratedCats: CompanionCat[];
  if (Array.isArray(parsed.cats) && parsed.cats.length > 0) {
    const rawCats = parsed.cats.map((c: any) => {
      const linkedGoal = migratedGoals.find((g) => g.id === c.goalId);
      const isUnlocked =
        typeof c.unlocked === 'boolean'
          ? c.unlocked
          : linkedGoal
          ? linkedGoal.currentProgress > 0
          : true;
      return {
        ...c,
        unlocked: isUnlocked,
        overfedScore: typeof c.overfedScore === 'number' ? c.overfedScore : 0,
      };
    });

    const missingFoodUnits = rawCats.some((c: any) => typeof c.foodUnits !== 'number');
    if (missingFoodUnits) {
      const legacyPool = typeof parsed.foodUnits === 'number' ? Math.max(0, parsed.foodUnits) : initial.foodUnits;
      const unlockedList = rawCats.filter((c: any) => c.unlocked);
      const targets = unlockedList.length > 0 ? unlockedList : rawCats;
      const perCat = targets.length > 0 ? Math.floor(legacyPool / targets.length) : 0;
      let remainder = targets.length > 0 ? legacyPool % targets.length : 0;
      const targetIds = new Set(targets.map((c: any) => c.id));
      migratedCats = rawCats.map((c: any) => {
        if (typeof c.foodUnits === 'number') return c;
        if (!targetIds.has(c.id)) return { ...c, foodUnits: 0 };
        const extra = remainder > 0 ? 1 : 0;
        if (remainder > 0) remainder -= 1;
        return { ...c, foodUnits: perCat + extra };
      });
    } else {
      migratedCats = rawCats;
    }
  } else {
    const legacyPool = typeof parsed.foodUnits === 'number' ? Math.max(0, parsed.foodUnits) : initial.foodUnits;
    const unlockedCount = migratedGoals.filter((g) => g.currentProgress > 0).length || migratedGoals.length;
    const perCat = unlockedCount > 0 ? Math.floor(legacyPool / unlockedCount) : 0;
    migratedCats = migratedGoals.map((g, idx) => ({
      id: `cat-${g.id}-${idx}`,
      name: g.currentProgress > 0 ? CAT_COATS[g.catCoat].defaultNameTh : 'น้องแมวปริศนา',
      coat: g.catCoat,
      dimension: g.dimension,
      goalId: g.id,
      goalTitle: g.title,
      unlocked: g.currentProgress > 0,
      unlockedAt: g.currentProgress > 0 ? g.createdAt : undefined,
      xp: Math.min(240, Math.round((g.currentProgress / Math.max(1, g.totalTarget)) * 250)),
      fullness: 65,
      happiness: 80,
      mealsEaten: 2,
      foodUnits: g.currentProgress > 0 ? perCat : 0,
      overfedScore: 0,
      createdAt: g.createdAt || formatLocalDateKey(),
    }));
  }

  const totalFoodUnits = migratedCats.reduce((sum, c) => sum + (c.foodUnits || 0), 0);

  const validAccent: AccentTheme = ACCENT_THEMES.some((t) => t.id === parsed.accentTheme)
    ? (parsed.accentTheme as AccentTheme)
    : 'forest';

  const existingWidgets = Array.isArray(parsed.dashboardConfig)
    ? parsed.dashboardConfig.filter((w: any) =>
        DEFAULT_DASHBOARD_WIDGETS.some((dw) => dw.id === w?.id)
      )
    : [];
  const hasWeatherOrColor = existingWidgets.some(
    (ew: any) => ew.id === 'weather' || ew.id === 'auspiciousColors'
  );
  // If user is migrating from older config without Present->Future weather/color cards, place new cards cleanly in Present->Future order
  const mergedWidgets: DashboardWidgetConfig[] =
    existingWidgets.length === 0 || !hasWeatherOrColor
      ? DEFAULT_DASHBOARD_WIDGETS.map((dw) => {
          const prev = existingWidgets.find((ew: any) => ew.id === dw.id);
          return prev ? { id: dw.id, visible: Boolean(prev.visible) } : dw;
        })
      : [
          ...existingWidgets,
          ...DEFAULT_DASHBOARD_WIDGETS.filter(
            (dw) => !existingWidgets.some((ew: any) => ew.id === dw.id)
          ),
        ];

  return {
    ...initial,
    ...parsed,
    hasSeenTutorial: typeof parsed.hasSeenTutorial === 'boolean' ? parsed.hasSeenTutorial : false,
    goals: migratedGoals,
    cats: migratedCats,
    foodUnits: totalFoodUnits,
    weeklyBonusKeys: Array.isArray(parsed.weeklyBonusKeys) ? parsed.weeklyBonusKeys : [],
    todoList: Array.isArray(parsed.todoList) ? parsed.todoList : initial.todoList,
    shoppingList: Array.isArray(parsed.shoppingList) ? parsed.shoppingList : initial.shoppingList,
    privacy: {
      ...initial.privacy,
      ...(parsed.privacy || {}),
    },
    customTopics:
      Array.isArray(parsed.customTopics) && parsed.customTopics.length > 0
        ? parsed.customTopics
        : initial.customTopics,
    customFolders:
      Array.isArray(parsed.customFolders) && parsed.customFolders.length > 0
        ? parsed.customFolders
        : DEFAULT_NOTION_FOLDERS,
    customTags:
      Array.isArray(parsed.customTags) && parsed.customTags.length > 0
        ? parsed.customTags
        : DEFAULT_JOURNAL_TAGS,
    customActivities: Array.isArray(parsed.customActivities) ? parsed.customActivities : [],
    ownedCatRoomItems: Array.isArray(parsed.ownedCatRoomItems) ? parsed.ownedCatRoomItems : [],
    placedCatRoomItems: Array.isArray(parsed.placedCatRoomItems) ? parsed.placedCatRoomItems : [],
    routineReminders: Array.isArray(parsed.routineReminders)
      ? parsed.routineReminders
      : initial.routineReminders,
    language: parsed.language === 'en' ? 'en' : 'th',
    accentTheme: validAccent,
    dashboardConfig: mergedWidgets,
  };
}

function loadState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialAppState();
    const parsed = JSON.parse(raw) as Partial<AppState>;
    return migrateState(parsed);
  } catch {
    return createInitialAppState();
  }
}

function computeFoodAward(
  prev: AppState,
  goal: Goal,
  targetDate: string,
  prevDailyVal: number,
  nextDailyVal: number,
  nextDailyLogs: Record<string, DailyTrackerLog>
) {
  const existingDayLog = nextDailyLogs[targetDate];
  const alreadyAwardedToday = existingDayLog.goalFoodAwarded?.[goal.id] ?? 0;

  const targetDaily = Math.max(1, goal.dailyTarget);
  const ratio = Math.min(1, nextDailyVal / targetDaily);
  const baseEarnedForToday = Math.round(ratio * 100);
  const reachedDailyBonus = nextDailyVal >= targetDaily ? 25 : 0;
  const totalEntitledToday = baseEarnedForToday + reachedDailyBonus;

  let foodDelta = Math.max(0, totalEntitledToday - alreadyAwardedToday);
  let nextWeeklyBonusKeys = prev.weeklyBonusKeys;

  // Check weekly target milestone
  const weekKey = getIsoWeekKey(targetDate);
  const weeklyKey = `${goal.id}:${weekKey}`;
  const weeklyTarget = goal.weeklyTarget ?? goal.dailyTarget * 7;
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
      foodDelta += 120;
      nextWeeklyBonusKeys = [...prev.weeklyBonusKeys, weeklyKey];
    }
  }

  return {
    foodDelta,
    newAwardedToday: Math.max(alreadyAwardedToday, totalEntitledToday),
    nextWeeklyBonusKeys,
  };
}

export function useJournalStore() {
  const [state, setState] = useState<AppState>(loadState);
  const [recentlyUnlockedCat, setRecentlyUnlockedCat] = useState<CompanionCat | null>(null);

  const dismissUnlockedCat = useCallback(() => {
    setRecentlyUnlockedCat(null);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [state]);

  useEffect(() => {
    const root = document.documentElement;
    if (state.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    root.dataset.accent = state.accentTheme || 'forest';
    root.lang = state.language || 'th';
  }, [state.theme, state.accentTheme, state.language]);

  const toggleTheme = useCallback(() => {
    setState((prev) => ({
      ...prev,
      theme: prev.theme === 'dark' ? 'light' : 'dark',
    }));
  }, []);

  const setLanguage = useCallback((language: AppLanguage) => {
    setState((prev) => ({ ...prev, language }));
  }, []);

  const setAccentTheme = useCallback((accentTheme: AccentTheme) => {
    setState((prev) => ({ ...prev, accentTheme }));
  }, []);

  const toggleDashboardWidget = useCallback((widgetId: DashboardWidgetId) => {
    setState((prev) => ({
      ...prev,
      dashboardConfig: prev.dashboardConfig.map((w) =>
        w.id === widgetId ? { ...w, visible: !w.visible } : w
      ),
    }));
  }, []);

  const moveDashboardWidget = useCallback(
    (widgetId: DashboardWidgetId, direction: 'up' | 'down') => {
      setState((prev) => {
        const list = [...prev.dashboardConfig];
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
        const list = [...prev.dashboardConfig];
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
    setState((prev) => ({ ...prev, dashboardConfig: DEFAULT_DASHBOARD_WIDGETS }));
  }, []);

  const addGoal = useCallback(
    (goal: Omit<Goal, 'id' | 'createdAt' | 'currentProgress'> & { catName?: string }) => {
      const today = formatLocalDateKey();
      const { catName, ...goalFields } = goal;
      const goalId = `goal-${Date.now()}`;
      const newGoal: Goal = {
        ...goalFields,
        id: goalId,
        currentProgress: 0,
        createdAt: today,
      };
      const newCat: CompanionCat = {
        id: `cat-${Date.now()}`,
        name: catName?.trim() || 'น้องแมวปริศนา',
        coat: goalFields.catCoat,
        dimension: goalFields.dimension,
        goalId,
        goalTitle: goalFields.title,
        unlocked: false,
        xp: 0,
        fullness: 55,
        happiness: 78,
        mealsEaten: 0,
        foodUnits: 0,
        overfedScore: 0,
        createdAt: today,
      };
      setState((prev) => ({
        ...prev,
        hasCompletedFirstGoal: true,
        // Append new goals so the first-created goal keeps top priority by default
        goals: [...prev.goals, newGoal],
        cats: [...prev.cats, newCat],
        points: prev.points + 15,
      }));
      return newGoal;
    },
    []
  );

  const updateGoal = useCallback(
    (
      goalId: string,
      patch: Partial<Omit<Goal, 'id' | 'createdAt'>> & { catName?: string }
    ) => {
      const { catName, ...goalPatch } = patch;
      setState((prev) => {
        const updatedGoals = prev.goals.map((g) =>
          g.id === goalId ? { ...g, ...goalPatch } : g
        );
        const updatedCats = prev.cats.map((c) => {
          if (c.goalId !== goalId) return c;
          return {
            ...c,
            name: catName?.trim() ? catName.trim() : c.name,
            coat: goalPatch.catCoat || c.coat,
            dimension: goalPatch.dimension || c.dimension,
            goalTitle: goalPatch.title || c.goalTitle,
          };
        });
        return {
          ...prev,
          goals: updatedGoals,
          cats: updatedCats,
        };
      });
    },
    []
  );

  const deleteGoal = useCallback((goalId: string) => {
    setState((prev) => {
      const nextCats = prev.cats.filter((c) => c.goalId !== goalId);
      return {
        ...prev,
        goals: prev.goals.filter((g) => g.id !== goalId),
        cats: nextCats,
        foodUnits: nextCats.reduce((sum, c) => sum + (c.foodUnits || 0), 0),
        weeklyBonusKeys: prev.weeklyBonusKeys.filter((k) => !k.startsWith(`${goalId}:`)),
      };
    });
  }, []);

  const logGoalProgress = useCallback((goalId: string, amount: number, dateKey?: string) => {
    const targetDate = dateKey || formatLocalDateKey();
    setState((prev) => {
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
      const nextDailyVal = Math.max(0, prevDailyVal + amount);

      const updatedGoals = prev.goals.map((g) =>
        g.id === goalId
          ? { ...g, currentProgress: Math.max(0, g.currentProgress + amount) }
          : g
      );

      const provisionalLogs: Record<string, DailyTrackerLog> = {
        ...prev.dailyLogs,
        [targetDate]: {
          ...existingDayLog,
          goalProgress: {
            ...existingDayLog.goalProgress,
            [goalId]: nextDailyVal,
          },
        },
      };

      const { foodDelta, newAwardedToday, nextWeeklyBonusKeys } = computeFoodAward(
        prev,
        goal,
        targetDate,
        prevDailyVal,
        nextDailyVal,
        provisionalLogs
      );

      provisionalLogs[targetDate].goalFoodAwarded = {
        ...(existingDayLog.goalFoodAwarded || {}),
        [goalId]: newAwardedToday,
      };

      let unlockedCatToReveal: CompanionCat | null = null;
      const wasUnlockedBefore = prev.cats.some((c) => c.goalId === goalId && c.unlocked);
      const willUnlockNow =
        amount > 0 && !wasUnlockedBefore && prev.cats.some((c) => c.goalId === goalId);
      const unlockFoodBonus = willUnlockNow ? 30 : 0;
      const unlockPointBonus = willUnlockNow ? 35 : 0;
      const totalCatFoodAward = foodDelta + unlockFoodBonus;

      const updatedCats = prev.cats.map((c) => {
        if (c.goalId !== goalId) return c;
        if (amount <= 0) return c;

        if (!c.unlocked) {
          const resolvedName =
            c.name === 'น้องแมวปริศนา' ? CAT_COATS[c.coat].defaultNameTh : c.name;
          const revealed: CompanionCat = {
            ...c,
            name: resolvedName,
            unlocked: true,
            unlockedAt: targetDate,
            happiness: Math.min(100, c.happiness + 15),
            xp: c.xp + 25,
            foodUnits: (c.foodUnits || 0) + totalCatFoodAward,
          };
          unlockedCatToReveal = revealed;
          return revealed;
        }
        return {
          ...c,
          happiness: Math.min(100, c.happiness + 3),
          foodUnits: (c.foodUnits || 0) + totalCatFoodAward,
        };
      });

      if (unlockedCatToReveal) {
        setTimeout(() => setRecentlyUnlockedCat(unlockedCatToReveal), 0);
      }

      const bonusPoints = (amount > 0 ? 10 + Math.round(foodDelta / 5) : 0) + unlockPointBonus;
      const nextTotalFoodUnits = updatedCats.reduce((sum, c) => sum + (c.foodUnits || 0), 0);

      return {
        ...prev,
        goals: updatedGoals,
        cats: updatedCats,
        foodUnits: nextTotalFoodUnits,
        weeklyBonusKeys: nextWeeklyBonusKeys,
        points: prev.points + bonusPoints,
        dailyLogs: provisionalLogs,
      };
    });
  }, []);

  const feedCat = useCallback((catId: string, portionType: FeedPortionType) => {
    const portion = FOOD_PORTIONS[portionType];
    setState((prev) => {
      const cat = prev.cats.find((c) => c.id === catId);
      if (!cat || !cat.unlocked) return prev;
      // Strict goal-isolated feeding: only food earned by this cat's own goal can feed this cat
      if ((cat.foodUnits || 0) < portion.cost) return prev;

      const today = formatLocalDateKey();
      const alreadyFull = cat.fullness >= 85;
      const nextOverfedScore = alreadyFull
        ? (cat.overfedScore || 0) + 1
        : cat.overfedScore || 0;

      const nextCats = prev.cats.map((c) =>
        c.id === catId
          ? {
              ...c,
              xp: c.xp + portion.xpGain,
              fullness: Math.min(100, c.fullness + portion.fullnessGain),
              happiness: Math.min(100, c.happiness + portion.happinessGain),
              mealsEaten: c.mealsEaten + 1,
              foodUnits: Math.max(0, (c.foodUnits || 0) - portion.cost),
              overfedScore: nextOverfedScore,
              challengeDismissedAt: alreadyFull ? undefined : c.challengeDismissedAt,
              lastFedAt: today,
            }
          : c
      );

      return {
        ...prev,
        foodUnits: nextCats.reduce((sum, c) => sum + (c.foodUnits || 0), 0),
        points: prev.points + 15,
        cats: nextCats,
      };
    });
  }, []);

  const challengeGoalUpgrade = useCallback((goalId: string, multiplier = 1.25) => {
    setState((prev) => {
      const targetGoal = prev.goals.find((g) => g.id === goalId);
      if (!targetGoal) return prev;

      const bump = (val: number) => Math.max(val + 1, Math.ceil(val * multiplier));
      const nextDaily = bump(targetGoal.dailyTarget);
      const nextTotal = bump(targetGoal.totalTarget);
      const nextWeekly = targetGoal.weeklyTarget ? bump(targetGoal.weeklyTarget) : undefined;
      const nextMonthly = targetGoal.monthlyTarget ? bump(targetGoal.monthlyTarget) : undefined;
      const nextYearly = targetGoal.yearlyTarget ? bump(targetGoal.yearlyTarget) : undefined;

      const updatedGoals = prev.goals.map((g) =>
        g.id === goalId
          ? {
              ...g,
              dailyTarget: nextDaily,
              totalTarget: nextTotal,
              weeklyTarget: nextWeekly,
              monthlyTarget: nextMonthly,
              yearlyTarget: nextYearly,
              rewardUnitLabel: `ทำครบ ${nextDaily.toLocaleString('th-TH')} ${g.unit}/วัน รับอาหารให้${CAT_COATS[g.catCoat].nameTh}`,
            }
          : g
      );

      const updatedCats = prev.cats.map((c) =>
        c.goalId === goalId
          ? {
              ...c,
              overfedScore: 0,
              fullness: Math.min(c.fullness, 72),
              happiness: Math.min(100, c.happiness + 10),
              challengeDismissedAt: undefined,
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
    const today = formatLocalDateKey();
    setState((prev) => ({
      ...prev,
      cats: prev.cats.map((c) =>
        c.id === catId ? { ...c, challengeDismissedAt: today } : c
      ),
    }));
  }, []);

  const scaleGoalTarget = useCallback(
    (goalId: string, mode: 'up' | 'down' | 'mini_today') => {
      const today = formatLocalDateKey();
      setState((prev) => {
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

        const nextDaily = adjust(targetGoal.dailyTarget);
        const nextTotal = Math.max(nextDaily, adjust(targetGoal.totalTarget));
        const nextWeekly = targetGoal.weeklyTarget ? adjust(targetGoal.weeklyTarget) : undefined;
        const nextMonthly = targetGoal.monthlyTarget ? adjust(targetGoal.monthlyTarget) : undefined;
        const nextYearly = targetGoal.yearlyTarget ? adjust(targetGoal.yearlyTarget) : undefined;

        return {
          ...prev,
          goals: prev.goals.map((g) =>
            g.id === goalId
              ? {
                  ...g,
                  dailyTarget: nextDaily,
                  totalTarget: nextTotal,
                  weeklyTarget: nextWeekly,
                  monthlyTarget: nextMonthly,
                  yearlyTarget: nextYearly,
                  lastScaledAt: today,
                  coachDismissedDate: today,
                  rewardUnitLabel: `ทำครบ ${nextDaily.toLocaleString('th-TH')} ${g.unit}/วัน รับอาหารให้${CAT_COATS[g.catCoat].nameTh}`,
                }
              : g
          ),
        };
      });
    },
    []
  );

  const dismissGoalCoach = useCallback((goalId: string) => {
    const today = formatLocalDateKey();
    setState((prev) => ({
      ...prev,
      goals: prev.goals.map((g) =>
        g.id === goalId ? { ...g, coachDismissedDate: today } : g
      ),
    }));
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
    let purchased = false;
    setState((prev) => {
      const owned = prev.ownedCatRoomItems || [];
      if (owned.includes(itemId)) return prev;
      const earnedCoins = computeMilestones(prev).totalCoinsEarned;
      const spentCoins = owned.reduce((sum, id) => sum + (CAT_ROOM_SHOP_MAP[id]?.priceCoins || 0), 0);
      const availableCoins = Math.max(0, earnedCoins - spentCoins);
      if (availableCoins < shopItem.priceCoins) return prev;
      purchased = true;
      const placed = prev.placedCatRoomItems || [];
      return {
        ...prev,
        ownedCatRoomItems: [...owned, itemId],
        placedCatRoomItems: placed.includes(itemId) ? placed : [...placed, itemId],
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

  const petCat = useCallback((catId: string) => {
    setState((prev) => ({
      ...prev,
      points: prev.points + 2,
      cats: prev.cats.map((c) =>
        c.id === catId && c.unlocked
          ? {
              ...c,
              happiness: Math.min(100, c.happiness + 8),
              xp: c.fullness >= 20 ? c.xp + 2 : c.xp,
            }
          : c
      ),
    }));
  }, []);

  const renameCat = useCallback((catId: string, name: string) => {
    const clean = name.trim();
    if (!clean) return;
    setState((prev) => ({
      ...prev,
      cats: prev.cats.map((c) => (c.id === catId ? { ...c, name: clean } : c)),
    }));
  }, []);

  const addBuJoEntry = useCallback(
    (entry: Omit<BuJoEntry, 'id' | 'createdAt' | 'status'>) => {
      const today = formatLocalDateKey();
      const folderName = entry.folder?.trim() || 'หน้าหลัก';
      const cleanedTags = Array.from(
        new Set((entry.tags || []).map((t) => t.trim().replace(/^#/, '')).filter(Boolean))
      );
      const newEntry: BuJoEntry = {
        ...entry,
        folder: folderName,
        tags: cleanedTags.length > 0 ? cleanedTags : undefined,
        reminderDate: entry.reminderEnabled
          ? entry.reminderDate || entry.date
          : undefined,
        reminderTime: entry.reminderEnabled ? entry.reminderTime : undefined,
        time: entry.reminderEnabled ? entry.time || entry.reminderTime : entry.time,
        id: `bujo-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        status: 'open',
        createdAt: today,
      };
      setState((prev) => ({
        ...prev,
        bujoEntries: [newEntry, ...prev.bujoEntries],
        customTopics: prev.customTopics.includes(entry.topic)
          ? prev.customTopics
          : [...prev.customTopics, entry.topic],
        customFolders: prev.customFolders.includes(folderName)
          ? prev.customFolders
          : [...prev.customFolders, folderName],
        customTags: Array.from(new Set([...(prev.customTags || DEFAULT_JOURNAL_TAGS), ...cleanedTags])),
        points: prev.points + 5,
      }));
      return newEntry;
    },
    []
  );

  const updateBuJoEntry = useCallback(
    (
      id: string,
      patch: Partial<
        Pick<
          BuJoEntry,
          | 'content'
          | 'topic'
          | 'tags'
          | 'folder'
          | 'pinned'
          | 'images'
          | 'reminderEnabled'
          | 'reminderDate'
          | 'reminderTime'
          | 'dimension'
        >
      >
    ) => {
      setState((prev) => {
        const nextFolder = patch.folder?.trim();
        const cleanedTags = patch.tags
          ? Array.from(new Set(patch.tags.map((t) => t.trim().replace(/^#/, '')).filter(Boolean)))
          : undefined;
        const nextPatch = cleanedTags !== undefined ? { ...patch, tags: cleanedTags } : patch;
        return {
          ...prev,
          bujoEntries: prev.bujoEntries.map((e) => (e.id === id ? { ...e, ...nextPatch } : e)),
          customFolders:
            nextFolder && !prev.customFolders.includes(nextFolder)
              ? [...prev.customFolders, nextFolder]
              : prev.customFolders,
          customTags:
            cleanedTags && cleanedTags.length > 0
              ? Array.from(new Set([...(prev.customTags || DEFAULT_JOURNAL_TAGS), ...cleanedTags]))
              : prev.customTags,
        };
      });
    },
    []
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

  const updateBuJoStatus = useCallback((id: string, status: BuJoStatus, migrateToDate?: string) => {
    setState((prev) => {
      const target = prev.bujoEntries.find((e) => e.id === id);
      if (!target) return prev;

      let nextEntries = prev.bujoEntries.map((e) =>
        e.id === id ? { ...e, status } : e
      );

      if (status === 'migrated' && migrateToDate) {
        nextEntries = [
          {
            ...target,
            id: `bujo-mig-${Date.now()}`,
            date: migrateToDate,
            status: 'open',
            createdAt: formatLocalDateKey(),
          },
          ...nextEntries,
        ];
      }

      const deltaPts = target.status !== 'done' && status === 'done' ? 10 : 0;
      return {
        ...prev,
        bujoEntries: nextEntries,
        points: prev.points + deltaPts,
      };
    });
  }, []);

  const deleteBuJoEntry = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      bujoEntries: prev.bujoEntries.filter((e) => e.id !== id),
    }));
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
        return {
          ...prev,
          dailyLogs: {
            ...prev.dailyLogs,
            [dateKey]: {
              ...existing,
              ...patch,
            },
          },
        };
      });
    },
    []
  );

  const saveTarotDraw = useCallback((dateKey: string, draw: TarotDraw) => {
    setState((prev) => {
      const existing: DailyTrackerLog = prev.dailyLogs[dateKey] || {
        date: dateKey,
        goalProgress: {},
        moodTags: [],
        focusDimensions: [],
      };
      return {
        ...prev,
        points: existing.tarotDraw ? prev.points : prev.points + 10,
        dailyLogs: {
          ...prev.dailyLogs,
          [dateKey]: {
            ...existing,
            tarotDraw: draw,
          },
        },
      };
    });
  }, []);

  const addTransaction = useCallback(
    (tx: Omit<FinanceTransaction, 'id'>) => {
      const newTx: FinanceTransaction = {
        ...tx,
        id: `tx-${Date.now()}`,
      };
      setState((prev) => {
        let updatedGoals = prev.goals;
        let nextLogs = prev.dailyLogs;
        let foodDelta = 0;
        let nextWeeklyBonusKeys = prev.weeklyBonusKeys;

        let updatedCats = prev.cats;
        let unlockFoodBonus = 0;
        let unlockPointBonus = 0;

        if (tx.type === 'saving' && tx.linkedGoalId) {
          const linkedGoal = prev.goals.find((g) => g.id === tx.linkedGoalId);
          if (linkedGoal) {
            updatedGoals = prev.goals.map((g) =>
              g.id === tx.linkedGoalId
                ? { ...g, currentProgress: g.currentProgress + tx.amount }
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
            const nextDailyVal = prevDailyVal + tx.amount;

            nextLogs = {
              ...prev.dailyLogs,
              [tx.date]: {
                ...existingDayLog,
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

            let revealedCat: CompanionCat | null = null;
            const willUnlockNow = prev.cats.some(
              (c) => c.goalId === linkedGoal.id && !c.unlocked
            );
            unlockFoodBonus = willUnlockNow ? 30 : 0;
            unlockPointBonus = willUnlockNow ? 35 : 0;
            const totalCatFoodAward = foodDelta + unlockFoodBonus;

            updatedCats = prev.cats.map((c) => {
              if (c.goalId !== linkedGoal.id) return c;
              if (!c.unlocked) {
                const resolvedName =
                  c.name === 'น้องแมวปริศนา' ? CAT_COATS[c.coat].defaultNameTh : c.name;
                const unlockedCat: CompanionCat = {
                  ...c,
                  name: resolvedName,
                  unlocked: true,
                  unlockedAt: tx.date,
                  happiness: Math.min(100, c.happiness + 15),
                  xp: c.xp + 25,
                  foodUnits: (c.foodUnits || 0) + totalCatFoodAward,
                };
                revealedCat = unlockedCat;
                return unlockedCat;
              }
              return {
                ...c,
                foodUnits: (c.foodUnits || 0) + totalCatFoodAward,
                happiness: Math.min(100, c.happiness + 3),
              };
            });
            if (revealedCat) {
              setTimeout(() => setRecentlyUnlockedCat(revealedCat), 0);
            }
          }
        }

        return {
          ...prev,
          transactions: [newTx, ...prev.transactions],
          goals: updatedGoals,
          cats: updatedCats,
          dailyLogs: nextLogs,
          foodUnits: updatedCats.reduce((sum, c) => sum + (c.foodUnits || 0), 0),
          weeklyBonusKeys: nextWeeklyBonusKeys,
          points: prev.points + 5 + Math.round(foodDelta / 5) + unlockPointBonus,
        };
      });
    },
    []
  );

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
        const base = replaceSource
          ? prev.calendarEvents.filter((e) => e.source !== replaceSource)
          : prev.calendarEvents;
        const incomingById = new Map(incoming.map((e) => [e.id, e]));
        const preserved = base.filter((e) => !incomingById.has(e.id));
        return {
          ...prev,
          calendarEvents: [...preserved, ...incoming],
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

  const updatePrivacy = useCallback((patch: Partial<AppState['privacy']>) => {
    setState((prev) => ({
      ...prev,
      privacy: {
        ...prev.privacy,
        ...patch,
      },
    }));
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
    }) => {
      const trimmed = item.name.trim();
      if (!trimmed) return null;
      const newItem: ShoppingItem = {
        id: `shop-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: trimmed,
        quantity: item.quantity?.trim() || undefined,
        estimatedPrice:
          item.estimatedPrice && Number.isFinite(item.estimatedPrice) && item.estimatedPrice > 0
            ? item.estimatedPrice
            : undefined,
        category: item.category || 'home',
        checked: false,
        createdAt: formatLocalDateKey(),
      };
      setState((prev) => ({
        ...prev,
        shoppingList: [newItem, ...(prev.shoppingList || [])],
      }));
      return newItem;
    },
    []
  );

  const toggleShoppingItem = useCallback((itemId: string) => {
    setState((prev) => ({
      ...prev,
      shoppingList: (prev.shoppingList || []).map((item) =>
        item.id === itemId ? { ...item, checked: !item.checked } : item
      ),
    }));
  }, []);

  const deleteShoppingItem = useCallback((itemId: string) => {
    setState((prev) => ({
      ...prev,
      shoppingList: (prev.shoppingList || []).filter((item) => item.id !== itemId),
    }));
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
      priority?: TodoPriority;
      tags?: string[];
    }) => {
      const trimmed = item.title.trim();
      if (!trimmed) return null;
      const cleanedTags = Array.from(
        new Set((item.tags || []).map((t) => t.trim().replace(/^#/, '')).filter(Boolean))
      );
      const newTodo: TodoItem = {
        id: `todo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: trimmed,
        dueDate: item.dueDate?.trim() || undefined,
        priority: item.priority || 'medium',
        tags: cleanedTags.length > 0 ? cleanedTags : undefined,
        done: false,
        createdAt: formatLocalDateKey(),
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

  const restoreState = useCallback((nextState: AppState) => {
    setState(migrateState(nextState));
  }, []);

  const resetAllData = useCallback(() => {
    clearMemoryTokens();
    try {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem('bloomnote_fired_notifications_v1');
    } catch {
      // ignore storage errors
    }
    setState((prev) => {
      const empty = createEmptyAppState({
        language: prev.language,
        theme: prev.theme,
        accentTheme: prev.accentTheme,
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

  return {
    state,
    recentlyUnlockedCat,
    dismissUnlockedCat,
    toggleTheme,
    setLanguage,
    setAccentTheme,
    toggleDashboardWidget,
    moveDashboardWidget,
    reorderDashboardWidgets,
    resetDashboardConfig,
    addGoal,
    updateGoal,
    deleteGoal,
    logGoalProgress,
    feedCat,
    petCat,
    renameCat,
    challengeGoalUpgrade,
    dismissChubbyChallenge,
    scaleGoalTarget,
    dismissGoalCoach,
    addCustomActivity,
    deleteCustomActivity,
    buyCatRoomItem,
    togglePlaceCatRoomItem,
    addBuJoEntry,
    updateBuJoEntry,
    addCustomFolder,
    addCustomTag,
    toggleRoutineReminder,
    updateBuJoStatus,
    deleteBuJoEntry,
    updateDailyLog,
    saveTarotDraw,
    addTransaction,
    upsertEmailAccount,
    removeEmailAccount,
    mergeCalendarEvents,
    addLocalCalendarEvent,
    updatePrivacy,
    markFirstGoalDone,
    markTutorialSeen,
    resetTutorial,
    addShoppingItem,
    toggleShoppingItem,
    deleteShoppingItem,
    clearCheckedShoppingItems,
    addTodoItem,
    toggleTodoItem,
    deleteTodoItem,
    clearCompletedTodos,
    updateUserName,
    restoreState,
    resetAllData,
    toggleFocusDimension,
  };
}
