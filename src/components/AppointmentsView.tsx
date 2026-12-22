import React, { useMemo, useState } from 'react';
import { DismissibleHint } from './DismissibleHint';
import {
  Bell,
  BellOff,
  CalendarClock,
  Check,
  Pencil,
  Plus,
  Repeat,
  Trash2,
} from 'lucide-react';
import type {
  AppLanguage,
  BuJoEntry,
  CalendarEventItem,
  FamilyCalendarItem,
} from '../types/journal';
import {
  addDaysYmd,
  doesEntryOccurOnDate,
  formatRecurrenceBadge,
  formatRemindBeforeLabel,
  getEntryAnchorDate,
  isEntryDoneOnDate,
  isRecurringEntry,
  parseClockHhMm,
  parseLocalYmd,
} from '../utils/recurrence';

export interface AppointmentsViewProps {
  entries: BuJoEntry[];
  calendarEvents?: CalendarEventItem[];
  familyCalendarItems?: FamilyCalendarItem[];
  todayKey: string;
  language: AppLanguage;
  onEditEntry: (entry: BuJoEntry) => void;
  onToggleDone: (entry: BuJoEntry, occurrenceDateKey: string, nextDone: boolean) => void;
  onDeleteCalendarEvent?: (eventId: string) => void;
  onDeleteFamilyCalendarItem?: (itemId: string) => void;
  onOpenAddAppointment?: () => void;
}

type AppointmentFilter = 'all' | 'recurring' | 'completed';

interface ResolvedAppointmentItem {
  id: string;
  source: 'bujo' | 'calendar' | 'family';
  title: string;
  subtitle?: string;
  entry?: BuJoEntry;
  calendarEvent?: CalendarEventItem;
  familyEvent?: FamilyCalendarItem;
  isRecurring: boolean;
  isEndedRecurring: boolean;
  isCompletedBucket: boolean;
  isDoneForDisplay: boolean;
  isOverdue: boolean;
  displayDateKey: string;
  effectiveTime: string;
  timeMinutes: number;
  recurrenceLabel: string | null;
  createdAtSort: string;
}

const THAI_SHORT_MONTHS = [
  'ม.ค.',
  'ก.พ.',
  'มี.ค.',
  'เม.ย.',
  'พ.ค.',
  'มิ.ย.',
  'ก.ค.',
  'ส.ค.',
  'ก.ย.',
  'ต.ค.',
  'พ.ย.',
  'ธ.ค.',
];

const EN_SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function formatReadableShortDate(ymd: string, language: AppLanguage): string {
  const parts = parseLocalYmd(ymd);
  if (!parts) return ymd;
  if (language === 'en') {
    return `${EN_SHORT_MONTHS[parts.m - 1]} ${parts.d}, ${parts.y}`;
  }
  const beYear = (parts.y + 543) % 100;
  return `${parts.d} ${THAI_SHORT_MONTHS[parts.m - 1]} ${String(beYear).padStart(2, '0')}`;
}

function findNextOccurrenceDate(entry: BuJoEntry, todayKey: string): string | null {
  for (let offset = 0; offset <= 90; offset++) {
    const candidate = addDaysYmd(todayKey, offset);
    if (doesEntryOccurOnDate(entry, candidate)) {
      return candidate;
    }
  }
  return null;
}

