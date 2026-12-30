import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  Folder,
  Hash,
  ImagePlus,
  MoreHorizontal,
  Pin,
  Plus,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import {
  DEFAULT_JOURNAL_TAGS,
  EXPENSE_CATEGORIES,
  MEAL_PERIOD_OPTIONS,
  detectMealPeriod,
  getFolderLabel,
  getTagLabel,
  inferDefaultExpenseCategory,
  inferDimensionFromFolder,
  type MealPeriodId,
} from '../data/dimensions';
import {
  BUJO_IMAGE_MAX_WIDTH,
  BUJO_IMAGE_QUALITY,
  compressImageFiles,
} from '../utils/imageAttachment';
import { addDaysYmd, getWeekdayOfYmd } from '../utils/recurrence';
import {
  MAX_ARTICLE_INLINE_IMAGES,
  countInlineImagesInHtml,
  getArticleDisplaySummary,
  hasRichHtmlContent,
  plainTextToRichHtml,
  sanitizeRichTextHtml,
  stripHtmlToPlainText,
} from '../utils/richTextHtml';
import {
  RichArticleEditor,
  type RichArticleEditorImperative,
} from './RichArticleEditor';
import { TimePickerInput } from './TimePickerInput';
import {
  ReminderRecurrencePanel,
  type ReminderRecurrenceValue,
} from './ReminderRecurrencePanel';
import type {
  AppLanguage,
  BuJoEntry,
  BuJoEntryType,
  BuJoRecurrenceEndType,
  BuJoRecurrenceFreq,
} from '../types/journal';

interface EntryEditModalProps {
  entry: BuJoEntry | null;
  folders: string[];
  availableTags: string[];
  language: AppLanguage;
  tomorrowKey: string;
  onClose: () => void;
  onAddTag?: (tagName: string) => void;
  onSave: (
    id: string,
    patch: Partial<
      Pick<
        BuJoEntry,
        | 'title'
        | 'content'
        | 'contentHtml'
        | 'type'
        | 'date'
        | 'time'
        | 'topic'
        | 'tags'
        | 'folder'
        | 'pinned'
        | 'images'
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
      >
    >
  ) => void;
  onMigrateTomorrow?: (id: string, tomorrowDate: string) => void;
  onOpenActionsMenu?: (entry: BuJoEntry) => void;
  onDelete: (id: string) => void;
}

const EDIT_TYPES: { id: BuJoEntryType; emoji: string; labelTh: string; labelEn: string }[] = [
  { id: 'task', emoji: '✅', labelTh: 'งาน', labelEn: 'Task' },
  { id: 'priority', emoji: '⭐', labelTh: 'สำคัญ', labelEn: 'Priority' },
  { id: 'article', emoji: '📖', labelTh: 'บทความ', labelEn: 'Article' },
  { id: 'event', emoji: '📅', labelTh: 'นัดหมาย', labelEn: 'Event' },
  { id: 'meal', emoji: '🍲', labelTh: 'มื้ออาหาร', labelEn: 'Meal' },
  { id: 'dream', emoji: '🌙', labelTh: 'ความฝัน', labelEn: 'Dream' },
  { id: 'idea', emoji: '💡', labelTh: 'ไอเดีย', labelEn: 'Idea' },
  { id: 'note', emoji: '📝', labelTh: 'บันทึก', labelEn: 'Note' },
];

