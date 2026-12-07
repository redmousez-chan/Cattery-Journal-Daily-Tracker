import React, { useEffect, useState } from 'react';
import { Check, Sparkles, Type } from 'lucide-react';
import type { AppFontSize, AppLanguage } from '../types/journal';

interface FirstTimeFontSizeModalProps {
  isOpen: boolean;
  language: AppLanguage;
  currentFontSize: AppFontSize;
  onSelectPreview: (size: AppFontSize) => void;
  onConfirm: (size: AppFontSize) => void;
}

export interface FontChoiceOption {
  id: AppFontSize;
  labelTh: string;
  labelEn: string;
  subTh: string;
  subEn: string;
  previewRootPx: number;
  badgeTh: string;
  badgeEn: string;
  isElderly?: boolean;
}

export const FONT_SIZE_ROOT_PX: Record<AppFontSize, number> = {
  small: 14,
  normal: 16,
  large: 17.5,
  xlarge: 19,
  xxlarge: 21,
  elderly: 22,
};

export function applyRootFontSizeToDocument(size: AppFontSize): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const px = FONT_SIZE_ROOT_PX[size] ?? 16;
  root.dataset.fontSize = size;
  root.style.fontSize = `${px}px`;
  if (size === 'elderly') {
    root.dataset.uiMode = 'senior';
    root.dataset.fontScale = 'elderly';
  } else if (size === 'xxlarge') {
    delete root.dataset.uiMode;
    root.dataset.fontScale = 'elderly';
  } else {
    delete root.dataset.uiMode;
    delete root.dataset.fontScale;
  }
}

export const FONT_CHOICE_OPTIONS: FontChoiceOption[] = [
  {
    id: 'small',
    labelTh: 'เล็ก',
    labelEn: 'Small',
    subTh: 'กะทัดรัด เห็นข้อมูลต่อหน้าได้มากขึ้น',
    subEn: 'Compact size to view more content per screen',
    previewRootPx: 14,
    badgeTh: '88% · 14px',
    badgeEn: '88% · 14px',
  },
  {
    id: 'normal',
    labelTh: 'ปกติ',
    labelEn: 'Normal',
    subTh: 'มาตรฐานสมดุล อ่านง่ายพอดีตา',
    subEn: 'Balanced everyday reading size',
    previewRootPx: 16,
    badgeTh: '100% · 16px',
    badgeEn: '100% · 16px',
  },
  {
    id: 'large',
    labelTh: 'ใหญ่',
    labelEn: 'Large',
    subTh: 'ขยายตัวหนังสือใหญ่ขึ้น อ่านสบายตา',
    subEn: 'Larger, comfortable everyday reading',
    previewRootPx: 17.5,
    badgeTh: '109% · 17.5px',
    badgeEn: '109% · 17.5px',
  },
  {
    id: 'xlarge',
    labelTh: 'ใหญ่มาก',
    labelEn: 'Very Large',
    subTh: 'ตัวอักษรคมชัดพิเศษ คงหน้าจอแบบปกติ',
    subEn: 'Extra-clear text while keeping standard layout',
    previewRootPx: 19,
    badgeTh: '119% · 19px',
    badgeEn: '119% · 19px',
  },
  {
    id: 'xxlarge',
    labelTh: 'ใหญ่พิเศษ (XL)',
    labelEn: 'Extra Large (XL)',
    subTh: 'ตัวอักษรใหญ่ชัด + ปุ่มกดใหญ่ขึ้น',
    subEn: 'Extra-large text + larger tap targets',
    previewRootPx: 21,
    badgeTh: '131% · 21px',
    badgeEn: '131% · 21px',
    isElderly: true,
  },
  {
    id: 'elderly',
    labelTh: 'โหมดผู้สูงอายุ (ตัวหนังสือใหญ่ + หน้าจอดูง่าย)',
    labelEn: 'Senior / Easy Mode (Large Text + Simple Screen)',
    subTh: 'ฟอนต์ใหญ่สม่ำเสมอ ไม่ตัดคำ (…) ปุ่มเมนู 2 คอลัมน์ ปุ่มใหญ่เต็มหน้าจอ',
    subEn: 'Uniform 22px base text, zero truncation, 2-col tabs & full-width buttons',
    previewRootPx: 22,
    badgeTh: 'Senior Mode · 22px',
    badgeEn: 'Senior Mode · 22px',
    isElderly: true,
  },
];

export function getPreviewPxForFontSize(size: AppFontSize): number {
  return FONT_SIZE_ROOT_PX[size] ?? 16;
}

