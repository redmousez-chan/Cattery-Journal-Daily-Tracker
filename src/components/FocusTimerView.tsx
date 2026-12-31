import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Check,
  CheckCircle2,
  Clock,
  CloudRain,
  Coffee,
  Dices,
  Fish,
  Heart,
  Link2,
  Lock,
  Moon,
  Pause,
  Play,
  Power,
  RotateCcw,
  Smartphone,
  Sparkles,
  Square,
  StickyNote,
  Sun,
  Volume2,
  VolumeX,
  Wind,
  X,
} from 'lucide-react';
import type { ProPaywallReason } from '../services/proEntitlement';
import type {
  AppLanguage,
  CompanionCat,
  CustomDayStartSettings,
  Goal,
  TodoItem,
} from '../types/journal';
import { UnifiedCatAvatar } from './UnifiedCatAvatar';
import { FocusWheelColumn } from './FocusWheelPicker';
import {
  focusAmbientAudio,
  type FocusAmbientSoundId,
} from '../utils/focusAmbientAudio';
import {
  FOCUS_SESSIONS_UPDATED_EVENT,
  appendFocusSession,
  calculateFocusFishReward,
  readFocusPreferences,
  readFocusSessions,
  saveFocusPreferences,
  summarizeFocusStats,
  updateFocusSessionNote,
  type FocusSessionRecord,
  type FocusTimerMode,
} from '../utils/focusStorage';
import { computeFocusRewardBreakdown } from '../hooks/useJournalStore';
import { getLogicalTodayKey } from '../utils/logicalDate';

export interface FocusTimerLaunchPreset {
  goalId?: string;
  durationMinutes?: number;
  mode?: FocusTimerMode;
  nonce: number;
}

export interface FocusTimerViewProps {
  isOpen: boolean;
  language: AppLanguage;
  minimalMode?: boolean;
  cats: CompanionCat[];
  goals: Goal[];
  todoList: TodoItem[];
  customDayStart?: CustomDayStartSettings;
  launchPreset?: FocusTimerLaunchPreset | null;
  onClose: () => void;
  onAwardFocusReward: (payload: {
    fishAmount: number;
    actualMinutes: number;
    catId?: string;
    linkedGoalId?: string;
    linkedGoalTitle?: string;
  }) => void;
  onLogGoalProgress: (goalId: string, amount: number) => void;
  onToggleTodoItem: (todoId: string) => void;
  onActionToast?: (title: string, subtitle?: string) => void;
  isPro?: boolean;
  onRequestPro?: (reason: ProPaywallReason) => void;
}

type CompanionMood = 'idle' | 'sleeping' | 'groggy' | 'completed' | 'break';
type PomodoroPhase = 'focus' | 'break';
type SetupStep = 1 | 2;
type FocusLightMode = 'normal' | 'dark' | 'lightsOff';

interface CompletedBannerState {
  sessionId: string;
  actualSeconds: number;
  fishAwarded: number;
  personalFishAwarded: number;
  sharedTreatsAwarded: number;
  targetCatName?: string;
  mode: FocusTimerMode;
  linkedGoalId?: string;
  linkedGoalTitle?: string;
  linkedTodoId?: string;
  linkedTodoTitle?: string;
  goalChecked: boolean;
  loggedGoalAmount?: number;
  loggedGoalUnit?: string;
  todoChecked: boolean;
  canStartBreak: boolean;
  savedNote?: string;
}

interface MotionWakeNotice {
  reason: 'motion';
}

interface ScreenWakeLockSentinel {
  released: boolean;
  release: () => Promise<void>;
  addEventListener?: (type: 'release', listener: () => void) => void;
}

const DIM_STEP_2_IDLE_SEC = 120; // >= 2 min -> bg-black/45
const DIM_STEP_3_IDLE_SEC = 300; // >= 5 min -> bg-black/95 + release wakeLock

// Stable numeric arrays for CSS scroll-snap wheels
const HOUR_VALUES = Array.from({ length: 6 }, (_, i) => i); // 00..05
const MINUTE_SECOND_VALUES = Array.from({ length: 60 }, (_, i) => i); // 00..59
const POMO_FOCUS_VALUES = Array.from({ length: 116 }, (_, i) => i + 5); // 5..120
const POMO_BREAK_VALUES = Array.from({ length: 45 }, (_, i) => i + 1); // 1..45

// Decelerating slot-machine cadence (~1.33s total)
const SLOT_SPIN_DELAYS_MS = [55, 60, 68, 76, 88, 102, 120, 145, 175, 210, 250];

const WEEKDAY_SHORT_TH = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'];
const WEEKDAY_SHORT_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const FOCUS_GOAL_INCLUDE_KEYWORDS = [
  'โฟกัส',
  'ทำสมาธิ',
  'สมาธิ',
  'พักใจ',
  'จับเวลา',
  'โพโมโดโร',
  'พอนโดโร',
  'อ่าน',
  'เรียน',
  'ทบทวน',
  'ฝึก',
  'เขียน',
  'วาด',
  'ทำงาน',
  'เคลียร์งาน',
  'โปรเจกต์',
  'โค้ด',
  'ภาษา',
  'ซ้อม',
  'ฟังพอดแคสต์',
  'focus',
  'pomodoro',
  'deep work',
  'timer',
  'meditat',
  'mindful',
  'study',
  'learn',
  'read',
  'write',
  'writing',
  'code',
  'coding',
  'work',
  'project',
  'practice',
  'review',
  'language',
  'draw',
  'podcast',
];

const FOCUS_TIME_UNIT_KEYWORDS = [
  'นาที',
  'ชม.',
  'ชั่วโมง',
  'min',
  'minute',
  'hour',
  'hr',
];

const NON_FOCUS_UNIT_REGEX =
  /(ก้าว|\bsteps?\b|แก้ว|ลิตร|\bml\b|\bliter\b|\blitre\b|บาท|\bthb\b|\busd\b|กิโล|\bkg\b|เม็ด|แคปซูล)/i;

const NON_FOCUS_GOAL_EXCLUDE_KEYWORDS = [
  // Steps & general exercise / physical movement
  'ก้าว',
  'เดิน',
  'วิ่ง',
  'ขยับร่างกาย',
  'ออกกำลัง',
  'ฟิตเนส',
  'คาร์ดิโอ',
  'เวท',
  'ว่ายน้ำ',
  'ปั่นจักรยาน',
  'โยคะ',
  'ยืดเหยียด',
  'step',
  'steps',
  'walk',
  'run',
  'jog',
  'workout',
  'exercise',
  'fitness',
  'cardio',
  'gym',
  'swim',
  'cycl',
  'yoga',
  'stretch',
  // Water / meals / health vitals
  'ดื่มน้ำ',
  'กินน้ำ',
  'กินข้าว',
  'ทานข้าว',
  'อาหาร',
  'กินยา',
  'วิตามิน',
  'ชั่งน้ำหนัก',
  'น้ำหนัก',
  'ลดน้ำหนัก',
  'ความดัน',
  'drink water',
  'water',
  'meal',
  'diet',
  'vitamin',
  'medicin',
  'weight',
  // Sleep
  'นอนหลับ',
  'เข้านอน',
  'ตื่นนอน',
  'การนอน',
  'นอนให้ครบ',
  'sleep',
  'bedtime',
  'nap',
  // Finance
  'รายรับ',
  'รายจ่าย',
  'จดบัญชี',
  'ทำบัญชี',
  'ออมเงิน',
  'เก็บเงิน',
  'ลงทุน',
  'ค่าใช้จ่าย',
  'งบประมาณ',
  'expense',
  'income',
  'budget',
  'save money',
  'saving',
  'invest',
];

export function isFocusRelevantGoal(goal: Goal): boolean {
  const titleAndPlan = `${goal.title || ''} ${goal.actionPlanTitle || ''}`.toLowerCase();
  const unitText = (goal.unit || '').trim().toLowerCase();
  const combined = `${titleAndPlan} ${unitText}`;

  // Hard exclude non-focus quantitative units (steps, glasses, money, weight, pills)
  if (NON_FOCUS_UNIT_REGEX.test(unitText) || NON_FOCUS_UNIT_REGEX.test(titleAndPlan)) {
    return false;
  }

  const hasExplicitFocusWord =
    titleAndPlan.includes('โฟกัส') ||
    titleAndPlan.includes('สมาธิ') ||
    titleAndPlan.includes('focus') ||
    titleAndPlan.includes('pomodoro') ||
    titleAndPlan.includes('deep work');

  // Exclude finance goals unless explicitly marked as focus
  if (goal.dimension === 'finance' && !hasExplicitFocusWord) {
    return false;
  }

  // Exclude steps, general exercise, water, sleep, meals, and finance habits
  const hasExcludedHabit = NON_FOCUS_GOAL_EXCLUDE_KEYWORDS.some((kw) =>
    combined.includes(kw.toLowerCase())
  );
  if (hasExcludedHabit && !hasExplicitFocusWord) {
    return false;
  }

  // Match explicit focus/study/learning/work/mindfulness keywords
  const hasExplicitFocusKeyword = FOCUS_GOAL_INCLUDE_KEYWORDS.some((kw) =>
    titleAndPlan.includes(kw.toLowerCase())
  );
  if (hasExplicitFocusKeyword) {
    return true;
  }

  // Allow time-based goals ONLY in cognitive/focus dimensions (never physical or finance)
  const isTimeBasedGoal = FOCUS_TIME_UNIT_KEYWORDS.some((kw) =>
    combined.includes(kw.toLowerCase())
  );
  if (
    isTimeBasedGoal &&
    (goal.dimension === 'work' || goal.dimension === 'growth' || goal.dimension === 'mental')
  ) {
    return true;
  }

  return false;
}

export function extractFocusMinutesFromGoal(goal: Goal): number | null {
  const text = `${goal.title || ''} ${goal.actionPlanTitle || ''}`;

  const hourMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:ชั่วโมง|ชม\.?|hours?|hrs?)\b/i);
  if (hourMatch) {
    const hrs = Number(hourMatch[1]);
    if (Number.isFinite(hrs) && hrs > 0) {
      return Math.max(1, Math.min(300, Math.round(hrs * 60)));
    }
  }

  const minMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:นาที|mins?|minutes?)/i);
  if (minMatch) {
    const mins = Number(minMatch[1]);
    if (Number.isFinite(mins) && mins > 0) {
      return Math.max(1, Math.min(300, Math.round(mins)));
    }
  }

  const unitLower = (goal.unit || '').trim().toLowerCase();
  if (
    (unitLower === 'นาที' || unitLower === 'min' || unitLower === 'mins' || unitLower === 'minutes') &&
    typeof goal.dailyTarget === 'number' &&
    goal.dailyTarget >= 1 &&
    goal.dailyTarget <= 300
  ) {
    return Math.round(goal.dailyTarget);
  }
  if (
    (unitLower === 'ชม.' || unitLower === 'ชั่วโมง' || unitLower === 'hr' || unitLower === 'hour') &&
    typeof goal.dailyTarget === 'number' &&
    goal.dailyTarget > 0 &&
    goal.dailyTarget <= 5
  ) {
    return Math.max(1, Math.min(300, Math.round(goal.dailyTarget * 60)));
  }

  return null;
}

/**
 * Converts actual focused seconds into the linked goal's unit so focus sessions
 * log real progress instead of blindly crediting 100% of dailyTarget.
 */
export function computeGoalAmountFromFocusSeconds(goal: Goal, actualSeconds: number): number {
  const safeSec = Math.max(1, Math.round(actualSeconds));
  const unitText = (goal.unit || '').trim().toLowerCase();

  if (/^(นาที|min|mins|minute|minutes|m)$/i.test(unitText) || /นาที|mins?|minutes?/i.test(unitText)) {
    return Math.max(1, Math.round(safeSec / 60));
  }
  if (/^(ชม\.?|ชั่วโมง|hr|hrs|hour|hours|h)$/i.test(unitText) || /ชั่วโมง|ชม\.?|hours?|hrs?/i.test(unitText)) {
    return Number(Math.max(0.05, safeSec / 3600).toFixed(2));
  }
  if (/^(วินาที|sec|secs|second|seconds|s)$/i.test(unitText) || /วินาที|secs?|seconds?/i.test(unitText)) {
    return safeSec;
  }
  // Non-time units (e.g. รอบ / ครั้ง / บท / วัน / หน้า) credit 1 session check-in
  return 1;
}

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  if (hours > 0) {
    return `${hours}:${mm}:${ss}`;
  }
  return `${mm}:${ss}`;
}

function formatDurationLabel(minutes: number, isEn: boolean): string {
  if (minutes < 60) {
    return isEn ? `${minutes}m` : `${minutes} นาที`;
  }
  const hrs = Math.floor(minutes / 60);
  const rem = minutes % 60;
  if (rem === 0) {
    return isEn ? `${hrs}h` : `${hrs} ชม.`;
  }
  return isEn ? `${hrs}h ${rem}m` : `${hrs} ชม. ${rem} น.`;
}

function parseWeekdayLabel(dateKey: string, isEn: boolean): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return dateKey.slice(5);
  const dt = new Date(y, m - 1, d);
  const idx = dt.getDay();
  return isEn ? WEEKDAY_SHORT_EN[idx] : WEEKDAY_SHORT_TH[idx];
}