export const EntryEditModal: React.FC<EntryEditModalProps> = ({
  entry,
  folders,
  availableTags,
  language,
  tomorrowKey,
  onClose,
  onAddTag,
  onSave,
  onMigrateTomorrow,
  onOpenActionsMenu,
  onDelete,
}) => {
  const isEn = language === 'en';
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [contentHtml, setContentHtml] = useState('');
  const [editorSeedHtml, setEditorSeedHtml] = useState('');
  const [type, setType] = useState<BuJoEntryType>('note');
  const [folder, setFolder] = useState('หน้าหลัก');
  const [date, setDate] = useState('');
  const [eventTime, setEventTime] = useState('09:00');
  const [pinned, setPinned] = useState(false);
  const [tags, setTags] = useState<string[]>([]);
  const [newTag, setNewTag] = useState('');
  const [mealPeriod, setMealPeriod] = useState<MealPeriodId | undefined>(undefined);
  const [expenseAmount, setExpenseAmount] = useState('');
  const [expenseCategory, setExpenseCategory] = useState('ค่าใช้จ่ายทั่วไป');
  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [reminderTime, setReminderTime] = useState('08:00');
  const [remindBeforeMinutes, setRemindBeforeMinutes] = useState<number>(0);
  const [recurrenceFreq, setRecurrenceFreq] = useState<BuJoRecurrenceFreq>('none');
  const [recurrenceWeekdays, setRecurrenceWeekdays] = useState<number[]>([]);
  const [recurrenceEndType, setRecurrenceEndType] = useState<BuJoRecurrenceEndType>('never');
  const [recurrenceCount, setRecurrenceCount] = useState<number>(7);
  const [recurrenceUntil, setRecurrenceUntil] = useState<string>('');
  const [images, setImages] = useState<string[]>([]);

  const richEditorRef = useRef<RichArticleEditorImperative | null>(null);

  useEffect(() => {
    if (!entry) return;
    setConfirmDelete(false);
    const summary = getArticleDisplaySummary(entry);
    const seedHtml = entry.contentHtml
      ? sanitizeRichTextHtml(entry.contentHtml)
      : entry.type === 'article'
      ? plainTextToRichHtml(summary.previewText || entry.content)
      : '';
    setTitle(entry.title || (entry.type === 'article' ? summary.title : ''));
    setContent(entry.content);
    setContentHtml(seedHtml);
    setEditorSeedHtml(seedHtml);
    setType(entry.type);
    setFolder(entry.folder || 'หน้าหลัก');
    setDate(entry.date);
    setEventTime(entry.time || entry.reminderTime || '09:00');
    setPinned(Boolean(entry.pinned));
    setTags(entry.tags || []);
    setNewTag('');
    setMealPeriod(
      entry.type === 'meal' ? detectMealPeriod(entry.content, entry.mealPeriod) : entry.mealPeriod
    );
    setExpenseAmount(entry.expenseAmount ? String(entry.expenseAmount) : '');
    setExpenseCategory(
      entry.expenseCategory ||
        inferDefaultExpenseCategory({
          type: entry.type,
          folder: entry.folder,
          topic: entry.topic,
          content: entry.content,
        })
    );
    setReminderEnabled(Boolean(entry.reminderEnabled));
    setReminderTime(entry.reminderTime || entry.time || '08:00');
    setRemindBeforeMinutes(entry.remindBeforeMinutes ?? 0);
    setRecurrenceFreq(entry.recurrenceFreq || 'none');
    setRecurrenceWeekdays(
      entry.recurrenceWeekdays && entry.recurrenceWeekdays.length > 0
        ? entry.recurrenceWeekdays
        : [getWeekdayOfYmd(entry.date)]
    );
    setRecurrenceEndType(entry.recurrenceEndType || 'never');
    setRecurrenceCount(entry.recurrenceCount && entry.recurrenceCount > 0 ? entry.recurrenceCount : 7);
    setRecurrenceUntil(entry.recurrenceUntil || addDaysYmd(entry.date, 7));
    setImages(entry.images || []);
  }, [entry]);

  const allTagOptions = useMemo(
    () => Array.from(new Set([...(availableTags.length > 0 ? availableTags : DEFAULT_JOURNAL_TAGS), ...tags])),
    [availableTags, tags]
  );

  if (!entry) return null;

  const handleSelectMeal = (period: MealPeriodId) => {
    setMealPeriod(period);
    const meta = MEAL_PERIOD_OPTIONS.find((m) => m.id === period);
    if (!meta) return;
    const cleaned = content
      .replace(/^(มื้อเช้า|มื้อกลางวัน|มื้อเย็น|ของว่าง|Breakfast|Lunch|Dinner|Snack)\s*:\s*/i, '')
      .trim();
    const prefix = isEn ? meta.prefixEn : meta.prefixTh;
    setContent(cleaned ? `${prefix}${cleaned}` : prefix);
    setExpenseCategory('อาหารและเครื่องดื่ม');
  };

  const parsePendingTagTokens = (raw: string): string[] =>
    raw
      .split(/[,，\s]+/)
      .map((t) => t.trim().replace(/^#+/, ''))
      .filter(Boolean);

  const handleAddNewTag = () => {
    const tokens = parsePendingTagTokens(newTag);
    if (tokens.length === 0) return;
    tokens.forEach((clean) => onAddTag?.(clean));
    setTags((prev) => Array.from(new Set([...prev, ...tokens])));
    setNewTag('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const isArticleMode = type === 'article';
    const sanitizedHtml = isArticleMode
      ? sanitizeRichTextHtml(richEditorRef.current?.getSanitizedHtml() || contentHtml)
      : '';
    const plainBody = isArticleMode ? stripHtmlToPlainText(sanitizedHtml) : content.trim();
    const trimmedTitle = title.trim();
    const trimmed = isArticleMode
      ? trimmedTitle && plainBody
        ? `${trimmedTitle}\n${plainBody}`
        : trimmedTitle || plainBody
      : plainBody;
    const hasArticleMedia = isArticleMode && hasRichHtmlContent(sanitizedHtml);
    if (!trimmed && images.length === 0 && !hasArticleMedia) return;

    const amtNum = Number(expenseAmount);
    const validExpense = !Number.isNaN(amtNum) && amtNum > 0 ? amtNum : undefined;

    // Respect the user's exact edited tag list (never re-inject deleted auto-tags!)
    // Also include any unsubmitted tags still sitting in the "newTag" input box.
    const pendingNewTags = parsePendingTagTokens(newTag);
    pendingNewTags.forEach((clean) => onAddTag?.(clean));

    const finalTags = Array.from(
      new Set(
        [...tags, ...pendingNewTags]
          .map((t) => t.trim().replace(/^#+/, ''))
          .filter(Boolean)
      )
    );

    const resolvedDate = date || entry.date;
    const isRepeating = reminderEnabled && recurrenceFreq !== 'none';
    const resolvedTime = reminderTime || (type === 'event' ? eventTime : '08:00');

    onSave(entry.id, {
      title: isArticleMode ? trimmedTitle || undefined : undefined,
      content: trimmed || entry.content,
      contentHtml: isArticleMode ? sanitizedHtml || undefined : undefined,
      type,
      date: resolvedDate,
      time: type === 'event' ? eventTime || resolvedTime : reminderEnabled ? resolvedTime : entry.time,
      folder,
      topic: type === 'event' ? 'นัดหมาย' : type === 'article' ? 'บทความ' : folder,
      dimension: inferDimensionFromFolder(folder),
      pinned,
      tags: finalTags,
      images,
      mealPeriod: type === 'meal' ? detectMealPeriod(trimmed, mealPeriod) : undefined,
      expenseAmount: validExpense,
      expenseCategory: validExpense ? expenseCategory : undefined,
      reminderEnabled,
      reminderDate: reminderEnabled ? resolvedDate : undefined,
      reminderTime: reminderEnabled ? resolvedTime : undefined,
      remindBeforeMinutes: reminderEnabled ? remindBeforeMinutes : undefined,
      recurrenceFreq: isRepeating ? recurrenceFreq : undefined,
      recurrenceWeekdays:
        isRepeating && recurrenceFreq === 'weekly'
          ? recurrenceWeekdays.length > 0
            ? recurrenceWeekdays
            : [getWeekdayOfYmd(resolvedDate)]
          : undefined,
      recurrenceEndType: isRepeating ? recurrenceEndType : undefined,
      recurrenceCount:
        isRepeating && recurrenceEndType === 'count'
          ? Math.max(1, Math.min(365, Math.floor(recurrenceCount || 7)))
          : undefined,
      recurrenceUntil:
        isRepeating && recurrenceEndType === 'until'
          ? recurrenceUntil || addDaysYmd(resolvedDate, 7)
          : undefined,
    });
    onClose();
  };

  const reminderPanelValue: ReminderRecurrenceValue = {
    reminderEnabled,
    reminderTime,
    remindBeforeMinutes,
    recurrenceFreq,
    recurrenceWeekdays,
    recurrenceEndType,
    recurrenceCount,
    recurrenceUntil,
  };

  const handleReminderPanelChange = (next: ReminderRecurrenceValue) => {
    setReminderEnabled(next.reminderEnabled);
    setReminderTime(next.reminderTime);
    setRemindBeforeMinutes(next.remindBeforeMinutes);
    setRecurrenceFreq(next.recurrenceFreq);
    setRecurrenceWeekdays(next.recurrenceWeekdays);
    setRecurrenceEndType(next.recurrenceEndType);
    setRecurrenceCount(next.recurrenceCount);
    setRecurrenceUntil(next.recurrenceUntil);
    if (type === 'event' && next.reminderTime) {
      setEventTime(next.reminderTime);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="entry-edit-title"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[90dvh] flex flex-col overflow-hidden bg-white dark:bg-[#17211C] rounded-t-3xl sm:rounded-3xl border border-black/10 dark:border-white/12 shadow-2xl"
      >
        <div className="shrink-0 px-5 sm:px-6 pt-4 pb-3 border-b border-black/8 dark:border-white/10 space-y-2">
          <div className="sm:hidden w-10 h-1.5 bg-black/15 dark:bg-white/20 rounded-full mx-auto" />

          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <h2 id="entry-edit-title" className="text-base font-semibold">
                {isEn ? 'Edit Journal Entry' : 'แก้ไขและจัดหมวดหมู่บันทึก'}
              </h2>
              <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                {isEn
                  ? 'Update text, move category, set reminder or expense'
                  : 'แก้ข้อความ ย้ายหมวดหมู่ ตั้งแจ้งเตือน หรือเพิ่มค่าใช้จ่ายได้ครบในหน้าเดียว'}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={isEn ? 'Close' : 'ปิดหน้าต่าง'}
              className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain p-5 sm:p-6 pb-safe space-y-4">

        {/* Category / Type selector */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {EDIT_TYPES.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                if (t.id === 'article' && type !== 'article') {
                  const seed = contentHtml || plainTextToRichHtml(content);
                  setContentHtml(seed);
                  setEditorSeedHtml(seed);
                } else if (t.id !== 'article' && type === 'article') {
                  const latestPlain = stripHtmlToPlainText(
                    richEditorRef.current?.getSanitizedHtml() || contentHtml
                  );
                  const merged = [title.trim(), latestPlain].filter(Boolean).join('\n');
                  if (merged) setContent(merged);
                }
                setType(t.id);
                if (t.id === 'meal') setExpenseCategory('อาหารและเครื่องดื่ม');
              }}
              className={`min-h-[36px] px-3 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 flex items-center gap-1 transition-colors ${
                type === t.id
                  ? 'bg-[#2F6B4F] text-white'
                  : 'bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 text-[#324039] dark:text-[#C5D1CA]'
              }`}
            >
              <span aria-hidden="true">{t.emoji}</span>
              <span>{isEn ? t.labelEn : t.labelTh}</span>
            </button>
          ))}
        </div>

        {/* Meal Period quick guide when type is meal */}
        {type === 'meal' && (
          <div className="grid grid-cols-4 gap-1.5">
            {MEAL_PERIOD_OPTIONS.map((m) => {
              const active = mealPeriod === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handleSelectMeal(m.id)}
                  className={`min-h-[38px] px-2 rounded-xl text-[11px] font-medium border flex items-center justify-center gap-1 transition-colors ${
                    active
                      ? 'bg-[#C26D27] text-white border-[#C26D27]'
                      : 'bg-[#FFF8F1] dark:bg-white/5 border-[#E6C5A4]/70 dark:border-white/12 text-[#8E4912] dark:text-[#F0AF75]'
                  }`}
                >
                  <span aria-hidden="true">{m.emoji}</span>
                  <span className="truncate">{isEn ? m.labelEn : m.labelTh}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Content input (Rich Article Editor when type === 'article', else standard textarea) */}
        {type === 'article' ? (
          <div className="rounded-2xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-4 py-3 space-y-2.5">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={isEn ? 'Article title...' : 'หัวข้อบทความ...'}
              aria-label={isEn ? 'Article title' : 'หัวข้อบทความ'}
              className="w-full bg-transparent text-lg font-bold text-[#1A2620] dark:text-white placeholder:text-[#98A69D] outline-none"
            />
            <RichArticleEditor
              ref={richEditorRef}
              initialHtml={editorSeedHtml}
              placeholder={isEn ? 'Edit your article...' : 'แก้ไขเนื้อหาบทความ...'}
              isEn={isEn}
              onChangeHtml={(html, plain) => {
                setContentHtml(html);
                setContent(plain);
              }}
            />
          </div>
        ) : (
          <textarea
            rows={3}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder={isEn ? 'Edit your entry...' : 'แก้ไขข้อความบันทึก...'}
            className="w-full rounded-2xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#2F6B4F]"
          />
        )}

        {/* Folder + Date row */}
        <div
          data-senior-single-col="true"
          className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs"
        >
          <label className="space-y-1">
            <span className="flex items-center gap-1 text-[#5E6B63] dark:text-[#98A69D] font-medium">
              <Folder className="w-3.5 h-3.5" />
              <span>{isEn ? 'Folder / Group' : 'หมวดหมู่ / โฟลเดอร์'}</span>
            </span>
            <select
              value={folder}
              onChange={(e) => setFolder(e.target.value)}
              className="w-full min-h-[42px] rounded-xl border border-black/10 dark:border-white/15 bg-white dark:bg-[#101714] px-3 text-xs"
            >
              {folders.map((f) => (
                <option key={f} value={f}>
                  {getFolderLabel(f, language)}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[#5E6B63] dark:text-[#98A69D] font-medium flex items-center justify-between gap-2">
              <span>
                {type === 'event'
                  ? isEn
                    ? 'Event Date'
                    : 'วันที่นัดหมาย'
                  : isEn
                  ? 'Entry Date'
                  : 'วันที่ของบันทึก'}
              </span>
              {date && (
                <span className="font-mono-num text-[#2F6B4F] dark:text-[#7AC49D]">
                  {date.split('-').reverse().join('/')}
                </span>
              )}
            </span>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full min-h-[42px] rounded-xl border border-black/10 dark:border-white/15 bg-white dark:bg-[#101714] px-3 text-xs font-mono-num"
            />
          </label>
        </div>

        {/* Dedicated Event Time row when editing an Event (when Reminder panel is off) */}
        {type === 'event' && !reminderEnabled && (
          <div className="rounded-2xl bg-[#F3F8F5] dark:bg-[#14231B] border border-[#2F6B4F]/25 p-3 space-y-1.5 text-xs">
            <span className="block font-semibold text-[#2F6B4F] dark:text-[#7AC49D]">
              {isEn ? 'Event Time' : 'เวลานัดหมาย'}
            </span>
            <TimePickerInput
              value={eventTime}
              language={language}
              onChange={(val) => {
                setEventTime(val);
                if (val) setReminderTime(val);
              }}
              ariaLabel={isEn ? 'Event time' : 'เวลานัดหมาย'}
              className="w-full min-h-[42px] rounded-xl border border-[#2F6B4F]/30 bg-white dark:bg-[#101714] px-3 font-mono-num text-[#1A2620] dark:text-white"
            />
          </div>
        )}

        {/* Reminder & Recurrence Panel — placed directly after Entry Date */}
        <ReminderRecurrencePanel
          value={reminderPanelValue}
          baseDate={date || entry.date}
          language={language}
          onChange={handleReminderPanelChange}
        />

        {/* Optional Expense link */}
        <div className="rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 p-3 space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-[#5E6B63] dark:text-[#98A69D]">
            <span className="flex items-center gap-1.5">
              <Wallet className="w-3.5 h-3.5 text-[#8E4A7D] dark:text-[#DFA0CE]" />
              <span>{isEn ? 'Expense (auto-logs to daily spending)' : 'ค่าใช้จ่ายของรายการนี้ (เข้ารายจ่ายวันนั้นอัตโนมัติ)'}</span>
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="number"
              min={0}
              step="any"
              value={expenseAmount}
              onChange={(e) => setExpenseAmount(e.target.value)}
              placeholder={isEn ? 'Amount (฿) optional' : 'จำนวนเงิน (บาท) · ไม่บังคับ'}
              className="min-h-[38px] rounded-xl border border-black/10 dark:border-white/15 bg-white dark:bg-[#101714] px-3 text-xs font-mono-num"
            />
            <select
              value={expenseCategory}
              onChange={(e) => setExpenseCategory(e.target.value)}
              aria-label={isEn ? 'Expense category' : 'หมวดค่าใช้จ่าย'}
              className="min-h-[38px] rounded-xl border border-black/10 dark:border-white/15 bg-white dark:bg-[#101714] px-2.5 text-xs"
            >
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.emoji} {isEn ? c.labelEn : c.labelTh}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Multi-Tag Editor */}
        <div className="space-y-1.5">
          <div className="flex items-center gap-1 text-xs font-medium text-[#5E6B63] dark:text-[#98A69D]">
            <Hash className="w-3.5 h-3.5" />
            <span>{isEn ? 'Tags' : 'แท็กจัดหมวดหมู่'}</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {allTagOptions.map((tg) => {
              const active = tags.includes(tg);
              return (
                <button
                  key={tg}
                  type="button"
                  onClick={() =>
                    setTags((prev) =>
                      prev.includes(tg) ? prev.filter((x) => x !== tg) : [...prev, tg]
                    )
                  }
                  className={`min-h-[32px] px-2.5 rounded-xl text-[11px] font-medium border inline-flex items-center gap-1 transition-colors ${
                    active
                      ? 'bg-[#2F6B4F] text-white border-[#2F6B4F]'
                      : 'bg-[#FAF8F4] dark:bg-white/5 border-black/10 dark:border-white/12 text-[#324039] dark:text-[#C5D1CA]'
                  }`}
                >
                  <span>#{getTagLabel(tg, language)}</span>
                  {active && <X className="w-3 h-3 opacity-85" />}
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              value={newTag}
              onChange={(e) => setNewTag(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddNewTag();
                }
              }}
              placeholder={isEn ? '+ Add tag...' : '+ เพิ่มแท็กใหม่...'}
              className="flex-1 h-9 rounded-xl border border-black/10 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-3 text-xs"
            />
            <button
              type="button"
              onClick={handleAddNewTag}
              disabled={!newTag.trim()}
              className="h-9 px-3 rounded-xl border border-black/12 dark:border-white/15 text-xs font-medium disabled:opacity-40 flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isEn ? 'Add' : 'เพิ่ม'}</span>
            </button>
          </div>
        </div>

        {/* Pin + Photo Row */}
        <div className="rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 p-3 space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setPinned((v) => !v)}
              className={`min-h-[36px] px-3 rounded-xl text-xs font-medium border flex items-center gap-1.5 ${
                pinned
                  ? 'bg-amber-500/15 text-[#A85A14] dark:text-[#F0B475] border-amber-500/40'
                  : 'bg-white dark:bg-[#17211C] border-black/10 dark:border-white/12 text-[#5E6B63]'
              }`}
            >
              <Pin className="w-3.5 h-3.5" />
              <span>{pinned ? (isEn ? 'Pinned' : 'ปักหมุดแล้ว') : isEn ? 'Pin' : 'ปักหมุด'}</span>
            </button>

            <label
              onMouseDown={(e) => {
                if (type === 'article') e.preventDefault();
              }}
              className="min-h-[36px] px-3 rounded-xl text-xs font-medium border border-black/10 dark:border-white/12 bg-white dark:bg-[#17211C] text-[#324039] dark:text-[#C5D1CA] flex items-center gap-1.5 cursor-pointer"
            >
              <ImagePlus className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D]" />
              <span>
                {type === 'article'
                  ? isEn
                    ? `Insert Photo (${countInlineImagesInHtml(contentHtml)}/${MAX_ARTICLE_INLINE_IMAGES})`
                    : `แทรกรูป (${countInlineImagesInHtml(contentHtml)}/${MAX_ARTICLE_INLINE_IMAGES})`
                  : isEn
                  ? `Photo (${images.length}/4)`
                  : `รูปภาพ (${images.length}/4)`}
              </span>
              <input
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={async (e) => {
                  if (!e.target.files) return;
                  if (type === 'article') {
                    const currentInline = countInlineImagesInHtml(contentHtml);
                    const remaining = Math.max(0, MAX_ARTICLE_INLINE_IMAGES - currentInline);
                    if (remaining > 0) {
                      const imgs = await compressImageFiles(
                        e.target.files,
                        remaining,
                        BUJO_IMAGE_MAX_WIDTH,
                        BUJO_IMAGE_QUALITY,
                        language
                      );
                      if (imgs.length > 0) {
                        richEditorRef.current?.insertInlineImages(imgs);
                      }
                    }
                    e.target.value = '';
                    return;
                  }
                  const imgs = await compressImageFiles(
                    e.target.files,
                    4,
                    BUJO_IMAGE_MAX_WIDTH,
                    BUJO_IMAGE_QUALITY,
                    language
                  );
                  setImages((prev) => [...prev, ...imgs].slice(0, 4));
                  e.target.value = '';
                }}
              />
            </label>
          </div>

          {images.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {images.map((src, idx) => (
                <div
                  key={idx}
                  className="relative w-14 h-14 rounded-xl overflow-hidden border border-black/10"
                >
                  <img src={src} alt="" className="w-full h-full object-cover" />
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
        </div>

        {/* Primary Save + Secondary Actions */}
        {confirmDelete ? (
          <div className="rounded-2xl border border-rose-500/30 bg-rose-50/70 dark:bg-rose-950/30 p-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-rose-700 dark:text-rose-300">
              {isEn ? 'Confirm delete this item?' : 'ยืนยันการลบรายการนี้ใช่ไหม?'}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="min-h-[36px] px-3 rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#17211C] text-xs font-medium"
              >
                {isEn ? 'Cancel' : 'ยกเลิก'}
              </button>
              <button
                type="button"
                onClick={() => {
                  onDelete(entry.id);
                  setConfirmDelete(false);
                  onClose();
                }}
                className="min-h-[36px] px-3 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700"
              >
                {isEn ? 'Delete' : 'ยืนยันลบ'}
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-1.5">
              {onMigrateTomorrow && entry.status === 'open' && (
                <button
                  type="button"
                  onClick={() => {
                    onMigrateTomorrow(entry.id, tomorrowKey);
                    onClose();
                  }}
                  className="min-h-[42px] px-3 rounded-xl border border-black/12 dark:border-white/15 text-xs font-medium flex items-center gap-1 hover:border-[#2F6B4F]"
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Tomorrow' : 'ย้ายไปพรุ่งนี้'}</span>
                </button>
              )}
              {onOpenActionsMenu && (
                <button
                  type="button"
                  onClick={() => {
                    const target = entry;
                    onClose();
                    onOpenActionsMenu(target);
                  }}
                  aria-label={isEn ? 'Move, copy, or delete' : 'ย้าย คัดลอก หรือลบ'}
                  className="min-h-[42px] px-2.5 rounded-xl border border-black/12 dark:border-white/15 text-xs font-medium flex items-center gap-1 hover:border-[#2F6B4F]"
                >
                  <MoreHorizontal className="w-4 h-4" />
                  <span>{isEn ? 'More' : 'จัดการ'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="min-h-[42px] px-3 rounded-xl border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs font-medium flex items-center gap-1 hover:bg-rose-500/10"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{isEn ? 'Delete' : 'ลบ'}</span>
              </button>
            </div>

            <button
              type="submit"
              className="min-h-[44px] px-5 rounded-2xl bg-[#2F6B4F] text-white text-sm font-medium hover:bg-[#25573F] flex items-center gap-1.5"
            >
              <Check className="w-4 h-4" />
              <span>{isEn ? 'Save Changes' : 'บันทึกการแก้ไข'}</span>
            </button>
          </div>
        )}
        </div>
      </form>
    </div>
  );
};
