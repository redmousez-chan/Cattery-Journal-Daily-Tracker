import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DismissibleHint } from './DismissibleHint';
import { SleepingCatEmptyState } from './CozyCatAccents';
import {
  Activity,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Bell,
  BellOff,
  BookHeart,
  BookOpen,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Database,
  Eye,
  EyeOff,
  Flower2,
  Hash,
  ImagePlus,
  List,
  Lock,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Settings,
  Smile,
  Sparkles,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { NotionNotesWorkspace } from './NotionNotesWorkspace';
import { EntryEditModal } from './EntryEditModal';
import { ArticleReaderModal } from './ArticleReaderModal';
import { PlannerLedgerWorkspace } from './PlannerLedgerWorkspace';
import { PlannerMoodWorkspace } from './PlannerMoodWorkspace';
import { DailyDiaryView } from './DailyDiaryView';
import { AppointmentsView } from './AppointmentsView';
import { SubEmotionPicker } from './SubEmotionPicker';
import {
  getArticleDisplaySummary,
  getEntryPreviewImages,
} from '../utils/richTextHtml';
import { UnifiedSwipeCard } from './UnifiedSwipeCard';
import { MinimalPlannerBoard } from './MinimalPlannerBoard';
import { PageTipBanner } from './PageTipBanner';
import type { PageTipId } from '../utils/pageTips';
import {
  ReminderRecurrencePanel,
  type ReminderRecurrenceValue,
} from './ReminderRecurrencePanel';
import type { DirectFeatureHeaderConfig, PlannerLaunchTarget } from './DashboardView';
import type { ProPaywallReason } from '../services/proEntitlement';
import {
  BUJO_IMAGE_MAX_WIDTH,
  BUJO_IMAGE_QUALITY,
  compressImageFiles,
} from '../utils/imageAttachment';
import {
  addDaysYmd,
  doesEntryOccurOnDate,
  formatRecurrenceBadge,
  formatRemindBeforeLabel,
  getWeekdayOfYmd,
  isEntryDoneOnDate,
} from '../utils/recurrence';
import {
  getDailyJournalNotes,
  isPendingReminderOrEventEntry,
  summarizeTransactions,
} from '../utils/journalMetrics';
import {
  ACTIVITY_CATEGORY_LIST,
  ACTIVITY_CATEGORY_META,
  ACTIVITY_EMOJI_CHOICES,
  DEFAULT_JOURNAL_TAGS,
  DEFAULT_PLANNER_SECTIONS,
  EXPENSE_CATEGORIES,
  JOURNAL_CATEGORY_THEMES,
  MEAL_PERIOD_OPTIONS,
  MOOD_LEVELS,
  MOOD_META,
  PLANNER_SECTION_LABELS,
  SUB_EMOTION_GROUPS,
  TODO_PRIORITY_META,
  detectMealPeriod,
  formatLocalDateKey,
  formatSubEmotionLabel,
  getAllActivityItems,
  getFinanceCategoryLabel,
  getFolderLabel,
  getJournalCategoryGroup,
  getTagLabel,
  getThaiFullDate,
  inferAutoTags,
  inferDefaultExpenseCategory,
  inferDimensionFromFolder,
  sortGoalsByPriorityAndDimension,
  type JournalCategoryGroupId,
  type MealPeriodId,
} from '../data/dimensions';
import {
  createGoogleCalendarEvent,
  deleteGoogleCalendarEvent,
  ensureGoogleCalendarWriteToken,
  getTokenForEmail,
  isGoogleCalendarEventHidden,
  isNonDeletableGoogleEvent,
  updateGoogleCalendarEvent,
} from '../services/googleWorkspace';
import { TimePickerInput } from './TimePickerInput';
import {
  DONE_WATERMARK_URL,
  getGoalPeriodStatus,
  isDailySingleCheckDoneToday,
} from '../utils/goalPeriod';
import {
  HEALTH_DIARY_NOTE_TAG,
  formatSleepDuration,
} from '../services/weatherAndHealth';
import {
  formatHealthSourceLabel,
  getEffectiveDailyHealthMetrics,
} from '../utils/journalMetrics';
import { getLogicalTodayKey } from '../utils/logicalDate';
import type {
  ActivityCategory,
  AppState,
  BudgetSettings,
  BuJoEntry,
  BuJoEntryType,
  BuJoRecurrenceEndType,
  BuJoRecurrenceFreq,
  CalendarEventItem,
  DailyTrackerLog,
  FamilyHouseListItem,
  FamilyPrivacySettings,
  FamilyRoom,
  FinanceTransaction,
  FolderDatabaseConfig,
  PeriodCycleEntry,
  PeriodTrackerSettings,
  PlannerSectionId,
  ShoppingCategory,
  ShoppingItem,
  ShoppingScope,
  TodoItem,
  TodoPriority,
} from '../types/journal';

interface PlannerViewProps {
  state: AppState;
  minimalMode?: boolean;
  launchTarget?: PlannerLaunchTarget | null;
  onConsumeLaunchTarget?: () => void;
  directView?: DirectFeatureHeaderConfig | null;
  onExitDirectView?: () => void;
  onAddBuJoEntry: (entry: Omit<BuJoEntry, 'id' | 'createdAt' | 'status'>) => void;
  onUpdateBuJoEntry: (
    id: string,
    patch: Partial<
      Pick<
        BuJoEntry,
        | 'content'
        | 'type'
        | 'date'
        | 'time'
        | 'topic'
        | 'tags'
        | 'folder'
        | 'pinned'
        | 'images'
        | 'imageWidths'
        | 'migratedFromDate'
        | 'reminderEnabled'
        | 'reminderDate'
        | 'reminderTime'
        | 'remindBeforeMinutes'
        | 'recurrenceFreq'
        | 'recurrenceWeekdays'
        | 'recurrenceEndType'
        | 'recurrenceCount'
        | 'recurrenceUntil'
        | 'dimension'
        | 'mealPeriod'
        | 'expenseAmount'
        | 'expenseCategory'
        | 'customProps'
      >
    >
  ) => void;
  onAddCustomFolder: (folderName: string) => void;
  onDeleteCustomFolder?: (folderName: string) => void;
  onUpdateFolderDatabase?: (folderName: string, config: FolderDatabaseConfig) => void;
  onAddCustomTag?: (tagName: string) => void;
  onUpdateBuJoStatus: (
    id: string,
    status: 'open' | 'done' | 'migrated' | 'canceled',
    migrateToDate?: string,
    occurrenceDate?: string
  ) => void;
  onRescheduleBuJoEntry?: (id: string, targetDate: string, reminderTime?: string) => void;
  onDeleteBuJoEntry: (id: string) => void;
  onLogGoalProgress: (goalId: string, amount: number, dateKey?: string) => void;
  onUpdateDailyLog: (
    dateKey: string,
    patch: Partial<Omit<DailyTrackerLog, 'date' | 'goalProgress'>>
  ) => void;
  onAddTransaction: (tx: Omit<FinanceTransaction, 'id'>) => void;
  onUpdateTransaction?: (
    id: string,
    patch: Partial<Pick<FinanceTransaction, 'date' | 'type' | 'amount' | 'category' | 'note'>>
  ) => void;
  onDeleteTransaction?: (id: string) => void;
  onMergeCalendarEvents: (events: CalendarEventItem[], replaceSource?: 'google' | 'ics') => void;
  onAddLocalCalendarEvent: (ev: Omit<CalendarEventItem, 'id'>) => void;
  onDeleteCalendarEvent?: (eventId: string) => void;
  onHideGoogleCalendarEvent?: (event: CalendarEventItem) => void;
  onAddCustomActivity?: (item: {
    labelTh: string;
    emoji: string;
    category: ActivityCategory;
  }) => void;
  onDeleteCustomActivity?: (id: string) => void;
  onAddTodoItem?: (item: {
    title: string;
    dueDate?: string;
    priority?: TodoPriority;
    tags?: string[];
  }) => void;
  onUpdateTodoItem?: (
    todoId: string,
    patch: Partial<Pick<TodoItem, 'title' | 'dueDate' | 'priority' | 'tags'>>
  ) => void;
  onToggleTodoItem?: (id: string) => void;
  onDeleteTodoItem?: (id: string) => void;
  onClearCompletedTodos?: () => void;
  onAddShoppingItem?: (item: {
    name: string;
    quantity?: string;
    estimatedPrice?: number;
    category?: ShoppingCategory;
    scope?: ShoppingScope;
    logExpenseNow?: boolean;
    expenseCategory?: string;
  }) => void;
  onUpdateShoppingItem?: (
    itemId: string,
    patch: Partial<Pick<ShoppingItem, 'name' | 'quantity' | 'estimatedPrice' | 'category' | 'scope'>>
  ) => void;
  onToggleShoppingItem?: (id: string) => void;
  onDeleteShoppingItem?: (id: string) => void;
  onClearCheckedShoppingItems?: () => void;
  onUpdatePeriodSettings?: (patch: Partial<PeriodTrackerSettings>) => void;
  onAddPeriodCycle?: (entry: Omit<PeriodCycleEntry, 'id' | 'createdAt'>) => void;
  onUpdatePeriodCycle?: (
    id: string,
    patch: Partial<Omit<PeriodCycleEntry, 'id' | 'createdAt'>>
  ) => void;
  onDeletePeriodCycle?: (id: string) => void;
  onUpdateBudgetSettings?: (patch: Partial<BudgetSettings>) => void;
  onCreateBudgetGoal?: () => void;
  onActionToast?: (title: string, detail?: string) => void;
  customizeMode?: boolean;
  onExitCustomizeMode?: () => void;
  onToggleSection?: (id: PlannerSectionId) => void;
  onMoveSection?: (id: PlannerSectionId, direction: 'up' | 'down') => void;
  onResetLayout?: () => void;
  familyRoom?: FamilyRoom | null;
  familyPrivacy?: FamilyPrivacySettings;
  onAddFamilyCalendarItem?: (input: { title: string; date: string; time?: string }) => Promise<void>;
  onDeleteFamilyCalendarItem?: (id: string) => Promise<void>;
  onAddFamilyHouseItem?: (input: {
    title: string;
    kind: FamilyHouseListItem['kind'];
  }) => Promise<void>;
  onToggleFamilyHouseItem?: (id: string) => Promise<void>;
  onDeleteFamilyHouseItem?: (id: string) => Promise<void>;
  onOpenFamilyManage?: () => void;
  selectedDate?: string;
  onSelectDate?: (dateKey: string) => void;
  onSaveHealthToDiary?: (dateKey: string) => {
    saved: boolean;
    updated: boolean;
    summaryText?: string;
  };
  onOpenQuickNote?: (dateKey: string) => void;
  onOpenAddAppointment?: () => void;
  isPro?: boolean;
  onRequestPro?: (reason: ProPaywallReason) => void;
}

type HorizonView =
  | 'day'
  | 'week'
  | 'month'
  | 'year'
  | 'notes'
  | 'finance'
  | 'mood'
  | 'period'
  | 'appointments';

const BUJO_TYPES: {
  id: BuJoEntryType;
  symbol: string;
  emoji: string;
  labelTh: string;
  labelEn: string;
}[] = [
  { id: 'task', symbol: '•', emoji: '✅', labelTh: 'งาน', labelEn: 'Task' },
  { id: 'priority', symbol: '★', emoji: '⭐', labelTh: 'สำคัญ', labelEn: 'Priority' },
  { id: 'article', symbol: '§', emoji: '📖', labelTh: 'บทความ', labelEn: 'Article' },
  { id: 'event', symbol: '○', emoji: '📅', labelTh: 'นัดหมาย', labelEn: 'Event' },
  { id: 'meal', symbol: '◈', emoji: '🍲', labelTh: 'มื้ออาหาร', labelEn: 'Meal' },
  { id: 'dream', symbol: '☾', emoji: '🌙', labelTh: 'ความฝัน', labelEn: 'Dream' },
  { id: 'idea', symbol: '!', emoji: '💡', labelTh: 'ไอเดีย', labelEn: 'Idea' },
  { id: 'note', symbol: '—', emoji: '📝', labelTh: 'บันทึก', labelEn: 'Note' },
];

const GROUP_DISPLAY_ORDER: JournalCategoryGroupId[] = [
  'article',
  'meal',
  'dream',
  'idea',
  'health',
  'finance',
  'work',
  'general',
];

const MEAL_SORT_ORDER: Record<MealPeriodId, number> = {
  breakfast: 0,
  lunch: 1,
  dinner: 2,
  snack: 3,
};

/**
 * Reusable Long-Press Row wrapper (450ms press-and-hold on mobile/desktop without triggering during scroll)
 */
const LongPressCard: React.FC<{
  onLongPress: () => void;
  className?: string;
  children: React.ReactNode;
}> = ({ onLongPress, className = '', children }) => {
  const timerRef = useRef<number | null>(null);
  const startPosRef = useRef<{ x: number; y: number } | null>(null);
  const firedRef = useRef(false);

  const clear = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    startPosRef.current = null;
  };

  return (
    <div
      className={className}
      onPointerDown={(e) => {
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        firedRef.current = false;
        startPosRef.current = { x: e.clientX, y: e.clientY };
        timerRef.current = window.setTimeout(() => {
          firedRef.current = true;
          try {
            if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
              navigator.vibrate(25);
            }
          } catch {
            // ignore vibration errors
          }
          onLongPress();
        }, 450);
      }}
      onPointerMove={(e) => {
        if (!startPosRef.current) return;
        const dx = Math.abs(e.clientX - startPosRef.current.x);
        const dy = Math.abs(e.clientY - startPosRef.current.y);
        if (dx > 10 || dy > 10) clear();
      }}
      onPointerUp={clear}
      onPointerLeave={clear}
      onPointerCancel={clear}
      onContextMenu={(e) => {
        // Prevent browser context menu interfering with touch long-press edit
        e.preventDefault();
        clear();
        onLongPress();
      }}
      onClickCapture={(e) => {
        if (firedRef.current) {
          e.preventDefault();
          e.stopPropagation();
          firedRef.current = false;
        }
      }}
    >
      {children}
    </div>
  );
};

