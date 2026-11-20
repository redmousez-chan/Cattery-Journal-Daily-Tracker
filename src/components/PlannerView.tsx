import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  BellOff,
  BookOpen,
  Calendar,
  Check,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Download,
  Hash,
  ImagePlus,
  Mail,
  Plus,
  RefreshCw,
  Search,
  ShoppingCart,
  Sparkles,
  Trash2,
  Upload,
  Wallet,
  ArrowRight,
  Briefcase,
  User,
  X,
} from 'lucide-react';
import { NotionNotesWorkspace } from './NotionNotesWorkspace';
import type { PlannerLaunchTarget } from './DashboardView';
import { compressImageFiles } from '../utils/imageAttachment';
import {
  ACTIVITY_CATEGORY_LIST,
  ACTIVITY_CATEGORY_META,
  ACTIVITY_EMOJI_CHOICES,
  DEFAULT_JOURNAL_TAGS,
  MOOD_META,
  formatLocalDateKey,
  getAllActivityItems,
  getFolderLabel,
  getTagLabel,
  getThaiFullDate,
  inferDimensionFromFolder,
  sortGoalsByPriorityAndDimension,
} from '../data/dimensions';
import {
  connectGoogleWorkspaceAccount,
  createGoogleCalendarEvent,
  exportEventsToIcs,
  fetchGmailSummary,
  fetchGoogleCalendarEvents,
  getTokenForEmail,
  parseIcsEvents,
} from '../services/googleWorkspace';
import type {
  ActivityCategory,
  AppState,
  BuJoEntry,
  BuJoEntryType,
  CalendarEventItem,
  ConnectedEmailAccount,
  DailyTrackerLog,
  EmailAccountRole,
  FinanceTransaction,
  ShoppingCategory,
  TodoPriority,
} from '../types/journal';

interface PlannerViewProps {
  state: AppState;
  launchTarget?: PlannerLaunchTarget | null;
  onConsumeLaunchTarget?: () => void;
  onAddBuJoEntry: (entry: Omit<BuJoEntry, 'id' | 'createdAt' | 'status'>) => void;
  onUpdateBuJoEntry: (
    id: string,
    patch: Partial<
      Pick<
        BuJoEntry,
        | 'content'
        | 'topic'
        | 'tags'
        | 'folder'
        | 'pinned'
        | 'images'
        | 'reminderEnabled'
        | 'reminderDate'
        | 'reminderTime'
        | 'dimension'
      >
    >
  ) => void;
  onAddCustomFolder: (folderName: string) => void;
  onAddCustomTag?: (tagName: string) => void;
  onUpdateBuJoStatus: (id: string, status: 'open' | 'done' | 'migrated' | 'canceled', migrateToDate?: string) => void;
  onDeleteBuJoEntry: (id: string) => void;
  onLogGoalProgress: (goalId: string, amount: number, dateKey?: string) => void;
  onUpdateDailyLog: (dateKey: string, patch: Partial<Omit<DailyTrackerLog, 'date' | 'goalProgress'>>) => void;
  onAddTransaction: (tx: Omit<FinanceTransaction, 'id'>) => void;
  onUpsertEmailAccount: (account: ConnectedEmailAccount) => void;
  onRemoveEmailAccount: (accountId: string) => void;
  onMergeCalendarEvents: (events: CalendarEventItem[], replaceSource?: 'google' | 'ics') => void;
  onAddLocalCalendarEvent: (ev: Omit<CalendarEventItem, 'id'>) => void;
  onAddCustomActivity?: (item: { labelTh: string; emoji: string; category: ActivityCategory }) => void;
  onDeleteCustomActivity?: (id: string) => void;
  onAddTodoItem?: (item: {
    title: string;
    dueDate?: string;
    priority?: TodoPriority;
    tags?: string[];
  }) => void;
  onToggleTodoItem?: (id: string) => void;
  onDeleteTodoItem?: (id: string) => void;
  onClearCompletedTodos?: () => void;
  onAddShoppingItem?: (item: {
    name: string;
    quantity?: string;
    estimatedPrice?: number;
    category?: ShoppingCategory;
  }) => void;
  onToggleShoppingItem?: (id: string) => void;
  onDeleteShoppingItem?: (id: string) => void;
  onClearCheckedShoppingItems?: () => void;
  onActionToast?: (title: string, detail?: string) => void;
}

type HorizonView = 'day' | 'week' | 'month' | 'year' | 'notes';

const BUJO_TYPES: {
  id: BuJoEntryType;
  symbol: string;
  emoji: string;
  labelTh: string;
  labelEn: string;
}[] = [
  { id: 'task', symbol: '•', emoji: '✅', labelTh: 'งาน', labelEn: 'Task' },
  { id: 'priority', symbol: '★', emoji: '⭐', labelTh: 'สำคัญ', labelEn: 'Priority' },
  { id: 'event', symbol: '○', emoji: '📅', labelTh: 'นัดหมาย', labelEn: 'Event' },
  { id: 'note', symbol: '—', emoji: '📝', labelTh: 'บันทึก', labelEn: 'Note' },
  { id: 'idea', symbol: '!', emoji: '💡', labelTh: 'ไอเดีย', labelEn: 'Idea' },
  { id: 'dream', symbol: '☾', emoji: '🌙', labelTh: 'ความฝัน', labelEn: 'Dream' },
  { id: 'meal', symbol: '◈', emoji: '🍲', labelTh: 'มื้ออาหาร', labelEn: 'Meal' },
];

const DAILY_SMART_TEMPLATES: {
  labelTh: string;
  labelEn: string;
  emoji: string;
  type: BuJoEntryType;
  folder: string;
  textTh: string;
  textEn: string;
}[] = [
  {
    labelTh: 'Top 3 วันนี้',
    labelEn: 'Top 3 Today',
    emoji: '🎯',
    type: 'priority',
    folder: 'งานและโปรเจกต์',
    textTh: 'Top 3 งานสำคัญวันนี้: 1) ',
    textEn: 'Top 3 priorities today: 1) ',
  },
  {
    labelTh: 'วัดความดัน',
    labelEn: 'BP & Health',
    emoji: '🩺',
    type: 'note',
    folder: 'สุขภาพและความดัน',
    textTh: 'ความดันวันนี้: ___/___ mmHg · ชีพจร ___',
    textEn: 'BP today: ___/___ mmHg · Pulse ___',
  },
  {
    labelTh: 'บันทึกขอบคุณ',
    labelEn: 'Gratitude',
    emoji: '🌿',
    type: 'note',
    folder: 'หน้าหลัก',
    textTh: 'เรื่องดีๆ ที่อยากขอบคุณวันนี้: ',
    textEn: 'Grateful today for: ',
  },
  {
    labelTh: 'มื้ออาหาร',
    labelEn: 'Meal Log',
    emoji: '🍲',
    type: 'meal',
    folder: 'หน้าหลัก',
    textTh: 'มื้อวันนี้: ',
    textEn: "Today's meal: ",
  },
];

