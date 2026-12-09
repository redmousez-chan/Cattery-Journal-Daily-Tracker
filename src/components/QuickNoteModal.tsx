import React, { useEffect, useMemo, useState } from 'react';
import { Bell, BellOff, CalendarDays, Check, Clock, Folder, Hash, ImagePlus, Plus, Wallet, X } from 'lucide-react';
import {
  DEFAULT_JOURNAL_TAGS,
  EXPENSE_CATEGORIES,
  MEAL_PERIOD_OPTIONS,
  getFolderLabel,
  getTagLabel,
  inferAutoTags,
  inferDefaultExpenseCategory,
  inferDimensionFromFolder,
  type MealPeriodId,
} from '../data/dimensions';
import { getLogicalTodayKey } from '../utils/logicalDate';
import { compressImageFiles } from '../utils/imageAttachment';
import { TimePickerInput } from './TimePickerInput';
import type { AppLanguage, BuJoEntry, BuJoEntryType } from '../types/journal';

interface QuickNoteModalProps {
  isOpen: boolean;
  initialType?: BuJoEntryType;
  initialFolder?: string;
  initialTag?: string;
  initialReminderEnabled?: boolean;
  initialContent?: string;
  initialDate?: string;
  contextBadge?: string;
  folders: string[];
  availableTags?: string[];
  bujoEntries?: BuJoEntry[];
  topics?: string[];
  language?: AppLanguage;
  onClose: () => void;
  onAddTag?: (tagName: string) => void;
  onSave: (entry: Omit<BuJoEntry, 'id' | 'createdAt' | 'status'>) => void;
}

const NOTE_TYPES: { id: BuJoEntryType; emoji: string; labelTh: string; labelEn: string }[] = [
  { id: 'note', emoji: '📝', labelTh: 'โน้ต', labelEn: 'Note' },
  { id: 'task', emoji: '✅', labelTh: 'งาน', labelEn: 'Task' },
  { id: 'priority', emoji: '⭐', labelTh: 'สำคัญ', labelEn: 'Priority' },
  { id: 'meal', emoji: '🍲', labelTh: 'อาหาร', labelEn: 'Meal' },
  { id: 'dream', emoji: '🌙', labelTh: 'ความฝัน', labelEn: 'Dream' },
  { id: 'idea', emoji: '💡', labelTh: 'ไอเดีย', labelEn: 'Idea' },
  { id: 'event', emoji: '📅', labelTh: 'นัดหมาย', labelEn: 'Event' },
];

/** Pure string-based DD/MM/YYYY formatter — avoids any UTC Date timezone shift */
function formatThaiSlashDate(ymd: string): string {
  const parts = (ymd || '').split('-');
  if (parts.length !== 3) return ymd;
  const [y, m, d] = parts;
  return `${d.padStart(2, '0')}/${m.padStart(2, '0')}/${y}`;
}

/** Compute local reminder date & time offset by N minutes before an event (zero UTC shift) */
function computeOffsetDateTime(
  ymd: string,
  hhmm: string,
  minutesBefore: number
): { date: string; time: string } {
  const [y, m, d] = ymd.split('-').map(Number);
  const [hh, mm] = (hhmm || '09:00').split(':').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0, 0, 0);
  dt.setMinutes(dt.getMinutes() - minutesBefore);
  const resY = dt.getFullYear();
  const resM = String(dt.getMonth() + 1).padStart(2, '0');
  const resD = String(dt.getDate()).padStart(2, '0');
  const resH = String(dt.getHours()).padStart(2, '0');
  const resMin = String(dt.getMinutes()).padStart(2, '0');
  return { date: `${resY}-${resM}-${resD}`, time: `${resH}:${resMin}` };
}