export const PlannerView: React.FC<PlannerViewProps> = ({
  state,
  minimalMode = false,
  launchTarget,
  onConsumeLaunchTarget,
  directView = null,
  onExitDirectView,
  onAddBuJoEntry,
  onUpdateBuJoEntry,
  onAddCustomFolder,
  onDeleteCustomFolder,
  onUpdateFolderDatabase,
  onAddCustomTag,
  onUpdateBuJoStatus,
  onRescheduleBuJoEntry,
  onDeleteBuJoEntry,
  onLogGoalProgress,
  onUpdateDailyLog,
  onAddTransaction,
  onUpdateTransaction,
  onDeleteTransaction,
  onMergeCalendarEvents,
  onAddLocalCalendarEvent,
  onDeleteCalendarEvent,
  onHideGoogleCalendarEvent,
  onAddCustomActivity,
  onDeleteCustomActivity,
  onAddTodoItem,
  onUpdateTodoItem,
  onToggleTodoItem,
  onDeleteTodoItem,
  onClearCompletedTodos,
  onAddShoppingItem,
  onUpdateShoppingItem,
  onToggleShoppingItem,
  onDeleteShoppingItem,
  onClearCheckedShoppingItems,
  onUpdatePeriodSettings,
  onAddPeriodCycle,
  onUpdatePeriodCycle,
  onDeletePeriodCycle,
  onUpdateBudgetSettings,
  onCreateBudgetGoal,
  onActionToast,
  customizeMode = false,
  onExitCustomizeMode,
  onToggleSection,
  onMoveSection,
  onResetLayout,
  familyRoom = null,
  familyPrivacy,
  onAddFamilyCalendarItem,
  onDeleteFamilyCalendarItem,
  onAddFamilyHouseItem,
  onToggleFamilyHouseItem,
  onDeleteFamilyHouseItem,
  onOpenFamilyManage,
  selectedDate: controlledSelectedDate,
  onSelectDate: onControlledSelectDate,
  onSaveHealthToDiary,
  onOpenQuickNote,
  onOpenAddAppointment,
  isPro = false,
  onRequestPro,
}) => {
  const isEn = state.language === 'en';
  const shareFamilyCalList = familyPrivacy?.shareFamilyCalendarAndList !== false;
  const [famCalTitle, setFamCalTitle] = useState('');
  const [famCalTime, setFamCalTime] = useState('18:30');
  const [famCalDate, setFamCalDate] = useState('');
  const periodEnabled = state.periodSettings?.enabled !== false;
  const [horizon, setHorizon] = useState<HorizonView>(() => {
    if (launchTarget?.horizon) {
      return launchTarget.horizon;
    }
    if (directView?.id === 'appointments') return 'appointments';
    if (directView?.id === 'period') return 'period';
    if (directView?.id === 'mood') return 'mood';
    const def = state.plannerDefaultView || 'day';
    return def;
  });
  const [dayDisplayMode, setDayDisplayMode] = useState<'list' | 'diary'>('list');
  const [lastTimelineHorizon, setLastTimelineHorizon] = useState<'day' | 'week' | 'month' | 'year'>('day');
  const [calendarMenuOpen, setCalendarMenuOpen] = useState(false);
  const initialLogicalToday = getLogicalTodayKey(state.customDayStart);
  const [internalSelectedDate, setInternalSelectedDate] = useState<string>(
    controlledSelectedDate || initialLogicalToday
  );
  const selectedDate = controlledSelectedDate || internalSelectedDate;
  const setSelectedDate = useCallback(
    (next: string | ((prev: string) => string)) => {
      const resolved = typeof next === 'function' ? next(selectedDate) : next;
      setInternalSelectedDate(resolved);
      onControlledSelectDate?.(resolved);
    },
    [selectedDate, onControlledSelectDate]
  );
  const prevLogicalTodayRef = useRef<string>(initialLogicalToday);
  const [notesInitialQuery, setNotesInitialQuery] = useState('');
  const [notesInitialFolder, setNotesInitialFolder] = useState<string | undefined>(undefined);
  const [notesInitialFolderNonce, setNotesInitialFolderNonce] = useState(0);
  const [activeNotesTipId, setActiveNotesTipId] = useState<PageTipId | null>(null);
  const [editingEntry, setEditingEntry] = useState<BuJoEntry | null>(null);
  const [readingArticle, setReadingArticle] = useState<BuJoEntry | null>(null);
  const [showCompletedTasks, setShowCompletedTasks] = useState(false);
  const [reschedulePendingId, setReschedulePendingId] = useState<string | null>(null);
  const [reschedulePendingDate, setReschedulePendingDate] = useState('');

  // Compact Daily View UX: 1-line Quick Capture + Detailed Composer Bottom Sheet + Collapsible Tracker Accordion
  const [quickCaptureText, setQuickCaptureText] = useState('');
  const [showDetailedComposer, setShowDetailedComposer] = useState(false);
  const [dailyTrackerOpen, setDailyTrackerOpen] = useState(false);
  const [plannerSubEmotionOpen, setPlannerSubEmotionOpen] = useState(false);

  // Long-Press Date Quick-Add modal state (Week & Month views)
  const [quickAddDateTarget, setQuickAddDateTarget] = useState<string | null>(null);
  const [quickAddType, setQuickAddType] = useState<BuJoEntryType>('task');
  const [quickAddText, setQuickAddText] = useState('');
  const [quickAddTime, setQuickAddTime] = useState('09:00');
  const [quickAddReminderOn, setQuickAddReminderOn] = useState(false);
  const [quickAddExpense, setQuickAddExpense] = useState('');

  const openQuickAddForDate = (dateKey: string) => {
    setQuickAddDateTarget(dateKey);
    setQuickAddType('task');
    setQuickAddText('');
    setQuickAddTime('09:00');
    setQuickAddReminderOn(false);
    setQuickAddExpense('');
  };

  const plannerSectionMeta = useMemo(() => {
    const list =
      state.plannerConfig && state.plannerConfig.length > 0
        ? state.plannerConfig
        : DEFAULT_PLANNER_SECTIONS;
    const map = {} as Record<PlannerSectionId, { visible: boolean; order: number }>;
    list.forEach((item, idx) => {
      map[item.id] = { visible: item.visible, order: idx + 1 };
    });
    return map;
  }, [state.plannerConfig]);

  const isSectionVisible = (id: PlannerSectionId) => plannerSectionMeta[id]?.visible ?? true;
  const getSectionOrder = (id: PlannerSectionId) => plannerSectionMeta[id]?.order ?? 99;

  useEffect(() => {
    if (!launchTarget) return;
    if (launchTarget.horizon) {
      setHorizon(launchTarget.horizon);
    }
    if (launchTarget.date) setSelectedDate(launchTarget.date);
    if (typeof launchTarget.diaryMode === 'boolean') {
      setDayDisplayMode(launchTarget.diaryMode ? 'diary' : 'list');
    }
    setNotesInitialQuery(launchTarget.searchQuery || '');
    setNotesInitialFolder(launchTarget.folder);
    if (launchTarget.folder) {
      setNotesInitialFolderNonce((n) => n + 1);
    }
    onConsumeLaunchTarget?.();
  }, [launchTarget, onConsumeLaunchTarget]);

  // Always start sub-feature views cleanly from the very top of the screen
  useEffect(() => {
    if (typeof window === 'undefined') return;
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    if (document.documentElement) document.documentElement.scrollTop = 0;
    if (document.body) document.body.scrollTop = 0;
    window.requestAnimationFrame(() => {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
      if (document.documentElement) document.documentElement.scrollTop = 0;
      if (document.body) document.body.scrollTop = 0;
    });
  }, [horizon, directView?.id, dayDisplayMode, notesInitialFolder, notesInitialFolderNonce]);

  const orderedGoals = useMemo(
    () => sortGoalsByPriorityAndDimension(state.goals),
    [state.goals]
  );

  const allActivities = useMemo(
    () => getAllActivityItems(state.customActivities),
    [state.customActivities]
  );

  // Inline custom activity creator state
  const [addingActivity, setAddingActivity] = useState(false);
  const [newActLabel, setNewActLabel] = useState('');
  const [newActEmoji, setNewActEmoji] = useState('✨');
  const [newActCategory, setNewActCategory] = useState<ActivityCategory>('routine');

  // Streamlined Daily Journal Composer
  const [entryType, setEntryType] = useState<BuJoEntryType>('task');
  const [entryContent, setEntryContent] = useState('');
  const [entryFolder, setEntryFolder] = useState('หน้าหลัก');
  const [entryMealPeriod, setEntryMealPeriod] = useState<MealPeriodId>('lunch');
  const [entryExpenseOpen, setEntryExpenseOpen] = useState(false);
  const [entryExpenseAmount, setEntryExpenseAmount] = useState('');
  const [entryExpenseCategory, setEntryExpenseCategory] = useState('อาหารและเครื่องดื่ม');
  const [entryTags, setEntryTags] = useState<string[]>([]);
  const [entryNewTag, setEntryNewTag] = useState('');
  const [entryOptionsOpen, setEntryOptionsOpen] = useState(false);
  const [entryTime, setEntryTime] = useState('08:00');
  const [entryReminderOn, setEntryReminderOn] = useState(false);
  const [entryReminderDate, setEntryReminderDate] = useState(() =>
    getLogicalTodayKey(state.customDayStart)
  );
  const [entryRemindBeforeMinutes, setEntryRemindBeforeMinutes] = useState<number>(0);
  const [entryRecurrenceFreq, setEntryRecurrenceFreq] = useState<BuJoRecurrenceFreq>('none');
  const [entryRecurrenceWeekdays, setEntryRecurrenceWeekdays] = useState<number[]>(() => [
    getWeekdayOfYmd(getLogicalTodayKey(state.customDayStart)),
  ]);
  const [entryRecurrenceEndType, setEntryRecurrenceEndType] =
    useState<BuJoRecurrenceEndType>('never');
  const [entryRecurrenceCount, setEntryRecurrenceCount] = useState<number>(7);
  const [entryRecurrenceUntil, setEntryRecurrenceUntil] = useState<string>(() =>
    addDaysYmd(getLogicalTodayKey(state.customDayStart), 7)
  );
  const [entryImages, setEntryImages] = useState<string[]>([]);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [customGoalInputs, setCustomGoalInputs] = useState<Record<string, string>>({});

  const autoTagsPreview = useMemo(() => {
    const amt = Number(entryExpenseAmount);
    return inferAutoTags({
      type: entryType,
      topic:
        entryType === 'meal'
          ? 'มื้ออาหาร'
          : entryType === 'dream'
          ? 'ความฝัน'
          : entryType === 'idea'
          ? 'ไอเดีย'
          : entryFolder,
      folder: entryFolder,
      content: entryContent,
      mealPeriod: entryType === 'meal' ? entryMealPeriod : undefined,
      existingTags: entryTags,
      expenseAmount: !Number.isNaN(amt) && amt > 0 ? amt : undefined,
    });
  }, [entryType, entryFolder, entryContent, entryMealPeriod, entryTags, entryExpenseAmount]);

  const availableTagList = useMemo(
    () =>
      Array.from(
        new Set([...(state.customTags || DEFAULT_JOURNAL_TAGS), ...entryTags, ...autoTagsPreview])
      ),
    [state.customTags, entryTags, autoTagsPreview]
  );

  // Sync lastTimelineHorizon when switching between day/week/month/year
  const selectTimelineHorizon = (h: 'day' | 'week' | 'month' | 'year') => {
    setLastTimelineHorizon(h);
    setHorizon(h);
  };

  // Google Calendar event push notice state
  const [syncMessage, setSyncMessage] = useState('');

  // Confirmation modal for mutating Google Calendar
  const [pendingGoogleEvent, setPendingGoogleEvent] = useState<{
    title: string;
    date: string;
    startTime: string;
  } | null>(null);

  // Edit Calendar Event modal (supports Google Calendar PATCH sync back + local edits)
  const [editingCalendarEvent, setEditingCalendarEvent] = useState<CalendarEventItem | null>(null);
  const [editCalTitle, setEditCalTitle] = useState('');
  const [editCalDate, setEditCalDate] = useState('');
  const [editCalAllDay, setEditCalAllDay] = useState(false);
  const [editCalStart, setEditCalStart] = useState('09:00');
  const [editCalEnd, setEditCalEnd] = useState('10:00');
  const [editCalDesc, setEditCalDesc] = useState('');
  const [editCalConfirmOpen, setEditCalConfirmOpen] = useState(false);
  const [editCalDeleteConfirmOpen, setEditCalDeleteConfirmOpen] = useState(false);
  const [editCalForceHideMode, setEditCalForceHideMode] = useState(false);
  const [editCalSaving, setEditCalSaving] = useState(false);
  const [editCalDeleting, setEditCalDeleting] = useState(false);
  const [editCalError, setEditCalError] = useState('');
  const [recentlySyncedEventId, setRecentlySyncedEventId] = useState<string | null>(null);

  const isEditCalHideMode = Boolean(
    editingCalendarEvent &&
      editingCalendarEvent.source === 'google' &&
      (editCalForceHideMode || isNonDeletableGoogleEvent(editingCalendarEvent))
  );

  const selectedDateObj = useMemo(() => new Date(`${selectedDate}T00:00:00`), [selectedDate]);
  const todayKey = getLogicalTodayKey(state.customDayStart);
  useEffect(() => {
    if (prevLogicalTodayRef.current !== todayKey) {
      if (selectedDate === prevLogicalTodayRef.current) {
        setSelectedDate(todayKey);
      }
      prevLogicalTodayRef.current = todayKey;
    }
  }, [todayKey, selectedDate]);

  // Support Android System Back Gesture & Escape for PlannerView local modals & sheets
  useEffect(() => {
    if (
      !editingEntry &&
      !editCalDeleteConfirmOpen &&
      !editCalConfirmOpen &&
      !editingCalendarEvent &&
      !pendingGoogleEvent &&
      !showDetailedComposer &&
      !calendarMenuOpen
    ) {
      return;
    }
    const handleCloseTopmost = (e: Event) => {
      if (e.defaultPrevented) return;
      if (editingEntry) {
        setEditingEntry(null);
        e.preventDefault();
        return;
      }
      if (editCalDeleteConfirmOpen) {
        setEditCalDeleteConfirmOpen(false);
        e.preventDefault();
        return;
      }
      if (editCalConfirmOpen) {
        setEditCalConfirmOpen(false);
        e.preventDefault();
        return;
      }
      if (editingCalendarEvent) {
        setEditingCalendarEvent(null);
        e.preventDefault();
        return;
      }
      if (pendingGoogleEvent) {
        setPendingGoogleEvent(null);
        e.preventDefault();
        return;
      }
      if (showDetailedComposer) {
        setShowDetailedComposer(false);
        e.preventDefault();
        return;
      }
      if (calendarMenuOpen) {
        setCalendarMenuOpen(false);
        e.preventDefault();
      }
    };
    window.addEventListener('cattery:close-topmost-modal', handleCloseTopmost);
    return () => window.removeEventListener('cattery:close-topmost-modal', handleCloseTopmost);
  }, [
    editingEntry,
    editCalDeleteConfirmOpen,
    editCalConfirmOpen,
    editingCalendarEvent,
    pendingGoogleEvent,
    showDetailedComposer,
    calendarMenuOpen,
  ]);
  const tomorrowKey = useMemo(() => {
    const d = new Date(selectedDateObj);
    d.setDate(d.getDate() + 1);
    return formatLocalDateKey(d);
  }, [selectedDateObj]);

  const dayEntries = useMemo(
    () => state.bujoEntries.filter((e) => doesEntryOccurOnDate(e, selectedDate)),
    [state.bujoEntries, selectedDate]
  );

  const visibleCalendarEvents = useMemo(
    () =>
      state.calendarEvents.filter(
        (e) => !isGoogleCalendarEventHidden(e, state.hiddenGoogleEventIds)
      ),
    [state.calendarEvents, state.hiddenGoogleEventIds]
  );

  const dayEvents = useMemo(
    () => visibleCalendarEvents.filter((e) => e.date === selectedDate),
    [visibleCalendarEvents, selectedDate]
  );

  const dayLog = state.dailyLogs[selectedDate] || {
    date: selectedDate,
    goalProgress: {},
    moodTags: [],
    focusDimensions: [],
  };

  const dayTransactions = useMemo(
    () => state.transactions.filter((t) => t.date === selectedDate),
    [state.transactions, selectedDate]
  );

  const dayExpenseTransactions = useMemo(
    () => dayTransactions.filter((t) => t.type === 'expense'),
    [dayTransactions]
  );

  const dayIncomeTransactions = useMemo(
    () => dayTransactions.filter((t) => t.type === 'income'),
    [dayTransactions]
  );

  const daySavingTransactions = useMemo(
    () => dayTransactions.filter((t) => t.type === 'saving'),
    [dayTransactions]
  );

  const dayFinanceSummary = useMemo(
    () => summarizeTransactions(dayTransactions),
    [dayTransactions]
  );
  const dayExpenseTotal = dayFinanceSummary.expense;
  const dayIncomeTotal = dayFinanceSummary.income;
  const daySavingTotal = dayFinanceSummary.saving;

  // Priority-ordered Daily View partitions:
  // 1) Pending Tasks (open task/priority entries + active Todo items for this date or undated)
  const pendingTaskEntries = useMemo(
    () =>
      dayEntries
        .filter(
          (e) =>
            (e.type === 'task' || e.type === 'priority') &&
            e.status !== 'canceled' &&
            e.status !== 'migrated' &&
            !isEntryDoneOnDate(e, selectedDate)
        )
        .sort((a, b) => Number(b.type === 'priority') - Number(a.type === 'priority')),
    [dayEntries, selectedDate]
  );

  const completedTaskEntries = useMemo(
    () =>
      dayEntries.filter(
        (e) =>
          (e.type === 'task' || e.type === 'priority') &&
          e.status !== 'canceled' &&
          isEntryDoneOnDate(e, selectedDate)
      ),
    [dayEntries, selectedDate]
  );

  const dayTodos = useMemo(() => {
    const list = state.todoList || [];
    const priorityRank: Record<TodoPriority, number> = { high: 0, medium: 1, low: 2 };
    return list
      .filter((t) => !t.done && (!t.dueDate || t.dueDate <= selectedDate))
      .sort((a, b) => priorityRank[a.priority] - priorityRank[b.priority]);
  }, [state.todoList, selectedDate]);

  const completedDayTodos = useMemo(() => {
    const list = state.todoList || [];
    return list.filter(
      (t) => t.done && (!t.dueDate || t.dueDate === selectedDate || t.createdAt === selectedDate)
    );
  }, [state.todoList, selectedDate]);

  // 2) Reminders & Scheduled Events (excludes done, canceled, and migrated items consistently)
  const reminderEntries = useMemo(
    () => dayEntries.filter((e) => isPendingReminderOrEventEntry(e, selectedDate)),
    [dayEntries, selectedDate]
  );

  // 3) Daily Journal Notes (Single Source of Truth shared with DashboardView & DailyDiaryView)
  const dailyJournalNotes = useMemo(
    () => getDailyJournalNotes(state.bujoEntries, selectedDate),
    [state.bujoEntries, selectedDate]
  );

  // 3) Grouped Daily Notes (Meals, Dreams, Ideas, Health, Finance, Work, General)
  const groupedDailyNotes = useMemo(() => {
    const noteItems = dailyJournalNotes;

    const map = new Map<JournalCategoryGroupId, BuJoEntry[]>();
    for (const item of noteItems) {
      const groupId = getJournalCategoryGroup(item);
      const list = map.get(groupId) || [];
      list.push(item);
      map.set(groupId, list);
    }

    // Sort meals in natural Breakfast -> Lunch -> Dinner -> Snack order
    const meals = map.get('meal');
    if (meals) {
      meals.sort((a, b) => {
        const pa = detectMealPeriod(a.content, a.mealPeriod);
        const pb = detectMealPeriod(b.content, b.mealPeriod);
        return (pa ? MEAL_SORT_ORDER[pa] : 9) - (pb ? MEAL_SORT_ORDER[pb] : 9);
      });
    }

    return GROUP_DISPLAY_ORDER.filter((gid) => (map.get(gid)?.length || 0) > 0).map((gid) => ({
      groupId: gid,
      theme: JOURNAL_CATEGORY_THEMES[gid],
      items: map.get(gid)!,
    }));
  }, [dayEntries]);

  // Week Dates array (Mon-Sun around selectedDate)
  const weekDates = useMemo(() => {
    const base = new Date(selectedDateObj);
    const day = base.getDay();
    const diffToMon = day === 0 ? -6 : 1 - day;
    base.setDate(base.getDate() + diffToMon);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(base);
      d.setDate(base.getDate() + i);
      return {
        key: formatLocalDateKey(d),
        dayShort: (isEn
          ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
          : ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'])[d.getDay()],
        dayNum: d.getDate(),
      };
    });
  }, [selectedDateObj, isEn]);

  // Month Calendar cells
  const monthCells = useMemo(() => {
    const year = selectedDateObj.getFullYear();
    const month = selectedDateObj.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: (string | null)[] = Array(firstDay).fill(null);
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push(`${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
    }
    return cells;
  }, [selectedDateObj]);

  const monthWeeks = useMemo(() => {
    const weeks: {
      weekNum: number;
      dates: string[];
      rangeLabel: string;
      entriesCount: number;
      taskTotal: number;
      taskDone: number;
      eventsCount: number;
      firstDate: string;
    }[] = [];

    for (let i = 0; i < monthCells.length; i += 7) {
      const slice = monthCells.slice(i, i + 7).filter((c): c is string => Boolean(c));
      if (slice.length === 0) continue;
      const sliceSet = new Set(slice);
      const weekEntries = state.bujoEntries.filter((e) => sliceSet.has(e.date));
      const weekEvents = visibleCalendarEvents.filter((e) => sliceSet.has(e.date));
      const weekEventEntries = weekEntries.filter((e) => e.type === 'event');
      const weekTasks = weekEntries.filter((e) => e.type === 'task' || e.type === 'priority');

      const firstDayNum = Number(slice[0].slice(8));
      const lastDayNum = Number(slice[slice.length - 1].slice(8));
      const monthShort = selectedDateObj.toLocaleDateString(isEn ? 'en-US' : 'th-TH', {
        month: 'short',
      });

      weeks.push({
        weekNum: weeks.length + 1,
        dates: slice,
        rangeLabel:
          firstDayNum === lastDayNum
            ? `${firstDayNum} ${monthShort}`
            : `${firstDayNum}–${lastDayNum} ${monthShort}`,
        entriesCount: weekEntries.length,
        taskTotal: weekTasks.length,
        taskDone: weekTasks.filter((e) => e.status === 'done').length,
        eventsCount: weekEvents.length + weekEventEntries.length,
        firstDate: slice[0],
      });
    }
    return weeks;
  }, [monthCells, state.bujoEntries, visibleCalendarEvents, selectedDateObj, isEn]);

  const showNotice = (msg: string) => {
    setSyncMessage(msg);
    setTimeout(() => setSyncMessage(''), 4000);
  };

  const jumpToComposerWithType = (type: BuJoEntryType, meal?: MealPeriodId) => {
    setEntryType(type);
    if (meal) setEntryMealPeriod(meal);
    if (type === 'meal') {
      setEntryExpenseOpen(true);
      setEntryExpenseCategory('อาหารและเครื่องดื่ม');
    } else if (type === 'idea') {
      setEntryFolder('คลังไอเดีย');
    } else {
      setEntryExpenseCategory(inferDefaultExpenseCategory({ type, folder: entryFolder }));
    }
    setShowDetailedComposer(true);
  };

  // 1-Line Quick Capture Handler (Note / Task / Expense)
  const handleQuickCapture = (mode: 'note' | 'task' | 'expense') => {
    const raw = quickCaptureText.trim();
    if (!raw) {
      if (mode === 'expense') {
        setHorizon('finance');
      } else {
        jumpToComposerWithType(mode === 'task' ? 'task' : 'note');
      }
      return;
    }

    if (mode === 'expense') {
      // Auto-parse amount from text like "กาแฟ 85", "ค่าห้อง 1,250", or "120 ข้าวมันไก่"
      const match = raw.match(/(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?)/);
      const parsedAmount = match ? Number(match[1].replace(/,/g, '')) : 0;
      const cleanedLabel = match
        ? raw.replace(match[0], '').replace(/บาท|บ\.|thb|฿/gi, '').trim()
        : raw;
      if (Number.isFinite(parsedAmount) && parsedAmount > 0) {
        const cat = inferDefaultExpenseCategory({ type: 'note', content: cleanedLabel || raw });
        onAddTransaction({
          date: selectedDate,
          type: 'expense',
          amount: parsedAmount,
          category: cat,
          note: cleanedLabel || cat,
        });
        onActionToast?.(
          isEn
            ? `Expense saved: -฿${parsedAmount.toLocaleString('en-US')}`
            : `บันทึกรายจ่าย -฿${parsedAmount.toLocaleString('th-TH')} แล้ว`,
          `${cleanedLabel || cat} · ${cat}`
        );
        setQuickCaptureText('');
        return;
      }
      // If user didn't include a number, open detailed composer with expense field focused
      setEntryContent(raw);
      setEntryType('note');
      setEntryExpenseOpen(true);
      setShowDetailedComposer(true);
      return;
    }

    const bType: BuJoEntryType = mode === 'task' ? 'task' : 'note';
    const topic = mode === 'task' ? 'งาน' : 'บันทึก';
    // If user explicitly writes currency in quick note (e.g. "กาแฟ 85 บาท" or "฿90 กาแฟ"), sync it into transactions too
    const explicitCurrencyMatch =
      mode === 'note'
        ? raw.match(/(?:฿\s*(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?)|(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?)\s*(?:บาท|บ\.|thb|฿))/i)
        : null;
    const detectedCurrencyAmount = explicitCurrencyMatch
      ? Number((explicitCurrencyMatch[1] || explicitCurrencyMatch[2] || '').replace(/,/g, ''))
      : 0;
    const validNoteExpense =
      Number.isFinite(detectedCurrencyAmount) && detectedCurrencyAmount > 0
        ? detectedCurrencyAmount
        : undefined;
    const resolvedExpenseCat = validNoteExpense
      ? inferDefaultExpenseCategory({ type: bType, folder: 'หน้าหลัก', topic, content: raw })
      : undefined;
    const autoTags = inferAutoTags({
      type: bType,
      topic,
      folder: 'หน้าหลัก',
      content: raw,
      expenseAmount: validNoteExpense,
    });
    onAddBuJoEntry({
      date: selectedDate,
      type: bType,
      content: raw,
      topic,
      folder: 'หน้าหลัก',
      tags: autoTags,
      expenseAmount: validNoteExpense,
      expenseCategory: resolvedExpenseCat,
    });
    onActionToast?.(
      mode === 'task'
        ? isEn
          ? 'Task added'
          : 'เพิ่มงานวันนี้แล้ว'
        : validNoteExpense
        ? isEn
          ? `Note & expense (-฿${validNoteExpense.toLocaleString('en-US')}) saved`
          : `บันทึกและลงรายจ่าย -฿${validNoteExpense.toLocaleString('th-TH')} แล้ว`
        : isEn
        ? 'Note saved'
        : 'บันทึกเรียบร้อยแล้ว',
      raw
    );
    setQuickCaptureText('');
  };

  const handleAddEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!entryContent.trim() && entryImages.length === 0) return;

    const folderToUse = entryFolder || 'หน้าหลัก';
    const rawText = entryContent.trim() || (isEn ? 'Photo note' : 'บันทึกภาพประกอบ');
    let finalContent = rawText;

    if (entryType === 'meal') {
      const mealMeta = MEAL_PERIOD_OPTIONS.find((m) => m.id === entryMealPeriod);
      const hasPrefix = /^(มื้อเช้า|มื้อกลางวัน|มื้อเย็น|ของว่าง|Breakfast|Lunch|Dinner|Snack)\s*:/i.test(
        rawText
      );
      if (mealMeta && !hasPrefix) {
        finalContent = `${isEn ? mealMeta.prefixEn : mealMeta.prefixTh}${rawText}`;
      }
    }

    const amtNum = Number(entryExpenseAmount);
    const validExpense = Number.isFinite(amtNum) && amtNum > 0 ? amtNum : undefined;
    const resolvedExpenseCat = validExpense
      ? entryExpenseCategory ||
        inferDefaultExpenseCategory({
          type: entryType,
          folder: folderToUse,
          content: finalContent,
        })
      : undefined;

    const isRepeating = entryReminderOn && entryRecurrenceFreq !== 'none';
    const baseDateForEntry = entryReminderDate || selectedDate;

    onAddBuJoEntry({
      date: baseDateForEntry,
      type: entryType,
      content: finalContent,
      topic:
        entryType === 'meal'
          ? 'มื้ออาหาร'
          : entryType === 'dream'
          ? 'ความฝัน'
          : entryType === 'idea'
          ? 'ไอเดีย'
          : folderToUse,
      tags: autoTagsPreview.length > 0 ? autoTagsPreview : undefined,
      folder: folderToUse,
      dimension: inferDimensionFromFolder(folderToUse),
      mealPeriod: entryType === 'meal' ? entryMealPeriod : undefined,
      expenseAmount: validExpense,
      expenseCategory: resolvedExpenseCat,
      time: entryReminderOn ? entryTime || '08:00' : undefined,
      images: entryImages.length > 0 ? entryImages : undefined,
      reminderEnabled: entryReminderOn,
      reminderDate: entryReminderOn ? baseDateForEntry : undefined,
      reminderTime: entryReminderOn ? entryTime || '08:00' : undefined,
      remindBeforeMinutes: entryReminderOn ? entryRemindBeforeMinutes : undefined,
      recurrenceFreq: isRepeating ? entryRecurrenceFreq : undefined,
      recurrenceWeekdays:
        isRepeating && entryRecurrenceFreq === 'weekly'
          ? entryRecurrenceWeekdays.length > 0
            ? entryRecurrenceWeekdays
            : [getWeekdayOfYmd(baseDateForEntry)]
          : undefined,
      recurrenceEndType: isRepeating ? entryRecurrenceEndType : undefined,
      recurrenceCount:
        isRepeating && entryRecurrenceEndType === 'count'
          ? Math.max(1, Math.min(365, Math.floor(entryRecurrenceCount || 7)))
          : undefined,
      recurrenceUntil:
        isRepeating && entryRecurrenceEndType === 'until'
          ? entryRecurrenceUntil || addDaysYmd(baseDateForEntry, 7)
          : undefined,
    });

    if (entryType === 'event' && entryContent.trim()) {
      onAddLocalCalendarEvent({
        title: entryContent.trim(),
        date: baseDateForEntry,
        startTime: entryReminderOn && entryTime ? entryTime : isEn ? 'All day' : 'ทั้งวัน',
        source: 'local',
      });
    }

    onActionToast?.(
      isEn ? 'Journal entry saved' : 'เพิ่มบันทึกเรียบร้อยแล้ว',
      validExpense
        ? isEn
          ? `Logged ฿${validExpense.toLocaleString('en-US')} (${resolvedExpenseCat}) automatically`
          : `เพิ่มเข้ารายจ่ายวันนี้ ฿${validExpense.toLocaleString('th-TH')} (${resolvedExpenseCat}) อัตโนมัติแล้ว`
        : autoTagsPreview.length > 0
        ? autoTagsPreview.map((t) => `#${getTagLabel(t, state.language)}`).join(' ')
        : undefined
    );

    setEntryContent('');
    setEntryTags([]);
    setEntryNewTag('');
    setEntryExpenseAmount('');
    setEntryTime('08:00');
    setEntryReminderOn(false);
    setEntryReminderDate(selectedDate);
    setEntryRemindBeforeMinutes(0);
    setEntryRecurrenceFreq('none');
    setEntryRecurrenceWeekdays([getWeekdayOfYmd(selectedDate)]);
    setEntryRecurrenceEndType('never');
    setEntryRecurrenceCount(7);
    setEntryRecurrenceUntil(addDaysYmd(selectedDate, 7));
    setEntryImages([]);
    setShowDetailedComposer(false);
  };

  const confirmPushToGoogleCalendar = async () => {
    if (!pendingGoogleEvent) return;
    const token = getTokenForEmail();
    if (!token) {
      setPendingGoogleEvent(null);
      showNotice(
        isEn
          ? 'Please connect Google Account in Settings (top-left menu) first.'
          : 'กรุณาเชื่อมต่อบัญชี Google ในหน้าตั้งค่า (เมนู 3 แถบมุมซ้ายบน) ก่อนส่งกิจกรรมไปปฏิทิน'
      );
      return;
    }
    try {
      const created = await createGoogleCalendarEvent(token, pendingGoogleEvent, state.language);
      onMergeCalendarEvents([created]);
      showNotice(
        isEn
          ? `Added "${created.title}" to Google Calendar`
          : `เพิ่ม "${created.title}" ลงใน Google Calendar แล้ว`
      );
    } catch (err: any) {
      showNotice(
        err?.message ||
          (isEn
            ? 'Could not save event to Google Calendar'
            : 'ไม่สามารถบันทึกกิจกรรมลง Google Calendar ได้')
      );
    } finally {
      setPendingGoogleEvent(null);
    }
  };

  const openEditCalendarEvent = (ev: CalendarEventItem) => {
    const isAllDay =
      ev.startTime === 'ทั้งวัน' ||
      ev.startTime === 'All day' ||
      !/^\d{2}:\d{2}$/.test(ev.startTime);
    const normStart = isAllDay ? '09:00' : ev.startTime.slice(0, 5);
    let normEnd = ev.endTime && /^\d{2}:\d{2}$/.test(ev.endTime) ? ev.endTime.slice(0, 5) : '';
    if (!normEnd) {
      const [h, m] = normStart.split(':').map(Number);
      const endHour = Math.min(23, (h || 9) + 1);
      normEnd = `${String(endHour).padStart(2, '0')}:${String(m || 0).padStart(2, '0')}`;
    }
    setEditingCalendarEvent(ev);
    setEditCalTitle(ev.title || '');
    setEditCalDate(ev.date || selectedDate);
    setEditCalAllDay(isAllDay);
    setEditCalStart(normStart);
    setEditCalEnd(normEnd);
    setEditCalDesc(ev.description || '');
    setEditCalConfirmOpen(false);
    setEditCalDeleteConfirmOpen(false);
    setEditCalForceHideMode(false);
    setEditCalError('');
  };

  const executeSaveCalendarEvent = async () => {
    if (!editingCalendarEvent) return;
    const cleanTitle = editCalTitle.trim();
    if (!cleanTitle) {
      setEditCalError(isEn ? 'Please enter an event title.' : 'กรุณากรอกชื่อนัดหมาย');
      return;
    }

    setEditCalSaving(true);
    setEditCalError('');
    try {
      if (editingCalendarEvent.source === 'google') {
        const updates = {
          title: cleanTitle,
          date: editCalDate || editingCalendarEvent.date,
          isAllDay: editCalAllDay,
          startTime: editCalAllDay ? undefined : editCalStart,
          endTime: editCalAllDay ? undefined : editCalEnd,
          description: editCalDesc,
        };

        let token = await ensureGoogleCalendarWriteToken({ language: state.language });
        let updated: CalendarEventItem;
        try {
          updated = await updateGoogleCalendarEvent(token, editingCalendarEvent, updates, state.language);
        } catch (err: any) {
          if (err?.name === 'INSUFFICIENT_CALENDAR_SCOPE') {
            // Upgrade from calendar.readonly -> calendar.events and retry PATCH once
            token = await ensureGoogleCalendarWriteToken({ forceUpgrade: true, language: state.language });
            updated = await updateGoogleCalendarEvent(token, editingCalendarEvent, updates, state.language);
          } else {
            throw err;
          }
        }

        onMergeCalendarEvents([updated]);
        setRecentlySyncedEventId(updated.id);
        window.setTimeout(() => {
          setRecentlySyncedEventId((prev) => (prev === updated.id ? null : prev));
        }, 6000);
        const msg = isEn
          ? `Updated "${updated.title}" and synced back to Google Calendar ✓`
          : `แก้ไข "${updated.title}" และซิงก์กลับเข้า Google Calendar เรียบร้อยแล้ว ✓`;
        showNotice(msg);
        onActionToast?.(
          isEn ? 'Synced to Google Calendar ✓' : 'ซิงก์กลับ Google Calendar แล้ว ✓',
          updated.title
        );
      } else {
        const updatedLocal: CalendarEventItem = {
          ...editingCalendarEvent,
          title: cleanTitle,
          date: editCalDate || editingCalendarEvent.date,
          startTime: editCalAllDay ? (isEn ? 'All day' : 'ทั้งวัน') : editCalStart,
          endTime: editCalAllDay ? undefined : editCalEnd,
          description: editCalDesc.trim() || undefined,
        };
        onMergeCalendarEvents([updatedLocal]);
        const msg = isEn
          ? `Updated "${updatedLocal.title}"`
          : `บันทึกการแก้ไขนัดหมาย "${updatedLocal.title}" แล้ว`;
        showNotice(msg);
        onActionToast?.(isEn ? 'Event updated' : 'แก้ไขนัดหมายแล้ว', updatedLocal.title);
      }

      setEditingCalendarEvent(null);
      setEditCalConfirmOpen(false);
    } catch (err: any) {
      setEditCalConfirmOpen(false);
      setEditCalError(
        err?.message ||
          (isEn
            ? 'Failed to update event on Google Calendar. Please grant calendar edit permission and try again.'
            : 'ไม่สามารถอัปเดตนัดหมายบน Google Calendar ได้ กรุณาอนุญาตสิทธิ์แก้ไขปฏิทิน (calendar.events) แล้วลองอีกครั้ง')
      );
    } finally {
      setEditCalSaving(false);
    }
  };

  const executeDeleteCalendarEvent = async () => {
    if (!editingCalendarEvent) return;
    const target = editingCalendarEvent;
    setEditCalDeleting(true);
    setEditCalError('');
    try {
      if (target.source === 'google') {
        let token = await ensureGoogleCalendarWriteToken({ language: state.language });
        try {
          await deleteGoogleCalendarEvent(token, target, state.language);
        } catch (err: any) {
          if (err?.name === 'INSUFFICIENT_CALENDAR_SCOPE') {
            token = await ensureGoogleCalendarWriteToken({ forceUpgrade: true, language: state.language });
            await deleteGoogleCalendarEvent(token, target, state.language);
          } else {
            throw err;
          }
        }
        onDeleteCalendarEvent?.(target.id);
        const msg = isEn
          ? `Deleted "${target.title}" from Google Calendar ✓`
          : `ลบนัดหมาย "${target.title}" ออกจาก Google Calendar เรียบร้อยแล้ว ✓`;
        showNotice(msg);
        onActionToast?.(
          isEn ? 'Deleted from Google Calendar ✓' : 'ลบออกจาก Google Calendar แล้ว ✓',
          target.title
        );
      } else {
        onDeleteCalendarEvent?.(target.id);
        const msg = isEn
          ? `Deleted event "${target.title}"`
          : `ลบนัดหมาย "${target.title}" เรียบร้อยแล้ว`;
        showNotice(msg);
        onActionToast?.(isEn ? 'Event deleted' : 'ลบนัดหมายแล้ว', target.title);
      }
      setEditingCalendarEvent(null);
      setEditCalDeleteConfirmOpen(false);
      setEditCalConfirmOpen(false);
      setEditCalForceHideMode(false);
    } catch (err: any) {
      setEditCalDeleteConfirmOpen(false);
      const httpStatus = Number(err?.status || 0);
      const isUndeletableGoogleError =
        target.source === 'google' &&
        (httpStatus === 400 ||
          httpStatus === 403 ||
          err?.name === 'INSUFFICIENT_CALENDAR_SCOPE');
      if (isUndeletableGoogleError && onHideGoogleCalendarEvent) {
        setEditCalForceHideMode(true);
        setEditCalError(
          isEn
            ? 'This Google Calendar event cannot be deleted via API (e.g., birthday or read-only calendar). Tap "Hide" below to hide it in this app only.'
            : 'กิจกรรมนี้ไม่สามารถลบผ่าน Google Calendar API ได้ (เช่น กิจกรรมวันเกิดหรือปฏิทินแบบอ่านอย่างเดียว) สามารถกดปุ่ม "ซ่อน" ด้านล่างเพื่อซ่อนเฉพาะในแอปนี้ได้'
        );
      } else {
        setEditCalError(
          err?.message ||
            (isEn
              ? 'Failed to delete event on Google Calendar. Please grant calendar edit permission and try again.'
              : 'ไม่สามารถลบนัดหมายบน Google Calendar ได้ กรุณาอนุญาตสิทธิ์แก้ไขปฏิทิน (calendar.events) แล้วลองอีกครั้ง')
        );
      }
    } finally {
      setEditCalDeleting(false);
    }
  };

  const handleHideEditingCalendarEvent = () => {
    if (!editingCalendarEvent || !onHideGoogleCalendarEvent) return;
    const target = editingCalendarEvent;
    onHideGoogleCalendarEvent(target);
    const msg = isEn
      ? `Hidden "${target.title}" in this app only`
      : `ซ่อนนัดหมาย "${target.title}" เฉพาะในแอปนี้แล้ว`;
    showNotice(msg);
    onActionToast?.(
      isEn ? 'Event hidden in app' : 'ซ่อนนัดหมายเฉพาะในแอปนี้แล้ว',
      target.title
    );
    setEditingCalendarEvent(null);
    setEditCalDeleteConfirmOpen(false);
    setEditCalConfirmOpen(false);
    setEditCalForceHideMode(false);
    setEditCalError('');
  };

  const shiftDate = (days: number) => {
    const d = new Date(selectedDateObj);
    d.setDate(d.getDate() + days);
    setSelectedDate(formatLocalDateKey(d));
  };

  const calendarViewLabel =
    horizon === 'week'
      ? isEn
        ? 'Week'
        : 'สัปดาห์'
      : horizon === 'month'
      ? isEn
        ? 'Month'
        : 'เดือน'
      : horizon === 'year'
      ? isEn
        ? 'Year'
        : 'ปี'
      : isEn
      ? 'Today'
      : 'รายวัน';

  const isTimelineTab =
    horizon === 'day' || horizon === 'week' || horizon === 'month' || horizon === 'year';

  const dayFamilyEvents = useMemo(() => {
    if (!familyRoom || !shareFamilyCalList) return [];
    return (familyRoom.sharedCalendarItems || []).filter((ev) => ev.date === selectedDate);
  }, [familyRoom, shareFamilyCalList, selectedDate]);

  const pendingTotalCount = pendingTaskEntries.length + dayTodos.length;
  const remindersTotalCount = dayEvents.length + reminderEntries.length + dayFamilyEvents.length;

  const activeOrderedGoals = useMemo(
    () => orderedGoals.filter((g) => !g.trackingEnded),
    [orderedGoals]
  );
  const completedGoalsTodayCount = activeOrderedGoals.filter(
    (g) => getGoalPeriodStatus(g, state.dailyLogs, selectedDate).isComplete
  ).length;
  const completedRoutineCount = completedGoalsTodayCount + (dayLog.moodScore ? 1 : 0);
  const totalRoutineCount = activeOrderedGoals.length + 1;

  const plannerSections = state.plannerConfig?.length
    ? state.plannerConfig
    : DEFAULT_PLANNER_SECTIONS;

  const topPageTipId: PageTipId | null = (() => {
    if (horizon === 'appointments' || directView?.id === 'appointments') return 'appointments';
    if (horizon === 'finance' || directView?.id === 'finance') return 'finance';
    if (horizon === 'period' || directView?.id === 'period') return 'period';
    if (horizon === 'mood' || directView?.id === 'mood') return 'mood';
    if (horizon === 'notes') {
      if (directView?.id === 'shopping') return 'shopping';
      if (directView?.id === 'todo') return 'todo';
      if (directView?.id === 'collection') return 'collection';
      return activeNotesTipId;
    }
    if (horizon === 'day' && (!directView || directView.id === 'diary')) return 'journal';
    return null;
  })();

  return (
    <div className="space-y-4 pb-24">
      {!customizeMode && topPageTipId && (
        <PageTipBanner tipId={topPageTipId} language={state.language} />
      )}
      {customizeMode && (
        <section
          aria-label={isEn ? 'Customize Journal Layout' : 'แก้ไขหน้าจอสมุดไดอารี่'}
          className="rounded-3xl border-2 border-[#2F6B4F]/45 bg-[#2F6B4F]/[0.06] dark:bg-[#2F6B4F]/15 p-4 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[#1A2620] dark:text-white">
                {isEn ? 'Customize Journal Screen' : 'โหมดแก้ไขหน้าจอ · สมุดบันทึก'}
              </h2>
              <p className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
                {isEn
                  ? 'Show, hide, or reorder sections in your Daily Timeline view.'
                  : 'ซ่อน แสดง หรือจัดเรียงลำดับส่วนต่างๆ ในหน้าสมุดบันทึกรายวันได้ทันที'}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              {onResetLayout && (
                <button
                  type="button"
                  onClick={onResetLayout}
                  className="min-h-[34px] px-2.5 rounded-xl border border-black/10 dark:border-white/15 bg-white dark:bg-[#17211C] text-xs font-medium inline-flex items-center gap-1 hover:border-[#2F6B4F]"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Reset' : 'รีเซ็ต'}</span>
                </button>
              )}
              {onExitCustomizeMode && (
                <button
                  type="button"
                  onClick={onExitCustomizeMode}
                  className="min-h-[34px] px-3 rounded-xl bg-[#2F6B4F] text-white text-xs font-semibold hover:bg-[#25573F]"
                >
                  {isEn ? 'Done' : 'เสร็จสิ้น'}
                </button>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            {plannerSections.map((sec, idx) => {
              const label = PLANNER_SECTION_LABELS[sec.id];
              return (
                <div
                  key={sec.id}
                  className={`flex items-center justify-between gap-2 px-3 py-2 rounded-2xl border transition-colors ${
                    sec.visible
                      ? 'bg-white dark:bg-[#17211C] border-black/10 dark:border-white/12'
                      : 'bg-black/[0.03] dark:bg-white/[0.03] border-dashed border-black/15 dark:border-white/15 opacity-65'
                  }`}
                >
                  <span className="text-xs font-medium leading-snug break-words">
                    {label ? (isEn ? label.en : label.th) : sec.id}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    {onMoveSection && (
                      <>
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => onMoveSection(sec.id, 'up')}
                          aria-label={isEn ? 'Move up' : 'เลื่อนขึ้น'}
                          className="min-h-[30px] min-w-[30px] rounded-lg border border-black/10 dark:border-white/12 flex items-center justify-center disabled:opacity-30 hover:border-[#2F6B4F]"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === plannerSections.length - 1}
                          onClick={() => onMoveSection(sec.id, 'down')}
                          aria-label={isEn ? 'Move down' : 'เลื่อนลง'}
                          className="min-h-[30px] min-w-[30px] rounded-lg border border-black/10 dark:border-white/12 flex items-center justify-center disabled:opacity-30 hover:border-[#2F6B4F]"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                    {onToggleSection && (
                      <button
                        type="button"
                        onClick={() => onToggleSection(sec.id)}
                        aria-label={sec.visible ? (isEn ? 'Hide section' : 'ซ่อนส่วนนี้') : (isEn ? 'Show section' : 'แสดงส่วนนี้')}
                        className={`min-h-[30px] px-2.5 rounded-lg text-[11px] font-medium inline-flex items-center gap-1 transition-colors ${
                          sec.visible
                            ? 'bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D]'
                            : 'bg-black/8 dark:bg-white/10 text-[#5E6B63] dark:text-[#98A69D]'
                        }`}
                      >
                        {sec.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                        <span>{sec.visible ? (isEn ? 'Shown' : 'แสดง') : (isEn ? 'Hidden' : 'ซ่อน')}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Direct Feature Clean Header vs Standard 2-Tier Journal Navigation Header */}
      {directView ? (
        <section className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-3 sm:p-4 space-y-2.5 shadow-xs">
          <div
            data-no-elderly-wrap="true"
            className="flex items-center justify-between gap-2.5 min-w-0"
          >
            <div
              data-no-elderly-wrap="true"
              className="flex items-center gap-2 min-w-0 flex-1"
            >
              <button
                type="button"
                data-direct-header-back="true"
                data-senior-keep-size="true"
                onClick={() => onExitDirectView?.()}
                className="min-h-[40px] px-2.5 sm:px-3 rounded-xl bg-[#FAF8F4] dark:bg-white/6 border border-black/10 dark:border-white/12 hover:border-[#2F6B4F] text-[#1A2620] dark:text-[#EDF2EE] text-[13.5px] sm:text-[14px] font-bold inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4 shrink-0" />
                <span>{isEn ? 'Back' : 'ย้อนกลับ'}</span>
              </button>
              <div
                data-no-elderly-wrap="true"
                className="min-w-0 flex-1 flex items-center gap-1.5 sm:gap-2"
              >
                <span
                  data-senior-keep-size="true"
                  className="text-lg sm:text-xl leading-none shrink-0"
                  aria-hidden="true"
                >
                  {directView.emoji}
                </span>
                <h1
                  data-direct-header-title="true"
                  data-senior-keep-size="true"
                  className="text-[16px] sm:text-xl font-bold leading-snug text-[#1A2620] dark:text-[#EDF2EE] break-words"
                >
                  {isEn ? directView.titleEn : directView.titleTh}
                </h1>
              </div>
            </div>

            {selectedDate !== todayKey && isTimelineTab && (
              <button
                type="button"
                onClick={() => {
                  setSelectedDate(todayKey);
                  selectTimelineHorizon('day');
                }}
                className="min-h-[40px] px-3 rounded-xl border border-[#2F6B4F]/35 text-[#2F6B4F] dark:text-[#7AC49D] text-[14px] font-bold hover:bg-[#2F6B4F]/10 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isEn ? 'Today' : 'กลับวันนี้'}
              </button>
            )}
          </div>

          {directView.id === 'appointments' && onOpenAddAppointment && (
            <div className="pt-1">
              <button
                type="button"
                onClick={onOpenAddAppointment}
                className="w-full sm:w-auto min-h-[46px] px-4 py-2.5 rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-[15px] font-bold flex items-center justify-center gap-2 shadow-xs transition-colors whitespace-normal text-center cursor-pointer"
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span>{isEn ? 'Add Appointment' : 'เพิ่มนัดหมาย'}</span>
              </button>
            </div>
          )}

          {directView.id === 'calendar' && (
            <div className="flex items-center gap-1.5 pt-2 border-t border-black/6 dark:border-white/8">
              {(
                [
                  { id: 'day', labelTh: 'รายวัน', labelEn: 'Day' },
                  { id: 'week', labelTh: 'รายสัปดาห์', labelEn: 'Week' },
                  { id: 'month', labelTh: 'รายเดือน', labelEn: 'Month' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => selectTimelineHorizon(opt.id)}
                  className={`flex-1 min-h-[40px] px-3 rounded-xl text-[14px] font-bold transition-colors whitespace-nowrap cursor-pointer ${
                    horizon === opt.id
                      ? 'bg-[#2F6B4F] text-white shadow-xs'
                      : 'bg-[#FAF8F4] dark:bg-white/5 text-[#3F4D46] dark:text-[#C5D1CA] hover:bg-black/5 dark:hover:bg-white/10'
                  }`}
                >
                  {isEn ? opt.labelEn : opt.labelTh}
                </button>
              ))}
            </div>
          )}
        </section>
      ) : (
        (() => {
          const activeTabHeader = isTimelineTab
            ? {
                title: isEn ? 'Journal' : 'สมุดไดอารี่',
                icon: <BookOpen className="w-4 h-4" />,
                badgeClass: 'bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D]',
              }
            : horizon === 'notes'
            ? {
                title: isEn ? 'Collections' : 'คลังของสะสม',
                icon: <Database className="w-4 h-4" />,
                badgeClass: 'bg-teal-500/12 text-teal-700 dark:text-teal-300',
              }
            : horizon === 'finance'
            ? {
                title: isEn ? 'Finance' : 'การเงิน',
                icon: <Wallet className="w-4 h-4" />,
                badgeClass: 'bg-[#8E4A7D]/12 text-[#8E4A7D] dark:text-[#DFA0CE]',
              }
            : horizon === 'mood'
            ? {
                title: isEn ? 'Mood' : 'อารมณ์',
                icon: <Smile className="w-4 h-4" />,
                badgeClass: 'bg-[#C26D27]/12 text-[#C26D27] dark:text-[#F0B47A]',
              }
            : horizon === 'period'
            ? {
                title: isEn ? 'Cycle' : 'รอบเดือน',
                icon: <Flower2 className="w-4 h-4" />,
                badgeClass: 'bg-[#C4557A]/12 text-[#C4557A] dark:text-[#F095B4]',
              }
            : {
                title: isEn ? 'Appointments' : 'นัดหมาย',
                icon: <CalendarDays className="w-4 h-4" />,
                badgeClass: 'bg-sky-500/12 text-sky-700 dark:text-sky-300',
              };

          const primaryTabs: Array<{
            id: 'timeline' | 'notes' | 'finance' | 'mood' | 'period';
            label: string;
            active: boolean;
            activeClass: string;
            icon: React.ReactNode;
            onClick: () => void;
          }> = [
            {
              id: 'timeline',
              label: isEn ? 'Timeline' : 'ไทม์ไลน์',
              active: isTimelineTab,
              activeClass: 'bg-[#2F6B4F] text-white shadow-xs',
              icon: <CalendarDays className="w-[18px] h-[18px] shrink-0" strokeWidth={2} />,
              onClick: () => setHorizon(lastTimelineHorizon),
            },
            {
              id: 'notes',
              label: isEn ? 'Collections' : 'คลังของสะสม',
              active: horizon === 'notes',
              activeClass: 'bg-[#2F6B4F] text-white shadow-xs',
              icon: <Database className="w-[18px] h-[18px] shrink-0" strokeWidth={2} />,
              onClick: () => {
                setNotesInitialFolder('__hub__');
                setNotesInitialFolderNonce((n) => n + 1);
                setHorizon('notes');
              },
            },
            {
              id: 'finance',
              label: isEn ? 'Finance' : 'การเงิน',
              active: horizon === 'finance',
              activeClass: 'bg-[#8E4A7D] text-white shadow-xs',
              icon: <Wallet className="w-[18px] h-[18px] shrink-0" strokeWidth={2} />,
              onClick: () => setHorizon('finance'),
            },
            {
              id: 'mood',
              label: isEn ? 'Mood' : 'อารมณ์',
              active: horizon === 'mood',
              activeClass: 'bg-[#C26D27] text-white shadow-xs',
              icon: <Smile className="w-[18px] h-[18px] shrink-0" strokeWidth={2} />,
              onClick: () => setHorizon('mood'),
            },
            ...(periodEnabled
              ? [
                  {
                    id: 'period' as const,
                    label: isEn ? 'Cycle' : 'รอบเดือน',
                    active: horizon === 'period',
                    activeClass: 'bg-[#C4557A] text-white shadow-xs',
                    icon: <Flower2 className="w-[18px] h-[18px] shrink-0" strokeWidth={2} />,
                    onClick: () => setHorizon('period'),
                  },
                ]
              : []),
          ];

          return (
            <section className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-3.5 sm:p-4 space-y-3">
              {/* Tier 1: Dynamic Page Title + Compact Single-Row Icon Tabs */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 min-w-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-2xl flex items-center justify-center shrink-0 transition-colors ${activeTabHeader.badgeClass}`}
                  >
                    {activeTabHeader.icon}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h1 className="text-base sm:text-lg font-semibold leading-snug break-words">
                      {activeTabHeader.title}
                    </h1>
                    <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] leading-snug break-words">
                      {getThaiFullDate(selectedDateObj, state.language)}
                    </div>
                  </div>
                </div>

                <div
                  data-tour="planner-tabs"
                  data-no-elderly-wrap="true"
                  className="flex items-center justify-between gap-1 p-1 rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 w-full lg:w-auto max-w-full shrink-0"
                >
                  {primaryTabs.map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      data-senior-keep-size="true"
                      onClick={tab.onClick}
                      aria-label={tab.label}
                      title={tab.label}
                      aria-pressed={tab.active}
                      className={`min-h-[42px] rounded-xl text-[13px] font-semibold flex items-center justify-center transition-all whitespace-nowrap ${
                        minimalMode
                          ? tab.active
                            ? `flex-1 min-w-[44px] px-2 ${tab.activeClass}`
                            : 'flex-1 min-w-[44px] px-2 text-[#4A5951] dark:text-[#B3C0B8] hover:text-[#1A2620] dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.06]'
                          : tab.active
                          ? `flex-1 min-w-0 px-3 gap-1.5 ${tab.activeClass}`
                          : 'min-w-[44px] sm:min-w-[48px] px-2.5 shrink-0 text-[#4A5951] dark:text-[#B3C0B8] hover:text-[#1A2620] dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.06]'
                      }`}
                    >
                      {tab.icon}
                      {tab.active && !minimalMode && <span className="truncate">{tab.label}</span>}
                    </button>
                  ))}
                </div>
              </div>

        {/* Tier 2: Contextual Control Bar (Timeline Timeframe Dropdown + List / Diary Toggle) */}
        {isTimelineTab && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-black/6 dark:border-white/8 min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 min-w-0">
              <div className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => setCalendarMenuOpen((v) => !v)}
                  aria-expanded={calendarMenuOpen}
                  aria-label={isEn ? 'Select timeframe' : 'เลือกมุมมองช่วงเวลา'}
                  className="min-h-[36px] px-3 rounded-xl text-xs font-semibold flex items-center gap-1.5 bg-[#FAF8F4] dark:bg-white/5 border border-black/10 dark:border-white/12 hover:border-[#2F6B4F] transition-colors whitespace-nowrap"
                >
                  <CalendarDays className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                  <span>{calendarViewLabel}</span>
                  <ChevronDown className="w-3.5 h-3.5 opacity-70 shrink-0" />
                </button>

                {calendarMenuOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-30"
                      onClick={() => setCalendarMenuOpen(false)}
                      aria-hidden="true"
                    />
                    <div className="absolute left-0 mt-1.5 w-44 rounded-2xl bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/15 shadow-xl p-1.5 z-40 space-y-0.5">
                      {(
                        [
                          { id: 'day', labelTh: 'รายวัน (หลัก)', labelEn: 'Daily View' },
                          { id: 'week', labelTh: 'รายสัปดาห์', labelEn: 'Weekly View' },
                          { id: 'month', labelTh: 'รายเดือน', labelEn: 'Monthly Calendar' },
                          { id: 'year', labelTh: 'รายปี', labelEn: 'Yearly Overview' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            selectTimelineHorizon(opt.id);
                            setCalendarMenuOpen(false);
                          }}
                          className={`w-full min-h-[38px] px-3 rounded-xl text-xs font-medium text-left flex items-center justify-between transition-colors ${
                            horizon === opt.id
                              ? 'bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D]'
                              : 'hover:bg-black/5 dark:hover:bg-white/5'
                          }`}
                        >
                          <span>{isEn ? opt.labelEn : opt.labelTh}</span>
                          {horizon === opt.id && <Check className="w-3.5 h-3.5" />}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>

              {selectedDate !== todayKey && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedDate(todayKey);
                    selectTimelineHorizon('day');
                  }}
                  className="min-h-[36px] px-2.5 rounded-xl border border-[#2F6B4F]/35 text-[#2F6B4F] dark:text-[#7AC49D] text-xs font-medium hover:bg-[#2F6B4F]/10 whitespace-nowrap shrink-0"
                >
                  {isEn ? 'Today' : 'กลับวันนี้'}
                </button>
              )}

              {dayExpenseTotal > 0 && horizon === 'day' && (
                <button
                  type="button"
                  onClick={() => setHorizon('finance')}
                  className="inline-flex items-center gap-1 min-h-[34px] px-2.5 rounded-xl bg-[#FCF5FA] dark:bg-[#221720] border border-[#E4C2DA]/70 dark:border-[#A86296]/30 text-[11px] font-mono-num font-semibold text-[#8E4A7D] dark:text-[#DFA0CE] whitespace-nowrap shrink-0"
                >
                  <Wallet className="w-3 h-3 shrink-0" />
                  <span>
                    -฿
                    {state.privacy.hideFinancialAmounts
                      ? '•••'
                      : dayExpenseTotal.toLocaleString(isEn ? 'en-US' : 'th-TH')}
                  </span>
                </button>
              )}
            </div>

            {/* List vs Scrapbook Diary Switcher (Right inside Tier 2) */}
            {horizon === 'day' && (
              <div className="inline-flex items-center p-0.5 rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 shrink-0">
                <button
                  type="button"
                  data-minimal-icon-only="true"
                  aria-label={isEn ? 'List view' : 'มุมมองรายการ'}
                  title={isEn ? 'List view' : 'มุมมองรายการ'}
                  onClick={() => setDayDisplayMode('list')}
                  className={`min-h-[34px] px-2.5 sm:px-3 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                    dayDisplayMode === 'list'
                      ? 'bg-[#1A2620] text-white dark:bg-[#EDF2EE] dark:text-[#101714]'
                      : 'text-[#5E6B63] dark:text-[#98A69D]'
                  }`}
                >
                  <List className="w-3.5 h-3.5 shrink-0" />
                  <span>{isEn ? 'List' : 'รายการ'}</span>
                </button>
                <button
                  type="button"
                  data-minimal-icon-only="true"
                  aria-label={isEn ? 'Journal Card view' : 'มุมมองหน้าไดอารี่'}
                  title={isEn ? 'Journal Card view' : 'มุมมองหน้าไดอารี่'}
                  onClick={() => setDayDisplayMode('diary')}
                  className={`min-h-[34px] px-2.5 sm:px-3 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                    dayDisplayMode === 'diary'
                      ? 'bg-[#C4557A] text-white'
                      : 'text-[#5E6B63] dark:text-[#98A69D]'
                  }`}
                >
                  <BookHeart className="w-3.5 h-3.5 shrink-0" />
                  <span>{isEn ? 'Journal Card' : 'หน้าไดอารี่'}</span>
                </button>
              </div>
            )}
          </div>
        )}
      </section>
          );
        })()
      )}

      {syncMessage && (
        <div className="p-3.5 rounded-2xl bg-[#2F6B4F]/10 text-[#2F6B4F] dark:text-[#7AC49D] text-sm font-medium">
          {syncMessage}
        </div>
      )}

      {/* Horizontal 7-Day Date Strip (Day View) */}
      {horizon === 'day' && (
        <div
          data-senior-week-strip="true"
          data-no-elderly-wrap="true"
          className="flex items-center gap-1 sm:gap-2 min-w-0"
        >
          <button
            type="button"
            data-elderly-compact="true"
            onClick={() => shiftDate(-1)}
            aria-label={isEn ? 'Previous day' : 'วันก่อนหน้า'}
            className="min-h-[44px] w-9 sm:w-11 rounded-xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 flex items-center justify-center shrink-0"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <div
            data-senior-week-grid="true"
            className="grid grid-cols-7 gap-1 sm:gap-1.5 flex-1 min-w-0"
          >
            {weekDates.map((wd) => {
              const active = wd.key === selectedDate;
              const isToday = wd.key === todayKey;
              return (
                <button
                  key={wd.key}
                  type="button"
                  data-elderly-compact="true"
                  onClick={() => setSelectedDate(wd.key)}
                  className={`min-h-[52px] min-w-0 rounded-xl sm:rounded-2xl flex flex-col items-center justify-center text-xs transition-colors ${
                    active
                      ? 'bg-[#1A2620] text-white dark:bg-[#EDF2EE] dark:text-[#101714]'
                      : isToday
                      ? 'bg-[#2F6B4F]/10 text-[#2F6B4F] dark:text-[#7AC49D] border border-[#2F6B4F]/30'
                      : 'bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10'
                  }`}
                >
                  <span data-senior-keep-size="true" className="text-[10px] opacity-75">
                    {wd.dayShort}
                  </span>
                  <span
                    data-senior-keep-size="true"
                    className="text-xs sm:text-sm font-mono-num font-semibold mt-0.5"
                  >
                    {wd.dayNum}
                  </span>
                </button>
              );
            })}
          </div>
          <button
            type="button"
            data-elderly-compact="true"
            onClick={() => shiftDate(1)}
            aria-label={isEn ? 'Next day' : 'วันถัดไป'}
            className="min-h-[44px] w-9 sm:w-11 rounded-xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 flex items-center justify-center shrink-0"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* WEEK VIEW */}
      {horizon === 'week' && (
        <div className="space-y-3">
          <div className="px-1 flex flex-wrap items-center justify-between gap-2">
            <DismissibleHint
              storageKey="cattery_hint_planner_week_hold"
              dismissLabel={isEn ? 'Dismiss hint' : 'ปิดคำแนะนำ'}
              className="flex-1 min-w-0"
              text={
                isEn
                  ? 'Hold any day card to quick-add'
                  : 'กดค้างที่การ์ดวันที่เพื่อเพิ่มรายการ'
              }
            />
            <div className="flex items-center gap-2.5 text-[11px] shrink-0">
              <span className="inline-flex items-center gap-1 text-[#145D5D] dark:text-[#7CD0CE]">
                <span className="w-2 h-2 rounded-full bg-[#1F7A7A]" />
                {isEn ? 'Appointments' : 'นัดหมาย'}
              </span>
              <span className="inline-flex items-center gap-1 text-[#2F6B4F] dark:text-[#86CFA9]">
                <span className="w-2 h-2 rounded-full bg-[#2F6B4F]" />
                {isEn ? 'Tasks' : 'งานที่ต้องทำ'}
              </span>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3">
            {weekDates.map((wd) => {
              const entries = state.bujoEntries.filter((e) => doesEntryOccurOnDate(e, wd.key));
              const events = visibleCalendarEvents.filter((e) => e.date === wd.key);
              const eventEntries = entries.filter((e) => e.type === 'event');
              const taskEntries = entries
                .filter((e) => e.type === 'priority' || e.type === 'task')
                .sort((a, b) => {
                  const aDone = isEntryDoneOnDate(a, wd.key);
                  const bDone = isEntryDoneOnDate(b, wd.key);
                  // Open tasks & priorities first
                  if (aDone !== bDone) return aDone ? 1 : -1;
                  if ((a.type === 'priority') !== (b.type === 'priority')) return a.type === 'priority' ? -1 : 1;
                  return 0;
                });
              const generalEntries = entries.filter(
                (e) => e.type !== 'event' && e.type !== 'priority' && e.type !== 'task'
              );
              const hasTopHighlights =
                events.length > 0 || eventEntries.length > 0 || taskEntries.length > 0;
              const isTodayCard = wd.key === todayKey;

              return (
                <LongPressCard
                  key={wd.key}
                  onLongPress={() => openQuickAddForDate(wd.key)}
                  className={`bg-white dark:bg-[#17211C] border rounded-2xl p-3.5 space-y-2 select-none ${
                    isTodayCard
                      ? 'border-[#2F6B4F]/45 ring-1 ring-[#2F6B4F]/15'
                      : 'border-black/8 dark:border-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 pb-2 border-b border-black/6 dark:border-white/8">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedDate(wd.key);
                        setHorizon('day');
                      }}
                      className="text-left flex items-center gap-1.5 min-w-0 flex-1"
                    >
                      <span
                        className={`text-sm font-semibold ${
                          isTodayCard ? 'text-[#2F6B4F] dark:text-[#7AC49D]' : ''
                        }`}
                      >
                        {wd.dayShort} {wd.dayNum}
                      </span>
                      <span className="text-xs font-mono-num text-[#5E6B63]">
                        ({entries.length + events.length})
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openQuickAddForDate(wd.key)}
                      aria-label={isEn ? `Add entry for ${wd.key}` : `เพิ่มรายการวันที่ ${wd.dayNum}`}
                      className="w-7 h-7 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-[#2F6B4F] dark:text-[#7AC49D] flex items-center justify-center shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="space-y-1.5 text-xs">
                    {/* 1. Appointments / Calendar Events (Top Priority Highlight Strip) */}
                    {events.map((ev) => (
                      <div
                        key={ev.id}
                        className="px-2 py-1 rounded-r-lg border-l-2 border-[#1F7A7A] bg-[#EAF7F7] dark:bg-[#132929] text-[#145D5D] dark:text-[#86DBD8] font-medium truncate"
                        title={`${ev.startTime} ${ev.title}`}
                      >
                        📅 {ev.startTime ? `${ev.startTime} ` : ''}
                        {ev.title}
                      </div>
                    ))}
                    {eventEntries.map((en) => (
                      <div
                        key={en.id}
                        className={`px-2 py-1 rounded-r-lg border-l-2 border-[#1F7A7A] bg-[#EAF7F7] dark:bg-[#132929] text-[#145D5D] dark:text-[#86DBD8] font-medium truncate ${
                          en.status === 'done' ? 'line-through opacity-55' : ''
                        }`}
                        title={en.content}
                      >
                        📅 {en.time ? `${en.time} ` : ''}
                        {en.content}
                      </div>
                    ))}

                    {/* 2. Tasks & Priority Items (Actionable Highlight Strip with Unified Swipe) */}
                    {taskEntries.map((en) => {
                      const isPriority = en.type === 'priority';
                      const doneOnDay = isEntryDoneOnDate(en, wd.key);
                      const nextDayKey = (() => {
                        const d = new Date(`${wd.key}T00:00:00`);
                        d.setDate(d.getDate() + 1);
                        return formatLocalDateKey(d);
                      })();
                      const rowEl = (
                        <div
                          className={`px-2 py-1 rounded-r-lg border-l-2 truncate font-medium ${
                            doneOnDay
                              ? 'border-black/15 dark:border-white/15 bg-black/[0.03] dark:bg-white/[0.04] text-[#5E6B63] dark:text-[#98A69D] line-through opacity-65'
                              : isPriority
                              ? 'border-[#C44D6D] bg-[#FFF3F6] dark:bg-[#29171E] text-[#9E2B4B] dark:text-[#F29BB2]'
                              : 'border-[#2F6B4F] bg-[#EEF6F0] dark:bg-[#15281E] text-[#1E523A] dark:text-[#8CD4AE]'
                          }`}
                          title={en.content}
                        >
                          {doneOnDay ? '✓ ' : isPriority ? '★ ' : '• '}
                          {en.content}
                        </div>
                      );
                      if (doneOnDay) {
                        return <React.Fragment key={en.id}>{rowEl}</React.Fragment>;
                      }
                      return (
                        <UnifiedSwipeCard
                          key={en.id}
                          language={state.language}
                          roundedClass="rounded-lg"
                          snoozeLabel={isEn ? 'Tomorrow ➡️' : 'เลื่อนไปพรุ่งนี้ ➡️'}
                          completeLabel={isEn ? '⬅️ Done' : '⬅️ ทำเสร็จแล้ว'}
                          onSnoozeTomorrow={() => {
                            if (onRescheduleBuJoEntry) {
                              onRescheduleBuJoEntry(en.id, nextDayKey);
                            } else {
                              onUpdateBuJoStatus(en.id, 'migrated', nextDayKey);
                            }
                            onActionToast?.(
                              isEn ? 'Moved to next day' : 'เลื่อนไปวันถัดไปแล้ว',
                              en.content
                            );
                          }}
                          onComplete={() => {
                            onUpdateBuJoStatus(en.id, 'done', undefined, wd.key);
                            onActionToast?.(
                              isEn ? 'Task completed!' : 'ทำเสร็จแล้ว!',
                              en.content
                            );
                          }}
                        >
                          {rowEl}
                        </UnifiedSwipeCard>
                      );
                    })}

                    {/* 3. General Notes, Dreams, Meals, Ideas (Cleanly Below) */}
                    {generalEntries.length > 0 && (
                      <div
                        className={`space-y-1 ${
                          hasTopHighlights ? 'pt-1.5 border-t border-black/6 dark:border-white/8' : ''
                        }`}
                      >
                        {generalEntries.map((en) => {
                          const grp = JOURNAL_CATEGORY_THEMES[getJournalCategoryGroup(en)];
                          return (
                            <div
                              key={en.id}
                              className={`px-1 truncate text-[11px] text-[#5E6B63] dark:text-[#98A69D] ${
                                en.status === 'done' ? 'line-through opacity-50' : ''
                              }`}
                              title={en.content}
                            >
                              {grp.emoji} {en.content}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {entries.length === 0 && events.length === 0 && (
                      <p className="text-[#536159] italic">
                        {isEn ? 'Free · hold to add' : 'ว่าง · กดค้างเพื่อเพิ่ม'}
                      </p>
                    )}
                  </div>
                </LongPressCard>
              );
            })}
          </div>
        </div>
      )}

      {/* MONTH VIEW */}
      {horizon === 'month' && (
        <div className="space-y-5">
          <div className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <h2 className="text-base font-semibold">
                  {selectedDateObj.toLocaleDateString(isEn ? 'en-US' : 'th-TH', {
                    month: 'long',
                    year: 'numeric',
                  })}
                </h2>
                <DismissibleHint
                  storageKey="cattery_hint_planner_month_hold"
                  dismissLabel={isEn ? 'Dismiss hint' : 'ปิดคำแนะนำ'}
                  className="mt-0.5"
                  text={
                    isEn
                      ? 'Tap to view · Hold date to add'
                      : 'แตะดูรายการ · กดค้างวันที่เพื่อเพิ่ม'
                  }
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const d = new Date(selectedDateObj);
                    d.setMonth(d.getMonth() - 1);
                    setSelectedDate(formatLocalDateKey(d));
                  }}
                  aria-label={isEn ? 'Previous month' : 'เดือนก่อนหน้า'}
                  className="min-h-[40px] min-w-[40px] rounded-xl border border-black/10 dark:border-white/10 flex items-center justify-center"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const d = new Date(selectedDateObj);
                    d.setMonth(d.getMonth() + 1);
                    setSelectedDate(formatLocalDateKey(d));
                  }}
                  aria-label={isEn ? 'Next month' : 'เดือนถัดไป'}
                  className="min-h-[40px] min-w-[40px] rounded-xl border border-black/10 dark:border-white/10 flex items-center justify-center"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="grid grid-cols-7 gap-1 text-center text-xs text-[#5E6B63] mb-2">
              {(isEn
                ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
                : ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส']
              ).map((d) => (
                <div key={d}>{d}</div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {monthCells.map((cell, idx) => {
                if (!cell) return <div key={`empty-${idx}`} />;
                const cellEntries = state.bujoEntries.filter((e) => doesEntryOccurOnDate(e, cell));
                const familyCellEventsCount =
                  familyRoom && shareFamilyCalList
                    ? (familyRoom.sharedCalendarItems || []).filter((e) => e.date === cell).length
                    : 0;
                const eventsCount =
                  visibleCalendarEvents.filter((e) => e.date === cell).length +
                  cellEntries.filter((e) => e.type === 'event').length +
                  familyCellEventsCount;
                const count =
                  cellEntries.length +
                  visibleCalendarEvents.filter((e) => e.date === cell).length +
                  familyCellEventsCount;
                const cellMood = state.dailyLogs[cell]?.moodScore;
                const moodMeta = cellMood ? MOOD_META[cellMood] : null;
                const active = cell === selectedDate;
                return (
                  <LongPressCard
                    key={cell}
                    onLongPress={() => openQuickAddForDate(cell)}
                    className="select-none"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedDate(cell);
                        setHorizon('day');
                      }}
                      title={
                        moodMeta
                          ? `${cell} · ${moodMeta.labelTh} (${isEn ? 'Hold to add' : 'กดค้างเพื่อเพิ่มรายการ'})`
                          : `${cell} (${isEn ? 'Hold to add' : 'กดค้างเพื่อเพิ่มรายการ'})`
                      }
                      className={`w-full min-h-[66px] rounded-xl p-1.5 flex flex-col items-center justify-between text-xs transition-colors border ${
                        active
                          ? 'bg-[#2F6B4F] text-white border-[#2F6B4F]'
                          : familyCellEventsCount > 0
                          ? 'bg-[#FFFBF2] dark:bg-[#221D13]/70 hover:bg-amber-50 dark:hover:bg-amber-900/20 border-amber-400/50'
                          : 'bg-[#FAF8F4] dark:bg-white/5 hover:bg-black/5 border-transparent'
                      }`}
                    >
                      <span className="font-mono-num font-medium text-[11px] inline-flex items-center gap-0.5">
                        {Number(cell.slice(8))}
                        {familyCellEventsCount > 0 && (
                          <span className="text-[10px]" aria-label={isEn ? 'Family event' : 'นัดครอบครัว'}>
                            🏠
                          </span>
                        )}
                      </span>
                      {moodMeta ? (
                        <span
                          className="w-7 h-7 rounded-full border-2 flex items-center justify-center text-sm leading-none"
                          style={{
                            borderColor: moodMeta.colorHex,
                            backgroundColor: active
                              ? 'rgba(255,255,255,0.92)'
                              : `${moodMeta.colorHex}26`,
                          }}
                          aria-label={isEn ? moodMeta.labelEn : moodMeta.labelTh}
                        >
                          {moodMeta.emoji}
                        </span>
                      ) : (
                        <span className="w-5 h-5 rounded-full border border-dashed border-black/15 dark:border-white/15" />
                      )}
                      <span
                        className={`text-[10px] font-mono-num truncate max-w-full ${
                          active
                            ? 'text-white/90'
                            : familyCellEventsCount > 0
                            ? 'text-amber-700 dark:text-amber-300 font-semibold'
                            : eventsCount > 0
                            ? 'text-[#1F7A7A] dark:text-[#7CD0CE] font-semibold'
                            : 'opacity-80'
                        }`}
                      >
                        {eventsCount > 0
                          ? isEn
                            ? `${eventsCount} appt`
                            : `นัด ${eventsCount}`
                          : count > 0
                          ? `${count} ${isEn ? 'items' : 'รายการ'}`
                          : '—'}
                      </span>
                    </button>
                  </LongPressCard>
                );
              })}
            </div>

            {/* Monthly Mood Color Summary Strip */}
            {(() => {
              const monthPrefix = `${selectedDateObj.getFullYear()}-${String(
                selectedDateObj.getMonth() + 1
              ).padStart(2, '0')}`;
              const counts: Record<1 | 2 | 3 | 4 | 5, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
              let total = 0;
              Object.entries(state.dailyLogs).forEach(([k, log]) => {
                if (k.startsWith(monthPrefix) && log.moodScore) {
                  counts[log.moodScore] += 1;
                  total += 1;
                }
              });
              return (
                <div className="mt-4 pt-3 border-t border-black/6 dark:border-white/8 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium min-w-0 flex-1 break-words">
                      {isEn ? 'Monthly Mood Overview' : 'ปฏิทินสีอารมณ์ประจำเดือน'}
                    </span>
                    <span className="font-mono-num text-[11px] text-[#5E6B63] dark:text-[#98A69D] whitespace-nowrap shrink-0">
                      {isEn ? `${total} days logged` : `บันทึกแล้ว ${total} วัน`}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-3 text-xs text-[#5E6B63] dark:text-[#98A69D]">
                    {MOOD_LEVELS.map((meta) => {
                      const score = meta.score;
                      return (
                        <div key={score} className="inline-flex items-center gap-1.5">
                          <span aria-hidden="true">{meta.emoji}</span>
                          <span>{isEn ? meta.shortEn : meta.shortTh}</span>
                          <span className="font-mono-num font-semibold text-[#1A2620] dark:text-[#EDF2EE]">
                            {counts[score]}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })()}

            {/* Integrated Family Shared Calendar Section */}
            {familyRoom && shareFamilyCalList ? (
              <div className="mt-4 pt-4 border-t border-amber-400/30 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-800 dark:text-amber-300 text-[11px] font-bold shrink-0">
                      🏠 {isEn ? 'Shared' : 'ส่วนกลาง'}
                    </span>
                    <h3 className="text-sm font-semibold leading-snug break-words">
                      {isEn
                        ? `Family Calendar · ${familyRoom.roomName}`
                        : `นัดหมายครอบครัว · ${familyRoom.roomName}`}
                    </h3>
                  </div>
                  {onOpenFamilyManage && (
                    <button
                      type="button"
                      onClick={onOpenFamilyManage}
                      className="min-h-[30px] px-2.5 rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/10 dark:border-white/12 text-[11px] font-medium inline-flex items-center gap-1 hover:border-[#2F6B4F] whitespace-nowrap shrink-0"
                    >
                      <Settings className="w-3 h-3" />
                      <span>{isEn ? 'Manage Family Space' : 'จัดการบ้านครอบครัว'}</span>
                    </button>
                  )}
                </div>

                {onAddFamilyCalendarItem && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!famCalTitle.trim()) return;
                      const targetDate = famCalDate || selectedDate;
                      await onAddFamilyCalendarItem({
                        title: famCalTitle.trim(),
                        date: targetDate,
                        time: famCalTime || undefined,
                      });
                      setFamCalTitle('');
                    }}
                    className="grid grid-cols-1 sm:grid-cols-[1fr_auto_auto_auto] gap-2"
                  >
                    <input
                      type="text"
                      value={famCalTitle}
                      onChange={(e) => setFamCalTitle(e.target.value)}
                      placeholder={
                        isEn
                          ? 'Add shared family event (e.g., Dinner at mom’s)...'
                          : 'เพิ่มนัดครอบครัว เช่น กินข้าวบ้านแม่, พาแมวหาหมอ...'
                      }
                      className="min-h-[38px] px-3 rounded-xl bg-[#FFFBF2] dark:bg-[#101714] border border-amber-400/40 text-xs sm:text-sm"
                    />
                    <input
                      type="date"
                      value={famCalDate || selectedDate}
                      onChange={(e) => setFamCalDate(e.target.value)}
                      className="min-h-[38px] px-2.5 rounded-xl bg-[#FAF8F4] dark:bg-[#101714] border border-black/10 dark:border-white/12 text-xs font-mono-num"
                    />
                    <TimePickerInput
                      value={famCalTime}
                      language={state.language}
                      onChange={(val) => setFamCalTime(val)}
                      ariaLabel={isEn ? 'Event time' : 'เวลานัดหมาย'}
                      className="min-h-[38px] px-2.5 rounded-xl bg-[#FAF8F4] dark:bg-[#101714] border border-black/10 dark:border-white/12 text-xs font-mono-num"
                    />
                    <button
                      type="submit"
                      className="min-h-[38px] px-3.5 rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs font-semibold whitespace-nowrap"
                    >
                      + {isEn ? 'Add' : 'เพิ่มนัด'}
                    </button>
                  </form>
                )}

                {(familyRoom.sharedCalendarItems || []).length === 0 ? (
                  <p className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
                    {isEn
                      ? 'No shared family events yet. Add one above so everyone sees it.'
                      : 'ยังไม่มีนัดหมายครอบครัวส่วนกลาง เพิ่มด้านบนเพื่อให้ทุกคนในบ้านเห็นพร้อมกัน'}
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {(familyRoom.sharedCalendarItems || []).slice(0, 6).map((ev) => (
                      <div
                        key={ev.id}
                        className="rounded-xl bg-[#FFFBF2] dark:bg-[#221D13]/70 border border-amber-400/40 px-3 py-2 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-800 dark:text-amber-300 text-[10px] font-bold shrink-0">
                              🏠 {isEn ? 'Shared' : 'ส่วนกลาง'}
                            </span>
                            <span className="text-xs sm:text-sm font-medium break-words">
                              {ev.title}
                            </span>
                          </div>
                          <div className="text-[11px] font-mono-num text-[#5E6B63] dark:text-[#98A69D] mt-0.5">
                            {ev.date}
                            {ev.time ? ` · ${ev.time}` : ''} · {ev.addedByName}
                          </div>
                        </div>
                        {onDeleteFamilyCalendarItem && (
                          <button
                            type="button"
                            onClick={() => void onDeleteFamilyCalendarItem(ev.id)}
                            aria-label={isEn ? 'Delete family event' : 'ลบนัดครอบครัว'}
                            className="p-1.5 rounded-lg text-[#5E6B63] hover:text-rose-600 hover:bg-rose-500/10 shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : !familyRoom && onOpenFamilyManage ? (
              <div className="mt-4 pt-3 border-t border-black/6 dark:border-white/8 flex flex-wrap items-center justify-between gap-2 text-xs text-[#5E6B63] dark:text-[#98A69D]">
                <span>
                  🏠 {isEn ? 'Want a shared Family Calendar here?' : 'อยากมีปฏิทินนัดหมายครอบครัวส่วนกลางที่นี่ไหม?'}
                </span>
                <button
                  type="button"
                  onClick={onOpenFamilyManage}
                  className="px-2.5 py-1 rounded-lg bg-[#2F6B4F]/10 text-[#2F6B4F] dark:text-[#7AC49D] font-semibold hover:bg-[#2F6B4F]/18 whitespace-nowrap"
                >
                  ⚙️ {isEn ? 'Manage Family Space' : 'จัดการบ้านครอบครัว'}
                </button>
              </div>
            ) : null}
          </div>

          {/* Weekly Planning Summary Cards below Monthly Calendar (Focused on Appointments & Tasks) */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-semibold">
                {isEn ? 'Weekly Summary' : 'สรุปรายสัปดาห์ของเดือนนี้'}
              </h3>
              <DismissibleHint
                storageKey="cattery_hint_planner_week_summary"
                dismissLabel={isEn ? 'Dismiss hint' : 'ปิดคำแนะนำ'}
                text={isEn ? 'Tap a week card for details' : 'แตะการ์ดดูรายละเอียดรายสัปดาห์'}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {monthWeeks.map((w) => (
                <button
                  key={w.weekNum}
                  type="button"
                  onClick={() => {
                    setSelectedDate(w.firstDate);
                    setHorizon('week');
                  }}
                  className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-2xl p-4 text-left space-y-2 hover:border-[#2F6B4F] transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold min-w-0 flex-1 break-words">
                      {isEn ? `Week ${w.weekNum}` : `สัปดาห์ที่ ${w.weekNum}`}
                    </span>
                    <span className="text-xs font-mono-num text-[#5E6B63] dark:text-[#98A69D] whitespace-nowrap shrink-0">
                      {w.rangeLabel}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 pt-1.5 border-t border-black/6 dark:border-white/8 text-center">
                    <div>
                      <div className="text-[11px] text-[#1F7A7A] dark:text-[#7CD0CE]">
                        {isEn ? 'Appointments' : 'นัดหมาย'}
                      </div>
                      <div className="text-sm font-mono-num font-semibold text-[#1F7A7A] dark:text-[#7CD0CE]">
                        {w.eventsCount}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-[#2F6B4F] dark:text-[#7AC49D]">
                        {isEn ? 'Tasks' : 'งานที่ทำ'}
                      </div>
                      <div className="text-sm font-mono-num font-semibold text-[#2F6B4F] dark:text-[#7AC49D]">
                        {w.taskDone}/{w.taskTotal}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                        {isEn ? 'Entries' : 'บันทึกทั้งหมด'}
                      </div>
                      <div className="text-sm font-mono-num font-semibold">
                        {w.entriesCount}
                      </div>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* YEAR VIEW (Focused on Appointments, Tasks & Goals — No Cat Food) */}
      {horizon === 'year' && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {Array.from({ length: 12 }, (_, mIdx) => {
            const year = selectedDateObj.getFullYear();
            const monthKey = `${year}-${String(mIdx + 1).padStart(2, '0')}`;
            const monthLabel = new Date(year, mIdx, 1).toLocaleDateString(
              isEn ? 'en-US' : 'th-TH',
              { month: 'long' }
            );
            const mGoals = state.goals.filter((g) => g.targetDate.startsWith(monthKey));
            const mEntries = state.bujoEntries.filter((e) => e.date.startsWith(monthKey));
            const mEventsCount =
              visibleCalendarEvents.filter((e) => e.date.startsWith(monthKey)).length +
              mEntries.filter((e) => e.type === 'event').length;
            const mTasks = mEntries.filter((e) => e.type === 'task' || e.type === 'priority');
            const mTasksDone = mTasks.filter((e) => e.status === 'done').length;

            return (
              <button
                key={monthKey}
                type="button"
                onClick={() => {
                  setSelectedDate(`${monthKey}-01`);
                  setHorizon('month');
                }}
                className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-2xl p-4 text-left space-y-1.5 hover:border-[#2F6B4F] transition-colors"
              >
                <div className="text-base font-semibold">{monthLabel}</div>
                <div className="text-xs text-[#1F7A7A] dark:text-[#7CD0CE] font-mono-num font-medium">
                  {isEn ? `${mEventsCount} appointments` : `นัดหมาย ${mEventsCount} รายการ`}
                </div>
                <div className="text-xs text-[#5E6B63] dark:text-[#98A69D] font-mono-num">
                  {isEn
                    ? `Tasks ${mTasksDone}/${mTasks.length} · ${mGoals.length} goals due`
                    : `งาน ${mTasksDone}/${mTasks.length} · เป้าหมาย ${mGoals.length}`}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* SMART JOURNAL ARCHIVE / TO-DO / SHOPPING WORKSPACE */}
      {horizon === 'notes' && (
        <div className="space-y-4">
          <NotionNotesWorkspace
            directFeatureMode={Boolean(
              directView &&
                (directView.id === 'shopping' || directView.id === 'todo')
            )}
            entries={state.bujoEntries}
            folders={state.customFolders}
            availableTags={state.customTags || DEFAULT_JOURNAL_TAGS}
            transactions={state.transactions}
            hideFinancialAmounts={state.privacy.hideFinancialAmounts}
            onOpenFinance={() => setHorizon('finance')}
            language={state.language}
            initialQuery={notesInitialQuery}
            initialFolder={notesInitialFolder}
            initialFolderNonce={notesInitialFolderNonce}
            todoList={state.todoList || []}
            onAddTodoItem={onAddTodoItem}
            onUpdateTodoItem={onUpdateTodoItem}
            onToggleTodoItem={onToggleTodoItem}
            onDeleteTodoItem={onDeleteTodoItem}
            onClearCompletedTodos={onClearCompletedTodos}
            shoppingList={state.shoppingList || []}
            onAddShoppingItem={onAddShoppingItem}
            onUpdateShoppingItem={onUpdateShoppingItem}
            onToggleShoppingItem={onToggleShoppingItem}
            onDeleteShoppingItem={onDeleteShoppingItem}
            onClearCheckedShoppingItems={onClearCheckedShoppingItems}
            familyRoom={shareFamilyCalList ? familyRoom : null}
            onAddFamilyHouseItem={onAddFamilyHouseItem}
            onToggleFamilyHouseItem={onToggleFamilyHouseItem}
            onDeleteFamilyHouseItem={onDeleteFamilyHouseItem}
            onOpenFamilyManage={onOpenFamilyManage}
            onAddEntry={onAddBuJoEntry}
            onUpdateEntry={onUpdateBuJoEntry}
            onToggleEntryDone={(id, nextDone) => onUpdateBuJoStatus(id, nextDone ? 'done' : 'open')}
            folderDatabases={state.folderDatabases}
            onUpdateFolderDatabase={onUpdateFolderDatabase}
            onAddFolder={onAddCustomFolder}
            onDeleteFolder={onDeleteCustomFolder}
            onAddTag={onAddCustomTag}
            onDeleteEntry={onDeleteBuJoEntry}
            onJumpToDate={(dateKey) => {
              setSelectedDate(dateKey);
              selectTimelineHorizon('day');
            }}
            onActiveTipChange={setActiveNotesTipId}
            isPro={isPro}
            onRequestPro={onRequestPro}
            onActionToast={onActionToast}
          />
        </div>
      )}

      {/* INCOME & EXPENSE LEDGER WORKSPACE */}
      {horizon === 'finance' && (
        <div className="space-y-4">
          <PlannerLedgerWorkspace
            transactions={state.transactions}
            goals={state.goals}
            cats={state.cats}
            budgetSettings={state.budgetSettings}
            selectedDate={selectedDate}
            hideAmounts={state.privacy.hideFinancialAmounts}
            language={state.language}
            onSelectDate={setSelectedDate}
            onAddTransaction={onAddTransaction}
            onUpdateTransaction={onUpdateTransaction}
            onDeleteTransaction={onDeleteTransaction}
            onUpdateBudgetSettings={onUpdateBudgetSettings}
            onCreateBudgetGoal={onCreateBudgetGoal}
            onActionToast={onActionToast}
            isPro={isPro}
          />
        </div>
      )}

      {/* DEDICATED MOOD OR PERIOD TRACKER WORKSPACE */}
      {(horizon === 'mood' || horizon === 'period') && (
        <PlannerMoodWorkspace
          mode={horizon === 'period' ? 'period' : 'mood'}
          dailyLogs={state.dailyLogs}
          customActivities={state.customActivities || []}
          selectedDate={selectedDate}
          language={state.language}
          periodSettings={state.periodSettings}
          periodLogs={state.periodLogs || []}
          onSelectDate={setSelectedDate}
          onUpdateDailyLog={onUpdateDailyLog}
          onAddCustomActivity={onAddCustomActivity}
          onDeleteCustomActivity={onDeleteCustomActivity}
          onUpdatePeriodSettings={onUpdatePeriodSettings}
          onAddPeriodCycle={onAddPeriodCycle}
          onUpdatePeriodCycle={onUpdatePeriodCycle}
          onDeletePeriodCycle={onDeletePeriodCycle}
          onActionToast={onActionToast}
        />
      )}

      {/* APPOINTMENTS & RECURRING REMINDERS DIRECT WORKSPACE */}
      {horizon === 'appointments' && (
        <div className="space-y-4">
          <AppointmentsView
            entries={state.bujoEntries}
            calendarEvents={visibleCalendarEvents}
            familyCalendarItems={shareFamilyCalList ? (familyRoom?.sharedCalendarItems || []) : []}
            todayKey={todayKey}
            language={state.language}
            onEditEntry={(entry) => setEditingEntry(entry)}
            onToggleDone={(entry, occDateKey, nextDone) => {
              onUpdateBuJoStatus(entry.id, nextDone ? 'done' : 'open', undefined, occDateKey);
            }}
            onDeleteCalendarEvent={onDeleteCalendarEvent}
            onDeleteFamilyCalendarItem={
              shareFamilyCalList && onDeleteFamilyCalendarItem
                ? (itemId) => {
                    void onDeleteFamilyCalendarItem(itemId);
                  }
                : undefined
            }
            onOpenAddAppointment={onOpenAddAppointment}
          />
        </div>
      )}

      {/* ================================================================= */}
      {/* DAILY WORKSPACE: List Mode OR Cute Scrapbook Diary Mode           */}
      {/* ================================================================= */}
      {horizon === 'day' && (
        <div className="space-y-4">
          {dayDisplayMode === 'diary' ? (
            <DailyDiaryView
              selectedDate={selectedDate}
              entries={dailyJournalNotes}
              dayLog={dayLog}
              allEntries={state.bujoEntries}
              allDailyLogs={state.dailyLogs}
              healthData={state.healthData}
              healthRecord={state.healthData?.recordsByDate?.[selectedDate] || null}
              transactions={state.transactions}
              goals={state.goals}
              customActivities={state.customActivities || []}
              hideFinancialAmounts={state.privacy.hideFinancialAmounts}
              language={state.language}
              accentTheme={state.accentTheme}
              onUpdateBuJoEntry={(id, patch) => onUpdateBuJoEntry(id, patch)}
              onSaveWeatherSnapshot={(dateKey, snap) =>
                onUpdateDailyLog(dateKey, { weatherSnapshot: snap })
              }
              onSaveHealthToDiary={onSaveHealthToDiary}
              onOpenQuickNote={onOpenQuickNote}
              onEditEntry={(entry) => setEditingEntry(entry)}
              onPreviewImage={setPreviewImage}
              onActionToast={onActionToast}
              isPro={isPro}
              onRequestPro={onRequestPro}
            />
          ) : (
            <div className="space-y-4">
              {minimalMode && !customizeMode && (
                <MinimalPlannerBoard
                  state={state}
                  dateKey={selectedDate}
                  onLogGoalProgress={(goalId, amount) =>
                    onLogGoalProgress(goalId, amount, selectedDate)
                  }
                  onCompleteBuJoEntry={(id) => {
                    const entry = state.bujoEntries.find((e) => e.id === id);
                    const done = entry ? isEntryDoneOnDate(entry, selectedDate) : false;
                    onUpdateBuJoStatus(id, done ? 'open' : 'done', undefined, selectedDate);
                  }}
                  onToggleTodoItem={onToggleTodoItem}
                  onAddQuickTask={(input) =>
                    onAddBuJoEntry({
                      date: input.date,
                      type: input.type,
                      content: input.content,
                      topic: input.topic,
                      time: input.time,
                    })
                  }
                />
              )}

              {/* 1-Line Quick Capture Bar (Replaces bulky inline forms!) */}
              <div className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-2.5 sm:p-3 flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shadow-2xs">
                <div className="flex items-center gap-2 flex-1 min-w-0">
                  <Sparkles className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D] ml-1.5 shrink-0" />
                  <input
                    type="text"
                    value={quickCaptureText}
                    onChange={(e) => setQuickCaptureText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleQuickCapture('note');
                      }
                    }}
                    placeholder={
                      isEn
                        ? 'Quick jot (e.g. Coffee 85, Call Mom, Good day...)'
                        : 'จดสั้นๆ ทันที เช่น กาแฟ 85, ส่งงานบ่ายนี้, วันนี้อากาศดี...'
                    }
                    className="flex-1 min-w-0 min-h-[40px] bg-transparent px-1 text-sm focus:outline-none"
                  />
                </div>
                <div className="flex items-center gap-1.5 shrink-0 justify-end">
                  <button
                    type="button"
                    onClick={() => handleQuickCapture('note')}
                    className="min-h-[38px] px-3 rounded-xl bg-[#2F6B4F] text-white text-xs font-semibold hover:bg-[#25573F]"
                  >
                    {isEn ? 'Note' : 'บันทึก'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleQuickCapture('task')}
                    className="min-h-[38px] px-3 rounded-xl bg-[#EDF5FB] dark:bg-[#182732] text-[#1D4461] dark:text-[#8BC0E8] border border-[#C5D9E8]/70 dark:border-[#3A6D92]/40 text-xs font-semibold hover:brightness-95"
                  >
                    {isEn ? 'Task' : 'งาน'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleQuickCapture('expense')}
                    className="min-h-[38px] px-3 rounded-xl bg-[#FCF5FA] dark:bg-[#221720] text-[#8E4A7D] dark:text-[#DFA0CE] border border-[#E4C2DA]/70 dark:border-[#A86296]/35 text-xs font-semibold hover:brightness-95"
                  >
                    {isEn ? 'Expense' : 'รายจ่าย'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowDetailedComposer(true)}
                    title={isEn ? 'More details (photo, meal, reminder)' : 'เพิ่มรายละเอียด (รูป, มื้ออาหาร, แจ้งเตือน)'}
                    aria-label={isEn ? 'More details' : 'เพิ่มรายละเอียด'}
                    className="min-h-[38px] min-w-[38px] rounded-xl border border-black/10 dark:border-white/12 flex items-center justify-center text-[#5E6B63] hover:border-[#2F6B4F] hover:text-[#2F6B4F]"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Main Daily Stream (Compact Single Column Flow) */}
              <div className="flex flex-col gap-4">

            {/* PRIORITY 1: งานที่ค้าง (Pending Tasks & To-Do) */}
            {isSectionVisible('pendingTasks') && (
            <section
              style={{ order: getSectionOrder('pendingTasks') }}
              className={`rounded-3xl bg-[#F4F8FB] dark:bg-[#141E25] border border-[#C5D9E8]/75 dark:border-[#3A6D92]/35 ${
                pendingTotalCount === 0 ? 'px-4 sm:px-5 py-3' : 'p-4 sm:p-5 space-y-3'
              }`}
            >
              <div className="space-y-0.5">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm sm:text-base font-semibold text-[#1D4461] dark:text-[#8BC0E8] break-words">
                    {isEn ? '1. To-Do List & Pending Tasks' : '1. To-Do List & งานที่ค้างวันนี้'}
                  </h2>
                  <span className="text-xs font-mono-num text-[#4A6B82] dark:text-[#8FB0C9] whitespace-nowrap shrink-0">
                    {pendingTotalCount} {isEn ? 'open' : 'รายการ'}
                  </span>
                </div>
                {pendingTotalCount > 0 && (
                  <DismissibleHint
                    storageKey="cattery_hint_todo_swipe"
                    dismissLabel={isEn ? 'Dismiss hint' : 'ปิดคำแนะนำ'}
                    textClassName="text-[#4A6B82]/85 dark:text-[#8FB0C9]/85"
                    text={
                      isEn
                        ? 'Swipe right Snooze · Swipe left Done'
                        : 'ปัดขวา เลื่อน · ปัดซ้าย เสร็จแล้ว'
                    }
                  />
                )}
              </div>

              {pendingTotalCount > 0 && (
                <div className="divide-y divide-[#1D4461]/10 dark:divide-white/8">
                  {pendingTaskEntries.map((entry) => {
                    const isPriority = entry.type === 'priority';
                    const isRescheduling = reschedulePendingId === entry.id;
                    const nextMon = (() => {
                      const d = new Date(`${selectedDate}T00:00:00`);
                      const day = d.getDay();
                      d.setDate(d.getDate() + (day === 0 ? 1 : 8 - day));
                      return formatLocalDateKey(d);
                    })();
                    return (
                      <LongPressCard
                        key={entry.id}
                        onLongPress={() => setEditingEntry(entry)}
                        className="py-2 first:pt-0.5 last:pb-0.5 select-none space-y-2"
                      >
                        <UnifiedSwipeCard
                          language={state.language}
                          roundedClass="rounded-xl"
                          allowDragOnButtons
                          animateExit
                          snoozeLabel={isEn ? 'Tomorrow ➡️' : 'เลื่อนไปพรุ่งนี้ ➡️'}
                          completeLabel={isEn ? '⬅️ Done' : '⬅️ ทำเสร็จแล้ว'}
                          onSnoozeTomorrow={() => {
                            if (onRescheduleBuJoEntry) {
                              onRescheduleBuJoEntry(entry.id, tomorrowKey);
                            } else {
                              onUpdateBuJoStatus(entry.id, 'migrated', tomorrowKey);
                            }
                            setReschedulePendingId(null);
                            onActionToast?.(
                              isEn ? 'Moved to tomorrow' : 'เลื่อนไปวันพรุ่งนี้แล้ว',
                              entry.content
                            );
                          }}
                          onComplete={() => {
                            onUpdateBuJoStatus(entry.id, 'done', undefined, selectedDate);
                            onActionToast?.(
                              isEn ? 'Task completed!' : 'ทำเสร็จแล้ว!',
                              entry.content
                            );
                          }}
                        >
                        <div className="flex items-start gap-2 bg-[#F4F8FB] dark:bg-[#141E25] py-0.5">
                          <button
                            type="button"
                            onClick={() => onUpdateBuJoStatus(entry.id, 'done', undefined, selectedDate)}
                            className="flex-1 min-w-0 text-left flex items-start gap-3 min-h-[44px] group"
                          >
                            <span
                              className={`w-6 h-6 mt-0.5 rounded-lg border-2 flex items-center justify-center text-xs shrink-0 transition-colors ${
                                isPriority
                                  ? 'border-[#C44D6D] text-[#C44D6D] bg-[#FFF2F5] dark:bg-[#2B171D]'
                                  : 'border-[#3A6D92]/60 dark:border-[#7BB1D9]/60 bg-white dark:bg-[#101714]'
                              }`}
                            >
                              {isPriority ? '★' : ''}
                            </span>
                            <div className="min-w-0 flex-1">
                              <div
                                className={`text-sm leading-snug ${
                                  isPriority
                                    ? 'font-semibold text-[#8E2442] dark:text-[#F4A6BA]'
                                    : 'font-medium text-[#1A2620] dark:text-[#EDF2EE]'
                                }`}
                              >
                                {entry.content}
                              </div>
                              <div className="text-xs text-[#5E6B63] dark:text-[#98A69D] mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                                <span>{getFolderLabel(entry.folder || entry.topic, state.language)}</span>
                                {entry.reminderEnabled && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="font-mono-num text-[#1F7A7A] dark:text-[#7CD0CE]">
                                      🔔 {entry.reminderTime || '08:00'}
                                      {entry.remindBeforeMinutes && entry.remindBeforeMinutes > 0
                                        ? ` (${formatRemindBeforeLabel(entry.remindBeforeMinutes, state.language, true)})`
                                        : ''}
                                    </span>
                                  </>
                                )}
                                {formatRecurrenceBadge(entry, state.language) && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="text-[#2F6B4F] dark:text-[#7AC49D] font-medium">
                                      🔁 {formatRecurrenceBadge(entry, state.language)}
                                    </span>
                                  </>
                                )}
                                {entry.expenseAmount && entry.expenseAmount > 0 && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="font-mono-num text-[#8E4A7D] dark:text-[#DFA0CE]">
                                      ฿{entry.expenseAmount.toLocaleString(isEn ? 'en-US' : 'th-TH')}
                                    </span>
                                  </>
                                )}
                                {entry.tags && entry.tags.length > 0 && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="text-[#2F6B4F] dark:text-[#7AC49D]">
                                      {entry.tags
                                        .slice(0, 3)
                                        .map((tg) => `#${getTagLabel(tg, state.language)}`)
                                        .join(' ')}
                                    </span>
                                  </>
                                )}
                              </div>
                            </div>
                          </button>
                          <button
                            type="button"
                            data-no-swipe="true"
                            onClick={() => {
                              if (isRescheduling) {
                                setReschedulePendingId(null);
                              } else {
                                setReschedulePendingId(entry.id);
                                setReschedulePendingDate(tomorrowKey);
                              }
                            }}
                            title={isEn ? 'Defer to another date' : 'เลื่อนไปแสดงวันหลัง'}
                            aria-label={isEn ? 'Defer task to another date' : 'เลื่อนไปแสดงวันหลัง'}
                            className="min-h-[38px] min-w-[38px] rounded-xl text-[#4A6B82] dark:text-[#8FB0C9] hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-center shrink-0"
                          >
                            <CalendarDays className="w-4 h-4" />
                          </button>
                        </div>
                        </UnifiedSwipeCard>

                        {isRescheduling && (
                          <div className="pl-9 flex flex-wrap items-center gap-1.5 text-xs">
                            <button
                              type="button"
                              onClick={() => {
                                if (onRescheduleBuJoEntry) {
                                  onRescheduleBuJoEntry(entry.id, tomorrowKey);
                                } else {
                                  onUpdateBuJoStatus(entry.id, 'migrated', tomorrowKey);
                                }
                                setReschedulePendingId(null);
                                onActionToast?.(
                                  isEn ? 'Moved to tomorrow' : 'เลื่อนไปวันพรุ่งนี้แล้ว',
                                  entry.content
                                );
                              }}
                              className="min-h-[32px] px-2.5 rounded-lg bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/12 hover:border-[#2F6B4F]"
                            >
                              {isEn ? 'Tomorrow' : 'พรุ่งนี้'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (onRescheduleBuJoEntry) {
                                  onRescheduleBuJoEntry(entry.id, nextMon);
                                } else {
                                  onUpdateBuJoStatus(entry.id, 'migrated', nextMon);
                                }
                                setReschedulePendingId(null);
                                onActionToast?.(
                                  isEn ? 'Moved to next Monday' : 'เลื่อนไปวันจันทร์หน้าแล้ว',
                                  entry.content
                                );
                              }}
                              className="min-h-[32px] px-2.5 rounded-lg bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D] font-medium"
                            >
                              {isEn ? 'Next Mon' : 'วันจันทร์หน้า'}
                            </button>
                            <input
                              type="date"
                              value={reschedulePendingDate}
                              min={tomorrowKey}
                              onChange={(e) => setReschedulePendingDate(e.target.value)}
                              className="h-[32px] px-2 rounded-lg border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] font-mono-num text-[11px]"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                if (!reschedulePendingDate) return;
                                if (onRescheduleBuJoEntry) {
                                  onRescheduleBuJoEntry(entry.id, reschedulePendingDate);
                                } else {
                                  onUpdateBuJoStatus(entry.id, 'migrated', reschedulePendingDate);
                                }
                                setReschedulePendingId(null);
                                onActionToast?.(
                                  isEn
                                    ? `Moved to ${reschedulePendingDate}`
                                    : `เลื่อนไปวันที่ ${reschedulePendingDate} แล้ว`,
                                  entry.content
                                );
                              }}
                              className="min-h-[32px] px-2.5 rounded-lg bg-[#1A2620] text-white dark:bg-[#EDF2EE] dark:text-[#101714] font-medium"
                            >
                              {isEn ? 'Move' : 'ย้าย'}
                            </button>
                          </div>
                        )}
                      </LongPressCard>
                    );
                  })}

                  {/* Active To-Do List items due today or undated */}
                  {dayTodos.map((todo) => {
                    const pMeta = TODO_PRIORITY_META[todo.priority] || TODO_PRIORITY_META.medium;
                    return (
                      <div key={todo.id} className="py-2 last:pb-0.5">
                        <UnifiedSwipeCard
                          language={state.language}
                          roundedClass="rounded-xl"
                          allowDragOnButtons
                          animateExit
                          snoozeLabel={isEn ? 'Tomorrow ➡️' : 'เลื่อนไปพรุ่งนี้ ➡️'}
                          completeLabel={isEn ? '⬅️ Done' : '⬅️ ทำเสร็จแล้ว'}
                          onSnoozeTomorrow={
                            onUpdateTodoItem
                              ? () => {
                                  onUpdateTodoItem(todo.id, { dueDate: tomorrowKey });
                                  onActionToast?.(
                                    isEn ? 'Moved to tomorrow' : 'เลื่อนไปวันพรุ่งนี้แล้ว',
                                    todo.title
                                  );
                                }
                              : undefined
                          }
                          onComplete={
                            onToggleTodoItem
                              ? () => {
                                  onToggleTodoItem(todo.id);
                                  onActionToast?.(
                                    isEn ? 'To-Do completed!' : 'ทำเสร็จแล้ว!',
                                    todo.title
                                  );
                                }
                              : undefined
                          }
                        >
                          <button
                            type="button"
                            onClick={() => onToggleTodoItem?.(todo.id)}
                            className="w-full text-left flex items-start gap-3 min-h-[44px] bg-[#F4F8FB] dark:bg-[#141E25] py-0.5"
                          >
                            <span
                              className="w-6 h-6 mt-0.5 rounded-lg border-2 flex items-center justify-center shrink-0 bg-white dark:bg-[#101714]"
                              style={{ borderColor: pMeta.dotColor }}
                            />
                            <div className="min-w-0 flex-1">
                              <div className="text-sm font-medium leading-snug">{todo.title}</div>
                              <div className="text-xs text-[#5E6B63] dark:text-[#98A69D] mt-0.5 flex flex-wrap items-center gap-x-1.5">
                                <span className={pMeta.textClass}>
                                  {isEn ? pMeta.labelEn : pMeta.labelTh}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span>To-Do</span>
                                {todo.dueDate && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="font-mono-num">{todo.dueDate}</span>
                                  </>
                                )}
                                {todo.reminderTime && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="font-mono-num font-semibold text-[#2F6B4F] dark:text-[#7AC49D]">
                                      ⏰ {todo.reminderTime}
                                      {isEn ? '' : ' น.'}
                                    </span>
                                  </>
                                )}
                              </div>
                            </div>
                          </button>
                        </UnifiedSwipeCard>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Subtle collapsible Completed Tasks (includes both BuJo tasks and To-Do List items) */}
              {(completedTaskEntries.length > 0 || completedDayTodos.length > 0) && (
                <div className="pt-2 border-t border-[#1D4461]/10 dark:border-white/8">
                  <button
                    type="button"
                    onClick={() => setShowCompletedTasks((v) => !v)}
                    className="text-xs font-medium text-[#4A6B82] dark:text-[#8FB0C9] flex items-center gap-1"
                  >
                    <span>
                      {isEn
                        ? `Completed (${completedTaskEntries.length + completedDayTodos.length})`
                        : `ทำเสร็จแล้ว (${completedTaskEntries.length + completedDayTodos.length})`}
                    </span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform ${
                        showCompletedTasks ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {showCompletedTasks && (
                    <div className="mt-2 space-y-1.5">
                      {completedTaskEntries.map((entry) => (
                        <LongPressCard
                          key={entry.id}
                          onLongPress={() => setEditingEntry(entry)}
                          className="select-none"
                        >
                          <button
                            type="button"
                            onClick={() => onUpdateBuJoStatus(entry.id, 'open', undefined, selectedDate)}
                            className="w-full text-left flex items-start gap-2.5 py-1.5 text-sm line-through opacity-55"
                          >
                            <span className="w-5 h-5 mt-0.5 rounded-md bg-[#2F6B4F] text-white flex items-center justify-center text-[11px] shrink-0">
                              ✓
                            </span>
                            <span className="leading-snug break-words">{entry.content}</span>
                          </button>
                        </LongPressCard>
                      ))}
                      {completedDayTodos.map((todo) => (
                        <button
                          key={`done-todo-${todo.id}`}
                          type="button"
                          onClick={() => onToggleTodoItem?.(todo.id)}
                          className="w-full text-left flex items-start gap-2.5 py-1.5 text-sm line-through opacity-55"
                        >
                          <span className="w-5 h-5 mt-0.5 rounded-md bg-[#2F6B4F] text-white flex items-center justify-center text-[11px] shrink-0">
                            ✓
                          </span>
                          <span className="leading-snug break-words">{todo.title}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </section>
            )}

            {/* PRIORITY 2: โน้ตแจ้งเตือน & นัดหมายวันนี้ */}
            {isSectionVisible('remindersEvents') && (
            <section
              style={{ order: getSectionOrder('remindersEvents') }}
              className={`rounded-3xl bg-[#F1FAF9] dark:bg-[#132221] border border-[#B5DDD9]/75 dark:border-[#2C7A75]/35 ${
                remindersTotalCount === 0 ? 'px-4 sm:px-5 py-3' : 'p-4 sm:p-5 space-y-3'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="flex-1 min-w-0 text-sm sm:text-base font-semibold text-[#175B57] dark:text-[#7CD0CE] leading-snug">
                  {isEn ? (
                    '2. Appointments & Reminders Today'
                  ) : (
                    <>
                      <span>2. นัดหมาย &amp; แจ้งเตือน</span>
                      <span className="whitespace-nowrap">วันนี้</span>
                    </>
                  )}
                </h2>
                <span className="text-xs font-mono-num text-[#356D69] dark:text-[#88BEBC] whitespace-nowrap shrink-0">
                  {remindersTotalCount} {isEn ? 'items' : 'รายการ'}
                </span>
              </div>

              {remindersTotalCount > 0 && (
                <div className="divide-y divide-[#175B57]/10 dark:divide-white/8">
                  {dayFamilyEvents.map((fev) => (
                    <div
                      key={`fam-${fev.id}`}
                      className="py-2.5 first:pt-0.5 last:pb-0.5 flex items-center justify-between gap-3 bg-amber-500/[0.06] -mx-2 px-2 rounded-xl"
                    >
                      <div className="flex-1 flex items-start gap-3 min-w-0">
                        <span className="min-w-[54px] pt-0.5 text-xs font-mono-num font-semibold text-amber-700 dark:text-amber-300 shrink-0 whitespace-nowrap">
                          {fev.time || (isEn ? 'All day' : 'ทั้งวัน')}
                        </span>
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="px-1.5 py-0.5 rounded bg-amber-500/18 text-amber-800 dark:text-amber-300 text-[10px] font-bold shrink-0">
                              🏠 {isEn ? 'Shared' : 'ส่วนกลาง'}
                            </span>
                            <span className="text-sm font-medium leading-snug break-words">
                              {fev.title}
                            </span>
                          </div>
                          <div className="text-xs text-[#5E6B63] dark:text-[#98A69D] mt-0.5">
                            {isEn ? `Family Calendar · by ${fev.addedByName}` : `นัดหมายครอบครัว · โดย ${fev.addedByName}`}
                          </div>
                        </div>
                      </div>
                      {onDeleteFamilyCalendarItem && (
                        <button
                          type="button"
                          onClick={() => void onDeleteFamilyCalendarItem(fev.id)}
                          aria-label={isEn ? 'Delete family event' : 'ลบนัดครอบครัว'}
                          className="p-1.5 rounded-lg text-[#5E6B63] hover:text-rose-600 hover:bg-rose-500/10 shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                  {dayEvents.map((ev) => (
                    <div
                      key={ev.id}
                      className="py-2.5 first:pt-0.5 last:pb-0.5 flex items-center justify-between gap-2.5"
                    >
                      <button
                        type="button"
                        onClick={() => openEditCalendarEvent(ev)}
                        className="flex-1 flex items-start gap-3 min-w-0 text-left rounded-xl hover:bg-[#175B57]/6 dark:hover:bg-white/5 px-1.5 py-1 -mx-1.5 transition-colors cursor-pointer"
                        title={
                          ev.source === 'google'
                            ? isEn
                              ? 'Tap to edit & sync back to Google Calendar'
                              : 'แตะเพื่อแก้ไขและซิงก์กลับเข้า Google Calendar'
                            : isEn
                            ? 'Tap to edit event'
                            : 'แตะเพื่อแก้ไขนัดหมาย'
                        }
                      >
                        <span className="min-w-[54px] pt-0.5 text-xs font-mono-num font-semibold text-[#175B57] dark:text-[#7CD0CE] shrink-0 whitespace-nowrap">
                          {ev.startTime}
                        </span>
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-sm font-medium leading-snug break-words">
                              {ev.title}
                            </span>
                            {recentlySyncedEventId === ev.id && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-semibold whitespace-nowrap">
                                <CheckCircle2 className="w-3 h-3 shrink-0" />
                                <span>{isEn ? 'Synced' : 'ซิงก์กลับแล้ว'}</span>
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-[#5E6B63] dark:text-[#98A69D] mt-0.5 break-words">
                            {ev.source === 'google'
                              ? `Google Calendar (${ev.accountLabel === 'work' ? 'งาน' : 'ส่วนตัว'})`
                              : ev.source === 'ics'
                              ? isEn
                                ? 'Imported Calendar'
                                : 'ปฏิทินที่นำเข้า'
                              : isEn
                              ? 'Personal Schedule'
                              : 'นัดหมายส่วนตัว'}
                            {ev.endTime ? ` · ${ev.startTime}–${ev.endTime}` : ''}
                          </div>
                          {ev.description && (
                            <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] mt-0.5 line-clamp-2 break-words">
                              {ev.description}
                            </div>
                          )}
                        </div>
                      </button>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditCalendarEvent(ev)}
                          aria-label={isEn ? 'Edit event' : 'แก้ไขนัดหมาย'}
                          title={
                            ev.source === 'google'
                              ? isEn
                                ? 'Edit & sync to Google Calendar'
                                : 'แก้ไขและซิงก์กลับ Google Calendar'
                              : isEn
                              ? 'Edit event'
                              : 'แก้ไขนัดหมาย'
                          }
                          className="min-h-[34px] min-w-[34px] rounded-xl border border-[#175B57]/20 text-[#175B57] dark:text-[#7CD0CE] hover:bg-[#175B57]/10 flex items-center justify-center shrink-0 transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        {ev.source === 'local' && (
                          <button
                            type="button"
                            onClick={() => {
                              if (!isPro) {
                                onRequestPro?.('sync');
                                return;
                              }
                              setPendingGoogleEvent({
                                title: ev.title,
                                date: ev.date,
                                startTime:
                                  ev.startTime === 'ทั้งวัน' || ev.startTime === 'All day'
                                    ? '09:00'
                                    : ev.startTime,
                              });
                            }}
                            title={
                              !isPro
                                ? isEn
                                  ? '🔒 Sync to Google Calendar (Cattery Pro)'
                                  : '🔒 ซิงก์ไป Google Calendar (Cattery Pro)'
                                : isEn
                                ? 'Add to Google Calendar'
                                : 'เพิ่มลง Google Calendar'
                            }
                            className={`min-h-[34px] px-2.5 rounded-xl border text-[11px] font-medium inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors ${
                              !isPro
                                ? 'border-[#D99B38]/45 bg-[#FFF6E6] dark:bg-[#2B2314] text-[#9A6012] dark:text-[#F0B45A] font-semibold hover:bg-[#FCEFD2] dark:hover:bg-[#352B19]'
                                : 'border-[#175B57]/25 text-[#175B57] dark:text-[#7CD0CE] hover:bg-[#175B57]/10'
                            }`}
                          >
                            {!isPro && <Lock className="w-3 h-3 shrink-0" />}
                            <span>{!isPro ? 'Google Cal · Pro' : 'Google Cal'}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  ))}

                  {reminderEntries.map((entry) => {
                    const doneOnSelectedDate = isEntryDoneOnDate(entry, selectedDate);
                    const recBadge = formatRecurrenceBadge(entry, state.language);
                    return (
                    <LongPressCard
                      key={`rem-${entry.id}`}
                      onLongPress={() => setEditingEntry(entry)}
                      className="py-2 first:pt-0.5 last:pb-0.5 select-none"
                    >
                      <UnifiedSwipeCard
                        language={state.language}
                        roundedClass="rounded-xl"
                        disabled={doneOnSelectedDate}
                        snoozeLabel={isEn ? 'Tomorrow ➡️' : 'เลื่อนไปพรุ่งนี้ ➡️'}
                        completeLabel={isEn ? '⬅️ Done' : '⬅️ ทำเสร็จแล้ว'}
                        onSnoozeTomorrow={() => {
                          if (onRescheduleBuJoEntry) {
                            onRescheduleBuJoEntry(entry.id, tomorrowKey);
                          } else {
                            onUpdateBuJoStatus(entry.id, 'migrated', tomorrowKey);
                          }
                          onActionToast?.(
                            isEn ? 'Moved to tomorrow' : 'เลื่อนไปวันพรุ่งนี้แล้ว',
                            entry.content
                          );
                        }}
                        onComplete={() => {
                          onUpdateBuJoStatus(entry.id, 'done', undefined, selectedDate);
                          onActionToast?.(
                            isEn ? 'Marked as done!' : 'ทำเสร็จแล้ว!',
                            entry.content
                          );
                        }}
                      >
                        <div className="flex items-start gap-3 bg-[#F1FAF9] dark:bg-[#132221] py-0.5">
                          <span className="min-w-[54px] pt-0.5 text-xs font-mono-num font-semibold text-[#175B57] dark:text-[#7CD0CE] shrink-0">
                            {entry.reminderTime || entry.time || (isEn ? 'Alert' : 'เตือน')}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div
                              className={`text-sm leading-snug ${
                                doneOnSelectedDate ? 'line-through opacity-55' : 'font-medium'
                              }`}
                            >
                              {entry.content}
                            </div>
                            <div className="text-xs text-[#5E6B63] dark:text-[#98A69D] mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                              <span>{getFolderLabel(entry.folder || entry.topic, state.language)}</span>
                              {entry.remindBeforeMinutes && entry.remindBeforeMinutes > 0 && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="text-[#175B57] dark:text-[#7CD0CE]">
                                    ⏰ {formatRemindBeforeLabel(entry.remindBeforeMinutes, state.language, true)}
                                  </span>
                                </>
                              )}
                              {recBadge && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="text-[#2F6B4F] dark:text-[#7AC49D] font-medium">
                                    🔁 {recBadge}
                                  </span>
                                </>
                              )}
                              {entry.tags && entry.tags.length > 0 && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="text-[#175B57] dark:text-[#7CD0CE]">
                                    {entry.tags
                                      .slice(0, 3)
                                      .map((tg) => `#${getTagLabel(tg, state.language)}`)
                                      .join(' ')}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      </UnifiedSwipeCard>
                    </LongPressCard>
                    );
                  })}
                </div>
              )}
            </section>
            )}

            {/* PRIORITY 3: บันทึกวันนี้ จัดกลุ่มตามหมวดหมู่ (Color-Coded Grouped Journal + Daily Finance + Health Connect) */}
            {isSectionVisible('dailyNotes') && (() => {
              const dayHealthMetrics = getEffectiveDailyHealthMetrics(
                selectedDate,
                state.dailyLogs,
                state.healthData,
                state.goals
              );
              const hcSteps = dayHealthMetrics.stepsOrZero;
              const hcSleepMins = dayHealthMetrics.sleepMinutesOrZero;
              const hcWorkout = dayHealthMetrics.workoutMinutesOrZero;
              const dayHealthOrigin = dayHealthMetrics.overallSource;
              const dayHealthOriginLabel = formatHealthSourceLabel(dayHealthOrigin, isEn);
              const hasDayHealthConnectData = hcSteps > 0 || hcSleepMins > 0 || hcWorkout > 0;
              const hasHealthCategoryCard = groupedDailyNotes.some((g) => g.groupId === 'health');
              const hasSavedHealthNote = dayEntries.some(
                (e) =>
                  e.type === 'note' &&
                  (e.tags?.includes(HEALTH_DIARY_NOTE_TAG) ||
                    e.content.startsWith('บันทึกสุขภาพ:') ||
                    e.content.startsWith('Health Summary:'))
              );

              const healthMetricNodes: React.ReactNode[] = [];
              if (hcSteps > 0) {
                healthMetricNodes.push(
                  <span key="steps" className="inline-flex items-center gap-1 whitespace-nowrap">
                    <span aria-hidden="true">👟</span>
                    <strong>{hcSteps.toLocaleString(isEn ? 'en-US' : 'th-TH')}</strong>
                    <span>{isEn ? 'steps' : 'ก้าว'}</span>
                  </span>
                );
              }
              if (hcSleepMins > 0) {
                healthMetricNodes.push(
                  <span key="sleep" className="inline-flex items-center gap-1 whitespace-nowrap">
                    <span aria-hidden="true">😴</span>
                    <strong>{formatSleepDuration(hcSleepMins, isEn)}</strong>
                  </span>
                );
              }
              if (hcWorkout > 0) {
                healthMetricNodes.push(
                  <span key="workout" className="inline-flex items-center gap-1 whitespace-nowrap">
                    <span aria-hidden="true">🏃</span>
                    <strong>{hcWorkout}</strong>
                    <span>{isEn ? 'mins' : 'นาที'}</span>
                  </span>
                );
              }

              const renderHealthConnectCard = () => {
                if (!hasDayHealthConnectData) return null;
                return (
                  <div
                    key="health-connect-summary-card"
                    className="rounded-3xl bg-[#F4FAF6] dark:bg-[#14201A] border border-[#2F6B4F]/20 p-4 sm:p-5 flex flex-col gap-3"
                  >
                    {/* Top: Full-width Header */}
                    <div className="flex items-center gap-2.5 w-full">
                      <span className="w-8 h-8 rounded-xl bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D] flex items-center justify-center shrink-0">
                        <Activity className="w-4 h-4" />
                      </span>
                      <div className="flex-1 min-w-0 flex flex-wrap items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#2F6B4F] dark:text-[#7AC49D] leading-snug">
                        <span>{isEn ? 'Daily Health Summary' : 'สรุปข้อมูลสุขภาพ'}</span>
                        {dayHealthOrigin && dayHealthOriginLabel && (
                          <span
                            className={`inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-semibold leading-none ${
                              dayHealthOrigin === 'manual'
                                ? 'bg-amber-500/12 text-amber-800 dark:text-amber-300 border border-amber-500/25'
                                : dayHealthOrigin === 'health_connect'
                                ? 'bg-emerald-500/12 text-[#2F6B4F] dark:text-[#7AC49D] border border-emerald-500/25'
                                : 'bg-sky-500/12 text-sky-800 dark:text-sky-300 border border-sky-500/25'
                            }`}
                          >
                            {dayHealthOriginLabel}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Middle: Horizontal Wrapping Metrics with Non-Breaking Number+Unit Pairs */}
                    <div className="w-full text-xs sm:text-sm font-mono-num tabular-nums text-[#1A2620] dark:text-[#EDF2EE] flex flex-wrap items-center gap-x-2 gap-y-1.5">
                      {healthMetricNodes.map((node, metricIdx) => (
                        <React.Fragment key={metricIdx}>
                          {metricIdx > 0 && (
                            <span
                              className="text-[#2F6B4F]/35 dark:text-white/25 select-none"
                              aria-hidden="true"
                            >
                              •
                            </span>
                          )}
                          {node}
                        </React.Fragment>
                      ))}
                    </div>

                    {/* Bottom: Full-width Save to Diary Button */}
                    {onSaveHealthToDiary && (
                      <button
                        type="button"
                        onClick={() => onSaveHealthToDiary(selectedDate)}
                        className={`w-full min-h-[40px] px-4 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
                          hasSavedHealthNote
                            ? 'bg-white dark:bg-white/10 text-[#2F6B4F] dark:text-[#7AC49D] border border-[#2F6B4F]/30 hover:bg-[#2F6B4F]/10'
                            : 'bg-[#2F6B4F] hover:bg-[#24543D] text-white'
                        }`}
                      >
                        {hasSavedHealthNote ? (
                          <>
                            <Check className="w-4 h-4 shrink-0" />
                            <span>{isEn ? 'Saved · Update Journal' : 'บันทึกแล้ว · อัปเดตไดอารี่'}</span>
                          </>
                        ) : (
                          <>
                            <BookOpen className="w-4 h-4 shrink-0" />
                            <span>{isEn ? 'Save to Journal' : 'บันทึกลงไดอารี่'}</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                );
              };

              return (
            <section style={{ order: getSectionOrder('dailyNotes') }} className="space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                <h2 className="text-sm sm:text-base font-semibold">
                  {isEn ? "3. Today's Journal by Category" : '3. บันทึกวันนี้ (แยกตามหมวดหมู่)'}
                </h2>
                {(groupedDailyNotes.length > 0 || dayTransactions.length > 0 || hasDayHealthConnectData) && (
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => jumpToComposerWithType('meal', 'lunch')}
                      className="text-[#9F5114] dark:text-[#F0AF75] font-medium hover:underline whitespace-nowrap"
                    >
                      + 🍲 {isEn ? 'Meal' : 'มื้ออาหาร'}
                    </button>
                    <span className="text-black/20 dark:text-white/20" aria-hidden="true">
                      ·
                    </span>
                    <button
                      type="button"
                      onClick={() => jumpToComposerWithType('dream')}
                      className="text-[#5A3A82] dark:text-[#C5A7EA] font-medium hover:underline whitespace-nowrap"
                    >
                      + 🌙 {isEn ? 'Dream' : 'ความฝัน'}
                    </button>
                    <span className="text-black/20 dark:text-white/20" aria-hidden="true">
                      ·
                    </span>
                    <button
                      type="button"
                      onClick={() => setHorizon('finance')}
                      className="text-[#8E4A7D] dark:text-[#DFA0CE] font-medium hover:underline whitespace-nowrap"
                    >
                      + 💸 {isEn ? 'Finance' : 'รายรับ-จ่าย'}
                    </button>
                  </div>
                )}
              </div>

              {groupedDailyNotes.length === 0 && dayTransactions.length === 0 && !hasDayHealthConnectData ? (
                <div className="space-y-2.5">
                  <SleepingCatEmptyState
                    cat={
                      state.cats.find((c) => !c.inHallOfFame && !c.archivedRetired && c.unlocked) ||
                      state.cats[0] ||
                      null
                    }
                    goals={state.goals}
                    allCats={state.cats}
                    language={state.language}
                    compact
                    title={
                      isEn
                        ? "Nothing on today's page yet — take it easy~"
                        : 'วันนี้ยังไม่มีรายการ พักผ่อนให้สบายใจนะ~'
                    }
                    subtitle={
                      isEn
                        ? 'Whenever you feel like jotting something down, pick a quick button below.'
                        : 'เมื่อไรที่อยากเริ่มจด เลือกหมวดสั้นๆ ด้านล่างได้เลยนะ'
                    }
                  />
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 sm:gap-2">
                    <button
                      type="button"
                      onClick={() => jumpToComposerWithType('meal', 'breakfast')}
                      className="min-h-[40px] px-2 sm:px-3 rounded-xl bg-[#FFF8F1] dark:bg-[#231B15] border border-[#E6C5A4]/80 hover:border-[#D49B63] text-xs font-semibold text-[#9F5114] dark:text-[#F0AF75] inline-flex items-center justify-center gap-1 whitespace-nowrap transition-colors cursor-pointer"
                    >
                      <span>+ {isEn ? 'Meal' : 'มื้ออาหาร'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => jumpToComposerWithType('dream')}
                      className="min-h-[40px] px-2 sm:px-3 rounded-xl bg-[#F7F4FF] dark:bg-[#1B1726] border border-[#D5C6EC]/80 hover:border-[#A88CD6] text-xs font-semibold text-[#5A3A82] dark:text-[#C5A7EA] inline-flex items-center justify-center gap-1 whitespace-nowrap transition-colors cursor-pointer"
                    >
                      <span>+ {isEn ? 'Dream' : 'ความฝัน'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => jumpToComposerWithType('idea')}
                      className="min-h-[40px] px-2 sm:px-3 rounded-xl bg-[#FFFBF0] dark:bg-[#231E12] border border-[#EAD89D]/80 hover:border-[#D4B65E] text-xs font-semibold text-[#8C5E0B] dark:text-[#EDCA72] inline-flex items-center justify-center gap-1 whitespace-nowrap transition-colors cursor-pointer"
                    >
                      <span>+ {isEn ? 'Idea' : 'ไอเดีย'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setHorizon('finance')}
                      className="min-h-[40px] px-2 sm:px-3 rounded-xl bg-[#FCF5FA] dark:bg-[#221720] border border-[#E4C2DA]/80 hover:border-[#C284B2] text-xs font-semibold text-[#8E4A7D] dark:text-[#DFA0CE] inline-flex items-center justify-center gap-1 whitespace-nowrap transition-colors cursor-pointer"
                    >
                      <span>+ {isEn ? 'Finance' : 'รายรับ-จ่าย'}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3.5">
                  {/* Daily Finance Cards: Income, Expenses & Savings synced live from state.transactions */}
                  {dayIncomeTransactions.length > 0 && (
                    <div className="rounded-3xl border p-4 sm:p-5 space-y-2.5 bg-[#F2FAF6] dark:bg-[#13211B] border-[#BFE0CE]/80 dark:border-[#2F6B4F]/45">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-sm font-semibold flex items-center gap-1.5 text-[#1F5A3F] dark:text-[#86D3AB]">
                          <span aria-hidden="true">💚</span>
                          <span>{isEn ? 'Income' : 'รายรับ'}</span>
                          <span className="text-xs font-mono-num font-bold">
                            (+฿
                            {state.privacy.hideFinancialAmounts
                              ? '•••'
                              : dayIncomeTotal.toLocaleString(isEn ? 'en-US' : 'th-TH')}
                            )
                          </span>
                        </h3>
                        <button
                          type="button"
                          onClick={() => setHorizon('finance')}
                          className="text-xs font-medium text-[#1F5A3F] dark:text-[#86D3AB] hover:underline whitespace-nowrap"
                        >
                          {dayIncomeTransactions.length} {isEn ? 'items · Finance →' : 'รายการ · ดูการเงิน →'}
                        </button>
                      </div>

                      <div className="divide-y divide-black/6 dark:divide-white/8">
                        {dayIncomeTransactions.map((tx) => (
                          <button
                            key={tx.id}
                            type="button"
                            onClick={() => setHorizon('finance')}
                            className="w-full py-2.5 first:pt-1 last:pb-0.5 flex items-center justify-between gap-3 text-left hover:opacity-85 transition-opacity"
                          >
                            <div className="min-w-0 flex-1 space-y-0.5">
                              <div className="text-sm font-medium text-[#1A2620] dark:text-[#EDF2EE] break-words">
                                {tx.note || getFinanceCategoryLabel(tx.category, state.language)}
                              </div>
                              <div className="text-xs text-[#4C6458] dark:text-[#98B4A6] break-words">
                                {getFinanceCategoryLabel(tx.category, state.language)}
                              </div>
                            </div>
                            <span className="text-sm font-mono-num font-bold text-[#1F5A3F] dark:text-[#86D3AB] whitespace-nowrap shrink-0">
                              +฿
                              {state.privacy.hideFinancialAmounts
                                ? '•••'
                                : tx.amount.toLocaleString(isEn ? 'en-US' : 'th-TH')}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {dayExpenseTransactions.length > 0 && (
                    <div className="rounded-3xl border p-4 sm:p-5 space-y-2.5 bg-[#FCF5FA] dark:bg-[#221720] border-[#E4C2DA]/80 dark:border-[#A86296]/40">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-sm font-semibold flex items-center gap-1.5 text-[#8E4A7D] dark:text-[#DFA0CE]">
                          <span aria-hidden="true">💸</span>
                          <span>{isEn ? 'Expenses' : 'รายจ่าย'}</span>
                          <span className="text-xs font-mono-num font-bold">
                            (-฿
                            {state.privacy.hideFinancialAmounts
                              ? '•••'
                              : dayExpenseTotal.toLocaleString(isEn ? 'en-US' : 'th-TH')}
                            )
                          </span>
                        </h3>
                        <button
                          type="button"
                          onClick={() => setHorizon('finance')}
                          className="text-xs font-medium text-[#8E4A7D] dark:text-[#DFA0CE] hover:underline whitespace-nowrap"
                        >
                          {dayExpenseTransactions.length} {isEn ? 'items · Finance →' : 'รายการ · ดูการเงิน →'}
                        </button>
                      </div>

                      <div className="divide-y divide-black/6 dark:divide-white/8">
                        {dayExpenseTransactions.map((tx) => (
                          <button
                            key={tx.id}
                            type="button"
                            onClick={() => setHorizon('finance')}
                            className="w-full py-2.5 first:pt-1 last:pb-0.5 flex items-center justify-between gap-3 text-left hover:opacity-85 transition-opacity"
                          >
                            <div className="min-w-0 flex-1 space-y-0.5">
                              <div className="text-sm font-medium text-[#1A2620] dark:text-[#EDF2EE] break-words">
                                {tx.note || getFinanceCategoryLabel(tx.category, state.language)}
                              </div>
                              <div className="text-xs text-[#6E5468] dark:text-[#B89BB0] break-words">
                                {getFinanceCategoryLabel(tx.category, state.language)}
                              </div>
                            </div>
                            <span className="text-sm font-mono-num font-bold text-[#8E4A7D] dark:text-[#DFA0CE] whitespace-nowrap shrink-0">
                              -฿
                              {state.privacy.hideFinancialAmounts
                                ? '•••'
                                : tx.amount.toLocaleString(isEn ? 'en-US' : 'th-TH')}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {daySavingTransactions.length > 0 && (
                    <div className="rounded-3xl border p-4 sm:p-5 space-y-2.5 bg-[#FFFBF0] dark:bg-[#231E12] border-[#EAD89D]/80 dark:border-[#C79B32]/40">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-sm font-semibold flex items-center gap-1.5 text-[#8C5E0B] dark:text-[#EDCA72]">
                          <span aria-hidden="true">🐷</span>
                          <span>{isEn ? 'Savings' : 'เงินออม'}</span>
                          <span className="text-xs font-mono-num font-bold">
                            (+฿
                            {state.privacy.hideFinancialAmounts
                              ? '•••'
                              : daySavingTotal.toLocaleString(isEn ? 'en-US' : 'th-TH')}
                            )
                          </span>
                        </h3>
                        <button
                          type="button"
                          onClick={() => setHorizon('finance')}
                          className="text-xs font-medium text-[#8C5E0B] dark:text-[#EDCA72] hover:underline whitespace-nowrap"
                        >
                          {daySavingTransactions.length} {isEn ? 'items · Finance →' : 'รายการ · ดูการเงิน →'}
                        </button>
                      </div>

                      <div className="divide-y divide-black/6 dark:divide-white/8">
                        {daySavingTransactions.map((tx) => (
                          <button
                            key={tx.id}
                            type="button"
                            onClick={() => setHorizon('finance')}
                            className="w-full py-2.5 first:pt-1 last:pb-0.5 flex items-center justify-between gap-3 text-left hover:opacity-85 transition-opacity"
                          >
                            <div className="min-w-0 flex-1 space-y-0.5">
                              <div className="text-sm font-medium text-[#1A2620] dark:text-[#EDF2EE] break-words">
                                {tx.note || getFinanceCategoryLabel(tx.category, state.language)}
                              </div>
                              <div className="text-xs text-[#73613A] dark:text-[#BBA77A] break-words">
                                {getFinanceCategoryLabel(tx.category, state.language)}
                              </div>
                            </div>
                            <span className="text-sm font-mono-num font-bold text-[#8C5E0B] dark:text-[#EDCA72] whitespace-nowrap shrink-0">
                              +฿
                              {state.privacy.hideFinancialAmounts
                                ? '•••'
                                : tx.amount.toLocaleString(isEn ? 'en-US' : 'th-TH')}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {groupedDailyNotes.map(({ groupId, theme, items }) => (
                    <React.Fragment key={groupId}>
                      <div
                        className={`rounded-3xl border p-4 sm:p-5 space-y-2.5 ${theme.surfaceClass} ${theme.borderClass}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <h3 className={`text-sm font-semibold flex items-center gap-1.5 ${theme.badgeTextClass}`}>
                            <span aria-hidden="true">{theme.emoji}</span>
                            <span>{isEn ? theme.labelEn : theme.labelTh}</span>
                          </h3>
                          <span className="text-xs font-mono-num text-[#5E6B63] dark:text-[#98A69D] whitespace-nowrap shrink-0">
                            {items.length} {isEn ? 'entries' : 'รายการ'}
                          </span>
                        </div>

                        <div className="divide-y divide-black/6 dark:divide-white/8">
                          {items.map((entry) => {
                            const detectedMeal =
                              groupId === 'meal'
                                ? detectMealPeriod(entry.content, entry.mealPeriod)
                                : undefined;
                            const mealMeta = detectedMeal
                              ? MEAL_PERIOD_OPTIONS.find((m) => m.id === detectedMeal)
                              : undefined;
                            const articleSummary = getArticleDisplaySummary(entry);
                            const entryPreviewImages = getEntryPreviewImages(entry);

                            return (
                              <LongPressCard
                                key={entry.id}
                                onLongPress={() => setEditingEntry(entry)}
                                className="py-2.5 first:pt-1 last:pb-0.5 space-y-2 select-none cursor-pointer"
                              >
                                <div
                                  onClick={() => {
                                    if (articleSummary.isArticle) {
                                      setReadingArticle(entry);
                                    }
                                  }}
                                  className="flex items-start justify-between gap-3"
                                >
                                  <div className="min-w-0 flex-1 space-y-1">
                                    {articleSummary.isArticle ? (
                                      <div className="space-y-1">
                                        {articleSummary.title && (
                                          <div className="text-[15px] font-bold text-[#1A2620] dark:text-white leading-snug break-words">
                                            {articleSummary.title}
                                          </div>
                                        )}
                                        {articleSummary.previewText && (
                                          <p className="text-sm leading-relaxed text-[#4B5850] dark:text-[#BCC8C0] line-clamp-3 break-words whitespace-pre-line">
                                            {articleSummary.previewText}
                                          </p>
                                        )}
                                        {!articleSummary.title &&
                                          !articleSummary.previewText &&
                                          entryPreviewImages.length > 0 && (
                                            <div className="text-xs font-medium text-[#5E6B63] dark:text-[#98A69D]">
                                              {isEn
                                                ? `Photo article (${entryPreviewImages.length})`
                                                : `บันทึกภาพ (${entryPreviewImages.length} รูป)`}
                                            </div>
                                          )}
                                        <span className="inline-block text-[11px] font-semibold text-[#2F6B4F] dark:text-[#7AC49D]">
                                          {isEn ? 'Read full article →' : 'แตะเพื่ออ่านบทความเต็ม →'}
                                        </span>
                                      </div>
                                    ) : (
                                      <div className="text-sm leading-relaxed text-[#1A2620] dark:text-[#EDF2EE]">
                                        {mealMeta && (
                                          <span
                                            className={`font-semibold mr-1.5 ${theme.badgeTextClass}`}
                                          >
                                            {mealMeta.emoji} {isEn ? mealMeta.labelEn : mealMeta.labelTh} ·
                                          </span>
                                        )}
                                        <span className="font-medium">
                                          {mealMeta
                                            ? entry.content.replace(
                                                /^(มื้อเช้า|มื้อกลางวัน|มื้อเย็น|ของว่าง|Breakfast|Lunch|Dinner|Snack)\s*:\s*/i,
                                                ''
                                              )
                                            : entry.content}
                                        </span>
                                      </div>
                                    )}

                                    <div className="text-xs text-[#5E6B63] dark:text-[#98A69D] flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                                      {entry.expenseAmount && entry.expenseAmount > 0 && (
                                        <span className="font-mono-num font-semibold text-[#8E4A7D] dark:text-[#DFA0CE]">
                                          ฿{entry.expenseAmount.toLocaleString(isEn ? 'en-US' : 'th-TH')}
                                          {entry.expenseCategory
                                            ? ` (${getFinanceCategoryLabel(entry.expenseCategory, state.language)})`
                                            : ''}
                                        </span>
                                      )}
                                      {entry.expenseAmount && entry.tags && entry.tags.length > 0 && (
                                        <span aria-hidden="true">·</span>
                                      )}
                                      {entry.tags && entry.tags.length > 0 && (
                                        <span className={theme.badgeTextClass}>
                                          {entry.tags
                                            .slice(0, 4)
                                            .map((tg) => `#${getTagLabel(tg, state.language)}`)
                                            .join(' ')}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </div>

                                {entryPreviewImages.length > 0 && (
                                  <div className="flex flex-wrap gap-2">
                                    {entryPreviewImages.map((src, idx) => (
                                      <button
                                        key={idx}
                                        type="button"
                                        onClick={() => {
                                          if (articleSummary.isArticle) {
                                            setReadingArticle(entry);
                                          } else {
                                            setPreviewImage(src);
                                          }
                                        }}
                                        className="w-16 h-16 rounded-xl overflow-hidden border border-black/10 dark:border-white/15 bg-[#FAF8F4] dark:bg-white/5 shrink-0"
                                      >
                                        <img
                                          src={src}
                                          alt={isEn ? `Photo ${idx + 1}` : `รูปประกอบ ${idx + 1}`}
                                          className="w-full h-full object-cover"
                                        />
                                      </button>
                                    ))}
                                  </div>
                                )}
                              </LongPressCard>
                            );
                          })}
                        </div>
                      </div>
                      {groupId === 'health' && renderHealthConnectCard()}
                    </React.Fragment>
                  ))}

                  {!hasHealthCategoryCard && renderHealthConnectCard()}
                </div>
              )}
            </section>
              );
            })()}

            {/* Collapsible Daily Tracker & Mood Accordion (Compact by Default) */}
            {isSectionVisible('dailyTrackerMood') && (
            <section
              style={{ order: 90 }}
              className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl overflow-hidden"
            >
              <button
                type="button"
                onClick={() => setDailyTrackerOpen((v) => !v)}
                aria-expanded={dailyTrackerOpen}
                className="w-full px-4 sm:px-5 py-4 flex items-center justify-between gap-3 text-left hover:bg-black/[0.015] dark:hover:bg-white/[0.02] transition-colors"
              >
                <div className="flex-1 flex items-center gap-2.5 min-w-0">
                  <span className="w-9 h-9 rounded-xl bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D] flex items-center justify-center shrink-0 text-xs font-mono-num font-bold">
                    {completedRoutineCount}/{totalRoutineCount}
                  </span>
                  <div className="flex-1 min-w-0 space-y-0.5">
                    <div className="text-sm font-semibold leading-snug break-words">
                      {isEn ? 'Daily Routine & Mood Check-in ' : 'เช็กอินกิจวัตรวันนี้ '}
                      <span className="whitespace-nowrap font-mono-num">
                        ({completedRoutineCount}/{totalRoutineCount})
                      </span>
                    </div>
                    <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] leading-snug break-words">
                      {dailyTrackerOpen
                        ? isEn
                          ? 'Tap to collapse'
                          : 'แตะเพื่อพับเก็บ'
                        : isEn
                        ? 'Tap to expand goals & mood check-in'
                        : 'แตะเพื่อเปิดดูเป้าหมายและอารมณ์วันนี้'}
                    </div>
                  </div>
                </div>
                <ChevronDown
                  className={`w-4 h-4 text-[#5E6B63] shrink-0 transition-transform ${
                    dailyTrackerOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {dailyTrackerOpen && (
                <div className="px-4 sm:px-5 pb-5 pt-2 border-t border-black/6 dark:border-white/8 space-y-4">
                  <div className="flex items-center justify-end">
                    <button
                      type="button"
                      onClick={() => setHorizon('mood')}
                      className="text-xs font-medium text-[#C26D27] dark:text-[#F0AF75] hover:underline whitespace-nowrap"
                    >
                      {isEn ? 'Open Mood Calendar →' : 'เปิดหน้าอารมณ์ →'}
                    </button>
                  </div>

              {activeOrderedGoals.length > 0 && (() => {
                const isGoalDoneForDate = (g: (typeof activeOrderedGoals)[number]) =>
                  getGoalPeriodStatus(g, state.dailyLogs, selectedDate).isComplete ||
                  isDailySingleCheckDoneToday(g, state.dailyLogs, selectedDate);
                const incompletePlannerGoals = activeOrderedGoals.filter(
                  (g) => !isGoalDoneForDate(g)
                );
                const completedPlannerGoals = activeOrderedGoals.filter((g) =>
                  isGoalDoneForDate(g)
                );

                const renderPlannerGoalRow = (g: (typeof activeOrderedGoals)[number], isDone: boolean) => {
                  const ps = getGoalPeriodStatus(g, state.dailyLogs, selectedDate);
                  const isLockedDoneForDate = isDailySingleCheckDoneToday(
                    g,
                    state.dailyLogs,
                    selectedDate
                  );
                  const val = ps.periodLogged;
                  const pct = ps.progressPct;
                  const rawInput = customGoalInputs[g.id] || '';
                  const parsedNum = Number(rawInput);
                  const canSubmitPlanner =
                    Boolean(rawInput.trim()) &&
                    Number.isFinite(parsedNum) &&
                    parsedNum !== 0 &&
                    !(isLockedDoneForDate && parsedNum > 0);
                  const canUndoPlanner = ps.todayLogged > 0 || g.currentProgress > 0;

                  return (
                    <div
                      key={g.id}
                      className={`relative overflow-hidden rounded-2xl p-3 space-y-2 text-sm border transition-colors ${
                        isDone
                          ? 'bg-[#EDF7F0]/85 dark:bg-[#13261C]/85 border-[#2F6B4F]/35'
                          : 'bg-[#FAF8F4]/70 dark:bg-white/[0.03] border-black/6 dark:border-white/8'
                      }`}
                    >
                      {isDone && (
                        <img
                          src={DONE_WATERMARK_URL}
                          alt=""
                          aria-hidden="true"
                          className="pointer-events-none select-none absolute -bottom-1 right-2 w-20 -rotate-6 opacity-20 dark:opacity-25 z-0 object-contain"
                        />
                      )}
                      <div className="relative z-10 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-medium flex items-start gap-1.5">
                            {isDone && (
                              <CheckCircle2 className="w-3.5 h-3.5 mt-0.5 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                            )}
                            <span className="leading-snug break-words">{g.title}</span>
                          </div>
                          <div className="text-xs font-mono-num text-[#5E6B63] dark:text-[#98A69D] flex flex-wrap items-center gap-1.5 mt-0.5">
                            <span>
                              {val.toLocaleString(isEn ? 'en-US' : 'th-TH')} /{' '}
                              {ps.periodTarget.toLocaleString(isEn ? 'en-US' : 'th-TH')} {g.unit} ({pct}%)
                            </span>
                            {isLockedDoneForDate ? (
                              <span className="font-sans font-semibold text-[#2F6B4F] dark:text-[#7AC49D]">
                                · {isEn ? 'Completed today ✓' : 'บันทึกวันนี้แล้ว ✓'}
                              </span>
                            ) : isDone ? (
                              <span className="font-sans font-semibold text-[#2F6B4F] dark:text-[#7AC49D]">
                                · ✓ {isEn ? ps.doneLabelEn : ps.doneLabelTh}
                              </span>
                            ) : null}
                          </div>
                        </div>
                      </div>
                      <div className="relative z-10 h-1.5 w-full rounded-full bg-black/6 dark:bg-white/10 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#2F6B4F] transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          const num = Number(customGoalInputs[g.id]);
                          if (!Number.isFinite(num) || num === 0) return;
                          if (num > 0 && isLockedDoneForDate) {
                            onActionToast?.(
                              isEn ? 'Completed today ✓' : 'บันทึกวันนี้แล้ว ✓',
                              g.title
                            );
                            return;
                          }
                          if (num < 0 && !canUndoPlanner) return;
                          onLogGoalProgress(g.id, num, selectedDate);
                          const nextVal = Math.max(0, val + num);
                          const nextPct = Math.min(
                            100,
                            Math.round((nextVal / Math.max(1, ps.periodTarget)) * 100)
                          );
                          onActionToast?.(
                            num < 0
                              ? isEn
                                ? `Adjusted ${num} ${g.unit}`
                                : `ปรับลด ${num} ${g.unit} แล้ว`
                              : isEn
                              ? `Logged +${num} ${g.unit}`
                              : `บันทึก +${num} ${g.unit} แล้ว`,
                            `${g.title} · ${nextVal.toLocaleString(
                              isEn ? 'en-US' : 'th-TH'
                            )}/${ps.periodTarget.toLocaleString(isEn ? 'en-US' : 'th-TH')} (${nextPct}%)`
                          );
                          setCustomGoalInputs((prev) => ({ ...prev, [g.id]: '' }));
                        }}
                        className="relative z-10 flex items-center gap-1.5"
                      >
                        <button
                          type="button"
                          disabled={!canUndoPlanner}
                          onClick={() => {
                            if (!canUndoPlanner) return;
                            onLogGoalProgress(g.id, -1, selectedDate);
                            onActionToast?.(
                              isEn ? `Adjusted -1 ${g.unit}` : `ปรับลด -1 ${g.unit} แล้ว`,
                              g.title
                            );
                          }}
                          aria-label={isEn ? 'Undo (-1)' : 'ลดยอด 1 (-1)'}
                          title={isEn ? 'Undo (-1)' : 'ลดยอด 1 กรณีกดผิด (-1)'}
                          className="h-9 px-2.5 rounded-lg border border-black/10 dark:border-white/15 bg-white dark:bg-[#101714] hover:bg-rose-50 dark:hover:bg-rose-500/15 hover:border-rose-300 text-[#5E6B63] dark:text-[#BAC7BF] hover:text-rose-700 dark:hover:text-rose-300 disabled:opacity-40 text-xs font-mono-num font-bold shrink-0 transition-colors"
                        >
                          -1
                        </button>
                        <input
                          type="number"
                          step="any"
                          value={rawInput}
                          onChange={(e) =>
                            setCustomGoalInputs((prev) => ({
                              ...prev,
                              [g.id]: e.target.value,
                            }))
                          }
                          placeholder={
                            isLockedDoneForDate
                              ? isEn
                                ? 'Enter -1 to undo'
                                : 'กรอก -1 เพื่อลดยอด'
                              : isDone
                              ? isEn
                                ? `Log extra or -1 (${g.unit})`
                                : `กรอกเพิ่มหรือ -1 (${g.unit})`
                              : isEn
                              ? `Enter ${g.unit} (or -1)`
                              : `กรอก${g.unit} เช่น 1 หรือ -1`
                          }
                          className="flex-1 min-w-0 h-9 rounded-lg border border-black/10 dark:border-white/15 bg-white dark:bg-[#101714] px-2.5 text-xs font-mono-num"
                        />
                        <button
                          type="submit"
                          disabled={!canSubmitPlanner}
                          className="h-9 px-3 rounded-lg bg-[#2F6B4F] text-white text-xs font-medium shrink-0 hover:bg-[#25573F] disabled:opacity-45"
                        >
                          {isEn ? 'Save' : 'บันทึก'}
                        </button>
                      </form>
                    </div>
                  );
                };

                return (
                  <div className="space-y-4">
                    {incompletePlannerGoals.length > 0 && (
                      <div className="space-y-2.5">
                        {completedPlannerGoals.length > 0 && (
                          <div className="text-[11px] font-semibold text-[#5E6B63] dark:text-[#98A69D]">
                            {isEn
                              ? `In progress this cycle (${incompletePlannerGoals.length})`
                              : `กำลังค่อยๆ ทำในรอบนี้ (${incompletePlannerGoals.length})`}
                          </div>
                        )}
                        {incompletePlannerGoals.map((g) => renderPlannerGoalRow(g, false))}
                      </div>
                    )}

                    {completedPlannerGoals.length > 0 && (
                      <div className="space-y-2.5 pt-2 border-t border-black/6 dark:border-white/10">
                        <div className="text-[11px] font-semibold text-[#2F6B4F] dark:text-[#7AC49D] flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {isEn
                              ? `Completed this period (${completedPlannerGoals.length})`
                              : `ทำครบแล้วในรอบนี้ (${completedPlannerGoals.length})`}
                          </span>
                        </div>
                        {completedPlannerGoals.map((g) => renderPlannerGoalRow(g, true))}
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Mood Selector */}
              <div className="pt-2 border-t border-black/6 dark:border-white/8 space-y-3">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div className="text-xs font-medium">
                      {isEn ? 'Daily Mood' : 'อารมณ์ประจำวัน'}
                    </div>
                    {dayLog.moodScore && (
                      <div className="text-[11px] font-medium text-[#5E6B63] dark:text-[#98A69D] leading-snug break-words">
                        {MOOD_META[dayLog.moodScore].emoji}{' '}
                        {isEn
                          ? MOOD_META[dayLog.moodScore].shortEn
                          : MOOD_META[dayLog.moodScore].shortTh}
                        {(dayLog.subEmotions || []).length > 0 && (
                          <span>
                            {' • '}
                            {(dayLog.subEmotions || [])
                              .map((id) => formatSubEmotionLabel(id, state.language))
                              .join(', ')}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                  <div className="grid grid-cols-5 gap-1">
                    {MOOD_LEVELS.map((meta) => {
                      const score = meta.score;
                      const selected = dayLog.moodScore === score;
                      return (
                        <button
                          key={score}
                          type="button"
                          onClick={() => {
                            const validSubIds = new Set(
                              SUB_EMOTION_GROUPS[score].options.map((o) => o.id)
                            );
                            const preservedSubs = (dayLog.subEmotions || []).filter((id) =>
                              validSubIds.has(id)
                            );
                            onUpdateDailyLog(selectedDate, {
                              moodScore: score,
                              subEmotions: preservedSubs,
                            });
                            setPlannerSubEmotionOpen(true);
                            onActionToast?.(
                              isEn
                                ? `Mood saved: ${meta.emoji} ${meta.shortEn}`
                                : `บันทึกอารมณ์แล้ว: ${meta.emoji} ${meta.shortTh}`
                            );
                          }}
                          title={isEn ? meta.labelEn : meta.labelTh}
                          className={`min-h-[56px] px-0.5 rounded-xl border-2 flex flex-col items-center justify-center gap-0.5 transition-all ${
                            selected
                              ? 'bg-[#FAF8F4] dark:bg-white/10 shadow-sm'
                              : 'border-black/10 dark:border-white/10 hover:border-black/25'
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
                          <span className="text-lg leading-none" aria-hidden="true">
                            {meta.emoji}
                          </span>
                          <span className="text-[11px] font-medium leading-tight text-center whitespace-nowrap">
                            {isEn ? meta.shortEn : meta.shortTh}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {dayLog.moodScore && (
                  <SubEmotionPicker
                    moodScore={dayLog.moodScore}
                    selected={dayLog.subEmotions || []}
                    isOpen={plannerSubEmotionOpen}
                    language={state.language}
                    compact
                    onChange={(nextSubs) =>
                      onUpdateDailyLog(selectedDate, { subEmotions: nextSubs })
                    }
                    onSkip={() => setPlannerSubEmotionOpen(false)}
                    onDone={() => setPlannerSubEmotionOpen(false)}
                  />
                )}

                {dayLog.moodScore && !plannerSubEmotionOpen && (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => setPlannerSubEmotionOpen(true)}
                      className="text-[11px] font-semibold text-[#2F6B4F] dark:text-[#7AC49D] hover:underline"
                    >
                      {(dayLog.subEmotions || []).length > 0
                        ? isEn
                          ? 'Edit detailed feelings'
                          : 'ปรับความรู้สึกย่อย'
                        : isEn
                        ? '+ Add detailed feelings'
                        : '+ เพิ่มความรู้สึกย่อย'}
                    </button>
                  </div>
                )}

                {/* Daily Activities */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium">
                      {isEn ? 'Activities' : 'กิจกรรมวันนี้'}
                    </span>
                    {onAddCustomActivity && (
                      <button
                        type="button"
                        onClick={() => setAddingActivity((v) => !v)}
                        className="text-[11px] font-medium text-[#2F6B4F] dark:text-[#7AC49D] hover:underline"
                      >
                        {addingActivity ? (isEn ? 'Close' : 'ปิด') : isEn ? '+ Custom' : '+ เพิ่มเอง'}
                      </button>
                    )}
                  </div>

                  {addingActivity && onAddCustomActivity && (
                    <div className="p-3 rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/10 dark:border-white/12 space-y-2">
                      <div className="flex gap-1.5">
                        <span className="w-9 h-9 rounded-xl bg-white dark:bg-[#101714] border border-black/10 flex items-center justify-center text-base shrink-0">
                          {newActEmoji}
                        </span>
                        <input
                          type="text"
                          value={newActLabel}
                          onChange={(e) => setNewActLabel(e.target.value)}
                          placeholder={isEn ? 'Activity name...' : 'ชื่อกิจกรรม เช่น โยคะ, เล่นกับแมว...'}
                          className="flex-1 min-w-0 h-9 rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-2.5 text-xs"
                        />
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {ACTIVITY_EMOJI_CHOICES.slice(0, 12).map((em) => (
                          <button
                            key={em}
                            type="button"
                            onClick={() => setNewActEmoji(em)}
                            className={`w-7 h-7 rounded-lg text-sm flex items-center justify-center border ${
                              newActEmoji === em
                                ? 'border-[#2F6B4F] bg-[#2F6B4F]/15'
                                : 'border-transparent'
                            }`}
                          >
                            {em}
                          </button>
                        ))}
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {ACTIVITY_CATEGORY_LIST.map((cat) => (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => setNewActCategory(cat.id)}
                            className="h-7 px-2 rounded-lg text-[10px] font-medium border"
                            style={
                              newActCategory === cat.id
                                ? {
                                    borderColor: cat.colorHex,
                                    backgroundColor: `${cat.colorHex}24`,
                                    color: cat.colorHex,
                                  }
                                : { borderColor: 'rgba(128,128,128,0.2)' }
                            }
                          >
                            {isEn ? cat.labelEn : cat.labelTh}
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          if (!newActLabel.trim()) return;
                          onAddCustomActivity({
                            labelTh: newActLabel.trim(),
                            emoji: newActEmoji,
                            category: newActCategory,
                          });
                          setNewActLabel('');
                          setAddingActivity(false);
                        }}
                        className="w-full h-8 rounded-xl bg-[#2F6B4F] text-white text-xs font-medium"
                      >
                        {isEn ? 'Save Activity' : 'บันทึกกิจกรรมนี้'}
                      </button>
                    </div>
                  )}

                  <div className="flex flex-wrap gap-1.5">
                    {allActivities.map((act) => {
                      const currentActs = dayLog.activities || [];
                      const active = currentActs.includes(act.id);
                      const catMeta = ACTIVITY_CATEGORY_META[act.category];
                      const isCustom = (state.customActivities || []).some((c) => c.id === act.id);
                      const actLabel = isEn ? act.labelEn || act.labelTh : act.labelTh;
                      return (
                        <div key={act.id} className="inline-flex items-center">
                          <button
                            type="button"
                            onClick={() => {
                              const next = active
                                ? currentActs.filter((id) => id !== act.id)
                                : [...currentActs, act.id];
                              onUpdateDailyLog(selectedDate, { activities: next });
                            }}
                            className={`min-h-[30px] px-2.5 border text-[11px] font-medium inline-flex items-center gap-1 transition-all ${
                              isCustom && onDeleteCustomActivity
                                ? 'rounded-l-xl border-r-0'
                                : 'rounded-xl'
                            }`}
                            style={
                              active
                                ? {
                                    backgroundColor: `${catMeta.colorHex}24`,
                                    borderColor: catMeta.colorHex,
                                    color: catMeta.colorHex,
                                  }
                                : {
                                    backgroundColor: `${catMeta.colorHex}0A`,
                                    borderColor: `${catMeta.colorHex}30`,
                                  }
                            }
                          >
                            <span aria-hidden="true">{act.emoji}</span>
                            <span>{actLabel}</span>
                          </button>
                          {isCustom && onDeleteCustomActivity && (
                            <button
                              type="button"
                              onClick={() => onDeleteCustomActivity(act.id)}
                              aria-label={`Delete ${actLabel}`}
                              className="min-h-[30px] px-1.5 rounded-r-xl border text-[10px] hover:bg-rose-500/15 hover:text-rose-600"
                              style={{
                                backgroundColor: `${catMeta.colorHex}0A`,
                                borderColor: `${catMeta.colorHex}30`,
                              }}
                            >
                              ×
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
              </div>
              )}
            </section>
            )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Slide-Up Bottom Sheet: Detailed Daily Entry Composer (Photos, Meals, Reminders, Tags) */}
      {showDetailedComposer && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          onClick={() => setShowDetailedComposer(false)}
        >
          <form
            id="planner-note-composer"
            onSubmit={handleAddEntry}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[90dvh] flex flex-col overflow-hidden bg-white dark:bg-[#17211C] rounded-t-3xl sm:rounded-3xl border border-black/10 dark:border-white/10 shadow-xl"
          >
            <div className="shrink-0 px-5 sm:px-6 pt-4 pb-3 border-b border-black/8 dark:border-white/10 space-y-2.5">
              <div className="w-10 h-1 rounded-full bg-black/15 dark:bg-white/20 mx-auto sm:hidden" />
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D]" />
                  <span>{isEn ? 'Add Detailed Entry' : 'เพิ่มบันทึกแบบละเอียด'}</span>
                </h2>
                <button
                  type="button"
                  onClick={() => setShowDetailedComposer(false)}
                  aria-label={isEn ? 'Close' : 'ปิด'}
                  className="w-9 h-9 rounded-xl flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain p-5 sm:p-6 pb-safe space-y-3.5">

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {BUJO_TYPES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setEntryType(t.id);
                    if (t.id === 'meal') {
                      setEntryExpenseOpen(true);
                      setEntryExpenseCategory('อาหารและเครื่องดื่ม');
                    } else if (t.id === 'idea') {
                      setEntryFolder('คลังไอเดีย');
                    } else {
                      setEntryExpenseCategory(
                        inferDefaultExpenseCategory({ type: t.id, folder: entryFolder })
                      );
                    }
                  }}
                  className={`min-h-[36px] px-3 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-colors ${
                    entryType === t.id
                      ? 'bg-[#1A2620] text-white dark:bg-[#EDF2EE] dark:text-[#101714]'
                      : 'bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10'
                  }`}
                >
                  <span>{t.emoji}</span>
                  <span>{isEn ? t.labelEn : t.labelTh}</span>
                </button>
              ))}
            </div>

            {entryType === 'meal' && (
              <div className="flex flex-wrap items-center gap-1.5">
                {MEAL_PERIOD_OPTIONS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setEntryMealPeriod(m.id)}
                    className={`min-h-[34px] px-3 rounded-xl text-xs font-medium border transition-colors ${
                      entryMealPeriod === m.id
                        ? 'bg-[#FFF8F1] dark:bg-[#2B1F16] border-[#C26D27] text-[#9F5114] dark:text-[#F0AF75]'
                        : 'border-black/10 dark:border-white/12 text-[#5E6B63] dark:text-[#98A69D]'
                    }`}
                  >
                    {m.emoji} {isEn ? m.labelEn : m.labelTh}
                  </button>
                ))}
              </div>
            )}

            <textarea
              id="planner-composer-input"
              rows={2}
              autoFocus
              value={entryContent}
              onChange={(e) => setEntryContent(e.target.value)}
              placeholder={
                entryType === 'meal'
                  ? isEn
                    ? 'What did you eat? e.g. Iced matcha latte...'
                    : 'กินอะไรไปบ้าง เช่น ข้าวมันไก่, มัทฉะเย็นหวานน้อย...'
                  : entryType === 'dream'
                  ? isEn
                    ? 'Write down what you dreamed...'
                    : 'จดความฝันเมื่อคืนก่อนจะลืม...'
                  : isEn
                  ? 'Write a note, task, or reflection...'
                  : 'พิมพ์งาน นัดหมาย หรือเรื่องราววันนี้...'
              }
              className="w-full rounded-2xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] p-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#2F6B4F]"
            />

            {(entryExpenseOpen || entryType === 'meal') && (
              <div className="p-3 rounded-2xl bg-[#FCF5FA] dark:bg-[#221720] border border-[#E4C2DA]/70 dark:border-[#A86296]/30 flex flex-wrap items-center gap-2 text-xs">
                <span className="font-medium text-[#753464] dark:text-[#DFA0CE] flex items-center gap-1 shrink-0">
                  <Wallet className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Expense:' : 'รายจ่าย:'}</span>
                </span>
                <input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="any"
                  value={entryExpenseAmount}
                  onChange={(e) => setEntryExpenseAmount(e.target.value)}
                  placeholder={isEn ? 'Amount ฿' : 'จำนวนเงิน (บาท)'}
                  className="w-28 min-h-[36px] rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-2.5 text-xs font-mono-num"
                />
                <select
                  value={entryExpenseCategory}
                  onChange={(e) => setEntryExpenseCategory(e.target.value)}
                  aria-label={isEn ? 'Expense category' : 'หมวดหมู่ค่าใช้จ่าย'}
                  className="min-h-[36px] rounded-xl border border-black/10 dark:border-white/15 bg-white dark:bg-[#101714] px-2.5 text-xs flex-1 min-w-[140px]"
                >
                  {EXPENSE_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.emoji} {isEn ? c.labelEn : c.labelTh}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 text-xs">
              {entryType !== 'meal' && (
                <button
                  type="button"
                  onClick={() => setEntryExpenseOpen((v) => !v)}
                  className={`min-h-[34px] px-3 rounded-xl border flex items-center gap-1.5 transition-colors ${
                    entryExpenseOpen
                      ? 'bg-[#FCF5FA] dark:bg-[#221720] border-[#8E4A7D]/45 text-[#753464] dark:text-[#DFA0CE]'
                      : 'border-black/10 dark:border-white/12 text-[#5E6B63] dark:text-[#98A69D]'
                  }`}
                >
                  <Wallet className="w-3.5 h-3.5" />
                  <span>{isEn ? '+ Expense' : '+ ค่าใช้จ่าย'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setEntryReminderOn((v) => !v)}
                className={`min-h-[34px] px-3 rounded-xl border flex items-center gap-1.5 transition-colors ${
                  entryReminderOn
                    ? 'bg-[#2F6B4F]/12 border-[#2F6B4F]/40 text-[#2F6B4F] dark:text-[#7AC49D]'
                    : 'border-black/10 dark:border-white/12 text-[#5E6B63] dark:text-[#98A69D]'
                }`}
              >
                {entryReminderOn ? <Bell className="w-3.5 h-3.5" /> : <BellOff className="w-3.5 h-3.5" />}
                <span>
                  {entryReminderOn
                    ? isEn
                      ? `Alert ${entryTime}`
                      : `เตือน ${entryTime}`
                    : isEn
                    ? 'Reminder'
                    : 'ตั้งเตือน'}
                </span>
              </button>

              <label className="min-h-[34px] px-3 rounded-xl border border-black/10 dark:border-white/12 text-[#5E6B63] dark:text-[#98A69D] flex items-center gap-1.5 cursor-pointer hover:border-[#2F6B4F]">
                <ImagePlus className="w-3.5 h-3.5" />
                <span>
                  {isEn ? 'Photo' : 'แนบรูป'}
                  {entryImages.length > 0 ? ` (${entryImages.length})` : ''}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={async (e) => {
                    const files = e.target.files;
                    if (!files || files.length === 0) return;
                    const compressed = await compressImageFiles(
                      files,
                      4 - entryImages.length,
                      BUJO_IMAGE_MAX_WIDTH,
                      BUJO_IMAGE_QUALITY,
                      state.language
                    );
                    if (compressed.length > 0) {
                      setEntryImages((prev) => [...prev, ...compressed].slice(0, 4));
                    }
                    e.target.value = '';
                  }}
                />
              </label>

              <button
                type="button"
                onClick={() => setEntryOptionsOpen((v) => !v)}
                className={`min-h-[34px] px-3 rounded-xl border flex items-center gap-1.5 transition-colors ${
                  entryOptionsOpen
                    ? 'border-[#2F6B4F] text-[#2F6B4F] dark:text-[#7AC49D]'
                    : 'border-black/10 dark:border-white/12 text-[#5E6B63] dark:text-[#98A69D]'
                }`}
              >
                <Hash className="w-3.5 h-3.5" />
                <span>
                  {isEn ? 'Tags & Folder' : 'แท็ก & คลัง'} ({autoTagsPreview.length})
                </span>
              </button>
            </div>

            {/* Entry Date + Reminder & Recurrence Panel */}
            {entryReminderOn && (
              <div className="w-full space-y-2.5">
                <label className="block w-full space-y-1 text-xs">
                  <span className="text-[#5E6B63] dark:text-[#98A69D] font-medium">
                    {isEn ? 'Start / Entry Date' : 'วันที่เริ่มต้น / วันที่ของบันทึก'}
                  </span>
                  <input
                    type="date"
                    value={entryReminderDate}
                    onChange={(e) => setEntryReminderDate(e.target.value)}
                    className="w-full min-h-[42px] rounded-xl border border-black/10 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-3 text-xs font-mono-num"
                  />
                </label>
                <ReminderRecurrencePanel
                  value={
                    {
                      reminderEnabled: entryReminderOn,
                      reminderTime: entryTime,
                      remindBeforeMinutes: entryRemindBeforeMinutes,
                      recurrenceFreq: entryRecurrenceFreq,
                      recurrenceWeekdays: entryRecurrenceWeekdays,
                      recurrenceEndType: entryRecurrenceEndType,
                      recurrenceCount: entryRecurrenceCount,
                      recurrenceUntil: entryRecurrenceUntil,
                    } as ReminderRecurrenceValue
                  }
                  baseDate={entryReminderDate || selectedDate}
                  language={state.language}
                  showToggleHeader={false}
                  onChange={(next) => {
                    setEntryReminderOn(next.reminderEnabled);
                    setEntryTime(next.reminderTime);
                    setEntryRemindBeforeMinutes(next.remindBeforeMinutes);
                    setEntryRecurrenceFreq(next.recurrenceFreq);
                    setEntryRecurrenceWeekdays(next.recurrenceWeekdays);
                    setEntryRecurrenceEndType(next.recurrenceEndType);
                    setEntryRecurrenceCount(next.recurrenceCount);
                    setEntryRecurrenceUntil(next.recurrenceUntil);
                  }}
                />
              </div>
            )}

            {entryOptionsOpen && (
              <div className="p-3 rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 space-y-2.5 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[#5E6B63] dark:text-[#98A69D]">
                    {isEn ? 'Database / Folder:' : 'เก็บในคลัง:'}
                  </span>
                  <select
                    value={entryFolder}
                    onChange={(e) => setEntryFolder(e.target.value)}
                    className="min-h-[34px] rounded-xl border border-black/10 dark:border-white/15 bg-white dark:bg-[#101714] px-2.5 text-xs"
                  >
                    {state.customFolders.map((f) => (
                      <option key={f} value={f}>
                        {getFolderLabel(f, state.language)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {availableTagList.map((tg) => {
                    const active = autoTagsPreview.includes(tg);
                    return (
                      <button
                        key={tg}
                        type="button"
                        onClick={() =>
                          setEntryTags((prev) =>
                            prev.includes(tg) ? prev.filter((x) => x !== tg) : [...prev, tg]
                          )
                        }
                        className={`min-h-[30px] px-2.5 rounded-lg border text-[11px] font-medium transition-colors ${
                          active
                            ? 'bg-[#2F6B4F]/15 border-[#2F6B4F]/45 text-[#2F6B4F] dark:text-[#7AC49D]'
                            : 'bg-white dark:bg-[#101714] border-black/10 dark:border-white/12 text-[#5E6B63]'
                        }`}
                      >
                        #{getTagLabel(tg, state.language)}
                      </button>
                    );
                  })}
                </div>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={entryNewTag}
                    onChange={(e) => setEntryNewTag(e.target.value)}
                    placeholder={isEn ? 'Add custom tag...' : 'เพิ่มแท็กใหม่...'}
                    className="flex-1 min-h-[34px] rounded-xl border border-black/10 dark:border-white/15 bg-white dark:bg-[#101714] px-2.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const clean = entryNewTag.trim().replace(/^#/, '');
                      if (!clean) return;
                      onAddCustomTag?.(clean);
                      setEntryTags((prev) => (prev.includes(clean) ? prev : [...prev, clean]));
                      setEntryNewTag('');
                    }}
                    className="min-h-[34px] px-3 rounded-xl bg-[#2F6B4F] text-white text-xs font-medium"
                  >
                    + {isEn ? 'Tag' : 'เพิ่ม'}
                  </button>
                </div>
              </div>
            )}

            {entryImages.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {entryImages.map((src, idx) => (
                  <div
                    key={idx}
                    className="relative w-14 h-14 rounded-xl overflow-hidden border border-black/10 dark:border-white/15"
                  >
                    <img src={src} alt="" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setEntryImages((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label={isEn ? 'Remove image' : 'ลบรูปแนบ'}
                      className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-black/70 text-white flex items-center justify-center"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <button
              type="submit"
              className="w-full min-h-[46px] rounded-2xl bg-[#2F6B4F] text-white text-sm font-semibold hover:bg-[#25573F] flex items-center justify-center gap-1.5"
            >
              <Check className="w-4 h-4" />
              <span>{isEn ? 'Save Entry' : 'บันทึกรายการ'}</span>
            </button>
            </div>
          </form>
        </div>
      )}

      {/* Long-Press Quick Add Entry Modal (for Week & Month Views) */}
      {quickAddDateTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          onClick={() => setQuickAddDateTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="sm:my-auto w-full max-w-md max-h-[90dvh] overflow-y-auto overscroll-contain pb-safe bg-white dark:bg-[#17211C] rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 border border-black/10 dark:border-white/10 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <h3 className="text-base font-semibold break-words">
                  {isEn ? 'Quick Add for Date' : 'เพิ่มรายการในวันที่เลือก'}
                </h3>
                <p className="text-xs text-[#2F6B4F] dark:text-[#7AC49D] font-medium mt-0.5 break-words">
                  {getThaiFullDate(new Date(`${quickAddDateTarget}T00:00:00`), state.language)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setQuickAddDateTarget(null)}
                aria-label={isEn ? 'Close' : 'ปิด'}
                className="w-9 h-9 rounded-xl flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {BUJO_TYPES.filter((t) =>
                ['task', 'priority', 'event', 'note', 'meal'].includes(t.id)
              ).map((t) => {
                const active = quickAddType === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setQuickAddType(t.id)}
                    className={`min-h-[36px] px-3 rounded-xl text-xs font-medium border flex items-center gap-1 transition-colors ${
                      active
                        ? 'bg-[#2F6B4F] text-white border-[#2F6B4F]'
                        : 'bg-[#FAF8F4] dark:bg-white/5 border-black/10 dark:border-white/12'
                    }`}
                  >
                    <span>{t.emoji}</span>
                    <span>{isEn ? t.labelEn : t.labelTh}</span>
                  </button>
                );
              })}
            </div>

            <div className="space-y-3">
              <textarea
                rows={2}
                autoFocus
                value={quickAddText}
                onChange={(e) => setQuickAddText(e.target.value)}
                placeholder={
                  isEn
                    ? 'Add task, event, or note...'
                    : 'พิมพ์งาน นัดหมาย หรือบันทึก...'
                }
                className="w-full rounded-2xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] p-3 text-sm"
              />

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] text-[#5E6B63] dark:text-[#98A69D] mb-1">
                    {isEn ? 'Time (optional)' : 'เวลา (ไม่บังคับ)'}
                  </label>
                  <div className="grid grid-cols-2 gap-1">
                    <select
                      aria-label={isEn ? 'Hour' : 'ชั่วโมง'}
                      value={quickAddTime.split(':')[0] || '09'}
                      onChange={(e) =>
                        setQuickAddTime(`${e.target.value}:${quickAddTime.split(':')[1] || '00'}`)
                      }
                      className="min-h-[40px] rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-2 text-xs font-mono-num"
                    >
                      {Array.from({ length: 24 }, (_, h) => String(h).padStart(2, '0')).map((hh) => (
                        <option key={hh} value={hh}>
                          {hh}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label={isEn ? 'Minute' : 'นาที'}
                      value={quickAddTime.split(':')[1] || '00'}
                      onChange={(e) =>
                        setQuickAddTime(`${quickAddTime.split(':')[0] || '09'}:${e.target.value}`)
                      }
                      className="min-h-[40px] rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-2 text-xs font-mono-num"
                    >
                      {['00', '15', '30', '45'].map((mm) => (
                        <option key={mm} value={mm}>
                          {mm}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] text-[#5E6B63] dark:text-[#98A69D] mb-1">
                    {isEn ? 'Expense ฿ (optional)' : 'รายจ่าย บาท (ไม่บังคับ)'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    value={quickAddExpense}
                    onChange={(e) => setQuickAddExpense(e.target.value)}
                    placeholder="0"
                    className="w-full min-h-[40px] rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-3 text-xs font-mono-num"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() => setQuickAddReminderOn((v) => !v)}
                className={`min-h-[38px] px-3 rounded-xl text-xs font-medium border flex items-center gap-1.5 ${
                  quickAddReminderOn
                    ? 'bg-[#2F6B4F]/12 border-[#2F6B4F]/35 text-[#2F6B4F] dark:text-[#7AC49D]'
                    : 'border-black/10 dark:border-white/12 text-[#5E6B63] dark:text-[#98A69D]'
                }`}
              >
                {quickAddReminderOn ? <Bell className="w-3.5 h-3.5" /> : <BellOff className="w-3.5 h-3.5" />}
                <span>
                  {quickAddReminderOn
                    ? isEn
                      ? `Reminder ON (${quickAddTime})`
                      : `เปิดแจ้งเตือนเวลา ${quickAddTime} น.`
                    : isEn
                    ? 'Reminder OFF'
                    : 'ปิดแจ้งเตือน (แตะเพื่อเปิด)'}
                </span>
              </button>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setQuickAddDateTarget(null)}
                className="min-h-[42px] px-4 rounded-xl border border-black/12 dark:border-white/15 text-xs font-medium"
              >
                {isEn ? 'Cancel' : 'ยกเลิก'}
              </button>
              <button
                type="button"
                disabled={!quickAddText.trim()}
                onClick={() => {
                  if (!quickAddText.trim() || !quickAddDateTarget) return;
                  const txt = quickAddText.trim();
                  const amt = Number(quickAddExpense);
                  const validAmt = Number.isFinite(amt) && amt > 0 ? amt : undefined;
                  const topic =
                    quickAddType === 'meal'
                      ? 'มื้ออาหาร'
                      : quickAddType === 'event'
                      ? 'นัดหมาย'
                      : quickAddType === 'note'
                      ? 'บันทึก'
                      : 'งาน';
                  const autoTags = inferAutoTags({
                    type: quickAddType,
                    topic,
                    folder: 'หน้าหลัก',
                    content: txt,
                    expenseAmount: validAmt,
                  });
                  onAddBuJoEntry({
                    date: quickAddDateTarget,
                    type: quickAddType,
                    content: txt,
                    time: quickAddType === 'event' || quickAddReminderOn ? quickAddTime : undefined,
                    topic,
                    folder: 'หน้าหลัก',
                    tags: autoTags,
                    expenseAmount: validAmt,
                    expenseCategory: validAmt
                      ? inferDefaultExpenseCategory({
                          type: quickAddType,
                          folder: 'หน้าหลัก',
                          topic,
                          content: txt,
                        })
                      : undefined,
                    reminderEnabled: quickAddReminderOn,
                    reminderDate: quickAddReminderOn ? quickAddDateTarget : undefined,
                    reminderTime: quickAddReminderOn ? quickAddTime : undefined,
                  });
                  const savedDate = quickAddDateTarget;
                  setQuickAddDateTarget(null);
                  onActionToast?.(
                    isEn ? 'Added entry to date' : 'เพิ่มรายการลงวันที่เลือกแล้ว',
                    `${savedDate} · ${txt}`
                  );
                }}
                className="min-h-[42px] px-5 rounded-xl bg-[#2F6B4F] text-white text-xs font-semibold hover:bg-[#25573F] disabled:opacity-40"
              >
                {isEn ? 'Save Entry' : 'บันทึกรายการ'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Long-Press Edit Modal for Any Journal Entry */}
      <EntryEditModal
        entry={editingEntry}
        folders={state.customFolders}
        availableTags={state.customTags || DEFAULT_JOURNAL_TAGS}
        language={state.language}
        tomorrowKey={tomorrowKey}
        onClose={() => setEditingEntry(null)}
        onAddTag={onAddCustomTag}
        onSave={(id, patch) => {
          onUpdateBuJoEntry(id, patch);
          onActionToast?.(isEn ? 'Entry updated' : 'บันทึกการแก้ไขเรียบร้อยแล้ว');
        }}
        onMigrateTomorrow={(id, nextDate) => {
          onUpdateBuJoStatus(id, 'migrated', nextDate);
          onActionToast?.(isEn ? 'Moved to tomorrow' : 'ย้ายรายการไปวันพรุ่งนี้แล้ว');
        }}
        onDelete={(id) => {
          onDeleteBuJoEntry(id);
          onActionToast?.(isEn ? 'Entry deleted' : 'ลบรายการแล้ว');
        }}
      />

      <ArticleReaderModal
        entry={readingArticle}
        language={state.language}
        onClose={() => setReadingArticle(null)}
        onEdit={(target) => {
          setReadingArticle(null);
          setEditingEntry(target);
        }}
        onPreviewImage={(src) => setPreviewImage(src)}
      />

      {/* Confirmation Dialog before mutating Google Calendar */}
      {pendingGoogleEvent && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="my-auto w-full max-w-sm max-h-[85dvh] overflow-y-auto overscroll-contain pb-safe bg-white dark:bg-[#17211C] rounded-3xl p-6 border border-black/10 dark:border-white/10 space-y-4">
            <h3 className="text-base font-semibold">
              {isEn ? 'Add Event to Google Calendar?' : 'ยืนยันการเพิ่มกิจกรรมลง Google Calendar'}
            </h3>
            <p className="text-sm text-[#5E6B63] dark:text-[#98A69D]">
              {isEn ? (
                <>
                  Create event <strong>“{pendingGoogleEvent.title}”</strong> on{' '}
                  <span className="font-mono-num">{pendingGoogleEvent.date}</span> at{' '}
                  <span className="font-mono-num">{pendingGoogleEvent.startTime}</span> in Google
                  Calendar?
                </>
              ) : (
                <>
                  คุณต้องการสร้างกิจกรรม <strong>“{pendingGoogleEvent.title}”</strong> ในวันที่{' '}
                  <span className="font-mono-num">{pendingGoogleEvent.date}</span> เวลา{' '}
                  <span className="font-mono-num">{pendingGoogleEvent.startTime}</span> บน Google
                  Calendar ใช่หรือไม่?
                </>
              )}
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingGoogleEvent(null)}
                className="min-h-[42px] px-4 rounded-xl border border-black/12 dark:border-white/15 text-sm"
              >
                {isEn ? 'Cancel' : 'ยกเลิก'}
              </button>
              <button
                type="button"
                onClick={confirmPushToGoogleCalendar}
                className="min-h-[42px] px-4 rounded-xl bg-[#2F6B4F] text-white text-sm font-medium flex items-center gap-1.5"
              >
                <Check className="w-4 h-4" />
                <span>{isEn ? 'Confirm & Send' : 'ยืนยันส่งกิจกรรม'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Calendar Event Modal (with Google Calendar PATCH Sync Back & Explicit Confirmation) */}
      {editingCalendarEvent && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label={isEn ? 'Edit schedule event' : 'แก้ไขรายการนัดหมาย'}
          onClick={() => {
            if (!editCalSaving && !editCalDeleting) {
              setEditingCalendarEvent(null);
              setEditCalConfirmOpen(false);
              setEditCalDeleteConfirmOpen(false);
              setEditCalForceHideMode(false);
            }
          }}
        >
          <div
            className="my-auto w-full max-w-md max-h-[90dvh] flex flex-col overflow-hidden bg-white dark:bg-[#17211C] rounded-3xl border border-black/10 dark:border-white/15 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="shrink-0 px-5 sm:px-6 pt-5 pb-3.5 border-b border-black/8 dark:border-white/10 flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <h3 className="text-base font-bold text-[#1A2620] dark:text-[#EDF2EE] break-words">
                  {editingCalendarEvent.source === 'google'
                    ? isEn
                      ? 'Edit Google Calendar Event'
                      : 'แก้ไขนัดหมาย Google Calendar'
                    : isEn
                    ? 'Edit Schedule Event'
                    : 'แก้ไขรายการนัดหมาย'}
                </h3>
                <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] mt-0.5 break-words">
                  {editingCalendarEvent.source === 'google'
                    ? isEn
                      ? 'Changes will sync back directly to your Google Calendar.'
                      : 'เมื่อบันทึก ระบบจะอัปเดตและซิงก์กลับเข้า Google Calendar ของคุณทันที'
                    : isEn
                    ? 'Update the title, date, time, or details for this schedule item.'
                    : 'ปรับแก้ชื่อนัดหมาย วันที่ เวลา หรือรายละเอียดได้เลย'}
                </p>
              </div>
              <button
                type="button"
                disabled={editCalSaving || editCalDeleting}
                onClick={() => {
                  setEditingCalendarEvent(null);
                  setEditCalConfirmOpen(false);
                  setEditCalDeleteConfirmOpen(false);
                  setEditCalForceHideMode(false);
                }}
                aria-label={isEn ? 'Close' : 'ปิด'}
                className="w-9 h-9 rounded-xl bg-[#F3F0E9] dark:bg-white/10 text-[#1A2620] dark:text-[#EDF2EE] flex items-center justify-center shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain p-5 sm:p-6 pb-safe space-y-4">

            {editCalError && (
              <div className="rounded-xl bg-rose-500/10 border border-rose-500/25 px-3 py-2 text-xs text-rose-700 dark:text-rose-300 break-words">
                {editCalError}
              </div>
            )}

            <div className="space-y-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#1A2620] dark:text-[#EDF2EE]">
                  {isEn ? 'Event Title' : 'ชื่อนัดหมาย'}
                </label>
                <input
                  type="text"
                  value={editCalTitle}
                  disabled={editCalSaving}
                  onChange={(e) => setEditCalTitle(e.target.value)}
                  placeholder={isEn ? 'Meeting, doctor appointment...' : 'เช่น ประชุมทีม, นัดหมอ...'}
                  className="w-full h-11 px-3.5 rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101814] text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#1A2620] dark:text-[#EDF2EE]">
                    {isEn ? 'Date' : 'วันที่'}
                  </label>
                  <input
                    type="date"
                    value={editCalDate}
                    disabled={editCalSaving}
                    onChange={(e) => setEditCalDate(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101814] text-sm font-mono-num"
                  />
                </div>
                <div className="flex items-end pb-1">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#1A2620] dark:text-[#EDF2EE] cursor-pointer select-none min-h-[40px]">
                    <input
                      type="checkbox"
                      checked={editCalAllDay}
                      disabled={editCalSaving}
                      onChange={(e) => setEditCalAllDay(e.target.checked)}
                      className="w-4 h-4 rounded accent-[#2F6B4F]"
                    />
                    <span>{isEn ? 'All-day event' : 'นัดหมายทั้งวัน'}</span>
                  </label>
                </div>
              </div>

              {!editCalAllDay && (
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-[#1A2620] dark:text-[#EDF2EE]">
                      {isEn ? 'Start Time' : 'เวลาเริ่มต้น'}
                    </label>
                    <TimePickerInput
                      value={editCalStart}
                      disabled={editCalSaving || editCalDeleting}
                      language={state.language}
                      onChange={(val) => setEditCalStart(val)}
                      ariaLabel={isEn ? 'Start Time' : 'เวลาเริ่มต้น'}
                      className="w-full h-11 px-3 rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101814] text-sm font-mono-num"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-[#1A2620] dark:text-[#EDF2EE]">
                      {isEn ? 'End Time' : 'เวลาสิ้นสุด'}
                    </label>
                    <TimePickerInput
                      value={editCalEnd}
                      disabled={editCalSaving || editCalDeleting}
                      language={state.language}
                      onChange={(val) => setEditCalEnd(val)}
                      ariaLabel={isEn ? 'End Time' : 'เวลาสิ้นสุด'}
                      className="w-full h-11 px-3 rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101814] text-sm font-mono-num"
                    />
                  </div>
                </div>
              )}

              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#1A2620] dark:text-[#EDF2EE]">
                  {isEn ? 'Description / Notes' : 'รายละเอียดเพิ่มเติม'}
                </label>
                <textarea
                  rows={3}
                  value={editCalDesc}
                  disabled={editCalSaving}
                  onChange={(e) => setEditCalDesc(e.target.value)}
                  placeholder={isEn ? 'Details or meeting link...' : 'รายละเอียด หรือสถานที่...'}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101814] text-sm resize-none"
                />
              </div>
            </div>

            {editCalDeleteConfirmOpen ? (
              <div className="rounded-2xl bg-rose-50 dark:bg-rose-950/35 border border-rose-300/70 dark:border-rose-500/35 p-3.5 space-y-3">
                <div className="text-xs font-semibold text-rose-800 dark:text-rose-200 break-words leading-relaxed">
                  {editingCalendarEvent.source === 'google'
                    ? isEn
                      ? `Permanently delete "${editingCalendarEvent.title}" from your Google Calendar? This action cannot be undone.`
                      : `ยืนยันการลบนัดหมาย "${editingCalendarEvent.title}" ออกจาก Google Calendar ของคุณใช่หรือไม่? (ไม่สามารถย้อนกลับได้)`
                    : isEn
                    ? `Delete "${editingCalendarEvent.title}" from your calendar?`
                    : `ยืนยันการลบนัดหมาย "${editingCalendarEvent.title}" ออกจากปฏิทินใช่หรือไม่?`}
                </div>
                <div className="flex flex-wrap justify-end gap-2">
                  <button
                    type="button"
                    disabled={editCalDeleting}
                    onClick={() => setEditCalDeleteConfirmOpen(false)}
                    className="min-h-[40px] px-3.5 rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#17211C] text-xs font-medium"
                  >
                    {isEn ? 'Cancel' : 'ยกเลิก'}
                  </button>
                  <button
                    type="button"
                    disabled={editCalDeleting}
                    onClick={() => void executeDeleteCalendarEvent()}
                    className="min-h-[40px] px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
                  >
                    <Trash2 className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {editCalDeleting
                        ? isEn
                          ? 'Deleting...'
                          : 'กำลังลบนัดหมาย...'
                        : isEn
                        ? 'Confirm Delete'
                        : 'ยืนยันลบนัดหมาย'}
                    </span>
                  </button>
                </div>
              </div>
            ) : editCalConfirmOpen && editingCalendarEvent.source === 'google' ? (
              <div className="rounded-2xl bg-[#EDF7F0] dark:bg-[#12261C] border border-[#2F6B4F]/30 p-3.5 space-y-3">
                <div className="text-xs font-semibold text-[#1A2620] dark:text-[#EDF2EE] break-words">
                  {isEn
                    ? `Confirm updating "${editCalTitle.trim()}" on Google Calendar (${editCalDate}${
                        editCalAllDay ? ' · All day' : ` · ${editCalStart}–${editCalEnd}`
                      })?`
                    : `ยืนยันการอัปเดต "${editCalTitle.trim()}" (${editCalDate}${
                        editCalAllDay ? ' · ทั้งวัน' : ` · ${editCalStart}–${editCalEnd}`
                      }) กลับเข้า Google Calendar ของคุณใช่หรือไม่?`}
                </div>
                <div className="flex flex-wrap justify-end gap-2">
                  <button
                    type="button"
                    disabled={editCalSaving}
                    onClick={() => setEditCalConfirmOpen(false)}
                    className="min-h-[40px] px-3.5 rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#17211C] text-xs font-medium"
                  >
                    {isEn ? 'Back' : 'ย้อนกลับ'}
                  </button>
                  <button
                    type="button"
                    disabled={editCalSaving}
                    onClick={() => void executeSaveCalendarEvent()}
                    className="min-h-[40px] px-4 rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${editCalSaving ? 'animate-spin' : ''}`} />
                    <span>
                      {editCalSaving
                        ? isEn
                          ? 'Syncing...'
                          : 'กำลังซิงก์กลับ...'
                        : isEn
                        ? 'Confirm & Sync Now'
                        : 'ยืนยัน & ซิงก์กลับ Google Calendar'}
                    </span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between gap-2">
                  {isEditCalHideMode && onHideGoogleCalendarEvent ? (
                    <button
                      type="button"
                      disabled={editCalSaving || editCalDeleting}
                      onClick={handleHideEditingCalendarEvent}
                      className="min-h-[42px] px-3.5 rounded-xl bg-amber-50 hover:bg-amber-100 dark:bg-amber-500/12 dark:hover:bg-amber-500/20 text-amber-800 dark:text-amber-200 border border-amber-200 dark:border-amber-500/30 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                    >
                      <EyeOff className="w-3.5 h-3.5 shrink-0" />
                      <span>{isEn ? 'Hide' : 'ซ่อน'}</span>
                    </button>
                  ) : onDeleteCalendarEvent ? (
                    <button
                      type="button"
                      disabled={editCalSaving || editCalDeleting}
                      onClick={() => {
                        setEditCalError('');
                        setEditCalConfirmOpen(false);
                        setEditCalDeleteConfirmOpen(true);
                      }}
                      className="min-h-[42px] px-3.5 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-500/12 dark:hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5 shrink-0" />
                      <span>{isEn ? 'Delete' : 'ลบ'}</span>
                    </button>
                  ) : (
                    <span />
                  )}

                  <div className="flex items-center justify-end gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={editCalSaving || editCalDeleting}
                      onClick={() => {
                        setEditingCalendarEvent(null);
                        setEditCalConfirmOpen(false);
                        setEditCalDeleteConfirmOpen(false);
                        setEditCalForceHideMode(false);
                      }}
                      className="min-h-[42px] px-3.5 rounded-xl border border-black/12 dark:border-white/15 text-xs font-medium whitespace-nowrap"
                    >
                      {isEn ? 'Cancel' : 'ยกเลิก'}
                    </button>
                    <button
                      type="button"
                      disabled={editCalSaving || editCalDeleting}
                      onClick={() => {
                        if (!editCalTitle.trim()) {
                          setEditCalError(isEn ? 'Please enter an event title.' : 'กรุณากรอกชื่อนัดหมาย');
                          return;
                        }
                        setEditCalError('');
                        setEditCalDeleteConfirmOpen(false);
                        if (editingCalendarEvent.source === 'google') {
                          setEditCalConfirmOpen(true);
                        } else {
                          void executeSaveCalendarEvent();
                        }
                      }}
                      className="min-h-[42px] px-4 rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Check className="w-4 h-4 shrink-0" />
                      <span>{isEn ? 'Save' : 'บันทึก'}</span>
                    </button>
                  </div>
                </div>

                {isEditCalHideMode && onHideGoogleCalendarEvent && (
                  <p className="text-[11px] leading-relaxed text-[#7A877F] dark:text-[#8A9990]">
                    {isEn
                      ? 'Hidden in this app only · Your Google Calendar event will not be deleted.'
                      : 'ซ่อนเฉพาะในแอปนี้ · ข้อมูลใน Google Calendar จริงจะไม่ถูกลบ'}
                  </p>
                )}
              </div>
            )}
            </div>
          </div>
        </div>
      )}

      {/* Image Lightbox Modal */}
      {previewImage && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPreviewImage(null)}
          role="dialog"
          aria-modal="true"
        >
          <div className="relative max-w-2xl w-full" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setPreviewImage(null)}
              aria-label={isEn ? 'Close image preview' : 'ปิดภาพตัวอย่าง'}
              className="absolute -top-10 right-0 w-9 h-9 rounded-full bg-white/15 text-white flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={previewImage}
              alt={isEn ? 'Note attachment' : 'ภาพประกอบโน้ต'}
              className="w-full max-h-[82vh] object-contain rounded-2xl bg-black"
            />
          </div>
        </div>
      )}
    </div>
  );
};
