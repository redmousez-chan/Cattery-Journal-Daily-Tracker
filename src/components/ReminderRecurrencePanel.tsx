import React from 'react';
import { Bell, BellOff, CalendarClock, Repeat } from 'lucide-react';
import { TimePickerInput } from './TimePickerInput';
import {
  RECURRENCE_WEEKDAY_OPTIONS,
  REMIND_BEFORE_OPTIONS,
  addDaysYmd,
  formatRecurrenceBadge,
  formatRemindBeforeLabel,
  getWeekdayOfYmd,
} from '../utils/recurrence';
import type {
  AppLanguage,
  BuJoRecurrenceEndType,
  BuJoRecurrenceFreq,
} from '../types/journal';

export interface ReminderRecurrenceValue {
  reminderEnabled: boolean;
  reminderTime: string; // HH:mm
  remindBeforeMinutes: number; // 0 | 10 | 30 | 60 | 1440
  recurrenceFreq: BuJoRecurrenceFreq;
  recurrenceWeekdays: number[]; // 0..6
  recurrenceEndType: BuJoRecurrenceEndType;
  recurrenceCount: number;
  recurrenceUntil: string; // YYYY-MM-DD
}

interface ReminderRecurrencePanelProps {
  value: ReminderRecurrenceValue;
  baseDate: string; // YYYY-MM-DD ("วันที่ของบันทึก")
  language: AppLanguage;
  onChange: (next: ReminderRecurrenceValue) => void;
  /** When false, hides the outer toggle header (useful if parent controls the toggle button) */
  showToggleHeader?: boolean;
}

const REPEAT_OPTIONS: Array<{
  id: BuJoRecurrenceFreq;
  labelTh: string;
  labelEn: string;
}> = [
  { id: 'none', labelTh: 'ไม่ทำซ้ำ (ครั้งเดียว)', labelEn: 'Does not repeat (Once)' },
  { id: 'daily', labelTh: 'ทุกวัน', labelEn: 'Every day' },
  { id: 'weekly', labelTh: 'ทุกสัปดาห์', labelEn: 'Every week' },
  { id: 'monthly', labelTh: 'ทุกเดือน', labelEn: 'Every month' },
];

const QUICK_COUNT_PRESETS = [3, 5, 7, 14, 30];

function formatSlashDate(ymd: string): string {
  const parts = (ymd || '').split('-');
  if (parts.length !== 3) return ymd;
  return `${parts[2].padStart(2, '0')}/${parts[1].padStart(2, '0')}/${parts[0]}`;
}

