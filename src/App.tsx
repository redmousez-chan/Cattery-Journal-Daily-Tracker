import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BellOff,
  BellRing,
  BookOpen,
  Cat,
  Check,
  CheckCircle2,
  Clock,
  Flower2,
  FolderPlus,
  Heart,
  Home,
  LayoutGrid,
  Lock,
  Mic,
  NotebookPen,
  Plus,
  Search,
  Settings,
  Share2,
  Smile,
  Sparkles,
  Target,
  Timer,
  Trophy,
  Wallet,
  X,
} from 'lucide-react';
import {
  CAT_ROOM_SHOP_MAP,
  DIMENSION_FOLDER_MAP,
  DIMENSION_MAP,
  SECRET_CAT_MAP,
  SISTER_AVATAR_URL,
  formatGoalActionLabel,
  formatLocalDateKey,
  getCatAgeStageFromProgress,
  getCatBodyScore,
  getCatCareStatus,
  getCatCoatMeta,
  getCatStageInfo,
  getEffectiveCatGoalProgressPercent,
  getFolderLabel,
  getGentleReminderMessage,
  pickUniqueCatName,
  resolveValidLinkedGoalForCat,
  type SampleGoalTemplate,
} from './data/dimensions';
import { getLogicalTodayKey } from './utils/logicalDate';
import { recordFeatureUsage } from './utils/featureShortcuts';
import {
  applyThemePresetToDocument,
  readStoredThemePreset,
  saveStoredThemePreset,
  type AppThemePreset,
} from './utils/themePreset';
import {
  applyMinimalModeToDocument,
  readStoredMinimalMode,
  saveStoredMinimalMode,
} from './utils/minimalMode';
import { isScheduledDarkTime } from './utils/themeSchedule';
import { getT } from './data/i18n';
import {
  applyNativePlatformClasses,
  configureNativeStatusBar,
} from './services/nativeStatusBar';
import {
  buildDemoAppState,
  clearDemoModeBackup,
  clearDemoStorageCache,
  isDemoBannerHiddenStored,
  isDemoModeStored,
  readDemoProfileStored,
  readRealBackupSnapshot,
  readUntouchedRealStorageState,
  saveDemoStateToStorage,
  saveRealBackupSnapshot,
  setDemoBannerHiddenStored,
  setDemoModeStored,
  setDemoProfileStored,
  type DemoProfileId,
} from './data/demoSeedData';
import { clearDemoMilestoneState } from './utils/sisterMessageEngine';
import {
  FOOD_PORTIONS,
  HAS_SELECTED_INITIAL_FONT_KEY,
  computeFocusRewardBreakdown,
  useJournalStore,
  type FeedPortionType,
} from './hooks/useJournalStore';
import {
  FOCUS_SESSIONS_UPDATED_EVENT,
  mergeFocusSessions,
  readFocusSessions,
  type FocusSessionRecord,
} from './utils/focusStorage';
import { computeMilestones } from './utils/milestones';
import {
  getFamilyGoalPeriodStatus,
  getGoalPeriodStatus,
  getSmartGoalStep,
  isDailySingleCheckDoneToday,
  shouldRemindGoal,
} from './utils/goalPeriod';
import { doesExpenseMatchShoppingItem } from './utils/shoppingMatcher';
import { validateAndSummarizeBackupPayload } from './utils/backupSerializer';
import { getEffectiveDailyHealthMetrics } from './utils/journalMetrics';
import { detectAdaptiveEmotionalTone } from './utils/sisterPsychology';
import { ENABLE_GOOGLE_FIT_UI } from './utils/featureFlags';
import {
  connectGoogleFitAccount,
  downloadBackupFromGoogleDrive,
  fetchGoogleFitDailySummary,
  findDriveBackupFile,
  getActiveDriveToken,
  getAnyActiveWorkspaceToken,
  getMissingGoogleClientIdMessage,
  initGoogleWorkspaceAuth,
  isGoogleCalendarEventHidden,
  isGoogleOAuthClientConfigured,
} from './services/googleWorkspace';
import {
  GOOGLE_WEB_CLIENT_ID,
  deleteUserCloudSnapshot,
  formatCloudSyncError,
  formatFirebaseAuthError,
  isCapacitorNativePlatform,
  pullJournalFromCloud,
  pushJournalToCloud,
  signInAnonymousGuest,
  signInCloudGoogle,
  signOutCloud,
  subscribeCloudAuth,
  subscribeCloudSnapshot,
  withFirestoreTimeout,
  type CloudUserProfile,
} from './services/firebaseCloudSync';
import { App as CapacitorApp } from '@capacitor/app';
import { useOnlineStatus } from './hooks/usePWAInstall';
import {
  WEATHER_CACHE_TTL_MS,
  fetchLiveWeather,
  formatSleepDuration,
  inferHealthConnectMetricForGoal,
  isHealthConnectMetricCompatibleWithUnit,
  isStepGoalUnit,
  isWeatherSnapshotFresh,
  playGentleAlertChime,
  resolveSleepMinutes,
  stripRawHealthFieldsFromDailyLogs,
} from './services/weatherAndHealth';
import { isDemoHealthSourceLabel } from './utils/journalMetrics';
import {
  isAndroidNativeHealthConnectPlatform,
  syncHealthConnectData,
  type NativeHealthConnectSyncResult,
} from './services/healthConnectService';
import { syncScheduledPhoneNotifications } from './services/nativeNotifications';
import {
  doesEntryOccurOnDate,
  findDueEntryNotification,
  formatRecurrenceBadge,
  formatRemindBeforeLabel,
  isRecurringEntry,
} from './utils/recurrence';
import {
  DashboardView,
  type DirectFeatureHeaderConfig,
  type PlannerLaunchTarget,
} from './components/DashboardView';
import {
  CreateDatabaseModal,
  saveDatabaseViewModePref,
} from './components/NotionNotesWorkspace';
import { LuckyColorsModal } from './components/LuckyColorsModal';
import {
  HistoryInsightsModal,
  type InsightsDisplayMode,
  type InsightsSourceGroup,
  type InsightsTopicId,
} from './components/HistoryInsightsModal';
import { GoalsView } from './components/GoalsView';
import { PlannerView } from './components/PlannerView';
import {
  CatSanctuaryView,
  type FamilyParkCelebration,
} from './components/CatSanctuaryView';
import { MoreHubView } from './components/MoreHubView';
import { FocusTimerView, type FocusTimerLaunchPreset } from './components/FocusTimerView';
import { FamilyMembersStatusModal } from './components/FamilyMemberStatusWidgets';
import { OnboardingModal } from './components/OnboardingModal';
import { FirstTimeFontSizeModal } from './components/FirstTimeFontSizeModal';
import { CatteryProModal } from './components/CatteryProModal';
import {
  FAMILY_MAX_GOALS,
  FREE_MAX_GOALS,
  MAX_FAMILY_GOALS,
  countPersonalGoalsForQuota,
  purchaseCatteryPro,
  readDevModeStored,
  readIsProStored,
  restoreCatteryProPurchase,
  writeDevModeStored,
  writeDevProAccessOverride,
  type ProPaywallReason,
} from './services/proEntitlement';
import {
  FirstTimeOnboardingModal,
  type OnboardingSessionMode,
  type OnboardingStartStage,
} from './components/FirstTimeOnboardingModal';
import { clearOnboardingLifestyleProfile } from './utils/onboardingProfile';
import { PageTipsWalkthroughModal } from './components/PageTipsWalkthroughModal';
import {
  TimeAssistantModal,
  detectCurrentTimePeriod,
  type AssistantSaveDest,
  type TimePeriod,
} from './components/TimeAssistantModal';
import { PrivacySettingsModal, type SettingsTab } from './components/PrivacySettingsModal';
import { ManualHealthEntryModal } from './components/ManualHealthEntryModal';
import { YesterdayCatchupModal } from './components/YesterdayCatchupModal';
import {
  RewardHistoryModal,
  type RewardHistoryFilter,
} from './components/RewardHistoryModal';
import { HealthSyncConflictModal } from './components/HealthSyncConflictModal';
import { AppLockScreen } from './components/AppLockScreen';
import {
  clearAutoLockSuppression,
  clearLastActiveTimestamp,
  isAutoLockSuppressed,
  isValidPinHash,
  normalizeAutoLockMinutes,
  readLastActiveTimestamp,
  readStoredAppPinHash,
  shouldAutoLockFromTimestamp,
  suppressAutoLockTemporarily,
  writeLastActiveTimestamp,
} from './services/appPinStorage';
import { CatSvg } from './components/CatSvg';
import { NewCatRevealModal, type NewCatRevealTarget } from './components/NewCatRevealModal';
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
import { GlobalSearchModal } from './components/GlobalSearchModal';
import { OfflineIndicator } from './components/PWAInstallButton';
import { AppSplashScreen } from './components/AppSplashScreen';
import { ErrorBoundary } from './components/ErrorBoundary';
import {
  DEFAULT_FAMILY_PRIVACY,
  FAMILY_PARK_TREAT_COST,
  MAX_FAMILY_MEMBERS,
  applyCoopGoalCheckIn,
  applyFamilyCheer,
  applySharedFamilyCatCare,
  applySharedFamilyGoalCatCare,
  approveCloudFamilyJoinRequest,
  buildSharedCoopGoal,
  cancelCloudFamilyJoinRequest,
  applyDeleteFamilyGoal,
  applyRenewFamilyGoal,
  applyResolveFamilyGoalChangeRequest,
  applySubmitFamilyGoalChangeRequest,
  applyUpdateFamilyGoal,
  canManageFamilyGoal,
  cleanupUserCloudFamilyRoomsOnReset,
  clearGuestUserId,
  createCloudFamilyRoom,
  createLocalFallbackRoom,
  ensureCloudFamilyInviteDoc,
  findUserCloudFamilyRoom,
  getApprovedFamilyMemberCount,
  getCloudFamilyRoomIfMember,
  getOrCreateGuestUserId,
  leaveCloudFamilyRoom,
  normalizeInviteCode,
  persistCloudRoomExtras,
  rejectCloudFamilyJoinRequest,
  removeCloudFamilyMember,
  requestJoinCloudFamilyRoomByCode,
  subscribeCloudFamilyJoinRequests,
  subscribeCloudFamilyRoom,
  subscribeMyPendingFamilyJoinRequest,
  syncCloudMemberProfile,
  transactCloudRoomExtras,
} from './services/familySyncService';
import type {
  AppState,
  BuJoEntry,
  BuJoEntryType,
  CatCoat,
  FamilyCalendarItem,
  FamilyCheerMessage,
  FamilyGoalEditPatch,
  FamilyHouseListItem,
  FamilyJoinRequest,
  FamilyMemberProfile,
  FamilyRoom,
  FamilySharedGoal,
  FinanceTransaction,
  Goal,
  HealthDailyRecord,
  HealthSyncConflict,
  LifeDimension,
  SecretCatId,
} from './types/journal';

function isNonGoalReminderEntryType(type?: BuJoEntryType): boolean {
  return type === 'event' || type === 'task' || type === 'priority';
}

function formatCheckedShoppingNote(matchedNames: string[], isEn: boolean): string | undefined {
  if (!matchedNames.length) return undefined;
  const quoted = matchedNames.slice(0, 2).map((n) => `"${n}"`).join(', ');
  const extra = matchedNames.length > 2 ? ` +${matchedNames.length - 2}` : '';
  return isEn
    ? `Checked ${quoted}${extra} in Shopping List`
    : `ติ๊ก ${quoted}${extra} ในช้อปปิ้งลิสต์แล้ว`;
}

type MainTab = 'dashboard' | 'goals' | 'planner' | 'garden' | 'more';

const NOTIFIED_STORAGE_KEY = 'bloomnote_fired_notifications_v1';
const MUTED_NOTIFS_STORAGE_KEY = 'cattery_muted_notifs_v1';
const MUTE_ALL_TODAY_TOKEN = '__ALL_TODAY__';
const LANGUAGE_CHOSEN_KEY = 'cattery_language_chosen_v1';
const ONBOARDING_COMPLETED_KEY = 'cattery_onboarding_v1_completed';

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
    scaleGoalTarget,
    addCustomActivity,
    deleteCustomActivity,
    buyCatRoomItem,
    togglePlaceCatRoomItem,
    togglePlaceCatParkItem,
    feedCat,
    petCat,
    playWithCat,
    awardCatTaskXp,
    awardFocusReward,
    renameCat,
    moveCatPosition,
    resetCatPositions,
    assignCatScene,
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
    deleteCalendarEvent,
    hideGoogleCalendarEvent,
    restoreHiddenGoogleCalendarEvents,
    setDriveSyncMeta,
    updatePrivacy,
    restoreState,
    resetAllData,
    toggleFocusDimension,
    markTutorialSeen,
    addShoppingItem,
    updateShoppingItem,
    toggleShoppingItem,
    setShoppingItemChecked,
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
    updateCustomDayStart,
    confirmMorningNewDay,
    addPeriodCycle,
    updatePeriodCycle,
    deletePeriodCycle,
    dismissPeriodAlertToday,
    setGoogleFitEnabled,
    setTrackSleepEnabled,
    setTrackStepsEnabled,
    setNotificationsEnabled,
    updatePwaReminderSettings,
    applyGoogleFitSync,
    setHealthConnectSettings,
    applyHealthConnectImport,
    syncHealthConnectGoalsNow,
    saveHealthSummaryToDiary,
    dismissGoalReminderToday,
    restoreGoalReminderToday,
    dismissWelcomeOnboarding,
    updateOnboardingProfile,
    completeFirstTimeOnboarding,
    toggleRestDay,
    updateUserName,
    awardCoopGoalTreats,
    spendSharedTreats,
    setCloudSyncMeta,
    updateFamilyPrivacy,
    setFamilyAvatarEmoji,
    setFamilyMemberColor,
    setFamilyRoomLink,
    setPendingFamilyJoin,
    setLocalFamilyRoom,
    unlockFamilySecretCats,
    syncProGiftCat,
    lastAutoLinkEvent,
    dismissAutoLinkEvent,
  } = useJournalStore();

  // Periodic minute tick so crossing Custom Day Start cutoff refreshes logical date automatically
  const [, setLogicalClockTick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setLogicalClockTick((v) => v + 1), 60000);
    return () => window.clearInterval(id);
  }, []);

  const [activeTab, setActiveTab] = useState<MainTab>('dashboard');
  const [customizeMode, setCustomizeMode] = useState(false);
  const [themePreset, setThemePreset] = useState<AppThemePreset>(() => readStoredThemePreset());

  const [minimalMode, setMinimalMode] = useState<boolean>(() => readStoredMinimalMode());

  useEffect(() => {
    applyMinimalModeToDocument(minimalMode);
  }, [minimalMode]);

  const handleSetMinimalMode = useCallback((enabled: boolean) => {
    setMinimalMode(enabled);
    saveStoredMinimalMode(enabled);
    applyMinimalModeToDocument(enabled);
  }, []);
  const hasBiometricLock = Boolean(
    state?.privacy?.biometricEnabled && state?.privacy?.biometricCredentialId
  );
  const resolvedPinHash = isValidPinHash(state?.privacy?.pinHash)
    ? state.privacy.pinHash
    : readStoredAppPinHash();
  const hasPinLock = Boolean(state?.privacy?.pinEnabled && isValidPinHash(resolvedPinHash));
  const hasAppLock = hasBiometricLock || hasPinLock;
  const autoLockMinutes = normalizeAutoLockMinutes(state?.privacy?.autoLockMinutes);

  // Start strictly locked (isUnlocked = false) on mount whenever PIN or Biometric lock is active
  // so main content never flashes before the Lock Screen renders.
  const [isUnlocked, setIsUnlocked] = useState<boolean>(() => !hasAppLock);
  const lockStateRef = useRef({
    hasAppLock,
    isUnlocked: !hasAppLock,
    autoLockMinutes,
  });
  lockStateRef.current = { hasAppLock, isUnlocked, autoLockMinutes };
  const backgroundSinceRef = useRef<number | null>(null);
  const blurSinceRef = useRef<number | null>(null);
  const backgroundLockTimerRef = useRef<number | null>(null);
  const localPrivacyUpdateAtRef = useRef<number>(0);
  const prevLockConfigRef = useRef({
    hasAppLock,
    pinHash: resolvedPinHash,
  });

  const handleLocalUpdatePrivacy = useCallback(
    (patch: Parameters<typeof updatePrivacy>[0]) => {
      localPrivacyUpdateAtRef.current = Date.now();
      updatePrivacy(patch);
    },
    [updatePrivacy]
  );

  const lockAppImmediately = useCallback(() => {
    if (backgroundLockTimerRef.current !== null) {
      window.clearTimeout(backgroundLockTimerRef.current);
      backgroundLockTimerRef.current = null;
    }
    backgroundSinceRef.current = null;
    blurSinceRef.current = null;
    clearLastActiveTimestamp();
    setIsUnlocked(false);
  }, []);

  // Lock immediately whenever PIN or biometric lock hydrates/enables later via Cloud Sync or restoreState
  useEffect(() => {
    const prev = prevLockConfigRef.current;
    const lockJustHydratedOn = !prev.hasAppLock && hasAppLock;
    const pinHashChangedRemotely =
      hasAppLock &&
      Boolean(resolvedPinHash) &&
      resolvedPinHash !== prev.pinHash;

    prevLockConfigRef.current = {
      hasAppLock,
      pinHash: resolvedPinHash,
    };

    if (!hasAppLock) {
      setIsUnlocked(true);
      return;
    }

    const isRecentLocalSettingsEdit = Date.now() - localPrivacyUpdateAtRef.current <= 1500;
    if ((lockJustHydratedOn || pinHashChangedRemotely) && !isRecentLocalSettingsEdit) {
      lockAppImmediately();
    }
  }, [hasAppLock, resolvedPinHash, lockAppImmediately]);

  // Auto-lock lifecycle: record `cattery_last_active` when backgrounded/closed and re-lock
  // automatically on mount/return once the configured auto-lock duration has elapsed.
  useEffect(() => {
    const clearBgTimer = () => {
      if (backgroundLockTimerRef.current !== null) {
        window.clearTimeout(backgroundLockTimerRef.current);
        backgroundLockTimerRef.current = null;
      }
    };

    const recordLeave = (source: 'hidden' | 'pagehide' | 'capacitor' | 'blur') => {
      const { hasAppLock: lockOn, isUnlocked: unlockedNow, autoLockMinutes: minutes } =
        lockStateRef.current;
      if (!lockOn) return;
      if (isAutoLockSuppressed()) {
        return;
      }
      const now = Date.now();

      if (source === 'blur') {
        if (unlockedNow && blurSinceRef.current === null) {
          blurSinceRef.current = now;
        }
        if (backgroundSinceRef.current === null) {
          writeLastActiveTimestamp(blurSinceRef.current ?? now);
        }
        return;
      }

      // Preserve the earliest timestamp of this background session so later OS freeze/pagehide
      // events cannot overwrite the original leave time.
      if (backgroundSinceRef.current === null) {
        backgroundSinceRef.current = now;
      }
      writeLastActiveTimestamp(backgroundSinceRef.current);

      if (!unlockedNow) return;

      if (minutes <= 0) {
        clearBgTimer();
        setIsUnlocked(false);
        return;
      }

      clearBgTimer();
      const elapsed = Math.max(0, now - backgroundSinceRef.current);
      const remainingMs = Math.max(0, minutes * 60_000 - elapsed);
      backgroundLockTimerRef.current = window.setTimeout(() => {
        backgroundLockTimerRef.current = null;
        if (
          lockStateRef.current.hasAppLock &&
          lockStateRef.current.isUnlocked &&
          (document.hidden || backgroundSinceRef.current !== null)
        ) {
          setIsUnlocked(false);
        }
      }, remainingMs);
    };

    const checkLockOnReturn = (source: 'visible' | 'pageshow' | 'capacitor' | 'focus') => {
      clearBgTimer();
      const { hasAppLock: lockOn, isUnlocked: unlockedNow, autoLockMinutes: minutes } =
        lockStateRef.current;
      if (!lockOn) {
        backgroundSinceRef.current = null;
        blurSinceRef.current = null;
        return;
      }
      if (!unlockedNow) {
        backgroundSinceRef.current = null;
        blurSinceRef.current = null;
        return;
      }

      const now = Date.now();
      if (isAutoLockSuppressed(now)) {
        clearAutoLockSuppression();
        backgroundSinceRef.current = null;
        blurSinceRef.current = null;
        writeLastActiveTimestamp(now);
        return;
      }
      if (source === 'focus' && backgroundSinceRef.current === null) {
        const blurredAt = blurSinceRef.current;
        blurSinceRef.current = null;
        if (
          blurredAt !== null &&
          minutes > 0 &&
          shouldAutoLockFromTimestamp(blurredAt, minutes, now)
        ) {
          setIsUnlocked(false);
          return;
        }
        writeLastActiveTimestamp(now);
        return;
      }

      const storedTs = readLastActiveTimestamp();
      const inMemTs = backgroundSinceRef.current;
      let effectiveTs: number | null = null;
      if (inMemTs !== null && storedTs !== null) {
        effectiveTs = Math.min(inMemTs, storedTs);
      } else {
        effectiveTs = inMemTs ?? storedTs;
      }

      const wasBackgrounded = inMemTs !== null || source !== 'focus';
      backgroundSinceRef.current = null;
      blurSinceRef.current = null;

      if (wasBackgrounded && shouldAutoLockFromTimestamp(effectiveTs, minutes, now)) {
        setIsUnlocked(false);
        return;
      }

      writeLastActiveTimestamp(now);
    };

    // Defensive check on mount in case lock was enabled while timestamp is already expired
    if (
      lockStateRef.current.hasAppLock &&
      lockStateRef.current.isUnlocked &&
      shouldAutoLockFromTimestamp(
        readLastActiveTimestamp(),
        lockStateRef.current.autoLockMinutes
      )
    ) {
      setIsUnlocked(false);
    }

    const onVisibilityChange = () => {
      if (document.hidden) {
        recordLeave('hidden');
      } else {
        checkLockOnReturn('visible');
      }
    };
    const onPageHide = () => recordLeave('pagehide');
    const onPageShow = () => {
      if (!document.hidden) {
        checkLockOnReturn('pageshow');
      }
    };
    const onBlur = () => recordLeave('blur');
    const onFocus = () => checkLockOnReturn('focus');
    const onCaptureFileInputClick = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (target instanceof HTMLInputElement && target.type === 'file') {
        suppressAutoLockTemporarily(45_000);
        return;
      }
      const labelEl = target.closest('label');
      if (labelEl) {
        const control = labelEl.control;
        if (
          (control instanceof HTMLInputElement && control.type === 'file') ||
          Boolean(labelEl.querySelector('input[type="file"]'))
        ) {
          suppressAutoLockTemporarily(45_000);
        }
      }
    };

    document.addEventListener('click', onCaptureFileInputClick, true);
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('beforeunload', onPageHide);
    window.addEventListener('pageshow', onPageShow);
    window.addEventListener('blur', onBlur);
    window.addEventListener('focus', onFocus);

    let cancelled = false;
    const nativeRemovers: Array<() => void> = [];
    try {
      void CapacitorApp.addListener('appStateChange', ({ isActive }) => {
        if (cancelled) return;
        if (isActive) {
          checkLockOnReturn('capacitor');
        } else {
          recordLeave('capacitor');
        }
      })
        .then((handle) => {
          if (cancelled) {
            void handle.remove();
          } else {
            nativeRemovers.push(() => {
              void handle.remove();
            });
          }
        })
        .catch(() => {});

      void CapacitorApp.addListener('pause', () => {
        if (!cancelled) recordLeave('capacitor');
      })
        .then((handle) => {
          if (cancelled) {
            void handle.remove();
          } else {
            nativeRemovers.push(() => {
              void handle.remove();
            });
          }
        })
        .catch(() => {});

      void CapacitorApp.addListener('resume', () => {
        if (!cancelled) checkLockOnReturn('capacitor');
      })
        .then((handle) => {
          if (cancelled) {
            void handle.remove();
          } else {
            nativeRemovers.push(() => {
              void handle.remove();
            });
          }
        })
        .catch(() => {});
    } catch {
      // Safe fallback when running purely in web browser without Capacitor App plugin
    }

    return () => {
      cancelled = true;
      clearBgTimer();
      document.removeEventListener('click', onCaptureFileInputClick, true);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('beforeunload', onPageHide);
      window.removeEventListener('pageshow', onPageShow);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
      nativeRemovers.forEach((fn) => fn());
    };
  }, []);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [onboardingDim, setOnboardingDim] = useState<LifeDimension | undefined>(undefined);
  const [onboardingTemplate, setOnboardingTemplate] = useState<SampleGoalTemplate | null>(null);
  const [onboardingDefaultFamily, setOnboardingDefaultFamily] = useState(false);
  const [onboardingBindCatId, setOnboardingBindCatId] = useState<string | null>(null);
  const [goalsScopeView, setGoalsScopeView] = useState<'personal' | 'family' | 'all'>('personal');
  const [familyParkCelebration, setFamilyParkCelebration] =
    useState<FamilyParkCelebration | null>(null);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);
  const [quickNoteOpen, setQuickNoteOpen] = useState(false);
  const [quickNoteContext, setQuickNoteContext] = useState<{
    type: BuJoEntryType;
    folder?: string;
    tag?: string;
    date?: string;
    reminderEnabled?: boolean;
    contextBadge?: string;
  }>({ type: 'note' });
  const [voiceNoteOpen, setVoiceNoteOpen] = useState(false);
  const [createDbModalOpen, setCreateDbModalOpen] = useState(false);
  const [fabOpen, setFabOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [assistantPeriod, setAssistantPeriod] = useState<TimePeriod>(() =>
    detectCurrentTimePeriod(new Date(), state.timePeriodSchedule, state.customDayStart)
  );
  const [assistantMorningTab, setAssistantMorningTab] = useState<
    'focus' | 'dream' | 'tarot' | 'colors' | undefined
  >(undefined);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [privacyInitialTab, setPrivacyInitialTab] = useState<SettingsTab | undefined>(undefined);
  const [privacyInitialPinSetup, setPrivacyInitialPinSetup] = useState(false);
  const openFamilyManagement = useCallback(() => {
    setPrivacyInitialPinSetup(false);
    setPrivacyInitialTab('family');
    setPrivacyOpen(true);
  }, []);
  const [sharePayload, setSharePayload] = useState<SharePayload | null>(null);
  const [tarotModalOpen, setTarotModalOpen] = useState(false);
  const [luckyColorsModalOpen, setLuckyColorsModalOpen] = useState(false);
  const [moodModalOpen, setMoodModalOpen] = useState(false);
  const [focusTimerOpen, setFocusTimerOpen] = useState(false);
  const [focusTimerPreset, setFocusTimerPreset] = useState<FocusTimerLaunchPreset | null>(null);
  const [quickTxOpen, setQuickTxOpen] = useState(false);
  const [quickTxContext, setQuickTxContext] = useState<{
    type?: 'expense' | 'income' | 'saving';
    goalId?: string;
    note?: string;
  }>({});
  const [selectedGoalDetailId, setSelectedGoalDetailId] = useState<string | null>(null);
  const [focusedGoalId, setFocusedGoalId] = useState<string | null>(null);
  const [focusedCatId, setFocusedCatId] = useState<string | null>(null);
  const [recentlyRevealedFamilyGoal, setRecentlyRevealedFamilyGoal] =
    useState<FamilySharedGoal | null>(null);
  const [completionGoalId, setCompletionGoalId] = useState<string | null>(null);
  const [plannerLaunchTarget, setPlannerLaunchTarget] = useState<PlannerLaunchTarget | null>(null);
  const [plannerDirectView, setPlannerDirectView] = useState<DirectFeatureHeaderConfig | null>(
    null
  );
  const [incomingFamilyCheer, setIncomingFamilyCheer] = useState<{
    latest: FamilyCheerMessage;
    extraCount: number;
  } | null>(null);
  const [sendingHugBack, setSendingHugBack] = useState(false);
  const [familyMembersModalOpen, setFamilyMembersModalOpen] = useState(false);
  const [catteryLaunchTab, setCatteryLaunchTab] = useState<
    'active' | 'overview' | 'hallOfFame' | 'catdex' | null
  >(null);
  const [plannerSelectedDate, setPlannerSelectedDate] = useState<string>(() =>
    getLogicalTodayKey(state.customDayStart)
  );
  const [onboardingSessionMode, setOnboardingSessionMode] =
    useState<OnboardingSessionMode>('first_time');
  const [onboardingStartStage, setOnboardingStartStage] = useState<OnboardingStartStage>(() => {
    try {
      const langChosen = Boolean(localStorage.getItem(LANGUAGE_CHOSEN_KEY));
      const fontChosen = Boolean(localStorage.getItem(HAS_SELECTED_INITIAL_FONT_KEY));
      if (!langChosen) return 'language';
      if (!fontChosen) return 'font';
      return 'tour';
    } catch {
      return 'language';
    }
  });
  const [onboardingModalOpen, setOnboardingModalOpen] = useState<boolean>(() => {
    try {
      return localStorage.getItem(ONBOARDING_COMPLETED_KEY) !== 'true';
    } catch {
      return true;
    }
  });
  const [initialFontModalOpen, setInitialFontModalOpen] = useState<boolean>(false);
  const [pageTipsWalkthroughOpen, setPageTipsWalkthroughOpen] = useState<boolean>(false);
  const [googleFitSyncBusy, setGoogleFitSyncBusy] = useState(false);
  const googleFitSyncBusyRef = useRef(false);
  const [nativeHealthSyncBusy, setNativeHealthSyncBusy] = useState(false);
  const nativeHealthSyncBusyRef = useRef(false);
  const lastNativeHealthAutoSyncMsRef = useRef(0);
  const isAndroidNativeHealthConnect = useMemo(() => isAndroidNativeHealthConnectPlatform(), []);
  const [manualHealthEntryDate, setManualHealthEntryDate] = useState<string | null>(null);
  const [yesterdayCatchupDateKey, setYesterdayCatchupDateKey] = useState<string | null>(null);
  const [rewardHistoryModalFilter, setRewardHistoryModalFilter] =
    useState<RewardHistoryFilter | null>(null);
  const [pendingHealthConflicts, setPendingHealthConflicts] = useState<{
    conflicts: HealthSyncConflict[];
    source: string;
    fileName?: string;
    targetDateKey?: string;
    syncMode?: 'native_android' | 'file_import' | 'google_fit';
    nativeAutoSyncEnabled?: boolean;
  } | null>(null);
  const [liveWeatherLoading, setLiveWeatherLoading] = useState(false);
  const isOnline = useOnlineStatus();
  const [cloudUser, setCloudUser] = useState<CloudUserProfile | null>(null);
  const [cloudAuthReady, setCloudAuthReady] = useState(false);
  const [cloudSyncBusy, setCloudSyncBusy] = useState(false);
  const [cloudSyncError, setCloudSyncError] = useState<string | null>(null);
  const [authErrorDialog, setAuthErrorDialog] = useState<{
    title: string;
    message: string;
  } | null>(null);
  const [cloudPendingOfflineSync, setCloudPendingOfflineSync] = useState(false);
  const [isDemoMode, setIsDemoMode] = useState<boolean>(() => isDemoModeStored());
  const isDemoModeRef = useRef<boolean>(isDemoMode);
  isDemoModeRef.current = isDemoMode;
  const [demoProfile, setDemoProfile] = useState<DemoProfileId>(() => readDemoProfileStored());
  const demoProfileRef = useRef<DemoProfileId>(demoProfile);
  demoProfileRef.current = demoProfile;
  const [hideDemoBanner, setHideDemoBanner] = useState<boolean>(() => isDemoBannerHiddenStored());
  const [isPro, setIsPro] = useState<boolean>(() => readIsProStored());
  const [devModeUnlocked, setDevModeUnlocked] = useState<boolean>(() => readDevModeStored());
  const [proPaywallOpen, setProPaywallOpen] = useState(false);
  const [proPaywallReason, setProPaywallReason] = useState<ProPaywallReason>('general');

  // Automatically unlock (or lock) the exclusive Cattery Pro Gift Cat (Crystal Cat) whenever Pro entitlement changes
  useEffect(() => {
    syncProGiftCat(isPro);
  }, [isPro, syncProGiftCat]);

  const effectiveThemePreset: AppThemePreset = isPro ? themePreset : 'classic';

  useEffect(() => {
    applyThemePresetToDocument(effectiveThemePreset);
  }, [effectiveThemePreset]);

  const handleSetThemePreset = useCallback(
    (nextPreset: AppThemePreset) => {
      if (!isPro && nextPreset !== 'classic') {
        setProPaywallReason('themes');
        setProPaywallOpen(true);
        return;
      }
      setThemePreset(nextPreset);
      saveStoredThemePreset(nextPreset);
      applyThemePresetToDocument(nextPreset);
    },
    [isPro]
  );
  const cloudSyncBusyRef = useRef(false);
  const skipNextAutoPushRef = useRef(false);
  const lastSyncedSignatureRef = useRef<string | null>(null);
  const [cloudFamilyRoom, setCloudFamilyRoom] = useState<FamilyRoom | null>(null);
  const [pendingFamilyJoinRequests, setPendingFamilyJoinRequests] = useState<FamilyJoinRequest[]>([]);
  const selfCancelingFamilyRequestRef = useRef(false);
  const lastMemberSyncSigRef = useRef<string>('');
  const latestStateRef = useRef(state);
  latestStateRef.current = state;
  const [globalSearchOpen, setGlobalSearchOpen] = useState(false);
  const [historyInsightsOpen, setHistoryInsightsOpen] = useState(false);
  const [historyInsightsTopic, setHistoryInsightsTopic] = useState<InsightsTopicId | undefined>(
    undefined
  );
  const [historyInsightsCategory, setHistoryInsightsCategory] = useState<
    InsightsSourceGroup | undefined
  >(undefined);
  const [historyInsightsGoalId, setHistoryInsightsGoalId] = useState<string | undefined>(undefined);
  const [historyInsightsViewMode, setHistoryInsightsViewMode] = useState<
    InsightsDisplayMode | undefined
  >(undefined);

  useEffect(() => {
    applyNativePlatformClasses();
    if (isAndroidNativeHealthConnect) {
      document.documentElement.classList.add('native-android');
      return () => document.documentElement.classList.remove('native-android');
    }
    return undefined;
  }, [isAndroidNativeHealthConnect]);

  useEffect(() => {
    const syncStatusBar = (isDark: boolean) => {
      void configureNativeStatusBar(isDark ? 'dark' : 'light');
    };
    if (
      state.theme === 'scheduled' &&
      typeof window !== 'undefined' &&
      typeof document !== 'undefined'
    ) {
      const syncScheduledBar = () => {
        syncStatusBar(isScheduledDarkTime(state.themeScheduleStart, state.themeScheduleEnd));
      };
      syncScheduledBar();
      const intervalId = window.setInterval(syncScheduledBar, 60_000);
      const handleVisibilityOrFocus = () => {
        if (document.visibilityState !== 'hidden') {
          syncScheduledBar();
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
    if (
      state.theme === 'system' &&
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function'
    ) {
      const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
      syncStatusBar(mediaQuery.matches);
      const handleChange = (e: MediaQueryListEvent) => syncStatusBar(e.matches);
      if (typeof mediaQuery.addEventListener === 'function') {
        mediaQuery.addEventListener('change', handleChange);
        return () => mediaQuery.removeEventListener('change', handleChange);
      }
      mediaQuery.addListener(handleChange);
      return () => mediaQuery.removeListener(handleChange);
    }
    syncStatusBar(state.theme === 'dark');
    return undefined;
  }, [state.theme, state.themeScheduleStart, state.themeScheduleEnd]);

  const openHistoryInsights = useCallback((topic?: InsightsTopicId) => {
    recordFeatureUsage(topic === 'activity' ? 'health' : 'stats');
    setHistoryInsightsTopic(topic);
    setHistoryInsightsCategory(undefined);
    setHistoryInsightsGoalId(undefined);
    setHistoryInsightsViewMode(undefined);
    setHistoryInsightsOpen(true);
  }, []);

  const openGoalHistoryInsights = useCallback((goal: Goal) => {
    recordFeatureUsage('stats');
    setHistoryInsightsTopic(undefined);
    setHistoryInsightsCategory('goals');
    setHistoryInsightsGoalId(goal.id);
    setHistoryInsightsViewMode('calendar');
    setHistoryInsightsOpen(true);
  }, []);

  const handleChooseInitialLanguage = useCallback(
    (lang: 'th' | 'en') => {
      setLanguage(lang);
      try {
        localStorage.setItem(LANGUAGE_CHOSEN_KEY, lang);
      } catch {
        // ignore storage errors
      }
    },
    [setLanguage]
  );

  const openOnboardingGuide = useCallback(
    (stage: OnboardingStartStage, mode: OnboardingSessionMode = 'replay') => {
      setPrivacyOpen(false);
      setInitialFontModalOpen(false);
      setOnboardingSessionMode(mode);
      setOnboardingStartStage(stage);
      setOnboardingModalOpen(true);
    },
    []
  );

  const skipFamilyAutoDiscoverRef = useRef(false);
  const lastVerifiedFamilyInviteKeyRef = useRef<string>('');
  const [familyInviteSyncError, setFamilyInviteSyncError] = useState<string | null>(null);

  const handleResetAllData = useCallback(() => {
    const userToClean = cloudUser;
    const roomToClean = cloudFamilyRoom;

    // Prevent stale Firestore room auto-rediscovery and cloud snapshot auto-push during/after reset
    skipFamilyAutoDiscoverRef.current = true;
    skipNextAutoPushRef.current = true;
    lastSyncedSignatureRef.current = null;
    lastMemberSyncSigRef.current = '';
    setCloudPendingOfflineSync(false);
    setCloudFamilyRoom(null);

    clearDemoStorageCache();
    clearDemoModeBackup();
    clearDemoMilestoneState({ clearAllRealMilestones: true });
    clearGuestUserId();
    isDemoModeRef.current = false;
    setIsDemoMode(false);
    setDemoModeStored(false);
    resetAllData();

    try {
      localStorage.removeItem(LANGUAGE_CHOSEN_KEY);
      localStorage.removeItem(HAS_SELECTED_INITIAL_FONT_KEY);
      localStorage.removeItem(ONBOARDING_COMPLETED_KEY);
      clearOnboardingLifestyleProfile();
    } catch {
      // ignore storage errors
    }

    // Remove this user's shared park cats/goals, disconnect from any Firestore family room,
    // and delete the user's cloud snapshot so Shared Park stays completely empty (0 cats).
    if (userToClean) {
      void Promise.allSettled([
        cleanupUserCloudFamilyRoomsOnReset(userToClean, roomToClean),
        deleteUserCloudSnapshot(userToClean),
      ]);
    }

    setPrivacyOpen(false);
    setCustomizeMode(false);
    setFocusedCatId(null);
    setFocusedGoalId(null);
    setSelectedGoalDetailId(null);
    setPlannerLaunchTarget(null);
    setPlannerDirectView(null);
    setActiveNotification(null);
    setActiveGoalReminder(null);
    setToastMessage(null);
    setActiveTab('dashboard');
    setInitialFontModalOpen(false);
    setOnboardingSessionMode('first_time');
    setOnboardingStartStage('language');
    setOnboardingModalOpen(true);
  }, [cloudFamilyRoom, cloudUser, resetAllData]);

  const scrollToTopImmediate = useCallback(() => {
    if (typeof window === 'undefined') return;
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    if (document.documentElement) document.documentElement.scrollTop = 0;
    if (document.body) document.body.scrollTop = 0;
    window.requestAnimationFrame(() => {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
      if (document.documentElement) document.documentElement.scrollTop = 0;
      if (document.body) document.body.scrollTop = 0;
    });
  }, []);

  useEffect(() => {
    scrollToTopImmediate();
  }, [activeTab, plannerDirectView, scrollToTopImmediate]);

  const handleSetActiveTab = useCallback(
    (tab: MainTab, opts?: { preserveDirectView?: boolean }) => {
      if (!opts?.preserveDirectView) {
        setPlannerDirectView(null);
      }
      setActiveTab(tab);
      setCustomizeMode(false);
      scrollToTopImmediate();
    },
    [scrollToTopImmediate]
  );

  const openPlannerTarget = useCallback(
    (target: PlannerLaunchTarget, defaultReturnTab: 'dashboard' | 'more' = 'dashboard') => {
      let resolvedDirect: DirectFeatureHeaderConfig | null = target.directView || null;

      if (!resolvedDirect) {
        if (target.horizon === 'finance') {
          resolvedDirect = {
            id: 'finance',
            titleTh: 'การเงิน',
            titleEn: 'Finance',
            emoji: '💰',
            returnTab: defaultReturnTab,
          };
        } else if (target.horizon === 'mood') {
          resolvedDirect = {
            id: 'mood',
            titleTh: 'อารมณ์',
            titleEn: 'Mood',
            emoji: '😊',
            returnTab: defaultReturnTab,
          };
        } else if (target.horizon === 'period') {
          resolvedDirect = {
            id: 'period',
            titleTh: 'รอบเดือน',
            titleEn: 'Cycle',
            emoji: '🌸',
            returnTab: defaultReturnTab,
          };
        } else if (target.horizon === 'appointments') {
          resolvedDirect = {
            id: 'appointments',
            titleTh: 'นัดหมาย',
            titleEn: 'Appointments',
            emoji: '📅',
            returnTab: defaultReturnTab,
          };
        } else if (target.diaryMode) {
          resolvedDirect = {
            id: 'diary',
            titleTh: 'สมุดไดอารี่',
            titleEn: 'Journal',
            emoji: '📖',
            returnTab: defaultReturnTab,
          };
        } else if (target.horizon === 'notes' && target.folder) {
          if (target.folder === 'shopping' || target.folder === 'ช้อปปิ้งลิสต์') {
            resolvedDirect = {
              id: 'shopping',
              titleTh: 'ช้อปปิ้งลิสต์',
              titleEn: 'Shopping List',
              emoji: '🛒',
              returnTab: defaultReturnTab,
            };
          } else if (target.folder === 'todo' || target.folder === 'To-Do List') {
            resolvedDirect = {
              id: 'todo',
              titleTh: 'To-Do List',
              titleEn: 'To-Do List',
              emoji: '✅',
              returnTab: defaultReturnTab,
            };
          } else if (
            target.folder === '__hub__' ||
            target.folder === 'collection' ||
            target.folder === 'collections' ||
            target.folder === 'vault' ||
            target.folder === 'คลังข้อมูล'
          ) {
            resolvedDirect = {
              id: 'collection',
              titleTh: 'คลังของสะสม',
              titleEn: 'Collections',
              emoji: '🗂️',
              returnTab: defaultReturnTab,
            };
          } else {
            resolvedDirect = {
              id: 'collection',
              titleTh: target.folder === 'คอลเลกชัน & รีวิว' ? 'คลังของสะสม' : target.folder,
              titleEn: target.folder,
              emoji: '🗂️',
              returnTab: defaultReturnTab,
            };
          }
        }
      }

      if (resolvedDirect?.id) {
        const directToShortcutMap: Record<string, Parameters<typeof recordFeatureUsage>[0]> = {
          diary: 'diary',
          finance: 'finance',
          mood: 'mood',
          period: 'period',
          shopping: 'shopping',
          todo: 'todo',
          appointments: 'appointments',
          collection: 'collections',
        };
        const shortcutId = directToShortcutMap[resolvedDirect.id];
        if (shortcutId) {
          recordFeatureUsage(shortcutId);
        }
      }

      if (target.date) {
        setPlannerSelectedDate(target.date);
      }
      setPlannerDirectView(resolvedDirect);
      setPlannerLaunchTarget(
        resolvedDirect ? { ...target, directView: resolvedDirect } : target
      );
      handleSetActiveTab('planner', { preserveDirectView: Boolean(resolvedDirect) });
    },
    [handleSetActiveTab]
  );

  const handleFocusCat = useCallback(
    (catId: string) => {
      setCustomizeMode(false);
      setPlannerDirectView(null);
      setAssistantOpen(false);
      setMoodModalOpen(false);
      setOnboardingModalOpen(false);
      setFocusedCatId(catId);
      setActiveTab('garden');
      scrollToTopImmediate();
    },
    [scrollToTopImmediate]
  );

  const navigateToSpecificGoal = useCallback(
    (goalId?: string) => {
      setCustomizeMode(false);
      setPlannerDirectView(null);
      setActiveTab('goals');
      if (goalId) {
        setFocusedGoalId(goalId);
      }
      scrollToTopImmediate();
    },
    [scrollToTopImmediate]
  );

  // Unified Global Toast Notification (single-slot override, monotonic unique key, optional single quick-jump action)
  const [toastMessage, setToastMessage] = useState<{
    id: string;
    title: string;
    detail?: string;
    variant?: 'default' | 'autolink';
    action?: { label: string; onClick: () => void };
  } | null>(null);
  const [toastFading, setToastFading] = useState(false);
  const toastSeqRef = useRef(0);
  const activeFamilyRoomRef = useRef<FamilyRoom | null>(null);
  const cloudFamilyRoomRef = useRef<FamilyRoom | null>(null);
  const isFamilyCloudModeRef = useRef<boolean>(false);
  const effectiveFamilyUidRef = useRef<string>('');

  const resolveShortFamilyMemberName = useCallback(
    (room: FamilyRoom | null, uid: string, fallbackName?: string): string => {
      const raw = (room?.members?.[uid]?.displayName || fallbackName || '').trim();
      if (!raw) return '';
      const short = raw.includes('@') ? raw.split('@')[0].trim() : raw;
      return short.slice(0, 24);
    },
    []
  );
  const recentDirectSaveRef = useRef<{
    at: number;
    extraDetail?: string;
    timerId?: number;
  } | null>(null);
  const prevPersonalFoodRef = useRef<number | null>(null);
  const prevSharedTreatsRef = useRef<number | null>(null);
  const suppressFishToastUntilRef = useRef<number>(0);
  const [revealFishBonus, setRevealFishBonus] = useState<number>(0);
  const autoSyncedStepSigRef = useRef<string>('');

  const autoCheckShoppingListForExpense = useCallback(
    (expenseTexts: string[]): string[] => {
      const cleanedTexts = expenseTexts.map((t) => (t || '').trim()).filter(Boolean);
      if (cleanedTexts.length === 0) return [];

      const matchedNames: string[] = [];
      const seenNameLower = new Set<string>();
      const pushMatchedName = (name: string) => {
        const clean = name.trim();
        const key = clean.toLowerCase();
        if (!clean || seenNameLower.has(key)) return;
        seenNameLower.add(key);
        matchedNames.push(clean);
      };

      const cur = latestStateRef.current;
      const famRoom = activeFamilyRoomRef.current;
      const shareFamilyCalList = cur.familyPrivacy?.shareFamilyCalendarAndList !== false;

      // 1. Check matching unchecked shared Family Space shopping items (and sync atomically to Firestore)
      if (
        shareFamilyCalList &&
        famRoom &&
        Array.isArray(famRoom.sharedHouseList) &&
        famRoom.sharedHouseList.length > 0
      ) {
        let changed = false;
        const matchedHouseIds = new Set<string>();
        const nowIso = new Date().toISOString();
        const actorName = resolveShortFamilyMemberName(
          famRoom,
          effectiveFamilyUidRef.current,
          cur.userName
        );
        const nextHouseList = famRoom.sharedHouseList.map((fItem) => {
          if (fItem.checked || fItem.kind !== 'shopping') return fItem;
          const isMatch = cleanedTexts.some((txt) =>
            doesExpenseMatchShoppingItem(txt, fItem.title)
          );
          if (!isMatch) return fItem;
          changed = true;
          matchedHouseIds.add(fItem.id);
          pushMatchedName(fItem.title);
          return {
            ...fItem,
            checked: true,
            ...(actorName ? { checkedByName: actorName } : {}),
            checkedAt: nowIso,
          };
        });

        if (changed) {
          const activeCloudRoom = cloudFamilyRoomRef.current;
          if (isFamilyCloudModeRef.current && activeCloudRoom) {
            setCloudFamilyRoom((prev) =>
              prev ? { ...prev, sharedHouseList: nextHouseList, updatedAt: nowIso } : prev
            );
            void transactCloudRoomExtras(activeCloudRoom.roomId, (currentRoom) => {
              const liveList = currentRoom.sharedHouseList || [];
              let txChanged = false;
              const updatedList = liveList.map((fItem) => {
                if (fItem.checked || fItem.kind !== 'shopping') return fItem;
                if (
                  !matchedHouseIds.has(fItem.id) &&
                  !cleanedTexts.some((txt) => doesExpenseMatchShoppingItem(txt, fItem.title))
                ) {
                  return fItem;
                }
                txChanged = true;
                return {
                  ...fItem,
                  checked: true,
                  ...(actorName ? { checkedByName: actorName } : {}),
                  checkedAt: nowIso,
                };
              });
              return txChanged ? { sharedHouseList: updatedList } : null;
            }).catch(() => {});
          } else {
            setLocalFamilyRoom((prev) =>
              prev ? { ...prev, sharedHouseList: nextHouseList, updatedAt: nowIso } : prev
            );
          }
          // Also keep any legacy mirrored copy in state.shoppingList synced (idempotent check)
          for (const s of cur.shoppingList || []) {
            if (
              !s.checked &&
              s.scope === 'family' &&
              ((s.familyHouseItemId && matchedHouseIds.has(s.familyHouseItemId)) ||
                seenNameLower.has(s.name.trim().toLowerCase()))
            ) {
              setShoppingItemChecked(s.id, true);
            }
          }
        }
      }

      // 2. Check matching unchecked personal shopping items (and legacy family items only if no active room & sharing enabled)
      const checkedLocalIds = new Set<string>();
      for (const s of cur.shoppingList || []) {
        if (s.checked) continue;
        if (s.scope === 'family' && (!shareFamilyCalList || famRoom)) continue;
        const isMatch = cleanedTexts.some((txt) => doesExpenseMatchShoppingItem(txt, s.name));
        if (!isMatch || checkedLocalIds.has(s.id)) continue;
        checkedLocalIds.add(s.id);
        setShoppingItemChecked(s.id, true);
        pushMatchedName(s.name);
      }

      return matchedNames;
    },
    [resolveShortFamilyMemberName, setCloudFamilyRoom, setLocalFamilyRoom, setShoppingItemChecked]
  );

  const hasPendingGoalsForReminder = useCallback((): boolean => {
    const cur = latestStateRef.current;
    const logicalDayKey = getLogicalTodayKey(cur.customDayStart);

    for (const g of cur.goals) {
      if (g.trackingEnded || g.completedAt) continue;
      const status = getGoalPeriodStatus(g, cur.dailyLogs, logicalDayKey);
      if (!status.isComplete && !isDailySingleCheckDoneToday(g, cur.dailyLogs, logicalDayKey)) {
        return true;
      }
    }

    const famRoom = activeFamilyRoomRef.current;
    if (famRoom && Array.isArray(famRoom.sharedGoals)) {
      for (const fg of famRoom.sharedGoals) {
        if (fg.completed) continue;
        const famStatus = getFamilyGoalPeriodStatus(fg, logicalDayKey);
        if (!famStatus.isComplete) {
          return true;
        }
      }
    }

    return false;
  }, []);

  const showCompactGoalReminderToast = useCallback(
    (extraDetail?: string) => {
      const curLangEn = latestStateRef.current.language === 'en';
      toastSeqRef.current += 1;
      const id = `toast-${Date.now()}-${toastSeqRef.current}`;
      setToastFading(false);
      setToastMessage({
        id,
        title: curLangEn
          ? 'Saved · Remember to log +1 on your goal for fish 🐟'
          : 'บันทึกแล้ว · อย่าลืมกด +1 เป้าหมายเพื่อรับปลา 🐟',
        detail: extraDetail ? `✓ ${extraDetail}` : undefined,
        variant: 'default',
        action: {
          label: curLangEn ? 'Go to Goals' : 'ไปหน้าเป้าหมาย',
          onClick: () => handleSetActiveTab('goals'),
        },
      });
    },
    [handleSetActiveTab]
  );

  const showActionToast = useCallback(
    (
      title: string,
      detail?: string,
      variant: 'default' | 'autolink' = 'default',
      action?: { label: string; onClick: () => void }
    ) => {
      const pendingDirect = recentDirectSaveRef.current;
      if (variant === 'default' && pendingDirect && Date.now() - pendingDirect.at <= 120) {
        if (pendingDirect.timerId !== undefined) {
          window.clearTimeout(pendingDirect.timerId);
        }
        recentDirectSaveRef.current = null;
        if (hasPendingGoalsForReminder()) {
          showCompactGoalReminderToast(pendingDirect.extraDetail);
          return;
        }
        if (pendingDirect.extraDetail) {
          const mergedDetail = detail
            ? `${detail} · ${pendingDirect.extraDetail}`
            : pendingDirect.extraDetail;
          toastSeqRef.current += 1;
          const id = `toast-${Date.now()}-${toastSeqRef.current}`;
          setToastFading(false);
          setToastMessage({ id, title, detail: mergedDetail, variant, action });
          return;
        }
      }
      toastSeqRef.current += 1;
      const id = `toast-${Date.now()}-${toastSeqRef.current}`;
      setToastFading(false);
      setToastMessage({ id, title, detail, variant, action });
    },
    [hasPendingGoalsForReminder, showCompactGoalReminderToast]
  );

  const showSaveWithGoalReminderToast = useCallback(
    (
      saveSummary: string,
      saveDetail?: string,
      action?: { label: string; onClick: () => void },
      skipGoalReminder = false,
      checkedShoppingNote?: string
    ) => {
      if (recentDirectSaveRef.current?.timerId !== undefined) {
        window.clearTimeout(recentDirectSaveRef.current.timerId);
      }
      recentDirectSaveRef.current = null;
      if (!skipGoalReminder && hasPendingGoalsForReminder()) {
        showCompactGoalReminderToast(checkedShoppingNote);
        return;
      }
      const mergedDetail = checkedShoppingNote
        ? saveDetail
          ? `${saveDetail} · ${checkedShoppingNote}`
          : checkedShoppingNote
        : saveDetail;
      showActionToast(saveSummary, mergedDetail, 'default', action);
    },
    [hasPendingGoalsForReminder, showActionToast, showCompactGoalReminderToast]
  );

  const scheduleDirectSaveGoalReminder = useCallback(
    (extraDetail?: string) => {
      if (recentDirectSaveRef.current?.timerId !== undefined) {
        window.clearTimeout(recentDirectSaveRef.current.timerId);
      }
      const token = {
        at: Date.now(),
        extraDetail,
        timerId: undefined as number | undefined,
      };
      token.timerId = window.setTimeout(() => {
        if (recentDirectSaveRef.current !== token) return;
        recentDirectSaveRef.current = null;
        if (hasPendingGoalsForReminder()) {
          showCompactGoalReminderToast(token.extraDetail);
        } else if (token.extraDetail) {
          const curLangEn = latestStateRef.current.language === 'en';
          showActionToast(
            curLangEn ? 'Saved' : 'บันทึกเรียบร้อยแล้ว',
            token.extraDetail
          );
        }
      }, 45);
      recentDirectSaveRef.current = token;
    },
    [hasPendingGoalsForReminder, showActionToast, showCompactGoalReminderToast]
  );

  const handleAddBuJoEntryWithReminder = useCallback(
    (entry: Omit<BuJoEntry, 'id' | 'createdAt' | 'status'>) => {
      const saved = addBuJoEntry(entry);
      const checkedNames =
        saved.expenseAmount && saved.expenseAmount > 0
          ? autoCheckShoppingListForExpense([entry.content, saved.expenseCategory || ''])
          : [];
      const checkedNote = formatCheckedShoppingNote(
        checkedNames,
        latestStateRef.current.language === 'en'
      );
      if (!isNonGoalReminderEntryType(entry.type) || checkedNote) {
        scheduleDirectSaveGoalReminder(checkedNote);
      }
      return saved;
    },
    [addBuJoEntry, autoCheckShoppingListForExpense, scheduleDirectSaveGoalReminder]
  );

  const handleAddTransactionWithReminder = useCallback(
    (tx: Omit<FinanceTransaction, 'id'>) => {
      addTransaction(tx);
      const checkedNames =
        tx.type === 'expense'
          ? autoCheckShoppingListForExpense([tx.note || '', tx.category || ''])
          : [];
      const checkedNote = formatCheckedShoppingNote(
        checkedNames,
        latestStateRef.current.language === 'en'
      );
      if (!tx.linkedGoalId || checkedNote) {
        scheduleDirectSaveGoalReminder(checkedNote);
      }
    },
    [addTransaction, autoCheckShoppingListForExpense, scheduleDirectSaveGoalReminder]
  );

  const dismissActionToast = useCallback(() => {
    setToastFading(false);
    setToastMessage(null);
  }, []);

  const handleToggleHideDemoBanner = useCallback((hidden: boolean) => {
    setHideDemoBanner(hidden);
    setDemoBannerHiddenStored(hidden);
  }, []);

  const handleEnterDemoMode = useCallback(
    (profile: DemoProfileId = 'full_30d') => {
      const cur = latestStateRef.current;
      if (!isDemoModeRef.current) {
        saveRealBackupSnapshot(cur);
      }
      suppressFishToastUntilRef.current = Date.now() + 1800;
      // Force reset ONLY demo_* cache keys so the chosen demo profile loads cleanly with zero leftovers
      clearDemoStorageCache();
      clearDemoMilestoneState({ isDemoTransition: true });
      isDemoModeRef.current = true;
      setIsDemoMode(true);
      setDemoModeStored(true);
      demoProfileRef.current = profile;
      setDemoProfile(profile);
      setDemoProfileStored(profile);
      // Immediately align isPro entitlement with the selected Demo profile (without altering real receipts)
      setIsPro(readIsProStored());
      skipNextAutoPushRef.current = true;
      setCloudPendingOfflineSync(false);
      const demoState = buildDemoAppState(
        cur,
        cur.language,
        profile,
        effectiveFamilyUidRef.current
      );
      saveDemoStateToStorage(demoState);
      restoreState(demoState, { replaceMode: true });

      const toastCopy =
        profile === 'free_7d'
          ? {
              title:
                cur.language === 'en'
                  ? 'Demo Free Active (7 Days)'
                  : 'เปิดโหมดจำลอง Demo Free (เริ่มต้น 7 วัน)',
              detail:
                cur.language === 'en'
                  ? '3 cats, 4 goals, 90 coins, Movies collection & local Family room loaded.'
                  : 'โหลดน้องแมว 3 ตัว เป้าหมาย 4 ข้อ เหรียญ 90 คลังหนัง และบ้านครอบครัวจำลองแล้ว (ไม่ซิงก์ Cloud)',
            }
          : profile === 'pro_14d'
          ? {
              title:
                cur.language === 'en'
                  ? 'Demo Pro Active (14 Days)'
                  : 'เปิดโหมดจำลอง Demo Pro (สมจริง 14 วัน)',
              detail:
                cur.language === 'en'
                  ? '5 cats, light room decor, 5 personal + 2 family goals & 3 Collections loaded.'
                  : 'โหลดน้องแมว 5 ตัว แต่งห้องเบาๆ เป้าหมาย 5+2 คลังสะสม 3 หมวด และบ้านครอบครัว 4 คนแล้ว',
            }
          : {
              title:
                cur.language === 'en'
                  ? 'Full Demo Mode Active (30 Days)'
                  : 'เปิดโหมดจำลองเต็มรูปแบบแล้ว (30 วัน)',
              detail:
                cur.language === 'en'
                  ? 'All 23 cats, decor, badges & 30-day history loaded. Cloud Sync is safely paused.'
                  : 'ปลดล็อกน้องแมวครบ 23 ตัว ของแต่ง และประวัติ 30 วันครบแล้ว (ระงับซิงก์ Cloud ชั่วคราว)',
            };
      showActionToast(toastCopy.title, toastCopy.detail);
    },
    [restoreState, showActionToast]
  );

  const handleExitDemoMode = useCallback(() => {
    const cur = latestStateRef.current;
    // Prefer untouched real user storage first, then fall back to saved real backup snapshot
    const realState = readUntouchedRealStorageState() || readRealBackupSnapshot();
    clearDemoStorageCache();
    clearDemoModeBackup();
    clearDemoMilestoneState({ isDemoTransition: true });
    suppressFishToastUntilRef.current = Date.now() + 1800;
    isDemoModeRef.current = false;
    setIsDemoMode(false);
    setDemoModeStored(false);
    setDemoProfileStored(null);
    // Restore user's real Pro/Free entitlement immediately
    setIsPro(readIsProStored());
    skipNextAutoPushRef.current = true;
    if (realState) {
      restoreState(
        {
          ...realState,
          language: cur.language,
          fontSize: cur.fontSize,
          theme: cur.theme,
          themeScheduleStart: cur.themeScheduleStart,
          themeScheduleEnd: cur.themeScheduleEnd,
          accentTheme: cur.accentTheme,
        },
        { replaceMode: true }
      );
    } else {
      resetAllData();
    }
    showActionToast(
      cur.language === 'en'
        ? 'Exited Demo Mode — Real Data Restored'
        : 'ปิดโหมดจำลองและกลับสู่ข้อมูลจริงแล้ว',
      cur.language === 'en'
        ? 'Your original journal, Family Space and Cloud Sync are back to normal.'
        : 'กู้คืนข้อมูลจริง บ้านครอบครัว และระบบซิงก์กลับมาทำงานตามปกติแล้ว'
    );
  }, [resetAllData, restoreState, showActionToast]);

  const handleSetLanguage = useCallback(
    (lang: 'th' | 'en') => {
      if (isDemoModeRef.current) {
        suppressFishToastUntilRef.current = Date.now() + 1800;
        skipNextAutoPushRef.current = true;
        clearDemoStorageCache();
        const rebuiltDemo = buildDemoAppState(
          latestStateRef.current,
          lang,
          demoProfileRef.current,
          effectiveFamilyUidRef.current
        );
        saveDemoStateToStorage(rebuiltDemo);
        restoreState(rebuiltDemo, { replaceMode: true });
        return;
      }
      setLanguage(lang);
    },
    [restoreState, setLanguage]
  );

  // Dedicated auto-dismiss timer tied directly to toastMessage so updates in other components never cancel it prematurely
  useEffect(() => {
    if (!toastMessage) return;
    setToastFading(false);
    const isDiagnosticToast =
      /auth\/|Error|ไม่สำเร็จ/i.test(toastMessage.title) ||
      (toastMessage.detail?.length ?? 0) > 85;
    const visibleMs = isDiagnosticToast
      ? 9000
      : toastMessage.action
      ? 4500
      : 2500;
    const fadeTimer = window.setTimeout(() => {
      setToastFading(true);
    }, visibleMs);
    const clearTimer = window.setTimeout(() => {
      setToastMessage(null);
      setToastFading(false);
    }, visibleMs + 350);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(clearTimer);
    };
  }, [toastMessage?.id]);

  // Live scheduled note notifications & gentle older-sister goal reminders + persistent daily mute
  const [activeNotification, setActiveNotification] = useState<BuJoEntry | null>(null);
  const [activeNotificationOccDate, setActiveNotificationOccDate] = useState<string | null>(null);
  const [activeGoalReminder, setActiveGoalReminder] = useState<{
    goal: Goal;
    message: string;
  } | null>(null);
  const [firedMap, setFiredMap] = useState<Record<string, string>>(loadFiredNotifications);
  const logicalDayKey = getLogicalTodayKey(state.customDayStart);
  const [mutedTodayIds, setMutedTodayIds] = useState<string[]>(() =>
    loadMutedNotifsForDate(logicalDayKey)
  );

  // Cleanly reset daily muted alert badges and stale popups when crossing logical day cutoff (e.g. 00:00 or 04:00)
  useEffect(() => {
    setMutedTodayIds(loadMutedNotifsForDate(logicalDayKey));
    setActiveGoalReminder(null);
  }, [logicalDayKey, state.autoRolloverDate]);

  // Immediately clear any open Sister goal reminder if that goal is completed via Sleep/Health Connect or manual check-in
  useEffect(() => {
    if (!activeGoalReminder) return;
    const latestGoal = state.goals.find((g) => g.id === activeGoalReminder.goal.id);
    if (!latestGoal || latestGoal.trackingEnded) {
      setActiveGoalReminder(null);
      return;
    }
    const status = getGoalPeriodStatus(latestGoal, state.dailyLogs, logicalDayKey);
    if (status.isComplete || isDailySingleCheckDoneToday(latestGoal, state.dailyLogs, logicalDayKey)) {
      setActiveGoalReminder(null);
    }
  }, [activeGoalReminder, state.goals, state.dailyLogs, logicalDayKey]);

  const muteNotificationForToday = useCallback(
    (token: string, toastTitle?: string) => {
      const currentDayKey = getLogicalTodayKey(state.customDayStart);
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
    [showActionToast, state.customDayStart, state.language]
  );

  const t = useMemo(() => getT(state.language), [state.language]);
  const isEn = state.language === 'en';

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = state.language === 'en' ? 'en' : 'th';
    }
  }, [state.language]);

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

  // Pipe Smart Auto-Link notifications into the single unified toast (overwrites prior toast & resets 2.8s timer, zero stacking)
  useEffect(() => {
    if (!lastAutoLinkEvent) return;
    const hasPendingCatReveal =
      Boolean(recentlyUnlockedCat || recentlyUnlockedSecretCat) ||
      Boolean(state.pendingUnlockCatIds && state.pendingUnlockCatIds.length > 0);
    if (hasPendingCatReveal) {
      dismissAutoLinkEvent();
      return;
    }
    const isEnLang = state.language === 'en';
    showActionToast(
      isEnLang
        ? `✨ Auto-updated goal '${lastAutoLinkEvent.goalTitle}' (+${lastAutoLinkEvent.xpAwarded} Bond)`
        : `✨ อัปเดตเป้าหมาย '${lastAutoLinkEvent.goalTitle}' ให้อัตโนมัติแล้ว (+${lastAutoLinkEvent.xpAwarded} แต้มความผูกพัน)`,
      undefined,
      'autolink'
    );
    dismissAutoLinkEvent();
  }, [
    lastAutoLinkEvent,
    dismissAutoLinkEvent,
    showActionToast,
    state.language,
    recentlyUnlockedCat,
    recentlyUnlockedSecretCat,
    state.pendingUnlockCatIds,
  ]);

  // =========================================================================
  // FAMILY & COUPLE CO-OP SPACE (LIVE FIRESTORE + LOCAL HOUSEHOLD MODE)
  // =========================================================================

  // In Demo Mode, strictly use the local-only simulated Family Room and NEVER touch Firestore
  const activeFamilyRoom: FamilyRoom | null = isDemoMode
    ? state.localFamilyRoom || null
    : cloudUser
    ? cloudFamilyRoom || state.localFamilyRoom || null
    : state.localFamilyRoom || null;
  activeFamilyRoomRef.current = activeFamilyRoom;
  cloudFamilyRoomRef.current = cloudFamilyRoom;
  const isFamilyCloudMode = Boolean(!isDemoMode && cloudUser && cloudFamilyRoom);
  isFamilyCloudModeRef.current = isFamilyCloudMode;
  const guestFamilyUid = useMemo(
    () => state.guestUserId || getOrCreateGuestUserId(),
    [state.guestUserId]
  );
  const effectiveFamilyUid = cloudUser?.uid || guestFamilyUid;
  effectiveFamilyUidRef.current = effectiveFamilyUid;
  const effectiveFamilyPrivacy = useMemo(
    () => ({
      ...DEFAULT_FAMILY_PRIVACY,
      ...(state.familyPrivacy || {}),
    }),
    [state.familyPrivacy]
  );
  const effectiveFamilyAvatar = state.familyAvatarEmoji || '🐱';
  const effectiveFamilyMemberColor =
    state.familyMemberColor || activeFamilyRoom?.members?.[effectiveFamilyUid]?.memberColor;

  const buildCurrentMemberProfile = useCallback(
    (role: 'owner' | 'member' = 'member'): FamilyMemberProfile => {
      const logicalDay = getLogicalTodayKey(state.customDayStart);
      const dayLog = state.dailyLogs[logicalDay];
      const activeCats = state.cats.filter((c) => c.unlocked && !c.inHallOfFame && !c.archivedRetired);
      return {
        uid: effectiveFamilyUid,
        displayName:
          (state.userName && state.userName.trim()) ||
          cloudUser?.displayName ||
          (state.language === 'en' ? 'Me' : 'ฉัน'),
        avatarEmoji: effectiveFamilyAvatar,
        ...(effectiveFamilyMemberColor ? { memberColor: effectiveFamilyMemberColor } : {}),
        role,
        joinedAt: new Date().toISOString(),
        todayDate: logicalDay,
        todayMoodScore: effectiveFamilyPrivacy.shareMood ? dayLog?.moodScore : undefined,
        todayMoodLabel:
          effectiveFamilyPrivacy.shareMood && dayLog?.moodTags?.length
            ? dayLog.moodTags[0]
            : undefined,
        todayRestDay: effectiveFamilyPrivacy.shareRestDay ? Boolean(dayLog?.restDay) : undefined,
        activeCatsCount: effectiveFamilyPrivacy.shareCatsHighlight ? activeCats.length : undefined,
        favoriteCatCoat: effectiveFamilyPrivacy.shareCatsHighlight ? activeCats[0]?.coat : undefined,
        privacy: effectiveFamilyPrivacy,
        lastActiveAt: new Date().toISOString(),
      };
    },
    [
      cloudUser?.displayName,
      effectiveFamilyAvatar,
      effectiveFamilyMemberColor,
      effectiveFamilyPrivacy,
      effectiveFamilyUid,
      state.cats,
      state.customDayStart,
      state.dailyLogs,
      state.language,
      state.userName,
    ]
  );

  // Auto-discover existing Cloud Family Room upon sign-in if roomId not yet linked locally
  useEffect(() => {
    if (!cloudUser) {
      setCloudFamilyRoom(null);
      return;
    }
    if (state.familyRoomId || skipFamilyAutoDiscoverRef.current) return;
    let cancelled = false;
    findUserCloudFamilyRoom(cloudUser)
      .then((found) => {
        if (cancelled || !found || skipFamilyAutoDiscoverRef.current) return;
        setCloudFamilyRoom(found);
        setFamilyRoomLink(found.roomId, found.inviteCode);
      })
      .catch(() => {
        // Silent fallback if user has no cloud room yet
      });
    return () => {
      cancelled = true;
    };
  }, [cloudUser, state.familyRoomId, setFamilyRoomLink]);

  // Persistent tracker of already-notified family cheer IDs so receivers get real-time alerts
  // for newly arrived hugs/cheers without duplicate or stale historical popups
  const seenFamilyCheerIdsRef = useRef<Set<string>>(
    (() => {
      try {
        const raw = localStorage.getItem('cattery_seen_family_cheers_v1');
        if (!raw) return new Set<string>();
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? new Set<string>(parsed.filter((x) => typeof x === 'string')) : new Set<string>();
      } catch {
        return new Set<string>();
      }
    })()
  );

  const markFamilyCheersSeen = useCallback((ids: string[]) => {
    if (ids.length === 0) return;
    let changed = false;
    for (const id of ids) {
      if (id && !seenFamilyCheerIdsRef.current.has(id)) {
        seenFamilyCheerIdsRef.current.add(id);
        changed = true;
      }
    }
    if (!changed) return;
    try {
      const compact = Array.from(seenFamilyCheerIdsRef.current).slice(-120);
      seenFamilyCheerIdsRef.current = new Set(compact);
      localStorage.setItem('cattery_seen_family_cheers_v1', JSON.stringify(compact));
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  // Live Firestore subscription for joined Cloud Family Room
  useEffect(() => {
    if (!cloudUser || !state.familyRoomId) {
      setCloudFamilyRoom(null);
      return;
    }
    const unsub = subscribeCloudFamilyRoom(
      state.familyRoomId,
      (remoteRoom) => {
        setCloudFamilyRoom(remoteRoom);
      },
      () => {
        // Keep current view resilient if temporarily offline
      }
    );
    return () => unsub();
  }, [cloudUser, state.familyRoomId]);

  // Real-time receiver notification whenever a new hug/cheer arrives for the current user
  useEffect(() => {
    const cheers = activeFamilyRoom?.cheers;
    if (!activeFamilyRoom?.roomId || !Array.isArray(cheers) || cheers.length === 0) return;

    const myUid = effectiveFamilyUid;
    const nowMs = Date.now();
    const logicalTodayKey = getLogicalTodayKey(state.customDayStart);
    const newlyArrivedForMe: FamilyCheerMessage[] = [];
    const idsToMarkSeen: string[] = [];

    for (const cheer of cheers) {
      if (!cheer?.id) continue;
      if (seenFamilyCheerIdsRef.current.has(cheer.id)) continue;
      idsToMarkSeen.push(cheer.id);

      if (cheer.id.startsWith('cheer_welcome_')) continue;
      if (cheer.fromUid === myUid) continue;
      const isAddressedToMe = !cheer.toUid || cheer.toUid === myUid;
      if (!isAddressedToMe) continue;

      const createdDate = new Date(cheer.createdAt);
      const isRecentOrToday =
        !Number.isNaN(createdDate.getTime()) &&
        (nowMs - createdDate.getTime() <= 12 * 60 * 60 * 1000 ||
          formatLocalDateKey(createdDate) === logicalTodayKey);
      if (isRecentOrToday) {
        newlyArrivedForMe.push(cheer);
      }
    }

    if (idsToMarkSeen.length > 0) {
      markFamilyCheersSeen(idsToMarkSeen);
    }

    if (newlyArrivedForMe.length > 0) {
      const latest = newlyArrivedForMe[0];
      setIncomingFamilyCheer((prev) => ({
        latest,
        extraCount: (prev ? prev.extraCount + 1 : 0) + (newlyArrivedForMe.length - 1),
      }));
    }
  }, [
    activeFamilyRoom?.roomId,
    activeFamilyRoom?.cheers,
    effectiveFamilyUid,
    markFamilyCheersSeen,
    state.customDayStart,
  ]);

  // Live Firestore subscription for Host's Pending Join Requests queue
  useEffect(() => {
    if (!cloudUser || !cloudFamilyRoom || cloudFamilyRoom.ownerId !== cloudUser.uid) {
      setPendingFamilyJoinRequests([]);
      return;
    }
    const unsub = subscribeCloudFamilyJoinRequests(
      cloudFamilyRoom.roomId,
      (requests) => {
        setPendingFamilyJoinRequests(requests);
      },
      () => {
        // Ignore transient offline errors
      }
    );
    return () => unsub();
  }, [cloudUser, cloudFamilyRoom?.roomId, cloudFamilyRoom?.ownerId]);

  // Self-heal missing /familyInvites/{inviteCode} lookup doc whenever the Host loads their Cloud Family Room
  useEffect(() => {
    if (!cloudUser || !cloudFamilyRoom || cloudFamilyRoom.ownerId !== cloudUser.uid) {
      setFamilyInviteSyncError(null);
      return;
    }
    const cleanCode = normalizeInviteCode(cloudFamilyRoom.inviteCode || '');
    if (!cloudFamilyRoom.roomId || cleanCode.length < 6) return;
    const verifyKey = `${cloudFamilyRoom.roomId}:${cleanCode}`;
    if (lastVerifiedFamilyInviteKeyRef.current === verifyKey) return;
    lastVerifiedFamilyInviteKeyRef.current = verifyKey;
    void ensureCloudFamilyInviteDoc(cloudUser, cloudFamilyRoom, state.language).then((res) => {
      if (res.ok) {
        setFamilyInviteSyncError(null);
      } else {
        if (lastVerifiedFamilyInviteKeyRef.current === verifyKey) {
          lastVerifiedFamilyInviteKeyRef.current = '';
        }
        setFamilyInviteSyncError(res.error || null);
      }
    });
  }, [cloudUser, cloudFamilyRoom, state.language]);

  // Live Firestore subscription for Requester's own Pending Join Request
  useEffect(() => {
    const pending = state.pendingFamilyJoin;
    if (!cloudUser || !pending?.roomId || cloudFamilyRoom) {
      return;
    }
    let active = true;
    const unsub = subscribeMyPendingFamilyJoinRequest(
      pending.roomId,
      cloudUser.uid,
      (reqDoc) => {
        if (!active || reqDoc) return;
        // Request doc disappeared: either canceled by self, approved by Host, or rejected by Host
        if (selfCancelingFamilyRequestRef.current) {
          selfCancelingFamilyRequestRef.current = false;
          return;
        }
        void getCloudFamilyRoomIfMember(pending.roomId).then((approvedRoom) => {
          if (!active) return;
          if (approvedRoom && approvedRoom.memberIds.includes(cloudUser.uid)) {
            setCloudFamilyRoom(approvedRoom);
            setFamilyRoomLink(approvedRoom.roomId, approvedRoom.inviteCode);
            setPendingFamilyJoin(null);
            showActionToast(
              state.language === 'en'
                ? `Welcome to "${approvedRoom.roomName}"!`
                : `เจ้าของบ้านอนุมัติแล้ว! ยินดีต้อนรับสู่ "${approvedRoom.roomName}"`,
              state.language === 'en'
                ? 'Your join request was approved by the host.'
                : 'คุณเข้าสู่พื้นที่ครอบครัวเรียบร้อยแล้ว'
            );
          } else {
            setPendingFamilyJoin(null);
            showActionToast(
              state.language === 'en'
                ? 'Join request was declined'
                : 'คำขอเข้าร่วมบ้านไม่ได้รับการอนุมัติ',
              pending.roomName
            );
          }
        });
      },
      () => {
        // Ignore transient offline errors
      }
    );
    return () => {
      active = false;
      unsub();
    };
  }, [
    cloudUser,
    cloudFamilyRoom,
    state.pendingFamilyJoin,
    state.language,
    setFamilyRoomLink,
    setPendingFamilyJoin,
    showActionToast,
  ]);

  // Auto-unlock any Family Secret Cats earned by the household into user's Cat Sanctuary (Pro only)
  useEffect(() => {
    if (!isPro) return;
    const unlockedIds = activeFamilyRoom?.unlockedFamilySecretCats;
    if (!unlockedIds || unlockedIds.length === 0) return;
    const missing = unlockedIds.filter(
      (sid) => !state.cats.some((c) => c.secretId === sid && c.unlocked)
    );
    if (missing.length > 0) {
      unlockFamilySecretCats(missing);
    }
  }, [isPro, activeFamilyRoom?.unlockedFamilySecretCats, state.cats, unlockFamilySecretCats]);

  // Keep user's opted-in mood / restDay / privacy snapshot gently synced to active room
  useEffect(() => {
    if (!activeFamilyRoom) return;
    const existingMember = activeFamilyRoom.members?.[effectiveFamilyUid];
    const role = activeFamilyRoom.ownerId === effectiveFamilyUid ? 'owner' : 'member';
    const nextProfile = buildCurrentMemberProfile(role);
    if (existingMember?.joinedAt) {
      nextProfile.joinedAt = existingMember.joinedAt;
    }
    const sig = JSON.stringify({
      roomId: activeFamilyRoom.roomId,
      displayName: nextProfile.displayName,
      avatarEmoji: nextProfile.avatarEmoji,
      memberColor: nextProfile.memberColor || '',
      todayDate: nextProfile.todayDate,
      todayMoodScore: nextProfile.todayMoodScore,
      todayMoodLabel: nextProfile.todayMoodLabel,
      todayRestDay: nextProfile.todayRestDay,
      activeCatsCount: nextProfile.activeCatsCount,
      privacy: nextProfile.privacy,
    });
    if (sig === lastMemberSyncSigRef.current) return;
    lastMemberSyncSigRef.current = sig;

    if (isFamilyCloudMode && cloudFamilyRoom) {
      void syncCloudMemberProfile(cloudFamilyRoom.roomId, nextProfile).catch(() => {});
    } else if (state.localFamilyRoom) {
      setLocalFamilyRoom((prev) =>
        prev
          ? {
              ...prev,
              members: {
                ...prev.members,
                [effectiveFamilyUid]: nextProfile,
              },
              updatedAt: new Date().toISOString(),
            }
          : prev
      );
    }
  }, [
    activeFamilyRoom,
    buildCurrentMemberProfile,
    cloudFamilyRoom,
    effectiveFamilyUid,
    isFamilyCloudMode,
    setLocalFamilyRoom,
    state.localFamilyRoom,
  ]);

  const handleCreateFamilyRoom = useCallback(
    async (roomName: string, useCloud: boolean) => {
      if (!isPro) {
        setProPaywallReason('family');
        setProPaywallOpen(true);
        return;
      }
      const ownerProfile = buildCurrentMemberProfile('owner');
      skipFamilyAutoDiscoverRef.current = false;
      if (useCloud) {
        if (!cloudUser || cloudUser.isAnonymous) {
          throw new Error(
            state.language === 'en'
              ? 'Please sign in with your Google account before creating a cloud-synced Family Space.'
              : 'กรุณาเข้าสู่ระบบบัญชี Google ก่อนสร้างบ้านครอบครัวแบบซิงก์คลาวด์'
          );
        }
        const created = await createCloudFamilyRoom(
          cloudUser,
          roomName,
          ownerProfile,
          state.language
        );
        setFamilyInviteSyncError(null);
        setCloudFamilyRoom(created);
        setFamilyRoomLink(created.roomId, created.inviteCode);
        showActionToast(
          state.language === 'en' ? `Created "${created.roomName}"` : `สร้างบ้าน "${created.roomName}" แล้ว`,
          state.language === 'en'
            ? `Invite code: ${created.inviteCode}`
            : `รหัสเชิญสมาชิก: ${created.inviteCode}`
        );
      } else {
        const localCreated = createLocalFallbackRoom(
          effectiveFamilyUid,
          roomName,
          ownerProfile,
          state.language
        );
        setLocalFamilyRoom(localCreated);
        showActionToast(
          state.language === 'en'
            ? `Created "${localCreated.roomName}"`
            : `สร้างบ้าน "${localCreated.roomName}" เรียบร้อยแล้ว`,
          state.language === 'en'
            ? `Invite code: ${localCreated.inviteCode} · Ready to add goals or invite members`
            : `รหัสเชิญ: ${localCreated.inviteCode} · พร้อมเริ่มเพิ่มเป้าหมายหรือเชิญสมาชิกเข้าบ้าน`
        );
      }
    },
    [
      buildCurrentMemberProfile,
      cloudUser,
      effectiveFamilyUid,
      isPro,
      setFamilyRoomLink,
      setLocalFamilyRoom,
      showActionToast,
      state.language,
    ]
  );

  const handleJoinFamilyRoom = useCallback(
    async (inviteCode: string, nickname?: string) => {
      const cleanNick = (nickname || '').trim();
      if (cleanNick && cleanNick !== (state.userName || '').trim()) {
        updateUserName(cleanNick);
      }
      let user = cloudUser;
      if (!user) {
        try {
          user = await signInAnonymousGuest(cleanNick || state.userName);
        } catch (anonErr) {
          const anonCode =
            anonErr && typeof anonErr === 'object' && 'code' in anonErr
              ? String((anonErr as { code?: unknown }).code)
              : '';
          if (
            anonCode === 'auth/operation-not-allowed' ||
            anonCode === 'auth/admin-restricted-operation'
          ) {
            try {
              user = await signInCloudGoogle();
            } catch (signInErr) {
              const rawCode =
                signInErr && typeof signInErr === 'object' && 'code' in signInErr
                  ? String((signInErr as { code?: unknown }).code)
                  : '';
              if (rawCode !== 'auth/popup-closed-by-user' && rawCode !== 'auth/cancelled-popup-request') {
                const rawMsg =
                  signInErr instanceof Error
                    ? signInErr.message
                    : String(signInErr || 'Google Sign-In failed');
                const formatted = formatFirebaseAuthError(signInErr, state.language === 'en');
                setAuthErrorDialog({
                  title: formatted.title,
                  message: rawMsg || formatted.detail,
                });
                showActionToast(formatted.title, formatted.detail);
              }
              return;
            }
          } else {
            const formatted = formatFirebaseAuthError(anonErr, state.language === 'en');
            showActionToast(formatted.title, formatted.detail);
            throw anonErr;
          }
        }
        setCloudUser(user);
        if (!user.isAnonymous && isPro) {
          setCloudSyncMeta({ cloudSyncEnabled: true, cloudAccountEmail: user.email });
        }
      }
      const baseProfile = buildCurrentMemberProfile('member');
      const memberProfile = {
        ...baseProfile,
        uid: user.uid,
        displayName:
          cleanNick ||
          (state.userName && state.userName.trim()) ||
          user.displayName ||
          baseProfile.displayName ||
          (state.language === 'en' ? 'Family Member' : 'สมาชิกบ้าน'),
      };
      skipFamilyAutoDiscoverRef.current = false;
      const cleanCode = normalizeInviteCode(inviteCode);
      const result = await requestJoinCloudFamilyRoomByCode(
        user,
        cleanCode,
        memberProfile,
        state.language
      );
      if (result.outcome === 'already_member') {
        setCloudFamilyRoom(result.room);
        setFamilyRoomLink(result.room.roomId, result.room.inviteCode);
        setPendingFamilyJoin(null);
        showActionToast(
          state.language === 'en'
            ? `Welcome back to "${result.room.roomName}"!`
            : `ยินดีต้อนรับกลับสู่ "${result.room.roomName}"!`,
          state.language === 'en'
            ? 'Your shared goals and family cats are now synced'
            : 'เชื่อมต่อบ้านครอบครัวของคุณเรียบร้อยแล้ว'
        );
      } else {
        selfCancelingFamilyRequestRef.current = false;
        setPendingFamilyJoin(result.pending);
        showActionToast(
          state.language === 'en'
            ? 'Join request sent'
            : 'ส่งคำขอแล้ว รอเจ้าของบ้านอนุมัติ',
          state.language === 'en'
            ? `Waiting for the host of "${result.pending.roomName}" to approve.`
            : `รอเจ้าของบ้าน "${result.pending.roomName}" กดยืนยันการเข้าร่วม`
        );
      }
    },
    [
      buildCurrentMemberProfile,
      cloudUser,
      isPro,
      setCloudSyncMeta,
      setFamilyRoomLink,
      setPendingFamilyJoin,
      showActionToast,
      state.language,
      state.userName,
      updateUserName,
    ]
  );

  const handleCancelPendingFamilyJoin = useCallback(async () => {
    const pending = state.pendingFamilyJoin;
    selfCancelingFamilyRequestRef.current = true;
    try {
      if (cloudUser && pending?.roomId) {
        await cancelCloudFamilyJoinRequest(pending.roomId, cloudUser.uid);
      }
    } finally {
      setPendingFamilyJoin(null);
    }
    showActionToast(
      state.language === 'en' ? 'Join request canceled' : 'ยกเลิกคำขอเข้าร่วมบ้านแล้ว'
    );
  }, [cloudUser, setPendingFamilyJoin, showActionToast, state.language, state.pendingFamilyJoin]);

  const handleApproveFamilyJoinRequest = useCallback(
    async (req: FamilyJoinRequest) => {
      if (!cloudFamilyRoom || !cloudUser || cloudFamilyRoom.ownerId !== cloudUser.uid) return;
      const approvedProfile = await approveCloudFamilyJoinRequest(
        cloudFamilyRoom,
        req,
        state.language
      );
      const nowIso = new Date().toISOString();
      setCloudFamilyRoom((prev) => {
        if (!prev || prev.roomId !== cloudFamilyRoom.roomId) return prev;
        const nextIds = prev.memberIds.includes(req.uid)
          ? prev.memberIds
          : [...prev.memberIds, req.uid];
        return {
          ...prev,
          memberIds: nextIds,
          members: {
            ...(prev.members || {}),
            [req.uid]: approvedProfile,
          },
          updatedAt: nowIso,
        };
      });
      setPendingFamilyJoinRequests((prev) => prev.filter((item) => item.uid !== req.uid));
      showActionToast(
        state.language === 'en'
          ? `Approved ${approvedProfile.displayName}`
          : `อนุมัติ "${approvedProfile.displayName}" เข้าบ้านแล้ว`,
        state.language === 'en'
          ? 'They are now listed in Home Members.'
          : 'ย้ายเข้าสู่รายชื่อสมาชิกในบ้านเรียบร้อยแล้ว'
      );
    },
    [cloudFamilyRoom, cloudUser, showActionToast, state.language]
  );

  const handleRejectFamilyJoinRequest = useCallback(
    async (req: FamilyJoinRequest) => {
      if (!cloudFamilyRoom || !cloudUser || cloudFamilyRoom.ownerId !== cloudUser.uid) return;
      await rejectCloudFamilyJoinRequest(cloudFamilyRoom.roomId, req.uid);
      setPendingFamilyJoinRequests((prev) => prev.filter((item) => item.uid !== req.uid));
      showActionToast(
        state.language === 'en' ? 'Join request declined' : 'ปฏิเสธคำขอเข้าร่วมแล้ว',
        req.displayName
      );
    },
    [cloudFamilyRoom, cloudUser, showActionToast, state.language]
  );

  const handleLeaveFamilyRoom = useCallback(async () => {
    skipFamilyAutoDiscoverRef.current = true;
    if (isFamilyCloudMode && cloudFamilyRoom && cloudUser) {
      await leaveCloudFamilyRoom(cloudFamilyRoom, cloudUser.uid);
      setCloudFamilyRoom(null);
      setPendingFamilyJoinRequests([]);
      setFamilyRoomLink(undefined, undefined);
    } else {
      setLocalFamilyRoom(null);
    }
    showActionToast(
      state.language === 'en' ? 'Left family home' : 'ออกจากบ้านครอบครัวแล้ว'
    );
  }, [cloudFamilyRoom, cloudUser, isFamilyCloudMode, setFamilyRoomLink, setLocalFamilyRoom, showActionToast, state.language]);

  const handleRenameFamilyRoom = useCallback(
    async (nextRoomName: string) => {
      if (!activeFamilyRoom) return;
      const cleanName = nextRoomName.trim().slice(0, 80);
      if (!cleanName || cleanName === activeFamilyRoom.roomName) return;
      const nowIso = new Date().toISOString();
      if (isFamilyCloudMode && cloudFamilyRoom) {
        setCloudFamilyRoom({ ...cloudFamilyRoom, roomName: cleanName, updatedAt: nowIso });
        await persistCloudRoomExtras(
          cloudFamilyRoom.roomId,
          { roomName: cleanName },
          state.language
        );
      } else {
        setLocalFamilyRoom({ ...activeFamilyRoom, roomName: cleanName, updatedAt: nowIso });
      }
      showActionToast(
        state.language === 'en' ? 'Home name updated' : 'เปลี่ยนชื่อบ้านครอบครัวแล้ว',
        cleanName
      );
    },
    [
      activeFamilyRoom,
      cloudFamilyRoom,
      isFamilyCloudMode,
      setLocalFamilyRoom,
      showActionToast,
      state.language,
    ]
  );

  const handleRemoveFamilyMember = useCallback(
    async (targetUid: string) => {
      if (!activeFamilyRoom || !targetUid || targetUid === activeFamilyRoom.ownerId) return;
      const targetName =
        activeFamilyRoom.members?.[targetUid]?.displayName ||
        (state.language === 'en' ? 'Member' : 'สมาชิก');
      const nowIso = new Date().toISOString();

      if (isFamilyCloudMode && cloudFamilyRoom && cloudUser) {
        if (cloudFamilyRoom.ownerId !== cloudUser.uid) return;
        await removeCloudFamilyMember(cloudFamilyRoom, targetUid, state.language);
        setCloudFamilyRoom((prev) => {
          if (!prev || prev.roomId !== cloudFamilyRoom.roomId) return prev;
          const nextMembers = { ...(prev.members || {}) };
          delete nextMembers[targetUid];
          return {
            ...prev,
            memberIds: (prev.memberIds || []).filter((id) => id !== targetUid),
            members: nextMembers,
            updatedAt: nowIso,
          };
        });
      } else {
        setLocalFamilyRoom((prev) => {
          if (!prev) return prev;
          const nextMembers = { ...(prev.members || {}) };
          delete nextMembers[targetUid];
          return {
            ...prev,
            memberIds: (prev.memberIds || []).filter((id) => id !== targetUid),
            members: nextMembers,
            updatedAt: nowIso,
          };
        });
      }
      showActionToast(
        state.language === 'en'
          ? `Removed ${targetName} from home`
          : `ลบ "${targetName}" ออกจากบ้านแล้ว`
      );
    },
    [
      activeFamilyRoom,
      cloudFamilyRoom,
      cloudUser,
      isFamilyCloudMode,
      setLocalFamilyRoom,
      showActionToast,
      state.language,
    ]
  );

  const handleAddLocalFamilyMember = useCallback(
    (name: string, emoji: string) => {
      if (activeFamilyRoom && getApprovedFamilyMemberCount(activeFamilyRoom) >= MAX_FAMILY_MEMBERS) {
        showActionToast(
          state.language === 'en'
            ? `Home is full (${MAX_FAMILY_MEMBERS}/${MAX_FAMILY_MEMBERS})`
            : `สมาชิกครบ ${MAX_FAMILY_MEMBERS}/${MAX_FAMILY_MEMBERS} คนแล้ว`
        );
        return;
      }
      const nowIso = new Date().toISOString();
      const memberUid = `local_mem_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
      const newMember: FamilyMemberProfile = {
        uid: memberUid,
        displayName: name.trim().slice(0, 60),
        avatarEmoji: emoji || '🦊',
        role: 'member',
        status: 'approved',
        joinedAt: nowIso,
        todayDate: getLogicalTodayKey(state.customDayStart),
        todayMoodScore: 4,
        todayMoodLabel: state.language === 'en' ? 'Calm & Happy' : 'สบายใจ',
        privacy: { ...DEFAULT_FAMILY_PRIVACY },
        lastActiveAt: nowIso,
      };
      setLocalFamilyRoom((prev) => {
        if (!prev || getApprovedFamilyMemberCount(prev) >= MAX_FAMILY_MEMBERS) return prev;
        return {
          ...prev,
          memberIds: [...prev.memberIds, memberUid],
          members: { ...prev.members, [memberUid]: newMember },
          updatedAt: nowIso,
        };
      });
      showActionToast(
        state.language === 'en' ? `Added ${name} to your home` : `เพิ่ม "${name}" เข้าบ้านเรียบร้อยแล้ว`
      );
    },
    [activeFamilyRoom, setLocalFamilyRoom, showActionToast, state.customDayStart, state.language]
  );

  const handleLogFamilyGoalProgress = useCallback(
    async (goalId: string, delta: number, asMemberUid?: string) => {
      if (!activeFamilyRoom) return;
      const contributorUid = asMemberUid || effectiveFamilyUid;
      const contributorName =
        activeFamilyRoom.members?.[contributorUid]?.displayName ||
        state.userName ||
        (state.language === 'en' ? 'Family Member' : 'สมาชิกบ้าน');
      const todayKey = getLogicalTodayKey(state.customDayStart);
      // Family goal cats may duplicate members' personal cat breeds — only avoid other active family goals' coats
      const existingUnlockedCoats: CatCoat[] = [
        ...(activeFamilyRoom.sharedGoals || [])
          .filter((g) => g.id !== goalId && g.currentTotal > 0 && g.catCoat)
          .map((g) => g.catCoat),
      ];
      const { nextRoom, justCompletedGoal, justCompletedPeriod, justRevealedGoal, newlyUnlockedCats } =
        applyCoopGoalCheckIn(
          activeFamilyRoom,
          goalId,
          contributorUid,
          contributorName,
          delta,
          existingUnlockedCoats,
          todayKey,
          state.language
        );

      if (delta > 0) {
        restoreGoalReminderToday(`family:${goalId}`, todayKey);
      }

      if (isFamilyCloudMode && cloudFamilyRoom) {
        setCloudFamilyRoom(nextRoom);
        const committed = await transactCloudRoomExtras(
          cloudFamilyRoom.roomId,
          (currentRoom) => {
            const txResult = applyCoopGoalCheckIn(
              currentRoom,
              goalId,
              contributorUid,
              contributorName,
              delta,
              existingUnlockedCoats,
              todayKey,
              state.language
            );
            return {
              sharedGoals: txResult.nextRoom.sharedGoals,
              completedGoalsCount: txResult.nextRoom.completedGoalsCount,
              totalCoopCheckIns: txResult.nextRoom.totalCoopCheckIns,
              unlockedFamilySecretCats: txResult.nextRoom.unlockedFamilySecretCats,
              coopStats: txResult.nextRoom.coopStats,
            };
          },
          state.language
        );
        if (committed) {
          setCloudFamilyRoom(committed);
        }
      } else {
        setLocalFamilyRoom(nextRoom);
      }

      if (justRevealedGoal) {
        setRecentlyRevealedFamilyGoal(justRevealedGoal);
      }

      if (newlyUnlockedCats.length > 0) {
        unlockFamilySecretCats(newlyUnlockedCats);
      }

      const targetGoal = nextRoom.sharedGoals.find((g) => g.id === goalId);
      if (delta <= 0) {
        if (targetGoal && delta < 0) {
          showActionToast(
            state.language === 'en'
              ? `Adjusted family goal ${delta} ${targetGoal.unit}`
              : `ปรับลดยอดเป้าหมายครอบครัว ${delta} ${targetGoal.unit}`,
            targetGoal.title
          );
        }
        return;
      }

      const freqMultiplier =
        targetGoal?.trackingMode === 'periodic' && targetGoal.frequency === 'monthly'
          ? 2.2
          : targetGoal?.trackingMode === 'periodic' && targetGoal.frequency === 'weekly'
          ? 1.6
          : targetGoal?.trackingMode === 'cumulative'
          ? 1.3
          : 1;
      const baseTreats = justCompletedGoal
        ? Math.round(32 * freqMultiplier)
        : justCompletedPeriod
        ? Math.round(22 * freqMultiplier)
        : Math.round(12 * freqMultiplier);
      const baseXp = justCompletedGoal
        ? Math.round(38 * freqMultiplier)
        : justCompletedPeriod
        ? Math.round(25 * freqMultiplier)
        : Math.round(15 * freqMultiplier);
      const treatsEarned = Math.max(12, baseTreats);
      awardCoopGoalTreats(treatsEarned);
      const xpEarned = Math.max(15, baseXp);
      awardCatTaskXp(xpEarned);
      if (targetGoal) {
        setFamilyParkCelebration({
          id: Date.now(),
          actorName: contributorName,
          goalTitle: targetGoal.title,
          delta,
          unit: targetGoal.unit,
          treatsEarned,
          xpEarned,
          justCompleted: Boolean(justCompletedGoal),
          timestamp: Date.now(),
        });
      }
      if (justCompletedGoal) {
        showActionToast(
          state.language === 'en'
            ? `🎉 Completed "${justCompletedGoal.title}" together! (+${treatsEarned} treats · +${xpEarned} Bond)`
            : `🎉 ช่วยกันทำ "${justCompletedGoal.title}" สำเร็จแล้ว! (+${treatsEarned} ขนม · +${xpEarned} แต้มความผูกพัน)`,
          newlyUnlockedCats.length > 0
            ? state.language === 'en'
              ? 'A Family Secret Cat has arrived in your Cat Park!'
              : 'ปลดล็อกน้องแมวซีเคร็ตสายพันธุ์ครอบครัวเข้าสวนแมวแล้ว!'
            : state.language === 'en'
            ? 'Family care days & park hearts updated!'
            : 'อัปเดตวันดูแลร่วมกันและส่งหัวใจไปสวนแมวส่วนกลางแล้ว!'
        );
      } else if (targetGoal) {
        showActionToast(
          state.language === 'en'
            ? `Logged +${delta} ${targetGoal.unit} (+${treatsEarned} treats · +${xpEarned} Bond)`
            : `บันทึกเป้าหมายครอบครัว +${delta} ${targetGoal.unit} (+${treatsEarned} ขนม · +${xpEarned} แต้มความผูกพัน)`,
          targetGoal.title
        );
      }
    },
    [
      activeFamilyRoom,
      awardCatTaskXp,
      awardCoopGoalTreats,
      cloudFamilyRoom,
      effectiveFamilyUid,
      isFamilyCloudMode,
      restoreGoalReminderToday,
      setLocalFamilyRoom,
      showActionToast,
      state.cats,
      state.customDayStart,
      state.language,
      state.userName,
      unlockFamilySecretCats,
    ]
  );

  const handleSendFamilyCheer = useCallback(
    async (input: {
      emoji: string;
      message: string;
      type?: 'hug' | 'cheer';
      toUid?: string;
      toName?: string;
      goalTitle?: string;
      fromUid?: string;
      fromName?: string;
    }) => {
      const latestRoom = activeFamilyRoomRef.current || activeFamilyRoom;
      if (!latestRoom) return;
      const senderUid = input.fromUid || effectiveFamilyUid;
      const senderName =
        input.fromName ||
        latestRoom.members?.[senderUid]?.displayName ||
        state.userName ||
        (state.language === 'en' ? 'Family Member' : 'สมาชิกบ้าน');
      const inferredType: 'hug' | 'cheer' =
        input.type || (input.emoji === '🫂' || input.emoji === '🤍' ? 'hug' : 'cheer');
      const { nextRoom, cheer } = applyFamilyCheer(
        latestRoom,
        {
          fromUid: senderUid,
          fromName: senderName,
          toUid: input.toUid,
          toName: input.toName,
          goalTitle: input.goalTitle,
          type: inferredType,
          emoji: input.emoji,
          message: input.message,
        },
        state.language
      );

      // Mark our own outgoing cheer as seen so sender never gets a self-notification
      markFamilyCheersSeen([cheer.id]);

      const activeCloud = cloudFamilyRoomRef.current || cloudFamilyRoom;
      if (isFamilyCloudModeRef.current && activeCloud) {
        // Optimistic update for instant feedback + atomic Firestore transaction so concurrent hugs never overwrite
        setCloudFamilyRoom(nextRoom);
        try {
          const committed = await transactCloudRoomExtras(activeCloud.roomId, (currentRoom) => {
            const liveCheers = (currentRoom.cheers || []).filter((c) => c.id !== cheer.id);
            return {
              cheers: [cheer, ...liveCheers].slice(0, 50),
              totalCheersSent: (currentRoom.totalCheersSent || 0) + 1,
            };
          });
          if (committed) {
            setCloudFamilyRoom(committed);
          }
        } catch {
          showActionToast(
            state.language === 'en'
              ? 'Could not sync hug right now'
              : 'ส่งกำลังใจไปคลาวด์ไม่สำเร็จในขณะนี้',
            state.language === 'en'
              ? 'Please check your connection and try again.'
              : 'กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองแตะส่งอีกครั้ง'
          );
          return;
        }
      } else {
        setLocalFamilyRoom(nextRoom);
      }

      const targetLabel = input.toName ? ` ${input.toName}` : '';
      showActionToast(
        state.language === 'en'
          ? `${input.emoji} Sent warm ${inferredType === 'hug' ? 'hug' : 'cheer'}${targetLabel ? ` to${targetLabel}` : ''}!`
          : `${input.emoji} ส่ง${inferredType === 'hug' ? 'กอด' : 'กำลังใจ'}ให้${targetLabel || 'คนในบ้าน'}แล้ว!`,
        input.message
      );
    },
    [
      activeFamilyRoom,
      cloudFamilyRoom,
      effectiveFamilyUid,
      markFamilyCheersSeen,
      setCloudFamilyRoom,
      setLocalFamilyRoom,
      showActionToast,
      state.language,
      state.userName,
    ]
  );

  const handleAddFamilyCalendarItem = useCallback(
    async (item: { title: string; date: string; time?: string }) => {
      if (!activeFamilyRoom) return;
      const authorName =
        activeFamilyRoom.members?.[effectiveFamilyUid]?.displayName ||
        state.userName ||
        (state.language === 'en' ? 'Family Member' : 'สมาชิกบ้าน');
      const newEvent: FamilyCalendarItem = {
        id: `fcal_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        title: item.title.trim().slice(0, 100),
        date: item.date,
        time: item.time?.trim() || undefined,
        addedByName: authorName,
        createdAt: new Date().toISOString(),
      };
      const nextItems = [newEvent, ...(activeFamilyRoom.sharedCalendarItems || [])].slice(0, 60);
      if (isFamilyCloudMode && cloudFamilyRoom) {
        const nowIso = new Date().toISOString();
        setCloudFamilyRoom((prev) =>
          prev ? { ...prev, sharedCalendarItems: nextItems, updatedAt: nowIso } : prev
        );
        await transactCloudRoomExtras(cloudFamilyRoom.roomId, (currentRoom) => {
          const liveItems = (currentRoom.sharedCalendarItems || []).filter(
            (e) => e.id !== newEvent.id
          );
          return { sharedCalendarItems: [newEvent, ...liveItems].slice(0, 60) };
        });
      } else {
        setLocalFamilyRoom((prev) =>
          prev
            ? { ...prev, sharedCalendarItems: nextItems, updatedAt: new Date().toISOString() }
            : prev
        );
      }
      showActionToast(
        state.language === 'en' ? 'Added family event' : 'เพิ่มนัดหมายครอบครัวแล้ว',
        newEvent.title
      );
    },
    [activeFamilyRoom, cloudFamilyRoom, effectiveFamilyUid, isFamilyCloudMode, setCloudFamilyRoom, setLocalFamilyRoom, showActionToast, state.language, state.userName]
  );

  const handleDeleteFamilyCalendarItem = useCallback(
    async (itemId: string) => {
      if (!activeFamilyRoom) return;
      const nextItems = (activeFamilyRoom.sharedCalendarItems || []).filter((e) => e.id !== itemId);
      if (isFamilyCloudMode && cloudFamilyRoom) {
        const nowIso = new Date().toISOString();
        setCloudFamilyRoom((prev) =>
          prev ? { ...prev, sharedCalendarItems: nextItems, updatedAt: nowIso } : prev
        );
        await transactCloudRoomExtras(cloudFamilyRoom.roomId, (currentRoom) => {
          const liveItems = currentRoom.sharedCalendarItems || [];
          const filtered = liveItems.filter((e) => e.id !== itemId);
          return filtered.length !== liveItems.length ? { sharedCalendarItems: filtered } : null;
        });
      } else {
        setLocalFamilyRoom((prev) =>
          prev
            ? { ...prev, sharedCalendarItems: nextItems, updatedAt: new Date().toISOString() }
            : prev
        );
      }
    },
    [activeFamilyRoom, cloudFamilyRoom, isFamilyCloudMode, setCloudFamilyRoom, setLocalFamilyRoom]
  );

  const handleAddFamilyHouseItem = useCallback(
    async (item: { title: string; kind: 'shopping' | 'meal' }) => {
      if (!activeFamilyRoom) return;
      const cleanTitle = item.title.trim().slice(0, 100);
      if (!cleanTitle) return;
      const normTitle = cleanTitle.toLowerCase();
      const existingList = activeFamilyRoom.sharedHouseList || [];
      // Deduplicate: avoid adding duplicate unchecked shared item with the same title & kind
      if (
        existingList.some(
          (it) => !it.checked && it.kind === item.kind && it.title.trim().toLowerCase() === normTitle
        )
      ) {
        return;
      }
      const authorName = resolveShortFamilyMemberName(
        activeFamilyRoom,
        effectiveFamilyUid,
        state.userName
      );
      const nowIso = new Date().toISOString();
      const newItem: FamilyHouseListItem = {
        id: `fhouse_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        title: cleanTitle,
        kind: item.kind,
        checked: false,
        ...(authorName ? { addedByName: authorName, createdByName: authorName } : {}),
        createdAt: nowIso,
      };
      const nextList = [newItem, ...existingList].slice(0, 80);
      if (isFamilyCloudMode && cloudFamilyRoom) {
        setCloudFamilyRoom((prev) =>
          prev ? { ...prev, sharedHouseList: nextList, updatedAt: nowIso } : prev
        );
        await transactCloudRoomExtras(cloudFamilyRoom.roomId, (currentRoom) => {
          const liveList = currentRoom.sharedHouseList || [];
          const alreadyOnServer = liveList.some(
            (it) =>
              it.id === newItem.id ||
              (!it.checked &&
                it.kind === item.kind &&
                it.title.trim().toLowerCase() === normTitle)
          );
          if (alreadyOnServer) return null;
          return { sharedHouseList: [newItem, ...liveList].slice(0, 80) };
        });
      } else {
        setLocalFamilyRoom((prev) =>
          prev ? { ...prev, sharedHouseList: nextList, updatedAt: nowIso } : prev
        );
      }
    },
    [
      activeFamilyRoom,
      cloudFamilyRoom,
      effectiveFamilyUid,
      isFamilyCloudMode,
      resolveShortFamilyMemberName,
      setCloudFamilyRoom,
      setLocalFamilyRoom,
      state.userName,
    ]
  );

  const handleToggleFamilyHouseItem = useCallback(
    async (itemId: string) => {
      if (!activeFamilyRoom) return;
      const targetHouseItem = (activeFamilyRoom.sharedHouseList || []).find(
        (it) => it.id === itemId
      );
      if (!targetHouseItem) return;
      const nowIso = new Date().toISOString();
      const actorName = resolveShortFamilyMemberName(
        activeFamilyRoom,
        effectiveFamilyUid,
        state.userName
      );
      const desiredChecked = !targetHouseItem.checked;
      const applyToggleToList = (list: FamilyHouseListItem[]) =>
        list.map((it) => {
          if (it.id !== itemId) return it;
          if (desiredChecked) {
            return {
              ...it,
              checked: true,
              ...(actorName ? { checkedByName: actorName } : {}),
              checkedAt: nowIso,
            };
          }
          const { checkedByName: _ignoredChecker, checkedAt: _ignoredAt, ...rest } = it;
          return { ...rest, checked: false };
        });
      const nextList = applyToggleToList(activeFamilyRoom.sharedHouseList || []);
      if (isFamilyCloudMode && cloudFamilyRoom) {
        setCloudFamilyRoom((prev) =>
          prev ? { ...prev, sharedHouseList: nextList, updatedAt: nowIso } : prev
        );
        await transactCloudRoomExtras(cloudFamilyRoom.roomId, (currentRoom) => {
          const liveList = currentRoom.sharedHouseList || [];
          if (!liveList.some((it) => it.id === itemId)) return null;
          return { sharedHouseList: applyToggleToList(liveList) };
        });
      } else {
        setLocalFamilyRoom((prev) =>
          prev ? { ...prev, sharedHouseList: nextList, updatedAt: nowIso } : prev
        );
      }
      // Clean up any legacy local mirrored copies in state.shoppingList so they never drift out of sync
      if (targetHouseItem.kind === 'shopping') {
        const legacyCopies = (state.shoppingList || []).filter(
          (s) =>
            s.scope === 'family' &&
            (s.familyHouseItemId === itemId ||
              s.name.trim().toLowerCase() === targetHouseItem.title.trim().toLowerCase())
        );
        legacyCopies.forEach((copy) => deleteShoppingItem(copy.id));
      }
    },
    [
      activeFamilyRoom,
      cloudFamilyRoom,
      effectiveFamilyUid,
      isFamilyCloudMode,
      resolveShortFamilyMemberName,
      setCloudFamilyRoom,
      setLocalFamilyRoom,
      state.userName,
      state.shoppingList,
      deleteShoppingItem,
    ]
  );

  const handleDeleteFamilyHouseItem = useCallback(
    async (itemId: string) => {
      if (!activeFamilyRoom) return;
      const targetHouseItem = (activeFamilyRoom.sharedHouseList || []).find(
        (it) => it.id === itemId
      );
      const nowIso = new Date().toISOString();
      const nextList = (activeFamilyRoom.sharedHouseList || []).filter((it) => it.id !== itemId);
      if (isFamilyCloudMode && cloudFamilyRoom) {
        setCloudFamilyRoom((prev) =>
          prev ? { ...prev, sharedHouseList: nextList, updatedAt: nowIso } : prev
        );
        await transactCloudRoomExtras(cloudFamilyRoom.roomId, (currentRoom) => {
          const liveList = currentRoom.sharedHouseList || [];
          const filtered = liveList.filter((it) => it.id !== itemId);
          return filtered.length !== liveList.length ? { sharedHouseList: filtered } : null;
        });
      } else {
        setLocalFamilyRoom((prev) =>
          prev ? { ...prev, sharedHouseList: nextList, updatedAt: nowIso } : prev
        );
      }
      if (targetHouseItem?.kind === 'shopping') {
        const legacyCopies = (state.shoppingList || []).filter(
          (s) =>
            s.scope === 'family' &&
            (s.familyHouseItemId === itemId ||
              s.name.trim().toLowerCase() === targetHouseItem.title.trim().toLowerCase())
        );
        legacyCopies.forEach((copy) => deleteShoppingItem(copy.id));
      }
    },
    [
      activeFamilyRoom,
      cloudFamilyRoom,
      isFamilyCloudMode,
      setCloudFamilyRoom,
      setLocalFamilyRoom,
      state.shoppingList,
      deleteShoppingItem,
    ]
  );

  // Unified Shopping List actions: Single Source of Truth
  // - Family scope (when activeFamilyRoom exists) lives exclusively in activeFamilyRoom.sharedHouseList
  // - Personal scope lives in state.shoppingList
  const handleUnifiedAddShoppingItem = useCallback(
    (item: Parameters<typeof addShoppingItem>[0]) => {
      const cleanName = item.name.trim().slice(0, 100);
      if (!cleanName) return;
      if (item.scope === 'family' && activeFamilyRoom) {
        const existingList = activeFamilyRoom.sharedHouseList || [];
        const normName = cleanName.toLowerCase();
        const alreadyExists = existingList.some(
          (it) => !it.checked && it.kind === 'shopping' && it.title.trim().toLowerCase() === normName
        );
        if (!alreadyExists) {
          const authorName = resolveShortFamilyMemberName(
            activeFamilyRoom,
            effectiveFamilyUid,
            state.userName
          );
          const nowIso = new Date().toISOString();
          const checkedNow = Boolean(
            item.logExpenseNow && item.estimatedPrice && item.estimatedPrice > 0
          );
          const familyHouseItemId =
            item.familyHouseItemId ||
            `fhouse_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
          const newHouseItem: FamilyHouseListItem = {
            id: familyHouseItemId,
            title: cleanName,
            kind: 'shopping',
            checked: checkedNow,
            ...(authorName ? { addedByName: authorName, createdByName: authorName } : {}),
            ...(checkedNow && authorName ? { checkedByName: authorName } : {}),
            ...(checkedNow ? { checkedAt: nowIso } : {}),
            createdAt: nowIso,
          };
          const nextList = [newHouseItem, ...existingList].slice(0, 80);
          if (isFamilyCloudMode && cloudFamilyRoom) {
            setCloudFamilyRoom((prev) =>
              prev ? { ...prev, sharedHouseList: nextList, updatedAt: nowIso } : prev
            );
            void transactCloudRoomExtras(cloudFamilyRoom.roomId, (currentRoom) => {
              const liveList = currentRoom.sharedHouseList || [];
              const alreadyOnServer = liveList.some(
                (it) =>
                  it.id === newHouseItem.id ||
                  (!it.checked &&
                    it.kind === 'shopping' &&
                    it.title.trim().toLowerCase() === normName)
              );
              if (alreadyOnServer) return null;
              return { sharedHouseList: [newHouseItem, ...liveList].slice(0, 80) };
            }).catch(() => {});
          } else {
            setLocalFamilyRoom((prev) =>
              prev ? { ...prev, sharedHouseList: nextList, updatedAt: nowIso } : prev
            );
          }
        }
        if (item.logExpenseNow && item.estimatedPrice && item.estimatedPrice > 0) {
          addTransaction({
            date: getLogicalTodayKey(state.customDayStart),
            type: 'expense',
            amount: item.estimatedPrice,
            category: item.expenseCategory || 'ของใช้ในบ้าน',
            note: cleanName,
          });
        }
        return;
      }
      return addShoppingItem(item);
    },
    [
      activeFamilyRoom,
      cloudFamilyRoom,
      effectiveFamilyUid,
      isFamilyCloudMode,
      resolveShortFamilyMemberName,
      setCloudFamilyRoom,
      setLocalFamilyRoom,
      state.userName,
      state.customDayStart,
      addShoppingItem,
      addTransaction,
    ]
  );

  const handleUnifiedToggleShoppingItem = useCallback(
    (itemId: string) => {
      if (activeFamilyRoom) {
        const directHouseItem = (activeFamilyRoom.sharedHouseList || []).find(
          (it) => it.id === itemId
        );
        if (directHouseItem) {
          void handleToggleFamilyHouseItem(itemId);
          return;
        }
      }
      const target = (state.shoppingList || []).find((s) => s.id === itemId);
      toggleShoppingItem(itemId);
      if (target?.scope === 'family' && activeFamilyRoom) {
        const nextChecked = !target.checked;
        const houseList = activeFamilyRoom.sharedHouseList || [];
        const matchedIdx = houseList.findIndex(
          (it) =>
            it.kind === 'shopping' &&
            ((target.familyHouseItemId && it.id === target.familyHouseItemId) ||
              it.title.trim().toLowerCase() === target.name.trim().toLowerCase())
        );
        if (matchedIdx >= 0) {
          const nowIso = new Date().toISOString();
          const actorName = resolveShortFamilyMemberName(
            activeFamilyRoom,
            effectiveFamilyUid,
            state.userName
          );
          const nextList = houseList.map((it, idx) => {
            if (idx !== matchedIdx) return it;
            if (nextChecked) {
              return {
                ...it,
                checked: true,
                ...(actorName ? { checkedByName: actorName } : {}),
                checkedAt: nowIso,
              };
            }
            const { checkedByName: _ignoredChecker, checkedAt: _ignoredAt, ...rest } = it;
            return { ...rest, checked: false };
          });
          if (isFamilyCloudMode && cloudFamilyRoom) {
            setCloudFamilyRoom((prev) =>
              prev ? { ...prev, sharedHouseList: nextList, updatedAt: nowIso } : prev
            );
            void transactCloudRoomExtras(cloudFamilyRoom.roomId, (currentRoom) => {
              const liveList = currentRoom.sharedHouseList || [];
              let txChanged = false;
              const updatedList = liveList.map((it) => {
                const isMatch =
                  it.kind === 'shopping' &&
                  ((target.familyHouseItemId && it.id === target.familyHouseItemId) ||
                    it.title.trim().toLowerCase() === target.name.trim().toLowerCase());
                if (!isMatch) return it;
                txChanged = true;
                if (nextChecked) {
                  return {
                    ...it,
                    checked: true,
                    ...(actorName ? { checkedByName: actorName } : {}),
                    checkedAt: nowIso,
                  };
                }
                const { checkedByName: _ignoredChecker, checkedAt: _ignoredAt, ...rest } = it;
                return { ...rest, checked: false };
              });
              return txChanged ? { sharedHouseList: updatedList } : null;
            }).catch(() => {});
          } else {
            setLocalFamilyRoom((prev) =>
              prev ? { ...prev, sharedHouseList: nextList, updatedAt: nowIso } : prev
            );
          }
        }
      }
    },
    [
      state.shoppingList,
      state.userName,
      toggleShoppingItem,
      activeFamilyRoom,
      cloudFamilyRoom,
      effectiveFamilyUid,
      isFamilyCloudMode,
      resolveShortFamilyMemberName,
      setCloudFamilyRoom,
      setLocalFamilyRoom,
      handleToggleFamilyHouseItem,
    ]
  );

  const handleUnifiedDeleteShoppingItem = useCallback(
    (itemId: string) => {
      if (activeFamilyRoom) {
        const directHouseItem = (activeFamilyRoom.sharedHouseList || []).find(
          (it) => it.id === itemId
        );
        if (directHouseItem) {
          void handleDeleteFamilyHouseItem(itemId);
          return;
        }
      }
      const target = (state.shoppingList || []).find((s) => s.id === itemId);
      deleteShoppingItem(itemId);
      if (target?.scope === 'family' && activeFamilyRoom) {
        const houseList = activeFamilyRoom.sharedHouseList || [];
        const nextList = houseList.filter(
          (it) =>
            !(
              it.kind === 'shopping' &&
              ((target.familyHouseItemId && it.id === target.familyHouseItemId) ||
                it.title.trim().toLowerCase() === target.name.trim().toLowerCase())
            )
        );
        if (nextList.length !== houseList.length) {
          const nowIso = new Date().toISOString();
          if (isFamilyCloudMode && cloudFamilyRoom) {
            setCloudFamilyRoom((prev) =>
              prev ? { ...prev, sharedHouseList: nextList, updatedAt: nowIso } : prev
            );
            void transactCloudRoomExtras(cloudFamilyRoom.roomId, (currentRoom) => {
              const liveList = currentRoom.sharedHouseList || [];
              const filtered = liveList.filter(
                (it) =>
                  !(
                    it.kind === 'shopping' &&
                    ((target.familyHouseItemId && it.id === target.familyHouseItemId) ||
                      it.title.trim().toLowerCase() === target.name.trim().toLowerCase())
                  )
              );
              return filtered.length !== liveList.length ? { sharedHouseList: filtered } : null;
            }).catch(() => {});
          } else {
            setLocalFamilyRoom((prev) =>
              prev ? { ...prev, sharedHouseList: nextList, updatedAt: nowIso } : prev
            );
          }
        }
      }
    },
    [
      state.shoppingList,
      deleteShoppingItem,
      activeFamilyRoom,
      cloudFamilyRoom,
      isFamilyCloudMode,
      setCloudFamilyRoom,
      setLocalFamilyRoom,
      handleDeleteFamilyHouseItem,
    ]
  );

  const handleUnifiedClearCheckedShoppingItems = useCallback(() => {
    clearCheckedShoppingItems();
    const shareFamilyCalList = effectiveFamilyPrivacy.shareFamilyCalendarAndList !== false;
    if (activeFamilyRoom && shareFamilyCalList) {
      const houseList = activeFamilyRoom.sharedHouseList || [];
      const nextList = houseList.filter((it) => !it.checked);
      if (nextList.length !== houseList.length) {
        const nowIso = new Date().toISOString();
        if (isFamilyCloudMode && cloudFamilyRoom) {
          setCloudFamilyRoom((prev) =>
            prev ? { ...prev, sharedHouseList: nextList, updatedAt: nowIso } : prev
          );
          void transactCloudRoomExtras(cloudFamilyRoom.roomId, (currentRoom) => {
            const liveList = currentRoom.sharedHouseList || [];
            const filtered = liveList.filter((it) => !it.checked);
            return filtered.length !== liveList.length ? { sharedHouseList: filtered } : null;
          }).catch(() => {});
        } else {
          setLocalFamilyRoom((prev) =>
            prev ? { ...prev, sharedHouseList: nextList, updatedAt: nowIso } : prev
          );
        }
      }
    }
  }, [
    clearCheckedShoppingItems,
    effectiveFamilyPrivacy.shareFamilyCalendarAndList,
    activeFamilyRoom,
    cloudFamilyRoom,
    isFamilyCloudMode,
    setCloudFamilyRoom,
    setLocalFamilyRoom,
  ]);

  const handleCareFamilyCat = useCallback(
    async (secretId: SecretCatId, action: 'pet' | 'treat' | 'play', portion?: FeedPortionType) => {
      if (!activeFamilyRoom) return;
      const portionItem = action === 'treat' && portion ? FOOD_PORTIONS[portion] : null;
      const treatCost = portionItem ? portionItem.cost : FAMILY_PARK_TREAT_COST;
      const careOptions = portionItem
        ? {
            xpGain: portionItem.xpGain,
            treatUnits:
              portion === 'feast' ? 5 : portion === 'meal' ? 3 : portion === 'treat' ? 2 : 1,
          }
        : undefined;
      const memberName =
        activeFamilyRoom.members?.[effectiveFamilyUid]?.displayName ||
        state.userName ||
        (state.language === 'en' ? 'Family Member' : 'สมาชิกบ้าน');
      const matchedCat = state.cats.find((c) => c.secretId === secretId && c.unlocked);
      if (action === 'treat') {
        if ((state.sharedTreats ?? 0) < treatCost) {
          showActionToast(
            state.language === 'en'
              ? `Need ${treatCost} shared treats`
              : `ต้องใช้ขนมส่วนกลาง ${treatCost} ชิ้น`,
            state.language === 'en'
              ? 'Log a family goal check-in to earn more treats!'
              : 'บันทึกความคืบหน้าเป้าหมายร่วมเพื่อสะสมขนมเพิ่มได้เลย'
          );
          return;
        }
        spendSharedTreats(treatCost);
      } else if (action === 'play' && matchedCat) {
        playWithCat(matchedCat.id);
      } else if (matchedCat) {
        petCat(matchedCat.id);
      }

      const nextRoom = applySharedFamilyCatCare(
        activeFamilyRoom,
        secretId,
        action,
        memberName,
        state.language,
        careOptions
      );
      if (isFamilyCloudMode && cloudFamilyRoom) {
        setCloudFamilyRoom(nextRoom);
        await transactCloudRoomExtras(
          cloudFamilyRoom.roomId,
          (currentRoom) => {
            const txNext = applySharedFamilyCatCare(
              currentRoom,
              secretId,
              action,
              memberName,
              state.language,
              careOptions
            );
            return { coopStats: txNext.coopStats };
          },
          state.language
        );
      } else {
        setLocalFamilyRoom(nextRoom);
      }

      showActionToast(
        action === 'treat'
          ? state.language === 'en'
            ? `🐟 Shared a treat with your family cat (-${treatCost} treats)`
            : `🐟 ป้อนขนมให้น้องแมวครอบครัวแล้ว (-${treatCost} ขนมส่วนกลาง)`
          : action === 'play'
          ? state.language === 'en'
            ? '🪶 Played Feather Wand with your family cat!'
            : '🪶 เล่นไม้ตกแมวกับน้องแมวครอบครัวแล้ว!'
          : state.language === 'en'
          ? '🤍 Petted your family cat together!'
          : '🤍 ลูบหัวน้องแมวครอบครัวด้วยกันแล้ว!'
      );
    },
    [
      activeFamilyRoom,
      cloudFamilyRoom,
      effectiveFamilyUid,
      isFamilyCloudMode,
      petCat,
      playWithCat,
      setLocalFamilyRoom,
      showActionToast,
      spendSharedTreats,
      state.cats,
      state.language,
      state.sharedTreats,
      state.userName,
    ]
  );

  const handleCareFamilyGoalCat = useCallback(
    async (goalId: string, action: 'pet' | 'treat' | 'play', portion?: FeedPortionType) => {
      if (!activeFamilyRoom) return;
      const targetGoal = (activeFamilyRoom.sharedGoals || []).find((g) => g.id === goalId);
      if (!targetGoal) return;
      const portionItem = action === 'treat' && portion ? FOOD_PORTIONS[portion] : null;
      const treatCost = portionItem ? portionItem.cost : FAMILY_PARK_TREAT_COST;
      const careOptions = portionItem
        ? {
            xpGain: portionItem.xpGain,
            happinessGain: portionItem.happinessGain,
            treatUnits:
              portion === 'feast' ? 5 : portion === 'meal' ? 3 : portion === 'treat' ? 2 : 1,
          }
        : undefined;

      if (action === 'treat') {
        if ((state.sharedTreats ?? 0) < treatCost) {
          showActionToast(
            state.language === 'en'
              ? `Need ${treatCost} shared treats`
              : `ต้องใช้ขนมส่วนกลาง ${treatCost} ชิ้น`,
            state.language === 'en'
              ? 'Log a family goal check-in to earn more treats!'
              : 'บันทึกความคืบหน้าเป้าหมายร่วมเพื่อสะสมขนมเพิ่มได้เลย'
          );
          return;
        }
        spendSharedTreats(treatCost);
      }
      const memberName =
        activeFamilyRoom.members?.[effectiveFamilyUid]?.displayName ||
        state.userName ||
        (state.language === 'en' ? 'Family Member' : 'สมาชิกบ้าน');
      const { nextRoom, xpGain, happinessGain, levelAfter, leveledUp } =
        applySharedFamilyGoalCatCare(
          activeFamilyRoom,
          goalId,
          action,
          memberName,
          state.language,
          careOptions
        );

      if (isFamilyCloudMode && cloudFamilyRoom) {
        setCloudFamilyRoom(nextRoom);
        await transactCloudRoomExtras(
          cloudFamilyRoom.roomId,
          (currentRoom) => {
            const txRes = applySharedFamilyGoalCatCare(
              currentRoom,
              goalId,
              action,
              memberName,
              state.language,
              careOptions
            );
            return { coopStats: txRes.nextRoom.coopStats };
          },
          state.language
        );
      } else {
        setLocalFamilyRoom(nextRoom);
      }

      const targetCoatMeta = getCatCoatMeta(targetGoal.catCoat);
      const catLabel =
        targetGoal.catName?.trim() ||
        (state.language === 'en'
          ? targetCoatMeta.defaultNameEn
          : targetCoatMeta.defaultNameTh);

      showActionToast(
        leveledUp
          ? state.language === 'en'
            ? `🎉 ${catLabel} reached Lv.${levelAfter}!`
            : `🎉 ${catLabel} อัปเป็น Lv.${levelAfter} แล้ว!`
          : action === 'treat'
          ? state.language === 'en'
            ? `🐟 Fed ${catLabel} (-${treatCost} treats · +${xpGain} Bond)`
            : `🐟 ป้อนขนมให้ ${catLabel} แล้ว (-${treatCost} ขนม · +${xpGain} แต้มความผูกพัน)`
          : action === 'play'
          ? state.language === 'en'
            ? `🪶 Played Feather Wand with ${catLabel} (+${xpGain} Bond · +${happinessGain}% happiness)`
            : `🪶 เล่นไม้ตกแมวกับ ${catLabel} แล้ว (+${xpGain} แต้มความผูกพัน · ความสุข +${happinessGain}%)`
          : state.language === 'en'
          ? `🤍 Petted ${catLabel} (+${xpGain} Bond · +${happinessGain}% happiness)`
          : `🤍 ลูบหัว ${catLabel} แล้ว (+${xpGain} แต้มความผูกพัน · ความสุข +${happinessGain}%)`,
        targetGoal.title
      );
    },
    [
      activeFamilyRoom,
      cloudFamilyRoom,
      effectiveFamilyUid,
      isFamilyCloudMode,
      setLocalFamilyRoom,
      showActionToast,
      spendSharedTreats,
      state.language,
      state.sharedTreats,
      state.userName,
    ]
  );

  const handleUpdateFamilyGoalCat = useCallback(
    async (goalId: string, patch: { catName?: string; catCoat?: CatCoat }) => {
      if (!activeFamilyRoom) return;
      const existingGoals = activeFamilyRoom.sharedGoals || [];
      const targetGoal = existingGoals.find((g) => g.id === goalId);
      if (!targetGoal) return;

      const cleanedName = patch.catName !== undefined ? patch.catName.trim() : targetGoal.catName;
      const nextCoat = patch.catCoat ?? targetGoal.catCoat;
      const nextGoals = existingGoals.map((g) =>
        g.id === goalId
          ? {
              ...g,
              catName: cleanedName || g.catName,
              catCoat: nextCoat,
            }
          : g
      );
      const nowIso = new Date().toISOString();

      if (isFamilyCloudMode && cloudFamilyRoom) {
        setCloudFamilyRoom((prev) =>
          prev ? { ...prev, sharedGoals: nextGoals, updatedAt: nowIso } : prev
        );
        try {
          await transactCloudRoomExtras(cloudFamilyRoom.roomId, (currentRoom) => {
            const liveGoals = currentRoom.sharedGoals || [];
            if (!liveGoals.some((g) => g.id === goalId)) return null;
            return {
              sharedGoals: liveGoals.map((g) =>
                g.id === goalId
                  ? {
                      ...g,
                      catName: cleanedName || g.catName,
                      catCoat: nextCoat,
                    }
                  : g
              ),
            };
          });
        } catch {
          // keep optimistic state
        }
      } else {
        setLocalFamilyRoom((prev) =>
          prev ? { ...prev, sharedGoals: nextGoals, updatedAt: nowIso } : prev
        );
      }

      const nextCoatMeta = getCatCoatMeta(nextCoat);
      const displayLabel =
        cleanedName ||
        (state.language === 'en' ? nextCoatMeta.defaultNameEn : nextCoatMeta.defaultNameTh);
      showActionToast(
        state.language === 'en'
          ? `Updated ${displayLabel} (${nextCoatMeta.breedEn})`
          : `อัปเดต ${displayLabel} (${nextCoatMeta.breedTh}) แล้ว`,
        targetGoal.title
      );
    },
    [
      activeFamilyRoom,
      cloudFamilyRoom,
      isFamilyCloudMode,
      setLocalFamilyRoom,
      showActionToast,
      state.language,
    ]
  );

  const handleUpdateFamilyGoal = useCallback(
    async (goalId: string, patch: FamilyGoalEditPatch) => {
      if (!activeFamilyRoom) return;
      const targetGoal = (activeFamilyRoom.sharedGoals || []).find((g) => g.id === goalId);
      if (!targetGoal) return;
      if (!canManageFamilyGoal(targetGoal, activeFamilyRoom, effectiveFamilyUid)) {
        showActionToast(
          state.language === 'en'
            ? 'Only the room owner or goal creator can edit directly'
            : 'เฉพาะเจ้าของบ้านหรือผู้สร้างเป้าหมายเท่านั้นที่แก้ไขได้โดยตรง'
        );
        return;
      }
      const todayKey = getLogicalTodayKey(state.customDayStart);
      const { nextRoom, updatedGoal } = applyUpdateFamilyGoal(
        activeFamilyRoom,
        goalId,
        patch,
        todayKey,
        state.language
      );
      if (!updatedGoal) return;

      if (isFamilyCloudMode && cloudFamilyRoom) {
        setCloudFamilyRoom(nextRoom);
        try {
          const committed = await transactCloudRoomExtras(
            cloudFamilyRoom.roomId,
            (currentRoom) => {
              const liveGoal = (currentRoom.sharedGoals || []).find((g) => g.id === goalId);
              if (!liveGoal || !canManageFamilyGoal(liveGoal, currentRoom, effectiveFamilyUid)) {
                return null;
              }
              const txRes = applyUpdateFamilyGoal(
                currentRoom,
                goalId,
                patch,
                todayKey,
                state.language
              );
              return { sharedGoals: txRes.nextRoom.sharedGoals };
            },
            state.language
          );
          if (committed) setCloudFamilyRoom(committed);
        } catch {
          // keep optimistic state
        }
      } else {
        setLocalFamilyRoom(nextRoom);
      }

      showActionToast(
        state.language === 'en' ? 'Updated family goal' : 'บันทึกการแก้ไขเป้าหมายครอบครัวแล้ว',
        updatedGoal.title
      );
    },
    [
      activeFamilyRoom,
      cloudFamilyRoom,
      effectiveFamilyUid,
      isFamilyCloudMode,
      setLocalFamilyRoom,
      showActionToast,
      state.customDayStart,
      state.language,
    ]
  );

  const handleRenewFamilyGoal = useCallback(
    async (goalId: string) => {
      if (!activeFamilyRoom) return;
      const targetGoal = (activeFamilyRoom.sharedGoals || []).find((g) => g.id === goalId);
      if (!targetGoal) return;
      const todayKey = getLogicalTodayKey(state.customDayStart);
      const { nextRoom, renewedGoal } = applyRenewFamilyGoal(
        activeFamilyRoom,
        goalId,
        todayKey
      );
      if (!renewedGoal) return;

      if (isFamilyCloudMode && cloudFamilyRoom) {
        setCloudFamilyRoom(nextRoom);
        try {
          const committed = await transactCloudRoomExtras(
            cloudFamilyRoom.roomId,
            (currentRoom) => {
              const txRes = applyRenewFamilyGoal(currentRoom, goalId, todayKey);
              if (!txRes.renewedGoal) return null;
              return { sharedGoals: txRes.nextRoom.sharedGoals };
            },
            state.language
          );
          if (committed) setCloudFamilyRoom(committed);
        } catch {
          // keep optimistic state
        }
      } else {
        setLocalFamilyRoom(nextRoom);
      }

      showActionToast(
        state.language === 'en' ? 'Renewed family goal! 🔄' : 'ต่ออายุเป้าหมายครอบครัวแล้ว! 🔄',
        renewedGoal.title
      );
    },
    [
      activeFamilyRoom,
      cloudFamilyRoom,
      isFamilyCloudMode,
      setLocalFamilyRoom,
      showActionToast,
      state.customDayStart,
      state.language,
    ]
  );

  const handleDeleteFamilyGoal = useCallback(
    async (goalId: string) => {
      if (!activeFamilyRoom) return;
      const targetGoal = (activeFamilyRoom.sharedGoals || []).find((g) => g.id === goalId);
      if (!targetGoal) return;
      if (targetGoal.completed) {
        showActionToast(
          state.language === 'en'
            ? 'Completed family goals stay in your home'
            : 'เป้าหมายครอบครัวที่ทำสำเร็จแล้วจะเก็บไว้ในห้องนี้',
          state.language === 'en'
            ? 'Tap "Renew Goal" to start a new round together!'
            : 'กด "ต่ออายุเป้าหมายเดิม" เพื่อเริ่มรอบใหม่ด้วยกันได้เลยนะ'
        );
        return;
      }
      if (!canManageFamilyGoal(targetGoal, activeFamilyRoom, effectiveFamilyUid)) {
        showActionToast(
          state.language === 'en'
            ? 'Only the room owner or goal creator can delete this goal'
            : 'เฉพาะเจ้าของบ้านหรือผู้สร้างเป้าหมายเท่านั้นที่ลบเป้าหมายนี้ได้'
        );
        return;
      }

      const { nextRoom, deletedGoal } = applyDeleteFamilyGoal(activeFamilyRoom, goalId);
      if (!deletedGoal) return;

      if (isFamilyCloudMode && cloudFamilyRoom) {
        setCloudFamilyRoom(nextRoom);
        try {
          const committed = await transactCloudRoomExtras(
            cloudFamilyRoom.roomId,
            (currentRoom) => {
              const liveGoal = (currentRoom.sharedGoals || []).find((g) => g.id === goalId);
              if (!liveGoal || !canManageFamilyGoal(liveGoal, currentRoom, effectiveFamilyUid)) {
                return null;
              }
              const txRes = applyDeleteFamilyGoal(currentRoom, goalId);
              return { sharedGoals: txRes.nextRoom.sharedGoals };
            },
            state.language
          );
          if (committed) setCloudFamilyRoom(committed);
        } catch {
          // keep optimistic state
        }
      } else {
        setLocalFamilyRoom(nextRoom);
      }

      showActionToast(
        state.language === 'en' ? 'Deleted family goal' : 'ลบเป้าหมายครอบครัวแล้ว',
        deletedGoal.title
      );
    },
    [
      activeFamilyRoom,
      cloudFamilyRoom,
      effectiveFamilyUid,
      isFamilyCloudMode,
      setLocalFamilyRoom,
      showActionToast,
      state.language,
    ]
  );

  const handleSubmitFamilyGoalChangeRequest = useCallback(
    async (goalId: string, input: { reason: string; proposedPatch: FamilyGoalEditPatch }) => {
      if (!activeFamilyRoom) return;
      const requesterName =
        activeFamilyRoom.members?.[effectiveFamilyUid]?.displayName ||
        state.userName ||
        cloudUser?.displayName ||
        (state.language === 'en' ? 'Family Member' : 'สมาชิกบ้าน');

      const { nextRoom, request } = applySubmitFamilyGoalChangeRequest(
        activeFamilyRoom,
        goalId,
        effectiveFamilyUid,
        requesterName,
        input,
        state.language
      );
      if (!request) return;

      if (isFamilyCloudMode && cloudFamilyRoom) {
        setCloudFamilyRoom(nextRoom);
        try {
          const committed = await transactCloudRoomExtras(
            cloudFamilyRoom.roomId,
            (currentRoom) => {
              const txRes = applySubmitFamilyGoalChangeRequest(
                currentRoom,
                goalId,
                effectiveFamilyUid,
                requesterName,
                input,
                state.language
              );
              return txRes.request ? { sharedGoals: txRes.nextRoom.sharedGoals } : null;
            },
            state.language
          );
          if (committed) setCloudFamilyRoom(committed);
        } catch {
          // keep optimistic state
        }
      } else {
        setLocalFamilyRoom(nextRoom);
      }

      showActionToast(
        state.language === 'en'
          ? 'Sent goal adjustment request'
          : 'ส่งคำขอปรับเป้าหมายให้เจ้าของบ้านแล้ว',
        request.reason
      );
    },
    [
      activeFamilyRoom,
      cloudFamilyRoom,
      cloudUser?.displayName,
      effectiveFamilyUid,
      isFamilyCloudMode,
      setLocalFamilyRoom,
      showActionToast,
      state.language,
      state.userName,
    ]
  );

  const handleResolveFamilyGoalChangeRequest = useCallback(
    async (goalId: string, requestId: string, decision: 'approved' | 'rejected') => {
      if (!activeFamilyRoom) return;
      const targetGoal = (activeFamilyRoom.sharedGoals || []).find((g) => g.id === goalId);
      if (!targetGoal || !canManageFamilyGoal(targetGoal, activeFamilyRoom, effectiveFamilyUid)) {
        return;
      }
      const todayKey = getLogicalTodayKey(state.customDayStart);
      const resolverName =
        activeFamilyRoom.members?.[effectiveFamilyUid]?.displayName ||
        state.userName ||
        cloudUser?.displayName ||
        (state.language === 'en' ? 'Owner' : 'เจ้าของบ้าน');

      const { nextRoom, resolvedRequest } = applyResolveFamilyGoalChangeRequest(
        activeFamilyRoom,
        goalId,
        requestId,
        decision,
        effectiveFamilyUid,
        resolverName,
        todayKey,
        state.language
      );
      if (!resolvedRequest) return;

      if (isFamilyCloudMode && cloudFamilyRoom) {
        setCloudFamilyRoom(nextRoom);
        try {
          const committed = await transactCloudRoomExtras(
            cloudFamilyRoom.roomId,
            (currentRoom) => {
              const txRes = applyResolveFamilyGoalChangeRequest(
                currentRoom,
                goalId,
                requestId,
                decision,
                effectiveFamilyUid,
                resolverName,
                todayKey,
                state.language
              );
              return txRes.resolvedRequest ? { sharedGoals: txRes.nextRoom.sharedGoals } : null;
            },
            state.language
          );
          if (committed) setCloudFamilyRoom(committed);
        } catch {
          // keep optimistic state
        }
      } else {
        setLocalFamilyRoom(nextRoom);
      }

      showActionToast(
        decision === 'approved'
          ? state.language === 'en'
            ? 'Approved & applied goal changes'
            : 'อนุมัติและอัปเดตเป้าหมายครอบครัวแล้ว'
          : state.language === 'en'
          ? 'Declined adjustment request'
          : 'ปฏิเสธคำขอปรับเป้าหมายแล้ว',
        targetGoal.title
      );
    },
    [
      activeFamilyRoom,
      cloudFamilyRoom,
      cloudUser?.displayName,
      effectiveFamilyUid,
      isFamilyCloudMode,
      setLocalFamilyRoom,
      showActionToast,
      state.customDayStart,
      state.language,
      state.userName,
    ]
  );

  const existingCatNames = useMemo(() => {
    const names: string[] = [];
    state.cats.forEach((c) => {
      if (c.name?.trim()) names.push(c.name.trim());
    });
    (activeFamilyRoom?.sharedGoals || []).forEach((g) => {
      if (g.catName?.trim()) names.push(g.catName.trim());
    });
    return names;
  }, [state.cats, activeFamilyRoom?.sharedGoals]);

  const existingCatCoats = useMemo<CatCoat[]>(() => {
    const coats: CatCoat[] = [];
    state.cats.forEach((c) => {
      if (c.unlocked && !c.isSecret && c.coat) coats.push(c.coat);
    });
    (activeFamilyRoom?.sharedGoals || []).forEach((g) => {
      if (g.currentTotal > 0 && g.catCoat) coats.push(g.catCoat);
    });
    return coats;
  }, [state.cats, activeFamilyRoom?.sharedGoals]);

  const [focusSyncTick, setFocusSyncTick] = useState(0);
  useEffect(() => {
    const onFocusUpdated = () => {
      setFocusSyncTick((t) => t + 1);
    };
    window.addEventListener(FOCUS_SESSIONS_UPDATED_EVENT, onFocusUpdated);
    return () => {
      window.removeEventListener(FOCUS_SESSIONS_UPDATED_EVENT, onFocusUpdated);
    };
  }, []);

  const computeSyncSignature = useCallback(
    (target: AppState, focusSessionsOverride?: FocusSessionRecord[]): string => {
      const {
        lastCloudSyncAt: _lastCloudSyncAt,
        cloudAccountEmail: _cloudAccountEmail,
        cloudSyncEnabled: _cloudSyncEnabled,
        healthData: _healthData,
        ...syncableState
      } = target;
      void _lastCloudSyncAt;
      void _cloudAccountEmail;
      void _cloudSyncEnabled;
      void _healthData;
      const focusSessions = (focusSessionsOverride ?? readFocusSessions())
        .slice(0, 150)
        .map((s) => [s.id, s.actualSeconds, s.note || '']);
      try {
        return JSON.stringify({
          ...syncableState,
          dailyLogs: stripRawHealthFieldsFromDailyLogs(syncableState.dailyLogs),
          focusSessions,
        });
      } catch {
        return String(Date.now());
      }
    },
    []
  );

  // Loop-safe fingerprint of user data (excludes volatile cloud sync metadata, includes focusSessions)
  const syncContentSignature = useMemo(() => {
    void focusSyncTick;
    return computeSyncSignature(state);
  }, [computeSyncSignature, state, focusSyncTick]);
  const syncContentSignatureRef = useRef(syncContentSignature);
  syncContentSignatureRef.current = syncContentSignature;

  // Subscribe to Firebase Auth state for cross-device Cloud Sync (with strict 3-second failsafe for Capacitor WebView)
  useEffect(() => {
    let active = true;
    const authFailsafeTimer = window.setTimeout(() => {
      if (active) setCloudAuthReady(true);
    }, 3000);

    let unsub: (() => void) | null = null;
    try {
      unsub = subscribeCloudAuth((user) => {
        if (!active) return;
        window.clearTimeout(authFailsafeTimer);
        setCloudAuthReady(true);
        setCloudUser(user);
        if (user && user.email && latestStateRef.current.cloudAccountEmail !== user.email) {
          setCloudSyncMeta({ cloudAccountEmail: user.email });
        }
      });
    } catch {
      window.clearTimeout(authFailsafeTimer);
      setCloudAuthReady(true);
    }

    return () => {
      active = false;
      window.clearTimeout(authFailsafeTimer);
      try {
        unsub?.();
      } catch {
        // ignore unsubscribe error
      }
    };
  }, [setCloudSyncMeta]);

  const handleSyncCloudNow = useCallback(
    async (silent = false, explicitUser?: CloudUserProfile) => {
      if (!isPro) return;
      if (isDemoModeRef.current) {
        if (!silent) {
          showActionToast(
            state.language === 'en' ? 'Cloud Sync Paused (Demo Mode)' : 'ระงับการซิงก์ Cloud ชั่วคราว (โหมดจำลอง)',
            state.language === 'en'
              ? 'Demo data will never overwrite your real Cloud account.'
              : 'ระบบป้องกันไม่ให้ข้อมูลจำลองเขียนทับบัญชีคลาวด์จริงของคุณ'
          );
        }
        return;
      }
      const targetUser = explicitUser || cloudUser;
      if (!targetUser || targetUser.isAnonymous || cloudSyncBusyRef.current) return;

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
      setCloudSyncError(null);
      try {
        const res = await withFirestoreTimeout(
          pushJournalToCloud(targetUser, latestStateRef.current),
          45_000,
          'sync-push'
        );
        lastSyncedSignatureRef.current = syncContentSignature;
        setCloudSyncMeta({
          lastCloudSyncAt: res.syncedAtIso,
          cloudAccountEmail: targetUser.email,
        });
        setCloudPendingOfflineSync(false);
        setCloudSyncError(null);
        if (!silent) {
          showActionToast(
            state.language === 'en' ? 'Cloud backup synced' : 'ซิงก์ข้อมูลขึ้น Cloud สำเร็จแล้ว',
            state.language === 'en'
              ? `${res.stats.goalsCount} goals · ${res.stats.entriesCount} notes backed up`
              : `สำรอง ${res.stats.goalsCount} เป้าหมาย · ${res.stats.entriesCount} บันทึก เรียบร้อยแล้ว`
          );
        }
      } catch (err) {
        const syncErr = formatCloudSyncError(err, state.language === 'en');
        if (syncErr.isOffline || (typeof navigator !== 'undefined' && !navigator.onLine)) {
          setCloudPendingOfflineSync(true);
        }
        setCloudSyncError(`${syncErr.title} — ${syncErr.detail}`);
        if (!silent) {
          showActionToast(syncErr.title, syncErr.detail);
        }
      } finally {
        cloudSyncBusyRef.current = false;
        setCloudSyncBusy(false);
      }
    },
    [isPro, cloudUser, setCloudSyncMeta, showActionToast, state.language, syncContentSignature]
  );

  const handlePullCloudNow = useCallback(
    async (explicitUser?: CloudUserProfile, silent = false) => {
      if (!isPro) return;
      if (isDemoModeRef.current) {
        if (!silent) {
          showActionToast(
            state.language === 'en' ? 'Cloud Sync Paused (Demo Mode)' : 'ระงับการซิงก์ Cloud ชั่วคราว (โหมดจำลอง)',
            state.language === 'en'
              ? 'Exit Demo Mode first to sync with your real Cloud backup.'
              : 'กรุณาปิดโหมดจำลองก่อนดึงข้อมูลจาก Cloud จริงของคุณ'
          );
        }
        return;
      }
      const targetUser = explicitUser || cloudUser;
      if (!targetUser || targetUser.isAnonymous || cloudSyncBusyRef.current) return;

      cloudSyncBusyRef.current = true;
      setCloudSyncBusy(true);
      setCloudSyncError(null);
      try {
        const record = await withFirestoreTimeout(
          pullJournalFromCloud(targetUser),
          45_000,
          'sync-pull'
        );
        if (!record) {
          setCloudSyncError(null);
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
        const mergedFocus = record.focusSessions
          ? mergeFocusSessions(record.focusSessions)
          : readFocusSessions();
        const remoteSig = computeSyncSignature(record.snapshot, mergedFocus);
        skipNextAutoPushRef.current = true;
        lastSyncedSignatureRef.current = remoteSig;
        restoreState({
          ...record.snapshot,
          cloudSyncEnabled: true,
          lastCloudSyncAt: record.updatedAtIso,
          cloudAccountEmail: targetUser.email,
        });
        setCloudPendingOfflineSync(false);
        setCloudSyncError(null);
        if (!silent) {
          showActionToast(
            state.language === 'en' ? 'Restored from Cloud' : 'ดึงข้อมูลจาก Cloud สำเร็จแล้ว',
            state.language === 'en'
              ? `${record.stats.goalsCount} goals · ${record.stats.entriesCount} notes loaded`
              : `นำเข้า ${record.stats.goalsCount} เป้าหมาย · ${record.stats.entriesCount} บันทึก เรียบร้อยแล้ว`
          );
        }
      } catch (err) {
        const syncErr = formatCloudSyncError(err, state.language === 'en');
        if (syncErr.isOffline || (typeof navigator !== 'undefined' && !navigator.onLine)) {
          setCloudPendingOfflineSync(true);
        }
        setCloudSyncError(`${syncErr.title} — ${syncErr.detail}`);
        if (!silent) {
          showActionToast(syncErr.title, syncErr.detail);
        }
      } finally {
        cloudSyncBusyRef.current = false;
        setCloudSyncBusy(false);
      }
    },
    [isPro, cloudUser, restoreState, showActionToast, state.language]
  );

  const finalizeCloudSignIn = useCallback(
    async (profile: CloudUserProfile, options?: { fromOnboarding?: boolean }) => {
      skipFamilyAutoDiscoverRef.current = false;
      setCloudUser(profile);
      if (!isPro) {
        setCloudSyncMeta({
          cloudSyncEnabled: false,
          cloudAccountEmail: profile.email,
        });
        showActionToast(
          state.language === 'en'
            ? 'Signed in with Google'
            : 'เชื่อมต่อบัญชี Google เรียบร้อยแล้ว',
          state.language === 'en'
            ? 'Cloud Sync is a Cattery Pro feature. Your data stays safely on this device (free .json backup is always available).'
            : 'ระบบซิงก์ Cloud เป็นสิทธิ์ของ Cattery Pro ข้อมูลจะยังเก็บอยู่ในเครื่องนี้ (สำรองไฟล์ .json ได้ฟรีตลอด)'
        );
        return;
      }
      if (isDemoModeRef.current) {
        showActionToast(
          state.language === 'en'
            ? 'Signed in (Cloud Sync Paused in Demo Mode)'
            : 'เข้าสู่ระบบแล้ว (ระงับซิงก์ชั่วคราวในโหมดจำลอง)',
          state.language === 'en'
            ? 'Exit Demo Mode whenever you are ready to sync your real account.'
            : 'ปิดโหมดจำลองเมื่อพร้อมกลับไปซิงก์ข้อมูลจริงของคุณ'
        );
        return;
      }
      setCloudSyncMeta({
        cloudSyncEnabled: true,
        cloudAccountEmail: profile.email,
      });

      const existing = await pullJournalFromCloud(profile);
      const cur = latestStateRef.current;
      const localIsFresh =
        cur.goals.length === 0 &&
        cur.bujoEntries.length === 0 &&
        cur.ownedCatRoomItems.length === 0 &&
        cur.points === 0;
      const cloudHasData = Boolean(
        existing &&
          (existing.stats.goalsCount > 0 ||
            existing.stats.entriesCount > 0 ||
            existing.stats.catsCount > 0 ||
            (existing.snapshot.ownedCatRoomItems?.length || 0) > 0 ||
            (existing.snapshot.points || 0) > 0)
      );

      if (existing && cloudHasData && (localIsFresh || options?.fromOnboarding)) {
        const mergedFocus = existing.focusSessions
          ? mergeFocusSessions(existing.focusSessions)
          : readFocusSessions();
        const remoteSig = computeSyncSignature(existing.snapshot, mergedFocus);
        skipNextAutoPushRef.current = true;
        lastSyncedSignatureRef.current = remoteSig;
        restoreState({
          ...existing.snapshot,
          cloudSyncEnabled: true,
          lastCloudSyncAt: existing.updatedAtIso,
          cloudAccountEmail: profile.email,
        });
        setCloudPendingOfflineSync(false);
        if (options?.fromOnboarding) {
          try {
            localStorage.setItem(LANGUAGE_CHOSEN_KEY, existing.snapshot.language || cur.language);
            localStorage.setItem(HAS_SELECTED_INITIAL_FONT_KEY, 'true');
            localStorage.setItem(ONBOARDING_COMPLETED_KEY, 'true');
          } catch {
            // ignore storage errors
          }
          dismissWelcomeOnboarding();
          markTutorialSeen();
          setInitialFontModalOpen(false);
          setOnboardingModalOpen(false);
          setActiveTab('dashboard');
        }
        showActionToast(
          cur.language === 'en'
            ? 'Signed in & synced from Cloud'
            : 'เข้าสู่ระบบและซิงก์ข้อมูลจาก Cloud เรียบร้อยแล้ว',
          profile.email
        );
      } else if (options?.fromOnboarding) {
        // Fallback during Onboarding: if Firestore Cloud has no backup yet, check Google Drive directly
        let restoredFromDrive = false;
        try {
          const driveToken = getActiveDriveToken();
          if (driveToken) {
            const driveFile = await findDriveBackupFile(
              driveToken,
              cur.driveBackupFileId,
              cur.language
            );
            if (driveFile) {
              const rawText = await downloadBackupFromGoogleDrive(
                driveToken,
                driveFile.id,
                cur.language
              );
              const parsedRaw = JSON.parse(rawText) as unknown;
              const validation = validateAndSummarizeBackupPayload(parsedRaw, {
                fileName: driveFile.name,
                modifiedTime: driveFile.modifiedTime,
              });
              if (validation.valid) {
                const parsed = validation.payload;
                restoreState(
                  {
                    ...parsed,
                    cloudSyncEnabled: true,
                    cloudAccountEmail: profile.email,
                    driveBackupFileId: driveFile.id,
                  },
                  {
                    replaceMode: true,
                    backupExtras: validation.backupExtras,
                  }
                );
                try {
                  localStorage.setItem(LANGUAGE_CHOSEN_KEY, parsed.language || cur.language);
                  localStorage.setItem(HAS_SELECTED_INITIAL_FONT_KEY, 'true');
                  localStorage.setItem(ONBOARDING_COMPLETED_KEY, 'true');
                } catch {
                  // ignore storage errors
                }
                dismissWelcomeOnboarding();
                markTutorialSeen();
                setInitialFontModalOpen(false);
                setOnboardingModalOpen(false);
                setActiveTab('dashboard');
                restoredFromDrive = true;
                showActionToast(
                  cur.language === 'en'
                    ? 'Restored backup from Google Drive'
                    : 'กู้คืนข้อมูลจาก Google Drive เรียบร้อยแล้ว',
                  profile.email
                );
              }
            }
          }
        } catch {
          // best-effort Drive check during onboarding
        }
        if (!restoredFromDrive) {
          showActionToast(
            cur.language === 'en'
              ? 'Signed in with Google (No backup found yet)'
              : 'เชื่อมต่อ Google แล้ว (ยังไม่พบข้อมูลสำรองเดิม)',
            cur.language === 'en'
              ? `Connected ${profile.email}. You can continue setup or restore from Drive in Settings.`
              : `เชื่อมต่อ ${profile.email} เรียบร้อย ตั้งค่าเริ่มต้นต่อ หรือกู้คืนไฟล์จาก Drive ในหน้าตั้งค่าได้ค่ะ`
          );
        }
      } else {
        const mergedState: AppState = {
          ...cur,
          cloudSyncEnabled: true,
          cloudAccountEmail: profile.email,
        };
        const res = await pushJournalToCloud(profile, mergedState);
        lastSyncedSignatureRef.current = computeSyncSignature(mergedState);
        setCloudSyncMeta({
          cloudSyncEnabled: true,
          lastCloudSyncAt: res.syncedAtIso,
          cloudAccountEmail: profile.email,
        });
        setCloudPendingOfflineSync(false);
        showActionToast(
          cur.language === 'en'
            ? 'Signed in & migrated local data to Cloud'
            : 'เชื่อมต่อ Google และซิงก์ข้อมูลบนเครื่องขึ้น Cloud แล้ว',
          profile.email
        );
      }
    },
    [
      isPro,
      computeSyncSignature,
      dismissWelcomeOnboarding,
      markTutorialSeen,
      restoreState,
      setCloudSyncMeta,
      showActionToast,
      state.language,
    ]
  );

  const handleSignInCloud = useCallback(
    async (options?: { fromOnboarding?: boolean }) => {
      if (!isPro && !options?.fromOnboarding) {
        return;
      }
      if (cloudSyncBusyRef.current) return;
      cloudSyncBusyRef.current = true;
      setCloudSyncBusy(true);
      try {
        // Step 1: Google Authentication ONLY (keep Auth errors strictly separated from Firestore sync errors)
        let profile: CloudUserProfile;
        try {
          profile = await signInCloudGoogle(options);
        } catch (err) {
          const code =
            err && typeof err === 'object' && 'code' in err
              ? String((err as { code?: unknown }).code)
              : '';
          if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') {
            const rawMsg =
              err instanceof Error ? err.message : String(err || 'Google Sign-In failed');
            const formatted = formatFirebaseAuthError(err, state.language === 'en');
            const baseMessage = formatted.detail || (import.meta.env.DEV ? rawMsg : '');
            const diagMessage = import.meta.env.DEV
              ? baseMessage.includes(GOOGLE_WEB_CLIENT_ID)
                ? baseMessage
                : `${baseMessage}\nwebClientId: ${GOOGLE_WEB_CLIENT_ID}`
              : baseMessage;
            console.error('[CatteryAuth] Google Sign-In dialog error', {
              code,
              webClientId: GOOGLE_WEB_CLIENT_ID,
              message: rawMsg,
              err,
            });
            setAuthErrorDialog({
              title: formatted.title,
              message: diagMessage,
            });
            showActionToast(formatted.title, formatted.detail);
          }
          return;
        }

        // Step 2: Google Sign-In succeeded — apply signed-in state immediately
        setCloudUser(profile);
        setCloudSyncError(null);
        // Free users must never enable cloudSyncEnabled or read/write Firestore Cloud Sync
        if (!isPro) {
          setCloudSyncMeta({
            cloudSyncEnabled: false,
            cloudAccountEmail: profile.email,
          });
          showActionToast(
            state.language === 'en'
              ? 'Signed in with Google'
              : 'เชื่อมต่อบัญชี Google เรียบร้อยแล้ว',
            state.language === 'en'
              ? 'Cloud Sync requires Cattery Pro. Your journal stays on this device with free .json backup.'
              : 'การซิงก์ Cloud เป็นฟีเจอร์ Cattery Pro ข้อมูลจะเก็บไว้ในเครื่องนี้และสำรองไฟล์ .json ได้ฟรีค่ะ'
          );
          return;
        }
        try {
          await withFirestoreTimeout(finalizeCloudSignIn(profile, options), 45_000, 'post-login-sync');
          setCloudSyncError(null);
        } catch (syncErr) {
          const formattedSync = formatCloudSyncError(syncErr, state.language === 'en');
          setCloudPendingOfflineSync(true);
          setCloudSyncError(`${formattedSync.title} — ${formattedSync.detail}`);
          console.warn('[CatterySync] Google Sign-In succeeded, but post-login Cloud Sync failed', {
            uid: profile.uid,
            ...(import.meta.env.DEV ? { email: profile.email } : {}),
            code: formattedSync.code,
            rawError: formattedSync.rawError,
            syncErr,
          });
          showActionToast(
            state.language === 'en'
              ? 'Signed in with Google, but cloud sync failed'
              : 'เข้าสู่ระบบ Google สำเร็จแล้ว แต่ยังซิงก์ข้อมูลคลาวด์ไม่สำเร็จ',
            state.language === 'en'
              ? `${profile.email} is connected. ${formattedSync.detail}`
              : `เชื่อมต่อ ${profile.email} เรียบร้อยแล้ว · ${formattedSync.detail}`
          );
        }
      } finally {
        cloudSyncBusyRef.current = false;
        setCloudSyncBusy(false);
      }
    },
    [isPro, finalizeCloudSignIn, setCloudSyncMeta, showActionToast, state.language]
  );

  const handleSignOutCloud = useCallback(async () => {
    try {
      await signOutCloud();
    } finally {
      setCloudUser(null);
      setCloudPendingOfflineSync(false);
      setCloudSyncError(null);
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

  // Real-time cross-device listener (Cloud Firestore users/{uid}) for instant phone <-> tablet sync
  useEffect(() => {
    if (!isPro || !cloudUser || cloudUser.isAnonymous || !state.cloudSyncEnabled || isDemoMode) return;

    let unsub: (() => void) | null = null;
    try {
      unsub = subscribeCloudSnapshot(
      cloudUser,
      (record, hasPendingWrites) => {
        if (hasPendingWrites || !record || !record.snapshot || cloudSyncBusyRef.current || isDemoModeRef.current) {
          return;
        }
        const remoteSigBeforeMerge = computeSyncSignature(
          record.snapshot,
          record.focusSessions
        );
        if (
          remoteSigBeforeMerge === syncContentSignatureRef.current ||
          remoteSigBeforeMerge === lastSyncedSignatureRef.current
        ) {
          return;
        }
        const localSyncIso = latestStateRef.current.lastCloudSyncAt;
        const remoteMs = Date.parse(record.updatedAtIso);
        const localMs = localSyncIso ? Date.parse(localSyncIso) : 0;
        if (!Number.isNaN(remoteMs) && !Number.isNaN(localMs) && localMs > 0 && remoteMs <= localMs) {
          return;
        }

        const mergedFocus = record.focusSessions
          ? mergeFocusSessions(record.focusSessions)
          : readFocusSessions();
        const finalRemoteSig = computeSyncSignature(record.snapshot, mergedFocus);
        skipNextAutoPushRef.current = true;
        lastSyncedSignatureRef.current = finalRemoteSig;
        restoreState({
          ...record.snapshot,
          cloudSyncEnabled: true,
          lastCloudSyncAt: record.updatedAtIso,
          cloudAccountEmail: cloudUser.email,
        });
        setCloudPendingOfflineSync(false);
      },
      () => {
        // Real-time listener errors are handled gracefully while local storage stays active
      }
    );
    } catch {
      // Ignore native WebView Firestore listener initialization failures
    }

    return () => {
      try {
        unsub?.();
      } catch {
        // ignore cleanup error
      }
    };
  }, [isPro, cloudUser, state.cloudSyncEnabled, isDemoMode, computeSyncSignature, restoreState]);

  // Debounced auto-push to Firestore when signed in & Auto-Sync is enabled
  useEffect(() => {
    if (!isPro || !cloudUser || cloudUser.isAnonymous || !state.cloudSyncEnabled || isDemoMode) return;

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
      if (!isDemoModeRef.current) {
        void handleSyncCloudNow(true);
      }
    }, 1800);

    return () => window.clearTimeout(timer);
  }, [isPro, cloudUser, state.cloudSyncEnabled, isDemoMode, syncContentSignature, isOnline, handleSyncCloudNow]);

  // Automatically sync pending offline edits as soon as connection returns
  useEffect(() => {
    if (isPro && isOnline && cloudUser && !cloudUser.isAnonymous && state.cloudSyncEnabled && cloudPendingOfflineSync && !isDemoMode) {
      void handleSyncCloudNow(true);
    }
  }, [isPro, isOnline, cloudUser, state.cloudSyncEnabled, cloudPendingOfflineSync, isDemoMode, handleSyncCloudNow]);

  const handleSyncGoogleFit = useCallback(
    async (forceConnect = false, silent = false) => {
      if (!ENABLE_GOOGLE_FIT_UI) {
        return;
      }
      if (!isPro) {
        return;
      }
      if (googleFitSyncBusyRef.current) return;

      const existingToken = forceConnect ? null : getAnyActiveWorkspaceToken();
      if (!existingToken && !isGoogleOAuthClientConfigured()) {
        if (state.googleFitEnabled) {
          setGoogleFitEnabled(false);
        }
        if (!silent) {
          showActionToast(
            state.language === 'en' ? 'Google Fit (Optional Add-On)' : 'Google Fit (ฟีเจอร์เสริม)',
            getMissingGoogleClientIdMessage(state.language === 'en')
          );
        }
        return;
      }

      googleFitSyncBusyRef.current = true;
      setGoogleFitSyncBusy(true);

      try {
        let token = existingToken;
        if (!token) {
          if (silent) {
            return;
          }
          const connected = await connectGoogleFitAccount(state.language);
          token = connected.accessToken;
        }

        const currentDayKey = getLogicalTodayKey(state.customDayStart);
        let summary;
        try {
          summary = await fetchGoogleFitDailySummary(token, currentDayKey);
        } catch (err) {
          const errMsg = err instanceof Error ? err.message : '';
          if (errMsg === 'GOOGLE_FIT_AUTH_REQUIRED' && !silent && !forceConnect) {
            const reconnected = await connectGoogleFitAccount(state.language);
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
          const fitSleepMins = resolveSleepMinutes(summary);
          if (fitSleepMins !== null && fitSleepMins > 0) {
            const fitSleepText = formatSleepDuration(fitSleepMins, state.language === 'en');
            metricParts.push(
              state.language === 'en' ? `Sleep ${fitSleepText}` : `นอน ${fitSleepText}`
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
      isPro,
      state.customDayStart,
      setGoogleFitEnabled,
      showActionToast,
      state.googleFitEnabled,
      state.language,
    ]
  );

  // Periodic background Google Fit sync every 30 minutes when enabled & token is active in memory
  useEffect(() => {
    if (!ENABLE_GOOGLE_FIT_UI || !isPro || !state.googleFitEnabled) return;
    if (getAnyActiveWorkspaceToken()) {
      void handleSyncGoogleFit(false, true);
    }
    const interval = window.setInterval(() => {
      if (getAnyActiveWorkspaceToken()) {
        void handleSyncGoogleFit(false, true);
      }
    }, 30 * 60 * 1000);
    return () => window.clearInterval(interval);
  }, [isPro, state.googleFitEnabled, handleSyncGoogleFit]);

  // Native Android Health Connect Sync (Capacitor @capgo/capacitor-health) + Immediate Cloud Firestore Push
  const handleSyncNativeHealthConnect = useCallback(
    async (options?: {
      requestPermissions?: boolean;
      silent?: boolean;
    }): Promise<NativeHealthConnectSyncResult | null> => {
      const requestPermissions = Boolean(options?.requestPermissions);
      const silent = Boolean(options?.silent);
      if (!isPro) {
        if (!silent) {
          setProPaywallReason('sync');
          setProPaywallOpen(true);
        }
        return null;
      }
      if (nativeHealthSyncBusyRef.current) return null;

      // Throttle silent background resume syncs to avoid duplicate queries within 45 seconds
      const nowMs = Date.now();
      if (silent && nowMs - lastNativeHealthAutoSyncMsRef.current < 45_000) {
        return null;
      }

      nativeHealthSyncBusyRef.current = true;
      setNativeHealthSyncBusy(true);
      try {
        const curState = latestStateRef.current;
        const currentTodayKey = getLogicalTodayKey(curState.customDayStart);
        const result = await syncHealthConnectData({
          requestPermissionsIfNeeded: requestPermissions,
          daysBack: 7,
          targetDateKey: currentTodayKey,
        });

        if (!result.isNativeAndroid) {
          if (!silent) {
            showActionToast(
              curState.language === 'en'
                ? 'Android App Auto-Sync Feature'
                : 'ระบบซิงก์อัตโนมัติสำหรับแอป Android',
              curState.language === 'en' ? result.messageEn : result.messageTh
            );
          }
          return result;
        }

        if (!result.ok || !result.permissionGranted) {
          if (!silent) {
            showActionToast(
              curState.language === 'en'
                ? 'Health Connect Connection'
                : 'เชื่อมต่อ Health Connect ไม่สำเร็จ',
              curState.language === 'en' ? result.messageEn : result.messageTh
            );
          }
          return result;
        }

        lastNativeHealthAutoSyncMsRef.current = Date.now();

        let updatedGoalCount = 0;
        let foodEarned = 0;
        let xpEarned = 0;
        let coinsEarned = 0;
        if (result.records.length > 0) {
          const importOutcome = applyHealthConnectImport(result.records, {
            source: result.sourceLabel,
            targetDateKey: currentTodayKey,
            syncMode: 'native_android',
            nativeAutoSyncEnabled: true,
            onConflicts: !silent
              ? (conflicts) => {
                  if (conflicts.length > 0) {
                    setPendingHealthConflicts({
                      conflicts,
                      source: result.sourceLabel,
                      targetDateKey: currentTodayKey,
                      syncMode: 'native_android',
                      nativeAutoSyncEnabled: true,
                    });
                  }
                }
              : undefined,
          });
          updatedGoalCount = importOutcome.updatedGoalTitles.length;
          foodEarned = importOutcome.foodEarned;
          xpEarned = importOutcome.xpEarned;
          coinsEarned = importOutcome.coinsEarned;
        } else {
          setHealthConnectSettings({
            enabled: true,
            nativeAutoSyncEnabled: true,
            nativeConnectedAt: curState.healthData?.nativeConnectedAt || result.syncedAtIso,
            primarySource: result.sourceLabel,
            lastSyncMode: 'native_android',
            lastSyncedAt: result.syncedAtIso,
          });
        }

        // Raw Health Connect records remain strictly on-device per Google Play policy.
        // Updated goal progress & cat food/XP sync automatically via sanitized Cloud Sync.

        if (!silent) {
          const detailParts: string[] = [];
          if (result.todayRecord?.steps !== undefined) {
            detailParts.push(
              curState.language === 'en'
                ? `${result.todayRecord.steps.toLocaleString('en-US')} steps`
                : `เดิน ${result.todayRecord.steps.toLocaleString('th-TH')} ก้าว`
            );
          }
          const hcTodaySleepMins = resolveSleepMinutes(result.todayRecord);
          if (hcTodaySleepMins !== null && hcTodaySleepMins > 0) {
            const hcSleepText = formatSleepDuration(hcTodaySleepMins, curState.language === 'en');
            detailParts.push(
              curState.language === 'en' ? `Sleep ${hcSleepText}` : `นอน ${hcSleepText}`
            );
          }
          if (result.todayRecord?.workoutMinutes !== undefined) {
            detailParts.push(
              curState.language === 'en'
                ? `Workout ${result.todayRecord.workoutMinutes}m`
                : `ออกกำลังกาย ${result.todayRecord.workoutMinutes} นาที`
            );
          }
          if (updatedGoalCount > 0) {
            const rewardBits: string[] = [];
            if (foodEarned > 0) {
              rewardBits.push(
                curState.language === 'en' ? `+${foodEarned} cat food` : `+${foodEarned} อาหารแมว`
              );
            }
            if (xpEarned > 0) {
              rewardBits.push(
                curState.language === 'en'
                  ? `+${xpEarned} Bond`
                  : `+${xpEarned} แต้มความผูกพัน`
              );
            }
            if (coinsEarned > 0 && rewardBits.length === 0) {
              rewardBits.push(
                curState.language === 'en' ? `+${coinsEarned} coins` : `+${coinsEarned} เหรียญ`
              );
            }
            detailParts.push(
              curState.language === 'en'
                ? `Updated ${updatedGoalCount} goal(s)${rewardBits.length ? ` (${rewardBits.join(', ')})` : ''}`
                : `อัปเดต ${updatedGoalCount} เป้าหมาย${rewardBits.length ? ` (${rewardBits.join(', ')})` : ''}`
            );
          }

          showActionToast(
            curState.language === 'en'
              ? 'Synced from Health Connect'
              : 'ซิงก์จาก Health Connect แล้ว',
            detailParts.length > 0
              ? detailParts.join(' · ')
              : curState.language === 'en'
              ? result.messageEn
              : result.messageTh
          );
        }

        return result;
      } catch {
        // Never allow native Health Connect plugin failures to freeze or crash the app
        return null;
      } finally {
        nativeHealthSyncBusyRef.current = false;
        setNativeHealthSyncBusy(false);
      }
    },
    [
      applyHealthConnectImport,
      isPro,
      setHealthConnectSettings,
      showActionToast,
    ]
  );

  const handleImportHealthConnectWithConflictCheck = useCallback(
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
    ) => {
      return applyHealthConnectImport(records, {
        ...meta,
        onConflicts: (conflicts) => {
          if (conflicts.length > 0) {
            setPendingHealthConflicts({
              conflicts,
              source: meta.source,
              fileName: meta.fileName,
              targetDateKey: meta.targetDateKey,
              syncMode: meta.syncMode,
              nativeAutoSyncEnabled: meta.nativeAutoSyncEnabled,
            });
          }
          meta.onConflicts?.(conflicts);
        },
      });
    },
    [applyHealthConnectImport]
  );

  const handleSaveHealthSummaryToDiary = useCallback(
    (dateKey: string) => {
      const res = saveHealthSummaryToDiary(dateKey);
      if (res.saved) {
        const curEn = latestStateRef.current.language === 'en';
        showActionToast(
          res.updated
            ? curEn
              ? 'Updated Health Summary in Journal'
              : 'อัปเดตบันทึกสุขภาพในไดอารี่แล้ว'
            : curEn
            ? 'Saved Health Summary to Journal'
            : 'บันทึกลงไดอารี่เรียบร้อยแล้ว',
          res.summaryText,
          'default',
          {
            label: curEn ? 'View Journal' : 'ดูในไดอารี่',
            onClick: () => {
              setHistoryInsightsOpen(false);
              setAssistantOpen(false);
              setPlannerSelectedDate(dateKey);
              openPlannerTarget(
                { horizon: 'day', date: dateKey, diaryMode: true },
                activeTab === 'more' ? 'more' : 'dashboard'
              );
            },
          }
        );
      }
      return res;
    },
    [saveHealthSummaryToDiary, showActionToast, openPlannerTarget, activeTab]
  );

  // Auto-sync Health Connect on Android APK launch & app resume when user enabled native connection
  useEffect(() => {
    if (!isPro || !isAndroidNativeHealthConnect) return;
    if (!state.healthData?.nativeAutoSyncEnabled) return;

    void handleSyncNativeHealthConnect({ requestPermissions: false, silent: true });

    let cancelled = false;
    const removeFns: Array<() => void> = [];

    try {
      void CapacitorApp.addListener('appStateChange', ({ isActive }) => {
        if (cancelled || !isActive) return;
        if (latestStateRef.current.healthData?.nativeAutoSyncEnabled) {
          void handleSyncNativeHealthConnect({ requestPermissions: false, silent: true });
        }
      })
        .then((handle) => {
          if (cancelled) {
            void handle.remove();
          } else {
            removeFns.push(() => {
              void handle.remove();
            });
          }
        })
        .catch(() => {});

      void CapacitorApp.addListener('resume', () => {
        if (cancelled) return;
        if (latestStateRef.current.healthData?.nativeAutoSyncEnabled) {
          void handleSyncNativeHealthConnect({ requestPermissions: false, silent: true });
        }
      })
        .then((handle) => {
          if (cancelled) {
            void handle.remove();
          } else {
            removeFns.push(() => {
              void handle.remove();
            });
          }
        })
        .catch(() => {});
    } catch {
      // Safe fallback when Capacitor App plugin is absent
    }

    const onVisibilityChange = () => {
      if (
        document.visibilityState === 'visible' &&
        latestStateRef.current.healthData?.nativeAutoSyncEnabled
      ) {
        void handleSyncNativeHealthConnect({ requestPermissions: false, silent: true });
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisibilityChange);
      removeFns.forEach((fn) => fn());
    };
  }, [
    isPro,
    isAndroidNativeHealthConnect,
    state.healthData?.nativeAutoSyncEnabled,
    handleSyncNativeHealthConnect,
  ]);

  const handleRefreshLiveWeather = useCallback(
    async (force = false) => {
      const activeTodayKey = getLogicalTodayKey(latestStateRef.current.customDayStart);
      const curLang = latestStateRef.current.language;
      const existingSnap = latestStateRef.current.dailyLogs[activeTodayKey]?.weatherSnapshot;
      const cachedHasThaiLoc =
        !existingSnap?.isFallbackLocation && /[ก-๙]/.test(existingSnap?.locationLabel || '');
      if (!force && isWeatherSnapshotFresh(existingSnap) && !(curLang === 'en' && cachedHasThaiLoc)) {
        return;
      }
      setLiveWeatherLoading(true);
      try {
        const snap = await fetchLiveWeather({
          force,
          requestPermission: true,
          language: curLang,
        });
        updateDailyLog(activeTodayKey, { weatherSnapshot: snap });
      } catch {
        // Keep loading/updating indicator cleanly without injecting any mock weather
      } finally {
        setLiveWeatherLoading(false);
      }
    },
    [logicalDayKey, updateDailyLog]
  );

  // Auto-refresh live weather on app launch, foreground resume, and whenever cache exceeds 15 minutes
  useEffect(() => {
    void handleRefreshLiveWeather(false);

    let cancelled = false;
    const removeFns: Array<() => void> = [];

    try {
      void CapacitorApp.addListener('appStateChange', ({ isActive }) => {
        if (!cancelled && isActive) {
          void handleRefreshLiveWeather(false);
        }
      })
        .then((handle) => {
          if (cancelled) {
            void handle.remove();
          } else {
            removeFns.push(() => {
              void handle.remove();
            });
          }
        })
        .catch(() => {});

      void CapacitorApp.addListener('resume', () => {
        if (!cancelled) {
          void handleRefreshLiveWeather(false);
        }
      })
        .then((handle) => {
          if (cancelled) {
            void handle.remove();
          } else {
            removeFns.push(() => {
              void handle.remove();
            });
          }
        })
        .catch(() => {});
    } catch {
      // Safe fallback when Capacitor App plugin is absent
    }

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void handleRefreshLiveWeather(false);
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void handleRefreshLiveWeather(false);
      }
    }, WEATHER_CACHE_TTL_MS);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      removeFns.forEach((fn) => fn());
    };
  }, [handleRefreshLiveWeather]);

  // Layered Android Back Gesture / Hardware Back / Escape handler:
  // 1) Close topmost open modal/overlay/drawer (including child-owned modals via cancelable event)
  // 2) If on a secondary tab (planner/goals/garden), navigate back to the main Dashboard tab
  // 3) If already on Dashboard with no modal open, require double back within 2s before exiting Android app
  const lastBackExitAttemptRef = useRef<number>(0);
  const backStateRef = useRef({
    authErrorDialog,
    sharePayload,
    recentlyUnlockedSecretCat,
    recentlyUnlockedCat,
    recentlyRevealedFamilyGoal,
    recentlyReturnedCat,
    completionGoalId,
    selectedGoalDetailId,
    globalSearchOpen,
    historyInsightsOpen,
    voiceNoteOpen,
    quickNoteOpen,
    quickTxOpen,
    moodModalOpen,
    focusTimerOpen,
    tarotModalOpen,
    luckyColorsModalOpen,
    assistantOpen,
    onboardingOpen,
    onboardingModalOpen,
    onboardingSessionMode,
    initialFontModalOpen,
    familyMembersModalOpen,
    privacyOpen,
    activeNotification,
    activeGoalReminder,
    incomingFamilyCheer,
    createDbModalOpen,
    fabOpen,
    customizeMode,
    activeTab,
    language: state.language,
    rewardHistoryModalFilter,
    proPaywallOpen,
  });
  backStateRef.current = {
    authErrorDialog,
    sharePayload,
    recentlyUnlockedSecretCat,
    recentlyUnlockedCat,
    recentlyRevealedFamilyGoal,
    recentlyReturnedCat,
    completionGoalId,
    selectedGoalDetailId,
    globalSearchOpen,
    historyInsightsOpen,
    voiceNoteOpen,
    quickNoteOpen,
    quickTxOpen,
    moodModalOpen,
    focusTimerOpen,
    tarotModalOpen,
    luckyColorsModalOpen,
    assistantOpen,
    onboardingOpen,
    onboardingModalOpen,
    onboardingSessionMode,
    initialFontModalOpen,
    familyMembersModalOpen,
    privacyOpen,
    activeNotification,
    activeGoalReminder,
    incomingFamilyCheer,
    createDbModalOpen,
    fabOpen,
    customizeMode,
    activeTab,
    language: state.language,
    rewardHistoryModalFilter,
    proPaywallOpen,
  };

  const closeTopmostLayer = useCallback((): boolean => {
    const s = backStateRef.current;
    // Highest-priority global dialogs / reveal overlays
    if (s.proPaywallOpen) { setProPaywallOpen(false); return true; }
    if (s.rewardHistoryModalFilter !== null) { setRewardHistoryModalFilter(null); return true; }
    if (s.authErrorDialog) { setAuthErrorDialog(null); return true; }
    if (s.sharePayload) { setSharePayload(null); return true; }
    if (s.recentlyUnlockedSecretCat) { dismissUnlockedSecretCat(); return true; }
    if (s.recentlyUnlockedCat) { dismissUnlockedCat(); return true; }
    if (s.recentlyRevealedFamilyGoal) { setRecentlyRevealedFamilyGoal(null); return true; }
    if (s.recentlyReturnedCat) { dismissReturnedCat(); return true; }
    if (s.incomingFamilyCheer) { setIncomingFamilyCheer(null); return true; }
    if (s.completionGoalId) { setCompletionGoalId(null); return true; }
    if (s.selectedGoalDetailId) { setSelectedGoalDetailId(null); return true; }

    // Allow mounted child modals/views (Cat Detail, Shop, Confirm Dialogs, Settings mobile drill-down, Calendar Editor)
    // to intercept and close their own topmost sub-layer before closing parent modals
    if (typeof window !== 'undefined') {
      const childCloseEvent = new CustomEvent('cattery:close-topmost-modal', { cancelable: true });
      window.dispatchEvent(childCloseEvent);
      if (childCloseEvent.defaultPrevented) {
        return true;
      }
    }

    if (s.globalSearchOpen) { setGlobalSearchOpen(false); return true; }
    if (s.historyInsightsOpen) { setHistoryInsightsOpen(false); return true; }
    if (s.voiceNoteOpen) { setVoiceNoteOpen(false); return true; }
    if (s.createDbModalOpen) { setCreateDbModalOpen(false); return true; }
    if (s.quickNoteOpen) { setQuickNoteOpen(false); return true; }
    if (s.quickTxOpen) { setQuickTxOpen(false); return true; }
    if (s.moodModalOpen) { setMoodModalOpen(false); return true; }
    if (s.focusTimerOpen) { setFocusTimerOpen(false); return true; }
    if (s.tarotModalOpen) { setTarotModalOpen(false); return true; }
    if (s.luckyColorsModalOpen) { setLuckyColorsModalOpen(false); return true; }
    if (s.assistantOpen) { setAssistantOpen(false); return true; }
    if (s.onboardingOpen) {
      setOnboardingOpen(false);
      setOnboardingTemplate(null);
      setOnboardingDefaultFamily(false);
      setEditingGoal(null);
      return true;
    }
    if (s.onboardingModalOpen) {
      setOnboardingModalOpen(false);
      if (s.onboardingSessionMode === 'first_time') {
        dismissWelcomeOnboarding();
      }
      return true;
    }
    if (s.initialFontModalOpen) {
      setInitialFontModalOpen(false);
      return true;
    }
    if (s.familyMembersModalOpen) {
      setFamilyMembersModalOpen(false);
      return true;
    }
    if (s.privacyOpen) {
      setPrivacyOpen(false);
      setPrivacyInitialTab(undefined);
      return true;
    }
    if (s.activeNotification) { setActiveNotification(null); return true; }
    if (s.activeGoalReminder) { setActiveGoalReminder(null); return true; }
    if (s.fabOpen) { setFabOpen(false); return true; }
    if (s.customizeMode) { setCustomizeMode(false); return true; }
    return false;
  }, [dismissUnlockedSecretCat, dismissUnlockedCat, dismissReturnedCat, dismissWelcomeOnboarding]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      if (closeTopmostLayer()) {
        e.preventDefault();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    let cancelled = false;
    let removeBackListener: (() => void) | null = null;
    try {
      void CapacitorApp.addListener('backButton', () => {
        if (cancelled) return;
        // 1. Close topmost open modal, sheet, or overlay
        if (closeTopmostLayer()) {
          lastBackExitAttemptRef.current = 0;
          return;
        }
        // 2. If not on the main Dashboard tab, return smoothly to Dashboard
        if (backStateRef.current.activeTab !== 'dashboard') {
          lastBackExitAttemptRef.current = 0;
          handleSetActiveTab('dashboard');
          return;
        }
        // 3. At main Dashboard root: require a second back gesture within 2 seconds to exit
        const now = Date.now();
        if (now - lastBackExitAttemptRef.current < 2000) {
          lastBackExitAttemptRef.current = 0;
          void CapacitorApp.exitApp();
          return;
        }
        lastBackExitAttemptRef.current = now;
        showActionToast(
          backStateRef.current.language === 'en'
            ? 'Swipe back again to exit'
            : 'ปัดอีกครั้งเพื่อออกจากแอป'
        );
      })
        .then((handle) => {
          if (cancelled) {
            void handle.remove();
          } else {
            removeBackListener = () => {
              void handle.remove();
            };
          }
        })
        .catch(() => {});
    } catch {
      // Safe fallback on web
    }

    return () => {
      cancelled = true;
      window.removeEventListener('keydown', onKeyDown);
      removeBackListener?.();
    };
  }, [closeTopmostLayer, handleSetActiveTab, showActionToast]);

  const visibleCalendarEvents = useMemo(
    () =>
      state.calendarEvents.filter(
        (ev) => !isGoogleCalendarEventHidden(ev, state.hiddenGoogleEventIds)
      ),
    [state.calendarEvents, state.hiddenGoogleEventIds]
  );

  // Synchronize Android/iOS Capacitor Local Notifications queue whenever reminders or settings change
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void syncScheduledPhoneNotifications({
        enabled: state.notificationsEnabled !== false,
        pwaReminderSettings: state.pwaReminderSettings,
        goals: state.goals,
        bujoEntries: state.bujoEntries,
        calendarEvents: visibleCalendarEvents,
        language: state.language,
      });
    }, 350);
    return () => window.clearTimeout(timer);
  }, [
    state.notificationsEnabled,
    state.pwaReminderSettings,
    state.goals,
    state.bujoEntries,
    visibleCalendarEvents,
    state.language,
  ]);

  // Poll every 15s for due note notifications & gentle daily goal reminders
  useEffect(() => {
    if (state.notificationsEnabled === false) return;
    const checkDueReminders = () => {
      const now = new Date();
      const currentDayKey = getLogicalTodayKey(state.customDayStart, now);
      const todayMutes = loadMutedNotifsForDate(currentDayKey);
      if (todayMutes.includes(MUTE_ALL_TODAY_TOKEN)) return;

      let dueMatch: ReturnType<typeof findDueEntryNotification> = null;
      for (const entry of state.bujoEntries) {
        if (!entry.reminderEnabled) continue;
        if (todayMutes.includes(`note_${entry.id}`)) continue;
        const match = findDueEntryNotification(entry, now, currentDayKey, firedMap[entry.id]);
        if (match) {
          dueMatch = match;
          break;
        }
      }

      if (dueMatch) {
        const { entry: dueEntry, occurrenceDateKey, signature, scheduledTime, remindBeforeMinutes } =
          dueMatch;

        setActiveNotification(dueEntry);
        setActiveNotificationOccDate(occurrenceDateKey);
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
            const beforeLabel =
              remindBeforeMinutes > 0
                ? ` · ${formatRemindBeforeLabel(remindBeforeMinutes, state.language, true)}`
                : '';
            new Notification('Cattery Journal - Daily Trackers', {
              body: `${dueEntry.content} (${occurrenceDateKey} ${scheduledTime}${beforeLabel})`,
            });
          } catch {
            // ignore notification API errors in sandboxed iframes
          }
        }
        return;
      }

      // Check due To-Do List items with spoken/scheduled reminderTime
      const dueTodo = (state.todoList || []).find((todo) => {
        if (todo.done || !todo.reminderTime) return false;
        const targetDay = todo.dueDate || currentDayKey;
        if (targetDay !== currentDayKey) return false;
        if (todayMutes.includes(`todo_${todo.id}`)) return false;
        const fireKey = `todo_${todo.id}`;
        const sig = `${currentDayKey}T${todo.reminderTime}`;
        if (firedMap[fireKey] === sig) return false;
        const dueMs = new Date(`${currentDayKey}T${todo.reminderTime}:00`).getTime();
        if (Number.isNaN(dueMs)) return false;
        const diff = now.getTime() - dueMs;
        return diff >= 0 && diff <= 2 * 3600000;
      });

      if (dueTodo && dueTodo.reminderTime) {
        const fireKey = `todo_${dueTodo.id}`;
        const sig = `${currentDayKey}T${dueTodo.reminderTime}`;
        playGentleAlertChime();
        showActionToast(
          isEn ? `⏰ To-Do Reminder (${dueTodo.reminderTime})` : `⏰ เตือน To-Do (${dueTodo.reminderTime} น.)`,
          dueTodo.title,
          'default',
          {
            label: isEn ? 'Open To-Do List' : 'เปิด To-Do List',
            onClick: () =>
              openPlannerTarget(
                { horizon: 'notes', folder: 'To-Do List' },
                activeTab === 'more' ? 'more' : 'dashboard'
              ),
          }
        );
        const nextFired = { ...firedMap, [fireKey]: sig };
        setFiredMap(nextFired);
        try {
          localStorage.setItem(NOTIFIED_STORAGE_KEY, JSON.stringify(nextFired));
        } catch {
          // ignore quota error
        }
        if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
          try {
            new Notification('Cattery Journal - To-Do Reminder', {
              body: `${dueTodo.title} (${dueTodo.reminderTime})`,
              icon: '/pwa-192x192.png',
            });
          } catch {
            // ignore notification API errors
          }
        }
        return;
      }

      // Gentle older-sister daily goal reminder check (suppressed on Rest Day)
      const isRestDayNow = Boolean(state.dailyLogs[currentDayKey]?.restDay);
      if (isRestDayNow) return;

      const currentPeriod = detectCurrentTimePeriod(now, state.timePeriodSchedule, state.customDayStart);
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
        const currentTone = detectAdaptiveEmotionalTone({
          todayLog: state.dailyLogs[currentDayKey],
          sleepMinutes: getEffectiveDailyHealthMetrics(
            currentDayKey,
            state.dailyLogs,
            state.healthData,
            state.goals
          ).sleepMinutes,
        }).tone;
        const baseMsg = getGentleReminderMessage(
          formatGoalActionLabel(dueGoal, state.language),
          now.getHours(),
          state.language,
          currentTone
        );
        const reminderCue = (dueGoal.miniHabitLabel || '').trim();
        const msg =
          reminderCue && !baseMsg.includes(reminderCue)
            ? `${baseMsg}\n💡 ${state.language === 'en' ? 'Cue' : 'ตัวช่วยเตือนใจ'}: ${reminderCue}`
            : baseMsg;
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
              icon: '/pwa-192x192.png',
            });
          } catch {
            // ignore notification API errors in sandboxed iframes
          }
        }
        return;
      }

      // Scheduled daily PWA reminders (Cat Feeding, Daily Tarot, Evening Goal Summary)
      const pwaCfg = {
        catFeedingEnabled: state.pwaReminderSettings?.catFeedingEnabled ?? true,
        catFeedingTime: state.pwaReminderSettings?.catFeedingTime ?? '12:00',
        dailyTarotEnabled: state.pwaReminderSettings?.dailyTarotEnabled ?? true,
        dailyTarotTime: state.pwaReminderSettings?.dailyTarotTime ?? '08:30',
        eveningSummaryEnabled: state.pwaReminderSettings?.eveningSummaryEnabled ?? true,
        eveningSummaryTime: state.pwaReminderSettings?.eveningSummaryTime ?? '20:30',
      };

      const dispatchPwaAlert = (fireKey: string, timeStr: string, title: string, body: string) => {
        const sig = `${currentDayKey}T${timeStr}`;
        if (firedMap[fireKey] === sig) return false;
        const dueMs = new Date(`${currentDayKey}T${timeStr}:00`).getTime();
        if (Number.isNaN(dueMs)) return false;
        const diff = now.getTime() - dueMs;
        if (diff < 0 || diff > 2 * 3600000) return false;

        playGentleAlertChime();
        showActionToast(title, body);
        const nextFired = { ...firedMap, [fireKey]: sig };
        setFiredMap(nextFired);
        try {
          localStorage.setItem(NOTIFIED_STORAGE_KEY, JSON.stringify(nextFired));
        } catch {
          // ignore quota error
        }

        if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
          const notifOpts: NotificationOptions = {
            body,
            icon: '/pwa-192x192.png',
            badge: '/favicon-32x32.png',
            tag: `${fireKey}-${currentDayKey}`,
          };
          if (
            !isCapacitorNativePlatform() &&
            typeof navigator !== 'undefined' &&
            'serviceWorker' in navigator
          ) {
            navigator.serviceWorker.ready
              .then((reg) => reg.showNotification(title, notifOpts))
              .catch(() => {
                try {
                  new Notification(title, notifOpts);
                } catch {
                  // ignore sandboxed notification errors
                }
              });
          } else {
            try {
              new Notification(title, notifOpts);
            } catch {
              // ignore sandboxed notification errors
            }
          }
        }
        return true;
      };

      const isEnNow = state.language === 'en';
      if (pwaCfg.dailyTarotEnabled && !state.dailyLogs[currentDayKey]?.tarotDraw) {
        const fired = dispatchPwaAlert(
          'pwa_daily_tarot',
          pwaCfg.dailyTarotTime,
          isEnNow ? '🔮 Daily Tarot Reminder' : '🔮 ถึงเวลาเปิดไพ่ประจำวันแล้ว',
          isEnNow
            ? 'Draw your daily tarot card for a gentle note from Daily Sister.'
            : 'แวะมาเปิดไพ่ประจำวันและรับกำลังใจดีๆ จากพี่สาวประจำวันกันนะคะ'
        );
        if (fired) return;
      }

      if (pwaCfg.catFeedingEnabled) {
        const activeCats = state.cats.filter(
          (c) => c.unlocked && !c.inHallOfFame && !c.archivedRetired
        );
        const hungryCount = activeCats.filter((c) => (c.fullness ?? 100) < 85).length;
        if (activeCats.length > 0) {
          const fired = dispatchPwaAlert(
            'pwa_cat_feeding',
            pwaCfg.catFeedingTime,
            isEnNow ? '🐟 Cat Feeding Reminder' : '🐟 เตือนป้อนอาหารน้องแมว',
            hungryCount > 0
              ? isEnNow
                ? `${hungryCount} companion cat${hungryCount > 1 ? 's are' : ' is'} waiting for snacks in your Cattery!`
                : `มีน้องแมว ${hungryCount} ตัวกำลังรอขนมและคำชมอยู่ในบ้านแมวนะคะ`
              : isEnNow
              ? 'Drop by your Cattery to pat and feed your companion cats!'
              : 'แวะไปลูบหัวและป้อนขนมให้น้องแมวในบ้านแมวกันเถอะ!'
          );
          if (fired) return;
        }
      }

      if (pwaCfg.eveningSummaryEnabled) {
        const activeGoals = state.goals.filter((g) => !g.trackingEnded);
        const todayProgressMap = state.dailyLogs[currentDayKey]?.goalProgress || {};
        const doneCount = activeGoals.filter(
          (g) => (todayProgressMap[g.id] || 0) >= Math.max(1, g.dailyTarget || 1)
        ).length;
        dispatchPwaAlert(
          'pwa_evening_summary',
          pwaCfg.eveningSummaryTime,
          isEnNow ? '🌙 Evening Goal Summary' : '🌙 เตือนสรุปเป้าหมายช่วงค่ำ',
          activeGoals.length > 0
            ? isEnNow
              ? `You completed ${doneCount}/${activeGoals.length} goals today. Log your evening check-in before rest!`
              : `วันนี้คุณทำสำเร็จแล้ว ${doneCount}/${activeGoals.length} เป้าหมาย แวะมาเช็กอินสรุปวันก่อนเข้านอนกันนะคะ`
            : isEnNow
            ? 'Take a cozy minute to reflect and jot down your day.'
            : 'แวะมาจดบันทึกเรื่องราวดีๆ และสรุปวันเบาๆ ก่อนเข้านอนกันนะคะ'
        );
      }
    };

    checkDueReminders();
    const timer = window.setInterval(checkDueReminders, 15000);
    return () => window.clearInterval(timer);
  }, [
    state.bujoEntries,
    state.todoList,
    state.goals,
    state.cats,
    state.dailyLogs,
    state.language,
    state.timePeriodSchedule,
    state.customDayStart,
    state.notificationsEnabled,
    state.pwaReminderSettings,
    firedMap,
    mutedTodayIds,
    showActionToast,
  ]);

  const [heroCelebrateTick, setHeroCelebrateTick] = useState(0);

  const handleWelcomeAllCatsBack = useCallback(() => {
    welcomeAllCatsBack();
    setHeroCelebrateTick((prev) => prev + 1);
    showActionToast(
      isEn ? 'All cats welcomed with a big hug 💛' : 'กอดต้อนรับน้องๆ เรียบร้อยแล้ว 💛',
      isEn
        ? 'Your cats are jumping happily in the Cat House!'
        : 'น้องแมวทุกตัวดีใจกระโดดโลดเต้นอยู่ในบ้านแมวแล้ว'
    );
  }, [welcomeAllCatsBack, showActionToast, isEn]);

  const isAppLocked = Boolean((hasBiometricLock || hasPinLock) && !isUnlocked);

  const todayKey = getLogicalTodayKey(state.customDayStart);
  const allAlertsMutedToday = mutedTodayIds.includes(MUTE_ALL_TODAY_TOKEN);
  const todayLog = state.dailyLogs[todayKey] || {
    date: todayKey,
    goalProgress: {},
    moodTags: [],
    focusDimensions: [],
  };
  const isRestDayToday = Boolean(todayLog.restDay);
  const todayEntries = state.bujoEntries.filter((e) => doesEntryOccurOnDate(e, todayKey));
  const todayTransactionsCount = state.transactions.filter((tx) => tx.date === todayKey).length;

  // Auto-sync today's latest Health Connect step count ONLY for opted-in step-unit goals with newer post-creation real data
  const todayHealthRecord = state.healthData?.recordsByDate?.[todayKey];
  const isTodayHealthDemo =
    todayHealthRecord?.sourceOrigin === 'demo' ||
    isDemoHealthSourceLabel(todayHealthRecord?.source) ||
    isDemoHealthSourceLabel(state.healthData?.primarySource) ||
    todayLog.healthDataSource === 'demo' ||
    isDemoHealthSourceLabel(todayLog.healthConnectSource);
  const todayHealthConnectSteps = isTodayHealthDemo
    ? 0
    : todayHealthRecord?.steps ??
      (todayLog.stepsDataSource !== 'manual' ? todayLog.googleFitSteps : 0) ??
      0;
  const todayHealthUpdatedAt =
    todayHealthRecord?.updatedAt || todayLog.healthConnectUpdatedAt || '';

  useEffect(() => {
    if (isTodayHealthDemo || todayHealthConnectSteps <= 0) return;
    const recMs = todayHealthUpdatedAt ? Date.parse(todayHealthUpdatedAt) : NaN;
    const stepGoalsNeedingUpdate = state.goals.filter((g) => {
      if (g.trackingEnded) return false;
      if (g.healthConnectAutoSync !== true) return false;
      if (!isStepGoalUnit(g.unit)) return false;
      if (!isHealthConnectMetricCompatibleWithUnit('steps', g.unit)) return false;
      if (inferHealthConnectMetricForGoal(g) !== 'steps') return false;
      if (g.createdAt && g.createdAt > todayKey) return false;
      if (g.createdAt === todayKey) {
        const isoMs = g.createdAtIso ? Date.parse(g.createdAtIso) : NaN;
        const idMatch = /^goal-(\d{13})$/.exec(g.id);
        const goalCreatedMs = Number.isFinite(isoMs)
          ? isoMs
          : idMatch
          ? Number(idMatch[1])
          : NaN;
        if (Number.isFinite(goalCreatedMs) && (!Number.isFinite(recMs) || recMs <= goalCreatedMs)) {
          return false;
        }
      }
      const loggedToday = state.dailyLogs[todayKey]?.goalProgress?.[g.id] || 0;
      return loggedToday < todayHealthConnectSteps;
    });
    if (stepGoalsNeedingUpdate.length === 0) return;
    const sig = `${todayKey}:${todayHealthConnectSteps}:${todayHealthUpdatedAt}:${stepGoalsNeedingUpdate
      .map((g) => g.id)
      .sort()
      .join(',')}`;
    if (autoSyncedStepSigRef.current === sig) return;
    autoSyncedStepSigRef.current = sig;
    syncHealthConnectGoalsNow(todayKey);
  }, [
    todayKey,
    todayHealthConnectSteps,
    todayHealthUpdatedAt,
    state.goals,
    state.dailyLogs,
    syncHealthConnectGoalsNow,
  ]);

  // Phase 2: Clear Fish Reward Toast with instant shortcut to feed cats whenever self-care earns fish
  // Suppress floating fish toast while a Cat Reveal Modal is open (or queued), and fold the fish reward inside the modal instead.
  const isCatRevealActive = Boolean(
    recentlyUnlockedCat ||
      recentlyUnlockedSecretCat ||
      recentlyRevealedFamilyGoal ||
      (state.pendingUnlockCatIds && state.pendingUnlockCatIds.length > 0)
  );
  const personalFoodStock = state.foodUnits || 0;
  const sharedTreatsStock = state.sharedTreats || 0;
  useEffect(() => {
    if (prevPersonalFoodRef.current === null || prevSharedTreatsRef.current === null) {
      prevPersonalFoodRef.current = personalFoodStock;
      prevSharedTreatsRef.current = sharedTreatsStock;
      return;
    }
    const rawPersonalDelta = personalFoodStock - prevPersonalFoodRef.current;
    const rawSharedDelta = sharedTreatsStock - prevSharedTreatsRef.current;
    prevPersonalFoodRef.current = personalFoodStock;
    prevSharedTreatsRef.current = sharedTreatsStock;

    const personalDelta = rawPersonalDelta > 0 && rawPersonalDelta <= 200 ? rawPersonalDelta : 0;
    const sharedDelta = rawSharedDelta > 0 && rawSharedDelta <= 200 ? rawSharedDelta : 0;
    const totalDelta = personalDelta + sharedDelta;

    if (totalDelta <= 0) return;

    if (isCatRevealActive) {
      setRevealFishBonus((prev) => prev + totalDelta);
      setToastMessage((cur) => (cur?.variant === 'autolink' ? null : cur));
      return;
    }

    if (Date.now() < suppressFishToastUntilRef.current) return;

    let toastTitle: string;
    let toastDetail: string;
    if (personalDelta > 0 && sharedDelta > 0) {
      toastTitle = isEn
        ? `Earned +${personalDelta} cat fish & +${sharedDelta} shared treats! 🐟`
        : `ได้รับปลาให้แมวประจำตัว +${personalDelta} ตัว และขนมส่วนกลาง +${sharedDelta} ชิ้น! 🐟`;
      toastDetail = isEn
        ? 'Feed your personal cats or share treats in the Family Park.'
        : 'นำไปป้อนให้น้องแมวประจำตัวหรือแบ่งขนมในสวนบ้านครอบครัวได้เลย';
    } else if (sharedDelta > 0) {
      toastTitle = isEn
        ? `Earned +${sharedDelta} shared treats! 🍬`
        : `ได้รับขนมส่วนกลาง +${sharedDelta} ชิ้น! 🍬`;
      toastDetail = isEn
        ? 'Share treats with your secret cats and family park companions.'
        : 'นำไปป้อนให้น้องแมวพิเศษหรือน้องแมวในสวนบ้านครอบครัวได้เลย';
    } else {
      toastTitle = isEn
        ? `Earned +${personalDelta} fish for your companion cat! 🐟`
        : `ได้รับปลาให้แมวประจำตัว +${personalDelta} ตัว! 🐟`;
      toastDetail = isEn
        ? 'Feed your cats now to boost their fullness and happiness.'
        : 'นำไปป้อนให้น้องแมวอิ่มท้องและอารมณ์ดีได้เลย';
    }

    showActionToast(toastTitle, toastDetail, 'autolink', {
      label: isEn ? 'Feed my cats 🐟' : 'ไปให้อาหารน้องแมว 🐟',
      onClick: () => handleSetActiveTab('garden'),
    });
  }, [personalFoodStock, sharedTreatsStock, isCatRevealActive, isEn, showActionToast, handleSetActiveTab]);

  const handleToggleRestDay = (enabled?: boolean) => {
    const nextEnabled = typeof enabled === 'boolean' ? enabled : !isRestDayToday;
    toggleRestDay(todayKey, nextEnabled);
    if (nextEnabled) {
      setActiveGoalReminder(null);
      showActionToast(
        isEn ? '🌿 Rest Day Mode Activated' : '🌿 เปิดโหมดวันนี้ขอพักใจแล้ว',
        isEn
          ? 'Your Self-Care Days & cats are safely cared for today.'
          : 'ระบบช่วยรักษาวันดูแลตัวเองต่อเนื่องและดูแลความอิ่มให้น้องแมวแล้วนะ'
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

  const handleMarkYesterdayRestDay = (yesterdayKey: string) => {
    toggleRestDay(yesterdayKey, true);
    showActionToast(
      isEn ? '🌿 Yesterday Marked as Rest Day' : '🌿 ตั้งเมื่อวานเป็นวันพักใจแล้ว',
      isEn
        ? 'Your Self-Care Streak and companion cats are safely protected.'
        : 'อัปเดตวันดูแลตัวเองต่อเนื่อง (Streak) และดูแลน้องแมวให้เรียบร้อยแล้วค่ะ'
    );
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
            goal: resolveValidLinkedGoalForCat(cat, state.goals, state.cats),
            care: getCatCareStatus(cat, todayKey, {
              isRestDay: isRestDayToday,
              dailyLogs: state.dailyLogs,
            }),
          }));
  const runawayAlertItems = catCareAlerts.filter((item) => item.care.isRunaway);
  const warningAlertItems = catCareAlerts.filter(
    (item) => !item.care.isRunaway && item.care.isWarningBeforeRunaway
  );
  const allAlertedCats = [...runawayAlertItems, ...warningAlertItems];

  const openProPaywall = (reason: ProPaywallReason = 'general') => {
    setProPaywallReason(reason);
    setProPaywallOpen(true);
  };

  const handlePurchasePro = async () => {
    const res = await purchaseCatteryPro();
    if (res.success) {
      setIsPro(true);
      showActionToast(
        isEn ? 'Cattery Pro Activated' : 'ปลดล็อก Cattery Pro แล้ว',
        isEn ? res.messageEn : res.messageTh
      );
    }
    return res;
  };

  const handleRestorePro = async () => {
    const res = await restoreCatteryProPurchase();
    if (res.restored) {
      setIsPro(true);
      showActionToast(
        isEn ? 'Cattery Pro Restored' : 'กู้คืนสิทธิ์ Cattery Pro แล้ว',
        isEn ? res.messageEn : res.messageTh
      );
    }
    return res;
  };

  const handleToggleDevProAccess = (enabled: boolean) => {
    writeDevProAccessOverride(enabled);
    setIsPro(enabled || readIsProStored());
    showActionToast(
      enabled
        ? isEn
          ? 'Developer Pro Access: ON'
          : 'เปิดใช้งานสิทธิ์ Pro แล้ว (โหมดนักพัฒนา)'
        : isEn
        ? 'Developer Pro Access: OFF (Free Mode)'
        : 'สลับกลับเป็นโหมด Free แล้ว',
      enabled
        ? isEn
          ? 'All Pro features (Health Connect, Sync, Unlimited Goals) are unlocked for testing.'
          : 'ปลดล็อกฟีเจอร์ Pro ทั้งหมดสำหรับการทดสอบแล้ว'
        : isEn
        ? 'Returned to standard Free-tier access with Cattery Pro paywall active.'
        : 'กลับสู่สิทธิ์ Free ตามปกติ พร้อมแสดงหน้าแนะนำ Cattery Pro เมื่อแตะฟีเจอร์ที่ล็อกไว้'
    );
  };

  const handleUnlockDevMode = () => {
    writeDevModeStored(true);
    setDevModeUnlocked(true);
    showActionToast(
      isEn ? 'Developer Mode Enabled' : 'เปิดโหมดนักพัฒนาแล้ว',
      isEn
        ? 'Developer Pro Access switch and QA tools are now visible in Settings.'
        : 'แสดงสวิตช์ "โหมดนักพัฒนา: เปิดใช้งานสิทธิ์ Pro" และเครื่องมือทดสอบในหน้าตั้งค่าแล้ว'
    );
  };

  const handleDisableDevMode = () => {
    writeDevModeStored(false);
    writeDevProAccessOverride(false);
    setDevModeUnlocked(false);
    const effectivePro = readIsProStored();
    setIsPro(effectivePro);
    if (isDemoMode) {
      handleExitDemoMode();
    }
    showActionToast(
      isEn ? 'Developer Mode Hidden' : 'ปิดโหมดนักพัฒนาแล้ว',
      effectivePro
        ? isEn
          ? 'Developer menu hidden. Your purchased Cattery Pro access remains active.'
          : 'ซ่อนเมนูนักพัฒนาแล้ว (คงสิทธิ์ Cattery Pro ที่สั่งซื้อไว้ตามปกติ)'
        : isEn
        ? 'Developer menu hidden and reset to standard Free mode.'
        : 'ซ่อนเมนูนักพัฒนาและรีเซ็ตสิทธิ์กลับเป็นโหมด Free แล้ว'
    );
  };

  const openOnboarding = (
    dimension?: LifeDimension,
    forceFamily?: boolean,
    template?: SampleGoalTemplate | null,
    bindCatId?: string
  ) => {
    const isFamilyTarget = Boolean(
      forceFamily || (activeTab === 'goals' && goalsScopeView === 'family')
    );
    if (isFamilyTarget) {
      if (!isPro) {
        openProPaywall('family');
        return;
      }
      if ((activeFamilyRoom?.sharedGoals?.length || 0) >= FAMILY_MAX_GOALS) {
        showActionToast(
          isEn
            ? `Quota reached (${FAMILY_MAX_GOALS}/${FAMILY_MAX_GOALS} goals)`
            : `ครบโควตา ${FAMILY_MAX_GOALS} เป้าหมายแล้ว`,
          isEn
            ? 'Renew a completed goal or create more in Personal Goals!'
            : 'กดต่ออายุเป้าหมายเดิม หรือสร้างเป้าหมายส่วนตัวเพิ่มได้นะ'
        );
        return;
      }
    }
    const totalPersonalGoalsCount = countPersonalGoalsForQuota(state.goals, state.cats);
    if (!isPro && !isFamilyTarget && totalPersonalGoalsCount >= FREE_MAX_GOALS) {
      openProPaywall('goals');
      return;
    }
    setEditingGoal(null);
    setOnboardingDim(dimension);
    setOnboardingTemplate(template || null);
    setOnboardingDefaultFamily(isFamilyTarget);
    setOnboardingBindCatId(bindCatId || null);
    setOnboardingOpen(true);
  };

  const openEditGoal = (goal: Goal) => {
    setEditingGoal(goal);
    setOnboardingTemplate(null);
    setOnboardingBindCatId(null);
    setOnboardingDim(goal.dimension);
    setOnboardingOpen(true);
  };

  const openTimeAssistant = (
    period?: TimePeriod,
    morningTab?: 'focus' | 'dream' | 'tarot' | 'colors'
  ) => {
    if (morningTab === 'colors') {
      recordFeatureUsage('lucky-colors');
      setLuckyColorsModalOpen(true);
      return;
    }
    recordFeatureUsage(morningTab === 'tarot' ? 'tarot' : 'sister');
    setAssistantPeriod(
      period || detectCurrentTimePeriod(new Date(), state.timePeriodSchedule, state.customDayStart)
    );
    setAssistantMorningTab(morningTab);
    setAssistantOpen(true);
  };

  const handleSnoozeNotification = (entry: BuJoEntry) => {
    const occDate = activeNotificationOccDate || todayKey;
    if (isRecurringEntry(entry)) {
      // Keep the recurring schedule intact; simply re-alert in 15 minutes
      setActiveNotification(null);
      setActiveNotificationOccDate(null);
      showActionToast(
        isEn ? 'Snoozed 15 minutes' : 'เลื่อนการแจ้งเตือนออกไป 15 นาทีแล้ว',
        entry.content
      );
      window.setTimeout(() => {
        setActiveNotification(entry);
        setActiveNotificationOccDate(occDate);
        playGentleAlertChime();
      }, 15 * 60000);
      return;
    }

    const snoozeDate = new Date(Date.now() + 15 * 60000);
    const nextDate = formatLocalDateKey(snoozeDate);
    const nextTime = `${String(snoozeDate.getHours()).padStart(2, '0')}:${String(
      snoozeDate.getMinutes()
    ).padStart(2, '0')}`;
    updateBuJoEntry(entry.id, {
      reminderEnabled: true,
      reminderDate: nextDate,
      reminderTime: nextTime,
      remindBeforeMinutes: 0,
    });
    setActiveNotification(null);
    setActiveNotificationOccDate(null);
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
        date: getLogicalTodayKey(state.customDayStart),
      });
      setActiveTab('planner');
    }
  };

  if (isAppLocked) {
    return (
      <AppLockScreen
        language={state.language}
        biometricEnabled={Boolean(state?.privacy?.biometricEnabled)}
        biometricCredentialId={state?.privacy?.biometricCredentialId}
        pinEnabled={hasPinLock}
        expectedPinHash={resolvedPinHash}
        onUnlock={() => {
          backgroundSinceRef.current = null;
          blurSinceRef.current = null;
          writeLastActiveTimestamp(Date.now());
          setIsUnlocked(true);
          if (!hasPinLock) {
            setPrivacyInitialTab('data');
            setPrivacyInitialPinSetup(true);
            setPrivacyOpen(true);
            showActionToast(
              isEn ? 'Set Backup 4-Digit PIN' : 'กรุณาตั้งรหัส PIN สำรองทันที',
              isEn
                ? 'Please set a 4-digit PIN to pair with Fingerprint / Face unlock.'
                : 'เพื่อความปลอดภัย กรุณาตั้งรหัส PIN 4 หลักคู่กับการสแกนลายนิ้วมือ / ใบหน้าค่ะ'
            );
          }
        }}
      />
    );
  }

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip bg-[#FAF8F4] dark:bg-[#101714] text-[#1A1A1A] dark:text-[#EDF2EE] flex flex-col">
      <AppSplashScreen language={state.language} ready={cloudAuthReady} />
      {/* Top Navigation Bar (Today's Command Center contract) */}
      <header className="sticky top-0 z-30 min-h-[56px] md:min-h-[64px] pb-1.5 pt-safe-header w-full bg-white/92 dark:bg-[#101714]/92 backdrop-blur-md border-b border-black/8 dark:border-white/10">
        <div className="max-w-6xl mx-auto min-h-[44px] md:min-h-[52px] px-2.5 sm:px-5 lg:px-6 flex items-center justify-between gap-1.5 sm:gap-2 md:gap-3 lg:gap-6">
          {/* Left: Clean 2-Line Sans-Serif App Brand (Cattery Journal / Daily Tracker) */}
          <button
            type="button"
            onClick={() => handleSetActiveTab('dashboard')}
            className="flex flex-col items-start justify-center shrink-0 text-left py-0.5"
          >
            <span className="font-brand text-[16px] sm:text-[18px] font-extrabold tracking-tight leading-tight whitespace-nowrap text-[#1A2620] dark:text-white">
              Cattery Journal
            </span>
            <span className="font-brand text-[11px] sm:text-[12px] font-semibold tracking-wide leading-tight whitespace-nowrap text-[#6A7870] dark:text-[#98A69D]">
              Daily Tracker
            </span>
          </button>

          {/* Center (Desktop/Tablet): Clean 5-tab navigation */}
          <nav
            aria-label={state.language === 'en' ? 'Main menu' : 'เมนูหลัก'}
            className="hidden md:flex items-center gap-4 lg:gap-6 text-sm font-semibold text-[#5E6B63] dark:text-[#98A69D] min-w-0"
          >
            {[
              { id: 'dashboard', label: t.navDashboard },
              { id: 'goals', label: t.navGoals },
              { id: 'planner', label: t.navPlanner },
              { id: 'garden', label: t.navCats },
              { id: 'more', label: t.navMore },
            ].map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSetActiveTab(item.id as MainTab)}
                  className={`whitespace-nowrap shrink-0 py-1.5 border-b-2 transition-colors ${
                    active
                      ? 'text-[#1A2620] dark:text-white border-[var(--accent)]'
                      : 'border-transparent hover:text-[#1A2620] dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Right: Clean Circular Icon Buttons (Search + Settings) */}
          <div className="shrink-0 flex items-center gap-2">
            <button
              type="button"
              data-elderly-compact="true"
              onClick={() => setGlobalSearchOpen(true)}
              aria-label={isEn ? 'Search' : 'ค้นหา'}
              title={isEn ? 'Search' : 'ค้นหา'}
              className="w-10 h-10 sm:w-11 sm:h-11 rounded-full border border-black/10 dark:border-white/15 bg-white dark:bg-[#17211C] text-[#1A2620] dark:text-[#EDF2EE] hover:border-[var(--accent)] hover:text-[var(--accent)] dark:hover:text-[var(--accent-dark-text)] transition-colors inline-flex items-center justify-center shrink-0 cursor-pointer"
            >
              <Search className="w-5 h-5 shrink-0" strokeWidth={2} />
            </button>
            <button
              type="button"
              data-elderly-compact="true"
              onClick={() => {
                setPrivacyInitialTab(undefined);
                setPrivacyOpen(true);
              }}
              aria-label={isEn ? 'Settings' : 'ตั้งค่า'}
              title={isEn ? 'Settings' : 'ตั้งค่า'}
              className="w-10 h-10 sm:w-11 sm:h-11 rounded-full border border-black/10 dark:border-white/15 bg-white dark:bg-[#17211C] text-[#1A2620] dark:text-[#EDF2EE] hover:border-[var(--accent)] hover:text-[var(--accent)] dark:hover:text-[var(--accent-dark-text)] transition-colors inline-flex items-center justify-center shrink-0 cursor-pointer"
            >
              <Settings className="w-5 h-5 shrink-0" strokeWidth={2} />
            </button>
          </div>
        </div>
      </header>

      {/* Subtle Demo Preview Mode Banner (hidden when Clean Screenshot Mode is enabled) */}
      {devModeUnlocked && isDemoMode && !hideDemoBanner && (
        <div
          role="status"
          className="w-full bg-amber-50 dark:bg-[#241E12] border-b border-amber-400/40 dark:border-amber-500/30"
        >
          <div className="max-w-6xl mx-auto px-3 sm:px-5 lg:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0 text-amber-900 dark:text-amber-200 font-medium">
              <span aria-hidden="true">🧪</span>
              <span className="leading-snug">
                {demoProfile === 'free_7d'
                  ? isEn
                    ? 'Demo Free Mode (7 Days · 3 Cats · Local Family) — Cloud Sync paused'
                    : 'โหมดจำลอง Demo Free (7 วัน · แมว 3 ตัว · ครอบครัวจำลอง) — ระงับซิงก์ Cloud ชั่วคราว'
                  : demoProfile === 'pro_14d'
                  ? isEn
                    ? 'Demo Pro Mode (14 Days · 5 Cats · Local Family) — Cloud Sync paused'
                    : 'โหมดจำลอง Demo Pro (14 วัน · แมว 5 ตัว · ครอบครัวจำลอง) — ระงับซิงก์ Cloud ชั่วคราว'
                  : isEn
                  ? 'Demo Preview Mode (30 Days · All 23 Cats) — Cloud Sync paused to protect your real data'
                  : 'กำลังอยู่ในโหมดจำลองข้อมูลเต็มรูปแบบ (30 วัน · แมวครบ 23 ตัว) — ระงับซิงก์ Cloud ชั่วคราว'}
              </span>
            </div>
            <button
              type="button"
              onClick={handleExitDemoMode}
              className="min-h-[32px] px-3 py-1 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              {isEn ? 'Exit Demo Mode (Restore Real Data)' : 'ปิดโหมดจำลอง (กลับสู่ข้อมูลจริง)'}
            </button>
          </div>
        </div>
      )}

      {/* Main Content Container (generous bottom clearance so floating + FAB & mobile nav never cover the last item) */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-3 sm:px-6 pt-4 sm:pt-5 pb-40 md:pb-28 overflow-x-clip">
        {/* Single Consolidated Welcome Card on secondary tabs (Home, Goals, Cattery, More & Direct Views stay alert-banner free) */}
        {!plannerDirectView && activeTab !== 'garden' && activeTab !== 'dashboard' && activeTab !== 'goals' && activeTab !== 'more' && allAlertedCats.length > 0 && (() => {
          const leadCat = allAlertedCats[0].cat;
          const othersCount = allAlertedCats.length - 1;
          return (
            <div
              role="status"
              className="mb-4 rounded-2xl bg-[#FFFDF9] dark:bg-[#1E1A17] border border-[var(--accent-border)] px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs"
            >
              <div className="flex items-start gap-3 min-w-0 flex-1">
                <span className="w-9 h-9 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent-dark-text)] flex items-center justify-center shrink-0 text-base mt-0.5" aria-hidden="true">
                  🐾
                </span>
                <p className="text-xs sm:text-sm font-medium text-[#1A2620] dark:text-[#EDF2EE] leading-relaxed break-words">
                  {isEn
                    ? othersCount > 0
                      ? `Welcome back! ${leadCat.name} and ${othersCount} friend${othersCount > 1 ? 's' : ''} missed you so much.`
                      : `Welcome back! ${leadCat.name} missed you so much. Say a quick hello?`
                    : othersCount > 0
                    ? `ยินดีต้อนรับกลับมานะ! น้อง${leadCat.name}และเพื่อนๆ อีก ${othersCount} ตัวคิดถึงคุณจัง แวะทักทายน้องสักนิดไหม?`
                    : `ยินดีต้อนรับกลับมานะ! น้อง${leadCat.name}คิดถึงคุณจัง แวะทักทายน้องสักนิดไหม?`}
                </p>
              </div>
              <button
                type="button"
                onClick={handleWelcomeAllCatsBack}
                className="min-h-[40px] px-4 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 inline-flex items-center justify-center gap-1.5"
              >
                <Heart className="w-3.5 h-3.5 fill-current shrink-0" />
                <span>{isEn ? 'Hug & Welcome Cats' : 'กอดต้อนรับน้องๆ'}</span>
              </button>
            </div>
          );
        })()}
        {activeTab === 'dashboard' && (
          <ErrorBoundary variant="section" language={state.language} sectionLabel={isEn ? 'Home' : 'หน้าหลัก'}>
          <DashboardView
            state={state}
            minimalMode={minimalMode}
            isDemoMode={isDemoMode}
            customizeMode={customizeMode}
            onExitCustomizeMode={() => setCustomizeMode(false)}
            availableMilestoneCoins={availableMilestoneCoins}
            alertedCats={allAlertedCats.map((item) => item.cat)}
            heroCelebrateTick={heroCelebrateTick}
            onWelcomeAllCatsBack={handleWelcomeAllCatsBack}
            onOpenTimeAssistant={openTimeAssistant}
            onAddBuJoEntry={handleAddBuJoEntryWithReminder}
            onCompleteTask={(id) => updateBuJoStatus(id, 'done')}
            onToggleTodoItem={toggleTodoItem}
            onRescheduleTask={(id, targetDate, reminderTime) =>
              rescheduleBuJoEntry(id, targetDate, reminderTime)
            }
            onAwardTaskXp={(xp = 10) => awardCatTaskXp(xp)}
            onLogGoalProgress={(goalId, amount) => logGoalProgress(goalId, amount)}
            onSnoozeGoalToday={(goalId) => dismissGoalReminderToday(goalId, todayKey)}
            onUnsnoozeGoalToday={(goalId) => restoreGoalReminderToday(goalId, todayKey)}
            onUpdateDailyLog={(dateKey, patch) => updateDailyLog(dateKey, patch)}
            onAddTransaction={handleAddTransactionWithReminder}
            onPetCat={petCat}
            onFeedCat={feedCat}
            onPlayWithCat={playWithCat}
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
            onNavigateGoal={(goalId) => navigateToSpecificGoal(goalId)}
            onOpenTarotDirect={() => {
              recordFeatureUsage('tarot');
              setTarotModalOpen(true);
            }}
            onOpenMoodModal={() => {
              recordFeatureUsage('mood');
              setMoodModalOpen(true);
            }}
            onOpenQuickTransaction={() => {
              recordFeatureUsage('finance');
              setQuickTxContext({});
              setQuickTxOpen(true);
            }}
            onOpenLuckyColorsDirect={() => {
              recordFeatureUsage('lucky-colors');
              setLuckyColorsModalOpen(true);
            }}
            onOpenFamilyStatusOrManage={() => {
              recordFeatureUsage('family');
              if (activeFamilyRoom) {
                setFamilyMembersModalOpen(true);
              } else {
                openFamilyManagement();
              }
            }}
            onOpenFocusTimer={() => {
              recordFeatureUsage('focus');
              setFocusTimerOpen(true);
            }}
            onFocusCat={handleFocusCat}
            onOpenPlannerTarget={(target) => openPlannerTarget(target, 'dashboard')}
            onOpenVoiceNote={() => setVoiceNoteOpen(true)}
            onOpenQuickNote={() => {
              setQuickNoteContext({ type: 'note', date: todayKey });
              setQuickNoteOpen(true);
            }}
            onToggleRestDay={handleToggleRestDay}
            onMarkYesterdayRestDay={handleMarkYesterdayRestDay}
            onOpenYesterdayCatchup={(yKey) => setYesterdayCatchupDateKey(yKey)}
            onActionToast={showActionToast}
            familyRoom={activeFamilyRoom}
            currentFamilyUid={effectiveFamilyUid}
            currentUserName={state.userName || cloudUser?.displayName || (isEn ? 'Me' : 'ฉัน')}
            onLogFamilyGoalProgress={handleLogFamilyGoalProgress}
            onSendFamilyCheer={handleSendFamilyCheer}
            sharedTreats={state.sharedTreats ?? 0}
            onCareFamilyGoalCat={handleCareFamilyGoalCat}
            onOpenFamilyManage={openFamilyManagement}
            onToggleGoalHealthConnect={(goalId, enabled) => {
              if (!isPro && enabled) {
                openProPaywall('sync');
                return;
              }
              updateGoal(goalId, { healthConnectAutoSync: enabled });
              if (enabled) {
                window.setTimeout(() => syncHealthConnectGoalsNow(todayKey, goalId), 40);
              }
            }}
            onSyncHealthConnectGoalsNow={syncHealthConnectGoalsNow}
            onOpenHistoryInsights={openHistoryInsights}
            onSyncNativeHealthConnect={(requestPermissions) =>
              handleSyncNativeHealthConnect({ requestPermissions, silent: false })
            }
            nativeHealthSyncBusy={nativeHealthSyncBusy}
            onOpenManualHealthEntry={(dk) => setManualHealthEntryDate(dk || todayKey)}
            onSaveHealthToDiary={handleSaveHealthSummaryToDiary}
            isPro={isPro}
            onRequestPro={openProPaywall}
            weatherLoading={liveWeatherLoading}
            onRefreshWeather={() => handleRefreshLiveWeather(true)}
          />
          </ErrorBoundary>
        )}

        {activeTab === 'goals' && (
          <ErrorBoundary variant="section" language={state.language} sectionLabel={isEn ? 'Goals & Insights' : 'เป้าหมายและสถิติ'}>
          <div data-pastel-section="goals">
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
            onPetCat={petCat}
            onFeedCat={feedCat}
            onPlayWithCat={playWithCat}
            onFeedCatQuick={(catId) => {
              const targetCat = state.cats.find((c) => c.id === catId);
              if (targetCat && targetCat.foodUnits >= 20 && targetCat.fullness < 95) {
                feedCat(catId, 'snack');
                return true;
              }
              return false;
            }}
            onOpenOnboarding={openOnboarding}
            onEditGoal={openEditGoal}
            onDeleteGoal={deleteGoal}
            onLogGoalProgress={(goalId, amount) => logGoalProgress(goalId, amount)}
            onSnoozeGoalToday={(goalId) => dismissGoalReminderToday(goalId, todayKey)}
            onUnsnoozeGoalToday={(goalId) => restoreGoalReminderToday(goalId, todayKey)}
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
            onViewGoalStats={openGoalHistoryInsights}
            onActionToast={showActionToast}
            familyRoom={activeFamilyRoom}
            currentFamilyUid={effectiveFamilyUid}
            currentUserName={state.userName || cloudUser?.displayName || (isEn ? 'Me' : 'ฉัน')}
            initialScope={goalsScopeView}
            onScopeChange={setGoalsScopeView}
            onOpenFamilyManage={openFamilyManagement}
            onCreateFamilyGoal={() => {
              if (!isPro) {
                openProPaywall('family');
                return;
              }
              if ((activeFamilyRoom?.sharedGoals?.length || 0) >= FAMILY_MAX_GOALS) {
                showActionToast(
                  isEn
                    ? `Quota reached (${FAMILY_MAX_GOALS}/${FAMILY_MAX_GOALS} goals)`
                    : `ครบโควตา ${FAMILY_MAX_GOALS} เป้าหมายแล้ว`,
                  isEn
                    ? 'Renew a completed goal or create more in Personal Goals!'
                    : 'กดต่ออายุเป้าหมายเดิม หรือสร้างเป้าหมายส่วนตัวเพิ่มได้นะ'
                );
                return;
              }
              setEditingGoal(null);
              setOnboardingDim('relationships');
              setOnboardingDefaultFamily(true);
              setOnboardingOpen(true);
            }}
            onLogFamilyGoalProgress={(goalId, delta) => handleLogFamilyGoalProgress(goalId, delta)}
            onUpdateFamilyGoal={handleUpdateFamilyGoal}
            onRenewFamilyGoal={handleRenewFamilyGoal}
            onDeleteFamilyGoal={handleDeleteFamilyGoal}
            onSubmitFamilyGoalChangeRequest={handleSubmitFamilyGoalChangeRequest}
            onResolveFamilyGoalChangeRequest={handleResolveFamilyGoalChangeRequest}
            sharedTreats={state.sharedTreats ?? 0}
            onCareFamilyGoalCat={handleCareFamilyGoalCat}
            onSendFamilyCheer={handleSendFamilyCheer}
            onImportHealthConnect={handleImportHealthConnectWithConflictCheck}
            onSetHealthConnectSettings={setHealthConnectSettings}
            onSyncHealthConnectGoalsNow={syncHealthConnectGoalsNow}
            onSyncNativeHealthConnect={(requestPermissions) =>
              handleSyncNativeHealthConnect({ requestPermissions, silent: false })
            }
            nativeHealthSyncBusy={nativeHealthSyncBusy}
            isAndroidNativeHealthConnect={isAndroidNativeHealthConnect}
            onOpenRewardHistory={(filter = 'all') => setRewardHistoryModalFilter(filter)}
            onToggleGoalHealthConnect={(goalId, enabled) => {
              if (!isPro && enabled) {
                openProPaywall('sync');
                return;
              }
              updateGoal(goalId, { healthConnectAutoSync: enabled });
              if (enabled) {
                window.setTimeout(() => syncHealthConnectGoalsNow(todayKey, goalId), 40);
              }
            }}
            isPro={isPro}
            onRequestPro={openProPaywall}
          />
          </div>
          </ErrorBoundary>
        )}

        {activeTab === 'planner' && (
          <ErrorBoundary variant="section" language={state.language} sectionLabel={isEn ? 'Journal & Planner' : 'สมุดบันทึกและแพลนเนอร์'}>
          <PlannerView
            state={state}
            minimalMode={minimalMode}
            customizeMode={customizeMode}
            onExitCustomizeMode={() => setCustomizeMode(false)}
            onToggleSection={togglePlannerSection}
            onMoveSection={movePlannerSection}
            onResetLayout={resetPlannerConfig}
            launchTarget={plannerLaunchTarget}
            onConsumeLaunchTarget={() => setPlannerLaunchTarget(null)}
            directView={plannerDirectView}
            onExitDirectView={() => {
              const backTab = plannerDirectView?.returnTab || 'dashboard';
              setPlannerDirectView(null);
              handleSetActiveTab(backTab);
            }}
            onAddBuJoEntry={handleAddBuJoEntryWithReminder}
            onUpdateBuJoEntry={updateBuJoEntry}
            onRescheduleBuJoEntry={rescheduleBuJoEntry}
            onAddCustomFolder={addCustomFolder}
            onDeleteCustomFolder={deleteCustomFolder}
            onUpdateFolderDatabase={updateFolderDatabase}
            onUpdateBuJoStatus={updateBuJoStatus}
            onDeleteBuJoEntry={deleteBuJoEntry}
            onLogGoalProgress={logGoalProgress}
            onUpdateDailyLog={updateDailyLog}
            onAddTransaction={handleAddTransactionWithReminder}
            onUpdateTransaction={updateTransaction}
            onDeleteTransaction={deleteTransaction}
            onUpdateBudgetSettings={updateBudgetSettings}
            onCreateBudgetGoal={() => openOnboarding('finance')}
            onMergeCalendarEvents={mergeCalendarEvents}
            onAddLocalCalendarEvent={addLocalCalendarEvent}
            onDeleteCalendarEvent={deleteCalendarEvent}
            onHideGoogleCalendarEvent={hideGoogleCalendarEvent}
            onAddCustomActivity={addCustomActivity}
            onDeleteCustomActivity={deleteCustomActivity}
            onAddShoppingItem={handleUnifiedAddShoppingItem}
            onUpdateShoppingItem={updateShoppingItem}
            onToggleShoppingItem={handleUnifiedToggleShoppingItem}
            onDeleteShoppingItem={handleUnifiedDeleteShoppingItem}
            onClearCheckedShoppingItems={handleUnifiedClearCheckedShoppingItems}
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
            familyRoom={activeFamilyRoom}
            familyPrivacy={effectiveFamilyPrivacy}
            onAddFamilyCalendarItem={handleAddFamilyCalendarItem}
            onDeleteFamilyCalendarItem={handleDeleteFamilyCalendarItem}
            onAddFamilyHouseItem={handleAddFamilyHouseItem}
            onToggleFamilyHouseItem={handleToggleFamilyHouseItem}
            onDeleteFamilyHouseItem={handleDeleteFamilyHouseItem}
            onOpenFamilyManage={openFamilyManagement}
            selectedDate={plannerSelectedDate}
            onSelectDate={setPlannerSelectedDate}
            onSaveHealthToDiary={handleSaveHealthSummaryToDiary}
            onOpenQuickNote={(dateKey) => {
              setQuickNoteContext({ type: 'note', date: dateKey });
              setQuickNoteOpen(true);
            }}
            onOpenAddAppointment={() => {
              setQuickNoteContext({
                type: 'event',
                date: todayKey,
                reminderEnabled: true,
                contextBadge: isEn
                  ? '📅 New Appointment & Reminder'
                  : '📅 เพิ่มนัดหมาย & แจ้งเตือน',
              });
              setQuickNoteOpen(true);
            }}
            isPro={isPro}
            onRequestPro={openProPaywall}
          />
          </ErrorBoundary>
        )}

        {activeTab === 'garden' && (
          <ErrorBoundary variant="section" language={state.language} sectionLabel={isEn ? 'Cat House' : 'บ้านแมวของฉัน'}>
          <CatSanctuaryView
            cats={state.cats}
            goals={state.goals}
            dailyLogs={state.dailyLogs}
            totalCatPets={state.totalCatPets ?? 0}
            foodUnits={state.foodUnits}
            sharedTreats={state.sharedTreats ?? 0}
            points={state.points}
            availableMilestoneCoins={availableMilestoneCoins}
            ownedRoomItems={state.ownedCatRoomItems || []}
            placedRoomItems={state.placedCatRoomItems || []}
            placedParkItems={state.placedParkItems || []}
            language={state.language}
            catteryConfig={state.catteryConfig}
            customizeMode={customizeMode}
            onExitCustomizeMode={() => setCustomizeMode(false)}
            onToggleSection={toggleCatterySection}
            onMoveSection={moveCatterySection}
            onResetLayout={resetCatteryConfig}
            onFeedCat={feedCat}
            onPetCat={petCat}
            onPlayWithCat={playWithCat}
            onRenameCat={renameCat}
            onChallengeGoalUpgrade={(goalId) => challengeGoalUpgrade(goalId)}
            onDismissChubbyChallenge={dismissChubbyChallenge}
            onBuyRoomItem={buyCatRoomItem}
            onTogglePlaceRoomItem={togglePlaceCatRoomItem}
            onTogglePlaceParkItem={togglePlaceCatParkItem}
            onEditGoal={openEditGoal}
            onScaleGoalTarget={scaleGoalTarget}
            onLogGoalProgress={(goalId, amount) => logGoalProgress(goalId, amount ?? 1)}
            onNavigateGoals={(goalId) => {
              if (goalId && activeFamilyRoom?.sharedGoals.some((fg) => fg.id === goalId)) {
                setGoalsScopeView('family');
              }
              navigateToSpecificGoal(goalId);
            }}
            onOpenOnboarding={openOnboarding}
            onBindGoalToCat={bindGoalToCat}
            onShareCat={(cat) => setSharePayload({ mode: 'cat', cat })}
            onMoveCatPosition={moveCatPosition}
            onResetCatPositions={resetCatPositions}
            onAssignCatScene={assignCatScene}
            onOpenGoalCompletion={(goalId) => setCompletionGoalId(goalId)}
            onOpenRewardHistory={(filter = 'coins') => setRewardHistoryModalFilter(filter)}
            onDismissRunawayAlert={(catId) => {
              dismissRunawayAlert(catId);
              muteNotificationForToday(`cat_${catId}`);
            }}
            timePeriodSchedule={state.timePeriodSchedule}
            customDayStart={state.customDayStart}
            focusedCatId={focusedCatId}
            onClearFocusedCat={() => setFocusedCatId(null)}
            onActionToast={showActionToast}
            familyRoom={activeFamilyRoom}
            currentFamilyUid={effectiveFamilyUid}
            familyParkCelebration={familyParkCelebration}
            onOpenFamilyManage={openFamilyManagement}
            onSendFamilyCheer={handleSendFamilyCheer}
            onCareFamilyCat={handleCareFamilyCat}
            onCareFamilyGoalCat={handleCareFamilyGoalCat}
            onUpdateFamilyGoalCat={handleUpdateFamilyGoalCat}
            onOpenFamilyGoalOnboarding={() => openOnboarding(undefined, true)}
            launchTab={catteryLaunchTab}
            onConsumeLaunchTab={() => setCatteryLaunchTab(null)}
            isPro={isPro}
            onRequestPro={openProPaywall}
          />
          </ErrorBoundary>
        )}

        {activeTab === 'more' && (
          <ErrorBoundary variant="section" language={state.language} sectionLabel={isEn ? 'More (All Features)' : 'เพิ่มเติม (เมนูทั้งหมด)'}>
            <MoreHubView
              language={state.language}
              familyRoom={activeFamilyRoom}
              currentFamilyUid={effectiveFamilyUid}
              todayKey={todayKey}
              onOpenFamilySpace={() => {
                recordFeatureUsage('family');
                if (activeFamilyRoom) {
                  setFamilyMembersModalOpen(true);
                } else {
                  openFamilyManagement();
                }
              }}
              onSendFamilyCheer={handleSendFamilyCheer}
              onOpenSearch={() => setGlobalSearchOpen(true)}
              onOpenDiary={() =>
                openPlannerTarget(
                  { horizon: 'day', date: todayKey, diaryMode: true },
                  'more'
                )
              }
              onOpenShoppingList={() =>
                openPlannerTarget({ horizon: 'notes', folder: 'shopping' }, 'more')
              }
              onOpenTodoList={() =>
                openPlannerTarget({ horizon: 'notes', folder: 'todo' }, 'more')
              }
              onOpenAppointments={() =>
                openPlannerTarget({ horizon: 'appointments' }, 'more')
              }
              onOpenCollections={() =>
                openPlannerTarget({ horizon: 'notes', folder: '__hub__' }, 'more')
              }
              onOpenFinance={() => openPlannerTarget({ horizon: 'finance' }, 'more')}
              onOpenMood={() => openPlannerTarget({ horizon: 'mood', date: todayKey }, 'more')}
              onOpenPeriod={() =>
                openPlannerTarget({ horizon: 'period', date: todayKey }, 'more')
              }
              showPeriodTile={state.periodSettings?.enabled !== false}
              onOpenHealth={() => openHistoryInsights('activity')}
              onOpenTarot={() => {
                recordFeatureUsage('tarot');
                setTarotModalOpen(true);
              }}
              onOpenLuckyColors={() => {
                recordFeatureUsage('lucky-colors');
                setLuckyColorsModalOpen(true);
              }}
              onOpenSister={() => openTimeAssistant()}
              onOpenGoals={() => handleSetActiveTab('goals')}
              onOpenFocus={() => {
                recordFeatureUsage('focus');
                setFocusTimerOpen(true);
              }}
              onOpenStats={() => openHistoryInsights('all')}
              onOpenCatHouse={() => {
                recordFeatureUsage('cat-house');
                setCatteryLaunchTab('active');
                handleSetActiveTab('garden');
              }}
              onOpenCatBreeds={() => {
                recordFeatureUsage('cat-house');
                setCatteryLaunchTab('catdex');
                handleSetActiveTab('garden');
              }}
              onOpenSettings={() => {
                setPrivacyInitialTab(undefined);
                setPrivacyOpen(true);
              }}
              onOpenPageTipsGuide={() => setPageTipsWalkthroughOpen(true)}
              onCustomizeHome={() => {
                handleSetActiveTab('dashboard');
                setCustomizeMode(true);
              }}
            />
          </ErrorBoundary>
        )}
      </main>

      {/* Unified Global Toast Notification (Compact 1-2 lines, auto-dismiss with smooth fade-out, hidden while Cat Reveal Modal is open) */}
      {toastMessage && !isCatRevealActive && (
        <div
          key={toastMessage.id}
          role="status"
          aria-live="polite"
          onClick={dismissActionToast}
          className={`fixed bottom-24 md:bottom-6 left-4 right-4 sm:left-auto sm:right-24 sm:w-80 z-[60] cursor-pointer rounded-2xl px-4 py-3 shadow-2xl flex items-start gap-2.5 transition-all duration-300 ${
            toastFading
              ? 'opacity-0 translate-y-2 pointer-events-none'
              : 'opacity-100 translate-y-0 toast-slide-up'
          } ${
            toastMessage.variant === 'autolink'
              ? 'bg-[#2F6B4F] text-white border border-white/20'
              : 'bg-[#1A2620] text-white dark:bg-[#EDF2EE] dark:text-[#101714] border border-white/10 dark:border-black/10'
          }`}
        >
          {toastMessage.variant === 'autolink' ? (
            <Sparkles className="w-4 h-4 text-amber-200 shrink-0 mt-0.5" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-[#7AC49D] dark:text-[#2F6B4F] shrink-0 mt-0.5" />
          )}
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold leading-snug break-words">
              {toastMessage.title}
            </div>
            {toastMessage.detail && (
              <div className="text-[11px] opacity-80 leading-snug mt-0.5 break-words line-clamp-1">
                {toastMessage.detail}
              </div>
            )}
            {toastMessage.action && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  const fn = toastMessage.action?.onClick;
                  dismissActionToast();
                  fn?.();
                }}
                className="mt-1.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/18 hover:bg-white/28 dark:bg-black/12 dark:hover:bg-black/20 text-[11px] font-semibold transition-colors"
              >
                {toastMessage.action.label} →
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              dismissActionToast();
            }}
            aria-label={isEn ? 'Dismiss notice' : 'ปิดข้อความแจ้งเตือน'}
            className="p-0.5 rounded-lg opacity-75 hover:opacity-100 shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Persistent Incoming Family Hug / Cheer Card (Full text, larger typography, stays visible until user interacts) */}
      {incomingFamilyCheer && !isCatRevealActive && (() => {
        const { latest, extraCount } = incomingFamilyCheer;
        const isHug =
          latest.type === 'hug' || latest.emoji === '🫂' || latest.emoji === '🤍';
        const extraSuffix = extraCount > 0 ? ` (+${extraCount})` : '';
        const cardTitle = isHug
          ? isEn
            ? `${latest.fromName} sent you a warm hug 🤍${extraSuffix}`
            : `${latest.fromName} ส่งกอดให้คุณ 🤍${extraSuffix}`
          : isEn
          ? `${latest.fromName} sent you a cheer ${latest.emoji || '💛'}${extraSuffix}`
          : `${latest.fromName} ส่งกำลังใจให้คุณ ${latest.emoji || '💛'}${extraSuffix}`;

        return (
          <div
            key={latest.id}
            role="status"
            aria-live="polite"
            className="fixed bottom-24 md:bottom-6 left-4 right-4 sm:left-auto sm:right-6 sm:w-[400px] z-[62] rounded-3xl p-4 sm:p-5 shadow-2xl border-2 border-[#E6B2C4] dark:border-[#C4557A]/50 bg-[#FFF9FB] dark:bg-[#231820] text-[#1A2620] dark:text-[#F6EFF3] toast-slide-up space-y-3"
          >
            {/* Header Row: Warm Icon + Full Title + Close Button */}
            <div className="flex items-start gap-3">
              <div
                aria-hidden="true"
                className="w-10 h-10 rounded-2xl bg-[#FCE7EF] dark:bg-[#3A202D] border border-[#EAB8CA]/70 dark:border-[#C4557A]/40 flex items-center justify-center text-xl shrink-0"
              >
                {isHug ? '🤍' : latest.emoji || '💛'}
              </div>
              <div className="min-w-0 flex-1 pt-0.5">
                <div className="text-[15px] sm:text-base font-bold leading-snug text-[#7E2D49] dark:text-[#F7B6CC] whitespace-normal break-words">
                  {cardTitle}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIncomingFamilyCheer(null)}
                aria-label={isEn ? 'Close notification' : 'ปิดการแจ้งเตือน'}
                className="min-w-[36px] min-h-[36px] -mt-1 -mr-1 rounded-xl flex items-center justify-center text-[#7E2D49]/70 dark:text-[#F4B4CA]/75 hover:bg-black/6 dark:hover:bg-white/10 shrink-0 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Full Unclipped Encouragement Message */}
            {latest.message && (
              <div className="rounded-2xl bg-white/90 dark:bg-white/[0.07] border border-[#F0C9D7]/70 dark:border-white/10 px-3.5 py-3 text-[13.5px] sm:text-sm leading-relaxed text-[#24302A] dark:text-[#F1E8ED] whitespace-pre-wrap break-words">
                {latest.message}
              </div>
            )}

            {/* Action Buttons: Send Hug Back + Received + Family Space */}
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              {latest.fromUid && (
                <button
                  type="button"
                  disabled={sendingHugBack}
                  onClick={async () => {
                    if (sendingHugBack) return;
                    setSendingHugBack(true);
                    try {
                      await handleSendFamilyCheer({
                        toUid: latest.fromUid,
                        toName: latest.fromName,
                        type: 'hug',
                        emoji: '🤍',
                        message: isEn
                          ? `Sending a warm hug back to ${latest.fromName} 🤍 Thank you for the support!`
                          : `ส่งกอดกลับให้ ${latest.fromName} นะ 🤍 ขอบคุณสำหรับกำลังใจมากๆ`,
                      });
                    } finally {
                      setSendingHugBack(false);
                      setIncomingFamilyCheer(null);
                    }
                  }}
                  className="min-h-[40px] px-3.5 rounded-xl bg-[#C4557A] hover:bg-[#AA4366] disabled:opacity-60 text-white text-xs sm:text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 shadow-xs transition-colors whitespace-nowrap"
                >
                  <span>
                    {sendingHugBack
                      ? isEn
                        ? 'Sending...'
                        : 'กำลังส่ง...'
                      : isEn
                      ? 'Send Hug Back 🤍'
                      : 'ส่งกอดกลับ 🤍'}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setIncomingFamilyCheer(null)}
                className="min-h-[40px] px-3.5 rounded-xl bg-white dark:bg-white/10 border border-[#E6B2C4] dark:border-white/15 hover:bg-[#FCEEF3] dark:hover:bg-white/15 text-[#7E2D49] dark:text-[#F6BFD2] text-xs sm:text-[13px] font-semibold inline-flex items-center justify-center gap-1 transition-colors whitespace-nowrap"
              >
                <span>{isEn ? 'Received 🤍' : 'รับกอดแล้ว 🤍'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIncomingFamilyCheer(null);
                  openFamilyManagement();
                }}
                className="min-h-[40px] px-3 rounded-xl bg-[#2F6B4F]/10 hover:bg-[#2F6B4F]/16 dark:bg-[#7AC49D]/15 dark:hover:bg-[#7AC49D]/22 text-[#2F6B4F] dark:text-[#8AD4AD] text-xs sm:text-[13px] font-semibold inline-flex items-center justify-center gap-1 transition-colors whitespace-nowrap"
              >
                <span>{isEn ? 'Family Space →' : 'ดูพื้นที่ครอบครัว →'}</span>
              </button>
            </div>
          </div>
        );
      })()}

      {/* Family Members Status Bottom Sheet (opened from More -> Family tile when user has a family home) */}
      <FamilyMembersStatusModal
        isOpen={familyMembersModalOpen}
        onClose={() => setFamilyMembersModalOpen(false)}
        familyRoom={activeFamilyRoom}
        currentFamilyUid={effectiveFamilyUid}
        todayKey={todayKey}
        language={state.language}
        onSendFamilyCheer={handleSendFamilyCheer}
        onOpenFamilyManage={openFamilyManagement}
      />

      {/* Compact Older-Sister Speech Bubble Reminder (2 small buttons only) */}
      {activeGoalReminder && !activeNotification && !isRestDayToday && (
        <div
          role="status"
          className="fixed bottom-24 md:bottom-8 right-4 left-4 sm:left-auto sm:w-[340px] z-50 flex items-end gap-2.5"
        >
          <div className="relative shrink-0">
            <img
              src={SISTER_AVATAR_URL}
              alt="Daily Sister"
              className="w-11 h-11 rounded-full object-cover border-2 border-[#FFF9F0] dark:border-[#2A211B] shadow-md"
            />
            <span
              aria-hidden="true"
              className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-white dark:bg-[#17211C] border border-[var(--accent-border)] flex items-center justify-center text-[10px]"
            >
              💛
            </span>
          </div>
          <div className="relative flex-1 min-w-0 rounded-2xl rounded-bl-sm bg-[#FFFDF9] dark:bg-[#1E1A17] border border-black/10 dark:border-white/12 px-3.5 py-3 shadow-xl space-y-2.5">
            <p className="text-xs sm:text-[13px] font-medium text-[#1A2620] dark:text-[#EDF2EE] leading-snug line-clamp-2 break-words">
              {activeGoalReminder.message}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {(() => {
                const targetGoal =
                  state.goals.find((g) => g.id === activeGoalReminder.goal.id) ||
                  activeGoalReminder.goal;
                const pStatus = getGoalPeriodStatus(targetGoal, state.dailyLogs, todayKey);
                const isAlreadyDoneToday =
                  pStatus.isComplete ||
                  isDailySingleCheckDoneToday(targetGoal, state.dailyLogs, todayKey);
                const gTarget =
                  pStatus.trackingMode === 'cumulative'
                    ? Math.max(1, pStatus.todayTarget)
                    : Math.max(1, pStatus.periodTarget);
                const isWaterGoal = /ดื่มน้ำ|กินน้ำ|น้ำเปล่า|น้ำสะอาด|drink\s*water|hydrat/i.test(
                  `${targetGoal.title} ${targetGoal.actionPlanTitle || ''} ${targetGoal.miniHabitLabel || ''} ${targetGoal.unit || ''}`
                );
                const stepAmt =
                  isWaterGoal && !/ml|มล/i.test(targetGoal.unit || '')
                    ? 1
                    : getSmartGoalStep(targetGoal.unit, gTarget);
                if (isAlreadyDoneToday) {
                  return (
                    <span className="flex-1 min-h-[36px] px-3 rounded-xl bg-[#2F6B4F]/15 text-[#2F6B4F] dark:text-[#7AC49D] text-xs font-semibold inline-flex items-center justify-center whitespace-nowrap">
                      {isEn ? 'Completed today ✓' : 'บันทึกวันนี้แล้ว ✓'}
                    </span>
                  );
                }
                return (
                  <button
                    type="button"
                    onClick={() => {
                      logGoalProgress(targetGoal.id, stepAmt);
                      setActiveGoalReminder(null);
                      setHeroCelebrateTick((prev) => prev + 1);
                      showActionToast(
                        isEn
                          ? `Done! ${targetGoal.title}`
                          : `ทำแล้ว! "${targetGoal.title}"`,
                        `+${stepAmt} ${targetGoal.unit}`
                      );
                    }}
                    className="flex-1 min-h-[36px] px-3 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold whitespace-nowrap transition-colors"
                  >
                    {isEn ? `Done (+${stepAmt}) ✓` : `ทำแล้ว (+${stepAmt}) ✓`}
                  </button>
                );
              })()}
              <button
                type="button"
                onClick={() => {
                  dismissGoalReminderToday(activeGoalReminder.goal.id, todayKey);
                  muteNotificationForToday(`goal_${activeGoalReminder.goal.id}`);
                  setActiveGoalReminder(null);
                }}
                className="min-h-[36px] px-3 rounded-xl border border-[#DFCBB8] dark:border-[#4A3B30] text-[#7A5E48] dark:text-[#C8B7A6] hover:bg-[#FAF2E6] dark:hover:bg-white/5 text-xs font-medium whitespace-nowrap transition-colors"
              >
                {isEn ? 'Rest first' : 'พักก่อน'}
              </button>
            </div>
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
            <div className="flex-1 flex items-start gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-2xl bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D] flex items-center justify-center shrink-0">
                <BellRing className="w-4 h-4" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-[11px] font-semibold text-[#2F6B4F] dark:text-[#7AC49D] break-words">
                  {state.language === 'en' ? 'Scheduled reminder · ' : 'ถึงกำหนดแจ้งเตือน · '}
                  {activeNotificationOccDate || activeNotification.reminderDate || activeNotification.date}{' '}
                  {activeNotification.reminderTime || '08:00'}
                  {activeNotification.remindBeforeMinutes && activeNotification.remindBeforeMinutes > 0
                    ? ` (${formatRemindBeforeLabel(activeNotification.remindBeforeMinutes, state.language, true)})`
                    : ''}
                  {formatRecurrenceBadge(activeNotification, state.language)
                    ? ` · 🔁 ${formatRecurrenceBadge(activeNotification, state.language)}`
                    : ''}
                </div>
                <p className="text-sm font-medium mt-0.5 leading-snug break-words">
                  {activeNotification.content}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                muteNotificationForToday(`note_${activeNotification.id}`);
                setActiveNotification(null);
                setActiveNotificationOccDate(null);
              }}
              aria-label={state.language === 'en' ? "Dismiss today's reminder" : 'ปิดการแจ้งเตือนวันนี้'}
              className="p-1.5 rounded-lg text-[#5E6B63] hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                updateBuJoStatus(
                  activeNotification.id,
                  'done',
                  undefined,
                  activeNotificationOccDate || todayKey
                );
                setActiveNotification(null);
                setActiveNotificationOccDate(null);
              }}
              className="flex-1 min-h-[38px] px-3 rounded-xl bg-[#2F6B4F] text-white text-xs font-medium flex items-center justify-center gap-1 whitespace-nowrap"
            >
              <Check className="w-3.5 h-3.5 shrink-0" />
              <span>{isEn ? 'Done' : 'ทำเสร็จแล้ว'}</span>
            </button>
            <button
              type="button"
              onClick={() => handleSnoozeNotification(activeNotification)}
              className="min-h-[38px] px-3 rounded-xl border border-black/12 dark:border-white/15 text-xs font-medium flex items-center justify-center gap-1 whitespace-nowrap shrink-0"
            >
              <Clock className="w-3.5 h-3.5 shrink-0" />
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
            className="w-full min-h-[34px] px-4 rounded-xl text-xs font-medium text-[#5E6B63] dark:text-[#98A69D] hover:bg-black/5 dark:hover:bg-white/5 flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <BellOff className="w-3.5 h-3.5 shrink-0" />
            <span>
              {isEn ? 'Mute alerts today' : 'ปิดแจ้งเตือนสำหรับวันนี้'}
            </span>
          </button>
        </div>
      )}

      {/* Mobile Fixed Bottom Thumb-Zone Navigation Bar (5 primary tabs including More Hub) */}
      <nav
        aria-label={state.language === 'en' ? 'Mobile navigation' : 'แถบนำทางมือถือ'}
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#101714]/95 backdrop-blur-md border-t border-black/8 dark:border-white/10 pb-safe"
      >
        <div className="grid grid-cols-5 h-[64px] items-center px-0.5">
          {[
            { id: 'dashboard', label: t.navDashboard, icon: Home },
            { id: 'goals', label: t.navGoals, icon: Target },
            { id: 'planner', label: isEn ? t.navPlanner : 'ไดอารี่', icon: BookOpen },
            { id: 'garden', label: t.navCats, icon: Cat },
            { id: 'more', label: t.navMore, icon: LayoutGrid },
          ].map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSetActiveTab(item.id as MainTab)}
                className={`min-h-[52px] min-w-0 px-0.5 flex flex-col items-center justify-center gap-1 transition-colors ${
                  active
                    ? 'text-[var(--accent)] dark:text-[var(--accent-dark-text)]'
                    : 'text-[#5E6B63] dark:text-[#98A69D]'
                }`}
              >
                <Icon className="w-6 h-6 shrink-0" strokeWidth={active ? 2.25 : 1.85} />
                <span className="text-[12px] sm:text-[13px] font-semibold leading-tight whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Backdrop Dimming when Quick Action Sheet is open */}
      {fabOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-[2px] transition-opacity duration-200"
          onClick={() => setFabOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Adaptive + Quick Action Sheet (Classic solid accent-matched vs Pastel Stationery dashed cards) */}
      {fabOpen && (() => {
        const isPastelPreset = effectiveThemePreset === 'pastel';
        const isLargeFontSheet =
          state.fontSize === 'large' ||
          state.fontSize === 'xlarge' ||
          state.fontSize === 'xxlarge' ||
          state.fontSize === 'elderly';
        const cardGridClass = isLargeFontSheet ? 'grid grid-cols-1 gap-2.5' : 'grid grid-cols-2 gap-2.5';
        const categoryCardLayoutClass = isLargeFontSheet
          ? 'min-h-[64px] px-3.5 py-3 flex items-center gap-3'
          : 'min-h-[84px] p-3 flex flex-col items-start justify-between gap-2';
        const featuredCardLayoutClass = isLargeFontSheet
          ? 'min-h-[68px] px-3.5 py-3 flex items-center gap-3'
          : 'min-h-[86px] p-3 flex flex-col items-start justify-between gap-2';

        const classicCardSurface =
          'bg-white dark:bg-[#1B2420] border border-solid border-black/10 dark:border-white/12 hover:border-[var(--accent)] shadow-2xs';
        const classicIconWrap =
          'bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent-dark-text)]';
        const classicTitleText = 'text-[#1A2620] dark:text-[#EDF2EE]';
        const classicSubText = 'text-[#5E6B63] dark:text-[#98A69D]';

        return (
          <div
            role="dialog"
            aria-modal="true"
            data-quick-action-sheet="true"
            aria-label={isEn ? 'Quick Add Menu' : 'เมนูเพิ่มรายการด่วน'}
            className={`fixed inset-x-0 bottom-0 sm:inset-auto sm:bottom-24 sm:right-6 z-[46] w-full sm:w-[390px] max-h-[88dvh] flex flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl bg-[#FAF8F4] dark:bg-[#161E1A] shadow-2xl ${
              isPastelPreset
                ? 'border-t sm:border border-[#E5DEC9] dark:border-[#2C3A33]'
                : 'border-t sm:border border-black/10 dark:border-white/12'
            }`}
          >
            {/* Compact Shrink-0 Sheet Header — Close × stays pinned top-right even in large/elderly font mode */}
            <div
              className={`shrink-0 px-4 pt-2.5 pb-2.5 border-b ${
                isPastelPreset
                  ? 'border-dashed border-[#DDD5C4] dark:border-white/10'
                  : 'border-solid border-black/8 dark:border-white/10'
              }`}
            >
              <div className="w-10 h-1 rounded-full bg-black/15 dark:bg-white/20 mx-auto mb-2 sm:hidden" />
              <div
                data-no-elderly-wrap="true"
                data-quick-action-header="true"
                className="flex items-start justify-between gap-2"
              >
                <div
                  data-no-elderly-wrap="true"
                  className="flex items-start gap-2.5 min-w-0 flex-1"
                >
                  <span className="w-8 h-8 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent-dark-text)] flex items-center justify-center shrink-0 mt-0.5">
                    <Sparkles className="w-4 h-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-bold text-[#1A2620] dark:text-[#EDF2EE] leading-snug break-words">
                      {isEn ? 'What would you like to jot?' : 'อยากจดเรื่องไหนดีวันนี้?'}
                    </h3>
                    <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] leading-snug break-words mt-0.5">
                      {isPastelPreset
                        ? isEn
                          ? 'Pick a pastel notebook card below'
                          : 'เลือกการ์ดสมุดโน้ตที่ต้องการได้เลย'
                        : isEn
                        ? 'Choose a quick action below'
                        : 'เลือกรายการที่ต้องการบันทึกได้เลย'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  data-elderly-compact="true"
                  onClick={() => setFabOpen(false)}
                  aria-label={isEn ? 'Close quick actions' : 'ปิดเมนูเพิ่มรายการ'}
                  className="w-9 h-9 rounded-xl bg-black/5 dark:bg-white/8 text-[#5E6B63] dark:text-[#A9B7AE] hover:text-[#1A2620] dark:hover:text-white flex items-center justify-center transition-colors shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Scrollable Body with Adaptive Category Cards */}
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 pt-3 pb-safe space-y-3">
              <div className={cardGridClass}>
                {/* 1. บันทึกอารมณ์ */}
                <button
                  type="button"
                  data-no-elderly-wrap="true"
                  onClick={() => {
                    setFabOpen(false);
                    recordFeatureUsage('mood');
                    setMoodModalOpen(true);
                  }}
                  className={`${categoryCardLayoutClass} rounded-2xl active:scale-[0.98] transition-all text-left ${
                    isPastelPreset
                      ? 'bg-[#FFF4EC] dark:bg-[#2A2018] border-2 border-dashed border-[#EEBA8F] dark:border-[#7B563A] hover:border-[#D98D52] shadow-2xs'
                      : classicCardSurface
                  }`}
                >
                  <span
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 shadow-2xs ${
                      isPastelPreset
                        ? 'bg-white/85 dark:bg-[#3A2B1F] text-[#C26D27] dark:text-[#F0B47A]'
                        : classicIconWrap
                    }`}
                  >
                    <Smile className="w-4 h-4" />
                  </span>
                  <span className="min-w-0 flex-1 w-full">
                    <span
                      className={`block text-xs sm:text-[13px] font-bold leading-snug break-words ${
                        isPastelPreset ? 'text-[#4A2F1B] dark:text-[#F6E6D8]' : classicTitleText
                      }`}
                    >
                      {isEn ? 'Log Mood' : 'บันทึกอารมณ์'}
                    </span>
                    <span
                      className={`block text-[10px] leading-snug mt-0.5 break-words ${
                        isPastelPreset ? 'text-[#8A6142] dark:text-[#CFA98A]' : classicSubText
                      }`}
                    >
                      {isEn ? 'Check in feeling' : 'เช็กอินใจวันนี้'}
                    </span>
                  </span>
                </button>

                {/* 2. การเงิน */}
                <button
                  type="button"
                  data-no-elderly-wrap="true"
                  onClick={() => {
                    setFabOpen(false);
                    recordFeatureUsage('finance');
                    setQuickTxContext({});
                    setQuickTxOpen(true);
                  }}
                  className={`${categoryCardLayoutClass} rounded-2xl active:scale-[0.98] transition-all text-left ${
                    isPastelPreset
                      ? 'bg-[#EEFAF3] dark:bg-[#182920] border-2 border-dashed border-[#99D2B1] dark:border-[#376A4E] hover:border-[#2F6B4F] shadow-2xs'
                      : classicCardSurface
                  }`}
                >
                  <span
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 shadow-2xs ${
                      isPastelPreset
                        ? 'bg-white/85 dark:bg-[#223B2D] text-[#22704D] dark:text-[#7AD0A1]'
                        : classicIconWrap
                    }`}
                  >
                    <Wallet className="w-4 h-4" />
                  </span>
                  <span className="min-w-0 flex-1 w-full">
                    <span
                      className={`block text-xs sm:text-[13px] font-bold leading-snug break-words ${
                        isPastelPreset ? 'text-[#1B3A2A] dark:text-[#E1F3E8]' : classicTitleText
                      }`}
                    >
                      {isEn ? 'Finance' : 'การเงิน'}
                    </span>
                    <span
                      className={`block text-[10px] leading-snug mt-0.5 break-words ${
                        isPastelPreset ? 'text-[#4A755E] dark:text-[#98C8AE]' : classicSubText
                      }`}
                    >
                      {isEn ? 'Income & expense' : 'จดรายรับ-รายจ่าย'}
                    </span>
                  </span>
                </button>

                {/* 3. สร้างเป้าหมายใหม่ */}
                {(() => {
                  const atFreeGoalCap =
                    !isPro &&
                    countPersonalGoalsForQuota(state.goals, state.cats) >= FREE_MAX_GOALS;
                  return (
                    <button
                      type="button"
                      data-no-elderly-wrap="true"
                      onClick={() => {
                        setFabOpen(false);
                        openOnboarding();
                      }}
                      className={`${categoryCardLayoutClass} rounded-2xl active:scale-[0.98] transition-all text-left ${
                        isPastelPreset
                          ? 'bg-[#EEF8F7] dark:bg-[#162728] border-2 border-dashed border-[#92CCC7] dark:border-[#326461] hover:border-[#2E8279] shadow-2xs'
                          : classicCardSurface
                      }`}
                    >
                      <span
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 shadow-2xs ${
                          atFreeGoalCap
                            ? 'bg-amber-100/90 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300'
                            : isPastelPreset
                            ? 'bg-white/85 dark:bg-[#203839] text-[#25736B] dark:text-[#75C7BE]'
                            : classicIconWrap
                        }`}
                      >
                        {atFreeGoalCap ? (
                          <Lock className="w-4 h-4" />
                        ) : (
                          <Target className="w-4 h-4" />
                        )}
                      </span>
                      <span className="min-w-0 flex-1 w-full">
                        <span className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className={`text-xs sm:text-[13px] font-bold leading-snug break-words ${
                              isPastelPreset ? 'text-[#1A3936] dark:text-[#E1F3F1]' : classicTitleText
                            }`}
                          >
                            {isEn ? 'New Goal' : 'สร้างเป้าหมาย'}
                          </span>
                          {atFreeGoalCap && (
                            <span className="px-1.5 py-0.5 rounded-md bg-amber-500/20 text-amber-800 dark:text-amber-300 text-[9px] font-bold shrink-0">
                              Pro
                            </span>
                          )}
                        </span>
                        <span
                          className={`block text-[10px] leading-snug mt-0.5 break-words ${
                            isPastelPreset ? 'text-[#4B7571] dark:text-[#96C7C2]' : classicSubText
                          }`}
                        >
                          {isEn ? 'Build a habit' : 'ตั้งเป้าหมายใหม่'}
                        </span>
                      </span>
                    </button>
                  );
                })()}

                {/* 4. สร้างคลังของสะสมใหม่ */}
                <button
                  type="button"
                  data-no-elderly-wrap="true"
                  onClick={() => {
                    setFabOpen(false);
                    setCreateDbModalOpen(true);
                  }}
                  className={`${categoryCardLayoutClass} rounded-2xl active:scale-[0.98] transition-all text-left ${
                    isPastelPreset
                      ? 'bg-[#F4F2FF] dark:bg-[#201E30] border-2 border-dashed border-[#BEB9EC] dark:border-[#534D84] hover:border-indigo-500 shadow-2xs'
                      : classicCardSurface
                  }`}
                >
                  <span
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 shadow-2xs ${
                      isPastelPreset
                        ? 'bg-white/85 dark:bg-[#2E2A45] text-indigo-600 dark:text-indigo-300'
                        : classicIconWrap
                    }`}
                  >
                    <FolderPlus className="w-4 h-4" />
                  </span>
                  <span className="min-w-0 flex-1 w-full">
                    <span
                      className={`block text-xs sm:text-[13px] font-bold leading-snug break-words ${
                        isPastelPreset ? 'text-[#2A254B] dark:text-[#E8E6F9]' : classicTitleText
                      }`}
                    >
                      {isEn ? 'New Collection' : 'คลังของสะสม'}
                    </span>
                    <span
                      className={`block text-[10px] leading-snug mt-0.5 break-words ${
                        isPastelPreset ? 'text-[#5F598B] dark:text-[#B4AFDE]' : classicSubText
                      }`}
                    >
                      {isEn ? 'Custom folder' : 'สร้างหมวดบันทึกใหม่'}
                    </span>
                  </span>
                </button>

                {/* 5. บันทึกรอบเดือน (เฉพาะเมื่อเปิดใช้งานรอบเดือน) */}
                {state.periodSettings?.enabled !== false && (
                  <button
                    type="button"
                    data-no-elderly-wrap="true"
                    onClick={() => {
                      setFabOpen(false);
                      openPlannerTarget(
                        { horizon: 'period', date: todayKey },
                        activeTab === 'more' ? 'more' : 'dashboard'
                      );
                    }}
                    className={`${
                      isLargeFontSheet ? '' : 'col-span-2'
                    } min-h-[60px] px-3.5 py-2.5 rounded-2xl active:scale-[0.98] transition-all flex items-center gap-3 text-left ${
                      isPastelPreset
                        ? 'bg-[#FFF2F6] dark:bg-[#2C1C23] border-2 border-dashed border-[#EAB0C3] dark:border-[#7D4357] hover:border-[#C4557A] shadow-2xs'
                        : classicCardSurface
                    }`}
                  >
                    <span
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 shadow-2xs ${
                        isPastelPreset
                          ? 'bg-white/85 dark:bg-[#3F2530] text-[#C4557A] dark:text-[#F08CAE]'
                          : classicIconWrap
                      }`}
                    >
                      <Flower2 className="w-4 h-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span
                        className={`block text-xs sm:text-[13px] font-bold leading-snug break-words ${
                          isPastelPreset ? 'text-[#4D1F30] dark:text-[#F8E2EA]' : classicTitleText
                        }`}
                      >
                        {isEn ? 'Log Cycle' : 'บันทึกรอบเดือน'}
                      </span>
                      <span
                        className={`block text-[10px] leading-snug mt-0.5 break-words ${
                          isPastelPreset ? 'text-[#8E5369] dark:text-[#D9A7B9]' : classicSubText
                        }`}
                      >
                        {isEn ? 'Track period & symptoms' : 'จดวันรอบเดือนและอาการประจำวัน'}
                      </span>
                    </span>
                  </button>
                )}

                {/* 6. โฟกัส / จับเวลา */}
                <button
                  type="button"
                  data-no-elderly-wrap="true"
                  onClick={() => {
                    setFabOpen(false);
                    recordFeatureUsage('focus');
                    setFocusTimerOpen(true);
                  }}
                  className={`${
                    isLargeFontSheet ? '' : 'col-span-2'
                  } min-h-[60px] px-3.5 py-2.5 rounded-2xl active:scale-[0.98] transition-all flex items-center gap-3 text-left ${
                    isPastelPreset
                      ? 'bg-[#EDF9F5] dark:bg-[#152522] border-2 border-dashed border-[#92CFC0] dark:border-[#356B5E] hover:border-[#2F6B4F] shadow-2xs'
                      : classicCardSurface
                  }`}
                >
                  <span
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 shadow-2xs ${
                      isPastelPreset
                        ? 'bg-white/85 dark:bg-[#1E3630] text-[#2F6B4F] dark:text-[#7AC49D]'
                        : classicIconWrap
                    }`}
                  >
                    <Timer className="w-4 h-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span
                      className={`block text-xs sm:text-[13px] font-bold leading-snug break-words ${
                        isPastelPreset ? 'text-[#193A31] dark:text-[#E2F4EE]' : classicTitleText
                      }`}
                    >
                      {isEn ? 'Focus Timer' : 'โฟกัส / จับเวลา'}
                    </span>
                    <span
                      className={`block text-[10px] leading-snug mt-0.5 break-words ${
                        isPastelPreset ? 'text-[#487568] dark:text-[#98C8BA]' : classicSubText
                      }`}
                    >
                      {isEn
                        ? 'Focus with your sleeping cat companion'
                        : 'จับเวลาโฟกัสพร้อมน้องแมวนอนเฝ้าข้างๆ'}
                    </span>
                  </span>
                </button>
              </div>

              {/* Featured Bottom Row: Quick Diary/Photo & Voice Note */}
              <div
                className={`pt-2 pb-2 space-y-2 border-t ${
                  isPastelPreset
                    ? 'border-dashed border-[#DDD5C4] dark:border-white/10'
                    : 'border-solid border-black/8 dark:border-white/10'
                }`}
              >
                <div className="text-[11px] font-semibold text-[#5E6B63] dark:text-[#98A69D] px-0.5">
                  {isEn ? 'Quick Capture' : 'จดด่วนทันใจ'}
                </div>
                <div className={cardGridClass}>
                  {/* จดบันทึก (สมุดไดอารี่ / แนบรูป) */}
                  <button
                    type="button"
                    data-no-elderly-wrap="true"
                    onClick={() => {
                      setFabOpen(false);
                      setQuickNoteContext({ type: 'note' });
                      setQuickNoteOpen(true);
                    }}
                    className={`${featuredCardLayoutClass} rounded-2xl active:scale-[0.98] transition-all text-left shadow-xs ${
                      isPastelPreset
                        ? 'bg-[#ECF6EF] dark:bg-[#192B21] border-2 border-dashed border-[#74B38E] dark:border-[#498362] hover:border-[#2F6B4F]'
                        : 'bg-white dark:bg-[#1B2420] border border-solid border-[var(--accent-border)] hover:border-[var(--accent)]'
                    }`}
                  >
                    <span
                      className={`w-9 h-9 rounded-xl text-white flex items-center justify-center shrink-0 shadow-2xs ${
                        isPastelPreset ? 'bg-[#2F6B4F]' : 'bg-[var(--accent)]'
                      }`}
                    >
                      <NotebookPen className="w-4 h-4" />
                    </span>
                    <span className="min-w-0 flex-1 w-full">
                      <span
                        className={`block text-xs sm:text-[13px] font-bold leading-snug break-words ${
                          isPastelPreset ? 'text-[#1A3828] dark:text-[#E5F4EB]' : classicTitleText
                        }`}
                      >
                        {isEn ? 'Write in Journal' : 'จดบันทึก / แนบภาพ'}
                      </span>
                      <span
                        className={`block text-[10px] leading-snug mt-0.5 break-words ${
                          isPastelPreset ? 'text-[#456D57] dark:text-[#9DC9B0]' : classicSubText
                        }`}
                      >
                        {isEn ? 'Diary note & photos' : 'สมุดไดอารี่วันนี้'}
                      </span>
                    </span>
                  </button>

                  {/* บันทึกด้วยเสียง */}
                  <button
                    type="button"
                    data-no-elderly-wrap="true"
                    onClick={() => {
                      setFabOpen(false);
                      setVoiceNoteOpen(true);
                    }}
                    className={`${featuredCardLayoutClass} rounded-2xl active:scale-[0.98] transition-all text-left shadow-xs ${
                      isPastelPreset
                        ? 'bg-[#FFF7E6] dark:bg-[#2C2314] border-2 border-dashed border-[#E4BC66] dark:border-[#85672A] hover:border-[#C26D27]'
                        : 'bg-white dark:bg-[#1B2420] border border-solid border-[var(--accent-border)] hover:border-[var(--accent)]'
                    }`}
                  >
                    <span
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 shadow-2xs ${
                        isPastelPreset
                          ? 'bg-[#D9822B] text-white'
                          : 'bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent-dark-text)] border border-[var(--accent-border)]'
                      }`}
                    >
                      <Mic className="w-4 h-4" />
                    </span>
                    <span className="min-w-0 flex-1 w-full">
                      <span
                        className={`block text-xs sm:text-[13px] font-bold leading-snug break-words ${
                          isPastelPreset ? 'text-[#4C3110] dark:text-[#FAECD4]' : classicTitleText
                        }`}
                      >
                        {isEn ? 'Voice Note' : 'บันทึกด้วยเสียง'}
                      </span>
                      <span
                        className={`block text-[10px] leading-snug mt-0.5 break-words ${
                          isPastelPreset ? 'text-[#8B642B] dark:text-[#DEC08D]' : classicSubText
                        }`}
                      >
                        {isEn ? 'Speak to write' : 'พูดแล้วจดให้อัตโนมัติ'}
                      </span>
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Global Floating + Button (available across all 5 main tabs: Home, Goals, Diary, Cat House, More) */}
      <div className="fixed bottom-20 right-4 md:bottom-6 md:right-6 z-[45] flex flex-col items-end gap-2.5">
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
          className="w-14 h-14 rounded-full bg-[var(--accent)] text-white shadow-xl hover:bg-[var(--accent-hover)] transition-transform active:scale-95 flex items-center justify-center"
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

      {/* First-time Comfortable Font Size Setup Modal (legacy returning users only; never overlaps onboarding) */}
      <FirstTimeFontSizeModal
        isOpen={initialFontModalOpen && !onboardingModalOpen}
        language={state.language}
        currentFontSize={state.fontSize || 'normal'}
        onSelectPreview={(size) => {
          setFontSize(size);
        }}
        onConfirm={(size) => {
          setFontSize(size);
          try {
            localStorage.setItem(HAS_SELECTED_INITIAL_FONT_KEY, 'true');
          } catch {
            // ignore storage errors
          }
          setInitialFontModalOpen(false);
        }}
      />

      {/* Warm 13-Slide Minimalist Daily Sister Onboarding (Swipeable, No-Scroll, Live App Settings) */}
      <FirstTimeOnboardingModal
        isOpen={onboardingModalOpen && !initialFontModalOpen}
        language={state.language}
        fontSize={state.fontSize || 'normal'}
        themeMode={state.theme}
        accentTheme={state.accentTheme}
        customDayStart={state.customDayStart}
        periodEnabled={state.periodSettings?.enabled !== false}
        healthTrackingInitial={
          state.onboardingProfile?.healthTrackingMode ||
          (state.trackSleepEnabled === false && state.trackStepsEnabled === false ? 'none' : 'manual')
        }
        notificationsEnabled={state.notificationsEnabled !== false}
        initialStage={onboardingStartStage}
        sessionMode={onboardingSessionMode}
        hasExistingGoals={state.goals.length > 0}
        initialUserName={state.userName || ''}
        initialOnboardingProfile={state.onboardingProfile}
        existingCatNames={existingCatNames}
        cloudUser={cloudUser}
        cloudSyncBusy={cloudSyncBusy}
        isPro={isPro}
        onSignInCloud={() => handleSignInCloud({ fromOnboarding: true })}
        onSelectLanguage={handleChooseInitialLanguage}
        onSetTheme={setTheme}
        onSetAccentTheme={setAccentTheme}
        onUpdateUserName={updateUserName}
        onUpdatePeriodSettings={updatePeriodSettings}
        onUpdateCustomDayStart={updateCustomDayStart}
        onConfigureHealthTracking={(mode) => {
          const effectiveMode = !isPro && mode === 'wearable' ? 'manual' : mode;
          if (effectiveMode === 'none') {
            setTrackSleepEnabled(false);
            setTrackStepsEnabled(false);
            setDashboardWidgetVisible('healthConnect', false);
          } else {
            setTrackSleepEnabled(true);
            setTrackStepsEnabled(true);
            setDashboardWidgetVisible('healthConnect', true);
            if (!isPro) {
              setHealthConnectSettings({ nativeAutoSyncEnabled: false });
            }
          }
        }}
        onSetNotificationsEnabled={setNotificationsEnabled}
        onSaveOnboardingProfile={(profile) => {
          if (onboardingSessionMode === 'replay' && state.goals.length > 0) {
            return;
          }
          updateOnboardingProfile(profile);
        }}
        onSelectFontSize={(size) => {
          setFontSize(size);
        }}
        onConfirmFontSize={(size) => {
          setFontSize(size);
          try {
            localStorage.setItem(HAS_SELECTED_INITIAL_FONT_KEY, 'true');
          } catch {
            // ignore storage errors
          }
          setInitialFontModalOpen(false);
        }}
        onSaveStarterGoals={(payload) => {
          // Guard: during Replay mode, never create duplicate goals/cats or grant duplicate fish if user already has >= 1 goal
          if (onboardingSessionMode === 'replay' && state.goals.length > 0) {
            return;
          }
          suppressFishToastUntilRef.current = Date.now() + 2500;
          if (payload.triggerFirstCatReveal) {
            setRevealFishBonus(payload.welcomeFishAmount || 10);
          } else {
            setRevealFishBonus(0);
          }
          completeFirstTimeOnboarding(payload);
        }}
        onPreviewTab={(tab) => {
          setActiveTab(tab);
        }}
        onFinishAll={(info) => {
          try {
            localStorage.setItem(LANGUAGE_CHOSEN_KEY, state.language);
            localStorage.setItem(HAS_SELECTED_INITIAL_FONT_KEY, 'true');
            localStorage.setItem(ONBOARDING_COMPLETED_KEY, 'true');
          } catch {
            // ignore storage errors
          }
          dismissWelcomeOnboarding();
          markTutorialSeen();
          setInitialFontModalOpen(false);
          setOnboardingModalOpen(false);
          if (info?.wasDryRunDemo) {
            setActiveTab('dashboard');
            showActionToast(
              isEn ? 'Welcome guide preview complete' : 'ดูหน้าต้อนรับการใช้งานจบแล้วค่ะ',
              isEn
                ? 'Back to your real journal — no duplicate data was added.'
                : 'กลับสู่หน้าหลักเรียบร้อย (ไม่ได้สร้างข้อมูลซ้ำในบัญชีจริงค่ะ)'
            );
          } else if (info?.createdGoalsCount && info.createdGoalsCount > 0) {
            // Enter Cat House Living Room immediately with all newly unboxed cats already waiting inside
            setActiveTab('garden');
            const totalWelcomeCats = info.createdGoalsCount + (isPro ? 1 : 0);
            showActionToast(
              isEn
                ? `Welcome home! ${totalWelcomeCats} cats moved in 🐾`
                : `ยินดีต้อนรับเข้าบ้านแมว! น้องแมว ${totalWelcomeCats} ตัวพร้อมอยู่เป็นเพื่อนแล้ว 🐾`,
              isEn
                ? '+10 welcome fish added to your Cat House 🐟'
                : 'ได้รับปลาต้อนรับ +10 ตัวเรียบร้อยแล้ว 🐟'
            );
          } else {
            setActiveTab('dashboard');
          }
        }}
        onSkip={() => {
          try {
            localStorage.setItem(LANGUAGE_CHOSEN_KEY, state.language);
            localStorage.setItem(HAS_SELECTED_INITIAL_FONT_KEY, 'true');
            localStorage.setItem(ONBOARDING_COMPLETED_KEY, 'true');
          } catch {
            // ignore storage errors
          }
          dismissWelcomeOnboarding();
          markTutorialSeen();
          setInitialFontModalOpen(false);
          setOnboardingModalOpen(false);
          setActiveTab('dashboard');
        }}
      />

      <OnboardingModal
        isOpen={onboardingOpen}
        language={state.language}
        initialDimension={onboardingDim}
        initialTemplate={onboardingTemplate}
        isFirstTime={!state.hasCompletedFirstGoal}
        editingGoal={editingGoal}
        editingCatName={
          editingGoal ? state.cats.find((c) => c.goalId === editingGoal.id)?.name || '' : ''
        }
        editingCatUnlocked={
          editingGoal
            ? state.cats.find((c) => c.goalId === editingGoal.id)?.unlocked ??
              editingGoal.currentProgress > 0
            : false
        }
        budgetSettings={state.budgetSettings}
        hasFamilyRoom={Boolean(activeFamilyRoom)}
        defaultFamilyShared={onboardingDefaultFamily}
        existingCatNames={existingCatNames}
        existingCatCoats={existingCatCoats}
        existingGoals={state.goals.filter((g) => !g.trackingEnded)}
        existingFamilyGoals={activeFamilyRoom?.sharedGoals || []}
        bindToCat={
          onboardingBindCatId
            ? (() => {
                const c = state.cats.find((x) => x.id === onboardingBindCatId);
                return c ? { id: c.id, name: c.name, coat: c.coat, dimension: c.dimension } : null;
              })()
            : null
        }
        isPro={isPro}
        onRequestPro={openProPaywall}
        onSyncBudgetFromGoal={updateBudgetSettings}
        onClose={() => {
          setOnboardingOpen(false);
          setOnboardingTemplate(null);
          setOnboardingDefaultFamily(false);
          setOnboardingBindCatId(null);
          setEditingGoal(null);
        }}
        onSaveGoal={(g) => {
          if (g.isFamilyShared) {
            if (!isPro) {
              openProPaywall('family');
              return;
            }
            if ((activeFamilyRoom?.sharedGoals?.length || 0) >= FAMILY_MAX_GOALS) {
              showActionToast(
                isEn
                  ? `Quota reached (${FAMILY_MAX_GOALS}/${FAMILY_MAX_GOALS} goals)`
                  : `ครบโควตา ${FAMILY_MAX_GOALS} เป้าหมายแล้ว`,
                isEn
                  ? 'Renew a completed goal or create more in Personal Goals!'
                  : 'กดต่ออายุเป้าหมายเดิม หรือสร้างเป้าหมายส่วนตัวเพิ่มได้นะ'
              );
              return;
            }
            const creatorName =
              state.userName || cloudUser?.displayName || (isEn ? 'Me' : 'ฉัน');
            const resolvedCatName =
              g.catName?.trim() || pickUniqueCatName(existingCatNames, state.language);
            const resolvedFamilyFreq: 'daily' | 'weekly' | 'monthly' =
              g.frequency === 'monthly'
                ? 'monthly'
                : g.frequency === 'weekly_once' || g.frequency === 'custom_weekly'
                ? 'weekly'
                : 'daily';
            const newShared = buildSharedCoopGoal(
              {
                title: g.title,
                description: g.vision,
                dimension: g.dimension,
                unit: g.unit,
                targetTotal: g.totalTarget,
                dailyStepHint: g.dailyTarget,
                targetDate: g.targetDate,
                catCoat: g.catCoat,
                catName: resolvedCatName,
                createdByUid: effectiveFamilyUid,
                createdByName: creatorName,
                trackingMode: g.trackingMode || 'periodic',
                frequency: resolvedFamilyFreq,
                periodTarget: g.periodTarget ?? g.dailyTarget,
              },
              state.language
            );
            if (activeFamilyRoom) {
              const nextGoals = [newShared, ...(activeFamilyRoom.sharedGoals || [])].slice(
                0,
                MAX_FAMILY_GOALS
              );
              if (isFamilyCloudMode && cloudFamilyRoom) {
                setCloudFamilyRoom((prev) =>
                  prev
                    ? { ...prev, sharedGoals: nextGoals, updatedAt: new Date().toISOString() }
                    : prev
                );
                void transactCloudRoomExtras(cloudFamilyRoom.roomId, (currentRoom) => {
                  const liveGoals = (currentRoom.sharedGoals || []).filter(
                    (item) => item.id !== newShared.id
                  );
                  if (liveGoals.length >= MAX_FAMILY_GOALS) {
                    return { sharedGoals: liveGoals };
                  }
                  return { sharedGoals: [newShared, ...liveGoals].slice(0, MAX_FAMILY_GOALS) };
                }).catch(() => {});
              } else {
                setLocalFamilyRoom((prev) =>
                  prev
                    ? { ...prev, sharedGoals: nextGoals, updatedAt: new Date().toISOString() }
                    : prev
                );
              }
            } else {
              const ownerProfile = buildCurrentMemberProfile('owner');
              const freshRoom = createLocalFallbackRoom(
                effectiveFamilyUid,
                isEn ? `${creatorName}'s Cozy Home` : `บ้านแมวของ${creatorName}`,
                ownerProfile,
                state.language
              );
              freshRoom.sharedGoals = [newShared, ...freshRoom.sharedGoals].slice(0, MAX_FAMILY_GOALS);
              setLocalFamilyRoom(freshRoom);
            }
            setGoalsScopeView('family');
            showActionToast(
              isEn ? `Created Shared Goal "${g.title}"` : `สร้างเป้าหมายร่วมครอบครัว "${g.title}" แล้ว`,
              isEn ? 'Added to your Shared Goals & Cat Park!' : 'บันทึกเข้าแท็บเป้าหมายร่วมครอบครัวเรียบร้อยแล้ว!'
            );
          } else {
            if (!isPro && countPersonalGoalsForQuota(state.goals, state.cats) >= FREE_MAX_GOALS) {
              openProPaywall('goals');
              return;
            }
            addGoal({
              ...g,
              ...(onboardingBindCatId ? { bindToCatId: onboardingBindCatId } : {}),
            });
            setOnboardingBindCatId(null);
            const createdTitle = g.title;
            showActionToast(
              isEn ? `Created goal "${g.title}"` : `สร้างเป้าหมาย "${g.title}" แล้ว`,
              isEn ? 'Added to your Home & Goals' : 'เพิ่มลงในหน้าหลักและหน้าเป้าหมายแล้ว',
              'default',
              {
                label: isEn ? 'Visit Cat' : 'ไปหาน้องแมว',
                onClick: () => {
                  const matchedCat = latestStateRef.current.cats.find(
                    (c) => !c.isSecret && c.goalTitle === createdTitle
                  );
                  if (matchedCat) {
                    handleFocusCat(matchedCat.id);
                  } else {
                    handleSetActiveTab('garden');
                  }
                },
              }
            );
          }
        }}
        onUpdateGoal={(id, patch) => {
          updateGoal(id, patch);
          if (patch.healthConnectAutoSync) {
            window.setTimeout(() => syncHealthConnectGoalsNow(todayKey, id), 60);
          }
          showActionToast(
            isEn ? 'Goal updated' : 'อัปเดตเป้าหมายเรียบร้อยแล้ว'
          );
        }}
      />

      <CreateDatabaseModal
        isOpen={createDbModalOpen}
        language={state.language}
        availableFolders={(() => {
          const allNames = Array.from(
            new Set([
              'คลังของสะสม',
              ...(state.customFolders || []),
              ...Object.keys(state.folderDatabases || {}),
            ])
          ).filter((n) => Boolean(n && n.trim()));
          const dbs = state.folderDatabases || {};
          const getParent = (name: string): string | null => {
            const p = dbs[name]?.parentFolderId;
            return p && p !== name && allNames.includes(p) ? p : null;
          };
          const out: Array<{ name: string; label: string; icon?: string; depth: number }> = [];
          const visited = new Set<string>();
          const walk = (parent: string | null, depth: number) => {
            for (const name of allNames) {
              if (visited.has(name)) continue;
              if (getParent(name) !== parent) continue;
              visited.add(name);
              out.push({
                name,
                label: getFolderLabel(name, state.language),
                icon: dbs[name]?.icon || (name === 'คลังของสะสม' ? '📦' : '📁'),
                depth,
              });
              walk(name, depth + 1);
            }
          };
          walk(null, 0);
          return out;
        })()}
        defaultParentFolderId={
          activeTab === 'planner' &&
          plannerLaunchTarget?.horizon === 'notes' &&
          plannerLaunchTarget.folder &&
          !['__hub__', '__all__', '__todo__', '__shopping__', 'todo', 'shopping', 'vault', 'collection', 'collections', 'คลังข้อมูล'].includes(
            plannerLaunchTarget.folder
          )
            ? plannerLaunchTarget.folder === 'คอลเลกชัน & รีวิว'
              ? 'คลังของสะสม'
              : plannerLaunchTarget.folder
            : null
        }
        onClose={() => setCreateDbModalOpen(false)}
        onCreate={({ name, config }) => {
          addCustomFolder(name);
          updateFolderDatabase(name, config);
          saveDatabaseViewModePref(name, config.viewMode);
          setCreateDbModalOpen(false);
          showActionToast(
            config.parentFolderId
              ? isEn
                ? `Created subfolder "${name}"`
                : `สร้างโฟลเดอร์ย่อย "${name}" เรียบร้อยแล้ว`
              : isEn
              ? `Created "${name}" database`
              : `สร้างคลัง "${name}" เรียบร้อยแล้ว`
          );
          openPlannerTarget(
            { horizon: 'notes', folder: name },
            activeTab === 'more' ? 'more' : 'dashboard'
          );
        }}
      />

      <QuickNoteModal
        isOpen={quickNoteOpen}
        initialType={quickNoteContext.type}
        initialFolder={quickNoteContext.folder}
        initialTag={quickNoteContext.tag}
        initialDate={quickNoteContext.date}
        initialReminderEnabled={quickNoteContext.reminderEnabled}
        contextBadge={quickNoteContext.contextBadge}
        language={state.language}
        folders={state.customFolders}
        topics={state.customTopics}
        availableTags={state.customTags || []}
        bujoEntries={state.bujoEntries}
        onAddTag={addCustomTag}
        onClose={() => setQuickNoteOpen(false)}
        onSave={(entry) => {
          const saved = addBuJoEntry(entry);
          const displaySlashDate = entry.date ? entry.date.split('-').reverse().join('/') : entry.date;
          const skipReminder = isNonGoalReminderEntryType(entry.type);
          const checkedNames =
            saved.expenseAmount && saved.expenseAmount > 0
              ? autoCheckShoppingListForExpense([entry.content, saved.expenseCategory || ''])
              : [];
          const checkedNote = formatCheckedShoppingNote(checkedNames, isEn);
          showSaveWithGoalReminderToast(
            entry.type === 'event'
              ? isEn
                ? 'Event saved'
                : 'บันทึกนัดหมายแล้ว'
              : entry.type === 'article'
              ? isEn
                ? 'Article saved'
                : 'บันทึกบทความแล้ว'
              : entry.type === 'task' || entry.type === 'priority'
              ? isEn
                ? 'Task added'
                : 'เพิ่มรายการแล้ว'
              : isEn
              ? 'Quick note saved'
              : 'บันทึกเรียบร้อยแล้ว',
            entry.type === 'event'
              ? `${displaySlashDate}${entry.time ? ` · ${entry.time}` : ''} — ${entry.content}`
              : saved.expenseAmount
              ? isEn
                ? `Auto-logged ฿${saved.expenseAmount.toLocaleString('en-US')} (${saved.expenseCategory})`
                : `เพิ่มรายจ่าย ฿${saved.expenseAmount.toLocaleString('th-TH')} (${saved.expenseCategory})`
              : (entry.title || entry.content).slice(0, 48),
            {
              label: skipReminder
                ? isEn
                  ? 'View list'
                  : 'ดูรายการ'
                : isEn
                ? 'View in Journal'
                : 'ดูในสมุดไดอารี่',
              onClick: () => {
                const targetDate = entry.date || todayKey;
                setPlannerSelectedDate(targetDate);
                openPlannerTarget(
                  { horizon: 'day', date: targetDate },
                  activeTab === 'more' ? 'more' : 'dashboard'
                );
              },
            },
            skipReminder,
            checkedNote
          );
        }}
      />

      <VoiceNoteModal
        isOpen={voiceNoteOpen}
        language={state.language}
        onClose={() => setVoiceNoteOpen(false)}
        onErrorToast={(title, detail) => showActionToast(title, detail, 'default')}
        onSave={(entry) => {
          const saved = addBuJoEntry(entry);
          const targetDate = entry.date || todayKey;
          const skipReminder = isNonGoalReminderEntryType(entry.type);
          const checkedNames =
            saved.expenseAmount && saved.expenseAmount > 0
              ? autoCheckShoppingListForExpense([entry.content, saved.expenseCategory || ''])
              : [];
          const checkedNote = formatCheckedShoppingNote(checkedNames, isEn);
          showSaveWithGoalReminderToast(
            isEn ? 'Voice note saved' : 'บันทึกด้วยเสียงเรียบร้อยแล้ว',
            entry.content.slice(0, 60),
            {
              label: skipReminder
                ? isEn
                  ? 'View list'
                  : 'ดูรายการ'
                : isEn
                ? 'View in Journal'
                : 'ดูในสมุดไดอารี่',
              onClick: () => {
                setPlannerSelectedDate(targetDate);
                openPlannerTarget(
                  { horizon: 'day', date: targetDate },
                  activeTab === 'more' ? 'more' : 'dashboard'
                );
              },
            },
            skipReminder,
            checkedNote
          );
        }}
        onSaveBatch={({
          entries,
          transactions,
          shoppingItems = [],
          todoItems = [],
          summaryCategories,
        }) => {
          const savedEntries = entries.map((entry) => addBuJoEntry(entry));
          transactions.forEach((tx) => addTransaction(tx));
          shoppingItems.forEach((item) =>
            handleUnifiedAddShoppingItem({
              name: item.name,
              estimatedPrice: item.estimatedPrice,
              category: item.category,
              scope: item.scope,
            })
          );
          todoItems.forEach((todo) =>
            addTodoItem({
              title: todo.title,
              dueDate: todo.dueDate,
              reminderTime: todo.reminderTime,
              priority: todo.priority,
              tags: todo.tags,
            })
          );

          const expenseTextsForAutoCheck = [
            ...transactions
              .filter((tx) => tx.type === 'expense')
              .map((tx) => `${tx.note || ''} ${tx.category || ''}`.trim()),
            ...savedEntries
              .filter((e) => e.expenseAmount && e.expenseAmount > 0)
              .map((e) => `${e.content || ''} ${e.expenseCategory || ''}`.trim()),
          ];
          const checkedNames = autoCheckShoppingListForExpense(expenseTextsForAutoCheck);
          const checkedNote = formatCheckedShoppingNote(checkedNames, isEn);

          const totalSavedExpense =
            transactions
              .filter((tx) => tx.type === 'expense')
              .reduce((sum, tx) => sum + tx.amount, 0) +
            savedEntries
              .filter((e) => e.expenseAmount && e.expenseAmount > 0)
              .reduce((sum, e) => sum + (e.expenseAmount || 0), 0);

          const totalCount =
            entries.length + transactions.length + shoppingItems.length + todoItems.length;
          const catCounts = summaryCategories.reduce<Record<string, number>>((acc, cat) => {
            acc[cat] = (acc[cat] || 0) + 1;
            return acc;
          }, {});
          const breakdownBase = Object.entries(catCounts)
            .map(([cat, count]) => {
              const meta = SMART_VOICE_CATEGORY_META[cat as keyof typeof SMART_VOICE_CATEGORY_META];
              const label = meta ? (isEn ? meta.labelEn : meta.labelTh) : cat;
              return `${label} ${count}`;
            })
            .join(' · ');
          const breakdown =
            totalSavedExpense > 0 && !state.privacy.hideFinancialAmounts
              ? `${breakdownBase} · ฿${totalSavedExpense.toLocaleString(isEn ? 'en-US' : 'th-TH')}`
              : breakdownBase;
          const targetDate =
            entries[0]?.date || todoItems[0]?.dueDate || transactions[0]?.date || todayKey;
          const onlyShopping =
            shoppingItems.length > 0 &&
            entries.length === 0 &&
            transactions.length === 0 &&
            todoItems.length === 0;
          const onlyTodo =
            todoItems.length > 0 &&
            entries.length === 0 &&
            transactions.length === 0 &&
            shoppingItems.length === 0;
          const onlyFinance =
            transactions.length > 0 &&
            entries.length === 0 &&
            shoppingItems.length === 0 &&
            todoItems.length === 0;
          const hasDiaryMealOrExpense =
            transactions.length > 0 ||
            entries.some((e) => !isNonGoalReminderEntryType(e.type));

          showSaveWithGoalReminderToast(
            onlyShopping
              ? isEn
                ? `Added to Shopping List · ${shoppingItems.length}`
                : `เพิ่มลงช้อปปิ้งลิสต์แล้ว · ${shoppingItems.length} รายการ`
              : onlyTodo
              ? isEn
                ? `Added to To-Do · ${todoItems.length}`
                : `เพิ่มลง To-Do แล้ว · ${todoItems.length} รายการ`
              : isEn
              ? `Saved · ${totalCount} ${totalCount === 1 ? 'item' : 'items'}`
              : `บันทึกแล้ว · ${totalCount} รายการ`,
            onlyShopping || onlyTodo ? undefined : breakdown,
            {
              label:
                onlyShopping || onlyTodo || !hasDiaryMealOrExpense
                  ? isEn
                    ? 'View list'
                    : 'ดูรายการ'
                  : isEn
                  ? 'View in Journal'
                  : 'ดูในสมุดไดอารี่',
              onClick: () => {
                if (onlyShopping) {
                  openPlannerTarget(
                    { horizon: 'notes', folder: 'ช้อปปิ้งลิสต์' },
                    activeTab === 'more' ? 'more' : 'dashboard'
                  );
                  return;
                }
                if (onlyTodo) {
                  openPlannerTarget(
                    { horizon: 'notes', folder: 'To-Do List' },
                    activeTab === 'more' ? 'more' : 'dashboard'
                  );
                  return;
                }
                setPlannerSelectedDate(targetDate);
                openPlannerTarget(
                  {
                    horizon: onlyFinance ? 'finance' : 'day',
                    date: targetDate,
                  },
                  activeTab === 'more' ? 'more' : 'dashboard'
                );
              },
            },
            !hasDiaryMealOrExpense,
            checkedNote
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
          const checkedNames =
            tx.type === 'expense'
              ? autoCheckShoppingListForExpense([tx.note || '', tx.category || ''])
              : [];
          const checkedNote = formatCheckedShoppingNote(checkedNames, isEn);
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
          showSaveWithGoalReminderToast(
            isEn ? `${typeLabel} saved` : `บันทึก${typeLabel}เรียบร้อยแล้ว`,
            state.privacy.hideFinancialAmounts
              ? tx.note
              : `${tx.note} · ฿${tx.amount.toLocaleString(isEn ? 'en-US' : 'th-TH')}`,
            undefined,
            Boolean(tx.linkedGoalId),
            checkedNote
          );
        }}
        onOpenFullLedger={() => {
          setQuickTxOpen(false);
          openPlannerTarget(
            { horizon: 'finance' },
            activeTab === 'more' ? 'more' : 'dashboard'
          );
        }}
      />

      <TimeAssistantModal
        isOpen={assistantOpen}
        language={state.language}
        userName={state.userName || cloudUser?.displayName || ''}
        firstActiveDate={state.firstActiveDate}
        isDemoMode={isDemoMode}
        familyRoom={activeFamilyRoom}
        currentFamilyUid={effectiveFamilyUid}
        onSendFamilyCheer={handleSendFamilyCheer}
        initialPeriod={assistantPeriod}
        initialMorningTab={assistantMorningTab}
        todayLog={todayLog}
        dailyLogs={state.dailyLogs}
        todayEntries={todayEntries}
        allEntries={state.bujoEntries}
        calendarEvents={visibleCalendarEvents}
        transactions={state.transactions}
        todayTransactionsCount={todayTransactionsCount}
        goals={state.goals}
        cats={state.cats}
        availableCoins={availableMilestoneCoins}
        ownedCatRoomItemsCount={(state.ownedCatRoomItems || []).length}
        budgetSettings={state.budgetSettings}
        customActivities={state.customActivities || []}
        routineReminders={state.routineReminders}
        periodSettings={state.periodSettings}
        periodLogs={state.periodLogs || []}
        timePeriodSchedule={state.timePeriodSchedule}
        customDayStart={state.customDayStart}
        onConfirmMorningNewDay={confirmMorningNewDay}
        onToggleRoutineReminder={toggleRoutineReminder}
        onClose={() => setAssistantOpen(false)}
        onToggleFocusDimension={(dim) => toggleFocusDimension(todayKey, dim)}
        onAddBuJoEntry={handleAddBuJoEntryWithReminder}
        onUpdateBuJoEntry={updateBuJoEntry}
        onCompleteTask={(id) => updateBuJoStatus(id, 'done')}
        onMigrateTask={(id, tomorrowDate) => updateBuJoStatus(id, 'migrated', tomorrowDate)}
        onRescheduleTask={(id, targetDate, reminderTime) =>
          rescheduleBuJoEntry(id, targetDate, reminderTime)
        }
        onAddExpense={(amount, note, category) =>
          handleAddTransactionWithReminder({
            date: todayKey,
            type: 'expense',
            amount,
            note,
            category,
          })
        }
        onAddTransaction={handleAddTransactionWithReminder}
        onAddShoppingItem={handleUnifiedAddShoppingItem}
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
        onOpenMoodCheckin={() => {
          setAssistantOpen(false);
          recordFeatureUsage('mood');
          setMoodModalOpen(true);
        }}
        onOpenPeriodTracker={() => {
          setAssistantOpen(false);
          openPlannerTarget(
            { horizon: 'period', date: todayKey },
            activeTab === 'more' ? 'more' : 'dashboard'
          );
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
        googleFitEnabled={
          ENABLE_GOOGLE_FIT_UI && isGoogleOAuthClientConfigured() ? state.googleFitEnabled : false
        }
        googleFitSyncBusy={ENABLE_GOOGLE_FIT_UI ? googleFitSyncBusy : false}
        onSyncGoogleFitNow={
          ENABLE_GOOGLE_FIT_UI && isGoogleOAuthClientConfigured()
            ? (force) => handleSyncGoogleFit(force, false)
            : undefined
        }
        healthData={state.healthData}
        onImportHealthConnect={handleImportHealthConnectWithConflictCheck}
        onSyncHealthConnectGoalsNow={syncHealthConnectGoalsNow}
        nativeHealthSyncBusy={nativeHealthSyncBusy}
        onSyncNativeHealthConnect={(requestPermissions) =>
          handleSyncNativeHealthConnect({ requestPermissions, silent: false })
        }
        onSaveHealthToDiary={handleSaveHealthSummaryToDiary}
        trackSleepEnabled={state.trackSleepEnabled !== false}
        trackStepsEnabled={state.trackStepsEnabled !== false}
        onCreateSuggestedGoal={(dim, tpl) => {
          setAssistantOpen(false);
          openOnboarding(dim, false, tpl);
        }}
        onSaveTarotDraw={(draw) => saveTarotDraw(todayKey, draw)}
        onToggleRestDay={handleToggleRestDay}
        onJumpToPlanner={() => handleSetActiveTab('planner')}
        onVisitCatHouse={() => {
          setAssistantOpen(false);
          handleSetActiveTab('garden');
        }}
        onOpenInsights={() => openHistoryInsights('all')}
        onPlanNextWeek={() => {
          setPlannerLaunchTarget({ horizon: 'week' });
          handleSetActiveTab('planner');
        }}
        onOpenFocusTimer={(preset) => {
          setAssistantOpen(false);
          setFocusTimerPreset(preset ? { ...preset, nonce: Date.now() } : null);
          setFocusTimerOpen(true);
        }}
        onNavigateAfterSave={handleAssistantNavigateAfterSave}
        onActionToast={showActionToast}
        isPro={isPro}
        onRequestPro={openProPaywall}
      />

      <PrivacySettingsModal
        isOpen={privacyOpen}
        initialTab={privacyInitialTab}
        initialPinSetup={privacyInitialPinSetup}
        state={state}
        onClose={() => {
          setPrivacyOpen(false);
          setPrivacyInitialTab(undefined);
          setPrivacyInitialPinSetup(false);
        }}
        onToggleTheme={toggleTheme}
        onSetTheme={setTheme}
        onSetThemeSchedule={setThemeSchedule}
        onSetLanguage={handleSetLanguage}
        onSetFontSize={setFontSize}
        onSetAccentTheme={setAccentTheme}
        themePreset={effectiveThemePreset}
        onSetThemePreset={handleSetThemePreset}
        minimalMode={minimalMode}
        onSetMinimalMode={handleSetMinimalMode}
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
        onRestoreHiddenGoogleEvents={restoreHiddenGoogleCalendarEvents}
        onAddBuJoEntry={addBuJoEntry}
        onUpdateDailyLog={updateDailyLog}
        onLogGoalProgress={(goalId, amount) => logGoalProgress(goalId, amount)}
        onNavigateTab={handleSetActiveTab}
        onOpenNewGoal={() => openOnboarding()}
        onActionToast={showActionToast}
        onUpdatePrivacy={handleLocalUpdatePrivacy}
        onUpdatePeriodSettings={updatePeriodSettings}
        onUpdateTimePeriodSchedule={updateTimePeriodSchedule}
        onUpdateCustomDayStart={updateCustomDayStart}
        onSetDriveSyncMeta={setDriveSyncMeta}
        onSetGoogleFitEnabled={setGoogleFitEnabled}
        onSetTrackSleepEnabled={setTrackSleepEnabled}
        onSetTrackStepsEnabled={setTrackStepsEnabled}
        onSetNotificationsEnabled={setNotificationsEnabled}
        onUpdatePwaReminderSettings={updatePwaReminderSettings}
        onSyncGoogleFitNow={(force) => handleSyncGoogleFit(force, false)}
        googleFitSyncBusy={googleFitSyncBusy}
        onImportHealthConnect={handleImportHealthConnectWithConflictCheck}
        onSetHealthConnectSettings={setHealthConnectSettings}
        onSyncHealthConnectGoalsNow={syncHealthConnectGoalsNow}
        onSyncNativeHealthConnect={(requestPermissions) =>
          handleSyncNativeHealthConnect({ requestPermissions, silent: false })
        }
        nativeHealthSyncBusy={nativeHealthSyncBusy}
        isAndroidNativeHealthConnect={isAndroidNativeHealthConnect}
        cloudUser={cloudUser && !cloudUser.isAnonymous ? cloudUser : null}
        cloudSyncBusy={cloudSyncBusy}
        cloudSyncError={cloudSyncError}
        cloudPendingOfflineSync={cloudPendingOfflineSync}
        onSignInCloud={() => handleSignInCloud()}
        onSignOutCloud={handleSignOutCloud}
        onToggleCloudAutoSync={(enabled) => {
          if (!isPro && enabled) {
            openProPaywall('sync');
            return;
          }
          setCloudSyncMeta({ cloudSyncEnabled: enabled });
        }}
        onSyncCloudNow={() => handleSyncCloudNow(false)}
        onPullCloudNow={() => handlePullCloudNow()}
        isDemoMode={isDemoMode}
        demoProfile={demoProfile}
        hideDemoBanner={hideDemoBanner}
        onToggleHideDemoBanner={handleToggleHideDemoBanner}
        onEnterDemoMode={handleEnterDemoMode}
        onExitDemoMode={handleExitDemoMode}
        onRestoreState={restoreState}
        onResetAll={handleResetAllData}
        onLockNow={lockAppImmediately}
        onOpenTutorial={() => openOnboardingGuide('tour', 'replay')}
        onOpenFirstTimeOnboarding={(stage) => openOnboardingGuide(stage || 'tour', 'replay')}
        onOpenPageTipsWalkthrough={() => setPageTipsWalkthroughOpen(true)}
        familyRoom={activeFamilyRoom}
        isFamilyCloudMode={isFamilyCloudMode}
        familyInviteSyncError={familyInviteSyncError}
        currentFamilyUid={effectiveFamilyUid}
        myPendingFamilyJoin={!activeFamilyRoom ? (state.pendingFamilyJoin ?? null) : null}
        pendingFamilyJoinRequests={
          activeFamilyRoom && activeFamilyRoom.ownerId === effectiveFamilyUid
            ? pendingFamilyJoinRequests
            : []
        }
        onUpdateUserName={updateUserName}
        onChangeFamilyAvatar={setFamilyAvatarEmoji}
        onChangeFamilyColor={setFamilyMemberColor}
        onUpdateFamilyPrivacy={updateFamilyPrivacy}
        onAddLocalMember={handleAddLocalFamilyMember}
        onCreateFamilyRoom={handleCreateFamilyRoom}
        onRenameFamilyRoom={handleRenameFamilyRoom}
        onJoinFamilyRoom={handleJoinFamilyRoom}
        onCancelPendingFamilyJoin={handleCancelPendingFamilyJoin}
        onApproveFamilyJoinRequest={handleApproveFamilyJoinRequest}
        onRejectFamilyJoinRequest={handleRejectFamilyJoinRequest}
        onRemoveFamilyMember={handleRemoveFamilyMember}
        onLeaveFamilyRoom={handleLeaveFamilyRoom}
        isPro={isPro}
        onRequestPro={openProPaywall}
        onToggleDevProAccess={handleToggleDevProAccess}
        devModeUnlocked={devModeUnlocked}
        onUnlockDevMode={handleUnlockDevMode}
        onDisableDevMode={handleDisableDevMode}
      />

      <PageTipsWalkthroughModal
        isOpen={pageTipsWalkthroughOpen}
        onClose={() => setPageTipsWalkthroughOpen(false)}
        language={state.language}
        onResetTipsDone={() =>
          showActionToast(
            isEn ? 'All page tips reset' : 'รีเซ็ตคำแนะนำทั้งหมดแล้ว',
            isEn
              ? 'Saturday Sister tip cards will appear again on your next visit to each page.'
              : 'การ์ดคำแนะนำของพี่สาวจะกลับมาแสดงอีกครั้งเมื่อเข้าแต่ละหน้า'
          )
        }
      />

      <ShareAchievementModal
        payload={sharePayload}
        goals={state.goals}
        cats={state.cats}
        language={state.language}
        accentTheme={state.accentTheme}
        onClose={() => setSharePayload(null)}
      />

      <HistoryInsightsModal
        isOpen={historyInsightsOpen}
        onClose={() => setHistoryInsightsOpen(false)}
        state={state}
        familyRoom={activeFamilyRoom}
        initialTopic={historyInsightsTopic}
        initialCategory={historyInsightsCategory}
        initialGoalId={historyInsightsGoalId}
        initialViewMode={historyInsightsViewMode}
        onSyncNativeHealthConnect={(requestPermissions) =>
          handleSyncNativeHealthConnect({ requestPermissions, silent: false })
        }
        nativeHealthSyncBusy={nativeHealthSyncBusy}
        isAndroidNativeHealthConnect={isAndroidNativeHealthConnect}
        isPro={isPro}
        onRequestPro={openProPaywall}
        onOpenManualHealthEntry={(dk) => setManualHealthEntryDate(dk || todayKey)}
        onSaveHealthToDiary={handleSaveHealthSummaryToDiary}
        onActionToast={showActionToast}
      />

      <TarotModal
        isOpen={tarotModalOpen}
        language={state.language}
        tarotDraw={todayLog.tarotDraw}
        dateKey={todayKey}
        isPro={isPro}
        onRequestPro={openProPaywall}
        onSaveTarotDraw={(draw) => {
          saveTarotDraw(todayKey, draw);
          showActionToast(
            isEn ? "Saved today's tarot card" : 'บันทึกไพ่ประจำวันนี้แล้ว',
            isEn ? 'Visible on your Home card' : 'แสดงผลบนการ์ดไพ่ประจำวันในหน้าหลักแล้ว'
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

      <LuckyColorsModal
        isOpen={luckyColorsModalOpen}
        language={state.language}
        customDayStart={state.customDayStart}
        onClose={() => setLuckyColorsModalOpen(false)}
      />

      <CatteryProModal
        isOpen={proPaywallOpen}
        reason={proPaywallReason}
        isPro={isPro}
        availableCoins={availableMilestoneCoins}
        language={state.language}
        onClose={() => setProPaywallOpen(false)}
        onPurchasePro={handlePurchasePro}
        onRestorePro={handleRestorePro}
      />

      <FocusTimerView
        isOpen={focusTimerOpen}
        language={state.language}
        minimalMode={minimalMode}
        isPro={isPro}
        onRequestPro={openProPaywall}
        cats={state.cats}
        goals={state.goals}
        todoList={state.todoList}
        customDayStart={state.customDayStart}
        launchPreset={focusTimerPreset}
        onClose={() => {
          setFocusTimerOpen(false);
          setFocusTimerPreset(null);
        }}
        onAwardFocusReward={(payload) => {
          const breakdown = computeFocusRewardBreakdown(state.cats, payload);
          awardFocusReward(payload);
          const rewardSummaryTh =
            breakdown.personalFish > 0 && breakdown.sharedTreatsGain > 0
              ? `+${breakdown.personalFish} ปลาส่วนตัว · +${breakdown.sharedTreatsGain} ขนมส่วนกลาง`
              : `+${breakdown.sharedTreatsGain || payload.fishAmount} ขนมส่วนกลาง`;
          const rewardSummaryEn =
            breakdown.personalFish > 0 && breakdown.sharedTreatsGain > 0
              ? `+${breakdown.personalFish} cat fish & +${breakdown.sharedTreatsGain} shared treats`
              : `+${breakdown.sharedTreatsGain || payload.fishAmount} shared treats`;
          showActionToast(
            isEn
              ? `Focus complete (${payload.actualMinutes}m)! ${rewardSummaryEn}`
              : `โฟกัสครบ ${payload.actualMinutes} นาที! รับ ${rewardSummaryTh}`,
            breakdown.targetCatName
              ? isEn
                ? `${breakdown.targetCatName} woke up happy`
                : `น้อง${breakdown.targetCatName}ตื่นมาอารมณ์ดีสุดๆ เลยค่ะ`
              : isEn
              ? 'Your companion cat woke up happy'
              : 'น้องแมวตื่นมาอารมณ์ดีสุดๆ เลยค่ะ'
          );
        }}
        onLogGoalProgress={(goalId, amount) => logGoalProgress(goalId, amount)}
        onToggleTodoItem={toggleTodoItem}
        onActionToast={showActionToast}
      />

      <MoodCheckinModal
        isOpen={moodModalOpen}
        language={state.language}
        todayLog={todayLog}
        customActivities={state.customActivities || []}
        periodEnabled={state.periodSettings?.enabled !== false}
        periodLogs={state.periodLogs || []}
        onAddPeriodCycle={addPeriodCycle}
        onUpdatePeriodCycle={updatePeriodCycle}
        onOpenFullMoodPage={() => {
          setMoodModalOpen(false);
          openPlannerTarget(
            { horizon: 'mood' },
            activeTab === 'more' ? 'more' : 'dashboard'
          );
        }}
        onAddCustomActivity={addCustomActivity}
        onDeleteCustomActivity={deleteCustomActivity}
        onUpdateDailyLog={(patch) => updateDailyLog(todayKey, patch)}
        onActionToast={showActionToast}
        onClose={() => setMoodModalOpen(false)}
      />

      <GoalDetailModal
        goal={state.goals.find((g) => g.id === selectedGoalDetailId) || null}
        cat={state.cats.find((c) => c.goalId === selectedGoalDetailId)}
        goals={state.goals}
        cats={state.cats}
        dailyLogs={state.dailyLogs}
        todayKey={todayKey}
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
        goals={state.goals}
        cats={state.cats}
        dailyLogs={state.dailyLogs}
        isRestDay={isRestDayToday}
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
        onOpenTarotDirect={() => {
          recordFeatureUsage('tarot');
          setTarotModalOpen(true);
        }}
        onOpenLuckyColorsDirect={() => {
          recordFeatureUsage('lucky-colors');
          setLuckyColorsModalOpen(true);
        }}
        onOpenHistoryInsights={(topic) => openHistoryInsights(topic)}
        onOpenFamilySpace={() => {
          recordFeatureUsage('family');
          if (activeFamilyRoom) {
            setFamilyMembersModalOpen(true);
          } else {
            openFamilyManagement();
          }
        }}
        onOpenMoodModal={() => {
          recordFeatureUsage('mood');
          setMoodModalOpen(true);
        }}
        onSelectGoalDetail={(goal) => setSelectedGoalDetailId(goal.id)}
        onOpenSettings={() => setPrivacyOpen(true)}
        onNavigateTab={(tab) => {
          if (tab === 'garden') recordFeatureUsage('cat-house');
          handleSetActiveTab(tab);
        }}
        onOpenPlannerTarget={(target) =>
          openPlannerTarget(target, activeTab === 'more' ? 'more' : 'dashboard')
        }
      />

      {/* Secret Cat Special Unlock Celebration Modal */}
      {recentlyUnlockedSecretCat && recentlyUnlockedSecretCat.secretId && (() => {
        const secretMeta = SECRET_CAT_MAP[recentlyUnlockedSecretCat.secretId];
        const secretProgressPct =
          getEffectiveCatGoalProgressPercent(recentlyUnlockedSecretCat, state.goals, state.cats) ??
          0;
        const secretStage = getCatStageInfo(
          recentlyUnlockedSecretCat.bondingXp ?? recentlyUnlockedSecretCat.xp ?? 0
        ).stage;
        const secretAgeStage = getCatAgeStageFromProgress(secretProgressPct);
        return (
          <div
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
            role="dialog"
            aria-modal="true"
            aria-labelledby="secret-cat-unlock-title"
          >
            <div className="my-auto w-full max-w-sm max-h-[85dvh] overflow-y-auto overscroll-contain pb-safe bg-gradient-to-b from-[#FFFDF7] via-white to-[#F4FAF6] dark:from-[#1D241E] dark:via-[#17211C] dark:to-[#131C18] border-2 border-amber-400/60 rounded-3xl p-4 sm:p-5 text-center space-y-3 shadow-2xl secret-aura-pulse relative">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100/90 dark:bg-amber-900/45 text-amber-800 dark:text-amber-200 text-xs font-semibold">
                <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                <span>
                  {isEn ? 'Secret Cat Discovered!' : 'ปลดล็อกแมวตัวซีเคร็ตสำเร็จ!'}
                </span>
                <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              </div>

              <div className="rounded-2xl overflow-hidden bujo-dots bg-gradient-to-br from-[#FFF9E8] via-[#FAF6EC] to-[#EEF8F3] dark:from-[#231F14] dark:via-[#141D18] dark:to-[#111A15] py-3 flex items-center justify-center border border-amber-400/35 relative">
                <Sparkles className="w-4 h-4 text-amber-400 absolute top-2.5 left-3.5 sparkle-burst pointer-events-none" />
                <Sparkles className="w-3.5 h-3.5 text-emerald-400 absolute bottom-2.5 right-4 sparkle-burst pointer-events-none" />
                <CatSvg
                  coat={recentlyUnlockedSecretCat.coat}
                  secretId={recentlyUnlockedSecretCat.secretId}
                  stage={secretStage}
                  progressPercent={secretProgressPct}
                  animState="happy"
                  variantSeed={recentlyUnlockedSecretCat.id}
                  size={122}
                />
              </div>

              <div className="space-y-1.5">
                <h3 id="secret-cat-unlock-title" className="text-lg sm:text-xl font-bold text-[#1A2620] dark:text-white leading-tight">
                  {recentlyUnlockedSecretCat.name}
                </h3>
                {secretMeta && (
                  <>
                    <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">
                      {isEn ? secretMeta.breedEn : secretMeta.breedTh} ·{' '}
                      <span className="text-[#2F6B4F] dark:text-[#7AC49D]">
                        {isEn ? secretAgeStage.labelEn : secretAgeStage.labelTh}
                        {secretAgeStage.hasCrown ? ' 👑' : ''}
                      </span>
                    </p>
                    <div className="rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-600/60 px-3 py-1.5 text-sm font-semibold text-amber-900 dark:text-amber-100 leading-snug flex items-center justify-center gap-2">
                      <Trophy className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                      <span>
                        {isEn
                          ? secretMeta.unlockReasonEn || secretMeta.hintEn
                          : secretMeta.unlockReasonTh || secretMeta.hintTh}
                      </span>
                    </div>
                    <div className="rounded-2xl bg-white/90 dark:bg-white/[0.06] border border-amber-400/35 p-2.5 text-xs text-[#1A2620] dark:text-[#EDF2EE] leading-relaxed">
                      <div className="text-[10px] font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-300 mb-0.5">
                        {isEn ? 'Permanent Passive Skill' : 'สกิลติดตัวถาวร'}
                      </div>
                      <div>
                        {isEn
                          ? secretMeta.buffEn.replace(/^(?:(?:Pro|Family)\s+)?Skill\s*:\s*/i, '')
                          : secretMeta.buffTh.replace(/^สกิล(?:\s*Pro|ครอบครัว)?\s*:\s*/i, '')}
                      </div>
                    </div>
                  </>
                )}
                <p className="text-[11px] sm:text-xs text-[#2F6B4F] dark:text-[#7AC49D] font-medium pt-0.5">
                  {isEn
                    ? '+25 Treats · +100 pts · Always happy'
                    : '+25 แต้มขนม · +100 แต้ม · อารมณ์ดีเสมอ'}
                </p>
              </div>

              <div className="flex items-center gap-2 pt-0.5">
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
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <span>{isEn ? 'Bring to Living Room' : 'พาน้องเข้าห้องนั่งเล่น'}</span>
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* New Cat Reveal Celebration Modal (Unboxing Mystery Box -> Personal or Family Co-op Cat) */}
      {(() => {
        if (recentlyUnlockedSecretCat) return null;
        if (recentlyUnlockedCat) {
          const linkedGoal = state.goals.find((g) => g.id === recentlyUnlockedCat.goalId);
          const pendingValidBoxes = (state.pendingUnlockCatIds || []).filter((id) =>
            state.cats.some((c) => c.id === id && c.unlocked)
          );
          const revealTarget: NewCatRevealTarget = {
            id: recentlyUnlockedCat.id,
            name: recentlyUnlockedCat.name,
            coat: recentlyUnlockedCat.coat,
            dimension: recentlyUnlockedCat.dimension,
            goalTitle: linkedGoal?.title || recentlyUnlockedCat.goalTitle,
            isFamilyPark: false,
          };
          return (
            <NewCatRevealModal
              key={revealTarget.id}
              cat={revealTarget}
              language={state.language}
              fishBonus={revealFishBonus > 0 ? revealFishBonus : undefined}
              boxIndex={1}
              totalBoxes={pendingValidBoxes.length}
              onClose={() => {
                setRevealFishBonus(0);
                suppressFishToastUntilRef.current = Date.now() + 600;
                dismissUnlockedCat();
              }}
              onShare={() => {
                const unlocked = recentlyUnlockedCat;
                setRevealFishBonus(0);
                suppressFishToastUntilRef.current = Date.now() + 600;
                dismissUnlockedCat();
                setSharePayload({ mode: 'cat', cat: unlocked });
              }}
              onGoFeed={() => {
                const unlockedId = recentlyUnlockedCat.id;
                const hasMoreBoxes = pendingValidBoxes.length > 1;
                setRevealFishBonus(0);
                suppressFishToastUntilRef.current = Date.now() + 600;
                dismissUnlockedCat();
                if (!hasMoreBoxes) {
                  handleFocusCat(unlockedId);
                }
              }}
            />
          );
        }
        if (recentlyRevealedFamilyGoal) {
          const coatMeta = getCatCoatMeta(recentlyRevealedFamilyGoal.catCoat);
          const revealTarget: NewCatRevealTarget = {
            id: recentlyRevealedFamilyGoal.id,
            name:
              recentlyRevealedFamilyGoal.catName?.trim() ||
              (isEn ? coatMeta.defaultNameEn : coatMeta.defaultNameTh),
            coat: coatMeta.id,
            dimension: recentlyRevealedFamilyGoal.dimension,
            goalTitle: recentlyRevealedFamilyGoal.title,
            isFamilyPark: true,
          };
          return (
            <NewCatRevealModal
              key={`family-${revealTarget.id}`}
              cat={revealTarget}
              language={state.language}
              fishBonus={revealFishBonus > 0 ? revealFishBonus : undefined}
              onClose={() => {
                setRevealFishBonus(0);
                suppressFishToastUntilRef.current = Date.now() + 600;
                setRecentlyRevealedFamilyGoal(null);
              }}
              onGoFeed={() => {
                const revealedGoalId = recentlyRevealedFamilyGoal.id;
                setRevealFishBonus(0);
                suppressFishToastUntilRef.current = Date.now() + 600;
                setRecentlyRevealedFamilyGoal(null);
                handleFocusCat(`family-goal:${revealedGoalId}`);
              }}
            />
          );
        }
        return null;
      })()}

      {/* Runaway Cat Returned Home Celebration Modal */}
      {recentlyReturnedCat && !recentlyUnlockedCat && !recentlyUnlockedSecretCat && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cat-returned-title"
        >
          <div className="my-auto w-full max-w-sm max-h-[85dvh] overflow-y-auto overscroll-contain pb-safe bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/15 rounded-3xl p-4 sm:p-5 text-center space-y-3 shadow-2xl">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2F6B4F] dark:text-[#7AC49D]">
              <Heart className="w-3.5 h-3.5 fill-current shrink-0" />
              <span>
                {isEn ? 'Welcome Back Home!' : 'น้องแมววิ่งกลับบ้านแล้ว!'}
              </span>
            </div>
            <div className="rounded-2xl overflow-hidden bujo-dots bg-[#FAF6EC] dark:bg-[#111A15] py-3.5 flex items-center justify-center border border-black/6 dark:border-white/8">
              <CatSvg
                coat={recentlyReturnedCat.coat}
                stage={
                  getCatStageInfo(
                    recentlyReturnedCat.isSecret
                      ? recentlyReturnedCat.bondingXp ?? 0
                      : recentlyReturnedCat.xp
                  ).stage
                }
                bodyScore={getCatBodyScore(recentlyReturnedCat)}
                fullness={recentlyReturnedCat.fullness}
                progressPercent={getEffectiveCatGoalProgressPercent(
                  recentlyReturnedCat,
                  state.goals,
                  state.cats
                )}
                secretId={recentlyReturnedCat.secretId}
                animState="happy"
                variantSeed={recentlyReturnedCat.id}
                size={122}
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
      {authErrorDialog && (
        <div
          className="fixed inset-0 z-[150] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="auth-error-dialog-title"
          aria-describedby="auth-error-dialog-msg"
        >
          <div className="my-auto w-full max-w-sm max-h-[85dvh] overflow-y-auto overscroll-contain pb-safe bg-white dark:bg-[#17211C] border border-rose-500/30 rounded-3xl p-5 space-y-3.5 shadow-2xl">
            <h3
              id="auth-error-dialog-title"
              className="text-base font-semibold text-rose-700 dark:text-rose-300"
            >
              {authErrorDialog.title}
            </h3>
            <p
              id="auth-error-dialog-msg"
              className={`text-xs leading-relaxed text-[#2C3A32] dark:text-[#D9E3DD] break-words whitespace-pre-wrap bg-rose-500/5 border border-rose-500/15 rounded-xl p-3 ${
                import.meta.env.DEV ? 'font-mono' : ''
              }`}
            >
              {authErrorDialog.message}
            </p>
            <button
              type="button"
              onClick={() => setAuthErrorDialog(null)}
              className="w-full min-h-[44px] rounded-xl bg-[#2F6B4F] text-white text-sm font-medium hover:bg-[#25573F] transition-colors"
            >
              {isEn ? 'OK' : 'ตกลง'}
            </button>
          </div>
        </div>
      )}
      <ManualHealthEntryModal
        isOpen={Boolean(manualHealthEntryDate)}
        dateKey={manualHealthEntryDate || todayKey}
        language={state.language}
        dailyLogs={state.dailyLogs}
        healthData={state.healthData}
        goals={state.goals}
        onSave={(dk, patch) => updateDailyLog(dk, patch)}
        onActionToast={showActionToast}
        onClose={() => setManualHealthEntryDate(null)}
      />

      {yesterdayCatchupDateKey && (
        <YesterdayCatchupModal
          dateKey={yesterdayCatchupDateKey}
          yesterdayLog={
            state.dailyLogs[yesterdayCatchupDateKey] || {
              date: yesterdayCatchupDateKey,
              goalProgress: {},
              moodTags: [],
              focusDimensions: [],
            }
          }
          goals={state.goals}
          language={state.language}
          onUpdateYesterdayMood={(score) => {
            updateDailyLog(yesterdayCatchupDateKey, { moodScore: score });
          }}
          onToggleYesterdayRestDay={(enabled) => {
            toggleRestDay(yesterdayCatchupDateKey, enabled);
            if (enabled) {
              showActionToast(
                isEn ? '🌿 Yesterday Marked as Rest Day' : '🌿 ตั้งเมื่อวานเป็นวันพักใจแล้ว',
                isEn
                  ? 'Your Self-Care Streak and companion cats are safely protected.'
                  : 'อัปเดตวันดูแลตัวเองต่อเนื่อง (Streak) และดูแลน้องแมวให้เรียบร้อยแล้วค่ะ'
              );
            }
          }}
          onLogYesterdayGoal={(goalId, amount) => {
            logGoalProgress(goalId, amount, yesterdayCatchupDateKey);
          }}
          onOpenYesterdayDiary={(yKey) => {
            setYesterdayCatchupDateKey(null);
            openPlannerTarget(
              { horizon: 'day', date: yKey, diaryMode: true },
              'dashboard'
            );
          }}
          onClose={() => setYesterdayCatchupDateKey(null)}
        />
      )}

      {rewardHistoryModalFilter !== null && (() => {
        const parts = todayKey.split('-').map(Number);
        const yDate =
          parts.length === 3 && parts.every((n) => Number.isFinite(n))
            ? new Date(parts[0], parts[1] - 1, parts[2] - 1, 12, 0, 0)
            : new Date(Date.now() - 86400000);
        const yKey = formatLocalDateKey(yDate);
        return (
          <RewardHistoryModal
            key={rewardHistoryModalFilter}
            isOpen={true}
            history={state.rewardHistory || []}
            availableCoins={availableMilestoneCoins}
            sharedTreats={state.sharedTreats ?? 0}
            personalCatTreats={state.foodUnits ?? 0}
            todayKey={todayKey}
            yesterdayKey={yKey}
            language={state.language}
            initialFilter={rewardHistoryModalFilter}
            onClose={() => setRewardHistoryModalFilter(null)}
          />
        );
      })()}

      <HealthSyncConflictModal
        conflicts={pendingHealthConflicts?.conflicts || []}
        language={state.language}
        onKeepManual={() => {
          setPendingHealthConflicts(null);
          showActionToast(
            isEn ? 'Kept your manual values' : 'คงค่าที่คุณกรอกเองไว้แล้ว',
            isEn
              ? 'Health Connect did not overwrite your manual health entries.'
              : 'ระบบไม่เขียนทับข้อมูลที่คุณกรอกเองไว้ค่ะ'
          );
        }}
        onUseHealthConnect={() => {
          if (!pendingHealthConflicts) return;
          const payload = pendingHealthConflicts;
          setPendingHealthConflicts(null);
          applyHealthConnectImport(
            payload.conflicts.map((c) => c.incomingRecord),
            {
              source: payload.source,
              fileName: payload.fileName,
              targetDateKey: payload.targetDateKey || todayKey,
              syncMode: payload.syncMode,
              nativeAutoSyncEnabled: payload.nativeAutoSyncEnabled,
              overwriteManual: true,
            }
          );
          showActionToast(
            isEn
              ? 'Updated with Health Connect values'
              : 'อัปเดตด้วยค่าจาก Health Connect แล้ว',
            isEn
              ? 'Health summary and Insights have been refreshed.'
              : 'รีเฟรชการ์ดสรุปสุขภาพและหน้ารายงานสถิติให้เรียบร้อยแล้วค่ะ'
          );
        }}
      />
    </div>
  );
}
