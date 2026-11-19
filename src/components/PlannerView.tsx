import React, { useMemo, useState } from 'react';
import {
  Bell,
  BellOff,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  ImagePlus,
  Mail,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  Wallet,
  ArrowRight,
  Briefcase,
  User,
  X,
} from 'lucide-react';
import { NotionNotesWorkspace } from './NotionNotesWorkspace';
import { compressImageFiles } from '../utils/imageAttachment';
import {
  DIMENSIONS,
  DIMENSION_MAP,
  MOOD_META,
  formatLocalDateKey,
  getThaiFullDate,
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
  AppState,
  BuJoEntry,
  BuJoEntryType,
  CalendarEventItem,
  ConnectedEmailAccount,
  EmailAccountRole,
  FinanceTransaction,
  LifeDimension,
} from '../types/journal';

interface PlannerViewProps {
  state: AppState;
  onAddBuJoEntry: (entry: Omit<BuJoEntry, 'id' | 'createdAt' | 'status'>) => void;
  onUpdateBuJoEntry: (
    id: string,
    patch: Partial<
      Pick<
        BuJoEntry,
        | 'content'
        | 'topic'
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
  onUpdateBuJoStatus: (id: string, status: 'open' | 'done' | 'migrated' | 'canceled', migrateToDate?: string) => void;
  onDeleteBuJoEntry: (id: string) => void;
  onLogGoalProgress: (goalId: string, amount: number, dateKey?: string) => void;
  onUpdateDailyLog: (dateKey: string, patch: { moodScore?: 1 | 2 | 3 | 4 | 5; moodTags?: string[]; moodReason?: string }) => void;
  onAddTransaction: (tx: Omit<FinanceTransaction, 'id'>) => void;
  onUpsertEmailAccount: (account: ConnectedEmailAccount) => void;
  onRemoveEmailAccount: (accountId: string) => void;
  onMergeCalendarEvents: (events: CalendarEventItem[], replaceSource?: 'google' | 'ics') => void;
  onAddLocalCalendarEvent: (ev: Omit<CalendarEventItem, 'id'>) => void;
}

type HorizonView = 'day' | 'week' | 'month' | 'year' | 'notes';

const BUJO_TYPES: { id: BuJoEntryType; symbol: string; label: string }[] = [
  { id: 'task', symbol: '•', label: 'งาน (Task)' },
  { id: 'priority', symbol: '★', label: 'สำคัญ (Priority)' },
  { id: 'event', symbol: '○', label: 'นัดหมาย (Event)' },
  { id: 'note', symbol: '—', label: 'บันทึก (Note)' },
  { id: 'idea', symbol: '!', label: 'ไอเดีย (Idea)' },
  { id: 'dream', symbol: '☾', label: 'ความฝัน (Dream)' },
  { id: 'meal', symbol: '◈', label: 'มื้ออาหาร (Meal)' },
];

export const PlannerView: React.FC<PlannerViewProps> = ({
  state,
  onAddBuJoEntry,
  onUpdateBuJoEntry,
  onAddCustomFolder,
  onUpdateBuJoStatus,
  onDeleteBuJoEntry,
  onLogGoalProgress,
  onUpdateDailyLog,
  onAddTransaction,
  onUpsertEmailAccount,
  onRemoveEmailAccount,
  onMergeCalendarEvents,
  onAddLocalCalendarEvent,
}) => {
  const [horizon, setHorizon] = useState<HorizonView>('day');
  const [selectedDate, setSelectedDate] = useState<string>(formatLocalDateKey());

  // Bullet Journal rapid logger
  const [entryType, setEntryType] = useState<BuJoEntryType>('task');
  const [entryContent, setEntryContent] = useState('');
  const [entryTopic, setEntryTopic] = useState('ทั่วไป');
  const [customTopicInput, setCustomTopicInput] = useState('');
  const [entryFolder, setEntryFolder] = useState('หน้าหลัก');
  const [entryDimension, setEntryDimension] = useState<LifeDimension>('work');
  const [entryTime, setEntryTime] = useState('');
  const [entryReminderOn, setEntryReminderOn] = useState(false);
  const [entryReminderDate, setEntryReminderDate] = useState(formatLocalDateKey());
  const [entryImages, setEntryImages] = useState<string[]>([]);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [customGoalInputs, setCustomGoalInputs] = useState<Record<string, string>>({});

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
        dayShort: ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'][d.getDay()],
        dayNum: d.getDate(),
      };
    });
  }, [selectedDateObj]);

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
    const topicToUse = customTopicInput.trim() || entryTopic;
    onAddBuJoEntry({
      date: selectedDate,
      type: entryType,
      content: entryContent.trim() || 'บันทึกภาพประกอบ',
      topic: topicToUse,
      folder: entryFolder || 'หน้าหลัก',
      dimension: entryDimension,
      time: entryTime || undefined,
      images: entryImages.length > 0 ? entryImages : undefined,
      reminderEnabled: entryReminderOn,
      reminderDate: entryReminderOn ? entryReminderDate || selectedDate : undefined,
      reminderTime: entryReminderOn ? entryTime || '09:00' : undefined,
    });
    if (entryType === 'event' && entryContent.trim()) {
      onAddLocalCalendarEvent({
        title: entryContent.trim(),
        date: selectedDate,
        startTime: entryTime || 'ทั้งวัน',
        source: 'local',
      });
    }
    setEntryContent('');
    setCustomTopicInput('');
    setEntryTime('');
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
          ? 'เงินออมตามเป้าหมาย'
          : txType === 'income'
          ? 'รายรับ'
          : 'ค่าใช้จ่ายทั่วไป',
      note: txNote.trim() || (txType === 'saving' ? 'ออมเงิน' : 'บันทึกรายการ'),
      linkedGoalId: txType === 'saving' && txGoalId ? txGoalId : undefined,
    });
    setTxAmount('');
    setTxNote('');
  };

  const handleConnectGoogleAccount = async (role: EmailAccountRole) => {
    setSyncBusy(true);
    try {
      const { email, displayName, accessToken } = await connectGoogleWorkspaceAccount(role);
      // Fetch Gmail summary
      const accountSummary = await fetchGmailSummary(accessToken, email, displayName, role);
      onUpsertEmailAccount(accountSummary);

      // Fetch Google Calendar events (+/- 30 days)
      const now = new Date();
      const timeMin = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
      const timeMax = new Date(now.getFullYear(), now.getMonth() + 2, 0).toISOString();
      const gcalEvents = await fetchGoogleCalendarEvents(accessToken, role, timeMin, timeMax);
      onMergeCalendarEvents(gcalEvents);

      showNotice(
        `เชื่อมต่อบัญชี${role === 'work' ? 'งาน' : 'ส่วนตัว'} (${email}) และซิงค์ปฏิทินแล้ว`
      );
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
      const updated = await fetchGmailSummary(
        token,
        account.email,
        account.displayName,
        account.role
      );
      onUpsertEmailAccount(updated);
      const now = new Date();
      const timeMin = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
      const timeMax = new Date(now.getFullYear(), now.getMonth() + 2, 0).toISOString();
      const gcalEvents = await fetchGoogleCalendarEvents(token, account.role, timeMin, timeMax);
      onMergeCalendarEvents(gcalEvents);
      showNotice(`อัปเดตข้อมูลจาก ${account.email} แล้ว`);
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
      {/* Header + Horizon Switcher (Day / Week / Month / Year) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">สมุดบันทึกและตารางเวลา</h1>
          <p className="text-sm text-[#5E6B63] dark:text-[#98A69D]">
            {getThaiFullDate(selectedDateObj)}
          </p>
        </div>

        <div className="inline-flex flex-wrap p-1 rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 self-start">
          {(
            [
              { id: 'day', label: 'รายวัน' },
              { id: 'week', label: 'รายสัปดาห์' },
              { id: 'month', label: 'รายเดือน' },
              { id: 'year', label: 'รายปี' },
              { id: 'notes', label: 'คลังโน้ต & ค้นหา' },
            ] as { id: HorizonView; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setHorizon(tab.id)}
              className={`min-h-[40px] px-3 rounded-xl text-xs font-medium whitespace-nowrap transition-colors flex items-center gap-1 ${
                horizon === tab.id
                  ? 'bg-[#2F6B4F] text-white'
                  : 'text-[#5E6B63] dark:text-[#98A69D]'
              }`}
            >
              {tab.id === 'notes' && <Search className="w-3.5 h-3.5" />}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>
      </div>

      {syncMessage && (
        <div className="p-3.5 rounded-2xl bg-[#2F6B4F]/10 text-[#2F6B4F] dark:text-[#7AC49D] text-sm font-medium">
          {syncMessage}
        </div>
      )}

      {/* Horizontal Date Scroller (Mobile/Touch friendly) */}
      {horizon === 'day' && (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => shiftDate(-1)}
            aria-label="วันก่อนหน้า"
            className="min-h-[44px] min-w-[44px] rounded-xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 flex items-center justify-center shrink-0"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <div className="grid grid-cols-7 gap-1.5 flex-1">
            {weekDates.map((wd) => {
              const active = wd.key === selectedDate;
              return (
                <button
                  key={wd.key}
                  type="button"
                  onClick={() => setSelectedDate(wd.key)}
                  className={`min-h-[54px] rounded-2xl flex flex-col items-center justify-center text-xs transition-colors ${
                    active
                      ? 'bg-[#1A2620] text-white dark:bg-[#EDF2EE] dark:text-[#101714]'
                      : 'bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10'
                  }`}
                >
                  <span className="text-[10px] opacity-75">{wd.dayShort}</span>
                  <span className="text-sm font-mono-num font-semibold mt-0.5">{wd.dayNum}</span>
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => shiftDate(1)}
            aria-label="วันถัดไป"
            className="min-h-[44px] min-w-[44px] rounded-xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 flex items-center justify-center shrink-0"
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
                const active = cell === selectedDate;
                return (
                  <button
                    key={cell}
                    type="button"
                    onClick={() => {
                      setSelectedDate(cell);
                      setHorizon('day');
                    }}
                    className={`min-h-[54px] rounded-xl p-1.5 flex flex-col items-center justify-between text-xs transition-colors ${
                      active
                        ? 'bg-[#2F6B4F] text-white'
                        : 'bg-[#FAF8F4] dark:bg-white/5 hover:bg-black/5'
                    }`}
                  >
                    <span className="font-mono-num font-medium">{Number(cell.slice(8))}</span>
                    <span className="text-[10px] opacity-80 font-mono-num">
                      {count > 0 ? `${count} งาน` : ''}{' '}
                      {foodEarned > 0 ? `🐾${foodEarned}` : ''}
                    </span>
                  </button>
                );
              })}
            </div>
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

      {/* NOTION-STYLE NOTES WORKSPACE */}
      {horizon === 'notes' && (
        <NotionNotesWorkspace
          entries={state.bujoEntries}
          folders={state.customFolders}
          onUpdateEntry={onUpdateBuJoEntry}
          onAddFolder={onAddCustomFolder}
          onDeleteEntry={onDeleteBuJoEntry}
          onJumpToDate={(dateKey) => {
            setSelectedDate(dateKey);
            setHorizon('day');
          }}
        />
      )}

      {/* DAY WORKSPACE: Bullet Journal + Trackers + Calendar & Multi-Email */}
      {horizon === 'day' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {/* Column 1-2: Reports & Lists First, Entry Composer at Bottom */}
          <div className="lg:col-span-2 space-y-5">
            {/* Bullet Journal Entries List (First!) */}
            <div className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-5 bujo-dots space-y-3">
              <h3 className="text-base font-semibold">รายการบันทึกและแจ้งเตือนวันนี้</h3>
              {dayEntries.length === 0 && dayEvents.length === 0 ? (
                <p className="text-sm text-[#5E6B63] dark:text-[#98A69D] py-6 text-center">
                  ยังไม่มีบันทึกในวันนี้ เลื่อนลงด้านล่างหรือกดปุ่ม + เพื่อเพิ่มบันทึกใหม่ได้เลย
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
                                {entry.topic}
                                {entry.dimension ? ` · ${DIMENSION_MAP[entry.dimension].labelTh}` : ''}
                                {entry.time ? ` · ${entry.time}` : ''}
                                {entry.reminderEnabled
                                  ? ` · แจ้งเตือน ${entry.reminderDate || entry.date} ${entry.reminderTime || '09:00'}`
                                  : ''}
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
                <h3 className="text-base font-semibold">Daily Tracker & อารมณ์</h3>
                <div className="space-y-3">
                  {state.goals.map((g) => {
                    const val = dayLog.goalProgress[g.id] || 0;
                    const inc = g.dailyTarget >= 1000 ? 1000 : g.dailyTarget >= 100 ? 100 : 1;
                    return (
                      <div key={g.id} className="space-y-1.5 text-sm">
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-medium truncate">{g.actionPlanTitle}</div>
                            <div className="text-xs font-mono-num text-[#5E6B63]">
                              {val.toLocaleString('th-TH')} / {g.dailyTarget.toLocaleString('th-TH')}{' '}
                              {g.unit}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onLogGoalProgress(g.id, inc, selectedDate)}
                            className="min-h-[36px] px-3 rounded-xl bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D] text-xs font-semibold shrink-0"
                          >
                            +{inc.toLocaleString('th-TH')}
                          </button>
                        </div>
                        <div className="flex items-center gap-1.5">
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
                            placeholder={`กรอก${g.unit} เช่น 265`}
                            className="flex-1 min-w-0 h-8 rounded-lg border border-black/10 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-2.5 text-xs font-mono-num"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const num = Number(customGoalInputs[g.id]);
                              if (!num || num <= 0) return;
                              onLogGoalProgress(g.id, num, selectedDate);
                              setCustomGoalInputs((prev) => ({ ...prev, [g.id]: '' }));
                            }}
                            className="h-8 px-2.5 rounded-lg bg-[#1A2620] dark:bg-[#EDF2EE] text-white dark:text-[#101714] text-[11px] font-medium shrink-0"
                          >
                            บันทึก
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="pt-2 border-t border-black/6 dark:border-white/8">
                  <div className="flex items-center justify-between mb-2">
                    <div className="text-xs font-medium">อารมณ์ประจำวัน (Mood Tracker)</div>
                    {dayLog.moodScore && (
                      <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#5E6B63] dark:text-[#98A69D]">
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: MOOD_META[dayLog.moodScore].colorHex }}
                        />
                        <span>{MOOD_META[dayLog.moodScore].labelTh}</span>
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
                          onClick={() => onUpdateDailyLog(selectedDate, { moodScore: score })}
                          title={meta.labelTh}
                          className={`min-h-[46px] rounded-xl border flex flex-col items-center justify-center gap-1 transition-all ${
                            selected
                              ? 'border-[#1A2620] dark:border-white ring-1 ring-[#1A2620] dark:ring-white bg-[#FAF8F4] dark:bg-white/5'
                              : 'border-black/10 dark:border-white/10 hover:border-black/25'
                          }`}
                        >
                          <span
                            className="w-3.5 h-3.5 rounded-full"
                            style={{ backgroundColor: meta.colorHex }}
                          />
                          <span className="text-[10px] font-medium leading-none truncate max-w-full px-0.5">
                            {meta.shortTh}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Financial Tracker */}
              <div className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-5 space-y-3">
                <div className="flex items-center gap-2">
                  <Wallet className="w-4 h-4 text-[#7B4FA3]" />
                  <h3 className="text-base font-semibold">บันทึกรายรับ-จ่ายและออมเงิน</h3>
                </div>
                <form onSubmit={handleAddFinanceTx} className="space-y-2.5">
                  <div className="grid grid-cols-3 gap-1.5">
                    {[
                      { id: 'expense', label: 'รายจ่าย' },
                      { id: 'saving', label: 'ออมเงิน' },
                      { id: 'income', label: 'รายรับ' },
                    ].map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setTxType(t.id as any)}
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
                      placeholder="จำนวนเงิน (บาท)"
                      className="w-32 min-h-[42px] rounded-xl border border-black/12 dark:border-white/15 bg-transparent px-3 text-sm font-mono-num"
                    />
                    <input
                      type="text"
                      value={txNote}
                      onChange={(e) => setTxNote(e.target.value)}
                      placeholder="รายละเอียด..."
                      className="flex-1 min-h-[42px] rounded-xl border border-black/12 dark:border-white/15 bg-transparent px-3 text-sm"
                    />
                  </div>
                  {txType === 'saving' && state.goals.length > 0 && (
                    <select
                      value={txGoalId}
                      onChange={(e) => setTxGoalId(e.target.value)}
                      className="w-full min-h-[40px] rounded-xl border border-black/10 dark:border-white/15 bg-white dark:bg-[#101714] px-2.5 text-xs"
                    >
                      <option value="">เชื่อมกับเป้าหมายการเงิน (รับอาหารให้น้องแมวสามสี)</option>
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
                    บันทึกรายการการเงิน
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
                          : tx.amount.toLocaleString('th-TH')}{' '}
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
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold">เพิ่มบันทึกใหม่ (Bullet Journal)</h2>
                <span className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
                  แนบรูปภาพและตั้งเตือนความจำได้
                </span>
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
                    <span className="font-mono-num">{t.symbol}</span>
                    <span>{t.label.split(' ')[0]}</span>
                  </button>
                ))}
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={entryContent}
                  onChange={(e) => setEntryContent(e.target.value)}
                  placeholder="พิมพ์สิ่งที่ต้องทำ นัดหมาย ไอเดีย ความฝัน หรือบันทึกสุขภาพ..."
                  className="flex-1 min-h-[46px] rounded-2xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-4 text-sm"
                />
                <div className="flex items-center gap-2 shrink-0">
                  <label
                    title="แนบรูปภาพประกอบโน้ต"
                    className="min-h-[46px] min-w-[46px] px-3 rounded-2xl border border-black/12 dark:border-white/15 flex items-center justify-center gap-1.5 text-xs font-medium cursor-pointer hover:bg-black/5 dark:hover:bg-white/10"
                  >
                    <ImagePlus className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D]" />
                    <span className="sm:hidden lg:inline">แนบรูป</span>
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
                    <span>เพิ่มบันทึก</span>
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
                      <img src={src} alt="รูปตัวอย่าง" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() =>
                          setEntryImages((prev) => prev.filter((_, i) => i !== idx))
                        }
                        aria-label="ลบรูปแนบ"
                        className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-black/70 text-white flex items-center justify-center"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
                <select
                  value={entryTopic}
                  onChange={(e) => setEntryTopic(e.target.value)}
                  className="min-h-[40px] rounded-xl border border-black/10 dark:border-white/15 bg-white dark:bg-[#101714] px-2.5"
                >
                  {state.customTopics.map((topic) => (
                    <option key={topic} value={topic}>
                      หัวข้อ: {topic}
                    </option>
                  ))}
                </select>
                <select
                  value={entryFolder}
                  onChange={(e) => setEntryFolder(e.target.value)}
                  className="min-h-[40px] rounded-xl border border-black/10 dark:border-white/15 bg-white dark:bg-[#101714] px-2.5"
                >
                  {state.customFolders.map((folder) => (
                    <option key={folder} value={folder}>
                      โฟลเดอร์: {folder}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={customTopicInput}
                  onChange={(e) => setCustomTopicInput(e.target.value)}
                  placeholder="หรือตั้งหัวข้อใหม่..."
                  className="min-h-[40px] rounded-xl border border-black/10 dark:border-white/15 bg-white dark:bg-[#101714] px-2.5"
                />
                <select
                  value={entryDimension}
                  onChange={(e) => setEntryDimension(e.target.value as LifeDimension)}
                  className="min-h-[40px] rounded-xl border border-black/10 dark:border-white/15 bg-white dark:bg-[#101714] px-2.5"
                >
                  {DIMENSIONS.map((d) => (
                    <option key={d.id} value={d.id}>
                      มิติ: {d.labelTh}
                    </option>
                  ))}
                </select>
                <div className="flex items-center gap-1.5 col-span-2 sm:col-span-1">
                  <input
                    type="time"
                    value={entryTime}
                    onChange={(e) => setEntryTime(e.target.value)}
                    className="flex-1 min-w-0 min-h-[40px] rounded-xl border border-black/10 dark:border-white/15 bg-white dark:bg-[#101714] px-2 font-mono-num"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const next = !entryReminderOn;
                      setEntryReminderOn(next);
                      if (next) setEntryReminderDate(selectedDate);
                    }}
                    title={entryReminderOn ? 'เปิดการแจ้งเตือนโน้ตนี้' : 'ปิดการแจ้งเตือนโน้ตนี้'}
                    className={`min-h-[40px] px-2.5 rounded-xl border flex items-center gap-1 shrink-0 transition-colors ${
                      entryReminderOn
                        ? 'bg-[#2F6B4F] text-white border-[#2F6B4F]'
                        : 'bg-white dark:bg-[#101714] border-black/10 dark:border-white/15 text-[#5E6B63]'
                    }`}
                  >
                    {entryReminderOn ? <Bell className="w-3.5 h-3.5" /> : <BellOff className="w-3.5 h-3.5" />}
                    <span className="text-[11px]">{entryReminderOn ? 'เตือน' : 'ไม่เตือน'}</span>
                  </button>
                </div>
              </div>
              {entryReminderOn && (
                <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-[#2F6B4F] dark:text-[#7AC49D]">
                  <span>กำหนดวันที่ต้องการให้แจ้งเตือน:</span>
                  <input
                    type="date"
                    value={entryReminderDate}
                    onChange={(e) => setEntryReminderDate(e.target.value)}
                    aria-label="เลือกวันที่แจ้งเตือน"
                    className="h-8 rounded-lg border border-[#2F6B4F]/35 bg-[#FAF8F4] dark:bg-[#101714] px-2 font-mono-num text-xs"
                  />
                  <span>เวลา:</span>
                  <input
                    type="time"
                    value={entryTime || '09:00'}
                    onChange={(e) => setEntryTime(e.target.value)}
                    aria-label="เลือกเวลาแจ้งเตือน"
                    className="h-8 rounded-lg border border-[#2F6B4F]/35 bg-[#FAF8F4] dark:bg-[#101714] px-2 font-mono-num text-xs"
                  />
                </div>
              )}
            </form>
          </div>

          {/* Column 3: Google Calendar Sync + Multi-Account Email (Work vs Personal) */}
          <div className="space-y-5">
            {/* Calendar Sync Panel */}
            <div className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-5 space-y-4">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#2F6B4F]" />
                <h3 className="text-base font-semibold">ซิงค์ปฏิทิน</h3>
              </div>
              <p className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
                เชื่อมต่อ Google Calendar หรือนำเข้า/ส่งออกไฟล์ .ics สำหรับ Apple & Outlook Calendar
              </p>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleExportIcs}
                  className="min-h-[42px] px-3 rounded-xl border border-black/12 dark:border-white/15 text-xs font-medium flex items-center justify-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>ส่งออก .ics</span>
                </button>
                <label className="min-h-[42px] px-3 rounded-xl border border-black/12 dark:border-white/15 text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>นำเข้า .ics</span>
                  <input
                    type="file"
                    accept=".ics"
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
