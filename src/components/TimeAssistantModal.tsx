import React, { useEffect, useRef, useState } from 'react';
import { DismissibleHint } from './DismissibleHint';
import {
  X,
  Sun,
  CloudSun,
  Moon,
  Sunset,
  CalendarCheck2,
  Clock,
  RefreshCw,
  CheckCircle2,
  ArrowRightCircle,
  Wallet,
  Utensils,
  Lightbulb,
  CalendarDays,
  Bell,
  BellOff,
  Droplets,
  Flower2,
  Plus,
  HeartPulse,
  Sparkles,
  Target,
  Footprints,
  Activity,
  Upload,
  BookOpen,
  Lock,
  PenLine,
  Pencil,
  Heart,
  ChevronDown,
  ChevronUp,
  ShoppingBag,
} from 'lucide-react';
import {
  AUSPICIOUS_COLORS_BY_DAY,
  DIMENSIONS,
  EXPENSE_CATEGORIES,
  MEAL_PERIOD_OPTIONS,
  MOOD_LEVELS,
  MOOD_META,
  SAMPLE_GOALS_BY_DIMENSION,
  SUB_EMOTION_GROUPS,
  formatGoalActionLabel,
  formatLocalDateKey,
  formatPeriodRangeLabel,
  formatSleepQualityLabel,
  getGentleReminderMessage,
  getThaiFullDate,
  inferAutoTags,
  inferDefaultExpenseCategory,
  normalizeTimePeriodSchedule,
  type MealPeriodId,
  type SampleGoalTemplate,
} from '../data/dimensions';
import { getSisterAvatarUrl } from '../data/githubAssets';
import {
  getDayStartCutoffLabel,
  getLogicalTodayDate,
  getLogicalTodayKey,
  getWeekdayName,
  isInLateNightCarryover,
} from '../utils/logicalDate';
import {
  MINDFUL_CATEGORY_META,
  detectAdaptiveEmotionalTone,
  getDailyAffirmation,
  getDailyGratitudePrompt,
  getDailyInspiration,
  getDailyMindfulNote,
  getNextWeekAffirmation,
  getSisterConversation,
  type SisterMindfulCategory,
} from '../utils/sisterPsychology';
import {
  fetchLiveWeather,
  formatHealthSyncTimestamp,
  formatSleepDuration,
  formatWeatherConditionDisplay,
  formatWeatherLocationDisplay,
  getLatestHealthRecordForDate,
  inferHealthConnectMetricForGoal,
  isHealthConnectMetricCompatibleWithUnit,
  isWeatherSnapshotFresh,
  parseHealthExportFile,
} from '../services/weatherAndHealth';
import { isActivePersonalGoal } from '../utils/goalPeriod';
import {
  formatHealthSourceLabel,
  getEffectiveDailyHealthMetrics,
} from '../utils/journalMetrics';
import { SaturdaySisterTarot } from './SaturdaySisterTarot';
import { UnifiedSwipeCard } from './UnifiedSwipeCard';
import {
  PERIOD_SYMPTOM_OPTIONS,
  computePeriodPredictions,
  getPeriodAssistantAlert,
  isPrePeriodPmsWindow,
} from '../utils/periodTracker';
import {
  FREE_MAX_GOALS,
  countPersonalGoalsForQuota,
  type ProPaywallReason,
} from '../services/proEntitlement';
import { computeWeekendWeeklySummary } from '../utils/weekendWeeklySummary';
import { WeekendWeeklySummaryCard } from './WeekendWeeklySummaryCard';
import {
  getEveningCatReply,
  getEveningUnplugReply,
  getLunchPromptReply,
  getMiddayBreatheReply,
  getMorningBoostReply,
  getMorningEnergyReply,
  getNightGoodThingsReply,
  getNightHealingReply,
  getNightWinddownReply,
  getWeekendRestIdeaReply,
  selectDailyQuickChips,
} from '../utils/quickPromptEngine';
import {
  extractFocusMinutesFromGoal,
  isFocusRelevantGoal,
  type FocusTimerLaunchPreset,
} from './FocusTimerView';
import {
  FamilyCareCompactCard,
  type FamilyCheerSenderInput,
} from './FamilyMemberStatusWidgets';
import type {
  AppLanguage,
  BudgetSettings,
  BuJoEntry,
  CalendarEventItem,
  CompanionCat,
  CustomActivityItem,
  CustomDayStartSettings,
  DailyTrackerLog,
  FamilyRoom,
  FinanceTransaction,
  Goal,
  HealthConnectData,
  HealthDailyRecord,
  LifeDimension,
  MoodPeriodSlot,
  PeriodCycleEntry,
  PeriodTrackerSettings,
  ShoppingCategory,
  TarotDraw,
  TimePeriodSchedule,
  WeatherSnapshot,
} from '../types/journal';
import {
  getGoalPeriodStatus,
  getSmartGoalStep,
  isDailySingleCheckDoneToday,
  shouldRemindGoal,
} from '../utils/goalPeriod';

export type TimePeriod = 'morning' | 'midday' | 'evening' | 'night' | 'weekend';
export type AssistantSaveDest = 'dashboard-mood' | 'dashboard-finance' | 'planner-day';

export function detectCurrentTimePeriod(
  date: Date = new Date(),
  schedule?: Partial<TimePeriodSchedule>,
  customDayStart?: Partial<CustomDayStartSettings> | null
): TimePeriod {
  if (isInLateNightCarryover(customDayStart, date)) {
    return 'night';
  }
  const { morningStart, middayStart, eveningStart, nightStart } =
    normalizeTimePeriodSchedule(schedule);
  const hour = date.getHours();
  // Default schedule: Morning 04:00-09:59, Midday 10:00-15:59, Evening 16:00-20:59, Bedtime 21:00-03:59 (next day)
  if (hour >= morningStart && hour < middayStart) return 'morning';
  if (hour >= middayStart && hour < eveningStart) return 'midday';
  if (hour >= eveningStart && hour < nightStart) return 'evening';
  return 'night';
}


function getNextMondayDateKey(base: Date): string {
  const d = new Date(base);
  const day = d.getDay(); // 0=Sun, 1=Mon, ..., 5=Fri, 6=Sat
  const daysUntilMonday = day === 0 ? 1 : 8 - day;
  d.setDate(d.getDate() + daysUntilMonday);
  return formatLocalDateKey(d);
}

function isWorkRelatedEntry(entry: BuJoEntry): boolean {
  if (entry.dimension === 'work') return true;
  const hay = `${entry.folder || ''} ${entry.topic || ''} ${entry.content || ''}`;
  return /งาน|โปรเจกต์|ลูกค้า|ประชุม|ส่งงาน|อีเมล|ออฟฟิศ|work|project|client|meeting|email|office/i.test(
    hay
  );
}

const PERIOD_GOAL_AFFINITY_PATTERNS: Record<TimePeriod, RegExp> = {
  morning:
    /ดื่มน้ำ|กินน้ำ|น้ำเปล่า|น้ำสะอาด|ตอนเช้า|ตื่น|ยืด|วิตามิน|สมาธิ|อาหารเช้า|เดินเช้า|water|hydrat|morning|stretch|vitamin|meditat|breakfast/i,
  midday:
    /ดื่มน้ำ|กินน้ำ|น้ำเปล่า|ก้าว|เดิน|กลางวัน|มื้อ|งาน|โฟกัส|รายจ่าย|ออม|พักสายตา|water|step|walk|midday|lunch|work|focus|budget|expense/i,
  evening:
    /ออกกำลัง|วิ่ง|โยคะ|ฟิตเนส|เดิน|ทำอาหาร|ออม|เงิน|รายจ่าย|บัญชี|เก็บของ|เคลียร์|workout|exercise|run|yoga|cook|save|saving|finance|tidy/i,
  night:
    /อ่าน|หนังสือ|นอน|เข้านอน|ไดอารี่|บันทึก|สกินแคร์|ทาครีม|บำรุง|หน้า|ก่อนนอน|สมาธิ|ยืด|งดจอ|read|book|sleep|bedtime|diary|journal|skincare|skin|screen/i,
  weekend:
    /ครอบครัว|บ้าน|ซัก|จัด|ทำความสะอาด|วางแผน|งานอดิเรก|แมว|พัก|ต้นไม้|ทำอาหาร|family|home|clean|laundry|plan|hobby|cat|rest|garden/i,
};

function matchesGoalTimePeriodRelevance(
  goal: Goal,
  activePeriod: TimePeriod,
  hasExplicitFocus: boolean
): boolean {
  const hasExplicitPeriods = Array.isArray(goal.reminderPeriods) && goal.reminderPeriods.length > 0;
  if (hasExplicitPeriods || Boolean(goal.reminderTime)) {
    // Explicit schedule already validated strictly by shouldRemindGoal
    return true;
  }
  const haystack = `${goal.title} ${goal.actionPlanTitle || ''} ${goal.miniHabitLabel || ''} ${goal.unit || ''}`;
  if (PERIOD_GOAL_AFFINITY_PATTERNS[activePeriod].test(haystack)) {
    return true;
  }
  // If user selected today's focus and the goal has no period-specific keywords, only surface gently in morning or evening
  if (hasExplicitFocus) {
    return activePeriod === 'morning' || activePeriod === 'evening';
  }
  return false;
}

interface SwipeablePendingTaskCardProps {
  task: BuJoEntry;
  isEn: boolean;
  compact?: boolean;
  tomorrowKey: string;
  nextMondayKey: string;
  isPickingCustom: boolean;
  rescheduleDate: string;
  rescheduleTime: string;
  onChangeRescheduleDate: (val: string) => void;
  onChangeRescheduleTime: (val: string) => void;
  onTogglePickCustom: () => void;
  onComplete: () => void;
  onSnoozeTomorrow: () => void;
  onSnoozeMonday: () => void;
  onConfirmCustom: () => void;
}