export const QuickNoteModal: React.FC<QuickNoteModalProps> = ({
  isOpen,
  initialType = 'note',
  initialFolder,
  initialTag,
  initialReminderEnabled = false,
  initialContent = '',
  initialDate,
  contextBadge,
  folders,
  availableTags = DEFAULT_JOURNAL_TAGS,
  bujoEntries = [],
  language = 'th',
  onClose,
  onAddTag,
  onSave,
}) => {
  const isEn = language === 'en';
  const todayKey = getLogicalTodayKey();
  const [type, setType] = useState<BuJoEntryType>(initialType);
  const [content, setContent] = useState(initialContent);
  const [folder, setFolder] = useState(initialFolder || folders[0] || 'หน้าหลัก');
  const [mealPeriod, setMealPeriod] = useState<MealPeriodId>('lunch');
  const [selectedTags, setSelectedTags] = useState<string[]>(initialTag ? [initialTag] : []);
  const [showNewTagInput, setShowNewTagInput] = useState(false);
  const [newTagInput, setNewTagInput] = useState('');
  const [showExpenseFields, setShowExpenseFields] = useState(initialType === 'meal');
  const [expenseAmount, setExpenseAmount] = useState('');
  const [expenseCategory, setExpenseCategory] = useState('ค่าใช้จ่ายทั่วไป');
  const [images, setImages] = useState<string[]>([]);
  const [eventDate, setEventDate] = useState(todayKey);
  const [eventTime, setEventTime] = useState('09:00');
  const [reminderEnabled, setReminderEnabled] = useState(initialReminderEnabled);
  const [reminderDate, setReminderDate] = useState(todayKey);
  const [reminderTime, setReminderTime] = useState('09:00');

  const isSavingRef = React.useRef(false);

  useEffect(() => {
    if (isOpen) {
      isSavingRef.current = false;
      const currentDayKey = initialDate || getLogicalTodayKey();
      setType(initialType);
      setFolder(initialFolder || folders[0] || 'หน้าหลัก');
      setSelectedTags(initialTag ? [initialTag] : []);
      setEventDate(currentDayKey);
      setEventTime('09:00');
      setReminderEnabled(Boolean(initialReminderEnabled));
      setReminderDate(currentDayKey);
      setReminderTime('09:00');
      setContent(initialContent || '');
      setShowExpenseFields(initialType === 'meal');
      setShowNewTagInput(false);
      if (initialType === 'meal') {
        setExpenseCategory('อาหารและเครื่องดื่ม');
      }
    }
  }, [isOpen, initialType, initialFolder, initialTag, initialReminderEnabled, initialContent, initialDate, folders]);

  const autoTagsPreview = useMemo(() => {
    const amtNum = Number(expenseAmount);
    return inferAutoTags({
      type,
      topic: folder,
      folder,
      content,
      mealPeriod: type === 'meal' ? mealPeriod : undefined,
      existingTags: selectedTags,
      expenseAmount: !Number.isNaN(amtNum) && amtNum > 0 ? amtNum : undefined,
    });
  }, [type, folder, content, mealPeriod, selectedTags, expenseAmount]);

  const tagOptions = useMemo(() => {
    // Count tag usage frequencies across past journal entries to surface Top 5 most-used tags
    const freqMap = new Map<string, number>();
    for (const entry of bujoEntries) {
      if (!Array.isArray(entry.tags)) continue;
      for (const rawTag of entry.tags) {
        const clean = (rawTag || '').trim().replace(/^#/, '');
        if (!clean || clean === 'บันทึกเสียง') continue;
        freqMap.set(clean, (freqMap.get(clean) || 0) + 1);
      }
    }

    const basePool = Array.from(
      new Set([
        ...Array.from(freqMap.keys()),
        ...availableTags,
        ...DEFAULT_JOURNAL_TAGS,
      ])
    ).filter(Boolean);

    const orderIndex = new Map<string, number>();
    basePool.forEach((t, idx) => orderIndex.set(t, idx));

    const rankedTop5 = [...basePool]
      .sort((a, b) => {
        const diff = (freqMap.get(b) || 0) - (freqMap.get(a) || 0);
        if (diff !== 0) return diff;
        return (orderIndex.get(a) ?? 999) - (orderIndex.get(b) ?? 999);
      })
      .slice(0, 5);

    // Keep any explicitly selected tags (e.g. newly added custom tag) visible so user can toggle them
    return Array.from(new Set([...rankedTop5, ...selectedTags]));
  }, [bujoEntries, availableTags, selectedTags]);

  if (!isOpen) return null;

  const isExpenseVisible = type === 'meal' || showExpenseFields;

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleAddCustomTag = () => {
    const clean = newTagInput.trim().replace(/^#/, '');
    if (!clean) return;
    onAddTag?.(clean);
    setSelectedTags((prev) => (prev.includes(clean) ? prev : [...prev, clean]));
    setNewTagInput('');
    setShowNewTagInput(false);
  };

  const handleSelectType = (nextType: BuJoEntryType) => {
    setType(nextType);
    if (nextType === 'meal') {
      setExpenseCategory('อาหารและเครื่องดื่ม');
      setShowExpenseFields(true);
    } else {
      setExpenseCategory(inferDefaultExpenseCategory({ type: nextType, folder, content }));
      if (!expenseAmount.trim()) {
        setShowExpenseFields(false);
      }
    }
  };

  const handleSelectMealPeriod = (period: MealPeriodId) => {
    setMealPeriod(period);
    setExpenseCategory('อาหารและเครื่องดื่ม');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingRef.current) return;
    if (!content.trim() && images.length === 0) return;
    isSavingRef.current = true;

    const chosenFolder = folder || 'หน้าหลัก';
    const rawText = content.trim() || (isEn ? 'Photo note' : 'บันทึกภาพประกอบ');
    let finalContent = rawText;

    if (type === 'meal') {
      const mealMeta = MEAL_PERIOD_OPTIONS.find((m) => m.id === mealPeriod);
      const hasPrefix = /^(มื้อเช้า|มื้อกลางวัน|มื้อเย็น|ของว่าง|Breakfast|Lunch|Dinner|Snack)\s*:/i.test(
        rawText
      );
      if (mealMeta && !hasPrefix) {
        finalContent = `${isEn ? mealMeta.prefixEn : mealMeta.prefixTh}${rawText}`;
      }
    }

    const amtNum = Number(expenseAmount);
    const validExpense = !Number.isNaN(amtNum) && amtNum > 0 ? amtNum : undefined;
    const defaultDateKey = initialDate || todayKey;
    const savedDateKey = type === 'event' ? eventDate || defaultDateKey : defaultDateKey;

    onSave({
      date: savedDateKey,
      time: type === 'event' ? eventTime || undefined : undefined,
      type,
      content: finalContent,
      topic:
        type === 'meal'
          ? 'มื้ออาหาร'
          : type === 'dream'
          ? 'ความฝัน'
          : type === 'idea'
          ? 'ไอเดีย'
          : type === 'event'
          ? 'นัดหมาย'
          : chosenFolder,
      tags: autoTagsPreview.length > 0 ? autoTagsPreview : undefined,
      folder: chosenFolder,
      dimension: inferDimensionFromFolder(chosenFolder),
      mealPeriod: type === 'meal' ? mealPeriod : undefined,
      expenseAmount: validExpense,
      expenseCategory: validExpense ? expenseCategory : undefined,
      images: images.length > 0 ? images : undefined,
      reminderEnabled,
      reminderDate: reminderEnabled ? reminderDate || savedDateKey : undefined,
      reminderTime: reminderEnabled ? reminderTime || eventTime || '09:00' : undefined,
    });

    setContent('');
    setSelectedTags([]);
    setNewTagInput('');
    setShowNewTagInput(false);
    setExpenseAmount('');
    setShowExpenseFields(false);
    setImages([]);
    setEventDate(todayKey);
    setEventTime('09:00');
    setReminderEnabled(false);
    setReminderDate(todayKey);
    setReminderTime('09:00');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-note-title"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-white dark:bg-[#17211C] rounded-t-3xl sm:rounded-3xl border border-black/8 dark:border-white/10 p-4 sm:p-5 space-y-3 max-h-[90vh] overflow-y-auto pb-safe"
      >
        <div className="sm:hidden w-10 h-1.5 bg-black/15 dark:bg-white/20 rounded-full mx-auto -mt-0.5" />

        {/* Compact Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex-1 min-w-0">
            <h2 id="quick-note-title" className="text-base font-semibold text-[#1A2620] dark:text-white truncate">
              {isEn ? 'Quick Note / New Entry' : 'จดด่วน / เพิ่มบันทึกใหม่'}
            </h2>
            {contextBadge && (
              <p className="text-[11px] font-medium text-[#2F6B4F] dark:text-[#7AC49D] truncate mt-0.5">
                {contextBadge}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close' : 'ปิดหน้าต่าง'}
            className="min-h-[36px] min-w-[36px] rounded-xl flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Short, Non-Truncated 1-Row Category Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {NOTE_TYPES.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => handleSelectType(t.id)}
              className={`min-h-[36px] px-3 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 flex items-center gap-1 transition-colors ${
                type === t.id
                  ? 'bg-[#2F6B4F] text-white shadow-xs'
                  : 'bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 text-[#324039] dark:text-[#C5D1CA] hover:border-[#2F6B4F]/50'
              }`}
            >
              <span aria-hidden="true">{t.emoji}</span>
              <span>{isEn ? t.labelEn : t.labelTh}</span>
            </button>
          ))}
        </div>

        {/* 1-Tap Meal Period Selector (only when Meal tab is active) */}
        {type === 'meal' && (
          <div className="grid grid-cols-4 gap-1.5">
            {MEAL_PERIOD_OPTIONS.map((m) => {
              const active = mealPeriod === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handleSelectMealPeriod(m.id)}
                  className={`min-h-[36px] px-2 rounded-xl text-[11px] font-medium border flex items-center justify-center gap-1 whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-[#C26D27] text-white border-[#C26D27]'
                      : 'bg-[#FFF8F1] dark:bg-white/5 border-[#E6C5A4]/75 dark:border-white/12 text-[#8E4912] dark:text-[#F0AF75]'
                  }`}
                >
                  <span aria-hidden="true">{m.emoji}</span>
                  <span>{isEn ? m.labelEn : m.labelTh}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Dedicated Event Date (DD/MM/YYYY) & Event Time Section — clearly separated from Reminder */}
        {type === 'event' && (
          <div className="rounded-2xl bg-[#F3F8F5] dark:bg-[#14231B] border border-[#2F6B4F]/25 p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#2F6B4F] dark:text-[#7AC49D] flex items-center gap-1.5">
                <CalendarDays className="w-3.5 h-3.5 shrink-0" />
                <span>{isEn ? 'Event Date & Time' : 'วันและเวลานัดหมาย'}</span>
              </span>
              <span className="text-[11px] font-mono-num font-bold px-2 py-0.5 rounded-lg bg-white dark:bg-[#101714] border border-[#2F6B4F]/25 text-[#1A2620] dark:text-[#EDF2EE]">
                {formatThaiSlashDate(eventDate)} · {eventTime || '09:00'}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              <label className="space-y-1">
                <span className="text-[11px] font-medium text-[#5E6B63] dark:text-[#98A69D] flex items-center justify-between">
                  <span>{isEn ? 'Event Date' : 'วันที่นัดหมาย'}</span>
                  <span className="font-mono-num text-[#2F6B4F] dark:text-[#7AC49D]">
                    {formatThaiSlashDate(eventDate)}
                  </span>
                </span>
                <input
                  type="date"
                  value={eventDate}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    if (!nextVal) return;
                    setEventDate(nextVal);
                    if (!reminderEnabled) {
                      setReminderDate(nextVal);
                    }
                  }}
                  aria-label={isEn ? 'Event date' : 'วันที่นัดหมาย'}
                  className="w-full min-h-[38px] rounded-xl border border-[#2F6B4F]/30 bg-white dark:bg-[#101714] px-2.5 font-mono-num text-[#1A2620] dark:text-white"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] font-medium text-[#5E6B63] dark:text-[#98A69D] flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  <span>{isEn ? 'Event Time' : 'เวลานัดหมาย'}</span>
                </span>
                <TimePickerInput
                  value={eventTime}
                  language={language}
                  onChange={(nextTime) => {
                    setEventTime(nextTime);
                    if (!reminderEnabled && nextTime) {
                      setReminderTime(nextTime);
                    }
                  }}
                  ariaLabel={isEn ? 'Event time' : 'เวลานัดหมาย'}
                  className="w-full min-h-[38px] rounded-xl border border-[#2F6B4F]/30 bg-white dark:bg-[#101714] px-2.5 font-mono-num text-[#1A2620] dark:text-white"
                />
              </label>
            </div>
          </div>
        )}

        {/* Main Content Textarea */}
        <textarea
          rows={3}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          autoFocus
          placeholder={
            type === 'event'
              ? isEn
                ? 'Appointment title (e.g., Dentist checkup, Team meeting)...'
                : 'ระบุชื่อนัดหมาย เช่น นัดหมอฟัน, ประชุมทีม, นัดทานข้าว...'
              : type === 'meal'
              ? isEn
                ? 'Dish name (e.g., Pad Kra Pao, Iced Latte)...'
                : 'พิมพ์ชื่อเมนูอาหาร เช่น ข้าวผัดกะเพราไข่ดาว, ลาเต้เย็น...'
              : type === 'dream'
              ? isEn
                ? 'Write what you dreamed last night...'
                : 'เล่าความฝันเมื่อคืนก่อนลืม...'
              : isEn
              ? 'Write a note, diary entry, or task...'
              : 'พิมพ์บันทึก ไดอารี่ ความคิด หรือสิ่งที่ต้องทำ...'
          }
          className="w-full rounded-2xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-3.5 py-2.5 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#2F6B4F]"
        />

        {/* Compact 1-Row Quick Option Chips (+ Expense, Photo, Reminder) */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {type !== 'meal' && !showExpenseFields && (
            <button
              type="button"
              onClick={() => setShowExpenseFields(true)}
              className="min-h-[34px] px-2.5 rounded-xl border border-[#E4C2DA]/80 dark:border-white/15 bg-[#FCF5FA] dark:bg-white/5 text-[#753464] dark:text-[#DFA0CE] text-xs font-medium whitespace-nowrap shrink-0 flex items-center gap-1 hover:border-[#C4557A] transition-colors"
            >
              <Wallet className="w-3.5 h-3.5 shrink-0" />
              <span>{isEn ? '+ Expense' : '+ ค่าใช้จ่าย'}</span>
            </button>
          )}

          <label className="min-h-[34px] px-2.5 rounded-xl border border-black/10 dark:border-white/15 bg-[#FAF8F4] dark:bg-white/5 text-[#324039] dark:text-[#C5D1CA] text-xs font-medium whitespace-nowrap shrink-0 inline-flex items-center gap-1 cursor-pointer hover:border-[#2F6B4F] transition-colors">
            <ImagePlus className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
            <span>
              {isEn
                ? images.length > 0
                  ? `Photos (${images.length}/4)`
                  : 'Photo'
                : images.length > 0
                ? `รูปภาพ (${images.length}/4)`
                : 'แนบรูป'}
            </span>
            <input
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={async (e) => {
                if (!e.target.files) return;
                const imgs = await compressImageFiles(e.target.files, 4);
                setImages((prev) => [...prev, ...imgs].slice(0, 4));
                e.target.value = '';
              }}
            />
          </label>

          <button
            type="button"
            onClick={() => {
              setReminderEnabled((prev) => {
                const next = !prev;
                if (next && type === 'event') {
                  const pre = computeOffsetDateTime(eventDate || todayKey, eventTime || '09:00', 30);
                  setReminderDate(pre.date);
                  setReminderTime(pre.time);
                }
                return next;
              });
            }}
            className={`min-h-[34px] px-2.5 rounded-xl border text-xs font-medium whitespace-nowrap shrink-0 flex items-center gap-1 transition-colors ${
              reminderEnabled
                ? 'bg-[#2F6B4F]/12 border-[#2F6B4F]/40 text-[#2F6B4F] dark:text-[#7AC49D]'
                : 'bg-[#FAF8F4] dark:bg-white/5 border-black/10 dark:border-white/15 text-[#324039] dark:text-[#C5D1CA] hover:border-[#2F6B4F]'
            }`}
          >
            {reminderEnabled ? (
              <Bell className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <BellOff className="w-3.5 h-3.5 text-[#5E6B63] dark:text-[#98A69D] shrink-0" />
            )}
            <span>
              {reminderEnabled
                ? `${isEn ? 'Alert' : 'แจ้งเตือนล่วงหน้า'} ${reminderTime}`
                : type === 'event'
                ? isEn
                  ? '+ Advance Reminder'
                  : '+ แจ้งเตือนล่วงหน้า'
                : isEn
                ? 'Reminder'
                : 'แจ้งเตือน'}
            </span>
          </button>
        </div>

        {/* Expense Inputs (Expanded when toggled OR when Meal tab is active) */}
        {isExpenseVisible && (
          <div className="rounded-2xl bg-[#FCF5FA] dark:bg-white/5 border border-[#E4C2DA]/65 dark:border-white/10 p-2.5 space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs font-medium text-[#753464] dark:text-[#DFA0CE]">
              <span className="flex items-center gap-1.5">
                <Wallet className="w-3.5 h-3.5" />
                <span>
                  {isEn ? 'Expense (auto-adds to daily spending)' : 'ค่าใช้จ่าย (บันทึกเข้ารายจ่ายวันนี้อัตโนมัติ)'}
                </span>
              </span>
              {type !== 'meal' && (
                <button
                  type="button"
                  onClick={() => {
                    setExpenseAmount('');
                    setShowExpenseFields(false);
                  }}
                  aria-label={isEn ? 'Hide expense' : 'ซ่อนช่องค่าใช้จ่าย'}
                  className="w-6 h-6 rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                min={0}
                step="any"
                value={expenseAmount}
                onChange={(e) => setExpenseAmount(e.target.value)}
                placeholder={isEn ? 'Cost (฿)' : 'ราคา (บาท)'}
                className="min-h-[36px] rounded-xl border border-black/10 dark:border-white/15 bg-white dark:bg-[#101714] px-3 text-xs font-mono-num"
              />
              <select
                value={expenseCategory}
                onChange={(e) => setExpenseCategory(e.target.value)}
                aria-label={isEn ? 'Expense category' : 'หมวดค่าใช้จ่าย'}
                className="min-h-[36px] rounded-xl border border-black/10 dark:border-white/15 bg-white dark:bg-[#101714] px-2 text-xs"
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.emoji} {isEn ? c.labelEn : c.labelTh}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {/* Attached Photo Previews (only shown when images exist) */}
        {images.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
            {images.map((src, idx) => (
              <div
                key={idx}
                className="relative w-14 h-14 rounded-xl overflow-hidden border border-black/10 dark:border-white/15 shrink-0"
              >
                <img
                  src={src}
                  alt={isEn ? 'Attachment' : 'รูปแนบ'}
                  className="w-full h-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                  aria-label={isEn ? 'Remove photo' : 'ลบรูป'}
                  className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-black/70 text-white flex items-center justify-center"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Reminder Date/Time Inputs (clearly labeled as Advance Reminder, separate from Event Date/Time) */}
        {reminderEnabled && (
          <div className="rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 p-2.5 space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium text-[#5E6B63] dark:text-[#98A69D] flex items-center gap-1">
                <Bell className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D]" />
                <span>{isEn ? 'Advance Reminder' : 'ตั้งเวลาแจ้งเตือนล่วงหน้า'}</span>
              </span>
              <span className="font-mono-num text-[11px] text-[#2F6B4F] dark:text-[#7AC49D] font-semibold">
                {formatThaiSlashDate(reminderDate)} · {reminderTime}
              </span>
            </div>
            {type === 'event' && (
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { mins: 0, th: 'ตรงเวลานัด', en: 'At event time' },
                  { mins: 15, th: 'ก่อน 15 นาที', en: '15m before' },
                  { mins: 30, th: 'ก่อน 30 นาที', en: '30m before' },
                  { mins: 60, th: 'ก่อน 1 ชม.', en: '1h before' },
                ].map((opt) => (
                  <button
                    key={opt.mins}
                    type="button"
                    onClick={() => {
                      const res = computeOffsetDateTime(eventDate || todayKey, eventTime || '09:00', opt.mins);
                      setReminderDate(res.date);
                      setReminderTime(res.time);
                    }}
                    className="min-h-[28px] px-2.5 rounded-lg bg-white dark:bg-[#101714] border border-black/10 dark:border-white/12 text-[11px] font-medium hover:border-[#2F6B4F] whitespace-nowrap"
                  >
                    {isEn ? opt.en : opt.th}
                  </button>
                ))}
              </div>
            )}
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={reminderDate}
                onChange={(e) => setReminderDate(e.target.value)}
                aria-label={isEn ? 'Reminder date' : 'วันที่แจ้งเตือน'}
                className="flex-1 h-8 rounded-lg border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-2 font-mono-num"
              />
              <TimePickerInput
                value={reminderTime}
                language={language}
                onChange={(nextTime) => setReminderTime(nextTime)}
                ariaLabel={isEn ? 'Reminder time' : 'เวลาแจ้งเตือน'}
                className="w-28 h-8 rounded-lg border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-2 font-mono-num"
              />
            </div>
          </div>
        )}

        {/* Compact Inline Folder Picker */}
        <div className="flex items-center gap-2.5">
          <label
            htmlFor="quick-note-folder"
            className="flex items-center gap-1.5 text-xs font-medium text-[#5E6B63] dark:text-[#98A69D] whitespace-nowrap shrink-0"
          >
            <Folder className="w-3.5 h-3.5" />
            <span>{isEn ? 'Folder' : 'โฟลเดอร์'}</span>
          </label>
          <select
            id="quick-note-folder"
            value={folder}
            onChange={(e) => {
              const nextF = e.target.value;
              setFolder(nextF);
              if (type !== 'meal') {
                setExpenseCategory(inferDefaultExpenseCategory({ type, folder: nextF, content }));
              }
            }}
            className="flex-1 min-h-[38px] rounded-xl border border-black/10 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-3 text-xs font-medium"
          >
            {Array.from(new Set(initialFolder ? [initialFolder, ...folders] : folders)).map((f) => (
              <option key={f} value={f}>
                {getFolderLabel(f, language)}
              </option>
            ))}
          </select>
        </div>

        {/* Top 5 Most Frequently Used Tags (Flex-Wrap, no horizontal scrolling) */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-medium text-[#5E6B63] dark:text-[#98A69D]">
            <span className="flex items-center gap-1">
              <Hash className="w-3 h-3" />
              <span>{isEn ? 'Top Tags' : 'แท็กที่ใช้บ่อย'}</span>
            </span>
            {autoTagsPreview.length > 0 && (
              <span className="text-[#2F6B4F] dark:text-[#7AC49D] font-mono-num">
                {autoTagsPreview.length} {isEn ? 'selected' : 'แท็ก'}
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-1.5 py-0.5">
            {tagOptions.map((tag) => {
              const active = autoTagsPreview.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => toggleTag(tag)}
                  className={`min-h-[30px] px-2.5 rounded-xl text-[11px] font-medium border whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-[#2F6B4F] text-white border-[#2F6B4F]'
                      : 'bg-[#FAF8F4] dark:bg-white/5 border-black/10 dark:border-white/12 text-[#324039] dark:text-[#C5D1CA] hover:border-[#2F6B4F]'
                  }`}
                >
                  #{getTagLabel(tag, language)}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setShowNewTagInput((v) => !v)}
              className="min-h-[30px] px-2.5 rounded-xl text-[11px] font-medium border border-dashed border-black/20 dark:border-white/20 text-[#5E6B63] dark:text-[#98A69D] whitespace-nowrap flex items-center gap-1 hover:border-[#2F6B4F] hover:text-[#2F6B4F] transition-colors"
            >
              <Plus className="w-3 h-3" />
              <span>{isEn ? 'New tag' : 'แท็กใหม่'}</span>
            </button>
          </div>

          {showNewTagInput && (
            <div className="flex items-center gap-1.5 pt-0.5">
              <input
                type="text"
                value={newTagInput}
                onChange={(e) => setNewTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddCustomTag();
                  }
                }}
                autoFocus
                placeholder={isEn ? 'Type new tag name...' : 'พิมพ์ชื่อแท็กใหม่...'}
                className="flex-1 h-8 rounded-xl border border-black/10 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-3 text-xs"
              />
              <button
                type="button"
                onClick={handleAddCustomTag}
                disabled={!newTagInput.trim()}
                className="h-8 px-3 rounded-xl bg-[#2F6B4F] text-white text-xs font-medium disabled:opacity-40"
              >
                {isEn ? 'Add' : 'เพิ่ม'}
              </button>
            </div>
          )}
        </div>

        {/* Always-Visible Primary Save CTA */}
        <button
          type="submit"
          disabled={!content.trim() && images.length === 0}
          className="w-full min-h-[44px] rounded-2xl bg-[#2F6B4F] text-white text-sm font-semibold flex items-center justify-center gap-1.5 hover:bg-[#25573F] active:scale-[0.99] disabled:opacity-45 transition-all"
        >
          <Check className="w-4 h-4" />
          <span>
            {type === 'event'
              ? isEn
                ? `Save Event (${formatThaiSlashDate(eventDate)})`
                : `บันทึกนัดหมาย (${formatThaiSlashDate(eventDate)})`
              : isEn
              ? 'Save Note'
              : 'บันทึกโน้ต'}
          </span>
        </button>
      </form>
    </div>
  );
};
