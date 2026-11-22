import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  Sun,
  CloudSun,
  Moon,
  Sunset,
  CalendarCheck2,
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
  Plus,
  HeartPulse,
} from 'lucide-react';
import {
  ACTIVITY_CATEGORY_META,
  AUSPICIOUS_COLORS_BY_DAY,
  DIMENSIONS,
  EXPENSE_CATEGORIES,
  MEAL_PERIOD_OPTIONS,
  MOOD_META,
  SISTER_AVATAR_URL,
  formatGoalActionLabel,
  formatLocalDateKey,
  getAllActivityItems,
  getGentleReminderMessage,
  getGoalMiniAmount,
  getThaiFullDate,
  inferAutoTags,
  inferDefaultExpenseCategory,
  type MealPeriodId,
} from '../data/dimensions';
import { fetchLiveWeather } from '../services/weatherAndHealth';
import { SaturdaySisterTarot } from './SaturdaySisterTarot';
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
  CustomActivityItem,
  DailyTrackerLog,
  FinanceTransaction,
  Goal,
  LifeDimension,
  PeriodCycleEntry,
  PeriodTrackerSettings,
  TarotDraw,
  WeatherSnapshot,
} from '../types/journal';

export type TimePeriod = 'morning' | 'midday' | 'evening' | 'night' | 'weekend';
export type AssistantSaveDest = 'dashboard-mood' | 'dashboard-finance' | 'planner-day';

export function detectCurrentTimePeriod(date: Date = new Date()): TimePeriod {
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'midday';
  if (hour >= 17 && hour < 20) return 'evening';
  return 'night';
}

function parseReminderHour(reminderTime?: string): number | null {
  if (!reminderTime) return null;
  const match = reminderTime.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  const hh = Number(match[1]);
  if (Number.isNaN(hh) || hh < 0 || hh > 23) return null;
  return hh;
}

/**
 * Only show time-specific goal reminders (e.g. 21:30) in the matching/nearby time tab
 * so night reminders never clutter the Morning or Midday tabs.
 */
function isReminderRelevantForPeriod(
  reminderTime: string | undefined,
  activePeriod: TimePeriod,
  currentHour: number
): boolean {
  const hh = parseReminderHour(reminderTime);
  if (hh === null) {
    // Goals without a specific reminder clock time show gently in midday/evening/night or weekend
    return activePeriod !== 'morning' || currentHour >= 8;
  }
  switch (activePeriod) {
    case 'morning':
      return hh >= 5 && hh <= 11;
    case 'midday':
      return hh >= 12 && hh <= 16;
    case 'evening':
      return hh >= 17 && hh <= 19;
    case 'night':
      return hh >= 20 || hh <= 4;
    case 'weekend':
      return Math.abs(hh - currentHour) <= 2;
    default:
      return true;
  }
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
  const [offsetX, setOffsetX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [exitDirection, setExitDirection] = useState<'left' | 'right' | null>(null);
  const dragRef = React.useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    locked: 'horizontal' | 'vertical' | null;
  } | null>(null);

  const SWIPE_THRESHOLD = 76;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button, input, select')) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      locked: null,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const state = dragRef.current;
    if (!state || state.pointerId !== e.pointerId) return;
    const dx = e.clientX - state.startX;
    const dy = e.clientY - state.startY;

    if (!state.locked) {
      if (Math.hypot(dx, dy) < 8) return;
      if (Math.abs(dx) > Math.abs(dy) * 1.15) {
        state.locked = 'horizontal';
        setIsDragging(true);
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // ignore
        }
      } else {
        state.locked = 'vertical';
        return;
      }
    }

    if (state.locked === 'horizontal') {
      const clamped = Math.max(-130, Math.min(130, dx));
      setOffsetX(clamped);
    }
  };

  const finishSwipe = (e: React.PointerEvent<HTMLDivElement>) => {
    const state = dragRef.current;
    if (!state || state.pointerId !== e.pointerId) return;
    dragRef.current = null;
    setIsDragging(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }

    if (offsetX >= SWIPE_THRESHOLD) {
      setExitDirection('right');
      setOffsetX(260);
      window.setTimeout(() => onComplete(), 170);
    } else if (offsetX <= -SWIPE_THRESHOLD) {
      setExitDirection('left');
      setOffsetX(-260);
      window.setTimeout(() => onSnoozeTomorrow(), 170);
    } else {
      setOffsetX(0);
    }
  };

  const rightProgress = Math.min(1, Math.max(0, offsetX / SWIPE_THRESHOLD));
  const leftProgress = Math.min(1, Math.max(0, -offsetX / SWIPE_THRESHOLD));

  return (
    <div
      className={`relative rounded-2xl overflow-hidden transition-opacity duration-200 ${
        exitDirection ? 'opacity-0' : 'opacity-100'
      }`}
    >
      {/* Background Swipe Feedback Layer */}
      <div
        aria-hidden="true"
        className={`absolute inset-0 flex items-center justify-between px-4 transition-colors ${
          offsetX > 0
            ? 'bg-[#2F6B4F] text-white'
            : offsetX < 0
            ? 'bg-[#F39C52] dark:bg-[#C9732B] text-white'
            : 'bg-[#FAF8F4] dark:bg-white/5 text-transparent'
        }`}
      >
        <div
          className="flex items-center gap-2 text-xs font-semibold transition-opacity"
          style={{ opacity: offsetX > 6 ? Math.max(0.35, rightProgress) : 0 }}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{isEn ? 'Done · +10 Cat XP' : 'เสร็จแล้ว · +10 XP แมว'}</span>
        </div>
        <div
          className="flex items-center gap-2 text-xs font-semibold transition-opacity"
          style={{ opacity: offsetX < -6 ? Math.max(0.35, leftProgress) : 0 }}
        >
          <span>{isEn ? 'Move to Tomorrow' : 'เลื่อนไปพรุ่งนี้'}</span>
          <CalendarDays className="w-4 h-4 shrink-0" />
        </div>
      </div>

      {/* Foreground Draggable Card */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishSwipe}
        onPointerCancel={finishSwipe}
        style={{
          transform: `translate3d(${offsetX}px, 0, 0)`,
          transition: isDragging ? 'none' : 'transform 200ms cubic-bezier(0.16, 1, 0.3, 1)',
          touchAction: 'pan-y',
        }}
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
    </div>
  );
};

