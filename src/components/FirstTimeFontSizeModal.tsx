import React, { useEffect, useState } from 'react';
import { Check, Type } from 'lucide-react';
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
  isCompact?: boolean;
  isElderly?: boolean;
}

export function normalizeAppFontSize(size?: AppFontSize): 'compact' | 'normal' | 'elderly' {
  if (size === 'compact') return 'compact';
  if (size === 'elderly' || size === 'xxlarge') return 'elderly';
  return 'normal';
}

export const FONT_SIZE_ROOT_PX: Record<AppFontSize, number> = {
  compact: 16,
  small: 18,
  normal: 18,
  large: 18,
  xlarge: 18,
  xxlarge: 20,
  elderly: 20,
};

export function applyRootFontSizeToDocument(size: AppFontSize): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const normalized = normalizeAppFontSize(size);
  const px = normalized === 'elderly' ? 20 : normalized === 'compact' ? 16 : 18;
  root.dataset.fontSize = normalized;
  root.style.fontSize = `${px}px`;
  root.classList.toggle('font-compact', normalized === 'compact');
  if (normalized === 'elderly') {
    root.dataset.uiMode = 'senior';
    root.dataset.fontScale = 'elderly';
  } else {
    delete root.dataset.uiMode;
    delete root.dataset.fontScale;
  }
}

export const FONT_CHOICE_OPTIONS: FontChoiceOption[] = [
  {
    id: 'compact',
    labelTh: 'ขนาดกะทัดรัด (Compact)',
    labelEn: 'Compact Size',
    subTh: 'ตัวอักษรและการ์ดกระชับขึ้น เห็นข้อมูลเต็มหน้าจอแบบมินิมอล แต่ยังแตะปุ่มได้ถนัดมือ',
    subEn: 'Minimal, tighter text and card spacing to view more at once with comfortable tap targets',
    previewRootPx: 16,
    badgeTh: 'กะทัดรัด • 16px',
    badgeEn: 'Compact • 16px',
    isCompact: true,
  },
  {
    id: 'normal',
    labelTh: 'ขนาดปกติ (Standard)',
    labelEn: 'Standard Size',
    subTh: 'ค่าเริ่มต้นของฟอนต์ Sarabun อ่านสบายตาและสมดุลทุกหน้าจอ',
    subEn: 'Balanced Sarabun typography for comfortable everyday reading',
    previewRootPx: 18,
    badgeTh: 'ค่าเริ่มต้น • 18px',
    badgeEn: 'Default • 18px',
  },
  {
    id: 'elderly',
    labelTh: 'ขนาดใหญ่พิเศษ (สำหรับผู้สูงอายุ)',
    labelEn: 'Extra Large (Senior Mode)',
    subTh: 'ขยายตัวอักษรจริงขึ้น 20–25% เรียงปุ่มซ้อนอ่านง่าย คงขนาดรูปภาพชัดเจน และไม่ตัดคำ (…)',
    subEn: 'Scales all text up 20–25%, stacks paired buttons, keeps images large & zero truncation',
    previewRootPx: 22,
    badgeTh: 'ผู้สูงอายุ • 22px (+22%)',
    badgeEn: 'Senior • 22px (+22%)',
    isElderly: true,
  },
];

export function getPreviewPxForFontSize(size: AppFontSize): number {
  const normalized = normalizeAppFontSize(size);
  if (normalized === 'elderly') return 22;
  if (normalized === 'compact') return 16;
  return 18;
}

