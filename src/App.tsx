import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BellRing,
  BookOpen,
  Cat,
  Check,
  CheckCircle2,
  Clock,
  FilePlus2,
  HelpCircle,
  LayoutGrid,
  Plus,
  Share2,
  ShieldCheck,
  Sparkles,
  Target,
  X,
} from 'lucide-react';
import {
  CAT_COATS,
  CAT_ROOM_SHOP_MAP,
  DIMENSION_MAP,
  SISTER_AVATAR_URL,
  formatLocalDateKey,
  getGentleReminderMessage,
  getGoalMiniAmount,
} from './data/dimensions';
import { getT } from './data/i18n';
import { useJournalStore } from './hooks/useJournalStore';
import { computeMilestones } from './utils/milestones';
import { initGoogleWorkspaceAuth } from './services/googleWorkspace';
import { playGentleAlertChime } from './services/weatherAndHealth';
import { DashboardView, type PlannerLaunchTarget } from './components/DashboardView';
import { GoalsView } from './components/GoalsView';
import { PlannerView } from './components/PlannerView';
import { CatSanctuaryView } from './components/CatSanctuaryView';
import { OnboardingModal } from './components/OnboardingModal';
import {
  TimeAssistantModal,
  detectCurrentTimePeriod,
  type AssistantSaveDest,
  type TimePeriod,
} from './components/TimeAssistantModal';
import { PrivacySettingsModal } from './components/PrivacySettingsModal';
import { PinLockScreen } from './components/PinLockScreen';
import { CatSvg } from './components/CatSvg';
import {
  ShareAchievementModal,
  type SharePayload,
} from './components/ShareAchievementModal';
import { QuickNoteModal } from './components/QuickNoteModal';
import { TarotModal } from './components/TarotModal';
import { GoalDetailModal } from './components/GoalDetailModal';
import { MoodCheckinModal } from './components/MoodCheckinModal';
import { ContextualTourOverlay } from './components/ContextualTourOverlay';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import type { BuJoEntry, Goal, LifeDimension } from './types/journal';

type MainTab = 'dashboard' | 'goals' | 'planner' | 'garden';

const NOTIFIED_STORAGE_KEY = 'bloomnote_fired_notifications_v1';

