import React, { useEffect, useRef, useState } from 'react';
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
  BookOpen,
  CalendarDays,
  Bell,
  BellOff,
  Droplets,
  Flower2,
  PenLine,
  Plus,
  HeartPulse,
  Sparkles,
  Target,
  Footprints,
} from 'lucide-react';
import {
  ACTIVITY_CATEGORY_META,
  AUSPICIOUS_COLORS_BY_DAY,
  DIMENSIONS,
  EXPENSE_CATEGORIES,
  MEAL_PERIOD_OPTIONS,
  MOOD_META,
  SISTER_AVATAR_URL,
  SUB_EMOTION_GROUPS,
  formatGoalActionLabel,
  formatLocalDateKey,
  formatPeriodRangeLabel,
  formatSubEmotionLabel,
  getAllActivityItems,
  getGentleReminderMessage,
  getGoalMiniAmount,
  getThaiFullDate,
  inferAutoTags,
  inferDefaultExpenseCategory,
  normalizeTimePeriodSchedule,
  type MealPeriodId,
} from '../data/dimensions';
import {
  getDayStartCutoffLabel,
  getLogicalTodayDate,
  getLogicalTodayKey,
  getWeekdayName,
  isInLateNightCarryover,
} from '../utils/logicalDate';
import {
  detectAdaptiveEmotionalTone,
  getSisterConversation,
} from '../utils/sisterPsychology';
import { fetchLiveWeather } from '../services/weatherAndHealth';
import { SaturdaySisterTarot } from './SaturdaySisterTarot';
import { SubEmotionPicker } from './SubEmotionPicker';
import { UnifiedSwipeCard } from './UnifiedSwipeCard';
import {
  PERIOD_SYMPTOM_OPTIONS,
  computePeriodPredictions,
  getPeriodAssistantAlert,
  isPrePeriodPmsWindow,
} from '../utils/periodTracker';
import type {
  AppLanguage,
  BudgetSettings,
  BuJoEntry,
  CalendarEventItem,
  CustomActivityItem,
  CustomDayStartSettings,
  DailyTrackerLog,
  FinanceTransaction,
  Goal,
  LifeDimension,
  PeriodCycleEntry,
  PeriodTrackerSettings,
  TarotDraw,
  TimePeriodSchedule,
  WeatherSnapshot,
} from '../types/journal';
import {
  formatGoalReminderSummary,
  getGoalPeriodStatus,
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
  nextMondayKey,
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
      completeLabel={isEn ? '⬅️ Done (+10 XP)' : '⬅️ ทำเสร็จแล้ว (+10 XP)'}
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
          <span className="text-[10px] text-[#5E6B63]/75 dark:text-[#98A69D]/75 whitespace-nowrap shrink-0 pt-0.5">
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
            <span>{isEn ? 'Done (+XP)' : 'เสร็จแล้ว (+XP)'}</span>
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
  todayLog: DailyTrackerLog;
  dailyLogs?: Record<string, DailyTrackerLog>;
  todayEntries: BuJoEntry[];
  allEntries?: BuJoEntry[];
  calendarEvents?: CalendarEventItem[];
  todayTransactionsCount?: number;
  goals: Goal[];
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
  onCompleteTask: (id: string) => void;
  onMigrateTask: (id: string, tomorrowDate: string) => void;
  onRescheduleTask?: (id: string, targetDate: string, reminderTime?: string) => void;
  onAddExpense: (amount: number, note: string, category: string) => void;
  onAddTransaction?: (tx: Omit<FinanceTransaction, 'id'>) => void;
  onUpdateDailyLog: (patch: Partial<Omit<DailyTrackerLog, 'date' | 'goalProgress'>>) => void;
  onToggleRestDay?: (enabled?: boolean) => void;
  onLogGoalProgress?: (goalId: string, amount: number) => void;
  onDismissGoalToday?: (goalId: string) => void;
  onSelectGoalDetail?: (goalId: string) => void;
  onQuickNoteForGoal?: (goal: Goal) => void;
  onOpenPeriodTracker?: () => void;
  onQuickLogPeriodToday?: () => void;
  onDismissPeriodAlert?: () => void;
  googleFitEnabled?: boolean;
  googleFitSyncBusy?: boolean;
  onSyncGoogleFitNow?: (force?: boolean) => Promise<void> | void;
  onSaveTarotDraw: (draw: TarotDraw) => void;
  onJumpToPlanner: () => void;
  onNavigateAfterSave?: (dest: AssistantSaveDest) => void;
  onActionToast?: (title: string, detail?: string) => void;
}

const MOOD_OPTIONS: { score: 1 | 2 | 3 | 4 | 5; label: string }[] = [
  { score: 5, label: 'เบิกบาน อิ่มใจ' },
  { score: 4, label: 'สบายใจ ราบรื่น' },
  { score: 3, label: 'เฉยๆ เรียบง่าย' },
  { score: 2, label: 'เหนื่อยล้า นิดหน่อย' },
  { score: 1, label: 'เครียด ต้องการพัก' },
];

const BASE_WEEKEND_GUIDES = [
  { label: 'ซักผ้า / พับผ้า', folder: 'บ้านและกิจวัตร', topic: 'บ้าน' },
  { label: 'ทำความสะอาดและจัดโต๊ะทำงาน', folder: 'บ้านและกิจวัตร', topic: 'บ้าน' },
  { label: 'จ่ายตลาด / เตรียมอาหารสัปดาห์หน้า', folder: 'บ้านและกิจวัตร', topic: 'มื้ออาหาร' },
  { label: 'ทบทวนเป้าหมายและแผนสัปดาห์หน้า', folder: 'หน้าหลัก', topic: 'แผนสัปดาห์' },
  { label: 'พักผ่อนเติมพลังและดูแลตัวเอง', folder: 'สุขภาพ', topic: 'สุขภาพ' },
];