const SwipeablePendingTaskCard: React.FC<SwipeablePendingTaskCardProps> = ({
  task,
  isEn,
  compact = false,
  tomorrowKey,
  isPickingCustom,
  rescheduleDate,
  rescheduleTime,
  onChangeRescheduleDate,
  onChangeRescheduleTime,
  onTogglePickCustom,
  onComplete,
  onSnoozeTomorrow,
  onSnoozeMonday,
  onConfirmCustom,
}) => {
  return (
    <UnifiedSwipeCard
      language={isEn ? 'en' : 'th'}
      roundedClass="rounded-2xl"
      animateExit
      snoozeLabel={isEn ? 'Tomorrow ➡️' : 'เลื่อนไปพรุ่งนี้ ➡️'}
      completeLabel={isEn ? '⬅️ Done (+10 Bond)' : '⬅️ ทำเสร็จแล้ว (+10 แต้ม)'}
      onSnoozeTomorrow={onSnoozeTomorrow}
      onComplete={onComplete}
    >
      {/* Foreground Draggable Card */}
      <div
        className={`relative z-10 ${
          compact ? 'p-3' : 'p-3.5'
        } rounded-2xl border border-black/8 dark:border-white/10 bg-white dark:bg-[#101714] space-y-2.5 select-none cursor-grab active:cursor-grabbing`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className={`${compact ? 'text-xs sm:text-sm' : 'text-sm'} font-medium leading-snug`}>
              {task.content}
            </div>
            <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] mt-0.5">
              {task.topic} {task.time ? `· ${task.time}` : ''}
              {task.migratedFromDate
                ? ` · ${isEn ? 'Carried from' : 'ยกยอดจาก'} ${task.migratedFromDate}`
                : ''}
            </div>
          </div>
          <span className="text-[10px] text-[#536159] dark:text-[#A6B4AB] whitespace-nowrap shrink-0 pt-0.5">
            {isEn ? '⇄ Swipe' : '⇄ ปัดได้'}
          </span>
        </div>

        {/* Compact Action Buttons Underneath */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onComplete}
            className="min-h-[34px] px-2.5 rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-[11px] font-medium inline-flex items-center gap-1 transition-colors"
          >
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>{isEn ? 'Done (+Bond)' : 'เสร็จแล้ว (+แต้ม)'}</span>
          </button>
          <button
            type="button"
            onClick={onSnoozeTomorrow}
            className="min-h-[34px] px-2.5 rounded-xl border border-[#E58A3C]/45 bg-[#FFF6EC] dark:bg-[#291F14] text-[#B56122] dark:text-[#F0A96E] text-[11px] font-medium inline-flex items-center gap-1 hover:border-[#D97A2B]"
          >
            <ArrowRightCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{isEn ? 'Tomorrow' : 'พรุ่งนี้'}</span>
          </button>
          <button
            type="button"
            onClick={onSnoozeMonday}
            className="min-h-[34px] px-2.5 rounded-xl border border-[#2F6B4F]/30 bg-[#2F6B4F]/8 text-[#2F6B4F] dark:text-[#7AC49D] text-[11px] font-medium"
          >
            {isEn ? 'Next Mon' : 'ข้ามไปวันจันทร์'}
          </button>
          <button
            type="button"
            onClick={onTogglePickCustom}
            className="min-h-[34px] px-2.5 rounded-xl border border-black/12 dark:border-white/15 text-[11px] text-[#5E6B63] dark:text-[#98A69D] hover:border-[#2F6B4F]"
          >
            {isEn ? 'Pick Date' : 'เลือกวันเอง'}
          </button>
        </div>

        {isPickingCustom && (
          <div className="pt-2 border-t border-black/6 dark:border-white/8 flex flex-wrap items-center gap-2">
            <input
              type="date"
              value={rescheduleDate}
              min={tomorrowKey}
              onChange={(e) => onChangeRescheduleDate(e.target.value)}
              className="min-h-[36px] px-2.5 rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#17211C] text-xs font-mono-num"
            />
            <select
              aria-label={isEn ? 'Hour' : 'ชั่วโมง'}
              value={rescheduleTime.split(':')[0] || '09'}
              onChange={(e) =>
                onChangeRescheduleTime(
                  `${e.target.value}:${rescheduleTime.split(':')[1] || '00'}`
                )
              }
              className="min-h-[36px] px-2 rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#17211C] text-xs font-mono-num"
            >
              {Array.from({ length: 24 }, (_, h) => String(h).padStart(2, '0')).map((hh) => (
                <option key={hh} value={hh}>
                  {hh}
                </option>
              ))}
            </select>
            <select
              aria-label={isEn ? 'Minute' : 'นาที'}
              value={rescheduleTime.split(':')[1] || '00'}
              onChange={(e) =>
                onChangeRescheduleTime(
                  `${rescheduleTime.split(':')[0] || '09'}:${e.target.value}`
                )
              }
              className="min-h-[36px] px-2 rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#17211C] text-xs font-mono-num"
            >
              {['00', '15', '30', '45'].map((mm) => (
                <option key={mm} value={mm}>
                  {mm}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={onConfirmCustom}
              className="min-h-[36px] px-3 rounded-xl bg-[#1A2620] text-white dark:bg-[#EDF2EE] dark:text-[#101714] text-xs font-medium"
            >
              {isEn ? 'Confirm' : 'ยืนยันวันเตือน'}
            </button>
          </div>
        )}
      </div>
    </UnifiedSwipeCard>
  );
};

interface TimeAssistantModalProps {
  isOpen: boolean;
  initialPeriod?: TimePeriod;
  initialMorningTab?: 'focus' | 'dream' | 'tarot' | 'colors';
  language?: AppLanguage;
  userName?: string;
  todayLog: DailyTrackerLog;
  dailyLogs?: Record<string, DailyTrackerLog>;
  todayEntries: BuJoEntry[];
  allEntries?: BuJoEntry[];
  calendarEvents?: CalendarEventItem[];
  transactions?: FinanceTransaction[];
  todayTransactionsCount?: number;
  goals: Goal[];
  cats?: CompanionCat[];
  availableCoins?: number;
  ownedCatRoomItemsCount?: number;
  budgetSettings?: BudgetSettings;
  customActivities?: CustomActivityItem[];
  routineReminders?: string[];
  periodSettings?: PeriodTrackerSettings;
  periodLogs?: PeriodCycleEntry[];
  timePeriodSchedule?: TimePeriodSchedule;
  customDayStart?: CustomDayStartSettings;
  onConfirmMorningNewDay?: () => void;
  onToggleRoutineReminder?: (label: string) => void;
  onClose: () => void;
  onToggleFocusDimension: (dim: LifeDimension) => void;
  onAddBuJoEntry: (entry: Omit<BuJoEntry, 'id' | 'createdAt' | 'status'>) => void;
  onUpdateBuJoEntry?: (id: string, patch: Partial<Omit<BuJoEntry, 'id' | 'createdAt'>>) => void;
  onCompleteTask: (id: string) => void;
  onMigrateTask: (id: string, tomorrowDate: string) => void;
  onRescheduleTask?: (id: string, targetDate: string, reminderTime?: string) => void;
  onAddExpense: (amount: number, note: string, category: string) => void;
  onAddTransaction?: (tx: Omit<FinanceTransaction, 'id'>) => void;
  onAddShoppingItem?: (item: {
    name: string;
    quantity?: string;
    estimatedPrice?: number;
    category?: ShoppingCategory;
    logExpenseNow?: boolean;
    expenseCategory?: string;
  }) => unknown;
  onUpdateDailyLog: (patch: Partial<Omit<DailyTrackerLog, 'date' | 'goalProgress'>>) => void;
  onToggleRestDay?: (enabled?: boolean) => void;
  onLogGoalProgress?: (goalId: string, amount: number) => void;
  onDismissGoalToday?: (goalId: string) => void;
  onSelectGoalDetail?: (goalId: string) => void;
  onQuickNoteForGoal?: (goal: Goal) => void;
  onOpenMoodCheckin?: () => void;
  onOpenPeriodTracker?: () => void;
  onQuickLogPeriodToday?: () => void;
  onDismissPeriodAlert?: () => void;
  googleFitEnabled?: boolean;
  googleFitSyncBusy?: boolean;
  onSyncGoogleFitNow?: (force?: boolean) => Promise<void> | void;
  healthData?: HealthConnectData;
  onImportHealthConnect?: (
    records: HealthDailyRecord[],
    meta: { source: string; fileName?: string; targetDateKey?: string }
  ) => {
    daysImported: number;
    updatedGoalTitles: string[];
    completedGoalTitles: string[];
    coinsEarned: number;
    latestRecord: HealthDailyRecord | null;
  } | void;
  onSyncHealthConnectGoalsNow?: (
    dateKey?: string,
    forceGoalId?: string
  ) => {
    hasData: boolean;
    updatedGoalTitles: string[];
    completedGoalTitles: string[];
    coinsEarned: number;
    recordDate?: string;
  } | void;
  nativeHealthSyncBusy?: boolean;
  onSyncNativeHealthConnect?: (requestPermissions?: boolean) => Promise<unknown> | void;
  onSaveHealthToDiary?: (dateKey: string) => {
    saved: boolean;
    updated: boolean;
    summaryText?: string;
  };
  trackSleepEnabled?: boolean;
  trackStepsEnabled?: boolean;
  onCreateSuggestedGoal?: (dimension: LifeDimension, template?: SampleGoalTemplate) => void;
  onSaveTarotDraw: (draw: TarotDraw) => void;
  onJumpToPlanner: () => void;
  onVisitCatHouse?: () => void;
  onOpenInsights?: () => void;
  onPlanNextWeek?: () => void;
  onOpenFocusTimer?: (preset?: Omit<FocusTimerLaunchPreset, 'nonce'>) => void;
  onNavigateAfterSave?: (dest: AssistantSaveDest) => void;
  onActionToast?: (title: string, detail?: string) => void;
  isPro?: boolean;
  onRequestPro?: (reason: ProPaywallReason) => void;
  firstActiveDate?: string;
  isDemoMode?: boolean;
  familyRoom?: FamilyRoom | null;
  currentFamilyUid?: string;
  onSendFamilyCheer?: (input: FamilyCheerSenderInput) => Promise<void> | void;
}

const PERIOD_MOOD_ORDER: MoodPeriodSlot[] = ['morning', 'midday', 'evening', 'night', 'weekend'];

const PERIOD_SHORT_LABELS: Record<MoodPeriodSlot, { th: string; en: string }> = {
  morning: { th: 'เช้า', en: 'Morning' },
  midday: { th: 'บ่าย', en: 'Midday' },
  evening: { th: 'เย็น', en: 'Evening' },
  night: { th: 'ก่อนนอน', en: 'Bedtime' },
  weekend: { th: 'วันหยุด', en: 'Weekend' },
};

const BASE_WEEKEND_GUIDES = [
  { labelTh: 'ซักผ้า / พับผ้า', labelEn: 'Do laundry & fold clothes', folder: 'บ้านและกิจวัตร', topic: 'บ้าน' },
  { labelTh: 'ทำความสะอาดและจัดโต๊ะทำงาน', labelEn: 'Clean up & organize workspace', folder: 'บ้านและกิจวัตร', topic: 'บ้าน' },
  { labelTh: 'จ่ายตลาด / เตรียมอาหารสัปดาห์หน้า', labelEn: 'Grocery run / meal prep for next week', folder: 'บ้านและกิจวัตร', topic: 'มื้ออาหาร' },
  { labelTh: 'ทบทวนเป้าหมายและแผนสัปดาห์หน้า', labelEn: 'Review goals & plan next week', folder: 'หน้าหลัก', topic: 'แผนสัปดาห์' },
  { labelTh: 'พักผ่อนเติมพลังและดูแลตัวเอง', labelEn: 'Rest, recharge & self-care', folder: 'สุขภาพ', topic: 'สุขภาพ' },
];

const BASE_ROUTINE_PRESETS_TH = [
  'ดื่มน้ำ 1 แก้วใหญ่หลังตื่นนอน',
  'ยืดเหยียดร่างกาย 10 นาทีตอนเช้า',
  'ทบทวน 3 สิ่งสำคัญที่อยากทำวันนี้',
  'เช็กยอดออมเงินและงบประมาณประจำวัน',
];

const BASE_ROUTINE_PRESETS_EN = [
  'Drink 1 full glass of water right after waking up',
  'Do a gentle 10-minute morning stretch',
  "Review today's top 3 priorities",
  "Check today's savings and daily budget",
];

const WAKE_FEELING_OPTIONS: {
  id: 'refreshed' | 'neutral' | 'groggy';
  emoji: string;
  labelTh: string;
  labelEn: string;
}[] = [
  { id: 'refreshed', emoji: '😊', labelTh: 'สดชื่น', labelEn: 'Refreshed' },
  { id: 'neutral', emoji: '😌', labelTh: 'เฉยๆ', labelEn: 'Neutral' },
  { id: 'groggy', emoji: '🥱', labelTh: 'งัวเงีย', labelEn: 'Groggy' },
];

const DREAM_TYPE_TAGS: { id: string; labelTh: string; labelEn: string }[] = [
  { id: 'ฝันดี', labelTh: 'ฝันดี', labelEn: 'Good dream' },
  { id: 'ฝันแปลก', labelTh: 'ฝันแปลก', labelEn: 'Weird dream' },
  { id: 'ฝันถึงคนคุ้นเคย', labelTh: 'ฝันถึงคนคุ้นเคย', labelEn: 'Familiar faces' },
  { id: 'ฝันร้าย', labelTh: 'ฝันร้าย', labelEn: 'Nightmare' },
  { id: 'จำไม่ได้', labelTh: 'จำไม่ได้', labelEn: "Can't remember" },
];

export const TimeAssistantModal: React.FC<TimeAssistantModalProps> = ({
  isOpen,
  initialPeriod,
  initialMorningTab,
  language = 'th',
  userName,
  todayLog,
  dailyLogs,
  todayEntries,
  allEntries,
  calendarEvents = [],
  transactions,
  todayTransactionsCount = 0,
  goals,
  cats = [],
  availableCoins = 0,
  ownedCatRoomItemsCount = 0,
  budgetSettings,
  routineReminders = [],
  periodSettings,
  periodLogs = [],
  timePeriodSchedule,
  customDayStart,
  onConfirmMorningNewDay,
  onToggleRoutineReminder,
  onClose,
  onToggleFocusDimension,
  onAddBuJoEntry,
  onUpdateBuJoEntry,
  onCompleteTask,
  onMigrateTask,
  onRescheduleTask,
  onAddExpense,
  onAddTransaction,
  onAddShoppingItem,
  onUpdateDailyLog,
  onToggleRestDay,
  onLogGoalProgress,
  onOpenMoodCheckin,
  onOpenPeriodTracker,
  onQuickLogPeriodToday,
  onDismissPeriodAlert,
  healthData,
  onImportHealthConnect,
  onSyncHealthConnectGoalsNow,
  nativeHealthSyncBusy = false,
  onSyncNativeHealthConnect,
  onSaveHealthToDiary,
  trackSleepEnabled = true,
  trackStepsEnabled = true,
  onCreateSuggestedGoal,
  onSaveTarotDraw,
  firstActiveDate,
  isDemoMode = false,
  onJumpToPlanner,
  onVisitCatHouse,
  onOpenInsights,
  onPlanNextWeek,
  onOpenFocusTimer,
  onNavigateAfterSave,
  onActionToast,
  isPro = false,
  onRequestPro,
  familyRoom = null,
  currentFamilyUid = '',
  onSendFamilyCheer,
}) => {
  const isEn = language === 'en';
  const healthConnectFileRef = useRef<HTMLInputElement | null>(null);
  const [healthConnectBusy, setHealthConnectBusy] = useState(false);
  const normSchedule = normalizeTimePeriodSchedule(timePeriodSchedule);
  const [period, setPeriod] = useState<TimePeriod>(
    initialPeriod || detectCurrentTimePeriod(new Date(), normSchedule, customDayStart)
  );
  const [weather, setWeather] = useState<WeatherSnapshot | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);

  // Persist cleared/dismissed alerts per logical journal date + time-period slot
  const [completedCards, setCompletedCards] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('cattery_sister_cleared_v1');
      if (!raw) return [];
      const map = JSON.parse(raw) as Record<string, string[]>;
      const slotKey = `${getLogicalTodayKey(customDayStart)}::${
        initialPeriod || detectCurrentTimePeriod(new Date(), normSchedule, customDayStart)
      }`;
      return Array.isArray(map?.[slotKey]) ? map[slotKey] : [];
    } catch {
      return [];
    }
  });

  const loadClearedForSlot = (dateKeyStr: string, slot: TimePeriod): string[] => {
    try {
      const raw = localStorage.getItem('cattery_sister_cleared_v1');
      if (!raw) return [];
      const map = JSON.parse(raw) as Record<string, string[]>;
      const slotKey = `${dateKeyStr}::${slot}`;
      return Array.isArray(map?.[slotKey]) ? map[slotKey] : [];
    } catch {
      return [];
    }
  };

  const persistClearedForSlot = (dateKeyStr: string, slot: TimePeriod, nextIds: string[]) => {
    try {
      const raw = localStorage.getItem('cattery_sister_cleared_v1');
      const existing = raw ? (JSON.parse(raw) as Record<string, string[]>) : {};
      const pruned: Record<string, string[]> = {};
      const cutoffDate = getLogicalTodayDate(customDayStart);
      cutoffDate.setDate(cutoffDate.getDate() - 3);
      const cutoffKey = formatLocalDateKey(cutoffDate);
      for (const [k, v] of Object.entries(existing)) {
        const datePart = k.split('::')[0] || '';
        if (datePart >= cutoffKey && Array.isArray(v)) {
          pruned[k] = v;
        }
      }
      pruned[`${dateKeyStr}::${slot}`] = nextIds;
      localStorage.setItem('cattery_sister_cleared_v1', JSON.stringify(pruned));
    } catch {
      // ignore storage quota errors
    }
  };

  const markCardCompleted = (id: string) => {
    setCompletedCards((prev) => {
      if (prev.includes(id)) return prev;
      const next = [...prev, id];
      persistClearedForSlot(getLogicalTodayKey(customDayStart), period, next);
      return next;
    });
  };

  // Collapsible green greeting bubble inside the modal (persisted per date + period; easily re-expandable anytime)
  const [collapsedGreetingSlots, setCollapsedGreetingSlots] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem('cattery_sister_modal_greeting_collapsed_v1');
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  });

  const setGreetingCollapsedForSlot = (slotKey: string, collapsed: boolean) => {
    setCollapsedGreetingSlots((prev) => {
      const next: Record<string, boolean> = {};
      // Keep only today's entries so localStorage stays lean
      const todayPrefix = `${getLogicalTodayKey(customDayStart)}::`;
      for (const [k, v] of Object.entries(prev)) {
        if (k.startsWith(todayPrefix) && v) {
          next[k] = true;
        }
      }
      if (collapsed) {
        next[slotKey] = true;
      } else {
        delete next[slotKey];
      }
      try {
        localStorage.setItem('cattery_sister_modal_greeting_collapsed_v1', JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  // Custom date/time rescheduling picker per unfinished task
  const [rescheduleTaskId, setRescheduleTaskId] = useState<string | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState(() =>
    getLogicalTodayKey(customDayStart)
  );
  const [rescheduleTime, setRescheduleTime] = useState('09:00');

  // Morning sub-panels ('dream' is now unified inside Sleep & Dream Card, so map it to 'focus')
  const [morningTab, setMorningTab] = useState<'focus' | 'tarot' | 'colors'>(
    initialMorningTab && initialMorningTab !== 'dream' ? initialMorningTab : 'focus'
  );
  const [dreamText, setDreamText] = useState('');
  const [selectedDreamTags, setSelectedDreamTags] = useState<string[]>(todayLog.dreamTags || []);
  const [wakeFeeling, setWakeFeeling] = useState<'refreshed' | 'neutral' | 'groggy' | undefined>(
    todayLog.wakeFeeling
  );
  const [healthNoteInput, setHealthNoteInput] = useState('');
  const [sleepEditing, setSleepEditing] = useState(false);
  const initialDayKey = getLogicalTodayKey(customDayStart);
  const initialHealth = getEffectiveDailyHealthMetrics(
    initialDayKey,
    dailyLogs || { [initialDayKey]: todayLog },
    healthData,
    goals
  );
  const initialSleepMins = initialHealth.sleepMinutes;
  const [sleepHoursDraft, setSleepHoursDraft] = useState(
    initialSleepMins !== null ? String(Math.floor(initialSleepMins / 60)) : ''
  );
  const [sleepMinutesDraft, setSleepMinutesDraft] = useState(
    initialSleepMins !== null ? String(initialSleepMins % 60) : ''
  );
  const [customFocusNote, setCustomFocusNote] = useState('');
  const [, setFocusCardReopened] = useState(false);

  // Midday inputs
  const [middayMode, setMiddayMode] = useState<'idea' | 'expense' | 'meal' | 'task'>('idea');
  const [middayText, setMiddayText] = useState('');
  const [middayMealPeriod, setMiddayMealPeriod] = useState<MealPeriodId>('lunch');
  const [expenseAmount, setExpenseAmount] = useState('');
  const [expenseCategory, setExpenseCategory] = useState('อาหารและเครื่องดื่ม');

  // Weekend custom input
  const [weekendCustomText, setWeekendCustomText] = useState('');

  // Shared notification toggle for notes created via assistant (OFF by default)
  const [noteReminderOn, setNoteReminderOn] = useState(false);
  const [noteReminderDate, setNoteReminderDate] = useState(() => getLogicalTodayKey(customDayStart));
  const [noteReminderTime] = useState('09:00');

  // Evening follow-up & shopping quick input
  const [followUpText, setFollowUpText] = useState('');
  const [shoppingItemText, setShoppingItemText] = useState('');

  // Night reflection + Bedtime finance check-in
  const [bedtimeStory, setBedtimeStory] = useState(todayLog.bedtimeStory || '');
  const [savedNotice, setSavedNotice] = useState('');
  const [bedtimeTxType, setBedtimeTxType] = useState<'expense' | 'income' | 'saving'>('expense');
  const [bedtimeTxAmount, setBedtimeTxAmount] = useState('');
  const [bedtimeTxNote, setBedtimeTxNote] = useState('');
  const bedtimeFinanceDismissed = completedCards.includes('bedtime-finance');
  // Collapsible Quick Action Pill panel per period (keeps modal short & scannable)
  const [openQuickPanel, setOpenQuickPanel] = useState<string | null>(null);
  const [showExtraRestTools, setShowExtraRestTools] = useState(false);
  const [confirmExitRestDayOpen, setConfirmExitRestDayOpen] = useState(false);
  const [restEncouragementAccepted, setRestEncouragementAccepted] = useState(false);
  const periodMoodBarRef = useRef<HTMLDivElement | null>(null);

  // Close inner confirmation dialog first on Android back gesture / Escape before closing P'Sao modal
  useEffect(() => {
    if (!isOpen || !confirmExitRestDayOpen) return;
    const handleCloseTopmost = (e: Event) => {
      if (e.defaultPrevented) return;
      setConfirmExitRestDayOpen(false);
      e.preventDefault();
    };
    window.addEventListener('cattery:close-topmost-modal', handleCloseTopmost);
    return () => window.removeEventListener('cattery:close-topmost-modal', handleCloseTopmost);
  }, [isOpen, confirmExitRestDayOpen]);
  const [quickDailyNoteText, setQuickDailyNoteText] = useState('');
  const quickDailyNoteInputRef = useRef<HTMLTextAreaElement | null>(null);
  const toggleQuickPanel = (panelId: string) =>
    setOpenQuickPanel((prev) => (prev === panelId ? null : panelId));
  const openQuickDailyNotePanel = () => {
    setOpenQuickPanel((prev) => (prev === 'quick-daily-note' ? null : 'quick-daily-note'));
    window.setTimeout(() => {
      quickDailyNoteInputRef.current?.focus();
    }, 40);
  };
  const handleSaveQuickDailyNote = () => {
    const content = quickDailyNoteText.trim();
    if (!content) return;
    onAddBuJoEntry({
      date: todayKey,
      type: 'note',
      content,
      topic: 'บันทึกประจำวัน',
      folder: 'หน้าหลัก',
      tags: inferAutoTags({ type: 'note', topic: 'บันทึกประจำวัน', folder: 'หน้าหลัก', content }),
      dimension: 'mental',
      reminderEnabled: noteReminderOn,
      reminderDate: noteReminderOn ? noteReminderDate : undefined,
      reminderTime: noteReminderOn ? noteReminderTime : undefined,
    });
    setQuickDailyNoteText('');
    setOpenQuickPanel(null);
    showSaved(isEn ? 'Note saved to Daily Journal!' : 'บันทึกโน้ตลงสมุดวันนี้แล้ว!');
  };
  const [bedtimeStepsEditing, setBedtimeStepsEditing] = useState(false);
  const [bedtimeStepsDraft, setBedtimeStepsDraft] = useState(
    initialHealth.steps != null && initialHealth.steps > 0 ? String(initialHealth.steps) : ''
  );
  const [bedtimeWorkoutEditing, setBedtimeWorkoutEditing] = useState(false);
  const [bedtimeWorkoutDraft, setBedtimeWorkoutDraft] = useState(
    initialHealth.workoutMinutes != null && initialHealth.workoutMinutes > 0
      ? String(initialHealth.workoutMinutes)
      : ''
  );
  const [addingAnotherDream, setAddingAnotherDream] = useState(false);
  const [mindfulOffset, setMindfulOffset] = useState(0);
  const [activeQuickPromptId, setActiveQuickPromptId] = useState<
    | 'morning_focus'
    | 'morning_boost'
    | 'morning_affirmation'
    | 'morning_energy'
    | 'morning_tarot'
    | 'midday_lunch'
    | 'midday_breathe'
    | 'midday_inspiration'
    | 'midday_focus_10'
    | 'midday_idea'
    | 'spending'
    | 'evening_unplug'
    | 'evening_mindful'
    | 'evening_shopping'
    | 'evening_cat'
    | 'night_good_things'
    | 'night_gratitude'
    | 'night_healing'
    | 'night_winddown'
    | 'weekly'
    | 'weekend_plan'
    | 'weekend_inspiration'
    | 'weekend_gratitude'
    | 'weekend_rest_idea'
    | null
  >(null);
  const [quickPromptTicks, setQuickPromptTicks] = useState<Record<string, number>>({});
  // Collapsible accordions for secondary info cards (default collapsed to keep modal scannable)
  const [sleepCardExpanded, setSleepCardExpanded] = useState(false);
  const [goalNudgeExpanded, setGoalNudgeExpanded] = useState(false);
  const [bedtimeWrapupExpanded, setBedtimeWrapupExpanded] = useState(false);
  const [bedtimeHealthExpanded, setBedtimeHealthExpanded] = useState(false);
  const [weekendSummaryExpanded, setWeekendSummaryExpanded] = useState(false);
  const [periodStoryOpen, setPeriodStoryOpen] = useState(false);
  const [periodStoryDraft, setPeriodStoryDraft] = useState('');
  const [periodStoryGratitudePrompt, setPeriodStoryGratitudePrompt] = useState<string | null>(null);
  const periodStoryInputRef = useRef<HTMLTextAreaElement | null>(null);
  const activePeriodMoodScore = todayLog.moodByPeriod?.[period]?.score;
  const prevMoodScoreRef = useRef<DailyTrackerLog['moodScore']>(
    activePeriodMoodScore ?? todayLog.moodScore
  );

  useEffect(() => {
    const nextEffective = activePeriodMoodScore ?? todayLog.moodScore;
    if (prevMoodScoreRef.current !== nextEffective) {
      prevMoodScoreRef.current = nextEffective;
      setMindfulOffset(0);
    }
  }, [activePeriodMoodScore, todayLog.moodScore]);

  // Swipe-to-dismiss state for Period/Ovulation alert + Pre-period PMS symptom check-in state
  const [periodAlertDragX, setPeriodAlertDragX] = useState(0);
  const [periodAlertDragging, setPeriodAlertDragging] = useState(false);
  const periodAlertPointerRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    locked: 'h' | 'v' | null;
  } | null>(null);
  const [pmsSymptoms, setPmsSymptoms] = useState<string[]>([]);
  const [pmsNote, setPmsNote] = useState('');
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      const now = new Date();
      const targetPeriod =
        initialPeriod ||
        (initialMorningTab === 'tarot' || initialMorningTab === 'colors'
          ? 'morning'
          : detectCurrentTimePeriod(now, normSchedule, customDayStart));
      const dayKey = getLogicalTodayKey(customDayStart, now);
      setPeriod(targetPeriod);
      setCompletedCards(loadClearedForSlot(dayKey, targetPeriod));
      setRescheduleTaskId(null);
      setRescheduleDate(dayKey);
      setNoteReminderDate(dayKey);
      setSavedNotice('');
      setActiveQuickPromptId(null);
      setSleepCardExpanded(false);
      setGoalNudgeExpanded(false);
      setBedtimeWrapupExpanded(false);
      setBedtimeHealthExpanded(false);
      setWeekendSummaryExpanded(false);
      setHealthNoteInput('');
      setDreamText('');
      setSelectedDreamTags(todayLog.dreamTags || []);
      setWakeFeeling(todayLog.wakeFeeling);
      const openingHealth = getEffectiveDailyHealthMetrics(
        dayKey,
        dailyLogs || { [dayKey]: todayLog },
        healthData,
        goals
      );
      const openingSleepMins = openingHealth.sleepMinutes;
      setSleepHoursDraft(
        openingSleepMins !== null ? String(Math.floor(openingSleepMins / 60)) : ''
      );
      setSleepMinutesDraft(
        openingSleepMins !== null ? String(openingSleepMins % 60) : ''
      );
      setBedtimeStory(todayLog.bedtimeStory || '');
      setMiddayText('');
      setFollowUpText('');
      setShoppingItemText('');
      setWeekendCustomText('');
      setAddingAnotherDream(false);
      setBedtimeStepsEditing(false);
      setBedtimeWorkoutEditing(false);
      setPeriodAlertDragX(0);
      setPeriodAlertDragging(false);
      setPmsSymptoms([]);
      setPmsNote('');
      setCustomFocusNote('');
      setFocusCardReopened(false);
      setConfirmExitRestDayOpen(false);
      setRestEncouragementAccepted(false);
      if (initialMorningTab === 'tarot') {
        setMorningTab('tarot');
        setOpenQuickPanel('global-tarot');
        setShowExtraRestTools(true);
      } else if (initialMorningTab === 'colors') {
        setMorningTab('colors');
        setOpenQuickPanel('global-colors');
        setShowExtraRestTools(true);
      } else if (initialMorningTab) {
        setMorningTab(initialMorningTab === 'dream' ? 'focus' : initialMorningTab);
        setOpenQuickPanel(null);
        setShowExtraRestTools(false);
      } else {
        setOpenQuickPanel(null);
        setShowExtraRestTools(false);
      }
    }
    wasOpenRef.current = isOpen;
  }, [
    isOpen,
    initialPeriod,
    initialMorningTab,
    customDayStart,
    normSchedule,
    todayLog.dreamTags,
    todayLog.wakeFeeling,
    todayLog.sleepMinutes,
    todayLog.sleepHours,
    healthData?.recordsByDate,
    todayLog.bedtimeStory,
  ]);

  useEffect(() => {
    if (isOpen) {
      setCompletedCards(loadClearedForSlot(getLogicalTodayKey(customDayStart), period));
      setPeriodStoryOpen(false);
      setPeriodStoryDraft('');
      setActiveQuickPromptId(null);
      setGoalNudgeExpanded(false);
    }
  }, [isOpen, period, customDayStart]);

  useEffect(() => {
    const dayKey = getLogicalTodayKey(customDayStart);
    const effective = getEffectiveDailyHealthMetrics(
      dayKey,
      dailyLogs || { [dayKey]: todayLog },
      healthData,
      goals
    );
    setBedtimeStepsDraft(
      effective.steps != null && effective.steps > 0 ? String(effective.steps) : ''
    );
    setBedtimeWorkoutDraft(
      effective.workoutMinutes != null && effective.workoutMinutes > 0
        ? String(effective.workoutMinutes)
        : ''
    );
  }, [todayLog, dailyLogs, healthData, goals, customDayStart, isOpen]);

  const refreshLiveWeatherNow = async (force = false) => {
    setWeatherLoading(true);
    try {
      const w = await fetchLiveWeather({ force, requestPermission: true, language });
      setWeather(w);
      onUpdateDailyLog({ weatherSnapshot: w });
    } catch {
      if (force) {
        setWeather(null);
      }
    } finally {
      setWeatherLoading(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    const snap = todayLog.weatherSnapshot;
    const snapNeedsLangRefresh =
      isEn && Boolean(snap?.locationLabel && /[\u0E00-\u0E7F]/.test(snap.locationLabel));
    if (isWeatherSnapshotFresh(snap) && !snapNeedsLangRefresh) {
      setWeather(snap || null);
      return;
    }
    if (snap && (!weather || (snap.fetchedAtMs || 0) >= (weather.fetchedAtMs || 0))) {
      setWeather(snap);
    }
    let active = true;
    setWeatherLoading(true);
    fetchLiveWeather({
      force: snapNeedsLangRefresh,
      requestPermission: true,
      language,
    })
      .then((w) => {
        if (!active) return;
        setWeather(w);
        onUpdateDailyLog({ weatherSnapshot: w });
      })
      .catch(() => {
        // Never substitute mock/fallback weather values
      })
      .finally(() => {
        if (active) setWeatherLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isOpen, todayLog.weatherSnapshot, language, isEn]);

  if (!isOpen) return null;

  const nowDate = new Date();
  const lateNightNow = isInLateNightCarryover(customDayStart, nowDate);
  const todayDate = getLogicalTodayDate(customDayStart, nowDate);
  const todayKey = getLogicalTodayKey(customDayStart, nowDate);
  const yesterday = new Date(todayDate);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayKey = formatLocalDateKey(yesterday);
  const tomorrow = new Date(todayDate);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowKey = formatLocalDateKey(tomorrow);
  const nextMondayKey = getNextMondayDateKey(todayDate);
  const auspicious = AUSPICIOUS_COLORS_BY_DAY[todayDate.getDay()];

  const unfinishedTasks = todayEntries.filter(
    (e) =>
      (e.type === 'task' || e.type === 'priority') &&
      e.status === 'open' &&
      !completedCards.includes(`task-${e.id}`)
  );
  const workUnfinishedTasks = unfinishedTasks.filter(isWorkRelatedEntry);
  const otherUnfinishedTasks = unfinishedTasks.filter((e) => !isWorkRelatedEntry(e));

  const showSaved = (msg: string) => {
    setSavedNotice(msg);
    setTimeout(() => setSavedNotice(''), 2500);
  };

  const handleCompletePendingTask = (task: BuJoEntry) => {
    onCompleteTask(task.id);
    markCardCompleted(`task-${task.id}`);
    setRescheduleTaskId(null);
    showSaved(
      isEn
        ? `Done! "${task.content}" · Sent +10 Bond Points to your cat!`
        : `เสร็จแล้ว! "${task.content}" · ส่ง +10 แต้มความผูกพันให้น้องแมวทันที!`
    );
    onActionToast?.(
      isEn ? 'Task completed (+10 Cat Bond)' : 'เคลียร์งานสำเร็จ (+10 แต้มความผูกพันน้องแมว)',
      `"${task.content}"`
    );
  };

  const handleRescheduleAction = (
    task: BuJoEntry,
    targetDate: string,
    label: string,
    reminderTime?: string
  ) => {
    if (onRescheduleTask) {
      onRescheduleTask(task.id, targetDate, reminderTime);
    } else {
      onMigrateTask(task.id, targetDate);
    }
    markCardCompleted(`task-${task.id}`);
    setRescheduleTaskId(null);
    const detail = reminderTime
      ? `"${task.content}" → ${label} (${reminderTime})`
      : `"${task.content}" → ${label}`;
    showSaved(isEn ? `Rescheduled: ${detail}` : `เลื่อนนัดเตือนแล้ว: ${detail}`);
    onActionToast?.(
      isEn ? 'Task rescheduled' : 'ปรับวันแจ้งเตือนงานค้างแล้ว',
      detail
    );
  };

  const finishAndNavigate = (
    title: string,
    detail: string | undefined,
    dest: AssistantSaveDest
  ) => {
    onActionToast?.(title, detail);
    onClose();
    onNavigateAfterSave?.(dest);
  };

  const handleSaveMidday = () => {
    if (!middayText.trim()) return;
    const amt = Number(expenseAmount) || 0;
    if (middayMode === 'expense') {
      if (amt <= 0) return;
      const note = middayText.trim();
      const cat = expenseCategory || 'ค่าใช้จ่ายทั่วไป';
      onAddExpense(amt, note, cat);
      setMiddayText('');
      setExpenseAmount('');
      finishAndNavigate(
        isEn ? 'Expense saved' : 'บันทึกค่าใช้จ่ายแล้ว',
        isEn
          ? `฿${amt.toLocaleString('en-US')} (${cat} · ${note})`
          : `${amt.toLocaleString('th-TH')} บาท (${cat} · ${note})`,
        'dashboard-finance'
      );
      return;
    }

    const rawText = middayText.trim();
    let content = rawText;
    if (middayMode === 'meal') {
      const mealMeta = MEAL_PERIOD_OPTIONS.find((m) => m.id === middayMealPeriod);
      const hasPrefix = /^(มื้อเช้า|มื้อกลางวัน|มื้อเย็น|ของว่าง|Breakfast|Lunch|Dinner|Snack)\s*:/i.test(
        rawText
      );
      if (mealMeta && !hasPrefix) {
        content = `${isEn ? mealMeta.prefixEn : mealMeta.prefixTh}${rawText}`;
      }
    }

    const topicVal =
      middayMode === 'idea' ? 'ไอเดีย' : middayMode === 'meal' ? 'มื้ออาหาร' : 'งาน';
    const folderVal = middayMode === 'idea' ? 'คลังไอเดีย' : 'หน้าหลัก';
    const validExpense = amt > 0 ? amt : undefined;
    const resolvedExpenseCat = validExpense
      ? expenseCategory ||
        inferDefaultExpenseCategory({
          type: middayMode,
          folder: folderVal,
          topic: topicVal,
          content,
        })
      : undefined;

    const autoTags = inferAutoTags({
      type: middayMode === 'idea' ? 'idea' : middayMode === 'meal' ? 'meal' : 'task',
      topic: topicVal,
      folder: folderVal,
      content,
      mealPeriod: middayMode === 'meal' ? middayMealPeriod : undefined,
      expenseAmount: validExpense,
    });

    onAddBuJoEntry({
      date: todayKey,
      type: middayMode === 'idea' ? 'idea' : middayMode === 'meal' ? 'meal' : 'task',
      content,
      topic: topicVal,
      folder: folderVal,
      tags: autoTags,
      mealPeriod: middayMode === 'meal' ? middayMealPeriod : undefined,
      expenseAmount: validExpense,
      expenseCategory: resolvedExpenseCat,
      reminderEnabled: noteReminderOn,
      reminderDate: noteReminderOn ? noteReminderDate : undefined,
      reminderTime: noteReminderOn ? noteReminderTime : undefined,
    });
    setMiddayText('');
    setExpenseAmount('');
    finishAndNavigate(
      isEn ? 'Saved to Daily Journal' : 'บันทึกลงสมุดวันนี้เรียบร้อยแล้ว',
      validExpense
        ? isEn
          ? `"${content}" + ฿${validExpense.toLocaleString('en-US')} (${resolvedExpenseCat})`
          : `"${content}" · บันทึกรายจ่าย ฿${validExpense.toLocaleString('th-TH')} (${resolvedExpenseCat}) ให้อัตโนมัติแล้ว`
        : noteReminderOn
        ? isEn
          ? `Reminder set for ${noteReminderDate} ${noteReminderTime}`
          : `ตั้งแจ้งเตือน ${noteReminderDate} ${noteReminderTime} · ติดแท็ก ${autoTags.map((t) => `#${t}`).join(' ')}`
        : isEn
        ? `"${content}" tagged ${autoTags.map((t) => `#${t}`).join(' ')}`
        : `"${content}" · ติดแท็กอัตโนมัติ ${autoTags.map((t) => `#${t}`).join(' ')}`,
      'planner-day'
    );
  };

  const dayOfWeek = todayDate.getDay();
  const isWeekendToday = dayOfWeek === 0 || dayOfWeek === 6;
  const effectiveDailyLogs: Record<string, DailyTrackerLog> = dailyLogs || {
    [todayKey]: todayLog,
  };
  const activeGoals = goals.filter((g) => !g.trackingEnded);
  // Period-aware incomplete goals (daily/weekly/monthly) — completed goals are cleared until next period
  const unloggedActiveGoals = activeGoals.filter(
    (g) => !getGoalPeriodStatus(g, effectiveDailyLogs, todayKey).isComplete
  );
  const completedGoalsTodayCount = activeGoals.length - unloggedActiveGoals.length;
  const todayEffectiveHealth = getEffectiveDailyHealthMetrics(
    todayKey,
    effectiveDailyLogs,
    healthData,
    goals
  );
  const liveCurrentPeriod = detectCurrentTimePeriod(new Date(), normSchedule, customDayStart);
  const currentPeriodMoodEntry = todayLog.moodByPeriod?.[period];
  const effectivePeriodMoodScore = currentPeriodMoodEntry?.score ?? todayLog.moodScore;

  const scrollToTopPeriodMoodBar = () => {
    setGreetingCollapsedForSlot(`${todayKey}::${period}`, false);
    window.setTimeout(() => {
      periodMoodBarRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
  };

  const handleSelectPeriodMood = (score: 1 | 2 | 3 | 4 | 5) => {
    const meta = MOOD_META[score];
    const validSubIds = new Set(SUB_EMOTION_GROUPS[score].options.map((o) => o.id));
    const preservedSubs = (todayLog.subEmotions || []).filter((id) => validSubIds.has(id));
    setMindfulOffset(0);
    setGreetingCollapsedForSlot(`${todayKey}::${period}`, false);
    onUpdateDailyLog({
      moodScore: score,
      subEmotions: preservedSubs,
      moodByPeriod: {
        [period]: {
          score,
          note: todayLog.moodByPeriod?.[period]?.note,
          updatedAt: new Date().toISOString(),
        },
      },
    });
    const periodLabel = isEn ? PERIOD_SHORT_LABELS[period].en : PERIOD_SHORT_LABELS[period].th;
    showSaved(
      isEn
        ? `Checked in (${periodLabel}): ${meta.emoji} ${meta.shortEn}`
        : `เช็กอินช่วง${periodLabel}แล้ว: ${meta.emoji} ${meta.shortTh}`
    );
  };

  const handleOpenPeriodStoryBox = () => {
    setPeriodStoryGratitudePrompt(null);
    setPeriodStoryOpen((prev) => {
      const next = !prev;
      if (next) {
        window.setTimeout(() => {
          periodStoryInputRef.current?.focus();
        }, 40);
      }
      return next;
    });
  };

  const handleOpenGratitudeComposer = (promptText: string) => {
    setPeriodStoryGratitudePrompt(promptText);
    setPeriodStoryOpen(true);
    window.setTimeout(() => {
      periodStoryInputRef.current?.focus();
    }, 40);
  };

  const handleSavePeriodStoryNote = () => {
    const trimmed = periodStoryDraft.trim();
    if (!trimmed) return;

    if (periodStoryGratitudePrompt) {
      const fullContent = `🙏 ${trimmed}`;
      const autoTags = inferAutoTags({
        type: 'note',
        topic: 'บันทึกประจำวัน',
        folder: 'หน้าหลัก',
        content: fullContent,
      });
      const gratitudeTags = Array.from(
        new Set([
          'ขอบคุณ',
          ...(period === 'night' ? ['บันทึกก่อนนอน'] : []),
          ...autoTags,
        ])
      );

      onAddBuJoEntry({
        date: todayKey,
        type: 'note',
        content: fullContent,
        topic: 'บันทึกประจำวัน',
        folder: 'หน้าหลัก',
        tags: gratitudeTags,
        dimension: 'mental',
        reminderEnabled: false,
      });

      setPeriodStoryDraft('');
      setPeriodStoryGratitudePrompt(null);
      setPeriodStoryOpen(false);
      showSaved(
        isEn
          ? 'Saved your gratitude note with #Gratitude! 🙏'
          : 'บันทึกเรื่องที่ขอบคุณลงสมุดพร้อมแท็ก #ขอบคุณ แล้วค่ะ! 🙏'
      );
      return;
    }

    const periodLabel = isEn ? PERIOD_SHORT_LABELS[period].en : PERIOD_SHORT_LABELS[period].th;
    const moodEmoji = effectivePeriodMoodScore ? ` ${MOOD_META[effectivePeriodMoodScore].emoji}` : '';
    const prefix = isEn ? `[${periodLabel}${moodEmoji}] ` : `[ช่วง${periodLabel}${moodEmoji}] `;
    const fullContent = `${prefix}${trimmed}`;

    if (todayLog.moodByPeriod?.[period]) {
      onUpdateDailyLog({
        moodByPeriod: {
          [period]: {
            ...todayLog.moodByPeriod[period]!,
            note: trimmed,
            updatedAt: new Date().toISOString(),
          },
        },
      });
    }

    onAddBuJoEntry({
      date: todayKey,
      type: 'note',
      content: fullContent,
      topic: 'บันทึกประจำวัน',
      folder: 'หน้าหลัก',
      tags: inferAutoTags({
        type: 'note',
        topic: 'บันทึกประจำวัน',
        folder: 'หน้าหลัก',
        content: fullContent,
      }),
      dimension: 'mental',
      reminderEnabled: false,
    });

    setPeriodStoryDraft('');
    setPeriodStoryOpen(false);
    showSaved(
      isEn
        ? `Saved your ${periodLabel.toLowerCase()} note to Diary!`
        : `บันทึกเรื่องราวช่วง${periodLabel}ลงสมุดบันทึกแล้วค่ะ!`
    );
  };

  const loggedPeriodMoodTrail = PERIOD_MOOD_ORDER.map((slot) => ({
    slot,
    entry: todayLog.moodByPeriod?.[slot],
  })).filter((item): item is { slot: MoodPeriodSlot; entry: NonNullable<typeof item.entry> } =>
    Boolean(item.entry)
  );

  const adaptiveTone = detectAdaptiveEmotionalTone({
    todayLog,
    moodScoreOverride: effectivePeriodMoodScore,
    sleepMinutes: todayEffectiveHealth.sleepMinutes,
    completedGoalsToday: completedGoalsTodayCount,
    totalActiveGoals: activeGoals.length,
  });
  // Use the same shared weatherSnapshot source as Dashboard (falling back to local state only when fresher or store snapshot absent)
  const storeWeatherSnap = todayLog.weatherSnapshot ?? null;
  const localWeatherSnap = weather ?? null;
  const activeWeatherSnapshot =
    storeWeatherSnap && localWeatherSnap
      ? (storeWeatherSnap.fetchedAtMs ?? 0) >= (localWeatherSnap.fetchedAtMs ?? 0)
        ? storeWeatherSnap
        : localWeatherSnap
      : storeWeatherSnap || localWeatherSnap;

  const sisterChat = getSisterConversation({
    period,
    tone: adaptiveTone.tone,
    subEmotions: todayLog.subEmotions,
    isLateNight: lateNightNow,
    sleepMinutes: todayEffectiveHealth.sleepMinutes ?? undefined,
    sleepHours: todayEffectiveHealth.sleepHours ?? todayLog.sleepHours,
    isRestDay: Boolean(todayLog.restDay),
    dateKey: todayKey,
    language,
    chatOffset: mindfulOffset,
    userContext: {
      userName,
      cats,
      dailyLogs: effectiveDailyLogs,
      bujoEntries: allEntries || todayEntries,
      transactions,
      todayLog,
      healthData,
      weather: activeWeatherSnapshot,
      completedGoalsToday: completedGoalsTodayCount,
      totalActiveGoals: activeGoals.length,
      moodScore: effectivePeriodMoodScore,
      firstActiveDate,
      isDemoMode,
      isPro,
      availableCoins,
      ownedCatRoomItemsCount,
    },
  });
  const hasFinanceGoal = unloggedActiveGoals.some((g) => g.dimension === 'finance');
  const hasWorkGoal = activeGoals.some((g) => g.dimension === 'work');
  const hasBudgetActive = Boolean(budgetSettings?.enabled);

  // Today's compact agenda items (Calendar events + timed BuJo events for today)
  const todayAgendaItems = (() => {
    const calItems = calendarEvents
      .filter((ev) => ev.date === todayKey)
      .map((ev) => ({
        id: `cal-${ev.id}`,
        time: ev.startTime || (isEn ? 'All day' : 'ทั้งวัน'),
        title: ev.title,
        source: ev.source,
      }));
    const entryEvents = todayEntries
      .filter((e) => e.type === 'event' && e.status !== 'canceled')
      .map((e) => ({
        id: `ev-${e.id}`,
        time: e.time || e.reminderTime || (isEn ? 'Today' : 'วันนี้'),
        title: e.content,
        source: 'local' as const,
      }));
    const merged = [...calItems, ...entryEvents];
    const deduped = merged.filter(
      (item, idx, arr) =>
        arr.findIndex(
          (x) => x.title.trim().toLowerCase() === item.title.trim().toLowerCase() && x.time === item.time
        ) === idx
    );
    return deduped.sort((a, b) => {
      const aHasClock = /^\d{1,2}:\d{2}/.test(a.time);
      const bHasClock = /^\d{1,2}:\d{2}/.test(b.time);
      if (aHasClock && bHasClock) return a.time.localeCompare(b.time);
      if (aHasClock) return -1;
      if (bHasClock) return 1;
      return 0;
    });
  })();

  const afternoonAgendaItems = todayAgendaItems.filter((item) => {
    const match = /^(\d{1,2}):(\d{2})/.exec(item.time);
    if (!match) return true;
    return Number(match[1]) >= 12;
  });

  const todayCompletedTasksCount = todayEntries.filter(
    (e) => (e.type === 'task' || e.type === 'priority') && e.status === 'done'
  ).length;

  // Lifestyle-aware detection: only suggest blood pressure if user explicitly tracks it
  const entryPool = allEntries && allEntries.length > 0 ? allEntries : todayEntries;
  const usesBloodPressure =
    routineReminders.some((r) => /ความดัน|mmhg|\bbp\b/i.test(r)) ||
    entryPool.some((e) => /ความดัน|mmhg|\bbp\b/i.test(`${e.content} ${e.topic}`)) ||
    activeGoals.some((g) => /ความดัน|mmhg|\bbp\b/i.test(`${g.title} ${g.actionPlanTitle || ''}`));

  const personalRoutinePresets = [
    ...(isEn ? BASE_ROUTINE_PRESETS_EN : BASE_ROUTINE_PRESETS_TH),
    ...(usesBloodPressure
      ? [
          isEn
            ? 'Check morning blood pressure and log in journal'
            : 'วัดความดันตอนเช้า แล้วมาบันทึกในโน้ต',
        ]
      : []),
  ];

  const todayLoggedContents = new Set(todayEntries.map((e) => e.content.trim()));
  const tomorrowLoggedContents = new Set(
    (allEntries || []).filter((e) => e.date === tomorrowKey).map((e) => e.content.trim())
  );

  const hasMorningRoutineLoggedToday =
    completedCards.includes('morning-routine') ||
    todayEntries.some(
      (e) => e.topic === 'กิจวัตรเช้า' || (usesBloodPressure && e.topic === 'สุขภาพ')
    );

  const hasDreamLoggedToday =
    completedCards.includes('morning-dream') || todayEntries.some((e) => e.type === 'dream');

  const hasBedtimeFinanceClearedToday =
    todayTransactionsCount > 0 || Boolean(todayLog.noSpendingDay) || bedtimeFinanceDismissed;

  // Once mood has been logged anywhere today (Mood Tracker, Mood Modal, or Bedtime), stop asking again today
  const hasBedtimeMoodLoggedToday =
    completedCards.includes('bedtime-mood') || Boolean(todayLog.moodScore);

  const hasFocusGuideSavedToday = completedCards.includes('morning-focus-guide');
  const focusSelectedDims = todayLog.focusDimensions || [];
  // Dimensions selected for today's focus that have NO active goals yet -> show 2-3 suggested goals to create
  const emptyFocusDimensions = focusSelectedDims.filter(
    (dim) => !activeGoals.some((g) => g.dimension === dim)
  );
  const filledFocusDimensions = focusSelectedDims.filter((dim) =>
    activeGoals.some((g) => g.dimension === dim)
  );

  const topGoalAction = unloggedActiveGoals[0]
    ? formatGoalActionLabel(unloggedActiveGoals[0], language)
    : undefined;
  const middayGuides: Record<'idea' | 'expense' | 'meal' | 'task', string[]> = isEn
    ? {
        idea: [
          hasWorkGoal ? 'Idea to move my current project forward' : 'A small idea I want to try this week',
          'Something new I learned today',
          'Quick afternoon memo so I will not forget',
        ].filter((c) => !todayLoggedContents.has(c.trim())),
        expense: [
          'Lunch & drinks',
          "Today's commute / transport",
          hasBudgetActive ? 'Miscellaneous spending (within budget)' : 'Household essentials',
        ],
        meal: [
          'Balanced protein & veggie lunch',
          'Homemade lunchbox + fruit',
          'Afternoon hydration & light snack',
        ].filter((c) => !todayLoggedContents.has(c.trim())),
        task: [
          ...(topGoalAction ? [`Goal step: ${topGoalAction}`] : []),
          'Wrap up top priority task before evening',
          'Take a 5-min eye rest & stretch break',
          ...(usesBloodPressure ? ['Log afternoon blood pressure reading'] : []),
        ]
          .filter((c) => !todayLoggedContents.has(c.trim()))
          .slice(0, 3),
      }
    : {
        idea: [
          hasWorkGoal ? 'ไอเดียต่อยอดงานที่กำลังทำอยู่' : 'ไอเดียเล็กๆ ที่อยากลองทำสัปดาห์นี้',
          'สิ่งที่ได้เรียนรู้ใหม่วันนี้',
          'บันทึกสั้นๆ กันลืมช่วงบ่าย',
        ].filter((c) => !todayLoggedContents.has(c.trim())),
        expense: [
          'ค่าอาหารกลางวันและเครื่องดื่ม',
          'ค่าเดินทางวันนี้',
          hasBudgetActive ? 'ค่าใช้จ่ายจิปาถะ (เช็กให้ไม่เกินงบ)' : 'ค่าของใช้จำเป็นเข้าบ้าน',
        ],
        meal: ['มื้อเที่ยงเน้นโปรตีนและผัก', 'ข้าวกล่องทำเอง + ผลไม้', 'ดื่มน้ำเติมพลังช่วงบ่าย'].filter(
          (c) => !todayLoggedContents.has(c.trim())
        ),
        task: [
          ...(topGoalAction ? [`ทำเป้าหมาย: ${topGoalAction}`] : []),
          'เคลียร์งานสำคัญให้จบก่อนเย็น',
          'พักสายตาและยืดเส้นยืดสาย 5 นาที',
          ...(usesBloodPressure ? ['วัดความดันช่วงบ่ายและจดบันทึก'] : []),
        ]
          .filter((c) => !todayLoggedContents.has(c.trim()))
          .slice(0, 3),
      };

  const eveningGuides = (
    isEn
      ? [
          ...(hasBudgetActive ? ["Review today's spending against budget"] : []),
          ...(topGoalAction ? [`Prepare for "${topGoalAction}" tomorrow`] : []),
          dayOfWeek === 5
            ? 'Plan weekend rest & light home chores'
            : "Prepare tomorrow's essentials & top tasks",
          hasFinanceGoal ? 'Transfer daily savings goal amount' : 'Do a calming 10-min bedtime stretch',
        ]
      : [
          ...(hasBudgetActive ? ['สรุปยอดรายจ่ายวันนี้เทียบกับงบที่ตั้งไว้'] : []),
          ...(topGoalAction ? [`เตรียมความพร้อมสำหรับ "${topGoalAction}" พรุ่งนี้`] : []),
          dayOfWeek === 5
            ? 'วางแพลนพักผ่อนและงานบ้านวันเสาร์-อาทิตย์'
            : 'เตรียมของใช้และแผนงานสำคัญสำหรับพรุ่งนี้',
          hasFinanceGoal ? 'โอนเงินออมตามเป้าหมายประจำวัน' : 'ยืดเหยียดผ่อนคลายก่อนนอน 10 นาที',
        ]
  )
    .filter(
      (c) =>
        !completedCards.includes(`evening-guide-${c}`) &&
        !tomorrowLoggedContents.has(c.trim()) &&
        !todayLoggedContents.has(c.trim())
    )
    .slice(0, 3);

  const weekendGuides = [
    ...BASE_WEEKEND_GUIDES.map((g) => ({
      label: isEn ? g.labelEn : g.labelTh,
      folder: g.folder,
      topic: g.topic,
    })),
    ...(hasBudgetActive || hasFinanceGoal
      ? [
          {
            label: isEn
              ? 'Review weekly budget & income/expenses'
              : 'สรุปงบประมาณและรายรับ-รายจ่ายประจำสัปดาห์',
            folder: 'การเงิน',
            topic: 'การเงิน',
          },
        ]
      : []),
    ...(usesBloodPressure
      ? [
          {
            label: isEn
              ? 'Weekly blood pressure & health check-in'
              : 'วัดความดันและเช็กสุขภาพประจำสัปดาห์',
            folder: 'สุขภาพ',
            topic: 'สุขภาพ',
          },
        ]
      : []),
  ];

  const sisterAvatarSrc = getSisterAvatarUrl({
    isRestDay: Boolean(todayLog.restDay),
    moodScore: todayLog.moodScore,
    isCelebrating:
      adaptiveTone.tone === 'momentum' || Boolean(savedNotice),
    pose: adaptiveTone.tone === 'compassion' ? 'comfort' : undefined,
  });

  // Shared Sleep helpers (used by Morning collapsible sleep accordion + dream save flow)
  const actualSleepMins = todayEffectiveHealth.sleepMinutes;
  const sleepOrigin = todayEffectiveHealth.sleepSource;
  const sleepHrs = actualSleepMins !== null ? actualSleepMins / 60 : null;
  const sleepQualityLabel =
    sleepHrs !== null
      ? formatSleepQualityLabel(
          todayLog.sleepQuality ||
            (sleepHrs >= 7.5
              ? 'ดีมาก'
              : sleepHrs >= 6.5
              ? 'ดี'
              : sleepHrs >= 6
              ? 'ปานกลาง'
              : 'พักผ่อนน้อย'),
          language
        )
      : '';
  const sleepBadgeStyle =
    sleepHrs === null
      ? 'bg-black/[0.04] text-[#7A5E48] dark:bg-white/[0.06] dark:text-[#C8B7A6] border-[#E5D4C1]/80 dark:border-white/15'
      : sleepHrs < 6
      ? 'bg-rose-100 text-rose-700 dark:bg-rose-900/35 dark:text-rose-200 border-rose-200/80 dark:border-rose-500/30'
      : sleepHrs < 7
      ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/35 dark:text-amber-200 border-amber-200/80 dark:border-amber-500/30'
      : 'bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D] border-[#2F6B4F]/25';

  const parseDraftSleepMinutes = (): number | null => {
    const hRaw = sleepHoursDraft.trim() === '' ? 0 : Number(sleepHoursDraft);
    const mRaw = sleepMinutesDraft.trim() === '' ? 0 : Number(sleepMinutesDraft);
    if (
      !Number.isFinite(hRaw) ||
      !Number.isFinite(mRaw) ||
      hRaw < 0 ||
      mRaw < 0 ||
      mRaw > 59
    ) {
      return null;
    }
    const total = Math.round(hRaw) * 60 + Math.round(mRaw);
    if (total <= 0 || total > 1440) return null;
    return total;
  };

  const handleSaveSleepOnly = () => {
    const parsedMins = parseDraftSleepMinutes();
    if (parsedMins === null) return;
    const parsedHrs = parsedMins / 60;
    const nextQuality =
      parsedHrs >= 7.5
        ? 'ดีมาก'
        : parsedHrs >= 6.5
        ? 'ดี'
        : parsedHrs >= 6
        ? 'ปานกลาง'
        : 'พักผ่อนน้อย';

    onUpdateDailyLog({
      sleepMinutes: parsedMins,
      sleepHours: parsedHrs,
      sleepQuality: nextQuality,
      sleepSource: isEn ? 'Manual' : 'กรอกเอง',
      sleepDataSource: 'manual',
      healthDataSource: 'manual',
      wakeFeeling,
    });

    setSleepEditing(false);
    const durationText = formatSleepDuration(parsedMins, isEn);
    const detail = `${durationText} (${formatSleepQualityLabel(nextQuality, language)})`;
    showSaved(
      isEn
        ? `Saved sleep duration (${detail})!`
        : `บันทึกเวลาการนอนหลับแล้ว (${detail})!`
    );
    onActionToast?.(
      isEn ? 'Sleep duration saved' : 'บันทึกเวลาการนอนหลับแล้ว',
      detail
    );
  };

  // Shared Collapsible Goal Nudge Accordion (default collapsed 1-line summary bar)
  const renderGoalNudgeAccordion = () => {
    if (todayLog.restDay) return null;
    const currentHour = new Date().getHours();
    const hasFocusSelection = focusSelectedDims.length > 0;
    const candidateGoals = hasFocusSelection
      ? goals.filter((g) => focusSelectedDims.includes(g.dimension))
      : goals;

    const dueGoalNudge = candidateGoals.find(
      (g) =>
        !completedCards.includes(`goal-nudge-${g.id}`) &&
        shouldRemindGoal({
          goal: g,
          dailyLogs: effectiveDailyLogs,
          todayKey,
          activePeriod: period,
          currentHour,
          schedule: normSchedule,
          isWeekend: isWeekendToday,
        }) &&
        matchesGoalTimePeriodRelevance(g, period, hasFocusSelection)
    );

    if (!dueGoalNudge) return null;
    const dueGoalPeriodStatus = getGoalPeriodStatus(dueGoalNudge, effectiveDailyLogs, todayKey);
    const dueGoalTarget =
      dueGoalPeriodStatus.trackingMode === 'cumulative'
        ? Math.max(1, dueGoalPeriodStatus.todayTarget)
        : Math.max(1, dueGoalPeriodStatus.periodTarget);
    const isWaterGoalNudge = /ดื่มน้ำ|กินน้ำ|น้ำเปล่า|น้ำสะอาด|drink\s*water|hydrat/i.test(
      `${dueGoalNudge.title} ${dueGoalNudge.actionPlanTitle || ''} ${dueGoalNudge.miniHabitLabel || ''} ${dueGoalNudge.unit || ''}`
    );
    const stepIncrement =
      isWaterGoalNudge && !/ml|มล/i.test(dueGoalNudge.unit || '')
        ? 1
        : getSmartGoalStep(dueGoalNudge.unit, dueGoalTarget);
    const nudgeActionLabel =
      isWaterGoalNudge && !/ml|มล/i.test(dueGoalNudge.unit || '')
        ? isEn
          ? 'Drink 1 glass of clean water'
          : 'ดื่มน้ำสะอาด 1 แก้ว'
        : dueGoalNudge.title;
    const stepIncrementFormatted = stepIncrement.toLocaleString(isEn ? 'en-US' : 'th-TH');
    const nudgeUnitSuffix = dueGoalNudge.unit ? ` ${dueGoalNudge.unit}` : '';
    const isDueGoalLockedDoneToday = Boolean(
      dueGoalPeriodStatus.isComplete ||
        isDailySingleCheckDoneToday(dueGoalNudge, effectiveDailyLogs, todayKey)
    );

    const handleCompleteGoalNudge = () => {
      if (!onLogGoalProgress) return;
      if (isDueGoalLockedDoneToday) {
        markCardCompleted(`goal-nudge-${dueGoalNudge.id}`);
        showSaved(isEn ? 'Completed today ✓' : 'บันทึกวันนี้แล้ว ✓');
        return;
      }
      onLogGoalProgress(dueGoalNudge.id, stepIncrement);
      markCardCompleted(`goal-nudge-${dueGoalNudge.id}`);
      const detail = `+${stepIncrement} ${dueGoalNudge.unit} · ${dueGoalNudge.title}`;
      showSaved(isEn ? `Logged: ${detail}` : `บันทึกความคืบหน้าแล้ว! (${detail})`);
      onActionToast?.(isEn ? 'Done!' : 'บันทึกสำเร็จแล้ว!', detail);
    };

    const nudgePeriodHour =
      period === 'morning'
        ? 8
        : period === 'midday'
        ? 13
        : period === 'evening'
        ? 18
        : period === 'night'
        ? 22
        : currentHour;
    const progressLabelText =
      dueGoalNudge.frequency === 'weekly_once' || dueGoalNudge.frequency === 'custom_weekly'
        ? isEn
          ? "This week's progress"
          : 'ความคืบหน้าสัปดาห์นี้'
        : dueGoalNudge.frequency === 'monthly'
        ? isEn
          ? "This month's progress"
          : 'ความคืบหน้าเดือนนี้'
        : isEn
        ? "Today's progress"
        : 'ความคืบหน้าวันนี้';
    const progressRatioText = `${dueGoalPeriodStatus.periodLogged.toLocaleString(
      isEn ? 'en-US' : 'th-TH'
    )}/${dueGoalPeriodStatus.periodTarget.toLocaleString(
      isEn ? 'en-US' : 'th-TH'
    )}${dueGoalNudge.unit ? ` ${dueGoalNudge.unit}` : ''}`;

    return (
      <div className="rounded-2xl bg-[#F4F9F5] dark:bg-[#14231B] border border-[#2F6B4F]/25 dark:border-[#7AC49D]/25 overflow-hidden">
        <div className="flex items-start justify-between gap-1.5 px-3.5 py-2.5">
          <button
            type="button"
            onClick={() => setGoalNudgeExpanded((prev) => !prev)}
            aria-expanded={goalNudgeExpanded}
            className="flex-1 min-w-0 flex items-start justify-between gap-2 text-left"
          >
            <div className="flex items-start gap-2 min-w-0 flex-1">
              <Target className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0 mt-0.5" />
              <div className="min-w-0 flex-1 text-xs leading-snug break-words">
                <span className="font-semibold text-[#2F6B4F] dark:text-[#7AC49D] whitespace-nowrap">
                  {isEn ? 'Goal Nudge' : 'สะกิดเป้าหมาย'}
                </span>
                <span className="mx-1.5 text-black/25 dark:text-white/25" aria-hidden="true">
                  ·
                </span>
                <span className="font-medium text-[#1A2620] dark:text-[#EDF2EE] break-words">
                  {dueGoalNudge.title}
                </span>
              </div>
            </div>
            {goalNudgeExpanded ? (
              <ChevronUp className="w-4 h-4 text-[#5E6B63] dark:text-[#98A69D] shrink-0 mt-0.5" />
            ) : (
              <ChevronDown className="w-4 h-4 text-[#5E6B63] dark:text-[#98A69D] shrink-0 mt-0.5" />
            )}
          </button>
          <button
            type="button"
            onClick={() => markCardCompleted(`goal-nudge-${dueGoalNudge.id}`)}
            aria-label={isEn ? 'Dismiss goal nudge for now' : 'ซ่อนการสะกิดเป้าหมายนี้ชั่วคราว'}
            data-elderly-compact="true"
            className="w-7 h-7 -mt-0.5 rounded-lg flex items-center justify-center text-[#5E6B63] dark:text-[#98A69D] hover:text-[#1A2620] dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {goalNudgeExpanded && (
          <div className="px-3.5 pb-3 pt-2 border-t border-[#2F6B4F]/15 dark:border-[#7AC49D]/15 flex flex-col gap-2.5">
            <div className="min-w-0 space-y-1">
              <p className="text-xs font-medium text-[#1A2620] dark:text-[#EDF2EE] leading-relaxed break-words">
                {getGentleReminderMessage(
                  nudgeActionLabel,
                  nudgePeriodHour,
                  language,
                  adaptiveTone.tone
                )}
              </p>
              <p className="text-[11px] font-mono-num text-[#5E6B63] dark:text-[#98A69D]">
                {progressLabelText}: {progressRatioText}
              </p>
            </div>
            {(onLogGoalProgress || (onOpenFocusTimer && isFocusRelevantGoal(dueGoalNudge))) && (
              <div className="flex flex-wrap items-center gap-2">
                {onLogGoalProgress &&
                  (isDueGoalLockedDoneToday ? (
                    <span className="min-h-[34px] px-3 rounded-xl bg-[#2F6B4F]/15 text-[#2F6B4F] dark:text-[#7AC49D] text-xs font-semibold inline-flex items-center justify-center whitespace-nowrap">
                      {isEn ? 'Completed today ✓' : 'บันทึกวันนี้แล้ว ✓'}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={handleCompleteGoalNudge}
                      className="min-h-[34px] px-3.5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold inline-flex items-center justify-center gap-1 whitespace-nowrap shadow-2xs transition-colors"
                    >
                      <span>
                        {isEn
                          ? `Done (+${stepIncrementFormatted}${nudgeUnitSuffix}) ✓`
                          : `ทำแล้ว (+${stepIncrementFormatted}${nudgeUnitSuffix}) ✓`}
                      </span>
                    </button>
                  ))}
                {onOpenFocusTimer && isFocusRelevantGoal(dueGoalNudge) && (
                  <button
                    type="button"
                    onClick={() => {
                      const parsedMins = extractFocusMinutesFromGoal(dueGoalNudge);
                      onOpenFocusTimer({
                        goalId: dueGoalNudge.id,
                        durationMinutes: parsedMins ?? undefined,
                        mode: 'countdown',
                      });
                    }}
                    className="min-h-[34px] px-3 rounded-xl bg-white/90 dark:bg-white/[0.06] border border-[#2F6B4F]/35 dark:border-[#7AC49D]/35 text-[#2F6B4F] dark:text-[#86CEA6] hover:bg-[#EAF4EE] dark:hover:bg-[#1B3126] text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors active:scale-[0.98]"
                  >
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    <span>{isEn ? 'Open Focus Timer' : 'เปิดในโหมดโฟกัส'}</span>
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  // Shared Unified Fortune Expanded Panel (renders directly beneath Tarot & Lucky Colors buttons)
  const renderFortuneExpandedPanel = () => {
    if (openQuickPanel !== 'global-tarot' && openQuickPanel !== 'global-colors') {
      return null;
    }
    return (
      <div className="space-y-3 pt-1">
        {openQuickPanel === 'global-tarot' && (
          <SaturdaySisterTarot
            tarotDraw={todayLog.tarotDraw}
            dateKey={todayKey}
            language={language}
            isPro={isPro}
            onRequestPro={onRequestPro}
            onSaveTarotDraw={onSaveTarotDraw}
            onAddTarotNote={(noteContent, cardName) => {
              onAddBuJoEntry({
                date: todayKey,
                type: 'note',
                content: noteContent,
                topic: isEn ? 'Tarot' : 'ไพ่ทาโรต์',
                folder: 'หน้าหลัก',
                tags: [isEn ? 'Tarot' : 'ไพ่ทาโรต์', cardName],
                dimension: 'mental',
                reminderEnabled: false,
              });
              showSaved(
                isEn
                  ? `Saved Tarot note for "${cardName}"!`
                  : `บันทึกโน้ตไพ่ "${cardName}" ลงสมุดบันทึกพร้อมแท็ก #ไพ่ทาโรต์ แล้ว!`
              );
              onActionToast?.(
                isEn ? 'Tarot note saved' : 'บันทึกโน้ตไพ่ทาโรต์เรียบร้อยแล้ว',
                noteContent
              );
            }}
          />
        )}

        {openQuickPanel === 'global-colors' && (
          <div className="p-3.5 rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 space-y-2.5">
            <div className="flex flex-wrap items-baseline justify-between gap-1">
              <div className="text-sm font-semibold">
                {isEn
                  ? `Lucky Colors · ${auspicious.dayNameEn}`
                  : `สีเสื้อมงคลประจำ${auspicious.dayNameTh}`}
              </div>
              <span className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                {isEn ? 'Maha Thaksa' : 'ตามหลักมหาทักษา'}
              </span>
            </div>

            <div
              data-senior-grid-2="true"
              className="grid grid-cols-2 gap-2 text-xs"
            >
              {(
                [
                  {
                    key: 'fortune',
                    labelTh: 'เสน่ห์ โชคลาภ',
                    labelEn: 'Charm & Fortune',
                    swatches: auspicious.fortune,
                    isAvoid: false,
                  },
                  {
                    key: 'wealth',
                    labelTh: 'การเงิน',
                    labelEn: 'Finance & Wealth',
                    swatches: auspicious.wealth,
                    isAvoid: false,
                  },
                  {
                    key: 'patron',
                    labelTh: 'ผู้ใหญ่อุปถัมภ์',
                    labelEn: 'Patronage',
                    swatches: auspicious.patron,
                    isAvoid: false,
                  },
                  {
                    key: 'authority',
                    labelTh: 'อำนาจ บารมี',
                    labelEn: 'Authority',
                    swatches: auspicious.authority,
                    isAvoid: false,
                  },
                  {
                    key: 'health',
                    labelTh: 'สุขภาพ',
                    labelEn: 'Health',
                    swatches: auspicious.health,
                    isAvoid: false,
                  },
                  {
                    key: 'avoid',
                    labelTh: 'ควรเลี่ยง (กาลกิณี)',
                    labelEn: 'Avoid Today',
                    swatches: auspicious.avoid,
                    isAvoid: true,
                  },
                ] as const
              ).map((row) => (
                <div
                  key={row.key}
                  className={`rounded-xl p-2.5 border space-y-1.5 min-w-0 ${
                    row.isAvoid
                      ? 'bg-rose-500/[0.05] dark:bg-rose-500/[0.08] border-rose-500/20'
                      : 'bg-white/80 dark:bg-[#101714]/65 border-black/6 dark:border-white/8'
                  }`}
                >
                  <div
                    className={`text-[11px] font-semibold leading-tight ${
                      row.isAvoid
                        ? 'text-rose-700 dark:text-rose-300'
                        : 'text-[#5E6B63] dark:text-[#98A69D]'
                    }`}
                  >
                    {isEn ? row.labelEn : row.labelTh}
                  </div>
                  <div className="flex flex-wrap gap-x-2 gap-y-1">
                    {row.swatches.map((c) => (
                      <div key={c.name} className="inline-flex items-center gap-1 text-[11px] leading-tight">
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-black/20 dark:border-white/25 shrink-0 shadow-2xs"
                          style={{ backgroundColor: c.hex }}
                          aria-hidden="true"
                        />
                        <span className="font-medium text-[#1A2620] dark:text-[#EDF2EE]">
                          {isEn ? c.nameEn || c.name : c.name}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? 'Daily Time-of-Day Assistant' : 'ผู้ช่วยประจำวันตามช่วงเวลา'}
    >
      <div className="w-full max-w-2xl bg-white dark:bg-[#17211C] rounded-t-3xl sm:rounded-3xl border border-black/8 dark:border-white/10 max-h-[90dvh] flex flex-col overflow-hidden">
        {/* Sticky Top Header: Drag handle + Sister Avatar + Title + Close button (always visible) */}
        <div className="shrink-0 px-4 sm:px-5 pt-3 pb-3 border-b border-black/8 dark:border-white/10 space-y-2.5 bg-white dark:bg-[#17211C]">
          <div className="sm:hidden w-10 h-1.5 bg-black/15 dark:bg-white/20 rounded-full mx-auto" />
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 flex-1 min-w-0">
              <img
                src={sisterAvatarSrc}
                alt={isEn ? 'Saturday Sister Assistant' : 'พี่สาวผู้ช่วย Saturday Sister'}
                className="w-10 h-10 rounded-full object-cover border border-black/10 shrink-0"
              />
              <h2 className="flex-1 min-w-0 text-[15px] sm:text-base font-semibold leading-snug break-words text-[#1A2620] dark:text-[#EDF2EE]">
                {isEn ? 'Your Caring Daily Assistant' : 'พี่สาวประจำวันของคุณ'}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={isEn ? 'Close assistant' : 'ปิดผู้ช่วย'}
              className="shrink-0 min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Content Area */}
        <div className="flex-1 overflow-y-auto overscroll-contain pb-safe">
        <div className="px-4 sm:px-5 pt-3 pb-3 border-b border-black/8 dark:border-white/10 space-y-2.5">
          {/* Row 2: Clean Date (flex-1 min-w-0) + Rest Day toggle button (shrink-0 whitespace-nowrap) */}
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
            <p className="flex-1 min-w-[160px] text-xs text-[#5E6B63] dark:text-[#98A69D] leading-snug break-words">
              {getThaiFullDate(todayDate, language)}
            </p>
            {onToggleRestDay && (
              <button
                type="button"
                onClick={() => {
                  const isCurrentlyResting = Boolean(todayLog.restDay);
                  if (isCurrentlyResting) {
                    setConfirmExitRestDayOpen(true);
                    return;
                  }
                  setShowExtraRestTools(false);
                  setOpenQuickPanel(null);
                  setRestEncouragementAccepted(false);
                  setSavedNotice('');
                  onToggleRestDay(true);
                }}
                className={`shrink-0 min-h-[34px] px-2.5 py-1 rounded-xl border text-xs font-semibold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap ${
                  todayLog.restDay
                    ? 'bg-[#2F6B4F] text-white border-[#2F6B4F]'
                    : 'border-[#2F6B4F]/30 bg-[#EAF4EE] dark:bg-[#193024] text-[#2F6B4F] dark:text-[#8AD0AA] hover:border-[#2F6B4F]'
                }`}
              >
                <span aria-hidden="true">🌿</span>
                <span>
                  {todayLog.restDay
                    ? isEn
                      ? 'Resting'
                      : 'พักใจอยู่'
                    : isEn
                    ? 'Rest Day'
                    : 'วันนี้ขอพักใจ'}
                </span>
              </button>
            )}
          </div>

          {onImportHealthConnect && (
            <input
              ref={healthConnectFileRef}
              type="file"
              accept=".zip,.json,.csv,.xml,.txt"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (!file) return;
                setHealthConnectBusy(true);
                try {
                  const parsed = await parseHealthExportFile(file, todayKey, language);
                  onImportHealthConnect(parsed.records, {
                    source: parsed.sourceLabel,
                    fileName: file.name,
                    targetDateKey: todayKey,
                  });
                  showSaved(
                    isEn
                      ? `Synced from Health Connect (${parsed.sourceLabel})`
                      : `ซิงก์ข้อมูลจาก Health Connect เรียบร้อยแล้ว (${parsed.sourceLabel})`
                  );
                } catch (err) {
                  const msg =
                    err instanceof Error
                      ? err.message
                      : isEn
                      ? 'Could not read health export file'
                      : 'ไม่สามารถอ่านไฟล์ข้อมูลสุขภาพได้';
                  showSaved(msg);
                } finally {
                  setHealthConnectBusy(false);
                }
              }}
            />
          )}

          {todayLog.restDay && (
            <div className="px-3.5 py-2.5 rounded-2xl bg-[#EAF4EE] dark:bg-[#172B21] border border-[#2F6B4F]/25 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-[#23543D] dark:text-[#9AD9B8] font-medium leading-relaxed">
                {isEn
                  ? 'Today is our gentle Rest Day 🌿 Your Self-Care Days and your cats are safely cared for — no need to catch up on anything.'
                  : 'วันนี้เป็นวันพักใจของเรานะ 🌿 ระบบช่วยรักษาวันดูแลตัวเองต่อเนื่อง และดูแลความอิ่มให้น้องแมวเรียบร้อยแล้ว ไม่ต้องชดเชยงานย้อนหลัง'}
              </span>
              {onToggleRestDay && (
                <button
                  type="button"
                  onClick={() => setConfirmExitRestDayOpen(true)}
                  className="text-[11px] font-semibold text-[#2F6B4F] dark:text-[#8AD0AA] underline whitespace-nowrap shrink-0"
                >
                  {isEn ? 'Switch back' : 'กลับมาโหมดปกติ'}
                </button>
              )}
            </div>
          )}

          {/* Interactive Period Tabs (Hidden by default on Rest Day to reduce visual stimulation) */}
          {(!todayLog.restDay || showExtraRestTools) && (
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-1 p-1 rounded-2xl bg-[#FAF5EC] dark:bg-white/5 border border-[#E5D4C1]/70 dark:border-white/10 max-w-full">
              {[
                {
                  id: 'morning',
                  label: isEn ? 'Morning' : 'เช้า',
                  range: formatPeriodRangeLabel(normSchedule.morningStart, normSchedule.middayStart),
                  icon: Sun,
                },
                {
                  id: 'midday',
                  label: isEn ? 'Midday' : 'กลางวัน',
                  range: formatPeriodRangeLabel(normSchedule.middayStart, normSchedule.eveningStart),
                  icon: CloudSun,
                },
                {
                  id: 'evening',
                  label: isEn ? 'Evening' : 'เย็น',
                  range: formatPeriodRangeLabel(normSchedule.eveningStart, normSchedule.nightStart),
                  icon: Sunset,
                },
                {
                  id: 'night',
                  label: isEn ? 'Bedtime' : 'ก่อนนอน',
                  range: formatPeriodRangeLabel(normSchedule.nightStart, normSchedule.morningStart),
                  icon: Moon,
                },
                {
                  id: 'weekend',
                  label: isEn ? 'Weekend' : 'วันหยุด',
                  range: isEn ? 'Sat–Sun' : 'ส.-อา.',
                  icon: CalendarCheck2,
                },
              ].map((item) => {
                const Icon = item.icon;
                const active = period === item.id;
                const isWeekendToday = dayOfWeek === 0 || dayOfWeek === 6;
                const showWeekendTip = item.id === 'weekend' && isWeekendToday && !active;
                return (
                  <button
                    key={item.id}
                    type="button"
                    title={`${item.label} (${item.range})`}
                    onClick={() => {
                      setPeriod(item.id as TimePeriod);
                      setMindfulOffset(0);
                      setOpenQuickPanel(null);
                    }}
                    className={`relative min-h-[40px] flex-1 min-w-fit px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[var(--accent)] text-white shadow-xs'
                        : showWeekendTip
                        ? 'bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent-dark-text)] border border-[var(--accent-border)]'
                        : 'text-[#7A5E48] dark:text-[#C8B7A6] hover:text-[#4A3525] dark:hover:text-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
          )}
        </div>

        {/* Content Body */}
        <div className="p-4 sm:p-5 space-y-4 sm:space-y-5">
          {savedNotice && (
            <div className="p-3 rounded-2xl bg-[#2F6B4F]/10 text-[#2F6B4F] dark:text-[#7AC49D] text-sm font-medium">
              {savedNotice}
            </div>
          )}

          {/* 1. Primary Sister Greeting & Period Summary Box (NEVER overwritten by Goal Nudge) */}
          {(() => {
            const greetingSlotKey = `${todayKey}::${period}`;
            const isGreetingCollapsed = Boolean(collapsedGreetingSlots[greetingSlotKey]);
            const greetingPrimary = sisterChat.primary;
            const greetingSecondary = sisterChat.secondary;
            const showLowMoodRestSuggestion =
              !todayLog.restDay &&
              adaptiveTone.reason === 'low-mood' &&
              Boolean(onToggleRestDay);

            return (
              <div className="space-y-2.5">
                {isGreetingCollapsed ? (
                  <button
                    type="button"
                    onClick={() => setGreetingCollapsedForSlot(greetingSlotKey, false)}
                    className="w-full min-h-[42px] px-3.5 py-2 rounded-2xl bg-[#FFF9F0] dark:bg-[#231B16] border border-[#E5D4C1] dark:border-[#3A2E26] text-xs font-medium text-[#7A5E48] dark:text-[#D5C3B3] hover:border-[var(--accent)] transition-colors flex items-center justify-between gap-2"
                  >
                    <span className="inline-flex items-center gap-2 min-w-0">
                      <img
                        src={sisterAvatarSrc}
                        alt=""
                        className="w-5 h-5 rounded-full object-cover shrink-0 border border-[#E5D4C1]"
                      />
                      <span className="leading-snug break-words">
                        {isEn ? 'Show Daily Sister greeting' : 'เปิดดูคำทักทายจากพี่สาว'}
                      </span>
                    </span>
                    <span className="text-[11px] font-semibold text-[var(--accent)] dark:text-[var(--accent-dark-text)] whitespace-nowrap shrink-0">
                      {isEn ? 'Show' : 'กางออก'}
                    </span>
                  </button>
                ) : (
                  <div className="relative p-3.5 sm:p-4 rounded-2xl bg-[#FFF9F0] dark:bg-[#231B16] border border-[#E5D4C1] dark:border-[#3A2E26] shadow-2xs">
                    <button
                      type="button"
                      onClick={() => setGreetingCollapsedForSlot(greetingSlotKey, true)}
                      aria-label={isEn ? 'Collapse greeting box' : 'พับกล่องคำทักทาย'}
                      className="absolute top-2 right-2 min-h-[30px] min-w-[30px] rounded-lg flex items-center justify-center text-[#8A705B] dark:text-[#B8A594] hover:text-[#4A3525] dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>

                    <div className="flex items-start gap-3 pr-6">
                      <img
                        src={sisterAvatarSrc}
                        alt={isEn ? 'Daily Sister' : 'พี่สาวประจำวัน'}
                        className="w-11 h-11 rounded-full object-cover shrink-0 border-2 border-[#E5D4C1] dark:border-[#4A3B30] shadow-2xs"
                      />
                      <div className="min-w-0 flex-1 space-y-1.5">
                        {sisterChat.category && (() => {
                          const catMeta = MINDFUL_CATEGORY_META[sisterChat.category];
                          return (
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] sm:text-[11px] font-semibold leading-tight ${catMeta.badgeClass}`}
                              >
                                <span aria-hidden="true">{catMeta.emoji}</span>
                                <span>{isEn ? catMeta.labelEn : catMeta.labelTh}</span>
                              </span>
                            </div>
                          );
                        })()}
                        <p className="text-xs sm:text-sm font-semibold text-[#4A3525] dark:text-[#F4ECE4] leading-snug break-words">
                          {greetingPrimary}
                        </p>
                        {greetingSecondary && (
                          <p className="text-[11px] sm:text-xs text-[#6E5643] dark:text-[#CFC0B2] leading-relaxed break-words">
                            {greetingSecondary}
                          </p>
                        )}
                        <div className="space-y-1.5 pt-1">
                          {(todayLog.restDay || showLowMoodRestSuggestion) && (
                            <div className="flex flex-wrap items-center gap-2">
                              {todayLog.restDay && (
                                <button
                                  type="button"
                                  onClick={() => setRestEncouragementAccepted(true)}
                                  className={`min-h-[34px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1 transition-colors whitespace-nowrap shadow-2xs ${
                                    restEncouragementAccepted
                                      ? 'bg-amber-500/15 text-amber-800 dark:text-amber-200 border border-amber-400/40'
                                      : 'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white'
                                  }`}
                                >
                                  <span>
                                    {restEncouragementAccepted
                                      ? isEn
                                        ? 'Received with warmth 💛'
                                        : 'รับกำลังใจไว้แล้วนะ 💛'
                                      : isEn
                                      ? 'Receive Encouragement 💛'
                                      : 'รับกำลังใจแล้ว 💛'}
                                  </span>
                                </button>
                              )}

                              {showLowMoodRestSuggestion && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onToggleRestDay?.(true);
                                    showSaved(
                                      isEn
                                        ? 'Switched to Rest Day 🌿 Your Self-Care Days and cats are safely cared for.'
                                        : 'เปิดโหมดวันนี้ขอพักใจให้แล้วนะ 🌿 พี่ช่วยดูแลวันต่อเนื่องและน้องแมวให้เรียบร้อยค่ะ'
                                    );
                                  }}
                                  className="min-h-[34px] px-3 rounded-xl bg-[#EAF4EE] dark:bg-[#193024] border border-[#2F6B4F]/30 text-xs font-semibold text-[#23543D] dark:text-[#98D9B6] hover:bg-[#DEF0E5] dark:hover:bg-[#1F3A2C] transition-colors whitespace-nowrap"
                                >
                                  {isEn ? '🌿 Need a Rest Day?' : '🌿 วันนี้ขอพักใจไหม?'}
                                </button>
                              )}
                            </div>
                          )}

                          <div className="flex flex-wrap items-center gap-2">
                            {sisterChat.isGratitudePrompt ? (
                              <button
                                type="button"
                                onClick={() => handleOpenGratitudeComposer(greetingPrimary)}
                                className={`min-h-[34px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                                  periodStoryOpen && periodStoryGratitudePrompt
                                    ? 'bg-[#2F6B4F] border-[#2F6B4F] text-white'
                                    : 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-500/35 text-emerald-800 dark:text-emerald-200 hover:bg-emerald-100/80 dark:hover:bg-emerald-900/50'
                                }`}
                              >
                                <span aria-hidden="true">🙏</span>
                                <span>{isEn ? 'Save (#Gratitude)' : 'จดเก็บไว้ (#ขอบคุณ)'}</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={handleOpenPeriodStoryBox}
                                className={`min-h-[34px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                                  periodStoryOpen && !periodStoryGratitudePrompt
                                    ? 'bg-[#2F6B4F] border-[#2F6B4F] text-white'
                                    : 'bg-[#EAF4EE] dark:bg-[#193024] border-[#2F6B4F]/30 text-[#23543D] dark:text-[#98D9B6] hover:bg-[#DEF0E5] dark:hover:bg-[#1F3A2C]'
                                }`}
                              >
                                <PenLine className="w-3.5 h-3.5 shrink-0" />
                                <span>{isEn ? 'Jot note' : 'จดเรื่องราว'}</span>
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => {
                                setRestEncouragementAccepted(false);
                                setActiveQuickPromptId(null);
                                setMindfulOffset((prev) => prev + 1);
                              }}
                              className="min-h-[34px] px-3 rounded-xl bg-white/90 dark:bg-white/6 border border-[#E5D4C1] dark:border-[#4A3B30] text-xs font-medium text-[#7A5E48] dark:text-[#D5C3B3] hover:border-[var(--accent)] transition-colors whitespace-nowrap shrink-0"
                            >
                              {isEn ? 'Chat more' : 'คุยต่อ'}
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Period-Specific Quick Prompt Chips (4–5 bilingual chips/period, deterministically shows 2 chips/day by dateKey) */}
                    {(() => {
                      type PeriodQuickChipId =
                        | 'morning_focus'
                        | 'morning_boost'
                        | 'morning_affirmation'
                        | 'morning_energy'
                        | 'morning_tarot'
                        | 'midday_lunch'
                        | 'midday_breathe'
                        | 'midday_inspiration'
                        | 'midday_focus_10'
                        | 'midday_idea'
                        | 'spending'
                        | 'evening_unplug'
                        | 'evening_mindful'
                        | 'evening_shopping'
                        | 'evening_cat'
                        | 'night_good_things'
                        | 'night_gratitude'
                        | 'night_healing'
                        | 'night_winddown'
                        | 'weekly'
                        | 'weekend_plan'
                        | 'weekend_inspiration'
                        | 'weekend_gratitude'
                        | 'weekend_rest_idea';

                      type QuickPromptReplyExtended = {
                        primary: string;
                        secondary: string;
                        category?: SisterMindfulCategory;
                        gratitudePromptText?: string;
                        weeklyGratitudeHighlights?: string[];
                        weeklyGratitudeSource?: 'gratitude' | 'bedtime' | 'none';
                        nextWeekAffirmation?: string;
                      };

                      const eveningMindfulChip =
                        adaptiveTone.tone === 'compassion'
                          ? {
                              id: 'evening_mindful' as const,
                              emoji: '💗',
                              labelTh: 'ฮีลใจเย็นนี้',
                              labelEn: 'Evening Healing',
                              cyclable: true,
                            }
                          : adaptiveTone.tone === 'momentum'
                          ? {
                              id: 'evening_mindful' as const,
                              emoji: '🔥',
                              labelTh: 'เติมไฟเย็นนี้',
                              labelEn: 'Evening Motivation',
                              cyclable: true,
                            }
                          : {
                              id: 'evening_mindful' as const,
                              emoji: '🪞',
                              labelTh: 'ทบทวนใจเย็นนี้',
                              labelEn: 'Evening Reflect',
                              cyclable: true,
                            };

                      const chipsByPeriod: Record<
                        TimePeriod,
                        Array<{
                          id: PeriodQuickChipId;
                          emoji: string;
                          labelTh: string;
                          labelEn: string;
                          cyclable?: boolean;
                        }>
                      > = {
                        morning: [
                          {
                            id: 'morning_focus',
                            emoji: '🎯',
                            labelTh: 'วันนี้โฟกัสอะไรดี?',
                            labelEn: 'What to focus on today?',
                          },
                          {
                            id: 'morning_boost',
                            emoji: '✨',
                            labelTh: 'ขอกำลังใจเช้านี้',
                            labelEn: 'Morning boost',
                            cyclable: true,
                          },
                          {
                            id: 'morning_affirmation',
                            emoji: '💛',
                            labelTh: 'Affirmation เช้านี้',
                            labelEn: 'Morning Affirmation',
                            cyclable: true,
                          },
                          {
                            id: 'morning_energy',
                            emoji: '💧',
                            labelTh: 'เช็กพลังกายเช้านี้',
                            labelEn: 'Morning energy check',
                            cyclable: true,
                          },
                          {
                            id: 'morning_tarot',
                            emoji: '🃏',
                            labelTh: 'เปิดไพ่รับวันใหม่',
                            labelEn: 'Draw a morning card',
                          },
                        ],
                        midday: [
                          {
                            id: 'midday_lunch',
                            emoji: '🍽️',
                            labelTh: 'มื้อเที่ยงกินอะไรดี?',
                            labelEn: 'Lunch ideas?',
                            cyclable: true,
                          },
                          {
                            id: 'midday_breathe',
                            emoji: '🌿',
                            labelTh: 'พักใจ 2 นาที',
                            labelEn: '2-min calm break',
                            cyclable: true,
                          },
                          {
                            id: 'midday_inspiration',
                            emoji: '💡',
                            labelTh: 'จุดประกายเบาๆ',
                            labelEn: 'Light Inspiration',
                            cyclable: true,
                          },
                          {
                            id: 'midday_focus_10',
                            emoji: '⏱',
                            labelTh: 'โฟกัสสั้น 10 นาที',
                            labelEn: '10-min mini focus',
                          },
                          {
                            id: 'midday_idea',
                            emoji: '📝',
                            labelTh: 'จดไอเดียที่แวบเข้ามา',
                            labelEn: 'Capture a quick idea',
                          },
                        ],
                        evening: [
                          {
                            id: 'spending',
                            emoji: '💸',
                            labelTh: 'วันนี้ใช้เงินเท่าไหร่?',
                            labelEn: "Today's spending?",
                          },
                          {
                            id: 'evening_unplug',
                            emoji: '🌆',
                            labelTh: 'ปิดโหมดทำงาน',
                            labelEn: 'Unplug from work',
                            cyclable: true,
                          },
                          eveningMindfulChip,
                          {
                            id: 'evening_shopping',
                            emoji: '🛒',
                            labelTh: 'ของเข้าบ้านต้องซื้อไหม?',
                            labelEn: 'Need anything for home?',
                          },
                          {
                            id: 'evening_cat',
                            emoji: '🐾',
                            labelTh: 'แวะเล่นกับน้องแมว',
                            labelEn: 'Visit your cats',
                            cyclable: true,
                          },
                        ],
                        night: [
                          {
                            id: 'night_good_things',
                            emoji: '🌙',
                            labelTh: 'เรื่องดีๆ วันนี้',
                            labelEn: "Today's good moments",
                            cyclable: true,
                          },
                          {
                            id: 'night_gratitude',
                            emoji: '🙏',
                            labelTh: 'ชวนขอบคุณคืนนี้',
                            labelEn: 'Bedtime Gratitude',
                            cyclable: true,
                          },
                          {
                            id: 'night_healing',
                            emoji: '💗',
                            labelTh: 'ฮีลใจก่อนนอน',
                            labelEn: 'Bedtime Healing',
                            cyclable: true,
                          },
                          {
                            id: 'night_winddown',
                            emoji: '🛌',
                            labelTh: 'เตรียมตัวหลับสบาย',
                            labelEn: 'Wind down for sleep',
                            cyclable: true,
                          },
                        ],
                        weekend: [
                          {
                            id: 'weekly',
                            emoji: '🗓️',
                            labelTh: 'สรุปสัปดาห์นี้ให้หน่อย',
                            labelEn: 'Weekly summary',
                          },
                          {
                            id: 'weekend_plan',
                            emoji: '📋',
                            labelTh: 'วางแผนสัปดาห์หน้า',
                            labelEn: 'Plan next week',
                          },
                          {
                            id: 'weekend_inspiration',
                            emoji: '💡',
                            labelTh: 'มุมมองวันหยุด',
                            labelEn: 'Weekend Inspiration',
                            cyclable: true,
                          },
                          {
                            id: 'weekend_gratitude',
                            emoji: '🙏',
                            labelTh: 'เรื่องที่ขอบคุณสัปดาห์นี้',
                            labelEn: "This week's gratitude",
                          },
                          {
                            id: 'weekend_rest_idea',
                            emoji: '☕',
                            labelTh: 'กิจกรรมพักใจวันหยุด',
                            labelEn: 'Weekend recharge idea',
                            cyclable: true,
                          },
                        ],
                      };

                      const quickPromptChips = selectDailyQuickChips(
                        chipsByPeriod[period],
                        todayKey,
                        period,
                        2
                      );
                      const displayName = userName?.trim();
                      const addressTh = displayName ? `คุณ${displayName}` : 'เธอ';
                      const addressEn = displayName || 'friend';

                      const computeQuickPromptReply = (
                        id: PeriodQuickChipId
                      ): QuickPromptReplyExtended => {
                        const chipTick = quickPromptTicks[id] || 0;
                        const unlockedCats = (cats || []).filter(
                          (c) => c.unlocked && !c.isRunaway && !c.archivedRetired
                        );
                        const dynamicCtx = {
                          todayKey,
                          tick: chipTick,
                          isEn,
                          addressTh,
                          addressEn,
                          weather: activeWeatherSnapshot,
                          unlockedCats,
                          activeGoals,
                          unloggedActiveGoals,
                          workUnfinishedCount: workUnfinishedTasks.length,
                          todayCompletedTasksCount,
                          completedGoalsTodayCount,
                          todayEntriesCount: todayEntries.length,
                        };

                        const moodAwareCtx = {
                          todayKey,
                          tick: chipTick,
                          isEn,
                          tone: adaptiveTone.tone,
                          addressTh,
                          addressEn,
                          weather: activeWeatherSnapshot,
                          unlockedCats,
                          sleepMinutes: todayEffectiveHealth.sleepMinutes,
                        };

                        const extractWeeklyGratitude = (maxItems = 3) => {
                          const baseDate = getLogicalTodayDate(customDayStart);
                          const weekKeys = new Set<string>();
                          for (let i = 0; i < 7; i += 1) {
                            const d = new Date(baseDate);
                            d.setDate(d.getDate() - i);
                            weekKeys.add(formatLocalDateKey(d));
                          }
                          const sourceEntries =
                            allEntries && allEntries.length > 0 ? allEntries : todayEntries;
                          const weeklyEntries = sourceEntries.filter((e) => weekKeys.has(e.date));
                          const cleanHighlightSnippet = (raw: string): string => {
                            const stripped = raw
                              .replace(/<[^>]*>/g, ' ')
                              .replace(/^\s*(?:🙏|🌙|✨)?\s*(?:\[[^\]]+\]\s*)?/, '')
                              .replace(/#ขอบคุณ|#gratitude/gi, '')
                              .replace(/\s+/g, ' ')
                              .trim();
                            if (!stripped) return '';
                            return stripped.length > 78
                              ? `${stripped.slice(0, 77).trim()}…`
                              : stripped;
                          };
                          const taggedGratitudeEntries = weeklyEntries.filter((e) => {
                            const hasTag = (e.tags || []).some((t) =>
                              /^(?:#)?(?:ขอบคุณ|gratitude|thankful)$/i.test(t.trim())
                            );
                            const hasInlineTag = /#ขอบคุณ|#gratitude/i.test(e.content || '');
                            const hasPrayerPrefix = /^\s*🙏/.test(e.content || '');
                            return hasTag || hasInlineTag || hasPrayerPrefix;
                          });
                          const bedtimeFallbackEntries = weeklyEntries.filter((e) => {
                            const hasBedtimeTag = (e.tags || []).some((t) =>
                              /^(?:บันทึกก่อนนอน|bedtime)/i.test(t.trim())
                            );
                            const hasBedtimePrefix = /^\s*(?:\[ช่วงก่อนนอน|\[Bedtime)/i.test(
                              e.content || ''
                            );
                            return hasBedtimeTag || hasBedtimePrefix;
                          });
                          const highlightSourceList =
                            taggedGratitudeEntries.length > 0
                              ? taggedGratitudeEntries
                              : bedtimeFallbackEntries;
                          const weeklyGratitudeSource: 'gratitude' | 'bedtime' | 'none' =
                            taggedGratitudeEntries.length > 0
                              ? 'gratitude'
                              : bedtimeFallbackEntries.length > 0
                              ? 'bedtime'
                              : 'none';
                          const weeklyGratitudeHighlights = Array.from(
                            new Set(
                              [...highlightSourceList]
                                .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
                                .map((e) => cleanHighlightSnippet(e.content || ''))
                                .filter(Boolean)
                            )
                          ).slice(0, maxItems);
                          return {
                            weeklyGratitudeHighlights,
                            weeklyGratitudeSource,
                            weeklyEntries,
                            weekKeys,
                          };
                        };

                        if (id === 'morning_affirmation') {
                          const aff = getDailyAffirmation(todayKey, adaptiveTone.tone, chipTick);
                          return {
                            primary: isEn ? aff.quoteEn : aff.quoteTh,
                            secondary: isEn ? aff.tipEn : aff.tipTh,
                            category: 'affirmation',
                          };
                        }

                        if (id === 'morning_energy') {
                          return getMorningEnergyReply(moodAwareCtx);
                        }

                        if (id === 'morning_tarot') {
                          const hasDrawnToday = Boolean(todayLog.tarotDraw);
                          if (hasDrawnToday) {
                            return isEn
                              ? {
                                  primary:
                                    adaptiveTone.tone === 'compassion'
                                      ? 'Your gentle daily card is already drawn — revisit its comforting message anytime 🃏'
                                      : 'Today’s card is already waiting in your journal — want to peek at its message again? 🃏',
                                  secondary:
                                    'Tap below to open today’s Tarot guidance whenever you want a calm check-in.',
                                }
                              : {
                                  primary:
                                    adaptiveTone.tone === 'compassion'
                                      ? 'วันนี้เปิดไพ่รับวันใหม่ไว้แล้ว แวะกลับไปอ่านคำปลอบโยนจากไพ่ใบเดิมอีกครั้งได้เสมอนะ 🃏'
                                      : 'วันนี้คุณเปิดไพ่ประจำวันไว้แล้ว อยากแวะดูข้อความจากไพ่อีกรอบเพื่อเติมพลังไหมคะ? 🃏',
                                  secondary:
                                    'แตะปุ่มด้านล่างเพื่อเปิดดูคำทำนายและคำแนะนำประจำวันของพี่สาวได้เลยค่ะ',
                                };
                          }
                          return isEn
                            ? {
                                primary:
                                  adaptiveTone.tone === 'compassion'
                                    ? 'Let’s draw a soft daily card to whisper one gentle reassurance for your morning 🃏'
                                    : adaptiveTone.tone === 'momentum'
                                    ? 'Ready for a spark? Let’s pull today’s card and see what bright energy awaits! 🃏✨'
                                    : 'Draw one card to set a calm, thoughtful intention for your morning 🃏',
                                secondary:
                                  'Tap the button below to flip today’s Tarot card right inside this screen.',
                              }
                            : {
                                primary:
                                  adaptiveTone.tone === 'compassion'
                                    ? 'มาเปิดไพ่ใบเล็กๆ รับวันใหม่กันไหมคะ เผื่อไพ่จะมีคำปลอบโยนอ่อนโยนส่งให้เช้านี้ 🃏'
                                    : adaptiveTone.tone === 'momentum'
                                    ? 'พลังเช้านี้กำลังดีเลย! มาเปิดไพ่ดูประกายดีๆ ที่รอเธออยู่วันนี้กันไหมคะ 🃏✨'
                                    : 'ลองเปิดไพ่รับวันใหม่สัก 1 ใบ เผื่อได้มุมมองสบายๆ ไว้พกติดตัวตลอดวันค่ะ 🃏',
                                secondary:
                                  'แตะปุ่มด้านล่างเพื่อสุ่มเปิดไพ่ประจำวันกับพี่สาวได้เลยค่ะ',
                              };
                        }

                        if (id === 'midday_inspiration' || id === 'weekend_inspiration') {
                          const insp = getDailyInspiration(todayKey, adaptiveTone.tone, chipTick);
                          return {
                            primary: isEn ? insp.quoteEn : insp.quoteTh,
                            secondary: isEn ? insp.tipEn : insp.tipTh,
                            category: 'inspiration',
                          };
                        }

                        if (id === 'midday_focus_10') {
                          const nextTask = unfinishedTasks[0];
                          return isEn
                            ? {
                                primary:
                                  adaptiveTone.tone === 'compassion'
                                    ? 'Just 10 gentle minutes — no perfection needed, stopping when the bell rings counts as a win ⏱'
                                    : adaptiveTone.tone === 'momentum'
                                    ? 'Channel that midday spark into a crisp 10-minute focus sprint and knock one thing out! ⏱🔥'
                                    : 'A quick 10-minute focus block is the easiest way to restart midday momentum ⏱',
                                secondary: nextTask
                                  ? `Suggested mini-target: "${nextTask.content}". Tap below to launch a 10-minute timer.`
                                  : 'Pick one tiny task, mute distractions for 10 minutes, and tap below to start.',
                              }
                            : {
                                primary:
                                  adaptiveTone.tone === 'compassion'
                                    ? 'ลองโฟกัสเบาๆ แค่ 10 นาทีพอ ไม่ต้องสมบูรณ์แบบ แค่เริ่มนับเวลาก็เก่งมากแล้วค่ะ ⏱'
                                    : adaptiveTone.tone === 'momentum'
                                    ? 'พลังกำลังมาเลย! ลองโฟกัสสั้น 10 นาทีเคลียร์งานให้จบไวๆ สัก 1 ชิ้นกันค่ะ ⏱🔥'
                                    : 'เริ่มโฟกัสสั้นๆ แค่ 10 นาที ช่วยให้ช่วงบ่ายกลับมาลื่นไหลได้แบบไม่กดดันเลยค่ะ ⏱',
                                secondary: nextTask
                                  ? `ลองเริ่มจาก "${nextTask.content}" แค่ 10 นาทีดูไหมคะ แตะปุ่มด้านล่างเพื่อเปิด Focus Timer ได้เลย`
                                  : 'เลือกงานชิ้นเล็กที่สุดแค่ 1 อย่าง แล้วแตะปุ่มด้านล่างเพื่อเริ่มจับเวลา 10 นาทีได้เลยค่ะ',
                              };
                        }

                        if (id === 'midday_idea') {
                          return isEn
                            ? {
                                primary:
                                  adaptiveTone.tone === 'compassion'
                                    ? 'Got a small thought floating by? Park it safely on paper so your tired mind doesn’t have to hold it 📝'
                                    : adaptiveTone.tone === 'momentum'
                                    ? 'Catch that bright spark before it flies away! Drop a quick line into your Idea Vault 📝✨'
                                    : 'A stray midday idea is worth saving — jot it in one quick sentence before it fades 📝',
                                secondary:
                                  'Tap below to open the quick Idea Box and save it straight to your journal.',
                              }
                            : {
                                primary:
                                  adaptiveTone.tone === 'compassion'
                                    ? 'มีเรื่องหรือไอเดียแวบเข้ามาไหมคะ? ฝากจดไว้บนสมุดแทนได้นะ สมองจะได้ไม่ต้องแบกจำไว้เอง 📝'
                                    : adaptiveTone.tone === 'momentum'
                                    ? 'คว้าไอเดียปิ๊งๆ ที่แวบเข้ามาเก็บไว้ก่อนลืมเลยค่ะ! พิมพ์สั้นๆ ลงคลังไอเดียไว้ต่อยอดกัน 📝✨'
                                    : 'ไอเดียดีๆ มักแวบมาตอนกลางวันแบบไม่ทันตั้งตัว ลองจดเก็บไว้สัก 1 บรรทัดกันลืมไหมคะ 📝',
                                secondary:
                                  'แตะปุ่มด้านล่างเพื่อเปิดช่องจดไอเดียและบันทึกลงสมุดวันนี้ได้ทันทีค่ะ',
                              };
                        }

                        if (id === 'evening_mindful') {
                          const note = getDailyMindfulNote(
                            todayKey,
                            adaptiveTone.tone,
                            chipTick,
                            'evening'
                          );
                          const primary = isEn ? note.quoteEn : note.quoteTh;
                          return {
                            primary,
                            secondary: isEn ? note.tipEn : note.tipTh,
                            category: note.category,
                            gratitudePromptText:
                              note.category === 'gratitude' ? primary : undefined,
                          };
                        }

                        if (id === 'evening_shopping') {
                          return isEn
                            ? {
                                primary:
                                  adaptiveTone.tone === 'compassion'
                                    ? 'Before heading home, need to grab anything small so you can rest fully tonight? 🛒'
                                    : adaptiveTone.tone === 'momentum'
                                    ? 'Quick evening check: anything running low at home — groceries, snacks, or cat treats? 🛒'
                                    : 'Need to pick up any home essentials on your way back this evening? 🛒',
                                secondary:
                                  'Tap below to quickly jot items into your Shopping List so nothing slips your mind.',
                              }
                            : {
                                primary:
                                  adaptiveTone.tone === 'compassion'
                                    ? 'ก่อนเข้าบ้านคืนนี้ มีของใช้หรือของกินที่ต้องแวะซื้อไหมคะ? จดไว้ก่อนจะได้ไม่ต้องคิดซ้ำตอนเหนื่อยนะ 🛒'
                                    : adaptiveTone.tone === 'momentum'
                                    ? 'เช็กของเข้าบ้านเย็นนี้สักนิด: น้ำดื่ม นม ขนม หรือของน้องแมวใกล้หมดหรือยังคะ? 🛒'
                                    : 'เย็นนี้มีของเข้าบ้านหรือของใช้จำเป็นที่ต้องแวะซื้อเพิ่มไหมคะ? 🛒',
                                secondary:
                                  'แตะปุ่มด้านล่างเพื่อเพิ่มลงรายการซื้อของไว้กันลืมได้เลยค่ะ',
                              };
                        }

                        if (id === 'evening_cat') {
                          return getEveningCatReply(moodAwareCtx);
                        }

                        if (id === 'night_gratitude') {
                          const gr = getDailyGratitudePrompt(todayKey, adaptiveTone.tone, chipTick);
                          const primary = isEn ? gr.quoteEn : gr.quoteTh;
                          return {
                            primary,
                            secondary: isEn ? gr.tipEn : gr.tipTh,
                            category: 'gratitude',
                            gratitudePromptText: primary,
                          };
                        }

                        if (id === 'night_healing') {
                          const heal = getNightHealingReply(moodAwareCtx);
                          return {
                            ...heal,
                            category: 'healing',
                          };
                        }

                        if (id === 'night_winddown') {
                          return getNightWinddownReply(moodAwareCtx);
                        }

                        if (id === 'weekend_gratitude') {
                          const { weeklyGratitudeHighlights, weeklyGratitudeSource } =
                            extractWeeklyGratitude(5);
                          const hasItems = weeklyGratitudeHighlights.length > 0;
                          const introTh =
                            adaptiveTone.tone === 'compassion'
                              ? hasItems
                                ? 'แม้สัปดาห์นี้จะมีช่วงที่เหนื่อย แต่เธอก็ยังเก็บเรื่องอุ่นใจไว้ได้ตั้งหลายเรื่องเลยนะ 🙏💗'
                                : 'สัปดาห์นี้ยังไม่มีบันทึก #ขอบคุณ เลย ไม่เป็นไรนะ ลองจดเรื่องเล็กๆ ที่ทำให้ใจชื้นขึ้นสัก 1 ข้อตอนนี้ได้ค่ะ 🙏'
                              : adaptiveTone.tone === 'momentum'
                              ? hasItems
                                ? `ใจฟูมากเลย! นี่คือเรื่องดีๆ ที่เธอจดขอบคุณไว้ตลอดสัปดาห์นี้ (${weeklyGratitudeHighlights.length} เรื่อง) 🙏✨`
                                : 'สัปดาห์นี้พลังดีมาก ลองเก็บ 1 เรื่องที่อยากขอบคุณสัปดาห์นี้ไว้ในสมุดด้วยกันไหมคะ 🙏✨'
                              : hasItems
                              ? `ลองย้อนอ่านเรื่องเล็กๆ ที่เธอขอบคุณไว้ตลอด 7 วันผ่านมากันนะคะ 🙏`
                              : 'สัปดาห์นี้ยังไม่ได้จด #ขอบคุณ ไว้เลย แวะเก็บ 1 เรื่องน่ารักของสัปดาห์นี้ไว้ตอนนี้ได้เลยนะ 🙏';
                          const introEn =
                            adaptiveTone.tone === 'compassion'
                              ? hasItems
                                ? 'Even through tiring moments this week, you still gathered these warm sparks of gratitude 🙏💗'
                                : 'No #Gratitude notes logged this week yet — and that’s okay. Want to save one tiny gentle thing right now? 🙏'
                              : adaptiveTone.tone === 'momentum'
                              ? hasItems
                                ? `How heartwarming! Here are the ${weeklyGratitudeHighlights.length} gratitude notes you collected this week 🙏✨`
                                : 'Such bright energy this week — want to capture one thing you feel grateful for? 🙏✨'
                              : hasItems
                              ? 'Take a cozy pause to revisit the moments you felt grateful for over the past 7 days 🙏'
                              : 'No #Gratitude entries this week yet — save one sweet highlight right now if you like 🙏';
                          return {
                            primary: isEn ? introEn : introTh,
                            secondary: hasItems
                              ? isEn
                                ? weeklyGratitudeSource === 'gratitude'
                                  ? 'Pulled from your #Gratitude notes over the last 7 days.'
                                  : 'Pulled from your bedtime notes over the last 7 days.'
                                : weeklyGratitudeSource === 'gratitude'
                                ? 'ดึงมาจากบันทึกที่ติดแท็ก #ขอบคุณ ในช่วง 7 วันที่ผ่านมาค่ะ'
                                : 'ดึงมาจากบันทึกก่อนนอนในช่วง 7 วันที่ผ่านมาค่ะ'
                              : isEn
                              ? 'Tap below to save a #Gratitude note right into your diary.'
                              : 'แตะปุ่มด้านล่างเพื่อจดเรื่องที่ขอบคุณพร้อมติดแท็ก #ขอบคุณ เก็บไว้ได้เลยค่ะ',
                            category: 'gratitude',
                            weeklyGratitudeHighlights,
                            weeklyGratitudeSource,
                            gratitudePromptText: isEn
                              ? 'One thing I feel grateful for this week...'
                              : 'เรื่องเล็กๆ ที่อยากขอบคุณในสัปดาห์นี้คือ...',
                          };
                        }

                        if (id === 'weekend_rest_idea') {
                          return getWeekendRestIdeaReply(moodAwareCtx);
                        }

                        if (id === 'morning_boost') {
                          return getMorningBoostReply(dynamicCtx);
                        }

                        if (id === 'morning_focus') {
                          const firstAgenda = todayAgendaItems[0];
                          const firstTask = unfinishedTasks[0];
                          const nextGoal = unloggedActiveGoals[0];

                          if (firstAgenda && firstTask) {
                            return isEn
                              ? {
                                  primary: `Your top anchor is "${firstAgenda.title}" (${firstAgenda.time}), plus task "${firstTask.content}" 🎯`,
                                  secondary: nextGoal
                                    ? `Once those feel settled, a tiny step on "${nextGoal.title}" will make today feel complete.`
                                    : 'Focus on just those two first so your morning stays calm and unhurried.',
                                }
                              : {
                                  primary: `เช้านี้มีนัดสำคัญ "${firstAgenda.title}" (${firstAgenda.time}) และงาน "${firstTask.content}" 🎯`,
                                  secondary: nextGoal
                                    ? `พอเคลียร์ช่วงเช้าลงตัวแล้ว ค่อยแวะเก็บเป้าหมาย "${nextGoal.title}" ทีละนิดก็ได้ค่ะ`
                                    : 'โฟกัสแค่ 1–2 เรื่องนี้ก่อนให้จบแบบสบายใจ ไม่ต้องแบกทุกอย่างพร้อมกันนะ',
                                };
                          }
                          if (firstTask) {
                            return isEn
                              ? {
                                  primary: `Start by clearing "${firstTask.content}" while morning energy is fresh 🎯`,
                                  secondary: nextGoal
                                    ? `After that, give "${nextGoal.title}" a gentle 5-minute check-in.`
                                    : 'Finishing one clear task early lifts so much weight off the rest of the day.',
                                }
                              : {
                                  primary: `เริ่มจากจัดการ "${firstTask.content}" ก่อนตอนพลังเช้ายังสดใหม่ดีไหมคะ 🎯`,
                                  secondary: nextGoal
                                    ? `เสร็จแล้วค่อยต่อด้วยเป้าหมาย "${nextGoal.title}" แบบเบาๆ แค่เริ่มก็ได้แต้มใจแล้ว`
                                    : 'เคลียร์เรื่องสำคัญให้จบสัก 1 อย่างตั้งแต่เช้า จะช่วยให้ทั้งวันเบาสบายขึ้นเยอะเลยค่ะ',
                                };
                          }
                          if (nextGoal) {
                            const status = getGoalPeriodStatus(nextGoal, effectiveDailyLogs, todayKey);
                            const remaining = Math.max(
                              0,
                              status.trackingMode === 'cumulative'
                                ? status.todayTarget - status.todayLogged
                                : status.periodTarget - status.periodLogged
                            );
                            const unitSuffix = nextGoal.unit ? ` ${nextGoal.unit}` : '';
                            const miniStep = nextGoal.miniHabitLabel || nextGoal.title;
                            return isEn
                              ? {
                                  primary: `Your schedule is open — start gently with "${nextGoal.title}" 🎯`,
                                  secondary:
                                    remaining > 0
                                      ? `Just ${remaining.toLocaleString('en-US')}${unitSuffix} left for today's pace — try "${miniStep}".`
                                      : `A quick check-in on "${miniStep}" sets a lovely tone for the day.`,
                                }
                              : {
                                  primary: `วันนี้ตารางยังโล่ง ลองเริ่มเบาๆ จากเป้าหมาย "${nextGoal.title}" ก่อนดีไหมคะ 🎯`,
                                  secondary:
                                    remaining > 0
                                      ? `เหลืออีก ${remaining.toLocaleString('th-TH')}${unitSuffix} ลองเริ่มจาก "${miniStep}" ก่อนได้เลยค่ะ`
                                      : `เช็กอินเล็กๆ กับ "${miniStep}" จะช่วยให้เช้านี้เริ่มต้นอย่างสบายใจเลย`,
                                };
                          }
                          return isEn
                            ? {
                                primary: 'Your morning looks wonderfully clear! Choose just 1 gentle intention 🌿',
                                secondary:
                                  'Maybe a calm cup of water, a short walk, or jotting down 1 thing you want to enjoy today.',
                              }
                            : {
                                primary: 'เช้านี้ตารางโล่งสบายมากเลยค่ะ ลองเลือกโฟกัสเล็กๆ แค่ 1 อย่างที่อยากทำให้ตัวเองนะ 🌿',
                                secondary:
                                  'อาจจะเป็นดื่มน้ำให้สดชื่น เก็บโต๊ะทำงานเบาๆ หรือจดสิ่งที่อยากทำวันนี้ไว้สัก 1 ข้อค่ะ',
                              };
                        }

                        if (id === 'midday_lunch') {
                          const mealSourceEntries =
                            allEntries && allEntries.length > 0 ? allEntries : todayEntries;
                          return getLunchPromptReply({
                            entries: mealSourceEntries,
                            todayKey,
                            yesterdayKey,
                            tick: chipTick,
                            isEn,
                            weather: activeWeatherSnapshot,
                            unlockedCats,
                          });
                        }

                        if (id === 'midday_breathe') {
                          return getMiddayBreatheReply(dynamicCtx);
                        }

                        if (id === 'evening_unplug') {
                          return getEveningUnplugReply(dynamicCtx);
                        }

                        if (id === 'night_good_things') {
                          return getNightGoodThingsReply(dynamicCtx);
                        }

                        if (id === 'spending') {
                          const todayTxs = (transactions || []).filter((tx) => tx.date === todayKey);
                          const todayExpenses = todayTxs.filter((tx) => tx.type === 'expense');
                          const totalExpense = todayExpenses.reduce(
                            (sum, tx) => sum + (Number(tx.amount) || 0),
                            0
                          );
                          const todayIncome = todayTxs
                            .filter((tx) => tx.type === 'income')
                            .reduce((sum, tx) => sum + (Number(tx.amount) || 0), 0);
                          const dailyLimit =
                            budgetSettings?.enabled &&
                            typeof budgetSettings.dailyLimit === 'number' &&
                            budgetSettings.dailyLimit > 0
                              ? budgetSettings.dailyLimit
                              : undefined;
                          const fmt = (n: number) =>
                            n.toLocaleString(isEn ? 'en-US' : 'th-TH', {
                              maximumFractionDigits: 0,
                            });

                          if (todayExpenses.length === 0) {
                            return isEn
                              ? {
                                  primary: `No expenses recorded yet today${
                                    todayIncome > 0 ? ` (income logged: ฿${fmt(todayIncome)})` : ''
                                  } 🌿`,
                                  secondary: dailyLimit
                                    ? `Your daily budget is ฿${fmt(dailyLimit)} — a calm day for your wallet.`
                                    : 'If you had meals, coffee, or transit today, you can log them anytime via the quick tool below.',
                                }
                              : {
                                  primary: `วันนี้ยังไม่มีรายจ่ายที่บันทึกไว้เลยค่ะ${
                                    todayIncome > 0 ? ` (มีรายรับ ฿${fmt(todayIncome)})` : ''
                                  } 🌿`,
                                  secondary: dailyLimit
                                    ? `งบรายวันของคุณตั้งไว้ที่ ฿${fmt(dailyLimit)} ยังเหลือเต็มกระเป๋าเลยค่ะ`
                                    : 'ถ้าวันนี้มีค่าอาหาร กาแฟ หรือเดินทาง แวะจดสั้นๆ ด้านล่างเก็บไว้ได้เลยนะ',
                                };
                          }

                          const budgetNoteTh = dailyLimit
                            ? totalExpense <= dailyLimit
                              ? `ยังอยู่ในงบรายวัน ฿${fmt(dailyLimit)} เหลืออีก ฿${fmt(
                                  Math.max(0, dailyLimit - totalExpense)
                                )} ค่ะ`
                              : `เกินงบรายวัน ฿${fmt(dailyLimit)} มา ฿${fmt(
                                  totalExpense - dailyLimit
                                )} พรุ่งนี้ค่อยๆ ปรับจังหวะกันเบาๆ นะ`
                            : 'จดไว้ครบแบบนี้ช่วยให้เห็นภาพการใช้เงินแต่ละวันชัดขึ้นมากเลยค่ะ';
                          const budgetNoteEn = dailyLimit
                            ? totalExpense <= dailyLimit
                              ? `Still within your ฿${fmt(dailyLimit)} daily budget (฿${fmt(
                                  Math.max(0, dailyLimit - totalExpense)
                                )} left).`
                              : `฿${fmt(totalExpense - dailyLimit)} above your ฿${fmt(
                                  dailyLimit
                                )} daily limit — no stress, just pace gently tomorrow.`
                            : 'Keeping track like this gives you calm clarity over your day.';

                          return isEn
                            ? {
                                primary: `Today's spending is ฿${fmt(totalExpense)} across ${
                                  todayExpenses.length
                                } ${todayExpenses.length === 1 ? 'item' : 'items'}.`,
                                secondary: budgetNoteEn,
                              }
                            : {
                                primary: `วันนี้ใช้จ่ายไปแล้ว ฿${fmt(totalExpense)} (${todayExpenses.length} รายการ)`,
                                secondary: budgetNoteTh,
                              };
                        }

                        if (id === 'weekly') {
                          const baseDate = getLogicalTodayDate(customDayStart);
                          let loggedDays = 0;
                          let goalCheckins = 0;
                          const moodScores: number[] = [];
                          const weekKeys = new Set<string>();

                          for (let i = 0; i < 7; i += 1) {
                            const d = new Date(baseDate);
                            d.setDate(d.getDate() - i);
                            const key = formatLocalDateKey(d);
                            weekKeys.add(key);
                            const log = effectiveDailyLogs[key];
                            if (!log) continue;
                            const gpValues = Object.values(log.goalProgress || {}).filter(
                              (v) => typeof v === 'number' && v > 0
                            );
                            goalCheckins += gpValues.length;
                            if (typeof log.moodScore === 'number') {
                              moodScores.push(log.moodScore);
                            }
                            if (
                              typeof log.moodScore === 'number' ||
                              log.restDay ||
                              gpValues.length > 0 ||
                              Boolean(log.tarotDraw)
                            ) {
                              loggedDays += 1;
                            }
                          }

                          const sourceEntries = allEntries && allEntries.length > 0 ? allEntries : todayEntries;
                          const weeklyEntries = sourceEntries.filter((e) => weekKeys.has(e.date));
                          const weeklyNotes = weeklyEntries.length;
                          const avgMoodScore =
                            moodScores.length > 0
                              ? (Math.min(
                                  5,
                                  Math.max(
                                    1,
                                    Math.round(
                                      moodScores.reduce((a, b) => a + b, 0) / moodScores.length
                                    )
                                  )
                                ) as 1 | 2 | 3 | 4 | 5)
                              : null;
                          const moodSummaryTh = avgMoodScore
                            ? `อารมณ์ส่วนใหญ่ช่วงนี้อยู่ในโทน "${MOOD_META[avgMoodScore].emoji} ${MOOD_META[avgMoodScore].labelTh}"`
                            : 'สัปดาห์นี้ยังไม่ได้เช็กอินอารมณ์ ลองแตะเลือกอารมณ์ด้านล่างได้นะ';
                          const moodSummaryEn = avgMoodScore
                            ? `Your overall mood this week leaned "${MOOD_META[avgMoodScore].emoji} ${MOOD_META[avgMoodScore].labelEn}".`
                            : 'No mood check-ins logged this week yet — tap one below anytime.';

                          // Extract Gratitude Highlights (#ขอบคุณ / gratitude tag, or bedtime notes fallback)
                          const cleanHighlightSnippet = (raw: string): string => {
                            const stripped = raw
                              .replace(/<[^>]*>/g, ' ')
                              .replace(/^\s*(?:🙏|🌙|✨)?\s*(?:\[[^\]]+\]\s*)?/, '')
                              .replace(/#ขอบคุณ|#gratitude/gi, '')
                              .replace(/\s+/g, ' ')
                              .trim();
                            if (!stripped) return '';
                            return stripped.length > 78 ? `${stripped.slice(0, 77).trim()}…` : stripped;
                          };

                          const taggedGratitudeEntries = weeklyEntries.filter((e) => {
                            const hasTag = (e.tags || []).some((t) =>
                              /^(?:#)?(?:ขอบคุณ|gratitude|thankful)$/i.test(t.trim())
                            );
                            const hasInlineTag = /#ขอบคุณ|#gratitude/i.test(e.content || '');
                            const hasPrayerPrefix = /^\s*🙏/.test(e.content || '');
                            return hasTag || hasInlineTag || hasPrayerPrefix;
                          });

                          const bedtimeFallbackEntries = weeklyEntries.filter((e) => {
                            const hasBedtimeTag = (e.tags || []).some((t) =>
                              /^(?:บันทึกก่อนนอน|bedtime)/i.test(t.trim())
                            );
                            const hasBedtimePrefix = /^\s*(?:\[ช่วงก่อนนอน|\[Bedtime)/i.test(
                              e.content || ''
                            );
                            return hasBedtimeTag || hasBedtimePrefix;
                          });

                          const highlightSourceList =
                            taggedGratitudeEntries.length > 0
                              ? taggedGratitudeEntries
                              : bedtimeFallbackEntries;
                          const weeklyGratitudeSource: 'gratitude' | 'bedtime' | 'none' =
                            taggedGratitudeEntries.length > 0
                              ? 'gratitude'
                              : bedtimeFallbackEntries.length > 0
                              ? 'bedtime'
                              : 'none';
                          const weeklyGratitudeHighlights = Array.from(
                            new Set(
                              [...highlightSourceList]
                                .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
                                .map((e) => cleanHighlightSnippet(e.content || ''))
                                .filter(Boolean)
                            )
                          ).slice(0, 3);

                          const nextWeekAff = getNextWeekAffirmation(todayKey, adaptiveTone.tone);
                          const nextWeekAffirmation = isEn
                            ? nextWeekAff.quoteEn
                            : nextWeekAff.quoteTh;

                          return isEn
                            ? {
                                primary: `In the last 7 days, you checked in on ${loggedDays}/7 days with ${goalCheckins} goal check-ins and ${weeklyNotes} journal notes.`,
                                secondary: moodSummaryEn,
                                weeklyGratitudeHighlights,
                                weeklyGratitudeSource,
                                nextWeekAffirmation,
                              }
                            : {
                                primary: `7 วันที่ผ่านมา คุณเข้ามาดูแลตัวเอง ${loggedDays}/7 วัน · เช็กอินเป้าหมาย ${goalCheckins} ครั้ง · บันทึก ${weeklyNotes} เรื่อง`,
                                secondary: moodSummaryTh,
                                weeklyGratitudeHighlights,
                                weeklyGratitudeSource,
                                nextWeekAffirmation,
                              };
                        }

                        // 'weekend_plan'
                        const nextWeekKeys = new Set<string>();
                        const baseNext = getLogicalTodayDate(customDayStart);
                        for (let i = 1; i <= 7; i += 1) {
                          const d = new Date(baseNext);
                          d.setDate(d.getDate() + i);
                          nextWeekKeys.add(formatLocalDateKey(d));
                        }
                        const upcomingCalCount = calendarEvents.filter((ev) =>
                          nextWeekKeys.has(ev.date)
                        ).length;
                        const upcomingTasksCount = (allEntries || []).filter(
                          (e) =>
                            nextWeekKeys.has(e.date) &&
                            (e.type === 'task' || e.type === 'priority' || e.type === 'event') &&
                            e.status !== 'canceled'
                        ).length;
                        const totalUpcoming = upcomingCalCount + upcomingTasksCount;

                        return isEn
                          ? {
                              primary:
                                totalUpcoming > 0
                                  ? `Next week has ${totalUpcoming} scheduled item${totalUpcoming > 1 ? 's' : ''} and ${activeGoals.length} active goal${activeGoals.length === 1 ? '' : 's'} 📋`
                                  : `Next week is wide open with ${activeGoals.length} active goal${activeGoals.length === 1 ? '' : 's'} ready to pace gently 📋`,
                              secondary:
                                'Pick 1–2 top priorities for Monday, prep any essentials tonight, and leave breathing room for rest.',
                            }
                          : {
                              primary:
                                totalUpcoming > 0
                                  ? `สัปดาห์หน้ามีแผนและนัดหมายรออยู่ ${totalUpcoming} รายการ พร้อมเป้าหมายที่ดูแลอยู่ ${activeGoals.length} ข้อ 📋`
                                  : `สัปดาห์หน้าตารางยังโล่งสบายเลยค่ะ มีเป้าหมายที่ดูแลอยู่ ${activeGoals.length} ข้อให้ค่อยๆ จัดจังหวะ 📋`,
                              secondary:
                                'ลองเลือกเรื่องสำคัญของวันจันทร์ไว้แค่ 1–2 อย่าง เตรียมของใช้ล่วงหน้า และเผื่อเวลาพักผ่อนไว้ให้ตัวเองด้วยนะคะ',
                            };
                      };

                      const activeChipMeta = activeQuickPromptId
                        ? quickPromptChips.find((c) => c.id === activeQuickPromptId)
                        : null;
                      const activeReply = activeChipMeta
                        ? computeQuickPromptReply(activeChipMeta.id)
                        : null;

                      return (
                        <div className="mt-2.5 pt-2.5 border-t border-[#E5D4C1]/70 dark:border-white/10 space-y-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {quickPromptChips.map((chip) => {
                              const isSelected = activeQuickPromptId === chip.id;
                              return (
                                <button
                                  key={chip.id}
                                  type="button"
                                  onClick={() => {
                                    if (chip.cyclable) {
                                      if (activeQuickPromptId === chip.id) {
                                        setQuickPromptTicks((prev) => ({
                                          ...prev,
                                          [chip.id]: (prev[chip.id] || 0) + 1,
                                        }));
                                      } else {
                                        setActiveQuickPromptId(chip.id);
                                      }
                                    } else {
                                      setActiveQuickPromptId((prev) =>
                                        prev === chip.id ? null : chip.id
                                      );
                                    }
                                  }}
                                  className={`max-w-full min-h-[32px] px-2.5 sm:px-3 py-1 rounded-full border text-[11px] sm:text-xs font-medium inline-flex items-center gap-1.5 leading-tight transition-all active:scale-[0.97] ${
                                    isSelected
                                      ? 'bg-[#2F6B4F] border-[#2F6B4F] text-white shadow-2xs'
                                      : 'bg-white/90 dark:bg-white/[0.06] border-[#E5D4C1] dark:border-[#4A3B30] text-[#5C4533] dark:text-[#DFCFC0] hover:border-[#2F6B4F]/60 hover:bg-[#F3FAF5] dark:hover:bg-[#192A21]'
                                  }`}
                                >
                                  <span className="shrink-0" aria-hidden="true">
                                    {chip.emoji}
                                  </span>
                                  <span className="truncate">
                                    {isEn ? chip.labelEn : chip.labelTh}
                                  </span>
                                </button>
                              );
                            })}
                          </div>

                          {activeReply && activeChipMeta && (
                            <div className="rounded-xl bg-white/90 dark:bg-[#1A1512] border border-[#2F6B4F]/25 dark:border-[#7AC49D]/25 px-3 py-2.5 space-y-1.5 shadow-2xs transition-all">
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  {activeReply.category ? (() => {
                                    const catMeta = MINDFUL_CATEGORY_META[activeReply.category];
                                    return (
                                      <span
                                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-semibold leading-tight shrink-0 ${catMeta.badgeClass}`}
                                      >
                                        <span aria-hidden="true">{catMeta.emoji}</span>
                                        <span>{isEn ? catMeta.labelEn : catMeta.labelTh}</span>
                                      </span>
                                    );
                                  })() : (
                                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2F6B4F] dark:text-[#86CEA6] min-w-0 truncate">
                                      <span aria-hidden="true">{activeChipMeta.emoji}</span>
                                      <span className="truncate">
                                        {isEn ? activeChipMeta.labelEn : activeChipMeta.labelTh}
                                      </span>
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-1 shrink-0">
                                  {activeChipMeta.cyclable && (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        setQuickPromptTicks((prev) => ({
                                          ...prev,
                                          [activeChipMeta.id]: (prev[activeChipMeta.id] || 0) + 1,
                                        }));
                                      }}
                                      aria-label={
                                        activeChipMeta.id === 'midday_lunch'
                                          ? isEn
                                            ? 'Shuffle another menu'
                                            : 'สุ่มเมนูอื่น'
                                          : activeChipMeta.id === 'weekend_rest_idea'
                                          ? isEn
                                            ? 'Another weekend idea'
                                            : 'สุ่มไอเดียอื่น'
                                          : isEn
                                          ? 'Get another answer'
                                          : 'ขอคำตอบใหม่'
                                      }
                                      className="h-6 px-2 rounded-lg inline-flex items-center gap-1 text-[11px] font-medium text-[#2F6B4F] dark:text-[#86CEA6] bg-[#2F6B4F]/8 dark:bg-[#7AC49D]/12 hover:bg-[#2F6B4F]/15 dark:hover:bg-[#7AC49D]/20 transition-colors active:scale-95 whitespace-nowrap"
                                    >
                                      <RefreshCw className="w-3 h-3 shrink-0" />
                                      <span>
                                        {activeChipMeta.id === 'midday_lunch'
                                          ? isEn
                                            ? 'Another menu'
                                            : 'สุ่มเมนูอื่น'
                                          : activeChipMeta.id === 'weekend_rest_idea'
                                          ? isEn
                                            ? 'Another idea'
                                            : 'สุ่มไอเดียอื่น'
                                          : isEn
                                          ? 'New reply'
                                          : 'ขอคำตอบใหม่'}
                                      </span>
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => setActiveQuickPromptId(null)}
                                    aria-label={isEn ? 'Close quick answer' : 'ปิดคำตอบสั้น'}
                                    className="w-6 h-6 rounded-lg flex items-center justify-center text-[#8A705B] hover:text-[#4A3525] dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors shrink-0"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                              <p className="text-xs sm:text-[13px] font-semibold text-[#3C2C1F] dark:text-[#F4ECE4] leading-snug break-words">
                                {activeReply.primary}
                              </p>
                              <p className="text-[11px] sm:text-xs text-[#6B5442] dark:text-[#CFC0B2] leading-relaxed break-words">
                                {activeReply.secondary}
                              </p>

                              {(activeChipMeta.id === 'weekly' ||
                                activeChipMeta.id === 'weekend_gratitude') && (
                                <div className="pt-1.5 space-y-2 border-t border-[#E5D4C1]/60 dark:border-white/10">
                                  <div className="space-y-1">
                                    <div className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 flex items-center gap-1">
                                      <span aria-hidden="true">🙏</span>
                                      <span>
                                        {isEn
                                          ? 'Gratitude Highlights This Week'
                                          : 'เรื่องที่ขอบคุณในสัปดาห์นี้'}
                                      </span>
                                    </div>
                                    {activeReply.weeklyGratitudeHighlights &&
                                    activeReply.weeklyGratitudeHighlights.length > 0 ? (
                                      <ul className="space-y-1 pl-1">
                                        {activeReply.weeklyGratitudeHighlights.map((item, idx) => (
                                          <li
                                            key={idx}
                                            className="text-[11px] sm:text-xs text-[#4A3525] dark:text-[#E7DDD3] leading-snug flex items-start gap-1.5"
                                          >
                                            <span
                                              className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5"
                                              aria-hidden="true"
                                            >
                                              •
                                            </span>
                                            <span className="break-words">{item}</span>
                                          </li>
                                        ))}
                                      </ul>
                                    ) : (
                                      <p className="text-[11px] text-[#7A6452] dark:text-[#B8A798] leading-relaxed">
                                        {isEn
                                          ? 'No #Gratitude or bedtime notes logged this week yet — tap "Bedtime Gratitude" at night to collect warm moments here.'
                                          : 'สัปดาห์นี้ยังไม่มีบันทึก #ขอบคุณ หรือบันทึกก่อนนอน ลองแวะจดเรื่องดีๆ ก่อนนอนไว้เก็บเป็นพลังใจสัปดาห์หน้ากันนะ'}
                                      </p>
                                    )}
                                  </div>

                                  {activeReply.nextWeekAffirmation && (
                                    <div className="rounded-lg bg-amber-50/80 dark:bg-amber-500/10 border border-amber-400/30 px-2.5 py-2 space-y-0.5">
                                      <div className="text-[10px] font-semibold text-amber-800 dark:text-amber-300 flex items-center gap-1">
                                        <span aria-hidden="true">✨</span>
                                        <span>
                                          {isEn
                                            ? 'Affirmation for Next Week'
                                            : 'Affirmation สำหรับสัปดาห์หน้า'}
                                        </span>
                                      </div>
                                      <p className="text-[11px] sm:text-xs font-medium text-[#4A3525] dark:text-[#F4ECE4] leading-snug break-words">
                                        {activeReply.nextWeekAffirmation}
                                      </p>
                                    </div>
                                  )}
                                </div>
                              )}

                              {activeReply.gratitudePromptText && (
                                <div className="pt-1">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.preventDefault();
                                      e.stopPropagation();
                                      handleOpenGratitudeComposer(
                                        activeReply.gratitudePromptText || activeReply.primary
                                      );
                                    }}
                                    className="min-h-[32px] px-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-500/35 text-emerald-800 dark:text-emerald-200 hover:bg-emerald-100/80 dark:hover:bg-emerald-900/50 text-[11px] sm:text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors active:scale-[0.98]"
                                  >
                                    <PenLine className="w-3.5 h-3.5 shrink-0" />
                                    <span>
                                      {isEn ? 'Save to Diary (#Gratitude)' : 'จดเก็บไว้ (#ขอบคุณ)'}
                                    </span>
                                  </button>
                                </div>
                              )}

                              {activeChipMeta.id === 'morning_tarot' && (
                                <div className="pt-1">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.preventDefault();
                                      e.stopPropagation();
                                      setMorningTab('tarot');
                                      setOpenQuickPanel('global-tarot');
                                    }}
                                    className="min-h-[32px] px-3 rounded-xl bg-purple-50 dark:bg-purple-950/40 border border-purple-400/35 text-purple-800 dark:text-purple-200 hover:bg-purple-100/80 dark:hover:bg-purple-900/50 text-[11px] sm:text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors active:scale-[0.98]"
                                  >
                                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                                    <span>
                                      {todayLog.tarotDraw
                                        ? isEn
                                          ? "View today's card"
                                          : 'ดูไพ่ประจำวันนี้'
                                        : isEn
                                        ? 'Open Daily Tarot'
                                        : 'เปิดไพ่รับวันใหม่'}
                                    </span>
                                  </button>
                                </div>
                              )}

                              {activeChipMeta.id === 'midday_breathe' && onOpenFocusTimer && (
                                <div className="pt-1">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.preventDefault();
                                      e.stopPropagation();
                                      onOpenFocusTimer({
                                        durationMinutes: 2,
                                        mode: 'countdown',
                                      });
                                    }}
                                    className="min-h-[32px] px-3 rounded-xl bg-[#EAF4EE] dark:bg-[#193024] border border-[#2F6B4F]/30 dark:border-[#7AC49D]/30 text-[#23543D] dark:text-[#98D9B6] hover:bg-[#DEF0E5] dark:hover:bg-[#1F3A2C] text-[11px] sm:text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors active:scale-[0.98]"
                                  >
                                    <Clock className="w-3.5 h-3.5 shrink-0" />
                                    <span>{isEn ? 'Start 2-min calm timer' : 'จับเวลาพักใจ'}</span>
                                    <span className="font-mono-num text-[10px] opacity-80">
                                      02:00
                                    </span>
                                  </button>
                                </div>
                              )}

                              {activeChipMeta.id === 'midday_focus_10' && onOpenFocusTimer && (
                                <div className="pt-1">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.preventDefault();
                                      e.stopPropagation();
                                      onOpenFocusTimer({
                                        durationMinutes: 10,
                                        mode: 'countdown',
                                      });
                                    }}
                                    className="min-h-[32px] px-3 rounded-xl bg-[#EAF4EE] dark:bg-[#193024] border border-[#2F6B4F]/30 dark:border-[#7AC49D]/30 text-[#23543D] dark:text-[#98D9B6] hover:bg-[#DEF0E5] dark:hover:bg-[#1F3A2C] text-[11px] sm:text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors active:scale-[0.98]"
                                  >
                                    <Clock className="w-3.5 h-3.5 shrink-0" />
                                    <span>
                                      {isEn ? 'Start 10-min Focus Timer' : 'เปิด Focus Timer 10 นาที'}
                                    </span>
                                    <span className="font-mono-num text-[10px] opacity-80">
                                      10:00
                                    </span>
                                  </button>
                                </div>
                              )}

                              {activeChipMeta.id === 'midday_idea' && (
                                <div className="pt-1">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.preventDefault();
                                      e.stopPropagation();
                                      setMiddayMode('idea');
                                      setOpenQuickPanel('midday-idea');
                                    }}
                                    className="min-h-[32px] px-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-400/35 text-amber-800 dark:text-amber-200 hover:bg-amber-100/80 dark:hover:bg-amber-900/50 text-[11px] sm:text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors active:scale-[0.98]"
                                  >
                                    <Lightbulb className="w-3.5 h-3.5 shrink-0" />
                                    <span>{isEn ? 'Open Idea Box' : 'เปิดช่องจดไอเดีย'}</span>
                                  </button>
                                </div>
                              )}

                              {activeChipMeta.id === 'evening_shopping' && (
                                <div className="pt-1">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.preventDefault();
                                      e.stopPropagation();
                                      setOpenQuickPanel('evening-shopping');
                                    }}
                                    className="min-h-[32px] px-3 rounded-xl bg-[#EAF4EE] dark:bg-[#193024] border border-[#2F6B4F]/30 dark:border-[#7AC49D]/30 text-[#23543D] dark:text-[#98D9B6] hover:bg-[#DEF0E5] dark:hover:bg-[#1F3A2C] text-[11px] sm:text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors active:scale-[0.98]"
                                  >
                                    <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
                                    <span>
                                      {isEn ? 'Add to Shopping List' : 'เพิ่มลงรายการซื้อของ'}
                                    </span>
                                  </button>
                                </div>
                              )}

                              {activeChipMeta.id === 'evening_cat' && onVisitCatHouse && (
                                <div className="pt-1">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.preventDefault();
                                      e.stopPropagation();
                                      onVisitCatHouse();
                                    }}
                                    className="min-h-[32px] px-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-400/35 text-rose-800 dark:text-rose-200 hover:bg-rose-100/80 dark:hover:bg-rose-900/50 text-[11px] sm:text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors active:scale-[0.98]"
                                  >
                                    <Heart className="w-3.5 h-3.5 shrink-0" />
                                    <span>{isEn ? 'Visit Cat House' : 'ไปห้องน้องแมว'}</span>
                                  </button>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })()}

                    {/* Inline Quick Story / Gratitude Note Composer */}
                    {periodStoryOpen && (
                      <div className="mt-3 pt-2.5 border-t border-[#E5D4C1]/70 dark:border-white/10 space-y-2">
                        {periodStoryGratitudePrompt && (
                          <div className="rounded-xl bg-emerald-50/85 dark:bg-emerald-950/40 border border-emerald-500/25 px-3 py-2 space-y-0.5">
                            <div className="text-[10px] sm:text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 flex items-center gap-1">
                              <span aria-hidden="true">🙏</span>
                              <span>
                                {isEn
                                  ? 'Gratitude Note · Auto-tagged #Gratitude'
                                  : 'บันทึกขอบคุณ · ติดแท็ก #ขอบคุณ อัตโนมัติ'}
                              </span>
                            </div>
                            <p className="text-[11px] text-[#4A3525] dark:text-[#E5DDD4] leading-snug break-words">
                              {periodStoryGratitudePrompt}
                            </p>
                          </div>
                        )}
                        <textarea
                          ref={periodStoryInputRef}
                          rows={2}
                          value={periodStoryDraft}
                          onChange={(e) => setPeriodStoryDraft(e.target.value)}
                          placeholder={
                            periodStoryGratitudePrompt
                              ? isEn
                                ? 'Write one thing you feel grateful for tonight...'
                                : 'พิมพ์เรื่องเล็กๆ ที่อยากขอบคุณวันนี้เก็บไว้ได้เลยนะคะ...'
                              : effectivePeriodMoodScore && effectivePeriodMoodScore <= 2
                              ? isEn
                                ? 'Let out whatever is on your mind right now...'
                                : 'มีเรื่องอะไรที่ทำให้เหนื่อยหรือกังวล ลองพิมพ์ระบายสั้นๆ ตรงนี้ได้เลยนะคะ...'
                              : effectivePeriodMoodScore && effectivePeriodMoodScore >= 4
                              ? isEn
                                ? 'What made you smile during this part of your day?'
                                : 'มีเรื่องดีๆ อะไรที่ทำให้ยิ้มได้ในช่วงนี้ จดเก็บไว้เป็นพลังใจได้เลยค่ะ...'
                              : isEn
                              ? 'Jot down a quick note from this moment...'
                              : 'จดบันทึกเรื่องราวสั้นๆ ของช่วงเวลานี้เก็บไว้ได้เลยค่ะ...'
                          }
                          className="w-full rounded-xl bg-white dark:bg-[#141C18] border border-[#DFD2C0] dark:border-white/15 px-3 py-2 text-xs sm:text-sm text-[#1F2A24] dark:text-[#F4F6F3] placeholder:text-[#8E8173] focus:outline-none focus:ring-2 focus:ring-[#2F6B4F]/40 resize-none"
                        />
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onJumpToPlanner();
                            }}
                            className="text-xs font-semibold text-[#2F6B4F] dark:text-[#86CEA6] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
                          >
                            <BookOpen className="w-3.5 h-3.5 shrink-0" />
                            <span>{isEn ? 'Open Diary →' : 'เปิดสมุดบันทึก →'}</span>
                          </button>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setPeriodStoryOpen(false);
                                setPeriodStoryGratitudePrompt(null);
                              }}
                              className="min-h-[34px] px-3 rounded-xl text-xs font-medium text-[#7A5E48] dark:text-[#C8B7A6] hover:bg-black/5 dark:hover:bg-white/10 transition-colors whitespace-nowrap"
                            >
                              {isEn ? 'Cancel' : 'ยกเลิก'}
                            </button>
                            <button
                              type="button"
                              onClick={handleSavePeriodStoryNote}
                              disabled={!periodStoryDraft.trim()}
                              className="min-h-[34px] px-3.5 rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] disabled:opacity-45 text-white text-xs font-semibold transition-colors whitespace-nowrap"
                            >
                              {periodStoryGratitudePrompt
                                ? isEn
                                  ? 'Save (#Gratitude)'
                                  : 'จดเก็บไว้ (#ขอบคุณ)'
                                : isEn
                                ? 'Save note'
                                : 'บันทึกเรื่องราว'}
                            </button>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Compact Period Mood Check-in Bar (1–5) + Previous Periods Summary Trail */}
                    <div
                      ref={periodMoodBarRef}
                      className="mt-3 pt-2.5 border-t border-[#E5D4C1]/70 dark:border-white/10 space-y-2 scroll-mt-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                        <span className="text-[11px] sm:text-xs font-semibold text-[#5E4A39] dark:text-[#D5C3B3]">
                          {isEn
                            ? `Mood check-in · ${PERIOD_SHORT_LABELS[period].en}`
                            : `เช็กอินอารมณ์ช่วง${PERIOD_SHORT_LABELS[period].th}`}
                        </span>
                        {loggedPeriodMoodTrail.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1 text-[11px] font-medium text-[#6B5A49] dark:text-[#C8B7A6]">
                            {loggedPeriodMoodTrail.map((item, idx) => {
                              const isCurrentSlot = item.slot === period;
                              const label = isEn
                                ? PERIOD_SHORT_LABELS[item.slot].en
                                : PERIOD_SHORT_LABELS[item.slot].th;
                              return (
                                <React.Fragment key={item.slot}>
                                  {idx > 0 && (
                                    <span className="opacity-50" aria-hidden="true">
                                      →
                                    </span>
                                  )}
                                  <span
                                    className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 whitespace-nowrap ${
                                      isCurrentSlot
                                        ? 'bg-[#EAF4EE] dark:bg-[#193024] text-[#23543D] dark:text-[#98D9B6] font-bold'
                                        : 'bg-white/70 dark:bg-white/5'
                                    }`}
                                  >
                                    <span>{label}</span>
                                    <span aria-hidden="true">{MOOD_META[item.entry.score].emoji}</span>
                                    <span>
                                      {isEn
                                        ? MOOD_META[item.entry.score].labelEn
                                        : MOOD_META[item.entry.score].labelTh}
                                    </span>
                                  </span>
                                </React.Fragment>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      <div className="grid grid-cols-5 gap-1">
                        {MOOD_LEVELS.map((meta) => {
                          const score = meta.score;
                          const isSelectedForPeriod =
                            (currentPeriodMoodEntry?.score ??
                              (period === liveCurrentPeriod ? todayLog.moodScore : undefined)) ===
                            score;
                          return (
                            <button
                              key={score}
                              type="button"
                              onClick={() => handleSelectPeriodMood(score)}
                              title={isEn ? meta.labelEn : meta.labelTh}
                              aria-label={isEn ? meta.labelEn : meta.labelTh}
                              aria-pressed={isSelectedForPeriod}
                              className={`min-h-[54px] px-0.5 py-1.5 rounded-xl border-2 flex flex-col items-center justify-center gap-0.5 transition-all ${
                                isSelectedForPeriod
                                  ? 'shadow-2xs'
                                  : 'bg-white/85 dark:bg-[#19221D] border-[#E5D4C1]/85 dark:border-white/12 text-[#5E4A39] dark:text-[#D5C3B3] hover:border-[#2F6B4F]/50'
                              }`}
                              style={
                                isSelectedForPeriod
                                  ? {
                                      borderColor: meta.colorHex,
                                      backgroundColor: meta.bgTintHex,
                                    }
                                  : undefined
                              }
                            >
                              <span className="text-lg leading-none" aria-hidden="true">
                                {meta.emoji}
                              </span>
                              <span className="text-[11px] font-semibold leading-tight text-center whitespace-nowrap">
                                {isEn ? meta.labelEn : meta.labelTh}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {/* Compact Family Care Alert (when another family member is on Rest Day or stressed/tired today) */}
                <FamilyCareCompactCard
                  familyRoom={familyRoom}
                  currentFamilyUid={currentFamilyUid}
                  todayKey={todayKey}
                  language={language}
                  onSendFamilyCheer={onSendFamilyCheer}
                />

                {/* Morning Last Night's Sleep Collapsible Accordion (Step 3 in Morning: directly above Weather) */}
                {period === 'morning' && (!todayLog.restDay || showExtraRestTools) && (() => {
                  const wakeFeelingObj = wakeFeeling
                    ? WAKE_FEELING_OPTIONS.find((o) => o.id === wakeFeeling)
                    : undefined;
                  return (
                    <div className="rounded-2xl bg-[#FFFDF9] dark:bg-white/5 border border-[#E5D4C1]/80 dark:border-white/10 overflow-hidden">
                      <button
                        type="button"
                        onClick={() => setSleepCardExpanded((prev) => !prev)}
                        aria-expanded={sleepCardExpanded}
                        className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left text-xs hover:bg-black/[0.02] dark:hover:bg-white/[0.03] transition-colors"
                      >
                        {trackSleepEnabled !== false ? (
                          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 min-w-0">
                            <Moon className="w-4 h-4 text-[var(--accent)] shrink-0" />
                            {actualSleepMins !== null && actualSleepMins > 0 ? (
                              <>
                                <span className="font-mono-num font-bold text-[#4A3525] dark:text-[#F4ECE4] whitespace-nowrap">
                                  {formatSleepDuration(actualSleepMins, isEn)}
                                </span>
                                <span className="text-black/25 dark:text-white/25" aria-hidden="true">·</span>
                                <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border whitespace-nowrap ${sleepBadgeStyle}`}>
                                  {sleepQualityLabel}
                                </span>
                              </>
                            ) : (
                              <span className="text-xs font-medium text-[#7A5E48] dark:text-[#C8B7A6]">
                                {isEn ? 'Sleep not logged yet' : 'ยังไม่ได้บันทึกเวลานอน'}
                              </span>
                            )}
                            {wakeFeelingObj && (
                              <span className="text-[11px] text-[#7A5E48] dark:text-[#C8B7A6] whitespace-nowrap">
                                · {wakeFeelingObj.emoji}{' '}
                                {isEn ? wakeFeelingObj.labelEn : wakeFeelingObj.labelTh}
                              </span>
                            )}
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5 text-xs font-medium text-[#7A5E48] dark:text-[#C8B7A6] min-w-0">
                            <Sun className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                            <span>
                              {wakeFeelingObj
                                ? `${wakeFeelingObj.emoji} ${isEn ? wakeFeelingObj.labelEn : wakeFeelingObj.labelTh}`
                                : isEn
                                ? 'How do you feel this morning?'
                                : 'ตื่นเช้านี้รู้สึกเป็นยังไงบ้าง?'}
                            </span>
                          </div>
                        )}
                        {sleepCardExpanded ? (
                          <ChevronUp className="w-4 h-4 text-[#7A5E48] dark:text-[#C8B7A6] shrink-0" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-[#7A5E48] dark:text-[#C8B7A6] shrink-0" />
                        )}
                      </button>

                      {sleepCardExpanded && (
                        <div className="px-3.5 pb-3.5 pt-2.5 border-t border-[#E5D4C1]/60 dark:border-white/10 space-y-3">
                          {trackSleepEnabled !== false && (
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                              <span className="text-[11px] font-medium text-[#7A5E48] dark:text-[#C8B7A6]">
                                {isEn ? 'Last night sleep details' : 'รายละเอียดการนอนเมื่อคืน'}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  if (!sleepEditing) {
                                    setSleepHoursDraft(
                                      actualSleepMins !== null && actualSleepMins > 0
                                        ? String(Math.floor(actualSleepMins / 60))
                                        : ''
                                    );
                                    setSleepMinutesDraft(
                                      actualSleepMins !== null && actualSleepMins > 0
                                        ? String(actualSleepMins % 60)
                                        : ''
                                    );
                                  }
                                  setSleepEditing(!sleepEditing);
                                }}
                                aria-label={
                                  sleepEditing
                                    ? isEn
                                      ? 'Close'
                                      : 'ปิด'
                                    : isEn
                                    ? 'Edit sleep time'
                                    : 'แก้ไขเวลานอน'
                                }
                                className={`min-h-[30px] px-2.5 rounded-lg inline-flex items-center gap-1 text-[11px] font-semibold transition-colors shrink-0 ${
                                  sleepEditing
                                    ? 'bg-[var(--accent)]/12 text-[var(--accent)] dark:text-[var(--accent-dark-text)]'
                                    : 'bg-black/[0.04] dark:bg-white/[0.06] text-[#5C4533] dark:text-[#DFCFC0] hover:text-[var(--accent)]'
                                }`}
                              >
                                {sleepEditing ? (
                                  <>
                                    <X className="w-3 h-3" />
                                    <span>{isEn ? 'Close' : 'ปิด'}</span>
                                  </>
                                ) : (
                                  <>
                                    <Pencil className="w-3 h-3" />
                                    <span>{isEn ? 'Edit time' : 'แก้เวลานอน'}</span>
                                  </>
                                )}
                              </button>
                            </div>
                          )}

                          {/* Health Connect Sleep Sync Badge & Unified Sync Action */}
                          {trackSleepEnabled !== false &&
                            (healthData?.lastSyncedAt ||
                              onImportHealthConnect ||
                              onSyncNativeHealthConnect) && (() => {
                              const latestRec = getLatestHealthRecordForDate(healthData, todayKey).record;
                              const syncedAt =
                                todayLog.healthConnectUpdatedAt ||
                                latestRec?.updatedAt ||
                                healthData?.lastSyncedAt;
                              const canUnifiedSync = Boolean(
                                onSyncNativeHealthConnect ||
                                  (onSyncHealthConnectGoalsNow && latestRec)
                              );
                              return (
                                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                                  <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                                    <span
                                      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold ${
                                        sleepOrigin === 'manual'
                                          ? 'bg-amber-500/12 text-amber-800 dark:text-amber-300 border border-amber-500/25'
                                          : 'bg-emerald-500/12 text-[#2F6B4F] dark:text-[#7AC49D]'
                                      }`}
                                    >
                                      <Activity className="w-3 h-3 shrink-0" />
                                      <span>
                                        {sleepOrigin === 'manual'
                                          ? formatHealthSourceLabel('manual', isEn)
                                          : syncedAt
                                          ? formatHealthSourceLabel('health_connect', isEn)
                                          : 'Health Connect'}
                                      </span>
                                    </span>
                                    {sleepOrigin !== 'manual' && syncedAt && (
                                      <span className="text-[10px] text-[#7A5E48] dark:text-[#C8B7A6] font-mono-num">
                                        {formatHealthSyncTimestamp(syncedAt, isEn)}
                                      </span>
                                    )}
                                  </div>
                                  <div className="flex items-center gap-1.5">
                                    {canUnifiedSync && (
                                      <button
                                        type="button"
                                        disabled={nativeHealthSyncBusy}
                                        onClick={async () => {
                                          if (!isPro) {
                                            onRequestPro?.('sync');
                                            return;
                                          }
                                          if (onSyncNativeHealthConnect) {
                                            await onSyncNativeHealthConnect(true);
                                          }
                                          onSyncHealthConnectGoalsNow?.(todayKey);
                                          showSaved(
                                            isEn
                                              ? 'Synced from Health Connect'
                                              : 'ซิงก์ข้อมูลจาก Health Connect แล้ว'
                                          );
                                        }}
                                        className={`min-h-[28px] px-2.5 rounded-lg text-[10px] font-semibold inline-flex items-center gap-1 whitespace-nowrap disabled:opacity-60 transition-colors ${
                                          !isPro
                                            ? 'bg-[#FFF6E6] dark:bg-[#2B2314] border border-[#D99B38]/45 text-[#9A6012] dark:text-[#F0B45A] hover:bg-[#FCEFD2] dark:hover:bg-[#352B19]'
                                            : 'bg-[#2F6B4F] hover:bg-[#25573F] text-white'
                                        }`}
                                      >
                                        {!isPro ? (
                                          <Lock className="w-2.5 h-2.5 shrink-0" />
                                        ) : (
                                          <RefreshCw
                                            className={`w-2.5 h-2.5 shrink-0 ${
                                              nativeHealthSyncBusy ? 'animate-spin' : ''
                                            }`}
                                          />
                                        )}
                                        <span>
                                          {!isPro
                                            ? isEn
                                              ? 'Sync Health Connect · Pro'
                                              : 'ซิงก์ Health Connect · Pro'
                                            : isEn
                                            ? 'Sync Health Connect'
                                            : 'ซิงก์ Health Connect'}
                                        </span>
                                      </button>
                                    )}
                                    {onImportHealthConnect && (
                                      <button
                                        type="button"
                                        disabled={healthConnectBusy}
                                        onClick={() => {
                                          if (!isPro) {
                                            onRequestPro?.('sync');
                                            return;
                                          }
                                          healthConnectFileRef.current?.click();
                                        }}
                                        className={`min-h-[28px] px-2 rounded-lg border text-[10px] font-semibold inline-flex items-center gap-1 whitespace-nowrap transition-colors ${
                                          !isPro
                                            ? 'border-[#D99B38]/45 bg-[#FFF9EC] dark:bg-[#2B2314] text-[#9A6012] dark:text-[#F0B45A]'
                                            : 'border-[#E5D4C1] dark:border-white/15 text-[#5E6B63] dark:text-[#C5D1CA]'
                                        }`}
                                      >
                                        {!isPro ? (
                                          <Lock className="w-2.5 h-2.5 shrink-0" />
                                        ) : (
                                          <Upload className="w-2.5 h-2.5 shrink-0" />
                                        )}
                                        <span>
                                          {!isPro
                                            ? isEn
                                              ? 'Import · Pro'
                                              : 'นำเข้าไฟล์ · Pro'
                                            : isEn
                                            ? 'Import'
                                            : 'นำเข้าไฟล์'}
                                        </span>
                                      </button>
                                    )}
                                  </div>
                                </div>
                              );
                            })()}

                          {trackSleepEnabled !== false && sleepEditing && (
                            <div className="pt-2 border-t border-[#E5D4C1]/60 dark:border-white/10 flex flex-wrap items-center gap-2">
                              <span className="text-xs text-[#7A5E48] dark:text-[#C8B7A6]">
                                {isEn ? 'Last night:' : 'เวลานอนเมื่อคืน:'}
                              </span>
                              <div className="flex items-center gap-1.5 text-xs">
                                <input
                                  type="number"
                                  inputMode="numeric"
                                  step="1"
                                  min="0"
                                  max="24"
                                  aria-label={isEn ? 'Sleep hours' : 'ชั่วโมงนอน'}
                                  value={sleepHoursDraft}
                                  onChange={(e) => setSleepHoursDraft(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      e.preventDefault();
                                      handleSaveSleepOnly();
                                    }
                                  }}
                                  className="w-16 h-9 rounded-lg border border-[#E5D4C1] dark:border-white/15 px-2 text-xs font-mono-num text-center bg-[#FAF5EC] dark:bg-[#101714]"
                                />
                                <span className="text-[#7A5E48] dark:text-[#C8B7A6]">
                                  {isEn ? 'h' : 'ชม.'}
                                </span>
                                <input
                                  type="number"
                                  inputMode="numeric"
                                  step="1"
                                  min="0"
                                  max="59"
                                  aria-label={isEn ? 'Sleep minutes' : 'นาทีนอน'}
                                  value={sleepMinutesDraft}
                                  onChange={(e) => setSleepMinutesDraft(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      e.preventDefault();
                                      handleSaveSleepOnly();
                                    }
                                  }}
                                  className="w-16 h-9 rounded-lg border border-[#E5D4C1] dark:border-white/15 px-2 text-xs font-mono-num text-center bg-[#FAF5EC] dark:bg-[#101714]"
                                />
                                <span className="text-[#7A5E48] dark:text-[#C8B7A6]">
                                  {isEn ? 'm' : 'น.'}
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={handleSaveSleepOnly}
                                disabled={parseDraftSleepMinutes() === null}
                                className="min-h-[36px] px-4 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-45 text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
                              >
                                {isEn ? 'Save' : 'บันทึก'}
                              </button>
                            </div>
                          )}

                          <div className="grid grid-cols-3 gap-1.5">
                            {WAKE_FEELING_OPTIONS.map((opt) => {
                              const active = wakeFeeling === opt.id;
                              return (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() => {
                                    setWakeFeeling(opt.id);
                                    onUpdateDailyLog({ wakeFeeling: opt.id });
                                  }}
                                  className={`min-h-[36px] px-2 rounded-xl border text-xs font-medium flex items-center justify-center gap-1 transition-all whitespace-nowrap ${
                                    active
                                      ? 'bg-[var(--accent)] text-white border-[var(--accent)] shadow-2xs'
                                      : 'bg-[#FAF5EC] dark:bg-white/5 border-[#E5D4C1]/80 dark:border-white/12 text-[#4A3525] dark:text-[#F4ECE4] hover:border-[var(--accent)]'
                                  }`}
                                >
                                  <span aria-hidden="true">{opt.emoji}</span>
                                  <span>{isEn ? opt.labelEn : opt.labelTh}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* Live Weather & Area Strip (visible across all periods, real GPS/Open-Meteo only) */}
                <div className="px-3.5 py-2.5 rounded-2xl bg-sky-50/75 dark:bg-sky-950/25 border border-sky-200/70 dark:border-sky-500/20 flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-start sm:items-center gap-2 min-w-0 flex-1">
                    <CloudSun className="w-4 h-4 text-sky-600 dark:text-sky-300 shrink-0 mt-0.5 sm:mt-0" />
                    {activeWeatherSnapshot && (!weatherLoading || isWeatherSnapshotFresh(activeWeatherSnapshot)) ? (
                      <div className="min-w-0 flex-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 leading-snug">
                        <span className="font-mono-num font-bold text-[#1A2620] dark:text-[#EDF2EE] whitespace-nowrap">
                          {activeWeatherSnapshot.temperatureC}°C
                        </span>
                        <span className="text-black/30 dark:text-white/30" aria-hidden="true">·</span>
                        <span className="font-medium text-[#1A2620] dark:text-[#EDF2EE] whitespace-nowrap">
                          {formatWeatherConditionDisplay(activeWeatherSnapshot, isEn)}
                        </span>
                        <span className="text-[#4E5E55] dark:text-[#A4B3AA] break-words">
                          ({formatWeatherLocationDisplay(activeWeatherSnapshot, isEn)})
                        </span>
                      </div>
                    ) : (
                      <span className="text-[#5E6B63] dark:text-[#98A69D] leading-snug break-words">
                        {isEn ? 'Updating weather...' : 'กำลังอัปเดตสภาพอากาศ...'}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={weatherLoading}
                    onClick={() => void refreshLiveWeatherNow(true)}
                    aria-label={isEn ? 'Refresh weather' : 'รีเฟรชสภาพอากาศ'}
                    title={isEn ? 'Refresh weather' : 'รีเฟรชสภาพอากาศ'}
                    data-elderly-compact="true"
                    className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-sky-700 dark:text-sky-300 shrink-0 disabled:opacity-50 transition-colors"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${weatherLoading ? 'animate-spin' : ''}`} />
                  </button>
                </div>

                {/* Collapsible Goal Nudge Accordion (shown here for Midday/Evening/Night/Weekend; in Morning it sits right below Appointments) */}
                {period !== 'morning' && renderGoalNudgeAccordion()}
              </div>
            );
          })()}

          {/* Rest Day Calm Quick Actions (Mood check-in lives in the single period bar above) */}
          {todayLog.restDay && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={openQuickDailyNotePanel}
                  className={`min-h-[44px] px-3.5 rounded-2xl border text-xs sm:text-[13px] font-semibold inline-flex items-center justify-center gap-2 transition-colors ${
                    openQuickPanel === 'quick-daily-note'
                      ? 'bg-[var(--accent)] text-white border-[var(--accent)] shadow-2xs'
                      : 'bg-[#FFFDF9] dark:bg-white/5 border-[#E5D4C1] dark:border-white/12 text-[#4A3525] dark:text-[#F4ECE4] hover:border-[var(--accent)]'
                  }`}
                >
                  <PenLine className="w-4 h-4 shrink-0" />
                  <span>{isEn ? '+ Note' : '+ โน้ต'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (onVisitCatHouse) {
                      onVisitCatHouse();
                    } else {
                      onClose();
                    }
                  }}
                  className="min-h-[44px] px-3.5 rounded-2xl border bg-[#FFFDF9] dark:bg-white/5 border-[#E5D4C1] dark:border-white/12 text-[#4A3525] dark:text-[#F4ECE4] hover:border-[var(--accent)] text-xs sm:text-[13px] font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <Heart className="w-4 h-4 text-[#C44D6D] shrink-0" />
                  <span>{isEn ? 'Pet Your Cats' : 'ไปลูบหัวน้องแมว'}</span>
                </button>
              </div>

              {openQuickPanel === 'quick-daily-note' && !showExtraRestTools && (
                <div className="p-3.5 rounded-2xl bg-[#FFFDF9] dark:bg-[#17211C] border border-[#E5D4C1] dark:border-white/12 space-y-2.5">
                  <textarea
                    ref={quickDailyNoteInputRef}
                    rows={3}
                    value={quickDailyNoteText}
                    onChange={(e) => setQuickDailyNoteText(e.target.value)}
                    placeholder={
                      isEn
                        ? 'Write a light note for today...'
                        : 'พิมพ์เรื่องราวเบาๆ ในวันพักผ่อน...'
                    }
                    className="w-full rounded-xl border border-[#E5D4C1] dark:border-white/15 bg-[#FAF5EC] dark:bg-[#101714] p-3 text-sm focus:outline-none focus:border-[var(--accent)]"
                  />
                  <button
                    type="button"
                    disabled={!quickDailyNoteText.trim()}
                    onClick={handleSaveQuickDailyNote}
                    className="w-full min-h-[42px] rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-45 text-white text-xs sm:text-sm font-semibold transition-colors"
                  >
                    {isEn ? 'Save Note' : 'บันทึกโน้ตวันนี้'}
                  </button>
                </div>
              )}

              <div className="flex justify-center pt-0.5">
                <button
                  type="button"
                  onClick={() => setShowExtraRestTools((prev) => !prev)}
                  className="min-h-[32px] px-3 rounded-xl text-[11px] font-medium text-[#7A5E48] dark:text-[#C8B7A6] hover:text-[var(--accent)] dark:hover:text-[var(--accent-dark-text)] inline-flex items-center gap-1 transition-colors"
                >
                  {showExtraRestTools ? (
                    <ChevronUp className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>
                    {showExtraRestTools
                      ? isEn
                        ? 'Hide other tools'
                        : 'ซ่อนเครื่องมืออื่น'
                      : isEn
                      ? 'More tools'
                      : 'ดูเครื่องมืออื่น'}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* Non-Morning fallback if Tarot/Lucky Colors was opened on another tab */}
          {period !== 'morning' &&
            (!todayLog.restDay || showExtraRestTools) &&
            renderFortuneExpandedPanel()}

          {/* Saturday Sister Period & Ovulation Reminder (Swipe left/right or tap X to dismiss for today) */}
          {periodSettings?.assistantDismissedDate !== todayKey &&
            !completedCards.includes('period-alert') &&
            (() => {
              if (periodSettings?.enabled === false) return null;
              const periodAlert = getPeriodAssistantAlert(
                periodLogs,
                periodSettings,
                todayKey,
                language
              );
              if (!periodAlert) return null;
              const isFertile =
                periodAlert.kind === 'ovulation_today' || periodAlert.kind === 'fertile_window';

              const dismissPeriodCard = () => {
                setPeriodAlertDragX(0);
                setPeriodAlertDragging(false);
                onDismissPeriodAlert?.();
                markCardCompleted('period-alert');
                showSaved(
                  isEn
                    ? 'Got it — hidden for today. View anytime in Mood & Cycle.'
                    : 'รับทราบแล้ว — ซ่อนการแจ้งเตือนนี้สำหรับวันนี้แล้ว'
                );
              };

              return (
                <div
                  className="relative overflow-hidden rounded-2xl"
                  style={{ touchAction: 'pan-y' }}
                  onPointerDown={(e) => {
                    if (e.button !== 0 && e.pointerType === 'mouse') return;
                    const target = e.target as HTMLElement | null;
                    if (target?.closest('button, a, input')) return;
                    periodAlertPointerRef.current = {
                      pointerId: e.pointerId,
                      startX: e.clientX,
                      startY: e.clientY,
                      locked: null,
                    };
                  }}
                  onPointerMove={(e) => {
                    const g = periodAlertPointerRef.current;
                    if (!g || g.pointerId !== e.pointerId) return;
                    const dx = e.clientX - g.startX;
                    const dy = e.clientY - g.startY;
                    if (!g.locked) {
                      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
                      if (Math.abs(dx) > Math.abs(dy) * 1.2) {
                        g.locked = 'h';
                        setPeriodAlertDragging(true);
                        try {
                          e.currentTarget.setPointerCapture(e.pointerId);
                        } catch {
                          // ignore
                        }
                      } else {
                        g.locked = 'v';
                        return;
                      }
                    }
                    if (g.locked === 'h') {
                      setPeriodAlertDragX(Math.max(-160, Math.min(160, dx)));
                    }
                  }}
                  onPointerUp={(e) => {
                    const g = periodAlertPointerRef.current;
                    if (!g || g.pointerId !== e.pointerId) return;
                    periodAlertPointerRef.current = null;
                    setPeriodAlertDragging(false);
                    if (Math.abs(periodAlertDragX) >= 64) {
                      dismissPeriodCard();
                    } else {
                      setPeriodAlertDragX(0);
                    }
                  }}
                  onPointerCancel={() => {
                    periodAlertPointerRef.current = null;
                    setPeriodAlertDragging(false);
                    setPeriodAlertDragX(0);
                  }}
                >
                  <div
                    className={`p-3.5 rounded-2xl border text-xs leading-relaxed space-y-2.5 ${
                      periodAlertDragging ? '' : 'transition-all duration-200 ease-out'
                    } ${
                      isFertile
                        ? 'bg-[#F5F0FA] dark:bg-[#1E1826] border-[#7C5BA6]/30'
                        : 'bg-[#FDF1F5] dark:bg-[#26161C] border-[#C4557A]/30'
                    }`}
                    style={{
                      transform:
                        periodAlertDragX !== 0 ? `translateX(${periodAlertDragX}px)` : undefined,
                      opacity: Math.max(0.35, 1 - Math.abs(periodAlertDragX) / 180),
                    }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div
                        className={`font-semibold flex items-center gap-1.5 pt-0.5 ${
                          isFertile
                            ? 'text-[#6A4896] dark:text-[#C8ADF0]'
                            : 'text-[#B5436A] dark:text-[#F095B4]'
                        }`}
                      >
                        {isFertile ? (
                          <Flower2 className="w-3.5 h-3.5 shrink-0" />
                        ) : (
                          <Droplets className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span>{isEn ? periodAlert.titleEn : periodAlert.titleTh}</span>
                      </div>
                      <button
                        type="button"
                        onClick={dismissPeriodCard}
                        title={isEn ? 'Got it — dismiss for today' : 'รับทราบแล้ว (ซ่อนตลอดวันนี้)'}
                        aria-label={isEn ? 'Dismiss cycle alert for today' : 'รับทราบแล้ว ปิดการแจ้งเตือนรอบเดือนวันนี้'}
                        className="min-h-[32px] min-w-[32px] -mt-1 -mr-1 rounded-xl flex items-center justify-center text-[#5E6B63] dark:text-[#98A69D] hover:bg-black/8 dark:hover:bg-white/10 transition-colors shrink-0"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <p className="text-[#1A2620] dark:text-[#EDF2EE]">
                      {isEn ? periodAlert.messageEn : periodAlert.messageTh}
                    </p>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        {(periodAlert.kind === 'period_due' || periodAlert.kind === 'period_soon') &&
                          onQuickLogPeriodToday && (
                            <button
                              type="button"
                              onClick={() => {
                                onQuickLogPeriodToday();
                                markCardCompleted('period-alert');
                                showSaved(
                                  isEn
                                    ? 'Logged Period Day 1 today!'
                                    : 'บันทึกวันแรกของรอบเดือนวันนี้เรียบร้อยแล้ว!'
                                );
                                onActionToast?.(
                                  isEn ? 'Logged Period Day 1 today' : 'บันทึกวันแรกของรอบเดือนวันนี้แล้ว'
                                );
                              }}
                              className="min-h-[36px] px-3 rounded-xl bg-[#C4557A] text-white text-xs font-medium hover:bg-[#AA4366]"
                            >
                              {isEn ? 'Period Started Today' : 'บันทึกวันแรกวันนี้'}
                            </button>
                          )}
                        {onOpenPeriodTracker && (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onOpenPeriodTracker();
                            }}
                            className="min-h-[36px] px-3 rounded-xl bg-white dark:bg-[#17211C] border border-black/12 dark:border-white/15 text-xs font-medium"
                          >
                            {isEn ? 'Open Mood & Cycle Calendar' : 'เปิดปฏิทินอารมณ์ & รอบเดือน'}
                          </button>
                        )}
                      </div>
                      <span className="text-[10px] text-[#5E6B63]/80 dark:text-[#98A69D]/80">
                        {isEn ? 'Swipe to dismiss' : 'ปัดเพื่อปิด'}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })()}

          {/* Pre-Period PMS Symptom Check-in Card (Gentle assistant question before period starts) */}
          {periodSettings?.enabled !== false &&
            !completedCards.includes('pms-checkin') &&
            (() => {
              const periodSummary = computePeriodPredictions(periodLogs, periodSettings, todayKey);
              if (!isPrePeriodPmsWindow(periodSummary)) return null;
              const daysLeft = periodSummary.daysUntilNextPeriod ?? 0;

              const togglePmsSymptom = (id: string) => {
                setPmsSymptoms((prev) =>
                  prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
                );
              };

              const handleSavePmsCheckin = () => {
                const selectedLabels = PERIOD_SYMPTOM_OPTIONS.filter((opt) =>
                  pmsSymptoms.includes(opt.id)
                ).map((opt) => `${opt.emoji} ${isEn ? opt.en : opt.th}`);
                const trimmedNote = pmsNote.trim();
                if (selectedLabels.length === 0 && !trimmedNote) return;

                const summaryText = [
                  selectedLabels.length > 0
                    ? `${isEn ? 'PMS symptoms:' : 'อาการ PMS วันนี้:'} ${selectedLabels.join(', ')}`
                    : '',
                  trimmedNote,
                ]
                  .filter(Boolean)
                  .join(' · ');

                onAddBuJoEntry({
                  date: todayKey,
                  type: 'note',
                  topic: isEn ? 'PMS Check-in' : 'บันทึกอาการ PMS',
                  folder: 'สุขภาพ',
                  content: summaryText,
                  tags: ['PMS', 'รอบเดือน', 'สุขภาพ'],
                  reminderEnabled: false,
                });

                const existingMoodTags = todayLog.moodTags || [];
                if (!existingMoodTags.includes('PMS')) {
                  onUpdateDailyLog({
                    moodTags: [...existingMoodTags, 'PMS'],
                  });
                }

                markCardCompleted('pms-checkin');
                setPmsSymptoms([]);
                setPmsNote('');
                showSaved(
                  isEn
                    ? 'PMS check-in saved to your journal.'
                    : 'บันทึกอาการ PMS ลงสมุดบันทึกเรียบร้อยแล้วค่ะ ดูแลตัวเองเบาๆ นะคะ'
                );
                onActionToast?.(
                  isEn ? 'PMS symptoms saved' : 'บันทึกอาการ PMS แล้ว',
                  summaryText
                );
              };

              return (
                <div className="p-3.5 rounded-2xl bg-[#FFF6F9] dark:bg-[#23161C] border border-[#EBC0D1]/75 dark:border-[#C4557A]/30 text-xs space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0 space-y-0.5">
                      <div className="font-semibold text-[#A83E62] dark:text-[#F29CB9] flex items-center gap-1.5">
                        <HeartPulse className="w-3.5 h-3.5 shrink-0" />
                        <span className="break-words">
                          {isEn
                            ? `Pre-Period Check-in (${daysLeft}d before expected period)`
                            : `เช็กอินช่วงก่อนมีรอบเดือน (อีก ${daysLeft} วัน)`}
                        </span>
                      </div>
                      <p className="text-[#324039] dark:text-[#D5DFD8] leading-relaxed break-words">
                        {isEn
                          ? 'Are you noticing any PMS symptoms today? Tap any below to keep a quick record.'
                          : 'ช่วงนี้ก่อนรอบเดือนจะมา มีอาการ PMS อะไรบ้างไหมคะ? แตะเลือกเก็บไว้ดูแนวโน้มได้เลยนะ'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => markCardCompleted('pms-checkin')}
                      aria-label={isEn ? 'Close PMS check-in' : 'ปิดคำถาม PMS'}
                      className="min-h-[30px] min-w-[30px] -mt-1 -mr-1 rounded-xl flex items-center justify-center text-[#5E6B63] dark:text-[#98A69D] hover:bg-black/8 dark:hover:bg-white/10 shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {PERIOD_SYMPTOM_OPTIONS.map((opt) => {
                      const active = pmsSymptoms.includes(opt.id);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => togglePmsSymptom(opt.id)}
                          className={`min-h-[32px] px-2.5 rounded-xl border text-[11px] font-medium inline-flex items-center gap-1 transition-colors ${
                            active
                              ? 'bg-[#C4557A] text-white border-[#C4557A]'
                              : 'bg-white dark:bg-[#17211C] border-black/10 dark:border-white/15 text-[#324039] dark:text-[#D5DFD8] hover:border-[#C4557A]/60'
                          }`}
                        >
                          <span aria-hidden="true">{opt.emoji}</span>
                          <span>{isEn ? opt.en : opt.th}</span>
                        </button>
                      );
                    })}
                  </div>

                  <input
                    type="text"
                    value={pmsNote}
                    onChange={(e) => setPmsNote(e.target.value)}
                    placeholder={
                      isEn
                        ? 'Optional note (e.g. warm tea)...'
                        : 'จดเพิ่มสั้นๆ เช่น อยากดื่มน้ำอุ่น...'
                    }
                    className="w-full min-h-[38px] rounded-xl border border-black/10 dark:border-white/15 bg-white dark:bg-[#101714] px-3 text-xs text-[#1A2620] dark:text-white focus:outline-none focus:border-[#C4557A]"
                  />

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={pmsSymptoms.length === 0 && !pmsNote.trim()}
                      onClick={handleSavePmsCheckin}
                      className="min-h-[36px] px-3.5 rounded-xl bg-[#C4557A] hover:bg-[#AA4366] disabled:opacity-45 text-white text-xs font-semibold transition-colors"
                    >
                      {isEn ? 'Save PMS Symptoms' : 'บันทึกอาการ PMS'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        markCardCompleted('pms-checkin');
                        showSaved(
                          isEn
                            ? 'Glad you are feeling good today!'
                            : 'ดีใจที่วันนี้สบายดีนะคะ พักผ่อนให้เต็มที่เลย'
                        );
                      }}
                      className="min-h-[36px] px-3 rounded-xl bg-white dark:bg-[#17211C] border border-black/12 dark:border-white/15 text-xs font-medium text-[#5E6B63] dark:text-[#C5D1CA] hover:border-[#2F6B4F]"
                    >
                      {isEn ? 'Feeling fine today' : 'วันนี้สบายดี ไม่มีอาการ'}
                    </button>
                  </div>
                </div>
              );
            })()}

          {/* Weekly Wrap-up is rendered cleanly inside the Weekend tab below */}

          {/* Duplicate stacked goal nudge box merged into single top Speech Bubble above */}

          {/* Period-specific tools (Collapsed under More Tools during Rest Day to reduce stimulation) */}
          {(!todayLog.restDay || showExtraRestTools) && (
            <>
          {/* MORNING (04:00 - 11:59) */}
          {period === 'morning' && (() => {
            const handleToggleDreamTag = (tagId: string) => {
              setSelectedDreamTags((prev) =>
                prev.includes(tagId) ? prev.filter((t) => t !== tagId) : [...prev, tagId]
              );
            };

            const handleSaveSleepAndDream = () => {
              const draftMins = parseDraftSleepMinutes();
              const finalMins = draftMins !== null ? draftMins : actualSleepMins;

              if (trackSleepEnabled !== false && finalMins !== null && finalMins > 0) {
                const finalHrs = finalMins / 60;
                const nextQuality =
                  finalHrs >= 7.5
                    ? 'ดีมาก'
                    : finalHrs >= 6.5
                    ? 'ดี'
                    : finalHrs >= 6
                    ? 'ปานกลาง'
                    : 'พักผ่อนน้อย';
                const isManualEdit =
                  sleepEditing ||
                  (draftMins !== null && draftMins !== todayEffectiveHealth.sleepMinutes) ||
                  sleepOrigin !== 'health_connect';
                onUpdateDailyLog({
                  sleepMinutes: finalMins,
                  sleepHours: finalHrs,
                  sleepQuality: nextQuality,
                  sleepSource: isManualEdit
                    ? isEn
                      ? 'Manual'
                      : 'กรอกเอง'
                    : todayLog.sleepSource || 'Health Connect',
                  sleepDataSource: isManualEdit ? 'manual' : 'health_connect',
                  ...(isManualEdit ? { healthDataSource: 'manual' } : {}),
                  wakeFeeling,
                  dreamTags: selectedDreamTags,
                });
              } else {
                onUpdateDailyLog({
                  wakeFeeling,
                  dreamTags: selectedDreamTags,
                });
              }

              const trimmedDream = dreamText.trim();
              if (trimmedDream || selectedDreamTags.length > 0) {
                const tagSummary =
                  selectedDreamTags.length > 0 ? `[${selectedDreamTags.join(' · ')}] ` : '';
                const dreamContent = trimmedDream
                  ? `${tagSummary}${trimmedDream}`
                  : selectedDreamTags.join(' · ');

                onAddBuJoEntry({
                  date: todayKey,
                  type: 'dream',
                  content: dreamContent,
                  topic: isEn ? 'Dream' : 'ความฝัน',
                  folder: 'หน้าหลัก',
                  tags: Array.from(new Set([isEn ? 'Dream' : 'ความฝัน', ...selectedDreamTags])),
                  dimension: 'mental',
                  reminderEnabled: false,
                });
                setDreamText('');
                setAddingAnotherDream(false);
                markCardCompleted('morning-dream');
              }

              setSleepEditing(false);

              const feelingLabel = wakeFeeling
                ? WAKE_FEELING_OPTIONS.find((o) => o.id === wakeFeeling)
                : undefined;
              const summaryParts = [
                finalMins !== null && finalMins > 0 ? formatSleepDuration(finalMins, isEn) : '',
                feelingLabel ? `${feelingLabel.emoji} ${isEn ? feelingLabel.labelEn : feelingLabel.labelTh}` : '',
                trimmedDream || selectedDreamTags.length > 0 ? (isEn ? '#Dream' : '#ความฝัน') : '',
              ].filter(Boolean);

              showSaved(
                isEn
                  ? `Saved sleep & dream (${summaryParts.join(' · ')})!`
                  : `บันทึกการนอนและความฝันแล้ว (${summaryParts.join(' · ')})!`
              );
              onActionToast?.(
                isEn ? 'Sleep & Dream saved' : 'บันทึกการนอนและความฝันเรียบร้อยแล้ว',
                trimmedDream || selectedDreamTags.length > 0
                  ? isEn
                    ? 'Auto-linked to #Dream & Journal'
                    : 'เชื่อมต่อเข้า #ความฝัน และหน้าสมุดไดอารี่ให้อัตโนมัติแล้ว'
                  : summaryParts.join(' · ')
              );
            };

            return (
            <div className="space-y-4">
              {customDayStart?.mode === 'manual_morning' && lateNightNow && onConfirmMorningNewDay && (
                <div className="p-3.5 rounded-2xl bg-amber-50/90 dark:bg-amber-950/35 border border-amber-200/90 dark:border-amber-500/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-xs font-semibold text-amber-900 dark:text-amber-200">
                      {isEn
                        ? `🌙 Still on ${getWeekdayName(todayDate, 'en')} night — ready to start the new day?`
                        : `🌙 ตอนนี้ยังนับเป็นคืนวัน${getWeekdayName(todayDate, 'th')}อยู่ พร้อมขึ้นวันใหม่หรือยัง?`}
                    </div>
                    <p className="text-[11px] text-amber-800/80 dark:text-amber-300/80 leading-relaxed">
                      {isEn
                        ? 'Tap below to switch dates to today and reset your daily goals (auto-switches at 06:00).'
                        : 'กดปุ่มด้านข้างเพื่อเปลี่ยนวันที่เป็นวันใหม่และรีเซ็ตเป้าหมายประจำวัน (ระบบจะตัดรอบอัตโนมัติเวลา 06:00 น.)'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onConfirmMorningNewDay();
                      onActionToast?.(
                        isEn ? 'Started a brand new day!' : 'เริ่มวันใหม่เรียบร้อยแล้ว!',
                        isEn
                          ? 'Switched to today’s date and refreshed your daily trackers.'
                          : 'อัปเดตเป็นวันที่ใหม่และพร้อมจดบันทึกของวันนี้แล้วนะคะ ☀️'
                      );
                    }}
                    className="shrink-0 min-h-[44px] px-4 rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 shadow-xs transition-colors"
                  >
                    <Sun className="w-4 h-4 shrink-0" />
                    <span>{isEn ? "I'm Awake / Start New Day" : 'ตื่นนอนแล้ว / เริ่มวันใหม่'}</span>
                  </button>
                </div>
              )}

              {/* Compact Morning Today's Wrap-up (Agenda & Top Tasks) */}
              <div className="p-3.5 rounded-2xl bg-[#FFFDF9] dark:bg-white/5 border border-[#E5D4C1]/80 dark:border-white/10 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#4A3525] dark:text-[#F4ECE4]">
                    <CalendarDays className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                    <span>{isEn ? "Today's Morning Wrap-up" : 'สรุปเช้านี้ · นัดหมายและงานสำคัญ'}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onJumpToPlanner();
                    }}
                    className="text-[11px] font-semibold text-[var(--accent)] dark:text-[var(--accent-dark-text)] hover:underline whitespace-nowrap shrink-0"
                  >
                    {isEn ? 'Planner →' : 'ดูแพลนเนอร์ →'}
                  </button>
                </div>

                {todayAgendaItems.length === 0 && unfinishedTasks.length === 0 ? (
                  <p className="text-xs text-[#7A5E48] dark:text-[#C8B7A6]">
                    {isEn
                      ? 'Your morning schedule is wide open — choose 1 calm focus for today.'
                      : 'วันนี้ตารางโล่งสบายเลย ลองเลือกโฟกัสเล็กๆ สัก 1 เรื่องสำหรับวันนี้นะ'}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {todayAgendaItems.length > 0 && (
                      <div className="space-y-1">
                        {todayAgendaItems.slice(0, 3).map((ev) => (
                          <div
                            key={ev.id}
                            className="flex items-center gap-2 text-xs text-[#4A3525] dark:text-[#F4ECE4]"
                          >
                            <Clock className="w-3 h-3 text-[var(--accent)] shrink-0" />
                            <span className="font-mono-num font-semibold text-[var(--accent)] dark:text-[var(--accent-dark-text)] shrink-0">
                              {ev.time}
                            </span>
                            <span className="leading-snug break-words">{ev.title}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    {unfinishedTasks.length > 0 && (
                      <div className="pt-1 border-t border-[#E5D4C1]/50 dark:border-white/8 space-y-1">
                        <div className="text-[11px] font-medium text-[#7A5E48] dark:text-[#C8B7A6]">
                          {isEn
                            ? `${unfinishedTasks.length} open task${unfinishedTasks.length > 1 ? 's' : ''} today`
                            : `งานสำคัญวันนี้ ${unfinishedTasks.length} รายการ`}
                        </div>
                        {unfinishedTasks.slice(0, 2).map((task) => (
                          <div
                            key={task.id}
                            className="flex items-start gap-2 text-xs text-[#4A3525] dark:text-[#F4ECE4]"
                          >
                            <CheckCircle2 className="w-3 h-3 mt-0.5 text-[#7A5E48] dark:text-[#C8B7A6] shrink-0" />
                            <span className="leading-snug break-words">{task.content}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Morning Collapsible Goal Nudge Accordion (directly beneath Morning Appointments) */}
              {renderGoalNudgeAccordion()}

              {/* Morning Quick Action Pills (Tap any pill to expand ONLY that form) */}
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  {
                    id: 'morning-dream',
                    label: hasDreamLoggedToday
                      ? isEn ? 'Dream Log ✓' : 'ความฝัน ✓'
                      : isEn ? '+ Dream Log' : '+ บันทึกความฝัน',
                  },
                  {
                    id: 'morning-routine',
                    label: hasMorningRoutineLoggedToday
                      ? isEn ? 'Routine ✓' : 'กิจวัตรเช้า ✓'
                      : isEn ? '+ Morning Routine' : '+ กิจวัตรเช้า',
                  },
                  {
                    id: 'morning-focus',
                    label: isEn ? '+ Today Focus' : '+ โฟกัสวันนี้',
                  },
                  {
                    id: 'morning-agenda',
                    label: isEn
                      ? `Agenda (${todayAgendaItems.length})`
                      : `นัดหมาย (${todayAgendaItems.length})`,
                  },
                  {
                    id: 'quick-daily-note',
                    label: isEn ? '+ Note' : '+ โน้ต',
                  },
                ].map((pill) => {
                  const active = openQuickPanel === pill.id;
                  return (
                    <button
                      key={pill.id}
                      type="button"
                      onClick={() => {
                        if (pill.id === 'quick-daily-note') {
                          openQuickDailyNotePanel();
                          return;
                        }
                        if (pill.id === 'morning-focus') setMorningTab('focus');
                        toggleQuickPanel(pill.id);
                      }}
                      className={`min-h-[38px] px-3 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap inline-flex items-center gap-1 ${
                        active
                          ? 'bg-[var(--accent)] text-white border-[var(--accent)] shadow-2xs'
                          : 'bg-[#FFFDF9] dark:bg-white/5 border-[#E5D4C1] dark:border-white/12 text-[#4A3525] dark:text-[#F4ECE4] hover:border-[var(--accent)]'
                      }`}
                    >
                      {pill.id === 'quick-daily-note' && <PenLine className="w-3.5 h-3.5 shrink-0" />}
                      <span>{pill.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Expanded Quick Daily Note Panel (always available anytime) */}
              {openQuickPanel === 'quick-daily-note' && (
                <div className="p-3.5 rounded-2xl bg-[#FFFDF9] dark:bg-[#17211C] border border-[#E5D4C1] dark:border-white/12 space-y-2.5">
                  <textarea
                    ref={quickDailyNoteInputRef}
                    rows={3}
                    value={quickDailyNoteText}
                    onChange={(e) => setQuickDailyNoteText(e.target.value)}
                    placeholder={
                      isEn ? 'Write a quick daily note...' : 'พิมพ์บันทึกสั้นๆ ของวันนี้...'
                    }
                    className="w-full rounded-xl border border-[#E5D4C1] dark:border-white/15 bg-[#FAF5EC] dark:bg-[#101714] p-3 text-sm focus:outline-none focus:border-[var(--accent)]"
                  />
                  <button
                    type="button"
                    disabled={!quickDailyNoteText.trim()}
                    onClick={handleSaveQuickDailyNote}
                    className="w-full min-h-[42px] rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-45 text-white text-xs sm:text-sm font-semibold transition-colors"
                  >
                    {isEn ? 'Save Note' : 'บันทึกโน้ตวันนี้'}
                  </button>
                </div>
              )}

              {/* Expanded Morning Panel: Dream Log */}
              {openQuickPanel === 'morning-dream' && (
                <div className="p-3.5 rounded-2xl bg-[#FFFDF9] dark:bg-[#17211C] border border-[#E5D4C1] dark:border-white/10 space-y-2.5">
                  {hasDreamLoggedToday && !addingAnotherDream ? (
                    <div className="p-3 rounded-xl bg-[var(--accent-soft)] border border-[var(--accent-border)] text-xs text-[var(--accent)] dark:text-[var(--accent-dark-text)] flex items-center justify-between gap-2">
                      <span>{isEn ? 'Dream saved to #Dream ✓' : 'บันทึกความฝันลง #ความฝัน แล้ว ✓'}</span>
                      <button
                        type="button"
                        onClick={() => setAddingAnotherDream(true)}
                        className="underline font-semibold whitespace-nowrap shrink-0"
                      >
                        {isEn ? 'Add more' : 'จดเพิ่ม'}
                      </button>
                    </div>
                  ) : (
                    <>
                      <textarea
                        rows={2}
                        value={dreamText}
                        onChange={(e) => setDreamText(e.target.value)}
                        placeholder={
                          isEn ? 'Write down your dream...' : 'เมื่อคืนฝันถึงอะไร? จดสั้นๆ...'
                        }
                        className="w-full rounded-xl border border-[#E5D4C1] dark:border-white/15 bg-[#FAF5EC] dark:bg-[#101714] px-3 py-2 text-sm focus:outline-none focus:border-[var(--accent)]"
                      />
                      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                        {DREAM_TYPE_TAGS.map((tag) => {
                          const active = selectedDreamTags.includes(tag.id);
                          return (
                            <button
                              key={tag.id}
                              type="button"
                              onClick={() => handleToggleDreamTag(tag.id)}
                              className={`min-h-[30px] px-2.5 rounded-xl border text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                                active
                                  ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
                                  : 'bg-[#FAF5EC] dark:bg-white/5 border-[#E5D4C1] dark:border-white/12 text-[#7A5E48] dark:text-[#C8B7A6]'
                              }`}
                            >
                              #{isEn ? tag.labelEn : tag.labelTh}
                            </button>
                          );
                        })}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          handleSaveSleepAndDream();
                          setOpenQuickPanel(null);
                        }}
                        className="w-full min-h-[42px] px-4 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs sm:text-sm font-semibold transition-colors"
                      >
                        {isEn ? 'Save Dream Log' : 'บันทึกความฝัน'}
                      </button>
                    </>
                  )}
                </div>
              )}

              {/* Expanded Morning Panel: Routine Check-in */}
              {openQuickPanel === 'morning-routine' && (
                <div className="p-3.5 rounded-2xl bg-[#FFFDF9] dark:bg-[#17211C] border border-[#E5D4C1] dark:border-white/10 space-y-2.5">
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={healthNoteInput}
                      onChange={(e) => setHealthNoteInput(e.target.value)}
                      placeholder={
                        usesBloodPressure
                          ? isEn
                            ? 'e.g. BP 118/76 or routine...'
                            : 'เช่น ความดัน 118/76, กิจวัตรเช้า...'
                          : isEn
                          ? 'e.g. Drank water, morning walk...'
                          : 'เช่น ดื่มน้ำแล้ว, เป้าหมายเช้า...'
                      }
                      className="flex-1 min-h-[40px] rounded-xl border border-[#E5D4C1] dark:border-white/15 bg-[#FAF5EC] dark:bg-[#101714] px-3 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const fallbackLabel =
                          routineReminders[0] ||
                          (topGoalAction
                            ? isEn
                              ? `Started the day with: ${topGoalAction}`
                              : `เริ่มต้นวันด้วย: ${topGoalAction}`
                            : isEn
                            ? 'Morning routine check-in completed'
                            : 'เช็กอินกิจวัตรเช้าเรียบร้อยแล้ว');
                        const content = healthNoteInput.trim() || fallbackLabel;
                        onAddBuJoEntry({
                          date: todayKey,
                          type: 'note',
                          content,
                          topic: usesBloodPressure ? 'สุขภาพ' : 'กิจวัตรเช้า',
                          folder: usesBloodPressure ? 'สุขภาพ' : 'หน้าหลัก',
                          tags: [usesBloodPressure ? 'สุขภาพ' : 'บันทึกประจำวัน'],
                          dimension: unloggedActiveGoals[0]?.dimension || 'physical',
                          reminderEnabled: noteReminderOn,
                          reminderDate: noteReminderOn ? noteReminderDate : undefined,
                          reminderTime: noteReminderOn ? noteReminderTime : undefined,
                        });
                        setHealthNoteInput('');
                        markCardCompleted('morning-routine');
                        setOpenQuickPanel(null);
                        showSaved(isEn ? 'Morning routine saved!' : 'บันทึกกิจวัตรเช้าแล้ว!');
                      }}
                      className="min-h-[40px] px-4 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold whitespace-nowrap shrink-0"
                    >
                      {isEn ? 'Save' : 'บันทึก'}
                    </button>
                  </div>
                  {onToggleRoutineReminder && (
                    <div className="flex flex-wrap gap-1.5">
                      {personalRoutinePresets.map((preset) => {
                        const active = routineReminders.includes(preset);
                        return (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => onToggleRoutineReminder(preset)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] border transition-colors ${
                              active
                                ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
                                : 'bg-[#FAF5EC] dark:bg-white/5 border-[#E5D4C1] dark:border-white/10 text-[#7A5E48] dark:text-[#C8B7A6]'
                            }`}
                          >
                            {active ? '✓ ' : '+ '}
                            {preset}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Expanded Morning Panel: Agenda */}
              {openQuickPanel === 'morning-agenda' && (
                <div className="p-3.5 rounded-2xl bg-[#FFFDF9] dark:bg-[#17211C] border border-[#E5D4C1] dark:border-white/10 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#4A3525] dark:text-[#F4ECE4] flex items-center gap-1.5">
                      <CalendarDays className="w-3.5 h-3.5 text-[var(--accent)]" />
                      {isEn ? "Today's Agenda" : 'นัดหมายวันนี้'}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onJumpToPlanner();
                      }}
                      className="text-[11px] font-semibold text-[var(--accent)] dark:text-[var(--accent-dark-text)] hover:underline whitespace-nowrap"
                    >
                      {isEn ? 'Calendar →' : 'ดูปฏิทิน →'}
                    </button>
                  </div>
                  {todayAgendaItems.length === 0 ? (
                    <p className="text-xs text-[#7A5E48] dark:text-[#C8B7A6]">
                      {isEn ? 'No appointments today.' : 'วันนี้ไม่มีนัดหมาย จัดการเวลาได้เต็มที่เลย'}
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {todayAgendaItems.map((ev) => (
                        <div
                          key={ev.id}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#FAF5EC] dark:bg-white/6 border border-[#E5D4C1]/80 dark:border-white/12 text-xs"
                        >
                          <Clock className="w-3 h-3 text-[var(--accent)] shrink-0" />
                          <span className="font-mono-num font-semibold text-[var(--accent)] dark:text-[var(--accent-dark-text)]">
                            {ev.time}
                          </span>
                          <span className="text-[#4A3525] dark:text-[#F4ECE4] leading-snug break-words">
                            {ev.title}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {openQuickPanel === 'morning-focus' && morningTab === 'focus' && (() => {
                const handleSaveCustomFocusNote = () => {
                  const trimmedCustom = customFocusNote.trim();
                  if (!trimmedCustom) return;

                  const primaryDim = focusSelectedDims[0] || 'growth';
                  const primaryDimMeta = DIMENSIONS.find((d) => d.id === primaryDim);
                  onAddBuJoEntry({
                    date: todayKey,
                    type: 'priority',
                    content: trimmedCustom,
                    topic: primaryDimMeta ? primaryDimMeta.labelTh : 'โฟกัสวันนี้',
                    folder:
                      primaryDim === 'finance'
                        ? 'การเงิน'
                        : primaryDim === 'work'
                        ? 'งานและโปรเจกต์'
                        : primaryDim === 'physical'
                        ? 'สุขภาพ'
                        : 'หน้าหลัก',
                    dimension: primaryDim,
                    reminderEnabled: noteReminderOn,
                    reminderDate: noteReminderOn ? noteReminderDate : undefined,
                    reminderTime: noteReminderOn ? noteReminderTime : undefined,
                  });

                  setCustomFocusNote('');
                  setFocusCardReopened(false);
                  markCardCompleted('morning-focus-guide');
                  showSaved(
                    isEn ? 'Saved focus priority to today!' : 'บันทึกโฟกัสเพิ่มเติมลงสมุดวันนี้แล้ว!'
                  );
                  onActionToast?.(
                    isEn ? "Today's focus saved" : 'บันทึกโฟกัสวันนี้เรียบร้อยแล้ว',
                    `"${trimmedCustom}"`
                  );
                };

                return (
                  <div className="p-3.5 rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 space-y-3.5">
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2.5">
                        <p className="text-sm font-semibold text-[#1A2620] dark:text-[#EDF2EE]">
                          {isEn ? "Pick Today's Focus Category" : 'เลือกหมวดโฟกัสวันนี้'}
                        </p>
                        {focusSelectedDims.length > 0 && (
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-lg bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D]">
                            {isEn
                              ? `${focusSelectedDims.length} selected`
                              : `เลือกแล้ว ${focusSelectedDims.length} หมวด`}
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {DIMENSIONS.map((d) => {
                          const active = focusSelectedDims.includes(d.id);
                          const dimGoalCount = activeGoals.filter(
                            (g) => g.dimension === d.id
                          ).length;
                          return (
                            <button
                              key={d.id}
                              type="button"
                              onClick={() => {
                                const willAdd = !active;
                                onToggleFocusDimension(d.id);
                                if (willAdd && hasFocusGuideSavedToday) {
                                  setFocusCardReopened(true);
                                }
                              }}
                              className={`min-h-[44px] px-3 rounded-xl text-xs sm:text-sm font-medium border transition-colors flex items-center justify-between gap-1.5 ${
                                active
                                  ? 'bg-[#2F6B4F] text-white border-[#2F6B4F]'
                                  : 'bg-white dark:bg-[#101714] border-black/10 dark:border-white/10 hover:border-[#2F6B4F]/50'
                              }`}
                            >
                              <span className="truncate">{isEn ? d.labelEn : d.labelTh}</span>
                              {dimGoalCount > 0 && (
                                <span
                                  className={`text-[10px] font-mono-num px-1.5 py-0.5 rounded-md shrink-0 ${
                                    active
                                      ? 'bg-white/20 text-white'
                                      : 'bg-[#2F6B4F]/10 text-[#2F6B4F] dark:text-[#7AC49D]'
                                  }`}
                                >
                                  {dimGoalCount}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>

                      {focusSelectedDims.length === 0 && (
                        <DismissibleHint
                          storageKey="cattery_hint_assistant_focus_pick"
                          dismissLabel={isEn ? 'Dismiss hint' : 'ปิดคำแนะนำ'}
                          className="mt-2.5"
                          text={
                            isEn
                              ? 'Tap categories to pin habits on top'
                              : 'แตะเลือกหมวดเพื่อดันเป้าหมายขึ้นบนสุด'
                          }
                        />
                      )}
                    </div>

                    {/* Active confirmation for focused dimensions that already have goals (NO duplicate goal list) */}
                    {filledFocusDimensions.length > 0 && (
                      <div className="p-3 rounded-xl bg-[#EEF7F1] dark:bg-[#172A20] border border-[#2F6B4F]/25 text-xs text-[#2F6B4F] dark:text-[#7AC49D] flex items-start gap-2">
                        <Sparkles className="w-4 h-4 shrink-0 mt-0.5" />
                        <span className="leading-relaxed">
                          {isEn
                            ? 'Your existing goals in the selected category have been pinned to the top of "Today\'s Habits" on your Home screen.'
                            : 'นำเป้าหมายในหมวดที่เลือกขึ้นแสดงด้านบนสุดของ "กิจวัตรวันนี้" บนหน้าหลักเรียบร้อยแล้ว ✨'}
                        </span>
                      </div>
                    )}

                    {/* For any focused dimension with ZERO existing goals: show ONLY 2-3 Suggested Goals with direct Create button */}
                    {emptyFocusDimensions.length > 0 && (
                      <div className="space-y-2.5">
                        {emptyFocusDimensions.map((dim) => {
                          const dimMeta = DIMENSIONS.find((d) => d.id === dim);
                          const suggestions = (SAMPLE_GOALS_BY_DIMENSION[dim] || []).slice(0, 3);
                          return (
                            <div
                              key={dim}
                              className="p-3 rounded-xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 space-y-2"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-semibold text-[#1A2620] dark:text-[#EDF2EE] flex items-center gap-1.5">
                                  <Target className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                                  <span>
                                    {isEn
                                      ? `Suggested ${dimMeta?.labelEn || dim} Goals`
                                      : `เป้าหมายแนะนำหมวด${dimMeta?.labelTh || dim} (ยังไม่มีเป้าหมาย)`}
                                  </span>
                                </span>
                              </div>
                              <div className="space-y-1.5">
                                {suggestions.map((tpl) => (
                                  <div
                                    key={tpl.id}
                                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/6 dark:border-white/8"
                                  >
                                    <div className="min-w-0 flex-1">
                                      <div className="text-xs font-semibold text-[#1A2620] dark:text-[#EDF2EE] leading-snug">
                                        {isEn ? tpl.titleEn || tpl.title : tpl.title}
                                      </div>
                                      <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] mt-0.5 leading-snug break-words">
                                        {tpl.dailyTarget.toLocaleString(isEn ? 'en-US' : 'th-TH')}{' '}
                                        {isEn ? tpl.unitEn || tpl.unit : tpl.unit} ·{' '}
                                        {isEn
                                          ? tpl.miniHabitLabelEn || tpl.miniHabitLabel
                                          : tpl.miniHabitLabel}
                                      </div>
                                    </div>
                                    {onCreateSuggestedGoal && (() => {
                                      const atFreeGoalCap =
                                        !isPro &&
                                        countPersonalGoalsForQuota(goals, cats) >= FREE_MAX_GOALS;
                                      return (
                                        <button
                                          type="button"
                                          onClick={() => onCreateSuggestedGoal(dim, tpl)}
                                          className={`min-h-[36px] px-3 rounded-xl text-white text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors ${
                                            atFreeGoalCap
                                              ? 'bg-amber-600 hover:bg-amber-700'
                                              : 'bg-[#2F6B4F] hover:bg-[#25573F]'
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
                                                ? 'Create Goal · Pro'
                                                : 'สร้างเป้าหมาย · Pro'
                                              : isEn
                                              ? 'Create Goal'
                                              : 'สร้างเป้าหมาย'}
                                          </span>
                                        </button>
                                      );
                                    })()}
                                  </div>
                                ))}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Optional Custom Focus Priority Note */}
                    {focusSelectedDims.length > 0 && (
                      <div className="pt-1 border-t border-black/6 dark:border-white/8 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-medium text-[#5E6B63] dark:text-[#98A69D]">
                            {isEn ? 'Add a quick focus note (optional)' : 'จดโน้ตโฟกัสพิเศษวันนี้ (ไม่บังคับ)'}
                          </span>
                          <button
                            type="button"
                            onClick={() => setNoteReminderOn((v) => !v)}
                            className={`px-2 py-1 rounded-lg text-[11px] font-medium flex items-center gap-1 border shrink-0 ${
                              noteReminderOn
                                ? 'bg-[#2F6B4F]/10 border-[#2F6B4F]/30 text-[#2F6B4F] dark:text-[#7AC49D]'
                                : 'border-black/10 dark:border-white/10 text-[#5E6B63]'
                            }`}
                          >
                            {noteReminderOn ? <Bell className="w-3 h-3" /> : <BellOff className="w-3 h-3" />}
                            <span>{noteReminderOn ? (isEn ? 'Remind On' : 'เตือน') : isEn ? 'No alert' : 'ไม่เตือน'}</span>
                          </button>
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={customFocusNote}
                            onChange={(e) => setCustomFocusNote(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' && customFocusNote.trim()) {
                                e.preventDefault();
                                handleSaveCustomFocusNote();
                              }
                            }}
                            placeholder={
                              isEn ? 'Add a focus priority...' : 'พิมพ์สิ่งที่อยากโฟกัสเพิ่ม...'
                            }
                            className="flex-1 min-w-0 min-h-[40px] rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-3 text-xs text-[#1A2620] dark:text-white focus:outline-none focus:border-[#2F6B4F]"
                          />
                          <button
                            type="button"
                            disabled={!customFocusNote.trim()}
                            onClick={handleSaveCustomFocusNote}
                            className="min-h-[40px] px-3.5 rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] disabled:opacity-45 text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
                          >
                            {isEn ? 'Save' : 'บันทึก'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Step 6: Unified Daily Fortune Section (Buttons + Expanded Tarot/Colors directly underneath, zero interruption) */}
              <div className="pt-2 border-t border-[#E5D4C1]/70 dark:border-white/10 space-y-2.5">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#7A5E48] dark:text-[#C8B7A6]">
                  <Sparkles className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                  <span>{isEn ? 'Daily Fortune & Lucky Colors' : 'เช็กดวงและสีประจำวัน'}</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => toggleQuickPanel('global-tarot')}
                    className={`min-h-[44px] px-2.5 py-2 rounded-2xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors min-w-0 text-center ${
                      openQuickPanel === 'global-tarot'
                        ? 'bg-[var(--accent)] text-white border-[var(--accent)] shadow-2xs'
                        : 'bg-[#FFF9F0] dark:bg-white/5 border-[#E5D4C1] dark:border-white/12 text-[#4A3525] dark:text-[#F4ECE4] hover:border-[var(--accent)]'
                    }`}
                  >
                    <span aria-hidden="true" className="shrink-0">🔮</span>
                    <span className="leading-snug break-words">
                      {todayLog.tarotDraw
                        ? isEn
                          ? 'Tarot & Crystals ✓'
                          : 'ไพ่ทาโรต์ & หิน ✓'
                        : isEn
                        ? 'Tarot & Crystals'
                        : 'ไพ่ทาโรต์ & หิน'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleQuickPanel('global-colors')}
                    className={`min-h-[44px] px-2.5 py-2 rounded-2xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors min-w-0 text-center ${
                      openQuickPanel === 'global-colors'
                        ? 'bg-[var(--accent)] text-white border-[var(--accent)] shadow-2xs'
                        : 'bg-[#FFF9F0] dark:bg-white/5 border-[#E5D4C1] dark:border-white/12 text-[#4A3525] dark:text-[#F4ECE4] hover:border-[var(--accent)]'
                    }`}
                  >
                    <span aria-hidden="true" className="shrink-0">🎨</span>
                    <span className="leading-snug break-words">{isEn ? 'Lucky Colors' : 'สีประจำวัน'}</span>
                  </button>
                </div>

                {/* Expanded Tarot or Lucky Colors renders immediately below the pair */}
                {renderFortuneExpandedPanel()}
              </div>

            </div>
            );
          })()}

          {/* MIDDAY (10:00 - 16:59): Afternoon Appointments + Quick Action Buttons */}
          {period === 'midday' && (
            <div className="space-y-3">
              {/* Upcoming Afternoon Appointments Card */}
              <div className="p-3.5 rounded-2xl bg-[#FFFDF9] dark:bg-white/5 border border-[#E5D4C1]/80 dark:border-white/10 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#4A3525] dark:text-[#F4ECE4]">
                    <Clock className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                    <span>
                      {isEn
                        ? 'Upcoming Afternoon Appointments'
                        : 'นัดหมายช่วงบ่ายที่กำลังจะมาถึง'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onJumpToPlanner();
                    }}
                    className="text-[11px] font-semibold text-[var(--accent)] dark:text-[var(--accent-dark-text)] hover:underline whitespace-nowrap shrink-0"
                  >
                    {isEn ? 'Calendar →' : 'ดูปฏิทิน →'}
                  </button>
                </div>
                {afternoonAgendaItems.length === 0 ? (
                  <p className="text-xs text-[#7A5E48] dark:text-[#C8B7A6]">
                    {isEn
                      ? 'No afternoon appointments on your calendar — enjoy a steady, focused afternoon.'
                      : 'ช่วงบ่ายนี้ยังไม่มีนัดหมาย จัดการจังหวะของตัวเองได้สบายๆ เลย'}
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {afternoonAgendaItems.slice(0, 4).map((ev) => (
                      <div
                        key={ev.id}
                        className="flex items-center gap-2 text-xs text-[#4A3525] dark:text-[#F4ECE4]"
                      >
                        <span className="font-mono-num font-semibold text-[var(--accent)] dark:text-[var(--accent-dark-text)] shrink-0">
                          {ev.time}
                        </span>
                        <span className="leading-snug break-words">{ev.title}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {[
                  { id: 'expense', label: isEn ? '+ Expense' : '+ จดรายจ่าย', icon: Wallet },
                  { id: 'meal', label: isEn ? '+ Meal' : '+ มื้ออาหาร', icon: Utensils },
                ].map((m) => {
                  const Icon = m.icon;
                  const panelId = `midday-${m.id}`;
                  const active = openQuickPanel === panelId;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        const next = m.id as 'idea' | 'expense' | 'meal' | 'task';
                        setMiddayMode(next);
                        if (next === 'meal') setExpenseCategory('อาหารและเครื่องดื่ม');
                        toggleQuickPanel(panelId);
                      }}
                      className={`min-h-[42px] px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[var(--accent)] text-white border-[var(--accent)] shadow-2xs'
                          : 'bg-[#FFFDF9] dark:bg-white/5 border-[#E5D4C1] dark:border-white/12 text-[#4A3525] dark:text-[#F4ECE4] hover:border-[var(--accent)]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span>{m.label}</span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={openQuickDailyNotePanel}
                  className={`min-h-[42px] px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition-colors whitespace-nowrap ${
                    openQuickPanel === 'quick-daily-note'
                      ? 'bg-[var(--accent)] text-white border-[var(--accent)] shadow-2xs'
                      : 'bg-[#FFFDF9] dark:bg-white/5 border-[#E5D4C1] dark:border-white/12 text-[#4A3525] dark:text-[#F4ECE4] hover:border-[var(--accent)]'
                  }`}
                >
                  <PenLine className="w-3.5 h-3.5 shrink-0" />
                  <span>{isEn ? '+ Note' : '+ โน้ต'}</span>
                </button>
                {[
                  { id: 'idea', label: isEn ? '+ Idea' : '+ จดไอเดีย', icon: Lightbulb },
                  { id: 'task', label: isEn ? '+ Task' : '+ งานใหม่', icon: CheckCircle2 },
                ].map((m) => {
                  const Icon = m.icon;
                  const panelId = `midday-${m.id}`;
                  const active = openQuickPanel === panelId;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        const next = m.id as 'idea' | 'expense' | 'meal' | 'task';
                        setMiddayMode(next);
                        toggleQuickPanel(panelId);
                      }}
                      className={`min-h-[42px] px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[var(--accent)] text-white border-[var(--accent)] shadow-2xs'
                          : 'bg-[#FFFDF9] dark:bg-white/5 border-[#E5D4C1] dark:border-white/12 text-[#4A3525] dark:text-[#F4ECE4] hover:border-[var(--accent)]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span>{m.label}</span>
                    </button>
                  );
                })}
              </div>

              {openQuickPanel === 'quick-daily-note' && (
                <div className="p-3.5 rounded-2xl bg-[#FFFDF9] dark:bg-[#17211C] border border-[#E5D4C1] dark:border-white/12 space-y-2.5">
                  <textarea
                    ref={quickDailyNoteInputRef}
                    rows={3}
                    value={quickDailyNoteText}
                    onChange={(e) => setQuickDailyNoteText(e.target.value)}
                    placeholder={
                      isEn ? 'Write a quick daily note...' : 'พิมพ์บันทึกสั้นๆ ของวันนี้...'
                    }
                    className="w-full rounded-xl border border-[#E5D4C1] dark:border-white/15 bg-[#FAF5EC] dark:bg-[#101714] p-3 text-sm focus:outline-none focus:border-[var(--accent)]"
                  />
                  <button
                    type="button"
                    disabled={!quickDailyNoteText.trim()}
                    onClick={handleSaveQuickDailyNote}
                    className="w-full min-h-[42px] rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-45 text-white text-xs sm:text-sm font-semibold transition-colors"
                  >
                    {isEn ? 'Save Note' : 'บันทึกโน้ตวันนี้'}
                  </button>
                </div>
              )}

              {openQuickPanel?.startsWith('midday-') && (
                <div className="p-3.5 rounded-2xl bg-[#FFFDF9] dark:bg-[#17211C] border border-[#E5D4C1] dark:border-white/12 space-y-3">
                  {/* 1-Tap Meal Period Selector when logging a meal */}
                  {middayMode === 'meal' && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                      {MEAL_PERIOD_OPTIONS.map((m) => {
                        const active = middayMealPeriod === m.id;
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => {
                              setMiddayMealPeriod(m.id);
                              setExpenseCategory('อาหารและเครื่องดื่ม');
                            }}
                            className={`min-h-[38px] px-2 rounded-xl text-xs font-medium border flex items-center justify-center gap-1 transition-colors whitespace-nowrap ${
                              active
                                ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
                                : 'bg-[#FAF5EC] dark:bg-white/5 border-[#E5D4C1] dark:border-white/12 text-[#7A5E48] dark:text-[#D5C3B3]'
                            }`}
                          >
                            <span aria-hidden="true">{m.emoji}</span>
                            <span className="truncate">{isEn ? m.labelEn : m.labelTh}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Expense amount & category (shown for expense or meal) */}
                  {(middayMode === 'expense' || middayMode === 'meal') && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="number"
                        min={0}
                        step="any"
                        value={expenseAmount}
                        onChange={(e) => setExpenseAmount(e.target.value)}
                        placeholder={
                          middayMode === 'expense'
                            ? isEn
                              ? 'Amount (THB), e.g. 120'
                              : 'จำนวนเงิน (บาท) เช่น 120'
                            : isEn
                            ? 'Price (THB · optional)'
                            : 'ราคา (บาท · ไม่บังคับ)'
                        }
                        className="w-full min-h-[40px] rounded-xl border border-[#E5D4C1] dark:border-white/15 bg-[#FAF5EC] dark:bg-[#101714] px-3 text-sm font-mono-num"
                      />
                      <select
                        value={expenseCategory}
                        onChange={(e) => setExpenseCategory(e.target.value)}
                        className="w-full min-h-[40px] rounded-xl border border-[#E5D4C1] dark:border-white/15 bg-[#FAF5EC] dark:bg-[#101714] px-3 text-xs"
                      >
                        {EXPENSE_CATEGORIES.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.emoji} {isEn ? c.labelEn : c.labelTh}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {/* Quick-answer chips */}
                  <div className="flex flex-wrap gap-1.5">
                    {middayGuides[middayMode].slice(0, 4).map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => setMiddayText(chip)}
                        className="px-2.5 py-1 rounded-lg bg-[#FAF5EC] dark:bg-white/5 border border-[#E5D4C1]/80 dark:border-white/10 text-[11px] text-[#7A5E48] dark:text-[#C8B7A6] hover:border-[var(--accent)]"
                      >
                        {chip}
                      </button>
                    ))}
                  </div>

                  <textarea
                    rows={2}
                    value={middayText}
                    onChange={(e) => setMiddayText(e.target.value)}
                    placeholder={
                      middayMode === 'meal'
                        ? isEn
                          ? 'e.g. Chicken rice, iced coffee...'
                          : 'เช่น ข้าวมันไก่, กาแฟดำ...'
                        : middayMode === 'expense'
                        ? isEn
                          ? 'Expense details...'
                          : 'รายละเอียดค่าใช้จ่าย...'
                        : isEn
                        ? 'Type a quick note...'
                        : 'พิมพ์บันทึกสั้นๆ...'
                    }
                    className="w-full rounded-xl border border-[#E5D4C1] dark:border-white/15 bg-[#FAF5EC] dark:bg-[#101714] p-3 text-sm"
                  />

                  <button
                    type="button"
                    onClick={() => {
                      handleSaveMidday();
                      setOpenQuickPanel(null);
                    }}
                    className="w-full min-h-[42px] rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-sm font-semibold transition-colors"
                  >
                    {isEn ? 'Save' : 'บันทึกลงสมุดวันนี้'}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* EVENING (17:00 - 20:59): Gentle Self-Care Nudge + Tomorrow Tasks & Shopping Shortcuts */}
          {period === 'evening' && (
            <div className="space-y-3">
              {/* Evening Gentle Self-Care Nudge */}
              <div className="px-3.5 py-2.5 rounded-2xl bg-[#F4F8F5] dark:bg-[#14231B] border border-[#2F6B4F]/20 flex items-center gap-2.5 text-xs text-[#2E4A3B] dark:text-[#B9DEC8]">
                <HeartPulse className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                <span className="leading-relaxed">
                  {adaptiveTone.tone === 'compassion'
                    ? isEn
                      ? 'Drop your shoulders, sip warm water, and let tonight be completely gentle.'
                      : 'วางภาระของวันนี้ลงก่อนนะ พักไหล่ ดื่มน้ำอุ่น แล้วค่อยๆ ผ่อนคลายให้เต็มที่เลย'
                    : isEn
                    ? 'Time to switch off work mode — stretch lightly, enjoy dinner, and unwind.'
                    : 'ถึงเวลาปิดโหมดทำงานแล้วนะ แวะยืดเส้น ดื่มน้ำอุ่น แล้วพักผ่อนให้สบายใจกันเถอะ'}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => toggleQuickPanel('evening-tasks')}
                  className={`min-h-[42px] px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition-colors whitespace-nowrap ${
                    openQuickPanel === 'evening-tasks'
                      ? 'bg-[var(--accent)] text-white border-[var(--accent)] shadow-2xs'
                      : 'bg-[#FFFDF9] dark:bg-white/5 border-[#E5D4C1] dark:border-white/12 text-[#4A3525] dark:text-[#F4ECE4] hover:border-[var(--accent)]'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {unfinishedTasks.length === 0
                      ? isEn ? 'All Tasks Clear ✓' : 'เคลียร์งานครบแล้ว ✓'
                      : isEn ? `Pending Tasks (${unfinishedTasks.length})` : `งานค้างวันนี้ (${unfinishedTasks.length})`}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleQuickPanel('evening-followup')}
                  className={`min-h-[42px] px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition-colors whitespace-nowrap ${
                    openQuickPanel === 'evening-followup'
                      ? 'bg-[var(--accent)] text-white border-[var(--accent)] shadow-2xs'
                      : 'bg-[#FFFDF9] dark:bg-white/5 border-[#E5D4C1] dark:border-white/12 text-[#4A3525] dark:text-[#F4ECE4] hover:border-[var(--accent)]'
                  }`}
                >
                  <Plus className="w-3.5 h-3.5 shrink-0" />
                  <span>{isEn ? "Tomorrow's Task" : 'งานพรุ่งนี้'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleQuickPanel('evening-shopping')}
                  className={`min-h-[42px] px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition-colors whitespace-nowrap ${
                    openQuickPanel === 'evening-shopping'
                      ? 'bg-[var(--accent)] text-white border-[var(--accent)] shadow-2xs'
                      : 'bg-[#FFFDF9] dark:bg-white/5 border-[#E5D4C1] dark:border-white/12 text-[#4A3525] dark:text-[#F4ECE4] hover:border-[var(--accent)]'
                  }`}
                >
                  <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
                  <span>{isEn ? '+ Shopping List' : '+ รายการซื้อของ'}</span>
                </button>
                <button
                  type="button"
                  onClick={openQuickDailyNotePanel}
                  className={`min-h-[42px] px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition-colors whitespace-nowrap ${
                    openQuickPanel === 'quick-daily-note'
                      ? 'bg-[var(--accent)] text-white border-[var(--accent)] shadow-2xs'
                      : 'bg-[#FFFDF9] dark:bg-white/5 border-[#E5D4C1] dark:border-white/12 text-[#4A3525] dark:text-[#F4ECE4] hover:border-[var(--accent)]'
                  }`}
                >
                  <PenLine className="w-3.5 h-3.5 shrink-0" />
                  <span>{isEn ? '+ Note' : '+ โน้ต'}</span>
                </button>
              </div>

              {openQuickPanel === 'quick-daily-note' && (
                <div className="p-3.5 rounded-2xl bg-[#FFFDF9] dark:bg-[#17211C] border border-[#E5D4C1] dark:border-white/12 space-y-2.5">
                  <textarea
                    ref={quickDailyNoteInputRef}
                    rows={3}
                    value={quickDailyNoteText}
                    onChange={(e) => setQuickDailyNoteText(e.target.value)}
                    placeholder={
                      isEn ? 'Write a quick daily note...' : 'พิมพ์บันทึกสั้นๆ ของวันนี้...'
                    }
                    className="w-full rounded-xl border border-[#E5D4C1] dark:border-white/15 bg-[#FAF5EC] dark:bg-[#101714] p-3 text-sm focus:outline-none focus:border-[var(--accent)]"
                  />
                  <button
                    type="button"
                    disabled={!quickDailyNoteText.trim()}
                    onClick={handleSaveQuickDailyNote}
                    className="w-full min-h-[42px] rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-45 text-white text-xs sm:text-sm font-semibold transition-colors"
                  >
                    {isEn ? 'Save Note' : 'บันทึกโน้ตวันนี้'}
                  </button>
                </div>
              )}

              {openQuickPanel === 'evening-tasks' && (
                unfinishedTasks.length === 0 ? (
                  <div className="p-5 text-center rounded-2xl border border-dashed border-[#E5D4C1] dark:border-white/15 bg-[#FFFDF9] dark:bg-white/5">
                    <CheckCircle2 className="w-7 h-7 text-[var(--accent)] mx-auto mb-1.5" />
                    <p className="text-xs font-medium text-[#4A3525] dark:text-[#F4ECE4]">
                      {isEn
                        ? 'All caught up! No pending tasks left today.'
                        : 'วันนี้ไม่มีงานค้างเหลือแล้ว พักผ่อนให้เต็มที่นะ'}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <DismissibleHint
                      storageKey="cattery_hint_assistant_evening_swipe"
                      dismissLabel={isEn ? 'Dismiss hint' : 'ปิดคำแนะนำ'}
                      className="px-1"
                      textClassName="text-[#7A5E48] dark:text-[#C8B7A6]"
                      text={
                        isEn
                          ? 'Swipe right Snooze · Swipe left Done'
                          : 'ปัดขวา เลื่อน · ปัดซ้าย เสร็จแล้ว'
                      }
                    />
                    {[
                      {
                        key: 'work',
                        heading: isEn ? 'Work Tasks' : 'งานที่ค้าง',
                        items: workUnfinishedTasks,
                      },
                      {
                        key: 'other',
                        heading: isEn ? 'Other Tasks' : 'รายการอื่นๆ',
                        items: otherUnfinishedTasks,
                      },
                    ]
                      .filter((grp) => grp.items.length > 0)
                      .map((grp) => (
                        <div key={grp.key} className="space-y-2">
                          <div className="text-xs font-semibold text-[#7A5E48] dark:text-[#C8B7A6] px-0.5">
                            {grp.heading} ({grp.items.length})
                          </div>
                          {grp.items.map((task) => {
                            const isPickingCustom = rescheduleTaskId === task.id;
                            return (
                              <SwipeablePendingTaskCard
                                key={task.id}
                                task={task}
                                isEn={isEn}
                                tomorrowKey={tomorrowKey}
                                nextMondayKey={nextMondayKey}
                                isPickingCustom={isPickingCustom}
                                rescheduleDate={rescheduleDate}
                                rescheduleTime={rescheduleTime}
                                onChangeRescheduleDate={setRescheduleDate}
                                onChangeRescheduleTime={setRescheduleTime}
                                onTogglePickCustom={() => {
                                  if (isPickingCustom) {
                                    setRescheduleTaskId(null);
                                  } else {
                                    setRescheduleTaskId(task.id);
                                    setRescheduleDate(tomorrowKey);
                                    setRescheduleTime(task.reminderTime || '09:00');
                                  }
                                }}
                                onComplete={() => handleCompletePendingTask(task)}
                                onSnoozeTomorrow={() =>
                                  handleRescheduleAction(
                                    task,
                                    tomorrowKey,
                                    isEn ? 'Tomorrow' : 'วันพรุ่งนี้'
                                  )
                                }
                                onSnoozeMonday={() =>
                                  handleRescheduleAction(
                                    task,
                                    nextMondayKey,
                                    isEn ? `Next Mon (${nextMondayKey})` : `วันจันทร์หน้า (${nextMondayKey})`
                                  )
                                }
                                onConfirmCustom={() =>
                                  handleRescheduleAction(
                                    task,
                                    rescheduleDate,
                                    rescheduleDate,
                                    rescheduleTime
                                  )
                                }
                              />
                            );
                          })}
                        </div>
                      ))}
                  </div>
                )
              )}

              {openQuickPanel === 'evening-followup' && (
                <div className="p-3.5 rounded-2xl bg-[#FFFDF9] dark:bg-[#17211C] border border-[#E5D4C1] dark:border-white/12 space-y-2.5">
                  <div className="flex flex-wrap gap-1.5">
                    {eveningGuides.slice(0, 4).map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => setFollowUpText(chip)}
                        className="px-2.5 py-1 rounded-lg bg-[#FAF5EC] dark:bg-white/5 border border-[#E5D4C1]/80 dark:border-white/10 text-[11px] text-[#7A5E48] dark:text-[#C8B7A6] hover:border-[var(--accent)]"
                      >
                        {chip}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-2 min-w-0">
                    <input
                      type="text"
                      value={followUpText}
                      onChange={(e) => setFollowUpText(e.target.value)}
                      placeholder={
                        isEn ? 'e.g. Follow up email tomorrow...' : 'เช่น ติดตามอีเมลพรุ่งนี้เช้า...'
                      }
                      className="flex-1 min-w-0 min-h-[42px] rounded-xl border border-[#E5D4C1] dark:border-white/15 bg-[#FAF5EC] dark:bg-[#101714] px-3 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!followUpText.trim()) return;
                        const txt = followUpText.trim();
                        onAddBuJoEntry({
                          date: tomorrowKey,
                          type: 'task',
                          content: txt,
                          topic: isEn ? 'Follow-up' : 'ติดตามต่อ',
                          folder: 'หน้าหลัก',
                          reminderEnabled: noteReminderOn,
                          reminderDate: noteReminderOn ? noteReminderDate : undefined,
                          reminderTime: noteReminderOn ? noteReminderTime : undefined,
                        });
                        setFollowUpText('');
                        markCardCompleted(`evening-guide-${txt}`);
                        setOpenQuickPanel(null);
                        showSaved(
                          isEn
                            ? `Added for tomorrow: "${txt}"`
                            : `เพิ่มงานพรุ่งนี้แล้ว: "${txt}"`
                        );
                        onActionToast?.(
                          isEn ? 'Tomorrow task added' : 'เพิ่มงานวันพรุ่งนี้แล้ว',
                          `"${txt}"`
                        );
                      }}
                      className="min-h-[42px] px-4 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold whitespace-nowrap shrink-0"
                    >
                      {isEn ? 'Add' : 'เพิ่มงาน'}
                    </button>
                  </div>
                </div>
              )}

              {openQuickPanel === 'evening-shopping' && (
                <div className="p-3.5 rounded-2xl bg-[#FFFDF9] dark:bg-[#17211C] border border-[#E5D4C1] dark:border-white/12 space-y-2.5">
                  <div className="text-xs font-semibold text-[#4A3525] dark:text-[#F4ECE4]">
                    {isEn ? 'Quick Add to Shopping List' : 'เพิ่มของที่ต้องซื้อเข้าบ้าน'}
                  </div>
                  <div className="flex items-center gap-2 min-w-0">
                    <input
                      type="text"
                      value={shoppingItemText}
                      onChange={(e) => setShoppingItemText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && shoppingItemText.trim()) {
                          e.preventDefault();
                          const itemName = shoppingItemText.trim();
                          if (onAddShoppingItem) {
                            onAddShoppingItem({ name: itemName, category: 'home' });
                          } else {
                            onAddBuJoEntry({
                              date: todayKey,
                              type: 'task',
                              content: isEn ? `Buy: ${itemName}` : `ซื้อของ: ${itemName}`,
                              topic: isEn ? 'Shopping List' : 'รายการซื้อของ',
                              folder: 'บ้านและกิจวัตร',
                              reminderEnabled: false,
                            });
                          }
                          setShoppingItemText('');
                          setOpenQuickPanel(null);
                          showSaved(
                            isEn
                              ? `Added to shopping list: "${itemName}"`
                              : `เพิ่มลงรายการซื้อของแล้ว: "${itemName}"`
                          );
                          onActionToast?.(
                            isEn ? 'Added to Shopping List' : 'เพิ่มลงรายการซื้อของแล้ว',
                            itemName
                          );
                        }
                      }}
                      placeholder={
                        isEn
                          ? 'e.g. Milk, eggs, cat litter...'
                          : 'เช่น นมสด, ไข่ไก่, ทรายแมว...'
                      }
                      className="flex-1 min-w-0 min-h-[42px] rounded-xl border border-[#E5D4C1] dark:border-white/15 bg-[#FAF5EC] dark:bg-[#101714] px-3 text-sm"
                    />
                    <button
                      type="button"
                      disabled={!shoppingItemText.trim()}
                      onClick={() => {
                        const itemName = shoppingItemText.trim();
                        if (!itemName) return;
                        if (onAddShoppingItem) {
                          onAddShoppingItem({ name: itemName, category: 'home' });
                        } else {
                          onAddBuJoEntry({
                            date: todayKey,
                            type: 'task',
                            content: isEn ? `Buy: ${itemName}` : `ซื้อของ: ${itemName}`,
                            topic: isEn ? 'Shopping List' : 'รายการซื้อของ',
                            folder: 'บ้านและกิจวัตร',
                            reminderEnabled: false,
                          });
                        }
                        setShoppingItemText('');
                        setOpenQuickPanel(null);
                        showSaved(
                          isEn
                            ? `Added to shopping list: "${itemName}"`
                            : `เพิ่มลงรายการซื้อของแล้ว: "${itemName}"`
                        );
                        onActionToast?.(
                          isEn ? 'Added to Shopping List' : 'เพิ่มลงรายการซื้อของแล้ว',
                          itemName
                        );
                      }}
                      className="min-h-[42px] px-4 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-45 text-white text-xs font-semibold whitespace-nowrap shrink-0"
                    >
                      {isEn ? 'Add' : 'เพิ่มรายการ'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* NIGHT / BEDTIME: Daily Reflection Wrap-up + Health Summary + Mood & Diary Shortcuts */}
          {period === 'night' && (
            <div className="space-y-3">
              {lateNightNow && (
                <div className="px-3.5 py-2 rounded-xl bg-indigo-100/80 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-500/40 flex items-start gap-2 text-xs font-semibold text-indigo-900 dark:text-indigo-200">
                  <span aria-hidden="true" className="shrink-0">🌙</span>
                  <span className="leading-snug break-words">
                    {isEn
                      ? `${getWeekdayName(todayDate, 'en')} night (resets ${getDayStartCutoffLabel(customDayStart, 'en')})`
                      : `คืนวัน${getWeekdayName(todayDate, 'th')} (ตัดรอบ ${getDayStartCutoffLabel(customDayStart, 'th')})`}
                  </span>
                </div>
              )}

              {/* Today's Bedtime Reflection Wrap-up (Collapsible Accordion, default collapsed) */}
              <div className="rounded-2xl bg-[#FFFDF9] dark:bg-white/5 border border-[#E5D4C1]/80 dark:border-white/10 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setBedtimeWrapupExpanded((prev) => !prev)}
                  aria-expanded={bedtimeWrapupExpanded}
                  className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-black/[0.02] dark:hover:bg-white/[0.03] transition-colors"
                >
                  <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 min-w-0 text-xs">
                    <BookOpen className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                    <span className="font-semibold text-[#4A3525] dark:text-[#F4ECE4] break-words">
                      {isEn ? "Today's Wrap-up" : 'สรุปเรื่องราววันนี้ก่อนนอน'}
                    </span>
                    <span className="text-black/25 dark:text-white/25" aria-hidden="true">·</span>
                    <span className="text-[11px] font-mono-num text-[#7A5E48] dark:text-[#C8B7A6] whitespace-nowrap">
                      {isEn
                        ? `${todayCompletedTasksCount} done · ${completedGoalsTodayCount}/${activeGoals.length} goals`
                        : `เสร็จ ${todayCompletedTasksCount} งาน · เป้า ${completedGoalsTodayCount}/${activeGoals.length}`}
                    </span>
                  </div>
                  {bedtimeWrapupExpanded ? (
                    <ChevronUp className="w-4 h-4 text-[#7A5E48] dark:text-[#C8B7A6] shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-[#7A5E48] dark:text-[#C8B7A6] shrink-0" />
                  )}
                </button>

                {bedtimeWrapupExpanded && (
                  <div className="px-3.5 pb-3.5 pt-2.5 border-t border-[#E5D4C1]/60 dark:border-white/10 space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[#7A5E48] dark:text-[#C8B7A6]">
                      <span>{isEn ? 'Journal activity today' : 'บันทึกทั้งหมดของวันนี้'}</span>
                      <span className="font-mono-num font-semibold">
                        {isEn ? `${todayEntries.length} logs` : `${todayEntries.length} บันทึก`}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <div className="rounded-xl bg-[#FAF5EC] dark:bg-white/5 px-2.5 py-2 min-w-0">
                        <div className="text-[10px] text-[#7A5E48] dark:text-[#C8B7A6] whitespace-nowrap">
                          {isEn ? 'Done' : 'งานเสร็จ'}
                        </div>
                        <div className="text-xs sm:text-sm font-bold font-mono-num text-[#4A3525] dark:text-[#F4ECE4] mt-0.5 whitespace-nowrap">
                          {todayCompletedTasksCount} {isEn ? '' : 'งาน'}
                        </div>
                      </div>
                      <div className="rounded-xl bg-[#FAF5EC] dark:bg-white/5 px-2.5 py-2 min-w-0">
                        <div className="text-[10px] text-[#7A5E48] dark:text-[#C8B7A6] whitespace-nowrap">
                          {isEn ? 'Goals' : 'เป้าหมาย'}
                        </div>
                        <div className="text-xs sm:text-sm font-bold font-mono-num text-[#4A3525] dark:text-[#F4ECE4] mt-0.5 whitespace-nowrap">
                          {completedGoalsTodayCount}/{activeGoals.length}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={scrollToTopPeriodMoodBar}
                        className="rounded-xl bg-[#FAF5EC] dark:bg-white/5 hover:border-[var(--accent)] border border-transparent px-2.5 py-2 text-left transition-colors min-w-0"
                      >
                        <div className="text-[10px] text-[#7A5E48] dark:text-[#C8B7A6] whitespace-nowrap">
                          {isEn ? 'Mood' : 'อารมณ์'}
                        </div>
                        <div className="text-xs font-bold text-[#4A3525] dark:text-[#F4ECE4] mt-0.5 leading-snug break-words">
                          {effectivePeriodMoodScore
                            ? `${MOOD_META[effectivePeriodMoodScore].emoji} ${
                                isEn
                                  ? MOOD_META[effectivePeriodMoodScore].labelEn
                                  : MOOD_META[effectivePeriodMoodScore].labelTh
                              }`
                            : isEn
                            ? 'Check in ↑'
                            : 'เช็กอินด้านบน ↑'}
                        </div>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Regular Daily Bedtime Steps Tracker (Always visible at Bedtime when trackStepsEnabled !== false) */}
              {trackStepsEnabled !== false && (() => {
                const todayHcRec = healthData?.recordsByDate?.[todayKey];
                const currentSteps = todayEffectiveHealth.stepsOrZero;
                const linkedStepGoal = activeGoals.find(
                  (g) =>
                    isActivePersonalGoal(g) &&
                    inferHealthConnectMetricForGoal(g) === 'steps' &&
                    isHealthConnectMetricCompatibleWithUnit('steps', g.unit)
                );
                const stepGoalTarget = linkedStepGoal
                  ? Math.max(1000, linkedStepGoal.dailyTarget)
                  : 6000;
                const stepPct = Math.min(100, Math.round((currentSteps / stepGoalTarget) * 100));

                const handleSaveBedtimeSteps = () => {
                  const parsed = Math.max(0, Math.round(Number(bedtimeStepsDraft.replace(/,/g, '')) || 0));
                  onUpdateDailyLog({
                    googleFitSteps: parsed,
                    googleFitSyncedSteps: parsed,
                    stepsDataSource: 'manual',
                    healthDataSource: 'manual',
                  });
                  setBedtimeStepsEditing(false);
                  showSaved(
                    isEn
                      ? `Saved ${parsed.toLocaleString('en-US')} steps`
                      : `บันทึกก้าวเดินวันนี้ ${parsed.toLocaleString('th-TH')} ก้าวแล้ว`
                  );
                };

                const hcUpdatedAt =
                  todayLog.healthConnectUpdatedAt || todayHcRec?.updatedAt || healthData?.lastSyncedAt;
                const workoutMinsToday = todayEffectiveHealth.workoutMinutesOrZero;
                const bedtimeOrigin = todayEffectiveHealth.overallSource;
                const bedtimeOriginLabel = formatHealthSourceLabel(bedtimeOrigin, isEn);

                const handleSaveBedtimeWorkout = () => {
                  const parsed = Math.max(
                    0,
                    Math.min(1440, Math.round(Number(bedtimeWorkoutDraft.replace(/,/g, '')) || 0))
                  );
                  onUpdateDailyLog({
                    workoutMinutes: parsed,
                    workoutDataSource: 'manual',
                    healthDataSource: 'manual',
                  });
                  setBedtimeWorkoutEditing(false);
                  showSaved(
                    isEn
                      ? `Saved ${parsed.toLocaleString('en-US')} workout mins`
                      : `บันทึกเวลาออกกำลังกายวันนี้ ${parsed.toLocaleString('th-TH')} นาทีแล้ว`
                  );
                };

                return (
                  <div className="rounded-2xl bg-[#FFFDF9] dark:bg-[#17211C] border border-[#E5D4C1] dark:border-white/12 overflow-hidden">
                    {/* Single Consolidated Bedtime Health Summary Collapsible Header */}
                    <button
                      type="button"
                      onClick={() => setBedtimeHealthExpanded((prev) => !prev)}
                      aria-expanded={bedtimeHealthExpanded}
                      className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-black/[0.02] dark:hover:bg-white/[0.03] transition-colors"
                    >
                      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 min-w-0 text-xs">
                        <Activity className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                        <span className="font-semibold text-[#4A3525] dark:text-[#F4ECE4] whitespace-nowrap">
                          {isEn ? "Today's Health Summary" : 'สรุปสุขภาพวันนี้'}
                        </span>
                        <span className="text-black/25 dark:text-white/25" aria-hidden="true">·</span>
                        <span className="text-[11px] font-mono-num text-[#7A5E48] dark:text-[#C8B7A6] whitespace-nowrap">
                          {currentSteps > 0 ||
                          workoutMinsToday > 0 ||
                          (actualSleepMins !== null && actualSleepMins > 0) ? (
                            <>
                              {currentSteps.toLocaleString(isEn ? 'en-US' : 'th-TH')}{' '}
                              {isEn ? 'steps' : 'ก้าว'}
                              {actualSleepMins !== null && actualSleepMins > 0
                                ? ` · ${formatSleepDuration(actualSleepMins, isEn)}`
                                : ''}
                              {workoutMinsToday > 0
                                ? isEn
                                  ? ` · ${workoutMinsToday} min`
                                  : ` · ${workoutMinsToday} นาที`
                                : ''}
                            </>
                          ) : (
                            <span className="font-sans">
                              {isEn ? 'Not logged yet' : 'ยังไม่ได้บันทึก'}
                            </span>
                          )}
                        </span>
                      </div>
                      {bedtimeHealthExpanded ? (
                        <ChevronUp className="w-4 h-4 text-[#7A5E48] dark:text-[#C8B7A6] shrink-0" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-[#7A5E48] dark:text-[#C8B7A6] shrink-0" />
                      )}
                    </button>

                    {bedtimeHealthExpanded && (
                      <div className="px-3.5 pb-3.5 pt-2.5 border-t border-[#E5D4C1]/60 dark:border-white/10 space-y-3">
                        {(bedtimeOrigin && bedtimeOriginLabel) || hcUpdatedAt ? (
                          <div className="flex justify-end">
                            {bedtimeOrigin && bedtimeOriginLabel ? (
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold ${
                                  bedtimeOrigin === 'manual'
                                    ? 'bg-amber-500/12 text-amber-800 dark:text-amber-300 border border-amber-500/25'
                                    : bedtimeOrigin === 'health_connect'
                                    ? 'bg-emerald-500/12 text-[#2F6B4F] dark:text-[#7AC49D]'
                                    : 'bg-sky-500/12 text-sky-800 dark:text-sky-300 border border-sky-500/25'
                                }`}
                              >
                                <span>
                                  {bedtimeOriginLabel}
                                  {bedtimeOrigin === 'health_connect' && hcUpdatedAt
                                    ? ` · ${formatHealthSyncTimestamp(hcUpdatedAt, isEn)}`
                                    : ''}
                                </span>
                              </span>
                            ) : hcUpdatedAt ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/12 text-[#2F6B4F] dark:text-[#7AC49D] text-[10px] font-semibold font-mono-num">
                                <span>
                                  {isEn ? 'Synced' : 'ซิงก์แล้ว'} · {formatHealthSyncTimestamp(hcUpdatedAt, isEn)}
                                </span>
                              </span>
                            ) : null}
                          </div>
                        ) : null}

                        {/* Consolidated Metrics: Today's Steps + Workout Minutes (Full-width 1-col in Senior Mode) */}
                        <div className="grid grid-cols-2 gap-2" data-senior-single-col="true">
                          <div className="rounded-xl bg-[#FAF5EC] dark:bg-white/5 border border-[#E5D4C1]/70 dark:border-white/10 p-3 space-y-1.5">
                            <div className="flex items-center gap-1.5 text-[11px] text-[#7A5E48] dark:text-[#C8B7A6] whitespace-nowrap">
                              <Footprints className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                              <span>{isEn ? 'Steps' : 'ก้าวเดินวันนี้'}</span>
                            </div>
                            <div className="flex items-baseline gap-1.5 flex-wrap">
                              <span className="text-sm font-mono-num font-bold text-[#4A3525] dark:text-[#F4ECE4]">
                                {currentSteps.toLocaleString(isEn ? 'en-US' : 'th-TH')}
                              </span>
                              <span className="text-[11px] text-[#7A5E48] dark:text-[#C8B7A6]">
                                {isEn ? 'steps' : 'ก้าว'} ({stepPct}%)
                              </span>
                            </div>
                            <div className="h-1.5 rounded-full bg-[#E5D4C1]/70 dark:bg-white/10 overflow-hidden">
                              <div
                                className="h-full rounded-full bg-[var(--accent)] transition-all"
                                style={{ width: `${stepPct}%` }}
                              />
                            </div>
                          </div>

                          <div className="rounded-xl bg-[#FAF5EC] dark:bg-white/5 border border-[#E5D4C1]/70 dark:border-white/10 p-3 space-y-1.5">
                            <div className="flex items-center gap-1.5 text-[11px] text-[#7A5E48] dark:text-[#C8B7A6] whitespace-nowrap">
                              <span aria-hidden="true">🏃</span>
                              <span>{isEn ? 'Workouts' : 'ออกกำลังกาย'}</span>
                            </div>
                            <div className="flex items-baseline gap-1 flex-wrap">
                              <span className="text-sm font-mono-num font-bold text-[#4A3525] dark:text-[#F4ECE4]">
                                {workoutMinsToday > 0 ? workoutMinsToday : '—'}
                              </span>
                              <span className="text-[11px] text-[#7A5E48] dark:text-[#C8B7A6]">
                                {isEn ? 'min' : 'นาที'}
                              </span>
                            </div>
                            <div className="text-[10px] text-[#7A5E48] dark:text-[#C8B7A6]">
                              {workoutMinsToday > 0
                                ? isEn
                                  ? 'Active today ✓'
                                  : 'ขยับร่างกายแล้ว ✓'
                                : isEn
                                ? 'No workout synced yet'
                                : 'ยังไม่พบเวลาออกกำลังกาย'}
                            </div>
                          </div>
                        </div>

                        {/* Unified Health Connect Sync, Import, and Manual Steps Actions */}
                        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                          {(onSyncNativeHealthConnect || (onSyncHealthConnectGoalsNow && todayHcRec)) && (
                            <button
                              type="button"
                              disabled={nativeHealthSyncBusy}
                              onClick={async () => {
                                if (!isPro) {
                                  onRequestPro?.('sync');
                                  return;
                                }
                                if (onSyncNativeHealthConnect) {
                                  await onSyncNativeHealthConnect(true);
                                }
                                onSyncHealthConnectGoalsNow?.(todayKey);
                                showSaved(
                                  isEn
                                    ? 'Synced steps & workouts from Health Connect'
                                    : 'ซิงก์ข้อมูลก้าวเดินและการออกกำลังกายจาก Health Connect แล้ว'
                                );
                              }}
                              className={`min-h-[34px] px-3 rounded-xl text-[11px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-60 transition-colors ${
                                !isPro
                                  ? 'bg-[#FFF6E6] dark:bg-[#2B2314] border border-[#D99B38]/45 text-[#9A6012] dark:text-[#F0B45A] hover:bg-[#FCEFD2] dark:hover:bg-[#352B19]'
                                  : 'bg-[#2F6B4F] hover:bg-[#25573F] text-white'
                              }`}
                            >
                              {!isPro ? (
                                <Lock className="w-3.5 h-3.5 shrink-0" />
                              ) : (
                                <RefreshCw
                                  className={`w-3.5 h-3.5 shrink-0 ${
                                    nativeHealthSyncBusy ? 'animate-spin' : ''
                                  }`}
                                />
                              )}
                              <span>
                                {!isPro
                                  ? isEn
                                    ? 'Sync Health Connect · Pro'
                                    : 'ซิงก์ Health Connect · Pro'
                                  : isEn
                                  ? 'Sync Health Connect'
                                  : 'ซิงก์ Health Connect'}
                              </span>
                            </button>
                          )}
                          {onSaveHealthToDiary &&
                            (currentSteps > 0 ||
                              workoutMinsToday > 0 ||
                              todayEffectiveHealth.sleepMinutesOrZero > 0) && (
                              <button
                                type="button"
                                onClick={() => {
                                  const res = onSaveHealthToDiary(todayKey);
                                  if (res.saved) {
                                    showSaved(
                                      isEn
                                        ? 'Saved health summary to Daily Journal'
                                        : 'บันทึกสรุปสุขภาพลงไดอารี่วันนี้แล้ว'
                                    );
                                  }
                                }}
                                className="min-h-[34px] px-2.5 rounded-xl border border-[#2F6B4F]/35 bg-[#2F6B4F]/10 text-[#2F6B4F] dark:text-[#7AC49D] hover:bg-[#2F6B4F]/18 text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap transition-colors"
                              >
                                <BookOpen className="w-3 h-3 shrink-0" />
                                <span>{isEn ? 'Save to Journal' : 'บันทึกลงไดอารี่'}</span>
                              </button>
                            )}
                          {onImportHealthConnect && (
                            <button
                              type="button"
                              disabled={healthConnectBusy}
                              onClick={() => {
                                if (!isPro) {
                                  onRequestPro?.('sync');
                                  return;
                                }
                                healthConnectFileRef.current?.click();
                              }}
                              className={`min-h-[34px] px-2.5 rounded-xl border text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap transition-colors ${
                                !isPro
                                  ? 'border-[#D99B38]/45 bg-[#FFF9EC] dark:bg-[#2B2314] text-[#9A6012] dark:text-[#F0B45A]'
                                  : 'border-[#E5D4C1] dark:border-white/15 bg-white dark:bg-white/5 text-[#5E6B63] dark:text-[#C5D1CA]'
                              }`}
                            >
                              {!isPro ? (
                                <Lock className="w-3 h-3 shrink-0" />
                              ) : (
                                <Upload className="w-3 h-3 shrink-0" />
                              )}
                              <span>
                                {!isPro
                                  ? isEn
                                    ? 'Import · Pro'
                                    : 'นำเข้าไฟล์ · Pro'
                                  : isEn
                                  ? 'Import'
                                  : 'นำเข้า'}
                              </span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setBedtimeStepsDraft(currentSteps > 0 ? String(currentSteps) : '');
                              setBedtimeWorkoutEditing(false);
                              setBedtimeStepsEditing((v) => !v);
                            }}
                            className="min-h-[34px] px-3 rounded-xl bg-[var(--accent-soft)] text-[11px] font-semibold text-[var(--accent)] dark:text-[var(--accent-dark-text)] whitespace-nowrap"
                          >
                            {bedtimeStepsEditing ? (isEn ? 'Close' : 'ปิด') : isEn ? 'Log steps' : 'กรอกก้าวเดิน'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setBedtimeWorkoutDraft(workoutMinsToday > 0 ? String(workoutMinsToday) : '');
                              setBedtimeStepsEditing(false);
                              setBedtimeWorkoutEditing((v) => !v);
                            }}
                            className="min-h-[34px] px-3 rounded-xl bg-amber-500/12 text-[11px] font-semibold text-amber-800 dark:text-amber-300 border border-amber-500/25 whitespace-nowrap"
                          >
                            {bedtimeWorkoutEditing
                              ? isEn
                                ? 'Close'
                                : 'ปิด'
                              : isEn
                              ? 'Log workout'
                              : 'กรอกออกกำลังกาย'}
                          </button>
                        </div>

                        {(bedtimeStepsEditing || (!bedtimeWorkoutEditing && currentSteps === 0)) && (
                          <div className="pt-1.5 border-t border-[#E5D4C1]/60 dark:border-white/10 space-y-1.5">
                            <label className="block text-[11px] font-medium text-[#7A5E48] dark:text-[#C8B7A6]">
                              {isEn ? 'Log steps today' : 'กรอกจำนวนก้าววันนี้'}
                            </label>
                            <div className="flex items-center gap-2">
                              <input
                                type="number"
                                min={0}
                                max={200000}
                                inputMode="numeric"
                                value={bedtimeStepsDraft}
                                onChange={(e) => setBedtimeStepsDraft(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    handleSaveBedtimeSteps();
                                  }
                                }}
                                placeholder={isEn ? 'e.g. 6,000' : 'เช่น 6,000'}
                                className="flex-1 min-w-0 min-h-[42px] rounded-xl border border-[#E5D4C1] dark:border-white/15 bg-[#FAF5EC] dark:bg-[#101714] px-3.5 text-sm font-mono-num"
                              />
                              <button
                                type="button"
                                onClick={handleSaveBedtimeSteps}
                                className="min-h-[42px] px-4 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold whitespace-nowrap shrink-0"
                              >
                                {isEn ? 'Save' : 'บันทึก'}
                              </button>
                            </div>
                          </div>
                        )}

                        {bedtimeWorkoutEditing && (
                          <div className="pt-1.5 border-t border-[#E5D4C1]/60 dark:border-white/10 space-y-1.5">
                            <label className="block text-[11px] font-medium text-[#7A5E48] dark:text-[#C8B7A6]">
                              {isEn ? 'Workout minutes today' : 'กรอกเวลาออกกำลังกายวันนี้ (นาที)'}
                            </label>
                            <div className="flex items-center gap-2">
                              <input
                                type="number"
                                min={0}
                                max={1440}
                                inputMode="numeric"
                                value={bedtimeWorkoutDraft}
                                onChange={(e) => setBedtimeWorkoutDraft(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    handleSaveBedtimeWorkout();
                                  }
                                }}
                                placeholder={isEn ? 'e.g. 30' : 'เช่น 30'}
                                className="flex-1 min-w-0 min-h-[42px] rounded-xl border border-[#E5D4C1] dark:border-white/15 bg-[#FAF5EC] dark:bg-[#101714] px-3.5 text-sm font-mono-num"
                              />
                              <button
                                type="button"
                                onClick={handleSaveBedtimeWorkout}
                                className="min-h-[42px] px-4 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold whitespace-nowrap shrink-0"
                              >
                                {isEn ? 'Save' : 'บันทึก'}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Bedtime Quick Action Buttons */}
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  {
                    id: 'night-mood',
                    label: hasBedtimeMoodLoggedToday
                      ? isEn ? 'Mood Check-in ✓' : 'บันทึกอารมณ์ ✓'
                      : isEn ? '+ Mood Check-in' : '+ บันทึกอารมณ์',
                  },
                  {
                    id: 'night-story',
                    label: bedtimeStory.trim()
                      ? isEn ? 'Bedtime Journal ✓' : 'ไดอารี่ก่อนนอน ✓'
                      : isEn ? '+ Bedtime Journal' : '+ บันทึกไดอารี่ก่อนนอน',
                  },
                  {
                    id: 'night-finance',
                    label: hasBedtimeFinanceClearedToday
                      ? isEn ? 'Expense ✓' : 'จดรายจ่าย ✓'
                      : isEn ? '+ Expense' : '+ จดรายจ่าย',
                  },
                  ...(unfinishedTasks.length > 0
                    ? [
                        {
                          id: 'night-tasks',
                          label: isEn
                            ? `Pending (${unfinishedTasks.length})`
                            : `งานค้าง (${unfinishedTasks.length})`,
                        },
                      ]
                    : []),
                  {
                    id: 'quick-daily-note',
                    label: isEn ? '+ Note' : '+ โน้ต',
                  },
                ].map((pill) => {
                  const active = pill.id !== 'night-mood' && openQuickPanel === pill.id;
                  return (
                    <button
                      key={pill.id}
                      type="button"
                      onClick={() => {
                        if (pill.id === 'night-mood') {
                          if (onOpenMoodCheckin) {
                            onOpenMoodCheckin();
                          } else {
                            scrollToTopPeriodMoodBar();
                          }
                          return;
                        }
                        if (pill.id === 'quick-daily-note') {
                          openQuickDailyNotePanel();
                          return;
                        }
                        toggleQuickPanel(pill.id);
                      }}
                      className={`min-h-[38px] px-3 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap inline-flex items-center gap-1 ${
                        active
                          ? 'bg-[var(--accent)] text-white border-[var(--accent)] shadow-2xs'
                          : 'bg-[#FFFDF9] dark:bg-white/5 border-[#E5D4C1] dark:border-white/12 text-[#4A3525] dark:text-[#F4ECE4] hover:border-[var(--accent)]'
                      }`}
                    >
                      {pill.id === 'quick-daily-note' && <PenLine className="w-3.5 h-3.5 shrink-0" />}
                      <span>{pill.label}</span>
                    </button>
                  );
                })}
              </div>

              {openQuickPanel === 'quick-daily-note' && (
                <div className="p-3.5 rounded-2xl bg-[#FFFDF9] dark:bg-[#17211C] border border-[#E5D4C1] dark:border-white/12 space-y-2.5">
                  <textarea
                    ref={quickDailyNoteInputRef}
                    rows={3}
                    value={quickDailyNoteText}
                    onChange={(e) => setQuickDailyNoteText(e.target.value)}
                    placeholder={
                      isEn ? 'Write a quick daily note...' : 'พิมพ์บันทึกสั้นๆ ของวันนี้...'
                    }
                    className="w-full rounded-xl border border-[#E5D4C1] dark:border-white/15 bg-[#FAF5EC] dark:bg-[#101714] p-3 text-sm focus:outline-none focus:border-[var(--accent)]"
                  />
                  <button
                    type="button"
                    disabled={!quickDailyNoteText.trim()}
                    onClick={handleSaveQuickDailyNote}
                    className="w-full min-h-[42px] rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-45 text-white text-xs sm:text-sm font-semibold transition-colors"
                  >
                    {isEn ? 'Save Note' : 'บันทึกโน้ตวันนี้'}
                  </button>
                </div>
              )}

              {/* Expanded Bedtime Panel: Unfinished Tasks */}
              {openQuickPanel === 'night-tasks' && unfinishedTasks.length > 0 && (
                <div className="p-3.5 rounded-2xl bg-[#FFFDF9] dark:bg-[#17211C] border border-[#E5D4C1] dark:border-white/12 space-y-2.5">
                  <DismissibleHint
                    storageKey="cattery_hint_assistant_night_swipe"
                    dismissLabel={isEn ? 'Dismiss hint' : 'ปิดคำแนะนำ'}
                    textClassName="text-[#7A5E48] dark:text-[#C8B7A6]"
                    text={
                      isEn
                        ? 'Swipe right Snooze · Swipe left Done'
                        : 'ปัดขวา เลื่อน · ปัดซ้าย เสร็จแล้ว'
                    }
                  />
                  <div className="space-y-2">
                    {[...otherUnfinishedTasks, ...workUnfinishedTasks].map((task) => {
                      const isPickingCustom = rescheduleTaskId === task.id;
                      return (
                        <SwipeablePendingTaskCard
                          key={task.id}
                          task={task}
                          isEn={isEn}
                          compact
                          tomorrowKey={tomorrowKey}
                          nextMondayKey={nextMondayKey}
                          isPickingCustom={isPickingCustom}
                          rescheduleDate={rescheduleDate}
                          rescheduleTime={rescheduleTime}
                          onChangeRescheduleDate={setRescheduleDate}
                          onChangeRescheduleTime={setRescheduleTime}
                          onTogglePickCustom={() => {
                            if (isPickingCustom) {
                              setRescheduleTaskId(null);
                            } else {
                              setRescheduleTaskId(task.id);
                              setRescheduleDate(tomorrowKey);
                              setRescheduleTime(task.reminderTime || '09:00');
                            }
                          }}
                          onComplete={() => handleCompletePendingTask(task)}
                          onSnoozeTomorrow={() =>
                            handleRescheduleAction(task, tomorrowKey, isEn ? 'Tomorrow' : 'วันพรุ่งนี้')
                          }
                          onSnoozeMonday={() =>
                            handleRescheduleAction(
                              task,
                              nextMondayKey,
                              isEn ? `Next Mon (${nextMondayKey})` : `วันจันทร์หน้า (${nextMondayKey})`
                            )
                          }
                          onConfirmCustom={() =>
                            handleRescheduleAction(task, rescheduleDate, rescheduleDate, rescheduleTime)
                          }
                        />
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Expanded Bedtime Panel: Finance */}
              {openQuickPanel === 'night-finance' && (
                <div className="p-3.5 rounded-2xl bg-[#FFFDF9] dark:bg-[#231B16] border border-[#E5D4C1] dark:border-[#3A2E26] space-y-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        { id: 'expense', th: 'รายจ่าย', en: 'Expense' },
                        { id: 'income', th: 'รายรับ', en: 'Income' },
                        { id: 'saving', th: 'เงินออม', en: 'Saving' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setBedtimeTxType(opt.id)}
                        className={`min-h-[34px] px-3 rounded-xl text-xs font-semibold border whitespace-nowrap transition-colors ${
                          bedtimeTxType === opt.id
                            ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
                            : 'bg-[#FAF5EC] dark:bg-white/5 border-[#E5D4C1] dark:border-white/15 text-[#7A5E48] dark:text-[#C8B7A6]'
                        }`}
                      >
                        {isEn ? opt.en : opt.th}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                    <input
                      type="number"
                      min={1}
                      step="any"
                      value={bedtimeTxAmount}
                      onChange={(e) => setBedtimeTxAmount(e.target.value)}
                      placeholder={isEn ? 'Amount (฿)' : 'จำนวนเงิน (บาท)'}
                      className="sm:col-span-2 min-h-[40px] rounded-xl border border-[#E5D4C1] dark:border-white/15 bg-[#FAF5EC] dark:bg-[#101714] px-3 text-xs font-mono-num"
                    />
                    <input
                      type="text"
                      value={bedtimeTxNote}
                      onChange={(e) => setBedtimeTxNote(e.target.value)}
                      placeholder={isEn ? 'Note (dinner, coffee...)' : 'รายละเอียด เช่น ข้าวเย็น, กาแฟ...'}
                      className="sm:col-span-3 min-h-[40px] rounded-xl border border-[#E5D4C1] dark:border-white/15 bg-[#FAF5EC] dark:bg-[#101714] px-3 text-xs"
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateDailyLog({ noSpendingDay: true });
                        markCardCompleted('bedtime-finance');
                        setOpenQuickPanel(null);
                        showSaved(isEn ? 'No-spend day recorded!' : 'บันทึกวันงดช้อปปิ้งแล้ว!');
                      }}
                      className="min-h-[36px] px-3 rounded-xl text-xs text-[#7A5E48] dark:text-[#C8B7A6] hover:bg-black/5 dark:hover:bg-white/10"
                    >
                      {isEn ? 'No spending today' : 'วันนี้ไม่ได้ใช้จ่าย'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const amt = Number(bedtimeTxAmount);
                        if (!amt || amt <= 0) return;
                        const label =
                          bedtimeTxNote.trim() ||
                          (bedtimeTxType === 'income'
                            ? isEn ? 'Daily income' : 'รายรับวันนี้'
                            : bedtimeTxType === 'saving'
                            ? isEn ? 'Daily saving' : 'ออมเงินวันนี้'
                            : isEn ? 'Daily expense' : 'ค่าใช้จ่ายวันนี้');
                        if (onAddTransaction) {
                          onAddTransaction({
                            date: todayKey,
                            type: bedtimeTxType,
                            amount: amt,
                            category:
                              bedtimeTxType === 'income'
                                ? 'รายรับ'
                                : bedtimeTxType === 'saving'
                                ? 'เงินออม'
                                : 'ค่าใช้จ่ายประจำวัน',
                            note: label,
                          });
                        } else {
                          onAddExpense(amt, label, 'ค่าใช้จ่ายประจำวัน');
                        }
                        setBedtimeTxAmount('');
                        setBedtimeTxNote('');
                        markCardCompleted('bedtime-finance');
                        setOpenQuickPanel(null);
                        const msg = isEn
                          ? `Logged ฿${amt.toLocaleString('en-US')} (${label})`
                          : `บันทึก ${amt.toLocaleString('th-TH')} บาท (${label}) แล้ว`;
                        finishAndNavigate(
                          isEn ? 'Finance entry saved' : 'บันทึกรายรับ-รายจ่ายแล้ว',
                          msg,
                          'dashboard-finance'
                        );
                      }}
                      className="min-h-[38px] px-4 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold whitespace-nowrap"
                    >
                      {isEn ? 'Save' : 'บันทึกรายการ'}
                    </button>
                  </div>
                </div>
              )}

              {/* Steps tracker is now displayed directly at the top of Bedtime when enabled */}
              {/* Mood check-in lives in the single top Period Mood Check-in bar (or main MoodCheckinModal via + บันทึกอารมณ์) */}

              {/* Expanded Bedtime Panel: Bedtime Story */}
              {openQuickPanel === 'night-story' && (
                <div className="p-3.5 rounded-2xl bg-[#FFFDF9] dark:bg-[#17211C] border border-[#E5D4C1] dark:border-white/12 space-y-2.5">
                  <textarea
                    rows={3}
                    value={bedtimeStory}
                    onChange={(e) => setBedtimeStory(e.target.value)}
                    placeholder={isEn ? 'Write a short bedtime reflection...' : 'เขียนเรื่องที่อยากเล่าก่อนนอน...'}
                    className="w-full rounded-xl border border-[#E5D4C1] dark:border-white/15 bg-[#FAF5EC] dark:bg-[#101714] p-3 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const trimmedStory = bedtimeStory.trim();
                      const prevSavedStory = (todayLog.bedtimeStory || '').trim();
                      onUpdateDailyLog({ bedtimeStory: trimmedStory });
                      if (trimmedStory) {
                        const candidateEntries =
                          todayEntries && todayEntries.length > 0
                            ? todayEntries
                            : (allEntries || []).filter((e) => e.date === todayKey);
                        const existingBedtimeEntry = candidateEntries.find(
                          (e) =>
                            e.type === 'note' &&
                            e.date === todayKey &&
                            e.status !== 'canceled' &&
                            (e.topic === 'บันทึกก่อนนอน' ||
                              e.topic === 'Bedtime Note' ||
                              (prevSavedStory.length > 0 && e.content.trim() === prevSavedStory))
                        );
                        if (existingBedtimeEntry) {
                          if (onUpdateBuJoEntry) {
                            onUpdateBuJoEntry(existingBedtimeEntry.id, {
                              content: trimmedStory,
                              topic: isEn ? 'Bedtime Note' : 'บันทึกก่อนนอน',
                            });
                          }
                        } else {
                          onAddBuJoEntry({
                            date: todayKey,
                            type: 'note',
                            content: trimmedStory,
                            topic: isEn ? 'Bedtime Note' : 'บันทึกก่อนนอน',
                            folder: 'หน้าหลัก',
                            tags: [isEn ? 'Daily Journal' : 'บันทึกประจำวัน'],
                            dimension: 'mental',
                            reminderEnabled: false,
                          });
                        }
                      }
                      setOpenQuickPanel(null);
                      finishAndNavigate(
                        isEn ? 'Bedtime note saved' : 'บันทึกเรื่องราวก่อนนอนแล้ว',
                        isEn ? 'Sleep well!' : 'หลับฝันดีนะคะ 🌙',
                        'dashboard-mood'
                      );
                    }}
                    className="w-full min-h-[42px] rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold"
                  >
                    {isEn ? 'Save Bedtime Note' : 'บันทึกก่อนนอน'}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* WEEKEND: Weekly Wrap-up + Weekend Routine Shortcuts */}
          {period === 'weekend' && (
            <div className="space-y-3">
              {(() => {
                const weekendSummary = computeWeekendWeeklySummary({
                  referenceDate: todayDate,
                  dailyLogs: effectiveDailyLogs,
                  allEntries: allEntries || todayEntries,
                  goals,
                  cats,
                  healthData,
                  language,
                });
                return (
                  <div className="space-y-2.5">
                    <button
                      type="button"
                      onClick={() => setWeekendSummaryExpanded((prev) => !prev)}
                      aria-expanded={weekendSummaryExpanded}
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-[#FFFDF9] dark:bg-white/5 border border-[#E5D4C1]/80 dark:border-white/10 flex items-center justify-between gap-2 text-left hover:border-[var(--accent)]/60 transition-colors"
                    >
                      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 min-w-0 text-xs">
                        <span aria-hidden="true" className="shrink-0">📊</span>
                        <span className="font-semibold text-[#4A3525] dark:text-[#F4ECE4] whitespace-nowrap">
                          {isEn ? 'Weekly Summary' : 'สรุปภาพรวมประจำสัปดาห์'}
                        </span>
                        <span className="text-black/25 dark:text-white/25" aria-hidden="true">·</span>
                        <span className="text-[11px] font-mono-num text-[#7A5E48] dark:text-[#C8B7A6] whitespace-nowrap">
                          {isEn
                            ? `${weekendSummary.activeDaysCount}/7 active days`
                            : `ดูแลตัวเอง ${weekendSummary.activeDaysCount}/7 วัน`}
                          {weekendSummary.dominantMood ? ` · ${weekendSummary.dominantMood.emoji}` : ''}
                        </span>
                      </div>
                      {weekendSummaryExpanded ? (
                        <ChevronUp className="w-4 h-4 text-[#7A5E48] dark:text-[#C8B7A6] shrink-0" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-[#7A5E48] dark:text-[#C8B7A6] shrink-0" />
                      )}
                    </button>

                    {weekendSummaryExpanded && (
                      <WeekendWeeklySummaryCard
                        summary={weekendSummary}
                        sisterAvatarSrc={sisterAvatarSrc}
                        language={language}
                        isPro={isPro}
                        onRequestPro={onRequestPro}
                        onOpenInsights={() => {
                          onClose();
                          onOpenInsights?.();
                        }}
                        onPlanNextWeek={() => {
                          onClose();
                          if (onPlanNextWeek) {
                            onPlanNextWeek();
                          } else {
                            onJumpToPlanner();
                          }
                        }}
                      />
                    )}
                  </div>
                );
              })()}

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => toggleQuickPanel('weekend-guides')}
                  className={`min-h-[38px] px-3 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap ${
                    openQuickPanel === 'weekend-guides'
                      ? 'bg-[var(--accent)] text-white border-[var(--accent)] shadow-2xs'
                      : 'bg-[#FFFDF9] dark:bg-white/5 border-[#E5D4C1] dark:border-white/12 text-[#4A3525] dark:text-[#F4ECE4] hover:border-[var(--accent)]'
                  }`}
                >
                  {isEn ? '+ Weekend Routine' : '+ เลือกกิจวัตรวันหยุด'}
                </button>
                <button
                  type="button"
                  onClick={() => toggleQuickPanel('weekend-custom')}
                  className={`min-h-[38px] px-3 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap ${
                    openQuickPanel === 'weekend-custom'
                      ? 'bg-[var(--accent)] text-white border-[var(--accent)] shadow-2xs'
                      : 'bg-[#FFFDF9] dark:bg-white/5 border-[#E5D4C1] dark:border-white/12 text-[#4A3525] dark:text-[#F4ECE4] hover:border-[var(--accent)]'
                  }`}
                >
                  {isEn ? '+ Custom Plan' : '+ เพิ่มแผนเอง'}
                </button>
                <button
                  type="button"
                  onClick={openQuickDailyNotePanel}
                  className={`min-h-[38px] px-3 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                    openQuickPanel === 'quick-daily-note'
                      ? 'bg-[var(--accent)] text-white border-[var(--accent)] shadow-2xs'
                      : 'bg-[#FFFDF9] dark:bg-white/5 border-[#E5D4C1] dark:border-white/12 text-[#4A3525] dark:text-[#F4ECE4] hover:border-[var(--accent)]'
                  }`}
                >
                  <PenLine className="w-3.5 h-3.5 shrink-0" />
                  <span>{isEn ? '+ Note' : '+ โน้ต'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setNoteReminderOn((v) => !v)}
                  className={`min-h-[38px] px-3 rounded-xl text-xs font-medium flex items-center gap-1.5 border ml-auto whitespace-nowrap ${
                    noteReminderOn
                      ? 'bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent-dark-text)] border-[var(--accent-border)]'
                      : 'bg-[#FAF5EC] dark:bg-white/5 border-[#E5D4C1] dark:border-white/10 text-[#7A5E48] dark:text-[#C8B7A6]'
                  }`}
                >
                  {noteReminderOn ? <Bell className="w-3.5 h-3.5" /> : <BellOff className="w-3.5 h-3.5" />}
                  <span>{noteReminderOn ? (isEn ? 'Reminder On' : 'แจ้งเตือนเปิด') : isEn ? 'Muted' : 'ปิดเตือน'}</span>
                </button>
              </div>

              {openQuickPanel === 'quick-daily-note' && (
                <div className="p-3.5 rounded-2xl bg-[#FFFDF9] dark:bg-[#17211C] border border-[#E5D4C1] dark:border-white/12 space-y-2.5">
                  <textarea
                    ref={quickDailyNoteInputRef}
                    rows={3}
                    value={quickDailyNoteText}
                    onChange={(e) => setQuickDailyNoteText(e.target.value)}
                    placeholder={
                      isEn ? 'Write a quick daily note...' : 'พิมพ์บันทึกสั้นๆ ของวันนี้...'
                    }
                    className="w-full rounded-xl border border-[#E5D4C1] dark:border-white/15 bg-[#FAF5EC] dark:bg-[#101714] p-3 text-sm focus:outline-none focus:border-[var(--accent)]"
                  />
                  <button
                    type="button"
                    disabled={!quickDailyNoteText.trim()}
                    onClick={handleSaveQuickDailyNote}
                    className="w-full min-h-[42px] rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-45 text-white text-xs sm:text-sm font-semibold transition-colors"
                  >
                    {isEn ? 'Save Note' : 'บันทึกโน้ตวันนี้'}
                  </button>
                </div>
              )}

              {openQuickPanel === 'weekend-guides' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {weekendGuides.map((g) => {
                    const alreadyAdded =
                      todayEntries.some((e) => e.content === g.label) ||
                      completedCards.includes(`weekend-${g.label}`);
                    if (alreadyAdded) return null;
                    return (
                      <button
                        key={g.label}
                        type="button"
                        onClick={() => {
                          onAddBuJoEntry({
                            date: todayKey,
                            type: 'task',
                            content: g.label,
                            topic: g.topic,
                            folder: g.folder,
                            reminderEnabled: noteReminderOn,
                            reminderDate: noteReminderOn ? noteReminderDate : undefined,
                            reminderTime: noteReminderOn ? noteReminderTime : undefined,
                          });
                          markCardCompleted(`weekend-${g.label}`);
                          showSaved(isEn ? `Added "${g.label}"` : `เพิ่ม "${g.label}" แล้ว`);
                        }}
                        className="min-h-[42px] px-3.5 rounded-xl text-xs font-medium border text-left flex items-center justify-between gap-2 transition-colors bg-[#FFFDF9] dark:bg-[#101714] border-[#E5D4C1] dark:border-white/10 hover:border-[var(--accent)]"
                      >
                        <span className="text-[#4A3525] dark:text-[#F4ECE4]">{g.label}</span>
                        <span className="text-[11px] font-semibold whitespace-nowrap shrink-0 text-[var(--accent)] dark:text-[var(--accent-dark-text)]">
                          + {isEn ? 'Add' : 'เพิ่ม'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {openQuickPanel === 'weekend-custom' && (
                <div className="flex items-center gap-2 min-w-0">
                  <input
                    type="text"
                    value={weekendCustomText}
                    onChange={(e) => setWeekendCustomText(e.target.value)}
                    placeholder={isEn ? 'Add your own weekend plan...' : 'พิมพ์แผนวันหยุดเพิ่มเติม...'}
                    className="flex-1 min-w-0 min-h-[42px] rounded-xl border border-[#E5D4C1] dark:border-white/15 bg-[#FAF5EC] dark:bg-[#101714] px-3 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!weekendCustomText.trim()) return;
                      const txt = weekendCustomText.trim();
                      onAddBuJoEntry({
                        date: todayKey,
                        type: 'task',
                        content: txt,
                        topic: isEn ? 'Weekend' : 'สุดสัปดาห์',
                        folder: 'บ้านและกิจวัตร',
                        reminderEnabled: noteReminderOn,
                        reminderDate: noteReminderOn ? noteReminderDate : undefined,
                        reminderTime: noteReminderOn ? noteReminderTime : undefined,
                      });
                      setWeekendCustomText('');
                      setOpenQuickPanel(null);
                      finishAndNavigate(
                        isEn ? 'Weekend activity saved' : 'เพิ่มแผนวันหยุดแล้ว',
                        `"${txt}"`,
                        'planner-day'
                      );
                    }}
                    className="min-h-[42px] px-4 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold whitespace-nowrap shrink-0"
                  >
                    {isEn ? '+ Add' : '+ เพิ่ม'}
                  </button>
                </div>
              )}
            </div>
          )}
            </>
          )}
        </div>
        </div>
      </div>

      {/* Confirm Dialog before exiting Rest Day Mode */}
      {confirmExitRestDayOpen && (
        <div
          className="fixed inset-0 z-[60] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setConfirmExitRestDayOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="assistant-exit-rest-day-title"
            className="my-auto w-full max-w-sm max-h-[85dvh] overflow-y-auto overscroll-contain pb-safe rounded-3xl bg-[#FAF8F4] dark:bg-[#17211C] border border-black/10 dark:border-white/12 shadow-xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1.5 text-center">
              <div className="text-2xl" aria-hidden="true">
                🌿
              </div>
              <h3
                id="assistant-exit-rest-day-title"
                className="text-base font-bold text-[#1A2620] dark:text-white leading-snug"
              >
                {isEn
                  ? 'Ready to show your goals normally again?'
                  : 'ต้องการกลับมาแสดงเป้าหมายตามปกติแล้วใช่ไหมคะ?'}
              </h3>
              <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] leading-relaxed">
                {isEn
                  ? 'Your daily goals and task lists will reappear right away.'
                  : 'รายการเป้าหมายและงานประจำวันจะกลับมาแสดงตามปกติค่ะ'}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setConfirmExitRestDayOpen(false)}
                className="min-h-[42px] px-3 rounded-2xl border border-black/10 dark:border-white/15 bg-white dark:bg-white/5 text-xs sm:text-sm font-semibold text-[#324039] dark:text-[#D1DDD6] hover:border-[var(--accent)] transition-colors"
              >
                {isEn ? 'Keep Resting' : 'พักต่ออีกหน่อย'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmExitRestDayOpen(false);
                  setShowExtraRestTools(false);
                  onToggleRestDay?.(false);
                  showSaved(
                    isEn ? 'Returned to Normal Mode.' : 'กลับมาโหมดปกติเรียบร้อยแล้วค่ะ'
                  );
                }}
                className="min-h-[42px] px-3 rounded-2xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs sm:text-sm font-semibold transition-colors shadow-2xs"
              >
                {isEn ? 'Switch Back' : 'กลับมาโหมดปกติ'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