function loadFiredNotifications(): Record<string, string> {
  try {
    const raw = localStorage.getItem(NOTIFIED_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

export default function App() {
  const {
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
    scaleGoalTarget,
    dismissGoalCoach,
    addCustomActivity,
    deleteCustomActivity,
    buyCatRoomItem,
    togglePlaceCatRoomItem,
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
    restoreState,
    resetAllData,
    toggleFocusDimension,
    markTutorialSeen,
    addShoppingItem,
    toggleShoppingItem,
    deleteShoppingItem,
    clearCheckedShoppingItems,
    addCustomTag,
    addTodoItem,
    toggleTodoItem,
    deleteTodoItem,
    clearCompletedTodos,
  } = useJournalStore();

  const [activeTab, setActiveTab] = useState<MainTab>('dashboard');
  const hasBiometricLock = Boolean(
    state.privacy.biometricEnabled && state.privacy.biometricCredentialId
  );
  const hasPinLock = Boolean(state.privacy.pinEnabled && state.privacy.pinHash);

  const [isUnlocked, setIsUnlocked] = useState<boolean>(
    () => !(hasBiometricLock || hasPinLock)
  );
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [onboardingDim, setOnboardingDim] = useState<LifeDimension | undefined>(undefined);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);
  const [quickNoteOpen, setQuickNoteOpen] = useState(false);
  const [fabOpen, setFabOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [assistantPeriod, setAssistantPeriod] = useState<TimePeriod>(() =>
    detectCurrentTimePeriod()
  );
  const [assistantMorningTab, setAssistantMorningTab] = useState<
    'focus' | 'dream' | 'tarot' | 'colors' | undefined
  >(undefined);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [sharePayload, setSharePayload] = useState<SharePayload | null>(null);
  const [tarotModalOpen, setTarotModalOpen] = useState(false);
  const [moodModalOpen, setMoodModalOpen] = useState(false);
  const [selectedGoalDetailId, setSelectedGoalDetailId] = useState<string | null>(null);
  const [plannerLaunchTarget, setPlannerLaunchTarget] = useState<PlannerLaunchTarget | null>(null);
  const [showTutorial, setShowTutorial] = useState(false);

  // Global Action Confirmation Toast
  const [actionToast, setActionToast] = useState<{
    id: number;
    title: string;
    detail?: string;
  } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showActionToast = useCallback((title: string, detail?: string) => {
    const id = Date.now();
    setActionToast({ id, title, detail });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setActionToast((prev) => (prev?.id === id ? null : prev));
    }, 3400);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Live scheduled note notifications & gentle older-sister goal reminders
  const [activeNotification, setActiveNotification] = useState<BuJoEntry | null>(null);
  const [activeGoalReminder, setActiveGoalReminder] = useState<{
    goal: Goal;
    message: string;
  } | null>(null);
  const [firedMap, setFiredMap] = useState<Record<string, string>>(loadFiredNotifications);

  const t = useMemo(() => getT(state.language), [state.language]);
  const isEn = state.language === 'en';

  const availableMilestoneCoins = useMemo(() => {
    const summary = computeMilestones(state);
    const spent = (state.ownedCatRoomItems || []).reduce(
      (sum, id) => sum + (CAT_ROOM_SHOP_MAP[id]?.priceCoins || 0),
      0
    );
    return Math.max(0, summary.totalCoinsEarned - spent);
  }, [state]);

  useEffect(() => {
    const unsubscribe = initGoogleWorkspaceAuth();
    return () => unsubscribe();
  }, []);

  // Poll every 15s for due note notifications & gentle daily goal reminders
  useEffect(() => {
    const checkDueReminders = () => {
      const now = new Date();
      const sevenDaysAgoMs = now.getTime() - 7 * 86400000;

      const dueEntry = state.bujoEntries.find((entry) => {
        if (!entry.reminderEnabled) return false;
        if (entry.status === 'done' || entry.status === 'canceled') return false;

        const targetDate = entry.reminderDate || entry.date;
        const targetTime = entry.reminderTime || entry.time || '09:00';
        const signature = `${targetDate}T${targetTime}`;

        if (firedMap[entry.id] === signature) return false;

        const dueMs = new Date(`${targetDate}T${targetTime}:00`).getTime();
        if (Number.isNaN(dueMs)) return false;

        return dueMs <= now.getTime() && dueMs >= sevenDaysAgoMs;
      });

      if (dueEntry) {
        const targetDate = dueEntry.reminderDate || dueEntry.date;
        const targetTime = dueEntry.reminderTime || dueEntry.time || '09:00';
        const signature = `${targetDate}T${targetTime}`;

        setActiveNotification(dueEntry);
        playGentleAlertChime();
        const nextFired = { ...firedMap, [dueEntry.id]: signature };
        setFiredMap(nextFired);
        try {
          localStorage.setItem(NOTIFIED_STORAGE_KEY, JSON.stringify(nextFired));
        } catch {
          // ignore quota error
        }

        if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
          try {
            new Notification('Cattery Journal - Daily Trackers', {
              body: `${dueEntry.content} (${targetDate} ${targetTime})`,
            });
          } catch {
            // ignore notification API errors in sandboxed iframes
          }
        }
        return;
      }

      // Gentle older-sister daily goal reminder check
      const currentDayKey = formatLocalDateKey(now);
      const currentLog = state.dailyLogs[currentDayKey];
      const dueGoal = state.goals.find((goal) => {
        if (!goal.reminderTime) return false;
        const loggedToday = currentLog?.goalProgress?.[goal.id] || 0;
        if (loggedToday > 0) return false;
        const fireKey = `goal_${goal.id}`;
        const sig = `${currentDayKey}T${goal.reminderTime}`;
        if (firedMap[fireKey] === sig) return false;

        const dueMs = new Date(`${currentDayKey}T${goal.reminderTime}:00`).getTime();
        if (Number.isNaN(dueMs)) return false;
        const diff = now.getTime() - dueMs;
        return diff >= 0 && diff <= 2 * 3600000;
      });

      if (dueGoal && dueGoal.reminderTime) {
        const msg = getGentleReminderMessage(
          dueGoal.miniHabitLabel || dueGoal.actionPlanTitle || dueGoal.title,
          now.getHours()
        );
        setActiveGoalReminder({ goal: dueGoal, message: msg });
        playGentleAlertChime();
        const nextFired = {
          ...firedMap,
          [`goal_${dueGoal.id}`]: `${currentDayKey}T${dueGoal.reminderTime}`,
        };
        setFiredMap(nextFired);
        try {
          localStorage.setItem(NOTIFIED_STORAGE_KEY, JSON.stringify(nextFired));
        } catch {
          // ignore quota error
        }

        if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
          try {
            new Notification('Cattery Journal - Daily Trackers', {
              body: msg,
            });
          } catch {
            // ignore notification API errors in sandboxed iframes
          }
        }
      }
    };

    checkDueReminders();
    const timer = window.setInterval(checkDueReminders, 15000);
    return () => window.clearInterval(timer);
  }, [state.bujoEntries, state.goals, state.dailyLogs, firedMap]);

  if ((hasBiometricLock || hasPinLock) && !isUnlocked) {
    return (
      <PinLockScreen
        biometricEnabled={state.privacy.biometricEnabled}
        biometricCredentialId={state.privacy.biometricCredentialId}
        pinEnabled={state.privacy.pinEnabled}
        expectedHash={state.privacy.pinHash}
        onUnlock={() => setIsUnlocked(true)}
      />
    );
  }

  const todayKey = formatLocalDateKey();
  const todayLog = state.dailyLogs[todayKey] || {
    date: todayKey,
    goalProgress: {},
    moodTags: [],
    focusDimensions: [],
  };
  const todayEntries = state.bujoEntries.filter((e) => e.date === todayKey);
  const todayTransactionsCount = state.transactions.filter((tx) => tx.date === todayKey).length;

  const openOnboarding = (dimension?: LifeDimension) => {
    setEditingGoal(null);
    setOnboardingDim(dimension);
    setOnboardingOpen(true);
  };

  const openEditGoal = (goal: Goal) => {
    setEditingGoal(goal);
    setOnboardingDim(goal.dimension);
    setOnboardingOpen(true);
  };

  const openTimeAssistant = (
    period?: TimePeriod,
    morningTab?: 'focus' | 'dream' | 'tarot' | 'colors'
  ) => {
    setAssistantPeriod(period || detectCurrentTimePeriod());
    setAssistantMorningTab(morningTab);
    setAssistantOpen(true);
  };

  const handleSnoozeNotification = (entry: BuJoEntry) => {
    const snoozeDate = new Date(Date.now() + 15 * 60000);
    const nextDate = formatLocalDateKey(snoozeDate);
    const nextTime = `${String(snoozeDate.getHours()).padStart(2, '0')}:${String(
      snoozeDate.getMinutes()
    ).padStart(2, '0')}`;
    updateBuJoEntry(entry.id, {
      reminderEnabled: true,
      reminderDate: nextDate,
      reminderTime: nextTime,
    });
    setActiveNotification(null);
  };

  const handleAssistantNavigateAfterSave = (dest: AssistantSaveDest) => {
    if (dest === 'dashboard-mood' || dest === 'dashboard-finance') {
      const targetWidgetId = dest === 'dashboard-mood' ? 'widget-mood' : 'widget-finance';
      setActiveTab('dashboard');
      window.setTimeout(() => {
        document.getElementById(targetWidgetId)?.scrollIntoView({
          behavior: 'smooth',
          block: 'center',
        });
      }, 150);
    } else if (dest === 'planner-day') {
      setPlannerLaunchTarget({ horizon: 'day', date: formatLocalDateKey() });
      setActiveTab('planner');
    }
  };

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip bg-[#FAF8F4] dark:bg-[#101714] text-[#1A2620] dark:text-[#EDF2EE] flex flex-col">
      {/* Sticky Top Bar adhering to 3-zone contract */}
      <header className="sticky top-0 z-30 h-[52px] md:h-16 w-full bg-white/90 dark:bg-[#101714]/90 backdrop-blur-md border-b border-black/8 dark:border-white/10">
        <div className="max-w-6xl mx-auto h-full px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-6">
          {/* Zone 1: Brand wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            className="flex items-baseline gap-1.5 whitespace-nowrap shrink min-w-0 text-left"
          >
            <span className="font-display text-[15px] sm:text-lg font-semibold tracking-tight truncate">
              Cattery Journal
            </span>
            <span className="hidden sm:inline text-xs font-medium text-[#5E6B63] dark:text-[#98A69D]">
              · Daily Trackers
            </span>
          </button>

          {/* Zone 2: Clean text nav links (Desktop/Tablet) */}
          <nav
            aria-label="เมนูหลัก"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-[#5E6B63] dark:text-[#98A69D]"
          >
            {[
              { id: 'dashboard', label: t.navDashboard },
              { id: 'goals', label: t.navGoals },
              { id: 'planner', label: t.navPlanner },
              { id: 'garden', label: t.navCats },
            ].map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id as MainTab)}
                  className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                    active
                      ? 'text-[#1A2620] dark:text-white border-[#2F6B4F]'
                      : 'border-transparent hover:text-[#1A2620] dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setPrivacyOpen(true)}
              className="whitespace-nowrap shrink-0 py-1 border-b-2 border-transparent hover:text-[#1A2620] dark:hover:text-white transition-colors"
            >
              {t.navSettings}
            </button>
          </nav>

          {/* Zone 3: PWA install (when installable) + Guide shortcut + primary action */}
          <div className="shrink-0 flex items-center gap-1.5 sm:gap-2">
            <PWAInstallButton compact language={state.language} />
            <button
              type="button"
              onClick={() => setShowTutorial(true)}
              aria-label={isEn ? 'Open App Guide' : 'เปิดคู่มือแนะนำการใช้งาน'}
              title={isEn ? 'App Guide' : 'คู่มือการใช้งาน'}
              className="min-h-[36px] min-w-[36px] md:min-h-[42px] md:min-w-[42px] rounded-xl border border-black/10 dark:border-white/15 text-[#5E6B63] dark:text-[#98A69D] hover:text-[#2F6B4F] hover:border-[#2F6B4F] transition-colors flex items-center justify-center shrink-0"
            >
              <HelpCircle className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => openTimeAssistant()}
              className="min-h-[36px] md:min-h-[42px] px-2.5 sm:px-3.5 md:px-4 rounded-xl bg-[#2F6B4F] text-white text-xs sm:text-sm font-medium hover:bg-[#25573F] transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{t.assistantToday}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-3 sm:px-6 pt-4 sm:pt-5 pb-24 md:pb-12 overflow-x-clip">
        {activeTab === 'dashboard' && (
          <DashboardView
            state={state}
            onOpenTimeAssistant={openTimeAssistant}
            onOpenTarotDirect={() => setTarotModalOpen(true)}
            onOpenMoodModal={() => setMoodModalOpen(true)}
            onSelectGoalDetail={(goal) => setSelectedGoalDetailId(goal.id)}
            onOpenOnboarding={openOnboarding}
            onChallengeGoalUpgrade={(goalId) => challengeGoalUpgrade(goalId)}
            onDismissChubbyChallenge={dismissChubbyChallenge}
            onScaleGoalTarget={scaleGoalTarget}
            onDismissGoalCoach={dismissGoalCoach}
            onLogGoalProgress={(goalId, amount) => logGoalProgress(goalId, amount)}
            onEditGoal={openEditGoal}
            onReorderWidgets={reorderDashboardWidgets}
            onMoveWidget={moveDashboardWidget}
            onOpenSettings={() => setPrivacyOpen(true)}
            onNavigateTab={setActiveTab}
            onOpenPlannerTarget={(target) => {
              setPlannerLaunchTarget(target);
              setActiveTab('planner');
            }}
          />
        )}

        {activeTab === 'goals' && (
          <GoalsView
            goals={state.goals}
            cats={state.cats}
            dailyLogs={state.dailyLogs}
            language={state.language}
            onOpenOnboarding={openOnboarding}
            onEditGoal={openEditGoal}
            onDeleteGoal={deleteGoal}
            onLogGoalProgress={(goalId, amount) => logGoalProgress(goalId, amount)}
            onScaleGoalTarget={scaleGoalTarget}
            onShareGoal={(goal, cat) => setSharePayload({ mode: 'goal', goal, cat })}
            onActionToast={showActionToast}
          />
        )}

        {activeTab === 'planner' && (
          <PlannerView
            state={state}
            launchTarget={plannerLaunchTarget}
            onConsumeLaunchTarget={() => setPlannerLaunchTarget(null)}
            onAddBuJoEntry={addBuJoEntry}
            onUpdateBuJoEntry={updateBuJoEntry}
            onAddCustomFolder={addCustomFolder}
            onUpdateBuJoStatus={updateBuJoStatus}
            onDeleteBuJoEntry={deleteBuJoEntry}
            onLogGoalProgress={logGoalProgress}
            onUpdateDailyLog={updateDailyLog}
            onAddTransaction={addTransaction}
            onUpsertEmailAccount={upsertEmailAccount}
            onRemoveEmailAccount={removeEmailAccount}
            onMergeCalendarEvents={mergeCalendarEvents}
            onAddLocalCalendarEvent={addLocalCalendarEvent}
            onAddCustomActivity={addCustomActivity}
            onDeleteCustomActivity={deleteCustomActivity}
            onAddShoppingItem={addShoppingItem}
            onToggleShoppingItem={toggleShoppingItem}
            onDeleteShoppingItem={deleteShoppingItem}
            onClearCheckedShoppingItems={clearCheckedShoppingItems}
            onAddCustomTag={addCustomTag}
            onAddTodoItem={addTodoItem}
            onToggleTodoItem={toggleTodoItem}
            onDeleteTodoItem={deleteTodoItem}
            onClearCompletedTodos={clearCompletedTodos}
            onActionToast={showActionToast}
          />
        )}

        {activeTab === 'garden' && (
          <CatSanctuaryView
            cats={state.cats}
            goals={state.goals}
            foodUnits={state.foodUnits}
            points={state.points}
            availableMilestoneCoins={availableMilestoneCoins}
            ownedRoomItems={state.ownedCatRoomItems || []}
            placedRoomItems={state.placedCatRoomItems || []}
            language={state.language}
            onFeedCat={feedCat}
            onPetCat={petCat}
            onRenameCat={renameCat}
            onChallengeGoalUpgrade={(goalId) => challengeGoalUpgrade(goalId)}
            onDismissChubbyChallenge={dismissChubbyChallenge}
            onBuyRoomItem={buyCatRoomItem}
            onTogglePlaceRoomItem={togglePlaceCatRoomItem}
            onEditGoal={openEditGoal}
            onNavigateGoals={() => setActiveTab('goals')}
            onOpenOnboarding={openOnboarding}
            onShareCat={(cat) => setSharePayload({ mode: 'cat', cat })}
            onActionToast={showActionToast}
          />
        )}
      </main>

      {/* Global Action Confirmation Feedback Toast */}
      {actionToast && (
        <div
          key={actionToast.id}
          role="status"
          aria-live="polite"
          className="toast-slide-up fixed bottom-24 md:bottom-6 left-4 right-4 sm:left-auto sm:right-24 sm:w-80 z-40 bg-[#1A2620] text-white dark:bg-[#EDF2EE] dark:text-[#101714] rounded-2xl px-4 py-3 shadow-2xl border border-white/10 dark:border-black/10 flex items-start gap-2.5"
        >
          <CheckCircle2 className="w-4 h-4 text-[#7AC49D] dark:text-[#2F6B4F] shrink-0 mt-0.5" />
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold leading-snug">{actionToast.title}</div>
            {actionToast.detail && (
              <div className="text-[11px] opacity-80 leading-snug mt-0.5">{actionToast.detail}</div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setActionToast(null)}
            aria-label={isEn ? 'Dismiss notice' : 'ปิดข้อความแจ้งเตือน'}
            className="p-0.5 rounded-lg opacity-70 hover:opacity-100 shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Gentle Older-Sister Daily Goal Reminder Banner */}
      {activeGoalReminder && !activeNotification && (
        <div
          role="status"
          className="fixed bottom-36 md:bottom-24 right-4 left-4 sm:left-auto sm:w-96 z-50 bg-white dark:bg-[#17211C] border border-[#2F6B4F]/40 rounded-3xl p-4 shadow-2xl space-y-3"
        >
          <div className="flex items-start justify-between gap-2.5">
            <div className="flex items-start gap-2.5 min-w-0">
              <img
                src={SISTER_AVATAR_URL}
                alt="Saturday Sister"
                className="w-9 h-9 rounded-2xl object-cover border border-[#2F6B4F]/25 shrink-0"
              />
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-[#2F6B4F] dark:text-[#7AC49D]">
                  พี่สาวแวะมาเตือนเบาๆ · {activeGoalReminder.goal.reminderTime}
                </div>
                <p className="text-sm font-medium mt-0.5 leading-snug">
                  {activeGoalReminder.message}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActiveGoalReminder(null)}
              aria-label="ปิดข้อความเตือน"
              className="p-1.5 rounded-lg text-[#5E6B63] hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const miniAmt = getGoalMiniAmount(activeGoalReminder.goal);
                logGoalProgress(activeGoalReminder.goal.id, miniAmt);
                setActiveGoalReminder(null);
              }}
              className="flex-1 min-h-[38px] px-3 rounded-xl bg-[#2F6B4F] text-white text-xs font-medium"
            >
              ทำก้าวเล็กๆ วันนี้เลย
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedGoalDetailId(activeGoalReminder.goal.id);
                setActiveGoalReminder(null);
              }}
              className="min-h-[38px] px-3 rounded-xl border border-black/12 dark:border-white/15 text-xs font-medium"
            >
              ดูเป้าหมาย
            </button>
          </div>
        </div>
      )}

      {/* Live Scheduled Reminder Toast Banner */}
      {activeNotification && (
        <div
          role="alert"
          className="fixed bottom-36 md:bottom-24 right-4 left-4 sm:left-auto sm:w-96 z-50 bg-white dark:bg-[#17211C] border border-[#2F6B4F]/40 rounded-3xl p-4 shadow-2xl space-y-3"
        >
          <div className="flex items-start justify-between gap-2.5">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-2xl bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D] flex items-center justify-center shrink-0">
                <BellRing className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-[#2F6B4F] dark:text-[#7AC49D]">
                  ถึงกำหนดแจ้งเตือนบันทึก ·{' '}
                  {activeNotification.reminderDate || activeNotification.date}{' '}
                  {activeNotification.reminderTime || '09:00'}
                </div>
                <p className="text-sm font-medium mt-0.5 leading-snug">
                  {activeNotification.content}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActiveNotification(null)}
              aria-label="ปิดการแจ้งเตือน"
              className="p-1.5 rounded-lg text-[#5E6B63] hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                updateBuJoStatus(activeNotification.id, 'done');
                setActiveNotification(null);
              }}
              className="flex-1 min-h-[38px] px-3 rounded-xl bg-[#2F6B4F] text-white text-xs font-medium flex items-center justify-center gap-1"
            >
              <Check className="w-3.5 h-3.5" />
              <span>ทำเสร็จแล้ว</span>
            </button>
            <button
              type="button"
              onClick={() => handleSnoozeNotification(activeNotification)}
              className="min-h-[38px] px-3 rounded-xl border border-black/12 dark:border-white/15 text-xs font-medium flex items-center justify-center gap-1"
            >
              <Clock className="w-3.5 h-3.5" />
              <span>เลื่อน 15 น.</span>
            </button>
          </div>
        </div>
      )}

      {/* Mobile Fixed Bottom Thumb-Zone Navigation Bar (<= 60px, fits 15% mobile sticky cap) */}
      <nav
        aria-label="แถบนำทางมือถือ"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#101714]/95 backdrop-blur-md border-t border-black/8 dark:border-white/10 pb-safe"
      >
        <div className="grid grid-cols-5 h-[58px] items-center">
          {[
            { id: 'dashboard', label: t.navDashboard, icon: LayoutGrid },
            { id: 'goals', label: t.navGoals, icon: Target },
            { id: 'planner', label: t.navPlanner, icon: BookOpen },
            { id: 'garden', label: t.navCats, icon: Cat },
          ].map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id as MainTab)}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors ${
                  active
                    ? 'text-[#2F6B4F] dark:text-[#7AC49D]'
                    : 'text-[#5E6B63] dark:text-[#98A69D]'
                }`}
              >
                <Icon className="w-5 h-5" strokeWidth={active ? 2.2 : 1.75} />
                <span className="text-[10px] font-medium whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setPrivacyOpen(true)}
            className="min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[#5E6B63] dark:text-[#98A69D]"
          >
            <ShieldCheck className="w-5 h-5" strokeWidth={1.75} />
            <span className="text-[10px] font-medium whitespace-nowrap">{t.navPrivacyShort}</span>
          </button>
        </div>
      </nav>

      {/* Global Floating + Speed-Dial Button (Bottom-Right) */}
      <div className="fixed bottom-20 right-4 md:bottom-6 md:right-6 z-40 flex flex-col items-end gap-2">
        {fabOpen && (
          <>
            <div
              className="fixed inset-0 z-[-1]"
              onClick={() => setFabOpen(false)}
              aria-hidden="true"
            />
            <div className="flex flex-col items-end gap-2 mb-1">
              <button
                type="button"
                onClick={() => {
                  setFabOpen(false);
                  openOnboarding();
                }}
                className="min-h-[42px] pl-3.5 pr-4 rounded-2xl bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/15 shadow-lg text-xs sm:text-sm font-medium flex items-center gap-2.5 hover:border-[#2F6B4F]"
              >
                <Target className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D]" />
                <span>{isEn ? 'Add New Goal' : 'เพิ่มเป้าหมายใหม่'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setFabOpen(false);
                  setQuickNoteOpen(true);
                }}
                className="min-h-[42px] pl-3.5 pr-4 rounded-2xl bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/15 shadow-lg text-xs sm:text-sm font-medium flex items-center gap-2.5 hover:border-[#2F6B4F]"
              >
                <FilePlus2 className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D]" />
                <span>{isEn ? 'Add Note / Photo' : 'เพิ่มโน้ต / แนบรูป'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setFabOpen(false);
                  openTimeAssistant();
                }}
                className="min-h-[42px] pl-3.5 pr-4 rounded-2xl bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/15 shadow-lg text-xs sm:text-sm font-medium flex items-center gap-2.5 hover:border-[#2F6B4F]"
              >
                <Sparkles className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D]" />
                <span>{isEn ? 'Talk to Assistant' : 'คุยกับผู้ช่วย / จดด่วน'}</span>
              </button>
            </div>
          </>
        )}

        <button
          type="button"
          onClick={() => setFabOpen((v) => !v)}
          aria-label={
            fabOpen
              ? isEn
                ? 'Close quick actions'
                : 'ปิดเมนูเพิ่มรายการ'
              : isEn
              ? 'Add goal or note'
              : 'เพิ่มเป้าหมายหรือโน้ต'
          }
          aria-expanded={fabOpen}
          className="w-14 h-14 rounded-full bg-[#2F6B4F] text-white shadow-xl hover:bg-[#25573F] transition-transform active:scale-95 flex items-center justify-center"
        >
          <Plus
            className={`w-6 h-6 transition-transform duration-200 ${fabOpen ? 'rotate-45' : ''}`}
          />
        </button>
      </div>

      {/* Offline status indicator */}
      <OfflineIndicator language={state.language} />

      {/* Contextual In-App Walkthrough Tooltips */}
      <ContextualTourOverlay
        open={!state.hasSeenTutorial || showTutorial}
        activeTab={activeTab}
        onSwitchTab={setActiveTab}
        language={state.language}
        onFinish={() => {
          markTutorialSeen();
          setShowTutorial(false);
          showActionToast(
            isEn ? 'All set! Ready to begin' : 'พร้อมเริ่มต้นใช้งานแล้ว!',
            isEn
              ? 'You can reopen this guide anytime from ? or Settings'
              : 'เปิดดูคู่มืออีกครั้งได้ทุกเมื่อจากปุ่ม ? หรือการตั้งค่า'
          );
        }}
      />

      <OnboardingModal
        isOpen={onboardingOpen}
        language={state.language}
        initialDimension={onboardingDim}
        isFirstTime={!state.hasCompletedFirstGoal}
        editingGoal={editingGoal}
        editingCatName={
          editingGoal ? state.cats.find((c) => c.goalId === editingGoal.id)?.name || '' : ''
        }
        onClose={() => {
          setOnboardingOpen(false);
          setEditingGoal(null);
        }}
        onSaveGoal={(g) => {
          addGoal(g);
          showActionToast(
            isEn ? `Created goal "${g.title}"` : `สร้างเป้าหมาย "${g.title}" แล้ว`,
            isEn ? 'Added to your Dashboard & Goals' : 'เพิ่มลงในหน้าหลักและหน้าเป้าหมายแล้ว'
          );
        }}
        onUpdateGoal={(id, patch) => {
          updateGoal(id, patch);
          showActionToast(
            isEn ? 'Goal updated' : 'อัปเดตเป้าหมายเรียบร้อยแล้ว'
          );
        }}
      />

      <QuickNoteModal
        isOpen={quickNoteOpen}
        language={state.language}
        folders={state.customFolders}
        topics={state.customTopics}
        availableTags={state.customTags || []}
        onAddTag={addCustomTag}
        onClose={() => setQuickNoteOpen(false)}
        onSave={(entry) => {
          addBuJoEntry(entry);
          showActionToast(
            isEn ? 'Quick note saved' : 'บันทึกโน้ตด่วนเรียบร้อยแล้ว',
            isEn
              ? `Added to Smart Journal (${entry.date})`
              : `เพิ่มเข้าไปใน Smart Journal วันที่ ${entry.date} แล้ว`
          );
        }}
      />

      <TimeAssistantModal
        isOpen={assistantOpen}
        language={state.language}
        initialPeriod={assistantPeriod}
        initialMorningTab={assistantMorningTab}
        todayLog={todayLog}
        todayEntries={todayEntries}
        todayTransactionsCount={todayTransactionsCount}
        goals={state.goals}
        customActivities={state.customActivities || []}
        routineReminders={state.routineReminders}
        onToggleRoutineReminder={toggleRoutineReminder}
        onClose={() => setAssistantOpen(false)}
        onToggleFocusDimension={(dim) => toggleFocusDimension(todayKey, dim)}
        onAddBuJoEntry={addBuJoEntry}
        onCompleteTask={(id) => updateBuJoStatus(id, 'done')}
        onMigrateTask={(id, tomorrowDate) => updateBuJoStatus(id, 'migrated', tomorrowDate)}
        onAddExpense={(amount, note, category) =>
          addTransaction({
            date: todayKey,
            type: 'expense',
            amount,
            note,
            category,
          })
        }
        onAddTransaction={addTransaction}
        onUpdateDailyLog={(patch) => updateDailyLog(todayKey, patch)}
        onLogGoalProgress={(goalId, amount) => logGoalProgress(goalId, amount)}
        onSaveTarotDraw={(draw) => saveTarotDraw(todayKey, draw)}
        onJumpToPlanner={() => setActiveTab('planner')}
        onNavigateAfterSave={handleAssistantNavigateAfterSave}
        onActionToast={showActionToast}
      />

      <PrivacySettingsModal
        isOpen={privacyOpen}
        state={state}
        onClose={() => setPrivacyOpen(false)}
        onToggleTheme={toggleTheme}
        onSetLanguage={setLanguage}
        onSetAccentTheme={setAccentTheme}
        onToggleDashboardWidget={toggleDashboardWidget}
        onMoveDashboardWidget={moveDashboardWidget}
        onResetDashboardConfig={resetDashboardConfig}
        onUpdatePrivacy={updatePrivacy}
        onRestoreState={restoreState}
        onResetAll={resetAllData}
        onLockNow={() => setIsUnlocked(false)}
        onOpenTutorial={() => setShowTutorial(true)}
      />

      <ShareAchievementModal
        payload={sharePayload}
        language={state.language}
        accentTheme={state.accentTheme}
        onClose={() => setSharePayload(null)}
      />

      <TarotModal
        isOpen={tarotModalOpen}
        language={state.language}
        tarotDraw={todayLog.tarotDraw}
        dateKey={todayKey}
        onSaveTarotDraw={(draw) => {
          saveTarotDraw(todayKey, draw);
          showActionToast(
            isEn ? "Saved today's tarot card" : 'บันทึกไพ่ประจำวันนี้แล้ว',
            isEn ? 'Visible on your Dashboard card' : 'แสดงผลบนการ์ดไพ่ประจำวันในหน้าหลักแล้ว'
          );
        }}
        onClose={() => setTarotModalOpen(false)}
      />

      <MoodCheckinModal
        isOpen={moodModalOpen}
        language={state.language}
        todayLog={todayLog}
        customActivities={state.customActivities || []}
        onAddCustomActivity={addCustomActivity}
        onDeleteCustomActivity={deleteCustomActivity}
        onUpdateDailyLog={(patch) => updateDailyLog(todayKey, patch)}
        onActionToast={showActionToast}
        onClose={() => setMoodModalOpen(false)}
      />

      <GoalDetailModal
        goal={state.goals.find((g) => g.id === selectedGoalDetailId) || null}
        cat={state.cats.find((c) => c.goalId === selectedGoalDetailId)}
        todayLogged={
          selectedGoalDetailId ? todayLog.goalProgress[selectedGoalDetailId] || 0 : 0
        }
        language={state.language}
        onLogGoalProgress={(goalId, amount) => logGoalProgress(goalId, amount)}
        onScaleGoalTarget={scaleGoalTarget}
        onEditGoal={openEditGoal}
        onShareGoal={(goal, cat) => {
          setSelectedGoalDetailId(null);
          setSharePayload({ mode: 'goal', goal, cat });
        }}
        onNavigateGoals={() => setActiveTab('goals')}
        onActionToast={showActionToast}
        onClose={() => setSelectedGoalDetailId(null)}
      />

      {/* New Cat Unlock Celebration Modal */}
      {recentlyUnlockedCat && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cat-unlock-title"
        >
          <div className="w-full max-w-sm bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/15 rounded-3xl p-6 text-center space-y-4 shadow-2xl">
            <div className="text-xs font-semibold text-[#2F6B4F] dark:text-[#7AC49D]">
              {isEn ? 'New Companion Cat Unlocked!' : 'ปลดล็อคน้องแมวตัวใหม่แล้ว!'}
            </div>
            <div className="rounded-2xl overflow-hidden bujo-dots bg-[#FAF6EC] dark:bg-[#111A15] py-5 flex items-center justify-center border border-black/6 dark:border-white/8">
              <CatSvg
                coat={recentlyUnlockedCat.coat}
                stage={1}
                animState="happy"
                size={136}
              />
            </div>
            <div className="space-y-1">
              <h3 id="cat-unlock-title" className="text-xl font-semibold">
                {isEn
                  ? `Welcome ${recentlyUnlockedCat.name}!`
                  : `ยินดีต้อนรับ ${recentlyUnlockedCat.name}!`}
              </h3>
              <p className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
                {isEn
                  ? `${CAT_COATS[recentlyUnlockedCat.coat].breedEn} · ${DIMENSION_MAP[recentlyUnlockedCat.dimension].labelEn}`
                  : `${CAT_COATS[recentlyUnlockedCat.coat].breedTh} · มิติ${DIMENSION_MAP[recentlyUnlockedCat.dimension].labelTh}`}
              </p>
              <p className="text-xs text-[#C26D27] font-medium pt-1">
                {isEn
                  ? 'Welcome bonus: +30 food & +35 pts'
                  : 'รับอาหารต้อนรับ +30 หน่วย และ +35 แต้ม'}
              </p>
            </div>
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  const unlocked = recentlyUnlockedCat;
                  dismissUnlockedCat();
                  setSharePayload({ mode: 'cat', cat: unlocked });
                }}
                aria-label={t.shareCatBtn}
                title={t.shareCatBtn}
                className="min-h-[44px] min-w-[44px] rounded-xl border border-black/12 dark:border-white/15 flex items-center justify-center hover:border-[#2F6B4F]"
              >
                <Share2 className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D]" />
              </button>
              <button
                type="button"
                onClick={() => {
                  dismissUnlockedCat();
                  setActiveTab('garden');
                }}
                className="flex-1 min-h-[44px] rounded-xl bg-[#2F6B4F] text-white text-xs font-medium hover:bg-[#25573F]"
              >
                {isEn ? 'Visit Cat House' : 'ไปดูในบ้านแมว'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