const BASE_ROUTINE_PRESETS = [
  'ดื่มน้ำ 1 แก้วใหญ่หลังตื่นนอน',
  'ยืดเหยียดร่างกาย 10 นาทีตอนเช้า',
  'ทบทวน 3 สิ่งสำคัญที่อยากทำวันนี้',
  'เช็กยอดออมเงินและงบประมาณประจำวัน',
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

const FOCUS_DIMENSION_GUIDES: Record<
  LifeDimension,
  { labelTh: string; labelEn: string; topic: string; folder: string }[]
> = {
  physical: [
    { labelTh: 'ดื่มน้ำให้ครบเป้าหมายตลอดวัน', labelEn: 'Drink enough water throughout the day', topic: 'สุขภาพ', folder: 'สุขภาพ' },
    { labelTh: 'ยืดเหยียดหรือเดินขยับร่างกาย 15 นาที', labelEn: 'Stretch or walk for 15 minutes', topic: 'สุขภาพ', folder: 'สุขภาพ' },
    { labelTh: 'เลือกกินมื้ออาหารที่มีประโยชน์', labelEn: 'Choose nourishing meals today', topic: 'สุขภาพ', folder: 'สุขภาพ' },
    { labelTh: 'เข้านอนให้ตรงเวลาคืนนี้', labelEn: 'Go to bed on time tonight', topic: 'สุขภาพ', folder: 'สุขภาพ' },
  ],
  mental: [
    { labelTh: 'พักหายใจลึกๆ ช้าๆ 5 นาที', labelEn: 'Take 5 mins for calm deep breathing', topic: 'จิตใจ', folder: 'หน้าหลัก' },
    { labelTh: 'ลดการไถโซเชียลแล้วอยู่กับตัวเอง', labelEn: 'Take a screen break to recharge', topic: 'จิตใจ', folder: 'หน้าหลัก' },
    { labelTh: 'จด 3 เรื่องดีๆ ที่รู้สึกขอบคุณวันนี้', labelEn: 'Write 3 things to feel grateful for', topic: 'จิตใจ', folder: 'หน้าหลัก' },
    { labelTh: 'ใจดีกับตัวเอง ไม่กดดันเกินไป', labelEn: 'Be gentle and kind to yourself today', topic: 'จิตใจ', folder: 'หน้าหลัก' },
  ],
  finance: [
    { labelTh: 'จดรายรับ-รายจ่ายทุกบาทวันนี้', labelEn: 'Log every expense and income today', topic: 'การเงิน', folder: 'การเงิน' },
    { labelTh: 'เช็กงบประมาณก่อนตัดสินใจซื้อ', labelEn: 'Check budget before spending', topic: 'การเงิน', folder: 'การเงิน' },
    { labelTh: 'ออมเงินเข้ากระปุกตามเป้าหมาย', labelEn: 'Set aside savings toward my goal', topic: 'การเงิน', folder: 'การเงิน' },
    { labelTh: 'งดรายจ่ายจุกจิกที่ไม่จำเป็นวันนี้', labelEn: 'Skip unnecessary impulse spending', topic: 'การเงิน', folder: 'การเงิน' },
  ],
  work: [
    { labelTh: 'จัดลำดับ 3 งานสำคัญที่สุดของวันนี้', labelEn: "Prioritize today's top 3 tasks", topic: 'งาน', folder: 'งานและโปรเจกต์' },
    { labelTh: 'โฟกัสทำงานสำคัญชิ้นแรกให้จบก่อน', labelEn: 'Finish the most important task first', topic: 'งาน', folder: 'งานและโปรเจกต์' },
    { labelTh: 'อ่านหนังสือหรือเรียนรู้สิ่งใหม่ 20 นาที', labelEn: 'Read or learn something new for 20 mins', topic: 'การเรียนรู้', folder: 'งานและโปรเจกต์' },
    { labelTh: 'เคลียร์ข้อความและอีเมลค้างให้เรียบร้อย', labelEn: 'Clear pending messages and emails', topic: 'งาน', folder: 'งานและโปรเจกต์' },
  ],
  relationships: [
    { labelTh: 'ทักทายหรือส่งข้อความหาคนที่คิดถึง', labelEn: 'Message someone you care about', topic: 'ความสัมพันธ์', folder: 'หน้าหลัก' },
    { labelTh: 'ตั้งใจรับฟังคนรอบข้างอย่างเต็มที่', labelEn: 'Listen mindfully to people around you', topic: 'ความสัมพันธ์', folder: 'หน้าหลัก' },
    { labelTh: 'โทรคุยหรือนัดเจอกับครอบครัว/เพื่อน', labelEn: 'Call or catch up with family or a friend', topic: 'ความสัมพันธ์', folder: 'หน้าหลัก' },
    { labelTh: 'ขอบคุณหรือชื่นชมใครสักคนวันนี้', labelEn: 'Thank or appreciate someone today', topic: 'ความสัมพันธ์', folder: 'หน้าหลัก' },
  ],
  growth: [
    { labelTh: 'อ่านหนังสือหรือบทความดีๆ 15-20 นาที', labelEn: 'Read a book or article for 15-20 mins', topic: 'การพัฒนาตนเอง', folder: 'หน้าหลัก' },
    { labelTh: 'ฝึกทักษะใหม่หรือทบทวนสิ่งที่กำลังเรียน', labelEn: 'Practice a skill or review what you are learning', topic: 'การพัฒนาตนเอง', folder: 'หน้าหลัก' },
    { labelTh: 'จดสรุปไอเดียหรือบทเรียนที่ได้วันนี้', labelEn: 'Jot down one idea or takeaway today', topic: 'การพัฒนาตนเอง', folder: 'คลังไอเดีย' },
    { labelTh: 'ลองทำสิ่งเล็กๆ ที่ท้าทายตัวเองขึ้นอีกนิด', labelEn: 'Try one small step outside your comfort zone', topic: 'การพัฒนาตนเอง', folder: 'หน้าหลัก' },
  ],
};

export const TimeAssistantModal: React.FC<TimeAssistantModalProps> = ({
  isOpen,
  initialPeriod,
  initialMorningTab,
  language = 'th',
  todayLog,
  dailyLogs,
  todayEntries,
  allEntries,
  calendarEvents = [],
  todayTransactionsCount = 0,
  goals,
  budgetSettings,
  customActivities = [],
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
  onCompleteTask,
  onMigrateTask,
  onRescheduleTask,
  onAddExpense,
  onAddTransaction,
  onUpdateDailyLog,
  onToggleRestDay,
  onLogGoalProgress,
  onDismissGoalToday,
  onSelectGoalDetail,
  onQuickNoteForGoal,
  onOpenPeriodTracker,
  onQuickLogPeriodToday,
  onDismissPeriodAlert,
  googleFitEnabled,
  googleFitSyncBusy,
  onSyncGoogleFitNow,
  onSaveTarotDraw,
  onJumpToPlanner,
  onNavigateAfterSave,
  onActionToast,
}) => {
  const isEn = language === 'en';
  const normSchedule = normalizeTimePeriodSchedule(timePeriodSchedule);
  const [period, setPeriod] = useState<TimePeriod>(
    initialPeriod || detectCurrentTimePeriod(new Date(), normSchedule, customDayStart)
  );
  const [weather, setWeather] = useState<WeatherSnapshot | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState('');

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
  const [sleepInput, setSleepInput] = useState(String(todayLog.sleepHours ?? 7.2));
  const [stepsInput, setStepsInput] = useState('');
  const [selectedFocusGuides, setSelectedFocusGuides] = useState<string[]>([]);
  const [customFocusNote, setCustomFocusNote] = useState('');
  const [focusCardReopened, setFocusCardReopened] = useState(false);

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
  const [noteReminderTime, setNoteReminderTime] = useState('09:00');

  // Evening follow-up
  const [followUpText, setFollowUpText] = useState('');

  // Night reflection + Bedtime finance check-in
  const [moodReason, setMoodReason] = useState(todayLog.moodReason || '');
  const [bedtimeStory, setBedtimeStory] = useState(todayLog.bedtimeStory || '');
  const [savedNotice, setSavedNotice] = useState('');
  const [bedtimeTxType, setBedtimeTxType] = useState<'expense' | 'income' | 'saving'>('expense');
  const [bedtimeTxAmount, setBedtimeTxAmount] = useState('');
  const [bedtimeTxNote, setBedtimeTxNote] = useState('');
  const bedtimeFinanceDismissed = completedCards.includes('bedtime-finance');
  const [bedtimeMoodExpanded, setBedtimeMoodExpanded] = useState(false);
  const [bedtimeSubEmotionOpen, setBedtimeSubEmotionOpen] = useState(false);
  const [bedtimeStepsEditing, setBedtimeStepsEditing] = useState(false);
  const [bedtimeStepsDraft, setBedtimeStepsDraft] = useState(
    todayLog.googleFitSteps != null ? String(todayLog.googleFitSteps) : ''
  );
  const [editingCompletedBedtimeMood, setEditingCompletedBedtimeMood] = useState(false);
  const [addingAnotherDream, setAddingAnotherDream] = useState(false);
  const [mindfulOffset, setMindfulOffset] = useState(0);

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
      const targetPeriod = initialPeriod || detectCurrentTimePeriod(now, normSchedule, customDayStart);
      const dayKey = getLogicalTodayKey(customDayStart, now);
      setPeriod(targetPeriod);
      setCompletedCards(loadClearedForSlot(dayKey, targetPeriod));
      setRescheduleTaskId(null);
      setRescheduleDate(dayKey);
      setNoteReminderDate(dayKey);
      setSavedNotice('');
      setHealthNoteInput('');
      setDreamText('');
      setSelectedDreamTags(todayLog.dreamTags || []);
      setWakeFeeling(todayLog.wakeFeeling);
      setSleepInput(String(todayLog.sleepHours ?? 7.2));
      setMoodReason(todayLog.moodReason || '');
      setBedtimeStory(todayLog.bedtimeStory || '');
      setMiddayText('');
      setFollowUpText('');
      setWeekendCustomText('');
      setBedtimeMoodExpanded(false);
      setEditingCompletedBedtimeMood(false);
      setAddingAnotherDream(false);
      setPeriodAlertDragX(0);
      setPeriodAlertDragging(false);
      setPmsSymptoms([]);
      setPmsNote('');
      setSelectedFocusGuides([]);
      setCustomFocusNote('');
      setFocusCardReopened(false);
      if (initialMorningTab) {
        setMorningTab(initialMorningTab === 'dream' ? 'focus' : initialMorningTab);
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
    todayLog.sleepHours,
    todayLog.moodReason,
    todayLog.bedtimeStory,
  ]);

  useEffect(() => {
    if (isOpen) {
      setCompletedCards(loadClearedForSlot(getLogicalTodayKey(customDayStart), period));
    }
  }, [isOpen, period, customDayStart]);

  useEffect(() => {
    setBedtimeStepsDraft(
      todayLog.googleFitSteps != null ? String(todayLog.googleFitSteps) : ''
    );
  }, [todayLog.googleFitSteps, isOpen]);

  useEffect(() => {
    if (!isOpen || period !== 'morning') return;
    if (todayLog.weatherSnapshot && !weather) {
      setWeather(todayLog.weatherSnapshot);
      return;
    }
    if (weather) return;
    setWeatherLoading(true);
    setWeatherError('');
    fetchLiveWeather()
      .then((w) => {
        setWeather(w);
        onUpdateDailyLog({ weatherSnapshot: w });
      })
      .catch(() => setWeatherError('ไม่สามารถเชื่อมข้อมูลอากาศได้'))
      .finally(() => setWeatherLoading(false));
  }, [isOpen, period, weather, todayLog.weatherSnapshot]);

  if (!isOpen) return null;

  const nowDate = new Date();
  const lateNightNow = isInLateNightCarryover(customDayStart, nowDate);
  const todayDate = getLogicalTodayDate(customDayStart, nowDate);
  const todayKey = getLogicalTodayKey(customDayStart, nowDate);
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
        ? `Done! "${task.content}" · Sent +10 XP to your cat!`
        : `เสร็จแล้ว! "${task.content}" · ส่ง +10 XP ให้น้องแมวทันที!`
    );
    onActionToast?.(
      isEn ? 'Task completed (+10 Cat XP)' : 'เคลียร์งานสำเร็จ (+10 XP น้องแมว)',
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
  const dayOfMonth = todayDate.getDate();
  const effectiveDailyLogs: Record<string, DailyTrackerLog> = dailyLogs || {
    [todayKey]: todayLog,
  };
  const activeGoals = goals.filter((g) => !g.trackingEnded);
  // Period-aware incomplete goals (daily/weekly/monthly) — completed goals are cleared until next period
  const unloggedActiveGoals = activeGoals.filter(
    (g) => !getGoalPeriodStatus(g, effectiveDailyLogs, todayKey).isComplete
  );
  const completedGoalsTodayCount = activeGoals.length - unloggedActiveGoals.length;
  const adaptiveTone = detectAdaptiveEmotionalTone({
    todayLog,
    completedGoalsToday: completedGoalsTodayCount,
    totalActiveGoals: activeGoals.length,
  });
  const sisterChat = getSisterConversation({
    period,
    tone: adaptiveTone.tone,
    subEmotions: todayLog.subEmotions,
    isLateNight: lateNightNow,
    sleepHours: todayLog.sleepHours,
    isRestDay: Boolean(todayLog.restDay),
    dateKey: todayKey,
    language,
    chatOffset: mindfulOffset,
  });
  const hasFinanceGoal = unloggedActiveGoals.some((g) => g.dimension === 'finance');
  const hasWorkGoal = activeGoals.some((g) => g.dimension === 'work');
  const hasBudgetActive = Boolean(budgetSettings?.enabled);
  const isMonthBoundary = dayOfMonth <= 3 || dayOfMonth >= 27;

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

  // Lifestyle-aware detection: only suggest blood pressure if user explicitly tracks it
  const entryPool = allEntries && allEntries.length > 0 ? allEntries : todayEntries;
  const usesBloodPressure =
    routineReminders.some((r) => /ความดัน|mmhg|\bbp\b/i.test(r)) ||
    entryPool.some((e) => /ความดัน|mmhg|\bbp\b/i.test(`${e.content} ${e.topic}`)) ||
    activeGoals.some((g) => /ความดัน|mmhg|\bbp\b/i.test(`${g.title} ${g.actionPlanTitle || ''}`));

  const personalRoutinePresets = [
    ...BASE_ROUTINE_PRESETS,
    ...(usesBloodPressure ? ['วัดความดันตอนเช้า แล้วมาบันทึกในโน๊ต'] : []),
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

  // Dynamic focus guides built strictly from currently selected focusDimensions
  // Split cleanly into (1) user's real active incomplete goals in those dimensions + (2) 2-3 tailored presets
  const hasFocusGuideSavedToday = completedCards.includes('morning-focus-guide');
  const focusSelectedDims = todayLog.focusDimensions || [];
  const dynamicFocusGoalOptions = (() => {
    if (focusSelectedDims.length === 0) return [];
    const items: {
      goalId: string;
      label: string;
      subLabel: string;
      topic: string;
      folder: string;
      dim: LifeDimension;
    }[] = [];
    for (const dim of focusSelectedDims) {
      const dimGoals = unloggedActiveGoals.filter((g) => g.dimension === dim);
      for (const g of dimGoals) {
        const ps = getGoalPeriodStatus(g, effectiveDailyLogs, todayKey);
        const label = formatGoalActionLabel(g, language);
        if (todayLoggedContents.has(label.trim())) continue;
        items.push({
          goalId: g.id,
          label,
          subLabel: `${ps.periodLogged}/${ps.periodTarget} ${g.unit}`,
          topic: g.dimension === 'finance' ? 'การเงิน' : g.dimension === 'work' ? 'งาน' : 'เป้าหมาย',
          folder:
            g.dimension === 'finance'
              ? 'การเงิน'
              : g.dimension === 'work'
              ? 'งานและโปรเจกต์'
              : g.dimension === 'physical'
              ? 'สุขภาพ'
              : 'หน้าหลัก',
          dim,
        });
      }
    }
    return items.filter((g, idx, arr) => arr.findIndex((x) => x.label === g.label) === idx);
  })();

  const dynamicFocusGuides = (() => {
    if (focusSelectedDims.length === 0) return [];
    const items: { label: string; topic: string; folder: string; dim: LifeDimension }[] = [];

    for (const dim of focusSelectedDims) {
      if (dim === 'physical' && usesBloodPressure) {
        items.push({
          label: isEn
            ? 'Measure morning blood pressure & log note'
            : 'วัดความดันเช้านี้แล้ว (จดค่าลงโน้ต)',
          topic: 'สุขภาพ',
          folder: 'สุขภาพ',
          dim: 'physical',
        });
      }
      const presets = (FOCUS_DIMENSION_GUIDES[dim] || []).slice(0, 3);
      for (const preset of presets) {
        items.push({
          label: isEn ? preset.labelEn : preset.labelTh,
          topic: preset.topic,
          folder: preset.folder,
          dim,
        });
      }
    }

    const goalLabels = new Set(dynamicFocusGoalOptions.map((g) => g.label.trim()));
    return items
      .filter((g, idx, arr) => arr.findIndex((x) => x.label === g.label) === idx)
      .filter((g) => !todayLoggedContents.has(g.label.trim()) && !goalLabels.has(g.label.trim()))
      .slice(0, 6);
  })();

  const topGoalAction = unloggedActiveGoals[0]
    ? formatGoalActionLabel(unloggedActiveGoals[0], language)
    : undefined;
  const middayGuides: Record<'idea' | 'expense' | 'meal' | 'task', string[]> = {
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

  const eveningGuides = [
    ...(hasBudgetActive ? ['สรุปยอดรายจ่ายวันนี้เทียบกับงบที่ตั้งไว้'] : []),
    ...(topGoalAction ? [`เตรียมความพร้อมสำหรับ "${topGoalAction}" พรุ่งนี้`] : []),
    dayOfWeek === 5
      ? 'วางแพลนพักผ่อนและงานบ้านวันเสาร์-อาทิตย์'
      : 'เตรียมของใช้และแผนงานสำคัญสำหรับพรุ่งนี้',
    hasFinanceGoal ? 'โอนเงินออมตามเป้าหมายประจำวัน' : 'ยืดเหยียดผ่อนคลายก่อนนอน 10 นาที',
  ]
    .filter(
      (c) =>
        !completedCards.includes(`evening-guide-${c}`) &&
        !tomorrowLoggedContents.has(c.trim()) &&
        !todayLoggedContents.has(c.trim())
    )
    .slice(0, 3);

  const weekendGuides = [
    ...BASE_WEEKEND_GUIDES,
    ...(hasBudgetActive || hasFinanceGoal
      ? [{ label: 'สรุปงบประมาณและรายรับ-รายจ่ายประจำสัปดาห์', folder: 'การเงิน', topic: 'การเงิน' }]
      : []),
    ...(usesBloodPressure
      ? [{ label: 'วัดความดันและเช็กสุขภาพประจำสัปดาห์', folder: 'สุขภาพ', topic: 'สุขภาพ' }]
      : []),
  ];

  const nightMoodGuides = (() => {
    const score = todayLog.moodScore;
    if (score === 5) {
      return isEn
        ? [
            ...(activeGoals.length > 0
              ? [`Proud of making progress on "${activeGoals[0].title}" today`]
              : ['Completed something meaningful today']),
            'Enjoyed warm moments with people or things I love',
            'Felt energized and grateful for how today went',
          ]
        : [
            ...(activeGoals.length > 0
              ? [`ได้ลงมือทำเป้าหมาย "${activeGoals[0].title}" วันนี้แล้วภูมิใจ`]
              : ['ทำสิ่งสำคัญของวันนี้สำเร็จไปอีกก้าว']),
            'ได้ใช้เวลาดีๆ กับสิ่งที่ชอบและรู้สึกใจฟู',
            'วันนี้พลังงานดีมาก รู้สึกขอบคุณสิ่งดีๆ ที่เกิดขึ้น',
          ];
    }
    if (score === 4) {
      return isEn
        ? [
            'Everything flowed smoothly at a comfortable pace',
            'Found a calm pocket of time to rest and recharge',
            'Feeling steady and content with today',
          ]
        : [
            'วันนี้ทุกอย่างราบรื่น เป็นจังหวะที่สบายใจดี',
            'ได้พักผ่อนและใช้เวลากับสิ่งที่ชอบอย่างสงบ',
            'รู้สึกพอใจกับสิ่งเล็กๆ ที่ทำได้ในวันนี้',
          ];
    }
    if (score === 3) {
      return isEn
        ? [
            'A quiet, ordinary day with nothing too heavy',
            'Busy in parts, yet managed to get through okay',
            'Just taking things slow and letting the day pass',
          ]
        : [
            'เป็นวันเรียบง่ายธรรมดาๆ ไม่ได้มีเรื่องหวือหวา',
            'วันนี้ค่อนข้างยุ่งแต่ก็ผ่านมาได้ตามปกติ',
            'ค่อยๆ ใช้ชีวิตไปเรื่อยๆ และพร้อมพักผ่อนแล้ว',
          ];
    }
    if (score === 2) {
      return isEn
        ? [
            'Feeling drained from a packed schedule and need good sleep',
            'Low energy today, ready to put everything down and rest',
            'A bit worn out mentally and craving quiet time',
          ]
        : [
            'วันนี้ใช้พลังไปเยอะ รู้สึกเหนื่อยอยากนอนพักให้เต็มอิ่ม',
            'ค่อนข้างล้าจากงานหรือเรื่องระหว่างวัน ขอวางทุกอย่างลงก่อน',
            'พลังงานเหลือน้อย แต่อย่างน้อยก็ผ่านวันนี้มาได้แล้ว',
          ];
    }
    if (score === 1) {
      return isEn
        ? [
            'Today felt heavy and overwhelming — I just need to breathe',
            'Carrying a lot of stress and hoping tomorrow feels lighter',
            'Feeling rough right now, letting myself rest without guilt',
          ]
        : [
            'วันนี้มีเรื่องหนักใจหรือกดดันเยอะ อยากพักหายใจยาวๆ',
            'รู้สึกเครียดและแบกหลายอย่างไว้ ขอวางลงก่อนนอนคืนนี้',
            'วันนี้ไม่ง่ายเลย ขออนุญาตใจดีกับตัวเองและพักให้เต็มที่',
          ];
    }
    return [];
  })();

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="ผู้ช่วยประจำวันตามช่วงเวลา"
    >
      <div className="w-full max-w-2xl bg-white dark:bg-[#17211C] rounded-t-3xl sm:rounded-3xl border border-black/8 dark:border-white/10 max-h-[92vh] flex flex-col overflow-hidden">
        <div className="sm:hidden w-10 h-1.5 bg-black/15 dark:bg-white/20 rounded-full mx-auto mt-3" />

        {/* Header + Period Selector (2-Row Mobile-Safe Structure: zero vertical squeezing) */}
        <div className="px-4 sm:px-5 pt-4 pb-3 border-b border-black/8 dark:border-white/10 space-y-2.5">
          {/* Row 1: Sister Avatar + Title (flex-1 min-w-0) + Close button (shrink-0) */}
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 flex-1 min-w-0">
              <img
                src={SISTER_AVATAR_URL}
                alt={isEn ? 'Saturday Sister Assistant' : 'พี่สาวผู้ช่วย Saturday Sister'}
                className="w-10 h-10 rounded-full object-cover border border-black/10 shrink-0"
              />
              <h2 className="flex-1 min-w-0 text-base font-semibold leading-tight truncate text-[#1A2620] dark:text-[#EDF2EE]">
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

          {/* Row 2: Clean Date (flex-1 min-w-0) + Rest Day toggle button (shrink-0 whitespace-nowrap) */}
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
            <p className="flex-1 min-w-[160px] text-xs text-[#5E6B63] dark:text-[#98A69D] leading-snug break-words">
              {getThaiFullDate(todayDate, language)}
            </p>
            {onToggleRestDay && (
              <button
                type="button"
                onClick={() => {
                  const nextVal = !Boolean(todayLog.restDay);
                  onToggleRestDay(nextVal);
                  showSaved(
                    nextVal
                      ? isEn
                        ? '🌿 Rest Day enabled — cat hunger & streak frozen for today.'
                        : '🌿 เปิดโหมดพักใจแล้ว — แช่แข็งความอิ่มน้องแมวและรักษาสถิติให้ทั้งวันค่ะ'
                      : isEn
                      ? 'Returned to Normal Mode.'
                      : 'กลับมาโหมดปกติเรียบร้อยแล้วค่ะ'
                  );
                  onActionToast?.(
                    nextVal
                      ? isEn
                        ? '🌿 Rest Day Mode enabled'
                        : '🌿 เปิดโหมดวันนี้ขอพักใจแล้ว'
                      : isEn
                      ? 'Returned to Normal Mode'
                      : 'กลับมาโหมดปกติแล้ว'
                  );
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

          {todayLog.restDay && (
            <div className="px-3.5 py-2.5 rounded-2xl bg-[#EAF4EE] dark:bg-[#172B21] border border-[#2F6B4F]/25 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-[#23543D] dark:text-[#9AD9B8] font-medium leading-relaxed">
                {isEn
                  ? '🌿 Rest Day active — Cat hunger is frozen and your streak is safe today.'
                  : '🌿 โหมดพักใจกำลังทำงาน — แช่แข็งความอิ่มน้องแมวและรักษาสถิติต่อเนื่องให้ทั้งวันแล้ว พักผ่อนได้เต็มที่นะ'}
              </span>
              {onToggleRestDay && (
                <button
                  type="button"
                  onClick={() => onToggleRestDay(false)}
                  className="text-[11px] font-semibold text-[#2F6B4F] dark:text-[#8AD0AA] underline whitespace-nowrap shrink-0"
                >
                  {isEn ? 'Switch back' : 'กลับมาโหมดปกติ'}
                </button>
              )}
            </div>
          )}

          {/* Interactive Period Tabs (Wraps cleanly at large font sizes with zero clipping) */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-1 p-1 rounded-2xl bg-[#FAF8F4] dark:bg-white/5 max-w-full">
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
                    }}
                    className={`relative min-h-[40px] flex-1 min-w-fit px-3 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#2F6B4F] text-white shadow-sm'
                        : showWeekendTip
                        ? 'bg-[#2F6B4F]/10 text-[#2F6B4F] dark:text-[#7AC49D] border border-[#2F6B4F]/25'
                        : 'text-[#5E6B63] dark:text-[#98A69D] hover:text-[#1A2620] dark:hover:text-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            {(dayOfWeek === 0 || dayOfWeek === 6) && period !== 'weekend' && (
              <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-[#2F6B4F]/8 dark:bg-[#2F6B4F]/16 text-xs">
                <span className="text-[#2F6B4F] dark:text-[#7AC49D] font-medium truncate">
                  {isEn
                    ? 'Happy Weekend! Want to plan your weekly reset?'
                    : 'สุขสันต์วันหยุดสุดสัปดาห์! แวะดูแผนพักผ่อนและงานบ้านไหม?'}
                </span>
                <button
                  type="button"
                  onClick={() => setPeriod('weekend')}
                  className="text-xs font-semibold text-[#2F6B4F] dark:text-[#7AC49D] underline whitespace-nowrap shrink-0"
                >
                  {isEn ? 'Open Weekend →' : 'เปิดแท็บสุดสัปดาห์ →'}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Content Body */}
        <div className="p-5 overflow-y-auto space-y-5 flex-1">
          {savedNotice && (
            <div className="p-3 rounded-2xl bg-[#2F6B4F]/10 text-[#2F6B4F] dark:text-[#7AC49D] text-sm font-medium">
              {savedNotice}
            </div>
          )}

          {/* Single Natural Daily Sister Conversation Box (Collapsible so tools move up; 1-tap restore) */}
          {(() => {
            const greetingSlotKey = `${todayKey}::${period}`;
            const isGreetingCollapsed = Boolean(collapsedGreetingSlots[greetingSlotKey]);

            if (isGreetingCollapsed) {
              return (
                <button
                  type="button"
                  onClick={() => setGreetingCollapsedForSlot(greetingSlotKey, false)}
                  className="w-full min-h-[38px] px-3.5 py-2 rounded-2xl bg-[#EAF4EE]/85 dark:bg-[#172920] border border-[#2F6B4F]/25 text-xs font-medium text-[#2F6B4F] dark:text-[#86CEA6] hover:bg-[#EAF4EE] dark:hover:bg-[#1C3327] transition-colors flex items-center justify-between gap-2"
                >
                  <span className="inline-flex items-center gap-1.5 truncate">
                    <span aria-hidden="true">💬</span>
                    <span className="truncate">
                      {isEn
                        ? 'Show greeting from Daily Sister'
                        : 'เปิดดูข้อความทักทายจากพี่สาว'}
                    </span>
                  </span>
                  <span className="text-[11px] font-semibold opacity-80 shrink-0">
                    {isEn ? 'Expand' : 'กางออก'}
                  </span>
                </button>
              );
            }

            return (
              <div
                className={`relative p-4 pr-11 rounded-2xl border space-y-2.5 ${
                  lateNightNow && period === 'night'
                    ? 'bg-indigo-50/80 dark:bg-indigo-950/35 border-indigo-200/80 dark:border-indigo-500/30'
                    : adaptiveTone.surfaceClass
                }`}
              >
                <button
                  type="button"
                  onClick={() => setGreetingCollapsedForSlot(greetingSlotKey, true)}
                  aria-label={isEn ? 'Hide greeting message' : 'ซ่อนกล่องข้อความทักทาย'}
                  title={isEn ? 'Hide greeting message' : 'พับเก็บกล่องข้อความทักทาย'}
                  className="absolute top-2.5 right-2.5 min-h-[30px] min-w-[30px] rounded-xl flex items-center justify-center text-[#5E6B63] dark:text-[#98A69D] hover:text-[#1A2620] dark:hover:text-white hover:bg-black/6 dark:hover:bg-white/10 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>

                {lateNightNow && period === 'night' && (
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-indigo-700 dark:text-indigo-300">
                    <Moon className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {isEn
                        ? `${String(nowDate.getHours()).padStart(2, '0')}:${String(nowDate.getMinutes()).padStart(2, '0')} · Past midnight`
                        : `เลยเที่ยงคืนแล้วนะ (${String(nowDate.getHours()).padStart(2, '0')}:${String(nowDate.getMinutes()).padStart(2, '0')} น.)`}
                    </span>
                  </div>
                )}
                <p className="text-sm sm:text-base font-medium text-[#1A2620] dark:text-[#EDF2EE] leading-relaxed break-words">
                  {sisterChat.primary}
                </p>
                {sisterChat.secondary && (
                  <p className="text-xs sm:text-sm text-[#4A5851] dark:text-[#B5C4BC] leading-relaxed break-words">
                    {sisterChat.secondary}
                  </p>
                )}
                <div className="flex justify-end pt-0.5 -mr-7">
                  <button
                    type="button"
                    onClick={() => setMindfulOffset((prev) => prev + 1)}
                    className="min-h-[32px] px-3 rounded-xl bg-white/85 dark:bg-[#101714]/75 border border-black/10 dark:border-white/12 text-xs font-medium text-[#2F6B4F] dark:text-[#86CEA6] hover:border-[#2F6B4F] transition-colors whitespace-nowrap shrink-0"
                  >
                    {isEn ? '✨ Chat a bit more' : '✨ คุยต่ออีกนิด'}
                  </button>
                </div>
              </div>
            );
          })()}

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
                            {isEn ? 'Open Mood & Cycle Calendar' : 'เปิดปฏิทิน Mood & รอบเดือน'}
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
                            : `เช็คอินช่วงก่อนมีรอบเดือน (อีก ${daysLeft} วัน)`}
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
                        ? 'Optional note (e.g. craving warm tea, mild cramps)...'
                        : 'จดเพิ่มเติมสั้นๆ เช่น อยากดื่มน้ำอุ่น รู้สึกง่วงง่าย...'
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

          {/* Unified Period- & Reminder-Filtered Gentle Goal Nudge */}
          {!todayLog.restDay && (() => {
            const currentHour = new Date().getHours();
            const unloggedGoal = goals.find(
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
                })
            );
            if (!unloggedGoal) return null;
            const miniAmt = getGoalMiniAmount(unloggedGoal);
            const nudge = getGentleReminderMessage(
              formatGoalActionLabel(unloggedGoal, language),
              currentHour,
              language,
              adaptiveTone.tone
            );
            const reminderTag = formatGoalReminderSummary(unloggedGoal, isEn);
            const loggedSoFar = todayLog.goalProgress[unloggedGoal.id] || 0;
            const remainingAmt = Math.max(1, unloggedGoal.dailyTarget - loggedSoFar);
            return (
              <UnifiedSwipeCard
                language={language}
                roundedClass="rounded-2xl"
                animateExit
                snoozeLabel={isEn ? 'Tomorrow ➡️' : 'เลื่อนไปพรุ่งนี้ ➡️'}
                completeLabel={isEn ? '⬅️ Done' : '⬅️ ทำเสร็จแล้ว'}
                onSnoozeTomorrow={() => {
                  markCardCompleted(`goal-nudge-${unloggedGoal.id}`);
                  onDismissGoalToday?.(unloggedGoal.id);
                  onActionToast?.(
                    isEn ? 'Moved to tomorrow' : 'เลื่อนไปวันพรุ่งนี้แล้ว',
                    unloggedGoal.title
                  );
                }}
                onComplete={
                  onLogGoalProgress
                    ? () => {
                        onLogGoalProgress(unloggedGoal.id, remainingAmt);
                        markCardCompleted(`goal-nudge-${unloggedGoal.id}`);
                        const detail = `+${remainingAmt} ${unloggedGoal.unit} · ${unloggedGoal.title}`;
                        showSaved(
                          isEn
                            ? `Completed for today: ${detail}`
                            : `ทำเป้าหมายวันนี้ครบแล้ว! (${detail})`
                        );
                        onActionToast?.(
                          isEn ? 'Goal completed today!' : 'บันทึกทำเสร็จแล้ววันนี้!',
                          detail
                        );
                      }
                    : undefined
                }
              >
                <div className="p-3.5 rounded-2xl bg-[#EEF6F1] dark:bg-[#16271F] border border-[#2F6B4F]/20 text-xs leading-relaxed space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold text-[#2F6B4F] dark:text-[#7AC49D] mb-0.5 break-words">
                        {isEn ? 'Gentle nudge · No pressure' : 'แวะมาสะกิดเบาๆ นะ'}{' '}
                        <span className="font-normal opacity-80">({reminderTag})</span>
                      </div>
                      <p className="text-[#1A2620] dark:text-[#EDF2EE] break-words">{nudge}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        markCardCompleted(`goal-nudge-${unloggedGoal.id}`);
                        onDismissGoalToday?.(unloggedGoal.id);
                      }}
                      aria-label={isEn ? 'Dismiss goal nudge for today' : 'ปิดการเตือนเป้าหมายนี้สำหรับวันนี้'}
                      className="min-h-[30px] min-w-[30px] -mt-1 -mr-1 rounded-xl flex items-center justify-center text-[#5E6B63] dark:text-[#98A69D] hover:bg-black/8 dark:hover:bg-white/10 shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {onLogGoalProgress && (
                      <button
                        type="button"
                        onClick={() => {
                          onLogGoalProgress(unloggedGoal.id, miniAmt);
                          markCardCompleted(`goal-nudge-${unloggedGoal.id}`);
                          const detail = `+${miniAmt} ${unloggedGoal.unit} · ${unloggedGoal.title}`;
                          showSaved(
                            isEn
                              ? `Logged mini step: ${detail}`
                              : `บันทึกก้าวเล็กๆ สำเร็จแล้ว! (${detail})`
                          );
                          onActionToast?.(
                            isEn ? 'Logged mini step!' : 'บันทึกก้าวเล็กๆ สำเร็จแล้ว!',
                            detail
                          );
                        }}
                        className="min-h-[36px] px-3 rounded-xl bg-[#2F6B4F] text-white text-xs font-medium hover:bg-[#25573F]"
                      >
                        {isEn
                          ? `Do Mini Step (+${miniAmt} ${unloggedGoal.unit})`
                          : `ทำก้าวเล็กๆ เลย (+${miniAmt} ${unloggedGoal.unit})`}
                      </button>
                    )}
                    {onQuickNoteForGoal && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onQuickNoteForGoal(unloggedGoal);
                        }}
                        className="min-h-[36px] px-3 rounded-xl bg-white dark:bg-[#17211C] border border-[#2F6B4F]/35 text-[#2F6B4F] dark:text-[#7AC49D] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[#2F6B4F]/8"
                      >
                        <PenLine className="w-3.5 h-3.5" />
                        <span>{isEn ? 'Add Note' : 'จดโน้ต'}</span>
                      </button>
                    )}
                    {onSelectGoalDetail && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onSelectGoalDetail(unloggedGoal.id);
                        }}
                        className="min-h-[36px] px-3 rounded-xl bg-white dark:bg-[#17211C] border border-black/12 dark:border-white/15 text-xs font-medium"
                      >
                        {isEn ? 'View Goal' : 'ดูเป้าหมาย'}
                      </button>
                    )}
                  </div>
                </div>
              </UnifiedSwipeCard>
            );
          })()}

          {/* MORNING (04:00 - 11:59) */}
          {period === 'morning' && (() => {
            const sleepHrs = todayLog.sleepHours ?? 7.2;
            const sleepQualityLabel =
              todayLog.sleepQuality ||
              (sleepHrs >= 7.5 ? 'ดีมาก' : sleepHrs >= 6.5 ? 'ดี' : sleepHrs >= 6 ? 'ปานกลาง' : 'พักผ่อนน้อย');
            const sleepBadgeStyle =
              sleepHrs < 6
                ? 'bg-rose-100 text-rose-700 dark:bg-rose-900/35 dark:text-rose-200 border-rose-200/80 dark:border-rose-500/30'
                : sleepHrs < 7
                ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/35 dark:text-amber-200 border-amber-200/80 dark:border-amber-500/30'
                : 'bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D] border-[#2F6B4F]/25';


            const handleToggleDreamTag = (tagId: string) => {
              setSelectedDreamTags((prev) =>
                prev.includes(tagId) ? prev.filter((t) => t !== tagId) : [...prev, tagId]
              );
            };

            const handleSaveSleepOnly = () => {
              const parsedHrs = Number(sleepInput);
              if (Number.isNaN(parsedHrs) || parsedHrs <= 0 || parsedHrs > 24) return;
              const nextQuality =
                parsedHrs >= 7.5
                  ? 'ดีมาก'
                  : parsedHrs >= 6.5
                  ? 'ดี'
                  : parsedHrs >= 6
                  ? 'ปานกลาง'
                  : 'พักผ่อนน้อย';

              onUpdateDailyLog({
                sleepHours: parsedHrs,
                sleepQuality: nextQuality,
                sleepSource: 'บันทึกจากนาฬิกา/กรอกเอง',
                wakeFeeling,
              });

              const steps = Number(stepsInput) || 0;
              if (steps > 0 && onLogGoalProgress) {
                const stepGoal = goals.find(
                  (g) =>
                    g.dimension === 'physical' &&
                    /ก้าว|step/i.test(`${g.title} ${g.unit}`)
                );
                if (stepGoal) onLogGoalProgress(stepGoal.id, steps);
              }

              setSleepEditing(false);
              setStepsInput('');
              const detail =
                steps > 0
                  ? `${parsedHrs} ${isEn ? 'hrs' : 'ชม.'} · +${steps.toLocaleString()} ${isEn ? 'steps' : 'ก้าว'}`
                  : `${parsedHrs} ${isEn ? 'hrs' : 'ชม.'} (${nextQuality})`;
              showSaved(
                isEn
                  ? `Saved sleep duration (${detail})!`
                  : `บันทึกเวลาการนอนหลับแล้ว (${detail})!`
              );
              onActionToast?.(
                isEn ? 'Sleep hours saved' : 'บันทึกเวลาการนอนหลับแล้ว',
                detail
              );
            };

            const handleSaveSleepAndDream = () => {
              const parsedHrs = Number(sleepInput);
              const finalHrs =
                !Number.isNaN(parsedHrs) && parsedHrs > 0 && parsedHrs <= 24
                  ? parsedHrs
                  : todayLog.sleepHours ?? 7.2;
              const nextQuality =
                finalHrs >= 7.5
                  ? 'ดีมาก'
                  : finalHrs >= 6.5
                  ? 'ดี'
                  : finalHrs >= 6
                  ? 'ปานกลาง'
                  : 'พักผ่อนน้อย';

              onUpdateDailyLog({
                sleepHours: finalHrs,
                sleepQuality: nextQuality,
                sleepSource: sleepEditing
                  ? 'บันทึกจากนาฬิกา/กรอกเอง'
                  : todayLog.sleepSource || 'บันทึกการนอนตอนเช้า',
                wakeFeeling,
                dreamTags: selectedDreamTags,
              });

              const steps = Number(stepsInput) || 0;
              if (steps > 0 && onLogGoalProgress) {
                const stepGoal = goals.find(
                  (g) =>
                    g.dimension === 'physical' &&
                    /ก้าว|step/i.test(`${g.title} ${g.unit}`)
                );
                if (stepGoal) onLogGoalProgress(stepGoal.id, steps);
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
                  topic: 'ความฝัน',
                  folder: 'หน้าหลัก',
                  tags: Array.from(new Set(['ความฝัน', ...selectedDreamTags])),
                  dimension: 'mental',
                  reminderEnabled: false,
                });
                setDreamText('');
                setAddingAnotherDream(false);
                markCardCompleted('morning-dream');
              }

              setSleepEditing(false);
              setStepsInput('');

              const feelingLabel = wakeFeeling
                ? WAKE_FEELING_OPTIONS.find((o) => o.id === wakeFeeling)
                : undefined;
              const summaryParts = [
                `${finalHrs} ${isEn ? 'h' : 'ชม.'}`,
                feelingLabel ? `${feelingLabel.emoji} ${isEn ? feelingLabel.labelEn : feelingLabel.labelTh}` : '',
                trimmedDream || selectedDreamTags.length > 0 ? '#ความฝัน' : '',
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
                    ? 'Auto-linked to #ความฝัน & Daily Diary'
                    : 'เชื่อมต่อเข้า #ความฝัน และหน้าไดอารี่ประจำวันให้อัตโนมัติแล้ว'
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
                          : 'อัปเดตเป็นวันที่ใหม่และพร้อมจดบันทึกของวันนี้แล้วนะ ☀️'
                      );
                    }}
                    className="shrink-0 min-h-[44px] px-4 rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 shadow-xs transition-colors"
                  >
                    <Sun className="w-4 h-4 shrink-0" />
                    <span>{isEn ? "I'm Awake / Start New Day" : 'ตื่นนอนแล้ว / เริ่มวันใหม่'}</span>
                  </button>
                </div>
              )}

              <div className="p-4 rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/6 dark:border-white/10 space-y-3">

                {/* Lifestyle-Aware Morning Routine Check-in (hides automatically once saved today or all goals logged!) */}
                {!hasMorningRoutineLoggedToday &&
                  (routineReminders.length > 0 || unloggedActiveGoals.length > 0) && (
                    <div className="p-3.5 rounded-2xl bg-[#2F6B4F]/8 dark:bg-[#2F6B4F]/15 border border-[#2F6B4F]/20 space-y-2.5">
                      <div className="flex items-start gap-2.5">
                        <HeartPulse className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0 mt-0.5" />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold text-[#2F6B4F] dark:text-[#7AC49D]">
                            {isEn ? 'Morning Routine Check-in' : 'เช็กอินกิจวัตรเช้านี้ตามไลฟ์สไตล์คุณ'}
                          </div>
                          <p className="text-xs text-[#1A2620] dark:text-[#EDF2EE] mt-0.5">
                            {routineReminders[0] ||
                              (topGoalAction
                                ? `เช้านี้มาเริ่มเบาๆ กับ "${topGoalAction}" หรือจดความตั้งใจแรกของวันกันไหม?`
                                : 'เช้านี้มีเรื่องอะไรที่อยากจดเตือนตัวเองก่อนเริ่มวันไหม?')}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          value={healthNoteInput}
                          onChange={(e) => setHealthNoteInput(e.target.value)}
                          placeholder={
                            usesBloodPressure
                              ? 'พิมพ์บันทึกเช้านี้ เช่น ความดัน 118/76 mmHg หรือกิจวัตรที่ทำ...'
                              : 'พิมพ์บันทึกเช้านี้ เช่น ดื่มน้ำแล้ว, เป้าหมายแรกของวัน...'
                          }
                          className="flex-1 min-h-[40px] rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-3 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const fallbackLabel =
                              routineReminders[0] ||
                              (topGoalAction
                                ? `เริ่มต้นวันด้วย: ${topGoalAction}`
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
                            showSaved(
                              isEn
                                ? 'Morning note saved and cleared!'
                                : 'บันทึกกิจวัตรเช้าเรียบร้อยแล้ว!'
                            );
                            onActionToast?.(
                              isEn ? 'Morning note saved' : 'บันทึกกิจวัตรเช้าเรียบร้อยแล้ว',
                              content
                            );
                          }}
                          className="min-h-[40px] px-3.5 rounded-xl bg-[#2F6B4F] text-white text-xs font-medium shrink-0"
                        >
                          บันทึกลงโน้ต
                        </button>
                      </div>

                      {onToggleRoutineReminder && (
                        <div className="flex flex-wrap gap-1.5 pt-0.5">
                          {personalRoutinePresets.map((preset) => {
                            const active = routineReminders.includes(preset);
                            return (
                              <button
                                key={preset}
                                type="button"
                                onClick={() => onToggleRoutineReminder(preset)}
                                className={`px-2.5 py-1 rounded-lg text-[11px] border transition-colors ${
                                  active
                                    ? 'bg-[#2F6B4F] text-white border-[#2F6B4F]'
                                    : 'bg-white/70 dark:bg-white/5 border-black/10 dark:border-white/10 text-[#5E6B63] dark:text-[#98A69D]'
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

                {/* Compact Live Weather Bar */}
                <div className="px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#17211C] border border-black/6 dark:border-white/8 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <CloudSun className="w-4 h-4 text-sky-600 dark:text-sky-300 shrink-0" />
                    {weather ? (
                      <div className="min-w-0">
                        <span className="text-sm font-mono-num font-semibold">
                          {weather.temperatureC}°C · {weather.conditionTh}
                        </span>
                        <span className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] ml-2">
                          {weather.locationLabel} · ความชื้น {weather.humidityPercent}%
                        </span>
                      </div>
                    ) : weatherError ? (
                      <div className="text-xs text-rose-600">{weatherError}</div>
                    ) : (
                      <div className="text-xs text-[#5E6B63]">กำลังเชื่อมต่อข้อมูลอากาศ...</div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setWeather(null)}
                    aria-label="รีเฟรชอากาศ"
                    className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-[#5E6B63] shrink-0"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${weatherLoading ? 'animate-spin' : ''}`} />
                  </button>
                </div>

                {/* Unified Sleep & Dream Card */}
                <div className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 space-y-3 shadow-xs">
                  {/* Top Half: Sleep Info + 3 Wake-up Feeling Buttons */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1A2620] dark:text-[#EDF2EE]">
                        <Moon className="w-3.5 h-3.5 text-[#6A4896] dark:text-[#C8ADF0]" />
                        <span>{isEn ? "Last Night's Sleep" : 'การนอนหลับเมื่อคืนนี้'}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          if (!sleepEditing) {
                            setSleepInput(String(todayLog.sleepHours ?? 7.2));
                          }
                          setSleepEditing(!sleepEditing);
                        }}
                        className="text-xs text-[#2F6B4F] dark:text-[#7AC49D] font-medium hover:underline"
                      >
                        {sleepEditing
                          ? isEn
                            ? 'Close'
                            : 'ปิด'
                          : isEn
                          ? 'Sync / Edit'
                          : 'ซิงค์ / แก้ไข'}
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-baseline gap-2 flex-wrap">
                        <span className="text-xl font-mono-num font-bold">
                          {sleepHrs} {isEn ? 'hrs' : 'ชั่วโมง'}
                        </span>
                        <span
                          className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${sleepBadgeStyle}`}
                        >
                          {sleepQualityLabel}
                        </span>
                      </div>
                      <span className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] truncate max-w-full">
                        {todayLog.sleepSource || 'ข้อมูลสุขภาพที่เชื่อมอุปกรณ์'}
                      </span>
                    </div>

                    {/* Inline Sleep & Steps Editor */}
                    {sleepEditing && (
                      <div className="pt-2.5 border-t border-black/6 dark:border-white/8 space-y-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <label className="flex items-center gap-1.5 text-xs">
                            <span className="text-[#5E6B63] dark:text-[#98A69D]">
                              {isEn ? 'Sleep (h):' : 'นอน (ชม.):'}
                            </span>
                            <input
                              type="number"
                              step="0.25"
                              min="0.5"
                              max="24"
                              value={sleepInput}
                              onChange={(e) => setSleepInput(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleSaveSleepOnly();
                                }
                              }}
                              className="w-20 h-9 rounded-lg border border-black/15 dark:border-white/15 px-2 text-xs font-mono-num bg-[#FAF8F4] dark:bg-[#101714]"
                            />
                          </label>
                          <label className="flex items-center gap-1.5 text-xs">
                            <span className="text-[#5E6B63] dark:text-[#98A69D]">
                              {isEn ? 'Steps:' : 'ก้าว:'}
                            </span>
                            <input
                              type="number"
                              min="0"
                              value={stepsInput}
                              onChange={(e) => setStepsInput(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleSaveSleepOnly();
                                }
                              }}
                              placeholder="0"
                              className="w-20 h-9 rounded-lg border border-black/15 dark:border-white/15 px-2 text-xs font-mono-num bg-[#FAF8F4] dark:bg-[#101714]"
                            />
                          </label>
                          <button
                            type="button"
                            onClick={handleSaveSleepOnly}
                            disabled={
                              !sleepInput.trim() ||
                              Number.isNaN(Number(sleepInput)) ||
                              Number(sleepInput) <= 0 ||
                              Number(sleepInput) > 24
                            }
                            className="min-h-[36px] px-3.5 rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] disabled:opacity-45 text-white text-xs font-semibold shrink-0 transition-colors"
                          >
                            {isEn ? 'Save Sleep' : 'บันทึกเวลานอน'}
                          </button>
                        </div>
                        <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] leading-relaxed">
                          {isEn
                            ? 'Want to import Health Connect / Samsung / Apple Health or connect a Bluetooth watch? Open Settings → External App Sync.'
                            : 'ต้องการนำเข้าไฟล์สุขภาพ (Health Connect / Samsung / Apple) หรือเชื่อมนาฬิกา Bluetooth? ไปที่เมนูตั้งค่า → เชื่อมต่อแอพภายนอก'}
                        </p>
                      </div>
                    )}

                    {/* 3 Wake-up Feeling Buttons */}
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-medium text-[#5E6B63] dark:text-[#98A69D]">
                        {isEn ? 'How did you feel waking up?' : 'ความรู้สึกตอนตื่นนอน'}
                      </div>
                      <div className="grid grid-cols-3 gap-2">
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
                              className={`min-h-[38px] px-2.5 rounded-xl border text-xs font-medium flex items-center justify-center gap-1.5 transition-all ${
                                active
                                  ? 'bg-[#2F6B4F] text-white border-[#2F6B4F] shadow-xs'
                                  : 'bg-[#FAF8F4] dark:bg-white/5 border-black/10 dark:border-white/12 text-[#1A2620] dark:text-[#EDF2EE] hover:border-[#2F6B4F]/50'
                              }`}
                            >
                              <span aria-hidden="true">{opt.emoji}</span>
                              <span>{isEn ? opt.labelEn : opt.labelTh}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Divider & Bottom Half: Dream Log */}
                  <div className="pt-3 border-t border-black/8 dark:border-white/10 space-y-2.5">
                    {hasDreamLoggedToday && !addingAnotherDream ? (
                      <div className="p-3 rounded-xl bg-[#2F6B4F]/10 border border-[#2F6B4F]/25 text-xs text-[#2F6B4F] dark:text-[#7AC49D] flex items-center justify-between gap-2">
                        <span className="leading-snug">
                          {isEn
                            ? 'Sleep & dream saved to #ความฝัน and Daily Diary ✓'
                            : 'บันทึกการนอนและความฝันลง #ความฝัน และไดอารี่แล้ว ✓'}
                        </span>
                        <button
                          type="button"
                          onClick={() => setAddingAnotherDream(true)}
                          className="underline font-semibold shrink-0"
                        >
                          {isEn ? 'Add more' : 'จดฝันเพิ่ม'}
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center justify-between gap-2">
                          <label className="text-xs font-semibold text-[#5E3682] dark:text-[#DEC2FA] flex items-center gap-1.5">
                            <Sparkles className="w-3.5 h-3.5 shrink-0" />
                            <span>{isEn ? 'Dream Log' : 'บันทึกความฝัน'}</span>
                          </label>
                          <span className="text-[10px] text-[#5E6B63] dark:text-[#98A69D]">
                            {isEn ? 'Links to #ความฝัน & Diary' : 'เชื่อม #ความฝัน & ไดอารี่อัตโนมัติ'}
                          </span>
                        </div>

                        <textarea
                          rows={2}
                          value={dreamText}
                          onChange={(e) => setDreamText(e.target.value)}
                          placeholder={
                            isEn
                              ? 'Did you dream about anything last night? Jot it down here before it fades...'
                              : 'เมื่อคืนฝันถึงอะไรไหม? พิมพ์จดกันลืมตรงนี้...'
                          }
                          className="w-full rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-3 py-2.5 text-sm focus:outline-none focus:border-[#2F6B4F]"
                        />

                        {/* Horizontal Scrollable Dream Type Tags */}
                        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                          {DREAM_TYPE_TAGS.map((tag) => {
                            const active = selectedDreamTags.includes(tag.id);
                            return (
                              <button
                                key={tag.id}
                                type="button"
                                onClick={() => handleToggleDreamTag(tag.id)}
                                className={`min-h-[32px] px-2.5 rounded-xl border text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                                  active
                                    ? 'bg-[#6A4896] text-white border-[#6A4896]'
                                    : 'bg-[#FAF8F4] dark:bg-white/5 border-black/10 dark:border-white/12 text-[#5E6B63] dark:text-[#C5D1CA] hover:border-[#6A4896]/50'
                                }`}
                              >
                                #{isEn ? tag.labelEn : tag.labelTh}
                              </button>
                            );
                          })}
                        </div>

                        <button
                          type="button"
                          onClick={handleSaveSleepAndDream}
                          className="w-full min-h-[42px] px-4 rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs sm:text-sm font-semibold transition-colors"
                        >
                          {isEn ? 'Save Sleep & Dream' : 'บันทึกการนอนและความฝัน'}
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Compact Today's Agenda Strip (Horizontal Scroll Pills directly under Sleep & Dream Card) */}
                <div className="p-3 rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex-1 min-w-0 text-xs font-semibold text-[#1A2620] dark:text-[#EDF2EE] flex items-center gap-1.5">
                      <CalendarDays className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                      <span className="truncate">
                        {isEn
                          ? `Today's Agenda${todayAgendaItems.length > 0 ? ` (${todayAgendaItems.length})` : ''}`
                          : `นัดหมายวันนี้${todayAgendaItems.length > 0 ? ` (${todayAgendaItems.length})` : ''}`}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onJumpToPlanner();
                      }}
                      className="text-[11px] font-medium text-[#2F6B4F] dark:text-[#7AC49D] hover:underline whitespace-nowrap shrink-0"
                    >
                      {isEn ? 'Open Calendar →' : 'ดูปฏิทิน →'}
                    </button>
                  </div>

                  {todayAgendaItems.length === 0 ? (
                    <p className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
                      {isEn
                        ? 'No appointments today — your schedule is wide open!'
                        : 'วันนี้ไม่มีนัดหมาย จัดการเวลาได้เต็มที่เลย'}
                    </p>
                  ) : (
                    <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
                      {todayAgendaItems.map((ev) => (
                        <div
                          key={ev.id}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#FAF8F4] dark:bg-white/6 border border-black/8 dark:border-white/12 text-xs whitespace-nowrap shrink-0"
                        >
                          <Clock className="w-3 h-3 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                          <span className="font-mono-num font-semibold text-[#2F6B4F] dark:text-[#7AC49D]">
                            {ev.time}
                          </span>
                          <span className="text-[#1A2620] dark:text-[#EDF2EE] max-w-[180px] truncate">
                            {ev.title}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Morning Interactive Sub-tabs (Dream tab merged into Sleep & Dream Card above) */}
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                {[
                  { id: 'focus', label: isEn ? "Today's Focus" : 'โฟกัสวันนี้' },
                  {
                    id: 'tarot',
                    label: todayLog.tarotDraw
                      ? isEn
                        ? 'Daily Tarot ✓'
                        : 'ไพ่ทาโรต์ประจำวัน ✓'
                      : isEn
                      ? 'Daily Tarot'
                      : 'ไพ่ทาโรต์ประจำวัน',
                  },
                  { id: 'colors', label: isEn ? 'Lucky Colors' : 'สีมงคลประจำวัน' },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setMorningTab(t.id as 'focus' | 'tarot' | 'colors')}
                    className={`min-h-[40px] px-3.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                      morningTab === t.id
                        ? 'bg-[#1A2620] text-white dark:bg-[#EDF2EE] dark:text-[#101714]'
                        : 'bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onJumpToPlanner();
                  }}
                  className="min-h-[40px] px-3.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 border border-[#2F6B4F]/40 text-[#2F6B4F] dark:text-[#7AC49D] flex items-center gap-1.5"
                >
                  <CalendarDays className="w-3.5 h-3.5" />
                  <span>{isEn ? "Today's Schedule" : 'ดูตารางกิจกรรมวันนี้'}</span>
                </button>
              </div>

              {morningTab === 'focus' && (() => {
                const MAX_DAILY_FOCUS = 3;
                const selectedDimLabels = DIMENSIONS.filter((d) =>
                  focusSelectedDims.includes(d.id)
                ).map((d) => (isEn ? d.labelEn : d.labelTh));

                const allFocusOptions = [
                  ...dynamicFocusGoalOptions.map((g) => ({
                    label: g.label,
                    topic: g.topic,
                    folder: g.folder,
                    dim: g.dim,
                  })),
                  ...dynamicFocusGuides,
                ];

                const customCount = customFocusNote.trim() ? 1 : 0;
                const totalFocusSelected = Math.min(
                  MAX_DAILY_FOCUS,
                  selectedFocusGuides.length + customCount
                );
                const quotaFull = selectedFocusGuides.length + customCount >= MAX_DAILY_FOCUS;

                const toggleFocusGuideChip = (label: string) => {
                  setSelectedFocusGuides((prev) => {
                    if (prev.includes(label)) {
                      return prev.filter((item) => item !== label);
                    }
                    if (prev.length + customCount >= MAX_DAILY_FOCUS) {
                      showSaved(
                        isEn
                          ? 'Maximum 3 daily focus items — uncheck one to swap.'
                          : 'เลือกโฟกัสได้สูงสุด 3 อย่าง เพื่อให้โฟกัสได้จริงค่ะ แตะยกเลิกอันเดิมก่อนนะ'
                      );
                      return prev;
                    }
                    return [...prev, label];
                  });
                };

                const handleSaveAndCloseFocusCard = () => {
                  const chosenItems = allFocusOptions.filter((g) =>
                    selectedFocusGuides.includes(g.label)
                  );
                  const trimmedCustom = customFocusNote.trim();
                  if (chosenItems.length === 0 && !trimmedCustom) return;

                  for (const g of chosenItems.slice(0, MAX_DAILY_FOCUS)) {
                    onAddBuJoEntry({
                      date: todayKey,
                      type: 'priority',
                      content: g.label,
                      topic: g.topic,
                      folder: g.folder,
                      dimension: g.dim,
                      reminderEnabled: noteReminderOn,
                      reminderDate: noteReminderOn ? noteReminderDate : undefined,
                      reminderTime: noteReminderOn ? noteReminderTime : undefined,
                    });
                  }

                  if (trimmedCustom && chosenItems.length < MAX_DAILY_FOCUS) {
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
                  }

                  const totalAdded = Math.min(
                    MAX_DAILY_FOCUS,
                    chosenItems.length + (trimmedCustom ? 1 : 0)
                  );
                  setSelectedFocusGuides([]);
                  setCustomFocusNote('');
                  setFocusCardReopened(false);
                  markCardCompleted('morning-focus-guide');
                  showSaved(
                    isEn
                      ? `Saved ${totalAdded} daily focus item(s) to today's plan!`
                      : `บันทึกแผนโฟกัสประจำวันแล้ว ${totalAdded} รายการ!`
                  );
                  onActionToast?.(
                    isEn ? "Today's focus plan saved" : 'บันทึกแผนโฟกัสวันนี้เรียบร้อยแล้ว',
                    trimmedCustom
                      ? `"${trimmedCustom}"${chosenItems.length > 0 ? ` และอีก ${chosenItems.length} รายการ` : ''}`
                      : `${totalAdded} ${isEn ? 'items added' : 'รายการลงสมุดวันนี้แล้ว'}`
                  );
                };

                return (
                  <div className="space-y-4">
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2.5">
                        <p className="text-sm font-semibold">
                          {isEn
                            ? `Pick Today's Focus (${totalFocusSelected}/${MAX_DAILY_FOCUS})`
                            : `เลือกโฟกัสวันนี้ (${totalFocusSelected}/${MAX_DAILY_FOCUS})`}
                        </p>
                        <span
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded-lg ${
                            quotaFull
                              ? 'bg-[#2F6B4F] text-white'
                              : 'bg-[#2F6B4F]/10 text-[#2F6B4F] dark:text-[#7AC49D]'
                          }`}
                        >
                          {quotaFull
                            ? isEn
                              ? 'Top 3 Ready ✓'
                              : 'ครบ 3 โฟกัสแล้ว ✓'
                            : isEn
                            ? `Up to ${MAX_DAILY_FOCUS} priorities`
                            : `เลือกได้ไม่เกิน ${MAX_DAILY_FOCUS} อย่าง`}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {DIMENSIONS.map((d) => {
                          const active = focusSelectedDims.includes(d.id);
                          const dimGoalCount = unloggedActiveGoals.filter(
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
                        <p className="mt-2.5 text-xs text-[#5E6B63] dark:text-[#98A69D]">
                          {isEn
                            ? 'Select a category above to pick from your real active goals or tailored daily suggestions.'
                            : 'แตะเลือกหมวดหมู่ด้านบนเพื่อดึงเป้าหมายจริงของคุณมาเลือกเป็นโฟกัสหลักวันนี้ (สูงสุด 3 อย่าง)'}
                        </p>
                      )}
                    </div>

                    {/* Show Focus Selector Card ONLY when at least 1 focus dimension is selected */}
                    {focusSelectedDims.length > 0 &&
                      (hasFocusGuideSavedToday && !focusCardReopened ? (
                        <div className="p-3.5 rounded-2xl bg-[#2F6B4F]/10 border border-[#2F6B4F]/25 text-xs text-[#2F6B4F] dark:text-[#7AC49D] flex items-center justify-between gap-2">
                          <span className="font-medium leading-snug">
                            {isEn
                              ? "Today's focus plan saved ✓"
                              : 'บันทึกแผนโฟกัสวันนี้เรียบร้อยแล้ว ✓'}
                          </span>
                          <button
                            type="button"
                            onClick={() => setFocusCardReopened(true)}
                            className="underline font-semibold shrink-0"
                          >
                            {isEn ? 'Add more' : 'เพิ่ม / แก้ไข'}
                          </button>
                        </div>
                      ) : (
                        <div className="p-3.5 rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/6 dark:border-white/8 space-y-3">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <span className="text-xs font-semibold text-[#1A2620] dark:text-[#EDF2EE] block">
                                {isEn
                                  ? `Focus options for: ${selectedDimLabels.join(', ')}`
                                  : `ตัวเลือกโฟกัสสำหรับ: ${selectedDimLabels.join(', ')}`}
                              </span>
                              <span className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                                {isEn
                                  ? `Selected ${totalFocusSelected}/${MAX_DAILY_FOCUS} · Pick real goals or suggestions below`
                                  : `เลือกแล้ว ${totalFocusSelected}/${MAX_DAILY_FOCUS} อย่าง · กดเลือกจากเป้าหมายจริงหรือข้อแนะนำได้เลย`}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => setNoteReminderOn((v) => !v)}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-medium flex items-center gap-1 border shrink-0 ${
                                noteReminderOn
                                  ? 'bg-[#2F6B4F]/10 border-[#2F6B4F]/30 text-[#2F6B4F] dark:text-[#7AC49D]'
                                  : 'border-black/10 dark:border-white/10 text-[#5E6B63]'
                              }`}
                            >
                              {noteReminderOn ? (
                                <Bell className="w-3 h-3" />
                              ) : (
                                <BellOff className="w-3 h-3" />
                              )}
                              <span>{noteReminderOn ? 'เปิดแจ้งเตือน' : 'ปิดแจ้งเตือน'}</span>
                            </button>
                          </div>

                          {/* 1) Real Active Incomplete Goals in Selected Dimension(s) */}
                          {dynamicFocusGoalOptions.length > 0 && (
                            <div className="space-y-1.5">
                              <div className="text-[11px] font-semibold text-[#2F6B4F] dark:text-[#7AC49D] flex items-center gap-1">
                                <Target className="w-3.5 h-3.5 shrink-0" />
                                <span>
                                  {isEn
                                    ? 'Your Active Goals (Tap to add to Top 3)'
                                    : 'เป้าหมายจริงของคุณที่ยังไม่ครบเป้า (แตะเพื่อเพิ่ม)'}
                                </span>
                              </div>
                              <div className="flex flex-wrap gap-2">
                                {dynamicFocusGoalOptions.map((g) => {
                                  const picked = selectedFocusGuides.includes(g.label);
                                  const disabled = !picked && quotaFull;
                                  return (
                                    <button
                                      key={g.goalId}
                                      type="button"
                                      disabled={disabled}
                                      onClick={() => toggleFocusGuideChip(g.label)}
                                      className={`min-h-[38px] px-3 rounded-xl border text-xs transition-colors flex items-center gap-1.5 text-left ${
                                        picked
                                          ? 'bg-[#2F6B4F] text-white border-[#2F6B4F] font-semibold shadow-xs'
                                          : disabled
                                          ? 'bg-white/50 dark:bg-white/5 border-black/8 dark:border-white/8 opacity-45 cursor-not-allowed'
                                          : 'bg-[#EEF7F1] dark:bg-[#172A20] border-[#2F6B4F]/35 text-[#1A2620] dark:text-[#EDF2EE] hover:border-[#2F6B4F]'
                                      }`}
                                    >
                                      {picked ? (
                                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                      ) : (
                                        <Plus className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                                      )}
                                      <span>{g.label}</span>
                                      <span
                                        className={`text-[10px] font-mono-num px-1.5 py-0.5 rounded-md ${
                                          picked
                                            ? 'bg-white/20 text-white'
                                            : 'bg-white/80 dark:bg-black/20 text-[#5E6B63] dark:text-[#98A69D]'
                                        }`}
                                      >
                                        {g.subLabel}
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          {/* 2) 2-3 Category-Specific Suggestions */}
                          {dynamicFocusGuides.length > 0 && (
                            <div className="space-y-1.5">
                              <div className="text-[11px] font-medium text-[#5E6B63] dark:text-[#98A69D]">
                                {isEn ? 'Suggested ideas' : 'ไอเดียแนะนำเพิ่มเติม'}
                              </div>
                              <div className="flex flex-wrap gap-1.5">
                                {dynamicFocusGuides.map((g) => {
                                  const picked = selectedFocusGuides.includes(g.label);
                                  const disabled = !picked && quotaFull;
                                  return (
                                    <button
                                      key={g.label}
                                      type="button"
                                      disabled={disabled}
                                      onClick={() => toggleFocusGuideChip(g.label)}
                                      className={`min-h-[34px] px-2.5 rounded-xl border text-xs transition-colors flex items-center gap-1.5 text-left ${
                                        picked
                                          ? 'bg-[#2F6B4F] text-white border-[#2F6B4F] font-medium'
                                          : disabled
                                          ? 'bg-white/40 dark:bg-white/5 border-black/8 dark:border-white/8 opacity-45 cursor-not-allowed'
                                          : 'bg-white dark:bg-[#17211C] border-black/10 dark:border-white/10 hover:border-[#2F6B4F]'
                                      }`}
                                    >
                                      {picked ? (
                                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                      ) : (
                                        <Plus className="w-3 h-3 text-[#2F6B4F] shrink-0" />
                                      )}
                                      <span>{g.label}</span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          {/* Custom Focus Input */}
                          <div className="pt-1">
                            <input
                              type="text"
                              value={customFocusNote}
                              disabled={selectedFocusGuides.length >= MAX_DAILY_FOCUS && !customFocusNote.trim()}
                              onChange={(e) => setCustomFocusNote(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' && (selectedFocusGuides.length > 0 || customFocusNote.trim())) {
                                  e.preventDefault();
                                  handleSaveAndCloseFocusCard();
                                }
                              }}
                              placeholder={
                                selectedFocusGuides.length >= MAX_DAILY_FOCUS && !customFocusNote.trim()
                                  ? isEn
                                    ? '3/3 selected — uncheck one to type custom focus'
                                    : 'เลือกครบ 3 อย่างแล้ว — กดยกเลิก 1 ข้อหากต้องการพิมพ์เพิ่มเอง'
                                  : isEn
                                  ? 'Or type your own priority for today...'
                                  : 'หรือพิมพ์สิ่งที่ตั้งใจโฟกัสเพิ่มเติมเองได้...'
                              }
                              className="w-full min-h-[40px] rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-3 text-xs text-[#1A2620] dark:text-white focus:outline-none focus:border-[#2F6B4F] disabled:opacity-55"
                            />
                          </div>

                          {/* Save & Close Actions */}
                          <div className="flex flex-wrap items-center gap-2 pt-0.5">
                            <button
                              type="button"
                              disabled={selectedFocusGuides.length === 0 && !customFocusNote.trim()}
                              onClick={handleSaveAndCloseFocusCard}
                              className="flex-1 min-h-[40px] px-4 rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] disabled:opacity-45 text-white text-xs font-semibold transition-colors"
                            >
                              {isEn
                                ? `Save Focus (${totalFocusSelected}/${MAX_DAILY_FOCUS})`
                                : `บันทึกโฟกัสวันนี้ (${totalFocusSelected}/${MAX_DAILY_FOCUS})`}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setFocusCardReopened(false);
                                markCardCompleted('morning-focus-guide');
                              }}
                              className="min-h-[40px] px-3 rounded-xl bg-white dark:bg-[#17211C] border border-black/12 dark:border-white/15 text-xs font-medium text-[#5E6B63] dark:text-[#C5D1CA] hover:border-[#2F6B4F]"
                            >
                              {isEn ? 'Close' : 'ปิดการ์ด'}
                            </button>
                          </div>
                        </div>
                      ))}
                  </div>
                );
              })()}

              {morningTab === 'tarot' && (
                <SaturdaySisterTarot
                  tarotDraw={todayLog.tarotDraw}
                  dateKey={todayKey}
                  language={language}
                  onSaveTarotDraw={onSaveTarotDraw}
                  onAddTarotNote={(noteContent, cardName) => {
                    onAddBuJoEntry({
                      date: todayKey,
                      type: 'note',
                      content: noteContent,
                      topic: 'ไพ่ทาโรต์',
                      folder: 'หน้าหลัก',
                      tags: ['ไพ่ทาโรต์', cardName],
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

              {morningTab === 'colors' && (
                <div className="p-4 rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 space-y-3.5">
                  <div className="flex items-baseline justify-between gap-2 flex-wrap">
                    <div className="text-sm font-semibold">
                      {isEn
                        ? `Maha Thaksa Lucky Colors · ${auspicious.dayNameEn}`
                        : `สีเสื้อมงคลประจำ${auspicious.dayNameTh}`}
                    </div>
                    <span className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                      {isEn ? 'Based on Maha Thaksa' : 'ตามหลักมหาทักษา'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                    {(
                      [
                        {
                          key: 'health',
                          labelTh: 'สุขภาพ',
                          labelEn: 'Health',
                          swatches: auspicious.health,
                          isAvoid: false,
                        },
                        {
                          key: 'authority',
                          labelTh: 'อำนาจ บารมี',
                          labelEn: 'Authority & Respect',
                          swatches: auspicious.authority,
                          isAvoid: false,
                        },
                        {
                          key: 'fortune',
                          labelTh: 'โชคลาภ เสน่ห์',
                          labelEn: 'Fortune & Charm',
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
                          labelEn: 'Patronage & Support',
                          swatches: auspicious.patron,
                          isAvoid: false,
                        },
                        {
                          key: 'avoid',
                          labelTh: 'เลี่ยง (กาลกิณี)',
                          labelEn: 'Avoid Today',
                          swatches: auspicious.avoid,
                          isAvoid: true,
                        },
                      ] as const
                    ).map((row) => (
                      <div
                        key={row.key}
                        className={`rounded-xl p-3 border space-y-2 ${
                          row.isAvoid
                            ? 'bg-rose-500/[0.05] dark:bg-rose-500/[0.08] border-rose-500/20'
                            : 'bg-white/75 dark:bg-[#101714]/60 border-black/6 dark:border-white/8'
                        }`}
                      >
                        <div
                          className={`text-xs font-semibold ${
                            row.isAvoid
                              ? 'text-rose-700 dark:text-rose-300'
                              : 'text-[#5E6B63] dark:text-[#98A69D]'
                          }`}
                        >
                          {isEn ? row.labelEn : row.labelTh}
                        </div>
                        <div className="flex flex-wrap gap-x-3 gap-y-1.5">
                          {row.swatches.map((c) => (
                            <div key={c.name} className="flex items-center gap-1.5 text-xs">
                              <span
                                className="w-4 h-4 rounded-full border border-black/20 dark:border-white/25 shrink-0 shadow-2xs"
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
          })()}

          {/* MIDDAY (10:00 - 16:59) */}
          {period === 'midday' && (
            <div className="space-y-4">

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { id: 'idea', label: 'จดไอเดีย', icon: Lightbulb },
                  { id: 'expense', label: 'ค่าใช้จ่าย', icon: Wallet },
                  { id: 'meal', label: 'มื้ออาหาร', icon: Utensils },
                  { id: 'task', label: 'งานที่ต้องทำ', icon: CheckCircle2 },
                ].map((m) => {
                  const Icon = m.icon;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        const next = m.id as 'idea' | 'expense' | 'meal' | 'task';
                        setMiddayMode(next);
                        if (next === 'meal') setExpenseCategory('อาหารและเครื่องดื่ม');
                      }}
                      className={`min-h-[44px] px-3 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 border ${
                        middayMode === m.id
                          ? 'bg-[#2F6B4F] text-white border-[#2F6B4F]'
                          : 'bg-white dark:bg-[#101714] border-black/10 dark:border-white/10'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{m.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* 1-Tap Meal Period Selector when logging a meal */}
              {middayMode === 'meal' && (
                <div className="space-y-1.5">
                  <div className="text-xs font-medium text-[#9F5114] dark:text-[#F0AF75]">
                    เลือกมื้ออาหาร (จิ้มได้เลย แล้วพิมพ์เพิ่มแค่ชื่อเมนู)
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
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
                          className={`min-h-[40px] px-2 rounded-xl text-xs font-medium border flex items-center justify-center gap-1 transition-colors ${
                            active
                              ? 'bg-[#C26D27] text-white border-[#C26D27]'
                              : 'bg-[#FFF8F1] dark:bg-white/5 border-[#E6C5A4]/75 dark:border-white/12 text-[#8E4912] dark:text-[#F0AF75]'
                          }`}
                        >
                          <span aria-hidden="true">{m.emoji}</span>
                          <span className="truncate">{m.labelTh}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Expense amount & category (Required in expense mode, optional auto-sync in meal/task/idea) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-medium mb-1">
                    {middayMode === 'expense'
                      ? 'จำนวนเงิน (บาท)'
                      : 'ค่าใช้จ่าย (บาท · ไม่บังคับ, เข้ารายจ่ายวันนี้อัตโนมัติ)'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    value={expenseAmount}
                    onChange={(e) => setExpenseAmount(e.target.value)}
                    placeholder={middayMode === 'expense' ? 'เช่น 120' : 'ถ้ามีค่าใช้จ่าย เช่น 85'}
                    className="w-full min-h-[42px] rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-3.5 text-sm font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">หมวดหมู่ค่าใช้จ่าย</label>
                  <select
                    value={expenseCategory}
                    onChange={(e) => setExpenseCategory(e.target.value)}
                    className="w-full min-h-[42px] rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-3 text-xs"
                  >
                    {EXPENSE_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.emoji} {c.labelTh}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label className="block text-xs font-medium">
                    {middayMode === 'idea'
                      ? 'ไอเดียที่ผุดขึ้นมา'
                      : middayMode === 'expense'
                      ? 'รายละเอียดค่าใช้จ่าย'
                      : middayMode === 'meal'
                      ? `ชื่อเมนู (${MEAL_PERIOD_OPTIONS.find((m) => m.id === middayMealPeriod)?.labelTh || 'มื้ออาหาร'})`
                      : 'งานที่ต้องทำเพิ่มเติม'}
                  </label>
                  {middayMode !== 'expense' && (
                    <button
                      type="button"
                      onClick={() => setNoteReminderOn((v) => !v)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-medium flex items-center gap-1 border ${
                        noteReminderOn
                          ? 'bg-[#2F6B4F]/10 border-[#2F6B4F]/30 text-[#2F6B4F] dark:text-[#7AC49D]'
                          : 'border-black/10 dark:border-white/10 text-[#5E6B63]'
                      }`}
                    >
                      {noteReminderOn ? <Bell className="w-3 h-3" /> : <BellOff className="w-3 h-3" />}
                      <span>{noteReminderOn ? 'เปิดแจ้งเตือน' : 'ปิดแจ้งเตือน'}</span>
                    </button>
                  )}
                </div>

                {/* Contextual quick-answer chips for Midday */}
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {middayGuides[middayMode].map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => setMiddayText(chip)}
                      className="px-2.5 py-1 rounded-lg bg-[#FAF8F4] dark:bg-white/5 border border-black/10 dark:border-white/10 text-[11px] hover:border-[#2F6B4F]"
                    >
                      {chip}
                    </button>
                  ))}
                </div>

                <textarea
                  rows={3}
                  value={middayText}
                  onChange={(e) => setMiddayText(e.target.value)}
                  placeholder={
                    middayMode === 'meal'
                      ? 'พิมพ์แค่ชื่อเมนู เช่น ข้าวมันไก่, กาแฟดำ, สลัดอกไก่...'
                      : 'พิมพ์บันทึกสั้นๆ หรือเลือกจากไกด์ด้านบน (ติดแท็กให้อัตโนมัติ)...'
                  }
                  className="w-full rounded-2xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] p-3.5 text-sm"
                />
              </div>

              {middayMode !== 'expense' && noteReminderOn && (
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#5E6B63] dark:text-[#98A69D]">
                  <span>วันที่แจ้งเตือน:</span>
                  <input
                    type="date"
                    value={noteReminderDate}
                    onChange={(e) => setNoteReminderDate(e.target.value)}
                    className="h-9 px-2.5 rounded-xl border border-black/12 dark:border-white/15 bg-transparent font-mono-num text-xs"
                  />
                  <span>เวลา:</span>
                  <input
                    type="time"
                    value={noteReminderTime}
                    onChange={(e) => setNoteReminderTime(e.target.value)}
                    className="h-9 px-2.5 rounded-xl border border-black/12 dark:border-white/15 bg-transparent font-mono-num text-xs"
                  />
                </div>
              )}

              <button
                type="button"
                onClick={handleSaveMidday}
                className="w-full min-h-[46px] rounded-xl bg-[#2F6B4F] text-white text-sm font-medium hover:bg-[#25573F]"
              >
                บันทึกลงสมุดวันนี้
              </button>
            </div>
          )}

          {/* EVENING (17:00 - 20:29): Work-focused Unfinished Task Rescheduler */}
          {period === 'evening' && (
            <div className="space-y-4">

              {unfinishedTasks.length === 0 ? (
                <div className="p-6 text-center rounded-2xl border border-dashed border-black/15 dark:border-white/15">
                  <CheckCircle2 className="w-8 h-8 text-[#2F6B4F] mx-auto mb-2" />
                  <p className="text-sm font-medium">
                    {isEn
                      ? 'All caught up! No pending tasks left today.'
                      : 'เก่งมากเลย วันนี้ไม่มีงานค้างเหลือแล้ว พักผ่อนให้เต็มที่นะ'}
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#5E6B63] dark:text-[#98A69D] px-1">
                    <span>
                      {isEn ? 'Swipe right = Tomorrow ➡️' : 'ปัดขวา = เลื่อนไปพรุ่งนี้ ➡️'}
                    </span>
                    <span>
                      {isEn
                        ? 'Swipe left = Done (+10 Cat XP) ⬅️'
                        : 'ปัดซ้าย = ทำเสร็จแล้ว (+10 XP แมว) ⬅️'}
                    </span>
                  </div>
                  {[
                    {
                      key: 'work',
                      heading: isEn ? 'Work & Project Tasks' : 'งานที่ยังค้างวันนี้ (หัวข้องาน)',
                      items: workUnfinishedTasks,
                    },
                    {
                      key: 'other',
                      heading: isEn ? 'Other Pending Tasks' : 'รายการอื่นๆ ที่ยังค้างวันนี้',
                      items: otherUnfinishedTasks,
                    },
                  ]
                    .filter((grp) => grp.items.length > 0)
                    .map((grp) => (
                      <div key={grp.key} className="space-y-2">
                        <div className="text-xs font-semibold text-[#5E6B63] dark:text-[#98A69D] px-0.5">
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
              )}

              <div className="pt-2 space-y-2">
                <label className="block text-sm font-medium">
                  เพิ่มโน้ตเป็นลิสต์งานสำหรับติดตามต่อวันถัดไป
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {eveningGuides.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => setFollowUpText(chip)}
                      className="px-2.5 py-1 rounded-lg bg-[#FAF8F4] dark:bg-white/5 border border-black/10 dark:border-white/10 text-[11px] hover:border-[#2F6B4F]"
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
                    placeholder="เช่น ติดตามอีเมลลูกค้าพรุ่งนี้เช้า..."
                    className="flex-1 min-w-0 min-h-[44px] rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-3.5 text-sm"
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
                        topic: 'ติดตามต่อ',
                        folder: 'หน้าหลัก',
                        reminderEnabled: noteReminderOn,
                        reminderDate: noteReminderOn ? noteReminderDate : undefined,
                        reminderTime: noteReminderOn ? noteReminderTime : undefined,
                      });
                      setFollowUpText('');
                      markCardCompleted(`evening-guide-${txt}`);
                      showSaved(
                        isEn
                          ? `Added for tomorrow: "${txt}"`
                          : `เพิ่มงานติดตามพรุ่งนี้แล้ว: "${txt}"`
                      );
                      onActionToast?.(
                        isEn ? 'Follow-up task added' : 'เพิ่มงานติดตามวันพรุ่งนี้แล้ว',
                        `"${txt}"`
                      );
                    }}
                    className="min-h-[44px] px-4 rounded-xl bg-[#1A2620] text-white dark:bg-[#EDF2EE] dark:text-[#101714] text-sm font-medium shrink-0"
                  >
                    เพิ่มงาน
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* NIGHT / BEDTIME (supports Custom Day Start / Night-Owl Carryover banner) */}
          {period === 'night' && (
            <div className="space-y-4">
              {lateNightNow && (
                <div className="px-3.5 py-2.5 rounded-2xl bg-indigo-100/85 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-500/40 flex items-center gap-2 text-xs font-semibold text-indigo-900 dark:text-indigo-200">
                  <span aria-hidden="true">🌙</span>
                  <span className="leading-snug">
                    {isEn
                      ? `Logging for ${getWeekdayName(todayDate, 'en')} night (new day starts at ${getDayStartCutoffLabel(customDayStart, 'en')})`
                      : `กำลังบันทึกข้อมูลของคืนวัน${getWeekdayName(todayDate, 'th')} (ตัดรอบวันใหม่เวลา ${getDayStartCutoffLabel(customDayStart, 'th')})`}
                  </span>
                </div>
              )}

              {/* Bedtime Unfinished Tasks Check-in with Swipe-to-Clear / Swipe-to-Snooze */}
              {unfinishedTasks.length > 0 && (
                <div className="p-4 rounded-2xl bg-[#F4F8FB] dark:bg-[#141E25] border border-[#C5D9E8]/75 dark:border-[#3A6D92]/35 space-y-3">
                  <div>
                    <div className="text-xs font-semibold text-[#1D4461] dark:text-[#8BC0E8]">
                      {isEn
                        ? 'Unfinished items before bed — swipe to clear or snooze'
                        : 'รายการที่ยังค้างก่อนนอน ปัดเพื่อเคลียร์หรือเลื่อนได้เลย'}
                    </div>
                    <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] mt-0.5">
                      {isEn
                        ? 'Swipe right = Tomorrow ➡️ · Swipe left = Done (+10 Cat XP) ⬅️'
                        : 'ปัดขวา = เลื่อนไปพรุ่งนี้ ➡️ · ปัดซ้าย = ทำเสร็จแล้ว (+10 XP แมว) ⬅️'}
                    </p>
                  </div>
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
                </div>
              )}

              {/* Gentle Bedtime Income/Expense Check-in when no finance logged today */}
              {!hasBedtimeFinanceClearedToday && (
                <div className="p-4 rounded-2xl bg-[#FFF8EC] dark:bg-[#231F16] border border-[#D99B38]/35 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5 flex-1 min-w-0">
                      <Wallet className="w-4 h-4 text-[#B5721A] dark:text-[#F0B45A] shrink-0 mt-0.5" />
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-semibold text-[#9A6012] dark:text-[#F0B45A] break-words">
                          {isEn ? 'Gentle Finance Check-in' : 'พี่สาวแวะถามเรื่องรายรับ-รายจ่ายวันนี้'}
                        </div>
                        <p className="text-xs text-[#1A2620] dark:text-[#EDF2EE] mt-0.5 leading-relaxed break-words">
                          {isEn
                            ? "You haven't logged any income or expenses today yet. Did you spend or save anything before bed?"
                            : 'วันนี้ยังไม่ได้จดรายรับ-รายจ่ายเลย มีค่าใช้จ่าย รายรับ หรือเงินออมวันนี้ไหม? จดสั้นๆ ตรงนี้ได้เลยนะ'}
                        </p>
                      </div>
                    </div>
                  </div>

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
                        className={`min-h-[34px] px-3 rounded-xl text-xs font-medium border whitespace-nowrap shrink-0 transition-colors ${
                          bedtimeTxType === opt.id
                            ? 'bg-[#2F6B4F] text-white border-[#2F6B4F]'
                            : 'bg-white dark:bg-[#17211C] border-black/10 dark:border-white/15'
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
                      className="sm:col-span-2 min-h-[40px] rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-3 text-xs font-mono-num"
                    />
                    <input
                      type="text"
                      value={bedtimeTxNote}
                      onChange={(e) => setBedtimeTxNote(e.target.value)}
                      placeholder={
                        isEn
                          ? 'Note (e.g. dinner, coffee...)'
                          : 'รายละเอียด เช่น ข้าวเย็น, กาแฟ...'
                      }
                      className="sm:col-span-3 min-h-[40px] rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-3 text-xs"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateDailyLog({ noSpendingDay: true });
                        markCardCompleted('bedtime-finance');
                        showSaved(
                          isEn
                            ? 'No-spend day recorded! Great financial discipline.'
                            : 'บันทึกวันงดช้อปปิ้ง (No Spending Day) แล้ว! เก่งมากนะ'
                        );
                      }}
                      className="min-h-[36px] px-3 rounded-xl text-xs text-[#5E6B63] dark:text-[#98A69D] hover:bg-black/5 dark:hover:bg-white/10"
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
                            ? isEn
                              ? 'Daily income'
                              : 'รายรับวันนี้'
                            : bedtimeTxType === 'saving'
                            ? isEn
                              ? 'Daily saving'
                              : 'ออมเงินวันนี้'
                            : isEn
                            ? 'Daily expense'
                            : 'ค่าใช้จ่ายวันนี้');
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
                        const msg = isEn
                          ? `Logged ฿${amt.toLocaleString('en-US')} (${label})`
                          : `บันทึกรายการ ${amt.toLocaleString('th-TH')} บาท (${label}) แล้ว`;
                        finishAndNavigate(
                          isEn ? 'Finance entry saved' : 'บันทึกรายรับ-รายจ่ายแล้ว',
                          msg,
                          'dashboard-finance'
                        );
                      }}
                      className="min-h-[38px] px-4 rounded-xl bg-[#2F6B4F] text-white text-xs font-medium hover:bg-[#25573F]"
                    >
                      {isEn ? 'Save Entry' : 'บันทึกรายการ'}
                    </button>
                  </div>
                </div>
              )}

              {/* Bedtime Today's Steps Summary Card (Matches Morning Sleep card feel + manual edit + smart goal auto-link) */}
              {(() => {
                const currentSteps = todayLog.googleFitSteps ?? 0;
                const linkedStepGoal = activeGoals.find(
                  (g) =>
                    g.dimension === 'physical' &&
                    /ก้าว|step|เดิน|walk/i.test(`${g.title} ${g.unit} ${g.actionPlanTitle || ''}`)
                );
                const stepGoalTarget =
                  linkedStepGoal && /ก้าว|step/i.test(linkedStepGoal.unit || '')
                    ? Math.max(1000, linkedStepGoal.dailyTarget)
                    : 8000;
                const stepPct = Math.min(100, Math.round((currentSteps / stepGoalTarget) * 100));

                const handleSaveBedtimeSteps = () => {
                  const parsed = Math.max(0, Math.round(Number(bedtimeStepsDraft.replace(/,/g, '')) || 0));
                  const prevSynced = Math.max(
                    todayLog.googleFitSyncedSteps ?? 0,
                    todayLog.googleFitSteps ?? 0
                  );
                  const delta = Math.max(0, parsed - prevSynced);

                  onUpdateDailyLog({
                    googleFitSteps: parsed,
                    googleFitSyncedSteps: Math.max(prevSynced, parsed),
                  });

                  let linkedNotice = '';
                  if (delta > 0 && linkedStepGoal && onLogGoalProgress && /ก้าว|step/i.test(linkedStepGoal.unit || '')) {
                    onLogGoalProgress(linkedStepGoal.id, delta);
                    linkedNotice = isEn
                      ? ` · Auto-added +${delta.toLocaleString('en-US')} steps to "${linkedStepGoal.title}"`
                      : ` · อัปเดตเข้าเป้าหมาย "${linkedStepGoal.title}" +${delta.toLocaleString('th-TH')} ก้าวแล้ว`;
                  }
                  setBedtimeStepsEditing(false);
                  showSaved(
                    isEn
                      ? `Saved ${parsed.toLocaleString('en-US')} steps for today${linkedNotice}`
                      : `บันทึกก้าวเดินวันนี้ ${parsed.toLocaleString('th-TH')} ก้าวแล้ว${linkedNotice}`
                  );
                  onActionToast?.(
                    isEn ? "Today's steps saved" : 'บันทึกสรุปก้าวเดินวันนี้แล้ว',
                    isEn
                      ? `${parsed.toLocaleString('en-US')} steps${linkedNotice}`
                      : `${parsed.toLocaleString('th-TH')} ก้าว${linkedNotice}`
                  );
                };

                return (
                  <div className="rounded-2xl bg-[#F3FAF5] dark:bg-[#14231B] border border-[#2F6B4F]/22 dark:border-[#7AC49D]/25 p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-white dark:bg-[#1B2F25] border border-[#2F6B4F]/20 flex items-center justify-center text-[#2F6B4F] dark:text-[#7AC49D] shrink-0">
                          <Footprints className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#1A2620] dark:text-[#EDF2EE]">
                            {isEn ? "Today's Steps Summary" : 'สรุปก้าวเดินวันนี้'}
                          </div>
                          <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] truncate">
                            {linkedStepGoal
                              ? isEn
                                ? `Linked: ${linkedStepGoal.title}`
                                : `เชื่อมเป้าหมาย: ${linkedStepGoal.title}`
                              : isEn
                              ? 'Log manually or sync from Google Fit'
                              : 'กรอกเองหรือซิงค์จาก Google Fit ได้ทันที'}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {onSyncGoogleFitNow && (
                          <button
                            type="button"
                            disabled={googleFitSyncBusy}
                            onClick={() => onSyncGoogleFitNow(true)}
                            title={isEn ? 'Sync Google Fit' : 'ซิงค์ก้าวเดินจาก Google Fit'}
                            className="min-h-[30px] px-2.5 rounded-lg border border-[#2F6B4F]/25 bg-white/80 dark:bg-white/5 text-[11px] font-medium text-[#2F6B4F] dark:text-[#7AC49D] hover:bg-white dark:hover:bg-white/10 inline-flex items-center gap-1 disabled:opacity-50"
                          >
                            <RefreshCw className={`w-3 h-3 ${googleFitSyncBusy ? 'animate-spin' : ''}`} />
                            <span>{googleFitEnabled ? (isEn ? 'Sync' : 'ซิงค์') : 'Fit'}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setBedtimeStepsDraft(currentSteps > 0 ? String(currentSteps) : '');
                            setBedtimeStepsEditing((v) => !v);
                          }}
                          className="min-h-[30px] px-2.5 rounded-lg bg-[#2F6B4F]/12 hover:bg-[#2F6B4F]/20 text-[11px] font-semibold text-[#2F6B4F] dark:text-[#7AC49D]"
                        >
                          {bedtimeStepsEditing
                            ? isEn
                              ? 'Cancel'
                              : 'ยกเลิก'
                            : currentSteps > 0
                            ? isEn
                              ? 'Edit'
                              : 'แก้ไข'
                            : isEn
                            ? '+ Log Steps'
                            : '+ กรอกก้าวเดิน'}
                        </button>
                      </div>
                    </div>

                    {!bedtimeStepsEditing ? (
                      <div className="space-y-1.5">
                        <div className="flex items-baseline justify-between gap-2">
                          <div className="flex items-baseline gap-1.5">
                            <span className="text-xl font-bold font-mono-num text-[#1A2620] dark:text-white">
                              {currentSteps.toLocaleString(isEn ? 'en-US' : 'th-TH')}
                            </span>
                            <span className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
                              {isEn ? 'steps' : 'ก้าว'}
                            </span>
                          </div>
                          <span className="text-[11px] font-mono-num text-[#2F6B4F] dark:text-[#7AC49D] font-medium">
                            {stepPct}% / {stepGoalTarget.toLocaleString(isEn ? 'en-US' : 'th-TH')}
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#2F6B4F] dark:bg-[#7AC49D] transition-all duration-500"
                            style={{ width: `${stepPct}%` }}
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 pt-0.5">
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
                          placeholder={isEn ? 'e.g., 6500' : 'เช่น 6500'}
                          className="flex-1 min-w-0 min-h-[38px] rounded-xl border border-[#2F6B4F]/35 bg-white dark:bg-[#101714] px-3 text-sm font-mono-num"
                        />
                        <button
                          type="button"
                          onClick={handleSaveBedtimeSteps}
                          className="min-h-[38px] px-4 rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs font-semibold shrink-0"
                        >
                          {isEn ? 'Save' : 'บันทึก'}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })()}

              {hasBedtimeMoodLoggedToday && !editingCompletedBedtimeMood ? (
                <div className="p-4 rounded-2xl bg-[#2F6B4F]/10 border border-[#2F6B4F]/25 flex items-center justify-between gap-3">
                  <div className="text-xs text-[#2F6B4F] dark:text-[#7AC49D] font-medium min-w-0">
                    <div>
                      {isEn
                        ? "Today's mood is already logged and cleared for today ✓"
                        : 'บันทึกอารมณ์วันนี้เรียบร้อยแล้ว พี่สาวเคลียร์ให้แล้วนะ 🌙'}
                    </div>
                    {todayLog.moodScore && (
                      <div className="text-[11px] opacity-85 mt-0.5 truncate">
                        {MOOD_META[todayLog.moodScore].emoji}{' '}
                        {(todayLog.subEmotions || []).length > 0
                          ? `${
                              isEn
                                ? MOOD_META[todayLog.moodScore].shortEn
                                : MOOD_META[todayLog.moodScore].shortTh
                            } • ${(todayLog.subEmotions || [])
                              .map((id) => formatSubEmotionLabel(id, language))
                              .join(', ')}`
                          : isEn
                          ? MOOD_META[todayLog.moodScore].shortEn
                          : MOOD_META[todayLog.moodScore].shortTh}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCompletedBedtimeMood(true);
                      setBedtimeMoodExpanded(true);
                    }}
                    className="text-xs font-semibold text-[#2F6B4F] dark:text-[#7AC49D] underline shrink-0"
                  >
                    {isEn ? 'Edit / Add Note' : 'แก้ไข / เล่าเพิ่ม'}
                  </button>
                </div>
              ) : (
                <>
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <label className="block text-sm font-medium">
                    {isEn ? "Today's Overall Mood" : 'ความรู้สึกโดยรวมวันนี้'}
                  </label>
                  {!bedtimeMoodExpanded && (
                    <span className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                      {isEn ? 'Tap an emoji to add details' : 'แตะเลือกอิโมจิเพื่อขยายรายละเอียด'}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {MOOD_OPTIONS.map((m) => {
                    const meta = MOOD_META[m.score];
                    const selected = todayLog.moodScore === m.score;
                    return (
                      <button
                        key={m.score}
                        type="button"
                        onClick={() => {
                          const validIds = new Set(
                            SUB_EMOTION_GROUPS[m.score].options.map((o) => o.id)
                          );
                          const preserved = (todayLog.subEmotions || []).filter((id) =>
                            validIds.has(id)
                          );
                          setEditingCompletedBedtimeMood(true);
                          setBedtimeMoodExpanded(true);
                          setBedtimeSubEmotionOpen(true);
                          onUpdateDailyLog({ moodScore: m.score, subEmotions: preserved });
                        }}
                        title={isEn ? meta.labelEn : meta.labelTh}
                        className={`min-h-[68px] rounded-2xl border-2 p-1.5 flex flex-col items-center justify-center gap-1 transition-all ${
                          selected
                            ? 'bg-[#FAF8F4] dark:bg-white/10 shadow-sm'
                            : 'bg-white dark:bg-[#101714] border-black/10 dark:border-white/10 hover:border-black/25'
                        }`}
                        style={
                          selected
                            ? {
                                borderColor: meta.colorHex,
                                backgroundColor: `${meta.colorHex}18`,
                              }
                            : undefined
                        }
                      >
                        <span
                          className="w-8 h-8 rounded-full border-2 flex items-center justify-center text-lg leading-none"
                          style={{
                            borderColor: meta.colorHex,
                            backgroundColor: `${meta.colorHex}26`,
                          }}
                          aria-hidden="true"
                        >
                          {meta.emoji}
                        </span>
                        <span className="text-[10px] font-medium leading-tight truncate max-w-full">
                          {isEn ? meta.shortEn : meta.shortTh}
                        </span>
                      </button>
                    );
                  })}
                </div>
                {todayLog.moodScore && bedtimeSubEmotionOpen && (
                  <div className="mt-2.5">
                    <SubEmotionPicker
                      moodScore={todayLog.moodScore}
                      selected={todayLog.subEmotions || []}
                      language={language}
                      compact
                      onChange={(next) => onUpdateDailyLog({ subEmotions: next })}
                      onSkip={() => setBedtimeSubEmotionOpen(false)}
                      onDone={() => setBedtimeSubEmotionOpen(false)}
                    />
                  </div>
                )}
                {todayLog.moodScore && !bedtimeSubEmotionOpen && (todayLog.subEmotions || []).length > 0 && (
                  <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                    <span className="truncate">
                      • {(todayLog.subEmotions || [])
                        .map((id) => formatSubEmotionLabel(id, language))
                        .join(', ')}
                    </span>
                    <button
                      type="button"
                      onClick={() => setBedtimeSubEmotionOpen(true)}
                      className="font-semibold text-[#2F6B4F] dark:text-[#7AC49D] hover:underline shrink-0"
                    >
                      {isEn ? 'Edit' : 'แก้ไข'}
                    </button>
                  </div>
                )}
              </div>

              {/* Smooth-Expand Mood Details (Hidden initially until user taps an overall mood emoji) */}
              <div
                aria-hidden={!bedtimeMoodExpanded}
                className={`grid transition-all duration-300 ease-out ${
                  bedtimeMoodExpanded
                    ? 'grid-rows-[1fr] opacity-100'
                    : 'grid-rows-[0fr] opacity-0 pointer-events-none -my-2'
                }`}
              >
                <div className="overflow-hidden space-y-4">
                  <div>
                    <label className="block text-sm font-medium mb-1">
                      {isEn ? 'Why do you feel this way?' : 'ทำไมถึงรู้สึกอย่างนี้'}
                    </label>
                    {nightMoodGuides.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mb-2">
                        {nightMoodGuides.map((chip) => (
                          <button
                            key={chip}
                            type="button"
                            tabIndex={bedtimeMoodExpanded ? 0 : -1}
                            onClick={() => setMoodReason(chip)}
                            className="px-2.5 py-1 rounded-lg bg-[#FAF8F4] dark:bg-white/5 border border-black/10 dark:border-white/10 text-[11px] hover:border-[#2F6B4F]"
                          >
                            {chip}
                          </button>
                        ))}
                      </div>
                    )}
                    <input
                      type="text"
                      tabIndex={bedtimeMoodExpanded ? 0 : -1}
                      value={moodReason}
                      onChange={(e) => setMoodReason(e.target.value)}
                      placeholder={
                        isEn
                          ? 'Write a short note about what happened today...'
                          : 'จดบันทึกสั้นๆ เกี่ยวกับความรู้สึกวันนี้...'
                      }
                      className="w-full min-h-[44px] rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-3.5 text-sm"
                    />
                  </div>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-sm font-medium">กิจกรรมที่ทำวันนี้</label>
                  <span className="text-xs font-mono-num text-[#5E6B63] dark:text-[#98A69D]">
                    เลือกแล้ว {(todayLog.activities || []).length}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {getAllActivityItems(customActivities).map((act) => {
                    const currentActs = todayLog.activities || [];
                    const active = currentActs.includes(act.id);
                    const catMeta = ACTIVITY_CATEGORY_META[act.category];
                    return (
                      <button
                        key={act.id}
                        type="button"
                        onClick={() => {
                          const next = active
                            ? currentActs.filter((id) => id !== act.id)
                            : [...currentActs, act.id];
                          onUpdateDailyLog({ activities: next });
                        }}
                        className="min-h-[36px] px-2.5 rounded-xl text-xs font-medium border inline-flex items-center gap-1.5 transition-all"
                        style={
                          active
                            ? {
                                backgroundColor: `${catMeta.colorHex}24`,
                                borderColor: catMeta.colorHex,
                                color: catMeta.colorHex,
                              }
                            : {
                                backgroundColor: `${catMeta.colorHex}0D`,
                                borderColor: `${catMeta.colorHex}35`,
                              }
                        }
                      >
                        <span aria-hidden="true">{act.emoji}</span>
                        <span>{act.labelTh}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1 flex items-center gap-1.5">
                  <BookOpen className="w-4 h-4 text-[#2F6B4F]" />
                  <span>เรื่องที่อยากเล่าก่อนนอน</span>
                </label>
                <textarea
                  rows={3}
                  value={bedtimeStory}
                  onChange={(e) => setBedtimeStory(e.target.value)}
                  placeholder="เขียนบันทึกส่งท้ายวันอย่างเป็นส่วนตัว..."
                  className="w-full rounded-2xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] p-3.5 text-sm"
                />
              </div>

              <button
                type="button"
                onClick={() => {
                  onUpdateDailyLog({
                    moodReason: moodReason.trim(),
                    bedtimeStory: bedtimeStory.trim(),
                  });
                  if (bedtimeStory.trim()) {
                    onAddBuJoEntry({
                      date: todayKey,
                      type: 'note',
                      content: bedtimeStory.trim(),
                      topic: 'บันทึกก่อนนอน',
                      folder: 'หน้าหลัก',
                      tags: ['บันทึกประจำวัน'],
                      dimension: 'mental',
                      reminderEnabled: false,
                    });
                  }
                  markCardCompleted('bedtime-mood');
                  setEditingCompletedBedtimeMood(false);
                  finishAndNavigate(
                    isEn ? 'Mood & bedtime reflection saved' : 'บันทึกอารมณ์และเรื่องราวก่อนนอนแล้ว',
                    isEn
                      ? 'Showing your Mood & Wellness report — sleep well!'
                      : 'อัปเดตบนรายงานอารมณ์แล้ว หลับฝันดีนะ',
                    'dashboard-mood'
                  );
                }}
                className="w-full min-h-[46px] rounded-xl bg-[#2F6B4F] text-white text-sm font-medium hover:bg-[#25573F]"
              >
                บันทึกความรู้สึกวันนี้
              </button>
                </>
              )}
            </div>
          )}

          {/* WEEKEND WEEKLY ROUTINE (Saturday / Sunday & Weekly Planning) */}
          {period === 'weekend' && (
            <div className="space-y-4">

              {/* Reminder Toggle for Weekend Notes */}
              <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/6 dark:border-white/8">
                <button
                  type="button"
                  onClick={() => setNoteReminderOn((v) => !v)}
                  className={`min-h-[38px] px-3 rounded-xl text-xs font-medium flex items-center gap-1.5 border ${
                    noteReminderOn
                      ? 'bg-[#2F6B4F] text-white border-[#2F6B4F]'
                      : 'bg-white dark:bg-[#17211C] border-black/10 dark:border-white/10 text-[#5E6B63]'
                  }`}
                >
                  {noteReminderOn ? <Bell className="w-3.5 h-3.5" /> : <BellOff className="w-3.5 h-3.5" />}
                  <span>{noteReminderOn ? 'เปิดการแจ้งเตือนโน้ตที่เพิ่ม' : 'ปิดการแจ้งเตือน'}</span>
                </button>
                {noteReminderOn && (
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="text-[#5E6B63] dark:text-[#98A69D]">วันที่/เวลา:</span>
                    <input
                      type="date"
                      value={noteReminderDate}
                      onChange={(e) => setNoteReminderDate(e.target.value)}
                      className="h-9 px-2 rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] font-mono-num text-xs"
                    />
                    <input
                      type="time"
                      value={noteReminderTime}
                      onChange={(e) => setNoteReminderTime(e.target.value)}
                      className="h-9 px-2.5 rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] font-mono-num text-xs"
                    />
                  </div>
                )}
              </div>

              {/* Guided Weekend Routine Chips */}
              <div className="space-y-2">
                <div className="text-xs font-medium text-[#5E6B63] dark:text-[#98A69D]">
                  ไกด์คำตอบ Weekly Routine (แตะเพื่อเพิ่มลงรายการวันนี้)
                </div>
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
                          showSaved(
                            isEn ? `Added "${g.label}"` : `เพิ่ม "${g.label}" แล้ว`
                          );
                          onActionToast?.(
                            isEn ? 'Weekend routine added' : 'เพิ่มแผนวันหยุดสุดสัปดาห์แล้ว',
                            `"${g.label}" (${g.folder})`
                          );
                        }}
                        className="min-h-[44px] px-3.5 rounded-xl text-xs font-medium border text-left flex items-center justify-between gap-2 transition-colors bg-white dark:bg-[#101714] border-black/10 dark:border-white/10 hover:border-[#2F6B4F]"
                      >
                        <span>{g.label}</span>
                        <span className="text-[11px] shrink-0 text-[#2F6B4F] dark:text-[#7AC49D]">
                          + เพิ่ม
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Custom Weekend Activity Input (Flex-safe, never overflows right edge) */}
              <div className="flex items-center gap-2 pt-1 min-w-0">
                <input
                  type="text"
                  value={weekendCustomText}
                  onChange={(e) => setWeekendCustomText(e.target.value)}
                  placeholder={
                    isEn
                      ? 'Add your own weekend plan...'
                      : 'พิมพ์สิ่งที่ตั้งใจทำวันหยุดนี้เพิ่มเติม...'
                  }
                  className="flex-1 min-w-0 min-h-[44px] rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-3 text-sm"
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
                      topic: 'สุดสัปดาห์',
                      folder: 'บ้านและกิจวัตร',
                      reminderEnabled: noteReminderOn,
                      reminderDate: noteReminderOn ? noteReminderDate : undefined,
                      reminderTime: noteReminderOn ? noteReminderTime : undefined,
                    });
                    setWeekendCustomText('');
                    finishAndNavigate(
                      isEn ? 'Weekend activity saved' : 'เพิ่มแผนวันหยุดสุดสัปดาห์แล้ว',
                      `"${txt}"`,
                      'planner-day'
                    );
                  }}
                  className="min-h-[44px] px-3.5 rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors"
                >
                  {isEn ? '+ Add' : '+ เพิ่ม'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
