import React, { useEffect, useState } from 'react';
import { Palette, X } from 'lucide-react';
import { AUSPICIOUS_COLORS_BY_DAY } from '../data/dimensions';
import { getLogicalTodayDate } from '../utils/logicalDate';
import type { AppLanguage, CustomDayStartSettings } from '../types/journal';

interface LuckyColorsModalProps {
  isOpen: boolean;
  language?: AppLanguage;
  customDayStart?: CustomDayStartSettings;
  onClose: () => void;
}

const WEEKDAY_ORDER = [
  { dayIndex: 1, shortTh: 'จ.', shortEn: 'Mon' },
  { dayIndex: 2, shortTh: 'อ.', shortEn: 'Tue' },
  { dayIndex: 3, shortTh: 'พ.', shortEn: 'Wed' },
  { dayIndex: 4, shortTh: 'พฤ.', shortEn: 'Thu' },
  { dayIndex: 5, shortTh: 'ศ.', shortEn: 'Fri' },
  { dayIndex: 6, shortTh: 'ส.', shortEn: 'Sat' },
  { dayIndex: 0, shortTh: 'อา.', shortEn: 'Sun' },
] as const;

export const LuckyColorsModal: React.FC<LuckyColorsModalProps> = ({
  isOpen,
  language = 'th',
  customDayStart,
  onClose,
}) => {
  const isEn = language === 'en';
  const todayDayIndex = getLogicalTodayDate(customDayStart).getDay();
  const tomorrowDayIndex = (todayDayIndex + 1) % 7;

  const [selectedDayIndex, setSelectedDayIndex] = useState<number>(todayDayIndex);

  useEffect(() => {
    if (isOpen) {
      setSelectedDayIndex(getLogicalTodayDate(customDayStart).getDay());
    }
  }, [isOpen, customDayStart]);

  if (!isOpen) return null;

  const auspicious =
    AUSPICIOUS_COLORS_BY_DAY[selectedDayIndex] || AUSPICIOUS_COLORS_BY_DAY[todayDayIndex];
  const todayShort = WEEKDAY_ORDER.find((w) => w.dayIndex === todayDayIndex);
  const tomorrowShort = WEEKDAY_ORDER.find((w) => w.dayIndex === tomorrowDayIndex);

  const colorRows = [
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
  ] as const;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lucky-colors-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-white dark:bg-[#17211C] rounded-t-3xl sm:rounded-3xl border border-black/8 dark:border-white/10 max-h-[92dvh] flex flex-col overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden w-10 h-1.5 bg-black/15 dark:bg-white/20 rounded-full mx-auto mt-3" />

        {/* Modal Header (Single-row aligned with More menu title) */}
        <div
          data-no-elderly-wrap="true"
          className="px-5 pt-4 pb-3 border-b border-black/8 dark:border-white/10 flex items-center justify-between gap-3 min-w-0"
        >
          <div
            data-no-elderly-wrap="true"
            className="flex-1 flex items-center gap-2.5 min-w-0"
          >
            <div className="w-9 h-9 rounded-2xl bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300 flex items-center justify-center shrink-0">
              <Palette className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <h2
                id="lucky-colors-modal-title"
                className="text-base font-semibold leading-snug whitespace-normal break-words"
              >
                {isEn ? 'Lucky Colors' : 'สีประจำวัน'}
              </h2>
              <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] truncate">
                {isEn ? 'Maha Thaksa Daily Color Guide' : 'สีเสื้อมงคลตามหลักมหาทักษา'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close lucky colors' : 'ปิดหน้าต่างสีประจำวัน'}
            className="min-h-[42px] min-w-[42px] rounded-xl flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content: Day Picker + Lucky Color Table */}
        <div className="p-4 sm:p-5 overflow-y-auto overscroll-contain flex-1 space-y-4 pb-safe">
          {/* Day Selector Controls: Today / Tomorrow + 7 Weekday Buttons */}
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setSelectedDayIndex(todayDayIndex)}
                className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors whitespace-normal text-center cursor-pointer ${
                  selectedDayIndex === todayDayIndex
                    ? 'bg-[#2F6B4F] border-[#2F6B4F] text-white shadow-xs'
                    : 'bg-[#FAF8F4] dark:bg-white/5 border-black/10 dark:border-white/12 text-[#1A2620] dark:text-[#EDF2EE] hover:border-[#2F6B4F]/50'
                }`}
              >
                {isEn
                  ? `Today (${todayShort?.shortEn ?? ''})`
                  : `วันนี้ (${todayShort?.shortTh ?? ''})`}
              </button>
              <button
                type="button"
                onClick={() => setSelectedDayIndex(tomorrowDayIndex)}
                className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors whitespace-normal text-center cursor-pointer ${
                  selectedDayIndex === tomorrowDayIndex
                    ? 'bg-[#2F6B4F] border-[#2F6B4F] text-white shadow-xs'
                    : 'bg-[#FAF8F4] dark:bg-white/5 border-black/10 dark:border-white/12 text-[#1A2620] dark:text-[#EDF2EE] hover:border-[#2F6B4F]/50'
                }`}
              >
                {isEn
                  ? `Tomorrow (${tomorrowShort?.shortEn ?? ''})`
                  : `พรุ่งนี้ (${tomorrowShort?.shortTh ?? ''})`}
              </button>
            </div>

            <div
              role="tablist"
              aria-label={isEn ? 'Select day of week' : 'เลือกวันในสัปดาห์'}
              className="grid grid-cols-7 gap-1 bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 rounded-2xl p-1"
            >
              {WEEKDAY_ORDER.map((day) => {
                const isSelected = selectedDayIndex === day.dayIndex;
                const isToday = todayDayIndex === day.dayIndex;
                return (
                  <button
                    key={day.dayIndex}
                    type="button"
                    role="tab"
                    data-elderly-compact="true"
                    aria-selected={isSelected}
                    onClick={() => setSelectedDayIndex(day.dayIndex)}
                    className={`min-h-[38px] px-1 py-1.5 rounded-xl text-xs font-semibold flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#2F6B4F] text-white shadow-xs'
                        : 'text-[#3F4D46] dark:text-[#C5D1CA] hover:bg-black/5 dark:hover:bg-white/10'
                    }`}
                  >
                    <span className="leading-none">{isEn ? day.shortEn : day.shortTh}</span>
                    {isToday && (
                      <span
                        aria-hidden="true"
                        className={`w-1.5 h-1.5 rounded-full ${
                          isSelected ? 'bg-white' : 'bg-[#2F6B4F] dark:bg-[#7AC49D]'
                        }`}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Maha Thaksa Lucky Color Table */}
          <div className="p-3.5 sm:p-4 rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <h3 className="text-sm sm:text-base font-bold text-[#1A2620] dark:text-white leading-snug">
                  {isEn
                    ? `Lucky Colors · ${auspicious.dayNameEn}`
                    : `สีเสื้อมงคลประจำ${auspicious.dayNameTh}`}
                </h3>
                {selectedDayIndex === todayDayIndex ? (
                  <span className="px-2 py-0.5 rounded-lg bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#86CFA9] text-[11px] font-semibold whitespace-nowrap">
                    {isEn ? 'Today' : 'วันนี้'}
                  </span>
                ) : selectedDayIndex === tomorrowDayIndex ? (
                  <span className="px-2 py-0.5 rounded-lg bg-amber-500/14 text-amber-800 dark:text-amber-300 text-[11px] font-semibold whitespace-nowrap">
                    {isEn ? 'Tomorrow' : 'พรุ่งนี้'}
                  </span>
                ) : null}
              </div>
              <span className="text-[11px] font-medium text-[#5E6B63] dark:text-[#98A69D]">
                {isEn ? 'Maha Thaksa' : 'ตามหลักมหาทักษา'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {colorRows.map((row) => (
                <div
                  key={row.key}
                  className={`rounded-2xl p-3 border space-y-2 min-w-0 ${
                    row.isAvoid
                      ? 'bg-rose-500/[0.06] dark:bg-rose-500/[0.1] border-rose-500/25'
                      : 'bg-white dark:bg-[#101714]/75 border-black/8 dark:border-white/10'
                  }`}
                >
                  <div
                    className={`text-xs font-bold leading-snug ${
                      row.isAvoid
                        ? 'text-rose-700 dark:text-rose-300'
                        : 'text-[#5E6B63] dark:text-[#A4B3AA]'
                    }`}
                  >
                    {isEn ? row.labelEn : row.labelTh}
                  </div>
                  <div className="flex flex-wrap gap-x-3 gap-y-1.5">
                    {row.swatches.map((c) => (
                      <div
                        key={c.name}
                        className="inline-flex items-center gap-1.5 text-xs leading-snug"
                      >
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

          <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] text-center leading-relaxed">
            {isEn
              ? 'Use these lucky colors for outfits, bags, or accessories to boost daily confidence.'
              : 'สามารถเลือกปรับใช้กับเสื้อผ้า กระเป๋า หรือเครื่องประดับเพื่อเสริมความมั่นใจได้ตลอดวัน'}
          </p>
        </div>
      </div>
    </div>
  );
};
