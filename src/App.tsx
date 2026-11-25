import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BellOff,
  BellRing,
  BookHeart,
  BookOpen,
  Cat,
  Check,
  CheckCircle2,
  CheckSquare,
  Clock,
  Heart,
  LayoutGrid,
  Mic,
  PenLine,
  Plus,
  Search,
  Settings,
  Share2,
  SlidersHorizontal,
  Sparkles,
  Target,
  Wallet,
  X,
} from 'lucide-react';
import {
  CAT_COATS,
  CAT_ROOM_SHOP_MAP,
  DIMENSION_FOLDER_MAP,
  DIMENSION_MAP,
  SECRET_CAT_MAP,
  SISTER_AVATAR_URL,
  formatGoalActionLabel,
  formatLocalDateKey,
  getCatCareStatus,
  getGentleReminderMessage,
  getGoalMiniAmount,
  getJournalDateKey,
  getJournalDayDate,
  normalizeTimePeriodSchedule,
} from './data/dimensions';
import { getT } from './data/i18n';
import { useJournalStore } from './hooks/useJournalStore';
import { computeMilestones } from './utils/milestones';
import { shouldRemindGoal } from './utils/goalPeriod';
import {
  connectGoogleFitAccount,
  fetchGoogleFitDailySummary,
  getAnyActiveWorkspaceToken,
  initGoogleWorkspaceAuth,
} from './services/googleWorkspace';
import {
  pullJournalFromCloud,
  pushJournalToCloud,
  signInCloudGoogle,
  signOutCloud,
  subscribeCloudAuth,
  type CloudUserProfile,
} from './services/firebaseCloudSync';
import { useOnlineStatus } from './hooks/usePWAInstall';
import { playGentleAlertChime } from './services/weatherAndHealth';
import { DashboardView, type PlannerLaunchTarget } from './components/DashboardView';
import { GoalsView } from './components/GoalsView';
import { PlannerView } from './components/PlannerView';
import { CatSanctuaryView } from './components/CatSanctuaryView';
import { OnboardingModal } from './components/OnboardingModal';
import { FirstTimeOnboardingModal } from './components/FirstTimeOnboardingModal';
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
import { VoiceNoteModal } from './components/VoiceNoteModal';
import { SMART_VOICE_CATEGORY_META } from './utils/smartVoiceParser';
import { TarotModal } from './components/TarotModal';
import { GoalDetailModal } from './components/GoalDetailModal';
import { GoalCompletionModal } from './components/GoalCompletionModal';
import { MoodCheckinModal } from './components/MoodCheckinModal';
import { QuickTransactionModal } from './components/QuickTransactionModal';
import { ContextualTourOverlay } from './components/ContextualTourOverlay';
import { GlobalSearchModal } from './components/GlobalSearchModal';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import type { BuJoEntry, BuJoEntryType, Goal, LifeDimension } from './types/journal';

type MainTab = 'dashboard' | 'goals' | 'planner' | 'garden';

const NOTIFIED_STORAGE_KEY = 'bloomnote_fired_notifications_v1';
const MUTED_NOTIFS_STORAGE_KEY = 'cattery_muted_notifs_v1';
const MUTE_ALL_TODAY_TOKEN = '__ALL_TODAY__';
const LANGUAGE_CHOSEN_KEY = 'cattery_language_chosen_v1';