export const FocusTimerView: React.FC<FocusTimerViewProps> = ({
  isOpen,
  language,
  minimalMode = false,
  cats,
  goals,
  todoList,
  customDayStart,
  launchPreset = null,
  onClose,
  onAwardFocusReward,
  onLogGoalProgress,
  onToggleTodoItem,
  onActionToast,
  isPro = false,
  onRequestPro,
}) => {
  const isEn = language === 'en';
  const initialPrefs = useMemo(() => readFocusPreferences(), []);

  // 2-step setup wizard state (1 = Mode/Goal/Wheel, 2 = Sound/Phone-Down/Cat Slot)
  const [setupStep, setSetupStep] = useState<SetupStep>(1);

  // Mode & scroll-wheel duration settings
  const [mode, setMode] = useState<FocusTimerMode>(initialPrefs.mode);
  const [countdownHours, setCountdownHours] = useState<number>(() =>
    Math.min(5, Math.floor(initialPrefs.countdownMinutes / 60))
  );
  const [countdownMins, setCountdownMins] = useState<number>(() =>
    initialPrefs.countdownMinutes % 60
  );
  const [countdownSecs, setCountdownSecs] = useState<number>(0);

  const [pomodoroFocusMinutes, setPomodoroFocusMinutes] = useState<number>(
    Math.max(5, Math.min(120, initialPrefs.pomodoroFocusMinutes))
  );
  const [pomodoroBreakMinutes, setPomodoroBreakMinutes] = useState<number>(
    Math.max(1, Math.min(45, initialPrefs.pomodoroBreakMinutes))
  );

  const [pomodoroPhase, setPomodoroPhase] = useState<PomodoroPhase>('focus');
  const [pomodoroRound, setPomodoroRound] = useState<number>(1);

  // Linked goal / To-Do value encoded as "" | "goal:<id>" | "todo:<id>"
  const [linkValue, setLinkValue] = useState<string>('');

  // Companion cat selection + Slot Machine Shuffle state
  const [manualCatId, setManualCatId] = useState<string | null>(
    initialPrefs.preferredCatId || null
  );
  const [isSpinningCat, setIsSpinningCat] = useState(false);
  const [slotDisplayCatId, setSlotDisplayCatId] = useState<string | null>(null);
  const [slotTickKey, setSlotTickKey] = useState(0);
  const [slotLandKey, setSlotLandKey] = useState(0);
  const slotTimersRef = useRef<number[]>([]);
  const lastShakeMsRef = useRef<number>(0);

  // Ambient sound settings
  const [ambientSound, setAmbientSound] = useState<FocusAmbientSoundId>(initialPrefs.ambientSound);
  const [ambientVolume, setAmbientVolume] = useState<number>(initialPrefs.ambientVolume);
  const [isPreviewingSound, setIsPreviewingSound] = useState(false);
  const [activeSoundPopoverOpen, setActiveSoundPopoverOpen] = useState(false);

  // Optional "Phone-Down Mode" (off by default)
  const [phoneDownMode, setPhoneDownMode] = useState(false);
  const [motionPermissionHint, setMotionPermissionHint] = useState<string | null>(null);
  const [motionWakeNotice, setMotionWakeNotice] = useState<MotionWakeNotice | null>(null);

  // Timer runtime state (endTime / timestamp-anchored to prevent mobile sleep drift)
  const [isRunning, setIsRunning] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const accumulatedSecRef = useRef<number>(0);
  const segmentStartMsRef = useRef<number | null>(null);
  const endTimeMsRef = useRef<number | null>(null);
  const sessionStartedIsoRef = useRef<string | null>(null);

  // 3-mode screen light ('normal' | 'dark' | 'lightsOff') + progressive auto-dim + WakeLock
  const [focusLightMode, setFocusLightMode] = useState<FocusLightMode>('normal');
  const [idleSeconds, setIdleSeconds] = useState(0);
  const lastInteractionMsRef = useRef<number>(Date.now());
  const wakeLockRef = useRef<ScreenWakeLockSentinel | null>(null);

  // Companion mood, post-focus reflection note & modals
  const [companionMood, setCompanionMood] = useState<CompanionMood>('idle');
  const [celebrationBurstKey, setCelebrationBurstKey] = useState(0);
  const [earlyWakeConfirmOpen, setEarlyWakeConfirmOpen] = useState(false);
  const [exitWhileRunningConfirm, setExitWhileRunningConfirm] = useState(false);
  const [completedBanner, setCompletedBanner] = useState<CompletedBannerState | null>(null);
  const [postNoteOpen, setPostNoteOpen] = useState(false);
  const [postNoteDraft, setPostNoteDraft] = useState('');
  const [statsOpen, setStatsOpen] = useState(false);
  const [sessions, setSessions] = useState<FocusSessionRecord[]>(() => readFocusSessions());

  useEffect(() => {
    const syncFromStorage = () => {
      setSessions(readFocusSessions());
    };
    window.addEventListener(FOCUS_SESSIONS_UPDATED_EVENT, syncFromStorage);
    return () => {
      window.removeEventListener(FOCUS_SESSIONS_UPDATED_EVENT, syncFromStorage);
    };
  }, []);

  const isPaused = hasStarted && !isRunning;
  const isActiveFocus = isRunning || isPaused;

  // Persist user preferences cleanly
  useEffect(() => {
    const approxMins = Math.max(
      1,
      Math.min(180, Math.round((countdownHours * 3600 + countdownMins * 60 + countdownSecs) / 60))
    );
    saveFocusPreferences({
      mode,
      countdownMinutes: approxMins,
      pomodoroFocusMinutes,
      pomodoroBreakMinutes,
      ambientSound,
      ambientVolume,
      pinnedNote: '',
      preferredCatId: manualCatId || undefined,
    });
  }, [
    mode,
    countdownHours,
    countdownMins,
    countdownSecs,
    pomodoroFocusMinutes,
    pomodoroBreakMinutes,
    ambientSound,
    ambientVolume,
    manualCatId,
  ]);

  // Clear pending slot timers safely
  const clearSlotTimers = useCallback(() => {
    slotTimersRef.current.forEach((id) => window.clearTimeout(id));
    slotTimersRef.current = [];
  }, []);

  useEffect(() => {
    return () => {
      clearSlotTimers();
      focusAmbientAudio.stop(true);
    };
  }, [clearSlotTimers]);

  // Reset to Step 1 ONLY on fresh open transition (never when toggling preview sound on Step 2/2)
  const wasOpenRef = useRef(false);
  const lastAppliedPresetNonceRef = useRef<number | null>(null);
  useEffect(() => {
    const freshlyOpened = isOpen && !wasOpenRef.current;
    wasOpenRef.current = isOpen;

    if (
      isOpen &&
      launchPreset &&
      lastAppliedPresetNonceRef.current !== launchPreset.nonce &&
      !isRunning &&
      !hasStarted
    ) {
      lastAppliedPresetNonceRef.current = launchPreset.nonce;
      setCompletedBanner(null);
      setSetupStep(1);
      setElapsedSeconds(0);
      accumulatedSecRef.current = 0;

      const matchedGoal = launchPreset.goalId
        ? goals.find((g) => g.id === launchPreset.goalId && !g.trackingEnded) || null
        : null;

      if (matchedGoal) {
        setLinkValue(`goal:${matchedGoal.id}`);
        setManualCatId(null);
      } else {
        setLinkValue('');
      }

      const resolvedMins =
        typeof launchPreset.durationMinutes === 'number' && launchPreset.durationMinutes > 0
          ? launchPreset.durationMinutes
          : matchedGoal
          ? extractFocusMinutesFromGoal(matchedGoal)
          : null;

      if (resolvedMins !== null) {
        const clampedTotalMins = Math.max(1, Math.min(359, Math.round(resolvedMins)));
        setMode(launchPreset.mode || 'countdown');
        setCountdownHours(Math.min(5, Math.floor(clampedTotalMins / 60)));
        setCountdownMins(clampedTotalMins % 60);
        setCountdownSecs(0);
      } else if (launchPreset.mode) {
        setMode(launchPreset.mode);
      }
    } else if (freshlyOpened && !isRunning && !hasStarted && !completedBanner) {
      setSetupStep(1);
    }

    if (!isOpen) {
      clearSlotTimers();
      setIsSpinningCat(false);
      setSlotDisplayCatId(null);
      setIsPreviewingSound(false);
      setActiveSoundPopoverOpen(false);
      if (!isRunning) {
        focusAmbientAudio.stop();
      }
    }
  }, [isOpen, launchPreset, goals, isRunning, hasStarted, completedBanner, clearSlotTimers]);

  // Focus-relevant active goals & open todos for linking dropdown
  const focusRelevantGoals = useMemo(
    () => goals.filter((g) => !g.trackingEnded && isFocusRelevantGoal(g)),
    [goals]
  );

  const openTodos = useMemo(() => todoList.filter((t) => !t.done), [todoList]);

  const linkedGoal = useMemo(() => {
    if (!linkValue.startsWith('goal:')) return null;
    const id = linkValue.slice(5);
    return goals.find((g) => g.id === id && !g.trackingEnded) || null;
  }, [linkValue, goals]);

  const linkedTodo = useMemo(() => {
    if (!linkValue.startsWith('todo:')) return null;
    const id = linkValue.slice(5);
    return openTodos.find((t) => t.id === id) || todoList.find((t) => t.id === id) || null;
  }, [linkValue, openTodos, todoList]);

  // Unlocked cats available in user's Cat House
  const unlockedCats = useMemo(() => {
    const active = cats.filter((c) => c.unlocked && !c.archivedRetired);
    if (active.length > 0) return active;
    return cats.filter((c) => c.unlocked);
  }, [cats]);

  // Resolve companion cat + locked goal stand-in notice:
  // - Never display a locked "?" silhouette for a locked goal cat.
  // - If user linked a goal in Step 1 whose cat IS unlocked, show that cat by default (still swappable via slot!).
  // - If linked goal's cat is locked, pull an unlocked stand-in cat + gentle note.
  const { companionCat, lockedGoalCatForStandIn } = useMemo<{
    companionCat: CompanionCat | null;
    lockedGoalCatForStandIn: CompanionCat | null;
  }>(() => {
    const pickUnlockedStandIn = (): CompanionCat | null => {
      const crystal = unlockedCats.find((c) => c.secretId === 'secret_crystal');
      const regularFirst = unlockedCats.find((c) => !c.isSecret);
      return regularFirst || crystal || unlockedCats[0] || null;
    };

    if (manualCatId) {
      const picked = unlockedCats.find((c) => c.id === manualCatId);
      if (picked) {
        return { companionCat: picked, lockedGoalCatForStandIn: null };
      }
    }

    if (linkedGoal) {
      const goalCat = cats.find((c) => c.goalId === linkedGoal.id) || null;
      if (goalCat && goalCat.unlocked) {
        return { companionCat: goalCat, lockedGoalCatForStandIn: null };
      }
      const standIn = pickUnlockedStandIn();
      return {
        companionCat: standIn,
        lockedGoalCatForStandIn: goalCat && !goalCat.unlocked ? goalCat : null,
      };
    }

    return { companionCat: pickUnlockedStandIn(), lockedGoalCatForStandIn: null };
  }, [manualCatId, linkedGoal, unlockedCats, cats]);

  // Displayed cat during Slot Machine spin (overrides companionCat momentarily)
  const displayedSlotCat = useMemo(() => {
    if (slotDisplayCatId) {
      return unlockedCats.find((c) => c.id === slotDisplayCatId) || companionCat;
    }
    return companionCat;
  }, [slotDisplayCatId, unlockedCats, companionCat]);

  // Planned duration in seconds for current mode/phase
  const countdownTotalSeconds = countdownHours * 3600 + countdownMins * 60 + countdownSecs;

  const plannedSeconds = useMemo(() => {
    if (mode === 'stopwatch') return 0;
    if (mode === 'countdown') return Math.max(1, countdownTotalSeconds);
    return pomodoroPhase === 'break'
      ? Math.max(60, pomodoroBreakMinutes * 60)
      : Math.max(60, pomodoroFocusMinutes * 60);
  }, [mode, countdownTotalSeconds, pomodoroPhase, pomodoroFocusMinutes, pomodoroBreakMinutes]);

  const remainingSeconds =
    mode === 'stopwatch' ? 0 : Math.max(0, plannedSeconds - elapsedSeconds);

  const displaySeconds = mode === 'stopwatch' ? elapsedSeconds : remainingSeconds;

  const ringProgress = useMemo(() => {
    if (mode === 'stopwatch') {
      return Math.min(1, (elapsedSeconds % 1800) / 1800);
    }
    if (plannedSeconds <= 0) return 0;
    return Math.min(1, Math.max(0, elapsedSeconds / plannedSeconds));
  }, [mode, elapsedSeconds, plannedSeconds]);

  const stats = useMemo(
    () => summarizeFocusStats(sessions, customDayStart),
    [sessions, customDayStart]
  );

  // Slot Machine Shuffle Engine (~1.33s decelerating spin)
  const triggerSlotShuffle = useCallback(() => {
    if (isSpinningCat || unlockedCats.length <= 1) return;
    focusAmbientAudio.unlockFromGesture();
    clearSlotTimers();

    const currentId = companionCat?.id;
    const candidates = unlockedCats.filter((c) => c.id !== currentId);
    const pool = candidates.length > 0 ? candidates : unlockedCats;
    const finalCat = pool[Math.floor(Math.random() * pool.length)];

    // Minimal mode: calm instant swap without rapid flashing
    if (minimalMode) {
      setManualCatId(finalCat.id);
      setSlotLandKey((k) => k + 1);
      focusAmbientAudio.playSlotLand();
      return;
    }

    setIsSpinningCat(true);
    let cumulativeMs = 0;
    const totalSteps = SLOT_SPIN_DELAYS_MS.length;
    let cursor = Math.max(0, unlockedCats.findIndex((c) => c.id === currentId));

    SLOT_SPIN_DELAYS_MS.forEach((delay, stepIdx) => {
      cumulativeMs += delay;
      const isLast = stepIdx === totalSteps - 1;
      const timerId = window.setTimeout(() => {
        if (isLast) {
          setManualCatId(finalCat.id);
          setSlotDisplayCatId(null);
          setIsSpinningCat(false);
          setSlotLandKey((k) => k + 1);
          focusAmbientAudio.playSlotLand();
        } else {
          cursor = (cursor + 1 + Math.floor(Math.random() * Math.max(1, unlockedCats.length - 1))) % unlockedCats.length;
          const nextStepCat = unlockedCats[cursor];
          setSlotDisplayCatId(nextStepCat.id);
          setSlotTickKey((k) => k + 1);
          focusAmbientAudio.playSlotTick(stepIdx / totalSteps);
        }
      }, cumulativeMs);
      slotTimersRef.current.push(timerId);
    });
  }, [isSpinningCat, unlockedCats, companionCat, minimalMode, clearSlotTimers]);

  // Shake-to-Shuffle listener on Step 2/2 (Pro only — works automatically when DeviceMotion is available/permitted)
  useEffect(() => {
    if (
      !isPro ||
      !isOpen ||
      isActiveFocus ||
      completedBanner ||
      setupStep !== 2 ||
      unlockedCats.length <= 1
    ) {
      return;
    }

    let lastGravityMag: number | null = null;

    const onMotion = (e: DeviceMotionEvent) => {
      const now = Date.now();
      if (now - lastShakeMsRef.current < 1800) return;

      let deltaMag = 0;
      const acc = e.acceleration;
      if (acc && (acc.x !== null || acc.y !== null || acc.z !== null)) {
        deltaMag = Math.hypot(acc.x || 0, acc.y || 0, acc.z || 0);
      } else if (e.accelerationIncludingGravity) {
        const g = e.accelerationIncludingGravity;
        const mag = Math.hypot(g.x || 0, g.y || 0, g.z || 0);
        if (lastGravityMag === null) {
          lastGravityMag = mag;
          return;
        }
        deltaMag = Math.abs(mag - lastGravityMag);
        lastGravityMag = lastGravityMag * 0.75 + mag * 0.25;
      }

      if (deltaMag > 12.5) {
        lastShakeMsRef.current = now;
        triggerSlotShuffle();
      }
    };

    window.addEventListener('devicemotion', onMotion);
    return () => window.removeEventListener('devicemotion', onMotion);
  }, [isPro, isOpen, isActiveFocus, completedBanner, setupStep, unlockedCats.length, triggerSlotShuffle]);

  // Intercept Android back / Escape cleanly across modals, steps, and running state
  useEffect(() => {
    if (!isOpen) return;
    const onCloseTopmost = (event: Event) => {
      if (earlyWakeConfirmOpen) {
        event.preventDefault();
        setEarlyWakeConfirmOpen(false);
        return;
      }
      if (exitWhileRunningConfirm) {
        event.preventDefault();
        setExitWhileRunningConfirm(false);
        return;
      }
      if (activeSoundPopoverOpen) {
        event.preventDefault();
        setActiveSoundPopoverOpen(false);
        return;
      }
      if (statsOpen) {
        event.preventDefault();
        setStatsOpen(false);
        return;
      }
      if (completedBanner) {
        event.preventDefault();
        setCompletedBanner(null);
        setPostNoteOpen(false);
        setSetupStep(1);
        return;
      }
      if (isRunning) {
        event.preventDefault();
        setExitWhileRunningConfirm(true);
        return;
      }
      if (!isActiveFocus && setupStep === 2) {
        event.preventDefault();
        setSetupStep(1);
      }
    };
    window.addEventListener('cattery:close-topmost-modal', onCloseTopmost);
    return () => window.removeEventListener('cattery:close-topmost-modal', onCloseTopmost);
  }, [
    isOpen,
    earlyWakeConfirmOpen,
    exitWhileRunningConfirm,
    activeSoundPopoverOpen,
    statsOpen,
    completedBanner,
    isRunning,
    isActiveFocus,
    setupStep,
  ]);

  // Finalize a completed focus session
  const completeFocusSession = useCallback(
    (finalElapsedSec: number) => {
      setIsRunning(false);
      setHasStarted(false);
      accumulatedSecRef.current = 0;
      segmentStartMsRef.current = null;
      endTimeMsRef.current = null;
      setElapsedSeconds(0);
      setIdleSeconds(0);
      setFocusLightMode('normal');
      lastInteractionMsRef.current = Date.now();
      setIsPreviewingSound(false);
      setActiveSoundPopoverOpen(false);
      setMotionWakeNotice(null);
      focusAmbientAudio.stop();

      if (mode === 'pomodoro' && pomodoroPhase === 'break') {
        focusAmbientAudio.playCompletionChime();
        setPomodoroPhase('focus');
        setPomodoroRound((r) => r + 1);
        setCompanionMood('idle');
        setSetupStep(1);
        onActionToast?.(
          isEn ? 'Break finished!' : 'หมดเวลาพักเบรกแล้ว',
          isEn ? 'Ready for your next focus round?' : 'พร้อมลุยโฟกัสรอบถัดไปหรือยัง?'
        );
        return;
      }

      const actualSec = Math.max(1, Math.round(finalElapsedSec));
      const eligibleForReward =
        mode === 'stopwatch' ? actualSec >= 300 : actualSec >= 300 || plannedSeconds >= 300;
      const fishAwarded = calculateFocusFishReward(actualSec, eligibleForReward);
      const nowIso = new Date().toISOString();
      const dateKey = getLogicalTodayKey(customDayStart);
      const sessionId = `focus-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

      const record: FocusSessionRecord = {
        id: sessionId,
        dateKey,
        startedAt: sessionStartedIsoRef.current || nowIso,
        endedAt: nowIso,
        mode,
        plannedSeconds: mode === 'stopwatch' ? actualSec : plannedSeconds,
        actualSeconds: actualSec,
        completed: true,
        wokeEarly: false,
        fishAwarded,
        linkedGoalId: linkedGoal?.id,
        linkedGoalTitle: linkedGoal?.title,
        linkedTodoId: linkedTodo?.id,
        linkedTodoTitle: linkedTodo?.title,
        catId: companionCat?.id,
        catName: companionCat?.name,
      };
      sessionStartedIsoRef.current = null;

      const updatedSessions = appendFocusSession(record);
      setSessions(updatedSessions);

      const rewardBreakdown =
        fishAwarded > 0
          ? computeFocusRewardBreakdown(cats, {
              fishAmount: fishAwarded,
              catId: companionCat?.id,
              linkedGoalId: linkedGoal?.id,
            })
          : {
              personalFish: 0,
              sharedTreatsGain: 0,
              totalFish: 0,
              targetCatName: companionCat?.name,
              isSecretTarget: false,
            };

      if (fishAwarded > 0) {
        onAwardFocusReward({
          fishAmount: fishAwarded,
          actualMinutes: Math.max(1, Math.round(actualSec / 60)),
          catId: companionCat?.id,
          linkedGoalId: linkedGoal?.id,
          linkedGoalTitle: linkedGoal?.title,
        });
      }

      // Automatically log actual focused progress to the linked goal when >= 1 minute was focused
      let autoLoggedGoalAmount: number | undefined;
      let autoGoalChecked = false;
      if (linkedGoal && actualSec >= 60) {
        autoLoggedGoalAmount = computeGoalAmountFromFocusSeconds(linkedGoal, actualSec);
        onLogGoalProgress(linkedGoal.id, autoLoggedGoalAmount);
        autoGoalChecked = true;
      }

      focusAmbientAudio.playCompletionChime();
      setCompanionMood('completed');
      setCelebrationBurstKey((k) => k + 1);
      setPostNoteOpen(false);
      setPostNoteDraft('');
      setCompletedBanner({
        sessionId,
        actualSeconds: actualSec,
        fishAwarded,
        personalFishAwarded: rewardBreakdown.personalFish,
        sharedTreatsAwarded: rewardBreakdown.sharedTreatsGain,
        targetCatName: rewardBreakdown.targetCatName || companionCat?.name,
        mode,
        linkedGoalId: linkedGoal?.id,
        linkedGoalTitle: linkedGoal?.title,
        linkedTodoId: linkedTodo?.id,
        linkedTodoTitle: linkedTodo?.title,
        goalChecked: autoGoalChecked,
        loggedGoalAmount: autoLoggedGoalAmount,
        loggedGoalUnit: linkedGoal?.unit,
        todoChecked: false,
        canStartBreak: mode === 'pomodoro',
      });
    },
    [
      mode,
      pomodoroPhase,
      plannedSeconds,
      customDayStart,
      cats,
      linkedGoal,
      linkedTodo,
      companionCat,
      onAwardFocusReward,
      onLogGoalProgress,
      onActionToast,
      isEn,
    ]
  );

  // Screen WakeLock helpers (safe fallback on unsupported browsers)
  const releaseWakeLock = useCallback(async () => {
    const sentinel = wakeLockRef.current;
    wakeLockRef.current = null;
    if (sentinel && !sentinel.released) {
      try {
        await sentinel.release();
      } catch {
        // Ignore release errors
      }
    }
  }, []);

  const acquireWakeLock = useCallback(async () => {
    if (typeof navigator === 'undefined') return;
    const navWithWakeLock = navigator as Navigator & {
      wakeLock?: {
        request: (type: 'screen') => Promise<ScreenWakeLockSentinel>;
      };
    };
    if (!navWithWakeLock.wakeLock || typeof navWithWakeLock.wakeLock.request !== 'function') {
      return;
    }
    if (wakeLockRef.current && !wakeLockRef.current.released) {
      return;
    }
    try {
      const sentinel = await navWithWakeLock.wakeLock.request('screen');
      wakeLockRef.current = sentinel;
      sentinel.addEventListener?.('release', () => {
        if (wakeLockRef.current === sentinel) {
          wakeLockRef.current = null;
        }
      });
    } catch {
      // Ignore WakeLock rejection (e.g. battery saver or background tab)
    }
  }, []);

  // Effective dim state:
  // - Step 0: 100% bright ('normal' or 'dark')
  // - Step 1: auto-dim soft overlay bg-black/45 (>= 2 min idle while running)
  // - Step 2: pure bg-black Lights-Off (manual 'lightsOff' OR >= 5 min idle while running) + release WakeLock
  const isLightsOffActive =
    isActiveFocus &&
    (focusLightMode === 'lightsOff' || (isRunning && !isPaused && idleSeconds >= DIM_STEP_3_IDLE_SEC));
  const isSoftAutoDimActive =
    isActiveFocus &&
    isRunning &&
    !isLightsOffActive &&
    idleSeconds >= DIM_STEP_2_IDLE_SEC;
  const effectiveDimStep: 0 | 1 | 2 = isLightsOffActive ? 2 : isSoftAutoDimActive ? 1 : 0;

  // Cycle 3 screen light modes via top-right icon button (icon shows next mode: Moon -> dark, Power -> lightsOff, Sun -> normal)
  const handleCycleFocusLightMode = useCallback(() => {
    setActiveSoundPopoverOpen(false);
    lastInteractionMsRef.current = Date.now();
    setIdleSeconds(0);
    setFocusLightMode((prev) => {
      if (prev === 'normal') return 'dark';
      if (prev === 'dark') return 'lightsOff';
      return 'normal';
    });
  }, []);

  // Wake screen back to 100% brightness on 1 tap, reset idleTime = 0, and re-acquire WakeLock
  const handleWakeScreenFromDim = useCallback(() => {
    lastInteractionMsRef.current = Date.now();
    setIdleSeconds(0);
    setFocusLightMode((prev) => (prev === 'lightsOff' ? 'normal' : prev));
    void acquireWakeLock();
  }, [acquireWakeLock]);

  // Idle timer during Active Focus (tracks seconds since last touch/interaction)
  useEffect(() => {
    if (!isOpen || !isActiveFocus || !isRunning) {
      lastInteractionMsRef.current = Date.now();
      setIdleSeconds(0);
      return;
    }
    lastInteractionMsRef.current = Date.now();
    const intervalId = window.setInterval(() => {
      const nextIdle = Math.floor((Date.now() - lastInteractionMsRef.current) / 1000);
      setIdleSeconds(nextIdle);
    }, 1000);
    return () => window.clearInterval(intervalId);
  }, [isOpen, isActiveFocus, isRunning]);

  // Manage WakeLock lifecycle across Steps 1/2/3, Pause, and unmount
  useEffect(() => {
    if (!isOpen || !isActiveFocus) {
      void releaseWakeLock();
      return;
    }
    if (effectiveDimStep >= 2) {
      // Step 3 (>= 5 min idle) or manual Lights-Off: release WakeLock so OS screen timeout can lock naturally
      void releaseWakeLock();
      return;
    }
    // Step 1 (< 2 min), Step 2 (2..5 min), or Paused (bright 100%): keep WakeLock active
    void acquireWakeLock();
  }, [isOpen, isActiveFocus, effectiveDimStep, isPaused, acquireWakeLock, releaseWakeLock]);

  // Release WakeLock cleanly on unmount
  useEffect(() => {
    return () => {
      void releaseWakeLock();
    };
  }, [releaseWakeLock]);

  // Pause helper — immediately restores 100% brightness, resets idleTime = 0, and requests WakeLock
  const handlePause = useCallback(() => {
    if (mode !== 'stopwatch' && endTimeMsRef.current !== null) {
      const remainingSec = Math.max(0, (endTimeMsRef.current - Date.now()) / 1000);
      accumulatedSecRef.current = Math.max(0, plannedSeconds - remainingSec);
      setElapsedSeconds(Math.floor(accumulatedSecRef.current));
    } else if (segmentStartMsRef.current !== null) {
      accumulatedSecRef.current += (Date.now() - segmentStartMsRef.current) / 1000;
      setElapsedSeconds(Math.floor(accumulatedSecRef.current));
    }
    segmentStartMsRef.current = null;
    endTimeMsRef.current = null;
    setIsRunning(false);
    setIsPreviewingSound(false);
    setFocusLightMode((prev) => (prev === 'lightsOff' ? 'normal' : prev));
    setIdleSeconds(0);
    lastInteractionMsRef.current = Date.now();
    focusAmbientAudio.stop();
    void acquireWakeLock();
  }, [mode, plannedSeconds, acquireWakeLock]);

  // Optional "Phone-Down Mode" during Active Focus — strictly DeviceMotionEvent ONLY (never wakes on screen lock / visibilitychange)
  useEffect(() => {
    if (!isOpen || !phoneDownMode || !isRunning || companionMood !== 'sleeping') return;

    const armedAtMs = Date.now() + 2500;
    let lastGravityMag: number | null = null;
    let spikeCount = 0;
    let lastSpikeMs = 0;
    let triggered = false;

    const wakeCatFromMotion = () => {
      if (triggered) return;
      triggered = true;
      handlePause();
      setCompanionMood('groggy');
      setMotionWakeNotice({ reason: 'motion' });
      onActionToast?.(
        isEn
          ? 'Phone moved — your cat woke up!'
          : 'เมี้ยว! มือถือขยับ น้องแมวตื่นเลย~',
        isEn
          ? 'Set your phone down and tap Resume whenever ready.'
          : 'วางมือถือลงแล้วกดโฟกัสต่อได้นะ'
      );
    };

    const onDeviceMotion = (e: DeviceMotionEvent) => {
      if (Date.now() < armedAtMs) return;

      let deltaMag = 0;
      const acc = e.acceleration;
      if (acc && (acc.x !== null || acc.y !== null || acc.z !== null)) {
        deltaMag = Math.hypot(acc.x || 0, acc.y || 0, acc.z || 0);
      } else if (e.accelerationIncludingGravity) {
        const g = e.accelerationIncludingGravity;
        const mag = Math.hypot(g.x || 0, g.y || 0, g.z || 0);
        if (lastGravityMag === null) {
          lastGravityMag = mag;
          return;
        }
        deltaMag = Math.abs(mag - lastGravityMag);
        lastGravityMag = lastGravityMag * 0.8 + mag * 0.2;
      }

      if (deltaMag > 3.1) {
        const now = Date.now();
        if (now - lastSpikeMs < 600) {
          spikeCount += 1;
        } else {
          spikeCount = 1;
        }
        lastSpikeMs = now;
        if (spikeCount >= 2) {
          wakeCatFromMotion();
        }
      }
    };

    window.addEventListener('devicemotion', onDeviceMotion);
    return () => {
      window.removeEventListener('devicemotion', onDeviceMotion);
    };
  }, [isOpen, phoneDownMode, isRunning, companionMood, handlePause, onActionToast, isEn]);

  // Timestamp-based ticker anchored to endTime - Date.now() (countdown/pomodoro) & segmentStart (stopwatch)
  useEffect(() => {
    if (!isRunning) return;
    const tick = () => {
      if (mode !== 'stopwatch') {
        if (endTimeMsRef.current === null && segmentStartMsRef.current !== null) {
          const remainingInit = Math.max(0, plannedSeconds - accumulatedSecRef.current);
          endTimeMsRef.current = segmentStartMsRef.current + remainingInit * 1000;
        }
        if (endTimeMsRef.current === null) return;
        const remainingMs = endTimeMsRef.current - Date.now();
        if (remainingMs <= 0) {
          completeFocusSession(plannedSeconds);
          return;
        }
        const totalElapsed = Math.max(0, plannedSeconds - remainingMs / 1000);
        setElapsedSeconds(Math.floor(totalElapsed));
        return;
      }

      const startMs = segmentStartMsRef.current;
      if (startMs === null) return;
      const deltaSec = (Date.now() - startMs) / 1000;
      const total = accumulatedSecRef.current + deltaSec;
      setElapsedSeconds(Math.floor(total));
    };

    const handleVisibilityResume = () => {
      // Never wake cat on visibilitychange — only sync accurate clock & keep ambient audio/WakeLock healthy when returning
      if (!document.hidden) {
        tick();
        if (ambientSound !== 'off') {
          focusAmbientAudio.ensureResumed();
        }
        if (effectiveDimStep < 2) {
          void acquireWakeLock();
        }
      }
    };

    tick();
    const intervalId = window.setInterval(tick, 250);
    document.addEventListener('visibilitychange', handleVisibilityResume);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityResume);
    };
  }, [
    isRunning,
    mode,
    plannedSeconds,
    completeFocusSession,
    ambientSound,
    effectiveDimStep,
    acquireWakeLock,
  ]);

  // Toggle optional Phone-Down Mode (Pro only — handles iOS Safari requestPermission inside click handler)
  const handleTogglePhoneDownMode = async () => {
    if (!isPro) {
      onRequestPro?.('focus');
      return;
    }
    setMotionPermissionHint(null);
    if (phoneDownMode) {
      setPhoneDownMode(false);
      setMotionWakeNotice(null);
      return;
    }

    try {
      const DeviceMotionCtor = window.DeviceMotionEvent as unknown as {
        requestPermission?: () => Promise<'granted' | 'denied'>;
      };
      if (DeviceMotionCtor && typeof DeviceMotionCtor.requestPermission === 'function') {
        const permission = await DeviceMotionCtor.requestPermission();
        if (permission !== 'granted') {
          setMotionPermissionHint(
            isEn
              ? 'Motion sensor permission was declined. Allow it in Safari settings.'
              : 'ไม่ได้อนุญาตเซ็นเซอร์ตรวจจับการขยับ (เปิดได้ในตั้งค่า Safari)'
          );
          return;
        }
      }
      setPhoneDownMode(true);
    } catch {
      setPhoneDownMode(true);
    }
  };

  // Step 1 -> Step 2 transition (safeguards 00:00:00 countdown)
  const handleGoToStep2 = () => {
    if (mode === 'countdown' && countdownTotalSeconds <= 0) {
      setCountdownMins(1);
      setCountdownSecs(0);
    }
    setSetupStep(2);
  };

  // Start / Resume handler
  const handleStartOrResume = () => {
    focusAmbientAudio.unlockFromGesture();
    clearSlotTimers();
    setIsSpinningCat(false);
    setSlotDisplayCatId(null);

    let effectivePlanned = plannedSeconds;
    if (mode === 'countdown' && countdownTotalSeconds <= 0) {
      setCountdownMins(1);
      effectivePlanned = 60;
    }

    setCompletedBanner(null);
    setPostNoteOpen(false);
    setEarlyWakeConfirmOpen(false);
    setMotionWakeNotice(null);
    setActiveSoundPopoverOpen(false);
    setFocusLightMode((prev) => (!hasStarted ? 'normal' : prev === 'lightsOff' ? 'normal' : prev));
    setIdleSeconds(0);
    lastInteractionMsRef.current = Date.now();

    if (!hasStarted) {
      accumulatedSecRef.current = 0;
      setElapsedSeconds(0);
      sessionStartedIsoRef.current = new Date().toISOString();
      setHasStarted(true);
    }

    const nowMs = Date.now();
    segmentStartMsRef.current = nowMs;
    if (mode !== 'stopwatch') {
      const remainingSec = Math.max(1, effectivePlanned - accumulatedSecRef.current);
      endTimeMsRef.current = nowMs + remainingSec * 1000;
    } else {
      endTimeMsRef.current = null;
    }
    setIsRunning(true);
    setCompanionMood(mode === 'pomodoro' && pomodoroPhase === 'break' ? 'break' : 'sleeping');
    void acquireWakeLock();

    if (ambientSound !== 'off') {
      setIsPreviewingSound(false);
      focusAmbientAudio.start(ambientSound, ambientVolume / 100);
    }
  };

  const getCurrentExactElapsedSeconds = () => {
    if (isRunning) {
      if (mode !== 'stopwatch' && endTimeMsRef.current !== null) {
        const remainingSec = Math.max(0, (endTimeMsRef.current - Date.now()) / 1000);
        return Math.max(0, plannedSeconds - remainingSec);
      }
      if (segmentStartMsRef.current !== null) {
        return accumulatedSecRef.current + (Date.now() - segmentStartMsRef.current) / 1000;
      }
    }
    return accumulatedSecRef.current;
  };

  const handleRequestStop = () => {
    const exactElapsed = getCurrentExactElapsedSeconds();
    setActiveSoundPopoverOpen(false);

    if (mode === 'pomodoro' && pomodoroPhase === 'break') {
      setIsRunning(false);
      setHasStarted(false);
      accumulatedSecRef.current = 0;
      segmentStartMsRef.current = null;
      endTimeMsRef.current = null;
      setElapsedSeconds(0);
      setIdleSeconds(0);
      setFocusLightMode('normal');
      setPomodoroPhase('focus');
      setCompanionMood('idle');
      setMotionWakeNotice(null);
      setSetupStep(1);
      focusAmbientAudio.stop();
      return;
    }

    if (mode === 'stopwatch' && exactElapsed >= 300) {
      completeFocusSession(exactElapsed);
      return;
    }

    if (exactElapsed < 10) {
      setIsRunning(false);
      setHasStarted(false);
      accumulatedSecRef.current = 0;
      segmentStartMsRef.current = null;
      endTimeMsRef.current = null;
      sessionStartedIsoRef.current = null;
      setElapsedSeconds(0);
      setIdleSeconds(0);
      setFocusLightMode('normal');
      setCompanionMood('idle');
      setMotionWakeNotice(null);
      setSetupStep(1);
      focusAmbientAudio.stop();
      return;
    }

    if (isRunning) {
      handlePause();
    }
    setEarlyWakeConfirmOpen(true);
  };

  const handleConfirmWakeEarly = () => {
    const actualSec = Math.round(getCurrentExactElapsedSeconds());
    setEarlyWakeConfirmOpen(false);
    setExitWhileRunningConfirm(false);
    setActiveSoundPopoverOpen(false);
    setIsRunning(false);
    setHasStarted(false);
    accumulatedSecRef.current = 0;
    segmentStartMsRef.current = null;
    endTimeMsRef.current = null;
    setElapsedSeconds(0);
    setIdleSeconds(0);
    setFocusLightMode('normal');
    setIsPreviewingSound(false);
    setMotionWakeNotice(null);
    focusAmbientAudio.stop();

    if (actualSec >= 15) {
      const nowIso = new Date().toISOString();
      const record: FocusSessionRecord = {
        id: `focus-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        dateKey: getLogicalTodayKey(customDayStart),
        startedAt: sessionStartedIsoRef.current || nowIso,
        endedAt: nowIso,
        mode,
        plannedSeconds: mode === 'stopwatch' ? actualSec : plannedSeconds,
        actualSeconds: actualSec,
        completed: false,
        wokeEarly: true,
        fishAwarded: 0,
        linkedGoalId: linkedGoal?.id,
        linkedGoalTitle: linkedGoal?.title,
        linkedTodoId: linkedTodo?.id,
        linkedTodoTitle: linkedTodo?.title,
        catId: companionCat?.id,
        catName: companionCat?.name,
      };
      setSessions(appendFocusSession(record));
    }
    sessionStartedIsoRef.current = null;
    setCompanionMood('groggy');
    setSetupStep(1);
  };

  const handleStartPomodoroBreak = () => {
    focusAmbientAudio.unlockFromGesture();
    setCompletedBanner(null);
    setPostNoteOpen(false);
    setMotionWakeNotice(null);
    setActiveSoundPopoverOpen(false);
    setFocusLightMode((prev) => (prev === 'lightsOff' ? 'normal' : prev));
    setIdleSeconds(0);
    lastInteractionMsRef.current = Date.now();
    setMode('pomodoro');
    setPomodoroPhase('break');
    accumulatedSecRef.current = 0;
    setElapsedSeconds(0);
    const nowMs = Date.now();
    segmentStartMsRef.current = nowMs;
    endTimeMsRef.current = nowMs + Math.max(60, pomodoroBreakMinutes * 60) * 1000;
    setHasStarted(true);
    setIsRunning(true);
    setCompanionMood('break');
    void acquireWakeLock();
  };

  const handleModeSwitch = (nextMode: FocusTimerMode) => {
    if (isActiveFocus) return;
    setMode(nextMode);
    setPomodoroPhase('focus');
    setCompletedBanner(null);
    setPostNoteOpen(false);
    setMotionWakeNotice(null);
    setCompanionMood('idle');
    setElapsedSeconds(0);
    accumulatedSecRef.current = 0;
  };

  const handleSelectAmbientSound = (nextSound: FocusAmbientSoundId) => {
    focusAmbientAudio.unlockFromGesture();
    setAmbientSound(nextSound);

    if (nextSound === 'off') {
      setIsPreviewingSound(false);
      focusAmbientAudio.stop();
      return;
    }

    if (isRunning) {
      focusAmbientAudio.start(nextSound, ambientVolume / 100);
    } else if (isPreviewingSound) {
      focusAmbientAudio.start(nextSound, ambientVolume / 100);
    }
  };

  const handleTogglePreviewSound = (e?: React.MouseEvent<HTMLButtonElement>) => {
    e?.preventDefault();
    e?.stopPropagation();
    focusAmbientAudio.unlockFromGesture();
    if (ambientSound === 'off') return;
    if (isPreviewingSound) {
      setIsPreviewingSound(false);
      focusAmbientAudio.stop();
    } else {
      setIsPreviewingSound(true);
      focusAmbientAudio.start(ambientSound, ambientVolume / 100);
    }
  };

  const handleVolumeChange = (nextVol: number) => {
    setAmbientVolume(nextVol);
    focusAmbientAudio.setVolume(nextVol / 100);
  };

  // Goal / To-Do selection: spins the Scroll Wheel automatically to parsed duration
  const handleLinkChange = (val: string) => {
    setLinkValue(val);
    if (val.startsWith('goal:')) {
      // Clear manual override so Step 2 defaults to the linked goal's unlocked cat (if available)
      setManualCatId(null);
      const goalId = val.slice(5);
      const selectedGoal = goals.find((g) => g.id === goalId);
      if (selectedGoal && !isActiveFocus) {
        const parsedMins = extractFocusMinutesFromGoal(selectedGoal);
        if (parsedMins !== null) {
          if (mode === 'pomodoro' && parsedMins >= 5 && parsedMins <= 120) {
            setPomodoroFocusMinutes(parsedMins);
            setPomodoroPhase('focus');
          } else {
            if (mode !== 'countdown') {
              setMode('countdown');
            }
            const clampedTotalMins = Math.max(1, Math.min(359, parsedMins));
            setCountdownHours(Math.min(5, Math.floor(clampedTotalMins / 60)));
            setCountdownMins(clampedTotalMins % 60);
            setCountdownSecs(0);
          }
          setElapsedSeconds(0);
          accumulatedSecRef.current = 0;
        }
      }
    }
  };

  const handleBackClick = () => {
    if (isRunning) {
      setActiveSoundPopoverOpen(false);
      setExitWhileRunningConfirm(true);
      return;
    }
    if (isPaused) {
      handleRequestStop();
      return;
    }
    if (completedBanner) {
      setCompletedBanner(null);
      setPostNoteOpen(false);
      setSetupStep(1);
      return;
    }
    if (setupStep === 2) {
      setIsPreviewingSound(false);
      focusAmbientAudio.stop();
      setSetupStep(1);
      return;
    }
    setIsPreviewingSound(false);
    focusAmbientAudio.stop();
    onClose();
  };

  const handleConfirmExitWhileRunning = () => {
    handleConfirmWakeEarly();
    onClose();
  };

  const handleCheckInLinkedGoal = () => {
    if (!completedBanner?.linkedGoalId || completedBanner.goalChecked) return;
    const targetGoal = goals.find((g) => g.id === completedBanner.linkedGoalId);
    if (!targetGoal) return;
    const amountToLog = computeGoalAmountFromFocusSeconds(
      targetGoal,
      completedBanner.actualSeconds
    );
    onLogGoalProgress(targetGoal.id, amountToLog);
    setCompletedBanner((prev) =>
      prev
        ? {
            ...prev,
            goalChecked: true,
            loggedGoalAmount: amountToLog,
            loggedGoalUnit: targetGoal.unit,
          }
        : prev
    );
    onActionToast?.(
      isEn
        ? `Logged +${amountToLog} ${targetGoal.unit || ''}`.trim()
        : `บันทึกความคืบหน้า +${amountToLog} ${targetGoal.unit || ''} แล้วค่ะ`.trim(),
      targetGoal.title
    );
  };

  const handleCheckInLinkedTodo = () => {
    if (!completedBanner?.linkedTodoId || completedBanner.todoChecked) return;
    onToggleTodoItem(completedBanner.linkedTodoId);
    setCompletedBanner((prev) => (prev ? { ...prev, todoChecked: true } : prev));
    onActionToast?.(
      isEn ? 'To-Do completed!' : 'ติ๊ก To-Do เสร็จเรียบร้อยแล้ว!',
      completedBanner.linkedTodoTitle
    );
  };

  const handleSavePostFocusNote = () => {
    if (!completedBanner) return;
    const trimmed = postNoteDraft.trim();
    const updated = updateFocusSessionNote(completedBanner.sessionId, trimmed);
    setSessions(updated);
    setCompletedBanner((prev) =>
      prev ? { ...prev, savedNote: trimmed || undefined } : prev
    );
    setPostNoteOpen(false);
    if (trimmed) {
      onActionToast?.(
        isEn ? 'Focus note saved' : 'บันทึกโน้ตหลังโฟกัสแล้ว',
        isEn ? 'Attached to this focus session in history' : 'เก็บแนบไว้ในประวัติการโฟกัสรอบนี้เรียบร้อย'
      );
    }
  };

  if (!isOpen) return null;

  const minutesLeftToFullSleep =
    mode === 'stopwatch'
      ? Math.max(1, Math.ceil((300 - getCurrentExactElapsedSeconds()) / 60))
      : Math.max(1, Math.ceil((plannedSeconds - getCurrentExactElapsedSeconds()) / 60));

  const companionName = companionCat?.name || (isEn ? 'Kitten' : 'น้องแมว');
  const slotCatName = displayedSlotCat?.name || companionName;

  const catAnimState =
    companionMood === 'sleeping'
      ? 'sleeping'
      : companionMood === 'completed'
      ? 'happy'
      : 'idle';

  const soundOptions: Array<{
    id: FocusAmbientSoundId;
    labelTh: string;
    labelEn: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'off', labelTh: 'ปิด', labelEn: 'Off', icon: VolumeX },
    { id: 'rain', labelTh: 'ฝนตก', labelEn: 'Rain', icon: CloudRain },
    { id: 'purr', labelTh: 'แมวกรน', labelEn: 'Purr', icon: Heart },
    { id: 'brown', labelTh: 'ตัดเสียง', labelEn: 'Noise', icon: Wind },
  ];

  // SVG Ring metrics (viewBox 240x240 scales crisply on both compact phones and desktop)
  const ringViewSize = 240;
  const strokeWidth = minimalMode ? 6 : 8;
  const radius = (ringViewSize - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - ringProgress);

  const maxDailyBarMinutes = Math.max(25, ...stats.dailyBars.map((d) => d.minutes));

  const renderFallbackCat = () => (
    <UnifiedCatAvatar
      cat={{
        id: 'focus-fallback-cat',
        name: isEn ? 'Kitten' : 'น้องแมว',
        coat: 'calico',
        dimension: 'growth',
        goalId: '',
        goalTitle: '',
        unlocked: true,
        xp: 40,
        fullness: 85,
        happiness: 90,
        mealsEaten: 1,
        foodUnits: 20,
        createdAt: '',
      }}
      animState={catAnimState}
      fillHeight
      language={language}
      reserveCrownSpace={false}
    />
  );

  const activeTopContextLabel =
    linkedGoal?.title ||
    linkedTodo?.title ||
    (mode === 'pomodoro'
      ? pomodoroPhase === 'break'
        ? isEn
          ? `Break · Round ${pomodoroRound}`
          : `พักเบรก · รอบที่ ${pomodoroRound}`
        : isEn
        ? `Pomodoro · Round ${pomodoroRound}`
        : `โพโมโดร่ · รอบที่ ${pomodoroRound}`
      : isEn
      ? 'Focus'
      : 'โฟกัส');

  const renderModals = () => {
    const hasActiveCompanion = Boolean(isPro && companionCat);
    return (
    <>
      {/* GENTLE EARLY-EXIT / EARLY-WAKE CONFIRMATION MODAL */}
      {(earlyWakeConfirmOpen || exitWhileRunningConfirm) && (
        <div
          className="fixed inset-0 z-[60] bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={
            hasActiveCompanion
              ? isEn
                ? 'Wake sleeping cat?'
                : 'จะปลุกน้องแมวเลยไหม?'
              : isEn
              ? 'End focus session?'
              : 'จะจบเซสชันโฟกัสเลยไหม?'
          }
        >
          <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-[#181E1B] border border-black/10 dark:border-white/12 p-6 text-center space-y-4 shadow-2xl">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/12 dark:bg-amber-400/15 text-amber-700 dark:text-amber-200 mx-auto flex items-center justify-center">
              {hasActiveCompanion ? (
                <Moon className="w-6 h-6" />
              ) : (
                <Clock className="w-6 h-6" />
              )}
            </div>

            <div className="space-y-1.5">
              <h3 className="text-[18px] font-bold text-[#1A2620] dark:text-[#F0F4F1]">
                {hasActiveCompanion
                  ? isEn
                    ? `Wake ${companionName} up now?`
                    : `จะปลุก${companionName}ตอนนี้เลยเหรอ?`
                  : isEn
                  ? 'End focus session now?'
                  : 'จะจบเซสชันโฟกัสตอนนี้เลยเหรอ?'}
              </h3>
              <p className="text-[14px] leading-relaxed text-[#4B5A52] dark:text-[#B5C4BB]">
                {hasActiveCompanion
                  ? isEn
                    ? `If you stay for ${minutesLeftToFullSleep} more min, ${companionName} will get a full nap and earn bonus fish treats.`
                    : `ถ้าอยู่เป็นเพื่อนอีก ${minutesLeftToFullSleep} นาที น้องจะหลับเต็มตื่นเลยนะ (ถ้าปลุกตอนนี้จะไม่ได้รับปลาโบนัส แต่ยังเก็บเวลาที่โฟกัสจริงไว้ให้)`
                  : isEn
                  ? `Focus for ${minutesLeftToFullSleep} more min to complete your planned session (your elapsed focus time will still be saved if you leave now).`
                  : `ถ้าโฟกัสต่ออีก ${minutesLeftToFullSleep} นาที จะครบตามเวลาที่ตั้งไว้ (หากออกตอนนี้จะยังเก็บเวลาที่โฟกัสจริงไว้ให้)`}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  setEarlyWakeConfirmOpen(false);
                  setExitWhileRunningConfirm(false);
                }}
                className="min-h-[46px] px-4 rounded-2xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-[14px] font-bold transition-colors"
              >
                {hasActiveCompanion
                  ? isEn
                    ? 'Stay together'
                    : 'อยู่เป็นเพื่อนต่อ'
                  : isEn
                  ? 'Keep focusing'
                  : 'โฟกัสต่อ'}
              </button>
              <button
                type="button"
                onClick={
                  exitWhileRunningConfirm
                    ? handleConfirmExitWhileRunning
                    : handleConfirmWakeEarly
                }
                className="min-h-[46px] px-4 rounded-2xl bg-[#FAF8F4] dark:bg-[#222B26] border border-black/10 dark:border-white/14 text-[#4B5A52] dark:text-[#D5E1DA] text-[14px] font-semibold hover:border-black/25 transition-colors"
              >
                {hasActiveCompanion
                  ? exitWhileRunningConfirm
                    ? isEn
                      ? 'Wake & Leave'
                      : 'ปลุกแล้วออก'
                    : isEn
                    ? 'Wake up'
                    : 'ปลุกน้องเลย'
                  : isEn
                  ? 'Leave now'
                  : 'ออกเลย'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FOCUS STATISTICS & HISTORY MODAL */}
      {statsOpen && (
        <div
          className="fixed inset-0 z-[60] bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={isEn ? 'Focus Statistics' : 'สถิติการโฟกัส'}
          onClick={() => setStatsOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md max-h-[86dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#FAF8F4] dark:bg-[#151B18] border border-black/10 dark:border-white/12 shadow-2xl overflow-hidden"
          >
            <div className="shrink-0 px-5 py-4 border-b border-black/8 dark:border-white/10 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-[#2F6B4F]/12 dark:bg-emerald-400/15 text-[#2F6B4F] dark:text-emerald-200 flex items-center justify-center">
                  <BarChart3 className="w-5 h-5" />
                </span>
                <h2 className="text-[18px] font-bold text-[#1A2620] dark:text-[#F0F4F1]">
                  {isEn ? 'Focus Statistics' : 'สถิติการโฟกัส'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setStatsOpen(false)}
                aria-label={isEn ? 'Close' : 'ปิด'}
                className="min-w-[40px] min-h-[40px] rounded-xl hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-center text-[#5E6B63] dark:text-[#A4B3AA]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain p-5 pb-safe space-y-5">
              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-2xl bg-white dark:bg-[#1B231F] border border-black/8 dark:border-white/10 p-3 text-center">
                  <div className="text-[12px] text-[#5E6B63] dark:text-[#A4B3AA]">
                    {isEn ? 'Today' : 'วันนี้'}
                  </div>
                  <div className="mt-1 text-[18px] font-bold tabular-nums text-[#1A2620] dark:text-[#F0F4F1]">
                    {formatDurationLabel(stats.todayMinutes, isEn)}
                  </div>
                  <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] tabular-nums">
                    {stats.todaySessions} {isEn ? 'sessions' : 'รอบ'}
                  </div>
                </div>

                <div className="rounded-2xl bg-white dark:bg-[#1B231F] border border-black/8 dark:border-white/10 p-3 text-center">
                  <div className="text-[12px] text-[#5E6B63] dark:text-[#A4B3AA]">
                    {isEn ? '7 Days' : 'สัปดาห์นี้'}
                  </div>
                  <div className="mt-1 text-[18px] font-bold tabular-nums text-[#1A2620] dark:text-[#F0F4F1]">
                    {formatDurationLabel(stats.weekMinutes, isEn)}
                  </div>
                  <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] tabular-nums">
                    {stats.weekSessions} {isEn ? 'sessions' : 'รอบ'}
                  </div>
                </div>

                <div className="rounded-2xl bg-white dark:bg-[#1B231F] border border-black/8 dark:border-white/10 p-3 text-center">
                  <div className="text-[12px] text-[#5E6B63] dark:text-[#A4B3AA]">
                    {isEn ? 'Fish Earned' : 'ปลาที่ได้รับ'}
                  </div>
                  <div className="mt-1 text-[18px] font-bold tabular-nums text-[#2F6B4F] dark:text-emerald-200 inline-flex items-center justify-center gap-1">
                    <Fish className="w-4 h-4 shrink-0" />
                    <span>{stats.totalFishEarned}</span>
                  </div>
                  <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                    {isEn ? 'All time' : 'สะสมทั้งหมด'}
                  </div>
                </div>
              </div>

              <div className="rounded-2xl bg-white dark:bg-[#1B231F] border border-black/8 dark:border-white/10 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-[14px] font-bold text-[#1A2620] dark:text-[#EDF2EE]">
                    {isEn ? 'Last 7 Days (minutes)' : 'เวลาโฟกัสย้อนหลัง 7 วัน (นาที)'}
                  </h3>
                </div>
                <div className="grid grid-cols-7 gap-2 items-end h-32 pt-4">
                  {stats.dailyBars.map((bar) => {
                    const heightPct =
                      bar.minutes > 0
                        ? Math.max(12, Math.round((bar.minutes / maxDailyBarMinutes) * 100))
                        : 4;
                    return (
                      <div
                        key={bar.dateKey}
                        className="flex flex-col items-center gap-1.5 h-full justify-end"
                      >
                        <span className="text-[10px] font-semibold tabular-nums text-[#5E6B63] dark:text-[#A4B3AA]">
                          {bar.minutes > 0 ? bar.minutes : ''}
                        </span>
                        <div className="w-full max-w-[26px] flex-1 flex items-end">
                          <div
                            style={{ height: `${heightPct}%` }}
                            className={`w-full rounded-t-lg transition-all ${
                              bar.minutes > 0
                                ? bar.isToday
                                  ? 'bg-[#2F6B4F] dark:bg-emerald-400'
                                  : 'bg-[#2F6B4F]/45 dark:bg-emerald-400/45'
                                : 'bg-black/8 dark:bg-white/12 rounded-lg'
                            }`}
                          />
                        </div>
                        <span
                          className={`text-[11px] font-semibold ${
                            bar.isToday
                              ? 'text-[#2F6B4F] dark:text-emerald-200'
                              : 'text-[#5E6B63] dark:text-[#98A69D]'
                          }`}
                        >
                          {parseWeekdayLabel(bar.dateKey, isEn)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2.5">
                <h3 className="text-[14px] font-bold text-[#1A2620] dark:text-[#EDF2EE]">
                  {isEn ? 'Recent Sessions' : 'ประวัติการโฟกัสล่าสุด'}
                </h3>
                {sessions.length === 0 ? (
                  <div className="rounded-2xl bg-white dark:bg-[#1B231F] border border-black/8 dark:border-white/10 p-5 text-center text-[14px] text-[#5E6B63] dark:text-[#A4B3AA]">
                    {isEn
                      ? 'No focus sessions yet. Start your first quiet round with your cat!'
                      : 'ยังไม่มีประวัติโฟกัส เริ่มรอบแรกให้น้องแมวมานอนเฝ้าได้เลย'}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {sessions.slice(0, 15).map((s) => {
                      const mins = Math.max(1, Math.round(s.actualSeconds / 60));
                      const modeLabel =
                        s.mode === 'pomodoro'
                          ? isEn
                            ? 'Pomodoro'
                            : 'โพโมโดร่'
                          : s.mode === 'countdown'
                          ? isEn
                            ? 'Countdown'
                            : 'นับถอยหลัง'
                          : isEn
                          ? 'Stopwatch'
                          : 'จับเวลา';
                      return (
                        <div
                          key={s.id}
                          className="rounded-2xl bg-white dark:bg-[#1B231F] border border-black/8 dark:border-white/10 px-3.5 py-3 space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-3">
                            <div className="min-w-0 flex-1 space-y-0.5">
                              <div className="text-[14px] font-bold text-[#1A2620] dark:text-[#EDF2EE] truncate">
                                {s.linkedGoalTitle ||
                                  s.linkedTodoTitle ||
                                  (isEn ? 'Free Focus' : 'โฟกัสอิสระ')}
                              </div>
                              <div className="text-[12px] text-[#5E6B63] dark:text-[#A4B3AA] flex flex-wrap items-center gap-x-1.5">
                                <span>{s.dateKey}</span>
                                <span aria-hidden="true">·</span>
                                <span>{modeLabel}</span>
                                {s.catName && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span>{s.catName}</span>
                                  </>
                                )}
                              </div>
                            </div>
                            <div className="text-right shrink-0 tabular-nums">
                              <div className="text-[14px] font-bold text-[#1A2620] dark:text-[#F0F4F1]">
                                {formatDurationLabel(mins, isEn)}
                              </div>
                              <div className="text-[11px] font-semibold">
                                {s.fishAwarded > 0 ? (
                                  <span className="text-[#2F6B4F] dark:text-emerald-200">
                                    +{s.fishAwarded} {isEn ? 'fish' : 'ปลา'}
                                  </span>
                                ) : s.wokeEarly ? (
                                  <span className="text-amber-700 dark:text-amber-200">
                                    {isEn ? 'Woke early' : 'ปลุกก่อนเวลา'}
                                  </span>
                                ) : (
                                  <span className="text-[#5E6B63] dark:text-[#98A69D]">
                                    {isEn ? 'Saved' : 'บันทึกแล้ว'}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                          {s.note && (
                            <p className="text-[12px] leading-relaxed text-[#4B5A52] dark:text-[#B8C7BE] pt-1 border-t border-black/6 dark:border-white/8">
                              “{s.note}”
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
    );
  };

  /* =========================================================================
     ACTIVE FOCUS SCREEN (isRunning || isPaused — 100% NO SCROLL)
     Serene single-viewport screen: large sleeping cat (breathing + warm glow,
     NO duplicate floating zZz), crisp timer ring, compact bottom controls,
     and single top-right Sound Icon Popover.
     ========================================================================= */
  if (isActiveFocus) {
    const isForcedDarkFocus = focusLightMode === 'dark';
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={isEn ? 'Active Focus Session' : 'กำลังโฟกัส'}
        onPointerDown={() => {
          if (effectiveDimStep === 0) {
            lastInteractionMsRef.current = Date.now();
            if (idleSeconds !== 0) setIdleSeconds(0);
          }
        }}
        className={`fixed inset-0 z-[48] h-[100dvh] overflow-hidden flex flex-col items-center justify-between transition-colors duration-500 ${
          isForcedDarkFocus ? 'dark ' : ''
        }bg-[#FAF8F4] dark:bg-[#121614] text-[#1A2620] dark:text-[#F0F4F1]`}
      >
        {/* Minimal Top Header — Back on Left, Subtle Context Center, 3-Mode Light Icon + Sound on Right */}
        <header
          aria-hidden={isLightsOffActive}
          className={`relative z-30 w-full max-w-xl px-4 pt-safe-header shrink-0 transition-opacity duration-500 ${
            isLightsOffActive ? 'opacity-0 pointer-events-none' : 'opacity-100'
          }`}
        >
          <div className="h-14 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleBackClick}
              aria-label={isEn ? 'Back' : 'กลับ'}
              className="min-w-[44px] min-h-[44px] -ml-1 rounded-xl text-[#4B5A52] dark:text-[#B5C4BB] hover:bg-black/5 dark:hover:bg-white/8 flex items-center justify-center transition-colors shrink-0"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>

            <span className="text-[14px] font-semibold text-[#5E6B63] dark:text-[#A4B3AA] truncate text-center flex-1 min-w-0">
              {activeTopContextLabel}
            </span>

            <div className="flex items-center gap-1 -mr-1 shrink-0">
              {/* 3-Mode Screen Light Cycle Icon Button (Icon Only: shows next mode — Moon in normal, Power in dark, Sun in lightsOff) */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleCycleFocusLightMode();
                }}
                title={
                  focusLightMode === 'normal'
                    ? isEn
                      ? 'Switch to Dark mode'
                      : 'สลับเป็นโหมดมืด'
                    : focusLightMode === 'dark'
                    ? isEn
                      ? 'Switch to Lights-off mode'
                      : 'สลับเป็นโหมดปิดไฟ'
                    : isEn
                    ? 'Switch to Normal mode'
                    : 'กลับสู่โหมดปกติ'
                }
                aria-label={
                  focusLightMode === 'normal'
                    ? isEn
                      ? 'Switch to Dark mode'
                      : 'สลับเป็นโหมดมืด'
                    : focusLightMode === 'dark'
                    ? isEn
                      ? 'Switch to Lights-off mode'
                      : 'สลับเป็นโหมดปิดไฟ'
                    : isEn
                    ? 'Switch to Normal mode'
                    : 'กลับสู่โหมดปกติ'
                }
                className={`min-w-[42px] min-h-[42px] rounded-xl border flex items-center justify-center transition-colors shrink-0 ${
                  focusLightMode === 'dark'
                    ? 'bg-[#1E3B2E] border-emerald-400/45 text-amber-200'
                    : 'bg-transparent border-transparent text-[#5E6B63] dark:text-[#B5C4BB] hover:bg-black/5 dark:hover:bg-white/8'
                }`}
              >
                {focusLightMode === 'normal' ? (
                  <Moon className="w-5 h-5" />
                ) : focusLightMode === 'dark' ? (
                  <Power className="w-5 h-5" />
                ) : (
                  <Sun className="w-5 h-5" />
                )}
              </button>

              {/* Sound Icon Trigger */}
              <button
                type="button"
                onClick={() => {
                  focusAmbientAudio.unlockFromGesture();
                  setActiveSoundPopoverOpen((v) => !v);
                }}
                aria-label={isEn ? 'Ambient sound settings' : 'ตั้งค่าเสียงบรรยากาศ'}
                aria-expanded={activeSoundPopoverOpen}
                className={`min-w-[42px] min-h-[42px] rounded-xl border flex items-center justify-center transition-colors shrink-0 ${
                  ambientSound !== 'off' || activeSoundPopoverOpen
                    ? 'bg-[#EAF4EE] dark:bg-[#1E3B2E] border-[#2F6B4F]/30 dark:border-emerald-400/50 text-[#2F6B4F] dark:text-emerald-200'
                    : 'bg-transparent border-transparent text-[#5E6B63] dark:text-[#B5C4BB] hover:bg-black/5 dark:hover:bg-white/8'
                }`}
              >
                {ambientSound === 'off' ? (
                  <VolumeX className="w-5 h-5" />
                ) : (
                  <Volume2 className="w-5 h-5" />
                )}
              </button>
            </div>
          </div>

          {/* Click-outside Backdrop & Compact Floating Sound Popover */}
          {activeSoundPopoverOpen && (
            <>
              <div
                className="fixed inset-0 z-30"
                aria-hidden="true"
                onClick={() => setActiveSoundPopoverOpen(false)}
              />
              <div
                role="region"
                aria-label={isEn ? 'Ambient Sound Popover' : 'เลือกเสียงบรรยากาศ'}
                className="absolute right-4 top-full mt-1 z-40 w-[276px] rounded-2xl bg-white dark:bg-[#181F1C] border border-black/10 dark:border-white/14 p-3.5 shadow-xl space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-bold text-[#1A2620] dark:text-[#EDF2EE]">
                    {isEn ? 'Ambient Sound' : 'เสียงบรรยากาศ'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveSoundPopoverOpen(false)}
                    aria-label={isEn ? 'Close' : 'ปิด'}
                    className="min-w-[32px] min-h-[32px] rounded-lg hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-center text-[#5E6B63] dark:text-[#A4B3AA]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {soundOptions.map((opt) => {
                    const Icon = opt.icon;
                    const active = ambientSound === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleSelectAmbientSound(opt.id)}
                        className={`min-h-[44px] px-3 py-2 rounded-xl border flex items-center justify-center gap-1.5 text-[13px] font-semibold transition-all whitespace-nowrap ${
                          active
                            ? 'bg-[#2F6B4F] dark:bg-[#1E3B2E] text-white dark:text-emerald-200 border-[#2F6B4F] dark:border-emerald-400/55 shadow-2xs'
                            : 'bg-[#FAF8F4] dark:bg-[#131916] text-[#4B5A52] dark:text-[#B8C6BE] border-black/8 dark:border-white/12 hover:border-[#2F6B4F]/45 dark:hover:border-emerald-400/40'
                        }`}
                      >
                        <Icon
                          className={`w-4 h-4 shrink-0 ${
                            active ? 'text-white dark:text-emerald-200' : ''
                          }`}
                        />
                        <span className="whitespace-nowrap">
                          {isEn ? opt.labelEn : opt.labelTh}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {ambientSound !== 'off' && (
                  <div className="flex items-center gap-2.5 pt-0.5">
                    <Volume2 className="w-4 h-4 text-[#2F6B4F] dark:text-emerald-200 shrink-0" />
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={ambientVolume}
                      aria-label={isEn ? 'Volume' : 'ระดับความดัง'}
                      onChange={(e) => handleVolumeChange(Number(e.target.value))}
                      className="flex-1 accent-[#2F6B4F] dark:accent-emerald-400 cursor-pointer"
                    />
                    <span className="w-9 text-right text-[12px] font-semibold tabular-nums text-[#5E6B63] dark:text-[#C5D3CB]">
                      {ambientVolume}%
                    </span>
                  </div>
                )}
              </div>
            </>
          )}
        </header>

        {/* Serene Center Stage: Prominent Sleeping Cat (breathing + warm glow only) + Timer Ring */}
        <main
          aria-hidden={isLightsOffActive}
          className={`flex-1 min-h-0 w-full max-w-xl px-4 flex flex-col items-center justify-center gap-4 sm:gap-6 transition-opacity duration-500 ${
            isLightsOffActive ? 'opacity-0 pointer-events-none' : 'opacity-100'
          }`}
        >
          {isPro ? (
            <div className="relative flex flex-col items-center justify-center shrink-0">
              <div className="relative flex items-center justify-center">
                {/* Soft Warm Bedside Lamp Glow — synced 4s breathing with sleeping cat, pauses when paused or awake */}
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute -inset-9 rounded-full focus-warm-cat-glow transition-opacity duration-500 ${
                    companionMood === 'sleeping'
                      ? isRunning
                        ? 'focus-glow-breathe'
                        : 'focus-glow-breathe focus-anim-paused'
                      : 'opacity-45 scale-95'
                  }`}
                />

                {/* Sleeping Cat — slow 4s breathing scale(1) <-> scale(1.03) synced with warm glow */}
                <div
                  className={`relative z-10 flex items-end justify-center ${
                    minimalMode
                      ? 'w-28 h-28 sm:w-32 sm:h-32'
                      : 'w-44 h-44 sm:w-52 sm:h-52'
                  } ${
                    companionMood === 'sleeping'
                      ? isRunning
                        ? 'focus-cat-breathe'
                        : 'focus-cat-breathe focus-anim-paused'
                      : ''
                  }`}
                >
                  {companionCat ? (
                    <UnifiedCatAvatar
                      cat={companionCat}
                      goals={goals}
                      allCats={cats}
                      animState={catAnimState}
                      fillHeight
                      language={language}
                      reserveCrownSpace={false}
                    />
                  ) : (
                    renderFallbackCat()
                  )}
                </div>
              </div>

              {motionWakeNotice && (
                <p className="mt-2 text-[13px] font-semibold text-amber-700 dark:text-amber-200 text-center">
                  {isEn
                    ? `Meow! Phone moved — ${companionName} woke up`
                    : `เมี้ยว! มือถือขยับ ${companionName}ตื่นเลย~`}
                </p>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onRequestPro?.('focus')}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl border border-amber-400/45 bg-amber-50/85 dark:bg-amber-950/35 text-amber-800 dark:text-amber-200 text-xs font-semibold hover:bg-amber-100/90 dark:hover:bg-amber-950/55 transition-colors cursor-pointer"
            >
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-amber-500 text-white text-[10px] font-bold shrink-0">
                <Lock className="w-2.5 h-2.5" />
                PRO
              </span>
              <span>
                {isEn
                  ? 'Upgrade to have a sleeping companion cat beside you'
                  : 'อัปเกรดเพื่อพาน้องแมวมานอนเป็นเพื่อนระหว่างโฟกัส'}
              </span>
            </button>
          )}

          {/* Circular Progress Ring + Large Crisp Clock */}
          <div className="relative flex items-center justify-center shrink-0 w-[212px] h-[212px] sm:w-[244px] sm:h-[244px]">
            {isPro && (
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute -inset-4 rounded-full focus-warm-ring-glow transition-opacity duration-500 ${
                  isRunning ? 'focus-ring-pulse' : 'opacity-50'
                }`}
              />
            )}

            <svg
              viewBox={`0 0 ${ringViewSize} ${ringViewSize}`}
              className="w-full h-full -rotate-90 relative z-10"
              aria-hidden="true"
            >
              <circle
                cx={ringViewSize / 2}
                cy={ringViewSize / 2}
                r={radius}
                fill="none"
                stroke="currentColor"
                strokeWidth={strokeWidth}
                className="text-black/8 dark:text-white/12"
              />
              <circle
                cx={ringViewSize / 2}
                cy={ringViewSize / 2}
                r={radius}
                fill="none"
                stroke="currentColor"
                strokeWidth={strokeWidth}
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                className={`transition-[stroke-dashoffset] duration-300 ${
                  mode === 'pomodoro' && pomodoroPhase === 'break'
                    ? 'text-amber-500 dark:text-[#E8C57B]'
                    : 'text-[#2F6B4F] dark:text-[#7AC49D]'
                }`}
              />
            </svg>

            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center text-center px-3">
              <div
                aria-live="off"
                className="text-[48px] sm:text-[56px] font-bold leading-none tracking-tight tabular-nums text-[#1A2620] dark:text-[#F0F4F1]"
              >
                {formatClock(displaySeconds)}
              </div>

              <div className="mt-2 text-[12px] font-semibold text-[#5E6B63] dark:text-[#9EB0A5]">
                {isPaused
                  ? isEn
                    ? 'Paused'
                    : 'พักชั่วคราว'
                  : mode === 'pomodoro' && pomodoroPhase === 'break'
                  ? isEn
                    ? 'Break Time'
                    : 'กำลังพักเบรก'
                  : mode === 'stopwatch' && elapsedSeconds >= 300
                  ? isEn
                    ? 'Fish unlocked'
                    : 'ครบ 5 นาทีแล้ว'
                  : isEn
                  ? 'Focusing'
                  : 'กำลังโฟกัส'}
              </div>
            </div>
          </div>
        </main>

        {/* Compact Bottom Control Bar (Thumb Zone) */}
        <footer
          aria-hidden={isLightsOffActive}
          className={`w-full max-w-md px-5 pb-6 pb-safe shrink-0 transition-opacity duration-500 ${
            isLightsOffActive ? 'opacity-0 pointer-events-none' : 'opacity-100'
          }`}
        >
          <div className="flex items-center justify-center gap-3">
            {isRunning ? (
              <button
                type="button"
                onClick={handlePause}
                className="flex-1 max-w-[196px] min-h-[50px] px-5 rounded-2xl bg-[#2F6B4F] hover:bg-[#25573F] active:scale-[0.98] text-white text-[15px] font-bold inline-flex items-center justify-center gap-2 shadow-sm transition-all whitespace-nowrap"
              >
                <Pause className="w-4 h-4 shrink-0" />
                <span>{isEn ? 'Pause' : 'หยุดชั่วคราว'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleStartOrResume}
                className="flex-1 max-w-[196px] min-h-[50px] px-5 rounded-2xl bg-[#2F6B4F] hover:bg-[#25573F] active:scale-[0.98] text-white text-[15px] font-bold inline-flex items-center justify-center gap-2 shadow-sm transition-all whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-current shrink-0" />
                <span>{isEn ? 'Resume' : 'โฟกัสต่อ'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleRequestStop}
              className="min-h-[50px] px-5 rounded-2xl bg-white dark:bg-[#1C2520] border border-black/10 dark:border-white/14 hover:border-black/20 text-[#4B5A52] dark:text-[#D1DDD6] text-[14px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              {mode === 'stopwatch' && elapsedSeconds >= 300 ? (
                <Check className="w-4 h-4 shrink-0 text-[#2F6B4F] dark:text-emerald-200" />
              ) : (
                <Square className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>
                {mode === 'pomodoro' && pomodoroPhase === 'break'
                  ? isEn
                    ? 'Skip Break'
                    : 'ข้ามพักเบรก'
                  : mode === 'stopwatch' && elapsedSeconds >= 300
                  ? isEn
                    ? 'Claim Fish'
                    : 'จบรับปลา'
                  : isEn
                  ? 'End Early'
                  : 'จบก่อนเวลา'}
              </span>
            </button>
          </div>
        </footer>

        {/* Auto-Dim Step 2 Soft Overlay (>= 2 min idle, < 5 min): smooth fade to bg-black/45 */}
        <div
          role={isSoftAutoDimActive ? 'button' : undefined}
          tabIndex={isSoftAutoDimActive ? 0 : -1}
          aria-hidden={!isSoftAutoDimActive}
          aria-label={isEn ? 'Tap screen to restore brightness' : 'แตะหน้าจอเพื่อปลุกแสงสว่าง'}
          onClick={(e) => {
            if (isSoftAutoDimActive) {
              e.preventDefault();
              e.stopPropagation();
              handleWakeScreenFromDim();
            }
          }}
          onKeyDown={(e) => {
            if (isSoftAutoDimActive && (e.key === 'Enter' || e.key === ' ')) {
              e.preventDefault();
              handleWakeScreenFromDim();
            }
          }}
          className={`fixed inset-0 z-40 bg-black/45 transition-opacity ${
            isSoftAutoDimActive
              ? 'opacity-100 duration-1000 pointer-events-auto cursor-pointer'
              : 'opacity-0 duration-300 pointer-events-none'
          }`}
        />

        {/* Lights-Off Mode / Auto-Dim Step 3 (>= 5 min idle or manual 'lightsOff'):
            Pure solid bg-black hiding cat, ring, underlying clock & buttons completely,
            showing ONLY ONE faint centered timer (text-white/40) + subtle tap-to-brighten prompt */}
        <div
          role={isLightsOffActive ? 'button' : undefined}
          tabIndex={isLightsOffActive ? 0 : -1}
          aria-hidden={!isLightsOffActive}
          aria-label={isEn ? 'Tap screen to brighten' : 'แตะหน้าจอเพื่อสว่าง'}
          onClick={(e) => {
            if (isLightsOffActive) {
              e.preventDefault();
              e.stopPropagation();
              handleWakeScreenFromDim();
            }
          }}
          onKeyDown={(e) => {
            if (isLightsOffActive && (e.key === 'Enter' || e.key === ' ')) {
              e.preventDefault();
              handleWakeScreenFromDim();
            }
          }}
          className={`fixed inset-0 z-[45] bg-black flex flex-col items-center justify-center px-6 transition-opacity ${
            isLightsOffActive
              ? 'opacity-100 duration-1000 pointer-events-auto cursor-pointer'
              : 'opacity-0 duration-300 pointer-events-none'
          }`}
        >
          <div className="flex flex-col items-center justify-center gap-3 select-none pointer-events-none">
            <div className="text-[52px] sm:text-[60px] font-bold leading-none tracking-tight tabular-nums text-white/40">
              {formatClock(displaySeconds)}
            </div>
            <span className="text-[11px] font-medium text-white/30">
              {isEn ? 'Tap screen to brighten' : 'แตะหน้าจอเพื่อสว่าง'}
            </span>
          </div>
        </div>

        {renderModals()}
      </div>
    );
  }

  /* =========================================================================
     POST-FOCUS COMPLETION CELEBRATION & REFLECTION NOTE VIEW
     ========================================================================= */
  if (completedBanner) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={isEn ? 'Focus Session Complete' : 'โฟกัสครบสำเร็จแล้ว'}
        className="fixed inset-0 z-[48] bg-[#FAF8F4] dark:bg-[#121614] text-[#1A2620] dark:text-[#F0F4F1] overflow-y-auto overscroll-contain flex flex-col transition-colors"
      >
        <header className="shrink-0 pt-safe-header border-b border-black/6 dark:border-white/8">
          <div className="max-w-xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                setCompletedBanner(null);
                setPostNoteOpen(false);
                setSetupStep(1);
              }}
              className="min-h-[44px] px-2.5 -ml-2 rounded-xl text-[#1A2620] dark:text-[#D5DFD9] hover:bg-black/5 dark:hover:bg-white/8 inline-flex items-center gap-1.5 text-[15px] font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-5 h-5 shrink-0" />
              <span>{isEn ? 'New Round' : 'รอบใหม่'}</span>
            </button>

            <h1 className="font-display text-[18px] font-bold tracking-tight text-[#1A2620] dark:text-[#F0F4F1]">
              {isEn ? 'Focus Complete' : 'โฟกัสสำเร็จ'}
            </h1>

            <button
              type="button"
              onClick={() => setStatsOpen(true)}
              aria-label={isEn ? 'Focus Statistics' : 'สถิติการโฟกัส'}
              className="min-h-[44px] min-w-[44px] px-2.5 -mr-1 rounded-xl text-[#2F6B4F] dark:text-emerald-200 hover:bg-black/5 dark:hover:bg-white/8 inline-flex items-center justify-center transition-colors shrink-0"
            >
              <BarChart3 className="w-5 h-5" />
            </button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-xl mx-auto px-4 py-6 pb-safe flex flex-col items-center justify-center gap-5">
          {/* Celebrating Cat (Pro) or Minimalist Focus Badge (Free) */}
          {isPro ? (
            <div className="relative flex items-center justify-center">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -inset-7 rounded-full focus-warm-cat-glow opacity-100"
              />
              <div
                className={`relative z-10 flex items-end justify-center ${
                  minimalMode ? 'w-28 h-28' : 'w-40 h-40 sm:w-44 sm:h-44'
                } focus-cat-celebrate`}
              >
                {companionCat ? (
                  <UnifiedCatAvatar
                    cat={companionCat}
                    goals={goals}
                    allCats={cats}
                    animState="happy"
                    fillHeight
                    language={language}
                    reserveCrownSpace={false}
                  />
                ) : (
                  renderFallbackCat()
                )}

                <div
                  key={celebrationBurstKey}
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-2 inset-x-0 flex items-center justify-center gap-3"
                >
                  <span className="focus-float-sparkle text-[18px]">✨</span>
                  <span
                    className="focus-float-sparkle text-[18px]"
                    style={{ animationDelay: '0.18s' }}
                  >
                    💛
                  </span>
                  <span
                    className="focus-float-sparkle text-[18px]"
                    style={{ animationDelay: '0.35s' }}
                  >
                    ✨
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="w-20 h-20 rounded-3xl bg-[#E8F4ED] dark:bg-[#192D24] border border-[#2F6B4F]/25 flex items-center justify-center text-[#2F6B4F] dark:text-emerald-300 shadow-xs">
              <CheckCircle2 className="w-10 h-10" />
            </div>
          )}

          {/* Reward Summary & Reflection Note Card */}
          <section className="w-full rounded-3xl bg-[#F3FAF6] dark:bg-[#192821] border border-[#2F6B4F]/25 dark:border-emerald-400/35 p-5 space-y-4 shadow-2xs">
            <div className="text-center space-y-1">
              <div className="inline-flex items-center justify-center gap-1.5 text-[13px] font-bold text-[#2F6B4F] dark:text-emerald-200">
                <Sparkles className="w-4 h-4" />
                <span>
                  {isPro
                    ? isEn
                      ? `${companionName} woke up refreshed!`
                      : `เก่งมากเลย! ${companionName}หลับเต็มตื่นอารมณ์ดีสุดๆ`
                    : isEn
                    ? 'Great focus session!'
                    : 'เก่งมากเลย! โฟกัสได้เยี่ยมยอด'}
                </span>
              </div>
              <h2 className="text-[20px] font-bold text-[#1A2620] dark:text-[#F0F4F1]">
                {isEn ? 'Focus Session Complete!' : 'โฟกัสครบสำเร็จแล้ว!'}
              </h2>
              <p className="text-[14px] text-[#4B5A52] dark:text-[#B5C4BB] tabular-nums">
                {isEn
                  ? `Focused ${formatDurationLabel(
                      Math.max(1, Math.round(completedBanner.actualSeconds / 60)),
                      true
                    )}`
                  : `โฟกัสไปทั้งหมด ${formatDurationLabel(
                      Math.max(1, Math.round(completedBanner.actualSeconds / 60)),
                      false
                    )}`}
                {completedBanner.fishAwarded > 0 && (
                  <>
                    {' · '}
                    <span className="font-bold text-[#2F6B4F] dark:text-emerald-200">
                      {completedBanner.personalFishAwarded > 0 && completedBanner.sharedTreatsAwarded > 0
                        ? isEn
                          ? `+${completedBanner.personalFishAwarded} cat fish & +${completedBanner.sharedTreatsAwarded} shared treats`
                          : `+${completedBanner.personalFishAwarded} ปลาส่วนตัว · +${completedBanner.sharedTreatsAwarded} ขนมส่วนกลาง`
                        : isEn
                        ? `+${completedBanner.sharedTreatsAwarded || completedBanner.fishAwarded} shared treats`
                        : `+${completedBanner.sharedTreatsAwarded || completedBanner.fishAwarded} ขนมส่วนกลาง`}
                    </span>
                  </>
                )}
              </p>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center justify-center gap-2">
              {completedBanner.linkedGoalId && (
                <button
                  type="button"
                  disabled={completedBanner.goalChecked}
                  onClick={handleCheckInLinkedGoal}
                  className={`min-h-[44px] px-4 rounded-xl text-[13px] font-bold inline-flex items-center gap-1.5 transition-all ${
                    completedBanner.goalChecked
                      ? 'bg-[#2F6B4F]/15 dark:bg-emerald-500/20 text-[#2F6B4F] dark:text-emerald-200 cursor-default'
                      : 'bg-[#2F6B4F] hover:bg-[#25573F] text-white shadow-2xs'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>
                    {completedBanner.goalChecked
                      ? completedBanner.loggedGoalAmount !== undefined
                        ? isEn
                          ? `Logged +${completedBanner.loggedGoalAmount} ${completedBanner.loggedGoalUnit || ''}`.trim()
                          : `บันทึก +${completedBanner.loggedGoalAmount} ${completedBanner.loggedGoalUnit || ''} ลงเป้าหมายแล้ว`.trim()
                        : isEn
                        ? 'Goal checked in'
                        : 'บันทึกเป้าหมายเรียบร้อยแล้ว'
                      : isEn
                      ? `Log progress to "${completedBanner.linkedGoalTitle}"`
                      : 'บันทึกเวลาลงเป้าหมายนี้'}
                  </span>
                </button>
              )}

              {completedBanner.linkedTodoId && (
                <button
                  type="button"
                  disabled={completedBanner.todoChecked}
                  onClick={handleCheckInLinkedTodo}
                  className={`min-h-[44px] px-4 rounded-xl text-[13px] font-bold inline-flex items-center gap-1.5 transition-all ${
                    completedBanner.todoChecked
                      ? 'bg-[#2F6B4F]/15 dark:bg-emerald-500/20 text-[#2F6B4F] dark:text-emerald-200 cursor-default'
                      : 'bg-[#2F6B4F] hover:bg-[#25573F] text-white shadow-2xs'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>
                    {completedBanner.todoChecked
                      ? isEn
                        ? 'To-Do checked off'
                        : 'ติ๊ก To-Do เสร็จแล้ว'
                      : isEn
                      ? 'Mark this To-Do done?'
                      : 'ติ๊ก To-Do นี้ว่าเสร็จแล้วไหม?'}
                  </span>
                </button>
              )}

              {completedBanner.canStartBreak && (
                <button
                  type="button"
                  onClick={handleStartPomodoroBreak}
                  className="min-h-[44px] px-4 rounded-xl bg-white dark:bg-[#222D28] border border-black/10 dark:border-white/14 text-[#1A2620] dark:text-[#EDF2EE] text-[13px] font-semibold inline-flex items-center gap-1.5 hover:border-[#2F6B4F]"
                >
                  <Coffee className="w-4 h-4 text-amber-600 dark:text-[#E8C57B]" />
                  <span>
                    {isEn
                      ? `Take ${pomodoroBreakMinutes}m break`
                      : `พักเบรก ${pomodoroBreakMinutes} นาที`}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setPostNoteDraft(completedBanner.savedNote || '');
                  setPostNoteOpen((v) => !v);
                }}
                className={`min-h-[44px] px-4 rounded-xl border text-[13px] font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                  postNoteOpen || completedBanner.savedNote
                    ? 'bg-[#EAF4EE] dark:bg-[#1E3B2E] border-[#2F6B4F]/35 dark:border-emerald-400/50 text-[#2F6B4F] dark:text-emerald-200'
                    : 'bg-white dark:bg-[#222D28] border-black/10 dark:border-white/14 text-[#1A2620] dark:text-[#EDF2EE] hover:border-[#2F6B4F]'
                }`}
              >
                <StickyNote className="w-4 h-4 shrink-0" />
                <span>
                  {completedBanner.savedNote
                    ? isEn
                      ? 'Edit reflection note'
                      : 'แก้ไขโน้ตหลังโฟกัส'
                    : isEn
                    ? 'Write post-focus note'
                    : 'จดโน้ตหลังโฟกัส'}
                </span>
              </button>
            </div>

            {completedBanner.savedNote && !postNoteOpen && (
              <div className="rounded-2xl bg-white/85 dark:bg-[#141E19] border border-black/8 dark:border-white/10 px-4 py-3 text-[13px] text-[#32423A] dark:text-[#D5E1DA]">
                “{completedBanner.savedNote}”
              </div>
            )}

            {postNoteOpen && (
              <div className="rounded-2xl bg-white dark:bg-[#141C18] border border-black/10 dark:border-white/12 p-3.5 space-y-2.5">
                <p className="text-[13px] font-semibold text-[#1A2620] dark:text-[#EDF2EE] leading-snug">
                  {isEn
                    ? 'How did this round feel? Want to jot down any notes or sudden ideas?'
                    : 'รอบนี้เป็นยังไงบ้าง? อยากจดโน้ตหรือไอเดียที่แวบเข้ามาไว้ไหม?'}
                </p>
                <textarea
                  rows={3}
                  maxLength={400}
                  value={postNoteDraft}
                  onChange={(e) => setPostNoteDraft(e.target.value)}
                  placeholder={
                    isEn
                      ? 'Write a quick reflection or idea from this focus round...'
                      : 'พิมพ์ความรู้สึก สิ่งที่ทำได้ หรือไอเดียที่แวบเข้ามา...'
                  }
                  className="w-full px-3 py-2.5 rounded-xl bg-[#FAF8F4] dark:bg-[#1B2420] border border-black/12 dark:border-white/14 text-[14px] text-[#1A2620] dark:text-[#F0F4F1] placeholder:text-[#5E6B63]/65 dark:placeholder:text-[#8E9D94] focus:outline-none focus:border-[#2F6B4F] dark:focus:border-emerald-400 resize-none"
                />
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setPostNoteOpen(false)}
                    className="min-h-[38px] px-3 rounded-xl text-[13px] font-semibold text-[#5E6B63] dark:text-[#A4B3AA] hover:bg-black/5 dark:hover:bg-white/8"
                  >
                    {isEn ? 'Cancel' : 'ยกเลิก'}
                  </button>
                  <button
                    type="button"
                    onClick={handleSavePostFocusNote}
                    className="min-h-[38px] px-4 rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-[13px] font-bold transition-colors"
                  >
                    {isEn ? 'Save Note' : 'บันทึกโน้ต'}
                  </button>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                setCompletedBanner(null);
                setPostNoteOpen(false);
                setSetupStep(1);
              }}
              className="w-full min-h-[48px] rounded-2xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-[15px] font-bold transition-colors"
            >
              {isEn ? 'Start Another Round' : 'ตั้งค่าโฟกัสรอบใหม่'}
            </button>
          </section>
        </main>

        {renderModals()}
      </div>
    );
  }

  /* =========================================================================
     SETUP WIZARD (2 SINGLE-VIEWPORT NO-SCROLL STEPS: Step 1/2 -> Step 2/2)
     ========================================================================= */
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? 'Focus Timer Setup' : 'ตั้งค่าโฟกัส'}
      className="fixed inset-0 z-[48] h-[100dvh] overflow-hidden flex flex-col bg-[#FAF8F4] dark:bg-[#121614] text-[#1A2620] dark:text-[#F0F4F1] transition-colors"
    >
      {/* Fixed Compact Top Header */}
      <header className="shrink-0 pt-safe-header bg-[#FAF8F4]/95 dark:bg-[#121614]/95 border-b border-black/6 dark:border-white/8">
        <div className="max-w-xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleBackClick}
            className="min-h-[44px] px-2.5 -ml-2 rounded-xl text-[#1A2620] dark:text-[#D5DFD9] hover:bg-black/5 dark:hover:bg-white/8 inline-flex items-center gap-1.5 text-[15px] font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-5 h-5 shrink-0" />
            <span>{isEn ? 'Back' : 'กลับ'}</span>
          </button>

          <div className="flex items-center gap-2 min-w-0">
            <h1 className="font-display text-[18px] font-bold tracking-tight text-[#1A2620] dark:text-[#F0F4F1] truncate">
              {isEn ? 'Focus' : 'โฟกัส'}
            </h1>
            <span
              aria-hidden="true"
              className="text-[#5E6B63]/45 dark:text-[#98A69D]/55 text-[14px]"
            >
              ·
            </span>
            <span className="text-[13px] font-bold tabular-nums text-[#2F6B4F] dark:text-emerald-200 whitespace-nowrap">
              {setupStep}/2
            </span>
          </div>

          <button
            type="button"
            onClick={() => setStatsOpen(true)}
            aria-label={isEn ? 'Focus Statistics' : 'สถิติการโฟกัส'}
            title={isEn ? 'Focus Statistics' : 'สถิติการโฟกัส'}
            className="min-h-[44px] min-w-[44px] px-2.5 -mr-1 rounded-xl text-[#2F6B4F] dark:text-emerald-200 hover:bg-black/5 dark:hover:bg-white/8 inline-flex items-center justify-center gap-1.5 text-[13px] font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            <BarChart3 className="w-5 h-5 shrink-0" />
            {stats.todayMinutes > 0 && (
              <span className="tabular-nums text-[12px] font-bold hidden sm:inline">
                {formatDurationLabel(stats.todayMinutes, isEn)}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* =====================================================================
          STEP 1/2: MODE + FOCUS GOAL/TO-DO + SCROLL WHEEL TIME PICKER + NEXT
          Fits 100% in 1 screen with zero vertical page scroll.
          ===================================================================== */}
      {setupStep === 1 ? (
        <div className="flex-1 min-h-0 w-full max-w-xl mx-auto px-4 py-4 pb-5 pb-safe flex flex-col justify-between gap-3">
          {/* Top Section: Mode Switcher + Linked Goal/To-Do */}
          <div className="space-y-3 shrink-0">
            {/* 1. Timer Mode Tabs */}
            <div
              role="tablist"
              aria-label={isEn ? 'Timer Mode' : 'โหมดจับเวลา'}
              className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-black/5 dark:bg-[#181E1B] border border-black/6 dark:border-white/10"
            >
              {(
                [
                  { id: 'stopwatch', labelTh: 'จับเวลา', labelEn: 'Stopwatch' },
                  { id: 'countdown', labelTh: 'นับถอยหลัง', labelEn: 'Countdown' },
                  { id: 'pomodoro', labelTh: 'โพโมโดร่', labelEn: 'Pomodoro' },
                ] as const
              ).map((tab) => {
                const active = mode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => handleModeSwitch(tab.id)}
                    className={`min-h-[42px] px-2 rounded-xl text-[14px] font-semibold transition-all whitespace-nowrap ${
                      active
                        ? 'bg-white dark:bg-[#25322C] text-[#1A2620] dark:text-[#F0F4F1] shadow-xs'
                        : 'text-[#5E6B63] dark:text-[#A4B3AA] hover:text-[#1A2620] dark:hover:text-[#F0F4F1]'
                    }`}
                  >
                    {isEn ? tab.labelEn : tab.labelTh}
                  </button>
                );
              })}
            </div>

            {/* 2. Linked Focus Goal / To-Do Selector (hidden when no focus goals or open To-Dos exist) */}
            {(focusRelevantGoals.length > 0 || openTodos.length > 0) && (
              <div className="rounded-3xl bg-white dark:bg-[#181E1B] border border-black/8 dark:border-white/10 px-4 py-3.5 shadow-2xs">
                <label className="block space-y-2">
                  <span className="flex items-center gap-1.5 text-[13px] font-bold text-[#1A2620] dark:text-[#EDF2EE]">
                    <Link2 className="w-4 h-4 text-[#2F6B4F] dark:text-emerald-200 shrink-0" />
                    <span>
                      {focusRelevantGoals.length > 0
                        ? isEn
                          ? 'Link Focus Goal or To-Do (Optional)'
                          : 'ผูกเป้าหมายโฟกัส / To-Do (ไม่บังคับ)'
                        : isEn
                        ? "Link Today's To-Do (Optional)"
                        : 'ผูก To-Do ที่ยังไม่เสร็จ (ไม่บังคับ)'}
                    </span>
                  </span>
                  <select
                    value={linkValue}
                    onChange={(e) => handleLinkChange(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-2xl bg-[#FAF8F4] dark:bg-[#121614] border border-black/12 dark:border-white/14 text-[14px] font-semibold text-[#1A2620] dark:text-[#EDF2EE] focus:outline-none focus:border-[#2F6B4F] dark:focus:border-emerald-400"
                  >
                    <option value="">
                      {isEn ? 'Free focus (no link)' : 'ไม่ผูกเป้าหมาย (โฟกัสอิสระ)'}
                    </option>
                    {focusRelevantGoals.length > 0 && (
                      <optgroup label={isEn ? 'Focus-Ready Goals' : 'เป้าหมายสายโฟกัส'}>
                        {focusRelevantGoals.map((g) => (
                          <option key={g.id} value={`goal:${g.id}`}>
                            {g.icon ? `${g.icon} ` : ''}
                            {g.title}
                          </option>
                        ))}
                      </optgroup>
                    )}
                    {openTodos.length > 0 && (
                      <optgroup label={isEn ? "Today's To-Do" : 'To-Do ที่ยังไม่เสร็จ'}>
                        {openTodos.map((t) => (
                          <option key={t.id} value={`todo:${t.id}`}>
                            ✓ {t.title}
                          </option>
                        ))}
                      </optgroup>
                    )}
                  </select>
                </label>
              </div>
            )}
          </div>

          {/* 3. Middle Section: Native-Feel Vertical Scroll Wheel Picker */}
          <div className="flex-1 min-h-0 flex flex-col justify-center">
            {mode === 'countdown' && (
              <section className="rounded-3xl bg-white dark:bg-[#181E1B] border border-black/8 dark:border-white/10 px-4 py-4 shadow-2xs space-y-2">
                <div className="flex items-center justify-between px-1">
                  <span className="text-[13px] font-bold text-[#1A2620] dark:text-[#EDF2EE]">
                    {isEn ? 'Set Countdown Time' : 'หมุนตั้งเวลานับถอยหลัง'}
                  </span>
                  <span className="text-[12px] font-bold tabular-nums text-[#2F6B4F] dark:text-emerald-200">
                    {formatClock(Math.max(0, countdownTotalSeconds))}
                  </span>
                </div>

                <div className="flex items-center justify-center gap-1.5 sm:gap-3">
                  <FocusWheelColumn
                    values={HOUR_VALUES}
                    value={countdownHours}
                    onChange={setCountdownHours}
                    label={isEn ? 'Hours' : 'ชั่วโมง'}
                    ariaLabel={isEn ? 'Hours' : 'ชั่วโมง'}
                  />
                  <span
                    aria-hidden="true"
                    className="pt-5 text-[22px] font-bold text-[#5E6B63]/65 dark:text-[#8E9F95] select-none"
                  >
                    :
                  </span>
                  <FocusWheelColumn
                    values={MINUTE_SECOND_VALUES}
                    value={countdownMins}
                    onChange={setCountdownMins}
                    label={isEn ? 'Minutes' : 'นาที'}
                    ariaLabel={isEn ? 'Minutes' : 'นาที'}
                  />
                  <span
                    aria-hidden="true"
                    className="pt-5 text-[22px] font-bold text-[#5E6B63]/65 dark:text-[#8E9F95] select-none"
                  >
                    :
                  </span>
                  <FocusWheelColumn
                    values={MINUTE_SECOND_VALUES}
                    value={countdownSecs}
                    onChange={setCountdownSecs}
                    label={isEn ? 'Seconds' : 'วินาที'}
                    ariaLabel={isEn ? 'Seconds' : 'วินาที'}
                  />
                </div>
              </section>
            )}

            {mode === 'pomodoro' && (
              <section className="rounded-3xl bg-white dark:bg-[#181E1B] border border-black/8 dark:border-white/10 px-4 py-4 shadow-2xs space-y-2">
                <div className="flex items-center justify-between px-1">
                  <span className="text-[13px] font-bold text-[#1A2620] dark:text-[#EDF2EE]">
                    {isEn ? 'Pomodoro Rhythm' : 'ตั้งจังหวะโพโมโดร่'}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-[12px] font-bold tabular-nums text-[#2F6B4F] dark:text-emerald-200">
                      {isEn
                        ? `${pomodoroFocusMinutes}m / ${pomodoroBreakMinutes}m`
                        : `${pomodoroFocusMinutes} / ${pomodoroBreakMinutes} นาที`}
                    </span>
                    {pomodoroPhase === 'break' && (
                      <button
                        type="button"
                        onClick={() => setPomodoroPhase('focus')}
                        className="text-[11px] font-semibold text-[#2F6B4F] dark:text-emerald-200 inline-flex items-center gap-0.5 hover:underline"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>{isEn ? 'Focus' : 'โฟกัส'}</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-center gap-4 px-2 sm:px-6">
                  <FocusWheelColumn
                    values={POMO_FOCUS_VALUES}
                    value={pomodoroFocusMinutes}
                    onChange={(val) => {
                      setPomodoroFocusMinutes(val);
                      setPomodoroPhase('focus');
                    }}
                    label={isEn ? 'Focus (min)' : 'โฟกัส (นาที)'}
                    padZero={false}
                    ariaLabel={isEn ? 'Focus minutes' : 'เวลาโฟกัส (นาที)'}
                  />
                  <span
                    aria-hidden="true"
                    className="pt-5 text-[20px] font-bold text-[#5E6B63]/55 dark:text-[#8E9F95] select-none"
                  >
                    /
                  </span>
                  <FocusWheelColumn
                    values={POMO_BREAK_VALUES}
                    value={pomodoroBreakMinutes}
                    onChange={setPomodoroBreakMinutes}
                    label={isEn ? 'Break (min)' : 'พัก (นาที)'}
                    padZero={false}
                    ariaLabel={isEn ? 'Break minutes' : 'เวลาพัก (นาที)'}
                  />
                </div>
              </section>
            )}

            {mode === 'stopwatch' && (
              <section className="rounded-3xl bg-white dark:bg-[#181E1B] border border-black/8 dark:border-white/10 px-6 py-8 shadow-2xs text-center space-y-2.5">
                <div className="w-12 h-12 rounded-2xl bg-[#2F6B4F]/10 dark:bg-emerald-400/14 text-[#2F6B4F] dark:text-emerald-200 mx-auto flex items-center justify-center">
                  <Clock className="w-6 h-6" />
                </div>
                <h2 className="text-[17px] font-bold text-[#1A2620] dark:text-[#F0F4F1]">
                  {isEn ? 'Free Stopwatch Focus' : 'จับเวลาเดินหน้าแบบอิสระ'}
                </h2>
                <p className="text-[13px] leading-relaxed text-[#5E6B63] dark:text-[#A4B3AA] max-w-xs mx-auto">
                  {isEn
                    ? 'Count up at your own calm pace. Focus for 5+ minutes to earn fish treats for your cat.'
                    : 'เริ่มจับเวลาได้ตามจังหวะที่สบายใจ โฟกัสครบ 5 นาทีขึ้นไปรับปลาน้องแมวได้เลย'}
                </p>
              </section>
            )}
          </div>

          {/* 4. Bottom Primary CTA: Next -> */}
          <div className="shrink-0 pt-1">
            <button
              type="button"
              onClick={handleGoToStep2}
              className="w-full min-h-[52px] px-6 rounded-2xl bg-[#2F6B4F] hover:bg-[#25573F] active:scale-[0.98] text-white text-[16px] font-bold inline-flex items-center justify-center gap-2 shadow-sm transition-all whitespace-nowrap"
            >
              <span>{isEn ? 'Next' : 'ถัดไป'}</span>
              <ArrowRight className="w-5 h-5 shrink-0" />
            </button>
          </div>
        </div>
      ) : (
        /* ===================================================================
           STEP 2/2: AMBIENT SOUND + PHONE-DOWN SWITCH + CAT SLOT MACHINE + START
           Fits 100% in 1 screen with zero vertical page scroll.
           =================================================================== */
        <div className="flex-1 min-h-0 w-full max-w-xl mx-auto px-4 py-2.5 pb-4 pb-safe flex flex-col justify-between gap-2">
          {/* Top Controls: Ambient Sound + Phone-Down Mode */}
          <div className="space-y-2 shrink-0">
            {/* 1. Ambient Sound Selector (All 4 buttons visible on 1 row, zero truncation) */}
            <section className="rounded-3xl bg-white dark:bg-[#181E1B] border border-black/8 dark:border-white/10 p-2.5 shadow-2xs space-y-2">
              <div className="grid grid-cols-4 gap-1.5">
                {soundOptions.map((opt) => {
                  const Icon = opt.icon;
                  const active = ambientSound === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleSelectAmbientSound(opt.id)}
                      className={`min-h-[48px] px-1 py-1.5 rounded-xl border flex flex-col items-center justify-center gap-1 text-[12px] font-semibold transition-all whitespace-nowrap ${
                        active
                          ? 'bg-[#2F6B4F] dark:bg-[#1E3B2E] text-white dark:text-emerald-200 border-[#2F6B4F] dark:border-emerald-400/55 shadow-2xs'
                          : 'bg-[#FAF8F4] dark:bg-[#131916] text-[#4B5A52] dark:text-[#B8C6BE] border-black/8 dark:border-white/12 hover:border-[#2F6B4F]/45 dark:hover:border-emerald-400/40'
                      }`}
                    >
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          active ? 'text-white dark:text-emerald-200' : ''
                        }`}
                      />
                      <span className="whitespace-nowrap leading-none">
                        {isEn ? opt.labelEn : opt.labelTh}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Volume Slider + Preview (always accessible cleanly when sound selected) */}
              <div className="flex items-center gap-2.5 px-1">
                <Volume2
                  className={`w-4 h-4 shrink-0 ${
                    ambientSound === 'off'
                      ? 'text-[#5E6B63]/45 dark:text-[#98A69D]/45'
                      : 'text-[#2F6B4F] dark:text-emerald-200'
                  }`}
                />
                <input
                  type="range"
                  min={0}
                  max={100}
                  disabled={ambientSound === 'off'}
                  value={ambientVolume}
                  aria-label={isEn ? 'Ambient sound volume' : 'ระดับความดังเสียงบรรยากาศ'}
                  onChange={(e) => handleVolumeChange(Number(e.target.value))}
                  className="flex-1 accent-[#2F6B4F] dark:accent-emerald-400 cursor-pointer disabled:opacity-40"
                />
                <span className="w-8 text-right text-[11px] font-semibold tabular-nums text-[#5E6B63] dark:text-[#C5D3CB]">
                  {ambientVolume}%
                </span>
                {ambientSound !== 'off' && (
                  <button
                    type="button"
                    onClick={handleTogglePreviewSound}
                    className="min-h-[30px] px-2.5 rounded-lg bg-[#FAF8F4] dark:bg-[#1E3B2E] border border-black/10 dark:border-emerald-400/45 text-[11px] font-semibold text-[#2F6B4F] dark:text-emerald-200 whitespace-nowrap shrink-0"
                  >
                    {isPreviewingSound
                      ? isEn
                        ? 'Stop'
                        : 'หยุด'
                      : isEn
                      ? 'Test'
                      : 'ลองฟัง'}
                  </button>
                )}
              </div>
            </section>

            {/* 2. Phone-Down Mode Switch (Pro) */}
            <section className="rounded-3xl bg-white dark:bg-[#181E1B] border border-black/8 dark:border-white/10 px-3.5 py-2 shadow-2xs">
              <div className="flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-8 h-8 rounded-xl bg-[#FAF8F4] dark:bg-[#121614] border border-black/8 dark:border-white/10 text-[#2F6B4F] dark:text-emerald-200 flex items-center justify-center shrink-0">
                    {isPro ? <Smartphone className="w-4 h-4" /> : <Lock className="w-4 h-4 text-amber-600 dark:text-amber-300" />}
                  </span>
                  <div className="min-w-0">
                    <div className="text-[13px] font-bold text-[#1A2620] dark:text-[#EDF2EE] leading-snug flex items-center gap-1.5 flex-wrap">
                      <span>
                        {isEn
                          ? 'Phone-Down (Move wakes cat)'
                          : 'โหมดวางมือถือ (ขยับแมวตื่น)'}
                      </span>
                      {!isPro && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-amber-500 text-white">
                          PRO
                        </span>
                      )}
                    </div>
                    {motionPermissionHint && isPro && (
                      <p className="text-[11px] text-amber-700 dark:text-amber-200 leading-tight mt-0.5">
                        {motionPermissionHint}
                      </p>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={isPro && phoneDownMode}
                  aria-label={isEn ? 'Toggle Phone-Down Mode' : 'เปิดหรือปิดโหมดวางมือถือ'}
                  onClick={() => void handleTogglePhoneDownMode()}
                  className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border transition-colors ${
                    isPro && phoneDownMode
                      ? 'bg-[#2F6B4F] dark:bg-emerald-500 border-[#2F6B4F] dark:border-emerald-400'
                      : 'bg-black/12 dark:bg-white/14 border-transparent'
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition-transform ${
                      isPro && phoneDownMode ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            </section>
          </div>

          {/* 3. Center Mini-Game: Companion Cat Slot Machine / Shake to Shuffle (Pro) */}
          {isPro ? (
            <section className="flex-1 min-h-0 rounded-3xl bg-white dark:bg-[#181E1B] border border-black/8 dark:border-white/10 px-4 py-2.5 shadow-2xs flex flex-col items-center justify-center text-center overflow-hidden">
              {/* Slot Window Frame (compact ~116px mobile so caption below never clips) */}
              <div className="relative flex items-center justify-center shrink-0">
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute -inset-5 rounded-full focus-warm-cat-glow transition-opacity duration-300 ${
                    isSpinningCat ? 'opacity-100' : 'opacity-75'
                  }`}
                />

                <div
                  className={`relative z-10 rounded-3xl border px-3 pt-1.5 pb-1 flex items-end justify-center overflow-hidden transition-colors ${
                    isSpinningCat
                      ? 'bg-[#F3FAF6] dark:bg-[#1A2922] border-[#2F6B4F]/45 dark:border-emerald-400/55'
                      : 'bg-[#FAF8F4]/70 dark:bg-[#131916] border-black/8 dark:border-white/10'
                  } ${
                    minimalMode
                      ? 'w-24 h-24'
                      : 'w-[116px] h-[116px] sm:w-36 sm:h-36'
                  }`}
                >
                  <div
                    key={isSpinningCat ? `tick-${slotTickKey}` : `land-${slotLandKey}`}
                    className={`w-full h-full flex items-end justify-center ${
                      isSpinningCat
                        ? 'focus-slot-tick'
                        : slotLandKey > 0
                        ? 'focus-slot-land'
                        : ''
                    }`}
                  >
                    {displayedSlotCat ? (
                      <UnifiedCatAvatar
                        cat={displayedSlotCat}
                        goals={goals}
                        allCats={cats}
                        animState={slotLandKey > 0 && !isSpinningCat ? 'happy' : 'idle'}
                        fillHeight
                        language={language}
                        reserveCrownSpace={false}
                      />
                    ) : (
                      renderFallbackCat()
                    )}
                  </div>

                  {/* Subtle Landing Sparkles */}
                  {slotLandKey > 0 && !isSpinningCat && !minimalMode && (
                    <div
                      key={`spark-${slotLandKey}`}
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1 inset-x-0 flex items-center justify-center gap-3"
                    >
                      <span className="focus-float-sparkle text-[14px]">✨</span>
                      <span
                        className="focus-float-sparkle text-[14px]"
                        style={{ animationDelay: '0.14s' }}
                      >
                        ✨
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Companion Name + Stand-In Note */}
              <div className="mt-1.5 space-y-0.5 max-w-xs shrink-0">
                <div className="text-[14px] sm:text-[15px] font-bold text-[#1A2620] dark:text-[#F0F4F1] leading-snug truncate">
                  {isSpinningCat ? (isEn ? 'Shuffling...' : 'กำลังสุ่มน้องแมว...') : slotCatName}
                </div>

                {!isSpinningCat && lockedGoalCatForStandIn && (
                  <p className="text-[11px] font-medium text-[#7B5D2A] dark:text-amber-200/85 leading-tight">
                    {isEn
                      ? `${lockedGoalCatForStandIn.name} locked · ${companionName} is keeping you company`
                      : `ยังไม่ได้ปลดล็อก ${lockedGoalCatForStandIn.name} · ${companionName} มานอนเป็นเพื่อนก่อนนะ`}
                  </p>
                )}
              </div>

              {/* Slot Shuffle Trigger Button */}
              {unlockedCats.length > 1 && (
                <div className="mt-1.5 flex flex-col items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={isSpinningCat}
                    onClick={triggerSlotShuffle}
                    className="min-h-[38px] px-4 rounded-xl bg-[#FAF8F4] dark:bg-[#1E3B2E] border border-[#2F6B4F]/30 dark:border-emerald-400/45 hover:bg-[#EAF4EE] dark:hover:bg-[#244939] active:scale-[0.97] text-[#2F6B4F] dark:text-emerald-200 text-[13px] font-bold inline-flex items-center justify-center gap-1.5 transition-all disabled:opacity-65 whitespace-nowrap"
                  >
                    <Dices className={`w-4 h-4 shrink-0 ${isSpinningCat ? 'animate-spin' : ''}`} />
                    <span>{isEn ? 'Shuffle Cat' : 'สุ่มน้องแมว'}</span>
                  </button>
                  <span className="text-[11px] leading-snug text-[#5E6B63] dark:text-[#98A69D]">
                    {isEn ? 'Tap or shake phone to shuffle' : 'กดปุ่มหรือเขย่ามือถือเพื่อสุ่ม'}
                  </span>
                </div>
              )}
            </section>
          ) : (
            <section className="flex-1 min-h-0 rounded-3xl bg-gradient-to-br from-[#FFFDF7] to-[#FEF7E6] dark:from-[#1D1B14] dark:to-[#171B18] border border-amber-400/40 px-4 py-4 shadow-2xs flex flex-col items-center justify-center text-center gap-2.5 overflow-hidden">
              <div className="w-12 h-12 rounded-2xl bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                <Lock className="w-6 h-6" />
              </div>
              <div className="space-y-1 max-w-xs">
                <div className="inline-flex items-center gap-1.5 text-[14px] font-bold text-[#1A2620] dark:text-[#F0F4F1]">
                  <span>{isEn ? 'Sleeping Companion Cat' : 'น้องแมวมานอนเป็นเพื่อน'}</span>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-amber-500 text-white">
                    PRO
                  </span>
                </div>
                <p className="text-[12px] text-[#5E6B63] dark:text-[#98A69D] leading-relaxed">
                  {isEn
                    ? 'Upgrade to Cattery Pro to have a breathing sleeping cat, warm bedside glow, cat shuffle mini-game, and Phone-Down mode.'
                    : 'อัปเกรดเป็น Cattery Pro เพื่อพาน้องแมวมานอนหลับข้างๆ พร้อมแสงเรืองหายใจ มินิเกมสุ่มแมว และโหมดวางมือถือ'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onRequestPro?.('focus')}
                className="min-h-[40px] px-4 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-[13px] font-bold inline-flex items-center justify-center gap-1.5 shadow-xs transition-colors cursor-pointer"
              >
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>{isEn ? 'Unlock Cattery Pro' : 'ปลดล็อก Cattery Pro'}</span>
              </button>
            </section>
          )}

          {/* 4. Bottom Action Row: <- Back | Start Focus */}
          <div className="shrink-0 flex items-center gap-2.5 pt-0.5">
            <button
              type="button"
              onClick={() => {
                setIsPreviewingSound(false);
                focusAmbientAudio.stop();
                setSetupStep(1);
              }}
              className="min-h-[52px] px-4 rounded-2xl bg-white dark:bg-[#1C2520] border border-black/10 dark:border-white/14 hover:border-black/20 text-[#4B5A52] dark:text-[#D1DDD6] text-[15px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" />
              <span>{isEn ? 'Back' : 'ย้อนกลับ'}</span>
            </button>

            <button
              type="button"
              onClick={handleStartOrResume}
              className="flex-1 min-h-[52px] px-6 rounded-2xl bg-[#2F6B4F] hover:bg-[#25573F] active:scale-[0.98] text-white text-[16px] font-bold inline-flex items-center justify-center gap-2 shadow-sm transition-all whitespace-nowrap"
            >
              <Play className="w-5 h-5 fill-current shrink-0" />
              <span>
                {mode === 'pomodoro' && pomodoroPhase === 'break'
                  ? isEn
                    ? 'Start Break'
                    : 'เริ่มพักเบรก'
                  : isEn
                  ? 'Start Focus'
                  : 'เริ่มโฟกัส'}
              </span>
            </button>
          </div>
        </div>
      )}

      {renderModals()}
    </div>
  );
};
