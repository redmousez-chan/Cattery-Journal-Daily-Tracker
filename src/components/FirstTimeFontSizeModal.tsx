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
      <div className="w-full max-w-lg max-h-[90dvh] rounded-3xl bg-[#FFFDF9] dark:bg-[#141D18] border border-black/10 dark:border-white/15 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 pt-5 pb-3 border-b border-black/8 dark:border-white/10 shrink-0">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D] flex items-center justify-center shrink-0">
              <Type className="w-6 h-6" />
            </div>
            <div className="min-w-0 flex-1">
              <h2
                id="first-time-font-modal-title"
                className="font-display font-bold text-[#1A2620] dark:text-white leading-snug"
                style={{ fontSize: '20px' }}
              >
                {isEn
                  ? 'Choose a comfortable text size for you'
                  : 'เลือกขนาดตัวอักษรที่อ่านสบายตาสำหรับคุณ'}
              </h2>
              <p
                className="mt-1 text-[#5E6B63] dark:text-[#98A69D] leading-snug"
                style={{ fontSize: '13px' }}
              >
                {isEn
                  ? 'Tap an option below to preview it live. You can change this anytime in Settings.'
                  : 'แตะเลือกเพื่อดูตัวอย่างข้อความจริงได้ทันที และเปลี่ยนใหม่ภายหลังได้ในหน้าตั้งค่า'}
              </p>
            </div>
          </div>
        </div>

        {/* Scrollable Content: Live Preview + Options */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {/* Live Preview Box (100% real app rem-based typography) */}
          <div className="rounded-2xl bg-[#F4F9F5] dark:bg-[#192820] border border-[#2F6B4F]/25 dark:border-[#7AC49D]/25 p-4 space-y-2.5 transition-all">
            <div className="flex items-center justify-between gap-2">
              <span
                className="inline-flex items-center gap-1.5 font-semibold text-[#2F6B4F] dark:text-[#7AC49D]"
                data-senior-keep-size="true"
                style={{ fontSize: '13px' }}
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>{isEn ? 'Live Preview' : 'ตัวอย่างการแสดงผลจริง'}</span>
              </span>
              <span
                className="font-mono-num font-semibold text-[#5E6B63] dark:text-[#98A69D]"
                data-senior-keep-size="true"
                style={{ fontSize: '13px' }}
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

            <div className={`pt-1 flex flex-wrap items-center gap-2 ${isSeniorChoice ? 'flex-col items-stretch' : ''}`}>
              <span
                className={`inline-flex items-center justify-center rounded-xl bg-[#2F6B4F] text-white text-[0.875rem] font-semibold transition-all duration-150 ${
                  isSeniorChoice
                    ? 'w-full min-h-[50px] px-4 py-2.5'
                    : isElderlyChoice
                    ? 'min-h-[44px] px-4 py-2'
                    : 'min-h-[38px] px-3.5 py-1.5'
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

          {/* 4 Font Size Choices */}
          <div className="grid grid-cols-1 gap-2.5">
            {FONT_CHOICE_OPTIONS.map((opt) => {
              const active = selected === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  data-elderly-compact="true"
                  onClick={() => handleChoose(opt.id)}
                  aria-pressed={active}
                  className={`w-full rounded-2xl border-2 px-4 py-3 text-left transition-all flex items-center gap-3.5 ${
                    active
                      ? 'border-[#2F6B4F] bg-[#2F6B4F]/10 dark:bg-[#2F6B4F]/20 shadow-xs'
                      : 'border-black/10 dark:border-white/12 bg-white dark:bg-[#1A241E] hover:border-[#2F6B4F]/50'
                  }`}
                  style={{ minHeight: '64px' }}
                >
                  <div
                    className={`w-12 h-12 rounded-xl flex items-center justify-center font-bold shrink-0 ${
                      active
                        ? 'bg-[#2F6B4F] text-white'
                        : 'bg-[#F4F2EC] dark:bg-white/8 text-[#2F6B4F] dark:text-[#7AC49D]'
                    }`}
                    style={{ fontSize: `${Math.min(23, opt.previewRootPx)}px` }}
                  >
                    กA
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span
                        className="font-bold text-[#1A2620] dark:text-white leading-snug"
                        style={{ fontSize: '16px' }}
                      >
                        {isEn ? opt.labelEn : opt.labelTh}
                      </span>
                      <span
                        className={`font-mono-num font-semibold px-2 py-0.5 rounded-lg ${
                          opt.isElderly
                            ? 'bg-amber-500/15 text-[#9C5410] dark:text-[#F2C078]'
                            : 'bg-black/6 dark:bg-white/10 text-[#5E6B63] dark:text-[#98A69D]'
                        }`}
                        style={{ fontSize: '11px' }}
                      >
                        {isEn ? opt.badgeEn : opt.badgeTh}
                      </span>
                    </div>
                    <div
                      className="text-[#5E6B63] dark:text-[#98A69D] mt-0.5 leading-snug"
                      style={{ fontSize: '13px' }}
                    >
                      {isEn ? opt.subEn : opt.subTh}
                    </div>
                  </div>

                  <div
                    className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 ${
                      active
                        ? 'border-[#2F6B4F] bg-[#2F6B4F] text-white'
                        : 'border-black/20 dark:border-white/25'
                    }`}
                  >
                    {active && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Sticky Footer CTA */}
        <div className="px-5 py-4 border-t border-black/8 dark:border-white/10 bg-[#FAF8F4] dark:bg-[#111915] shrink-0 space-y-2">
          <button
            type="button"
            data-elderly-compact="true"
            onClick={() => onConfirm(selected)}
            className="w-full rounded-2xl bg-[#2F6B4F] hover:bg-[#25573F] active:scale-[0.99] text-white font-bold shadow-md transition-all flex items-center justify-center gap-2"
            style={{ minHeight: '54px', fontSize: '17px', padding: '12px 16px' }}
          >
            <Check className="w-5 h-5 stroke-[2.5] shrink-0" />
            <span>{isEn ? 'Confirm & Get Started' : 'ยืนยันและเริ่มใช้งาน'}</span>
          </button>
          <p
            className="text-center text-[#5E6B63] dark:text-[#98A69D]"
            style={{ fontSize: '12px' }}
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