interface TimeAssistantModalProps {
  isOpen: boolean;
  initialPeriod?: TimePeriod;
  initialMorningTab?: 'focus' | 'dream' | 'tarot' | 'colors';
  language?: AppLanguage;
  todayLog: DailyTrackerLog;
  todayEntries: BuJoEntry[];
  allEntries?: BuJoEntry[];
  todayTransactionsCount?: number;
  goals: Goal[];
  budgetSettings?: BudgetSettings;
  customActivities?: CustomActivityItem[];
  routineReminders?: string[];
  periodSettings?: PeriodTrackerSettings;
  periodLogs?: PeriodCycleEntry[];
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
  onLogGoalProgress?: (goalId: string, amount: number) => void;
  onSelectGoalDetail?: (goalId: string) => void;
  onOpenPeriodTracker?: () => void;
  onQuickLogPeriodToday?: () => void;
  onDismissPeriodAlert?: () => void;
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

const EMOTION_TAGS = ['ภูมิใจ', 'สงบ', 'ขอบคุณ', 'กระตือรือร้น', 'กังวล', 'เหนื่อยล้า', 'มีความหวัง'];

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

export const TimeAssistantModal: React.FC<TimeAssistantModalProps> = ({
  isOpen,
  initialPeriod,
  initialMorningTab,
  language = 'th',
  todayLog,
  todayEntries,
  allEntries,
  todayTransactionsCount = 0,
  goals,
  budgetSettings,
  customActivities = [],
  routineReminders = [],
  periodSettings,
  periodLogs = [],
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
  onLogGoalProgress,
  onSelectGoalDetail,
  onOpenPeriodTracker,
  onQuickLogPeriodToday,
  onDismissPeriodAlert,
  onSaveTarotDraw,
  onJumpToPlanner,
  onNavigateAfterSave,
  onActionToast,
}) => {
  const isEn = language === 'en';
  const [period, setPeriod] = useState<TimePeriod>(initialPeriod || detectCurrentTimePeriod());
  const [weather, setWeather] = useState<WeatherSnapshot | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState('');

  // Persist cleared/dismissed alerts per date + time-period slot so reopening in the same slot never brings them back
  const [completedCards, setCompletedCards] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('cattery_sister_cleared_v1');
      if (!raw) return [];
      const map = JSON.parse(raw) as Record<string, string[]>;
      const slotKey = `${formatLocalDateKey()}::${initialPeriod || detectCurrentTimePeriod()}`;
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
      // Keep only recent entries (current day and yesterday) to avoid unbounded growth
      const pruned: Record<string, string[]> = {};
      const cutoffDate = new Date();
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
      persistClearedForSlot(formatLocalDateKey(), period, next);
      return next;
    });
  };

  // Custom date/time rescheduling picker per unfinished task
  const [rescheduleTaskId, setRescheduleTaskId] = useState<string | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState(() => formatLocalDateKey());
  const [rescheduleTime, setRescheduleTime] = useState('09:00');

  // Morning sub-panels
  const [morningTab, setMorningTab] = useState<'focus' | 'dream' | 'tarot' | 'colors'>(
    initialMorningTab || 'focus'
  );
  const [dreamText, setDreamText] = useState('');
  const [healthNoteInput, setHealthNoteInput] = useState('');
  const [sleepEditing, setSleepEditing] = useState(false);
  const [sleepInput, setSleepInput] = useState(String(todayLog.sleepHours ?? 7.2));
  const [stepsInput, setStepsInput] = useState('');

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
  const [noteReminderDate, setNoteReminderDate] = useState(() => formatLocalDateKey());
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

  useEffect(() => {
    if (isOpen) {
      const targetPeriod = initialPeriod || detectCurrentTimePeriod();
      setPeriod(targetPeriod);
      setCompletedCards(loadClearedForSlot(formatLocalDateKey(), targetPeriod));
      setRescheduleTaskId(null);
      setSavedNotice('');
      setHealthNoteInput('');
      setDreamText('');
      setMiddayText('');
      setFollowUpText('');
      setWeekendCustomText('');
      setBedtimeMoodExpanded(false);
      setPeriodAlertDragX(0);
      setPeriodAlertDragging(false);
      setPmsSymptoms([]);
      setPmsNote('');
      if (initialMorningTab) {
        setMorningTab(initialMorningTab);
      }
    }
  }, [isOpen, initialPeriod, initialMorningTab]);

  useEffect(() => {
    if (isOpen) {
      setCompletedCards(loadClearedForSlot(formatLocalDateKey(), period));
    }
  }, [isOpen, period]);

  useEffect(() => {
    if (!isOpen || period !== 'morning' || weather) return;
    setWeatherLoading(true);
    setWeatherError('');
    fetchLiveWeather()
      .then((w) => setWeather(w))
      .catch(() => setWeatherError('ไม่สามารถเชื่อมข้อมูลอากาศได้'))
      .finally(() => setWeatherLoading(false));
  }, [isOpen, period, weather]);

  if (!isOpen) return null;

  const todayDate = new Date();
  const todayKey = formatLocalDateKey(todayDate);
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
  const dayOfMonth = todayDate.getDate();
  const activeGoals = goals.filter((g) => !g.trackingEnded);
  const hasFinanceGoal = activeGoals.some((g) => g.dimension === 'finance');
  const hasWorkGoal = activeGoals.some((g) => g.dimension === 'work');
  const hasBudgetActive = Boolean(budgetSettings?.enabled);
  const isMonthBoundary = dayOfMonth <= 3 || dayOfMonth >= 27;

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

  // Build adaptive morning guides directly from user's real goals & lifestyle
  const goalMorningChips = activeGoals.slice(0, 2).map((g) => ({
    label: formatGoalActionLabel(g, language),
    topic: g.dimension === 'finance' ? 'การเงิน' : g.dimension === 'work' ? 'งาน' : 'เป้าหมาย',
    folder:
      g.dimension === 'finance'
        ? 'การเงิน'
        : g.dimension === 'work'
        ? 'งานและโปรเจกต์'
        : g.dimension === 'physical'
        ? 'สุขภาพ'
        : 'หน้าหลัก',
    dim: g.dimension,
  }));

  const morningGuides = [
    ...goalMorningChips,
    ...(usesBloodPressure
      ? [{ label: 'วัดความดันเช้านี้แล้ว (จดค่าลงโน้ต)', topic: 'สุขภาพ', folder: 'สุขภาพ', dim: 'physical' as LifeDimension }]
      : []),
    ...(hasBudgetActive || isMonthBoundary
      ? [{ label: 'เช็กงบประมาณและรายจ่ายวันนี้', topic: 'การเงิน', folder: 'การเงิน', dim: 'finance' as LifeDimension }]
      : hasFinanceGoal
      ? [{ label: 'เช็กยอดออมเงินประจำวัน', topic: 'การเงิน', folder: 'การเงิน', dim: 'finance' as LifeDimension }]
      : []),
    { label: 'จัดลำดับ 3 สิ่งสำคัญที่สุดของวันนี้', topic: 'งาน', folder: hasWorkGoal ? 'งานและโปรเจกต์' : 'หน้าหลัก', dim: 'work' as LifeDimension },
  ]
    .filter((g, idx, arr) => arr.findIndex((x) => x.label === g.label) === idx)
    .filter((g) => !completedCards.includes(`morning-guide-${g.label}`));

  const topGoalAction = activeGoals[0] ? formatGoalActionLabel(activeGoals[0], language) : undefined;
  const middayGuides: Record<'idea' | 'expense' | 'meal' | 'task', string[]> = {
    idea: [
      hasWorkGoal ? 'ไอเดียต่อยอดงานที่กำลังทำอยู่' : 'ไอเดียเล็กๆ ที่อยากลองทำสัปดาห์นี้',
      'สิ่งที่ได้เรียนรู้ใหม่วันนี้',
      'บันทึกสั้นๆ กันลืมช่วงบ่าย',
    ],
    expense: [
      'ค่าอาหารกลางวันและเครื่องดื่ม',
      'ค่าเดินทางวันนี้',
      hasBudgetActive ? 'ค่าใช้จ่ายจิปาถะ (เช็กให้ไม่เกินงบ)' : 'ค่าของใช้จำเป็นเข้าบ้าน',
    ],
    meal: ['มื้อเที่ยงเน้นโปรตีนและผัก', 'ข้าวกล่องทำเอง + ผลไม้', 'ดื่มน้ำเติมพลังช่วงบ่าย'],
    task: [
      ...(topGoalAction ? [`ทำเป้าหมาย: ${topGoalAction}`] : []),
      'เคลียร์งานสำคัญให้จบก่อนเย็น',
      'พักสายตาและยืดเส้นยืดสาย 5 นาที',
      ...(usesBloodPressure ? ['วัดความดันช่วงบ่ายและจดบันทึก'] : []),
    ].slice(0, 3),
  };

  const eveningGuides = [
    ...(hasBudgetActive ? ['สรุปยอดรายจ่ายวันนี้เทียบกับงบที่ตั้งไว้'] : []),
    ...(topGoalAction ? [`เตรียมความพร้อมสำหรับ "${topGoalAction}" พรุ่งนี้`] : []),
    dayOfWeek === 5
      ? 'วางแพลนพักผ่อนและงานบ้านวันเสาร์-อาทิตย์'
      : 'เตรียมของใช้และแผนงานสำคัญสำหรับพรุ่งนี้',
    hasFinanceGoal ? 'โอนเงินออมตามเป้าหมายประจำวัน' : 'ยืดเหยียดผ่อนคลายก่อนนอน 10 นาที',
  ].slice(0, 3);

  const weekendGuides = [
    ...BASE_WEEKEND_GUIDES,
    ...(hasBudgetActive || hasFinanceGoal
      ? [{ label: 'สรุปงบประมาณและรายรับ-รายจ่ายประจำสัปดาห์', folder: 'การเงิน', topic: 'การเงิน' }]
      : []),
    ...(usesBloodPressure
      ? [{ label: 'วัดความดันและเช็กสุขภาพประจำสัปดาห์', folder: 'สุขภาพ', topic: 'สุขภาพ' }]
      : []),
  ];

  const nightMoodGuides = [
    ...(activeGoals.length > 0
      ? [`ได้ลงมือทำเป้าหมาย "${activeGoals[0].title}" วันนี้แล้วภูมิใจ`]
      : ['ทำสิ่งสำคัญของวันนี้สำเร็จไปอีกก้าว']),
    'ได้พักผ่อนและใช้เวลากับสิ่งที่ชอบ',
    'วันนี้ค่อนข้างยุ่งแต่ก็ผ่านมาได้ดี',
    'รู้สึกเหนื่อยเล็กน้อย อยากนอนพักให้เต็มอิ่ม',
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="ผู้ช่วยประจำวันตามช่วงเวลา"
    >
      <div className="w-full max-w-2xl bg-white dark:bg-[#17211C] rounded-t-3xl sm:rounded-3xl border border-black/8 dark:border-white/10 max-h-[92vh] flex flex-col overflow-hidden">
        <div className="sm:hidden w-10 h-1.5 bg-black/15 dark:bg-white/20 rounded-full mx-auto mt-3" />

        {/* Header + Period Selector */}
        <div className="px-5 pt-4 pb-3 border-b border-black/8 dark:border-white/10 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <img
                src={SISTER_AVATAR_URL}
                alt={isEn ? 'Saturday Sister Assistant' : 'พี่สาวผู้ช่วย Saturday Sister'}
                className="w-10 h-10 rounded-full object-cover border border-black/10"
              />
              <div>
                <h2 className="text-base font-semibold">
                  {isEn ? 'Your Caring Daily Assistant' : 'พี่สาวประจำวันของคุณ'}
                </h2>
                <p className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
                  {getThaiFullDate(todayDate, language)} ·{' '}
                  {isEn ? 'Gentle, thoughtful, one step at a time' : 'เรียบง่ายและใส่ใจ ค่อยๆ ไปด้วยกันนะ'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={isEn ? 'Close assistant' : 'ปิดผู้ช่วย'}
              className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Interactive Period Tabs (Horizontally scrollable, zero text truncation) */}
          <div className="space-y-2">
            <div className="flex items-center gap-1 p-1 rounded-2xl bg-[#FAF8F4] dark:bg-white/5 overflow-x-auto no-scrollbar max-w-full">
              {[
                { id: 'morning', label: isEn ? 'Morning' : 'เช้า', icon: Sun },
                { id: 'midday', label: isEn ? 'Midday' : 'กลางวัน', icon: CloudSun },
                { id: 'evening', label: isEn ? 'Evening' : 'เย็น', icon: Sunset },
                { id: 'night', label: isEn ? 'Bedtime' : 'ก่อนนอน', icon: Moon },
                { id: 'weekend', label: isEn ? 'Weekend' : 'วันหยุด', icon: CalendarCheck2 },
              ].map((item) => {
                const Icon = item.icon;
                const active = period === item.id;
                const isWeekendToday = dayOfWeek === 0 || dayOfWeek === 6;
                const showWeekendTip = item.id === 'weekend' && isWeekendToday && !active;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setPeriod(item.id as TimePeriod)}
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
                    <div className="space-y-0.5">
                      <div className="font-semibold text-[#A83E62] dark:text-[#F29CB9] flex items-center gap-1.5">
                        <HeartPulse className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {isEn
                            ? `Pre-Period Check-in (${daysLeft}d before expected period)`
                            : `เช็คอินช่วงก่อนมีรอบเดือน (อีก ${daysLeft} วัน)`}
                        </span>
                      </div>
                      <p className="text-[#324039] dark:text-[#D5DFD8] leading-relaxed">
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

          {/* Time-Filtered Gentle Goal Nudge (Shows ONLY goals whose reminder matches the active time period) */}
          {(() => {
            const currentHour = todayDate.getHours();
            const unloggedGoal = goals.find(
              (g) =>
                !g.trackingEnded &&
                g.coachDismissedDate !== todayKey &&
                (todayLog.goalProgress[g.id] || 0) === 0 &&
                !completedCards.includes(`goal-nudge-${g.id}`) &&
                isReminderRelevantForPeriod(g.reminderTime, period, currentHour)
            );
            if (!unloggedGoal) return null;
            const miniAmt = getGoalMiniAmount(unloggedGoal);
            const nudge = getGentleReminderMessage(
              formatGoalActionLabel(unloggedGoal, language),
              currentHour
            );
            return (
              <div className="p-3.5 rounded-2xl bg-[#2F6B4F]/8 dark:bg-[#2F6B4F]/16 border border-[#2F6B4F]/20 text-xs leading-relaxed space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-semibold text-[#2F6B4F] dark:text-[#7AC49D] mb-0.5">
                      {isEn ? 'Gentle nudge' : 'แวะมาทักเบาๆ นะ'}{' '}
                      {unloggedGoal.reminderTime
                        ? `(${isEn ? 'Reminder' : 'เตือน'} ${unloggedGoal.reminderTime})`
                        : ''}
                    </div>
                    <p className="text-[#1A2620] dark:text-[#EDF2EE]">{nudge}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => markCardCompleted(`goal-nudge-${unloggedGoal.id}`)}
                    aria-label={isEn ? 'Dismiss goal nudge' : 'ปิดการเตือนเป้าหมายนี้ชั่วคราว'}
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
            );
          })()}

          {/* MORNING (< 10:00) */}
          {period === 'morning' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/6 dark:border-white/10">
                <p className="text-base font-semibold leading-snug">
                  สวัสดีตอนเช้า วันนี้{getThaiFullDate(todayDate)}
                </p>

                {/* Lifestyle-Aware Morning Routine Check-in (hides automatically once saved!) */}
                {!completedCards.includes('morning-routine') &&
                  (routineReminders.length > 0 || activeGoals.length > 0) && (
                    <div className="mt-3 p-3.5 rounded-2xl bg-[#2F6B4F]/8 dark:bg-[#2F6B4F]/15 border border-[#2F6B4F]/20 space-y-2.5">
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
                              dimension: activeGoals[0]?.dimension || 'physical',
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

                <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                  {/* Live Weather */}
                  <div className="p-3 rounded-xl bg-white dark:bg-[#17211C] border border-black/6 dark:border-white/8">
                    <div className="flex items-center justify-between text-xs text-[#5E6B63] dark:text-[#98A69D] mb-1">
                      <span>อากาศวันนี้ (ซิงค์สด)</span>
                      <button
                        type="button"
                        onClick={() => setWeather(null)}
                        aria-label="รีเฟรชอากาศ"
                        className="p-1 hover:text-[#1A2620]"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${weatherLoading ? 'animate-spin' : ''}`} />
                      </button>
                    </div>
                    {weather ? (
                      <div>
                        <div className="text-lg font-mono-num font-semibold">
                          {weather.temperatureC}°C · {weather.conditionTh}
                        </div>
                        <div className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
                          {weather.locationLabel} · ความชื้น {weather.humidityPercent}%
                        </div>
                      </div>
                    ) : weatherError ? (
                      <div className="text-xs text-rose-600">{weatherError}</div>
                    ) : (
                      <div className="text-xs text-[#5E6B63]">กำลังเชื่อมต่อข้อมูลอากาศ...</div>
                    )}
                  </div>

                  {/* Sleep Sync */}
                  <div className="p-3 rounded-xl bg-white dark:bg-[#17211C] border border-black/6 dark:border-white/8">
                    <div className="flex items-center justify-between text-xs text-[#5E6B63] dark:text-[#98A69D] mb-1">
                      <span>การนอนหลับเมื่อคืนนี้</span>
                      <button
                        type="button"
                        onClick={() => setSleepEditing(!sleepEditing)}
                        className="text-[#2F6B4F] dark:text-[#7AC49D] font-medium"
                      >
                        {sleepEditing ? 'ปิด' : 'ซิงค์/แก้'}
                      </button>
                    </div>
                    <div className="text-lg font-mono-num font-semibold">
                      {todayLog.sleepHours ?? 7.2} ชั่วโมง · {todayLog.sleepQuality || 'ดี'}
                    </div>
                    <div className="text-xs text-[#5E6B63] dark:text-[#98A69D] truncate">
                      {todayLog.sleepSource || 'ข้อมูลสุขภาพที่เชื่อมอุปกรณ์'}
                    </div>
                    {sleepEditing && (
                      <div className="mt-2 pt-2 border-t border-black/8 dark:border-white/10 space-y-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <label className="flex items-center gap-1.5 text-xs">
                            <span className="text-[#5E6B63] dark:text-[#98A69D]">
                              {isEn ? 'Sleep (h):' : 'นอน (ชม.):'}
                            </span>
                            <input
                              type="number"
                              step="0.5"
                              min="0"
                              max="24"
                              value={sleepInput}
                              onChange={(e) => setSleepInput(e.target.value)}
                              className="w-16 h-9 rounded-lg border border-black/15 dark:border-white/15 px-2 text-xs font-mono-num bg-transparent"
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
                              placeholder="0"
                              className="w-20 h-9 rounded-lg border border-black/15 dark:border-white/15 px-2 text-xs font-mono-num bg-transparent"
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() => {
                              const hrs = Number(sleepInput) || 7;
                              const steps = Number(stepsInput) || 0;
                              onUpdateDailyLog({
                                sleepHours: hrs,
                                sleepQuality: hrs >= 7.5 ? 'ดีมาก' : hrs >= 6.5 ? 'ดี' : 'พักผ่อนน้อย',
                                sleepSource: 'บันทึกจากนาฬิกา/กรอกเอง',
                              });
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
                              finishAndNavigate(
                                isEn
                                  ? `Saved ${hrs}h sleep${steps > 0 ? ` + ${steps.toLocaleString('en-US')} steps` : ''}`
                                  : `บันทึกนอน ${hrs} ชม.${steps > 0 ? ` + ${steps.toLocaleString('th-TH')} ก้าว` : ''} แล้ว`,
                                isEn
                                  ? 'Updated on your Mood & Sleep report'
                                  : 'อัปเดตบนการ์ดอารมณ์และการนอนให้แล้ว',
                                'dashboard-mood'
                              );
                            }}
                            className="h-9 px-3 rounded-lg bg-[#2F6B4F] text-white text-xs font-medium"
                          >
                            {isEn ? 'Save' : 'บันทึก'}
                          </button>
                        </div>

                        <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] leading-relaxed">
                          {isEn
                            ? 'Need to import Health Connect / Samsung / Apple Health files or sync a Bluetooth watch? Go to Settings (top-left menu) → External App Sync.'
                            : 'ต้องการนำเข้าไฟล์สุขภาพ (Health Connect / Samsung / Apple) หรือเชื่อมนาฬิกา Bluetooth? ไปที่เมนูตั้งค่า (3 แถบมุมซ้ายบน) → เชื่อมต่อแอพภายนอก'}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Morning Interactive Sub-tabs */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {[
                  { id: 'focus', label: 'โฟกัสวันนี้' },
                  { id: 'dream', label: 'บันทึกความฝัน' },
                  { id: 'tarot', label: 'ไพ่ทาโรต์ประจำวัน' },
                  { id: 'colors', label: 'สีมงคลประจำวัน' },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setMorningTab(t.id as any)}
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
                  <span>ดูตารางกิจกรรมวันนี้</span>
                </button>
              </div>

              {morningTab === 'focus' && (
                <div className="space-y-4">
                  <div>
                    <p className="text-sm font-medium mb-2.5">
                      วันนี้คุณต้องการโฟกัสเรื่องอะไรเป็นพิเศษบ้างไหม?
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {DIMENSIONS.map((d) => {
                        const active = todayLog.focusDimensions.includes(d.id);
                        return (
                          <button
                            key={d.id}
                            type="button"
                            onClick={() => onToggleFocusDimension(d.id)}
                            className={`min-h-[44px] px-3 rounded-xl text-sm font-medium border transition-colors ${
                              active
                                ? 'bg-[#2F6B4F] text-white border-[#2F6B4F]'
                                : 'bg-white dark:bg-[#101714] border-black/10 dark:border-white/10'
                            }`}
                          >
                            {d.labelTh}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Morning Quick-Answer Guides tailored to user's day/month/goals */}
                  <div className="p-3.5 rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/6 dark:border-white/8 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[#5E6B63] dark:text-[#98A69D]">
                        ไกด์คำตอบเริ่มต้นวัน (แตะเพื่อเพิ่มเป็นรายการวันนี้)
                      </span>
                      <button
                        type="button"
                        onClick={() => setNoteReminderOn((v) => !v)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-medium flex items-center gap-1 border ${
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
                    <div className="flex flex-wrap gap-2">
                      {morningGuides.map((g) => (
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
                              dimension: g.dim,
                              reminderEnabled: noteReminderOn,
                              reminderDate: noteReminderOn ? noteReminderDate : undefined,
                              reminderTime: noteReminderOn ? noteReminderTime : undefined,
                            });
                            markCardCompleted(`morning-guide-${g.label}`);
                            showSaved(
                              isEn ? `Added "${g.label}"` : `เพิ่ม "${g.label}" ลงรายการวันนี้แล้ว`
                            );
                            onActionToast?.(
                              isEn ? 'Added to Today’s Plan' : 'เพิ่มลงรายการวันนี้แล้ว',
                              `"${g.label}"`
                            );
                          }}
                          className="min-h-[36px] px-3 rounded-xl bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/10 text-xs hover:border-[#2F6B4F] transition-colors flex items-center gap-1"
                        >
                          <Plus className="w-3 h-3 text-[#2F6B4F]" />
                          <span>{g.label}</span>
                        </button>
                      ))}
                      {morningGuides.length === 0 && (
                        <p className="text-xs text-[#2F6B4F] dark:text-[#7AC49D]">
                          {isEn ? 'All suggested prompts added for today ✓' : 'เพิ่มรายการแนะนำครบแล้ว ✓'}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {morningTab === 'dream' && (
                <div className="space-y-3">
                  {completedCards.includes('morning-dream') ? (
                    <div className="p-4 rounded-2xl bg-[#2F6B4F]/10 border border-[#2F6B4F]/25 text-xs text-[#2F6B4F] dark:text-[#7AC49D] flex items-center justify-between gap-2">
                      <span>{isEn ? 'Dream saved to today’s journal ✓' : 'บันทึกความฝันลงสมุดวันนี้เรียบร้อยแล้ว ✓'}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setCompletedCards((prev) => prev.filter((k) => k !== 'morning-dream'))
                        }
                        className="underline font-medium"
                      >
                        {isEn ? 'Add another' : 'จดเพิ่มอีก'}
                      </button>
                    </div>
                  ) : (
                    <>
                      <label className="block text-sm font-medium">
                        เมื่อคืนฝันว่าอะไร? บันทึกเก็บไว้ก่อนลืม
                      </label>
                      <textarea
                        rows={3}
                        value={dreamText}
                        onChange={(e) => setDreamText(e.target.value)}
                        placeholder="เล่าความฝันหรือความรู้สึกหลังตื่นนอน..."
                        className="w-full rounded-2xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] p-3.5 text-sm"
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => setNoteReminderOn((v) => !v)}
                          className={`min-h-[40px] px-3 rounded-xl text-xs font-medium flex items-center gap-1.5 border ${
                            noteReminderOn
                              ? 'bg-[#2F6B4F]/10 border-[#2F6B4F]/30 text-[#2F6B4F] dark:text-[#7AC49D]'
                              : 'border-black/10 dark:border-white/10 text-[#5E6B63]'
                          }`}
                        >
                          {noteReminderOn ? <Bell className="w-3.5 h-3.5" /> : <BellOff className="w-3.5 h-3.5" />}
                          <span>{noteReminderOn ? 'เปิดแจ้งเตือนโน้ตนี้' : 'ปิดแจ้งเตือนโน้ตนี้'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (!dreamText.trim()) return;
                            const content = dreamText.trim();
                            onAddBuJoEntry({
                              date: todayKey,
                              type: 'dream',
                              content,
                              topic: 'ความฝัน',
                              folder: 'หน้าหลัก',
                              tags: ['ความฝัน'],
                              dimension: 'mental',
                              reminderEnabled: noteReminderOn,
                              reminderDate: noteReminderOn ? noteReminderDate : undefined,
                              reminderTime: noteReminderOn ? noteReminderTime : undefined,
                            });
                            setDreamText('');
                            markCardCompleted('morning-dream');
                            showSaved(
                              isEn ? 'Dream saved!' : 'บันทึกความฝันเรียบร้อยแล้ว!'
                            );
                            onActionToast?.(
                              isEn ? 'Dream journal saved' : 'บันทึกความฝันเรียบร้อยแล้ว',
                              content
                            );
                          }}
                          className="min-h-[44px] px-4 rounded-xl bg-[#2F6B4F] text-white text-sm font-medium"
                        >
                          บันทึกความฝัน
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}

              {morningTab === 'tarot' && (
                <SaturdaySisterTarot
                  tarotDraw={todayLog.tarotDraw}
                  dateKey={todayKey}
                  language={language}
                  onSaveTarotDraw={onSaveTarotDraw}
                />
              )}

              {morningTab === 'colors' && (
                <div className="p-4 rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 space-y-3">
                  <div className="text-sm font-semibold">
                    {isEn ? `Lucky Colors for ${auspicious.dayNameEn}` : `สีมงคลประจำ${auspicious.dayNameTh}`}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                    <div className="space-y-2">
                      <div className="text-xs text-[#5E6B63] dark:text-[#98A69D]">เสริมการงาน / อำนาจ</div>
                      <div className="flex flex-wrap gap-2">
                        {auspicious.luckyWork.map((c) => (
                          <div key={c.name} className="flex items-center gap-2">
                            <span className="w-4 h-4 rounded-full border border-black/15" style={{ backgroundColor: c.hex }} />
                            <span>{c.name}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="space-y-2">
                      <div className="text-xs text-[#5E6B63] dark:text-[#98A69D]">เสริมการเงิน / โชคลาภ</div>
                      <div className="flex flex-wrap gap-2">
                        {auspicious.luckyWealth.map((c) => (
                          <div key={c.name} className="flex items-center gap-2">
                            <span className="w-4 h-4 rounded-full border border-black/15" style={{ backgroundColor: c.hex }} />
                            <span>{c.name}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="space-y-2">
                      <div className="text-xs text-[#5E6B63] dark:text-[#98A69D]">เมตตา / ความรัก</div>
                      <div className="flex flex-wrap gap-2">
                        {auspicious.luckyLove.map((c) => (
                          <div key={c.name} className="flex items-center gap-2">
                            <span className="w-4 h-4 rounded-full border border-black/15" style={{ backgroundColor: c.hex }} />
                            <span>{c.name}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="space-y-2">
                      <div className="text-xs text-[#5E6B63] dark:text-[#98A69D]">สีที่ควรเลี่ยง</div>
                      <div className="flex items-center gap-2">
                        <span className="w-4 h-4 rounded-full border border-black/15" style={{ backgroundColor: auspicious.avoid.hex }} />
                        <span>{auspicious.avoid.name}</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* MIDDAY (10:00 - 16:59) */}
          {period === 'midday' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-gradient-to-br from-[#FBF6EC] via-[#FFFDF9] to-[#EFF6F0] dark:from-[#1B251F] dark:via-[#17211C] dark:to-[#142019] border border-[#E7DEC9] dark:border-white/10 flex items-start gap-3">
                <img
                  src={SISTER_AVATAR_URL}
                  alt="Saturday Sister"
                  className="w-11 h-11 rounded-2xl object-cover border border-black/10 shrink-0"
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="text-[11px] font-semibold text-[#2F6B4F] dark:text-[#7AC49D]">
                    {isEn ? 'Midday Check-in' : 'ทักทายช่วงกลางวัน'}
                  </div>
                  <h3 className="text-sm sm:text-base font-semibold leading-snug text-[#1A2620] dark:text-[#EDF2EE]">
                    {isEn
                      ? 'How is your afternoon going? Take a quick sip of water and rest your eyes.'
                      : 'ช่วงบ่ายเป็นยังไงบ้าง? พักสายตาดื่มน้ำสักนิดนะ'}
                  </h3>
                  <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] leading-relaxed">
                    {isEn
                      ? 'Got a quick idea, expense, meal, or task? Drop it here anytime.'
                      : 'ถ้ามีไอเดีย ค่าใช้จ่าย มื้ออาหาร หรืองานด่วนก็ฝากพี่จดไว้ตรงนี้ได้เลย'}
                  </p>
                </div>
              </div>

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
              <div className="p-4 rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/6 dark:border-white/10">
                <h3 className="text-base font-semibold">
                  {isEn
                    ? 'Great job getting through today! Let’s check unfinished work tasks.'
                    : 'เก่งมากที่ผ่านวันนี้มาได้นะ งานที่ยังค้างอยู่ อยากตั้งเตือนต่อวันไหนดี?'}
                </h3>
                <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] mt-1 leading-relaxed">
                  {isEn
                    ? 'Choose Tomorrow, Next Monday (great for Fridays), or any custom date. Unhandled tasks automatically roll over to tomorrow.'
                    : 'เลือกเลื่อนไปพรุ่งนี้ ข้ามไปวันจันทร์หน้า (เช่น งานค้างวันศุกร์) หรือกำหนดวันเองได้เลย หากไม่ได้เลือก ระบบจะยกยอดไปวันพรุ่งนี้ให้อัตโนมัติ'}
                </p>
              </div>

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
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[#5E6B63] dark:text-[#98A69D] px-1">
                    <span>
                      {isEn
                        ? 'Swipe right = Done (+10 Cat XP)'
                        : 'ปัดขวา = เสร็จแล้ว (+10 XP แมว)'}
                    </span>
                    <span>
                      {isEn ? 'Swipe left = Move to Tomorrow' : 'ปัดซ้าย = เลื่อนไปพรุ่งนี้'}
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

          {/* NIGHT / BEDTIME (>= 20:30): Other Unfinished Tasks + Finance + Mood Reflection */}
          {period === 'night' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/6 dark:border-white/10">
                <h3 className="text-base font-semibold">
                  {isEn
                    ? 'How are you feeling tonight before bed?'
                    : 'ก่อนนอนคืนนี้รู้สึกยังไงบ้าง? อยากเล่าอะไรให้ฟังสักนิดไหม'}
                </h3>
                <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] mt-1">
                  {isEn
                    ? 'Whether today felt bright or tiring, set everything down here and get some rest.'
                    : 'ไม่ว่าวันนี้จะดีมากหรือเหนื่อยหน่อย ก็วางทุกอย่างไว้ตรงนี้ก่อนแล้วพักผ่อนนะ'}
                </p>
              </div>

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
                        ? 'Swipe right = Done (+10 Cat XP) · Swipe left = Move to Tomorrow.'
                        : 'ปัดขวา = เสร็จแล้ว (+10 XP แมว) · ปัดซ้าย = ย้ายไปเตือนวันพรุ่งนี้'}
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
              {todayTransactionsCount === 0 && !bedtimeFinanceDismissed && (
                <div className="p-4 rounded-2xl bg-[#FFF8EC] dark:bg-[#231F16] border border-[#D99B38]/35 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <Wallet className="w-4 h-4 text-[#B5721A] dark:text-[#F0B45A] shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#9A6012] dark:text-[#F0B45A]">
                          {isEn ? 'Gentle Finance Check-in' : 'พี่สาวแวะถามเรื่องรายรับ-รายจ่ายวันนี้'}
                        </div>
                        <p className="text-xs text-[#1A2620] dark:text-[#EDF2EE] mt-0.5 leading-relaxed">
                          {isEn
                            ? "You haven't logged any income or expenses today yet. Did you spend or save anything before bed?"
                            : 'วันนี้ยังไม่ได้จดรายรับ-รายจ่ายเลย มีค่าใช้จ่าย รายรับ หรือเงินออมวันนี้ไหม? จดสั้นๆ ตรงนี้ได้เลยนะ'}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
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
                        className={`min-h-[34px] px-3 rounded-xl text-xs font-medium border transition-colors ${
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
                        markCardCompleted('bedtime-finance');
                        showSaved(
                          isEn
                            ? 'No-spend day noted! Great job.'
                            : 'รับทราบจ้า วันนี้ไม่ได้ใช้จ่ายเลย เก่งมากนะ!'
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
                          onUpdateDailyLog({ moodScore: m.score });
                          setBedtimeMoodExpanded(true);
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
                    <label className="block text-sm font-medium mb-2">
                      {isEn ? 'Emotion Tags' : 'คำอธิบายอารมณ์'}
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {EMOTION_TAGS.map((tag) => {
                        const active = todayLog.moodTags.includes(tag);
                        return (
                          <button
                            key={tag}
                            type="button"
                            tabIndex={bedtimeMoodExpanded ? 0 : -1}
                            onClick={() => {
                              const next = active
                                ? todayLog.moodTags.filter((t) => t !== tag)
                                : [...todayLog.moodTags, tag];
                              onUpdateDailyLog({ moodTags: next });
                            }}
                            className={`min-h-[38px] px-3 rounded-xl text-xs font-medium border ${
                              active
                                ? 'bg-[#1A2620] text-white dark:bg-[#EDF2EE] dark:text-[#101714] border-transparent'
                                : 'border-black/10 dark:border-white/10'
                            }`}
                          >
                            {tag}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-1">
                      {isEn ? 'Why do you feel this way?' : 'ทำไมถึงรู้สึกอย่างนี้'}
                    </label>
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
                    <input
                      type="text"
                      tabIndex={bedtimeMoodExpanded ? 0 : -1}
                      value={moodReason}
                      onChange={(e) => setMoodReason(e.target.value)}
                      placeholder="เช่น วันนี้เดินครบเป้าแล้วรู้สึกสดชื่นมาก..."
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
            </div>
          )}

          {/* WEEKEND WEEKLY ROUTINE (Saturday / Sunday & Weekly Planning) */}
          {period === 'weekend' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-gradient-to-br from-[#FBF6EC] via-[#FFFDF9] to-[#EFF6F0] dark:from-[#1B251F] dark:via-[#17211C] dark:to-[#142019] border border-[#E7DEC9] dark:border-white/10 flex items-start gap-3">
                <img
                  src={SISTER_AVATAR_URL}
                  alt="Saturday Sister"
                  className="w-11 h-11 rounded-2xl object-cover border border-black/10 shrink-0"
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="text-[11px] font-semibold text-[#2F6B4F] dark:text-[#7AC49D]">
                    {isEn ? 'Weekend Greeting · Weekly Routine' : 'ทักทายวันหยุด · แผนประจำสัปดาห์'}
                  </div>
                  <h3 className="text-sm sm:text-base font-semibold leading-snug text-[#1A2620] dark:text-[#EDF2EE]">
                    {isEn
                      ? 'Happy weekend! Any relaxing plans or special tasks you want to take care of today?'
                      : 'สุขสันต์วันหยุด! วันนี้มีแพลนพักผ่อนหรือจัดการเรื่องไหนเป็นพิเศษไหม?'}
                  </h3>
                  <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] leading-relaxed">
                    {isEn
                      ? 'Tap a routine below to add it to today, or type your own gentle plan.'
                      : 'เลือกจากไกด์ด้านล่างเพื่อเพิ่มเข้าสมุดบันทึกทันที หรือพิมพ์แพลนของตัวเองเพิ่มเติมได้เลย'}
                  </p>
                </div>
              </div>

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