export const FirstTimeFontSizeModal: React.FC<FirstTimeFontSizeModalProps> = ({
  isOpen,
  language,
  currentFontSize,
  onSelectPreview,
  onConfirm,
}) => {
  const isEn = language === 'en';
  const [selected, setSelected] = useState<AppFontSize>(() =>
    FONT_CHOICE_OPTIONS.some((o) => o.id === currentFontSize) ? currentFontSize : 'normal'
  );

  useEffect(() => {
    if (isOpen) {
      const next = FONT_CHOICE_OPTIONS.some((o) => o.id === currentFontSize)
        ? currentFontSize
        : 'normal';
      setSelected(next);
      applyRootFontSizeToDocument(next);
    }
  }, [isOpen, currentFontSize]);

  if (!isOpen) return null;

  const previewPx = getPreviewPxForFontSize(selected);
  const isSeniorChoice = selected === 'elderly';
  const isElderlyChoice = selected === 'xxlarge' || selected === 'elderly';

  const handleChoose = (size: AppFontSize) => {
    applyRootFontSizeToDocument(size);
    setSelected(size);
    onSelectPreview(size);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="first-time-font-modal-title"
      className="fixed inset-0 z-[70] bg-black/55 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 pt-safe-modal"
    >
      <div className="w-full max-w-lg max-h-full sm:max-h-[90dvh] rounded-3xl bg-[#FFFDF9] dark:bg-[#141D18] border border-black/10 dark:border-white/15 shadow-2xl flex flex-col overflow-hidden">
        {/* Compact Header (fixed px so Senior Mode never inflates header height) */}
        <div className="px-[16px] py-[12px] border-b border-black/8 dark:border-white/10 shrink-0">
          <div data-no-elderly-wrap="true" className="flex items-center gap-[10px]">
            <div className="w-[34px] h-[34px] rounded-[10px] bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D] flex items-center justify-center shrink-0">
              <Type className="w-[18px] h-[18px]" />
            </div>
            <div className="min-w-0 flex-1">
              <h2
                id="first-time-font-modal-title"
                data-senior-keep-size="true"
                data-senior-allow-truncate="true"
                className="font-display text-[16px] font-bold text-[#1A2620] dark:text-white leading-tight truncate"
              >
                {isEn
                  ? 'Choose a comfortable text size'
                  : 'เลือกขนาดตัวอักษรที่อ่านสบายตา'}
              </h2>
              <p
                data-senior-keep-size="true"
                className="mt-[2px] text-[12px] text-[#5E6B63] dark:text-[#98A69D] leading-snug"
              >
                {isEn
                  ? 'Tap an option to preview live. Change anytime in Settings.'
                  : 'แตะเลือกเพื่อดูตัวอย่างข้อความจริง และเปลี่ยนใหม่ได้ในหน้าตั้งค่า'}
              </p>
            </div>
          </div>
        </div>

        {/* Scrollable Content: Live Preview + Options */}
        <div className="flex-1 min-h-0 overflow-y-auto px-[14px] py-[12px] space-y-[10px]">
          {/* Live Preview Box (Pure single-layer rem typography matching real app cards 100%) */}
          <div className="rounded-[16px] bg-[#F4F9F5] dark:bg-[#192820] border border-[#2F6B4F]/25 dark:border-[#7AC49D]/25 p-[14px] space-y-[8px] transition-all">
            <div data-no-elderly-wrap="true" className="flex items-center justify-between gap-[8px]">
              <span
                data-senior-keep-size="true"
                className="inline-flex items-center gap-[5px] text-[12px] font-semibold text-[#2F6B4F] dark:text-[#7AC49D]"
              >
                <Sparkles className="w-[13px] h-[13px] shrink-0" />
                <span>{isEn ? 'Live Preview' : 'ตัวอย่างข้อความจริง'}</span>
              </span>
              <span
                data-senior-keep-size="true"
                className="font-mono-num text-[12px] font-semibold text-[#5E6B63] dark:text-[#98A69D] shrink-0"
              >
                {isSeniorChoice ? `Senior · ${previewPx}px` : `${previewPx}px`}
              </span>
            </div>

            <div className="text-[1rem] font-bold leading-snug text-[#1A2620] dark:text-white transition-all duration-150">
              {isEn ? 'Drink 1 glass of clean water' : 'ดื่มน้ำสะอาด 1 แก้วแล้วหรือยังคะ?'}
            </div>

            <p className="text-[0.875rem] leading-relaxed text-[#46564E] dark:text-[#C5D1CA] transition-all duration-150">
              {isEn
                ? 'Gentle daily steps help both you and your companion cats stay healthy and happy.'
                : 'ค่อยๆ ดูแลสุขภาพทีละก้าวเล็กๆ ในทุกวัน เพื่อตัวคุณและน้องแมวที่น่ารักในบ้านแมวค่ะ'}
            </p>

            <div
              data-no-elderly-wrap={isSeniorChoice ? undefined : 'true'}
              className={`pt-[4px] flex flex-wrap items-center gap-[8px] ${
                isSeniorChoice ? 'flex-col items-stretch' : ''
              }`}
            >
              <span
                className={`inline-flex items-center justify-center rounded-[12px] bg-[#2F6B4F] text-white text-[0.875rem] font-semibold transition-all duration-150 ${
                  isSeniorChoice
                    ? 'w-full min-h-[46px] px-[14px] py-[8px]'
                    : isElderlyChoice
                    ? 'min-h-[40px] px-[14px] py-[6px]'
                    : 'min-h-[36px] px-[12px] py-[6px]'
                }`}
              >
                {isEn ? 'Done (+1) ✓' : 'ทำแล้ว (+1) ✓'}
              </span>
              <span className="text-[0.75rem] leading-snug text-[#5E6B63] dark:text-[#98A69D]">
                {isSeniorChoice
                  ? isEn
                    ? 'Easy Mode: Full-width buttons, no clipped menus & voice button on Home'
                    : 'โหมดผู้สูงอายุ: ไม่ตัดคำ (…) ปุ่มเต็มความกว้าง + ปุ่มบันทึกเสียงหน้าหลัก'
                  : isElderlyChoice
                  ? isEn
                    ? 'Larger button for easy tapping'
                    : 'ปุ่มกดใหญ่ขึ้น แตะง่ายไม่พลาด'
                  : isEn
                  ? 'Standard button spacing'
                  : 'ขนาดปุ่มกดมาตรฐาน'}
              </span>
            </div>
          </div>

          {/* All 6 Font Size Choices (Fixed px sizing so option cards never expand during preview) */}
          <div className="grid grid-cols-1 gap-[7px]">
            {FONT_CHOICE_OPTIONS.map((opt) => {
              const active = selected === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  data-elderly-compact="true"
                  data-no-elderly-wrap="true"
                  onClick={() => handleChoose(opt.id)}
                  aria-pressed={active}
                  className={`w-full rounded-[14px] border-2 px-[12px] py-[9px] min-h-[54px] text-left transition-all flex items-center gap-[10px] ${
                    active
                      ? 'border-[#2F6B4F] bg-[#2F6B4F]/10 dark:bg-[#2F6B4F]/20 shadow-xs'
                      : 'border-black/10 dark:border-white/12 bg-white dark:bg-[#1A241E] hover:border-[#2F6B4F]/50'
                  }`}
                >
                  <div
                    className={`w-[40px] h-[40px] rounded-[10px] flex items-center justify-center font-bold shrink-0 ${
                      active
                        ? 'bg-[#2F6B4F] text-white'
                        : 'bg-[#F4F2EC] dark:bg-white/8 text-[#2F6B4F] dark:text-[#7AC49D]'
                    }`}
                    style={{ fontSize: `${Math.min(20, opt.previewRootPx)}px` }}
                  >
                    กA
                  </div>

                  <div className="min-w-0 flex-1">
                    <div
                      data-no-elderly-wrap="true"
                      className="flex items-center justify-between gap-[6px]"
                    >
                      <span
                        data-senior-keep-size="true"
                        className="text-[15px] font-bold text-[#1A2620] dark:text-white leading-snug"
                      >
                        {isEn ? opt.labelEn : opt.labelTh}
                      </span>
                      <span
                        data-senior-keep-size="true"
                        className={`text-[11px] font-mono-num font-semibold px-[7px] py-[2px] rounded-[7px] whitespace-nowrap shrink-0 ${
                          opt.isElderly
                            ? 'bg-amber-500/15 text-[#9C5410] dark:text-[#F2C078]'
                            : 'bg-black/6 dark:bg-white/10 text-[#5E6B63] dark:text-[#98A69D]'
                        }`}
                      >
                        {isEn ? opt.badgeEn : opt.badgeTh}
                      </span>
                    </div>
                    <div
                      data-senior-keep-size="true"
                      className="text-[12px] text-[#5E6B63] dark:text-[#98A69D] mt-[2px] leading-snug"
                    >
                      {isEn ? opt.subEn : opt.subTh}
                    </div>
                  </div>

                  <div
                    className={`w-[20px] h-[20px] rounded-full border-2 flex items-center justify-center shrink-0 ${
                      active
                        ? 'border-[#2F6B4F] bg-[#2F6B4F] text-white'
                        : 'border-black/20 dark:border-white/25'
                    }`}
                  >
                    {active && <Check className="w-[12px] h-[12px] stroke-[3]" />}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Sticky Footer CTA */}
        <div className="px-[14px] py-[10px] border-t border-black/8 dark:border-white/10 bg-[#FAF8F4] dark:bg-[#111915] shrink-0 space-y-[6px]">
          <button
            type="button"
            data-elderly-compact="true"
            data-senior-keep-size="true"
            data-no-elderly-wrap="true"
            onClick={() => onConfirm(selected)}
            className="w-full min-h-[46px] px-[16px] py-[10px] rounded-[14px] bg-[#2F6B4F] hover:bg-[#25573F] active:scale-[0.99] text-white text-[15px] font-bold shadow-md transition-all flex items-center justify-center gap-[8px]"
          >
            <Check className="w-[18px] h-[18px] stroke-[2.5] shrink-0" />
            <span>{isEn ? 'Confirm & Get Started' : 'ยืนยันและเริ่มใช้งาน'}</span>
          </button>
          <p
            data-senior-keep-size="true"
            className="text-center text-[11.5px] text-[#5E6B63] dark:text-[#98A69D]"
          >
            {isEn
              ? 'You can always adjust text size later in Settings.'
              : 'สามารถเปลี่ยนขนาดตัวอักษรใหม่ได้ตลอดเวลาที่เมนู ตั้งค่า (Settings)'}
          </p>
        </div>
      </div>
    </div>
  );
};