export const ReminderRecurrencePanel: React.FC<ReminderRecurrencePanelProps> = ({
  value,
  baseDate,
  language,
  onChange,
  showToggleHeader = true,
}) => {
  const isEn = language === 'en';
  const isRepeating = value.recurrenceFreq !== 'none';

  const patch = (partial: Partial<ReminderRecurrenceValue>) => {
    onChange({ ...value, ...partial });
  };

  const handleToggleEnabled = () => {
    const nextEnabled = !value.reminderEnabled;
    if (nextEnabled) {
      patch({
        reminderEnabled: true,
        reminderTime: value.reminderTime || '08:00',
        recurrenceUntil: value.recurrenceUntil || addDaysYmd(baseDate, 7),
      });
    } else {
      patch({ reminderEnabled: false });
    }
  };

  const handleSelectFreq = (freq: BuJoRecurrenceFreq) => {
    const updates: Partial<ReminderRecurrenceValue> = { recurrenceFreq: freq };
    if (freq === 'weekly' && value.recurrenceWeekdays.length === 0) {
      updates.recurrenceWeekdays = [getWeekdayOfYmd(baseDate)];
    }
    if (freq !== 'none' && !value.recurrenceUntil) {
      updates.recurrenceUntil = addDaysYmd(baseDate, freq === 'monthly' ? 90 : 7);
    }
    if (freq !== 'none' && (!value.recurrenceCount || value.recurrenceCount < 1)) {
      updates.recurrenceCount = 7;
    }
    patch(updates);
  };

  const toggleWeekday = (dayIdx: number) => {
    const exists = value.recurrenceWeekdays.includes(dayIdx);
    if (exists) {
      if (value.recurrenceWeekdays.length <= 1) return; // keep at least 1 weekday selected
      patch({
        recurrenceWeekdays: value.recurrenceWeekdays.filter((d) => d !== dayIdx),
      });
    } else {
      patch({
        recurrenceWeekdays: [...value.recurrenceWeekdays, dayIdx],
      });
    }
  };

  const recurrenceSummary = formatRecurrenceBadge(
    {
      recurrenceFreq: value.recurrenceFreq,
      recurrenceWeekdays: value.recurrenceWeekdays,
      recurrenceEndType: value.recurrenceEndType,
      recurrenceCount: value.recurrenceCount,
      recurrenceUntil: value.recurrenceUntil,
    },
    language
  );

  const countUnitLabel =
    value.recurrenceFreq === 'daily'
      ? isEn
        ? 'days'
        : 'วัน'
      : isEn
      ? 'times'
      : 'ครั้ง';

  return (
    <div className="w-full rounded-2xl bg-[#F3F8F5] dark:bg-[#13211A] border border-[#2F6B4F]/25 dark:border-[#7AC49D]/25 p-3.5 space-y-3">
      {showToggleHeader && (
        <div
          data-no-elderly-wrap="true"
          className="flex flex-nowrap items-center justify-between gap-3"
        >
          <div className="min-w-0 flex-1 flex items-center gap-2">
            <span className="w-8 h-8 rounded-xl bg-[#2F6B4F]/12 dark:bg-[#7AC49D]/15 text-[#2F6B4F] dark:text-[#7AC49D] flex items-center justify-center shrink-0">
              {value.reminderEnabled ? (
                <Bell className="w-4 h-4" />
              ) : (
                <BellOff className="w-4 h-4 opacity-70" />
              )}
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-[#1A2620] dark:text-[#EDF2EE] leading-snug">
                {isEn ? 'Reminder & Repeat' : 'ตั้งค่าแจ้งเตือน & ทำซ้ำ'}
              </div>
              <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] leading-snug">
                {value.reminderEnabled
                  ? isEn
                    ? 'Active · notifies on schedule'
                    : 'เปิดแจ้งเตือนอยู่ · แจ้งเตือนตรงเวลา'
                  : isEn
                  ? 'Tap to set time or daily repeat'
                  : 'แตะเปิดเพื่อตั้งเวลาเตือนหรือทำซ้ำทุกวัน'}
              </div>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={value.reminderEnabled}
            aria-label={isEn ? 'Toggle reminder' : 'เปิด/ปิดการแจ้งเตือน'}
            data-elderly-compact="true"
            onClick={handleToggleEnabled}
            className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
              value.reminderEnabled
                ? 'bg-[#2F6B4F]'
                : 'bg-black/15 dark:bg-white/20'
            }`}
          >
            <span
              className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                value.reminderEnabled ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>
      )}

      {value.reminderEnabled && (
        <div className="w-full space-y-3 pt-0.5">
          {!showToggleHeader && (
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#2F6B4F] dark:text-[#7AC49D]">
              <Bell className="w-4 h-4 shrink-0" />
              <span>{isEn ? 'Reminder & Repeat Settings' : 'ตั้งค่าแจ้งเตือน & ทำซ้ำ'}</span>
            </div>
          )}

          {/* 1. Reminder Time Picker (Full-Width) */}
          <div className="w-full space-y-1.5">
            <label className="block text-xs font-medium text-[#324039] dark:text-[#C5D1CA]">
              {isEn ? 'Reminder Time' : 'เวลาแจ้งเตือน'}
            </label>
            <TimePickerInput
              value={value.reminderTime || '08:00'}
              language={language}
              onChange={(nextTime) => patch({ reminderTime: nextTime || '08:00' })}
              ariaLabel={isEn ? 'Reminder time' : 'เวลาแจ้งเตือน'}
              className="w-full min-h-[44px] rounded-xl border border-[#2F6B4F]/35 bg-white dark:bg-[#101714] px-3.5 text-sm font-mono-num font-semibold text-[#1A2620] dark:text-white"
            />
          </div>

          {/* 2. Remind Before Dropdown (Full-Width) */}
          <label className="block w-full space-y-1.5">
            <span className="block text-xs font-medium text-[#324039] dark:text-[#C5D1CA]">
              {isEn ? 'Remind Before' : 'การแจ้งเตือนล่วงหน้า'}
            </span>
            <select
              value={value.remindBeforeMinutes}
              onChange={(e) => patch({ remindBeforeMinutes: Number(e.target.value) || 0 })}
              className="w-full min-h-[44px] rounded-xl border border-[#2F6B4F]/30 bg-white dark:bg-[#101714] px-3.5 text-sm text-[#1A2620] dark:text-white"
            >
              {REMIND_BEFORE_OPTIONS.map((opt) => (
                <option key={opt.minutes} value={opt.minutes}>
                  {isEn ? opt.labelEn : opt.labelTh}
                </option>
              ))}
            </select>
          </label>

          {/* 3. Repeat Frequency (Full-Width Stacked in Senior Mode, 2-col in Standard) */}
          <div className="w-full space-y-1.5">
            <span className="flex items-center gap-1.5 text-xs font-medium text-[#324039] dark:text-[#C5D1CA]">
              <Repeat className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
              <span>{isEn ? 'Repeat Frequency' : 'ความถี่การทำซ้ำ'}</span>
            </span>
            <div
              data-senior-single-col="true"
              className="grid grid-cols-2 gap-2 w-full"
            >
              {REPEAT_OPTIONS.map((opt) => {
                const active = value.recurrenceFreq === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleSelectFreq(opt.id)}
                    className={`w-full min-h-[44px] px-3 py-2 rounded-xl text-xs font-medium border text-left transition-colors ${
                      active
                        ? 'bg-[#2F6B4F] text-white border-[#2F6B4F] shadow-xs'
                        : 'bg-white dark:bg-[#101714] border-black/10 dark:border-white/15 text-[#1A2620] dark:text-[#EDF2EE] hover:border-[#2F6B4F]/60'
                    }`}
                  >
                    {isEn ? opt.labelEn : opt.labelTh}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3b. Weekly Day Selector (Mon–Sun) */}
          {value.recurrenceFreq === 'weekly' && (
            <div className="w-full rounded-xl bg-white/80 dark:bg-[#101714]/80 border border-black/8 dark:border-white/12 p-3 space-y-2">
              <div className="text-xs font-medium text-[#5E6B63] dark:text-[#98A69D]">
                {isEn ? 'Repeat on days (Mon–Sun)' : 'เลือกวันทำซ้ำ (จ–อา)'}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {RECURRENCE_WEEKDAY_OPTIONS.map((d) => {
                  const selected = value.recurrenceWeekdays.includes(d.dayIndex);
                  return (
                    <button
                      key={d.dayIndex}
                      type="button"
                      data-elderly-compact="true"
                      onClick={() => toggleWeekday(d.dayIndex)}
                      aria-pressed={selected}
                      className={`min-w-[42px] min-h-[42px] px-2.5 rounded-xl text-xs font-semibold border transition-colors whitespace-nowrap ${
                        selected
                          ? 'bg-[#2F6B4F] text-white border-[#2F6B4F]'
                          : 'bg-[#FAF8F4] dark:bg-white/5 border-black/10 dark:border-white/15 text-[#324039] dark:text-[#C5D1CA]'
                      }`}
                    >
                      {isEn ? d.shortEn : d.shortTh}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 4. End Condition (Shown when repeating — strictly full-width stacked) */}
          {isRepeating && (
            <div className="w-full rounded-xl bg-white/85 dark:bg-[#101714]/85 border border-black/8 dark:border-white/12 p-3 space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#324039] dark:text-[#C5D1CA]">
                <CalendarClock className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                <span>{isEn ? 'End Repeat' : 'กำหนดระยะเวลาสิ้นสุด'}</span>
              </div>

              <div className="w-full space-y-2">
                {/* Option 1: Never */}
                <button
                  type="button"
                  onClick={() => patch({ recurrenceEndType: 'never' })}
                  className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border text-left text-xs font-medium flex items-center gap-2.5 transition-colors ${
                    value.recurrenceEndType === 'never'
                      ? 'bg-[#2F6B4F]/12 border-[#2F6B4F] text-[#1A2620] dark:text-white'
                      : 'bg-[#FAF8F4] dark:bg-white/5 border-black/10 dark:border-white/12 text-[#324039] dark:text-[#C5D1CA]'
                  }`}
                >
                  <span
                    className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                      value.recurrenceEndType === 'never'
                        ? 'border-[#2F6B4F]'
                        : 'border-black/25 dark:border-white/30'
                    }`}
                  >
                    {value.recurrenceEndType === 'never' && (
                      <span className="w-2 h-2 rounded-full bg-[#2F6B4F]" />
                    )}
                  </span>
                  <span className="flex-1 min-w-0">
                    {isEn ? 'Repeat indefinitely (No end)' : 'ทำซ้ำไปเรื่อยๆ (ไม่มีกำหนด)'}
                  </span>
                </button>

                {/* Option 2: Fixed Count (N days / times) */}
                <div
                  className={`w-full rounded-xl border transition-colors ${
                    value.recurrenceEndType === 'count'
                      ? 'bg-[#2F6B4F]/12 border-[#2F6B4F]'
                      : 'bg-[#FAF8F4] dark:bg-white/5 border-black/10 dark:border-white/12'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() =>
                      patch({
                        recurrenceEndType: 'count',
                        recurrenceCount: value.recurrenceCount > 0 ? value.recurrenceCount : 7,
                      })
                    }
                    className="w-full min-h-[44px] px-3.5 py-2.5 text-left text-xs font-medium flex items-center gap-2.5 text-[#1A2620] dark:text-[#EDF2EE]"
                  >
                    <span
                      className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                        value.recurrenceEndType === 'count'
                          ? 'border-[#2F6B4F]'
                          : 'border-black/25 dark:border-white/30'
                      }`}
                    >
                      {value.recurrenceEndType === 'count' && (
                        <span className="w-2 h-2 rounded-full bg-[#2F6B4F]" />
                      )}
                    </span>
                    <span className="flex-1 min-w-0">
                      {isEn
                        ? `Repeat for a set number of ${countUnitLabel}`
                        : `ทำซ้ำเป็นจำนวน${countUnitLabel} (เช่น 7 ${countUnitLabel})`}
                    </span>
                  </button>

                  {value.recurrenceEndType === 'count' && (
                    <div className="px-3.5 pb-3 space-y-2">
                      <div className="flex items-center gap-2 w-full">
                        <input
                          type="number"
                          inputMode="numeric"
                          min={1}
                          max={365}
                          value={value.recurrenceCount || ''}
                          onChange={(e) => {
                            const raw = parseInt(e.target.value, 10);
                            patch({
                              recurrenceCount: Number.isFinite(raw) ? Math.max(1, Math.min(365, raw)) : 1,
                            });
                          }}
                          aria-label={isEn ? 'Repeat count' : 'จำนวนครั้งที่ทำซ้ำ'}
                          className="w-full min-h-[42px] rounded-xl border border-[#2F6B4F]/35 bg-white dark:bg-[#101714] px-3 text-sm font-mono-num font-semibold text-[#1A2620] dark:text-white"
                        />
                        <span className="text-xs font-semibold text-[#2F6B4F] dark:text-[#7AC49D] whitespace-nowrap shrink-0">
                          {countUnitLabel}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {QUICK_COUNT_PRESETS.map((num) => (
                          <button
                            key={num}
                            type="button"
                            data-elderly-compact="true"
                            onClick={() => patch({ recurrenceCount: num })}
                            className={`min-h-[34px] px-2.5 rounded-lg text-xs font-mono-num font-medium border whitespace-nowrap ${
                              value.recurrenceCount === num
                                ? 'bg-[#2F6B4F] text-white border-[#2F6B4F]'
                                : 'bg-white dark:bg-[#101714] border-black/10 dark:border-white/15 text-[#324039] dark:text-[#C5D1CA]'
                            }`}
                          >
                            {num} {countUnitLabel}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Option 3: Until Date */}
                <div
                  className={`w-full rounded-xl border transition-colors ${
                    value.recurrenceEndType === 'until'
                      ? 'bg-[#2F6B4F]/12 border-[#2F6B4F]'
                      : 'bg-[#FAF8F4] dark:bg-white/5 border-black/10 dark:border-white/12'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() =>
                      patch({
                        recurrenceEndType: 'until',
                        recurrenceUntil: value.recurrenceUntil || addDaysYmd(baseDate, 7),
                      })
                    }
                    className="w-full min-h-[44px] px-3.5 py-2.5 text-left text-xs font-medium flex items-center gap-2.5 text-[#1A2620] dark:text-[#EDF2EE]"
                  >
                    <span
                      className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                        value.recurrenceEndType === 'until'
                          ? 'border-[#2F6B4F]'
                          : 'border-black/25 dark:border-white/30'
                      }`}
                    >
                      {value.recurrenceEndType === 'until' && (
                        <span className="w-2 h-2 rounded-full bg-[#2F6B4F]" />
                      )}
                    </span>
                    <span className="flex-1 min-w-0">
                      {isEn ? 'Until specific date' : 'จนถึงวันที่'}
                    </span>
                  </button>

                  {value.recurrenceEndType === 'until' && (
                    <div className="px-3.5 pb-3 space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                        <span>{isEn ? 'End date' : 'วันที่สิ้นสุด'}</span>
                        {value.recurrenceUntil && (
                          <span className="font-mono-num font-semibold text-[#2F6B4F] dark:text-[#7AC49D]">
                            {formatSlashDate(value.recurrenceUntil)}
                          </span>
                        )}
                      </div>
                      <input
                        type="date"
                        min={baseDate || undefined}
                        value={value.recurrenceUntil || addDaysYmd(baseDate, 7)}
                        onChange={(e) => patch({ recurrenceUntil: e.target.value })}
                        aria-label={isEn ? 'Recurrence end date' : 'วันที่สิ้นสุดการทำซ้ำ'}
                        className="w-full min-h-[42px] rounded-xl border border-[#2F6B4F]/35 bg-white dark:bg-[#101714] px-3 text-sm font-mono-num text-[#1A2620] dark:text-white"
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Live Summary Strip */}
          <div className="w-full rounded-xl bg-white/90 dark:bg-[#101714]/90 border border-[#2F6B4F]/20 px-3 py-2 text-xs text-[#2F6B4F] dark:text-[#7AC49D] font-medium leading-relaxed">
            ⏰ {isEn ? 'Alert at ' : 'แจ้งเตือนเวลา '}
            <span className="font-mono-num font-bold">{value.reminderTime || '08:00'}</span>
            {isEn ? '' : ' น.'}
            {' · '}
            {formatRemindBeforeLabel(value.remindBeforeMinutes, language)}
            {recurrenceSummary ? ` · 🔁 ${recurrenceSummary}` : ''}
          </div>
        </div>
      )}
    </div>
  );
};
