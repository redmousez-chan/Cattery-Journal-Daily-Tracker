import { useEffect, useMemo, useState } from 'react';
import {
  BellRing,
  BookOpen,
  Cat,
  Check,
  Clock,
  FilePlus2,
  LayoutGrid,
  Plus,
  Share2,
  ShieldCheck,
  Sparkles,
  Target,
  X,
} from 'lucide-react';
import { CAT_COATS, DIMENSION_MAP, formatLocalDateKey } from './data/dimensions';
import { getT } from './data/i18n';
import { useJournalStore } from './hooks/useJournalStore';
import { initGoogleWorkspaceAuth } from './services/googleWorkspace';
import { DashboardView } from './components/DashboardView';
import { GoalsView } from './components/GoalsView';
import { PlannerView } from './components/PlannerView';
import { CatSanctuaryView } from './components/CatSanctuaryView';
import { OnboardingModal } from './components/OnboardingModal';
import {
  TimeAssistantModal,
  detectCurrentTimePeriod,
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
    restoreState,
    resetAllData,
    toggleFocusDimension,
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

  // Live scheduled note notifications
  const [activeNotification, setActiveNotification] = useState<BuJoEntry | null>(null);
  const [firedMap, setFiredMap] = useState<Record<string, string>>(loadFiredNotifications);

  const t = useMemo(() => getT(state.language), [state.language]);

  useEffect(() => {
    const unsubscribe = initGoogleWorkspaceAuth();
    return () => unsubscribe();
  }, []);

  // Poll every 15s for due note notifications (by scheduled reminderDate + reminderTime)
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
        const nextFired = { ...firedMap, [dueEntry.id]: signature };
        setFiredMap(nextFired);
        try {
          localStorage.setItem(NOTIFIED_STORAGE_KEY, JSON.stringify(nextFired));
        } catch {
          // ignore quota error
        }

        if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
          try {
            new Notification('BloomNote เตือนความจำ', {
              body: `${dueEntry.content} (${targetDate} ${targetTime})`,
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
  }, [state.bujoEntries, firedMap]);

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

  return (
    <div className="min-h-screen bg-[#FAF8F4] dark:bg-[#101714] text-[#1A2620] dark:text-[#EDF2EE] flex flex-col">
      {/* Sticky Top Bar adhering to 3-zone contract */}
      <header className="sticky top-0 z-30 h-[52px] md:h-16 bg-white/90 dark:bg-[#101714]/90 backdrop-blur-md border-b border-black/8 dark:border-white/10">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            className="font-display text-lg sm:text-xl font-semibold tracking-tight whitespace-nowrap shrink-0 text-left"
          >
            BloomNote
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

          {/* Zone 3: Single primary action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => openTimeAssistant()}
              className="min-h-[38px] md:min-h-[42px] px-3.5 md:px-4 rounded-xl bg-[#2F6B4F] text-white text-xs sm:text-sm font-medium hover:bg-[#25573F] transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{t.assistantToday}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-5 pb-24 md:pb-12">
        {activeTab === 'dashboard' && (
          <DashboardView
            state={state}
            onOpenTimeAssistant={openTimeAssistant}
            onOpenOnboarding={openOnboarding}
            onLogGoalProgress={(goalId, amount) => logGoalProgress(goalId, amount)}
            onFeedCat={feedCat}
            onChallengeGoalUpgrade={(goalId) => challengeGoalUpgrade(goalId)}
            onDismissChubbyChallenge={dismissChubbyChallenge}
            onEditGoal={openEditGoal}
            onUpdateDailyLog={(patch) => updateDailyLog(todayKey, patch)}
            onOpenSettings={() => setPrivacyOpen(true)}
            onNavigateTab={setActiveTab}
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
            onShareGoal={(goal, cat) => setSharePayload({ mode: 'goal', goal, cat })}
          />
        )}

        {activeTab === 'planner' && (
          <PlannerView
            state={state}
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
          />
        )}

        {activeTab === 'garden' && (
          <CatSanctuaryView
            cats={state.cats}
            goals={state.goals}
            foodUnits={state.foodUnits}
            points={state.points}
            language={state.language}
            onFeedCat={feedCat}
            onPetCat={petCat}
            onRenameCat={renameCat}
            onChallengeGoalUpgrade={(goalId) => challengeGoalUpgrade(goalId)}
            onDismissChubbyChallenge={dismissChubbyChallenge}
            onEditGoal={openEditGoal}
            onNavigateGoals={() => setActiveTab('goals')}
            onOpenOnboarding={openOnboarding}
            onShareCat={(cat) => setSharePayload({ mode: 'cat', cat })}
          />
        )}
      </main>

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
                <span>เพิ่มเป้าหมายใหม่</span>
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
                <span>เพิ่มโน้ต / แนบรูป</span>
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
                <span>คุยกับผู้ช่วย / จดด่วน</span>
              </button>
            </div>
          </>
        )}

        <button
          type="button"
          onClick={() => setFabOpen((v) => !v)}
          aria-label={fabOpen ? 'ปิดเมนูเพิ่มรายการ' : 'เพิ่มเป้าหมายหรือโน้ต'}
          aria-expanded={fabOpen}
          className="w-14 h-14 rounded-full bg-[#2F6B4F] text-white shadow-xl hover:bg-[#25573F] transition-transform active:scale-95 flex items-center justify-center"
        >
          <Plus
            className={`w-6 h-6 transition-transform duration-200 ${fabOpen ? 'rotate-45' : ''}`}
          />
        </button>
      </div>

      {/* Modals */}
      <OnboardingModal
        isOpen={onboardingOpen}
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
        onSaveGoal={(g) => addGoal(g)}
        onUpdateGoal={(id, patch) => updateGoal(id, patch)}
      />

      <QuickNoteModal
        isOpen={quickNoteOpen}
        folders={state.customFolders}
        topics={state.customTopics}
        onClose={() => setQuickNoteOpen(false)}
        onSave={(entry) => addBuJoEntry(entry)}
      />

      <TimeAssistantModal
        isOpen={assistantOpen}
        initialPeriod={assistantPeriod}
        initialMorningTab={assistantMorningTab}
        todayLog={todayLog}
        todayEntries={todayEntries}
        goals={state.goals}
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
        onUpdateDailyLog={(patch) => updateDailyLog(todayKey, patch)}
        onSaveTarotDraw={(draw) => saveTarotDraw(todayKey, draw)}
        onJumpToPlanner={() => setActiveTab('planner')}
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
      />

      <ShareAchievementModal
        payload={sharePayload}
        language={state.language}
        accentTheme={state.accentTheme}
        onClose={() => setSharePayload(null)}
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
              ปลดล็อคน้องแมวตัวใหม่แล้ว!
            </div>
            <div className="rounded-2xl bujo-dots bg-[#FAF6EC] dark:bg-[#111A15] py-5 flex items-center justify-center border border-black/6 dark:border-white/8">
              <CatSvg
                coat={recentlyUnlockedCat.coat}
                stage={1}
                animState="happy"
                size={136}
              />
            </div>
            <div className="space-y-1">
              <h3 id="cat-unlock-title" className="text-xl font-semibold">
                ยินดีต้อนรับ {recentlyUnlockedCat.name}!
              </h3>
              <p className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
                {CAT_COATS[recentlyUnlockedCat.coat].breedTh} · มิติ
                {DIMENSION_MAP[recentlyUnlockedCat.dimension].labelTh}
              </p>
              <p className="text-xs text-[#C26D27] font-medium pt-1">
                รับอาหารต้อนรับ +30 หน่วย และ +35 แต้ม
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
                ไปดูในบ้านแมว
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