export const AppointmentsView: React.FC<AppointmentsViewProps> = ({
  entries,
  calendarEvents = [],
  familyCalendarItems = [],
  todayKey,
  language,
  onEditEntry,
  onToggleDone,
  onDeleteCalendarEvent,
  onDeleteFamilyCalendarItem,
  onOpenAddAppointment,
}) => {
  const isEn = language === 'en';
  const [filter, setFilter] = useState<AppointmentFilter>('all');
  const tomorrowKey = useMemo(() => addDaysYmd(todayKey, 1), [todayKey]);

  const resolvedItems = useMemo<ResolvedAppointmentItem[]>(() => {
    const list: ResolvedAppointmentItem[] = [];

    // 1. Personal BuJo appointments, reminders & recurring routines
    for (const entry of entries) {
      if (entry.status === 'canceled' || entry.status === 'migrated') continue;
      const recurring = isRecurringEntry(entry);
      const isAppointmentOrReminder =
        entry.type === 'event' || Boolean(entry.reminderEnabled) || recurring;
      if (!isAppointmentOrReminder) continue;

      const effectiveTime = (entry.reminderTime || entry.time || '').trim();
      let timeMinutes = 24 * 60 + 1;
      if (effectiveTime && /^\d{1,2}:\d{2}/.test(effectiveTime)) {
        const parsed = parseClockHhMm(effectiveTime, 9, 0);
        timeMinutes = parsed.hour * 60 + parsed.minute;
      }

      let displayDateKey = entry.reminderDate || entry.date || todayKey;
      let isEndedRecurring = false;

      if (recurring) {
        const nextOcc = findNextOccurrenceDate(entry, todayKey);
        if (nextOcc) {
          displayDateKey = nextOcc;
        } else {
          isEndedRecurring = true;
          displayDateKey = entry.recurrenceUntil || getEntryAnchorDate(entry);
        }
      }

      const isDoneForDisplay = recurring
        ? isEndedRecurring || isEntryDoneOnDate(entry, displayDateKey)
        : entry.status === 'done';

      const isCompletedBucket = recurring
        ? isEndedRecurring
        : entry.status === 'done';

      const isOverdue = !recurring && !isCompletedBucket && displayDateKey < todayKey;
      const recurrenceLabel = formatRecurrenceBadge(entry, language);

      list.push({
        id: `bujo-${entry.id}`,
        source: 'bujo',
        title: entry.content,
        entry,
        isRecurring: recurring,
        isEndedRecurring,
        isCompletedBucket,
        isDoneForDisplay,
        isOverdue,
        displayDateKey,
        effectiveTime,
        timeMinutes,
        recurrenceLabel,
        createdAtSort: entry.createdAt || '',
      });
    }

    // 2. Synced / Local Calendar events
    for (const ev of calendarEvents) {
      if (!ev.title?.trim() || !ev.date) continue;
      const effectiveTime = (ev.startTime || '').trim().slice(0, 5);
      let timeMinutes = 24 * 60 + 1;
      if (effectiveTime && /^\d{1,2}:\d{2}/.test(effectiveTime)) {
        const parsed = parseClockHhMm(effectiveTime, 9, 0);
        timeMinutes = parsed.hour * 60 + parsed.minute;
      }
      const isPast = ev.date < todayKey;
      list.push({
        id: `cal-${ev.id}`,
        source: 'calendar',
        title: ev.title.trim(),
        subtitle: ev.location || (ev.source === 'google' ? 'Google Calendar' : undefined),
        calendarEvent: ev,
        isRecurring: false,
        isEndedRecurring: false,
        isCompletedBucket: isPast,
        isDoneForDisplay: isPast,
        isOverdue: false,
        displayDateKey: ev.date,
        effectiveTime,
        timeMinutes,
        recurrenceLabel: null,
        createdAtSort: ev.date,
      });
    }

    // 3. Family Space shared calendar appointments
    for (const fev of familyCalendarItems) {
      if (!fev.title?.trim() || !fev.date) continue;
      const effectiveTime = (fev.time || '').trim().slice(0, 5);
      let timeMinutes = 24 * 60 + 1;
      if (effectiveTime && /^\d{1,2}:\d{2}/.test(effectiveTime)) {
        const parsed = parseClockHhMm(effectiveTime, 9, 0);
        timeMinutes = parsed.hour * 60 + parsed.minute;
      }
      const isPast = fev.date < todayKey;
      list.push({
        id: `fam-${fev.id}`,
        source: 'family',
        title: fev.title.trim(),
        subtitle: fev.addedByName
          ? isEn
            ? `Shared by ${fev.addedByName}`
            : `นัดครอบครัว · โดย ${fev.addedByName}`
          : undefined,
        familyEvent: fev,
        isRecurring: false,
        isEndedRecurring: false,
        isCompletedBucket: isPast,
        isDoneForDisplay: isPast,
        isOverdue: false,
        displayDateKey: fev.date,
        effectiveTime,
        timeMinutes,
        recurrenceLabel: null,
        createdAtSort: fev.createdAt || fev.date,
      });
    }

    return list;
  }, [entries, calendarEvents, familyCalendarItems, todayKey, language, isEn]);

  const activeItems = useMemo(() => {
    return resolvedItems
      .filter((item) => !item.isCompletedBucket)
      .sort((a, b) => {
        if (a.displayDateKey !== b.displayDateKey) {
          return a.displayDateKey.localeCompare(b.displayDateKey);
        }
        if (a.timeMinutes !== b.timeMinutes) {
          return a.timeMinutes - b.timeMinutes;
        }
        return a.createdAtSort.localeCompare(b.createdAtSort);
      });
  }, [resolvedItems]);

  const recurringItems = useMemo(() => {
    return activeItems
      .filter((item) => item.isRecurring)
      .sort((a, b) => {
        if (a.timeMinutes !== b.timeMinutes) {
          return a.timeMinutes - b.timeMinutes;
        }
        return a.displayDateKey.localeCompare(b.displayDateKey);
      });
  }, [activeItems]);

  const completedItems = useMemo(() => {
    return resolvedItems
      .filter((item) => item.isCompletedBucket)
      .sort((a, b) => {
        if (a.displayDateKey !== b.displayDateKey) {
          return b.displayDateKey.localeCompare(a.displayDateKey);
        }
        return b.timeMinutes - a.timeMinutes;
      });
  }, [resolvedItems]);

  const visibleItems =
    filter === 'recurring'
      ? recurringItems
      : filter === 'completed'
      ? completedItems
      : activeItems;

  const formatDateBadge = (item: ResolvedAppointmentItem) => {
    if (item.displayDateKey === todayKey) {
      return isEn ? 'Today' : 'วันนี้';
    }
    if (item.displayDateKey === tomorrowKey) {
      return isEn ? 'Tomorrow' : 'พรุ่งนี้';
    }
    const shortStr = formatReadableShortDate(item.displayDateKey, language);
    if (item.isOverdue) {
      return isEn ? `Overdue · ${shortStr}` : `เลยกำหนด · ${shortStr}`;
    }
    return shortStr;
  };

  return (
    <div className="space-y-4 pb-6">
      {/* Filter Bar + Tap-to-Edit Guidance */}
      <section className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              {
                id: 'all' as const,
                label: isEn ? 'Upcoming & Active' : 'ทั้งหมด',
                count: activeItems.length,
              },
              {
                id: 'recurring' as const,
                label: isEn ? 'Recurring' : 'เตือนซ้ำ',
                count: recurringItems.length,
              },
              {
                id: 'completed' as const,
                label: isEn ? 'Completed' : 'เสร็จแล้ว',
                count: completedItems.length,
              },
            ] as const
          ).map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`min-h-[42px] px-3.5 py-2 rounded-xl text-[14px] font-bold inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#2F6B4F] text-white shadow-xs'
                    : 'bg-[#FAF8F4] dark:bg-white/6 text-[#3F4D46] dark:text-[#C5D1CA] border border-black/8 dark:border-white/10 hover:border-[#2F6B4F]/40'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[12px] font-bold leading-none ${
                    active
                      ? 'bg-white/20 text-white'
                      : 'bg-black/6 dark:bg-white/10 text-[#5E6B63] dark:text-[#C5D1CA]'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <DismissibleHint
          storageKey="cattery_hint_appointments_tap"
          dismissLabel={isEn ? 'Dismiss hint' : 'ปิดคำแนะนำ'}
          text={
            isEn
              ? 'Tap any item to edit alert or repeat'
              : 'แตะรายการเพื่อแก้ไขเวลาหรือความถี่'
          }
        />
      </section>

      {/* Appointments & Recurring Reminders List */}
      {visibleItems.length === 0 ? (
        <section className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-8 text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-sky-50 dark:bg-sky-950/40 text-sky-600 dark:text-sky-300 flex items-center justify-center">
            <CalendarClock className="w-7 h-7" strokeWidth={2} />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-[17px] font-bold text-[#1A2620] dark:text-[#EDF2EE]">
              {filter === 'recurring'
                ? isEn
                  ? 'No recurring reminders yet'
                  : 'ยังไม่มีรายการแจ้งเตือนซ้ำ'
                : filter === 'completed'
                ? isEn
                  ? 'No completed appointments yet'
                  : 'ยังไม่มีนัดหมายที่เสร็จแล้ว'
                : isEn
                ? 'No appointments or reminders yet'
                : 'ยังไม่มีนัดหมายหรือการแจ้งเตือน'}
            </h2>
            <p className="text-[14px] text-[#5E6B63] dark:text-[#98A69D] max-w-md mx-auto">
              {isEn
                ? 'Add doctor visits, daily medicine alerts, or important events so Cattery Journal reminds you on time.'
                : 'เพิ่มนัดหมายสำคัญหรือกิจวัตรเตือนซ้ำ เช่น กินยาตอน 9 โมงทุกวัน เพื่อให้แอปช่วยเตือนตรงเวลา'}
            </p>
          </div>
          {onOpenAddAppointment && filter !== 'completed' && (
            <button
              type="button"
              onClick={onOpenAddAppointment}
              className="min-h-[46px] px-5 py-2.5 rounded-2xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-[15px] font-bold inline-flex items-center justify-center gap-2 shadow-xs transition-colors cursor-pointer"
            >
              <Plus className="w-5 h-5 shrink-0" />
              <span>{isEn ? 'Add Appointment' : 'เพิ่มนัดหมาย'}</span>
            </button>
          )}
        </section>
      ) : (
        <div className="space-y-3">
          {visibleItems.map((item) => {
            const { entry, calendarEvent, familyEvent } = item;
            const remindBeforeText =
              entry?.reminderEnabled && (entry.remindBeforeMinutes || 0) > 0
                ? formatRemindBeforeLabel(entry.remindBeforeMinutes, language, true)
                : null;
            const cleanTags = (entry?.tags || []).filter(Boolean);
            const isEditableBujo = item.source === 'bujo' && Boolean(entry);

            return (
              <div
                key={item.id}
                role={isEditableBujo ? 'button' : undefined}
                tabIndex={isEditableBujo ? 0 : undefined}
                onClick={isEditableBujo && entry ? () => onEditEntry(entry) : undefined}
                onKeyDown={
                  isEditableBujo && entry
                    ? (e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onEditEntry(entry);
                        }
                      }
                    : undefined
                }
                className={`group w-full text-left rounded-2xl bg-white dark:bg-[#17211C] border transition-all p-4 ${
                  isEditableBujo
                    ? 'cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F6B4F]'
                    : ''
                } ${
                  item.source === 'family'
                    ? 'border-amber-500/35 dark:border-amber-400/30'
                    : item.isOverdue
                    ? 'border-rose-400/50 dark:border-rose-500/40 hover:border-rose-500'
                    : item.isRecurring
                    ? 'border-[#2F6B4F]/25 dark:border-[#7AC49D]/25 hover:border-[#2F6B4F]'
                    : 'border-black/10 dark:border-white/12 hover:border-[#2F6B4F]'
                }`}
              >
                {/* Row 1: Quick Complete Checkbox (for personal entries) + Full-Width Title + Edit/Delete */}
                <div
                  data-no-elderly-wrap="true"
                  className="flex items-start gap-3 min-w-0"
                >
                  {isEditableBujo && entry ? (
                    <button
                      type="button"
                      data-elderly-compact="true"
                      aria-label={
                        item.isDoneForDisplay
                          ? isEn
                            ? 'Mark as not done'
                            : 'ยกเลิกทำเสร็จแล้ว'
                          : isEn
                          ? 'Mark as done'
                          : 'ติ๊กว่าทำเสร็จแล้ว'
                      }
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleDone(entry, item.displayDateKey, !item.isDoneForDisplay);
                      }}
                      className={`mt-0.5 w-7 h-7 min-w-[28px] min-h-[28px] rounded-full border-2 flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                        item.isDoneForDisplay
                          ? 'bg-[#2F6B4F] border-[#2F6B4F] text-white'
                          : 'border-[#2F6B4F]/45 dark:border-[#7AC49D]/55 hover:border-[#2F6B4F] bg-transparent'
                      }`}
                    >
                      {item.isDoneForDisplay && <Check className="w-4 h-4" strokeWidth={3} />}
                    </button>
                  ) : (
                    <span
                      aria-hidden="true"
                      className={`mt-0.5 w-7 h-7 min-w-[28px] min-h-[28px] rounded-full flex items-center justify-center text-sm shrink-0 ${
                        item.source === 'family'
                          ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                          : 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                      }`}
                    >
                      {item.source === 'family' ? '🏠' : '📆'}
                    </span>
                  )}

                  <div className="min-w-0 flex-1">
                    <div
                      className={`text-[16px] font-bold leading-snug break-words ${
                        item.isDoneForDisplay
                          ? 'line-through text-[#6E7C74] dark:text-[#8E9B93]'
                          : 'text-[#1A2620] dark:text-[#EDF2EE]'
                      }`}
                    >
                      {item.title}
                    </div>
                    {item.subtitle && (
                      <div className="text-[12px] text-[#5E6B63] dark:text-[#98A69D] mt-0.5">
                        {item.subtitle}
                      </div>
                    )}
                  </div>

                  {isEditableBujo ? (
                    <span
                      aria-hidden="true"
                      className="w-8 h-8 rounded-xl bg-[#FAF8F4] dark:bg-white/6 text-[#5E6B63] dark:text-[#98A69D] group-hover:text-[#2F6B4F] dark:group-hover:text-[#7AC49D] flex items-center justify-center shrink-0 transition-colors"
                    >
                      <Pencil className="w-4 h-4" />
                    </span>
                  ) : item.source === 'family' && familyEvent && onDeleteFamilyCalendarItem ? (
                    <button
                      type="button"
                      onClick={() => onDeleteFamilyCalendarItem(familyEvent.id)}
                      aria-label={isEn ? 'Delete family appointment' : 'ลบนัดครอบครัว'}
                      className="w-8 h-8 rounded-xl bg-[#FAF8F4] dark:bg-white/6 text-[#5E6B63] hover:text-rose-600 flex items-center justify-center shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  ) : item.source === 'calendar' && calendarEvent && onDeleteCalendarEvent ? (
                    <button
                      type="button"
                      onClick={() => onDeleteCalendarEvent(calendarEvent.id)}
                      aria-label={isEn ? 'Delete calendar event' : 'ลบอีเวนต์ปฏิทิน'}
                      className="w-8 h-8 rounded-xl bg-[#FAF8F4] dark:bg-white/6 text-[#5E6B63] hover:text-rose-600 flex items-center justify-center shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  ) : null}
                </div>

                {/* Row 2: Prominent Time, Source, Recurrence, Advance Alert, and Date Chips */}
                <div className="flex flex-wrap items-center gap-2 mt-3 pl-0 sm:pl-10">
                  {item.source === 'family' && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[12px] font-bold bg-amber-500/14 text-amber-800 dark:text-amber-300 border border-amber-500/25">
                      <span>🏠</span>
                      <span>{isEn ? 'Family Shared' : 'นัดครอบครัว'}</span>
                    </span>
                  )}

                  {item.source === 'calendar' && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[12px] font-bold bg-sky-500/12 text-sky-700 dark:text-sky-300 border border-sky-500/25">
                      <span>📆</span>
                      <span>{isEn ? 'Calendar' : 'ปฏิทิน'}</span>
                    </span>
                  )}

                  {item.effectiveTime && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[13px] font-bold bg-amber-500/12 text-amber-800 dark:text-amber-200 border border-amber-500/25">
                      <span>⏰</span>
                      <span className="font-mono-num">
                        {item.effectiveTime}
                        {isEn ? '' : ' น.'}
                      </span>
                    </span>
                  )}

                  {item.recurrenceLabel && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[13px] font-bold bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D] border border-[#2F6B4F]/25">
                      <Repeat className="w-3.5 h-3.5 shrink-0" />
                      <span>{item.recurrenceLabel}</span>
                    </span>
                  )}

                  {remindBeforeText && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[13px] font-semibold bg-sky-500/12 text-sky-700 dark:text-sky-300 border border-sky-500/25">
                      <Bell className="w-3.5 h-3.5 shrink-0" />
                      <span>{remindBeforeText}</span>
                    </span>
                  )}

                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[13px] font-semibold border ${
                      item.isOverdue
                        ? 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/25'
                        : 'bg-[#FAF8F4] dark:bg-white/6 text-[#4A5850] dark:text-[#C5D1CA] border-black/8 dark:border-white/10'
                    }`}
                  >
                    <span>{item.isOverdue ? '⚠️' : '📅'}</span>
                    <span>{formatDateBadge(item)}</span>
                  </span>

                  {entry && !entry.reminderEnabled && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[12px] font-semibold bg-black/5 dark:bg-white/8 text-[#6E7C74] dark:text-[#98A69D]">
                      <BellOff className="w-3.5 h-3.5 shrink-0" />
                      <span>{isEn ? 'Alert off' : 'ปิดแจ้งเตือน'}</span>
                    </span>
                  )}

                  {item.isRecurring && item.isDoneForDisplay && !item.isEndedRecurring && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[12px] font-bold bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25">
                      <span>✓ {isEn ? 'Done today' : 'เช็กอินวันนี้แล้ว'}</span>
                    </span>
                  )}
                </div>

                {/* Row 3: Tags (if present) */}
                {cleanTags.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 mt-2.5 pl-0 sm:pl-10">
                    {cleanTags.map((tag) => (
                      <span
                        key={tag}
                        className="px-2 py-0.5 rounded-lg text-[12px] font-semibold bg-[#2F6B4F]/8 dark:bg-[#7AC49D]/10 text-[#2F6B4F] dark:text-[#7AC49D]"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
