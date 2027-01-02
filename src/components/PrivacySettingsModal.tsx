import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { FirebaseAuthentication } from '@capacitor-firebase/authentication';
import { TimePickerInput } from './TimePickerInput';
import { PrivacyPolicyPage } from './PrivacyPolicyPage';
import { DismissibleHint } from './DismissibleHint';
import {
  FONT_CHOICE_OPTIONS,
  applyRootFontSizeToDocument,
  normalizeAppFontSize,
} from './FirstTimeFontSizeModal';
import { resetAllPageTips } from '../utils/pageTips';
import {
  blobToBase64Data,
  buildJournalPdfReportBlob,
  buildPrintableHtmlReport,
} from '../utils/reportExport';
import { formatMoodDisplay } from '../data/moodConfig';
import type { DemoProfileId } from '../data/demoSeedData';
import type { AppThemePreset } from '../utils/themePreset';
import {
  DEFAULT_THEME_SCHEDULE_END,
  DEFAULT_THEME_SCHEDULE_START,
  isScheduledDarkTime,
  normalizeThemeScheduleTime,
} from '../utils/themeSchedule';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Bell,
  BookOpen,
  Briefcase,
  Calendar,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  Cloud,
  CloudDownload,
  CloudUpload,
  Copy,
  Crown,
  Download,
  Droplets,
  ExternalLink,
  Eye,
  EyeOff,
  FileSpreadsheet,
  FileText,
  Fingerprint,
  FolderPlus,
  Footprints,
  Globe,
  HardDrive,
  Heart,
  HeartPulse,
  HelpCircle,
  KeyRound,
  LayoutGrid,
  Link2,
  Lock,
  LogOut,
  Mail,
  Moon,
  Palette,
  PenLine,
  Plus,
  Printer,
  RefreshCw,
  RotateCcw,
  ScanFace,
  Share2,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Star,
  Sun,
  Target,
  Trash2,
  Type,
  Upload,
  User,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import {
  ALL_FEATURE_SHORTCUTS,
  DEFAULT_TOP_SHORTCUT_IDS,
  FEATURE_HUB_UPDATED_EVENT,
  MAX_MANUAL_FEATURE_SHORTCUTS,
  readFeatureHubPreferences,
  readFeatureUsageCounts,
  resetFeatureUsageCounts,
  resolveTopFeatureShortcutIds,
  saveFeatureHubPreferences,
  type FeatureHubPreferences,
  type FeatureShortcutId,
} from '../utils/featureShortcuts';
import {
  FAMILY_MAX_GOALS,
  FREE_MAX_GOALS,
  countPersonalGoalsForQuota,
  type ProPaywallReason,
} from '../services/proEntitlement';
import {
  ACCENT_THEMES,
  APP_VERSION,
  DEFAULT_GOALS_SECTIONS,
  DEFAULT_NOTION_FOLDERS,
  DEFAULT_PLANNER_SECTIONS,
  DEFAULT_TIME_PERIOD_SCHEDULE,
  GOALS_SECTION_LABELS,
  PLANNER_SECTION_LABELS,
  SISTER_AVATAR_URL,
  formatLocalDateKey,
  formatPeriodRangeLabel,
  getFinanceCategoryLabel,
  getFolderLabel,
  getGoalProgressPercent,
  normalizeDashboardWidgets,
  normalizeTimePeriodSchedule,
} from '../data/dimensions';
import { PWAInstallButton } from './PWAInstallButton';
import { useOnlineStatus } from '../hooks/usePWAInstall';
import { formatRelativeSyncTime } from '../utils/smartAutoLink';
import { ENABLE_GOOGLE_FIT_UI } from '../utils/featureFlags';
import {
  getActiveFirebaseConfig,
  isCapacitorNativePlatform,
  saveAppPinToFirestore,
  type CloudUserProfile,
} from '../services/firebaseCloudSync';
import {
  FAMILY_MEMBER_COLOR_PRESETS,
  getFamilyMemberColor,
} from '../utils/familyMemberColors';
import {
  AUTO_LOCK_MINUTE_OPTIONS,
  clearStoredAppPin,
  isValidPinHash,
  normalizeAutoLockMinutes,
  readStoredAppPinHash,
  sanitizeFourDigitPin,
  saveStoredAppPin,
  suppressAutoLockTemporarily,
} from '../services/appPinStorage';
import { getT, WIDGET_LABELS } from '../data/i18n';
import {
  decryptBackupPayload,
  encryptBackupPayload,
  isEncryptedBackupPayload,
} from '../services/privacyCrypto';
import {
  getBiometricEnvironmentStatus,
  registerDeviceBiometric,
} from '../services/biometricLock';
import {
  cancelAllScheduledPhoneNotifications,
  checkPhoneNotificationPermission,
  isNativePhoneNotificationsSupported,
  requestPhoneNotificationPermission,
  sendTestPhoneNotification,
  syncScheduledPhoneNotifications,
  type PhoneNotificationPermission,
} from '../services/nativeNotifications';
import {
  connectBluetoothHeartRate,
  formatHealthSyncTimestamp,
  formatSleepDuration,
  getLatestHealthRecordForDate,
  isWebBluetoothSupported,
  parseHealthExportFile,
  playGentleAlertChime,
  resolveSleepMinutes,
} from '../services/weatherAndHealth';
import {
  buildSafeBackupPayload,
  formatBackupDateLabel,
  validateAndSummarizeBackupPayload,
  type BackupAuxiliaryData,
  type BackupPreviewSummary,
} from '../utils/backupSerializer';
import {
  openNativeHealthConnectSettings,
  type NativeHealthConnectSyncResult,
} from '../services/healthConnectService';
import {
  DRIVE_BACKUP_FILENAME,
  GOOGLE_DRIVE_FILE_SCOPE,
  clearActiveDriveToken,
  clearCachedCalendarToken,
  connectGoogleWorkspaceAccount,
  downloadBackupFromGoogleDrive,
  exportEventsToIcs,
  fetchGmailSummary,
  fetchGoogleCalendarEvents,
  findDriveBackupFile,
  getActiveDriveToken,
  getCurrentGoogleUserEmail,
  getMissingGoogleClientIdMessage,
  getTokenForEmail,
  isDriveAuthError,
  isGoogleCalendarEventHidden,
  isGoogleOAuthClientConfigured,
  parseIcsEvents,
  readCachedCalendarToken,
  readHiddenGoogleEventIds,
  requestGoogleCalendarTokenGIS,
  saveCachedCalendarToken,
  uploadBackupToGoogleDrive,
} from '../services/googleWorkspace';
import type {
  AccentTheme,
  AppFontSize,
  AppLanguage,
  AppState,
  BuJoEntry,
  CalendarEventItem,
  ConnectedEmailAccount,
  CustomDayStartMode,
  CustomDayStartSettings,
  DailyTrackerLog,
  DashboardWidgetId,
  EmailAccountRole,
  FamilyJoinRequest,
  FamilyPrivacySettings,
  FamilyRoom,
  GoalsSectionId,
  HealthConnectData,
  HealthDailyRecord,
  PendingFamilyJoinState,
  PeriodTrackerSettings,
  PlannerDefaultView,
  PlannerSectionId,
  PwaReminderSettings,
  TimePeriodSchedule,
} from '../types/journal';
import {
  DEFAULT_FAMILY_PRIVACY,
  FAMILY_AVATAR_OPTIONS,
  MAX_FAMILY_MEMBERS,
  getApprovedFamilyMemberCount,
  getApprovedFamilyMembers,
  normalizeInviteCode,
} from '../services/familySyncService';
import {
  getLogicalTodayDate,
  getLogicalTodayKey,
  normalizeCustomDayStart,
} from '../utils/logicalDate';

function toFriendlySettingsError(
  err: unknown,
  fallbackTh: string,
  fallbackEn: string,
  isEn: boolean
): string {
  console.error('[Settings]', err);
  const raw = err instanceof Error ? err.message : typeof err === 'string' ? err : '';
  const trimmed = raw.trim();
  if (import.meta.env.DEV && trimmed) {
    return trimmed;
  }
  const hasTechLeak =
    /projectId|databaseId|webClientId|Firestore|Firebase|VITE_|cattery_gcal_token|HTTP\s*\d{3}|WebView|WebAuthn|LocalStorage|stack|TypeError|ReferenceError|SyntaxError/i.test(
      trimmed
    );
  if (trimmed && !hasTechLeak) {
    if (!isEn && /[\u0E00-\u0E7F]/.test(trimmed)) {
      return trimmed;
    }
    if (isEn && !/[\u0E00-\u0E7F]/.test(trimmed) && trimmed.length <= 220) {
      return trimmed;
    }
  }
  return isEn ? fallbackEn : fallbackTh;
}

interface PrivacySettingsModalProps {
  isOpen: boolean;
  state: AppState;
  onClose: () => void;
  onToggleTheme: () => void;
  onSetTheme?: (theme: AppState['theme']) => void;
  onSetThemeSchedule?: (patch: { start?: string; end?: string }) => void;
  onSetLanguage: (lang: AppLanguage) => void;
  onSetFontSize?: (size: AppFontSize) => void;
  onSetAccentTheme: (theme: AccentTheme) => void;
  themePreset?: AppThemePreset;
  onSetThemePreset?: (preset: AppThemePreset) => void;
  minimalMode?: boolean;
  onSetMinimalMode?: (enabled: boolean) => void;
  onToggleDashboardWidget: (id: DashboardWidgetId) => void;
  onMoveDashboardWidget: (id: DashboardWidgetId, direction: 'up' | 'down') => void;
  onResetDashboardConfig: () => void;
  onToggleGoalsSection?: (id: GoalsSectionId) => void;
  onMoveGoalsSection?: (id: GoalsSectionId, direction: 'up' | 'down') => void;
  onResetGoalsConfig?: () => void;
  onTogglePlannerSection?: (id: PlannerSectionId) => void;
  onMovePlannerSection?: (id: PlannerSectionId, direction: 'up' | 'down') => void;
  onResetPlannerConfig?: () => void;
  onSetPlannerDefaultView?: (view: PlannerDefaultView) => void;
  onAddCustomFolder?: (folderName: string) => void;
  onDeleteCustomFolder?: (folderName: string) => void;
  onUpsertEmailAccount?: (account: ConnectedEmailAccount) => void;
  onRemoveEmailAccount?: (accountId: string) => void;
  onMergeCalendarEvents?: (events: CalendarEventItem[], replaceSource?: 'google' | 'ics') => void;
  onRestoreHiddenGoogleEvents?: () => void;
  onAddBuJoEntry?: (entry: Omit<BuJoEntry, 'id' | 'createdAt' | 'status'>) => void;
  onUpdateDailyLog?: (
    dateKey: string,
    patch: Partial<Omit<DailyTrackerLog, 'date' | 'goalProgress'>>
  ) => void;
  onLogGoalProgress?: (goalId: string, amount: number) => void;
  onNavigateTab?: (tab: 'dashboard' | 'goals' | 'planner' | 'garden') => void;
  onOpenNewGoal?: () => void;
  onUpdatePrivacy: (patch: Partial<AppState['privacy']>) => void;
  onUpdatePeriodSettings?: (patch: Partial<PeriodTrackerSettings>) => void;
  onUpdateTimePeriodSchedule?: (patch: Partial<TimePeriodSchedule>) => void;
  onUpdateCustomDayStart?: (patch: Partial<CustomDayStartSettings>) => void;
  onSetDriveSyncMeta?: (meta: { lastDriveSyncAt: string; driveBackupFileId?: string }) => void;
  onSetGoogleFitEnabled?: (enabled: boolean) => void;
  onImportHealthConnect?: (
    records: HealthDailyRecord[],
    meta: { source: string; fileName?: string; targetDateKey?: string }
  ) => {
    daysImported: number;
    updatedGoalTitles: string[];
    completedGoalTitles: string[];
    coinsEarned: number;
    latestRecord: HealthDailyRecord | null;
  };
  onSetHealthConnectSettings?: (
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
  ) => void;
  onSyncHealthConnectGoalsNow?: (dateKey?: string) => {
    hasData: boolean;
    updatedGoalTitles: string[];
    completedGoalTitles: string[];
    coinsEarned: number;
    recordDate?: string;
  };
  onSyncNativeHealthConnect?: (
    requestPermissions?: boolean
  ) => Promise<NativeHealthConnectSyncResult | null>;
  nativeHealthSyncBusy?: boolean;
  isAndroidNativeHealthConnect?: boolean;
  onSetTrackSleepEnabled?: (enabled: boolean) => void;
  onSetTrackStepsEnabled?: (enabled: boolean) => void;
  onSetNotificationsEnabled?: (enabled: boolean) => void;
  onUpdatePwaReminderSettings?: (patch: Partial<PwaReminderSettings>) => void;
  onSyncGoogleFitNow?: (forceConnect?: boolean) => Promise<void>;
  googleFitSyncBusy?: boolean;
  cloudUser?: CloudUserProfile | null;
  cloudSyncBusy?: boolean;
  cloudSyncError?: string | null;
  cloudPendingOfflineSync?: boolean;
  onSignInCloud?: () => Promise<void>;
  onSignOutCloud?: () => Promise<void>;
  onToggleCloudAutoSync?: (enabled: boolean) => void;
  onSyncCloudNow?: () => Promise<void>;
  onPullCloudNow?: () => Promise<void>;
  isDemoMode?: boolean;
  demoProfile?: DemoProfileId;
  hideDemoBanner?: boolean;
  onToggleHideDemoBanner?: (hidden: boolean) => void;
  onEnterDemoMode?: (profile?: DemoProfileId) => void;
  onExitDemoMode?: () => void;
  onRestoreState: (
    next: AppState,
    options?: { replaceMode?: boolean; backupExtras?: BackupAuxiliaryData | null }
  ) => void;
  onResetAll: () => void;
  onLockNow: () => void;
  onOpenTutorial?: () => void;
  onOpenFirstTimeOnboarding?: (stage?: 'language' | 'font' | 'tour' | 'goal') => void;
  onOpenPageTipsWalkthrough?: () => void;
  onActionToast?: (title: string, detail?: string) => void;
  initialTab?: SettingsTab;
  initialPinSetup?: boolean;
  familyRoom?: FamilyRoom | null;
  isFamilyCloudMode?: boolean;
  familyInviteSyncError?: string | null;
  currentFamilyUid?: string;
  myPendingFamilyJoin?: PendingFamilyJoinState | null;
  pendingFamilyJoinRequests?: FamilyJoinRequest[];
  onUpdateUserName?: (name: string) => void;
  onChangeFamilyAvatar?: (emoji: string) => void;
  onChangeFamilyColor?: (colorHex: string) => void;
  onAddLocalMember?: (name: string, emoji: string) => void;
  onUpdateFamilyPrivacy?: (patch: Partial<FamilyPrivacySettings>) => void;
  onCreateFamilyRoom?: (roomName: string, useCloud: boolean) => Promise<void>;
  onRenameFamilyRoom?: (roomName: string) => Promise<void>;
  onJoinFamilyRoom?: (inviteCode: string, nickname?: string) => Promise<void>;
  onCancelPendingFamilyJoin?: () => Promise<void>;
  onApproveFamilyJoinRequest?: (request: FamilyJoinRequest) => Promise<void>;
  onRejectFamilyJoinRequest?: (request: FamilyJoinRequest) => Promise<void>;
  onRemoveFamilyMember?: (memberUid: string) => Promise<void>;
  onLeaveFamilyRoom?: () => Promise<void>;
  isPro?: boolean;
  onRequestPro?: (reason: ProPaywallReason) => void;
  onToggleDevProAccess?: (enabled: boolean) => void;
  devModeUnlocked?: boolean;
  onUnlockDevMode?: () => void;
  onDisableDevMode?: () => void;
}

export type SettingsTab =
  | 'general'
  | 'time_tracking'
  | 'dashboard'
  | 'goals'
  | 'planner'
  | 'family'
  | 'sync'
  | 'data'
  | 'about';

function triggerDownload(blob: Blob, filename: string) {
  if (
    typeof document === 'undefined' ||
    typeof URL === 'undefined' ||
    typeof URL.createObjectURL !== 'function'
  ) {
    throw new Error('Browser download API is unavailable in this environment');
  }
  const url = URL.createObjectURL(blob);
  try {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.rel = 'noopener';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  } finally {
    window.setTimeout(() => {
      try {
        URL.revokeObjectURL(url);
      } catch {
        // Ignore revoke errors
      }
    }, 1500);
  }
}

function escapeCsvCell(val: string | number | undefined): string {
  const str = String(val ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export const PrivacySettingsModal: React.FC<PrivacySettingsModalProps> = ({
  isOpen,
  state,
  onClose,
  onToggleTheme,
  onSetTheme,
  onSetThemeSchedule,
  onSetLanguage,
  onSetFontSize,
  onSetAccentTheme,
  themePreset = 'classic',
  onSetThemePreset,
  minimalMode = false,
  onSetMinimalMode,
  onToggleDashboardWidget,
  onMoveDashboardWidget,
  onResetDashboardConfig,
  onToggleGoalsSection,
  onMoveGoalsSection,
  onResetGoalsConfig,
  onTogglePlannerSection,
  onMovePlannerSection,
  onResetPlannerConfig,
  onSetPlannerDefaultView,
  onAddCustomFolder,
  onDeleteCustomFolder,
  onUpsertEmailAccount,
  onRemoveEmailAccount,
  onMergeCalendarEvents,
  onRestoreHiddenGoogleEvents,
  onAddBuJoEntry,
  onUpdateDailyLog,
  onLogGoalProgress,
  onNavigateTab,
  onOpenNewGoal,
  onUpdatePrivacy,
  onUpdatePeriodSettings,
  onUpdateTimePeriodSchedule,
  onUpdateCustomDayStart,
  onSetDriveSyncMeta,
  onSetGoogleFitEnabled,
  onImportHealthConnect,
  onSetHealthConnectSettings,
  onSyncHealthConnectGoalsNow,
  onSyncNativeHealthConnect,
  nativeHealthSyncBusy = false,
  isAndroidNativeHealthConnect = false,
  onSetTrackSleepEnabled,
  onSetTrackStepsEnabled,
  onSetNotificationsEnabled,
  onUpdatePwaReminderSettings,
  onSyncGoogleFitNow,
  googleFitSyncBusy = false,
  cloudUser = null,
  cloudSyncBusy = false,
  cloudSyncError = null,
  cloudPendingOfflineSync = false,
  onSignInCloud,
  onSignOutCloud,
  onToggleCloudAutoSync,
  onSyncCloudNow,
  onPullCloudNow,
  isDemoMode = false,
  demoProfile = 'full_30d',
  hideDemoBanner = false,
  onToggleHideDemoBanner,
  onEnterDemoMode,
  onExitDemoMode,
  onRestoreState,
  onResetAll,
  onLockNow,
  onOpenTutorial,
  onOpenFirstTimeOnboarding,
  onOpenPageTipsWalkthrough,
  onActionToast,
  initialTab,
  initialPinSetup = false,
  familyRoom = null,
  isFamilyCloudMode = false,
  familyInviteSyncError = null,
  currentFamilyUid = '',
  myPendingFamilyJoin = null,
  pendingFamilyJoinRequests = [],
  onUpdateUserName,
  onChangeFamilyAvatar,
  onChangeFamilyColor,
  onAddLocalMember,
  onUpdateFamilyPrivacy,
  onCreateFamilyRoom,
  onRenameFamilyRoom,
  onJoinFamilyRoom,
  onCancelPendingFamilyJoin,
  onApproveFamilyJoinRequest,
  onRejectFamilyJoinRequest,
  onRemoveFamilyMember,
  onLeaveFamilyRoom,
  isPro = false,
  onRequestPro,
  onToggleDevProAccess,
  devModeUnlocked = false,
  onUnlockDevMode,
  onDisableDevMode,
}) => {
  const versionTapCountRef = useRef(0);
  const versionTapTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (versionTapTimerRef.current !== null) {
        window.clearTimeout(versionTapTimerRef.current);
      }
    };
  }, []);

  const handleVersionBadgeTap = (fromFooter = false) => {
    if (devModeUnlocked) {
      if (fromFooter) {
        setActiveTab('about');
        setMobileSectionOpen(true);
      }
      return;
    }

    if (versionTapTimerRef.current !== null) {
      window.clearTimeout(versionTapTimerRef.current);
      versionTapTimerRef.current = null;
    }

    const next = versionTapCountRef.current + 1;
    if (next >= 20) {
      versionTapCountRef.current = 0;
      onUnlockDevMode?.();
      return;
    }

    versionTapCountRef.current = next;
    versionTapTimerRef.current = window.setTimeout(() => {
      versionTapCountRef.current = 0;
      versionTapTimerRef.current = null;
    }, 2500);
  };
  const [settingsFamilyName, setSettingsFamilyName] = useState(
    state.language === 'en'
      ? state.userName
        ? `${state.userName}'s Cat House`
        : 'Our Cat House'
      : state.userName
      ? `บ้านแมวของ${state.userName}`
      : 'บ้านแมวของเรา'
  );
  const [editingRoomName, setEditingRoomName] = useState(false);
  const [roomNameDraft, setRoomNameDraft] = useState('');
  const [showFamilyRules, setShowFamilyRules] = useState(false);
  const [settingsDisplayName, setSettingsDisplayName] = useState(state.userName || '');
  const [settingsFamilyCode, setSettingsFamilyCode] = useState('');
  const [settingsFamilyBusy, setSettingsFamilyBusy] = useState(false);
  const [familyCreateError, setFamilyCreateError] = useState('');
  const [familyJoinError, setFamilyJoinError] = useState('');
  const [confirmRemoveMemberUid, setConfirmRemoveMemberUid] = useState<string | null>(null);
  const [newLocalMemberName, setNewLocalMemberName] = useState('');
  const [newLocalMemberEmoji, setNewLocalMemberEmoji] = useState('🦊');
  const isOnline = useOnlineStatus();
  const [activeTab, setActiveTab] = useState<SettingsTab>(initialTab || 'general');
  // Mobile drill-down: show crisp vertical menu list first when opened on mobile
  const [mobileSectionOpen, setMobileSectionOpen] = useState(Boolean(initialTab));
  const [showGreetingSchedule, setShowGreetingSchedule] = useState(false);

  const [showInlinePinEditor, setShowInlinePinEditor] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [pendingBiometricAfterPin, setPendingBiometricAfterPin] = useState(false);
  const [pinSetupPromptReason, setPinSetupPromptReason] = useState<
    'biometric_required' | 'legacy_upgrade' | null
  >(null);
  const [backupPass, setBackupPass] = useState('');
  const [backupBusy, setBackupBusy] = useState(false);
  const [exportingFormat, setExportingFormat] = useState<'json' | 'csv' | 'pdf' | 'md' | null>(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const [biometricSupported, setBiometricSupported] = useState<boolean | null>(null);
  const [biometricInWebView, setBiometricInWebView] = useState(false);
  const [biometricIsNative, setBiometricIsNative] = useState(false);
  const [biometricBusy, setBiometricBusy] = useState(false);
  const [biometricErrorMsg, setBiometricErrorMsg] = useState('');
  const [showPrivacyPolicyModal, setShowPrivacyPolicyModal] = useState(false);
  const [updatingApp, setUpdatingApp] = useState(false);
  const [notifPermission, setNotifPermission] = useState<PhoneNotificationPermission>(() => {
    try {
      if (isNativePhoneNotificationsSupported()) return 'prompt';
      if (typeof Notification === 'undefined') return 'unsupported';
      return Notification.permission === 'default' ? 'prompt' : Notification.permission;
    } catch {
      return 'unsupported';
    }
  });
  const [notifBusy, setNotifBusy] = useState(false);
  const [scheduledNotifCount, setScheduledNotifCount] = useState<number | null>(null);

  // Journal folder quick add
  const [newFolderName, setNewFolderName] = useState('');

  // Home Feature Shortcuts Hub preferences & usage stats
  const [featureHubPrefs, setFeatureHubPrefs] = useState<FeatureHubPreferences>(() =>
    readFeatureHubPreferences()
  );
  const [featureUsageCounts, setFeatureUsageCounts] = useState<
    Partial<Record<FeatureShortcutId, number>>
  >(() => readFeatureUsageCounts());

  useEffect(() => {
    if (!isOpen) return;
    const syncFeatureHub = () => {
      setFeatureHubPrefs(readFeatureHubPreferences());
      setFeatureUsageCounts(readFeatureUsageCounts());
    };
    syncFeatureHub();
    window.addEventListener(FEATURE_HUB_UPDATED_EVENT, syncFeatureHub);
    return () => window.removeEventListener(FEATURE_HUB_UPDATED_EVENT, syncFeatureHub);
  }, [isOpen]);

  // External Sync states (Google Drive, Google Calendar, Gmail, .ics, Health Apps, Bluetooth)
  const [syncBusy, setSyncBusy] = useState(false);
  const [bleBusy, setBleBusy] = useState(false);
  const [activeEmailTab, setActiveEmailTab] = useState<'all' | 'work' | 'personal'>('all');
  const [nativeCalendarEmails, setNativeCalendarEmails] = useState<{
    personal?: string;
    work?: string;
  }>(() => {
    try {
      const raw = window.localStorage.getItem('google_calendar_connected_emails_v1');
      if (raw) {
        const parsed = JSON.parse(raw) as { personal?: string; work?: string };
        return {
          personal: typeof parsed?.personal === 'string' ? parsed.personal : undefined,
          work: typeof parsed?.work === 'string' ? parsed.work : undefined,
        };
      }
    } catch {
      // ignore storage errors
    }
    return {};
  });

  // Google Drive Cloud Backup states (in-memory token only + mandatory explicit confirmation dialog)
  const [driveBusy, setDriveBusy] = useState(false);
  const [driveConnectedEmail, setDriveConnectedEmail] = useState<string | null>(() =>
    getCurrentGoogleUserEmail()
  );
  const [driveRemoteInfo, setDriveRemoteInfo] = useState<{
    id: string;
    name: string;
    modifiedTime?: string;
  } | null>(null);
  const [driveConfirmDialog, setDriveConfirmDialog] = useState<
    | { mode: 'upload'; existingModifiedTime?: string }
    | {
        mode: 'restore';
        payload: AppState;
        backupExtras?: BackupAuxiliaryData;
        summary: BackupPreviewSummary;
        modifiedTime?: string;
      }
    | null
  >(null);

  const t = getT(state?.language || 'th');
  const isEn = state?.language === 'en';
  const todayKey = getLogicalTodayKey(state?.customDayStart);
  const googleOAuthReady = isGoogleOAuthClientConfigured();
  const missingGoogleClientMsg = getMissingGoogleClientIdMessage(isEn);
  const resolvedPinHash = isValidPinHash(state?.privacy?.pinHash)
    ? state.privacy.pinHash
    : readStoredAppPinHash();
  const safePrivacy = {
    pinEnabled: Boolean(state?.privacy?.pinEnabled && isValidPinHash(resolvedPinHash)),
    pinHash: resolvedPinHash || undefined,
    autoLockMinutes: normalizeAutoLockMinutes(state?.privacy?.autoLockMinutes),
    biometricEnabled: Boolean(state?.privacy?.biometricEnabled),
    biometricCredentialId:
      typeof state?.privacy?.biometricCredentialId === 'string'
        ? state.privacy.biometricCredentialId
        : undefined,
    hideFinancialAmounts: Boolean(state?.privacy?.hideFinancialAmounts),
    localOnlyMode: state?.privacy?.localOnlyMode ?? true,
  };

  // Support Android System Back Gesture & Escape for inner dialogs and mobile drill-down navigation
  useEffect(() => {
    if (!isOpen) return;
    const handleCloseTopmost = (e: Event) => {
      if (e.defaultPrevented) return;
      if (driveConfirmDialog) {
        setDriveConfirmDialog(null);
        e.preventDefault();
        return;
      }
      if (confirmReset) {
        setConfirmReset(false);
        e.preventDefault();
        return;
      }
      if (mobileSectionOpen && typeof window !== 'undefined' && window.innerWidth < 768) {
        setMobileSectionOpen(false);
        e.preventDefault();
      }
    };
    window.addEventListener('cattery:close-topmost-modal', handleCloseTopmost);
    return () => window.removeEventListener('cattery:close-topmost-modal', handleCloseTopmost);
  }, [isOpen, driveConfirmDialog, confirmReset, mobileSectionOpen]);

  useEffect(() => {
    if (!isOpen) return;
    if (initialPinSetup) {
      setActiveTab('data');
      setMobileSectionOpen(true);
      setShowInlinePinEditor(true);
      setPinInput('');
      setPinError('');
      setPinSetupPromptReason('legacy_upgrade');
      window.setTimeout(() => {
        document.getElementById('settings-app-pin-card')?.scrollIntoView({
          behavior: 'smooth',
          block: 'center',
        });
      }, 180);
    } else if (initialTab) {
      setActiveTab(initialTab);
      setMobileSectionOpen(true);
    } else {
      setMobileSectionOpen(false);
    }
    setSettingsDisplayName(state?.userName || '');
    setDriveConnectedEmail(getCurrentGoogleUserEmail());
    let active = true;
    try {
      Promise.resolve(getBiometricEnvironmentStatus())
        .then((res) => {
          if (!active) return;
          setBiometricSupported(Boolean(res?.supported));
          setBiometricInWebView(Boolean(res?.inWebView));
          setBiometricIsNative(Boolean(res?.isNative));
        })
        .catch(() => {
          if (!active) return;
          setBiometricSupported(false);
          setBiometricInWebView(false);
          setBiometricIsNative(false);
        });
    } catch {
      setBiometricSupported(false);
      setBiometricInWebView(false);
      setBiometricIsNative(false);
    }
    void checkPhoneNotificationPermission()
      .then((perm) => {
        if (active) setNotifPermission(perm);
      })
      .catch(() => {
        if (active) setNotifPermission('unsupported');
      });
    return () => {
      active = false;
    };
  }, [isOpen, initialTab, initialPinSetup, state?.userName]);

  useEffect(() => {
    if (!showPrivacyPolicyModal) return;
    const handleCloseTopmost = (e: Event) => {
      if (e.defaultPrevented) return;
      setShowPrivacyPolicyModal(false);
      e.preventDefault();
    };
    window.addEventListener('cattery:close-topmost-modal', handleCloseTopmost);
    return () => window.removeEventListener('cattery:close-topmost-modal', handleCloseTopmost);
  }, [showPrivacyPolicyModal]);

  const goalsSections = useMemo(
    () => (state.goalsConfig && state.goalsConfig.length > 0 ? state.goalsConfig : DEFAULT_GOALS_SECTIONS),
    [state.goalsConfig]
  );

  const plannerSections = useMemo(
    () =>
      state.plannerConfig && state.plannerConfig.length > 0
        ? state.plannerConfig
        : DEFAULT_PLANNER_SECTIONS,
    [state.plannerConfig]
  );

  const filteredEmails = useMemo(
    () =>
      (state?.emailAccounts || []).filter((a) =>
        activeEmailTab === 'all' ? true : a.role === activeEmailTab
      ),
    [state?.emailAccounts, activeEmailTab]
  );

  const approvedFamilyMembers = useMemo(
    () => getApprovedFamilyMembers(familyRoom),
    [familyRoom]
  );

  const approvedFamilyMemberCount = useMemo(
    () => getApprovedFamilyMemberCount(familyRoom),
    [familyRoom]
  );

  if (!isOpen) return null;

  const notify = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(''), 5500);
  };

  const isFamilyRoomFull = approvedFamilyMemberCount >= MAX_FAMILY_MEMBERS;
  const isFamilyHost = Boolean(familyRoom && familyRoom.ownerId === currentFamilyUid);
  const familyQuotaLabel = isEn
    ? `${approvedFamilyMemberCount}/${MAX_FAMILY_MEMBERS}`
    : `${approvedFamilyMemberCount}/${MAX_FAMILY_MEMBERS} คน`;

  const menuItems: {
    id: SettingsTab;
    label: string;
    desc: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: string;
    alertBadge?: boolean;
    secondaryBadge?: string;
    secondaryAlertBadge?: boolean;
  }[] = [
    {
      id: 'general',
      label: isEn ? 'Language, Font & Theme' : 'ภาษา ตัวอักษร & ธีมสี',
      desc: isEn ? 'Language, text size, dark mode & color theme' : 'ภาษา ขนาดตัวอักษร โหมดมืด และธีมสี',
      icon: Palette,
    },
    {
      id: 'time_tracking',
      label: isEn ? 'Time, Alerts & Tracking' : 'เวลา แจ้งเตือน & การติดตาม',
      desc: isEn
        ? 'Day start, greeting times, alerts, cycle, sleep & steps'
        : 'เวลาตัดรอบวัน ทักทายพี่สาว แจ้งเตือน รอบเดือน นอน & ก้าวเดิน',
      icon: Clock,
    },
    {
      id: 'dashboard',
      label: isEn ? 'Manage Home' : 'จัดการหน้าหลัก',
      desc: isEn ? 'Reorder or hide Home cards' : 'จัดลำดับและซ่อน/แสดงการ์ดบนหน้าหลัก',
      icon: LayoutGrid,
    },
    {
      id: 'goals',
      label: isEn ? 'Manage Goals' : 'จัดการหน้าเป้าหมาย',
      desc: isEn ? 'Customize goal filters, cards & archive' : 'จัดลำดับและซ่อน/แสดงส่วนต่างๆ ในหน้าเป้าหมาย',
      icon: Target,
    },
    {
      id: 'planner',
      label: isEn ? 'Manage Journal' : 'จัดการหน้าสมุดไดอารี่',
      desc: isEn ? 'Default view, daily sections & collections' : 'มุมมองเริ่มต้น จัดลำดับรายงาน และโฟลเดอร์คลังของสะสม',
      icon: BookOpen,
    },
    {
      id: 'family',
      label: isEn ? 'Family Space Settings' : 'ตั้งค่าพื้นที่ครอบครัว',
      desc: isEn ? 'Family room, invite code, sharing & co-op cats' : 'บ้านครอบครัว รหัสเชิญ แชร์ข้อมูล และแมวครอบครัว',
      icon: Users,
      badge:
        isFamilyHost && pendingFamilyJoinRequests.length > 0
          ? isEn
            ? `Pending ${pendingFamilyJoinRequests.length}`
            : `รออนุมัติ ${pendingFamilyJoinRequests.length}`
          : !familyRoom && myPendingFamilyJoin
          ? isEn
            ? 'Pending'
            : 'รออนุมัติ'
          : familyRoom
          ? familyQuotaLabel
          : undefined,
      alertBadge: Boolean(
        (isFamilyHost && pendingFamilyJoinRequests.length > 0) ||
          (!familyRoom && myPendingFamilyJoin) ||
          (familyRoom && isFamilyRoomFull)
      ),
      secondaryBadge:
        familyRoom && isFamilyHost && pendingFamilyJoinRequests.length > 0
          ? familyQuotaLabel
          : undefined,
      secondaryAlertBadge: Boolean(familyRoom && isFamilyRoomFull),
    },
    {
      id: 'sync',
      label: isEn ? 'Sync & Backup' : 'ซิงก์ & สำรองข้อมูล',
      desc: googleOAuthReady
        ? isEn
          ? 'Cloud sync, Google Drive, Calendar, Health & local backup'
          : 'บัญชี Cloud, Google Drive, ปฏิทิน, สุขภาพ & ไฟล์สำรองเครื่อง'
        : isEn
        ? 'Cloud sync, Calendar, Health & local .json backup'
        : 'บัญชี Cloud, ปฏิทิน, สุขภาพ & สำรองไฟล์ .json ลงเครื่อง',
      icon: Link2,
      badge: cloudUser
        ? 'Cloud'
        : state.emailAccounts.length > 0
        ? String(state.emailAccounts.length)
        : undefined,
    },
    {
      id: 'data',
      label: isEn ? 'Security & Export' : 'ความปลอดภัย & ส่งออกรายงาน',
      desc: isEn ? 'JSON/CSV/MD export, hide finance, App Lock & reset' : 'ส่งออกรายงาน ซ่อนยอดเงิน ล็อกแอป และล้างข้อมูล',
      icon: ShieldCheck,
    },
    {
      id: 'about',
      label: isEn ? 'About & Guide' : 'เกี่ยวกับแอป & คู่มือ',
      desc: isEn
        ? `Guide & Saturday Sister credits · v${APP_VERSION}`
        : `คู่มือใช้งานและเครดิตผู้จัดทำ · v${APP_VERSION}`,
      icon: HelpCircle,
    },
  ];

  const activeMenuMeta = menuItems.find((m) => m.id === activeTab) || menuItems[0];

  const handleSelectMenu = (id: SettingsTab) => {
    setActiveTab(id);
    setMobileSectionOpen(true);
  };

  const handleToggleMasterPhoneNotifications = async (nextEnabled: boolean) => {
    setNotifBusy(true);
    try {
      if (nextEnabled) {
        playGentleAlertChime();
        const perm = await requestPhoneNotificationPermission();
        setNotifPermission(perm);
        onSetNotificationsEnabled?.(true);

        if (perm === 'granted') {
          const syncRes = await syncScheduledPhoneNotifications({
            enabled: true,
            pwaReminderSettings: state.pwaReminderSettings,
            goals: state.goals,
            bujoEntries: state.bujoEntries,
            calendarEvents: state.calendarEvents,
            language: state.language,
          });
          setScheduledNotifCount(syncRes.scheduledCount);
          const msg = isNativePhoneNotificationsSupported()
            ? isEn
              ? `Phone notifications enabled! Scheduled ${syncRes.scheduledCount} Android local alerts automatically.`
              : `เปิดการแจ้งเตือนบนโทรศัพท์แล้ว! ตั้งเวลาแจ้งเตือนบนระบบ Android อัตโนมัติ ${syncRes.scheduledCount} รายการ`
            : isEn
            ? 'Push / Local notifications enabled! Daily routines, cat feeding, and reminders are active.'
            : 'เปิดการแจ้งเตือนบนโทรศัพท์และเบราว์เซอร์เรียบร้อยแล้ว!';
          notify(msg);
          onActionToast?.(isEn ? 'Notifications On' : 'เปิดแจ้งเตือนแล้ว', msg);
        } else {
          const msg = isEn
            ? 'In-App alerts are on. Please allow system notifications in phone settings so alerts appear when screen is off.'
            : 'เปิดแจ้งเตือนในแอปแล้ว (หากต้องการให้เด้งตอนปิดหน้าจอ กรุณาอนุญาตสิทธิ์แจ้งเตือนในการตั้งค่าโทรศัพท์)';
          notify(msg);
          onActionToast?.(isEn ? 'Permission Needed' : 'ต้องอนุญาตสิทธิ์แจ้งเตือน', msg);
        }
      } else {
        onSetNotificationsEnabled?.(false);
        await cancelAllScheduledPhoneNotifications();
        setScheduledNotifCount(0);
        const msg = isEn
          ? 'Phone notifications paused and all scheduled alerts cancelled.'
          : 'ปิดการแจ้งเตือนบนโทรศัพท์และยกเลิกคิวแจ้งเตือนทั้งหมดแล้ว';
        notify(msg);
        onActionToast?.(isEn ? 'Notifications Off' : 'ปิดแจ้งเตือนแล้ว', msg);
      }
    } finally {
      setNotifBusy(false);
    }
  };

  const handleRequestBrowserNotifications = async () => {
    setNotifBusy(true);
    playGentleAlertChime();
    try {
      const perm = await requestPhoneNotificationPermission();
      setNotifPermission(perm);
      if (perm === 'granted') {
        onSetNotificationsEnabled?.(true);
        const sent = await sendTestPhoneNotification(state.language);
        const syncRes = await syncScheduledPhoneNotifications({
          enabled: true,
          pwaReminderSettings: state.pwaReminderSettings,
          goals: state.goals,
          bujoEntries: state.bujoEntries,
          calendarEvents: state.calendarEvents,
          language: state.language,
        });
        setScheduledNotifCount(syncRes.scheduledCount);
        notify(
          sent
            ? isNativePhoneNotificationsSupported()
              ? isEn
                ? `Test Android notification sent! (${syncRes.scheduledCount} daily alerts scheduled)`
                : `ส่งการแจ้งเตือนทดสอบไปยังแถบแจ้งเตือนมือถือแล้ว! (ตั้งคิวอัตโนมัติ ${syncRes.scheduledCount} รายการ)`
              : isEn
              ? 'Test notification sent! System + In-App alerts are active.'
              : 'ส่งการแจ้งเตือนทดสอบแล้ว! ระบบแจ้งเตือนพร้อมใช้งานค่ะ'
            : isEn
            ? 'In-App alerts (chime + vibration + banner) are active!'
            : 'เปิดการแจ้งเตือนในแอป (เสียงกระดิ่ง + สั่น + แถบเตือน) แล้วค่ะ'
        );
      } else {
        notify(
          isEn
            ? 'Notification permission was not granted. Please allow notifications in your device or browser settings.'
            : 'ยังไม่ได้รับสิทธิ์แจ้งเตือนจากระบบ กรุณาอนุญาตการแจ้งเตือนในการตั้งค่าโทรศัพท์หรือเบราว์เซอร์'
        );
      }
    } catch {
      notify(
        isEn
          ? 'In-App alerts (banner + chime + vibration) are active!'
          : 'ระบบแจ้งเตือนภายในแอป (แถบเตือน + เสียง + สั่น) พร้อมใช้งานแล้วค่ะ'
      );
    } finally {
      setNotifBusy(false);
    }
  };

  const handleExportRemindersToIcs = () => {
    const reminderEvents = state.bujoEntries
      .filter((e) => e.reminderEnabled && e.status !== 'done' && e.status !== 'canceled')
      .map((e) => ({
        id: `rem-${e.id}`,
        title: `🔔 ${e.content}`,
        date: e.reminderDate || e.date,
        startTime: e.reminderTime || e.time || '09:00',
        source: 'local' as const,
        description: isEn
          ? `Cattery Journal Reminder (${getFolderLabel(e.folder || 'หน้าหลัก', state.language)})`
          : `การแจ้งเตือน Cattery Journal (${getFolderLabel(e.folder || 'หน้าหลัก', state.language)})`,
      }));
    if (reminderEvents.length === 0) {
      notify(
        isEn
          ? 'No active note reminders yet. Turn on reminders on any note first.'
          : 'ยังไม่มีโน้ตที่เปิดแจ้งเตือนไว้ กรุณาเปิดแจ้งเตือนในโน้ตก่อนนะคะ'
      );
      return;
    }
    const ics = exportEventsToIcs(reminderEvents);
    triggerDownload(
      new Blob([ics], { type: 'text/calendar;charset=utf-8' }),
      `cattery-reminders-${getLogicalTodayKey(state.customDayStart)}.ics`
    );
    notify(
      isEn
        ? `Exported ${reminderEvents.length} reminders (.ics) — open the file to add alarms to your Phone Calendar!`
        : `ส่งออกการแจ้งเตือน ${reminderEvents.length} รายการ (.ics) แล้ว — แตะเปิดไฟล์เพื่อเพิ่มลงปฏิทินมือถือได้เลย!`
    );
  };

  const handleForceRefreshApp = async () => {
    setUpdatingApp(true);
    try {
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
    } catch {
      // ignore cache cleanup errors
    } finally {
      const nextUrl = `${window.location.origin}${window.location.pathname}?v=${Date.now()}`;
      window.location.replace(nextUrl);
    }
  };

  const saveNativeCalendarEmail = (role: EmailAccountRole, email: string) => {
    const clean = email.trim();
    if (!clean) return;
    setNativeCalendarEmails((prev) => {
      const next = { ...prev, [role]: clean };
      try {
        window.localStorage.setItem('google_calendar_connected_emails_v1', JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const requestNativeGoogleCalendarAuth = async (role: EmailAccountRole) => {
    suppressAutoLockTemporarily(45_000);
    try {
      const result = await FirebaseAuthentication.signInWithGoogle({
        useCredentialManager: false,
        scopes: [
          'https://www.googleapis.com/auth/calendar.readonly',
          'https://www.googleapis.com/auth/calendar.events',
        ],
      });

      const accessToken = result.credential?.accessToken || '';
      const email = (result.user?.email || '').trim();

      if (accessToken) {
        saveCachedCalendarToken(accessToken, Date.now() + 50 * 60 * 1000, true);
        if (email) {
          saveNativeCalendarEmail(role, email);
        }
        return { accessToken, email };
      }

      throw new Error(
        'Google Sign-In succeeded but credential.accessToken is empty'
      );
    } finally {
      suppressAutoLockTemporarily(3_000);
    }
  };

  const fetchPrimaryGoogleCalendarDirect = async (
    token: string,
    role: EmailAccountRole,
    timeMin: string,
    timeMax: string
  ): Promise<CalendarEventItem[]> => {
    const url = `https://www.googleapis.com/calendar/v3/calendars/primary/events?timeMin=${encodeURIComponent(
      timeMin
    )}&timeMax=${encodeURIComponent(
      timeMax
    )}&singleEvents=true&orderBy=startTime&maxResults=250`;

    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!res.ok) {
      if (res.status === 401) {
        clearCachedCalendarToken();
        const authErr = new Error(
          isEn
            ? 'Your Google Calendar access has expired. Please reconnect your Google account.'
            : 'สิทธิ์การเข้าถึง Google Calendar หมดอายุแล้ว กรุณาเชื่อมต่อบัญชี Google ใหม่อีกครั้งค่ะ'
        ) as Error & { status?: number };
        authErr.status = 401;
        throw authErr;
      }
      let apiMessage = '';
      try {
        const errBody = await res.json();
        apiMessage =
          errBody?.error?.message ||
          errBody?.error_description ||
          res.statusText ||
          '';
      } catch {
        apiMessage = res.statusText || '';
      }
      const err = new Error(
        apiMessage
          ? `HTTP ${res.status}: ${apiMessage}`
          : `Google Calendar API error (HTTP ${res.status})`
      ) as Error & {
        status?: number;
      };
      err.status = res.status;
      throw err;
    }

    const data = await res.json();
    const items = Array.isArray(data.items) ? data.items : [];
    const collected: CalendarEventItem[] = [];
    const seenIds = new Set<string>();

    for (const ev of items) {
      if (ev.status === 'cancelled') continue;
      const startRaw: string = ev.start?.dateTime || ev.start?.date || '';
      if (!startRaw) continue;
      const endRaw: string = ev.end?.dateTime || ev.end?.date || '';
      const isAllDay = !ev.start?.dateTime;
      const datePart = isAllDay ? startRaw.slice(0, 10) : formatLocalDateKey(new Date(startRaw));
      const startTime = isAllDay
        ? isEn
          ? 'All day'
          : 'ทั้งวัน'
        : new Date(startRaw).toLocaleTimeString(isEn ? 'en-US' : 'th-TH', {
            hour: '2-digit',
            minute: '2-digit',
            hour12: false,
          });
      const endTime =
        !isAllDay && endRaw
          ? new Date(endRaw).toLocaleTimeString(isEn ? 'en-US' : 'th-TH', {
              hour: '2-digit',
              minute: '2-digit',
              hour12: false,
            })
          : undefined;
      const eventId = `gcal-${ev.id}`;
      if (seenIds.has(eventId)) continue;
      seenIds.add(eventId);
      const candidateEvent: CalendarEventItem = {
        id: eventId,
        title: ev.summary || (isEn ? '(Untitled Event)' : '(ไม่มีชื่อกิจกรรม)'),
        date: datePart,
        startTime,
        endTime,
        source: 'google',
        accountLabel: role,
        location: ev.location,
        description: ev.description,
        googleEventId: String(ev.id || ''),
        googleCalendarId: 'primary',
        eventType: typeof ev.eventType === 'string' ? ev.eventType : undefined,
      };
      if (
        isGoogleCalendarEventHidden(
          candidateEvent,
          state.hiddenGoogleEventIds || readHiddenGoogleEventIds()
        )
      ) {
        continue;
      }
      collected.push(candidateEvent);
    }

    return collected;
  };

  // External Sync Handlers (Google Calendar via Native Android FirebaseAuth or Web GIS, Gmail, .ics, Health Apps, Bluetooth)
  const handleSyncGoogleCalendarOnly = async () => {
    if (!isPro) {
      onRequestPro?.('sync');
      return;
    }

    if (Capacitor.isNativePlatform()) {
      setSyncBusy(true);
      try {
        let token = readCachedCalendarToken()?.accessToken || '';
        let usedCachedToken = Boolean(token);
        if (!token) {
          const authRes = await requestNativeGoogleCalendarAuth('personal');
          token = authRes.accessToken;
          usedCachedToken = false;
        }

        const now = new Date();
        const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
        const timeMin = new Date(startOfToday.getTime() - 24 * 3600 * 1000).toISOString();
        const timeMax = new Date(startOfToday.getTime() + 35 * 24 * 3600 * 1000).toISOString();

        let gcalEvents: CalendarEventItem[];
        try {
          gcalEvents = await fetchPrimaryGoogleCalendarDirect(token, 'personal', timeMin, timeMax);
        } catch (fetchErr: any) {
          // If a previously stored token expired (401), refresh once via FirebaseAuthentication;
          // for 403 or post-refresh failures, throw the error directly.
          if (fetchErr?.status === 401 && usedCachedToken) {
            clearCachedCalendarToken();
            const refreshed = await requestNativeGoogleCalendarAuth('personal');
            token = refreshed.accessToken;
            gcalEvents = await fetchPrimaryGoogleCalendarDirect(token, 'personal', timeMin, timeMax);
          } else {
            throw fetchErr;
          }
        }

        onMergeCalendarEvents?.(gcalEvents, 'google');

        const weekEndDate = new Date(startOfToday.getTime() + 7 * 24 * 3600 * 1000);
        const weekEndKey = formatLocalDateKey(weekEndDate);
        const todayCount = gcalEvents.filter((ev) => ev.date === todayKey).length;
        const weekCount = gcalEvents.filter(
          (ev) => ev.date >= todayKey && ev.date <= weekEndKey
        ).length;

        const msg = isEn
          ? `Synced Google Calendar (today: ${todayCount}, this week: ${weekCount}, total: ${gcalEvents.length} events).`
          : `ซิงก์ Google Calendar สำเร็จ · วันนี้ ${todayCount} นัด · สัปดาห์นี้ ${weekCount} นัด (รวม ${gcalEvents.length} รายการ)`;
        notify(msg);
        onActionToast?.(
          isEn ? 'Google Calendar Synced' : 'ซิงก์ Google Calendar สำเร็จ',
          msg
        );
      } catch (err: any) {
        const friendlyErr = toFriendlySettingsError(
          err,
          'ไม่สามารถซิงก์ Google Calendar ได้ในขณะนี้ กรุณาลองใหม่อีกครั้งค่ะ',
          'Could not sync Google Calendar right now. Please try again.',
          isEn
        );
        notify(friendlyErr);
        onActionToast?.(
          isEn ? 'Google Calendar Sync Error' : 'ซิงก์ Google Calendar ไม่สำเร็จ',
          friendlyErr
        );
      } finally {
        setSyncBusy(false);
      }
      return;
    }

    if (!googleOAuthReady) {
      await handleConnectGoogleAccount('personal');
      return;
    }
    setSyncBusy(true);
    try {
      let accessToken = await requestGoogleCalendarTokenGIS({ language: state.language });
      const now = new Date();
      const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
      const timeMin = new Date(startOfToday.getTime() - 24 * 3600 * 1000).toISOString();
      const timeMax = new Date(startOfToday.getTime() + 35 * 24 * 3600 * 1000).toISOString();

      let gcalEvents;
      try {
        gcalEvents = await fetchGoogleCalendarEvents(accessToken, 'personal', timeMin, timeMax, state.language);
      } catch (firstErr: any) {
        if (firstErr?.status === 401) {
          accessToken = await requestGoogleCalendarTokenGIS({ forcePrompt: true, language: state.language });
          gcalEvents = await fetchGoogleCalendarEvents(accessToken, 'personal', timeMin, timeMax, state.language);
        } else {
          throw firstErr;
        }
      }
      onMergeCalendarEvents?.(gcalEvents, 'google');

      const weekEndDate = new Date(startOfToday.getTime() + 7 * 24 * 3600 * 1000);
      const weekEndKey = formatLocalDateKey(weekEndDate);
      const todayCount = gcalEvents.filter((ev) => ev.date === todayKey).length;
      const weekCount = gcalEvents.filter(
        (ev) => ev.date >= todayKey && ev.date <= weekEndKey
      ).length;

      const msg = isEn
        ? `Synced Google Calendar (today: ${todayCount}, this week: ${weekCount}, total: ${gcalEvents.length} events).`
        : `ซิงก์ Google Calendar สำเร็จ · วันนี้ ${todayCount} นัด · สัปดาห์นี้ ${weekCount} นัด (รวม ${gcalEvents.length} รายการ)`;
      notify(msg);
      onActionToast?.(
        isEn ? 'Google Calendar Synced' : 'ซิงก์ Google Calendar สำเร็จ',
        msg
      );
    } catch (err: any) {
      const friendlyErr = toFriendlySettingsError(
        err,
        'ไม่สามารถซิงก์ Google Calendar ได้ในขณะนี้ กรุณาลองใหม่อีกครั้งค่ะ',
        'Could not sync Google Calendar right now. Please try again.',
        isEn
      );
      notify(friendlyErr);
      onActionToast?.(
        isEn ? 'Google Calendar Sync Error' : 'ซิงก์ Google Calendar ไม่สำเร็จ',
        friendlyErr
      );
    } finally {
      setSyncBusy(false);
    }
  };

  const handleConnectGoogleAccount = async (role: EmailAccountRole) => {
    if (!isPro) {
      onRequestPro?.('sync');
      return;
    }

    if (Capacitor.isNativePlatform()) {
      setSyncBusy(true);
      try {
        const { accessToken, email } = await requestNativeGoogleCalendarAuth(role);
        const roleLabel =
          role === 'work' ? (isEn ? 'Work' : 'งาน') : isEn ? 'Personal' : 'ส่วนตัว';

        const now = new Date();
        const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
        const timeMin = new Date(startOfToday.getTime() - 24 * 3600 * 1000).toISOString();
        const timeMax = new Date(startOfToday.getTime() + 35 * 24 * 3600 * 1000).toISOString();

        const gcalEvents = await fetchPrimaryGoogleCalendarDirect(
          accessToken,
          role,
          timeMin,
          timeMax
        );
        onMergeCalendarEvents?.(gcalEvents, 'google');

        const weekEndKey = formatLocalDateKey(
          new Date(startOfToday.getTime() + 7 * 24 * 3600 * 1000)
        );
        const todayCount = gcalEvents.filter((ev) => ev.date === todayKey).length;
        const weekCount = gcalEvents.filter(
          (ev) => ev.date >= todayKey && ev.date <= weekEndKey
        ).length;

        const emailDisplay = email ? ` (${email})` : '';
        const msg = isEn
          ? `Connected ${roleLabel}${emailDisplay} — today: ${todayCount}, this week: ${weekCount} (${gcalEvents.length} events).`
          : `เชื่อมต่อบัญชี${roleLabel}${emailDisplay} สำเร็จ · วันนี้ ${todayCount} นัด · สัปดาห์นี้ ${weekCount} นัด (รวม ${gcalEvents.length} รายการ)`;
        notify(msg);
        onActionToast?.(
          isEn ? 'Google Calendar Connected' : 'เชื่อมต่อ Google Calendar สำเร็จ',
          msg
        );
      } catch (err: any) {
        const friendlyErr = toFriendlySettingsError(
          err,
          'ไม่สามารถเชื่อมต่อบัญชี Google ได้ในขณะนี้ กรุณาลองใหม่อีกครั้งค่ะ',
          'Could not connect your Google account right now. Please try again.',
          isEn
        );
        notify(friendlyErr);
        onActionToast?.(
          isEn ? 'Google Calendar Error' : 'เชื่อมต่อ Google ไม่สำเร็จ',
          friendlyErr
        );
      } finally {
        setSyncBusy(false);
      }
      return;
    }

    setSyncBusy(true);
    try {
      const { email, displayName, accessToken } = await connectGoogleWorkspaceAccount(role, undefined, state.language);
      const roleLabel =
        role === 'work' ? (isEn ? 'Work' : 'งาน') : isEn ? 'Personal' : 'ส่วนตัว';

      let gmailOk = false;
      let gmailErr = '';
      try {
        const accountSummary = await fetchGmailSummary(accessToken, email, displayName, role, state.language);
        onUpsertEmailAccount?.(accountSummary);
        gmailOk = true;
      } catch (e: any) {
        gmailErr = toFriendlySettingsError(
          e,
          'ไม่สามารถดึงข้อมูล Gmail ได้ชั่วคราว',
          'Could not load Gmail right now.',
          isEn
        );
      }

      const now = new Date();
      const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
      const timeMin = new Date(startOfToday.getTime() - 24 * 3600 * 1000).toISOString();
      const timeMax = new Date(startOfToday.getTime() + 35 * 24 * 3600 * 1000).toISOString();
      let calCount = 0;
      let todayCount = 0;
      let weekCount = 0;
      let calErr = '';
      try {
        const gcalEvents = await fetchGoogleCalendarEvents(accessToken, role, timeMin, timeMax, state.language);
        onMergeCalendarEvents?.(gcalEvents, 'google');
        calCount = gcalEvents.length;
        const weekEndKey = formatLocalDateKey(
          new Date(startOfToday.getTime() + 7 * 24 * 3600 * 1000)
        );
        todayCount = gcalEvents.filter((ev) => ev.date === todayKey).length;
        weekCount = gcalEvents.filter(
          (ev) => ev.date >= todayKey && ev.date <= weekEndKey
        ).length;
      } catch (e: any) {
        calErr = toFriendlySettingsError(
          e,
          'ไม่สามารถดึงปฏิทินได้ชั่วคราว',
          'Could not load Google Calendar right now.',
          isEn
        );
      }

      if (calErr) {
        notify(
          gmailOk
            ? isEn
              ? `Gmail (${email}) connected, but Google Calendar could not sync: ${calErr}`
              : `เชื่อม Gmail (${email}) สำเร็จ แต่ปฏิทินยังไม่มา: ${calErr}`
            : calErr
        );
      } else {
        const msg = isEn
          ? `Connected ${roleLabel} (${email}) — today: ${todayCount}, this week: ${weekCount} (${calCount} Calendar events).`
          : `เชื่อมต่อบัญชี${roleLabel} (${email}) สำเร็จ · วันนี้ ${todayCount} นัด · สัปดาห์นี้ ${weekCount} นัด (รวม ${calCount} รายการ)`;
        notify(msg);
        onActionToast?.(
          isEn ? 'Google Calendar Synced' : 'ซิงก์ Google Calendar สำเร็จ',
          msg
        );
      }
      if (!gmailOk && gmailErr && !calErr) {
        notify(
          isEn
            ? `Synced ${calCount} Calendar events, but Gmail could not load: ${gmailErr}`
            : `ดึงปฏิทินมา ${calCount} รายการแล้ว แต่ Gmail ยังไม่พร้อม: ${gmailErr}`
        );
      }
    } catch (err: any) {
      const friendlyErr = toFriendlySettingsError(
        err,
        'ไม่สามารถเชื่อมต่อบัญชี Google ได้ในขณะนี้ กรุณาลองใหม่อีกครั้งค่ะ',
        'Could not connect your Google account right now. Please try again.',
        isEn
      );
      notify(friendlyErr);
      onActionToast?.(
        isEn ? 'Google Connection Error' : 'เชื่อมต่อ Google ไม่สำเร็จ',
        friendlyErr
      );
    } finally {
      setSyncBusy(false);
    }
  };

  const handleRefreshAccount = async (account: ConnectedEmailAccount) => {
    if (!isPro) {
      onRequestPro?.('sync');
      return;
    }
    const token = getTokenForEmail(account.email);
    if (!token) {
      await handleConnectGoogleAccount(account.role);
      return;
    }
    setSyncBusy(true);
    try {
      const now = new Date();
      const timeMin = new Date(now.getFullYear(), now.getMonth() - 1, 1).toISOString();
      const timeMax = new Date(now.getFullYear(), now.getMonth() + 4, 0, 23, 59, 59).toISOString();

      const isNative = isCapacitorNativePlatform();
      let calCount = 0;
      let calErr = '';
      if (!isNative) {
        try {
          const updated = await fetchGmailSummary(
            token,
            account.email,
            account.displayName,
            account.role,
            state.language
          );
          onUpsertEmailAccount?.(updated);
        } catch {
          await handleConnectGoogleAccount(account.role);
          return;
        }
      }

      try {
        const gcalEvents = await fetchGoogleCalendarEvents(token, account.role, timeMin, timeMax, state.language);
        onMergeCalendarEvents?.(gcalEvents, 'google');
        calCount = gcalEvents.length;
      } catch (e: any) {
        if (isNative) {
          await handleConnectGoogleAccount(account.role);
          return;
        }
        calErr = toFriendlySettingsError(
          e,
          'ไม่สามารถดึงปฏิทินได้ชั่วคราว',
          'Could not sync Google Calendar right now.',
          isEn
        );
      }

      if (calErr) {
        notify(
          isEn
            ? `Refreshed Gmail (${account.email}), Calendar unavailable: ${calErr}`
            : `อัปเดต Gmail แล้ว แต่ดึงปฏิทินไม่ได้: ${calErr}`
        );
      } else {
        const msg = isEn
          ? `Refreshed ${account.email} — synced ${calCount} calendar events.`
          : `อัปเดตข้อมูลจาก ${account.email} แล้ว · พบกิจกรรมปฏิทิน ${calCount} รายการ`;
        notify(msg);
        onActionToast?.(isEn ? 'Calendar & Gmail Updated' : 'อัปเดตปฏิทินและอีเมลแล้ว', msg);
      }
    } catch {
      notify(
        isEn
          ? 'Session expired — please reconnect your Google account.'
          : 'เซสชันหมดอายุ กรุณาเชื่อมต่อบัญชีใหม่อีกครั้ง'
      );
    } finally {
      setSyncBusy(false);
    }
  };

  const handleExportAllCalendarIcs = () => {
    const ics = exportEventsToIcs(state.calendarEvents);
    triggerDownload(
      new Blob([ics], { type: 'text/calendar;charset=utf-8' }),
      `cattery-journal-${todayKey}.ics`
    );
    notify(isEn ? 'Exported calendar .ics file.' : 'ส่งออกไฟล์ปฏิทิน .ics สำเร็จ');
  };

  const handleImportCalendarIcs = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const events = parseIcsEvents(text, state.language);
      onMergeCalendarEvents?.(events, 'ics');
      notify(
        isEn
          ? `Imported ${events.length} events from .ics file.`
          : `นำเข้ากิจกรรมจากไฟล์ .ics จำนวน ${events.length} รายการแล้ว`
      );
    } catch {
      notify(isEn ? 'Could not read .ics file.' : 'ไม่สามารถอ่านไฟล์ .ics นี้ได้');
    } finally {
      e.target.value = '';
    }
  };

  const handleHealthFileSync = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!isPro) {
      e.target.value = '';
      onRequestPro?.('sync');
      return;
    }
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = await parseHealthExportFile(file, todayKey, state.language);
      const summaryParts: string[] = [];

      if (parsed.records.length > 0 && onImportHealthConnect) {
        const res = onImportHealthConnect(parsed.records, {
          source: parsed.detectedPlatform || 'Health Connect',
          fileName: file.name,
          targetDateKey: todayKey,
        });
        const latest = res.latestRecord || parsed.records[0];
        if (latest?.steps) {
          summaryParts.push(
            isEn
              ? `${latest.steps.toLocaleString('en-US')} steps`
              : `${latest.steps.toLocaleString('th-TH')} ก้าว`
          );
        }
        const latestSleepMins = resolveSleepMinutes(latest);
        if (latestSleepMins !== null && latestSleepMins > 0) {
          const sleepText = formatSleepDuration(latestSleepMins, isEn);
          summaryParts.push(isEn ? `Sleep ${sleepText}` : `นอน ${sleepText}`);
        }
        if (latest?.workoutMinutes) {
          summaryParts.push(
            isEn
              ? `Workout ${latest.workoutMinutes}m`
              : `ออกกำลังกาย ${latest.workoutMinutes} นาที`
          );
        }
        if (res.daysImported > 1) {
          summaryParts.push(
            isEn ? `${res.daysImported} days imported` : `นำเข้าย้อนหลัง ${res.daysImported} วัน`
          );
        }
        if (res.updatedGoalTitles.length > 0) {
          summaryParts.push(
            isEn
              ? `Auto-updated: ${res.updatedGoalTitles.join(', ')}`
              : `อัปเดตเป้า: ${res.updatedGoalTitles.join(', ')}`
          );
        }
        if (res.coinsEarned > 0) {
          summaryParts.push(isEn ? `+${res.coinsEarned} coins` : `+${res.coinsEarned} เหรียญ`);
        }

        if (isPro && cloudUser && onSyncCloudNow) {
          window.setTimeout(() => {
            void Promise.resolve(onSyncCloudNow()).catch(() => {});
          }, 300);
        }
      } else {
        const parsedSleepMins = resolveSleepMinutes(parsed);
        if (parsedSleepMins !== null && parsedSleepMins > 0) {
          onUpdateDailyLog?.(todayKey, {
            sleepMinutes: parsedSleepMins,
            sleepHours: parsedSleepMins / 60,
            sleepQuality: parsed.sleepQuality,
            sleepSource: parsed.sourceLabel,
          });
          const sleepText = formatSleepDuration(parsedSleepMins, isEn);
          summaryParts.push(isEn ? `Sleep ${sleepText}` : `นอน ${sleepText}`);
        }
        if (parsed.steps && parsed.steps > 0) {
          const stepGoal = state.goals.find(
            (g) => g.dimension === 'physical' && /ก้าว|step/i.test(`${g.title} ${g.unit}`)
          );
          if (stepGoal && onLogGoalProgress) {
            onLogGoalProgress(stepGoal.id, parsed.steps);
          }
          summaryParts.push(
            isEn
              ? `${parsed.steps.toLocaleString('en-US')} steps`
              : `${parsed.steps.toLocaleString('th-TH')} ก้าว`
          );
        }
        if (parsed.workoutMinutes && parsed.workoutMinutes > 0) {
          summaryParts.push(
            isEn
              ? `Workout ${parsed.workoutMinutes}m`
              : `ออกกำลังกาย ${parsed.workoutMinutes} นาที`
          );
        }
      }

      if (parsed.heartRateBpm || parsed.bloodPressure) {
        const vitals = [
          parsed.heartRateBpm
            ? isEn
              ? `Heart rate ${parsed.heartRateBpm} bpm`
              : `ชีพจร ${parsed.heartRateBpm} bpm`
            : '',
          parsed.bloodPressure
            ? isEn
              ? `Blood pressure ${parsed.bloodPressure}`
              : `ความดัน ${parsed.bloodPressure}`
            : '',
        ]
          .filter(Boolean)
          .join(' · ');
        onAddBuJoEntry?.({
          date: todayKey,
          type: 'note',
          content: isEn
            ? `Health Sync (${parsed.sourceLabel}): ${vitals}`
            : `ซิงก์สุขภาพ (${parsed.sourceLabel}): ${vitals}`,
          topic: 'สุขภาพ',
          folder: 'สุขภาพ',
          tags: ['สุขภาพ'],
          dimension: 'physical',
          reminderEnabled: false,
        });
        summaryParts.push(vitals);
      }

      if (summaryParts.length > 0) {
        const detail = summaryParts.join(' · ');
        notify(
          isEn
            ? `${parsed.detectedPlatform} synced: ${detail}`
            : `ซิงก์จาก ${parsed.detectedPlatform} สำเร็จ: ${detail}`
        );
        onActionToast?.(
          isEn ? `Synced from ${parsed.detectedPlatform}!` : `ซิงก์จาก ${parsed.detectedPlatform} สำเร็จ!`,
          detail
        );
      } else {
        notify(
          isEn
            ? 'File read, but no steps, sleep, or workout records were detected.'
            : 'อ่านไฟล์แล้ว แต่ไม่พบข้อมูลก้าวเดิน การนอน หรือการออกกำลังกายในไฟล์นี้ค่ะ'
        );
      }
    } catch {
      notify(
        isEn
          ? 'Could not parse this health file. Try .zip, .json, .csv, or .xml from Health Connect.'
          : 'ไม่สามารถอ่านไฟล์สุขภาพนี้ได้ กรุณาลองไฟล์ .zip / .json / .csv / .xml จาก Health Connect ค่ะ'
      );
    } finally {
      e.target.value = '';
    }
  };

  const handleBluetoothHealthSync = async () => {
    if (!isPro) {
      onRequestPro?.('sync');
      return;
    }
    setBleBusy(true);
    try {
      const res = await connectBluetoothHeartRate(state.language);
      onAddBuJoEntry?.({
        date: todayKey,
        type: 'note',
        content: isEn
          ? `Heart rate from ${res.deviceName}: ${res.heartRateBpm} bpm`
          : `ชีพจรจาก ${res.deviceName}: ${res.heartRateBpm} bpm`,
        topic: isEn ? 'Health' : 'สุขภาพ',
        folder: 'สุขภาพ',
        tags: ['สุขภาพ'],
        dimension: 'physical',
        reminderEnabled: false,
      });
      const msg = isEn
        ? `Synced ${res.heartRateBpm} bpm from ${res.deviceName}`
        : `อ่านค่าชีพจร ${res.heartRateBpm} bpm จาก ${res.deviceName} แล้ว`;
      notify(msg);
      onActionToast?.(isEn ? 'Bluetooth Heart Rate Synced' : 'ซิงก์ชีพจรจากนาฬิกาแล้ว', msg);
    } catch (err: any) {
      notify(err?.message || (isEn ? 'Could not connect Bluetooth device' : 'ไม่สามารถเชื่อมต่ออุปกรณ์ Bluetooth ได้'));
    } finally {
      setBleBusy(false);
    }
  };

  const performBiometricRegistration = async (verifiedPinHash?: string) => {
    const activePinHash = verifiedPinHash || safePrivacy.pinHash;
    if (!isValidPinHash(activePinHash)) {
      return;
    }
    setBiometricErrorMsg('');
    setBiometricBusy(true);
    try {
      const envStatus = await getBiometricEnvironmentStatus();
      setBiometricSupported(Boolean(envStatus?.supported));
      setBiometricInWebView(Boolean(envStatus?.inWebView));
      setBiometricIsNative(Boolean(envStatus?.isNative));

      if (!envStatus?.supported) {
        const unsupportedMsg = envStatus?.isNative
          ? isEn
            ? 'Fingerprint / Face unlock is not enrolled on this device yet. Please set up biometrics in Android Settings or use the 4-digit App PIN above.'
            : 'เครื่องนี้ยังไม่ได้ตั้งค่าสแกนลายนิ้วมือ / ใบหน้าไว้ในระบบ Android กรุณาตั้งค่าในเครื่องก่อน หรือใช้รหัส PIN 4 หลักด้านบนแทนค่ะ'
          : isEn
          ? 'This browser or device does not support fingerprint / Face ID unlock. Please use the 4-digit App PIN above instead.'
          : 'อุปกรณ์หรือเบราว์เซอร์นี้ไม่รองรับการสแกนลายนิ้วมือ / ใบหน้า แนะนำใช้รหัส PIN 4 หลักด้านบนแทนค่ะ';
        setBiometricErrorMsg(unsupportedMsg);
        notify(unsupportedMsg);
        onActionToast?.(
          isEn ? 'Biometrics Not Available' : 'ยังไม่พร้อมใช้งานสแกนนิ้ว/ใบหน้า',
          unsupportedMsg
        );
        return;
      }

      const credentialId = await registerDeviceBiometric(state?.userName || '', state.language);
      onUpdatePrivacy({
        pinEnabled: true,
        pinHash: activePinHash,
        biometricEnabled: true,
        biometricCredentialId: credentialId,
      });
      const okMsg = isEn
        ? 'Fingerprint / Face ID companion unlock enabled.'
        : 'เปิดใช้งานตัวเลือกสแกนลายนิ้วมือ / ใบหน้าแล้ว';
      notify(okMsg);
      onActionToast?.(
        isEn ? 'Biometric Unlock Enabled' : 'เปิดใช้สแกนนิ้ว / ใบหน้าแล้ว',
        okMsg
      );
    } catch (err: any) {
      const fallbackMsg = isEn
        ? 'Could not enable fingerprint / Face ID on this device. You can use the 4-digit App PIN instead.'
        : 'ไม่สามารถเปิดใช้ระบบสแกนลายนิ้วมือ / ใบหน้าบนเครื่องนี้ได้ ใช้รหัส PIN 4 หลักแทนได้ทันทีค่ะ';
      const errMsg =
        typeof err?.message === 'string' && err.message.trim()
          ? err.message.trim()
          : fallbackMsg;
      setBiometricErrorMsg(errMsg);
      notify(errMsg);
      onActionToast?.(
        isEn ? 'Biometric Setup Notice' : 'แจ้งเตือนการตั้งค่าสแกนนิ้ว',
        errMsg
      );
    } finally {
      setBiometricBusy(false);
    }
  };

  const handleEnableDeviceBiometric = async () => {
    if (!safePrivacy.pinEnabled || !isValidPinHash(safePrivacy.pinHash)) {
      setPendingBiometricAfterPin(true);
      setPinSetupPromptReason('biometric_required');
      setShowInlinePinEditor(true);
      setPinInput('');
      setPinError('');
      const reqMsg = isEn
        ? 'Please set a 4-digit backup PIN first before enabling Fingerprint / Face ID.'
        : 'กรุณาตั้งรหัส PIN 4 หลักก่อนเปิดใช้งานสแกนลายนิ้วมือ / ใบหน้า เพื่อใช้เป็นรหัสสำรองค่ะ';
      setBiometricErrorMsg(reqMsg);
      notify(reqMsg);
      onActionToast?.(
        isEn ? 'Set 4-Digit PIN First' : 'กรุณาตั้งรหัส PIN 4 หลักก่อน',
        reqMsg
      );
      window.setTimeout(() => {
        document.getElementById('settings-app-pin-card')?.scrollIntoView({
          behavior: 'smooth',
          block: 'center',
        });
      }, 80);
      return;
    }

    await performBiometricRegistration(safePrivacy.pinHash);
  };

  const handleSaveInlinePin = async () => {
    try {
      const cleanPin = sanitizeFourDigitPin(pinInput);
      if (cleanPin.length !== 4) {
        setPinError(
          isEn
            ? 'Please enter exactly 4 digits (0-9).'
            : 'กรุณากรอกรหัส PIN เป็นตัวเลข 4 หลักพอดีค่ะ'
        );
        return;
      }
      setPinError('');
      const shouldContinueBiometric = pendingBiometricAfterPin;
      const pinHash = await saveStoredAppPin(cleanPin);
      onUpdatePrivacy({ pinEnabled: true, appPin: undefined, pinHash });
      setShowInlinePinEditor(false);
      setPinInput('');
      setPendingBiometricAfterPin(false);
      setPinSetupPromptReason(null);
      setBiometricErrorMsg('');
      if (isPro && cloudUser) {
        void saveAppPinToFirestore(cloudUser, '').catch(() => {});
        if (onSyncCloudNow) {
          window.setTimeout(() => {
            void Promise.resolve(onSyncCloudNow()).catch(() => {});
          }, 200);
        }
      }
      const msg = isEn
        ? '4-digit App PIN saved as a SHA-256 hash on this device.'
        : 'บันทึกรหัส PIN 4 หลักแบบเข้ารหัส SHA-256 ในเครื่องนี้เรียบร้อยแล้ว';
      notify(msg);
      onActionToast?.(
        isEn ? 'App PIN Lock Enabled' : 'ตั้งรหัส PIN 4 หลักสำเร็จ',
        msg
      );
      if (shouldContinueBiometric) {
        await performBiometricRegistration(pinHash);
      }
    } catch (err: any) {
      const errMsg =
        typeof err?.message === 'string' && err.message.trim()
          ? err.message
          : isEn
          ? 'Could not save PIN right now. Please try again.'
          : 'ไม่สามารถบันทึกรหัส PIN ได้ชั่วคราว กรุณาลองใหม่อีกครั้ง';
      setPinError(errMsg);
      notify(errMsg);
    }
  };

  const handleDisablePin = () => {
    try {
      const hadBiometric = Boolean(safePrivacy.biometricEnabled);
      clearStoredAppPin();
      onUpdatePrivacy({
        pinEnabled: false,
        appPin: undefined,
        pinHash: undefined,
        biometricEnabled: false,
        biometricCredentialId: undefined,
      });
      setShowInlinePinEditor(false);
      setPendingBiometricAfterPin(false);
      setPinSetupPromptReason(null);
      setPinInput('');
      setPinError('');
      if (isPro && cloudUser) {
        void saveAppPinToFirestore(cloudUser, '').catch(() => {});
        if (onSyncCloudNow) {
          window.setTimeout(() => {
            void Promise.resolve(onSyncCloudNow()).catch(() => {});
          }, 200);
        }
      }
      notify(
        hadBiometric
          ? isEn
            ? 'App PIN & Biometric Lock disabled (biometric requires an active PIN).'
            : 'ปิดการล็อกด้วยรหัส PIN และสแกนลายนิ้วมือ/ใบหน้าแล้ว (การสแกนต้องใช้คู่กับรหัส PIN สำรอง)'
          : isEn
          ? '4-digit App PIN Lock disabled.'
          : 'ปิดการล็อกด้วยรหัส PIN 4 หลักแล้ว'
      );
    } catch {
      notify(
        isEn ? 'Could not update PIN settings right now.' : 'ไม่สามารถอัปเดตการตั้งค่า PIN ได้ชั่วคราว'
      );
    }
  };

  const buildSanitizedBackupPayload = () => buildSafeBackupPayload(state);

  const saveOrShareBackupFile = async (options: {
    content?: string;
    blob?: Blob;
    filename: string;
    mimeType?: string;
    pickerDescription?: string;
    pickerExtensions?: string[];
    title: string;
    dialogTitle: string;
    text: string;
  }): Promise<'shared' | 'saved_documents' | 'saved_picker' | 'downloaded' | 'cancelled'> => {
    const mimeType = options.mimeType || options.blob?.type || 'application/json;charset=utf-8';
    const baseMimeType = mimeType.split(';')[0].trim() || 'application/octet-stream';
    const isBinaryBlob = Boolean(options.blob);

    // 1. Native Android / iOS (Capacitor): write to Cache via @capacitor/filesystem then open @capacitor/share
    if (Capacitor.isNativePlatform()) {
      const cachePath = `backups/${options.filename}`;
      const writePayload = isBinaryBlob
        ? await blobToBase64Data(options.blob!)
        : options.content ?? '';

      const writeRes = await Filesystem.writeFile({
        path: cachePath,
        data: writePayload,
        directory: Directory.Cache,
        ...(isBinaryBlob ? {} : { encoding: Encoding.UTF8 }),
        recursive: true,
      });

      let fileUri = writeRes.uri;
      try {
        const uriRes = await Filesystem.getUri({
          path: cachePath,
          directory: Directory.Cache,
        });
        if (uriRes?.uri) fileUri = uriRes.uri;
      } catch {
        // Fall back to writeRes.uri
      }

      try {
        await Share.share({
          title: options.title,
          text: options.text,
          url: fileUri,
          dialogTitle: options.dialogTitle,
        });
        return 'shared';
      } catch (shareErr: any) {
        const errMsg = String(shareErr?.message || shareErr || '');
        if (/cancel|dismiss|abort/i.test(errMsg)) {
          return 'cancelled';
        }
        // Fallback: save directly to Documents/CatteryJournal if Share sheet is unavailable
        try {
          await Filesystem.requestPermissions();
        } catch {
          // Android 13+ scoped storage may not require legacy permission
        }
        await Filesystem.writeFile({
          path: `CatteryJournal/${options.filename}`,
          data: writePayload,
          directory: Directory.Documents,
          ...(isBinaryBlob ? {} : { encoding: Encoding.UTF8 }),
          recursive: true,
        });
        return 'saved_documents';
      }
    }

    // 2. Web: File System Access API (Desktop Chrome/Edge) -> Web Share (in-app WebView) -> Blob + <a download>
    const blob = options.blob || new Blob([options.content ?? ''], { type: mimeType });
    const extMatch = options.filename.match(/(\.[a-z0-9]+)$/i);
    const pickerExtensions =
      options.pickerExtensions && options.pickerExtensions.length > 0
        ? options.pickerExtensions
        : extMatch
        ? [extMatch[1].toLowerCase()]
        : undefined;

    try {
      const win = window as unknown as {
        showSaveFilePicker?: (opts: {
          suggestedName: string;
          types?: Array<{ description: string; accept: Record<string, string[]> }>;
        }) => Promise<{
          createWritable: () => Promise<{
            write: (data: Blob) => Promise<void>;
            close: () => Promise<void>;
          }>;
        }>;
      };
      if (win.showSaveFilePicker && pickerExtensions) {
        const handle = await win.showSaveFilePicker({
          suggestedName: options.filename,
          types: [
            {
              description: options.pickerDescription || options.title,
              accept: { [baseMimeType]: pickerExtensions },
            },
          ],
        });
        const writable = await handle.createWritable();
        await writable.write(blob);
        await writable.close();
        return 'saved_picker';
      }
    } catch (err: any) {
      if (err?.name === 'AbortError') return 'cancelled';
      // Cross-origin iframes or unsupported environments cleanly fall back below
    }

    // Detect non-Capacitor embedded WebViews (LINE, Facebook, Android in-app WebView)
    // where blob: <a download> is silently blocked by the container.
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
    const isEmbeddedWebView =
      /\bwv\b|;\s*wv\)|Line\/|FBAN|FBAV|Instagram|MicroMessenger/i.test(ua);

    if (isEmbeddedWebView) {
      try {
        if (typeof File !== 'undefined' && typeof navigator !== 'undefined' && navigator.share) {
          const shareFile = new File([blob], options.filename, { type: baseMimeType });
          const navAny = navigator as Navigator & {
            canShare?: (data: { files?: File[] }) => boolean;
          };
          if (!navAny.canShare || navAny.canShare({ files: [shareFile] })) {
            await navigator.share({
              files: [shareFile],
              title: options.title,
              text: options.text,
            });
            return 'shared';
          }
        }
      } catch (webShareErr: any) {
        if (webShareErr?.name === 'AbortError') return 'cancelled';
      }
      throw new Error(
        isEn
          ? 'This in-app browser does not support saving files directly. Please open Cattery Journal in Chrome or Safari and try again.'
          : 'เบราว์เซอร์ภายในแอปนี้ไม่รองรับการบันทึกไฟล์ลงเครื่องโดยตรง กรุณาเปิดผ่าน Chrome หรือ Safari แล้วลองใหม่อีกครั้งค่ะ'
      );
    }

    triggerDownload(blob, options.filename);
    return 'downloaded';
  };

  const formatExportOutcomeMessage = (
    outcome: 'shared' | 'saved_documents' | 'saved_picker' | 'downloaded',
    filename: string,
    labelTh: string,
    labelEn: string
  ): string => {
    if (outcome === 'shared') {
      return isEn
        ? `${labelEn} (${filename}) is ready to save or share.`
        : `บันทึก/แชร์${labelTh} (${filename}) เรียบร้อยแล้ว`;
    }
    if (outcome === 'saved_documents') {
      return isEn
        ? `Saved ${labelEn} to Documents/CatteryJournal/${filename}.`
        : `บันทึก${labelTh}ไว้ที่ Documents/CatteryJournal/${filename} เรียบร้อยแล้ว`;
    }
    if (outcome === 'saved_picker') {
      return isEn
        ? `Saved ${labelEn} (${filename}) to your device.`
        : `บันทึก${labelTh} (${filename}) ลงเครื่องเรียบร้อยแล้ว`;
    }
    return isEn
      ? `Downloaded ${labelEn} (${filename}) successfully.`
      : `ดาวน์โหลด${labelTh} (${filename}) เรียบร้อยแล้ว`;
  };

  const handleExportPlainJson = async () => {
    if (backupBusy || exportingFormat) return;
    setBackupBusy(true);
    setExportingFormat('json');
    try {
      const filename = `cattery-journal-export-${getLogicalTodayKey(state.customDayStart)}.json`;
      const jsonString = JSON.stringify(buildSanitizedBackupPayload(), null, 2);
      const outcome = await saveOrShareBackupFile({
        content: jsonString,
        filename,
        mimeType: 'application/json;charset=utf-8',
        pickerDescription: 'Cattery Journal Backup (.json)',
        pickerExtensions: ['.json'],
        title: isEn ? 'Cattery Journal Backup (.json)' : 'ไฟล์สำรองข้อมูล Cattery Journal (.json)',
        dialogTitle: isEn ? 'Save or Share Backup (.json)' : 'บันทึกหรือแชร์ไฟล์สำรอง (.json)',
        text: isEn
          ? `Backup file ${filename}`
          : `ไฟล์สำรองข้อมูล ${filename}`,
      });
      if (outcome === 'cancelled') return;
      const msg = formatExportOutcomeMessage(outcome, filename, 'ไฟล์สำรอง', 'backup file');
      notify(msg);
      onActionToast?.(
        isEn ? 'Backup File Saved' : 'บันทึก/แชร์ไฟล์สำรองเรียบร้อยแล้ว',
        msg
      );
    } catch (err: any) {
      console.error('[CatteryBackup] Export plain JSON failed:', err);
      const errMsg = toFriendlySettingsError(
        err,
        'ไม่สามารถสร้างหรือบันทึกไฟล์สำรอง (.json) ได้ กรุณาลองใหม่อีกครั้งค่ะ',
        'Could not create or save the backup file (.json). Please try again.',
        isEn
      );
      notify(errMsg);
      onActionToast?.(
        isEn ? 'Backup Export Failed' : 'บันทึกไฟล์สำรองไม่สำเร็จ',
        errMsg
      );
    } finally {
      setBackupBusy(false);
      setExportingFormat(null);
    }
  };

  const handleExportCsv = async () => {
    if (backupBusy || exportingFormat) return;
    setExportingFormat('csv');
    try {
      const dateKey = getLogicalTodayKey(state.customDayStart);
      const lines: string[] = [];
      lines.push(['Section', 'Date', 'Type/Dimension', 'Title/Topic', 'Detail/Amount', 'Status/Notes'].join(','));

      state.goals.forEach((g) => {
        lines.push(
          [
            'Goal',
            g.targetDate,
            g.dimension,
            g.title,
            `${g.currentProgress}/${g.totalTarget} ${g.unit}`,
            g.actionPlanTitle,
          ]
            .map(escapeCsvCell)
            .join(',')
        );
      });

      state.bujoEntries.forEach((e) => {
        lines.push(
          [
            'Note/Journal',
            e.date,
            `${e.type} (${getFolderLabel(e.folder || 'หน้าหลัก', state.language)})`,
            e.topic,
            e.content,
            `${e.status}${
              e.reminderEnabled
                ? ` · ${isEn ? 'Reminder' : 'เตือน'} ${e.reminderDate || e.date} ${e.reminderTime || '09:00'}`
                : ''
            }`,
          ]
            .map(escapeCsvCell)
            .join(',')
        );
      });

      state.transactions.forEach((tx) => {
        lines.push(
          [
            'Finance',
            tx.date,
            tx.type,
            getFinanceCategoryLabel(tx.category, state.language),
            tx.amount,
            tx.note,
          ]
            .map(escapeCsvCell)
            .join(',')
        );
      });

      Object.values(state.dailyLogs).forEach((log) => {
        const logSleepMins = resolveSleepMinutes(log);
        if (log.moodScore || logSleepMins !== null) {
          lines.push(
            [
              'Mood/Sleep',
              log.date,
              log.moodScore
                ? formatMoodDisplay(log.moodScore, state.language)
                : '-',
              log.moodTags.join(' / '),
              logSleepMins !== null
                ? `${isEn ? 'Sleep' : 'นอน'} ${formatSleepDuration(logSleepMins, isEn)}`
                : 'Sleep -',
              log.moodReason || log.bedtimeStory || '',
            ]
              .map(escapeCsvCell)
              .join(',')
          );
        }
      });

      // UTF-8 BOM (\uFEFF) ensures Microsoft Excel opens Thai characters cleanly
      const csvContent = `\uFEFF${lines.join('\r\n')}`;
      const filename = `cattery-journal-report-${dateKey}.csv`;
      const outcome = await saveOrShareBackupFile({
        content: csvContent,
        filename,
        mimeType: 'text/csv;charset=utf-8',
        pickerDescription: 'CSV Spreadsheet (.csv)',
        pickerExtensions: ['.csv'],
        title: isEn ? 'Cattery Journal CSV Report (.csv)' : 'รายงานตาราง Cattery Journal (.csv)',
        dialogTitle: isEn ? 'Save or Share CSV (.csv)' : 'บันทึกหรือแชร์ไฟล์ CSV (.csv)',
        text: isEn ? `CSV spreadsheet ${filename}` : `ไฟล์ตาราง Excel ${filename}`,
      });

      if (outcome === 'cancelled') return;

      const msg = formatExportOutcomeMessage(
        outcome,
        filename,
        'ไฟล์ตาราง CSV (เปิดใน Excel ได้ทันที)',
        'CSV spreadsheet'
      );
      notify(msg);
      onActionToast?.(
        isEn ? 'CSV File Saved' : 'ส่งออกไฟล์ CSV สำเร็จ',
        msg
      );
    } catch (err: any) {
      console.error('[CatteryExport] Export CSV failed:', err);
      const errMsg = toFriendlySettingsError(
        err,
        'ไม่สามารถบันทึกไฟล์ CSV ได้ในสภาพแวดล้อมนี้ กรุณาลองใหม่อีกครั้งหรือเปิดผ่าน Chrome / Safari ค่ะ',
        'Could not save the CSV file in this environment. Please try again or open in Chrome / Safari.',
        isEn
      );
      notify(errMsg);
      onActionToast?.(
        isEn ? 'CSV Export Failed' : 'ส่งออกไฟล์ CSV ไม่สำเร็จ',
        errMsg
      );
    } finally {
      setExportingFormat(null);
    }
  };

  const handleExportMarkdown = async () => {
    if (backupBusy || exportingFormat) return;
    setExportingFormat('md');
    try {
      const dateKey = getLogicalTodayKey(state.customDayStart);
      const md: string[] = [];
      md.push(`# Cattery Journal - Daily Trackers Export (${dateKey})\n`);

      md.push(`## Goals (${state.goals.length})`);
      state.goals.forEach((g) => {
        const pct = getGoalProgressPercent(g);
        md.push(`- **${g.title}** [${g.dimension}] — ${g.currentProgress}/${g.totalTarget} ${g.unit} (${pct}%)`);
      });

      md.push(`\n## Companion Cats (${state.cats.length})`);
      state.cats.forEach((c) => {
        md.push(`- **${c.name}** (${c.coat}) — Unlocked: ${c.unlocked ? 'Yes' : 'Mystery'}, XP: ${c.xp}`);
      });

      md.push(`\n## Notes & Bullet Journal (${state.bujoEntries.length})`);
      const byFolder = new Map<string, typeof state.bujoEntries>();
      state.bujoEntries.forEach((e) => {
        const folder = e.folder || 'หน้าหลัก';
        const arr = byFolder.get(folder) || [];
        arr.push(e);
        byFolder.set(folder, arr);
      });
      byFolder.forEach((items, folder) => {
        md.push(`\n### Folder: ${folder}`);
        items.forEach((e) => {
          const mark = e.status === 'done' ? 'x' : ' ';
          const reminder = e.reminderEnabled
            ? ` _(Reminder: ${e.reminderDate || e.date} ${e.reminderTime || '09:00'})_`
            : '';
          md.push(`- [${mark}] **${e.date}** [${e.topic}] ${e.content}${reminder}`);
        });
      });

      const filename = `cattery-journal-notes-${dateKey}.md`;
      const outcome = await saveOrShareBackupFile({
        content: md.join('\n'),
        filename,
        mimeType: 'text/markdown;charset=utf-8',
        pickerDescription: 'Markdown Notes (.md)',
        pickerExtensions: ['.md'],
        title: isEn ? 'Cattery Journal Notes (.md)' : 'สมุดบันทึก Markdown Cattery Journal (.md)',
        dialogTitle: isEn ? 'Save or Share Markdown (.md)' : 'บันทึกหรือแชร์ไฟล์ Markdown (.md)',
        text: isEn ? `Markdown notes ${filename}` : `ไฟล์สมุดบันทึก Markdown ${filename}`,
      });

      if (outcome === 'cancelled') return;

      const msg = formatExportOutcomeMessage(
        outcome,
        filename,
        'ไฟล์สมุดบันทึก Markdown (.md)',
        'Markdown notes (.md)'
      );
      notify(msg);
      onActionToast?.(
        isEn ? 'Markdown File Saved' : 'ส่งออกไฟล์ Markdown สำเร็จ',
        msg
      );
    } catch (err: any) {
      console.error('[CatteryExport] Export Markdown failed:', err);
      const errMsg = toFriendlySettingsError(
        err,
        'ไม่สามารถบันทึกไฟล์ Markdown (.md) ได้ในสภาพแวดล้อมนี้ กรุณาลองใหม่อีกครั้งหรือเปิดผ่าน Chrome / Safari ค่ะ',
        'Could not save the Markdown (.md) file in this environment. Please try again or open in Chrome / Safari.',
        isEn
      );
      notify(errMsg);
      onActionToast?.(
        isEn ? 'Markdown Export Failed' : 'ส่งออกไฟล์ Markdown ไม่สำเร็จ',
        errMsg
      );
    } finally {
      setExportingFormat(null);
    }
  };

  const handleExportPdf = async () => {
    if (backupBusy || exportingFormat) return;
    setExportingFormat('pdf');
    const dateKey = getLogicalTodayKey(state.customDayStart);
    const reportOptions = {
      dateKey,
      isEn,
      hideFinancialAmounts: Boolean(safePrivacy.hideFinancialAmounts),
    };

    try {
      // 1. Primary path: generate a real, Thai-legible A4 PDF via Canvas + jsPDF
      // and export through the unified Native Share/Filesystem + Web download pipeline.
      let pdfBlob: Blob | null = null;
      try {
        pdfBlob = await buildJournalPdfReportBlob(state, reportOptions);
      } catch (pdfBuildErr) {
        console.warn('[CatteryExport] Canvas/jsPDF build failed, falling back to printable HTML:', pdfBuildErr);
        pdfBlob = null;
      }

      if (pdfBlob) {
        const filename = `cattery-journal-report-${dateKey}.pdf`;
        const outcome = await saveOrShareBackupFile({
          blob: pdfBlob,
          filename,
          mimeType: 'application/pdf',
          pickerDescription: 'PDF Report (.pdf)',
          pickerExtensions: ['.pdf'],
          title: isEn ? 'Cattery Journal PDF Report (.pdf)' : 'รายงานสรุป Cattery Journal (.pdf)',
          dialogTitle: isEn ? 'Save or Share PDF Report' : 'บันทึกหรือแชร์ไฟล์รายงาน PDF',
          text: isEn ? `PDF report ${filename}` : `ไฟล์รายงานสรุป PDF ${filename}`,
        });

        if (outcome === 'cancelled') return;

        const msg = formatExportOutcomeMessage(
          outcome,
          filename,
          'ไฟล์รายงาน PDF',
          'PDF report'
        );
        notify(msg);
        onActionToast?.(
          isEn ? 'PDF Report Saved' : 'ส่งออกไฟล์ PDF สำเร็จ',
          msg
        );
        return;
      }

      // 2. Fallback: export standalone printable HTML report that opens in any browser for Print -> Save as PDF
      const htmlContent = buildPrintableHtmlReport(state, reportOptions);
      const htmlFilename = `cattery-journal-report-${dateKey}.html`;
      const htmlOutcome = await saveOrShareBackupFile({
        content: htmlContent,
        filename: htmlFilename,
        mimeType: 'text/html;charset=utf-8',
        pickerDescription: 'Printable HTML Report (.html)',
        pickerExtensions: ['.html'],
        title: isEn ? 'Cattery Journal Printable Report (.html)' : 'รายงานสำหรับพิมพ์/บันทึก PDF (.html)',
        dialogTitle: isEn ? 'Save Printable Report (.html)' : 'บันทึกรายงานสำหรับเปิดพิมพ์ในเบราว์เซอร์ (.html)',
        text: isEn
          ? `Open ${htmlFilename} in your browser to print or save as PDF.`
          : `เปิดไฟล์ ${htmlFilename} ในเบราว์เซอร์เพื่อสั่งพิมพ์หรือบันทึกเป็น PDF ได้ทันที`,
      });

      if (htmlOutcome === 'cancelled') return;

      const htmlMsg = isEn
        ? `Saved printable report (${htmlFilename}). Open it in Chrome or Safari and choose Print / Save as PDF.`
        : `บันทึกรายงานสำหรับพิมพ์ (${htmlFilename}) แล้ว — เปิดไฟล์นี้ในเบราว์เซอร์ Chrome / Safari เพื่อสั่งพิมพ์หรือบันทึกเป็น PDF ได้เลยค่ะ`;
      notify(htmlMsg);
      onActionToast?.(
        isEn ? 'Printable Report Saved' : 'บันทึกรายงานสำหรับพิมพ์สำเร็จ',
        htmlMsg
      );
    } catch (err: any) {
      console.error('[CatteryExport] Export PDF failed:', err);
      const errMsg = toFriendlySettingsError(
        err,
        'ไม่สามารถบันทึกหรือพิมพ์ไฟล์ PDF ในสภาพแวดล้อมนี้ได้ กรุณาเปิดแอปในเบราว์เซอร์ Chrome หรือ Safari แล้วลองใหม่อีกครั้งค่ะ',
        'Could not save or print the PDF report in this environment. Please open the app in Chrome or Safari and try again.',
        isEn
      );
      notify(errMsg);
      onActionToast?.(
        isEn ? 'PDF Export Failed' : 'ส่งออกไฟล์ PDF ไม่สำเร็จ',
        errMsg
      );
    } finally {
      setExportingFormat(null);
    }
  };

  const handleExportEncrypted = async () => {
    const cleanPass = backupPass.trim();
    if (cleanPass.length < 4) {
      const warnMsg = isEn
        ? 'Please enter an encryption password of at least 4 characters (or leave blank for unencrypted backup).'
        : 'กรุณาตั้งรหัสผ่านสำหรับเข้ารหัสไฟล์อย่างน้อย 4 ตัวอักษร (หรือเว้นว่างหากไม่ต้องการเข้ารหัส)';
      notify(warnMsg);
      onActionToast?.(
        isEn ? 'Passphrase Too Short' : 'รหัสผ่านสั้นเกินไป',
        warnMsg
      );
      return;
    }
    try {
      const encrypted = await encryptBackupPayload(
        JSON.stringify(buildSanitizedBackupPayload()),
        cleanPass,
        state.language
      );
      const filename = `cattery-journal-encrypted-backup-${getLogicalTodayKey(state.customDayStart)}.json`;
      const outcome = await saveOrShareBackupFile({
        content: encrypted,
        filename,
        title: isEn ? 'Encrypted Cattery Journal Backup (.json)' : 'ไฟล์สำรองข้อมูลแบบเข้ารหัส (.json)',
        dialogTitle: isEn ? 'Save or Share Encrypted Backup (.json)' : 'บันทึกหรือแชร์ไฟล์สำรองแบบเข้ารหัส (.json)',
        text: isEn
          ? `Encrypted backup ${filename}`
          : `ไฟล์สำรองข้อมูลแบบเข้ารหัส ${filename}`,
      });
      if (outcome === 'cancelled') return;
      const okMsg = isEn
        ? `Saved AES-GCM encrypted backup (${filename}).`
        : `บันทึก/แชร์ไฟล์สำรองแบบเข้ารหัส AES-GCM (${filename}) เรียบร้อยแล้ว`;
      notify(okMsg);
      onActionToast?.(
        isEn ? 'Encrypted Backup Saved' : 'บันทึก/แชร์ไฟล์สำรองเรียบร้อยแล้ว',
        okMsg
      );
    } catch (err: any) {
      console.error('[CatteryBackup] Encrypted export failed:', err);
      const errMsg = toFriendlySettingsError(
        err,
        'ไม่สามารถเข้ารหัสหรือบันทึกไฟล์สำรองได้ กรุณาลองเว้นรหัสผ่านว่างหรือลองใหม่อีกครั้งค่ะ',
        'Could not encrypt or save the backup file. Try leaving the passphrase blank or try again.',
        isEn
      );
      notify(errMsg);
      onActionToast?.(
        isEn ? 'Encrypted Backup Failed' : 'บันทึกไฟล์สำรองไม่สำเร็จ',
        errMsg
      );
    }
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const content = await file.text();
      let rawJson: unknown;
      try {
        rawJson = JSON.parse(content);
      } catch {
        const parseErrMsg = isEn
          ? 'Could not read this JSON file (file may be corrupted or not valid JSON). Import cancelled; your existing data was not changed.'
          : 'ไม่สามารถเปิดอ่านไฟล์ .json นี้ได้ (ไฟล์อาจเสียหายหรือไม่ใช่ไฟล์ JSON ที่ถูกต้อง) — ยกเลิกการนำเข้าแล้ว ข้อมูลเดิมในแอปยังอยู่ครบค่ะ';
        notify(parseErrMsg);
        onActionToast?.(
          isEn ? 'Backup File Unreadable' : 'อ่านไฟล์สำรองไม่สำเร็จ',
          parseErrMsg
        );
        return;
      }

      const rawObj =
        rawJson && typeof rawJson === 'object' && !Array.isArray(rawJson)
          ? (rawJson as Record<string, unknown>)
          : null;
      const isEncryptedEnvelope = Boolean(
        rawObj &&
          rawObj.v === 1 &&
          rawObj.alg === 'AES-GCM' &&
          typeof rawObj.salt === 'string' &&
          typeof rawObj.iv === 'string' &&
          typeof rawObj.data === 'string'
      );

      let candidatePayload: unknown = rawJson;
      if (isEncryptedEnvelope) {
        const cleanPass = backupPass.trim();
        if (cleanPass.length < 4) {
          const passMsg = isEn
            ? 'This backup is AES-GCM encrypted. Please enter your password above first. Your existing data was not changed.'
            : 'ไฟล์นี้ถูกเข้ารหัส AES-GCM กรุณากรอกรหัสผ่านด้านบนก่อนกู้คืน (ข้อมูลเดิมในแอปยังไม่ได้ถูกแก้ไข)';
          notify(passMsg);
          onActionToast?.(
            isEn ? 'Passphrase Required' : 'ต้องกรอกรหัสผ่านไฟล์สำรอง',
            passMsg
          );
          return;
        }
        try {
          const plain = await decryptBackupPayload(content, cleanPass, state.language);
          candidatePayload = JSON.parse(plain);
        } catch {
          const decryptErrMsg = isEn
            ? 'Incorrect password or corrupted encrypted backup file. Import cancelled; your existing data was not changed.'
            : 'รหัสผ่านไม่ถูกต้องหรือไฟล์สำรองเสียหาย — ยกเลิกการนำเข้าแล้ว ข้อมูลเดิมในแอปยังอยู่ครบค่ะ';
          notify(decryptErrMsg);
          onActionToast?.(
            isEn ? 'Could Not Decrypt Backup' : 'ถอดรหัสไฟล์สำรองไม่สำเร็จ',
            decryptErrMsg
          );
          return;
        }
      }

      const validation = validateAndSummarizeBackupPayload(candidatePayload, {
        fileName: file.name,
      });
      if (!validation.valid) {
        const invalidMsg = isEn ? validation.errorEn : validation.errorTh;
        notify(invalidMsg);
        onActionToast?.(
          isEn ? 'Invalid Backup File' : 'โครงสร้างไฟล์สำรองไม่ถูกต้อง',
          invalidMsg
        );
        return;
      }

      setDriveConfirmDialog({
        mode: 'restore',
        payload: validation.payload,
        backupExtras: validation.backupExtras,
        summary: validation.summary,
        modifiedTime: validation.summary.exportedAt,
      });
    } catch {
      const genericErrMsg = isEn
        ? 'Could not read the selected backup file. Import cancelled; your existing data was not changed.'
        : 'ไม่สามารถอ่านไฟล์สำรองที่เลือกได้ — ยกเลิกการนำเข้าแล้ว ข้อมูลเดิมในแอปยังอยู่ครบค่ะ';
      notify(genericErrMsg);
      onActionToast?.(
        isEn ? 'Backup Import Cancelled' : 'ยกเลิกการนำเข้าไฟล์สำรอง',
        genericErrMsg
      );
    } finally {
      e.target.value = '';
    }
  };

  // Ensure Google Drive OAuth token with explicit drive.file scope (never reuse a Calendar-only token)
  const ensureDriveToken = async (forceRefresh = false): Promise<string> => {
    if (!forceRefresh) {
      const existingDriveToken = getActiveDriveToken();
      if (existingDriveToken) {
        const email = getCurrentGoogleUserEmail();
        if (email) setDriveConnectedEmail(email);
        return existingDriveToken;
      }
    } else {
      clearActiveDriveToken();
    }
    const connected = await connectGoogleWorkspaceAccount(
      'personal',
      [GOOGLE_DRIVE_FILE_SCOPE],
      state.language
    );
    setDriveConnectedEmail(connected.email);
    return connected.accessToken;
  };

  const handleSignInGoogleDrive = async () => {
    if (!isPro) {
      onRequestPro?.('sync');
      return;
    }
    if (!googleOAuthReady && !isCapacitorNativePlatform()) {
      notify(missingGoogleClientMsg);
      onActionToast?.(
        isEn ? 'Google Drive (Optional Add-On)' : 'Google Drive (ฟีเจอร์เสริม)',
        missingGoogleClientMsg
      );
      return;
    }
    setDriveBusy(true);
    try {
      const connected = await connectGoogleWorkspaceAccount(
        'personal',
        [GOOGLE_DRIVE_FILE_SCOPE],
        state.language
      );
      setDriveConnectedEmail(connected.email);
      const existingFile = await findDriveBackupFile(
        connected.accessToken,
        state.driveBackupFileId,
        state.language
      );
      setDriveRemoteInfo(existingFile);
      const okMsg = isEn
        ? `Signed in with Google (${connected.email}). Ready to sync with Google Drive.`
        : `เข้าสู่ระบบ Google (${connected.email}) เรียบร้อย พร้อมซิงก์กับ Google Drive แล้วค่ะ`;
      notify(okMsg);
      onActionToast?.(
        isEn ? 'Google Drive Connected' : 'เชื่อมต่อ Google Drive แล้ว',
        existingFile
          ? isEn
            ? `Found backup file: ${existingFile.name}`
            : `พบไฟล์สำรองบน Drive: ${existingFile.name}`
          : connected.email
      );
    } catch (err: any) {
      console.error('[CatteryDrive] Sign-in failed:', err);
      const msg =
        err?.message ||
        (isEn ? 'Google sign-in was cancelled.' : 'ยกเลิกการเชื่อมต่อ Google Drive');
      notify(msg);
      onActionToast?.(
        isEn ? 'Google Drive Sign-In' : 'การเชื่อมต่อ Google Drive',
        msg
      );
    } finally {
      setDriveBusy(false);
    }
  };

  const handlePrepareDriveUpload = async () => {
    if (!isPro) {
      onRequestPro?.('sync');
      return;
    }
    if (!googleOAuthReady && !getActiveDriveToken() && !isCapacitorNativePlatform()) {
      notify(missingGoogleClientMsg);
      onActionToast?.(
        isEn ? 'Google Drive (Optional Add-On)' : 'Google Drive (ฟีเจอร์เสริม)',
        missingGoogleClientMsg
      );
      return;
    }
    setDriveBusy(true);
    try {
      let token = await ensureDriveToken(false);
      let existingFile = null;
      try {
        existingFile = await findDriveBackupFile(token, state.driveBackupFileId, state.language);
      } catch (lookupErr) {
        if (isDriveAuthError(lookupErr)) {
          token = await ensureDriveToken(true);
          existingFile = await findDriveBackupFile(token, state.driveBackupFileId, state.language);
        } else {
          throw lookupErr;
        }
      }
      setDriveRemoteInfo(existingFile);
      setDriveConfirmDialog({
        mode: 'upload',
        existingModifiedTime: existingFile?.modifiedTime,
      });
    } catch (err: any) {
      console.error('[CatteryDrive] Prepare upload failed:', err);
      const msg =
        err?.message ||
        (isEn ? 'Could not connect to Google Drive.' : 'ไม่สามารถเชื่อมต่อ Google Drive ได้');
      notify(msg);
      onActionToast?.(
        isEn ? 'Google Drive Error' : 'ไม่สามารถเชื่อมต่อ Google Drive ได้',
        msg
      );
    } finally {
      setDriveBusy(false);
    }
  };

  const handleConfirmDriveUpload = async () => {
    setDriveConfirmDialog(null);
    setDriveBusy(true);
    try {
      let token = await ensureDriveToken(false);
      const existingFileId = driveRemoteInfo?.id || state.driveBackupFileId;
      const bodyStr = JSON.stringify(buildSanitizedBackupPayload(), null, 2);
      let result;
      try {
        result = await uploadBackupToGoogleDrive(token, bodyStr, existingFileId, state.language);
      } catch (uploadErr) {
        if (isDriveAuthError(uploadErr)) {
          token = await ensureDriveToken(true);
          result = await uploadBackupToGoogleDrive(token, bodyStr, existingFileId, state.language);
        } else {
          throw uploadErr;
        }
      }
      const syncedAt = new Date().toLocaleString(isEn ? 'en-US' : 'th-TH', {
        dateStyle: 'medium',
        timeStyle: 'short',
      });
      setDriveRemoteInfo({
        id: result.id,
        name: result.name || DRIVE_BACKUP_FILENAME,
        modifiedTime: result.modifiedTime,
      });
      onSetDriveSyncMeta?.({
        lastDriveSyncAt: syncedAt,
        driveBackupFileId: result.id,
      });
      const msg = isEn
        ? `Backed up to Google Drive (${DRIVE_BACKUP_FILENAME}).`
        : `สำรองข้อมูลขึ้น Google Drive (${DRIVE_BACKUP_FILENAME}) เรียบร้อยแล้ว`;
      notify(msg);
      onActionToast?.(isEn ? 'Google Drive Backup Saved' : 'สำรองข้อมูลขึ้น Google Drive แล้ว', syncedAt);
    } catch (err: any) {
      console.error('[CatteryDrive] Upload failed:', err);
      const msg =
        err?.message ||
        (isEn ? 'Failed to upload backup to Google Drive.' : 'อัปโหลดสำรองข้อมูลขึ้น Google Drive ไม่สำเร็จ');
      notify(msg);
      onActionToast?.(
        isEn ? 'Google Drive Upload Failed' : 'อัปโหลดขึ้น Google Drive ไม่สำเร็จ',
        msg
      );
    } finally {
      setDriveBusy(false);
    }
  };

  const handlePrepareDriveRestore = async () => {
    if (!isPro) {
      onRequestPro?.('sync');
      return;
    }
    if (!googleOAuthReady && !getActiveDriveToken() && !isCapacitorNativePlatform()) {
      notify(missingGoogleClientMsg);
      onActionToast?.(
        isEn ? 'Google Drive (Optional Add-On)' : 'Google Drive (ฟีเจอร์เสริม)',
        missingGoogleClientMsg
      );
      return;
    }
    setDriveBusy(true);
    try {
      let token = await ensureDriveToken(false);
      let file = null;
      try {
        file = await findDriveBackupFile(token, state.driveBackupFileId, state.language);
      } catch (lookupErr) {
        if (isDriveAuthError(lookupErr)) {
          token = await ensureDriveToken(true);
          file = await findDriveBackupFile(token, state.driveBackupFileId, state.language);
        } else {
          throw lookupErr;
        }
      }
      if (!file) {
        throw new Error(
          isEn
            ? `No backup file (${DRIVE_BACKUP_FILENAME}) found on Google Drive yet. Please tap "Back Up to Drive" first or check your Google account.`
            : `ยังไม่พบไฟล์สำรอง (${DRIVE_BACKUP_FILENAME}) ใน Google Drive ของบัญชีนี้ — กรุณากด "สำรองขึ้น Drive" ก่อน หรือตรวจสอบบัญชี Google ที่ใช้ค่ะ`
        );
      }
      let rawText: string;
      try {
        rawText = await downloadBackupFromGoogleDrive(token, file.id, state.language);
      } catch (dlErr) {
        if (isDriveAuthError(dlErr)) {
          token = await ensureDriveToken(true);
          rawText = await downloadBackupFromGoogleDrive(token, file.id, state.language);
        } else {
          throw dlErr;
        }
      }
      let jsonText = rawText;
      if (isEncryptedBackupPayload(rawText)) {
        const cleanPass = backupPass.trim();
        if (!cleanPass) {
          throw new Error(
            isEn
              ? 'This Google Drive backup is encrypted. Please enter your backup passphrase below first.'
              : 'ไฟล์สำรองบน Google Drive ถูกเข้ารหัสไว้ กรุณากรอกรหัสผ่านสำรองไฟล์ด้านล่างก่อนกดกู้คืน'
          );
        }
        jsonText = await decryptBackupPayload(rawText, cleanPass, state.language);
      }
      const parsedDriveJson = JSON.parse(jsonText) as unknown;
      const validation = validateAndSummarizeBackupPayload(parsedDriveJson, {
        fileName: file.name,
        modifiedTime: file.modifiedTime,
      });
      if (!validation.valid) {
        throw new Error(isEn ? validation.errorEn : validation.errorTh);
      }
      setDriveRemoteInfo(file);
      setDriveConfirmDialog({
        mode: 'restore',
        payload: validation.payload,
        backupExtras: validation.backupExtras,
        summary: validation.summary,
        modifiedTime: validation.summary.exportedAt || file.modifiedTime,
      });
    } catch (err: any) {
      console.error('[CatteryDrive] Restore from Drive failed:', err);
      const msg =
        err?.message ||
        (isEn ? 'Could not download backup from Google Drive.' : 'ไม่สามารถดึงไฟล์สำรองจาก Google Drive ได้');
      notify(msg);
      onActionToast?.(
        isEn ? 'Google Drive Restore Failed' : 'กู้คืนจาก Google Drive ไม่สำเร็จ',
        msg
      );
    } finally {
      setDriveBusy(false);
    }
  };

  const handleConfirmRestoreData = () => {
    if (!driveConfirmDialog || driveConfirmDialog.mode !== 'restore') return;
    onRestoreState(driveConfirmDialog.payload, {
      replaceMode: true,
      backupExtras: driveConfirmDialog.backupExtras,
    });
    setDriveConfirmDialog(null);
    const msg = isEn
      ? 'Restored your journal data successfully. You can reconnect Google Calendar anytime if needed.'
      : 'กู้คืนข้อมูลสมุดบันทึกเรียบร้อยแล้ว · หากใช้งาน Google Calendar สามารถกดเชื่อมต่อใหม่ได้ทุกเมื่อหากต้องการค่ะ';
    notify(msg);
    onActionToast?.(isEn ? 'Data Restored' : 'กู้คืนข้อมูลสำเร็จ', msg);
  };

  const handleSaveToOtherCloudOrDevice = async () => {
    try {
      const filename = `cattery-journal-backup-${getLogicalTodayKey(state.customDayStart)}.json`;
      const jsonString = JSON.stringify(buildSanitizedBackupPayload(), null, 2);
      const outcome = await saveOrShareBackupFile({
        content: jsonString,
        filename,
        title: isEn ? 'Cattery Journal Backup (.json)' : 'ไฟล์สำรองข้อมูล Cattery Journal (.json)',
        dialogTitle: isEn ? 'Save or Share Backup (.json)' : 'บันทึกหรือแชร์ไฟล์สำรอง (.json)',
        text: isEn
          ? `Backup file ${filename}`
          : `ไฟล์สำรองข้อมูล ${filename}`,
      });
      if (outcome === 'cancelled') return;
      const msg = formatExportOutcomeMessage(outcome, filename, 'ไฟล์สำรอง', 'backup file');
      notify(msg);
      onActionToast?.(
        isEn ? 'Backup File Ready' : 'บันทึก/แชร์ไฟล์สำรองเรียบร้อยแล้ว',
        msg
      );
    } catch (err: any) {
      console.error('[CatteryBackup] Local backup save failed:', err);
      const errMsg = toFriendlySettingsError(
        err,
        'ไม่สามารถบันทึกหรือแชร์ไฟล์สำรอง (.json) ได้ กรุณาตรวจสอบพื้นที่จัดเก็บแล้วลองใหม่อีกครั้งค่ะ',
        'Could not save or share the backup file (.json). Please check storage space and try again.',
        isEn
      );
      notify(errMsg);
      onActionToast?.(
        isEn ? 'Backup Save Failed' : 'บันทึกไฟล์สำรองไม่สำเร็จ',
        errMsg
      );
    }
  };

  // Always 100% Free — works for both Free & Pro users on Web and Native Android
  const handleUnifiedLocalBackupSave = async () => {
    if (backupBusy) return;
    setBackupBusy(true);
    try {
      if (backupPass.trim().length > 0) {
        await handleExportEncrypted();
      } else {
        await handleSaveToOtherCloudOrDevice();
      }
    } catch (err: any) {
      console.error('[CatteryBackup] Unified local backup failed:', err);
      const errMsg = toFriendlySettingsError(
        err,
        'เกิดข้อผิดพลาดขณะสร้างไฟล์สำรอง กรุณาลองใหม่อีกครั้งค่ะ',
        'Something went wrong while creating the backup file. Please try again.',
        isEn
      );
      notify(errMsg);
      onActionToast?.(
        isEn ? 'Backup Save Failed' : 'บันทึกไฟล์สำรองไม่สำเร็จ',
        errMsg
      );
    } finally {
      setBackupBusy(false);
    }
  };

  const handleAddFolderSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newFolderName.trim();
    if (!cleaned || !onAddCustomFolder) return;
    onAddCustomFolder(cleaned);
    setNewFolderName('');
    notify(isEn ? `Added folder "${cleaned}".` : `เพิ่มโฟลเดอร์ "${cleaned}" เรียบร้อยแล้ว`);
  };

  const currentFontSize: 'compact' | 'normal' | 'elderly' = normalizeAppFontSize(state.fontSize);
  const currentPlannerDefaultView: PlannerDefaultView = state.plannerDefaultView || 'day';

  // Reusable compact layout row with Eye-icon-only toggle so report names have full horizontal space
  const renderOrderableRow = ({
    index,
    total,
    title,
    subtitle,
    visible,
    onMoveUp,
    onMoveDown,
    onToggle,
  }: {
    index: number;
    total: number;
    title: string;
    subtitle?: string;
    visible: boolean;
    onMoveUp: () => void;
    onMoveDown: () => void;
    onToggle: () => void;
  }) => (
    <div
      data-senior-order-row="true"
      className={`p-3 rounded-2xl border flex items-center justify-between gap-2.5 transition-opacity ${
        visible
          ? 'bg-[#FAF8F4] dark:bg-white/5 border-black/10 dark:border-white/12'
          : 'bg-black/[0.02] dark:bg-white/[0.02] border-black/6 dark:border-white/8 opacity-60'
      }`}
    >
      <div data-senior-order-title="true" className="min-w-0 flex-1">
        <div className="text-xs sm:text-sm font-semibold leading-snug break-words">
          <span className="font-mono-num text-[#5E6B63] dark:text-[#98A69D] mr-1">
            {index + 1}.
          </span>
          {title}
        </div>
        {subtitle && (
          <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] leading-snug mt-0.5 line-clamp-2">
            {subtitle}
          </div>
        )}
      </div>

      <div
        data-senior-order-actions="true"
        data-no-elderly-wrap="true"
        className="flex items-center gap-1.5 shrink-0"
      >
        <button
          type="button"
          data-elderly-compact="true"
          disabled={index === 0}
          onClick={onMoveUp}
          aria-label={isEn ? 'Move up' : 'เลื่อนขึ้น'}
          title={isEn ? 'Move up' : 'เลื่อนขึ้น'}
          className="min-h-[38px] min-w-[38px] rounded-xl border border-black/10 dark:border-white/15 bg-white dark:bg-[#17211C] flex items-center justify-center disabled:opacity-30 hover:border-[#2F6B4F]"
        >
          <ArrowUp className="w-4 h-4" />
        </button>
        <button
          type="button"
          data-elderly-compact="true"
          disabled={index === total - 1}
          onClick={onMoveDown}
          aria-label={isEn ? 'Move down' : 'เลื่อนลง'}
          title={isEn ? 'Move down' : 'เลื่อนลง'}
          className="min-h-[38px] min-w-[38px] rounded-xl border border-black/10 dark:border-white/15 bg-white dark:bg-[#17211C] flex items-center justify-center disabled:opacity-30 hover:border-[#2F6B4F]"
        >
          <ArrowDown className="w-4 h-4" />
        </button>
        <button
          type="button"
          data-elderly-compact="true"
          onClick={onToggle}
          aria-label={
            visible
              ? isEn
                ? 'Hide section'
                : 'ซ่อนมุมมองนี้'
              : isEn
              ? 'Show section'
              : 'แสดงมุมมองนี้'
          }
          title={
            visible
              ? isEn
                ? 'Visible (tap to hide)'
                : 'กำลังแสดง (แตะเพื่อซ่อน)'
              : isEn
              ? 'Hidden (tap to show)'
              : 'ซ่อนอยู่ (แตะเพื่อแสดง)'
          }
          className={`min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center transition-colors ${
            visible
              ? 'bg-[#2F6B4F] text-white hover:bg-[#25573F]'
              : 'border border-black/12 dark:border-white/15 bg-white dark:bg-[#17211C] text-[#5E6B63] dark:text-[#98A69D] hover:border-[#2F6B4F]'
          }`}
        >
          {visible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );

  return (
    <div
      data-safe-header-inner="true"
      className="fixed inset-0 z-[55] w-full h-[100dvh] bg-[#FAF8F4] dark:bg-[#101714] text-[#1A2620] dark:text-[#EDF2EE] flex flex-col overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label={t.settingsTitle}
    >
      {/* Full-Screen Sticky Header (Single-row ← + Title + ✕ even in Senior Mode) */}
      <header className="shrink-0 pt-safe-modal-header bg-white/95 dark:bg-[#141D18]/95 backdrop-blur-md border-b border-black/8 dark:border-white/10">
        <div
          data-no-elderly-wrap="true"
          data-settings-header-row="true"
          className="max-w-5xl mx-auto px-2.5 sm:px-6 min-h-[56px] sm:min-h-[64px] py-2 flex flex-nowrap items-center justify-between gap-2"
        >
          <div
            data-no-elderly-wrap="true"
            className="flex flex-nowrap items-center gap-2 min-w-0 flex-1"
          >
            <button
              type="button"
              data-elderly-compact="true"
              onClick={() => {
                if (mobileSectionOpen) {
                  setMobileSectionOpen(false);
                } else {
                  onClose();
                }
              }}
              aria-label={
                mobileSectionOpen
                  ? isEn
                    ? 'Back to settings menu'
                    : 'กลับไปรายการเมนูตั้งค่า'
                  : isEn
                  ? 'Back to app'
                  : 'กลับหน้าหลัก'
              }
              className="w-10 h-10 rounded-xl flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <ShieldCheck className="w-5 h-5 text-[var(--accent)] dark:text-[var(--accent-dark-text)] shrink-0" />
            <h2
              data-senior-keep-size="true"
              className="text-[17px] sm:text-lg font-bold leading-snug min-w-0 flex-1 break-words"
            >
              <span className="md:hidden">
                {mobileSectionOpen ? activeMenuMeta.label : t.settingsTitle}
              </span>
              <span className="hidden md:inline">{t.settingsTitle}</span>
            </h2>
          </div>
          <button
            type="button"
            data-elderly-compact="true"
            onClick={onClose}
            aria-label={isEn ? 'Close settings' : 'ปิดการตั้งค่า'}
            className="w-10 h-10 rounded-xl flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Full-Screen Vertical Navigation + Content Body */}
      <div className="flex-1 min-h-0 overflow-hidden">
        <div className="max-w-5xl mx-auto h-full min-h-0 flex flex-col md:flex-row">
          {/* VERTICAL MENU SIDEBAR (Full-screen list on mobile when !mobileSectionOpen, fixed left sidebar on desktop) */}
          <nav
            aria-label={isEn ? 'Settings menu' : 'รายการเมนูตั้งค่า'}
            className={`${
              mobileSectionOpen ? 'hidden md:flex' : 'flex'
            } flex-col flex-1 min-h-0 w-full md:flex-none md:w-64 lg:w-72 md:shrink-0 md:border-r border-black/8 dark:border-white/10 bg-[#FAF8F4] md:bg-white/60 dark:bg-[#101714] md:dark:bg-[#131B17] overflow-y-auto overscroll-y-contain p-3 sm:p-4 pb-28 md:pb-12 space-y-2`}
          >
            <div className="px-2 pt-1 pb-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#5E6B63] dark:text-[#98A69D]">
              {isEn ? 'Settings Menu' : 'เมนูการตั้งค่าทั้งหมด'}
            </div>

            {menuItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-no-elderly-wrap="true"
                  onClick={() => handleSelectMenu(item.id)}
                  className={`w-full min-h-[60px] px-3.5 py-3 rounded-2xl border text-left flex flex-nowrap items-center justify-between gap-2.5 transition-colors shrink-0 ${
                    active
                      ? 'md:bg-[var(--accent)] md:text-white md:border-[var(--accent)] bg-white dark:bg-[#17211C] border-[var(--accent-border)] shadow-sm'
                      : 'bg-white dark:bg-[#17211C] border-black/8 dark:border-white/10 hover:border-[var(--accent-border)]'
                  }`}
                >
                  <div
                    data-no-elderly-wrap="true"
                    className="flex flex-nowrap items-start gap-3 min-w-0 flex-1"
                  >
                    <div
                      className={`w-9 h-9 mt-0.5 rounded-xl flex items-center justify-center shrink-0 ${
                        active
                          ? 'md:bg-white/20 md:text-white bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent-dark-text)]'
                          : 'bg-[#FAF8F4] dark:bg-white/6 text-[var(--accent)] dark:text-[var(--accent-dark-text)]'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="text-sm font-semibold leading-snug break-words">
                          {item.label}
                        </span>
                        {item.badge && (
                          <span
                            data-senior-keep-size="true"
                            className={`text-[12px] font-mono-num font-semibold px-2 py-0.5 rounded-full whitespace-nowrap shrink-0 ${
                              'alertBadge' in item && item.alertBadge
                                ? active
                                  ? 'md:bg-amber-300 md:text-amber-950 bg-amber-500/18 text-amber-800 dark:text-amber-200 border border-amber-500/35'
                                  : 'bg-amber-500/15 text-amber-800 dark:bg-amber-400/20 dark:text-amber-200 border border-amber-500/35'
                                : active
                                ? 'md:bg-white/20 md:text-white bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent-dark-text)]'
                                : 'bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent-dark-text)]'
                            }`}
                          >
                            {item.badge}
                          </span>
                        )}
                        {item.secondaryBadge && (
                          <span
                            data-senior-keep-size="true"
                            className={`text-[12px] font-mono-num font-semibold px-2 py-0.5 rounded-full whitespace-nowrap shrink-0 ${
                              item.secondaryAlertBadge
                                ? active
                                  ? 'md:bg-amber-300 md:text-amber-950 bg-amber-500/18 text-amber-800 dark:text-amber-200 border border-amber-500/35'
                                  : 'bg-amber-500/15 text-amber-800 dark:bg-amber-400/20 dark:text-amber-200 border border-amber-500/35'
                                : active
                                ? 'md:bg-white/20 md:text-white bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent-dark-text)]'
                                : 'bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent-dark-text)]'
                            }`}
                          >
                            {item.secondaryBadge}
                          </span>
                        )}
                      </div>
                      <div
                        className={`text-[11px] leading-snug break-words ${
                          active
                            ? 'md:text-white/80 text-[#5E6B63] dark:text-[#98A69D]'
                            : 'text-[#5E6B63] dark:text-[#98A69D]'
                        }`}
                      >
                        {item.desc}
                      </div>
                    </div>
                  </div>
                  <ChevronRight
                    className={`w-4 h-4 md:hidden shrink-0 ${
                      active ? 'text-[var(--accent)] dark:text-[var(--accent-dark-text)]' : 'text-[#5E6B63]'
                    }`}
                  />
                </button>
              );
            })}

            {/* Public Privacy Policy Link + Hidden Developer Pro Access Switch + App Version Footer */}
            <div className="pt-3 pb-1 flex flex-col items-center gap-2 shrink-0">
              {devModeUnlocked && onToggleDevProAccess && (
                <div className="w-full rounded-2xl border border-amber-500/40 bg-amber-50/80 dark:bg-[#241E12] p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2.5">
                    <div className="min-w-0 text-left">
                      <div className="text-[11px] font-bold text-[#1A2620] dark:text-white leading-snug">
                        {isEn
                          ? 'Developer Mode: Enable Pro Access (Developer Pro Access)'
                          : 'โหมดนักพัฒนา: เปิดใช้งานสิทธิ์ Pro (Developer Pro Access)'}
                      </div>
                      <div className="text-[10px] text-[#5E6B63] dark:text-[#98A69D] mt-0.5">
                        {isPro
                          ? isEn
                            ? 'Active · Pro features unlocked for testing'
                            : 'เปิดอยู่ · ปลดล็อกฟีเจอร์ Pro เพื่อทดสอบ'
                          : isEn
                          ? 'Off (Default) · Standard Free mode'
                          : 'ปิดอยู่ (ค่าเริ่มต้น) · โหมด Free ตามปกติ'}
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={isPro}
                      aria-label={
                        isEn
                          ? 'Developer Mode: Enable Pro Access'
                          : 'โหมดนักพัฒนา: เปิดใช้งานสิทธิ์ Pro'
                      }
                      onClick={() => onToggleDevProAccess(!isPro)}
                      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                        isPro ? 'bg-[var(--accent)]' : 'bg-black/20 dark:bg-white/20'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                          isPro ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>
                  {onDisableDevMode && (
                    <button
                      type="button"
                      onClick={onDisableDevMode}
                      className="w-full min-h-[32px] px-2.5 rounded-xl border border-black/12 dark:border-white/15 bg-white/80 dark:bg-[#17211C] text-[11px] font-medium text-[#5E6B63] dark:text-[#A6B4AB] hover:border-amber-600 transition-colors"
                    >
                      {isEn ? 'Hide Developer Switch' : 'ซ่อนสวิตช์นักพัฒนา'}
                    </button>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={() => setShowPrivacyPolicyModal(true)}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--accent)] dark:text-[var(--accent-dark-text)] hover:underline"
              >
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span>{isEn ? 'Privacy Policy' : 'นโยบายความเป็นส่วนตัว (Privacy Policy)'}</span>
              </button>
              {/* Silent 20 consecutive taps unlocks Developer Pro Access switch */}
              <button
                type="button"
                onClick={() => handleVersionBadgeTap(true)}
                className="w-full text-center text-[11px] text-[#536159] dark:text-[#A6B4AB] select-none hover:text-[var(--accent)] transition-colors"
              >
                Cattery Journal • v{APP_VERSION}
              </button>
            </div>
          </nav>

          {/* RIGHT CONTENT PANE (Shown on mobile only when a section is selected, always shown on desktop) */}
          <div
            className={`${
              mobileSectionOpen ? 'block' : 'hidden md:block'
            } flex-1 min-w-0 min-h-0 overflow-y-auto overflow-x-hidden overscroll-y-contain`}
          >
            <div className="max-w-3xl mx-auto p-4 sm:p-6 pb-28 space-y-5">
              {statusMsg && (
                <div className="p-3.5 rounded-2xl bg-[#2F6B4F]/10 border border-[#2F6B4F]/20 text-[#2F6B4F] dark:text-[#7AC49D] text-xs sm:text-sm font-medium leading-relaxed break-words">
                  {statusMsg}
                </div>
              )}

              {/* SECTION 1: DISPLAY, FONT SIZE, THEME & ALERTS */}
              {activeTab === 'general' && (
                <div className="space-y-5 bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-4 sm:p-6">
                  {/* Language Picker */}
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-2 text-sm font-medium">
                      <Globe className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D]" />
                      <span>{isEn ? 'App Language' : 'ภาษาของแอป'}</span>
                    </div>
                    <div
                      data-senior-single-col="true"
                      className="grid grid-cols-2 gap-2.5"
                    >
                      {[
                        { id: 'th' as AppLanguage, label: 'ภาษาไทย (TH)', sub: 'ค่าเริ่มต้น' },
                        { id: 'en' as AppLanguage, label: 'English (EN)', sub: 'International' },
                      ].map((opt) => {
                        const active = state.language === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            data-no-elderly-wrap="true"
                            onClick={() => onSetLanguage(opt.id)}
                            className={`w-full min-h-[54px] px-3 sm:px-4 py-2.5 rounded-2xl border text-left flex flex-nowrap items-center justify-between gap-2 transition-colors ${
                              active
                                ? 'border-[#2F6B4F] bg-[#2F6B4F]/10'
                                : 'border-black/10 dark:border-white/15 bg-[#FAF8F4] dark:bg-white/5'
                            }`}
                          >
                            <div className="min-w-0 flex-1 overflow-hidden">
                              <div className="text-[13px] sm:text-sm font-semibold leading-snug whitespace-normal break-words">
                                {opt.label}
                              </div>
                              <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] leading-snug whitespace-normal break-words">
                                {opt.sub}
                              </div>
                            </div>
                            {active && (
                              <span className="w-5 h-5 rounded-full bg-[#2F6B4F]/15 dark:bg-[#7AC49D]/20 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0 flex items-center justify-center">
                                <Check className="w-3.5 h-3.5" strokeWidth={2.5} />
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <hr className="border-black/8 dark:border-white/10" />

                  {/* Font Size Setting (3 Options: Compact vs Standard vs Extra Large) */}
                  <div className="space-y-2.5">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-sm font-semibold">
                        <Type className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                        <span className="break-words">{isEn ? 'Text Size' : 'ขนาดตัวอักษร'}</span>
                      </div>
                      <div className="inline-flex items-center text-xs font-mono-num font-semibold px-2.5 py-0.5 rounded-full bg-[#2F6B4F]/10 text-[#2F6B4F] dark:text-[#7AC49D]">
                        {currentFontSize === 'compact'
                          ? isEn
                            ? 'Compact • 16px'
                            : 'ขนาดกะทัดรัด • 16px'
                          : currentFontSize === 'elderly'
                          ? isEn
                            ? 'Extra Large • 22px'
                            : 'ขนาดใหญ่พิเศษ • 22px'
                          : isEn
                          ? 'Standard • 18px'
                          : 'ขนาดปกติ • 18px'}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-[8px]">
                      {FONT_CHOICE_OPTIONS.map((opt) => {
                        const active = currentFontSize === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            data-font-picker-card="true"
                            data-elderly-compact="true"
                            data-no-elderly-wrap="true"
                            aria-pressed={active}
                            onClick={() => {
                              applyRootFontSizeToDocument(opt.id);
                              try {
                                localStorage.setItem('hasSelectedInitialFontSize', 'true');
                              } catch {
                                // ignore storage errors
                              }
                              onSetFontSize?.(opt.id);
                            }}
                            className={`w-full rounded-[14px] border-2 px-[14px] py-[11px] text-left transition-colors flex items-start gap-[12px] ${
                              active
                                ? 'border-[#2F6B4F] bg-[#2F6B4F]/10 dark:bg-[#2F6B4F]/20 shadow-xs'
                                : 'border-black/10 dark:border-white/12 bg-[#FAF8F4] dark:bg-white/5 hover:border-[#2F6B4F]/50'
                            }`}
                          >
                            <div
                              data-font-picker-glyph="true"
                              data-senior-keep-size="true"
                              className={`w-[40px] h-[40px] mt-[2px] rounded-[10px] flex items-center justify-center text-[15px] font-bold shrink-0 ${
                                active
                                  ? 'bg-[#2F6B4F] text-white'
                                  : 'bg-white dark:bg-white/8 text-[#2F6B4F] dark:text-[#7AC49D]'
                              }`}
                            >
                              กA
                            </div>

                            {/* Full-width 3-line vertical stack */}
                            <div className="min-w-0 flex-1 space-y-[4px]">
                              {/* Line 1: Full-width mode title (fixed 16px, never scales on selection) */}
                              <div
                                data-font-picker-title="true"
                                data-senior-keep-size="true"
                                className="w-full text-[16px] font-bold text-[#1A2620] dark:text-white leading-snug"
                              >
                                {isEn ? opt.labelEn : opt.labelTh}
                              </div>

                              {/* Line 2: Size tag inline-block directly below title (fixed 12px) */}
                              <div>
                                <span
                                  data-font-picker-badge="true"
                                  data-senior-keep-size="true"
                                  className={`inline-block text-[12px] font-mono-num font-semibold px-[8px] py-[2px] rounded-[7px] whitespace-nowrap ${
                                    opt.isElderly
                                      ? 'bg-amber-500/15 text-[#9C5410] dark:text-[#F2C078]'
                                      : opt.isCompact
                                      ? 'bg-sky-500/12 text-[#23597A] dark:text-[#8BC9EA]'
                                      : 'bg-black/6 dark:bg-white/10 text-[#5E6B63] dark:text-[#98A69D]'
                                  }`}
                                >
                                  {isEn ? opt.badgeEn : opt.badgeTh}
                                </span>
                              </div>

                              {/* Line 3: Full-width description (fixed 13px across all cards) */}
                              <div
                                data-font-picker-desc="true"
                                data-senior-keep-size="true"
                                className={`w-full text-[13px] leading-relaxed ${
                                  active
                                    ? 'text-[#1A2620] dark:text-[#EDF2EE]'
                                    : 'text-[#5E6B63] dark:text-[#98A69D]'
                                }`}
                              >
                                {isEn ? opt.subEn : opt.subTh}
                              </div>
                            </div>

                            <div
                              className={`w-[22px] h-[22px] mt-[2px] rounded-full border-2 flex items-center justify-center shrink-0 ${
                                active
                                  ? 'border-[#2F6B4F] bg-[#2F6B4F] text-white'
                                  : 'border-black/20 dark:border-white/25'
                              }`}
                            >
                              {active && <Check className="w-[12px] h-[12px] stroke-[3]" />}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {onSetMinimalMode && (
                    <>
                      <hr className="border-black/8 dark:border-white/10" />

                      {/* Opt-in Minimal Mode (Planner-style airy UI, default false) */}
                      <div className="rounded-2xl border border-black/10 dark:border-white/12 bg-[#FAF8F4] dark:bg-white/5 p-3.5 space-y-2.5">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 space-y-1">
                            <div className="text-sm font-semibold break-words flex flex-wrap items-center gap-1.5">
                              <span>{isEn ? 'Minimal Mode' : 'โหมดมินิมอล (Minimal Mode)'}</span>
                              {minimalMode && (
                                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#2F6B4F]/12 text-[#2F6B4F] dark:bg-[#7AC49D]/18 dark:text-[#7AC49D]">
                                  {isEn ? 'Active' : 'เปิดใช้งาน'}
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-[#5E6B63] dark:text-[#98A69D] leading-relaxed break-words">
                              {isEn
                                ? 'Clean Planner layout with Top 3 Priorities, time-grouped tasks, compact 1-line goals, and icon-first buttons. Turn off anytime for the warm Cattery look.'
                                : 'หน้าตาโล่งเป็นระเบียบแบบแพลนเนอร์ แสดง 3 สิ่งสำคัญวันนี้ จัดกลุ่มตามช่วงเวลา การ์ดเป้าหมายแถวเดียว และซ่อนข้อความแนะนำยาวๆ (ปิดเมื่อไหร่ก็กลับสู่โหมดอบอุ่นเดิมได้ทันที)'}
                            </div>
                          </div>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={Boolean(minimalMode)}
                            aria-label={isEn ? 'Toggle Minimal Mode' : 'เปิดหรือปิดโหมดมินิมอล'}
                            onClick={() => onSetMinimalMode(!minimalMode)}
                            className={`relative shrink-0 mt-0.5 inline-flex h-7 w-12 items-center rounded-full transition-colors ${
                              minimalMode
                                ? 'bg-[#2F6B4F]'
                                : 'bg-black/15 dark:bg-white/20'
                            }`}
                          >
                            <span
                              className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                                minimalMode ? 'translate-x-6' : 'translate-x-1'
                              }`}
                            />
                          </button>
                        </div>
                      </div>
                    </>
                  )}

                  <hr className="border-black/8 dark:border-white/10" />

                  {/* Light / Dark / System / Scheduled Appearance Selector */}
                  <div className="space-y-3">
                    <div className="w-full space-y-1">
                      <div className="text-sm font-semibold break-words">
                        {isEn ? 'Appearance Mode' : 'โหมดแสงหน้าจอ'}
                      </div>
                      <div className="text-xs text-[#5E6B63] dark:text-[#98A69D] leading-relaxed break-words">
                        {isEn
                          ? 'Choose Light, Dark, follow your device system theme, or switch automatically on a custom schedule.'
                          : 'เลือกโหมดสว่าง โหมดมืด ตามธีมของเครื่อง หรือตั้งเวลาเปลี่ยนสว่าง/มืดอัตโนมัติได้เลยนะคะ'}
                      </div>
                    </div>
                    <div
                      role="radiogroup"
                      aria-label={isEn ? 'Appearance mode' : 'โหมดแสงหน้าจอ'}
                      className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-1 rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/10 dark:border-white/12"
                    >
                      {(
                        [
                          {
                            id: 'light' as const,
                            labelTh: 'สว่าง',
                            labelEn: 'Light',
                            Icon: Sun,
                            iconClass: 'text-amber-500',
                          },
                          {
                            id: 'dark' as const,
                            labelTh: 'มืด',
                            labelEn: 'Dark',
                            Icon: Moon,
                            iconClass: 'text-[var(--accent)]',
                          },
                          {
                            id: 'system' as const,
                            labelTh: 'ตามระบบ',
                            labelEn: 'System',
                            Icon: Smartphone,
                            iconClass: 'text-sky-600 dark:text-sky-400',
                          },
                          {
                            id: 'scheduled' as const,
                            labelTh: 'ตามเวลาที่กำหนด',
                            labelEn: 'Scheduled',
                            Icon: Clock,
                            iconClass: 'text-[var(--accent)]',
                          },
                        ] as const
                      ).map((opt) => {
                        const active = state.theme === opt.id;
                        const Icon = opt.Icon;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => {
                              if (onSetTheme) {
                                onSetTheme(opt.id);
                              } else if (opt.id !== state.theme) {
                                onToggleTheme();
                              }
                            }}
                            className={`min-h-[46px] px-2 py-2 rounded-xl text-xs font-semibold flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 transition-all cursor-pointer ${
                              active
                                ? 'bg-white dark:bg-[#17211C] text-[#1A2620] dark:text-white border border-[var(--accent)] shadow-xs'
                                : 'text-[#5E6B63] dark:text-[#98A69D] border border-transparent hover:text-[#1A2620] dark:hover:text-white'
                            }`}
                          >
                            <Icon
                              className={`w-4 h-4 shrink-0 ${
                                active ? opt.iconClass : 'opacity-75'
                              }`}
                            />
                            <span className="leading-tight text-center">
                              {isEn ? opt.labelEn : opt.labelTh}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {state.theme === 'scheduled' && (() => {
                      const scheduleStart = normalizeThemeScheduleTime(
                        state.themeScheduleStart,
                        DEFAULT_THEME_SCHEDULE_START
                      );
                      const scheduleEnd = normalizeThemeScheduleTime(
                        state.themeScheduleEnd,
                        DEFAULT_THEME_SCHEDULE_END
                      );
                      const darkActiveNow = isScheduledDarkTime(scheduleStart, scheduleEnd);
                      return (
                        <div className="p-3.5 rounded-2xl bg-[#FAF8F4] dark:bg-white/[0.04] border border-[var(--accent)]/25 space-y-3">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                              <label className="flex items-center gap-1.5 text-xs font-semibold text-[#1A2620] dark:text-[#EDF2EE]">
                                <Moon className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                                <span>{isEn ? 'Start Dark' : 'เริ่มโหมดมืด'}</span>
                              </label>
                              <TimePickerInput
                                value={scheduleStart}
                                onChange={(val) => onSetThemeSchedule?.({ start: val })}
                                language={state.language}
                                ariaLabel={isEn ? 'Start Dark mode time' : 'เวลาเริ่มโหมดมืด'}
                                className="w-full h-10 px-3 rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#17211C] text-sm font-semibold text-[#1A2620] dark:text-[#EDF2EE] hover:border-[var(--accent)] transition-colors"
                              />
                            </div>

                            <div className="space-y-1.5">
                              <label className="flex items-center gap-1.5 text-xs font-semibold text-[#1A2620] dark:text-[#EDF2EE]">
                                <Sun className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                                <span>{isEn ? 'Start Light' : 'กลับเป็นโหมดสว่าง'}</span>
                              </label>
                              <TimePickerInput
                                value={scheduleEnd}
                                onChange={(val) => onSetThemeSchedule?.({ end: val })}
                                language={state.language}
                                ariaLabel={isEn ? 'Start Light mode time' : 'เวลากลับเป็นโหมดสว่าง'}
                                className="w-full h-10 px-3 rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#17211C] text-sm font-semibold text-[#1A2620] dark:text-[#EDF2EE] hover:border-[var(--accent)] transition-colors"
                              />
                            </div>
                          </div>

                          <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] flex items-center justify-between gap-2 flex-wrap pt-0.5">
                            <span>
                              {isEn
                                ? `Dark mode: ${scheduleStart} – ${scheduleEnd}`
                                : `โหมดมืดช่วง ${scheduleStart} – ${scheduleEnd} น.`}
                            </span>
                            <span className="font-semibold text-[var(--accent)]">
                              {isEn
                                ? `Now: ${darkActiveNow ? 'Dark' : 'Light'}`
                                : `ตอนนี้: ${darkActiveNow ? 'โหมดมืด' : 'โหมดสว่าง'}`}
                            </span>
                          </div>
                        </div>
                      );
                    })()}
                  </div>

                  <hr className="border-black/8 dark:border-white/10" />

                  {/* Theme Preset Switcher: Classic vs Pastel Stationery (stored in localStorage) */}
                  {onSetThemePreset && (() => {
                    const activeAccentForPreset =
                      ACCENT_THEMES.find((item) => item.id === state.accentTheme) || ACCENT_THEMES[0];
                    return (
                    <>
                      <div className="space-y-2.5">
                        <div>
                          <div className="text-sm font-medium break-words">
                            {isEn ? 'Notebook Theme Preset' : 'สไตล์ธีมสมุดโน้ต'}
                          </div>
                          <div className="text-xs text-[#5E6B63] dark:text-[#98A69D] mt-0.5 break-words">
                            {isEn
                              ? 'Switch between clean minimalist cards or category-tinted dashed Pastel Stationery cards.'
                              : 'สลับระหว่างสไตล์การ์ดเรียบสบายตา หรือการ์ดสมุดโน้ตพาสเทลขอบเส้นประแยกหมวด'}
                          </div>
                        </div>

                        <div
                          className="grid grid-cols-1 sm:grid-cols-2 gap-2.5"
                          role="radiogroup"
                          aria-label={isEn ? 'Notebook theme preset' : 'เลือกสไตล์ธีมสมุดโน้ต'}
                        >
                          {/* Option 1: Classic (Default) */}
                          <button
                            type="button"
                            role="radio"
                            aria-checked={themePreset === 'classic'}
                            onClick={() => onSetThemePreset('classic')}
                            className={`p-3 rounded-2xl border-2 text-left transition-all active:scale-[0.99] flex flex-col gap-2 ${
                              themePreset === 'classic'
                                ? 'border-[var(--accent)] bg-[var(--accent-soft)] shadow-xs'
                                : 'border-black/10 dark:border-white/12 bg-white dark:bg-[#17211C] hover:border-[var(--accent-border)]'
                            }`}
                          >
                            <div
                              className="flex items-start justify-between gap-2 w-full"
                              data-no-elderly-wrap="true"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="text-xs sm:text-sm font-bold text-[#1A2620] dark:text-white leading-snug break-words">
                                  {isEn ? 'Classic' : 'คลาสสิก (Classic)'}
                                </div>
                                <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] leading-snug mt-0.5 break-words">
                                  {isEn
                                    ? 'Clean, calm cards matched to your accent color'
                                    : 'สไตล์เรียบสบายตา เข้ากับธีมสีที่เลือก'}
                                </div>
                              </div>
                              {themePreset === 'classic' && (
                                <span
                                  className="w-5 h-5 rounded-full text-white flex items-center justify-center shrink-0 mt-0.5"
                                  style={{ backgroundColor: activeAccentForPreset.hex }}
                                >
                                  <Check className="w-3.5 h-3.5" strokeWidth={2.5} />
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5 pt-0.5" aria-hidden="true">
                              <span className="w-4 h-4 rounded-full bg-[#FAF8F4] border border-black/15" />
                              <span className="w-4 h-4 rounded-full bg-[#FFFFFF] border border-black/15" />
                              <span
                                className="w-4 h-4 rounded-full border border-black/10"
                                style={{ backgroundColor: activeAccentForPreset.hex }}
                              />
                              <span
                                className="w-4 h-4 rounded-full border"
                                style={{
                                  backgroundColor: `${activeAccentForPreset.hex}29`,
                                  borderColor: `${activeAccentForPreset.hex}55`,
                                }}
                              />
                            </div>
                          </button>

                          {/* Option 2: Pastel Stationery (Pro) */}
                          <button
                            type="button"
                            role="radio"
                            aria-checked={isPro && themePreset === 'pastel'}
                            onClick={() => {
                              if (!isPro) {
                                onRequestPro?.('themes');
                                return;
                              }
                              onSetThemePreset('pastel');
                            }}
                            className={`p-3 rounded-2xl border-2 border-dashed text-left transition-all active:scale-[0.99] flex flex-col gap-2 cursor-pointer ${
                              isPro && themePreset === 'pastel'
                                ? 'border-[var(--accent)] bg-[#FFFBF2] dark:bg-[#21251E] shadow-xs ring-2 ring-[var(--accent-soft)]'
                                : !isPro
                                ? 'border-amber-400/55 dark:border-amber-500/35 bg-amber-50/45 dark:bg-amber-950/15 hover:border-amber-500'
                                : 'border-[#D9CEBA] dark:border-white/20 bg-[#FCF9F2] dark:bg-[#19201C] hover:border-[var(--accent-border)]'
                            }`}
                          >
                            <div
                              className="flex items-start justify-between gap-2 w-full"
                              data-no-elderly-wrap="true"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="text-xs sm:text-sm font-bold text-[#1A2620] dark:text-white leading-snug break-words flex items-center gap-1.5 flex-wrap">
                                  <span>{isEn ? 'Pastel Stationery' : 'สมุดโน้ตพาสเทล'}</span>
                                  {!isPro && (
                                    <span className="inline-flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-amber-500 text-white">
                                      <Lock className="w-2.5 h-2.5" />
                                      PRO
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] leading-snug mt-0.5 break-words">
                                  {isEn
                                    ? 'Category pastel tints & dashed borders'
                                    : 'การ์ดพาสเทลแยกหมวด ขอบเส้นประน่ารัก'}
                                </div>
                              </div>
                              {isPro && themePreset === 'pastel' ? (
                                <span
                                  className="w-5 h-5 rounded-full text-white flex items-center justify-center shrink-0 mt-0.5"
                                  style={{ backgroundColor: activeAccentForPreset.hex }}
                                >
                                  <Check className="w-3.5 h-3.5" strokeWidth={2.5} />
                                </span>
                              ) : !isPro ? (
                                <span className="w-5 h-5 rounded-full bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0 mt-0.5">
                                  <Lock className="w-3 h-3" />
                                </span>
                              ) : null}
                            </div>
                            <div className="flex items-center gap-1.5 pt-0.5" aria-hidden="true">
                              <span
                                className="w-4 h-4 rounded-full bg-[#FFF4EC] border-2 border-dashed border-[#EEBA8F]"
                                title={isEn ? 'Mood' : 'อารมณ์'}
                              />
                              <span
                                className="w-4 h-4 rounded-full bg-[#EEFAF3] border-2 border-dashed border-[#99D2B1]"
                                title={isEn ? 'Finance' : 'การเงิน'}
                              />
                              <span
                                className="w-4 h-4 rounded-full bg-[#EDF9F8] border-2 border-dashed border-[#8ECBC6]"
                                title={isEn ? 'Goals' : 'เป้าหมาย'}
                              />
                              <span
                                className="w-4 h-4 rounded-full bg-[#F5F2FF] border-2 border-dashed border-[#C2BBEE]"
                                title={isEn ? 'Diary' : 'ไดอารี่'}
                              />
                              <span
                                className="w-4 h-4 rounded-full bg-[#FFF2F6] border-2 border-dashed border-[#EAB0C3]"
                                title={isEn ? 'Period & Health' : 'รอบเดือน/สุขภาพ'}
                              />
                            </div>
                          </button>
                        </div>
                      </div>

                      <hr className="border-black/8 dark:border-white/10" />
                    </>
                    );
                  })()}

                  {/* Color Accent Theme Picker — Compact Horizontal Circular Swatches */}
                  <div className="space-y-3">
                    {(() => {
                      const activeAccent =
                        ACCENT_THEMES.find((item) => item.id === state.accentTheme) || ACCENT_THEMES[0];
                      return (
                        <>
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex-1 min-w-0">
                              <div className="text-sm font-medium break-words">
                                {isEn ? 'App Accent Color Theme' : 'เลือกธีมสีสำหรับแอป'}
                              </div>
                              <div className="text-xs text-[#5E6B63] dark:text-[#98A69D] mt-0.5 break-words">
                                {isEn ? 'Selected: ' : 'กำลังเลือก: '}
                                <span
                                  className="font-semibold text-[#1A2620] dark:text-white"
                                >
                                  {isEn ? activeAccent.labelEn : activeAccent.labelTh}
                                </span>
                              </div>
                            </div>
                          </div>
                          <div
                            className="flex items-center gap-3 flex-nowrap overflow-x-auto no-scrollbar py-1 px-0.5"
                            role="radiogroup"
                            aria-label={isEn ? 'App accent color' : 'เลือกธีมสีหลัก'}
                          >
                            {ACCENT_THEMES.map((themeItem) => {
                              const active = state.accentTheme === themeItem.id;
                              const label = isEn ? themeItem.labelEn : themeItem.labelTh;
                              return (
                                <button
                                  key={themeItem.id}
                                  type="button"
                                  role="radio"
                                  aria-checked={active}
                                  aria-label={label}
                                  title={label}
                                  onClick={() => onSetAccentTheme(themeItem.id)}
                                  className={`w-11 h-11 rounded-full shrink-0 flex items-center justify-center transition-transform active:scale-95 ${
                                    active
                                      ? 'ring-2 ring-offset-2 ring-[#1A2620] dark:ring-white dark:ring-offset-[#17211C] scale-105 shadow-md'
                                      : 'border border-black/15 dark:border-white/20 hover:scale-105 opacity-90 hover:opacity-100'
                                  }`}
                                  style={{ backgroundColor: themeItem.hex }}
                                >
                                  {active && <Check className="w-5 h-5 text-white drop-shadow-xs" strokeWidth={2.5} />}
                                </button>
                              );
                            })}
                          </div>
                        </>
                      );
                    })()}
                  </div>
                </div>
              )}

              {/* SECTION 2: TIME, NOTIFICATIONS & HEALTH TRACKING */}
              {activeTab === 'time_tracking' && (
                <div className="space-y-5 bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-4 sm:p-6">
                  {/* Custom Day Start / Logical Date (For Night Owls) */}
                  {onUpdateCustomDayStart && (() => {
                    const dayStart = normalizeCustomDayStart(state.customDayStart);
                    const logicalNow = getLogicalTodayDate(dayStart);
                    const logicalDateLabel = logicalNow.toLocaleDateString(
                      isEn ? 'en-US' : 'th-TH',
                      { weekday: 'short', day: 'numeric', month: 'short' }
                    );
                    const hourChoices = [1, 2, 3, 4, 5];

                    const modeOptions: {
                      id: CustomDayStartMode;
                      titleTh: string;
                      titleEn: string;
                      descTh: string;
                      descEn: string;
                    }[] = [
                      {
                        id: 'midnight',
                        titleTh: '00:00 น. (เที่ยงคืนตรง - ค่าเริ่มต้น)',
                        titleEn: '00:00 (Midnight — Default)',
                        descTh: 'ตัดรอบขึ้นวันใหม่ตามปฏิทินปกติเวลาเที่ยงคืนตรง',
                        descEn: 'Switches to the new date at exact midnight.',
                      },
                      {
                        id: 'custom_hour',
                        titleTh: 'กำหนดเวลาเอง (ช่วงตี 1 - ตี 5)',
                        titleEn: 'Custom Hour (01:00 – 05:00)',
                        descTh: `เหมาะกับคนนอนดึก หากตั้ง ${String(dayStart.cutoffHour).padStart(2, '0')}:00 น. การเปิดแอปช่วง 01:30 น. จะยังนับเป็นวันเมื่อวาน`,
                        descEn: `Great for night owls: with ${String(dayStart.cutoffHour).padStart(2, '0')}:00 set, opening the app at 01:30 AM still counts as yesterday.`,
                      },
                      {
                        id: 'manual_morning',
                        titleTh: 'เริ่มวันใหม่เมื่อกดเช็กอินตอนเช้า',
                        titleEn: 'Start New Day on Morning Check-in',
                        descTh: 'หลังเที่ยงคืนยังคงวันที่เมื่อวานไว้จนกว่าจะกดปุ่ม "ตื่นนอนแล้ว / เริ่มวันใหม่" ในแท็บเช้า (ตัดรอบอัตโนมัติ 06:00 น.)',
                        descEn: 'Keeps yesterday’s date after midnight until you tap "I’m Awake / Start New Day" in Morning Check-in (auto-rolls over at 06:00).',
                      },
                    ];

                    return (
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="flex-1 min-w-[180px]">
                            <div className="text-sm font-medium flex items-center gap-2 text-[#1A2620] dark:text-[#EDF2EE]">
                              <Moon className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                              <span className="break-words">
                                {isEn
                                  ? 'Custom Day Start (For Night Owls)'
                                  : 'เวลาเริ่มต้นวันใหม่ (สำหรับคนนอนดึก)'}
                              </span>
                            </div>
                            <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] mt-0.5 leading-relaxed break-words">
                              {isEn
                                ? 'Control when daily goals, journal dates, Self-Care Days, and cat care roll over to the next day.'
                                : 'กำหนดเวลาตัดรอบวันใหม่สำหรับเป้าหมายรายวัน สมุดบันทึก วันดูแลตัวเองต่อเนื่อง และความอิ่มของน้องแมว'}
                            </p>
                          </div>
                          <span className="shrink-0 whitespace-nowrap px-2.5 py-1 rounded-xl bg-[#EBF3EE] dark:bg-[#2F6B4F]/25 text-[#2F6B4F] dark:text-[#7AC49D] text-[11px] font-semibold">
                            {isEn ? `Now: ${logicalDateLabel}` : `วันนี้: ${logicalDateLabel}`}
                          </span>
                        </div>

                        <div className="space-y-2" role="radiogroup" aria-label={isEn ? 'Custom Day Start mode' : 'โหมดเวลาเริ่มต้นวันใหม่'}>
                          {modeOptions.map((opt) => {
                            const selected = dayStart.mode === opt.id;
                            return (
                              <div
                                key={opt.id}
                                className={`rounded-2xl border transition-colors ${
                                  selected
                                    ? 'border-[#2F6B4F] bg-[#EBF3EE]/70 dark:bg-[#2F6B4F]/20'
                                    : 'border-black/10 dark:border-white/12 bg-[#FAF8F4] dark:bg-white/[0.03] hover:border-[#2F6B4F]/50'
                                }`}
                              >
                                <button
                                  type="button"
                                  role="radio"
                                  aria-checked={selected}
                                  onClick={() => {
                                    onUpdateCustomDayStart({ mode: opt.id });
                                    onActionToast?.(
                                      isEn ? 'Updated day start setting' : 'บันทึกเวลาเริ่มต้นวันใหม่แล้ว',
                                      isEn ? opt.titleEn : opt.titleTh
                                    );
                                  }}
                                  className="w-full min-h-[52px] p-3 text-left flex items-start gap-3"
                                >
                                  <span
                                    className={`mt-0.5 w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                                      selected
                                        ? 'border-[#2F6B4F] bg-[#2F6B4F]'
                                        : 'border-black/25 dark:border-white/30 bg-white dark:bg-[#101714]'
                                    }`}
                                  >
                                    {selected && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                                  </span>
                                  <div className="flex-1 min-w-0">
                                    <div className="text-xs sm:text-sm font-semibold text-[#1A2620] dark:text-[#EDF2EE]">
                                      {isEn ? opt.titleEn : opt.titleTh}
                                    </div>
                                    <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] mt-0.5 leading-relaxed">
                                      {isEn ? opt.descEn : opt.descTh}
                                    </p>
                                  </div>
                                </button>

                                {opt.id === 'custom_hour' && selected && (
                                  <div className="px-3 pb-3 pt-1 space-y-2">
                                    <div className="text-[11px] font-medium text-[#2F6B4F] dark:text-[#7AC49D]">
                                      {isEn ? 'Choose cutoff hour (new day begins at):' : 'เลือกเวลาตัดรอบขึ้นวันใหม่:'}
                                    </div>
                                    <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                                      {hourChoices.map((h) => {
                                        const activeHour = dayStart.cutoffHour === h;
                                        return (
                                          <button
                                            key={h}
                                            type="button"
                                            onClick={() => {
                                              onUpdateCustomDayStart({ mode: 'custom_hour', cutoffHour: h });
                                              onActionToast?.(
                                                isEn
                                                  ? `New day starts at 0${h}:00`
                                                  : `ตัดรอบวันใหม่เวลา 0${h}:00 น.`,
                                                isEn
                                                  ? `Late-night logs before 0${h}:00 count as yesterday.`
                                                  : `การบันทึกก่อน 0${h}:00 น. จะยังนับเป็นวันเมื่อวาน`
                                              );
                                            }}
                                            className={`min-h-[38px] px-2.5 rounded-xl text-xs font-mono-num font-semibold border whitespace-nowrap transition-colors ${
                                              activeHour
                                                ? 'bg-[#2F6B4F] text-white border-[#2F6B4F]'
                                                : 'bg-white dark:bg-[#101714] text-[#1A2620] dark:text-[#EDF2EE] border-black/12 dark:border-white/15 hover:border-[#2F6B4F]'
                                            }`}
                                          >
                                            {`0${h}:00`}
                                          </button>
                                        );
                                      })}
                                    </div>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })()}

                  <hr className="border-black/8 dark:border-white/10" />

                  {/* Customizable Daily Time Periods for Sister Greetings */}
                  {onUpdateTimePeriodSchedule && (() => {
                    const sched = normalizeTimePeriodSchedule(state.timePeriodSchedule);
                    const hourOptions = Array.from({ length: 24 }, (_, h) => h);
                    const fmtStart = (h: number) => `${String(h).padStart(2, '0')}:00`;
                    const fmtEnd = (nextStart: number) =>
                      `${String((nextStart + 23) % 24).padStart(2, '0')}:59`;

                    const rows: {
                      id: 'morning' | 'midday' | 'evening' | 'night';
                      labelTh: string;
                      labelEn: string;
                      startKey: keyof TimePeriodSchedule;
                      nextKey: keyof TimePeriodSchedule;
                      startVal: number;
                      endHourVal: number;
                      startMin: number;
                      startMax: number;
                      endMin: number;
                      endMax: number;
                      nextDayEnd?: boolean;
                    }[] = [
                      {
                        id: 'morning',
                        labelTh: 'ช่วงเช้า',
                        labelEn: 'Morning',
                        startKey: 'morningStart',
                        nextKey: 'middayStart',
                        startVal: sched.morningStart,
                        endHourVal: (sched.middayStart + 23) % 24,
                        startMin: 0,
                        startMax: Math.min(12, sched.middayStart - 1),
                        endMin: sched.morningStart,
                        endMax: sched.eveningStart - 2,
                      },
                      {
                        id: 'midday',
                        labelTh: 'ช่วงกลางวัน',
                        labelEn: 'Midday',
                        startKey: 'middayStart',
                        nextKey: 'eveningStart',
                        startVal: sched.middayStart,
                        endHourVal: (sched.eveningStart + 23) % 24,
                        startMin: sched.morningStart + 1,
                        startMax: sched.eveningStart - 1,
                        endMin: sched.middayStart,
                        endMax: sched.nightStart - 2,
                      },
                      {
                        id: 'evening',
                        labelTh: 'ช่วงเย็น',
                        labelEn: 'Evening',
                        startKey: 'eveningStart',
                        nextKey: 'nightStart',
                        startVal: sched.eveningStart,
                        endHourVal: (sched.nightStart + 23) % 24,
                        startMin: sched.middayStart + 1,
                        startMax: sched.nightStart - 1,
                        endMin: sched.eveningStart,
                        endMax: 22,
                      },
                      {
                        id: 'night',
                        labelTh: 'ก่อนนอน',
                        labelEn: 'Bedtime',
                        startKey: 'nightStart',
                        nextKey: 'morningStart',
                        startVal: sched.nightStart,
                        endHourVal: (sched.morningStart + 23) % 24,
                        startMin: sched.eveningStart + 1,
                        startMax: 23,
                        endMin: 0,
                        endMax: Math.min(11, sched.middayStart - 2),
                        nextDayEnd: true,
                      },
                    ];

                    const summaryText = isEn
                      ? `Morning ${fmtStart(sched.morningStart)} · Midday ${fmtStart(sched.middayStart)} · Evening ${fmtStart(sched.eveningStart)} · Bedtime ${fmtStart(sched.nightStart)}`
                      : `เช้า ${fmtStart(sched.morningStart)} · กลางวัน ${fmtStart(sched.middayStart)} · เย็น ${fmtStart(sched.eveningStart)} · ก่อนนอน ${fmtStart(sched.nightStart)}`;

                    return (
                      <div className="space-y-3">
                        <div className="space-y-2.5">
                          <div className="w-full min-w-0">
                            <div className="text-sm font-semibold flex items-center gap-1.5">
                              <Clock className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                              <span className="break-words">
                                {isEn
                                  ? 'Daily Greeting Time Periods'
                                  : 'ตั้งค่าช่วงเวลาทักทายของพี่สาว'}
                              </span>
                            </div>
                            <div className="text-xs text-[#5E6B63] dark:text-[#98A69D] mt-1 font-mono-num leading-relaxed break-words">
                              {summaryText}
                            </div>
                          </div>
                          <div>
                            <button
                              type="button"
                              aria-expanded={showGreetingSchedule}
                              onClick={() => setShowGreetingSchedule((prev) => !prev)}
                              className="min-h-[40px] px-3.5 rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-white/[0.04] text-xs font-semibold text-[#1A2620] dark:text-[#EDF2EE] hover:border-[#2F6B4F] hover:text-[#2F6B4F] dark:hover:text-[#7AC49D] inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
                            >
                              <span>
                                {showGreetingSchedule
                                  ? isEn
                                    ? 'Hide'
                                    : 'ซ่อน'
                                  : isEn
                                  ? 'Edit Times'
                                  : 'แก้ไขเวลา'}
                              </span>
                              <ChevronDown
                                className={`w-3.5 h-3.5 shrink-0 transition-transform ${
                                  showGreetingSchedule ? 'rotate-180' : ''
                                }`}
                              />
                            </button>
                          </div>
                        </div>

                        {showGreetingSchedule && (
                          <div className="space-y-3 pt-1">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] flex-1 min-w-[180px] leading-relaxed break-words">
                                {isEn
                                  ? 'Customize when Morning, Midday, Evening, and Bedtime start & end. After midnight, Sister gently checks in about staying up late.'
                                  : 'ปรับเวลาเริ่มและสิ้นสุดของแต่ละช่วงได้เอง (ช่วงหลังเที่ยงคืนถึงก่อนเช้า พี่สาวจะทักเรื่องนอนดึกด้วย)'}
                              </p>
                              <button
                                type="button"
                                onClick={() => {
                                  onUpdateTimePeriodSchedule({ ...DEFAULT_TIME_PERIOD_SCHEDULE });
                                  onActionToast?.(
                                    isEn ? 'Reset time periods to default' : 'คืนค่าช่วงเวลาเริ่มต้นแล้ว',
                                    '04:00 · 10:00 · 16:00 · 21:00'
                                  );
                                }}
                                className="min-h-[34px] px-2.5 rounded-xl border border-black/10 dark:border-white/15 text-[11px] font-medium text-[#5E6B63] dark:text-[#98A69D] hover:border-[#2F6B4F] hover:text-[#2F6B4F] inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                              >
                                <RotateCcw className="w-3 h-3 shrink-0" />
                                <span>{isEn ? 'Default' : 'ค่าเริ่มต้น'}</span>
                              </button>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              {rows.map((row) => (
                                <div
                                  key={row.id}
                                  className="rounded-2xl bg-[#FAF8F4] dark:bg-white/[0.04] border border-black/8 dark:border-white/10 p-3 space-y-2"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-semibold text-[#1A2620] dark:text-[#EDF2EE] flex-1 min-w-0 break-words">
                                      {isEn ? row.labelEn : row.labelTh}
                                    </span>
                                    <span className="text-[11px] font-mono-num text-[#2F6B4F] dark:text-[#7AC49D] font-medium shrink-0">
                                      {formatPeriodRangeLabel(
                                        row.startVal,
                                        row.id === 'night'
                                          ? sched.morningStart
                                          : sched[row.nextKey]
                                      )}
                                      {row.nextDayEnd ? (isEn ? ' (+1d)' : ' (วันถัดไป)') : ''}
                                    </span>
                                  </div>
                                  <div className="grid grid-cols-2 gap-2">
                                    <label className="block space-y-1">
                                      <span className="text-[10px] text-[#5E6B63] dark:text-[#98A69D]">
                                        {isEn ? 'Starts' : 'เวลาเริ่ม'}
                                      </span>
                                      <select
                                        value={row.startVal}
                                        onChange={(e) => {
                                          const val = Number(e.target.value);
                                          onUpdateTimePeriodSchedule({ [row.startKey]: val });
                                        }}
                                        className="w-full min-h-[36px] rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-2 text-xs font-mono-num"
                                      >
                                        {hourOptions
                                          .filter((h) => h >= row.startMin && h <= row.startMax)
                                          .map((h) => (
                                            <option key={h} value={h}>
                                              {fmtStart(h)}
                                            </option>
                                          ))}
                                      </select>
                                    </label>
                                    <label className="block space-y-1">
                                      <span className="text-[10px] text-[#5E6B63] dark:text-[#98A69D]">
                                        {isEn ? 'Ends' : 'เวลาสิ้นสุด'}
                                      </span>
                                      <select
                                        value={row.endHourVal}
                                        onChange={(e) => {
                                          const endH = Number(e.target.value);
                                          const nextStart = (endH + 1) % 24;
                                          onUpdateTimePeriodSchedule({ [row.nextKey]: nextStart });
                                        }}
                                        className="w-full min-h-[36px] rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-2 text-xs font-mono-num"
                                      >
                                        {hourOptions
                                          .filter((h) => h >= row.endMin && h <= row.endMax)
                                          .map((h) => (
                                            <option key={h} value={h}>
                                              {fmtEnd((h + 1) % 24)}
                                            </option>
                                          ))}
                                      </select>
                                    </label>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  <hr className="border-black/8 dark:border-white/10" />

                  {/* Master Phone Notification Toggle Switch (Android Local Notifications + Web Notification API) */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-4">
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-medium flex items-center gap-1.5">
                          <Bell className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                          <span className="break-words">
                            {isEn
                              ? 'Phone Notifications (Push / Local Notifications)'
                              : 'เปิด-ปิดการแจ้งเตือนบนโทรศัพท์ (Push / Local Notifications)'}
                          </span>
                        </div>
                        <div className="text-xs text-[#5E6B63] dark:text-[#98A69D] mt-0.5 leading-relaxed break-words">
                          {state.notificationsEnabled === false
                            ? isEn
                              ? 'All phone and scheduled notifications are off (pending queue cleared).'
                              : 'ปิดการแจ้งเตือนและยกเลิกคิวตั้งเวลาทั้งหมดแล้ว'
                            : isNativePhoneNotificationsSupported()
                            ? notifPermission === 'granted'
                              ? isEn
                                ? `Android Local Notifications active (alerts even when screen is off)${
                                    scheduledNotifCount !== null
                                      ? ` · ${scheduledNotifCount} scheduled`
                                      : ''
                                  }.`
                                : `เชื่อมต่อแจ้งเตือนบน Android แล้ว (เด้งเตือนได้แม้ปิดหน้าจอ)${
                                    scheduledNotifCount !== null
                                      ? ` · ตั้งคิวแล้ว ${scheduledNotifCount} รายการ`
                                      : ''
                                  }`
                              : isEn
                              ? 'Tap the switch or button below to allow Android system notifications.'
                              : 'แตะเปิดสวิตช์หรือปุ่มด้านล่างเพื่อขอสิทธิ์แจ้งเตือนจากระบบ Android'
                            : notifPermission === 'granted'
                            ? isEn
                              ? 'Web Notification API + In-App chime & vibration alerts are active.'
                              : 'เปิดแจ้งเตือนผ่านเบราว์เซอร์ (Web Notification) และเสียงกระดิ่งในแอปแล้ว'
                            : isEn
                            ? 'In-App alerts active. Allow notification permission for system banner alerts.'
                            : 'แจ้งเตือนในแอปเปิดอยู่ กดอนุญาตสิทธิ์เพื่อให้เด้งบนแถบแจ้งเตือนระบบ'}
                        </div>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        disabled={notifBusy}
                        aria-checked={state.notificationsEnabled !== false}
                        aria-label={
                          isEn
                            ? 'Toggle phone push and local notifications'
                            : 'เปิด-ปิดการแจ้งเตือนบนโทรศัพท์'
                        }
                        onClick={() => {
                          const nextEnabled = state.notificationsEnabled === false;
                          void handleToggleMasterPhoneNotifications(nextEnabled);
                        }}
                        className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F6B4F] disabled:opacity-60 ${
                          state.notificationsEnabled !== false
                            ? 'bg-[#2F6B4F]'
                            : 'bg-black/15 dark:bg-white/20'
                        }`}
                      >
                        <span
                          className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
                            state.notificationsEnabled !== false ? 'translate-x-6' : 'translate-x-1'
                          }`}
                        />
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={notifBusy}
                        data-senior-wrap-btn="true"
                        onClick={() => void handleRequestBrowserNotifications()}
                        className="min-h-[40px] px-3.5 rounded-xl bg-[#2F6B4F] text-white text-xs font-semibold shrink-0 inline-flex items-center gap-1.5 hover:bg-[#25573F] shadow-xs disabled:opacity-60"
                      >
                        <Bell className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {notifPermission === 'granted'
                            ? isEn
                              ? 'Send Test Notification'
                              : 'ทดสอบส่งการแจ้งเตือน'
                            : isEn
                            ? 'Allow Phone Notifications'
                            : 'ขอสิทธิ์แจ้งเตือนบนโทรศัพท์'}
                        </span>
                      </button>
                      <button
                        type="button"
                        data-senior-wrap-btn="true"
                        onClick={handleExportRemindersToIcs}
                        className="min-h-[40px] px-3.5 rounded-xl border border-black/12 dark:border-white/15 text-xs font-medium hover:border-[#2F6B4F] inline-flex items-center gap-1.5"
                      >
                        <Download className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                        <span>
                          {isEn ? 'Export Reminders (.ics)' : 'ส่งออกลงปฏิทินมือถือ (.ics)'}
                        </span>
                      </button>
                      <span
                        className={`text-[11px] font-medium px-2.5 py-1 rounded-full ${
                          notifPermission === 'granted'
                            ? 'bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent-dark-text)]'
                            : notifPermission === 'denied'
                            ? 'bg-rose-500/12 text-rose-700 dark:text-rose-300'
                            : 'bg-black/6 dark:bg-white/10 text-[#5E6B63] dark:text-[#98A69D]'
                        }`}
                      >
                        {notifPermission === 'granted'
                          ? isNativePhoneNotificationsSupported()
                            ? isEn
                              ? 'Android Allowed'
                              : 'Android อนุญาตแล้ว'
                            : isEn
                            ? 'Allowed'
                            : 'อนุญาตแล้ว'
                          : notifPermission === 'denied'
                          ? isEn
                            ? 'Blocked in Settings'
                            : 'ถูกปิดกั้นในระบบ'
                          : isEn
                          ? 'Not Enabled Yet'
                          : 'ยังไม่ได้อนุญาต'}
                      </span>
                    </div>

                    {/* Daily Scheduled PWA Reminders (Cat Feeding, Daily Tarot, Evening Summary) */}
                    {onUpdatePwaReminderSettings && state.notificationsEnabled !== false && (() => {
                      const pwaCfg: PwaReminderSettings = {
                        catFeedingEnabled: state.pwaReminderSettings?.catFeedingEnabled ?? true,
                        catFeedingTime: state.pwaReminderSettings?.catFeedingTime ?? '12:00',
                        dailyTarotEnabled: state.pwaReminderSettings?.dailyTarotEnabled ?? true,
                        dailyTarotTime: state.pwaReminderSettings?.dailyTarotTime ?? '08:30',
                        eveningSummaryEnabled: state.pwaReminderSettings?.eveningSummaryEnabled ?? true,
                        eveningSummaryTime: state.pwaReminderSettings?.eveningSummaryTime ?? '20:30',
                      };
                      const reminderRows: Array<{
                        key: 'catFeeding' | 'dailyTarot' | 'eveningSummary';
                        emoji: string;
                        title: string;
                        desc: string;
                        enabled: boolean;
                        time: string;
                        onToggle: (next: boolean) => void;
                        onTimeChange: (nextTime: string) => void;
                      }> = [
                        {
                          key: 'dailyTarot',
                          emoji: '🔮',
                          title: isEn ? 'Daily Tarot Reminder' : 'เตือนเปิดไพ่ประจำวัน',
                          desc: isEn
                            ? 'Remind if today’s tarot card has not been drawn yet'
                            : 'เตือนเมื่อยังไม่ได้เปิดไพ่ประจำวันของวันนี้',
                          enabled: pwaCfg.dailyTarotEnabled,
                          time: pwaCfg.dailyTarotTime,
                          onToggle: (v) => onUpdatePwaReminderSettings({ dailyTarotEnabled: v }),
                          onTimeChange: (t) => onUpdatePwaReminderSettings({ dailyTarotTime: t }),
                        },
                        {
                          key: 'catFeeding',
                          emoji: '🐟',
                          title: isEn ? 'Cat Feeding Reminder' : 'เตือนป้อนอาหารน้องแมว',
                          desc: isEn
                            ? 'Gentle alert to feed and pet your companion cats'
                            : 'เตือนแวะไปลูบหัวและป้อนขนมให้น้องแมวในบ้านแมว',
                          enabled: pwaCfg.catFeedingEnabled,
                          time: pwaCfg.catFeedingTime,
                          onToggle: (v) => onUpdatePwaReminderSettings({ catFeedingEnabled: v }),
                          onTimeChange: (t) => onUpdatePwaReminderSettings({ catFeedingTime: t }),
                        },
                        {
                          key: 'eveningSummary',
                          emoji: '🌙',
                          title: isEn ? 'Evening Goal Summary' : 'เตือนสรุปเป้าหมายช่วงค่ำ',
                          desc: isEn
                            ? 'Daily progress recap before winding down for bed'
                            : 'แจ้งยอดเป้าหมายที่ทำสำเร็จวันนี้ก่อนเข้านอน',
                          enabled: pwaCfg.eveningSummaryEnabled,
                          time: pwaCfg.eveningSummaryTime,
                          onToggle: (v) => onUpdatePwaReminderSettings({ eveningSummaryEnabled: v }),
                          onTimeChange: (t) => onUpdatePwaReminderSettings({ eveningSummaryTime: t }),
                        },
                      ];
                      return (
                        <div className="rounded-2xl bg-[#FAF8F4] dark:bg-[#111915] border border-black/8 dark:border-white/10 p-3.5 space-y-2.5">
                          <div className="text-xs font-semibold text-[#1A2620] dark:text-[#EDF2EE]">
                            {isEn
                              ? 'Daily Scheduled PWA Reminders'
                              : 'ตั้งเวลาการแจ้งเตือนประจำวัน (PWA Reminders)'}
                          </div>
                          <div className="space-y-2.5">
                            {reminderRows.map((row) => (
                              <div
                                key={row.key}
                                data-senior-reminder-card="true"
                                className="rounded-xl bg-white dark:bg-[#17211C] border border-black/6 dark:border-white/8 p-3 space-y-2.5"
                              >
                                {/* Top Row: Emoji Icon + Toggle Switch on top-right; Full-Width Title & Description below */}
                                <div className="space-y-2 w-full">
                                  <div
                                    data-no-elderly-wrap="true"
                                    className="flex flex-nowrap items-center justify-between gap-2 w-full"
                                  >
                                    <span
                                      className="w-9 h-9 rounded-xl bg-[#FAF8F4] dark:bg-white/6 flex items-center justify-center text-lg leading-none shrink-0"
                                      aria-hidden="true"
                                    >
                                      {row.emoji}
                                    </span>
                                    <button
                                      type="button"
                                      role="switch"
                                      aria-checked={row.enabled}
                                      aria-label={row.title}
                                      onClick={() => row.onToggle(!row.enabled)}
                                      className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                                        row.enabled ? 'bg-[#2F6B4F]' : 'bg-black/15 dark:bg-white/20'
                                      }`}
                                    >
                                      <span
                                        className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition-transform ${
                                          row.enabled ? 'translate-x-6' : 'translate-x-1'
                                        }`}
                                      />
                                    </button>
                                  </div>
                                  <div className="w-full space-y-0.5">
                                    <div className="text-sm font-semibold text-[#1A2620] dark:text-white w-full break-words leading-snug">
                                      {row.title}
                                    </div>
                                    <div className="text-xs text-[#5E6B63] dark:text-[#98A69D] w-full break-words leading-relaxed">
                                      {row.desc}
                                    </div>
                                  </div>
                                </div>

                                {/* Bottom Row: Dedicated Time Picker Bar */}
                                <div
                                  data-senior-reminder-time="true"
                                  className="flex items-center justify-between gap-2 pt-2 border-t border-black/6 dark:border-white/8"
                                >
                                  <span className="text-[11px] font-medium text-[#5E6B63] dark:text-[#98A69D] flex-1 min-w-0 break-words">
                                    {isEn ? 'Reminder time' : 'เวลาแจ้งเตือน'}
                                  </span>
                                  <TimePickerInput
                                    value={row.time}
                                    disabled={!row.enabled}
                                    language={isEn ? 'en' : 'th'}
                                    ariaLabel={row.title}
                                    onChange={(val) => {
                                      if (val) row.onTimeChange(val);
                                    }}
                                    className="h-9 px-2.5 rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#111915] text-xs font-mono-num font-medium text-[#1A2620] dark:text-white disabled:opacity-40 shrink-0"
                                  />
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })()}
                  </div>

                  {/* Period & Ovulation Tracking Master Switch */}
                  {onUpdatePeriodSettings && (
                    <>
                      <hr className="border-black/8 dark:border-white/10" />
                      <div className="flex items-center justify-between gap-4">
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-medium flex items-center gap-1.5">
                            <Droplets className="w-4 h-4 text-[#C4557A] dark:text-[#F08CAE] shrink-0" />
                            <span className="break-words">
                              {isEn
                                ? 'Show Period & Ovulation Tracking'
                                : 'แสดงการติดตามรอบเดือนและวันตกไข่'}
                            </span>
                          </div>
                          <div className="text-xs text-[#5E6B63] dark:text-[#98A69D] mt-0.5 leading-relaxed break-words">
                            {isEn
                              ? 'Display cycle predictions, colored dots on the Mood calendar, and assistant alerts. Turn off to hide permanently.'
                              : 'แสดงการพยากรณ์รอบเดือน จุดสีบนปฏิทินอารมณ์ และการแจ้งเตือนจากพี่สาว (ปิดถาวรได้หากไม่ใช้งาน)'}
                          </div>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={state.periodSettings?.enabled !== false}
                          aria-label={
                            isEn
                              ? 'Toggle period and ovulation tracking'
                              : 'เปิดหรือปิดการติดตามรอบเดือนและวันตกไข่'
                          }
                          onClick={() => {
                            const nextEnabled = state.periodSettings?.enabled === false;
                            onUpdatePeriodSettings({ enabled: nextEnabled });
                            const msg = nextEnabled
                              ? isEn
                                ? 'Period & ovulation tracking is now enabled.'
                                : 'เปิดแสดงการติดตามรอบเดือนและวันตกไข่แล้ว'
                              : isEn
                              ? 'Period & ovulation tracking hidden permanently across the app.'
                              : 'ปิดซ่อนการติดตามรอบเดือนและวันตกไข่ทั่วทั้งแอปแล้ว';
                            notify(msg);
                            onActionToast?.(
                              nextEnabled
                                ? isEn
                                  ? 'Period Tracking On'
                                  : 'เปิดติดตามรอบเดือนแล้ว'
                                : isEn
                                ? 'Period Tracking Off'
                                : 'ปิดติดตามรอบเดือนแล้ว',
                              msg
                            );
                          }}
                          className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F6B4F] ${
                            state.periodSettings?.enabled !== false
                              ? 'bg-[#C4557A]'
                              : 'bg-black/15 dark:bg-white/20'
                          }`}
                        >
                          <span
                            className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
                              state.periodSettings?.enabled !== false ? 'translate-x-6' : 'translate-x-1'
                            }`}
                          />
                        </button>
                      </div>
                    </>
                  )}

                  {/* Independent Health Check-in Toggles: Sleep & Steps */}
                  {(onSetTrackSleepEnabled || onSetTrackStepsEnabled) && (
                    <>
                      <hr className="border-black/8 dark:border-white/10" />
                      <div className="space-y-3">
                        <div>
                          <div className="text-sm font-semibold text-[#1A2620] dark:text-[#EDF2EE]">
                            {isEn
                              ? 'Daily Sister Health Check-ins'
                              : 'การบันทึกสุขภาพในหน้าต่างพี่สาว'}
                          </div>
                          <div className="text-xs text-[#5E6B63] dark:text-[#98A69D] mt-0.5 leading-relaxed">
                            {isEn
                              ? 'Toggle sleep or step logs independently — turn off any metric you do not track.'
                              : 'เลือกเปิด-ปิดการบันทึกเวลาการนอนและก้าวเดินแยกอิสระ หากไม่มีอุปกรณ์ติดตามสามารถปิดซ่อนได้ทันที'}
                          </div>
                        </div>

                        {onSetTrackSleepEnabled && (
                          <div className="flex items-center justify-between gap-4 rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 px-3.5 py-3">
                            <div className="min-w-0 flex-1">
                              <div className="text-sm font-semibold flex items-center gap-1.5 text-[#1A2620] dark:text-[#EDF2EE]">
                                <Moon className="w-4 h-4 text-[#5A59A8] dark:text-[#A8A7F0] shrink-0" />
                                <span className="break-words">{isEn ? 'Sleep Tracking' : 'บันทึกเวลาการนอน'}</span>
                              </div>
                              <div className="text-xs text-[#5E6B63] dark:text-[#98A69D] mt-0.5 break-words">
                                {isEn
                                  ? 'Show sleep hours input on the Morning card.'
                                  : 'แสดงช่องบันทึกชั่วโมงการนอนในการ์ดช่วงเช้า'}
                              </div>
                            </div>
                            <button
                              type="button"
                              role="switch"
                              aria-checked={state.trackSleepEnabled !== false}
                              aria-label={isEn ? 'Toggle sleep tracking' : 'เปิดหรือปิดการบันทึกเวลาการนอน'}
                              onClick={() => {
                                const next = state.trackSleepEnabled === false;
                                onSetTrackSleepEnabled(next);
                                const msg = next
                                  ? isEn
                                    ? 'Sleep tracking enabled in Morning card.'
                                    : 'เปิดแสดงช่องบันทึกเวลาการนอนช่วงเช้าแล้ว'
                                  : isEn
                                  ? 'Sleep tracking hidden from Morning card.'
                                  : 'ซ่อนช่องบันทึกเวลาการนอนจากหน้าต่างพี่สาวแล้ว';
                                notify(msg);
                                onActionToast?.(
                                  next
                                    ? isEn
                                      ? 'Sleep Tracking On'
                                      : 'เปิดบันทึกเวลาการนอนแล้ว'
                                    : isEn
                                    ? 'Sleep Tracking Off'
                                    : 'ปิดบันทึกเวลาการนอนแล้ว',
                                  msg
                                );
                              }}
                              className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F6B4F] ${
                                state.trackSleepEnabled !== false
                                  ? 'bg-[#2F6B4F]'
                                  : 'bg-black/15 dark:bg-white/20'
                              }`}
                            >
                              <span
                                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
                                  state.trackSleepEnabled !== false ? 'translate-x-6' : 'translate-x-1'
                                }`}
                              />
                            </button>
                          </div>
                        )}

                        {onSetTrackStepsEnabled && (
                          <div className="flex items-center justify-between gap-4 rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 px-3.5 py-3">
                            <div className="min-w-0 flex-1">
                              <div className="text-sm font-semibold flex items-center gap-1.5 text-[#1A2620] dark:text-[#EDF2EE]">
                                <Footprints className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                                <span className="break-words">{isEn ? 'Steps Tracking' : 'บันทึกก้าวเดิน'}</span>
                              </div>
                              <div className="text-xs text-[#5E6B63] dark:text-[#98A69D] mt-0.5 break-words">
                                {isEn
                                  ? 'Show daily steps log on the Bedtime card.'
                                  : 'แสดงช่องบันทึกจำนวนก้าวเดินประจำวันในการ์ดช่วงก่อนนอน'}
                              </div>
                            </div>
                            <button
                              type="button"
                              role="switch"
                              aria-checked={state.trackStepsEnabled !== false}
                              aria-label={isEn ? 'Toggle steps tracking' : 'เปิดหรือปิดการบันทึกก้าวเดิน'}
                              onClick={() => {
                                const next = state.trackStepsEnabled === false;
                                onSetTrackStepsEnabled(next);
                                const msg = next
                                  ? isEn
                                    ? 'Steps tracking enabled in Bedtime card.'
                                    : 'เปิดแสดงช่องบันทึกก้าวเดินช่วงก่อนนอนแล้ว'
                                  : isEn
                                  ? 'Steps tracking hidden from Bedtime card.'
                                  : 'ซ่อนช่องบันทึกก้าวเดินจากหน้าต่างพี่สาวแล้ว';
                                notify(msg);
                                onActionToast?.(
                                  next
                                    ? isEn
                                      ? 'Steps Tracking On'
                                      : 'เปิดบันทึกก้าวเดินแล้ว'
                                    : isEn
                                    ? 'Steps Tracking Off'
                                    : 'ปิดบันทึกก้าวเดินแล้ว',
                                  msg
                                );
                              }}
                              className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F6B4F] ${
                                state.trackStepsEnabled !== false
                                  ? 'bg-[#2F6B4F]'
                                  : 'bg-black/15 dark:bg-white/20'
                              }`}
                            >
                              <span
                                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
                                  state.trackStepsEnabled !== false ? 'translate-x-6' : 'translate-x-1'
                                }`}
                              />
                            </button>
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* SECTION 2: DASHBOARD WIDGET MANAGEMENT (EYE-ICON-ONLY TOGGLE) */}
              {activeTab === 'dashboard' && (
                <div className="space-y-4 bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-4 sm:p-6">
                  <div className="flex flex-wrap sm:flex-nowrap items-start justify-between gap-3">
                    <div className="flex-1 min-w-[180px]">
                      <h3 className="text-sm sm:text-base font-semibold break-words">
                        {isEn ? 'Customize Home Layout' : 'จัดลำดับและเปิด-ปิดมุมมองหน้าหลัก'}
                      </h3>
                      <DismissibleHint
                        storageKey="cattery_hint_settings_dashboard_layout"
                        dismissLabel={isEn ? 'Dismiss hint' : 'ปิดคำแนะนำ'}
                        className="mt-0.5"
                        text={
                          isEn
                            ? 'Use ↑ ↓ to reorder · Eye to toggle'
                            : 'กด ↑ ↓ เรียงลำดับ · แตะรูปตา ซ่อน/แสดง'
                        }
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onResetDashboardConfig();
                        notify(isEn ? 'Reset Home layout to default.' : 'คืนค่าลำดับหน้าหลักเริ่มต้นแล้ว');
                      }}
                      className="min-h-[36px] px-3 rounded-xl border border-black/10 dark:border-white/15 text-xs font-medium flex items-center gap-1 shrink-0"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>{isEn ? 'Reset' : 'ค่าเริ่มต้น'}</span>
                    </button>
                  </div>

                  <div className="space-y-2">
                    {normalizeDashboardWidgets(state.dashboardConfig).map((widget, idx, list) => {
                      const meta = WIDGET_LABELS[widget.id];
                      if (!meta) return null;
                      return (
                        <React.Fragment key={widget.id}>
                          {renderOrderableRow({
                            index: idx,
                            total: list.length,
                            title: isEn ? meta.en : meta.th,
                            visible: widget.visible,
                            onMoveUp: () => onMoveDashboardWidget(widget.id, 'up'),
                            onMoveDown: () => onMoveDashboardWidget(widget.id, 'down'),
                            onToggle: () => onToggleDashboardWidget(widget.id),
                          })}
                        </React.Fragment>
                      );
                    })}
                  </div>

                  {/* Feature Shortcuts Hub (Auto by Usage vs Manual Pick up to 5 + Fixed Slot 6 "More") */}
                  {(() => {
                    const periodEnabled = state.periodSettings?.enabled !== false;
                    const availableOptions = ALL_FEATURE_SHORTCUTS.filter(
                      (opt) => periodEnabled || opt.id !== 'period'
                    );
                    const availableMap = new Map(availableOptions.map((o) => [o.id, o]));
                    const autoTopIds = resolveTopFeatureShortcutIds({
                      periodEnabled,
                      prefs: { ...featureHubPrefs, mode: 'auto' },
                      counts: featureUsageCounts,
                    });
                    const selectedManualIds = featureHubPrefs.manualIds.filter((id) =>
                      availableMap.has(id)
                    );
                    const totalTrackedClicks = Object.values(featureUsageCounts).reduce(
                      (sum, n) => sum + (n || 0),
                      0
                    );

                    const handleSetMode = (mode: 'auto' | 'manual') => {
                      const next: FeatureHubPreferences = {
                        mode,
                        manualIds:
                          selectedManualIds.length > 0
                            ? selectedManualIds
                            : [...DEFAULT_TOP_SHORTCUT_IDS],
                      };
                      setFeatureHubPrefs(next);
                      saveFeatureHubPreferences(next);
                      notify(
                        mode === 'auto'
                          ? isEn
                            ? 'Feature Hub set to Auto by usage.'
                            : 'เปลี่ยนศูนย์รวมฟีเจอร์เป็นโหมดอัตโนมัติตามการใช้งานแล้ว'
                          : isEn
                          ? 'Feature Hub set to Custom selection.'
                          : 'เปลี่ยนศูนย์รวมฟีเจอร์เป็นโหมดเลือกเองแล้ว'
                      );
                    };

                    const handleToggleManualFeature = (id: FeatureShortcutId) => {
                      const exists = selectedManualIds.includes(id);
                      if (exists) {
                        if (selectedManualIds.length <= 1) {
                          notify(
                            isEn
                              ? 'Keep at least 1 shortcut selected.'
                              : 'ต้องเลือกไว้อย่างน้อย 1 เมนูค่ะ'
                          );
                          return;
                        }
                        const nextIds = selectedManualIds.filter((x) => x !== id);
                        const next: FeatureHubPreferences = {
                          mode: 'manual',
                          manualIds: nextIds,
                        };
                        setFeatureHubPrefs(next);
                        saveFeatureHubPreferences(next);
                        return;
                      }
                      if (selectedManualIds.length >= MAX_MANUAL_FEATURE_SHORTCUTS) {
                        notify(
                          isEn
                            ? `You can select up to ${MAX_MANUAL_FEATURE_SHORTCUTS} shortcuts (uncheck one first).`
                            : `เลือกได้สูงสุด ${MAX_MANUAL_FEATURE_SHORTCUTS} เมนู (แตะยกเลิกเมนูก่อนเพื่อเปลี่ยน)`
                        );
                        return;
                      }
                      const next: FeatureHubPreferences = {
                        mode: 'manual',
                        manualIds: [...selectedManualIds, id],
                      };
                      setFeatureHubPrefs(next);
                      saveFeatureHubPreferences(next);
                    };

                    return (
                      <div className="pt-4 mt-4 border-t border-black/8 dark:border-white/10 space-y-3.5">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <LayoutGrid className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                            <h4 className="text-sm sm:text-base font-semibold text-[#1A2620] dark:text-[#EDF2EE]">
                              {isEn ? 'Home Feature Shortcuts Hub' : 'ศูนย์รวมฟีเจอร์ (หน้าหลัก)'}
                            </h4>
                          </div>
                          <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] leading-relaxed">
                            {isEn
                              ? 'Shows 5 shortcut menus on Home plus "More" always fixed in slot 6.'
                              : 'แสดงเมนูลัด 5 ช่องบนหน้าหลัก และช่องที่ 6 เป็น "เพิ่มเติม" คงที่เสมอ'}
                          </p>
                        </div>

                        {/* Mode Toggle: Auto vs Manual */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => handleSetMode('auto')}
                            className={`min-h-[48px] px-3.5 py-2.5 rounded-2xl border text-left transition-colors flex items-start gap-2.5 ${
                              featureHubPrefs.mode === 'auto'
                                ? 'bg-[#2F6B4F]/10 dark:bg-[#7AC49D]/15 border-[#2F6B4F] dark:border-[#7AC49D] text-[#1A2620] dark:text-white'
                                : 'bg-[#FAF8F4] dark:bg-white/5 border-black/10 dark:border-white/10 text-[#5E6B63] dark:text-[#98A69D]'
                            }`}
                          >
                            <Sparkles
                              className={`w-4 h-4 mt-0.5 shrink-0 ${
                                featureHubPrefs.mode === 'auto'
                                  ? 'text-[#2F6B4F] dark:text-[#7AC49D]'
                                  : ''
                              }`}
                            />
                            <div className="min-w-0">
                              <div className="text-xs sm:text-sm font-semibold leading-snug">
                                {isEn ? 'Auto by usage' : 'อัตโนมัติตามการใช้งาน'}
                              </div>
                              <div className="text-[11px] opacity-80 leading-snug mt-0.5">
                                {isEn
                                  ? 'Top 5 most-used features'
                                  : 'จัด 5 เมนูที่ใช้บ่อยที่สุดให้เอง'}
                              </div>
                            </div>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleSetMode('manual')}
                            className={`min-h-[48px] px-3.5 py-2.5 rounded-2xl border text-left transition-colors flex items-start gap-2.5 ${
                              featureHubPrefs.mode === 'manual'
                                ? 'bg-[#2F6B4F]/10 dark:bg-[#7AC49D]/15 border-[#2F6B4F] dark:border-[#7AC49D] text-[#1A2620] dark:text-white'
                                : 'bg-[#FAF8F4] dark:bg-white/5 border-black/10 dark:border-white/10 text-[#5E6B63] dark:text-[#98A69D]'
                            }`}
                          >
                            <Check
                              className={`w-4 h-4 mt-0.5 shrink-0 ${
                                featureHubPrefs.mode === 'manual'
                                  ? 'text-[#2F6B4F] dark:text-[#7AC49D]'
                                  : ''
                              }`}
                            />
                            <div className="min-w-0">
                              <div className="text-xs sm:text-sm font-semibold leading-snug">
                                {isEn
                                  ? `Choose manually (max ${MAX_MANUAL_FEATURE_SHORTCUTS})`
                                  : `เลือกเอง (สูงสุด ${MAX_MANUAL_FEATURE_SHORTCUTS} เมนู)`}
                              </div>
                              <div className="text-[11px] opacity-80 leading-snug mt-0.5">
                                {isEn
                                  ? 'Pin your exact favorite shortcuts'
                                  : 'ปักหมุดเมนูที่ต้องการแสดงเอง'}
                              </div>
                            </div>
                          </button>
                        </div>

                        {featureHubPrefs.mode === 'auto' ? (
                          <div className="rounded-2xl bg-[#FAF8F4] dark:bg-white/[0.04] border border-black/8 dark:border-white/10 p-3.5 space-y-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-[#1A2620] dark:text-[#EDF2EE]">
                                {isEn ? 'Current top 5 on Home' : '5 เมนูที่แสดงบนหน้าหลักตอนนี้'}
                              </span>
                              {totalTrackedClicks > 0 && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    resetFeatureUsageCounts();
                                    setFeatureUsageCounts({});
                                    notify(
                                      isEn
                                        ? 'Shortcut usage stats reset.'
                                        : 'รีเซ็ตสถิติความถี่การเข้าใช้เมนูแล้ว'
                                    );
                                  }}
                                  className="text-[11px] font-medium text-[#5E6B63] dark:text-[#98A69D] hover:text-[#2F6B4F] dark:hover:text-[#7AC49D] inline-flex items-center gap-1"
                                >
                                  <RotateCcw className="w-3 h-3" />
                                  <span>{isEn ? 'Reset usage stats' : 'รีเซ็ตสถิติการใช้'}</span>
                                </button>
                              )}
                            </div>

                            <div className="flex flex-wrap gap-1.5">
                              {autoTopIds.map((id, idx) => {
                                const opt = availableMap.get(id);
                                if (!opt) return null;
                                const count = featureUsageCounts[id] || 0;
                                return (
                                  <span
                                    key={id}
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 text-xs font-medium text-[#1A2620] dark:text-[#EDF2EE]"
                                  >
                                    <span className="text-[10px] font-bold text-[#2F6B4F] dark:text-[#7AC49D]">
                                      {idx + 1}.
                                    </span>
                                    <span aria-hidden="true">{opt.emoji}</span>
                                    <span>{isEn ? opt.labelEn : opt.labelTh}</span>
                                    {count > 0 && (
                                      <span className="text-[10px] text-[#5E6B63] dark:text-[#98A69D]">
                                        ({count})
                                      </span>
                                    )}
                                  </span>
                                );
                              })}
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-black/5 dark:bg-white/10 text-xs font-medium text-[#5E6B63] dark:text-[#C5D1CA]">
                                <span className="text-[10px] font-bold">6.</span>
                                <span>{isEn ? 'More (fixed)' : 'เพิ่มเติม (คงที่)'}</span>
                              </span>
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-xs font-medium text-[#5E6B63] dark:text-[#98A69D]">
                                {isEn
                                  ? `Selected ${selectedManualIds.length}/${MAX_MANUAL_FEATURE_SHORTCUTS} · Slot 6 is always "More"`
                                  : `เลือกแล้ว ${selectedManualIds.length}/${MAX_MANUAL_FEATURE_SHORTCUTS} เมนู · ช่องที่ 6 เป็น "เพิ่มเติม" เสมอ`}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  const next: FeatureHubPreferences = {
                                    mode: 'manual',
                                    manualIds: [...DEFAULT_TOP_SHORTCUT_IDS],
                                  };
                                  setFeatureHubPrefs(next);
                                  saveFeatureHubPreferences(next);
                                  notify(
                                    isEn
                                      ? 'Restored default 5 shortcuts.'
                                      : 'คืนค่า 5 เมนูลัดเริ่มต้นแล้ว'
                                  );
                                }}
                                className="text-[11px] font-medium text-[#2F6B4F] dark:text-[#7AC49D] hover:underline inline-flex items-center gap-1"
                              >
                                <RotateCcw className="w-3 h-3" />
                                <span>{isEn ? 'Default 5' : 'ค่าเริ่มต้น 5 เมนู'}</span>
                              </button>
                            </div>

                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                              {availableOptions.map((opt) => {
                                const orderIdx = selectedManualIds.indexOf(opt.id);
                                const isPicked = orderIdx >= 0;
                                const isAtMax =
                                  !isPicked &&
                                  selectedManualIds.length >= MAX_MANUAL_FEATURE_SHORTCUTS;
                                return (
                                  <button
                                    key={opt.id}
                                    type="button"
                                    onClick={() => handleToggleManualFeature(opt.id)}
                                    className={`min-h-[44px] px-3 py-2 rounded-xl border text-left flex items-center justify-between gap-2 transition-colors ${
                                      isPicked
                                        ? 'bg-[#2F6B4F]/10 dark:bg-[#7AC49D]/15 border-[#2F6B4F] dark:border-[#7AC49D] text-[#1A2620] dark:text-white'
                                        : isAtMax
                                        ? 'bg-[#FAF8F4]/60 dark:bg-white/[0.02] border-black/8 dark:border-white/8 text-[#5E6B63]/65 dark:text-[#98A69D]/60'
                                        : 'bg-[#FAF8F4] dark:bg-white/5 border-black/10 dark:border-white/10 text-[#1A2620] dark:text-[#EDF2EE] hover:border-[#2F6B4F]/40'
                                    }`}
                                  >
                                    <span className="inline-flex items-center gap-1.5 min-w-0 text-xs font-semibold">
                                      <span aria-hidden="true" className="shrink-0">
                                        {opt.emoji}
                                      </span>
                                      <span className="truncate">
                                        {isEn ? opt.labelEn : opt.labelTh}
                                      </span>
                                    </span>
                                    <span
                                      className={`w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center shrink-0 ${
                                        isPicked
                                          ? 'bg-[#2F6B4F] text-white'
                                          : 'border border-black/15 dark:border-white/20'
                                      }`}
                                    >
                                      {isPicked ? orderIdx + 1 : ''}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>
              )}

              {/* SECTION 3: GOALS PAGE MANAGEMENT */}
              {activeTab === 'goals' && (
                <div className="space-y-4 bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-4 sm:p-6">
                  <div className="flex flex-wrap sm:flex-nowrap items-start justify-between gap-3">
                    <div className="flex-1 min-w-[180px]">
                      <h3 className="text-sm sm:text-base font-semibold break-words">
                        {isEn ? 'Customize Goals Page' : 'จัดการมุมมองหน้าเป้าหมาย'}
                      </h3>
                      <DismissibleHint
                        storageKey="cattery_hint_settings_goals_layout"
                        dismissLabel={isEn ? 'Dismiss hint' : 'ปิดคำแนะนำ'}
                        className="mt-0.5"
                        text={
                          isEn
                            ? 'Use ↑ ↓ to reorder · Eye to toggle'
                            : 'กด ↑ ↓ เรียงลำดับ · แตะรูปตา ซ่อน/แสดง'
                        }
                      />
                    </div>
                    {onResetGoalsConfig && (
                      <button
                        type="button"
                        onClick={() => {
                          onResetGoalsConfig();
                          notify(isEn ? 'Reset Goals page layout.' : 'คืนค่าเริ่มต้นหน้าเป้าหมายแล้ว');
                        }}
                        className="min-h-[36px] px-3 rounded-xl border border-black/10 dark:border-white/15 text-xs font-medium flex items-center gap-1 shrink-0"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>{isEn ? 'Reset' : 'ค่าเริ่มต้น'}</span>
                      </button>
                    )}
                  </div>

                  <div className="space-y-2">
                    {goalsSections.map((sec, idx) => {
                      const meta = GOALS_SECTION_LABELS[sec.id];
                      return (
                        <React.Fragment key={sec.id}>
                          {renderOrderableRow({
                            index: idx,
                            total: goalsSections.length,
                            title: isEn ? meta.en : meta.th,
                            visible: sec.visible,
                            onMoveUp: () => onMoveGoalsSection?.(sec.id, 'up'),
                            onMoveDown: () => onMoveGoalsSection?.(sec.id, 'down'),
                            onToggle: () => onToggleGoalsSection?.(sec.id),
                          })}
                        </React.Fragment>
                      );
                    })}
                  </div>

                  {/* Quick Goals Summary & Actions */}
                  <div className="pt-3 border-t border-black/8 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
                      {isEn
                        ? `Active Goals: ${state.goals.filter((g) => !g.trackingEnded).length} · Ended: ${state.goals.filter((g) => g.trackingEnded).length}`
                        : `กำลังติดตาม: ${state.goals.filter((g) => !g.trackingEnded).length} เป้าหมาย · จบแล้ว: ${state.goals.filter((g) => g.trackingEnded).length} เป้าหมาย`}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {onOpenNewGoal && (() => {
                        const atFreeGoalCap =
                          !isPro &&
                          countPersonalGoalsForQuota(state.goals, state.cats) >= FREE_MAX_GOALS;
                        return (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onOpenNewGoal();
                            }}
                            className={`min-h-[38px] px-3.5 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                              atFreeGoalCap
                                ? 'bg-[#FFF6E6] dark:bg-[#2B2314] border border-[#D99B38]/45 text-[#9A6012] dark:text-[#F0B45A] font-semibold'
                                : 'bg-[#2F6B4F] text-white'
                            }`}
                          >
                            {atFreeGoalCap ? (
                              <Lock className="w-3.5 h-3.5 shrink-0" />
                            ) : (
                              <Plus className="w-3.5 h-3.5 shrink-0" />
                            )}
                            <span>
                              {atFreeGoalCap
                                ? isEn
                                  ? `New Goal (${FREE_MAX_GOALS}/${FREE_MAX_GOALS} · Pro)`
                                  : `ตั้งเป้าหมายใหม่ (${FREE_MAX_GOALS}/${FREE_MAX_GOALS} · Pro)`
                                : isEn
                                ? 'New Goal'
                                : 'ตั้งเป้าหมายใหม่'}
                            </span>
                          </button>
                        );
                      })()}
                      {onNavigateTab && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onNavigateTab('goals');
                          }}
                          className="min-h-[38px] px-3.5 rounded-xl border border-black/12 dark:border-white/15 text-xs font-medium hover:border-[#2F6B4F]"
                        >
                          {isEn ? 'Open Goals Page' : 'ไปที่หน้าเป้าหมาย'}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* SECTION 4: JOURNAL / PLANNER PAGE MANAGEMENT */}
              {activeTab === 'planner' && (
                <div className="space-y-5">
                  {/* Default View & Daily Layout Sections */}
                  <div className="space-y-4 bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-4 sm:p-6">
                    <div className="flex flex-wrap sm:flex-nowrap items-start justify-between gap-3">
                      <div className="flex-1 min-w-[180px]">
                        <h3 className="text-sm sm:text-base font-semibold break-words">
                          {isEn ? 'Manage Journal Layout' : 'จัดการหน้าสมุดไดอารี่'}
                        </h3>
                        <DismissibleHint
                          storageKey="cattery_hint_settings_planner_layout"
                          dismissLabel={isEn ? 'Dismiss hint' : 'ปิดคำแนะนำ'}
                          className="mt-0.5"
                          text={
                            isEn
                              ? 'Use ↑ ↓ to reorder · Eye to toggle'
                              : 'กด ↑ ↓ เรียงลำดับ · แตะรูปตา ซ่อน/แสดง'
                          }
                        />
                      </div>
                      {onResetPlannerConfig && (
                        <button
                          type="button"
                          onClick={() => {
                            onResetPlannerConfig();
                            notify(isEn ? 'Reset Journal layout.' : 'คืนค่าเริ่มต้นหน้าสมุดไดอารี่แล้ว');
                          }}
                          className="min-h-[36px] px-3 rounded-xl border border-black/10 dark:border-white/15 text-xs font-medium flex items-center gap-1 shrink-0"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>{isEn ? 'Reset' : 'ค่าเริ่มต้น'}</span>
                        </button>
                      )}
                    </div>

                    {/* Default Opening Tab */}
                    <div className="space-y-2">
                      <div className="text-xs font-semibold text-[#1A2620] dark:text-[#EDF2EE]">
                        {isEn ? 'Default View When Opening Journal' : 'มุมมองเริ่มต้นเมื่อเปิดหน้าสมุดไดอารี่'}
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {(
                          [
                            { id: 'day', th: 'รายวัน (หลัก)', en: 'Daily View' },
                            { id: 'week', th: 'รายสัปดาห์', en: 'Weekly View' },
                            { id: 'month', th: 'ปฏิทินเดือน', en: 'Monthly Calendar' },
                            { id: 'notes', th: 'คลังของสะสม', en: 'Collections' },
                            { id: 'finance', th: 'การเงิน', en: 'Finance' },
                            {
                              id: 'mood',
                              th:
                                state.periodSettings?.enabled !== false
                                  ? 'อารมณ์ & รอบเดือน'
                                  : 'อารมณ์',
                              en:
                                state.periodSettings?.enabled !== false
                                  ? 'Mood & Cycle'
                                  : 'Mood',
                            },
                          ] as const
                        ).map((v) => {
                          const active = currentPlannerDefaultView === v.id;
                          return (
                            <button
                              key={v.id}
                              type="button"
                              onClick={() => {
                                onSetPlannerDefaultView?.(v.id);
                                notify(
                                  isEn
                                    ? `Default journal view set to ${v.en}.`
                                    : `ตั้งมุมมองเริ่มต้นสมุดไดอารี่เป็น "${v.th}" แล้ว`
                                );
                              }}
                              className={`min-h-[40px] px-3 rounded-xl border text-xs font-medium flex items-center justify-between gap-1.5 transition-colors ${
                                active
                                  ? 'border-[#2F6B4F] bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D]'
                                  : 'border-black/10 dark:border-white/15 bg-[#FAF8F4] dark:bg-white/5 hover:border-[#2F6B4F]/50'
                              }`}
                            >
                              <span className="truncate">{isEn ? v.en : v.th}</span>
                              {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <hr className="border-black/8 dark:border-white/10" />

                    {/* Daily Journal Sections Order & Eye Toggle */}
                    <div className="space-y-2">
                      <div className="text-xs font-semibold text-[#1A2620] dark:text-[#EDF2EE]">
                        {isEn ? 'Daily Journal Sections' : 'จัดลำดับและซ่อน-แสดงส่วนต่างๆ ในหน้ารายวัน'}
                      </div>
                      {plannerSections.map((sec, idx) => {
                        const meta = PLANNER_SECTION_LABELS[sec.id];
                        return (
                          <React.Fragment key={sec.id}>
                            {renderOrderableRow({
                              index: idx,
                              total: plannerSections.length,
                              title: isEn ? meta.en : meta.th,
                              visible: sec.visible,
                              onMoveUp: () => onMovePlannerSection?.(sec.id, 'up'),
                              onMoveDown: () => onMovePlannerSection?.(sec.id, 'down'),
                              onToggle: () => onTogglePlannerSection?.(sec.id),
                            })}
                          </React.Fragment>
                        );
                      })}
                    </div>
                  </div>

                  {/* Custom Note Folders Manager */}
                  {onAddCustomFolder && (
                    <div className="space-y-3 bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-4 sm:p-6">
                      <div>
                        <div className="text-sm font-semibold flex items-center gap-1.5">
                          <FolderPlus className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D]" />
                          <span>{isEn ? 'Manage Collection Folders' : 'จัดการโฟลเดอร์ในคลังของสะสม'}</span>
                        </div>
                        <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] mt-0.5">
                          {isEn
                            ? 'Add your own folders (e.g., Books, Recipes, Travel) or remove custom ones.'
                            : 'เพิ่มโฟลเดอร์ที่ต้องการเอง เช่น หนังสือที่อ่าน สูตรอาหาร ทริปเที่ยว หรือลบโฟลเดอร์ที่สร้างเพิ่มออก'}
                        </p>
                      </div>

                      <form onSubmit={handleAddFolderSubmit} className="flex gap-2">
                        <input
                          type="text"
                          value={newFolderName}
                          onChange={(e) => setNewFolderName(e.target.value)}
                          placeholder={
                            isEn ? 'e.g. Books, Recipes...' : 'เช่น หนังสือ, สูตรอาหาร...'
                          }
                          className="flex-1 min-w-0 min-h-[42px] rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-3.5 text-xs sm:text-sm"
                        />
                        <button
                          type="submit"
                          className="min-h-[42px] px-4 rounded-xl bg-[#2F6B4F] text-white text-xs font-medium shrink-0 hover:bg-[#25573F]"
                        >
                          {isEn ? 'Add' : 'เพิ่ม'}
                        </button>
                      </form>

                      <div className="flex flex-wrap gap-2">
                        {state.customFolders.map((folder) => {
                          const isProtected = folder === 'หน้าหลัก' || DEFAULT_NOTION_FOLDERS[0] === folder;
                          return (
                            <div
                              key={folder}
                              className="inline-flex items-center gap-1.5 pl-3 pr-2 py-1.5 rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 text-xs font-medium"
                            >
                              <span>{getFolderLabel(folder, state.language)}</span>
                              {!isProtected && onDeleteCustomFolder && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onDeleteCustomFolder(folder);
                                    notify(
                                      isEn
                                        ? `Removed folder "${folder}".`
                                        : `ลบโฟลเดอร์ "${folder}" แล้ว`
                                    );
                                  }}
                                  aria-label={isEn ? `Delete folder ${folder}` : `ลบโฟลเดอร์ ${folder}`}
                                  className="p-0.5 rounded-md text-[#5E6B63] hover:text-rose-600 hover:bg-rose-500/10"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* SECTION 5: EXTERNAL APP SYNC (ACCOUNT CLOUD BACKUP, GOOGLE DRIVE, CALENDAR, GMAIL, .ICS & HEALTH) */}
              {activeTab === 'sync' && (
                <div className="space-y-5">
                  {/* Account & Cross-Device Cloud Backup (Firebase Firestore — Primary) */}
                  <section className="rounded-3xl bg-gradient-to-br from-[#EDF6F0] via-white to-[#FAF8F4] dark:from-[#16281F] dark:via-[#17211C] dark:to-[#131C18] border-2 border-[#2F6B4F]/40 dark:border-[#7AC49D]/35 p-4 sm:p-5 space-y-4 shadow-sm">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        {cloudUser?.photoURL ? (
                          <img
                            src={cloudUser.photoURL}
                            alt={cloudUser.displayName}
                            referrerPolicy="no-referrer"
                            className="w-12 h-12 rounded-2xl object-cover border-2 border-white dark:border-[#17211C] shadow-xs shrink-0"
                          />
                        ) : (
                          <div className="w-12 h-12 rounded-2xl bg-[#2F6B4F]/14 text-[#2F6B4F] dark:text-[#7AC49D] flex items-center justify-center shrink-0">
                            <Cloud className="w-6 h-6" />
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-sm sm:text-base font-bold text-[#1A2620] dark:text-white leading-snug">
                              {isEn
                                ? 'Account & Cloud Backup'
                                : 'บัญชีผู้ใช้และการซิงก์ข้อมูล (Cloud Backup)'}
                            </h3>
                            {!isPro ? (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#FFF6E6] dark:bg-[#2B2314] border border-[#D99B38]/40 text-[#9A6012] dark:text-[#F0B45A]">
                                <Lock className="w-2.5 h-2.5" />
                                <span>Cattery Pro</span>
                              </span>
                            ) : (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#2F6B4F] text-white">
                                {isEn ? 'Primary Sync' : 'ซิงก์หลัก · แนะนำ'}
                              </span>
                            )}
                            <span
                              className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
                                isDemoMode
                                  ? 'bg-amber-500/20 text-amber-800 dark:text-amber-300'
                                  : !isOnline
                                  ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                                  : cloudUser
                                  ? 'bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent-dark-text)]'
                                  : 'bg-black/6 dark:bg-white/10 text-[#5E6B63] dark:text-[#98A69D]'
                              }`}
                            >
                              {isDemoMode
                                ? isEn
                                  ? 'Demo Mode · Cloud Sync Paused'
                                  : 'โหมดจำลอง · ระงับซิงก์ Cloud ชั่วคราว'
                                : !isOnline
                                ? isEn
                                  ? 'Offline Mode'
                                  : 'ออฟไลน์ · บันทึกในเครื่อง'
                                : cloudUser
                                ? isEn
                                  ? 'Real-Time Sync Active'
                                  : 'ซิงก์เรียลไทม์เปิดอยู่'
                                : isEn
                                ? 'Guest · This Device'
                                : 'บันทึกในเครื่อง'}
                            </span>
                          </div>
                          <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] mt-0.5 leading-relaxed">
                            {cloudUser ? (
                              <>
                                <span className="font-medium text-[#1A2620] dark:text-[#EDF2EE]">
                                  {cloudUser.displayName}
                                </span>{' '}
                                · {cloudUser.email}
                                <span className="block text-[11px] text-[#2F6B4F] dark:text-[#7AC49D] mt-0.5">
                                  {isEn
                                    ? 'Real-time Cloud Sync active across phone & tablet (all 24 cats, decor, goals, journal, tarot & coins).'
                                    : 'ซิงก์ข้อมูลผ่านระบบคลาวด์แบบเรียลไทม์ข้ามมือถือและแท็บเล็ตแล้ว (น้องแมวทั้ง 24 ตัว ของแต่งห้อง เป้าหมาย โน้ต ไพ่ และเหรียญ)'}
                                </span>
                              </>
                            ) : isEn ? (
                              'Currently using Guest Account (saved on this device). Sign in with Google to move your data to the cloud and sync in real time across phone, tablet & shared Family Park.'
                            ) : (
                              'ใช้งานบัญชีผู้เยี่ยมชม (บันทึกข้อมูลในเครื่องนี้อัตโนมัติ) อยู่ — เข้าสู่ระบบด้วย Google เพื่อย้ายข้อมูลขึ้นระบบคลาวด์และซิงก์แบบเรียลไทม์ข้ามมือถือ แท็บเล็ต และสวนส่วนกลางได้ทันที'
                            )}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Sync Status Strip */}
                    <div className="rounded-2xl bg-white/80 dark:bg-[#101714]/65 border border-black/6 dark:border-white/8 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        {!isOnline ? (
                          <WifiOff className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                        ) : (
                          <Clock className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                        )}
                        <span className="text-[#324039] dark:text-[#C5D1CA] font-medium truncate">
                          {!isOnline && cloudPendingOfflineSync
                            ? isEn
                              ? 'Pending offline edits — will auto-sync once online'
                              : 'มีข้อมูลใหม่รอซิงก์ — ระบบจะซิงก์ขึ้น Cloud อัตโนมัติเมื่อกลับมาออนไลน์'
                            : formatRelativeSyncTime(state.lastCloudSyncAt, isEn)}
                        </span>
                      </div>

                      {cloudUser && onToggleCloudAutoSync && (
                        <button
                          type="button"
                          onClick={() => {
                            if (!isPro) {
                              onRequestPro?.('sync');
                              return;
                            }
                            onToggleCloudAutoSync(!Boolean(state.cloudSyncEnabled));
                          }}
                          className={`min-h-[30px] px-2.5 rounded-xl text-[11px] font-semibold border transition-colors shrink-0 inline-flex items-center gap-1 ${
                            !isPro
                              ? 'bg-[#FFF6E6] dark:bg-[#2B2314] border-[#D99B38]/45 text-[#9A6012] dark:text-[#F0B45A]'
                              : state.cloudSyncEnabled
                              ? 'bg-[#2F6B4F]/12 border-[#2F6B4F]/35 text-[#2F6B4F] dark:text-[#8AD0AA]'
                              : 'bg-[#FAF8F4] dark:bg-white/5 border-black/10 dark:border-white/15 text-[#5E6B63] dark:text-[#98A69D]'
                          }`}
                        >
                          {!isPro && <Lock className="w-2.5 h-2.5 shrink-0" />}
                          <span>
                            {!isPro
                              ? isEn
                                ? 'Real-Time Sync · Pro'
                                : 'ซิงก์เรียลไทม์ · Pro'
                              : state.cloudSyncEnabled
                              ? isEn
                                ? 'Real-Time Sync: ON'
                                : 'ซิงก์เรียลไทม์: เปิด'
                              : isEn
                              ? 'Real-Time Sync: OFF'
                              : 'ซิงก์เรียลไทม์: ปิด'}
                          </span>
                        </button>
                      )}
                    </div>

                    {/* Action Buttons */}
                    <div className="flex flex-wrap items-center gap-2">
                      {!isPro ? (
                        <button
                          type="button"
                          onClick={() => onRequestPro?.('sync')}
                          className="min-h-[42px] px-4 rounded-xl bg-[#FFF6E6] dark:bg-[#2B2314] border border-[#D99B38]/45 text-[#9A6012] dark:text-[#F0B45A] hover:bg-[#FCEFD2] dark:hover:bg-[#352B19] text-xs font-semibold inline-flex items-center gap-2 shadow-xs transition-colors"
                        >
                          <Lock className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {isEn
                              ? 'Unlock Cloud Sync & Account Login (Cattery Pro)'
                              : 'ปลดล็อกการเชื่อมบัญชี & ซิงก์ Cloud (Cattery Pro)'}
                          </span>
                        </button>
                      ) : cloudUser ? (
                        <>
                          <button
                            type="button"
                            disabled={cloudSyncBusy || !isOnline}
                            onClick={() => onSyncCloudNow?.()}
                            className="min-h-[42px] px-4 rounded-xl bg-[#2F6B4F] text-white text-xs font-semibold hover:bg-[#25573F] disabled:opacity-50 inline-flex items-center gap-1.5 shadow-xs"
                          >
                            <RefreshCw className={`w-3.5 h-3.5 ${cloudSyncBusy ? 'animate-spin' : ''}`} />
                            <span>
                              {cloudSyncBusy
                                ? isEn
                                  ? 'Syncing...'
                                  : 'กำลังซิงก์ข้อมูล...'
                                : isEn
                                ? 'Sync Now'
                                : 'ซิงก์ข้อมูลเดี๋ยวนี้'}
                            </span>
                          </button>
                          <button
                            type="button"
                            disabled={cloudSyncBusy || !isOnline}
                            onClick={() => onPullCloudNow?.()}
                            className="min-h-[42px] px-3.5 rounded-xl border border-[#2F6B4F]/30 bg-white dark:bg-[#17211C] text-[#2F6B4F] dark:text-[#7AC49D] text-xs font-semibold hover:border-[#2F6B4F] disabled:opacity-50 inline-flex items-center gap-1.5"
                          >
                            <CloudDownload className="w-3.5 h-3.5" />
                            <span>{isEn ? 'Pull from Cloud' : 'ดึงข้อมูลจาก Cloud'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onSignOutCloud?.()}
                            className="min-h-[42px] px-3 rounded-xl border border-black/12 dark:border-white/15 text-[#5E6B63] dark:text-[#98A69D] hover:text-rose-600 hover:border-rose-400/40 text-xs font-medium inline-flex items-center gap-1.5 ml-auto"
                          >
                            <LogOut className="w-3.5 h-3.5" />
                            <span>{isEn ? 'Switch to Guest' : 'ออกจากระบบ (ใช้งานแบบไม่เข้าสู่ระบบ)'}</span>
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            disabled={cloudSyncBusy || !isOnline}
                            onClick={() => onSignInCloud?.()}
                            className="min-h-[42px] px-4 rounded-xl bg-[#2F6B4F] text-white text-xs font-semibold hover:bg-[#25573F] disabled:opacity-50 inline-flex items-center gap-2 shadow-xs"
                          >
                            <span className="w-4 h-4 rounded-full bg-white flex items-center justify-center shrink-0">
                              <svg className="w-3 h-3" viewBox="0 0 24 24" aria-hidden="true">
                                <path
                                  fill="#4285F4"
                                  d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                                />
                                <path
                                  fill="#34A853"
                                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
                                />
                                <path
                                  fill="#FBBC05"
                                  d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
                                />
                                <path
                                  fill="#EA4335"
                                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                                />
                              </svg>
                            </span>
                            <span>
                              {cloudSyncBusy
                                ? isEn
                                  ? 'Connecting Google...'
                                  : 'กำลังเชื่อมต่อ Google...'
                                : isEn
                                ? 'Continue with Google (Cloud Sync)'
                                : 'เข้าสู่ระบบด้วย Google (Continue with Google)'}
                            </span>
                          </button>
                        </>
                      )}
                    </div>

                    {cloudSyncError && (
                      <div
                        role="alert"
                        className="rounded-2xl bg-rose-500/10 border border-rose-500/30 px-3.5 py-2.5 text-xs text-rose-800 dark:text-rose-200 leading-relaxed break-words"
                      >
                        {cloudSyncError}
                      </div>
                    )}
                  </section>

                  {/* Unified Local File Backup (.json) + Optional Google Drive Backup */}
                  <div className="space-y-4 bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-4 sm:p-6">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <h3 className="text-sm sm:text-base font-semibold flex flex-wrap items-center gap-2 break-words">
                          <HardDrive className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                          <span>
                            {googleOAuthReady
                              ? isEn
                                ? 'File Backup (Google Drive / Local .json)'
                                : 'สำรองและกู้คืนไฟล์ (Google Drive / ลงเครื่อง .json)'
                              : isEn
                              ? 'Local File Backup & Restore (.json)'
                              : 'สำรองและกู้คืนไฟล์ลงเครื่อง (.json)'}
                          </span>
                          {!googleOAuthReady && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent-dark-text)]">
                              {isEn ? 'Free' : 'ฟรี'}
                            </span>
                          )}
                        </h3>
                        <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] mt-0.5 leading-relaxed">
                          {googleOAuthReady
                            ? isEn
                              ? 'Back up via Google Drive or save/restore a local .json file (with optional encryption).'
                              : 'สำรองขึ้น Google Drive หรือบันทึกและกู้คืนไฟล์ .json ลงเครื่อง / คลาวด์อื่น (เลือกตั้งรหัสผ่านเข้ารหัสได้)'
                            : isEn
                            ? 'Save or restore a complete .json backup file locally or share to iCloud, OneDrive, or Dropbox.'
                            : 'บันทึกหรือแชร์ไฟล์สำรอง .json ลงเครื่อง / คลาวด์อื่น และกู้คืนข้อมูลได้ตลอดเวลา'}
                        </p>
                      </div>
                    </div>

                    {googleOAuthReady && (
                      <>
                        {!isPro ? (
                          <div className="rounded-2xl bg-[#FFF9EC] dark:bg-[#2B2314]/80 border border-[#D99B38]/40 p-3.5 flex flex-wrap items-center justify-between gap-2.5">
                            <div className="flex items-center gap-2 text-xs text-[#9A6012] dark:text-[#F0B45A] font-medium">
                              <Lock className="w-4 h-4 shrink-0" />
                              <span>
                                {isEn
                                  ? 'Google Drive Backup & Restore is available in Cattery Pro'
                                  : 'สำรองและกู้คืนบน Google Drive สำหรับสมาชิก Cattery Pro'}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => onRequestPro?.('sync')}
                              className="min-h-[36px] px-3.5 rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                            >
                              <Crown className="w-3.5 h-3.5" />
                              <span>{isEn ? 'Upgrade Pro' : 'ปลดล็อก Pro'}</span>
                            </button>
                          </div>
                        ) : (
                          <>
                            {/* Sync Status Strip */}
                            <div className="rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 px-3.5 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2">
                              <span className="text-[#5E6B63] dark:text-[#98A69D]">
                                {driveConnectedEmail
                                  ? isEn
                                    ? `Google Account: ${driveConnectedEmail}`
                                    : `บัญชี Google: ${driveConnectedEmail}`
                                  : isEn
                                  ? 'Google Drive not signed in yet'
                                  : 'ยังไม่ได้เข้าสู่ระบบ Google Drive'}
                              </span>
                              <span className="font-mono-num font-medium text-[#1A2620] dark:text-white">
                                {state.lastDriveSyncAt
                                  ? isEn
                                    ? `Last backup: ${state.lastDriveSyncAt}`
                                    : `สำรองล่าสุด: ${state.lastDriveSyncAt}`
                                  : driveRemoteInfo?.modifiedTime
                                  ? isEn
                                    ? 'Drive backup found'
                                    : 'พบไฟล์สำรองบน Drive'
                                  : isEn
                                  ? 'Not backed up yet'
                                  : 'ยังไม่เคยสำรองขึ้น Drive'}
                              </span>
                            </div>

                            {/* Official Google Sign-In Button when not signed in */}
                            {!driveConnectedEmail && (
                              <button
                                type="button"
                                disabled={driveBusy}
                                onClick={handleSignInGoogleDrive}
                                className="w-full min-h-[46px] px-4 rounded-xl bg-white dark:bg-[#101714] border border-black/15 dark:border-white/20 hover:bg-[#FAF8F4] dark:hover:bg-white/5 text-[#1A2620] dark:text-white text-sm font-medium shadow-xs flex items-center justify-center gap-2 whitespace-nowrap disabled:opacity-55 transition-colors"
                              >
                                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                                  <path
                                    fill="#4285F4"
                                    d="M23.49 12.27c0-.79-.07-1.55-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65z"
                                  />
                                  <path
                                    fill="#34A853"
                                    d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24z"
                                  />
                                  <path
                                    fill="#FBBC05"
                                    d="M5.28 14.29A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.29v-3.1H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.39l4-3.1z"
                                  />
                                  <path
                                    fill="#EA4335"
                                    d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.61l4 3.1C6.23 6.87 8.88 4.76 12 4.76z"
                                  />
                                </svg>
                                <span>
                                  {driveBusy
                                    ? isEn
                                      ? 'Signing in...'
                                      : 'กำลังเชื่อมต่อ Google...'
                                    : isEn
                                    ? 'Sign in with Google Drive'
                                    : 'เชื่อมต่อ Google Drive'}
                                </span>
                              </button>
                            )}

                            {/* Google Drive Upload & Restore Controls */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              <button
                                type="button"
                                disabled={driveBusy}
                                onClick={handlePrepareDriveUpload}
                                className="min-h-[44px] px-4 rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-sm font-medium flex items-center justify-center gap-2 whitespace-nowrap disabled:opacity-55 transition-colors"
                              >
                                <CloudUpload className="w-4 h-4 shrink-0" />
                                <span>
                                  {driveBusy
                                    ? isEn
                                      ? 'Working...'
                                      : 'กำลังดำเนินการ...'
                                    : isEn
                                    ? 'Back Up to Drive'
                                    : 'สำรองขึ้น Drive'}
                                </span>
                              </button>
                              <button
                                type="button"
                                disabled={driveBusy}
                                onClick={handlePrepareDriveRestore}
                                className="min-h-[44px] px-4 rounded-xl border border-[#2F6B4F]/40 bg-[#2F6B4F]/8 hover:bg-[#2F6B4F]/15 text-[#2F6B4F] dark:text-[#7AC49D] text-sm font-medium flex items-center justify-center gap-2 whitespace-nowrap disabled:opacity-55 transition-colors"
                              >
                                <CloudDownload className="w-4 h-4 shrink-0" />
                                <span>
                                  {isEn ? 'Restore from Drive' : 'กู้คืนจาก Drive'}
                                </span>
                              </button>
                            </div>
                          </>
                        )}
                      </>
                    )}

                    {/* Unified Local File Backup & Optional Encryption (.json) — Always 100% Free */}
                    <div
                      className={
                        googleOAuthReady
                          ? 'pt-3 border-t border-black/8 dark:border-white/10 space-y-3'
                          : 'space-y-3'
                      }
                    >
                      {googleOAuthReady && (
                        <div className="text-xs font-semibold flex flex-wrap items-center gap-1.5 text-[#1A2620] dark:text-[#EDF2EE]">
                          <HardDrive className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D]" />
                          <span>
                            {isEn
                              ? 'Local File Backup & Restore (.json)'
                              : 'สำรองและกู้คืนไฟล์ลงเครื่อง (.json)'}
                          </span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent-dark-text)]">
                            {isEn ? 'Free' : 'ฟรี'}
                          </span>
                        </div>
                      )}

                      <div className="space-y-1.5">
                        <label
                          htmlFor="local-backup-passphrase"
                          className="block text-[11px] font-medium text-[#5E6B63] dark:text-[#98A69D] leading-relaxed"
                        >
                          {isEn
                            ? 'Backup Passphrase (Optional — leave blank for unencrypted backup)'
                            : 'ตั้งรหัสผ่านสำรองไฟล์ (ไม่บังคับ — เว้นว่างได้หากไม่ต้องการเข้ารหัส)'}
                        </label>
                        <input
                          id="local-backup-passphrase"
                          type="password"
                          value={backupPass}
                          onChange={(e) => setBackupPass(e.target.value)}
                          placeholder={
                            isEn
                              ? 'Backup passphrase'
                              : 'ตั้งรหัสผ่านไฟล์สำรอง'
                          }
                          className="w-full min-h-[44px] rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-3.5 text-xs sm:text-sm text-[#1A2620] dark:text-white placeholder:text-[#536159] dark:placeholder:text-[#A6B4AB]"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          disabled={backupBusy}
                          onClick={() => void handleUnifiedLocalBackupSave()}
                          className="min-h-[44px] px-4 rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-sm font-medium flex items-center justify-center gap-2 whitespace-nowrap disabled:opacity-60 transition-colors"
                        >
                          {backupBusy ? (
                            <RefreshCw className="w-4 h-4 shrink-0 animate-spin" />
                          ) : backupPass.trim().length > 0 ? (
                            <Lock className="w-4 h-4 shrink-0" />
                          ) : (
                            <Share2 className="w-4 h-4 shrink-0" />
                          )}
                          <span>
                            {backupBusy
                              ? isEn
                                ? 'Preparing Backup...'
                                : 'กำลังเตรียมไฟล์...'
                              : isEn
                              ? 'Save Backup (.json)'
                              : 'บันทึกไฟล์สำรอง (.json)'}
                          </span>
                        </button>
                        <label className="min-h-[44px] px-4 rounded-xl border border-black/15 dark:border-white/15 hover:border-[#2F6B4F] bg-white dark:bg-[#101714] text-[#1A2620] dark:text-white text-sm font-medium flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer transition-colors">
                          <Upload className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                          <span>
                            {isEn ? 'Restore File (.json)' : 'กู้คืนจากไฟล์ (.json)'}
                          </span>
                          <input
                            type="file"
                            accept=".json,application/json"
                            onChange={handleImportBackup}
                            className="hidden"
                          />
                        </label>
                      </div>
                    </div>
                  </div>

                  {/* Google Calendar & Multi-Account Gmail */}
                  <div className="space-y-4 bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-4 sm:p-6">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <h3 className="text-sm sm:text-base font-semibold flex flex-wrap items-center gap-2 break-words">
                          <Calendar className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D]" />
                          <span>
                            {isEn ? 'Google Calendar & Gmail Sync' : 'ซิงก์ Google Calendar & อีเมล'}
                          </span>
                          {!isPro ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#FFF6E6] dark:bg-[#2B2314] border border-[#D99B38]/40 text-[#9A6012] dark:text-[#F0B45A]">
                              <Lock className="w-2.5 h-2.5" />
                              <span>Cattery Pro</span>
                            </span>
                          ) : isCapacitorNativePlatform() ? (
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D]">
                              Native · Google Calendar
                            </span>
                          ) : googleOAuthReady ? (
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D]">
                              GIS · calendar.readonly
                            </span>
                          ) : null}
                        </h3>
                        <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] mt-0.5 leading-relaxed">
                          {isCapacitorNativePlatform()
                            ? isEn
                              ? 'Uses Android Native Google Sign-In (calendar.readonly & calendar.events) to sync your appointments directly into your Calendar and Daily Schedule.'
                              : 'เชื่อมต่อผ่านระบบ Native Google Sign-In (สิทธิ์ปฏิทิน Google Calendar) เพื่อดึงรายการนัดหมายของวันนี้และสัปดาห์นี้มาแสดงในหน้าปฏิทินและตารางประจำวันได้ทันที'
                            : googleOAuthReady
                            ? isEn
                              ? 'Uses Google Identity Services (calendar.readonly) to pull today’s and this week’s appointments directly into your Calendar and Daily Schedule.'
                              : 'เชื่อมต่อผ่าน Google Identity Services (สิทธิ์อ่านปฏิทิน calendar.readonly) เพื่อดึงรายการนัดหมายของวันนี้และสัปดาห์นี้มาแสดงในหน้าปฏิทินและตารางประจำวันได้ทันที'
                            : isEn
                            ? 'Connect work or personal Google accounts to bring calendar events and important emails into your journal.'
                            : 'เชื่อมต่อบัญชี Google (งาน / ส่วนตัว) เพื่อดึงตารางนัดหมายจาก Google Calendar และสรุปอีเมลเข้ามาในสมุดบันทึกอัตโนมัติ'}
                        </p>
                      </div>
                    </div>

                    {(() => {
                      const googleEvents = state.calendarEvents.filter(
                        (e) =>
                          e.source === 'google' &&
                          !isGoogleCalendarEventHidden(e, state.hiddenGoogleEventIds)
                      );
                      const todayGoogleCount = googleEvents.filter((e) => e.date === todayKey).length;
                      const weekEndKey = formatLocalDateKey(
                        new Date(Date.now() + 7 * 24 * 3600 * 1000)
                      );
                      const weekGoogleCount = googleEvents.filter(
                        (e) => e.date >= todayKey && e.date <= weekEndKey
                      ).length;
                      const hiddenGoogleCount = (state.hiddenGoogleEventIds || []).length;

                      return (
                        <div className="space-y-2">
                          <div className="rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 px-3.5 py-2.5 text-xs flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
                            <span className="text-[#5E6B63] dark:text-[#98A69D] whitespace-nowrap">
                              {isEn ? 'Synced calendar status' : 'สถานะปฏิทินที่ซิงก์แล้ว'}
                            </span>
                            <span className="font-mono-num tabular-nums font-semibold text-[#1A2620] dark:text-white flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                              {isEn ? (
                                <>
                                  <span className="whitespace-nowrap">Today: {todayGoogleCount}</span>
                                  <span aria-hidden="true">·</span>
                                  <span className="whitespace-nowrap">This week: {weekGoogleCount}</span>
                                  <span className="whitespace-nowrap">({googleEvents.length} total)</span>
                                </>
                              ) : (
                                <>
                                  <span className="whitespace-nowrap">วันนี้ {todayGoogleCount} นัด</span>
                                  <span aria-hidden="true">·</span>
                                  <span className="whitespace-nowrap">สัปดาห์นี้ {weekGoogleCount} นัด</span>
                                  <span className="whitespace-nowrap">(รวม {googleEvents.length})</span>
                                </>
                              )}
                            </span>
                          </div>

                          {hiddenGoogleCount > 0 && onRestoreHiddenGoogleEvents && (
                            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-amber-50/70 dark:bg-amber-500/10 border border-amber-200/70 dark:border-amber-500/25 px-3 py-2">
                              <span className="text-[11px] text-amber-900 dark:text-amber-200 inline-flex items-center gap-1.5 min-w-0">
                                <EyeOff className="w-3.5 h-3.5 shrink-0" />
                                <span className="truncate">
                                  {isEn
                                    ? `${hiddenGoogleCount} hidden event(s) in this app`
                                    : `ซ่อนนัดหมายไว้เฉพาะในแอปนี้ ${hiddenGoogleCount} รายการ`}
                                </span>
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  onRestoreHiddenGoogleEvents();
                                  const msg = isEn
                                    ? 'Restored hidden events. Tap "Sync Google Calendar" to bring them back.'
                                    : 'คืนค่านัดหมายที่ซ่อนไว้แล้ว กด "ซิงก์ Google Calendar" เพื่อดึงรายการกลับมาแสดง';
                                  notify(msg);
                                  onActionToast?.(
                                    isEn ? 'Hidden events restored' : 'คืนค่านัดหมายที่ซ่อนไว้แล้ว',
                                    isEn
                                      ? 'Sync Google Calendar to show them again'
                                      : 'กดซิงก์ Google Calendar เพื่อดึงรายการกลับมา'
                                  );
                                }}
                                className="min-h-[32px] px-2.5 rounded-lg bg-white dark:bg-[#17211C] border border-amber-300/80 dark:border-amber-500/35 text-[11px] font-semibold text-amber-800 dark:text-amber-200 hover:bg-amber-50 dark:hover:bg-amber-500/15 inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
                              >
                                <RotateCcw className="w-3 h-3 shrink-0" />
                                <span>
                                  {isEn
                                    ? `Restore hidden (${hiddenGoogleCount})`
                                    : `คืนค่านัดหมายที่ซ่อนไว้ (${hiddenGoogleCount} รายการ)`}
                                </span>
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })()}

                    <div className="space-y-2.5">
                      <button
                        type="button"
                        disabled={syncBusy}
                        onClick={() => void handleSyncGoogleCalendarOnly()}
                        className={`w-full min-h-[44px] px-4 rounded-xl text-sm font-medium flex items-center justify-center gap-2 whitespace-nowrap disabled:opacity-60 transition-colors ${
                          !isPro
                            ? 'bg-[#FFF6E6] dark:bg-[#2B2314] border border-[#D99B38]/45 text-[#9A6012] dark:text-[#F0B45A] hover:bg-[#FCEFD2] dark:hover:bg-[#352B19]'
                            : 'bg-[#2F6B4F] text-white hover:bg-[#25573F]'
                        }`}
                      >
                        {!isPro ? (
                          <Lock className="w-4 h-4 shrink-0" />
                        ) : (
                          <RefreshCw className={`w-4 h-4 shrink-0 ${syncBusy ? 'animate-spin' : ''}`} />
                        )}
                        <span>
                          {!isPro
                            ? isEn
                              ? 'Google Calendar Sync (Pro)'
                              : 'ซิงก์ Google Calendar (Pro)'
                            : syncBusy
                            ? isEn
                              ? 'Syncing Calendar...'
                              : 'กำลังซิงก์ปฏิทิน...'
                            : isEn
                            ? 'Sync Google Calendar'
                            : 'ซิงก์ Google Calendar'}
                        </span>
                      </button>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <button
                          type="button"
                          disabled={syncBusy}
                          onClick={() => handleConnectGoogleAccount('work')}
                          className="min-h-[42px] px-3.5 py-1.5 rounded-xl border border-black/12 dark:border-white/15 text-xs font-medium flex flex-col items-center justify-center gap-0.5 hover:border-[#2F6B4F] disabled:opacity-50"
                        >
                          <span className="inline-flex items-center justify-center gap-2 max-w-full">
                            {!isPro ? (
                              <Lock className="w-3.5 h-3.5 text-[#B5721A] dark:text-[#F0B45A] shrink-0" />
                            ) : (
                              <Briefcase className="w-3.5 h-3.5 text-amber-700 dark:text-amber-300 shrink-0" />
                            )}
                            <span className="truncate">
                              {!isPro
                                ? isEn
                                  ? 'Work Gmail (Pro)'
                                  : 'เชื่อมอีเมลงาน (Pro)'
                                : isEn
                                ? 'Connect Work Google'
                                : 'เชื่อมบัญชี Google (งาน)'}
                            </span>
                          </span>
                          {nativeCalendarEmails.work && (
                            <span className="text-[10px] font-normal text-[#2F6B4F] dark:text-[#7AC49D] truncate max-w-full">
                              {nativeCalendarEmails.work}
                            </span>
                          )}
                        </button>
                        <button
                          type="button"
                          disabled={syncBusy}
                          onClick={() => handleConnectGoogleAccount('personal')}
                          className="min-h-[42px] px-3.5 py-1.5 rounded-xl border border-black/12 dark:border-white/15 text-xs font-medium flex flex-col items-center justify-center gap-0.5 hover:border-[#2F6B4F] disabled:opacity-50"
                        >
                          <span className="inline-flex items-center justify-center gap-2 max-w-full">
                            {!isPro ? (
                              <Lock className="w-3.5 h-3.5 text-[#B5721A] dark:text-[#F0B45A] shrink-0" />
                            ) : (
                              <User className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                            )}
                            <span className="truncate">
                              {!isPro
                                ? isEn
                                  ? 'Personal Gmail (Pro)'
                                  : 'เชื่อมอีเมลส่วนตัว (Pro)'
                                : isEn
                                ? 'Connect Personal Google'
                                : 'เชื่อมบัญชี Google (ส่วนตัว)'}
                            </span>
                          </span>
                          {nativeCalendarEmails.personal && (
                            <span className="text-[10px] font-normal text-[#2F6B4F] dark:text-[#7AC49D] truncate max-w-full">
                              {nativeCalendarEmails.personal}
                            </span>
                          )}
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-2 pt-1">
                        <button
                          type="button"
                          onClick={handleExportAllCalendarIcs}
                          className="min-h-[40px] px-3 rounded-xl border border-black/12 dark:border-white/15 text-xs font-medium flex items-center justify-center gap-1.5 hover:border-[#2F6B4F]"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>{isEn ? 'Export .ics' : 'ส่งออกปฏิทิน .ics'}</span>
                        </button>
                        <label className="min-h-[40px] px-3 rounded-xl border border-black/12 dark:border-white/15 text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer hover:border-[#2F6B4F]">
                          <Upload className="w-3.5 h-3.5" />
                          <span>{isEn ? 'Import .ics' : 'นำเข้าปฏิทิน .ics'}</span>
                          <input
                            type="file"
                            accept=".ics,text/calendar,*/*"
                            onChange={handleImportCalendarIcs}
                            className="hidden"
                          />
                        </label>
                      </div>
                    </div>

                    {/* Connected Gmail Accounts List */}
                    {state.emailAccounts.length > 0 && (
                      <div className="pt-3 border-t border-black/8 dark:border-white/10 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 text-xs font-semibold min-w-0 flex-1">
                            <Mail className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                            <span className="break-words">{isEn ? 'Connected Accounts' : 'บัญชีอีเมลที่เชื่อมต่ออยู่'}</span>
                          </div>
                          <div className="flex gap-1 p-0.5 rounded-lg bg-[#FAF8F4] dark:bg-white/5 text-[11px] shrink-0">
                            {(
                              [
                                { id: 'all', label: isEn ? 'All' : 'ทั้งหมด' },
                                { id: 'work', label: isEn ? 'Work' : 'งาน' },
                                { id: 'personal', label: isEn ? 'Personal' : 'ส่วนตัว' },
                              ] as const
                            ).map((tabOpt) => (
                              <button
                                key={tabOpt.id}
                                type="button"
                                onClick={() => setActiveEmailTab(tabOpt.id)}
                                className={`px-2.5 py-1 rounded-md font-medium whitespace-nowrap ${
                                  activeEmailTab === tabOpt.id
                                    ? 'bg-white dark:bg-[#17211C] shadow-sm'
                                    : 'text-[#5E6B63]'
                                }`}
                              >
                                {tabOpt.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        {filteredEmails.map((acc) => (
                          <div
                            key={acc.id}
                            className="rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 p-3.5 space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <div className="text-xs sm:text-sm font-semibold truncate">
                                  {acc.email}
                                </div>
                                <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                                  {acc.role === 'work'
                                    ? isEn
                                      ? 'Work'
                                      : 'บัญชีงาน'
                                    : isEn
                                    ? 'Personal'
                                    : 'บัญชีส่วนตัว'}{' '}
                                  · {acc.lastSyncedAt} · {acc.unreadCount} unread
                                </div>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => handleRefreshAccount(acc)}
                                  aria-label={
                                    !isPro
                                      ? isEn
                                        ? 'Refresh account (Cattery Pro)'
                                        : 'ซิงก์บัญชีนี้ใหม่ (Cattery Pro)'
                                      : isEn
                                      ? 'Refresh account'
                                      : 'ซิงก์บัญชีนี้ใหม่'
                                  }
                                  title={
                                    !isPro
                                      ? isEn
                                        ? '🔒 Refresh account (Cattery Pro)'
                                        : '🔒 ซิงก์บัญชีนี้ใหม่ (Cattery Pro)'
                                      : isEn
                                      ? 'Refresh account'
                                      : 'ซิงก์บัญชีนี้ใหม่'
                                  }
                                  className={`min-h-[34px] min-w-[34px] rounded-lg flex items-center justify-center transition-colors ${
                                    !isPro
                                      ? 'bg-[#FFF6E6] dark:bg-[#2B2314] border border-[#D99B38]/40 text-[#9A6012] dark:text-[#F0B45A]'
                                      : 'hover:bg-black/5 dark:hover:bg-white/10'
                                  }`}
                                >
                                  {!isPro ? (
                                    <Lock className="w-3.5 h-3.5" />
                                  ) : (
                                    <RefreshCw className={`w-3.5 h-3.5 ${syncBusy ? 'animate-spin' : ''}`} />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onRemoveEmailAccount?.(acc.id)}
                                  aria-label={isEn ? 'Disconnect account' : 'ยกเลิกเชื่อมบัญชี'}
                                  className="min-h-[34px] min-w-[34px] rounded-lg hover:bg-rose-500/10 text-rose-600 flex items-center justify-center"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            {acc.messages.length > 0 && (
                              <div className="space-y-1.5 divide-y divide-black/6 dark:divide-white/8 pt-1">
                                {acc.messages.slice(0, 3).map((msg) => (
                                  <div key={msg.id} className="pt-1.5 first:pt-0 text-xs space-y-0.5">
                                    <div className="truncate font-medium">{msg.subject}</div>
                                    {onAddBuJoEntry && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          onAddBuJoEntry({
                                            date: todayKey,
                                            type: 'task',
                                            content: isEn
                                              ? `Reply email: ${msg.subject}`
                                              : `ตอบอีเมล: ${msg.subject}`,
                                            topic:
                                              acc.role === 'work'
                                                ? isEn
                                                  ? 'Work'
                                                  : 'งาน'
                                                : isEn
                                                ? 'Personal'
                                                : 'ส่วนตัว',
                                            folder: acc.role === 'work' ? 'งานและโปรเจกต์' : 'หน้าหลัก',
                                            dimension: acc.role === 'work' ? 'work' : 'relationships',
                                          });
                                          notify(
                                            isEn
                                              ? 'Added email as a task for today.'
                                              : 'เพิ่มอีเมลนี้เป็นงานของวันนี้แล้ว'
                                          );
                                        }}
                                        className="text-[11px] text-[#2F6B4F] dark:text-[#7AC49D] font-medium hover:underline"
                                      >
                                        + {isEn ? 'Add as task today' : 'เพิ่มเป็นงานวันนี้'}
                                      </button>
                                    )}
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Health Connect (Primary), Health Apps & Wearables Sync */}
                  {(() => {
                    const hd = state.healthData;
                    const totalDaysStored = Object.keys(hd?.recordsByDate || {}).length;
                    const { record: latestHealthRec, isToday: isHealthToday } =
                      getLatestHealthRecordForDate(hd, todayKey);
                    const lastHcSyncFormatted = formatHealthSyncTimestamp(hd?.lastSyncedAt, isEn);
                    const hcAutoSyncGoals = hd?.autoSyncGoals !== false;
                    const fitEnabled = Boolean(state.googleFitEnabled);
                    const lastFitTime = state.lastGoogleFitSyncAt
                      ? formatHealthSyncTimestamp(state.lastGoogleFitSyncAt, isEn)
                      : null;

                    return (
                      <div className="space-y-4 bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-4 sm:p-6">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex-1 min-w-0">
                            <h3 className="text-sm sm:text-base font-semibold flex flex-wrap items-center gap-2">
                              <HeartPulse className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                              <span className="break-words">
                                {isEn
                                  ? 'Health Connect (Health Hub)'
                                  : 'Health Connect (ศูนย์กลางสุขภาพ)'}
                              </span>
                              {!isPro ? (
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#FFF6E6] dark:bg-[#2B2314] border border-[#D99B38]/40 text-[#9A6012] dark:text-[#F0B45A]">
                                  <Lock className="w-2.5 h-2.5" />
                                  <span>Cattery Pro</span>
                                </span>
                              ) : Boolean(hd?.enabled || hd?.nativeAutoSyncEnabled) ? (
                                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent-dark-text)] border border-[var(--accent-border-subtle)] shrink-0">
                                  {isEn ? 'Active' : 'เปิดใช้งานอยู่'}
                                </span>
                              ) : null}
                            </h3>
                            <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] mt-0.5 leading-relaxed break-words">
                              {isEn
                                ? 'Automatically sync steps, sleep, and workouts.'
                                : 'ซิงก์ข้อมูลก้าวเดิน การนอน และการออกกำลังกายอัตโนมัติ'}
                            </p>
                          </div>

                          {onSetHealthConnectSettings && (
                            <button
                              type="button"
                              role="switch"
                              aria-checked={Boolean(isPro && (hd?.enabled || hd?.nativeAutoSyncEnabled))}
                              aria-label={
                                isEn
                                  ? 'Enable or disable Health Connect'
                                  : 'เปิดหรือปิดการเชื่อมต่อ Health Connect'
                              }
                              onClick={() => {
                                if (!isPro) {
                                  onRequestPro?.('sync');
                                  return;
                                }
                                const nextEnabled = !Boolean(
                                  hd?.enabled || hd?.nativeAutoSyncEnabled
                                );
                                onSetHealthConnectSettings({
                                  enabled: nextEnabled,
                                  autoSyncGoals: nextEnabled ? hd?.autoSyncGoals ?? true : false,
                                  nativeAutoSyncEnabled: nextEnabled
                                    ? hd?.nativeAutoSyncEnabled ?? false
                                    : false,
                                });
                                notify(
                                  nextEnabled
                                    ? isEn
                                      ? 'Health Connect enabled.'
                                      : 'เปิดใช้งาน Health Connect แล้ว'
                                    : isEn
                                    ? 'Health Connect disabled — cards hidden from Goals & Home.'
                                    : 'ปิดการซิงก์ Health Connect และซ่อนการ์ดออกจากหน้าเป้าหมายแล้ว'
                                );
                              }}
                              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-200 mt-0.5 ${
                                isPro && (hd?.enabled || hd?.nativeAutoSyncEnabled)
                                  ? 'bg-[#2F6B4F]'
                                  : 'bg-black/20 dark:bg-white/20'
                              }`}
                            >
                              <span
                                className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
                                  isPro && (hd?.enabled || hd?.nativeAutoSyncEnabled)
                                    ? 'translate-x-6'
                                    : 'translate-x-1'
                                }`}
                              />
                            </button>
                          )}
                        </div>

                        {!isPro && (
                          <div className="rounded-2xl bg-[#FFF9EC] dark:bg-[#2B2314]/80 border border-[#D99B38]/40 p-3.5 flex flex-wrap items-center justify-between gap-2.5">
                            <div className="flex items-center gap-2 text-xs text-[#9A6012] dark:text-[#F0B45A] font-medium">
                              <Lock className="w-4 h-4 shrink-0" />
                              <span>
                                {ENABLE_GOOGLE_FIT_UI
                                  ? isEn
                                    ? 'Health Connect, Google Fit & Smartwatch sync are Cattery Pro features'
                                    : 'การเชื่อมต่อ Health Connect, Google Fit และนาฬิกาอัจฉริยะ สำหรับสมาชิก Cattery Pro'
                                  : isEn
                                  ? 'Health Connect & Smartwatch sync are Cattery Pro features'
                                  : 'การเชื่อมต่อ Health Connect และนาฬิกาอัจฉริยะ สำหรับสมาชิก Cattery Pro'}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => onRequestPro?.('sync')}
                              className="min-h-[36px] px-3.5 rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                            >
                              <Crown className="w-3.5 h-3.5" />
                              <span>{isEn ? 'Upgrade Pro' : 'ปลดล็อก Pro'}</span>
                            </button>
                          </div>
                        )}

                        {/* Streamlined Health Connect Controls */}
                        <div className={`rounded-2xl bg-[var(--accent-tint)] dark:bg-[var(--accent-tint-dark)] border border-[var(--accent-border)] p-3.5 sm:p-4 space-y-3.5 ${!isPro ? 'opacity-70' : ''}`}>
                          {onSyncNativeHealthConnect && (
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                disabled={nativeHealthSyncBusy}
                                onClick={async () => {
                                  if (!isPro) {
                                    onRequestPro?.('sync');
                                    return;
                                  }
                                  const res = await onSyncNativeHealthConnect(true);
                                  let msg = res ? (isEn ? res.messageEn : res.messageTh) : '';
                                  if (
                                    hcAutoSyncGoals &&
                                    onSyncHealthConnectGoalsNow &&
                                    (!res?.ok || !res.records?.length)
                                  ) {
                                    const goalRes = onSyncHealthConnectGoalsNow(todayKey);
                                    if (goalRes.updatedGoalTitles.length > 0) {
                                      const goalMsg = isEn
                                        ? `Updated: ${goalRes.updatedGoalTitles.join(', ')}${goalRes.coinsEarned ? ` (+${goalRes.coinsEarned} coins)` : ''}`
                                        : `อัปเดตเป้า: ${goalRes.updatedGoalTitles.join(', ')}${goalRes.coinsEarned ? ` (+${goalRes.coinsEarned} เหรียญ)` : ''}`;
                                      msg = msg ? `${msg} · ${goalMsg}` : goalMsg;
                                      onActionToast?.(
                                        isEn ? 'Health Connect Synced' : 'ซิงก์จาก Health Connect แล้ว',
                                        goalMsg
                                      );
                                    }
                                  }
                                  if (msg) {
                                    notify(msg);
                                  }
                                }}
                                className={`flex-1 min-w-[200px] min-h-[44px] px-3.5 py-2 rounded-xl disabled:opacity-60 text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-xs transition-colors ${
                                  !isPro
                                    ? 'bg-[#FFF6E6] dark:bg-[#2B2314] border border-[#D99B38]/45 text-[#9A6012] dark:text-[#F0B45A] hover:bg-[#FCEFD2] dark:hover:bg-[#352B19]'
                                    : 'bg-[#2F6B4F] hover:bg-[#25573F] text-white'
                                }`}
                              >
                                {!isPro ? (
                                  <Lock className="w-4 h-4 shrink-0" />
                                ) : (
                                  <RefreshCw
                                    className={`w-4 h-4 shrink-0 ${
                                      nativeHealthSyncBusy ? 'animate-spin' : ''
                                    }`}
                                  />
                                )}
                                <span className="break-words text-left sm:text-center">
                                  {!isPro
                                    ? isEn
                                      ? 'Sync Health Connect Now (Pro)'
                                      : 'ซิงก์ Health Connect ตอนนี้ (Pro)'
                                    : nativeHealthSyncBusy
                                    ? isEn
                                      ? 'Syncing Health Connect...'
                                      : 'กำลังซิงก์จาก Health Connect...'
                                    : isEn
                                    ? 'Sync Health Connect Now (7 Days)'
                                    : 'ซิงก์ Health Connect ตอนนี้ (ย้อนหลัง 7 วัน)'}
                                </span>
                              </button>

                              {isAndroidNativeHealthConnect && (
                                <button
                                  type="button"
                                  onClick={() => void openNativeHealthConnectSettings()}
                                  className="min-h-[44px] px-3 rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#17211C] text-xs font-medium text-[#1A2620] dark:text-[#EDF2EE] hover:border-[#2F6B4F] shrink-0 whitespace-nowrap"
                                >
                                  {isEn ? 'Permissions' : 'ตั้งค่าสิทธิ์'}
                                </button>
                              )}
                            </div>
                          )}

                          {/* Sub-switches: Auto-Sync on App Launch & Auto-Update Health Goals */}
                          <div className="space-y-3 pt-1 border-t border-[#2F6B4F]/15">
                            {onSyncNativeHealthConnect && (
                              <div className="flex items-center justify-between gap-3 pt-2">
                                <div className="flex-1 min-w-0">
                                  <div className="text-xs font-semibold text-[#1A2620] dark:text-white flex flex-wrap items-center gap-1.5 break-words">
                                    <span>
                                      {isEn
                                        ? 'Auto-sync on app launch or resume'
                                        : 'ซิงก์อัตโนมัติเมื่อเปิดหรือกลับเข้าแอป'}
                                    </span>
                                    {!isPro && (
                                      <span className="inline-flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-[#FFF6E6] dark:bg-[#2B2314] border border-[#D99B38]/40 text-[#9A6012] dark:text-[#F0B45A] shrink-0">
                                        <Lock className="w-2.5 h-2.5" />
                                        <span>Pro</span>
                                      </span>
                                    )}
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  role="switch"
                                  aria-checked={Boolean(isPro && hd?.nativeAutoSyncEnabled)}
                                  aria-label={
                                    isEn
                                      ? 'Toggle automatic Health Connect sync on app launch and resume'
                                      : 'เปิดหรือปิดการซิงก์ Health Connect อัตโนมัติเมื่อเปิดแอป'
                                  }
                                  onClick={async () => {
                                    if (!isPro) {
                                      onRequestPro?.('sync');
                                      return;
                                    }
                                    const next = !hd?.nativeAutoSyncEnabled;
                                    onSetHealthConnectSettings?.({
                                      nativeAutoSyncEnabled: next,
                                      enabled: next ? true : hd?.enabled,
                                    });
                                    if (next && isAndroidNativeHealthConnect) {
                                      const res = await onSyncNativeHealthConnect(true);
                                      if (res) {
                                        notify(isEn ? res.messageEn : res.messageTh);
                                      }
                                    } else {
                                      notify(
                                        next
                                          ? isEn
                                            ? 'Auto-sync enabled for Android Health Connect.'
                                            : 'เปิดซิงก์อัตโนมัติจาก Health Connect แล้ว'
                                          : isEn
                                          ? 'Background auto-sync paused.'
                                          : 'ปิดการซิงก์อัตโนมัติชั่วคราวแล้ว'
                                      );
                                    }
                                  }}
                                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-200 ${
                                    isPro && hd?.nativeAutoSyncEnabled
                                      ? 'bg-[#2F6B4F]'
                                      : 'bg-black/20 dark:bg-white/20'
                                  }`}
                                >
                                  <span
                                    className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
                                      isPro && hd?.nativeAutoSyncEnabled ? 'translate-x-6' : 'translate-x-1'
                                    }`}
                                  />
                                </button>
                              </div>
                            )}

                            <div className="flex items-start justify-between gap-3 pt-2 border-t border-[#2F6B4F]/10">
                              <div className="flex-1 min-w-0">
                                <div className="text-xs font-semibold text-[#1A2620] dark:text-white flex flex-wrap items-center gap-1.5 break-words">
                                  <span>
                                    {isEn
                                      ? 'Auto-update health goals'
                                      : 'อัปเดตเป้าหมายสุขภาพอัตโนมัติ'}
                                  </span>
                                  {!isPro && (
                                    <span className="inline-flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-[#FFF6E6] dark:bg-[#2B2314] border border-[#D99B38]/40 text-[#9A6012] dark:text-[#F0B45A] shrink-0">
                                      <Lock className="w-2.5 h-2.5" />
                                      <span>Pro</span>
                                    </span>
                                  )}
                                </div>
                                <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] leading-snug break-words mt-0.5">
                                  {isEn
                                    ? 'Updates steps & sleep progress bars and earns reward coins automatically.'
                                    : 'อัปเดตหลอดความคืบหน้าก้าวเดิน การนอน และรับเหรียญรางวัลอัตโนมัติ'}
                                </p>
                              </div>
                              <button
                                type="button"
                                role="switch"
                                aria-checked={Boolean(isPro && hcAutoSyncGoals)}
                                aria-label={
                                  isEn
                                    ? 'Toggle Health Connect auto goal sync'
                                    : 'เปิด/ปิดการซิงก์ Health Connect เข้าเป้าหมายอัตโนมัติ'
                                }
                                onClick={() => {
                                  if (!isPro) {
                                    onRequestPro?.('sync');
                                    return;
                                  }
                                  const next = !hcAutoSyncGoals;
                                  onSetHealthConnectSettings?.({ autoSyncGoals: next });
                                  if (next && latestHealthRec) {
                                    onSyncHealthConnectGoalsNow?.(todayKey);
                                  }
                                }}
                                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-200 mt-0.5 ${
                                  isPro && hcAutoSyncGoals ? 'bg-[#2F6B4F]' : 'bg-black/20 dark:bg-white/20'
                                }`}
                              >
                                <span
                                  className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
                                    isPro && hcAutoSyncGoals ? 'translate-x-6' : 'translate-x-1'
                                  }`}
                                />
                              </button>
                            </div>
                          </div>

                          {/* Synced Health Summary Snapshot (Steps, Sleep, Workouts) */}
                          {latestHealthRec && (
                            <div className="rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-3 space-y-2.5">
                              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                                <span className="inline-flex items-center gap-1.5 font-semibold text-[#2F6B4F] dark:text-[#7AC49D] min-w-0">
                                  <Check className="w-3.5 h-3.5 shrink-0" />
                                  <span className="break-words">
                                    {hd?.lastSyncMode === 'native_android'
                                      ? isEn
                                        ? 'Auto-synced from Health Connect'
                                        : 'ซิงก์อัตโนมัติจาก Health Connect'
                                      : isEn
                                      ? `Synced from ${latestHealthRec.source || 'Health Connect'}`
                                      : `ซิงก์จาก ${latestHealthRec.source || 'Health Connect'}`}
                                    {lastHcSyncFormatted ? ` · ${lastHcSyncFormatted}` : ''}
                                  </span>
                                </span>
                                <span className="text-[10px] font-mono-num text-[#5E6B63] dark:text-[#98A69D]">
                                  {isHealthToday
                                    ? isEn
                                      ? 'Today'
                                      : 'ข้อมูลวันนี้'
                                    : latestHealthRec.date}
                                  {totalDaysStored > 1
                                    ? isEn
                                      ? ` · ${totalDaysStored}d history`
                                      : ` · เก็บย้อนหลัง ${totalDaysStored} วัน`
                                    : ''}
                                </span>
                              </div>

                              <div
                                data-senior-single-col="true"
                                data-senior-health-stats="true"
                                className="grid grid-cols-3 gap-2"
                              >
                                <div className="rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/6 dark:border-white/8 p-2.5 text-center">
                                  <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] whitespace-nowrap">
                                    👟 {isEn ? 'Steps' : 'ก้าวเดิน'}
                                  </div>
                                  <div className="text-xs sm:text-sm font-bold font-mono-num text-[#1A2620] dark:text-white mt-0.5 whitespace-nowrap">
                                    {latestHealthRec.steps !== undefined
                                      ? latestHealthRec.steps.toLocaleString(isEn ? 'en-US' : 'th-TH')
                                      : '—'}
                                  </div>
                                </div>
                                <div className="rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/6 dark:border-white/8 p-2.5 text-center">
                                  <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] whitespace-nowrap">
                                    😴 {isEn ? 'Sleep' : 'การนอน'}
                                  </div>
                                  <div className="text-xs sm:text-sm font-bold font-mono-num text-[#1A2620] dark:text-white mt-0.5 whitespace-nowrap">
                                    {(() => {
                                      const latestSleepMins = resolveSleepMinutes(latestHealthRec);
                                      return latestSleepMins !== null
                                        ? formatSleepDuration(latestSleepMins, isEn)
                                        : '—';
                                    })()}
                                  </div>
                                </div>
                                <div className="rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/6 dark:border-white/8 p-2.5 text-center">
                                  <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] whitespace-nowrap">
                                    🏃 {isEn ? 'Workout' : 'ออกกำลังกาย'}
                                  </div>
                                  <div className="text-xs sm:text-sm font-bold font-mono-num text-[#1A2620] dark:text-white mt-0.5 whitespace-nowrap">
                                    {latestHealthRec.workoutMinutes !== undefined
                                      ? `${latestHealthRec.workoutMinutes} ${isEn ? 'm' : 'น.'}`
                                      : '—'}
                                  </div>
                                </div>
                              </div>

                              <div className="text-[10px] text-[#5E6B63] dark:text-[#98A69D] flex items-center gap-1">
                                <ShieldCheck className="w-3 h-3 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                                <span>
                                  {isEn
                                    ? 'Raw Health Connect data stays on this device only'
                                    : 'ข้อมูลสุขภาพดิบเก็บเฉพาะในเครื่องตามนโยบาย Google Play'}
                                </span>
                              </div>
                            </div>
                          )}

                          {/* Web / iPad / Manual File Upload Button (.zip, .json, .csv, .xml) */}
                          <div className="pt-1 border-t border-[#2F6B4F]/15 space-y-1.5">
                            {!isPro ? (
                              <button
                                type="button"
                                onClick={() => onRequestPro?.('sync')}
                                className="w-full min-h-[44px] px-4 rounded-xl border border-[#D99B38]/45 bg-[#FFF9EC] dark:bg-[#2B2314] text-[#9A6012] dark:text-[#F0B45A] text-sm font-semibold flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer transition-colors"
                              >
                                <Lock className="w-4 h-4 shrink-0" />
                                <span>
                                  {isEn ? 'Import Health File (Pro)' : 'นำเข้าไฟล์สุขภาพ (Pro)'}
                                </span>
                              </button>
                            ) : (
                              <label className="w-full min-h-[44px] px-4 rounded-xl border border-[#2F6B4F]/35 bg-white dark:bg-[#17211C] hover:bg-[#2F6B4F]/8 text-[#2F6B4F] dark:text-[#7AC49D] text-sm font-medium flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer transition-colors">
                                <Upload className="w-4 h-4 shrink-0" />
                                <span>
                                  {isEn ? 'Import Health File' : 'นำเข้าไฟล์สุขภาพ'}
                                </span>
                                <input
                                  type="file"
                                  accept=".zip,.json,.csv,.xml,.txt,*/*"
                                  onChange={handleHealthFileSync}
                                  className="hidden"
                                />
                              </label>
                            )}
                            <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] leading-snug break-words">
                              {isEn
                                ? 'Supports exports from Health Connect, Huawei, Samsung & Apple Health.'
                                : 'รองรับไฟล์จาก Health Connect, Huawei, Samsung และ Apple Health'}
                            </p>
                          </div>
                        </div>

                        {/* SECONDARY / FALLBACK OPTIONS: Google Fit (compact) & Bluetooth Watch */}
                        <div className="space-y-2.5 pt-1">
                          <div className="text-[11px] font-semibold text-[#5E6B63] dark:text-[#98A69D]">
                            {isEn ? 'Secondary / Fallback Options' : 'ตัวเลือกสำรองเพิ่มเติม'}
                          </div>

                          {ENABLE_GOOGLE_FIT_UI &&
                            googleOAuthReady &&
                            onSetGoogleFitEnabled &&
                            onSyncGoogleFitNow && (
                            <div className="rounded-2xl bg-[#FAF8F4] dark:bg-white/[0.03] border border-black/8 dark:border-white/10 p-3 space-y-2.5">
                              <div className="flex items-start justify-between gap-3">
                                <div className="flex-1 min-w-0 space-y-0.5">
                                  <div className="text-xs font-semibold text-[#1A2620] dark:text-white flex flex-wrap items-center gap-1.5">
                                    <span className="break-words">
                                      {isEn ? 'Google Fit (Legacy Fallback)' : 'Google Fit (ตัวเลือกสำรอง)'}
                                    </span>
                                    {!isPro && (
                                      <span className="inline-flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-[#FFF6E6] dark:bg-[#2B2314] border border-[#D99B38]/40 text-[#9A6012] dark:text-[#F0B45A] shrink-0">
                                        <Lock className="w-2.5 h-2.5" />
                                        <span>Pro</span>
                                      </span>
                                    )}
                                    <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-black/6 dark:bg-white/10 text-[#5E6B63] dark:text-[#98A69D] shrink-0">
                                      {isEn ? 'Optional' : 'สำรอง'}
                                    </span>
                                  </div>
                                  <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] leading-snug break-words">
                                    {fitEnabled
                                      ? isEn
                                        ? `Active · Syncs every 30 min${lastFitTime ? ` · Last: ${lastFitTime}` : ''}`
                                        : `เปิดใช้อยู่ · ซิงก์ทุก 30 นาที${lastFitTime ? ` · ล่าสุด ${lastFitTime}` : ''}`
                                      : isEn
                                      ? 'Optional fallback if you still sync via Google Fit API.'
                                      : 'ทางเลือกสำรองหากยังใช้งานบัญชี Google Fit เดิมอยู่'}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  role="switch"
                                  aria-checked={Boolean(isPro && fitEnabled)}
                                  aria-label={
                                    isEn
                                      ? 'Toggle Google Fit fallback sync'
                                      : 'เปิด/ปิดตัวเลือกสำรอง Google Fit'
                                  }
                                  disabled={googleFitSyncBusy}
                                  onClick={async () => {
                                    if (!isPro) {
                                      onRequestPro?.('sync');
                                      return;
                                    }
                                    if (!fitEnabled) {
                                      onSetGoogleFitEnabled(true);
                                      await onSyncGoogleFitNow(true);
                                    } else {
                                      onSetGoogleFitEnabled(false);
                                      onActionToast?.(
                                        isEn ? 'Google Fit paused' : 'ปิดตัวเลือกสำรอง Google Fit แล้ว'
                                      );
                                    }
                                  }}
                                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-200 ${
                                    isPro && fitEnabled ? 'bg-[#2F6B4F]' : 'bg-black/20 dark:bg-white/20'
                                  }`}
                                >
                                  <span
                                    className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
                                      isPro && fitEnabled ? 'translate-x-6' : 'translate-x-1'
                                    }`}
                                  />
                                </button>
                              </div>

                              {isPro && fitEnabled && (
                                <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-black/6 dark:border-white/8">
                                  <button
                                    type="button"
                                    disabled={googleFitSyncBusy}
                                    onClick={() => onSyncGoogleFitNow(false)}
                                    className="min-h-[32px] px-2.5 rounded-lg bg-[#2F6B4F] hover:bg-[#25573F] disabled:opacity-50 text-white text-[11px] font-semibold inline-flex items-center gap-1"
                                  >
                                    <RefreshCw
                                      className={`w-3 h-3 ${googleFitSyncBusy ? 'animate-spin' : ''}`}
                                    />
                                    <span>{isEn ? 'Sync Fit' : 'ซิงก์ Fit'}</span>
                                  </button>
                                  <button
                                    type="button"
                                    disabled={googleFitSyncBusy}
                                    onClick={() => onSyncGoogleFitNow(true)}
                                    className="min-h-[32px] px-2.5 rounded-lg border border-black/12 dark:border-white/15 bg-white dark:bg-[#17211C] text-[11px] font-medium hover:border-[#2F6B4F] disabled:opacity-50"
                                  >
                                    {isEn ? 'Reconnect' : 'เชื่อมใหม่'}
                                  </button>
                                </div>
                              )}
                            </div>
                          )}

                          <button
                            type="button"
                            disabled={bleBusy}
                            onClick={handleBluetoothHealthSync}
                            className={`w-full min-h-[44px] px-4 rounded-xl border text-sm font-medium flex items-center justify-center gap-2 whitespace-nowrap disabled:opacity-50 transition-colors ${
                              !isPro
                                ? 'border-[#D99B38]/45 bg-[#FFF9EC] dark:bg-[#2B2314] text-[#9A6012] dark:text-[#F0B45A] font-semibold'
                                : 'border-black/12 dark:border-white/15 hover:border-[#2F6B4F]'
                            }`}
                          >
                            {!isPro ? (
                              <Lock className="w-4 h-4 shrink-0" />
                            ) : (
                              <HeartPulse className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                            )}
                            <span>
                              {!isPro
                                ? isEn
                                  ? 'Bluetooth Watch (Pro)'
                                  : 'นาฬิกา Bluetooth (Pro)'
                                : bleBusy
                                ? isEn
                                  ? 'Scanning Watch...'
                                  : 'กำลังค้นหานาฬิกา...'
                                : isWebBluetoothSupported()
                                ? isEn
                                  ? 'Connect Bluetooth Watch'
                                  : 'เชื่อมนาฬิกา Bluetooth'
                                : isEn
                                ? 'Bluetooth Watch (Chrome)'
                                : 'นาฬิกา Bluetooth (Chrome)'}
                            </span>
                          </button>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              )}

              {/* SECTION 6: DATA EXPORT, PRIVACY & LOCK */}
              {activeTab === 'data' && (
                <div className="space-y-5 bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-4 sm:p-6">
                  {/* Multi-Format Data Export */}
                  <div className="space-y-2.5">
                    <div>
                      <div className="text-sm font-medium">
                        {isEn ? 'Export Your Data' : 'ส่งออกข้อมูลส่วนตัว'}
                      </div>
                      <div className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
                        {isEn
                          ? 'Download your goals, notes, trackers, and finance logs in open formats.'
                          : 'เลือกดาวน์โหลดข้อมูลเป้าหมาย บันทึกประจำวัน อารมณ์ และการเงินไปใช้งานต่อได้ทันที'}
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={backupBusy || Boolean(exportingFormat)}
                        onClick={() => void handleExportPlainJson()}
                        className="min-h-[44px] px-3 rounded-xl bg-[#2F6B4F] text-white text-xs font-medium flex items-center justify-center gap-1.5 hover:bg-[#25573F] disabled:opacity-60 transition-colors"
                      >
                        {exportingFormat === 'json' || backupBusy ? (
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Download className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {exportingFormat === 'json' || backupBusy
                            ? isEn
                              ? 'Preparing...'
                              : 'กำลังเตรียมไฟล์...'
                            : isEn
                            ? 'JSON Backup (Free)'
                            : 'สำรองข้อมูล JSON (ฟรี)'}
                        </span>
                      </button>
                      <button
                        type="button"
                        disabled={backupBusy || Boolean(exportingFormat)}
                        onClick={() => {
                          if (!isPro) {
                            onRequestPro?.('export');
                            return;
                          }
                          void handleExportCsv();
                        }}
                        className="min-h-[44px] px-3 rounded-xl border border-black/12 dark:border-white/15 text-xs font-medium flex items-center justify-center gap-1.5 hover:bg-black/5 dark:hover:bg-white/5 disabled:opacity-60 transition-colors"
                      >
                        {exportingFormat === 'csv' ? (
                          <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#2F6B4F] dark:text-[#7AC49D]" />
                        ) : !isPro ? (
                          <Lock className="w-3.5 h-3.5 text-[#B87318] dark:text-[#F2C078]" />
                        ) : (
                          <FileSpreadsheet className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D]" />
                        )}
                        <span>
                          {exportingFormat === 'csv'
                            ? isEn
                              ? 'Preparing CSV...'
                              : 'กำลังเตรียม CSV...'
                            : isPro
                            ? 'CSV (Excel)'
                            : 'CSV (Excel) · Pro'}
                        </span>
                      </button>
                      <button
                        type="button"
                        disabled={backupBusy || Boolean(exportingFormat)}
                        onClick={() => {
                          if (!isPro) {
                            onRequestPro?.('export');
                            return;
                          }
                          void handleExportPdf();
                        }}
                        className="min-h-[44px] px-3 rounded-xl border border-black/12 dark:border-white/15 text-xs font-medium flex items-center justify-center gap-1.5 hover:bg-black/5 dark:hover:bg-white/5 disabled:opacity-60 transition-colors"
                      >
                        {exportingFormat === 'pdf' ? (
                          <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#2F6B4F] dark:text-[#7AC49D]" />
                        ) : !isPro ? (
                          <Lock className="w-3.5 h-3.5 text-[#B87318] dark:text-[#F2C078]" />
                        ) : (
                          <Printer className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D]" />
                        )}
                        <span>
                          {exportingFormat === 'pdf'
                            ? isEn
                              ? 'Creating PDF...'
                              : 'กำลังสร้าง PDF...'
                            : isPro
                            ? isEn
                              ? 'Print / Save PDF'
                              : 'พิมพ์ / บันทึกเป็น PDF'
                            : isEn
                            ? 'Export PDF · Pro'
                            : 'ส่งออก PDF · Pro'}
                        </span>
                      </button>
                      <button
                        type="button"
                        disabled={backupBusy || Boolean(exportingFormat)}
                        onClick={() => {
                          if (!isPro) {
                            onRequestPro?.('export');
                            return;
                          }
                          void handleExportMarkdown();
                        }}
                        className="min-h-[44px] px-3 rounded-xl border border-black/12 dark:border-white/15 text-xs font-medium flex items-center justify-center gap-1.5 hover:bg-black/5 dark:hover:bg-white/5 disabled:opacity-60 transition-colors"
                      >
                        {exportingFormat === 'md' ? (
                          <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#2F6B4F] dark:text-[#7AC49D]" />
                        ) : !isPro ? (
                          <Lock className="w-3.5 h-3.5 text-[#B87318] dark:text-[#F2C078]" />
                        ) : (
                          <FileText className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D]" />
                        )}
                        <span>
                          {exportingFormat === 'md'
                            ? isEn
                              ? 'Preparing .md...'
                              : 'กำลังเตรียม .md...'
                            : isPro
                            ? 'Markdown (.md)'
                            : 'Markdown (.md) · Pro'}
                        </span>
                      </button>
                    </div>
                  </div>

                  <hr className="border-black/8 dark:border-white/10" />

                  {/* Hide Financial Amounts */}
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium break-words">
                        {isEn ? 'Auto-Hide Financial Amounts' : 'ซ่อนตัวเลขทางการเงินอัตโนมัติ'}
                      </div>
                      <div className="text-xs text-[#5E6B63] dark:text-[#98A69D] break-words">
                        {isEn
                          ? 'Mask savings, income, and expense amounts on screen.'
                          : 'ป้องกันคนรอบข้างมองเห็นยอดเงินออมและรายรับ-รายจ่าย'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdatePrivacy({
                          hideFinancialAmounts: !safePrivacy.hideFinancialAmounts,
                        })
                      }
                      aria-label={
                        safePrivacy.hideFinancialAmounts
                          ? isEn
                            ? 'Show financial amounts'
                            : 'แสดงตัวเลขทางการเงิน'
                          : isEn
                          ? 'Hide financial amounts'
                          : 'ซ่อนตัวเลขทางการเงิน'
                      }
                      className={`min-h-[42px] min-w-[42px] rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                        safePrivacy.hideFinancialAmounts
                          ? 'bg-[#2F6B4F] text-white'
                          : 'border border-black/12 dark:border-white/15 text-[#5E6B63]'
                      }`}
                    >
                      {safePrivacy.hideFinancialAmounts ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>

                  <hr className="border-black/8 dark:border-white/10" />

                  {/* PRIMARY: 4-Digit App PIN Lock (Pure React State + localStorage cattery_app_pin + Firestore appPin) */}
                  <div className="space-y-4">
                    <div
                      id="settings-app-pin-card"
                      className="rounded-2xl bg-[#FAF8F4] dark:bg-white/[0.04] border border-[#2F6B4F]/30 p-4 space-y-3.5"
                    >
                      <div className="space-y-2.5 w-full">
                        <div
                          data-no-elderly-wrap="true"
                          className="flex flex-nowrap items-center justify-between gap-2 w-full"
                        >
                          <div className="w-9 h-9 rounded-xl bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D] flex items-center justify-center shrink-0">
                            <KeyRound className="w-4 h-4" />
                          </div>
                          {/* Pure React Toggle Switch: ON shows inline 4-digit input right here (no nested modal), OFF disables PIN */}
                          <button
                            type="button"
                            role="switch"
                            aria-checked={safePrivacy.pinEnabled || showInlinePinEditor}
                            aria-label={
                              safePrivacy.pinEnabled
                                ? isEn
                                  ? 'Disable 4-digit App PIN Lock'
                                  : 'ปิดล็อกแอปด้วยรหัส PIN 4 หลัก'
                                : isEn
                                ? 'Enable 4-digit App PIN Lock'
                                : 'เปิดล็อกแอปด้วยรหัส PIN 4 หลัก'
                            }
                            onClick={() => {
                              if (safePrivacy.pinEnabled) {
                                handleDisablePin();
                              } else if (showInlinePinEditor) {
                                setShowInlinePinEditor(false);
                                setPendingBiometricAfterPin(false);
                                setPinSetupPromptReason(null);
                                setPinInput('');
                                setPinError('');
                              } else {
                                setPinInput('');
                                setPinError('');
                                setShowInlinePinEditor(true);
                              }
                            }}
                            className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-[#2F6B4F]/40 ${
                              safePrivacy.pinEnabled || showInlinePinEditor
                                ? 'bg-[#2F6B4F]'
                                : 'bg-black/20 dark:bg-white/20'
                            }`}
                          >
                            <span
                              className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                                safePrivacy.pinEnabled || showInlinePinEditor
                                  ? 'translate-x-6'
                                  : 'translate-x-1'
                              }`}
                            />
                          </button>
                        </div>

                        <div className="w-full space-y-1">
                          <div className="text-sm font-semibold flex flex-wrap items-center gap-2 text-[#1A2620] dark:text-white">
                            <span className="break-words">
                              {isEn
                                ? 'App Lock with 4-Digit PIN'
                                : 'ล็อกแอปด้วยรหัส PIN 4 หลัก'}
                            </span>
                            <span
                              data-senior-keep-size="true"
                              className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#2F6B4F]/15 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0 whitespace-nowrap"
                            >
                              {isEn ? 'Primary · Recommended' : 'ระบบหลัก · แนะนำ'}
                            </span>
                          </div>
                          <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] leading-relaxed break-words w-full">
                            {isEn
                              ? 'Stored strictly on this device as a salted SHA-256 hash (never plaintext). Automatically locks for 60 seconds after 5 consecutive wrong attempts.'
                              : 'เก็บรหัสในเครื่องนี้เท่านั้นในรูปแบบค่าแฮช SHA-256 (ไม่เก็บตัวเลขตรงๆ) และล็อกชั่วคราว 60 วินาทีอัตโนมัติเมื่อกรอกผิดเกิน 5 ครั้ง'}
                          </p>
                        </div>
                      </div>

                      {showInlinePinEditor ? (
                        <div className="rounded-2xl bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/15 p-3.5 space-y-3">
                          {pinSetupPromptReason && (
                            <div
                              role="status"
                              className="rounded-xl bg-amber-500/12 border border-amber-500/30 px-3 py-2 text-xs text-amber-900 dark:text-amber-200 leading-relaxed"
                            >
                              {pinSetupPromptReason === 'biometric_required'
                                ? isEn
                                  ? 'Step 1 of 2: Set a 4-digit backup PIN first. Fingerprint / Face ID will activate right after saving.'
                                  : 'ขั้นตอนที่ 1/2: กรุณาตั้งรหัส PIN 4 หลักสำรองก่อน จากนั้นระบบจะเปิดการสแกนลายนิ้วมือ / ใบหน้าให้อัตโนมัติค่ะ'
                                : isEn
                                ? 'For full security, please set a 4-digit backup PIN to pair with your biometric lock.'
                                : 'เพื่อความปลอดภัย กรุณาตั้งรหัส PIN 4 หลักสำรองคู่กับการสแกนลายนิ้วมือ / ใบหน้าทันทีค่ะ'}
                            </div>
                          )}
                          <label className="block text-xs font-medium text-[#1A2620] dark:text-[#EDF2EE]">
                            {safePrivacy.pinEnabled
                              ? isEn
                                ? 'Enter new 4-digit PIN'
                                : 'กรอกรหัส PIN 4 หลักใหม่'
                              : isEn
                              ? 'Enter 4-digit PIN to enable lock'
                              : 'กรอกตัวเลขรหัส PIN 4 หลักที่ต้องการตั้ง'}
                          </label>
                          <div className="flex flex-wrap items-center gap-2">
                            <input
                              type="tel"
                              inputMode="numeric"
                              pattern="[0-9]*"
                              maxLength={4}
                              autoComplete="off"
                              value={pinInput}
                              onChange={(e) => {
                                setPinError('');
                                setPinInput(sanitizeFourDigitPin(e.target.value));
                              }}
                              placeholder="0000"
                              className="w-36 min-h-[44px] rounded-xl border border-black/15 dark:border-white/20 bg-[#FAF8F4] dark:bg-[#101714] px-3.5 text-center text-lg tracking-[0.4em] font-mono-num focus:outline-none focus:ring-2 focus:ring-[#2F6B4F]/40"
                            />
                            <button
                              type="button"
                              disabled={pinInput.length !== 4}
                              onClick={() => void handleSaveInlinePin()}
                              className="min-h-[44px] px-5 rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] disabled:opacity-50 text-white text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition-colors"
                            >
                              <Check className="w-4 h-4 shrink-0" />
                              <span>{isEn ? 'Save' : 'บันทึก'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setShowInlinePinEditor(false);
                                setPendingBiometricAfterPin(false);
                                setPinSetupPromptReason(null);
                                setPinInput('');
                                setPinError('');
                              }}
                              className="min-h-[44px] px-3.5 rounded-xl border border-black/12 dark:border-white/15 text-xs font-medium"
                            >
                              {isEn ? 'Cancel' : 'ยกเลิก'}
                            </button>
                          </div>
                          {pinError && (
                            <p className="text-xs text-rose-600 dark:text-rose-400">{pinError}</p>
                          )}
                        </div>
                      ) : safePrivacy.pinEnabled ? (
                        <div className="space-y-2.5">
                          <div className="rounded-xl bg-[#2F6B4F]/10 border border-[#2F6B4F]/20 px-3 py-2 text-xs font-medium text-[#2F6B4F] dark:text-[#7AC49D] flex items-center gap-2">
                            <ShieldCheck className="w-4 h-4 shrink-0" />
                            <span>
                              {isEn
                                ? '4-Digit App PIN Lock is active'
                                : 'เปิดใช้งานล็อกแอปด้วยรหัส PIN 4 หลักอยู่'}
                            </span>
                          </div>
                          <div className="rounded-xl bg-white/80 dark:bg-white/5 border border-black/8 dark:border-white/10 p-3 space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs">
                              <span className="font-medium text-[#1A2620] dark:text-[#EDF2EE] inline-flex items-center gap-1.5">
                                <Clock className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                                <span>
                                  {isEn
                                    ? 'Auto-lock after leaving app'
                                    : 'ล็อกอัตโนมัติเมื่อพับหรือออกจากแอป'}
                                </span>
                              </span>
                              <span className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                                {isEn ? 'Always locks on close' : 'ปิดแอปแล้วล็อกทันทีเสมอ'}
                              </span>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {AUTO_LOCK_MINUTE_OPTIONS.map((mins) => {
                                const selected = safePrivacy.autoLockMinutes === mins;
                                const label =
                                  mins === 0
                                    ? isEn
                                      ? 'Immediately'
                                      : 'ทันที'
                                    : isEn
                                    ? `${mins} min`
                                    : `${mins} นาที`;
                                return (
                                  <button
                                    key={mins}
                                    type="button"
                                    onClick={() => {
                                      onUpdatePrivacy({ autoLockMinutes: mins });
                                      notify(
                                        isEn
                                          ? `Auto-lock updated to ${label}`
                                          : `ตั้งเวลาล็อกอัตโนมัติเป็น "${label}" แล้ว`
                                      );
                                    }}
                                    className={`min-h-[34px] px-3 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                                      selected
                                        ? 'bg-[#2F6B4F] text-white'
                                        : 'bg-[#FAF8F4] dark:bg-[#17211C] border border-black/12 dark:border-white/15 text-[#1A2620] dark:text-[#EDF2EE] hover:border-[#2F6B4F]'
                                    }`}
                                  >
                                    {label}
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onLockNow();
                              }}
                              className="min-h-[42px] px-4 rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs sm:text-sm font-medium flex items-center gap-1.5"
                            >
                              <Lock className="w-4 h-4" />
                              <span>{isEn ? 'Lock Now' : 'ล็อกหน้าจอทันที'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setPinInput('');
                                setPinError('');
                                setShowInlinePinEditor(true);
                              }}
                              className="min-h-[42px] px-4 rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#17211C] text-xs sm:text-sm font-medium"
                            >
                              {isEn ? 'Change 4-Digit PIN' : 'เปลี่ยนรหัส PIN 4 หลัก'}
                            </button>
                          </div>
                        </div>
                      ) : null}
                    </div>

                    {/* OPTIONAL COMPANION: Device Biometric Unlock alongside PIN */}
                    <div className="rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-4 space-y-3">
                      <div className="space-y-2.5 w-full">
                        <div
                          data-no-elderly-wrap="true"
                          className="flex flex-nowrap items-center justify-between gap-2 w-full"
                        >
                          <div className="w-9 h-9 rounded-xl bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D] flex items-center justify-center shrink-0">
                            <ScanFace className="w-4 h-4" />
                          </div>
                          {biometricSupported === true && (
                            <button
                              type="button"
                              role="switch"
                              aria-checked={Boolean(safePrivacy.biometricEnabled)}
                              aria-label={
                                isEn
                                  ? 'Toggle Fingerprint / Face ID unlock'
                                  : 'เปิดหรือปิดการสแกนลายนิ้วมือ / ใบหน้า'
                              }
                              disabled={biometricBusy}
                              onClick={() => {
                                if (safePrivacy.biometricEnabled) {
                                  setBiometricErrorMsg('');
                                  onUpdatePrivacy({
                                    biometricEnabled: false,
                                    biometricCredentialId: undefined,
                                  });
                                  notify(
                                    isEn
                                      ? 'Biometric unlock disabled.'
                                      : 'ปิดตัวเลือกสแกนลายนิ้วมือ / ใบหน้าแล้ว'
                                  );
                                } else {
                                  void handleEnableDeviceBiometric();
                                }
                              }}
                              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors disabled:opacity-60 ${
                                safePrivacy.biometricEnabled
                                  ? 'bg-[#2F6B4F]'
                                  : 'bg-black/15 dark:bg-white/20'
                              }`}
                            >
                              <span
                                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                                  safePrivacy.biometricEnabled ? 'translate-x-6' : 'translate-x-1'
                                }`}
                              />
                            </button>
                          )}
                        </div>

                        <div className="w-full space-y-1">
                          <div className="text-sm font-semibold flex flex-wrap items-center gap-2 text-[#1A2620] dark:text-white">
                            <span className="break-words">
                              {isEn
                                ? 'Fingerprint / Face ID (Companion Option)'
                                : 'สแกนลายนิ้วมือ / ใบหน้า (ตัวเลือกเสริมคู่กับ PIN)'}
                            </span>
                            <span
                              data-senior-keep-size="true"
                              className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-black/6 dark:bg-white/10 text-[#5E6B63] dark:text-[#98A69D] shrink-0 whitespace-nowrap"
                            >
                              {isEn ? 'Optional' : 'เสริมคู่กับ PIN'}
                            </span>
                          </div>
                          <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] leading-relaxed break-words w-full">
                            {isEn
                              ? 'Adds a quick Fingerprint / Face ID button below the PIN numpad on supported devices. You can always type your 4-digit PIN if biometric scan fails.'
                              : 'เพิ่มปุ่มปลดล็อกด้วยลายนิ้วมือ / ใบหน้า ไว้ด้านล่างแป้นตัวเลข PIN เฉพาะเครื่องที่รองรับ หากสแกนไม่ผ่านยังสามารถพิมพ์รหัส PIN 4 หลักเข้าแอปได้ทันที'}
                          </p>
                        </div>
                      </div>

                      {biometricErrorMsg && (
                        <div
                          role="alert"
                          className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-800 dark:text-amber-200 leading-relaxed break-words"
                        >
                          {biometricErrorMsg}
                        </div>
                      )}

                      {biometricSupported === false ? (
                        <div className="p-3 rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 text-xs text-[#5E6B63] dark:text-[#98A69D] leading-relaxed">
                          {biometricIsNative
                            ? isEn
                              ? 'Fingerprint / Face unlock is not enrolled in your device settings yet. Enroll it in Android Settings to enable this toggle, or use the 4-digit App PIN above.'
                              : 'เครื่องนี้ยังไม่ได้เพิ่มลายนิ้วมือหรือใบหน้าไว้ในตั้งค่าระบบของ Android กรุณาตั้งค่าในเครื่องก่อนเพื่อเปิดใช้งาน หรือใช้รหัส PIN 4 หลักด้านบนได้ทันทีค่ะ'
                            : biometricInWebView
                            ? isEn
                              ? 'This in-app screen does not expose hardware fingerprint sensors. Your 4-digit App PIN Lock above works 100% reliably here.'
                              : 'หน้าจอในแอปปัจจุบันไม่รองรับการเรียกเซ็นเซอร์สแกนนิ้ว — ใช้รหัส PIN 4 หลักด้านบนได้ครบสมบูรณ์ 100% ค่ะ'
                            : isEn
                            ? 'This device or browser does not support fingerprint / face authentication. Use the 4-digit App PIN Lock above instead.'
                            : 'อุปกรณ์หรือเบราว์เซอร์นี้ยังไม่รองรับการยืนยันตัวตนด้วยลายนิ้วมือ / ใบหน้า คุณสามารถใช้รหัส PIN 4 หลักด้านบนได้เลยค่ะ'}
                        </div>
                      ) : biometricSupported === null ? (
                        <div className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
                          {isEn ? 'Checking device support...' : 'กำลังตรวจสอบการรองรับของอุปกรณ์...'}
                        </div>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={biometricBusy}
                            onClick={() => void handleEnableDeviceBiometric()}
                            className="min-h-[42px] px-4 rounded-xl border border-[#2F6B4F]/40 bg-[#2F6B4F]/8 hover:bg-[#2F6B4F]/15 text-[#2F6B4F] dark:text-[#7AC49D] text-xs sm:text-sm font-medium flex items-center gap-2 disabled:opacity-60 transition-colors"
                          >
                            <Fingerprint className="w-4 h-4" />
                            <span>
                              {biometricBusy
                                ? isEn
                                  ? 'Connecting to device...'
                                  : 'กำลังเชื่อมต่อกับอุปกรณ์...'
                                : safePrivacy.biometricEnabled
                                ? isEn
                                  ? 'Re-register Fingerprint / Face ID'
                                  : 'ลงทะเบียนลายนิ้วมือ / ใบหน้าใหม่'
                                : !safePrivacy.pinEnabled
                                ? isEn
                                  ? 'Set PIN & Enable Fingerprint / Face ID'
                                  : 'ตั้ง PIN ก่อนเปิดสแกนลายนิ้วมือ / ใบหน้า'
                                : isEn
                                ? 'Enable Fingerprint / Face ID'
                                : 'เปิดใช้งานสแกนลายนิ้วมือ / ใบหน้า'}
                            </span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  <hr className="border-black/8 dark:border-white/10" />

                  {/* In-App Privacy Policy Card */}
                  <button
                    type="button"
                    onClick={() => setShowPrivacyPolicyModal(true)}
                    className="w-full text-left p-3.5 rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 hover:border-[#2F6B4F]/50 flex items-center justify-between gap-3 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D] flex items-center justify-center shrink-0">
                        <ShieldCheck className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[#1A2620] dark:text-[#EDF2EE]">
                          {isEn ? 'Privacy Policy' : 'นโยบายความเป็นส่วนตัว (Privacy Policy)'}
                        </div>
                        <div className="text-xs text-[#5E6B63] dark:text-[#98A69D] leading-snug mt-0.5">
                          {isEn
                            ? 'Local storage, Cloud Sync, Health Connect permissions & data deletion'
                            : 'รายละเอียดการจัดเก็บข้อมูล, Health Connect, สิทธิ์การลบข้อมูล และติดต่อผู้พัฒนา'}
                        </div>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#5E6B63] shrink-0" />
                  </button>

                  <hr className="border-black/8 dark:border-white/10" />

                  {/* Reset */}
                  <div className="space-y-2">
                    {!confirmReset ? (
                      <button
                        type="button"
                        onClick={() => setConfirmReset(true)}
                        className="min-h-[42px] px-4 rounded-xl text-xs sm:text-sm text-rose-600 dark:text-rose-400 border border-rose-500/30 flex items-center gap-2"
                      >
                        <Trash2 className="w-4 h-4" />
                        <span>{isEn ? 'Reset All Data' : 'ล้างข้อมูลเริ่มต้นใหม่ทั้งหมด'}</span>
                      </button>
                    ) : (
                      <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 space-y-3">
                        <p className="text-sm font-medium text-rose-700 dark:text-rose-300 leading-relaxed">
                          {isEn
                            ? 'Erase ALL goals, cats, notes, to-dos, shopping items, and finance logs? This starts completely fresh (0 items) and cannot be undone.'
                            : 'ยืนยันการล้างข้อมูลทั้งหมด? ระบบจะลบเป้าหมาย น้องแมว บันทึก To-Do รายการซื้อของ และรายรับ-รายจ่ายออกทั้งหมดให้เป็นหน้าว่าง (0 รายการ) และไม่สามารถกู้คืนได้'}
                        </p>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              onResetAll();
                              setConfirmReset(false);
                              notify(
                                isEn
                                  ? 'All data erased cleanly! You now have a fresh blank journal.'
                                  : 'ล้างข้อมูลทั้งหมดเกลี้ยงเรียบร้อยแล้ว เริ่มต้นใหม่จาก 0 ได้เลยค่ะ'
                              );
                            }}
                            className="min-h-[40px] px-4 rounded-xl bg-rose-600 text-white text-xs font-medium"
                          >
                            {isEn ? 'Confirm Reset' : 'ยืนยันล้างข้อมูล'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmReset(false)}
                            className="min-h-[40px] px-4 rounded-xl border border-black/15 text-xs"
                          >
                            {isEn ? 'Cancel' : 'ยกเลิก'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* SECTION 7: ABOUT APP, GUIDE & ANDROID INSTALL (.APK) */}
              {activeTab === 'about' && (
                <div className="space-y-5 bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-4 sm:p-6">
                  {/* Credits & Version Card */}
                  <div className="p-4 rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 space-y-3">
                    <div className="space-y-2.5 w-full">
                      <div
                        data-no-elderly-wrap="true"
                        className="flex flex-nowrap items-center gap-3 w-full"
                      >
                        <img
                          src={SISTER_AVATAR_URL}
                          alt="Saturday Sister"
                          data-senior-lock-media="true"
                          className="w-14 h-14 rounded-2xl object-cover border border-black/10 dark:border-white/15 shrink-0"
                        />
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="text-[12px] font-semibold text-[#2F6B4F] dark:text-[#7AC49D] flex items-center gap-1">
                            <Heart className="w-3.5 h-3.5 fill-current shrink-0" />
                            <span>{isEn ? 'Credits' : 'เครดิตผู้จัดทำ'}</span>
                          </div>
                          <div className="text-sm font-semibold leading-snug text-[#1A2620] dark:text-white">
                            {isEn ? 'Created by' : 'จัดทำโดย'}{' '}
                            <a
                              href="https://www.facebook.com/share/1CWLhVCZ7Q/"
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[#2F6B4F] dark:text-[#7AC49D] underline decoration-[#2F6B4F]/40 underline-offset-2 hover:decoration-[#2F6B4F] transition-colors whitespace-nowrap"
                            >
                              <span>Saturday Sister</span>
                              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                            </a>
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleVersionBadgeTap(false)}
                        className="w-full text-left text-xs text-[#5E6B63] dark:text-[#98A69D] select-none hover:text-[#2F6B4F] transition-colors leading-snug break-words"
                      >
                        Cattery Journal - Daily Trackers · v{APP_VERSION}
                      </button>
                    </div>
                    <button
                      type="button"
                      disabled={updatingApp}
                      onClick={handleForceRefreshApp}
                      className="w-full min-h-[42px] px-4 rounded-xl border border-black/10 dark:border-white/15 text-sm font-medium hover:border-[#2F6B4F] flex items-center justify-center gap-2 whitespace-nowrap"
                    >
                      <RefreshCw
                        className={`w-4 h-4 shrink-0 text-[#2F6B4F] dark:text-[#7AC49D] ${
                          updatingApp ? 'animate-spin' : ''
                        }`}
                      />
                      <span>
                        {updatingApp
                          ? isEn
                            ? 'Updating app...'
                            : 'กำลังอัปเดตแอป...'
                          : isEn
                          ? 'Check Updates & Clear Cache'
                          : 'เช็กอัปเดต / ล้างแคช'}
                      </span>
                    </button>
                    <a
                      href="https://play.google.com/store/apps/details?id=com.saturdaysister.catteryjournal"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full min-h-[44px] px-4 rounded-xl border border-amber-400/45 dark:border-amber-400/35 bg-amber-50/90 dark:bg-amber-500/10 hover:border-amber-500 text-sm font-semibold text-amber-900 dark:text-amber-200 flex items-center justify-center gap-2 whitespace-nowrap transition-colors"
                    >
                      <Star className="w-4 h-4 shrink-0 text-amber-500 fill-amber-400" />
                      <span>
                        {isEn
                          ? 'Rate App on Google Play'
                          : 'ให้คะแนนแอปบน Google Play'}
                      </span>
                      <ExternalLink className="w-3.5 h-3.5 shrink-0 opacity-75" />
                    </a>
                    <button
                      type="button"
                      onClick={() => setShowPrivacyPolicyModal(true)}
                      className="w-full min-h-[42px] px-4 rounded-xl border border-[#2F6B4F]/25 bg-white dark:bg-[#17211C] text-sm font-semibold text-[#2F6B4F] dark:text-[#7AC49D] hover:border-[#2F6B4F] flex items-center justify-center gap-2 whitespace-nowrap transition-colors"
                    >
                      <ShieldCheck className="w-4 h-4 shrink-0" />
                      <span>
                        {isEn ? 'Privacy Policy' : 'นโยบายความเป็นส่วนตัว'}
                      </span>
                    </button>
                  </div>

                  {/* App Guide, Interactive Walkthrough & Reset Page Tips */}
                  {(onOpenPageTipsWalkthrough || onOpenFirstTimeOnboarding || onOpenTutorial) && (
                    <>
                      <hr className="border-black/8 dark:border-white/10" />
                      <div className="space-y-3">
                        <div>
                          <div className="text-sm font-semibold flex items-center gap-1.5">
                            <HelpCircle className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                            <span className="whitespace-normal break-words leading-snug">
                              {isEn
                                ? 'App Guide & Page-by-Page Tips'
                                : 'แนะนำการใช้งาน & คำแนะนำประจำหน้า'}
                            </span>
                          </div>
                          <div className="text-xs text-[#5E6B63] dark:text-[#98A69D] mt-0.5 leading-relaxed whitespace-normal break-words">
                            {isEn
                              ? 'Walk through every screen step-by-step or reset first-time Saturday Sister tips without affecting your saved data.'
                              : 'เปิดดูคำแนะนำการใช้งานทีละหน้า หรือรีเซ็ตการ์ดพี่สาวให้กลับมาแสดงใหม่ โดยไม่กระทบข้อมูลเดิมของคุณ'}
                          </div>
                        </div>
                        <div className="space-y-2">
                          {onOpenPageTipsWalkthrough && (
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onOpenPageTipsWalkthrough();
                              }}
                              className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs sm:text-sm font-semibold text-center leading-snug whitespace-normal break-words transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                            >
                              <BookOpen className="w-4 h-4 shrink-0" />
                              <span>
                                {isEn
                                  ? 'Open Page-by-Page Guide'
                                  : 'แนะนำการใช้งาน (ทีละหน้า)'}
                              </span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => {
                              resetAllPageTips();
                              onActionToast?.(
                                isEn
                                  ? 'All page tips reset'
                                  : 'รีเซ็ตคำแนะนำทั้งหมดแล้ว',
                                isEn
                                  ? 'First-time Saturday Sister tip cards will appear again when you visit each page.'
                                  : 'การ์ดคำแนะนำของพี่สาวจะกลับมาแสดงอีกครั้งเมื่อเข้าแต่ละหน้า'
                              );
                            }}
                            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#FAF8F4] hover:bg-black/5 dark:bg-white/6 dark:hover:bg-white/10 text-[#1A2620] dark:text-[#EDF2EE] border border-black/12 dark:border-white/15 text-xs sm:text-sm font-semibold text-center leading-snug whitespace-normal break-words transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                          >
                            <RotateCcw className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                            <span>
                              {isEn ? 'Reset All Page Tips' : 'รีเซ็ตคำแนะนำทั้งหมด'}
                            </span>
                          </button>

                          {(onOpenFirstTimeOnboarding || onOpenTutorial) && (
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                if (onOpenFirstTimeOnboarding) {
                                  onOpenFirstTimeOnboarding('tour');
                                } else {
                                  onOpenTutorial?.();
                                }
                              }}
                              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#2F6B4F]/10 hover:bg-[#2F6B4F]/15 dark:bg-[#7AC49D]/15 dark:hover:bg-[#7AC49D]/20 text-[#2F6B4F] dark:text-[#7AC49D] border border-[#2F6B4F]/25 dark:border-[#7AC49D]/30 text-xs sm:text-sm font-semibold text-center leading-snug whitespace-normal break-words transition-colors cursor-pointer"
                            >
                              {isEn
                                ? 'Replay Welcome Screen'
                                : 'ดูหน้าต้อนรับครั้งแรก'}
                            </button>
                          )}
                        </div>
                      </div>
                    </>
                  )}

                  {/* HIDDEN DEVELOPER & TESTING MODE (Unlocked only by tapping version 7x or secret code) */}
                  {devModeUnlocked && (
                    <>
                      <hr className="border-black/8 dark:border-white/10" />
                      <div className="p-4 rounded-2xl border border-amber-500/40 bg-amber-50/60 dark:bg-[#241E12] space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="text-sm font-bold text-[#1A2620] dark:text-white">
                              {isEn ? 'Developer & QA Testing Tools' : 'โหมดนักพัฒนา & เครื่องมือทดสอบ'}
                            </div>
                            <p className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
                              {isEn
                                ? 'Hidden from regular Google Play users.'
                                : 'ซ่อนจากผู้ใช้ทั่วไปในเวอร์ชัน Google Play Store'}
                            </p>
                          </div>
                          {onDisableDevMode && (
                            <button
                              type="button"
                              onClick={onDisableDevMode}
                              className="min-h-[36px] px-3 rounded-xl border border-black/15 dark:border-white/20 bg-white dark:bg-[#17211C] text-xs font-semibold hover:border-amber-600 transition-colors"
                            >
                              {isEn ? 'Hide Dev Mode' : 'ปิดโหมดนักพัฒนา'}
                            </button>
                          )}
                        </div>

                        {/* Developer Pro Access Toggle (Default: false / Free) */}
                        {onToggleDevProAccess && (
                          <div className="p-3.5 rounded-xl bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/12 flex items-center justify-between gap-3">
                            <div className="min-w-0 space-y-0.5">
                              <div className="text-xs sm:text-sm font-bold text-[#1A2620] dark:text-white">
                                {isEn
                                  ? 'Developer Mode: Enable Pro Access (Developer Pro Access)'
                                  : 'โหมดนักพัฒนา: เปิดใช้งานสิทธิ์ Pro (Developer Pro Access)'}
                              </div>
                              <p className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
                                {isEn
                                  ? 'Defaults to OFF (Free mode). Toggle ON temporarily to test Pro features; turning off Dev Mode resets back to Free.'
                                  : 'ค่าเริ่มต้นเป็น ปิด (โหมด Free) ใช้เปิดชั่วคราวเพื่อทดสอบฟีเจอร์ Pro และจะรีเซ็ตกลับเป็น Free เมื่อปิดโหมดนักพัฒนา'}
                              </p>
                            </div>
                            <button
                              type="button"
                              role="switch"
                              aria-checked={isPro}
                              aria-label={
                                isEn
                                  ? 'Developer Mode: Enable Pro Access'
                                  : 'โหมดนักพัฒนา: เปิดใช้งานสิทธิ์ Pro'
                              }
                              onClick={() => onToggleDevProAccess(!isPro)}
                              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                                isPro ? 'bg-[#2F6B4F]' : 'bg-black/20 dark:bg-white/20'
                              }`}
                            >
                              <span
                                className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                                  isPro ? 'translate-x-6' : 'translate-x-1'
                                }`}
                              />
                            </button>
                          </div>
                        )}

                        {/* Demo Data Mode (3 Play Store / QA Profiles + Clean Screenshot Switch) */}
                        {(onEnterDemoMode || onExitDemoMode) && (
                          <div className="p-3.5 rounded-xl bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/12 space-y-3">
                            <div className="space-y-0.5">
                              <div className="text-xs sm:text-sm font-bold text-[#1A2620] dark:text-white flex items-center justify-between gap-2">
                                <span>
                                  {isEn
                                    ? 'Demo / Preview Data Mode (Play Store Profiles)'
                                    : 'โหมดจำลองข้อมูล (Demo Mode · แคปภาพ & ทดสอบ)'}
                                </span>
                                {isDemoMode && (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-800 dark:text-amber-300 shrink-0">
                                    {demoProfile === 'free_7d'
                                      ? 'Demo Free 7d'
                                      : demoProfile === 'pro_14d'
                                      ? 'Demo Pro 14d'
                                      : 'Full 30d'}
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
                                {isEn
                                  ? 'All profiles run 100% locally (including simulated Family Space) and pause Cloud Sync.'
                                  : 'ทุกโปรไฟล์ทำงานแบบ Local-only (รวมถึงบ้านครอบครัวจำลอง) ระงับซิงก์ Cloud ชั่วคราว และคืนข้อมูลจริงได้ทันที'}
                              </p>
                            </div>

                            {onEnterDemoMode && (
                              <div className="grid grid-cols-1 gap-2">
                                {/* 1. Demo Free (7 Days) */}
                                <button
                                  type="button"
                                  onClick={() => {
                                    onEnterDemoMode('free_7d');
                                    onClose();
                                  }}
                                  className={`w-full text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                                    isDemoMode && demoProfile === 'free_7d'
                                      ? 'border-[#2F6B4F] bg-[#2F6B4F]/10 dark:bg-[#2F6B4F]/20'
                                      : 'border-black/10 dark:border-white/12 hover:border-[#2F6B4F]/60 bg-[#FAF8F4] dark:bg-[#121B16]'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-bold text-[#1A2620] dark:text-white">
                                      {isEn
                                        ? '1. Demo Free (7-Day Starter)'
                                        : '1. Demo Free (เริ่มต้น 7 วัน)'}
                                    </span>
                                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-black/8 dark:bg-white/10 text-[#536159] dark:text-[#B6C4BC] shrink-0">
                                      Free · 90 🪙
                                    </span>
                                  </div>
                                  <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] mt-1 leading-relaxed">
                                    {isEn
                                      ? '3 cats, 4 goals, 7d diary/finance, blurred Pro shop, Movies collection (5) & invited Family room (3 members · 1 goal).'
                                      : 'isPro = false · แมว 3 ตัว · เป้าหมาย 4 ข้อ · ย้อนหลัง 7 วัน · ร้านค้าเบลอ · คลังหนังโปรด (5) · ครอบครัวจำลอง (ถูกเชิญ · 3 คน · 1 เป้าหมาย)'}
                                  </p>
                                </button>

                                {/* 2. Demo Pro (14 Days) */}
                                <button
                                  type="button"
                                  onClick={() => {
                                    onEnterDemoMode('pro_14d');
                                    onClose();
                                  }}
                                  className={`w-full text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                                    isDemoMode && demoProfile === 'pro_14d'
                                      ? 'border-[#2F6B4F] bg-[#2F6B4F]/10 dark:bg-[#2F6B4F]/20'
                                      : 'border-black/10 dark:border-white/12 hover:border-[#2F6B4F]/60 bg-[#FAF8F4] dark:bg-[#121B16]'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-bold text-[#1A2620] dark:text-white">
                                      {isEn
                                        ? '2. Demo Pro (14-Day Realistic)'
                                        : '2. Demo Pro (สมจริง 14 วัน)'}
                                    </span>
                                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#2F6B4F]/15 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0">
                                      Pro · 5 🐱
                                    </span>
                                  </div>
                                  <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] mt-1 leading-relaxed">
                                    {isEn
                                      ? '5 cats + light room decor, 5 personal + 2 family goals, 14d balance chart, 3 Collections & Host Family room (4 members + cheers).'
                                      : 'isPro = true · แมว 5 ตัว + แต่งห้องเบาๆ · เป้าหมาย 5+2 ข้อ · กราฟสมดุล 14 วัน · คลังสะสม 3 หมวด · เจ้าของบ้านครอบครัว (4 คน + Cheers)'}
                                  </p>
                                </button>

                                {/* 3. Full Showcase (30 Days) */}
                                <button
                                  type="button"
                                  onClick={() => {
                                    onEnterDemoMode('full_30d');
                                    onClose();
                                  }}
                                  className={`w-full text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                                    isDemoMode && demoProfile === 'full_30d'
                                      ? 'border-[#2F6B4F] bg-[#2F6B4F]/10 dark:bg-[#2F6B4F]/20'
                                      : 'border-black/10 dark:border-white/12 hover:border-[#2F6B4F]/60 bg-[#FAF8F4] dark:bg-[#121B16]'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-bold text-[#1A2620] dark:text-white">
                                      {isEn
                                        ? '3. Full Showcase (30 Days · All 23 Cats)'
                                        : '3. เต็มรูปแบบ 30 วัน (ปลดล็อกครบ 23 ตัว)'}
                                    </span>
                                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-800 dark:text-amber-300 shrink-0">
                                      Pro · 23 🐱
                                    </span>
                                  </div>
                                  <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] mt-1 leading-relaxed">
                                    {isEn
                                      ? 'All 23 active cats + 4 Hall of Fame, all room decor unlocked, 30-day history + 100-day streak.'
                                      : 'ปลดล็อกน้องแมวครบ 23 ตัว + หอเกียรติยศ 4 ตัว ของแต่งครบทุกชิ้น ประวัติ 30 วัน + คลังสะสม & ครอบครัวจำลอง'}
                                  </p>
                                </button>
                              </div>
                            )}

                            {/* Clean Screenshot Mode Switch */}
                            {onToggleHideDemoBanner && (
                              <div className="pt-2 border-t border-black/8 dark:border-white/10 flex items-center justify-between gap-3">
                                <div className="space-y-0.5 min-w-0">
                                  <div className="text-xs font-bold text-[#1A2620] dark:text-white flex items-center gap-1.5">
                                    {hideDemoBanner ? (
                                      <EyeOff className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                                    ) : (
                                      <Eye className="w-3.5 h-3.5 text-[#5E6B63] dark:text-[#98A69D] shrink-0" />
                                    )}
                                    <span>
                                      {isEn
                                        ? 'Hide Demo Banner (Clean Screenshot Mode)'
                                        : 'ซ่อนแถบแจ้งเตือนโหมดจำลอง (Clean Screenshot Mode)'}
                                    </span>
                                  </div>
                                  <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                                    {isEn
                                      ? 'Temporarily hides the yellow top bar for clean Play Store screenshots & screen recordings.'
                                      : 'ซ่อนแถบสีเหลืองด้านบนสุดชั่วคราวเพื่อให้ภาพแคปและวิดีโอโปรโมทสวยเนียน'}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  role="switch"
                                  aria-checked={hideDemoBanner}
                                  aria-label={
                                    isEn
                                      ? 'Hide Demo Banner (Clean Screenshot Mode)'
                                      : 'ซ่อนแถบแจ้งเตือนโหมดจำลอง'
                                  }
                                  onClick={() => onToggleHideDemoBanner(!hideDemoBanner)}
                                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                                    hideDemoBanner ? 'bg-[#2F6B4F]' : 'bg-black/20 dark:bg-white/20'
                                  }`}
                                >
                                  <span
                                    className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                                      hideDemoBanner ? 'translate-x-6' : 'translate-x-1'
                                    }`}
                                  />
                                </button>
                              </div>
                            )}

                            {onExitDemoMode && (
                              <button
                                type="button"
                                disabled={!isDemoMode}
                                onClick={() => {
                                  onExitDemoMode();
                                  onClose();
                                }}
                                className={`w-full min-h-[42px] px-3.5 rounded-xl border text-xs font-semibold transition-colors ${
                                  isDemoMode
                                    ? 'border-amber-600 bg-amber-600 hover:bg-amber-700 text-white cursor-pointer'
                                    : 'border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-white/5 text-[#536159] cursor-not-allowed'
                                }`}
                              >
                                {isEn ? 'Exit Demo Mode (Restore Real Data)' : 'ปิดโหมดจำลอง (คืนข้อมูลจริง)'}
                              </button>
                            )}
                          </div>
                        )}

                        {/* PWA / Android APK Tools */}
                        <div className="p-3.5 rounded-xl bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/12 space-y-2.5">
                          <div className="text-xs sm:text-sm font-bold flex items-center gap-1.5">
                            <Smartphone className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D]" />
                            <span>
                              {isEn
                                ? 'Install PWA / Android APK Packaging'
                                : 'ติดตั้งลงมือถือ Android / ทำไฟล์ .APK'}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <PWAInstallButton language={state.language} alwaysShowGuide />
                            <button
                              type="button"
                              onClick={() => {
                                const sharedUrl = window.location.origin;
                                navigator.clipboard?.writeText(sharedUrl).then(
                                  () =>
                                    notify(
                                      isEn
                                        ? 'Copied App URL for PWABuilder.'
                                        : 'คัดลอกลิงก์แอปสำหรับ PWABuilder แล้ว'
                                    ),
                                  () =>
                                    notify(
                                      isEn ? `App URL: ${sharedUrl}` : `ลิงก์แอป: ${sharedUrl}`
                                    )
                                );
                              }}
                              className="min-h-[42px] px-3.5 rounded-xl border border-black/12 dark:border-white/15 text-xs font-medium hover:border-[#2F6B4F] inline-flex items-center gap-1.5"
                            >
                              <Copy className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D]" />
                              <span>
                                {isEn
                                  ? 'Copy URL for PWABuilder (.APK)'
                                  : 'คัดลอกลิงก์ทำไฟล์ .APK'}
                              </span>
                            </button>
                          </div>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* FAMILY & COUPLE CO-OP SPACE SETTINGS */}
              {activeTab === 'family' && (
                <div className="space-y-4 bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-4 sm:p-6">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 flex-1 min-w-0">
                      <div className="w-10 h-10 rounded-2xl bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D] flex items-center justify-center shrink-0">
                        <Users className="w-5 h-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <h3 className="text-base font-semibold break-words">
                            {isEn ? 'Family Space Settings' : 'ตั้งค่าพื้นที่ครอบครัว'}
                          </h3>
                          <button
                            type="button"
                            onClick={() => setShowFamilyRules((v) => !v)}
                            aria-expanded={showFamilyRules}
                            className={`min-h-[32px] px-2.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors ${
                              showFamilyRules
                                ? 'bg-amber-600 text-white border-amber-600'
                                : 'bg-[#FFF9ED] dark:bg-[#211C13] border-amber-400/45 text-amber-900 dark:text-amber-200 hover:border-amber-500'
                            }`}
                          >
                            <HelpCircle className="w-3.5 h-3.5 shrink-0" />
                            <span>{isEn ? 'Rules' : 'กติกา'}</span>
                          </button>
                        </div>
                        <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] mt-0.5 leading-relaxed break-words">
                          {isEn
                            ? 'Create or join a cozy home to track shared goals, exchange daily warmth, and unlock 3 Family Secret Cats—while personal diaries & finances remain strictly private.'
                            : 'สร้างหรือเข้าร่วมบ้านครอบครัวด้วยรหัส 6 หลัก เพื่อทำเป้าหมายร่วมกัน ส่งกอดให้กัน และปลดล็อกแมวซีเคร็ตสายพันธุ์ครอบครัว โดยไดอารี่และรายรับรายจ่ายส่วนตัวไม่ถูกแชร์ออกไป'}
                        </p>
                      </div>
                    </div>
                  </div>

                  {showFamilyRules && (
                    <div className="rounded-2xl bg-[#FFF9ED] dark:bg-[#211C13] border border-amber-400/45 px-4 py-3 text-xs text-[#425249] dark:text-[#C5D1CA] leading-relaxed space-y-1">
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

                  {/* Lightweight Profile: Display Name & Avatar */}
                  <div className="rounded-2xl bg-[#FAF8F4] dark:bg-white/[0.04] border border-black/8 dark:border-white/10 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs sm:text-sm font-semibold flex items-center gap-1.5">
                        <User className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D]" />
                        <span>
                          {isEn ? 'My Profile (Nickname & Avatar)' : 'โปรไฟล์ของฉัน (ชื่อเล่น & อวาตาร์)'}
                        </span>
                      </div>
                      <span className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                        {cloudUser
                          ? `Google · ${cloudUser.email}`
                          : import.meta.env.DEV
                          ? `Guest ID: ${(currentFamilyUid || state.guestUserId || 'guest').slice(0, 14)}`
                          : isEn
                          ? 'Local Mode (Not Signed In)'
                          : 'โหมดใช้งานในเครื่อง (ยังไม่เข้าสู่ระบบ)'}
                      </span>
                    </div>

                    {(() => {
                      const myUid = currentFamilyUid || state.guestUserId || 'me';
                      const myMemberColor = getFamilyMemberColor(
                        myUid,
                        familyRoom,
                        state.familyMemberColor
                      );
                      return (
                        <>
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className="relative w-10 h-10 rounded-xl bg-white dark:bg-[#101714] border-2 text-xl flex items-center justify-center shrink-0"
                              style={{ borderColor: myMemberColor }}
                            >
                              {state.familyAvatarEmoji || '🐱'}
                              <span
                                className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white dark:border-[#101714]"
                                style={{ backgroundColor: myMemberColor }}
                                aria-hidden="true"
                              />
                            </span>
                            <input
                              type="text"
                              maxLength={40}
                              value={settingsDisplayName}
                              onChange={(e) => setSettingsDisplayName(e.target.value)}
                              placeholder={isEn ? 'Your nickname...' : 'ชื่อเล่นที่ใช้แสดงในบ้านครอบครัว...'}
                              className="flex-1 min-w-[150px] min-h-[40px] px-3 rounded-xl bg-white dark:bg-[#101714] border border-black/10 dark:border-white/15 text-xs sm:text-sm outline-none focus:border-[#2F6B4F]"
                            />
                            {onUpdateUserName && (
                              <button
                                type="button"
                                disabled={!settingsDisplayName.trim() || settingsDisplayName.trim() === state.userName}
                                onClick={() => {
                                  const cleaned = settingsDisplayName.trim();
                                  if (!cleaned) return;
                                  onUpdateUserName(cleaned);
                                  notify(
                                    isEn ? `Saved display name "${cleaned}"` : `บันทึกชื่อเล่น "${cleaned}" แล้ว`
                                  );
                                }}
                                className="min-h-[40px] px-3.5 rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs font-medium disabled:opacity-45"
                              >
                                {isEn ? 'Save' : 'บันทึกชื่อ'}
                              </button>
                            )}
                          </div>

                          {onChangeFamilyAvatar && (
                            <div className="flex flex-wrap items-center gap-1.5">
                              {FAMILY_AVATAR_OPTIONS.map((em) => (
                                <button
                                  key={em}
                                  type="button"
                                  onClick={() => onChangeFamilyAvatar(em)}
                                  className={`w-8 h-8 rounded-xl text-base flex items-center justify-center border transition-all ${
                                    (state.familyAvatarEmoji || '🐱') === em
                                      ? 'border-[#2F6B4F] bg-[#2F6B4F]/15 scale-105'
                                      : 'border-black/8 dark:border-white/10 bg-white dark:bg-white/5 hover:border-[#2F6B4F]/50'
                                  }`}
                                >
                                  {em}
                                </button>
                              ))}
                            </div>
                          )}

                          {onChangeFamilyColor && (
                            <div className="pt-2 border-t border-black/6 dark:border-white/8 space-y-1.5">
                              <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-[#5E6B63] dark:text-[#98A69D]">
                                <span className="inline-flex items-center gap-1.5">
                                  <span
                                    className="w-2.5 h-2.5 rounded-full shrink-0"
                                    style={{ backgroundColor: myMemberColor }}
                                    aria-hidden="true"
                                  />
                                  <span>
                                    {isEn
                                      ? 'My Color (Progress Bars & Badges)'
                                      : 'สีประจำตัว (หลอดความคืบหน้า & รายชื่อ)'}
                                  </span>
                                </span>
                              </div>
                              <div className="flex flex-wrap items-center gap-2">
                                {FAMILY_MEMBER_COLOR_PRESETS.map((preset) => {
                                  const isSelected =
                                    myMemberColor.toUpperCase() === preset.hex.toUpperCase();
                                  return (
                                    <button
                                      key={preset.id}
                                      type="button"
                                      data-elderly-compact="true"
                                      onClick={() => onChangeFamilyColor(preset.hex)}
                                      title={isEn ? preset.nameEn : preset.nameTh}
                                      aria-label={isEn ? preset.nameEn : preset.nameTh}
                                      aria-pressed={isSelected}
                                      style={{ backgroundColor: preset.hex }}
                                      className={`w-7 h-7 rounded-full flex items-center justify-center transition-all cursor-pointer ${
                                        isSelected
                                          ? 'ring-2 ring-offset-2 ring-[#1A2620] dark:ring-white dark:ring-offset-[#17211C] scale-110'
                                          : 'opacity-85 hover:opacity-100 hover:scale-105'
                                      }`}
                                    >
                                      {isSelected && (
                                        <span className="text-[11px] font-bold text-white leading-none drop-shadow-xs">
                                          ✓
                                        </span>
                                      )}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </>
                      );
                    })()}
                  </div>

                  {familyRoom ? (
                    <div className="space-y-4">
                      <div className="rounded-2xl bg-[#FAF8F4] dark:bg-white/[0.04] border border-black/8 dark:border-white/10 p-4 space-y-3">
                        <div className="space-y-2.5 w-full">
                          <div className="w-full min-w-0">
                            {editingRoomName && onRenameFamilyRoom ? (
                              <form
                                onSubmit={async (e) => {
                                  e.preventDefault();
                                  const trimmed = roomNameDraft.trim();
                                  if (!trimmed) return;
                                  setSettingsFamilyBusy(true);
                                  try {
                                    await onRenameFamilyRoom(trimmed);
                                    setEditingRoomName(false);
                                  } finally {
                                    setSettingsFamilyBusy(false);
                                  }
                                }}
                                className="flex flex-wrap items-center gap-1.5"
                              >
                                <input
                                  type="text"
                                  maxLength={80}
                                  autoFocus
                                  value={roomNameDraft}
                                  onChange={(e) => setRoomNameDraft(e.target.value)}
                                  placeholder={isEn ? 'Family home name...' : 'ตั้งชื่อบ้านครอบครัว...'}
                                  className="flex-1 min-w-[140px] min-h-[36px] px-2.5 rounded-xl bg-white dark:bg-[#101714] border border-[#2F6B4F]/40 text-xs font-semibold outline-none focus:border-[#2F6B4F]"
                                />
                                <button
                                  type="submit"
                                  disabled={settingsFamilyBusy || !roomNameDraft.trim()}
                                  className="min-h-[36px] px-3 rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] disabled:opacity-50 text-white text-xs font-semibold whitespace-nowrap"
                                >
                                  {isEn ? 'Save' : 'บันทึก'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingRoomName(false)}
                                  className="min-h-[36px] px-2.5 rounded-xl border border-black/10 dark:border-white/15 text-xs text-[#5E6B63] dark:text-[#98A69D]"
                                >
                                  {isEn ? 'Cancel' : 'ยกเลิก'}
                                </button>
                              </form>
                            ) : (
                              <div className="w-full text-base font-bold leading-snug break-words text-[#1A2620] dark:text-white">
                                🏡 {familyRoom.roomName}
                              </div>
                            )}
                            <div className="text-xs text-[#5E6B63] dark:text-[#98A69D] mt-0.5 leading-snug break-words">
                              <span className="font-mono-num font-semibold whitespace-nowrap">
                                {approvedFamilyMemberCount}/{MAX_FAMILY_MEMBERS}{' '}
                                {isEn ? 'members' : 'คน'}
                              </span>{' '}
                              · {familyRoom.sharedGoals.length}{' '}
                              {isEn ? 'shared goals' : 'เป้าหมายร่วมกัน'}
                            </div>
                          </div>

                          {/* Dedicated Row 2: Edit Name Button + Sync Badge + Invite Code */}
                          <div className="flex flex-wrap items-center gap-2 pt-0.5">
                            {!editingRoomName && onRenameFamilyRoom && (
                              <button
                                type="button"
                                data-elderly-compact="true"
                                onClick={() => {
                                  setRoomNameDraft(familyRoom.roomName || '');
                                  setEditingRoomName(true);
                                }}
                                aria-label={isEn ? 'Edit family home name' : 'แก้ไขชื่อบ้านครอบครัว'}
                                title={isEn ? 'Edit home name' : 'แก้ไขชื่อบ้าน'}
                                className="min-h-[38px] px-2.5 rounded-xl border border-black/10 dark:border-white/15 bg-white dark:bg-[#101714] text-[#5E6B63] dark:text-[#98A69D] hover:text-[#2F6B4F] hover:border-[#2F6B4F] inline-flex items-center justify-center gap-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                              >
                                <PenLine className="w-3.5 h-3.5 shrink-0" />
                                <span>{isEn ? 'Edit' : 'แก้ไข'}</span>
                              </button>
                            )}
                            <span
                              data-senior-keep-size="true"
                              className="inline-flex items-center min-h-[34px] text-[13px] font-semibold px-2.5 py-1 rounded-xl bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D] whitespace-nowrap shrink-0"
                            >
                              {isFamilyCloudMode
                                ? isEn
                                  ? 'Live Cloud Sync'
                                  : 'ซิงก์เรียลไทม์'
                                : isEn
                                ? 'Local Mode'
                                : 'โหมดในเครื่อง'}
                            </span>
                            <button
                              type="button"
                              data-elderly-compact="true"
                              onClick={() => {
                                navigator.clipboard?.writeText(familyRoom.inviteCode).catch(() => {});
                                notify(
                                  isEn
                                    ? `Copied room code ${familyRoom.inviteCode}`
                                    : `คัดลอกรหัสบ้าน ${familyRoom.inviteCode} แล้ว`
                                );
                              }}
                              className="min-h-[38px] px-3 rounded-xl bg-white dark:bg-[#101714] border border-black/10 dark:border-white/15 hover:border-[#2F6B4F] text-xs font-mono-num font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                            >
                              <span>{familyRoom.inviteCode}</span>
                              <Copy className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                            </button>
                          </div>

                          {isFamilyCloudMode &&
                            (devModeUnlocked || familyInviteSyncError) &&
                            (() => {
                              const activeFb = getActiveFirebaseConfig();
                              return (
                                <div className="space-y-2 pt-0.5">
                                  {devModeUnlocked && (
                                    <div className="text-[11px] font-mono-num text-[#5E6B63] dark:text-[#98A69D] break-all">
                                      ☁️ {isEn ? 'Project' : 'โปรเจกต์'}: {activeFb.projectId || '-'} · DB:{' '}
                                      {activeFb.databaseId}
                                    </div>
                                  )}
                                  {familyInviteSyncError && (
                                    <div
                                      role="alert"
                                      className="w-full rounded-xl bg-rose-500/10 border border-rose-500/30 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300 leading-relaxed break-words"
                                    >
                                      {familyInviteSyncError}
                                    </div>
                                  )}
                                </div>
                              );
                            })()}
                        </div>

                        {/* Host-Only Pending Join Requests Queue (shown above Home Members only when requests exist) */}
                        {isFamilyHost && pendingFamilyJoinRequests.length > 0 && (
                          <div className="pt-2.5 border-t border-amber-500/25 space-y-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2 w-full">
                              <div className="text-xs sm:text-sm font-bold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                                <Clock className="w-4 h-4 shrink-0" />
                                <span>
                                  {isEn
                                    ? 'Pending Requests'
                                    : 'คำขอเข้าร่วมที่รออนุมัติ'}
                                </span>
                              </div>
                              <span
                                data-senior-keep-size="true"
                                className="px-2.5 py-0.5 rounded-full text-[12px] font-bold bg-amber-500/18 text-amber-800 dark:text-amber-200 border border-amber-500/35 whitespace-nowrap shrink-0"
                              >
                                {isEn
                                  ? `Pending ${pendingFamilyJoinRequests.length}`
                                  : `รออนุมัติ ${pendingFamilyJoinRequests.length}`}
                              </span>
                            </div>

                            {isFamilyRoomFull && (
                              <div
                                role="status"
                                className="w-full rounded-2xl bg-amber-500/12 dark:bg-amber-500/15 border border-amber-500/35 px-3.5 py-2.5 text-xs sm:text-sm text-amber-900 dark:text-amber-200 leading-relaxed break-words"
                              >
                                <span className="font-bold">
                                  {isEn
                                    ? `Home is full (${MAX_FAMILY_MEMBERS}/${MAX_FAMILY_MEMBERS} members)`
                                    : `สมาชิกครบ ${MAX_FAMILY_MEMBERS}/${MAX_FAMILY_MEMBERS} คนแล้ว`}
                                </span>{' '}
                                —{' '}
                                {isEn
                                  ? 'Remove an existing member first to approve a new request, or decline below.'
                                  : 'ลบสมาชิกเก่าออกก่อนจึงจะกดอนุมัติคนใหม่ได้ (ยังกดปฏิเสธได้ตามปกติ)'}
                              </div>
                            )}

                            <div className="space-y-2.5">
                              {pendingFamilyJoinRequests.map((req) => (
                                <div
                                  key={req.uid}
                                  className="rounded-2xl bg-white dark:bg-[#101714] border border-amber-500/30 p-3.5 space-y-3"
                                >
                                  {/* Row 1: Full-width requester avatar + nickname (never squeezed in 22px Senior Mode) */}
                                  <div
                                    data-no-elderly-wrap="true"
                                    className="flex items-center gap-2.5 w-full min-w-0"
                                  >
                                    <span className="w-10 h-10 rounded-xl bg-amber-500/12 border border-amber-500/25 text-xl flex items-center justify-center shrink-0">
                                      {req.avatarEmoji || '🐱'}
                                    </span>
                                    <div className="min-w-0 flex-1">
                                      <div className="text-sm sm:text-base font-bold text-[#1A2620] dark:text-[#EDF2EE] leading-snug break-words">
                                        {req.displayName}
                                      </div>
                                      <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] leading-snug">
                                        {isEn
                                          ? 'Wants to join your family home'
                                          : 'ขอเข้าร่วมบ้านครอบครัวของคุณ'}
                                      </div>
                                    </div>
                                  </div>

                                  {isFamilyRoomFull && (
                                    <div className="w-full text-xs font-semibold text-amber-800 dark:text-amber-300 leading-snug break-words">
                                      {isEn
                                        ? `Member limit reached (${MAX_FAMILY_MEMBERS}/${MAX_FAMILY_MEMBERS})`
                                        : `สมาชิกครบ ${MAX_FAMILY_MEMBERS}/${MAX_FAMILY_MEMBERS} คนแล้ว`}
                                    </div>
                                  )}

                                  {/* Row 2: Side-by-side Approve & Reject buttons (grid-cols-2) */}
                                  <div className="grid grid-cols-2 gap-2 w-full">
                                    <button
                                      type="button"
                                      disabled={
                                        settingsFamilyBusy ||
                                        isFamilyRoomFull ||
                                        !onApproveFamilyJoinRequest
                                      }
                                      onClick={async () => {
                                        if (!onApproveFamilyJoinRequest || isFamilyRoomFull) return;
                                        setSettingsFamilyBusy(true);
                                        try {
                                          await onApproveFamilyJoinRequest(req);
                                          notify(
                                            isEn
                                              ? `Approved ${req.displayName}!`
                                              : `อนุมัติ "${req.displayName}" เข้าบ้านแล้ว`
                                          );
                                        } catch (err) {
                                          notify(
                                            toFriendlySettingsError(
                                              err,
                                              'ไม่สามารถอนุมัติคำขอเข้าบ้านได้ในขณะนี้ กรุณาลองใหม่อีกครั้งค่ะ',
                                              'Could not approve this join request right now. Please try again.',
                                              isEn
                                            )
                                          );
                                        } finally {
                                          setSettingsFamilyBusy(false);
                                        }
                                      }}
                                      className="min-h-[44px] px-3 py-2 rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                                    >
                                      <span>✓</span>
                                      <span>{isEn ? 'Approve' : 'อนุมัติ'}</span>
                                    </button>
                                    <button
                                      type="button"
                                      disabled={settingsFamilyBusy || !onRejectFamilyJoinRequest}
                                      onClick={async () => {
                                        if (!onRejectFamilyJoinRequest) return;
                                        setSettingsFamilyBusy(true);
                                        try {
                                          await onRejectFamilyJoinRequest(req);
                                          notify(
                                            isEn
                                              ? `Declined ${req.displayName}`
                                              : `ปฏิเสธคำขอของ "${req.displayName}" แล้ว`
                                          );
                                        } catch (err) {
                                          notify(
                                            toFriendlySettingsError(
                                              err,
                                              'ไม่สามารถปฏิเสธคำขอได้ในขณะนี้ กรุณาลองใหม่อีกครั้งค่ะ',
                                              'Could not decline this request right now. Please try again.',
                                              isEn
                                            )
                                          );
                                        } finally {
                                          setSettingsFamilyBusy(false);
                                        }
                                      }}
                                      className="min-h-[44px] px-3 py-2 rounded-xl border border-rose-500/35 bg-rose-500/8 hover:bg-rose-500/15 text-rose-600 dark:text-rose-400 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap disabled:opacity-50 transition-colors cursor-pointer"
                                    >
                                      <span>✕</span>
                                      <span>{isEn ? 'Reject' : 'ปฏิเสธ'}</span>
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Household Members List */}
                        <div className="pt-2 border-t border-black/8 dark:border-white/10 space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2 w-full">
                            <div className="text-xs sm:text-sm font-semibold text-[#5E6B63] dark:text-[#98A69D] leading-snug">
                              {isEn ? 'Home Members' : 'รายชื่อสมาชิกในบ้าน'}
                            </div>
                            <span
                              data-senior-keep-size="true"
                              className={`px-2.5 py-0.5 rounded-full text-[12px] font-mono-num font-bold whitespace-nowrap shrink-0 border ${
                                isFamilyRoomFull
                                  ? 'bg-amber-500/15 text-amber-800 dark:text-amber-200 border-amber-500/35'
                                  : 'bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D] border-[#2F6B4F]/25'
                              }`}
                            >
                              {approvedFamilyMemberCount}/{MAX_FAMILY_MEMBERS}{' '}
                              {isEn ? 'members' : 'คน'}
                            </span>
                          </div>

                          <div className="flex flex-wrap gap-2">
                            {approvedFamilyMembers.map((mem) => {
                              const isSelf = mem.uid === currentFamilyUid;
                              const isRoomOwner = mem.uid === familyRoom.ownerId;
                              const canHostRemove =
                                isFamilyHost && !isRoomOwner && Boolean(onRemoveFamilyMember);
                              const isConfirmingRemove = confirmRemoveMemberUid === mem.uid;
                              const logicalTodayKey = getLogicalTodayKey(state.customDayStart);
                              const isTodayFresh = mem.todayDate
                                ? mem.todayDate === logicalTodayKey
                                : (() => {
                                    if (!mem.lastActiveAt) return false;
                                    const parsed = new Date(mem.lastActiveAt);
                                    if (Number.isNaN(parsed.getTime())) return false;
                                    return (
                                      getLogicalTodayKey(state.customDayStart, parsed) ===
                                      logicalTodayKey
                                    );
                                  })();
                              const moodEmoji =
                                mem.privacy?.shareMood && isTodayFresh && mem.todayMoodScore
                                  ? ['', '🌧️', '🥺', '😌', '😊', '🥰'][mem.todayMoodScore]
                                  : null;
                              const memberColor = getFamilyMemberColor(
                                mem.uid,
                                familyRoom,
                                isSelf ? state.familyMemberColor : undefined
                              );
                              return (
                                <div
                                  key={mem.uid}
                                  style={{ borderColor: `${memberColor}66` }}
                                  className="inline-flex flex-wrap items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#101714] border text-xs max-w-full"
                                >
                                  <span
                                    className="w-2.5 h-2.5 rounded-full shrink-0"
                                    style={{ backgroundColor: memberColor }}
                                    aria-hidden="true"
                                  />
                                  <span
                                    className="w-6 h-6 rounded-lg bg-[#FAF8F4] dark:bg-white/5 border flex items-center justify-center text-sm shrink-0"
                                    style={{ borderColor: memberColor }}
                                  >
                                    {mem.avatarEmoji || '🐱'}
                                  </span>
                                  <span className="font-medium break-words">{mem.displayName}</span>
                                  {isRoomOwner && (
                                    <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-amber-500/15 text-amber-800 dark:text-amber-300 font-semibold whitespace-nowrap">
                                      {isEn ? 'Host' : 'เจ้าของบ้าน'}
                                    </span>
                                  )}
                                  {isSelf && (
                                    <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D] whitespace-nowrap">
                                      {isEn ? 'You' : 'คุณ'}
                                    </span>
                                  )}
                                  {moodEmoji && <span title="Mood">{moodEmoji}</span>}
                                  {canHostRemove && !isConfirmingRemove && (
                                    <button
                                      type="button"
                                      data-elderly-compact="true"
                                      disabled={settingsFamilyBusy}
                                      onClick={() => setConfirmRemoveMemberUid(mem.uid)}
                                      aria-label={
                                        isEn
                                          ? `Remove ${mem.displayName}`
                                          : `ลบ ${mem.displayName} ออกจากบ้าน`
                                      }
                                      className="ml-0.5 px-2 py-0.5 rounded-lg border border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 text-[11px] font-semibold whitespace-nowrap cursor-pointer"
                                    >
                                      ✕ {isEn ? 'Remove' : 'ลบออก'}
                                    </button>
                                  )}
                                  {canHostRemove && isConfirmingRemove && (
                                    <span className="inline-flex items-center gap-1 ml-0.5">
                                      <button
                                        type="button"
                                        data-elderly-compact="true"
                                        disabled={settingsFamilyBusy}
                                        onClick={async () => {
                                          if (!onRemoveFamilyMember) return;
                                          setSettingsFamilyBusy(true);
                                          try {
                                            await onRemoveFamilyMember(mem.uid);
                                            setConfirmRemoveMemberUid(null);
                                          } catch (err) {
                                            notify(
                                              toFriendlySettingsError(
                                                err,
                                                'ไม่สามารถลบสมาชิกออกจากบ้านได้ในขณะนี้ กรุณาลองใหม่อีกครั้งค่ะ',
                                                'Could not remove this member right now. Please try again.',
                                                isEn
                                              )
                                            );
                                          } finally {
                                            setSettingsFamilyBusy(false);
                                          }
                                        }}
                                        className="px-2 py-0.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold whitespace-nowrap cursor-pointer disabled:opacity-50"
                                      >
                                        {isEn ? 'Confirm' : 'ยืนยันลบ'}
                                      </button>
                                      <button
                                        type="button"
                                        data-elderly-compact="true"
                                        onClick={() => setConfirmRemoveMemberUid(null)}
                                        className="px-2 py-0.5 rounded-lg border border-black/15 dark:border-white/20 text-[11px] whitespace-nowrap cursor-pointer"
                                      >
                                        {isEn ? 'Cancel' : 'ยกเลิก'}
                                      </button>
                                    </span>
                                  )}
                                </div>
                              );
                            })}
                          </div>

                          {!isFamilyCloudMode && onAddLocalMember && (
                            <div className="space-y-2 pt-1">
                              {isFamilyRoomFull && (
                                <div className="w-full rounded-xl bg-amber-500/12 border border-amber-500/30 px-3 py-2 text-xs font-semibold text-amber-800 dark:text-amber-200 leading-relaxed break-words">
                                  {isEn
                                    ? `Home is full (${MAX_FAMILY_MEMBERS}/${MAX_FAMILY_MEMBERS} members). Remove an existing member to add someone new.`
                                    : `สมาชิกครบ ${MAX_FAMILY_MEMBERS}/${MAX_FAMILY_MEMBERS} คนแล้ว ลบสมาชิกเก่าออกก่อนจึงจะเพิ่มคนใหม่ได้`}
                                </div>
                              )}
                              <div className="flex flex-wrap items-center gap-1.5">
                                <select
                                  value={newLocalMemberEmoji}
                                  disabled={isFamilyRoomFull}
                                  onChange={(e) => setNewLocalMemberEmoji(e.target.value)}
                                  aria-label="Member Avatar"
                                  className="min-h-[36px] px-2 rounded-xl bg-white dark:bg-[#101714] border border-black/10 dark:border-white/15 text-sm disabled:opacity-45"
                                >
                                  {FAMILY_AVATAR_OPTIONS.map((em) => (
                                    <option key={em} value={em}>
                                      {em}
                                    </option>
                                  ))}
                                </select>
                                <input
                                  type="text"
                                  maxLength={40}
                                  disabled={isFamilyRoomFull}
                                  value={newLocalMemberName}
                                  onChange={(e) => setNewLocalMemberName(e.target.value)}
                                  placeholder={isEn ? 'Add partner / family member...' : 'เพิ่มชื่อคนรักหรือคนในบ้าน...'}
                                  className="flex-1 min-w-[140px] min-h-[36px] px-3 rounded-xl bg-white dark:bg-[#101714] border border-black/10 dark:border-white/15 text-xs outline-none focus:border-[#2F6B4F] disabled:opacity-45"
                                />
                                <button
                                  type="button"
                                  disabled={isFamilyRoomFull || !newLocalMemberName.trim()}
                                  onClick={() => {
                                    const cleaned = newLocalMemberName.trim();
                                    if (!cleaned || isFamilyRoomFull) return;
                                    onAddLocalMember(cleaned, newLocalMemberEmoji);
                                    setNewLocalMemberName('');
                                    notify(isEn ? `Added ${cleaned}` : `เพิ่ม "${cleaned}" เข้าบ้านแล้ว`);
                                  }}
                                  className="min-h-[36px] px-3 rounded-xl bg-[#2F6B4F] text-white text-xs font-medium disabled:opacity-45"
                                >
                                  + {isEn ? 'Add' : 'เพิ่มสมาชิก'}
                                </button>
                              </div>
                            </div>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          {!isFamilyCloudMode && onSignInCloud && (
                            <button
                              type="button"
                              onClick={() => {
                                if (!isPro) {
                                  onRequestPro?.('sync');
                                  return;
                                }
                                void onSignInCloud();
                              }}
                              className="min-h-[38px] px-3.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-medium inline-flex items-center gap-1.5"
                            >
                              {!isPro ? <Lock className="w-3.5 h-3.5" /> : <Cloud className="w-3.5 h-3.5" />}
                              <span>
                                {!isPro
                                  ? isEn
                                    ? 'Google Live Sync (Pro)'
                                    : 'ซิงก์ข้ามเครื่อง (Pro)'
                                  : isEn
                                  ? 'Connect Google Live Sync'
                                  : 'เชื่อม Google ซิงก์ข้ามเครื่อง'}
                              </span>
                            </button>
                          )}
                          {onLeaveFamilyRoom && (
                            <button
                              type="button"
                              onClick={async () => {
                                setSettingsFamilyBusy(true);
                                try {
                                  await onLeaveFamilyRoom();
                                  notify(isEn ? 'Left family home.' : 'ออกจากบ้านครอบครัวแล้ว');
                                } finally {
                                  setSettingsFamilyBusy(false);
                                }
                              }}
                              disabled={settingsFamilyBusy}
                              className="min-h-[38px] px-3.5 rounded-xl border border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 text-xs font-medium inline-flex items-center gap-1.5"
                            >
                              <LogOut className="w-3.5 h-3.5" />
                              <span>{isEn ? 'Leave Home' : 'ออกจากบ้านนี้'}</span>
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Selective Sharing Toggles */}
                      {onUpdateFamilyPrivacy && (
                        <div className="space-y-2.5">
                          <div className="text-xs font-semibold text-[#5E6B63] dark:text-[#98A69D]">
                            {isEn ? 'Choose what to share with family' : 'เลือกข้อมูลที่อนุญาตให้แชร์ในบ้าน'}
                          </div>
                          {(
                            [
                              {
                                key: 'shareSharedGoals' as const,
                                th: 'เป้าหมายร่วมกัน',
                                en: 'Co-op Shared Goals',
                              },
                              {
                                key: 'shareFamilyCalendarAndList' as const,
                                th: 'ปฏิทินนัดหมายครอบครัว & ลิสต์ของใช้/มื้ออาหารในบ้าน',
                                en: 'Family Calendar & House Shopping/Meal List',
                              },
                              {
                                key: 'shareMood' as const,
                                th: 'อัปเดตสถานะอารมณ์ประจำวันแบบย่อ (เฉพาะไอคอน ไม่แชร์ไดอารี่)',
                                en: 'Daily mood status (icon only, no diary text)',
                              },
                              {
                                key: 'shareRestDay' as const,
                                th: 'แชร์สถานะวันพักใจ',
                                en: 'Share Rest Day status',
                              },
                            ] as const
                          ).map((row) => {
                            const fp = { ...DEFAULT_FAMILY_PRIVACY, ...(state.familyPrivacy || {}) };
                            const active = fp[row.key];
                            return (
                              <button
                                key={row.key}
                                type="button"
                                onClick={() => onUpdateFamilyPrivacy({ [row.key]: !active })}
                                className="w-full min-h-[46px] px-3.5 py-2.5 rounded-2xl bg-[#FAF8F4] dark:bg-white/[0.04] border border-black/8 dark:border-white/10 flex items-center justify-between gap-3 text-left"
                              >
                                <span className="text-xs sm:text-sm font-medium leading-snug">
                                  {isEn ? row.en : row.th}
                                </span>
                                <span
                                  className={`w-10 h-6 rounded-full p-0.5 transition-colors shrink-0 flex items-center ${
                                    active
                                      ? 'bg-[#2F6B4F] justify-end'
                                      : 'bg-black/15 dark:bg-white/20 justify-start'
                                  }`}
                                >
                                  <span className="w-5 h-5 rounded-full bg-white shadow-sm" />
                                </span>
                              </button>
                            );
                          })}
                          <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] pt-1">
                            {isEn
                              ? '🔒 Private diaries, Scrapbook pages, and personal finances never leave your private space.'
                              : '🔒 หน้าไดอารี่ บันทึกความฝัน และรายรับ-รายจ่ายส่วนตัวจะไม่มีวันถูกแชร์ออกไป'}
                          </p>
                        </div>
                      )}
                    </div>
                  ) : myPendingFamilyJoin ? (
                    /* Requester Pending Status Card — Zero room/member/goal data exposed until Host approves */
                    <div className="rounded-2xl bg-amber-500/10 dark:bg-amber-500/12 border border-amber-500/30 p-4 sm:p-5 space-y-3.5">
                      <div
                        data-no-elderly-wrap="true"
                        className="flex items-start gap-3 w-full min-w-0"
                      >
                        <div className="w-11 h-11 rounded-2xl bg-amber-500/18 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                          <Clock className="w-5 h-5" />
                        </div>
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="text-base font-bold text-[#1A2620] dark:text-white leading-snug break-words">
                            {isEn
                              ? 'Request Sent · Waiting for Host Approval'
                              : 'ส่งคำขอแล้ว รอเจ้าของบ้านอนุมัติ'}
                          </div>
                          <div className="text-xs sm:text-sm text-[#4A5850] dark:text-[#C5D1CA] leading-relaxed break-words">
                            {isEn
                              ? `Home: "${myPendingFamilyJoin.roomName}" (${myPendingFamilyJoin.inviteCode}). Members, shared goals, and home details stay private until the host approves your request.`
                              : `บ้าน: "${myPendingFamilyJoin.roomName}" (รหัส ${myPendingFamilyJoin.inviteCode}) · ข้อมูลสมาชิกและเป้าหมายร่วมกันจะแสดงเมื่อเจ้าของบ้านกดอนุมัติแล้วเท่านั้น`}
                          </div>
                        </div>
                      </div>

                      {onCancelPendingFamilyJoin && (
                        <button
                          type="button"
                          disabled={settingsFamilyBusy}
                          onClick={async () => {
                            setSettingsFamilyBusy(true);
                            try {
                              await onCancelPendingFamilyJoin();
                              notify(
                                isEn ? 'Join request canceled.' : 'ยกเลิกคำขอเข้าร่วมบ้านแล้ว'
                              );
                            } catch (err) {
                              notify(
                                toFriendlySettingsError(
                                  err,
                                  'ไม่สามารถยกเลิกคำขอเข้าร่วมบ้านได้ในขณะนี้ กรุณาลองใหม่อีกครั้งค่ะ',
                                  'Could not cancel the join request right now. Please try again.',
                                  isEn
                                )
                              );
                            } finally {
                              setSettingsFamilyBusy(false);
                            }
                          }}
                          className="w-full min-h-[46px] px-4 py-2.5 rounded-xl border border-rose-500/35 bg-white dark:bg-[#101714] hover:bg-rose-500/10 text-rose-600 dark:text-rose-400 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 disabled:opacity-50 transition-colors cursor-pointer"
                        >
                          <span>✕</span>
                          <span>{isEn ? 'Cancel Request' : 'ยกเลิกคำขอ'}</span>
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {devModeUnlocked && cloudUser && (() => {
                        const activeFb = getActiveFirebaseConfig();
                        return (
                          <div className="text-[11px] font-mono-num text-[#5E6B63] dark:text-[#98A69D] px-1 break-all">
                            ☁️ {isEn ? 'Cloud Target' : 'เซิร์ฟเวอร์คลาวด์'}: {activeFb.projectId || '-'} · DB:{' '}
                            {activeFb.databaseId}
                          </div>
                        );
                      })()}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="rounded-2xl bg-[#FAF8F4] dark:bg-white/[0.04] border border-black/8 dark:border-white/10 p-4 space-y-2.5 flex flex-col justify-between">
                          <div className="space-y-2.5">
                            <div className="text-xs font-semibold flex items-center justify-between gap-1.5">
                              <span className="flex items-center gap-1.5">
                                <Plus className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D]" />
                                <span>{isEn ? 'Create Family Space' : 'สร้างบ้านครอบครัวใหม่'}</span>
                              </span>
                              {!isPro && (
                                <span className="inline-flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-amber-500 text-white">
                                  <Lock className="w-2.5 h-2.5" />
                                  PRO
                                </span>
                              )}
                            </div>
                            <input
                              type="text"
                              maxLength={80}
                              value={settingsFamilyName}
                              onChange={(e) => setSettingsFamilyName(e.target.value)}
                              placeholder={isEn ? 'Our Cat House' : 'ตั้งชื่อบ้านของเรา'}
                              className="w-full min-h-[40px] px-3 rounded-xl bg-white dark:bg-[#101714] border border-black/10 dark:border-white/15 text-xs outline-none focus:border-[#2F6B4F]"
                            />
                            {!isPro && (
                              <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] leading-snug">
                                {isEn
                                  ? 'Host-Pays: 1 Pro host can create a room and invite Free members to join together.'
                                  : 'โฮสต์จ่ายคนเดียว: ผู้ใช้ Pro สร้างห้องแล้วชวนสมาชิกสายฟรีเข้าร่วมได้ทันที'}
                              </p>
                            )}
                            {familyCreateError && (
                              <div
                                role="alert"
                                className="w-full rounded-xl bg-rose-500/10 border border-rose-500/30 px-3 py-2 text-xs sm:text-sm font-semibold text-rose-700 dark:text-rose-300 leading-relaxed break-words"
                              >
                                {familyCreateError}
                              </div>
                            )}
                          </div>
                          {!isPro ? (
                            <button
                              type="button"
                              onClick={() => onRequestPro?.('family')}
                              className="w-full min-h-[40px] rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              <Lock className="w-3.5 h-3.5" />
                              <span>{isEn ? 'Upgrade Pro to Create Space' : 'อัปเกรด Pro เพื่อสร้างบ้านครอบครัว'}</span>
                            </button>
                          ) : !cloudUser ? (
                            <button
                              type="button"
                              disabled={settingsFamilyBusy || !onSignInCloud}
                              onClick={() => {
                                if (onSignInCloud) void onSignInCloud();
                              }}
                              className="w-full min-h-[40px] rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                            >
                              <Cloud className="w-3.5 h-3.5" />
                              <span>
                                {isEn
                                  ? 'Sign in with Google to Create Space'
                                  : 'เข้าสู่ระบบ Google เพื่อสร้างบ้าน'}
                              </span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={settingsFamilyBusy || !onCreateFamilyRoom}
                              onClick={async () => {
                                if (!onCreateFamilyRoom) return;
                                setFamilyCreateError('');
                                setSettingsFamilyBusy(true);
                                try {
                                  await onCreateFamilyRoom(
                                    settingsFamilyName.trim() || (isEn ? 'Our Cat House' : 'บ้านแมวของเรา'),
                                    true
                                  );
                                  notify(
                                    isEn ? 'Created your Family Space!' : 'สร้างบ้านครอบครัวเรียบร้อยแล้ว!'
                                  );
                                } catch (err) {
                                  const msg = toFriendlySettingsError(
                                    err,
                                    'ไม่สามารถสร้างบ้านครอบครัวได้ในขณะนี้ กรุณาลองใหม่อีกครั้งค่ะ',
                                    'Could not create a Family Space right now. Please try again.',
                                    isEn
                                  );
                                  setFamilyCreateError(msg);
                                  notify(msg);
                                } finally {
                                  setSettingsFamilyBusy(false);
                                }
                              }}
                              className="w-full min-h-[40px] rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                            >
                              {isEn ? 'Create Cloud Space & Get Code' : 'สร้างบ้าน & รับรหัสเชิญ'}
                            </button>
                          )}
                        </div>

                        <div className="rounded-2xl bg-[#FAF8F4] dark:bg-white/[0.04] border border-black/8 dark:border-white/10 p-4 space-y-2.5 flex flex-col justify-between">
                          <div className="space-y-2.5">
                            <div className="text-xs font-semibold flex items-center justify-between gap-1.5">
                              <span className="flex items-center gap-1.5">
                                <KeyRound className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                                <span>{isEn ? 'Join with Invite Code' : 'เข้าร่วมด้วยรหัส 6 หลัก'}</span>
                              </span>
                              {!isPro && (
                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent-dark-text)]">
                                  {isEn ? 'Free' : 'เข้าฟรี'}
                                </span>
                              )}
                            </div>
                            <input
                              type="text"
                              maxLength={40}
                              value={settingsDisplayName}
                              onChange={(e) => setSettingsDisplayName(e.target.value)}
                              placeholder={isEn ? 'Your nickname (e.g. Mint)' : 'ชื่อเล่นของคุณ (เช่น มิ้นท์)'}
                              className="w-full min-h-[40px] px-3 rounded-xl bg-white dark:bg-[#101714] border border-black/10 dark:border-white/15 text-xs outline-none focus:border-[#2F6B4F]"
                            />
                            <input
                              type="text"
                              maxLength={12}
                              value={settingsFamilyCode}
                              onChange={(e) => {
                                setSettingsFamilyCode(normalizeInviteCode(e.target.value));
                                if (familyJoinError) setFamilyJoinError('');
                              }}
                              placeholder="CAT7K9"
                              className="w-full min-h-[40px] px-3 rounded-xl bg-white dark:bg-[#101714] border border-black/10 dark:border-white/15 text-xs font-mono-num uppercase tracking-wider outline-none focus:border-[#2F6B4F]"
                            />
                            {familyJoinError && (
                              <div
                                role="alert"
                                className="w-full rounded-xl bg-rose-500/10 border border-rose-500/30 px-3 py-2 text-xs sm:text-sm font-semibold text-rose-700 dark:text-rose-300 leading-relaxed break-words"
                              >
                                {familyJoinError}
                              </div>
                            )}
                          </div>
                          <button
                            type="button"
                            disabled={
                              settingsFamilyBusy ||
                              normalizeInviteCode(settingsFamilyCode).length < 6 ||
                              !onJoinFamilyRoom
                            }
                            onClick={async () => {
                              if (!onJoinFamilyRoom) return;
                              setFamilyJoinError('');
                              setSettingsFamilyBusy(true);
                              try {
                                await onJoinFamilyRoom(
                                  normalizeInviteCode(settingsFamilyCode),
                                  settingsDisplayName.trim() || undefined
                                );
                                setSettingsFamilyCode('');
                              } catch (err) {
                                const msg = toFriendlySettingsError(
                                  err,
                                  'ไม่สามารถส่งคำขอเข้าร่วมบ้านได้ในขณะนี้ กรุณาตรวจสอบรหัสแล้วลองใหม่อีกครั้งค่ะ',
                                  'Could not request to join this Family Space right now. Please check the code and try again.',
                                  isEn
                                );
                                setFamilyJoinError(msg);
                                notify(msg);
                              } finally {
                                setSettingsFamilyBusy(false);
                              }
                            }}
                            className="w-full min-h-[40px] rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                          >
                            {isEn ? 'Request to Join' : 'ขอเข้าร่วมบ้าน'}
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Mandatory Explicit Confirmation Modal before Google Drive Upload or Local Data Restore */}
      {driveConfirmDialog && (
        <div
          className="fixed inset-0 z-[60] bg-black/55 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="drive-confirm-title"
          onClick={() => setDriveConfirmDialog(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="my-auto w-full max-w-sm max-h-[85dvh] overflow-y-auto overscroll-contain pb-safe bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/15 rounded-3xl p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-start gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D] flex items-center justify-center shrink-0">
                {driveConfirmDialog.mode === 'upload' ? (
                  <CloudUpload className="w-5 h-5" />
                ) : (
                  <CloudDownload className="w-5 h-5" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <h3 id="drive-confirm-title" className="text-sm sm:text-base font-semibold">
                  {driveConfirmDialog.mode === 'upload'
                    ? isEn
                      ? 'Confirm Google Drive Backup'
                      : 'ยืนยันการสำรองข้อมูลขึ้น Google Drive'
                    : isEn
                    ? 'Review Backup Before Restore'
                    : 'ตรวจสอบข้อมูลสำรองก่อนกู้คืน'}
                </h3>
                {driveConfirmDialog.mode === 'upload' ? (
                  <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] mt-1 leading-relaxed">
                    {isEn
                      ? `This will ${
                          driveConfirmDialog.existingModifiedTime ? 'overwrite' : 'create'
                        } "${DRIVE_BACKUP_FILENAME}" in your Google Drive with ${
                          state.goals.length
                        } goals, ${state.cats.length} cats, and ${
                          state.bujoEntries.length
                        } journal entries.`
                      : `ระบบจะ${
                          driveConfirmDialog.existingModifiedTime ? 'บันทึกทับ' : 'สร้าง'
                        }ไฟล์ "${DRIVE_BACKUP_FILENAME}" บน Google Drive ของคุณ (เป้าหมาย ${
                          state.goals.length
                        } ข้อ · น้องแมว ${state.cats.length} ตัว · บันทึก ${
                          state.bujoEntries.length
                        } รายการ)`}
                  </p>
                ) : (
                  <div className="mt-2 space-y-2.5 text-xs">
                    {(driveConfirmDialog.summary.fileName ||
                      driveConfirmDialog.summary.exportedAt) && (
                      <div className="rounded-xl bg-[#FAF8F4] dark:bg-white/[0.04] border border-black/8 dark:border-white/10 px-3 py-2 space-y-0.5 text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                        {driveConfirmDialog.summary.fileName && (
                          <div className="font-medium text-[#1A2620] dark:text-[#EDF2EE] break-all">
                            {driveConfirmDialog.summary.fileName}
                          </div>
                        )}
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          {formatBackupDateLabel(
                            driveConfirmDialog.summary.exportedAt,
                            state.language
                          ) && (
                            <span>
                              {isEn ? 'Exported: ' : 'สำรองเมื่อ: '}
                              {formatBackupDateLabel(
                                driveConfirmDialog.summary.exportedAt,
                                state.language
                              )}
                            </span>
                          )}
                          {typeof driveConfirmDialog.summary.schemaVersion === 'number' && (
                            <span className="font-mono-num">
                              · v{driveConfirmDialog.summary.schemaVersion}
                            </span>
                          )}
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-2">
                      <div className="rounded-xl bg-[#FAF8F4] dark:bg-white/[0.04] border border-black/8 dark:border-white/10 px-3 py-2">
                        <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                          {isEn ? 'Cats' : 'น้องแมว'}
                        </div>
                        <div className="text-sm font-bold font-mono-num text-[#1A2620] dark:text-white">
                          {driveConfirmDialog.summary.catsCount.toLocaleString(
                            isEn ? 'en-US' : 'th-TH'
                          )}{' '}
                          <span className="text-[11px] font-normal text-[#5E6B63] dark:text-[#98A69D]">
                            {isEn ? 'cats' : 'ตัว'}
                          </span>
                        </div>
                      </div>
                      <div className="rounded-xl bg-[#FAF8F4] dark:bg-white/[0.04] border border-black/8 dark:border-white/10 px-3 py-2">
                        <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                          {isEn ? 'Goals' : 'เป้าหมาย'}
                        </div>
                        <div className="text-sm font-bold font-mono-num text-[#1A2620] dark:text-white">
                          {driveConfirmDialog.summary.goalsCount.toLocaleString(
                            isEn ? 'en-US' : 'th-TH'
                          )}{' '}
                          <span className="text-[11px] font-normal text-[#5E6B63] dark:text-[#98A69D]">
                            {isEn ? 'goals' : 'ข้อ'}
                          </span>
                        </div>
                      </div>
                      <div className="rounded-xl bg-[#FAF8F4] dark:bg-white/[0.04] border border-black/8 dark:border-white/10 px-3 py-2">
                        <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                          {isEn ? 'Notes & Diary' : 'บันทึก & ไดอารี่'}
                        </div>
                        <div className="text-sm font-bold font-mono-num text-[#1A2620] dark:text-white">
                          {driveConfirmDialog.summary.bujoEntriesCount.toLocaleString(
                            isEn ? 'en-US' : 'th-TH'
                          )}{' '}
                          <span className="text-[11px] font-normal text-[#5E6B63] dark:text-[#98A69D]">
                            {isEn ? 'items' : 'รายการ'}
                          </span>
                        </div>
                      </div>
                      <div className="rounded-xl bg-[#FAF8F4] dark:bg-white/[0.04] border border-black/8 dark:border-white/10 px-3 py-2">
                        <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                          {isEn ? 'Daily Logs' : 'บันทึกประจำวัน'}
                        </div>
                        <div className="text-sm font-bold font-mono-num text-[#1A2620] dark:text-white">
                          {driveConfirmDialog.summary.dailyLogsCount.toLocaleString(
                            isEn ? 'en-US' : 'th-TH'
                          )}{' '}
                          <span className="text-[11px] font-normal text-[#5E6B63] dark:text-[#98A69D]">
                            {isEn ? 'days' : 'วัน'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {(driveConfirmDialog.summary.transactionsCount > 0 ||
                      driveConfirmDialog.summary.todoCount > 0) && (
                      <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] leading-snug">
                        {isEn
                          ? `Also includes ${driveConfirmDialog.summary.transactionsCount} transactions and ${driveConfirmDialog.summary.todoCount} to-dos.`
                          : `รวมถึงรายรับ-รายจ่าย ${driveConfirmDialog.summary.transactionsCount} รายการ และ To-Do ${driveConfirmDialog.summary.todoCount} รายการ`}
                      </p>
                    )}

                    <div className="rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-300/60 dark:border-amber-700/50 px-3 py-2 text-[11px] text-amber-900 dark:text-amber-200 leading-relaxed space-y-1">
                      <p className="font-semibold">
                        {isEn
                          ? 'Replacing current data: Confirming will overwrite existing records on this device.'
                          : 'การยืนยันจะนำข้อมูลชุดนี้ไปแทนที่ข้อมูลเดิม (Replace) ในเครื่องนี้ทั้งหมด'}
                      </p>
                      <p className="text-amber-800/90 dark:text-amber-200/85">
                        {isEn
                          ? 'Access tokens & passwords are never stored in backups. You can reconnect Google Calendar afterward if needed.'
                          : 'ไฟล์สำรองไม่ได้เก็บ Token หรือรหัสผ่านไว้ หลังกู้คืนสามารถกดเชื่อมต่อ Google Calendar ใหม่ได้หากต้องการ'}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setDriveConfirmDialog(null)}
                className="flex-1 min-h-[42px] rounded-xl border border-black/12 dark:border-white/15 text-xs font-medium"
              >
                {isEn ? 'Cancel' : 'ยกเลิก'}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (driveConfirmDialog.mode === 'upload') {
                    handleConfirmDriveUpload();
                  } else {
                    handleConfirmRestoreData();
                  }
                }}
                className="flex-1 min-h-[42px] rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs font-semibold"
              >
                {driveConfirmDialog.mode === 'upload'
                  ? isEn
                    ? 'Confirm Backup'
                    : 'ยืนยันสำรองข้อมูล'
                  : isEn
                  ? 'Confirm Replace'
                  : 'ยืนยันแทนที่ข้อมูลเดิม'}
              </button>
            </div>
          </div>
        </div>
      )}

      {showPrivacyPolicyModal && (
        <div
          className="fixed inset-0 z-[160] bg-[#FAF8F4] dark:bg-[#101714] overflow-y-auto overscroll-y-contain"
          role="dialog"
          aria-modal="true"
          aria-label={isEn ? 'Privacy Policy' : 'นโยบายความเป็นส่วนตัว'}
        >
          <PrivacyPolicyPage
            initialLanguage={state.language}
            onBack={() => setShowPrivacyPolicyModal(false)}
          />
        </div>
      )}
    </div>
  );
};