function loadFiredNotifications(): Record<string, string> {
  try {
    const raw = localStorage.getItem(NOTIFIED_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function loadMutedNotifsForDate(dateKey: string): string[] {
  try {
    const raw = localStorage.getItem(MUTED_NOTIFS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Record<string, string[]>;
    return Array.isArray(parsed?.[dateKey]) ? parsed[dateKey] : [];
  } catch {
    return [];
  }
}

function formatShortHeaderDate(date: Date, isEn: boolean): string {
  if (isEn) {
    return date.toLocaleDateString('en-US', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    });
  }
  const days = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];
  const months = [
    'ม.ค.',
    'ก.พ.',
    'มี.ค.',
    'เม.ย.',
    'พ.ค.',
    'มิ.ย.',
    'ก.ค.',
    'ส.ค.',
    'ก.ย.',
    'ต.ค.',
    'พ.ย.',
    'ธ.ค.',
  ];
  return `${days[date.getDay()]} ${date.getDate()} ${months[date.getMonth()]}`;
}

export default function App() {
  const {
    state,
    recentlyUnlockedCat,
    dismissUnlockedCat,
    recentlyUnlockedSecretCat,
    dismissUnlockedSecretCat,
    recentlyReturnedCat,
    dismissReturnedCat,
    dismissRunawayAlert,
    toggleTheme,
    setLanguage,
    setFontSize,
    setAccentTheme,
    toggleDashboardWidget,
    moveDashboardWidget,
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
    updateGoal,
    deleteGoal,
    logGoalProgress,
    scaleGoalTarget,
    addCustomActivity,
    deleteCustomActivity,
    buyCatRoomItem,
    togglePlaceCatRoomItem,
    feedCat,
    petCat,
    awardCatTaskXp,
    renameCat,
    moveCatPosition,
    resetCatPositions,
    challengeGoalUpgrade,
    dismissChubbyChallenge,
    dismissGoalCompletionAlert,
    renewGoalAndLevelUp,
    concludeGoalAndArchiveCat,
    addBuJoEntry,
    updateBuJoEntry,
    rescheduleBuJoEntry,
    addCustomFolder,
    deleteCustomFolder,
    updateFolderDatabase,
    toggleRoutineReminder,
    updateBuJoStatus,
    deleteBuJoEntry,
    updateDailyLog,
    saveTarotDraw,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    updateBudgetSettings,
    upsertEmailAccount,
    removeEmailAccount,
    mergeCalendarEvents,
    addLocalCalendarEvent,
    setDriveSyncMeta,
    updatePrivacy,
    restoreState,
    resetAllData,
    toggleFocusDimension,
    markTutorialSeen,
    addShoppingItem,
    updateShoppingItem,
    toggleShoppingItem,
    deleteShoppingItem,
    clearCheckedShoppingItems,
    addCustomTag,
    addTodoItem,
    updateTodoItem,
    toggleTodoItem,
    deleteTodoItem,
    clearCompletedTodos,
    updatePeriodSettings,
    updateTimePeriodSchedule,
    addPeriodCycle,
    updatePeriodCycle,
    deletePeriodCycle,
    dismissPeriodAlertToday,
    setGoogleFitEnabled,
    applyGoogleFitSync,
    dismissGoalReminderToday,
    restoreGoalReminderToday,
    dismissWelcomeOnboarding,
    completeFirstTimeOnboarding,
    toggleRestDay,
    setCloudSyncMeta,
    lastAutoLinkEvent,
    dismissAutoLinkEvent,
  } = useJournalStore();

  const [activeTab, setActiveTab] = useState<MainTab>('dashboard');
  const [customizeMode, setCustomizeMode] = useState(false);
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
  const [quickNoteContext, setQuickNoteContext] = useState<{
    type: BuJoEntryType;
    folder?: string;
    tag?: string;
    reminderEnabled?: boolean;
    contextBadge?: string;
  }>({ type: 'note' });
  const [voiceNoteOpen, setVoiceNoteOpen] = useState(false);
  const [fabOpen, setFabOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [assistantPeriod, setAssistantPeriod] = useState<TimePeriod>(() =>
    detectCurrentTimePeriod(new Date(), state.timePeriodSchedule)
  );
  const [assistantMorningTab, setAssistantMorningTab] = useState<
    'focus' | 'dream' | 'tarot' | 'colors' | undefined
  >(undefined);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [sharePayload, setSharePayload] = useState<SharePayload | null>(null);
  const [tarotModalOpen, setTarotModalOpen] = useState(false);
  const [moodModalOpen, setMoodModalOpen] = useState(false);
  const [quickTxOpen, setQuickTxOpen] = useState(false);
  const [quickTxContext, setQuickTxContext] = useState<{
    type?: 'expense' | 'income' | 'saving';
    goalId?: string;
    note?: string;
  }>({});
  const [selectedGoalDetailId, setSelectedGoalDetailId] = useState<string | null>(null);
  const [focusedGoalId, setFocusedGoalId] = useState<string | null>(null);
  const [focusedCatId, setFocusedCatId] = useState<string | null>(null);
  const [completionGoalId, setCompletionGoalId] = useState<string | null>(null);
  const [plannerLaunchTarget, setPlannerLaunchTarget] = useState<PlannerLaunchTarget | null>(null);
  const [showTutorial, setShowTutorial] = useState(false);
  const [firstTimeOnboardingOpen, setFirstTimeOnboardingOpen] = useState(false);
  const [googleFitSyncBusy, setGoogleFitSyncBusy] = useState(false);
  const googleFitSyncBusyRef = useRef(false);
  const isOnline = useOnlineStatus();
  const [cloudUser, setCloudUser] = useState<CloudUserProfile | null>(null);
  const [cloudSyncBusy, setCloudSyncBusy] = useState(false);
  const [cloudPendingOfflineSync, setCloudPendingOfflineSync] = useState(false);
  const cloudSyncBusyRef = useRef(false);
  const skipNextAutoPushRef = useRef(false);
  const lastSyncedSignatureRef = useRef<string | null>(null);
  const latestStateRef = useRef(state);
  latestStateRef.current = state;
  const [globalSearchOpen, setGlobalSearchOpen] = useState(false);
  const [showLanguagePicker, setShowLanguagePicker] = useState<boolean>(() => {
    try {
      return !localStorage.getItem(LANGUAGE_CHOSEN_KEY);
    } catch {
      return false;
    }
  });

  const handleChooseInitialLanguage = (lang: 'th' | 'en') => {
    setLanguage(lang);
    try {
      localStorage.setItem(LANGUAGE_CHOSEN_KEY, lang);
    } catch {
      // ignore storage errors
    }
    setShowLanguagePicker(false);
  };

  const handleResetAllData = useCallback(() => {
    resetAllData();
    try {
      localStorage.removeItem(LANGUAGE_CHOSEN_KEY);
    } catch {
      // ignore storage errors
    }
    setPrivacyOpen(false);
    setCustomizeMode(false);
    setActiveTab('dashboard');
    setShowTutorial(false);
    setFirstTimeOnboardingOpen(false);
    setShowLanguagePicker(true);
  }, [resetAllData]);

  const handleSetActiveTab = useCallback((tab: MainTab) => {
    setActiveTab(tab);
    setCustomizeMode(false);
  }, []);

  const handleFocusCat = useCallback((catId: string) => {
    setCustomizeMode(false);
    setFocusedCatId(catId);
    setActiveTab('garden');
  }, []);

  const navigateToSpecificGoal = useCallback((goalId?: string) => {
    setCustomizeMode(false);
    setActiveTab('goals');
    if (goalId) {
      setFocusedGoalId(goalId);
    }
  }, []);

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

  // Live scheduled note notifications & gentle older-sister goal reminders + persistent daily mute
  const [activeNotification, setActiveNotification] = useState<BuJoEntry | null>(null);
  const [activeGoalReminder, setActiveGoalReminder] = useState<{
    goal: Goal;
    message: string;
  } | null>(null);
  const morningStartHour = normalizeTimePeriodSchedule(state.timePeriodSchedule).morningStart;
  const [firedMap, setFiredMap] = useState<Record<string, string>>(loadFiredNotifications);
  const [mutedTodayIds, setMutedTodayIds] = useState<string[]>(() =>
    loadMutedNotifsForDate(getJournalDateKey(new Date(), morningStartHour))
  );

  const muteNotificationForToday = useCallback(
    (token: string, toastTitle?: string) => {
      const currentDayKey = getJournalDateKey(new Date(), morningStartHour);
      setMutedTodayIds((prev) => {
        const next = prev.includes(token) ? prev : [...prev, token];
        try {
          localStorage.setItem(
            MUTED_NOTIFS_STORAGE_KEY,
            JSON.stringify({ [currentDayKey]: next })
          );
        } catch {
          // ignore quota error
        }
        return next;
      });
      if (token === MUTE_ALL_TODAY_TOKEN) {
        setActiveNotification(null);
        setActiveGoalReminder(null);
      }
      if (toastTitle) {
        showActionToast(
          toastTitle,
          state.language === 'en'
            ? 'Will not show again for the rest of today.'
            : 'ปิดการแจ้งเตือนนี้สำหรับวันนี้แล้ว จะไม่แสดงซ้ำอีกวันนี้ค่ะ'
        );
      }
    },
    [showActionToast, state.language]
  );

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

  // Auto-dismiss top-of-screen Smart Auto-Link toast after 4.2s
  useEffect(() => {
    if (!lastAutoLinkEvent) return;
    const timer = window.setTimeout(() => {
      dismissAutoLinkEvent();
    }, 4200);
    return () => window.clearTimeout(timer);
  }, [lastAutoLinkEvent, dismissAutoLinkEvent]);

  // Loop-safe fingerprint of user data (excludes volatile cloud sync metadata)
  const syncContentSignature = useMemo(() => {
    const {
      lastCloudSyncAt: _lastCloudSyncAt,
      cloudAccountEmail: _cloudAccountEmail,
      cloudSyncEnabled: _cloudSyncEnabled,
      ...syncableState
    } = state;
    try {
      return JSON.stringify(syncableState);
    } catch {
      return String(Date.now());
    }
  }, [state]);

  // Subscribe to Firebase Auth state for cross-device Cloud Sync
  useEffect(() => {
    const unsub = subscribeCloudAuth((user) => {
      setCloudUser(user);
      if (user && user.email && latestStateRef.current.cloudAccountEmail !== user.email) {
        setCloudSyncMeta({ cloudAccountEmail: user.email });
      }
    });
    return () => unsub();
  }, [setCloudSyncMeta]);

  const handleSyncCloudNow = useCallback(
    async (silent = false, explicitUser?: CloudUserProfile) => {
      const targetUser = explicitUser || cloudUser;
      if (!targetUser || cloudSyncBusyRef.current) return;

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setCloudPendingOfflineSync(true);
        if (!silent) {
          showActionToast(
            state.language === 'en' ? 'Currently offline' : 'ขณะนี้กำลังออฟไลน์',
            state.language === 'en'
              ? 'Changes are saved on this device and will sync automatically when online.'
              : 'บันทึกบนเครื่องนี้ไว้แล้ว และจะซิงก์ขึ้น Cloud ให้อัตโนมัติทันทีที่เชื่อมต่อเน็ต'
          );
        }
        return;
      }

      cloudSyncBusyRef.current = true;
      setCloudSyncBusy(true);
      try {
        const res = await pushJournalToCloud(targetUser, latestStateRef.current);
        lastSyncedSignatureRef.current = syncContentSignature;
        setCloudSyncMeta({
          lastCloudSyncAt: res.syncedAtIso,
          cloudAccountEmail: targetUser.email,
        });
        setCloudPendingOfflineSync(false);
        if (!silent) {
          showActionToast(
            state.language === 'en' ? 'Cloud backup synced' : 'ซิงก์ข้อมูลขึ้น Cloud สำเร็จแล้ว',
            state.language === 'en'
              ? `${res.stats.goalsCount} goals · ${res.stats.entriesCount} notes backed up`
              : `สำรอง ${res.stats.goalsCount} เป้าหมาย · ${res.stats.entriesCount} บันทึก เรียบร้อยแล้ว`
          );
        }
      } catch (err) {
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          setCloudPendingOfflineSync(true);
        }
        if (!silent) {
          const msg = err instanceof Error ? err.message : '';
          showActionToast(
            state.language === 'en' ? 'Cloud sync failed' : 'ซิงก์ข้อมูลขึ้น Cloud ไม่สำเร็จ',
            msg.includes('offline')
              ? state.language === 'en'
                ? 'Device is offline. Will retry automatically once online.'
                : 'อินเทอร์เน็ตขาดการเชื่อมต่อ ระบบจะซิงก์ให้ใหม่เมื่อออนไลน์'
              : state.language === 'en'
              ? 'Please check your connection and try again.'
              : 'กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองซิงก์ใหม่อีกครั้ง'
          );
        }
      } finally {
        cloudSyncBusyRef.current = false;
        setCloudSyncBusy(false);
      }
    },
    [cloudUser, setCloudSyncMeta, showActionToast, state.language, syncContentSignature]
  );

  const handlePullCloudNow = useCallback(
    async (explicitUser?: CloudUserProfile, silent = false) => {
      const targetUser = explicitUser || cloudUser;
      if (!targetUser || cloudSyncBusyRef.current) return;

      cloudSyncBusyRef.current = true;
      setCloudSyncBusy(true);
      try {
        const record = await pullJournalFromCloud(targetUser);
        if (!record) {
          if (!silent) {
            showActionToast(
              state.language === 'en' ? 'No Cloud backup yet' : 'ยังไม่พบข้อมูลสำรองบน Cloud',
              state.language === 'en'
                ? 'Tap "Sync Now" to upload data from this device first.'
                : 'กด "ซิงก์ข้อมูลเดี๋ยวนี้" เพื่ออัปโหลดข้อมูลจากเครื่องนี้ขึ้น Cloud ก่อนนะ'
            );
          }
          return;
        }
        skipNextAutoPushRef.current = true;
        restoreState({
          ...record.snapshot,
          cloudSyncEnabled: true,
          lastCloudSyncAt: record.updatedAtIso,
          cloudAccountEmail: targetUser.email,
        });
        setCloudPendingOfflineSync(false);
        if (!silent) {
          showActionToast(
            state.language === 'en' ? 'Restored from Cloud' : 'ดึงข้อมูลจาก Cloud สำเร็จแล้ว',
            state.language === 'en'
              ? `${record.stats.goalsCount} goals · ${record.stats.entriesCount} notes loaded`
              : `นำเข้า ${record.stats.goalsCount} เป้าหมาย · ${record.stats.entriesCount} บันทึก เรียบร้อยแล้ว`
          );
        }
      } catch {
        if (!silent) {
          showActionToast(
            state.language === 'en' ? 'Could not fetch Cloud backup' : 'ดึงข้อมูลจาก Cloud ไม่สำเร็จ',
            state.language === 'en'
              ? 'Please check your internet connection and try again.'
              : 'กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่อีกครั้ง'
          );
        }
      } finally {
        cloudSyncBusyRef.current = false;
        setCloudSyncBusy(false);
      }
    },
    [cloudUser, restoreState, showActionToast, state.language]
  );

  const handleSignInCloud = useCallback(async () => {
    if (cloudSyncBusyRef.current) return;
    cloudSyncBusyRef.current = true;
    setCloudSyncBusy(true);
    try {
      const profile = await signInCloudGoogle();
      setCloudUser(profile);
      setCloudSyncMeta({
        cloudSyncEnabled: true,
        cloudAccountEmail: profile.email,
      });

      const existing = await pullJournalFromCloud(profile);
      const localIsFresh =
        latestStateRef.current.goals.length === 0 &&
        latestStateRef.current.bujoEntries.length === 0;
      const cloudHasData = Boolean(
        existing && (existing.stats.goalsCount > 0 || existing.stats.entriesCount > 0)
      );

      if (existing && cloudHasData && localIsFresh) {
        skipNextAutoPushRef.current = true;
        restoreState({
          ...existing.snapshot,
          cloudSyncEnabled: true,
          lastCloudSyncAt: existing.updatedAtIso,
          cloudAccountEmail: profile.email,
        });
        setCloudPendingOfflineSync(false);
        showActionToast(
          state.language === 'en' ? 'Signed in & restored from Cloud' : 'เข้าสู่ระบบและดึงข้อมูลจาก Cloud แล้ว',
          profile.email
        );
      } else {
        const res = await pushJournalToCloud(profile, {
          ...latestStateRef.current,
          cloudSyncEnabled: true,
          cloudAccountEmail: profile.email,
        });
        lastSyncedSignatureRef.current = syncContentSignature;
        setCloudSyncMeta({
          cloudSyncEnabled: true,
          lastCloudSyncAt: res.syncedAtIso,
          cloudAccountEmail: profile.email,
        });
        setCloudPendingOfflineSync(false);
        showActionToast(
          state.language === 'en' ? 'Cloud Sync enabled' : 'เชื่อมต่อบัญชีและซิงก์ Cloud สำเร็จแล้ว',
          profile.email
        );
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (!msg.includes('popup-closed-by-user')) {
        showActionToast(
          state.language === 'en' ? 'Google Sign-In failed' : 'เข้าสู่ระบบด้วย Google ไม่สำเร็จ',
          state.language === 'en'
            ? 'Please allow popups and try again.'
            : 'กรุณาอนุญาตหน้าต่างป๊อปอัปแล้วลองใหม่อีกครั้ง'
        );
      }
    } finally {
      cloudSyncBusyRef.current = false;
      setCloudSyncBusy(false);
    }
  }, [restoreState, setCloudSyncMeta, showActionToast, state.language, syncContentSignature]);

  const handleSignOutCloud = useCallback(async () => {
    try {
      await signOutCloud();
    } finally {
      setCloudUser(null);
      setCloudPendingOfflineSync(false);
      lastSyncedSignatureRef.current = null;
      setCloudSyncMeta({
        cloudSyncEnabled: false,
        cloudAccountEmail: undefined,
      });
      showActionToast(
        state.language === 'en' ? 'Signed out of Cloud Sync' : 'ออกจากระบบ Cloud Sync แล้ว',
        state.language === 'en'
          ? 'Your journal remains safely stored on this device.'
          : 'กลับมาใช้โหมดออฟไลน์ ข้อมูลทั้งหมดยังคงอยู่ในเครื่องนี้อย่างปลอดภัย'
      );
    }
  }, [setCloudSyncMeta, showActionToast, state.language]);

  // Debounced auto-push to Firestore when signed in & Auto-Sync is enabled
  useEffect(() => {
    if (!cloudUser || !state.cloudSyncEnabled) return;

    if (skipNextAutoPushRef.current) {
      lastSyncedSignatureRef.current = syncContentSignature;
      skipNextAutoPushRef.current = false;
      return;
    }

    if (lastSyncedSignatureRef.current === null) {
      lastSyncedSignatureRef.current = syncContentSignature;
      return;
    }

    if (lastSyncedSignatureRef.current === syncContentSignature) {
      return;
    }

    if (!isOnline) {
      setCloudPendingOfflineSync(true);
      return;
    }

    const timer = window.setTimeout(() => {
      void handleSyncCloudNow(true);
    }, 4500);

    return () => window.clearTimeout(timer);
  }, [cloudUser, state.cloudSyncEnabled, syncContentSignature, isOnline, handleSyncCloudNow]);

  // Automatically sync pending offline edits as soon as connection returns
  useEffect(() => {
    if (isOnline && cloudUser && state.cloudSyncEnabled && cloudPendingOfflineSync) {
      void handleSyncCloudNow(true);
    }
  }, [isOnline, cloudUser, state.cloudSyncEnabled, cloudPendingOfflineSync, handleSyncCloudNow]);

  const handleSyncGoogleFit = useCallback(
    async (forceConnect = false, silent = false) => {
      if (googleFitSyncBusyRef.current) return;
      googleFitSyncBusyRef.current = true;
      setGoogleFitSyncBusy(true);

      try {
        let token = forceConnect ? null : getAnyActiveWorkspaceToken();
        if (!token) {
          if (silent) {
            return;
          }
          const connected = await connectGoogleFitAccount();
          token = connected.accessToken;
        }

        const currentDayKey = getJournalDateKey(new Date(), morningStartHour);
        let summary;
        try {
          summary = await fetchGoogleFitDailySummary(token, currentDayKey);
        } catch (err) {
          const errMsg = err instanceof Error ? err.message : '';
          if (errMsg === 'GOOGLE_FIT_AUTH_REQUIRED' && !silent && !forceConnect) {
            const reconnected = await connectGoogleFitAccount();
            summary = await fetchGoogleFitDailySummary(reconnected.accessToken, currentDayKey);
          } else {
            throw err;
          }
        }

        const res = applyGoogleFitSync(currentDayKey, summary);
        if (!state.googleFitEnabled && !silent) {
          setGoogleFitEnabled(true);
        }

        if (!silent) {
          const metricParts: string[] = [];
          if (typeof summary.steps === 'number') {
            metricParts.push(
              state.language === 'en'
                ? `${summary.steps.toLocaleString('en-US')} steps`
                : `${summary.steps.toLocaleString('th-TH')} ก้าว`
            );
          }
          if (typeof summary.calories === 'number') {
            metricParts.push(`${summary.calories.toLocaleString()} kcal`);
          }
          if (typeof summary.sleepHours === 'number') {
            metricParts.push(
              state.language === 'en'
                ? `${summary.sleepHours}h sleep`
                : `นอน ${summary.sleepHours} ชม.`
            );
          }
          const goalNote =
            res.updatedGoalTitles.length > 0
              ? state.language === 'en'
                ? ` · Updated: ${res.updatedGoalTitles.join(', ')}`
                : ` · อัปเดตเป้า: ${res.updatedGoalTitles.join(', ')}`
              : '';
          showActionToast(
            state.language === 'en' ? 'Google Fit synced' : 'ซิงก์ข้อมูล Google Fit สำเร็จแล้ว',
            metricParts.length > 0
              ? `${metricParts.join(' · ')}${goalNote}`
              : state.language === 'en'
              ? 'No new health metrics recorded for today yet.'
              : 'ยังไม่มีข้อมูลสุขภาพใหม่ของวันนี้ใน Google Fit'
          );
        }
      } catch (err) {
        if (!silent) {
          const message = err instanceof Error ? err.message : '';
          showActionToast(
            state.language === 'en' ? 'Google Fit sync failed' : 'ซิงก์ Google Fit ไม่สำเร็จ',
            message === 'GOOGLE_FIT_AUTH_REQUIRED'
              ? state.language === 'en'
                ? 'Please reconnect your Google account with Fit permission.'
                : 'กรุณาเชื่อมต่อบัญชี Google และอนุญาตสิทธิ์ Google Fit อีกครั้ง'
              : message ||
                (state.language === 'en'
                  ? 'Please try connecting again in Settings.'
                  : 'กรุณาลองเชื่อมต่อใหม่อีกครั้งในหน้าตั้งค่า')
          );
        }
      } finally {
        googleFitSyncBusyRef.current = false;
        setGoogleFitSyncBusy(false);
      }
    },
    [
      applyGoogleFitSync,
      morningStartHour,
      setGoogleFitEnabled,
      showActionToast,
      state.googleFitEnabled,
      state.language,
    ]
  );

  // Periodic background Google Fit sync every 30 minutes when enabled & token is active in memory
  useEffect(() => {
    if (!state.googleFitEnabled) return;
    if (getAnyActiveWorkspaceToken()) {
      void handleSyncGoogleFit(false, true);
    }
    const interval = window.setInterval(() => {
      if (getAnyActiveWorkspaceToken()) {
        void handleSyncGoogleFit(false, true);
      }
    }, 30 * 60 * 1000);
    return () => window.clearInterval(interval);
  }, [state.googleFitEnabled, handleSyncGoogleFit]);

  // Poll every 15s for due note notifications & gentle daily goal reminders
  useEffect(() => {
    const checkDueReminders = () => {
      const now = new Date();
      const currentDayKey = getJournalDateKey(now, morningStartHour);
      const todayMutes = loadMutedNotifsForDate(currentDayKey);
      if (todayMutes.includes(MUTE_ALL_TODAY_TOKEN)) return;

      const sevenDaysAgoMs = now.getTime() - 7 * 86400000;

      const dueEntry = state.bujoEntries.find((entry) => {
        if (!entry.reminderEnabled) return false;
        if (entry.status === 'done' || entry.status === 'canceled') return false;
        if (todayMutes.includes(`note_${entry.id}`)) return false;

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

      // Gentle older-sister daily goal reminder check (suppressed on Rest Day)
      const isRestDayNow = Boolean(state.dailyLogs[currentDayKey]?.restDay);
      if (isRestDayNow) return;

      const currentPeriod = detectCurrentTimePeriod(now, state.timePeriodSchedule);
      const isWeekendNow = now.getDay() === 0 || now.getDay() === 6;
      const dueGoal = state.goals.find((goal) => {
        if (goal.trackingEnded || goal.reminderDisabled || !goal.reminderTime) return false;
        if (todayMutes.includes(`goal_${goal.id}`)) return false;
        if (
          !shouldRemindGoal({
            goal,
            dailyLogs: state.dailyLogs,
            todayKey: currentDayKey,
            activePeriod: currentPeriod,
            currentHour: now.getHours(),
            schedule: state.timePeriodSchedule,
            isWeekend: isWeekendNow,
            ignorePeriodMatch: true,
          })
        ) {
          return false;
        }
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
          formatGoalActionLabel(dueGoal, state.language),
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
  }, [
    state.bujoEntries,
    state.goals,
    state.dailyLogs,
    state.language,
    state.timePeriodSchedule,
    morningStartHour,
    firedMap,
    mutedTodayIds,
  ]);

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

  const todayKey = getJournalDateKey(new Date(), morningStartHour);
  const shortHeaderDate = formatShortHeaderDate(
    getJournalDayDate(new Date(), morningStartHour),
    isEn
  );
  const allAlertsMutedToday = mutedTodayIds.includes(MUTE_ALL_TODAY_TOKEN);
  const todayLog = state.dailyLogs[todayKey] || {
    date: todayKey,
    goalProgress: {},
    moodTags: [],
    focusDimensions: [],
  };
  const isRestDayToday = Boolean(todayLog.restDay);
  const todayEntries = state.bujoEntries.filter((e) => e.date === todayKey);
  const todayTransactionsCount = state.transactions.filter((tx) => tx.date === todayKey).length;

  const handleToggleRestDay = (enabled?: boolean) => {
    const nextEnabled = typeof enabled === 'boolean' ? enabled : !isRestDayToday;
    toggleRestDay(todayKey, nextEnabled);
    if (nextEnabled) {
      setActiveGoalReminder(null);
      showActionToast(
        isEn ? '🌿 Rest Day Mode Activated' : '🌿 เปิดโหมดวันนี้ขอพักใจแล้ว',
        isEn
          ? 'Cat hunger & your streaks are safely frozen for today. Rest easy!'
          : 'แช่แข็งความหิวน้องแมวและรักษาสถิติให้ตลอดวันนี้แล้ว พักผ่อนได้เต็มที่เลยนะ'
      );
    } else {
      showActionToast(
        isEn ? 'Back to Normal Mode' : 'กลับมาโหมดปกติแล้ว',
        isEn
          ? 'Your goals and tasks are ready whenever you are.'
          : 'แสดงรายการเป้าหมายและงานประจำวันกลับมาครบแล้วค่ะ'
      );
    }
  };

  const catCareAlerts =
    allAlertsMutedToday || isRestDayToday
      ? []
      : state.cats
          .filter(
            (cat) =>
              cat.unlocked &&
              !cat.inHallOfFame &&
              !cat.archivedRetired &&
              cat.runawayWarningDismissedAt !== todayKey &&
              !mutedTodayIds.includes(`cat_${cat.id}`)
          )
          .map((cat) => ({
            cat,
            goal: state.goals.find((g) => g.id === cat.goalId),
            care: getCatCareStatus(cat, todayKey),
          }));
  const runawayAlertItems = catCareAlerts.filter((item) => item.care.isRunaway);
  const warningAlertItems = catCareAlerts.filter(
    (item) => !item.care.isRunaway && item.care.isWarningBeforeRunaway
  );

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
    setAssistantPeriod(period || detectCurrentTimePeriod(new Date(), state.timePeriodSchedule));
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
      setPlannerLaunchTarget({
        horizon: 'day',
        date: getJournalDateKey(new Date(), morningStartHour),
      });
      setActiveTab('planner');
    }
  };

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip bg-[#FAF8F4] dark:bg-[#101714] text-[#1A2620] dark:text-[#EDF2EE] flex flex-col">
      {/* Top Navigation Bar (Today's Command Center contract) */}
      <header className="sticky top-0 z-30 min-h-[56px] md:min-h-[64px] py-1.5 w-full bg-white/92 dark:bg-[#101714]/92 backdrop-blur-md border-b border-black/8 dark:border-white/10">
        <div className="max-w-6xl mx-auto min-h-[44px] md:min-h-[52px] px-3 sm:px-5 lg:px-6 flex items-center justify-between gap-2 md:gap-3 lg:gap-6">
          {/* Left: App Brand Name + Short Current Date (e.g. ส. 21 พ.ย.) */}
          <button
            type="button"
            onClick={() => handleSetActiveTab('dashboard')}
            className="flex flex-col xl:flex-row xl:items-baseline xl:gap-2 min-w-0 shrink text-left"
          >
            <span className="font-display text-[15px] sm:text-base lg:text-lg font-bold tracking-tight leading-tight truncate text-[#1A2620] dark:text-white">
              Cattery Journal
            </span>
            <span className="text-[11px] font-medium text-[#5E6B63] dark:text-[#98A69D] font-mono-num leading-tight truncate">
              {shortHeaderDate}
            </span>
          </button>

          {/* Center (Desktop/Tablet): Clean 4-tab navigation */}
          <nav
            aria-label="เมนูหลัก"
            className="hidden md:flex items-center gap-3 lg:gap-5 xl:gap-6 text-xs lg:text-sm font-medium text-[#5E6B63] dark:text-[#98A69D] min-w-0"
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
                  onClick={() => handleSetActiveTab(item.id as MainTab)}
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
          </nav>

          {/* Right: Customize Dashboard + Quick Search + Settings */}
          <div className="shrink-0 flex items-center gap-1.5 sm:gap-2">
            <PWAInstallButton compact language={state.language} />
            <button
              type="button"
              onClick={() => setGlobalSearchOpen(true)}
              aria-label={isEn ? 'Search notes, goals, and cards' : 'ค้นหาโน้ต เป้าหมาย หรือการ์ด'}
              title={isEn ? 'Search' : 'ค้นหา'}
              className="min-h-[38px] min-w-[38px] lg:min-h-[42px] lg:min-w-[42px] rounded-xl border border-black/10 dark:border-white/15 bg-white dark:bg-[#17211C] text-[#5E6B63] dark:text-[#98A69D] hover:border-[#2F6B4F] hover:text-[#2F6B4F] transition-colors flex items-center justify-center shrink-0"
            >
              <Search className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setCustomizeMode((v) => !v)}
              aria-label={isEn ? 'Customize current screen' : 'แก้ไขหน้าจอปัจจุบัน'}
              title={isEn ? 'Customize Screen' : 'แก้ไขหน้าจอ'}
              className={`min-h-[38px] px-2.5 lg:px-3 lg:min-h-[42px] rounded-xl border text-xs font-medium transition-colors flex items-center justify-center gap-1.5 shrink-0 ${
                customizeMode
                  ? 'bg-[#2F6B4F] text-white border-[#2F6B4F]'
                  : 'border-black/10 dark:border-white/15 bg-white dark:bg-[#17211C] text-[#1A2620] dark:text-white hover:border-[#2F6B4F]'
              }`}
            >
              <SlidersHorizontal className="w-4 h-4 shrink-0" />
              <span className="hidden lg:inline whitespace-nowrap">
                {customizeMode
                  ? isEn
                    ? 'Done'
                    : 'เสร็จสิ้น'
                  : isEn
                  ? 'Customize'
                  : 'แก้ไขหน้าจอ'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setPrivacyOpen(true)}
              aria-label={isEn ? 'Open Settings' : 'ตั้งค่าแอป'}
              title={t.navSettings}
              className="min-h-[38px] min-w-[38px] lg:min-h-[42px] lg:min-w-[42px] rounded-xl border border-black/10 dark:border-white/15 bg-white dark:bg-[#17211C] text-[#1A2620] dark:text-white hover:border-[#2F6B4F] hover:text-[#2F6B4F] transition-colors flex items-center justify-center shrink-0"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-3 sm:px-6 pt-4 sm:pt-5 pb-24 md:pb-12 overflow-x-clip">
        {/* Global Cat Runaway & Pre-Runaway Hungry Warning Alerts (shown outside Cat Sanctuary where full banners already exist) */}
        {activeTab !== 'garden' &&
          (runawayAlertItems.length > 0 || warningAlertItems.length > 0) && (
            <div className="mb-4 space-y-2.5">
              {runawayAlertItems.map(({ cat, goal }) => (
                <div
                  key={`runaway-global-${cat.id}`}
                  role="alert"
                  className="rounded-2xl bg-rose-500/10 border border-rose-500/30 p-4 flex flex-col gap-3"
                >
                  <div className="flex items-start justify-between gap-2.5 w-full">
                    <div className="flex items-start gap-2.5 min-w-0 flex-1">
                      <span className="text-lg shrink-0 mt-0.5" aria-hidden="true">
                        🐾
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs sm:text-sm font-semibold text-rose-700 dark:text-rose-300 leading-snug break-words">
                          {isEn
                            ? `${cat.name} wandered off because its goal had no progress for too long!`
                            : `แจ้งเตือน: น้อง "${cat.name}" ผอมและหนีเที่ยวไปแล้ว!`}
                        </div>
                        <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] mt-1 leading-relaxed break-words">
                          {goal
                            ? isEn
                              ? `Log any progress on "${goal.title}" to bring ${cat.name} right back home.`
                              : `เป้าหมาย "${goal.title}" ว่างเว้นมานาน — เพียงเพิ่ม Progress ในเป้าหมายนี้ น้องจะรีบกลับมาทันที`
                            : isEn
                            ? 'Log progress on its linked goal to bring your cat home.'
                            : 'เพียงเพิ่มความคืบหน้าในเป้าหมายที่ผูกไว้ น้องจะรีบวิ่งกลับมาทันที'}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        dismissRunawayAlert(cat.id);
                        muteNotificationForToday(`cat_${cat.id}`);
                      }}
                      aria-label={isEn ? 'Dismiss alert for today' : 'ซ่อนการแจ้งเตือนสำหรับวันนี้'}
                      className="min-h-[38px] min-w-[38px] rounded-xl text-[#5E6B63] hover:bg-black/8 dark:hover:bg-white/10 flex items-center justify-center shrink-0 -mt-1 -mr-1 cursor-pointer relative z-10"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  {goal && (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedGoalDetailId(goal.id)}
                        className="min-h-[38px] px-4 rounded-xl bg-rose-600 text-white text-xs font-medium hover:bg-rose-700 transition-colors"
                      >
                        {isEn ? 'Log Progress' : 'เพิ่ม Progress เรียกกลับ'}
                      </button>
                    </div>
                  )}
                </div>
              ))}

              {warningAlertItems.map(({ cat, goal, care }) => (
                <div
                  key={`warn-global-${cat.id}`}
                  role="status"
                  className="rounded-2xl bg-amber-500/10 border border-amber-500/30 p-4 flex flex-col gap-3"
                >
                  <div className="flex items-start justify-between gap-2.5 w-full">
                    <div className="flex items-start gap-2.5 min-w-0 flex-1">
                      <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-300 shrink-0 mt-0.5" />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs sm:text-sm font-semibold text-amber-800 dark:text-amber-200 leading-snug break-words">
                          {isEn
                            ? `${cat.name} is getting thin & hungry (${care.daysUntilRunaway}d left before wandering off)`
                            : `เตือนก่อนน้องหนี: "${cat.name}" เริ่มผอมและหิวแล้ว (อีก ${care.daysUntilRunaway} วันอาจหนีเที่ยว)`}
                        </div>
                        <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] mt-1 leading-relaxed break-words">
                          {goal
                            ? isEn
                              ? `Update "${goal.title}" or feed ${cat.name} in the Cat House.`
                              : `แวะอัปเดตเป้าหมาย "${goal.title}" หรือเข้าไปป้อนอาหารน้องในบ้านแมวนะ`
                            : isEn
                            ? 'Visit the Cat House to feed your cat.'
                            : 'แวะเข้าไปป้อนอาหารน้องในบ้านแมวนะ'}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        dismissRunawayAlert(cat.id);
                        muteNotificationForToday(`cat_${cat.id}`);
                      }}
                      aria-label={isEn ? 'Dismiss alert for today' : 'ซ่อนการแจ้งเตือนสำหรับวันนี้'}
                      className="min-h-[38px] min-w-[38px] rounded-xl text-[#5E6B63] hover:bg-black/8 dark:hover:bg-white/10 flex items-center justify-center shrink-0 -mt-1 -mr-1 cursor-pointer relative z-10"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {goal ? (
                      <button
                        type="button"
                        onClick={() => setSelectedGoalDetailId(goal.id)}
                        className="min-h-[38px] px-4 rounded-xl bg-amber-600 text-white text-xs font-medium hover:bg-amber-700 transition-colors"
                      >
                        {isEn ? 'Update Goal' : 'อัปเดตเป้า'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setActiveTab('garden')}
                        className="min-h-[38px] px-4 rounded-xl bg-amber-600 text-white text-xs font-medium hover:bg-amber-700 transition-colors"
                      >
                        {isEn ? 'Feed Cat' : 'ไปบ้านแมว'}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        {activeTab === 'dashboard' && (
          <DashboardView
            state={state}
            customizeMode={customizeMode}
            onExitCustomizeMode={() => setCustomizeMode(false)}
            availableMilestoneCoins={availableMilestoneCoins}
            onOpenTimeAssistant={openTimeAssistant}
            onAddBuJoEntry={addBuJoEntry}
            onCompleteTask={(id) => updateBuJoStatus(id, 'done')}
            onRescheduleTask={(id, targetDate, reminderTime) =>
              rescheduleBuJoEntry(id, targetDate, reminderTime)
            }
            onAwardTaskXp={(xp = 10) => awardCatTaskXp(xp)}
            onLogGoalProgress={(goalId, amount) => logGoalProgress(goalId, amount)}
            onSnoozeGoalToday={(goalId) => dismissGoalReminderToday(goalId, todayKey)}
            onUnsnoozeGoalToday={(goalId) => restoreGoalReminderToday(goalId, todayKey)}
            onUpdateDailyLog={(dateKey, patch) => updateDailyLog(dateKey, patch)}
            onAddTransaction={addTransaction}
            onPetCat={petCat}
            onFeedCatQuick={(catId) => {
              const targetCat = state.cats.find((c) => c.id === catId);
              if (targetCat && targetCat.foodUnits >= 20 && targetCat.fullness < 95) {
                feedCat(catId, 'snack');
                return true;
              }
              return false;
            }}
            onToggleWidget={toggleDashboardWidget}
            onMoveWidget={moveDashboardWidget}
            onOpenOnboarding={openOnboarding}
            onNavigateTab={handleSetActiveTab}
            onFocusCat={handleFocusCat}
            onOpenPlannerTarget={(target) => {
              setPlannerLaunchTarget(target);
              handleSetActiveTab('planner');
            }}
            onToggleRestDay={handleToggleRestDay}
            onActionToast={showActionToast}
          />
        )}

        {activeTab === 'goals' && (
          <GoalsView
            state={state}
            goals={state.goals}
            cats={state.cats}
            dailyLogs={state.dailyLogs}
            language={state.language}
            goalsConfig={state.goalsConfig}
            customizeMode={customizeMode}
            onExitCustomizeMode={() => setCustomizeMode(false)}
            onToggleSection={toggleGoalsSection}
            onMoveSection={moveGoalsSection}
            onResetLayout={resetGoalsConfig}
            focusedGoalId={focusedGoalId}
            onClearFocusedGoal={() => setFocusedGoalId(null)}
            onNavigateTab={handleSetActiveTab}
            onFocusCat={handleFocusCat}
            onOpenOnboarding={openOnboarding}
            onEditGoal={openEditGoal}
            onDeleteGoal={deleteGoal}
            onLogGoalProgress={(goalId, amount) => logGoalProgress(goalId, amount)}
            onScaleGoalTarget={scaleGoalTarget}
            onShareGoal={(goal, cat) => setSharePayload({ mode: 'goal', goal, cat })}
            onOpenGoalCompletion={(goalId) => setCompletionGoalId(goalId)}
            onDismissGoalCompletionAlert={dismissGoalCompletionAlert}
            onQuickNoteForGoal={(goal, mode) => {
              const dimFolder = DIMENSION_FOLDER_MAP[goal.dimension];
              const dimMeta = DIMENSION_MAP[goal.dimension];
              setQuickNoteContext({
                type: mode === 'event' ? 'event' : 'note',
                folder: dimFolder,
                tag: goal.dimension,
                reminderEnabled: mode === 'event',
                contextBadge: `${isEn ? dimMeta.labelEn : dimMeta.labelTh} · ${goal.title}`,
              });
              setQuickNoteOpen(true);
            }}
            onQuickFinanceForGoal={(goal) => {
              const isSavingGoal = /ออม|เก็บเงิน|สะสม|save|saving|ลงทุน|invest/i.test(goal.title);
              setQuickTxContext({
                type: isSavingGoal ? 'saving' : 'expense',
                goalId: goal.id,
                note: goal.title,
              });
              setQuickTxOpen(true);
            }}
            onActionToast={showActionToast}
          />
        )}

        {activeTab === 'planner' && (
          <PlannerView
            state={state}
            customizeMode={customizeMode}
            onExitCustomizeMode={() => setCustomizeMode(false)}
            onToggleSection={togglePlannerSection}
            onMoveSection={movePlannerSection}
            onResetLayout={resetPlannerConfig}
            launchTarget={plannerLaunchTarget}
            onConsumeLaunchTarget={() => setPlannerLaunchTarget(null)}
            onAddBuJoEntry={addBuJoEntry}
            onUpdateBuJoEntry={updateBuJoEntry}
            onRescheduleBuJoEntry={rescheduleBuJoEntry}
            onAddCustomFolder={addCustomFolder}
            onDeleteCustomFolder={deleteCustomFolder}
            onUpdateFolderDatabase={updateFolderDatabase}
            onUpdateBuJoStatus={updateBuJoStatus}
            onDeleteBuJoEntry={deleteBuJoEntry}
            onLogGoalProgress={logGoalProgress}
            onUpdateDailyLog={updateDailyLog}
            onAddTransaction={addTransaction}
            onUpdateTransaction={updateTransaction}
            onDeleteTransaction={deleteTransaction}
            onUpdateBudgetSettings={updateBudgetSettings}
            onCreateBudgetGoal={() => openOnboarding('finance')}
            onMergeCalendarEvents={mergeCalendarEvents}
            onAddLocalCalendarEvent={addLocalCalendarEvent}
            onAddCustomActivity={addCustomActivity}
            onDeleteCustomActivity={deleteCustomActivity}
            onAddShoppingItem={addShoppingItem}
            onUpdateShoppingItem={updateShoppingItem}
            onToggleShoppingItem={toggleShoppingItem}
            onDeleteShoppingItem={deleteShoppingItem}
            onClearCheckedShoppingItems={clearCheckedShoppingItems}
            onAddCustomTag={addCustomTag}
            onAddTodoItem={addTodoItem}
            onUpdateTodoItem={updateTodoItem}
            onToggleTodoItem={toggleTodoItem}
            onDeleteTodoItem={deleteTodoItem}
            onClearCompletedTodos={clearCompletedTodos}
            onUpdatePeriodSettings={updatePeriodSettings}
            onAddPeriodCycle={addPeriodCycle}
            onUpdatePeriodCycle={updatePeriodCycle}
            onDeletePeriodCycle={deletePeriodCycle}
            onActionToast={showActionToast}
          />
        )}

        {activeTab === 'garden' && (
          <CatSanctuaryView
            cats={state.cats}
            goals={state.goals}
            foodUnits={state.foodUnits}
            sharedTreats={state.sharedTreats ?? 0}
            points={state.points}
            availableMilestoneCoins={availableMilestoneCoins}
            ownedRoomItems={state.ownedCatRoomItems || []}
            placedRoomItems={state.placedCatRoomItems || []}
            language={state.language}
            catteryConfig={state.catteryConfig}
            customizeMode={customizeMode}
            onExitCustomizeMode={() => setCustomizeMode(false)}
            onToggleSection={toggleCatterySection}
            onMoveSection={moveCatterySection}
            onResetLayout={resetCatteryConfig}
            onFeedCat={feedCat}
            onPetCat={petCat}
            onRenameCat={renameCat}
            onChallengeGoalUpgrade={(goalId) => challengeGoalUpgrade(goalId)}
            onDismissChubbyChallenge={dismissChubbyChallenge}
            onBuyRoomItem={buyCatRoomItem}
            onTogglePlaceRoomItem={togglePlaceCatRoomItem}
            onEditGoal={openEditGoal}
            onNavigateGoals={navigateToSpecificGoal}
            onOpenOnboarding={openOnboarding}
            onShareCat={(cat) => setSharePayload({ mode: 'cat', cat })}
            onMoveCatPosition={moveCatPosition}
            onResetCatPositions={resetCatPositions}
            onOpenGoalCompletion={(goalId) => setCompletionGoalId(goalId)}
            onDismissRunawayAlert={(catId) => {
              dismissRunawayAlert(catId);
              muteNotificationForToday(`cat_${catId}`);
            }}
            timePeriodSchedule={state.timePeriodSchedule}
            focusedCatId={focusedCatId}
            onClearFocusedCat={() => setFocusedCatId(null)}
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

      {/* Smart Auto-Link Top-of-Screen Toast Notification */}
      {lastAutoLinkEvent && (
        <div
          key={lastAutoLinkEvent.id}
          role="status"
          aria-live="polite"
          className="fixed top-16 md:top-20 left-1/2 -translate-x-1/2 z-[60] w-[calc(100%-1.5rem)] max-w-md bg-[#2F6B4F] text-white rounded-2xl px-4 py-3 shadow-2xl border border-white/20 flex items-center gap-2.5"
        >
          <span className="w-7 h-7 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4 text-amber-200" />
          </span>
          <div className="min-w-0 flex-1 text-xs sm:text-[13px] font-medium leading-snug">
            {isEn
              ? `✨ Auto-updated goal '${lastAutoLinkEvent.goalTitle}' (+${lastAutoLinkEvent.xpAwarded} XP)`
              : `✨ อัปเดตเป้าหมาย '${lastAutoLinkEvent.goalTitle}' ให้อัตโนมัติแล้ว (+${lastAutoLinkEvent.xpAwarded} XP)`}
          </div>
          <button
            type="button"
            onClick={dismissAutoLinkEvent}
            aria-label={isEn ? 'Dismiss auto-link notice' : 'ปิดแจ้งเตือนการอัปเดตอัตโนมัติ'}
            className="p-1 rounded-lg hover:bg-white/15 transition-colors shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Gentle Older-Sister Daily Goal Reminder Banner */}
      {activeGoalReminder && !activeNotification && !isRestDayToday && (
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
              onClick={() => {
                dismissGoalReminderToday(activeGoalReminder.goal.id, todayKey);
                muteNotificationForToday(`goal_${activeGoalReminder.goal.id}`);
                setActiveGoalReminder(null);
              }}
              aria-label="ปิดข้อความเตือนวันนี้"
              className="p-1.5 rounded-lg text-[#5E6B63] hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const targetGoal = activeGoalReminder.goal;
                const miniAmt = getGoalMiniAmount(targetGoal);
                logGoalProgress(targetGoal.id, miniAmt);
                setActiveGoalReminder(null);
                showActionToast(
                  isEn
                    ? `Logged mini step: ${targetGoal.title}`
                    : `บันทึกก้าวเล็กๆ "${targetGoal.title}" สำเร็จแล้ว!`,
                  `+${miniAmt} ${targetGoal.unit}`
                );
              }}
              className="flex-1 min-h-[38px] px-3 rounded-xl bg-[#2F6B4F] text-white text-xs font-medium"
            >
              {isEn ? 'Do Mini Step' : 'ทำก้าวเล็กๆ วันนี้เลย'}
            </button>
            <button
              type="button"
              onClick={() => {
                const targetGoal = activeGoalReminder.goal;
                const dimFolder = DIMENSION_FOLDER_MAP[targetGoal.dimension];
                const dimMeta = DIMENSION_MAP[targetGoal.dimension];
                setQuickNoteContext({
                  type: 'note',
                  folder: dimFolder,
                  tag: targetGoal.dimension,
                  reminderEnabled: false,
                  contextBadge: `${isEn ? dimMeta.labelEn : dimMeta.labelTh} · ${targetGoal.title}`,
                });
                setActiveGoalReminder(null);
                setQuickNoteOpen(true);
              }}
              className="min-h-[38px] px-3 rounded-xl border border-[#2F6B4F]/30 bg-[#2F6B4F]/8 text-[#2F6B4F] dark:text-[#7AC49D] text-xs font-medium inline-flex items-center gap-1.5"
            >
              <PenLine className="w-3.5 h-3.5" />
              <span>{isEn ? 'Note' : 'จดโน้ต'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedGoalDetailId(activeGoalReminder.goal.id);
                setActiveGoalReminder(null);
              }}
              className="min-h-[38px] px-3 rounded-xl border border-black/12 dark:border-white/15 text-xs font-medium"
            >
              {isEn ? 'View Goal' : 'ดูเป้าหมาย'}
            </button>
          </div>

          <button
            type="button"
            onClick={() =>
              muteNotificationForToday(
                MUTE_ALL_TODAY_TOKEN,
                isEn ? 'Muted alerts for today' : 'ปิดการแจ้งเตือนทั้งหมดสำหรับวันนี้แล้ว'
              )
            }
            className="w-full min-h-[32px] rounded-xl text-[11px] font-medium text-[#5E6B63] dark:text-[#98A69D] hover:bg-black/5 dark:hover:bg-white/5 inline-flex items-center justify-center gap-1.5"
          >
            <BellOff className="w-3.5 h-3.5" />
            <span>
              {isEn ? 'Mute all alerts for the rest of today' : 'ไม่ต้องแจ้งเตือนอีกสำหรับวันนี้'}
            </span>
          </button>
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
              onClick={() => {
                muteNotificationForToday(`note_${activeNotification.id}`);
                setActiveNotification(null);
              }}
              aria-label="ปิดการแจ้งเตือนวันนี้"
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
              <span>{isEn ? 'Done' : 'ทำเสร็จแล้ว'}</span>
            </button>
            <button
              type="button"
              onClick={() => handleSnoozeNotification(activeNotification)}
              className="min-h-[38px] px-3 rounded-xl border border-black/12 dark:border-white/15 text-xs font-medium flex items-center justify-center gap-1"
            >
              <Clock className="w-3.5 h-3.5" />
              <span>{isEn ? 'Snooze 15m' : 'เลื่อน 15 น.'}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() =>
              muteNotificationForToday(
                MUTE_ALL_TODAY_TOKEN,
                isEn ? 'Muted alerts for today' : 'ปิดการแจ้งเตือนทั้งหมดสำหรับวันนี้แล้ว'
              )
            }
            className="w-full min-h-[32px] rounded-xl text-[11px] font-medium text-[#5E6B63] dark:text-[#98A69D] hover:bg-black/5 dark:hover:bg-white/5 inline-flex items-center justify-center gap-1.5"
          >
            <BellOff className="w-3.5 h-3.5" />
            <span>
              {isEn ? 'Do not show alerts again today' : 'ไม่ต้องแจ้งเตือนอีกสำหรับวันนี้'}
            </span>
          </button>
        </div>
      )}

      {/* Mobile Fixed Bottom Thumb-Zone Navigation Bar (4 primary tabs) */}
      <nav
        aria-label="แถบนำทางมือถือ"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#101714]/95 backdrop-blur-md border-t border-black/8 dark:border-white/10 pb-safe"
      >
        <div className="grid grid-cols-4 h-[58px] items-center">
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
                onClick={() => handleSetActiveTab(item.id as MainTab)}
                className={`min-h-[44px] min-w-0 px-0.5 flex flex-col items-center justify-center gap-0.5 transition-colors ${
                  active
                    ? 'text-[#2F6B4F] dark:text-[#7AC49D]'
                    : 'text-[#5E6B63] dark:text-[#98A69D]'
                }`}
              >
                <Icon className="w-5 h-5 shrink-0" strokeWidth={active ? 2.2 : 1.75} />
                <span className="text-[10px] font-medium max-w-full truncate">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Backdrop Dimming when Speed-Dial is open */}
      {fabOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-[2px] transition-opacity duration-200"
          onClick={() => setFabOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Global Floating + Speed-Dial Button (Bottom-Right) */}
      <div className="fixed bottom-20 right-4 md:bottom-6 md:right-6 z-[45] flex flex-col items-end gap-2.5">
        {fabOpen && (
          <div className="w-[216px] sm:w-[228px] flex flex-col items-stretch gap-2 mb-1">
            <button
              type="button"
              onClick={() => {
                setFabOpen(false);
                openOnboarding();
              }}
              className="w-full min-h-[46px] px-3.5 rounded-2xl bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/15 shadow-xl text-xs sm:text-sm font-medium text-[#1A2620] dark:text-[#E8ECE9] flex items-center gap-3 hover:border-[#2F6B4F] active:scale-[0.98] transition-all whitespace-nowrap"
            >
              <span className="w-7 h-7 rounded-xl bg-[#2E8279]/14 text-[#2E8279] dark:text-[#75C7BE] flex items-center justify-center shrink-0">
                <Target className="w-4 h-4" />
              </span>
              <span className="truncate">{isEn ? 'Create New Goal' : 'สร้างเป้าหมายใหม่'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setFabOpen(false);
                setQuickNoteContext({ type: 'task' });
                setQuickNoteOpen(true);
              }}
              className="w-full min-h-[46px] px-3.5 rounded-2xl bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/15 shadow-xl text-xs sm:text-sm font-medium text-[#1A2620] dark:text-[#E8ECE9] flex items-center gap-3 hover:border-[#2F6B4F] active:scale-[0.98] transition-all whitespace-nowrap"
            >
              <span className="w-7 h-7 rounded-xl bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D] flex items-center justify-center shrink-0">
                <CheckSquare className="w-4 h-4" />
              </span>
              <span className="truncate">{isEn ? 'Add New Task' : 'เพิ่มงานใหม่'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setFabOpen(false);
                setQuickTxContext({});
                setQuickTxOpen(true);
              }}
              className="w-full min-h-[46px] px-3.5 rounded-2xl bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/15 shadow-xl text-xs sm:text-sm font-medium text-[#1A2620] dark:text-[#E8ECE9] flex items-center gap-3 hover:border-[#2F6B4F] active:scale-[0.98] transition-all whitespace-nowrap"
            >
              <span className="w-7 h-7 rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-300 flex items-center justify-center shrink-0">
                <Wallet className="w-4 h-4" />
              </span>
              <span className="truncate">{isEn ? 'Log Income / Expense' : 'จดรายรับ-รายจ่าย'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setFabOpen(false);
                setQuickNoteContext({ type: 'note' });
                setQuickNoteOpen(true);
              }}
              className="w-full min-h-[46px] px-3.5 rounded-2xl bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/15 shadow-xl text-xs sm:text-sm font-medium text-[#1A2620] dark:text-[#E8ECE9] flex items-center gap-3 hover:border-[#2F6B4F] active:scale-[0.98] transition-all whitespace-nowrap"
            >
              <span className="w-7 h-7 rounded-xl bg-rose-500/12 text-[#C4557A] dark:text-[#F08CAE] flex items-center justify-center shrink-0">
                <BookHeart className="w-4 h-4" />
              </span>
              <span className="truncate">{isEn ? 'Write Diary' : 'เขียนไดอารี่'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setFabOpen(false);
                setVoiceNoteOpen(true);
              }}
              className="w-full min-h-[46px] px-3.5 rounded-2xl bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/15 shadow-xl text-xs sm:text-sm font-medium text-[#1A2620] dark:text-[#E8ECE9] flex items-center gap-3 hover:border-[#2F6B4F] active:scale-[0.98] transition-all whitespace-nowrap"
            >
              <span className="w-7 h-7 rounded-xl bg-amber-500/12 text-[#C26D27] dark:text-[#F0B45A] flex items-center justify-center shrink-0">
                <Mic className="w-4 h-4" />
              </span>
              <span className="truncate">{isEn ? 'Voice Note' : 'บันทึกด้วยเสียง'}</span>
            </button>
          </div>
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
              ? 'Quick Add'
              : 'เพิ่มรายการด่วน'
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
      <OfflineIndicator
        language={state.language}
        hasPendingCloudSync={cloudPendingOfflineSync && Boolean(cloudUser)}
      />

      {/* First-Time 3-Step Interactive Onboarding by Older Sister */}
      <FirstTimeOnboardingModal
        isOpen={
          !showLanguagePicker &&
          (firstTimeOnboardingOpen ||
            (!state.hasCompletedWelcomeOnboarding && state.goals.length === 0))
        }
        language={state.language}
        onComplete={(payload) => {
          completeFirstTimeOnboarding(payload);
          setFirstTimeOnboardingOpen(false);
          setActiveTab('dashboard');
          showActionToast(
            isEn
              ? `Welcome! ${payload.catName} joined your home`
              : `ยินดีต้อนรับ! ${payload.catName} มาอยู่เป็นเพื่อนแล้วนะ`,
            isEn
              ? `Goal "${payload.goal.title}" is ready on your Dashboard`
              : `เป้าหมาย "${payload.goal.title}" พร้อมใช้งานบนหน้าหลักแล้วค่ะ`
          );
        }}
        onSkip={() => {
          dismissWelcomeOnboarding();
          setFirstTimeOnboardingOpen(false);
        }}
      />

      {/* Contextual In-App Walkthrough Tooltips (opens only AFTER language & first-time onboarding) */}
      <ContextualTourOverlay
        open={
          !showLanguagePicker &&
          !firstTimeOnboardingOpen &&
          (state.hasCompletedWelcomeOnboarding || state.goals.length > 0) &&
          (!state.hasSeenTutorial || showTutorial)
        }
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
        budgetSettings={state.budgetSettings}
        onSyncBudgetFromGoal={updateBudgetSettings}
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
        initialType={quickNoteContext.type}
        initialFolder={quickNoteContext.folder}
        initialTag={quickNoteContext.tag}
        initialReminderEnabled={quickNoteContext.reminderEnabled}
        contextBadge={quickNoteContext.contextBadge}
        language={state.language}
        folders={state.customFolders}
        topics={state.customTopics}
        availableTags={state.customTags || []}
        onAddTag={addCustomTag}
        onClose={() => setQuickNoteOpen(false)}
        onSave={(entry) => {
          const saved = addBuJoEntry(entry);
          showActionToast(
            isEn ? 'Quick note saved' : 'บันทึกเรียบร้อยแล้ว',
            saved.expenseAmount
              ? isEn
                ? `Auto-logged ฿${saved.expenseAmount.toLocaleString('en-US')} (${saved.expenseCategory})`
                : `เพิ่มรายจ่ายวันนี้ ฿${saved.expenseAmount.toLocaleString('th-TH')} (${saved.expenseCategory}) + แท็กอัตโนมัติแล้ว`
              : saved.tags && saved.tags.length > 0
              ? saved.tags.map((tg) => `#${tg}`).join(' ')
              : isEn
              ? `Added to Smart Journal (${entry.date})`
              : `เพิ่มเข้าไปในสมุดบันทึกวันที่ ${entry.date} แล้ว`
          );
        }}
      />

      <VoiceNoteModal
        isOpen={voiceNoteOpen}
        language={state.language}
        onClose={() => setVoiceNoteOpen(false)}
        onSave={(entry) => {
          addBuJoEntry(entry);
          showActionToast(
            isEn ? 'Voice note saved' : 'บันทึกด้วยเสียงเรียบร้อยแล้ว',
            entry.content.slice(0, 60)
          );
        }}
        onSaveBatch={({ entries, transactions, summaryCategories }) => {
          entries.forEach((entry) => addBuJoEntry(entry));
          transactions.forEach((tx) => addTransaction(tx));
          const totalCount = entries.length + transactions.length;
          const catCounts = summaryCategories.reduce<Record<string, number>>((acc, cat) => {
            acc[cat] = (acc[cat] || 0) + 1;
            return acc;
          }, {});
          const breakdown = Object.entries(catCounts)
            .map(([cat, count]) => {
              const meta = SMART_VOICE_CATEGORY_META[cat as keyof typeof SMART_VOICE_CATEGORY_META];
              const label = meta ? (isEn ? meta.labelEn : meta.labelTh) : cat;
              return `${label} ${count}`;
            })
            .join(' · ');
          showActionToast(
            isEn
              ? `Auto-saved ${totalCount} ${totalCount === 1 ? 'item' : 'items'}`
              : `บันทึกแยกหมวดอัตโนมัติ ${totalCount} รายการ`,
            breakdown
          );
        }}
      />

      <QuickTransactionModal
        isOpen={quickTxOpen}
        language={state.language}
        goals={state.goals}
        initialType={quickTxContext.type}
        initialGoalId={quickTxContext.goalId}
        initialNote={quickTxContext.note}
        onClose={() => setQuickTxOpen(false)}
        onSave={(tx) => {
          addTransaction(tx);
          const typeLabel =
            tx.type === 'expense'
              ? isEn
                ? 'Expense'
                : 'รายจ่าย'
              : tx.type === 'income'
              ? isEn
                ? 'Income'
                : 'รายรับ'
              : isEn
              ? 'Savings'
              : 'เงินออม';
          showActionToast(
            isEn ? `${typeLabel} saved` : `บันทึก${typeLabel}เรียบร้อยแล้ว`,
            state.privacy.hideFinancialAmounts
              ? tx.note
              : `${tx.note} · ฿${tx.amount.toLocaleString(isEn ? 'en-US' : 'th-TH')}`
          );
        }}
        onOpenFullLedger={() => {
          setQuickTxOpen(false);
          setPlannerLaunchTarget({ horizon: 'finance' });
          handleSetActiveTab('planner');
        }}
      />

      <TimeAssistantModal
        isOpen={assistantOpen}
        language={state.language}
        initialPeriod={assistantPeriod}
        initialMorningTab={assistantMorningTab}
        todayLog={todayLog}
        dailyLogs={state.dailyLogs}
        todayEntries={todayEntries}
        allEntries={state.bujoEntries}
        calendarEvents={state.calendarEvents}
        todayTransactionsCount={todayTransactionsCount}
        goals={state.goals}
        budgetSettings={state.budgetSettings}
        customActivities={state.customActivities || []}
        routineReminders={state.routineReminders}
        periodSettings={state.periodSettings}
        periodLogs={state.periodLogs || []}
        timePeriodSchedule={state.timePeriodSchedule}
        onToggleRoutineReminder={toggleRoutineReminder}
        onClose={() => setAssistantOpen(false)}
        onToggleFocusDimension={(dim) => toggleFocusDimension(todayKey, dim)}
        onAddBuJoEntry={addBuJoEntry}
        onCompleteTask={(id) => updateBuJoStatus(id, 'done')}
        onMigrateTask={(id, tomorrowDate) => updateBuJoStatus(id, 'migrated', tomorrowDate)}
        onRescheduleTask={(id, targetDate, reminderTime) =>
          rescheduleBuJoEntry(id, targetDate, reminderTime)
        }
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
        onDismissGoalToday={(goalId) => dismissGoalReminderToday(goalId, todayKey)}
        onSelectGoalDetail={(goalId) => setSelectedGoalDetailId(goalId)}
        onQuickNoteForGoal={(goal) => {
          const dimFolder = DIMENSION_FOLDER_MAP[goal.dimension];
          const dimMeta = DIMENSION_MAP[goal.dimension];
          setQuickNoteContext({
            type: 'note',
            folder: dimFolder,
            tag: goal.dimension,
            reminderEnabled: false,
            contextBadge: `${isEn ? dimMeta.labelEn : dimMeta.labelTh} · ${goal.title}`,
          });
          setQuickNoteOpen(true);
        }}
        onOpenPeriodTracker={() => {
          setPlannerLaunchTarget({ horizon: 'mood' });
          handleSetActiveTab('planner');
        }}
        onQuickLogPeriodToday={() => {
          addPeriodCycle({
            startDate: todayKey,
            flow: 'medium',
            symptoms: [],
            note: '',
          });
          dismissPeriodAlertToday();
        }}
        onDismissPeriodAlert={dismissPeriodAlertToday}
        onSaveTarotDraw={(draw) => saveTarotDraw(todayKey, draw)}
        onToggleRestDay={handleToggleRestDay}
        onJumpToPlanner={() => handleSetActiveTab('planner')}
        onNavigateAfterSave={handleAssistantNavigateAfterSave}
        onActionToast={showActionToast}
      />

      <PrivacySettingsModal
        isOpen={privacyOpen}
        state={state}
        onClose={() => setPrivacyOpen(false)}
        onToggleTheme={toggleTheme}
        onSetLanguage={setLanguage}
        onSetFontSize={setFontSize}
        onSetAccentTheme={setAccentTheme}
        onToggleDashboardWidget={toggleDashboardWidget}
        onMoveDashboardWidget={moveDashboardWidget}
        onResetDashboardConfig={resetDashboardConfig}
        onToggleGoalsSection={toggleGoalsSection}
        onMoveGoalsSection={moveGoalsSection}
        onResetGoalsConfig={resetGoalsConfig}
        onTogglePlannerSection={togglePlannerSection}
        onMovePlannerSection={movePlannerSection}
        onResetPlannerConfig={resetPlannerConfig}
        onSetPlannerDefaultView={setPlannerDefaultView}
        onAddCustomFolder={addCustomFolder}
        onDeleteCustomFolder={deleteCustomFolder}
        onUpsertEmailAccount={upsertEmailAccount}
        onRemoveEmailAccount={removeEmailAccount}
        onMergeCalendarEvents={mergeCalendarEvents}
        onAddBuJoEntry={addBuJoEntry}
        onUpdateDailyLog={updateDailyLog}
        onLogGoalProgress={(goalId, amount) => logGoalProgress(goalId, amount)}
        onNavigateTab={handleSetActiveTab}
        onOpenNewGoal={() => openOnboarding()}
        onActionToast={showActionToast}
        onUpdatePrivacy={updatePrivacy}
        onUpdatePeriodSettings={updatePeriodSettings}
        onUpdateTimePeriodSchedule={updateTimePeriodSchedule}
        onSetDriveSyncMeta={setDriveSyncMeta}
        onSetGoogleFitEnabled={setGoogleFitEnabled}
        onSyncGoogleFitNow={(force) => handleSyncGoogleFit(force, false)}
        googleFitSyncBusy={googleFitSyncBusy}
        cloudUser={cloudUser}
        cloudSyncBusy={cloudSyncBusy}
        cloudPendingOfflineSync={cloudPendingOfflineSync}
        onSignInCloud={handleSignInCloud}
        onSignOutCloud={handleSignOutCloud}
        onToggleCloudAutoSync={(enabled) => setCloudSyncMeta({ cloudSyncEnabled: enabled })}
        onSyncCloudNow={() => handleSyncCloudNow(false)}
        onPullCloudNow={() => handlePullCloudNow()}
        onRestoreState={restoreState}
        onResetAll={handleResetAllData}
        onLockNow={() => setIsUnlocked(false)}
        onOpenTutorial={() => setShowTutorial(true)}
        onOpenFirstTimeOnboarding={() => setFirstTimeOnboardingOpen(true)}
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
        onAddTarotNote={(noteContent, cardName) => {
          addBuJoEntry({
            date: todayKey,
            type: 'note',
            content: noteContent,
            topic: 'ไพ่ทาโรต์',
            folder: 'หน้าหลัก',
            tags: ['ไพ่ทาโรต์', cardName],
            dimension: 'mental',
            reminderEnabled: false,
          });
          showActionToast(
            isEn ? 'Tarot note saved' : 'บันทึกโน้ตไพ่ทาโรต์เรียบร้อยแล้ว',
            `${noteContent} (#ไพ่ทาโรต์)`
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
        onOpenGoalCompletion={(goalId) => setCompletionGoalId(goalId)}
        onNavigateGoals={() => navigateToSpecificGoal(selectedGoalDetailId || undefined)}
        onActionToast={showActionToast}
        onClose={() => setSelectedGoalDetailId(null)}
      />

      <GoalCompletionModal
        goal={state.goals.find((g) => g.id === completionGoalId) || null}
        cat={state.cats.find((c) => c.goalId === completionGoalId)}
        language={state.language}
        onClose={() => setCompletionGoalId(null)}
        onDismissForToday={(goalId) => {
          dismissGoalCompletionAlert(goalId);
          setCompletionGoalId(null);
        }}
        onRenewGoal={(goalId, opts) => {
          const targetGoal = state.goals.find((g) => g.id === goalId);
          renewGoalAndLevelUp(goalId, opts);
          setCompletionGoalId(null);
          showActionToast(
            isEn ? 'Goal renewed & leveled up!' : 'ต่ออายุและอัปเกรดเป้าหมายแล้ว!',
            targetGoal?.title
          );
        }}
        onConcludeGoal={(goalId) => {
          const result = concludeGoalAndArchiveCat(goalId);
          setCompletionGoalId(null);
          if (result) {
            if (result.outcome === 'hall_of_fame') {
              showActionToast(
                isEn
                  ? `🏆 ${result.catName} entered the Hall of Fame!`
                  : `🏆 เก็บ ${result.catName} เข้าหอเกียรติยศ Hall of Fame แล้ว!`,
                isEn
                  ? `Goal completed at ${result.progressPct}%`
                  : `บรรลุเป้าหมาย ${result.progressPct}% — ดูได้ในแท็บ Hall of Fame บ้านแมว`
              );
            } else {
              showActionToast(
                isEn ? 'Goal tracking concluded' : 'จบการติดตามเป้าหมายแล้ว',
                isEn
                  ? `${result.catName} did not qualify for Hall of Fame (${result.progressPct}%)`
                  : `${result.catName} ไม่เข้าเกณฑ์ Hall of Fame (${result.progressPct}%)`
              );
            }
          }
        }}
        onGoFeedCat={() => {
          setCompletionGoalId(null);
          setActiveTab('garden');
        }}
      />

      <GlobalSearchModal
        isOpen={globalSearchOpen}
        state={state}
        onClose={() => setGlobalSearchOpen(false)}
        onOpenTimeAssistant={openTimeAssistant}
        onOpenTarotDirect={() => setTarotModalOpen(true)}
        onOpenMoodModal={() => setMoodModalOpen(true)}
        onSelectGoalDetail={(goal) => setSelectedGoalDetailId(goal.id)}
        onOpenSettings={() => setPrivacyOpen(true)}
        onNavigateTab={setActiveTab}
        onOpenPlannerTarget={(target) => {
          setPlannerLaunchTarget(target);
          setActiveTab('planner');
        }}
      />

      {/* Secret Cat Special Unlock Celebration Modal */}
      {recentlyUnlockedSecretCat && recentlyUnlockedSecretCat.secretId && (() => {
        const secretMeta = SECRET_CAT_MAP[recentlyUnlockedSecretCat.secretId];
        return (
          <div
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="secret-cat-unlock-title"
          >
            <div className="w-full max-w-sm bg-gradient-to-b from-[#FFFDF7] via-white to-[#F4FAF6] dark:from-[#1D241E] dark:via-[#17211C] dark:to-[#131C18] border-2 border-amber-400/60 rounded-3xl p-6 text-center space-y-4 shadow-2xl secret-aura-pulse relative overflow-hidden">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100/90 dark:bg-amber-900/45 text-amber-800 dark:text-amber-200 text-xs font-semibold">
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                <span>
                  {isEn ? 'Secret Cat Discovered!' : 'ปลดล็อคแมวตัวซีเคร็ตสำเร็จ!'}
                </span>
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              </div>

              <div className="rounded-2xl overflow-hidden bujo-dots bg-gradient-to-br from-[#FFF9E8] via-[#FAF6EC] to-[#EEF8F3] dark:from-[#231F14] dark:via-[#141D18] dark:to-[#111A15] py-5 flex items-center justify-center border border-amber-400/35 relative">
                <Sparkles className="w-5 h-5 text-amber-400 absolute top-3 left-4 sparkle-burst pointer-events-none" />
                <Sparkles className="w-4 h-4 text-emerald-400 absolute bottom-3 right-5 sparkle-burst pointer-events-none" />
                <CatSvg
                  coat={recentlyUnlockedSecretCat.coat}
                  secretId={recentlyUnlockedSecretCat.secretId}
                  stage={4}
                  animState="happy"
                  variantSeed={recentlyUnlockedSecretCat.id}
                  size={148}
                />
              </div>

              <div className="space-y-1.5">
                <h3 id="secret-cat-unlock-title" className="text-xl font-bold text-[#1A2620] dark:text-white">
                  {recentlyUnlockedSecretCat.name}
                </h3>
                {secretMeta && (
                  <>
                    <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">
                      {isEn ? secretMeta.breedEn : secretMeta.breedTh}
                    </p>
                    <div className="rounded-2xl bg-white/90 dark:bg-white/[0.06] border border-amber-400/35 p-3 text-xs text-[#1A2620] dark:text-[#EDF2EE] leading-relaxed">
                      <div className="text-[10px] font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-300 mb-0.5">
                        {isEn ? 'Permanent Passive Skill' : 'สกิลติดตัวถาวร (Passive Skill)'}
                      </div>
                      <div>{isEn ? secretMeta.buffEn : secretMeta.buffTh}</div>
                    </div>
                  </>
                )}
                <p className="text-xs text-[#2F6B4F] dark:text-[#7AC49D] font-medium pt-1">
                  {isEn
                    ? 'Bonus: +25 Shared Treats & +100 pts · Never gets hungry!'
                    : 'รับโบนัส +25 แต้มขนมส่วนกลาง & +100 แต้ม · อารมณ์ดีเสมอไม่หิวโซ!'}
                </p>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    const unlocked = recentlyUnlockedSecretCat;
                    dismissUnlockedSecretCat();
                    setSharePayload({ mode: 'cat', cat: unlocked });
                  }}
                  aria-label={t.shareCatBtn}
                  title={t.shareCatBtn}
                  className="min-h-[44px] min-w-[44px] rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#17211C] flex items-center justify-center hover:border-[#2F6B4F]"
                >
                  <Share2 className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D]" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const unlockedId = recentlyUnlockedSecretCat.id;
                    dismissUnlockedSecretCat();
                    handleFocusCat(unlockedId);
                  }}
                  className="flex-1 min-h-[44px] rounded-xl bg-[#2F6B4F] text-white text-xs font-semibold hover:bg-[#25573F] shadow-sm inline-flex items-center justify-center gap-1.5"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>{isEn ? 'Bring to Living Room' : 'พาน้องเข้าห้องนั่งเล่น'}</span>
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* New Cat Unlock Celebration Modal */}
      {recentlyUnlockedCat && !recentlyUnlockedSecretCat && (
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
                variantSeed={recentlyUnlockedCat.id}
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
                  const unlockedId = recentlyUnlockedCat.id;
                  dismissUnlockedCat();
                  handleFocusCat(unlockedId);
                }}
                className="flex-1 min-h-[44px] rounded-xl bg-[#2F6B4F] text-white text-xs font-medium hover:bg-[#25573F]"
              >
                {isEn ? 'Visit & Feed Cat' : 'ไปดูน้อง & ให้ขนมเลย'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Runaway Cat Returned Home Celebration Modal */}
      {recentlyReturnedCat && !recentlyUnlockedCat && !recentlyUnlockedSecretCat && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cat-returned-title"
        >
          <div className="w-full max-w-sm bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/15 rounded-3xl p-6 text-center space-y-4 shadow-2xl">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2F6B4F] dark:text-[#7AC49D]">
              <Heart className="w-3.5 h-3.5 fill-current" />
              <span>
                {isEn ? 'Welcome Back Home!' : 'น้องแมววิ่งกลับบ้านแล้ว!'}
              </span>
            </div>
            <div className="rounded-2xl overflow-hidden bujo-dots bg-[#FAF6EC] dark:bg-[#111A15] py-5 flex items-center justify-center border border-black/6 dark:border-white/8">
              <CatSvg
                coat={recentlyReturnedCat.coat}
                stage={1}
                animState="happy"
                variantSeed={recentlyReturnedCat.id}
                size={136}
              />
            </div>
            <div className="space-y-1">
              <h3 id="cat-returned-title" className="text-xl font-semibold">
                {isEn
                  ? `${recentlyReturnedCat.name} came home!`
                  : `${recentlyReturnedCat.name} กลับมาหาแล้ว!`}
              </h3>
              <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] leading-relaxed">
                {isEn
                  ? 'Seeing your new goal progress made your cat run straight back to the house, purring happily.'
                  : 'พอน้องเห็นว่าคุณกลับมาเดินหน้าเป้าหมายอีกครั้ง น้องก็รีบวิ่งกลับมาคลอเคลียที่บ้านทันทีเลย'}
              </p>
              <p className="text-xs text-[#C26D27] font-medium pt-1">
                {isEn
                  ? 'Welcome-home treat: +15 food & fullness restored'
                  : 'รับขนมต้อนรับกลับบ้าน +15 หน่วย และเติมพลังให้น้องแล้ว'}
              </p>
            </div>
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={dismissReturnedCat}
                className="min-h-[44px] px-4 rounded-xl border border-black/12 dark:border-white/15 text-xs font-medium hover:border-[#2F6B4F]"
              >
                {isEn ? 'Close' : 'ปิด'}
              </button>
              <button
                type="button"
                onClick={() => {
                  const returnedId = recentlyReturnedCat.id;
                  dismissReturnedCat();
                  handleFocusCat(returnedId);
                }}
                className="flex-1 min-h-[44px] rounded-xl bg-[#2F6B4F] text-white text-xs font-medium hover:bg-[#25573F]"
              >
                {isEn ? 'Greet & Feed Cat' : 'ไปลูบหัว & ให้ขนมเลย'}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* First-Launch Language Selection Overlay (always shown before floating app tutorial) */}
      {showLanguagePicker && (
        <div
          className="fixed inset-0 z-[80] bg-[#FAF8F4]/96 dark:bg-[#101714]/96 backdrop-blur-md flex items-center justify-center p-5"
          role="dialog"
          aria-modal="true"
          aria-labelledby="first-lang-title"
        >
          <div className="w-full max-w-sm bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/15 rounded-3xl p-6 sm:p-7 text-center space-y-5 shadow-2xl">
            <div className="mx-auto w-24 h-24 rounded-3xl bujo-dots bg-[#FAF6EC] dark:bg-[#111A15] border border-black/6 dark:border-white/10 flex items-center justify-center">
              <CatSvg coat="calico" stage={2} animState="happy" size={84} />
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-widest text-[#2F6B4F] dark:text-[#7AC49D]">
                Cattery Journal
              </div>
              <h2 id="first-lang-title" className="text-xl font-bold text-[#1A2620] dark:text-white leading-snug">
                เลือกภาษาที่ต้องการใช้งาน
              </h2>
              <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] leading-relaxed">
                Choose your preferred language · เปลี่ยนภาษาทีหลังได้ตลอดในเมนูตั้งค่า
              </p>
            </div>

            <div className="grid grid-cols-1 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => handleChooseInitialLanguage('th')}
                className="w-full min-h-[54px] px-4 rounded-2xl bg-[#2F6B4F] hover:bg-[#25573F] text-white font-semibold text-sm flex items-center justify-between transition-colors shadow-sm"
              >
                <span className="flex items-center gap-2.5">
                  <span className="text-lg" aria-hidden="true">🇹🇭</span>
                  <span>ภาษาไทย (Thai)</span>
                </span>
                <span className="text-xs opacity-85">เริ่มต้นเลย →</span>
              </button>

              <button
                type="button"
                onClick={() => handleChooseInitialLanguage('en')}
                className="w-full min-h-[54px] px-4 rounded-2xl bg-[#FAF8F4] dark:bg-white/6 hover:border-[#2F6B4F] border border-black/12 dark:border-white/15 text-[#1A2620] dark:text-white font-semibold text-sm flex items-center justify-between transition-colors"
              >
                <span className="flex items-center gap-2.5">
                  <span className="text-lg" aria-hidden="true">🇬🇧</span>
                  <span>English</span>
                </span>
                <span className="text-xs text-[#5E6B63] dark:text-[#98A69D]">Get started →</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