export const FirstTimeFontSizeModal: React.FC<FirstTimeFontSizeModalProps> = ({
  isOpen,
  language,
  currentFontSize,
  onSelectPreview,
  onConfirm,
}) => {
  const isEn = language === 'en';
  const [selected, setSelected] = useState<'compact' | 'normal' | 'elderly'>(() =>
    normalizeAppFontSize(currentFontSize)
  );

  useEffect(() => {
    if (isOpen) {
      const next = normalizeAppFontSize(currentFontSize);
      setSelected(next);
      applyRootFontSizeToDocument(next);
    }
  }, [isOpen, currentFontSize]);

  if (!isOpen) return null;

  const handleChoose = (size: AppFontSize) => {
    const normalized = normalizeAppFontSize(size);
    applyRootFontSizeToDocument(normalized);
    setSelected(normalized);
    onSelectPreview(normalized);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="first-time-font-modal-title"
      className="fixed inset-0 z-[70] bg-black/55 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 pt-safe-modal"
    >
      <div className="w-full max-w-lg max-h-full sm:max-h-[90dvh] rounded-3xl bg-[#FFFDF9] dark:bg-[#141D18] border border-black/10 dark:border-white/15 shadow-2xl flex flex-col overflow-hidden">
        {/* Compact Header (fixed px, no truncation) */}
        <div className="px-[16px] py-[12px] border-b border-black/8 dark:border-white/10 shrink-0">
          <div data-no-elderly-wrap="true" className="flex items-center gap-[10px]">
            <div className="w-[34px] h-[34px] rounded-[10px] bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D] flex items-center justify-center shrink-0">
              <Type className="w-[18px] h-[18px]" />
            </div>
            <div className="min-w-0 flex-1">
              <h2
                id="first-time-font-modal-title"
                data-senior-keep-size="true"
                className="font-display text-[16px] font-bold text-[#1A2620] dark:text-white leading-tight"
              >
                {isEn ? 'Text Size' : 'ขนาดตัวอักษร'}
              </h2>
              <p
                data-senior-keep-size="true"
                className="mt-[2px] text-[12px] text-[#5E6B63] dark:text-[#98A69D] leading-snug"
              >
                {isEn
                  ? 'Tap any option to apply immediately. Change anytime in Settings.'
                  : 'แตะเลือกขนาดที่สบายตา ระบบจะปรับให้เห็นทันที และเปลี่ยนใหม่ได้ในตั้งค่า'}
              </p>
            </div>
          </div>
        </div>

        {/* Scrollable Content: All 6 Font Size Options (Full-width 3-line stack, fixed px) */}
        <div className="flex-1 min-h-0 overflow-y-auto px-[14px] py-[12px]">
          <div className="grid grid-cols-1 gap-[8px]">
            {FONT_CHOICE_OPTIONS.map((opt) => {
              const active = selected === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  data-font-picker-card="true"
                  data-elderly-compact="true"
                  data-no-elderly-wrap="true"
                  onClick={() => handleChoose(opt.id)}
                  aria-pressed={active}
                  className={`w-full rounded-[14px] border-2 px-[14px] py-[11px] text-left transition-colors flex items-start gap-[12px] ${
                    active
                      ? 'border-[#2F6B4F] bg-[#2F6B4F]/10 dark:bg-[#2F6B4F]/20 shadow-xs'
                      : 'border-black/10 dark:border-white/12 bg-white dark:bg-[#1A241E] hover:border-[#2F6B4F]/50'
                  }`}
                >
                  <div
                    data-font-picker-glyph="true"
                    data-senior-keep-size="true"
                    className={`w-[40px] h-[40px] mt-[2px] rounded-[10px] flex items-center justify-center text-[15px] font-bold shrink-0 ${
                      active
                        ? 'bg-[#2F6B4F] text-white'
                        : 'bg-[#F4F2EC] dark:bg-white/8 text-[#2F6B4F] dark:text-[#7AC49D]'
                    }`}
                  >
                    กA
                  </div>

                  {/* Full-width 3-line vertical stack */}
                  <div className="min-w-0 flex-1 space-y-[4px]">
                    {/* Line 1: Full-width mode title (fixed 16px, never scales on selection) */}
                    <div
                      data-font-picker-title="true"
                      data-senior-keep-size="true"
                      className="w-full text-[16px] font-bold text-[#1A2620] dark:text-white leading-snug"
                    >
                      {isEn ? opt.labelEn : opt.labelTh}
                    </div>

                    {/* Line 2: Size tag inline-block directly below title (fixed 12px) */}
                    <div>
                      <span
                        data-font-picker-badge="true"
                        data-senior-keep-size="true"
                        className={`inline-block text-[12px] font-mono-num font-semibold px-[8px] py-[2px] rounded-[7px] whitespace-nowrap ${
                          opt.isElderly
                            ? 'bg-amber-500/15 text-[#9C5410] dark:text-[#F2C078]'
                            : opt.isCompact
                            ? 'bg-sky-500/12 text-[#23597A] dark:text-[#8BC9EA]'
                            : 'bg-black/6 dark:bg-white/10 text-[#5E6B63] dark:text-[#98A69D]'
                        }`}
                      >
                        {isEn ? opt.badgeEn : opt.badgeTh}
                      </span>
                    </div>

                    {/* Line 3: Full-width description (fixed 13px across all cards) */}
                    <div
                      data-font-picker-desc="true"
                      data-senior-keep-size="true"
                      className={`w-full text-[13px] leading-relaxed ${
                        active
                          ? 'text-[#1A2620] dark:text-[#EDF2EE]'
                          : 'text-[#5E6B63] dark:text-[#98A69D]'
                      }`}
                    >
                      {isEn ? opt.subEn : opt.subTh}
                    </div>
                  </div>

                  <div
                    className={`w-[22px] h-[22px] mt-[2px] rounded-full border-2 flex items-center justify-center shrink-0 ${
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
            className="text-center text-[12px] text-[#5E6B63] dark:text-[#98A69D]"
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
