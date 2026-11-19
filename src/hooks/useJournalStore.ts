import { useCallback, useEffect, useState } from 'react';
import {
  ACCENT_THEMES,
  CAT_COATS,
  DEFAULT_DASHBOARD_WIDGETS,
  DEFAULT_NOTION_FOLDERS,
  DIMENSION_MAP,
  createInitialAppState,
  formatLocalDateKey,
  getIsoWeekKey,
} from '../data/dimensions';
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
  DailyTrackerLog,
  DashboardWidgetConfig,
  DashboardWidgetId,
  FinanceTransaction,
  Goal,
  LifeDimension,
  TarotDraw,
} from '../types/journal';

const STORAGE_KEY = 'bloomnote_journal_state_v1';

export const FOOD_PORTIONS = {
  snack: {
    id: 'snack' as const,
    labelTh: 'ขนมกรุบกรอบ (รองท้อง)',
    cost: 12,
    fullnessGain: 8,
    happinessGain: 6,
    xpGain: 12,
  },
  treat: {
    id: 'treat' as const,
    labelTh: 'ขนมแมวเลีย',
    cost: 25,
    fullnessGain: 18,
    happinessGain: 12,
    xpGain: 25,
  },
  meal: {
    id: 'meal' as const,
    labelTh: 'อาหารชามโต',
    cost: 50,
    fullnessGain: 38,
    happinessGain: 16,
    xpGain: 55,
  },
  feast: {
    id: 'feast' as const,
    labelTh: 'มื้อแซลมอนพิเศษ',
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
  const mergedWidgets: DashboardWidgetConfig[] = [
    ...existingWidgets,
    ...DEFAULT_DASHBOARD_WIDGETS.filter(
      (dw) => !existingWidgets.some((ew: any) => ew.id === dw.id)
    ),
  ];

  return {
    ...initial,
    ...parsed,
    goals: migratedGoals,
    cats: migratedCats,
    foodUnits: totalFoodUnits,
    weeklyBonusKeys: Array.isArray(parsed.weeklyBonusKeys) ? parsed.weeklyBonusKeys : [],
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
        goals: [newGoal, ...prev.goals],
        cats: [newCat, ...prev.cats],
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
      const newEntry: BuJoEntry = {
        ...entry,
        folder: folderName,
        reminderDate: entry.reminderEnabled
          ? entry.reminderDate || entry.date
          : entry.reminderDate,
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
        return {
          ...prev,
          bujoEntries: prev.bujoEntries.map((e) => (e.id === id ? { ...e, ...patch } : e)),
          customFolders:
            nextFolder && !prev.customFolders.includes(nextFolder)
              ? [...prev.customFolders, nextFolder]
              : prev.customFolders,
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
        const existingIds = new Set(base.map((e) => e.id));
        const uniqueIncoming = incoming.filter((e) => !existingIds.has(e.id));
        return {
          ...prev,
          calendarEvents: [...base, ...uniqueIncoming],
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

  const updateUserName = useCallback((userName: string) => {
    setState((prev) => ({ ...prev, userName }));
  }, []);

  const restoreState = useCallback((nextState: AppState) => {
    setState(migrateState(nextState));
  }, []);

  const resetAllData = useCallback(() => {
    const fresh = createInitialAppState();
    setState(fresh);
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
    addBuJoEntry,
    updateBuJoEntry,
    addCustomFolder,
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
    updateUserName,
    restoreState,
    resetAllData,
    toggleFocusDimension,
  };
}