export const PlannerView: React.FC<PlannerViewProps> = ({
  state,
  launchTarget,
  onConsumeLaunchTarget,
  onAddBuJoEntry,
  onUpdateBuJoEntry,
  onAddCustomFolder,
  onAddCustomTag,
  onUpdateBuJoStatus,
  onDeleteBuJoEntry,
  onLogGoalProgress,
  onUpdateDailyLog,
  onAddTransaction,
  onUpsertEmailAccount,
  onRemoveEmailAccount,
  onMergeCalendarEvents,
  onAddLocalCalendarEvent,
  onAddCustomActivity,
  onDeleteCustomActivity,
  onAddTodoItem,
  onToggleTodoItem,
  onDeleteTodoItem,
  onClearCompletedTodos,
  onAddShoppingItem,
  onToggleShoppingItem,
  onDeleteShoppingItem,
  onClearCheckedShoppingItems,
  onActionToast,
}) => {
  const isEn = state.language === 'en';
  const [horizon, setHorizon] = useState<HorizonView>('day');
  const [selectedDate, setSelectedDate] = useState<string>(formatLocalDateKey());
  const [notesInitialQuery, setNotesInitialQuery] = useState('');
  const [notesInitialFolder, setNotesInitialFolder] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (!launchTarget) return;
    if (launchTarget.horizon) setHorizon(launchTarget.horizon);
    if (launchTarget.date) setSelectedDate(launchTarget.date);
    setNotesInitialQuery(launchTarget.searchQuery || '');
    setNotesInitialFolder(launchTarget.folder);
    onConsumeLaunchTarget?.();
  }, [launchTarget, onConsumeLaunchTarget]);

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

  // Bullet Journal rapid logger (streamlined single folder/category + multi-tags)
  const [entryType, setEntryType] = useState<BuJoEntryType>('task');
  const [entryContent, setEntryContent] = useState('');
  const [entryFolder, setEntryFolder] = useState('หน้าหลัก');
  const [entryTags, setEntryTags] = useState<string[]>([]);
  const [entryNewTag, setEntryNewTag] = useState('');
  const [entryTime, setEntryTime] = useState('09:00');
  const [entryReminderOn, setEntryReminderOn] = useState(false);
  const [entryReminderDate, setEntryReminderDate] = useState(formatLocalDateKey());
  const [entryImages, setEntryImages] = useState<string[]>([]);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [customGoalInputs, setCustomGoalInputs] = useState<Record<string, string>>({});

  const availableTagList = useMemo(
    () => Array.from(new Set([...(state.customTags || DEFAULT_JOURNAL_TAGS), ...entryTags])),
    [state.customTags, entryTags]
  );

  // Finance quick logger
  const [txType, setTxType] = useState<'expense' | 'income' | 'saving'>('expense');
  const [txAmount, setTxAmount] = useState('');
  const [txNote, setTxNote] = useState('');
  const [txGoalId, setTxGoalId] = useState(
    state.goals.find((g) => g.dimension === 'finance')?.id || ''
  );

  // Google Workspace Sync states
  const [syncMessage, setSyncMessage] = useState('');
  const [syncBusy, setSyncBusy] = useState(false);
  const [activeEmailTab, setActiveEmailTab] = useState<'all' | 'work' | 'personal'>('all');

  // Confirmation modal for mutating Google Calendar
  const [pendingGoogleEvent, setPendingGoogleEvent] = useState<{
    title: string;
    date: string;
    startTime: string;
  } | null>(null);

  const selectedDateObj = useMemo(() => new Date(`${selectedDate}T00:00:00`), [selectedDate]);
  const tomorrowKey = useMemo(() => {
    const d = new Date(selectedDateObj);
    d.setDate(d.getDate() + 1);
    return formatLocalDateKey(d);
  }, [selectedDateObj]);

  const dayEntries = useMemo(
    () => state.bujoEntries.filter((e) => e.date === selectedDate),
    [state.bujoEntries, selectedDate]
  );

  const dayEvents = useMemo(
    () => state.calendarEvents.filter((e) => e.date === selectedDate),
    [state.calendarEvents, selectedDate]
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
      doneCount: number;
      eventsCount: number;
      foodEarned: number;
      firstDate: string;
    }[] = [];

    for (let i = 0; i < monthCells.length; i += 7) {
      const slice = monthCells.slice(i, i + 7).filter((c): c is string => Boolean(c));
      if (slice.length === 0) continue;
      const sliceSet = new Set(slice);
      const weekEntries = state.bujoEntries.filter((e) => sliceSet.has(e.date));
      const weekEvents = state.calendarEvents.filter((e) => sliceSet.has(e.date));
      const foodEarned = slice.reduce((sum, dateStr) => {
        return (
          sum +
          Object.values(state.dailyLogs[dateStr]?.goalFoodAwarded || {}).reduce(
            (s, n) => s + n,
            0
          )
        );
      }, 0);

      const firstDayNum = Number(slice[0].slice(8));
      const lastDayNum = Number(slice[slice.length - 1].slice(8));
      const monthShort = selectedDateObj.toLocaleDateString('th-TH', { month: 'short' });

      weeks.push({
        weekNum: weeks.length + 1,
        dates: slice,
        rangeLabel:
          firstDayNum === lastDayNum
            ? `${firstDayNum} ${monthShort}`
            : `${firstDayNum}–${lastDayNum} ${monthShort}`,
        entriesCount: weekEntries.length,
        doneCount: weekEntries.filter((e) => e.status === 'done').length,
        eventsCount: weekEvents.length,
        foodEarned,
        firstDate: slice[0],
      });
    }
    return weeks;
  }, [monthCells, state.bujoEntries, state.calendarEvents, state.dailyLogs, selectedDateObj]);

  const showNotice = (msg: string) => {
    setSyncMessage(msg);
    setTimeout(() => setSyncMessage(''), 4000);
  };

  const handleAddEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!entryContent.trim() && entryImages.length === 0) return;
    const folderToUse = entryFolder || 'หน้าหลัก';
    const contentText = entryContent.trim() || (isEn ? 'Photo note' : 'บันทึกภาพประกอบ');
    onAddBuJoEntry({
      date: selectedDate,
      type: entryType,
      content: contentText,
      topic: folderToUse,
      tags: entryTags.length > 0 ? entryTags : undefined,
      folder: folderToUse,
      dimension: inferDimensionFromFolder(folderToUse),
      time: entryReminderOn ? entryTime || '09:00' : undefined,
      images: entryImages.length > 0 ? entryImages : undefined,
      reminderEnabled: entryReminderOn,
      reminderDate: entryReminderOn ? entryReminderDate || selectedDate : undefined,
      reminderTime: entryReminderOn ? entryTime || '09:00' : undefined,
    });
    if (entryType === 'event' && entryContent.trim()) {
      onAddLocalCalendarEvent({
        title: entryContent.trim(),
        date: selectedDate,
        startTime: entryReminderOn && entryTime ? entryTime : isEn ? 'All day' : 'ทั้งวัน',
        source: 'local',
      });
    }
    const folderDisplay = getFolderLabel(folderToUse, state.language);
    onActionToast?.(
      isEn ? 'Journal entry saved' : 'เพิ่มบันทึกใหม่เรียบร้อยแล้ว',
      isEn
        ? `Added to "${folderDisplay}" (${selectedDate})`
        : `เพิ่มเข้าไปใน "${folderDisplay}" และรายการวันนี้แล้ว`
    );
    setEntryContent('');
    setEntryTags([]);
    setEntryNewTag('');
    setEntryTime('09:00');
    setEntryReminderOn(false);
    setEntryReminderDate(selectedDate);
    setEntryImages([]);
  };

  const handleAddFinanceTx = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(txAmount);
    if (!amt || amt <= 0) return;
    onAddTransaction({
      date: selectedDate,
      type: txType,
      amount: amt,
      category:
        txType === 'saving'
          ? isEn
            ? 'Goal Saving'
            : 'เงินออมตามเป้าหมาย'
          : txType === 'income'
          ? isEn
            ? 'Income'
            : 'รายรับ'
          : isEn
          ? 'General Expense'
          : 'ค่าใช้จ่ายทั่วไป',
      note:
        txNote.trim() ||
        (txType === 'saving'
          ? isEn
            ? 'Saving'
            : 'ออมเงิน'
          : txType === 'income'
          ? isEn
            ? 'Income'
            : 'รายรับ'
          : isEn
          ? 'Expense'
          : 'บันทึกรายการ'),
      linkedGoalId: txType === 'saving' && txGoalId ? txGoalId : undefined,
    });
    onActionToast?.(
      isEn ? 'Finance entry logged' : 'บันทึกรายการการเงินแล้ว',
      `${txType === 'expense' ? '-' : '+'}฿${amt.toLocaleString(isEn ? 'en-US' : 'th-TH')} ${
        txNote.trim() ? `· ${txNote.trim()}` : ''
      }`
    );
    setTxAmount('');
    setTxNote('');
  };

  const handleConnectGoogleAccount = async (role: EmailAccountRole) => {
    setSyncBusy(true);
    try {
      const { email, displayName, accessToken } = await connectGoogleWorkspaceAccount(role);
      const roleLabel =
        role === 'work' ? (isEn ? 'Work' : 'งาน') : isEn ? 'Personal' : 'ส่วนตัว';

      // Fetch Gmail summary and Google Calendar events independently so partial errors are reported clearly
      let gmailOk = false;
      let gmailErr = '';
      try {
        const accountSummary = await fetchGmailSummary(accessToken, email, displayName, role);
        onUpsertEmailAccount(accountSummary);
        gmailOk = true;
      } catch (e: any) {
        gmailErr = e?.message || 'Gmail sync failed';
      }

      // Fetch Google Calendar events (-1 month to +3 months across all visible calendars)
      const now = new Date();
      const timeMin = new Date(now.getFullYear(), now.getMonth() - 1, 1).toISOString();
      const timeMax = new Date(now.getFullYear(), now.getMonth() + 4, 0, 23, 59, 59).toISOString();
      let calCount = 0;
      let calErr = '';
      try {
        const gcalEvents = await fetchGoogleCalendarEvents(accessToken, role, timeMin, timeMax);
        onMergeCalendarEvents(gcalEvents);
        calCount = gcalEvents.length;
      } catch (e: any) {
        calErr = e?.message || 'Calendar sync failed';
      }

      if (calErr) {
        showNotice(
          gmailOk
            ? isEn
              ? `Gmail (${email}) connected, but Google Calendar failed: ${calErr}`
              : `เชื่อม Gmail (${email}) สำเร็จ แต่ปฏิทินยังไม่มา: ${calErr}`
            : calErr
        );
      } else {
        const msg = isEn
          ? `Connected ${roleLabel} (${email}) — synced ${calCount} Google Calendar events.`
          : `เชื่อมต่อบัญชี${roleLabel} (${email}) แล้ว · ดึงกิจกรรม Google Calendar มา ${calCount} รายการ`;
        showNotice(msg);
        onActionToast?.(
          isEn ? 'Google Workspace Synced' : 'ซิงค์ Gmail & ปฏิทินสำเร็จ',
          msg
        );
      }
      if (!gmailOk && gmailErr && !calErr) {
        showNotice(
          isEn
            ? `Synced ${calCount} Calendar events, but Gmail could not load: ${gmailErr}`
            : `ดึงปฏิทินมา ${calCount} รายการแล้ว แต่ Gmail ยังไม่พร้อม: ${gmailErr}`
        );
      }
    } catch (err: any) {
      showNotice(err?.message || 'การเชื่อมต่อถูกยกเลิกหรือมีข้อผิดพลาด');
    } finally {
      setSyncBusy(false);
    }
  };

  const handleRefreshAccount = async (account: ConnectedEmailAccount) => {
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

      let calCount = 0;
      let calErr = '';
      try {
        const updated = await fetchGmailSummary(
          token,
          account.email,
          account.displayName,
          account.role
        );
        onUpsertEmailAccount(updated);
      } catch {
        // Re-authenticate if token expired
        await handleConnectGoogleAccount(account.role);
        return;
      }

      try {
        const gcalEvents = await fetchGoogleCalendarEvents(token, account.role, timeMin, timeMax);
        onMergeCalendarEvents(gcalEvents);
        calCount = gcalEvents.length;
      } catch (e: any) {
        calErr = e?.message || '';
      }

      if (calErr) {
        showNotice(
          isEn
            ? `Refreshed Gmail (${account.email}), Calendar error: ${calErr}`
            : `อัปเดต Gmail แล้ว แต่ดึงปฏิทินไม่ได้: ${calErr}`
        );
      } else {
        const msg = isEn
          ? `Refreshed ${account.email} — synced ${calCount} calendar events.`
          : `อัปเดตข้อมูลจาก ${account.email} แล้ว · พบกิจกรรมปฏิทิน ${calCount} รายการ`;
        showNotice(msg);
        onActionToast?.(isEn ? 'Calendar & Gmail Updated' : 'อัปเดตปฏิทินและอีเมลแล้ว', msg);
      }
    } catch {
      showNotice('เซสชันหมดอายุ กรุณาเชื่อมต่อบัญชีใหม่อีกครั้ง');
    } finally {
      setSyncBusy(false);
    }
  };

  const confirmPushToGoogleCalendar = async () => {
    if (!pendingGoogleEvent) return;
    const token = getTokenForEmail();
    if (!token) {
      setPendingGoogleEvent(null);
      showNotice('กรุณาเชื่อมต่อบัญชี Google ด้านล่างก่อนส่งกิจกรรมไปปฏิทิน');
      return;
    }
    setSyncBusy(true);
    try {
      const created = await createGoogleCalendarEvent(token, pendingGoogleEvent);
      onMergeCalendarEvents([created]);
      showNotice(`เพิ่ม "${created.title}" ลงใน Google Calendar แล้ว`);
    } catch (err: any) {
      showNotice(err?.message || 'ไม่สามารถบันทึกกิจกรรมลง Google Calendar ได้');
    } finally {
      setSyncBusy(false);
      setPendingGoogleEvent(null);
    }
  };

  const handleExportIcs = () => {
    const ics = exportEventsToIcs(state.calendarEvents);
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bloomnote-calendar-${selectedDate}.ics`;
    a.click();
    URL.revokeObjectURL(url);
    showNotice('ส่งออกไฟล์ปฏิทิน .ics สำเร็จ');
  };

  const handleImportIcs = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const events = parseIcsEvents(text);
    onMergeCalendarEvents(events, 'ics');
    showNotice(`นำเข้ากิจกรรมจากไฟล์ .ics จำนวน ${events.length} รายการแล้ว`);
  };

  const shiftDate = (days: number) => {
    const d = new Date(selectedDateObj);
    d.setDate(d.getDate() + days);
    setSelectedDate(formatLocalDateKey(d));
  };

  const filteredEmails = useMemo(() => {
    return state.emailAccounts.filter((a) =>
      activeEmailTab === 'all' ? true : a.role === activeEmailTab
    );
  }, [state.emailAccounts, activeEmailTab]);

  return (
    <div className="space-y-6">
      {/* Digital Planner : Smart Journal Notebook Header + Index Tabs */}
      <section className="bg-white dark:bg-[#17211C] bujo-dots border border-black/8 dark:border-white/10 rounded-3xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D] flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[11px] font-semibold tracking-wide text-[#2F6B4F] dark:text-[#7AC49D]">
                Digital Planner · Smart Journal
              </div>
              <h1 className="text-xl sm:text-2xl font-semibold leading-tight">
                {isEn ? 'Smart Journal & Schedule' : 'สมุดบันทึกและตารางเวลา'}
              </h1>
              <p className="text-xs sm:text-sm text-[#5E6B63] dark:text-[#98A69D] mt-0.5">
                {getThaiFullDate(selectedDateObj, state.language)} ·{' '}
                {isEn
                  ? `${dayEntries.length} notes · ${dayEvents.length} events`
                  : `${dayEntries.length} บันทึก · ${dayEvents.length} นัดหมาย`}
              </p>
            </div>
          </div>

          <div
            data-tour="planner-tabs"
            className="inline-flex flex-wrap p-1 rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 self-start"
          >
            {(
              [
                { id: 'day', label: isEn ? 'Day' : 'รายวัน' },
                { id: 'week', label: isEn ? 'Week' : 'รายสัปดาห์' },
                { id: 'month', label: isEn ? 'Month' : 'รายเดือน' },
                { id: 'year', label: isEn ? 'Year' : 'รายปี' },
                { id: 'notes', label: isEn ? 'Notes & Tags' : 'คลังโน้ต & แท็ก' },
              ] as { id: HorizonView; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  if (
                    tab.id === 'notes' &&
                    (notesInitialFolder === 'shopping' || notesInitialFolder === 'todo')
                  ) {
                    setNotesInitialFolder('all');
                  }
                  setHorizon(tab.id);
                }}
                className={`min-h-[38px] px-3 rounded-xl text-xs font-medium whitespace-nowrap transition-colors flex items-center gap-1 ${
                  horizon === tab.id &&
                  !(
                    tab.id === 'notes' &&
                    (notesInitialFolder === 'shopping' || notesInitialFolder === 'todo')
                  )
                    ? 'bg-[#2F6B4F] text-white'
                    : 'text-[#5E6B63] dark:text-[#98A69D] hover:text-[#1A2620] dark:hover:text-white'
                }`}
              >
                {tab.id === 'notes' && <Search className="w-3.5 h-3.5" />}
                <span>{tab.label}</span>
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setNotesInitialFolder('todo');
                setHorizon('notes');
              }}
              className={`min-h-[38px] px-3 rounded-xl text-xs font-medium whitespace-nowrap transition-colors flex items-center gap-1 ${
                horizon === 'notes' && notesInitialFolder === 'todo'
                  ? 'bg-[#2F6B4F] text-white'
                  : 'text-[#5E6B63] dark:text-[#98A69D] hover:text-[#1A2620] dark:hover:text-white'
              }`}
            >
              <CheckSquare className="w-3.5 h-3.5" />
              <span>
                To-Do ({(state.todoList || []).filter((i) => !i.done).length})
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setNotesInitialFolder('shopping');
                setHorizon('notes');
              }}
              className={`min-h-[38px] px-3 rounded-xl text-xs font-medium whitespace-nowrap transition-colors flex items-center gap-1 ${
                horizon === 'notes' && notesInitialFolder === 'shopping'
                  ? 'bg-[#2F6B4F] text-white'
                  : 'text-[#5E6B63] dark:text-[#98A69D] hover:text-[#1A2620] dark:hover:text-white'
              }`}
            >
              <ShoppingCart className="w-3.5 h-3.5" />
              <span>
                {isEn ? 'Shopping' : 'ซื้อของ'} (
                {(state.shoppingList || []).filter((i) => !i.checked).length})
              </span>
            </button>
          </div>
        </div>
      </section>

      {syncMessage && (
        <div className="p-3.5 rounded-2xl bg-[#2F6B4F]/10 text-[#2F6B4F] dark:text-[#7AC49D] text-sm font-medium">
          {syncMessage}
        </div>
      )}

      {/* Horizontal Date Scroller (Mobile/Touch friendly) */}
      {horizon === 'day' && (
        <div className="flex items-center gap-1 sm:gap-2 min-w-0">
          <button
            type="button"
            onClick={() => shiftDate(-1)}
            aria-label="วันก่อนหน้า"
            className="min-h-[44px] w-9 sm:w-11 rounded-xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 flex items-center justify-center shrink-0"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <div className="grid grid-cols-7 gap-1 sm:gap-1.5 flex-1 min-w-0">
            {weekDates.map((wd) => {
              const active = wd.key === selectedDate;
              return (
                <button
                  key={wd.key}
                  type="button"
                  onClick={() => setSelectedDate(wd.key)}
                  className={`min-h-[52px] min-w-0 rounded-xl sm:rounded-2xl flex flex-col items-center justify-center text-xs transition-colors ${
                    active
                      ? 'bg-[#1A2620] text-white dark:bg-[#EDF2EE] dark:text-[#101714]'
                      : 'bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10'
                  }`}
                >
                  <span className="text-[10px] opacity-75">{wd.dayShort}</span>
                  <span className="text-xs sm:text-sm font-mono-num font-semibold mt-0.5">{wd.dayNum}</span>
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => shiftDate(1)}
            aria-label="วันถัดไป"
            className="min-h-[44px] w-9 sm:w-11 rounded-xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 flex items-center justify-center shrink-0"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* WEEK VIEW */}
      {horizon === 'week' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3">
          {weekDates.map((wd) => {
            const entries = state.bujoEntries.filter((e) => e.date === wd.key);
            const events = state.calendarEvents.filter((e) => e.date === wd.key);
            return (
              <div
                key={wd.key}
                className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-2xl p-3.5 space-y-2"
              >
                <button
                  type="button"
                  onClick={() => {
                    setSelectedDate(wd.key);
                    setHorizon('day');
                  }}
                  className="w-full text-left flex items-center justify-between pb-2 border-b border-black/6 dark:border-white/8"
                >
                  <span className="text-sm font-semibold">
                    {wd.dayShort} {wd.dayNum}
                  </span>
                  <span className="text-xs font-mono-num text-[#5E6B63]">
                    {entries.length + events.length} รายการ
                  </span>
                </button>
                <div className="space-y-1.5 text-xs">
                  {events.map((ev) => (
                    <div key={ev.id} className="text-[#2F6B4F] dark:text-[#7AC49D] truncate">
                      ○ {ev.startTime} {ev.title}
                    </div>
                  ))}
                  {entries.map((en) => (
                    <div
                      key={en.id}
                      className={`truncate ${en.status === 'done' ? 'line-through opacity-50' : ''}`}
                    >
                      • {en.content}
                    </div>
                  ))}
                  {entries.length === 0 && events.length === 0 && (
                    <p className="text-[#5E6B63]/60 italic">ว่าง</p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* MONTH VIEW */}
      {horizon === 'month' && (
        <div className="space-y-5">
          <div className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-4 sm:p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold">
                {selectedDateObj.toLocaleDateString('th-TH', { month: 'long', year: 'numeric' })}
              </h2>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const d = new Date(selectedDateObj);
                    d.setMonth(d.getMonth() - 1);
                    setSelectedDate(formatLocalDateKey(d));
                  }}
                  aria-label="เดือนก่อนหน้า"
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
                  aria-label="เดือนถัดไป"
                  className="min-h-[40px] min-w-[40px] rounded-xl border border-black/10 dark:border-white/10 flex items-center justify-center"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="grid grid-cols-7 gap-1 text-center text-xs text-[#5E6B63] mb-2">
              {['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'].map((d) => (
                <div key={d}>{d}</div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {monthCells.map((cell, idx) => {
                if (!cell) return <div key={`empty-${idx}`} />;
                const count =
                  state.bujoEntries.filter((e) => e.date === cell).length +
                  state.calendarEvents.filter((e) => e.date === cell).length;
                const foodEarned = Object.values(
                  state.dailyLogs[cell]?.goalFoodAwarded || {}
                ).reduce((sum, v) => sum + v, 0);
                const cellMood = state.dailyLogs[cell]?.moodScore;
                const moodMeta = cellMood ? MOOD_META[cellMood] : null;
                const active = cell === selectedDate;
                return (
                  <button
                    key={cell}
                    type="button"
                    onClick={() => {
                      setSelectedDate(cell);
                      setHorizon('day');
                    }}
                    title={moodMeta ? `${cell} · ${moodMeta.labelTh}` : cell}
                    className={`min-h-[66px] rounded-xl p-1.5 flex flex-col items-center justify-between text-xs transition-colors border ${
                      active
                        ? 'bg-[#2F6B4F] text-white border-[#2F6B4F]'
                        : 'bg-[#FAF8F4] dark:bg-white/5 hover:bg-black/5 border-transparent'
                    }`}
                  >
                    <span className="font-mono-num font-medium text-[11px]">
                      {Number(cell.slice(8))}
                    </span>
                    {moodMeta ? (
                      <span
                        className="w-7 h-7 rounded-full border-2 flex items-center justify-center text-sm leading-none"
                        style={{
                          borderColor: moodMeta.colorHex,
                          backgroundColor: active ? 'rgba(255,255,255,0.92)' : `${moodMeta.colorHex}26`,
                        }}
                        aria-label={moodMeta.labelTh}
                      >
                        {moodMeta.emoji}
                      </span>
                    ) : (
                      <span className="w-5 h-5 rounded-full border border-dashed border-black/15 dark:border-white/15" />
                    )}
                    <span className="text-[9px] opacity-80 font-mono-num truncate max-w-full">
                      {count > 0 ? `${count} งาน` : foodEarned > 0 ? `🐾${foodEarned}` : '—'}
                    </span>
                  </button>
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
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium">ปฏิทินสีอารมณ์ประจำเดือน</span>
                    <span className="font-mono-num text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                      บันทึกแล้ว {total} วัน
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {([5, 4, 3, 2, 1] as const).map((score) => {
                      const meta = MOOD_META[score];
                      return (
                        <div
                          key={score}
                          className="inline-flex items-center gap-1.5 px-2 py-1 rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/6 dark:border-white/8 text-[11px]"
                        >
                          <span
                            className="w-5 h-5 rounded-full border-2 flex items-center justify-center text-xs leading-none"
                            style={{
                              borderColor: meta.colorHex,
                              backgroundColor: `${meta.colorHex}24`,
                            }}
                            aria-hidden="true"
                          >
                            {meta.emoji}
                          </span>
                          <span>{meta.shortTh}</span>
                          <span className="font-mono-num font-semibold">{counts[score]}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })()}
          </div>

          {/* Weekly Summary Cards below Monthly Calendar */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold">สรุปรายสัปดาห์ของเดือนนี้</h3>
              <span className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
                แตะการ์ดเพื่อดูรายละเอียดรายสัปดาห์
              </span>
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
                    <span className="text-sm font-semibold">สัปดาห์ที่ {w.weekNum}</span>
                    <span className="text-xs font-mono-num text-[#5E6B63] dark:text-[#98A69D]">
                      {w.rangeLabel}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 pt-1 border-t border-black/6 dark:border-white/8 text-center">
                    <div>
                      <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">บันทึก/งาน</div>
                      <div className="text-sm font-mono-num font-semibold">
                        {w.doneCount}/{w.entriesCount}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">นัดหมาย</div>
                      <div className="text-sm font-mono-num font-semibold">{w.eventsCount}</div>
                    </div>
                    <div>
                      <div className="text-[11px] text-[#C26D27]">อาหารแมว</div>
                      <div className="text-sm font-mono-num font-semibold text-[#C26D27]">
                        +{w.foodEarned}
                      </div>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* YEAR VIEW */}
      {horizon === 'year' && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {Array.from({ length: 12 }, (_, mIdx) => {
            const year = selectedDateObj.getFullYear();
            const monthKey = `${year}-${String(mIdx + 1).padStart(2, '0')}`;
            const monthLabel = new Date(year, mIdx, 1).toLocaleDateString('th-TH', {
              month: 'long',
            });
            const mGoals = state.goals.filter((g) => g.targetDate.startsWith(monthKey));
            const mEvents = state.calendarEvents.filter((e) => e.date.startsWith(monthKey));
            const mFoodEarned = Object.entries(state.dailyLogs)
              .filter(([dateKey]) => dateKey.startsWith(monthKey))
              .reduce(
                (sum, [, log]) =>
                  sum +
                  Object.values(log.goalFoodAwarded || {}).reduce((s, n) => s + n, 0),
                0
              );
            return (
              <button
                key={monthKey}
                type="button"
                onClick={() => {
                  setSelectedDate(`${monthKey}-01`);
                  setHorizon('month');
                }}
                className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-2xl p-4 text-left space-y-1.5 hover:border-[#2F6B4F]"
              >
                <div className="text-base font-semibold">{monthLabel}</div>
                <div className="text-xs text-[#5E6B63] dark:text-[#98A69D] font-mono-num">
                  {mEvents.length} กิจกรรม · {mGoals.length} เป้าหมายครบกำหนด
                </div>
                <div className="text-xs text-[#2F6B4F] dark:text-[#7AC49D] font-mono-num">
                  อาหารแมวที่เก็บได้: {mFoodEarned.toLocaleString('th-TH')} หน่วย
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* SMART JOURNAL NOTES WORKSPACE */}
      {horizon === 'notes' && (
        <NotionNotesWorkspace
          entries={state.bujoEntries}
          folders={state.customFolders}
          availableTags={state.customTags || DEFAULT_JOURNAL_TAGS}
          language={state.language}
          initialQuery={notesInitialQuery}
          initialFolder={notesInitialFolder}
          todoList={state.todoList || []}
          onAddTodoItem={onAddTodoItem}
          onToggleTodoItem={onToggleTodoItem}
          onDeleteTodoItem={onDeleteTodoItem}
          onClearCompletedTodos={onClearCompletedTodos}
          shoppingList={state.shoppingList || []}
          onAddShoppingItem={onAddShoppingItem}
          onToggleShoppingItem={onToggleShoppingItem}
          onDeleteShoppingItem={onDeleteShoppingItem}
          onClearCheckedShoppingItems={onClearCheckedShoppingItems}
          onAddEntry={onAddBuJoEntry}
          onUpdateEntry={onUpdateBuJoEntry}
          onAddFolder={onAddCustomFolder}
          onAddTag={onAddCustomTag}
          onDeleteEntry={onDeleteBuJoEntry}
          onJumpToDate={(dateKey) => {
            setSelectedDate(dateKey);
            setHorizon('day');
          }}
          onActionToast={onActionToast}
        />
      )}

      {/* DAY WORKSPACE: Bullet Journal + Trackers + Calendar & Multi-Email */}
      {horizon === 'day' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {/* Column 1-2: Reports & Lists First, Entry Composer at Bottom */}
          <div className="lg:col-span-2 space-y-5">
            {/* Bullet Journal Entries List (First!) */}
            <div className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-5 bujo-dots space-y-3">
              <h3 className="text-base font-semibold">
                {isEn ? "Today's Notes & Reminders" : 'รายการบันทึกและแจ้งเตือนวันนี้'}
              </h3>
              {dayEntries.length === 0 && dayEvents.length === 0 ? (
                <p className="text-sm text-[#5E6B63] dark:text-[#98A69D] py-6 text-center">
                  {isEn
                    ? 'No entries for today yet. Scroll down to add a new note or use the + button.'
                    : 'ยังไม่มีบันทึกในวันนี้ เลื่อนลงด้านล่างหรือกดปุ่ม + เพื่อเพิ่มบันทึกใหม่ได้เลย'}
                </p>
              ) : (
                <div className="divide-y divide-black/6 dark:divide-white/8">
                  {dayEvents.map((ev) => (
                    <div key={ev.id} className="py-3 flex items-center justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <span className="w-7 h-7 rounded-lg bg-[#2F6B4F]/10 text-[#2F6B4F] dark:text-[#7AC49D] flex items-center justify-center text-sm shrink-0">
                          ○
                        </span>
                        <div className="min-w-0">
                          <div className="text-sm font-medium">{ev.title}</div>
                          <div className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
                            {ev.startTime}
                            {ev.endTime ? ` - ${ev.endTime}` : ''} ·{' '}
                            {ev.source === 'google'
                              ? `Google Calendar (${ev.accountLabel === 'work' ? 'งาน' : 'ส่วนตัว'})`
                              : ev.source === 'ics'
                              ? 'ปฏิทินที่นำเข้า'
                              : 'ปฏิทินส่วนตัว'}
                          </div>
                        </div>
                      </div>
                      {ev.source === 'local' && (
                        <button
                          type="button"
                          onClick={() =>
                            setPendingGoogleEvent({
                              title: ev.title,
                              date: ev.date,
                              startTime: ev.startTime === 'ทั้งวัน' ? '09:00' : ev.startTime,
                            })
                          }
                          className="min-h-[38px] px-3 rounded-xl border border-black/10 dark:border-white/15 text-xs whitespace-nowrap shrink-0"
                        >
                          ส่งไป Google Cal
                        </button>
                      )}
                    </div>
                  ))}

                  {dayEntries.map((entry) => {
                    const symbol =
                      entry.status === 'done'
                        ? '×'
                        : entry.status === 'migrated'
                        ? '>'
                        : BUJO_TYPES.find((t) => t.id === entry.type)?.symbol || '•';
                    return (
                      <div key={entry.id} className="py-3 space-y-2">
                        <div className="flex items-center justify-between gap-3">
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateBuJoStatus(
                                entry.id,
                                entry.status === 'done' ? 'open' : 'done'
                              )
                            }
                            className="flex items-start gap-3 text-left min-w-0 flex-1 min-h-[44px]"
                          >
                            <span
                              className={`w-7 h-7 rounded-lg border flex items-center justify-center text-sm font-mono-num shrink-0 mt-0.5 ${
                                entry.status === 'done'
                                  ? 'bg-[#2F6B4F] text-white border-[#2F6B4F]'
                                  : 'border-black/15 dark:border-white/20'
                              }`}
                            >
                              {symbol}
                            </span>
                            <div className="min-w-0">
                              <div
                                className={`text-sm ${
                                  entry.status === 'done' ? 'line-through opacity-55' : 'font-medium'
                                }`}
                              >
                                {entry.content}
                              </div>
                              <div className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
                                {getFolderLabel(entry.folder || entry.topic, state.language)}
                                {entry.reminderEnabled
                                  ? ` · ${isEn ? 'Reminder' : 'แจ้งเตือน'} ${entry.reminderDate || entry.date} ${entry.reminderTime || '09:00'}`
                                  : ''}
                                {entry.tags && entry.tags.length > 0 && (
                                  <span className="ml-1.5 text-[#2F6B4F] dark:text-[#7AC49D]">
                                    {entry.tags.map((tg) => `#${getTagLabel(tg, state.language)}`).join(' ')}
                                  </span>
                                )}
                              </div>
                            </div>
                          </button>

                          <div className="flex items-center gap-1 shrink-0">
                            {entry.reminderEnabled && (
                              <input
                                type="date"
                                value={entry.reminderDate || entry.date}
                                onChange={(e) =>
                                  onUpdateBuJoEntry(entry.id, { reminderDate: e.target.value })
                                }
                                aria-label="เปลี่ยนวันที่แจ้งเตือน"
                                className="hidden sm:block h-8 rounded-lg border border-[#2F6B4F]/30 bg-transparent px-1.5 text-[11px] font-mono-num text-[#2F6B4F] dark:text-[#7AC49D]"
                              />
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateBuJoEntry(entry.id, {
                                  reminderEnabled: !entry.reminderEnabled,
                                  reminderDate: entry.reminderDate || entry.date,
                                  reminderTime: entry.reminderTime || entry.time || '09:00',
                                })
                              }
                              title={entry.reminderEnabled ? 'ปิดการแจ้งเตือน' : 'เปิดการแจ้งเตือน'}
                              aria-label="สลับการแจ้งเตือนโน้ต"
                              className={`min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center transition-colors ${
                                entry.reminderEnabled
                                  ? 'bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D]'
                                  : 'text-[#5E6B63] hover:bg-black/5 dark:hover:bg-white/10'
                              }`}
                            >
                              {entry.reminderEnabled ? (
                                <Bell className="w-4 h-4" />
                              ) : (
                                <BellOff className="w-4 h-4" />
                              )}
                            </button>
                            {entry.status === 'open' && (
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateBuJoStatus(entry.id, 'migrated', tomorrowKey)
                                }
                                title="ย้ายไปพรุ่งนี้"
                                aria-label="ย้ายไปวันพรุ่งนี้"
                                className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 text-[#5E6B63]"
                              >
                                <ArrowRight className="w-4 h-4" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onDeleteBuJoEntry(entry.id)}
                              aria-label="ลบรายการ"
                              className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center hover:bg-rose-500/10 text-[#5E6B63] hover:text-rose-600"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        {entry.images && entry.images.length > 0 && (
                          <div className="pl-10 flex flex-wrap gap-2">
                            {entry.images.map((src, idx) => (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => setPreviewImage(src)}
                                className="w-16 h-16 rounded-xl overflow-hidden border border-black/10 dark:border-white/15"
                              >
                                <img
                                  src={src}
                                  alt={`รูปแนบ ${idx + 1}`}
                                  className="w-full h-full object-cover"
                                />
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Daily Trackers: Goal Trackers + Mood + Finance */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Goal & Mood Tracker */}
              <div className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-5 space-y-4">
                <h3 className="text-base font-semibold">
                  {isEn ? 'Daily Tracker & Mood' : 'Daily Tracker & อารมณ์'}
                </h3>
                <div className="space-y-3">
                  {orderedGoals.map((g) => {
                    const val = dayLog.goalProgress[g.id] || 0;
                    const pct = Math.min(100, Math.round((val / Math.max(1, g.dailyTarget)) * 100));
                    return (
                      <div key={g.id} className="space-y-1.5 text-sm">
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-medium truncate">{g.actionPlanTitle}</div>
                            <div className="text-xs font-mono-num text-[#5E6B63]">
                              {val.toLocaleString(isEn ? 'en-US' : 'th-TH')} /{' '}
                              {g.dailyTarget.toLocaleString(isEn ? 'en-US' : 'th-TH')} {g.unit} ({pct}%)
                            </div>
                          </div>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-black/6 dark:bg-white/10 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#2F6B4F] transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            const num = Number(customGoalInputs[g.id]);
                            if (!num || num <= 0) return;
                            onLogGoalProgress(g.id, num, selectedDate);
                            const nextVal = val + num;
                            const nextPct = Math.min(
                              100,
                              Math.round((nextVal / Math.max(1, g.dailyTarget)) * 100)
                            );
                            onActionToast?.(
                              isEn ? `Logged +${num} ${g.unit}` : `บันทึก +${num} ${g.unit} แล้ว`,
                              `${g.actionPlanTitle} · ${nextVal.toLocaleString(
                                isEn ? 'en-US' : 'th-TH'
                              )}/${g.dailyTarget.toLocaleString(isEn ? 'en-US' : 'th-TH')} (${nextPct}%)`
                            );
                            setCustomGoalInputs((prev) => ({ ...prev, [g.id]: '' }));
                          }}
                          className="flex items-center gap-1.5"
                        >
                          <input
                            type="number"
                            min={1}
                            step="any"
                            value={customGoalInputs[g.id] || ''}
                            onChange={(e) =>
                              setCustomGoalInputs((prev) => ({
                                ...prev,
                                [g.id]: e.target.value,
                              }))
                            }
                            placeholder={
                              isEn ? `Enter ${g.unit} (e.g. 25)` : `กรอกจำนวน${g.unit} เช่น 25`
                            }
                            className="flex-1 min-w-0 h-9 rounded-lg border border-black/10 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-2.5 text-xs font-mono-num"
                          />
                          <button
                            type="submit"
                            className="h-9 px-3 rounded-lg bg-[#2F6B4F] text-white text-xs font-medium shrink-0 hover:bg-[#25573F]"
                          >
                            {isEn ? 'Save' : 'บันทึก'}
                          </button>
                        </form>
                      </div>
                    );
                  })}
                </div>

                <div className="pt-2 border-t border-black/6 dark:border-white/8 space-y-3">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <div className="text-xs font-medium">
                        {isEn ? 'Daily Mood Tracker' : 'อารมณ์ประจำวัน (Mood Tracker)'}
                      </div>
                      {dayLog.moodScore && (
                        <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#5E6B63] dark:text-[#98A69D]">
                          <span
                            className="w-5 h-5 rounded-full border-2 flex items-center justify-center text-xs leading-none"
                            style={{
                              borderColor: MOOD_META[dayLog.moodScore].colorHex,
                              backgroundColor: `${MOOD_META[dayLog.moodScore].colorHex}24`,
                            }}
                            aria-hidden="true"
                          >
                            {MOOD_META[dayLog.moodScore].emoji}
                          </span>
                          <span>
                            {isEn
                              ? MOOD_META[dayLog.moodScore].labelEn
                              : MOOD_META[dayLog.moodScore].labelTh}
                          </span>
                        </div>
                      )}
                    </div>
                    <div className="grid grid-cols-5 gap-1.5">
                      {([5, 4, 3, 2, 1] as const).map((score) => {
                        const meta = MOOD_META[score];
                        const selected = dayLog.moodScore === score;
                        return (
                          <button
                            key={score}
                            type="button"
                            onClick={() => {
                              onUpdateDailyLog(selectedDate, { moodScore: score });
                              onActionToast?.(
                                isEn
                                  ? `Mood saved: ${meta.emoji} ${meta.shortEn}`
                                  : `บันทึกอารมณ์แล้ว: ${meta.emoji} ${meta.shortTh}`,
                                isEn ? 'Updated on your mood calendar' : 'อัปเดตในปฏิทินอารมณ์แล้ว'
                              );
                            }}
                            title={isEn ? meta.labelEn : meta.labelTh}
                            className={`min-h-[58px] rounded-xl border-2 flex flex-col items-center justify-center gap-0.5 transition-all ${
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
                            <span
                              className="w-8 h-8 rounded-full border-2 flex items-center justify-center text-base leading-none"
                              style={{
                                borderColor: meta.colorHex,
                                backgroundColor: `${meta.colorHex}26`,
                              }}
                              aria-hidden="true"
                            >
                              {meta.emoji}
                            </span>
                            <span className="text-[10px] font-medium leading-none truncate max-w-full px-0.5">
                              {isEn ? meta.shortEn : meta.shortTh}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Topic-Colored Daily Activities + Custom Activity Creator */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium">กิจกรรมวันนี้</span>
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-mono-num text-[#5E6B63] dark:text-[#98A69D]">
                          {(dayLog.activities || []).length} กิจกรรม
                        </span>
                        {onAddCustomActivity && (
                          <button
                            type="button"
                            onClick={() => setAddingActivity((v) => !v)}
                            className="text-[11px] font-medium text-[#2F6B4F] dark:text-[#7AC49D] hover:underline"
                          >
                            {addingActivity ? 'ปิด' : '+ เพิ่มกิจกรรมเอง'}
                          </button>
                        )}
                      </div>
                    </div>

                    {addingActivity && onAddCustomActivity && (
                      <div className="p-3 rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/10 dark:border-white/12 space-y-2.5">
                        <div className="flex gap-1.5">
                          <span className="w-9 h-9 rounded-xl bg-white dark:bg-[#101714] border border-black/10 dark:border-white/15 flex items-center justify-center text-base shrink-0">
                            {newActEmoji}
                          </span>
                          <input
                            type="text"
                            value={newActLabel}
                            onChange={(e) => setNewActLabel(e.target.value)}
                            placeholder="ชื่อกิจกรรม เช่น โยคะ, เล่นกับแมว..."
                            className="flex-1 min-w-0 h-9 rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-2.5 text-xs"
                          />
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {ACTIVITY_EMOJI_CHOICES.slice(0, 16).map((em) => (
                            <button
                              key={em}
                              type="button"
                              onClick={() => setNewActEmoji(em)}
                              className={`w-7 h-7 rounded-lg text-sm flex items-center justify-center border ${
                                newActEmoji === em
                                  ? 'border-[#2F6B4F] bg-[#2F6B4F]/15'
                                  : 'border-transparent hover:bg-black/5 dark:hover:bg-white/10'
                              }`}
                            >
                              {em}
                            </button>
                          ))}
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {ACTIVITY_CATEGORY_LIST.map((cat) => {
                            const activeCat = newActCategory === cat.id;
                            return (
                              <button
                                key={cat.id}
                                type="button"
                                onClick={() => setNewActCategory(cat.id)}
                                className="h-7 px-2 rounded-lg text-[10px] font-medium border flex items-center gap-1"
                                style={
                                  activeCat
                                    ? {
                                        borderColor: cat.colorHex,
                                        backgroundColor: `${cat.colorHex}24`,
                                        color: cat.colorHex,
                                      }
                                    : { borderColor: 'rgba(128,128,128,0.2)' }
                                }
                              >
                                <span
                                  className="w-2 h-2 rounded-full shrink-0"
                                  style={{ backgroundColor: cat.colorHex }}
                                />
                                <span>{cat.labelTh}</span>
                              </button>
                            );
                          })}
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
                          บันทึกกิจกรรมนี้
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
                                if (!active) {
                                  onActionToast?.(
                                    isEn
                                      ? `Logged ${act.emoji} ${actLabel}`
                                      : `บันทึกกิจกรรม ${act.emoji} ${actLabel} แล้ว`
                                  );
                                }
                              }}
                              className={`min-h-[32px] px-2.5 border text-[11px] font-medium inline-flex items-center gap-1 transition-all ${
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
                                      backgroundColor: `${catMeta.colorHex}0D`,
                                      borderColor: `${catMeta.colorHex}35`,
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
                                aria-label={isEn ? `Delete ${actLabel}` : `ลบกิจกรรม ${actLabel}`}
                                className="min-h-[32px] px-1.5 rounded-r-xl border text-[10px] hover:bg-rose-500/15 hover:text-rose-600"
                                style={{
                                  backgroundColor: `${catMeta.colorHex}0D`,
                                  borderColor: `${catMeta.colorHex}35`,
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

              {/* Financial Tracker */}
              <div className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-5 space-y-3">
                <div className="flex items-center gap-2">
                  <Wallet className="w-4 h-4 text-[#7B4FA3]" />
                  <h3 className="text-base font-semibold">
                    {isEn ? 'Income, Expenses & Savings' : 'บันทึกรายรับ-จ่ายและออมเงิน'}
                  </h3>
                </div>
                <form onSubmit={handleAddFinanceTx} className="space-y-2.5">
                  <div className="grid grid-cols-3 gap-1.5">
                    {[
                      { id: 'expense', label: isEn ? 'Expense' : 'รายจ่าย' },
                      { id: 'saving', label: isEn ? 'Saving' : 'ออมเงิน' },
                      { id: 'income', label: isEn ? 'Income' : 'รายรับ' },
                    ].map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setTxType(t.id as 'expense' | 'income' | 'saving')}
                        className={`min-h-[38px] rounded-xl text-xs font-medium ${
                          txType === t.id
                            ? 'bg-[#1A2620] text-white dark:bg-[#EDF2EE] dark:text-[#101714]'
                            : 'bg-[#FAF8F4] dark:bg-white/5'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min={1}
                      value={txAmount}
                      onChange={(e) => setTxAmount(e.target.value)}
                      placeholder={isEn ? 'Amount (฿)' : 'จำนวนเงิน (บาท)'}
                      className="w-32 min-h-[42px] rounded-xl border border-black/12 dark:border-white/15 bg-transparent px-3 text-sm font-mono-num"
                    />
                    <input
                      type="text"
                      value={txNote}
                      onChange={(e) => setTxNote(e.target.value)}
                      placeholder={isEn ? 'Note...' : 'รายละเอียด...'}
                      className="flex-1 min-h-[42px] rounded-xl border border-black/12 dark:border-white/15 bg-transparent px-3 text-sm"
                    />
                  </div>
                  {txType === 'saving' && state.goals.length > 0 && (
                    <select
                      value={txGoalId}
                      onChange={(e) => setTxGoalId(e.target.value)}
                      className="w-full min-h-[40px] rounded-xl border border-black/10 dark:border-white/15 bg-white dark:bg-[#101714] px-2.5 text-xs"
                    >
                      <option value="">
                        {isEn
                          ? 'Link to a finance goal (earns food for Calico)'
                          : 'เชื่อมกับเป้าหมายการเงิน (รับอาหารให้น้องแมวสามสี)'}
                      </option>
                      {state.goals.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.title}
                        </option>
                      ))}
                    </select>
                  )}
                  <button
                    type="submit"
                    className="w-full min-h-[42px] rounded-xl bg-[#2F6B4F] text-white text-xs font-medium"
                  >
                    {isEn ? 'Save Transaction' : 'บันทึกรายการการเงิน'}
                  </button>
                </form>

                <div className="pt-2 border-t border-black/6 dark:border-white/8 space-y-1.5 text-xs max-h-32 overflow-y-auto">
                  {dayTransactions.map((tx) => (
                    <div key={tx.id} className="flex justify-between gap-2">
                      <span className="truncate">{tx.note}</span>
                      <span className="font-mono-num font-semibold shrink-0">
                        {tx.type === 'expense' ? '-' : '+'}
                        {state.privacy.hideFinancialAmounts
                          ? '•••'
                          : tx.amount.toLocaleString(isEn ? 'en-US' : 'th-TH')}{' '}
                        ฿
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Bullet Journal Entry Composer placed cleanly at the BOTTOM after reports */}
            <form
              id="planner-note-composer"
              onSubmit={handleAddEntry}
              className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-5 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-semibold flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D]" />
                  <span>{isEn ? 'Add New Note (Smart Journal)' : 'เพิ่มบันทึกใหม่ (Smart Journal)'}</span>
                </h2>
                <span className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
                  {isEn
                    ? 'Templates, photo attachments & reminders'
                    : 'เลือกเทมเพลตด่วน แนบรูปภาพ และตั้งเตือนได้'}
                </span>
              </div>

              {/* 1-Click Smart Journal Templates */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {DAILY_SMART_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.labelTh}
                    type="button"
                    onClick={() => {
                      setEntryType(tpl.type);
                      setEntryFolder(tpl.folder);
                      setEntryContent(isEn ? tpl.textEn : tpl.textTh);
                    }}
                    className="min-h-[34px] px-2.5 rounded-xl bg-[#FAF6EC] dark:bg-white/5 border border-black/8 dark:border-white/10 hover:border-[#2F6B4F] text-[11px] font-medium whitespace-nowrap shrink-0 flex items-center gap-1"
                  >
                    <span aria-hidden="true">{tpl.emoji}</span>
                    <span>{isEn ? tpl.labelEn : tpl.labelTh}</span>
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {BUJO_TYPES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setEntryType(t.id)}
                    className={`min-h-[38px] px-3 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                      entryType === t.id
                        ? 'bg-[#1A2620] text-white dark:bg-[#EDF2EE] dark:text-[#101714]'
                        : 'bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10'
                    }`}
                  >
                    <span aria-hidden="true">{t.emoji}</span>
                    <span>{isEn ? t.labelEn : t.labelTh}</span>
                  </button>
                ))}
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={entryContent}
                  onChange={(e) => setEntryContent(e.target.value)}
                  placeholder={
                    isEn
                      ? 'Write a task, event, idea, dream, or health log...'
                      : 'พิมพ์สิ่งที่ต้องทำ นัดหมาย ไอเดีย ความฝัน หรือบันทึกสุขภาพ...'
                  }
                  className="flex-1 min-h-[46px] rounded-2xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-4 text-sm"
                />
                <div className="flex items-center gap-2 shrink-0">
                  <label
                    title={isEn ? 'Attach images' : 'แนบรูปภาพประกอบโน้ต'}
                    className="min-h-[46px] min-w-[46px] px-3 rounded-2xl border border-black/12 dark:border-white/15 flex items-center justify-center gap-1.5 text-xs font-medium cursor-pointer hover:bg-black/5 dark:hover:bg-white/10"
                  >
                    <ImagePlus className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D]" />
                    <span className="sm:hidden lg:inline">{isEn ? 'Photo' : 'แนบรูป'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      className="hidden"
                      onChange={async (e) => {
                        if (!e.target.files) return;
                        const imgs = await compressImageFiles(e.target.files, 4);
                        setEntryImages((prev) => [...prev, ...imgs].slice(0, 4));
                        e.target.value = '';
                      }}
                    />
                  </label>
                  <button
                    type="submit"
                    className="flex-1 sm:flex-initial min-h-[46px] px-5 rounded-2xl bg-[#2F6B4F] text-white text-sm font-medium hover:bg-[#25573F] shrink-0 flex items-center justify-center gap-1.5"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{isEn ? 'Add Note' : 'เพิ่มบันทึก'}</span>
                  </button>
                </div>
              </div>

              {entryImages.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {entryImages.map((src, idx) => (
                    <div
                      key={idx}
                      className="relative w-16 h-16 rounded-xl overflow-hidden border border-black/10 dark:border-white/15"
                    >
                      <img
                        src={src}
                        alt={isEn ? 'Attachment preview' : 'รูปตัวอย่าง'}
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setEntryImages((prev) => prev.filter((_, i) => i !== idx))
                        }
                        aria-label={isEn ? 'Remove image' : 'ลบรูปแนบ'}
                        className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-black/70 text-white flex items-center justify-center"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Multi-Tag Picker for Day Note */}
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] flex items-center gap-1 mr-0.5">
                    <Hash className="w-3 h-3" />
                    <span>{isEn ? 'Tags (multi):' : 'แท็ก (เลือกได้หลายอัน):'}</span>
                  </span>
                  {availableTagList.map((tg) => {
                    const active = entryTags.includes(tg);
                    return (
                      <button
                        key={tg}
                        type="button"
                        onClick={() =>
                          setEntryTags((prev) =>
                            prev.includes(tg) ? prev.filter((x) => x !== tg) : [...prev, tg]
                          )
                        }
                        className={`min-h-[28px] px-2.5 rounded-lg text-[11px] font-medium border transition-colors ${
                          active
                            ? 'bg-[#2F6B4F] text-white border-[#2F6B4F]'
                            : 'bg-[#FAF8F4] dark:bg-white/5 border-black/10 dark:border-white/12 text-[#324039] dark:text-[#C5D1CA] hover:border-[#2F6B4F]'
                        }`}
                      >
                        #{getTagLabel(tg, state.language)}
                      </button>
                    );
                  })}
                  <input
                    type="text"
                    value={entryNewTag}
                    onChange={(e) => setEntryNewTag(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        const clean = entryNewTag.trim().replace(/^#/, '');
                        if (!clean) return;
                        onAddCustomTag?.(clean);
                        setEntryTags((prev) => (prev.includes(clean) ? prev : [...prev, clean]));
                        setEntryNewTag('');
                      }
                    }}
                    placeholder={isEn ? '+ New tag' : '+ เพิ่มแท็ก'}
                    className="w-24 h-7 rounded-lg border border-black/10 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-2 text-[11px]"
                  />
                </div>
              </div>

              {/* Streamlined Single Category/Folder Selector + Reminder Toggle (No clock input when Reminder is OFF) */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 text-xs">
                <select
                  value={entryFolder}
                  onChange={(e) => setEntryFolder(e.target.value)}
                  aria-label={isEn ? 'Category / Folder' : 'หมวดหมู่ / โฟลเดอร์'}
                  className="flex-1 min-h-[40px] rounded-xl border border-black/10 dark:border-white/15 bg-white dark:bg-[#101714] px-2.5"
                >
                  {state.customFolders.map((folder) => (
                    <option key={folder} value={folder}>
                      {isEn
                        ? `Folder: ${getFolderLabel(folder, 'en')}`
                        : `หมวดหมู่ / โฟลเดอร์: ${folder}`}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    const next = !entryReminderOn;
                    setEntryReminderOn(next);
                    if (next) {
                      setEntryReminderDate(selectedDate);
                      if (!entryTime) setEntryTime('09:00');
                    }
                  }}
                  title={
                    entryReminderOn
                      ? isEn
                        ? 'Reminder on'
                        : 'เปิดการแจ้งเตือนโน้ตนี้'
                      : isEn
                      ? 'Reminder off'
                      : 'ปิดการแจ้งเตือนโน้ตนี้'
                  }
                  className={`min-h-[40px] px-3.5 rounded-xl border flex items-center justify-center gap-1.5 shrink-0 transition-colors ${
                    entryReminderOn
                      ? 'bg-[#2F6B4F] text-white border-[#2F6B4F]'
                      : 'bg-white dark:bg-[#101714] border-black/10 dark:border-white/15 text-[#5E6B63]'
                  }`}
                >
                  {entryReminderOn ? <Bell className="w-3.5 h-3.5" /> : <BellOff className="w-3.5 h-3.5" />}
                  <span className="text-xs font-medium">
                    {entryReminderOn
                      ? isEn
                        ? 'Reminder On'
                        : 'เปิดแจ้งเตือน'
                      : isEn
                      ? 'No Reminder'
                      : 'ไม่แจ้งเตือน'}
                  </span>
                </button>
              </div>
              {entryReminderOn && (
                <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-[#2F6B4F] dark:text-[#7AC49D]">
                  <span>{isEn ? 'Remind on date:' : 'กำหนดวันที่ต้องการให้แจ้งเตือน:'}</span>
                  <input
                    type="date"
                    value={entryReminderDate}
                    onChange={(e) => setEntryReminderDate(e.target.value)}
                    aria-label={isEn ? 'Reminder date' : 'เลือกวันที่แจ้งเตือน'}
                    className="h-8 rounded-lg border border-[#2F6B4F]/35 bg-[#FAF8F4] dark:bg-[#101714] px-2 font-mono-num text-xs"
                  />
                  <span>{isEn ? 'Time:' : 'เวลา:'}</span>
                  <input
                    type="time"
                    value={entryTime || '09:00'}
                    onChange={(e) => setEntryTime(e.target.value)}
                    aria-label={isEn ? 'Reminder time' : 'เลือกเวลาแจ้งเตือน'}
                    className="h-8 rounded-lg border border-[#2F6B4F]/35 bg-[#FAF8F4] dark:bg-[#101714] px-2 font-mono-num text-xs"
                  />
                </div>
              )}
            </form>
          </div>

          {/* Column 3: Google Calendar Sync + Multi-Account Email (Work vs Personal) */}
          <div className="space-y-5">
            {/* Calendar Sync Panel */}
            <div className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-5 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-[#2F6B4F]" />
                  <h3 className="text-base font-semibold">
                    {isEn ? 'Calendar Sync' : 'ซิงค์ปฏิทิน'}
                  </h3>
                </div>
                <span className="text-[11px] font-mono-num text-[#2F6B4F] dark:text-[#7AC49D]">
                  {state.calendarEvents.filter((e) => e.source === 'google').length}{' '}
                  {isEn ? 'Google events' : 'นัดหมาย Google'}
                </span>
              </div>
              <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] leading-relaxed">
                {isEn
                  ? 'Sync all your Google Calendars (-1 to +3 months) or import/export .ics files for Apple & Outlook Calendar.'
                  : 'ดึงตารางนัดหมายจาก Google Calendar ทุกปฏิทิน (-1 ถึง +3 เดือน) หรือนำเข้า/ส่งออกไฟล์ .ics (ติ๊กอนุญาตสิทธิ์ปฏิทินตอนล็อกอินด้วยนะคะ)'}
              </p>

              <button
                type="button"
                disabled={syncBusy}
                onClick={() => handleConnectGoogleAccount('personal')}
                className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#2F6B4F] text-white text-xs font-medium hover:bg-[#25573F] flex items-center justify-center gap-1.5 disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncBusy ? 'animate-spin' : ''}`} />
                <span>
                  {isEn
                    ? 'Sync Google Calendar Now'
                    : 'ซิงค์ Google Calendar ตอนนี้ (ขอสิทธิ์ปฏิทิน)'}
                </span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleExportIcs}
                  className="min-h-[42px] px-3 rounded-xl border border-black/12 dark:border-white/15 text-xs font-medium flex items-center justify-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Export .ics' : 'ส่งออก .ics'}</span>
                </button>
                <label className="min-h-[42px] px-3 rounded-xl border border-black/12 dark:border-white/15 text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Import .ics' : 'นำเข้า .ics'}</span>
                  <input
                    type="file"
                    accept=".ics,text/calendar,*/*"
                    onChange={handleImportIcs}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            {/* Multi-Account Email Sync (Work vs Personal) */}
            <div className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-5 space-y-4">
              <div>
                <div className="flex items-center gap-2">
                  <Mail className="w-4 h-4 text-[#2F6B4F]" />
                  <h3 className="text-base font-semibold">เชื่อมอีเมลหลายบัญชี</h3>
                </div>
                <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] mt-1">
                  แยกกล่องจดหมายงานและส่วนตัวออกจากกันอย่างเป็นระเบียบ (โทเค็นเก็บเฉพาะในหน่วยความจำชั่วคราว)
                </p>
              </div>

              {/* Official-style Google Workspace Sign-In buttons for Work & Personal */}
              <div className="grid grid-cols-1 gap-2">
                <button
                  type="button"
                  disabled={syncBusy}
                  onClick={() => handleConnectGoogleAccount('work')}
                  className="min-h-[44px] px-3.5 rounded-xl border border-black/15 dark:border-white/20 bg-white dark:bg-[#101714] text-xs font-medium flex items-center justify-center gap-2 hover:bg-black/5 disabled:opacity-50"
                >
                  <Briefcase className="w-4 h-4 text-amber-700 dark:text-amber-300" />
                  <span>เชื่อมต่อบัญชี Google (อีเมลงาน)</span>
                </button>
                <button
                  type="button"
                  disabled={syncBusy}
                  onClick={() => handleConnectGoogleAccount('personal')}
                  className="min-h-[44px] px-3.5 rounded-xl border border-black/15 dark:border-white/20 bg-white dark:bg-[#101714] text-xs font-medium flex items-center justify-center gap-2 hover:bg-black/5 disabled:opacity-50"
                >
                  <User className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D]" />
                  <span>เชื่อมต่อบัญชี Google (อีเมลส่วนตัว)</span>
                </button>
              </div>

              {/* Filter Work vs Personal */}
              {state.emailAccounts.length > 0 && (
                <>
                  <div className="flex gap-1 p-1 rounded-xl bg-[#FAF8F4] dark:bg-white/5 text-xs">
                    {[
                      { id: 'all', label: 'ทั้งหมด' },
                      { id: 'work', label: 'งาน' },
                      { id: 'personal', label: 'ส่วนตัว' },
                    ].map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setActiveEmailTab(t.id as any)}
                        className={`flex-1 min-h-[36px] rounded-lg font-medium ${
                          activeEmailTab === t.id
                            ? 'bg-white dark:bg-[#17211C] shadow-sm'
                            : 'text-[#5E6B63]'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>

                  <div className="space-y-4">
                    {filteredEmails.map((acc) => (
                      <div
                        key={acc.id}
                        className="rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/6 dark:border-white/10 p-3.5 space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-xs font-semibold truncate">
                              {acc.role === 'work' ? 'อีเมลงาน' : 'อีเมลส่วนตัว'} · {acc.email}
                            </div>
                            <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                              ซิงค์ล่าสุด {acc.lastSyncedAt} · ยังไม่อ่าน {acc.unreadCount}
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleRefreshAccount(acc)}
                              aria-label="รีเฟรชอีเมล"
                              className="p-2 rounded-lg hover:bg-black/5"
                            >
                              <RefreshCw className={`w-3.5 h-3.5 ${syncBusy ? 'animate-spin' : ''}`} />
                            </button>
                            <button
                              type="button"
                              onClick={() => onRemoveEmailAccount(acc.id)}
                              aria-label="ยกเลิกเชื่อมบัญชี"
                              className="p-2 rounded-lg hover:bg-rose-500/10 text-rose-600"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="space-y-2 divide-y divide-black/6 dark:divide-white/8">
                          {acc.messages.map((msg) => (
                            <div key={msg.id} className="pt-2 first:pt-0 text-xs space-y-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className={msg.unread ? 'font-semibold' : 'font-medium'}>
                                  {msg.from}
                                </span>
                                <span className="text-[10px] text-[#5E6B63] shrink-0">
                                  {msg.date}
                                </span>
                              </div>
                              <div className="truncate font-medium">{msg.subject}</div>
                              <button
                                type="button"
                                onClick={() => {
                                  onAddBuJoEntry({
                                    date: selectedDate,
                                    type: 'task',
                                    content: `ตอบอีเมล: ${msg.subject}`,
                                    topic: acc.role === 'work' ? 'งาน' : 'ส่วนตัว',
                                    dimension: acc.role === 'work' ? 'work' : 'relationships',
                                  });
                                  showNotice('เพิ่มเป็นงานใน Bullet Journal วันนี้แล้ว');
                                }}
                                className="text-[11px] text-[#2F6B4F] dark:text-[#7AC49D] font-medium"
                              >
                                + เพิ่มเป็นงานวันนี้
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Dialog before mutating Google Calendar */}
      {pendingGoogleEvent && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm bg-white dark:bg-[#17211C] rounded-3xl p-6 border border-black/10 dark:border-white/10 space-y-4">
            <h3 className="text-base font-semibold">ยืนยันการเพิ่มกิจกรรมลง Google Calendar</h3>
            <p className="text-sm text-[#5E6B63] dark:text-[#98A69D]">
              คุณต้องการสร้างกิจกรรม <strong>“{pendingGoogleEvent.title}”</strong> ในวันที่{' '}
              <span className="font-mono-num">{pendingGoogleEvent.date}</span> เวลา{' '}
              <span className="font-mono-num">{pendingGoogleEvent.startTime}</span> บน Google Calendar ของคุณใช่หรือไม่?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingGoogleEvent(null)}
                className="min-h-[42px] px-4 rounded-xl border border-black/12 dark:border-white/15 text-sm"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={confirmPushToGoogleCalendar}
                className="min-h-[42px] px-4 rounded-xl bg-[#2F6B4F] text-white text-sm font-medium flex items-center gap-1.5"
              >
                <Check className="w-4 h-4" />
                <span>ยืนยันส่งกิจกรรม</span>
              </button>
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
              aria-label="ปิดภาพตัวอย่าง"
              className="absolute -top-10 right-0 w-9 h-9 rounded-full bg-white/15 text-white flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={previewImage}
              alt="ภาพประกอบโน้ต"
              className="w-full max-h-[82vh] object-contain rounded-2xl bg-black"
            />
          </div>
        </div>
      )}
    </div>
  );
};
