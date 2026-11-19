import React, { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Sparkles, X } from 'lucide-react';
import { SISTER_AVATAR_URL } from '../data/dimensions';
import type { AppLanguage } from '../types/journal';

export type TourTabKey = 'dashboard' | 'goals' | 'planner' | 'garden';

interface TourStep {
  id: string;
  tab: TourTabKey;
  selector: string;
  titleTh: string;
  titleEn: string;
  bodyTh: string;
  bodyEn: string;
  tipTh: string;
  tipEn: string;
}

const TOUR_STEPS: TourStep[] = [
  {
    id: 'dashboard',
    tab: 'dashboard',
    selector: '[data-tour="dashboard-assistant"]',
    titleTh: 'หน้าหลัก & พี่สาวผู้ช่วย Saturday Sister',
    titleEn: 'Dashboard & Saturday Sister',
    bodyTh:
      'ตรงนี้คือศูนย์รวมของวันค่ะ คุณสามารถค้นหาโน้ต #แท็ก หรือการ์ดต่างๆ ได้จากแถบค้นหา และกดคุยกับพี่สาวผู้ช่วยเพื่อบันทึกอารมณ์ รายจ่าย หรือสุ่มไพ่ทาโรต์ประจำวันได้ทันที',
    bodyEn:
      'This is your daily hub. Search notes, #tags, or cards from the search bar, and tap Saturday Sister to log moods, expenses, or draw your daily tarot.',
    tipTh: 'กดค้างที่การ์ดในหน้าหลัก 2 วินาทีเพื่อลากจัดลำดับได้ตามใจเลยนะ',
    tipEn: 'Press and hold any Dashboard card for 2 seconds to drag and reorder it.',
  },
  {
    id: 'goals',
    tab: 'goals',
    selector: '[data-tour="goals-section"]',
    titleTh: 'เป้าหมาย 6 มิติ & Daily Tracker',
    titleEn: '6-Dimension Goals & Daily Tracker',
    bodyTh:
      'ตั้งเป้าหมายได้ครบ 6 มิติชีวิต พร้อมกรอกตัวเลขความคืบหน้าเองได้ทันที ทุกความพยายามจะแปลงเป็นอาหารเฉพาะตัวให้น้องแมวประจำเป้าหมายนั้นๆ ค่ะ',
    bodyEn:
      'Set goals across 6 life dimensions and type your daily numbers directly. Every bit of progress earns exclusive food for that goal’s companion cat.',
    tipTh: 'วันไหนเหนื่อย พี่สาวมีโหมด Mini-Habit ลดเป้าเบาๆ ให้ใจดีกับตัวเองด้วยนะ',
    tipEn: 'Tired today? Switch to Mini-Habit mode to keep momentum gently.',
  },
  {
    id: 'planner',
    tab: 'planner',
    selector: '[data-tour="planner-tabs"]',
    titleTh: 'สมุดบันทึก #แท็ก, To-Do และปฏิทิน',
    titleEn: 'Smart Journal #Tags, To-Do & Calendar',
    bodyTh:
      'จดบันทึกประจำวัน แนบรูป ติดหลาย #แท็ก เพื่อจัดหมวดหมู่และค้นหาง่าย แถมยังมีแท็บ To-Do List และรายการซื้อของครบในที่เดียวค่ะ',
    bodyEn:
      'Write daily notes, attach photos, assign multiple #tags for instant search, and manage your To-Do List and Shopping List all in one place.',
    tipTh: 'เปิดแจ้งเตือนเฉพาะโน้ตที่อยากให้เตือน นาฬิกาเลือกเวลาจะโผล่เฉพาะรายการที่เปิดเตือนค่ะ',
    tipEn: 'Turn on reminders only when needed — the time picker stays tucked away otherwise.',
  },
  {
    id: 'garden',
    tab: 'garden',
    selector: '[data-tour="cat-living-room"]',
    titleTh: 'ห้องนั่งเล่นบ้านแมว & ร้านของเล่น',
    titleEn: 'Cat Living Room & Toy Shop',
    bodyTh:
      'น้องแมวทุกตัวจะอยู่รวมกันในห้องนั่งเล่น พร้อมป้ายบอกว่าเป็นน้องแมวประจำเป้าหมายไหน ลองจิ้มที่ตัวน้องแมวเพื่อดูข้อมูล ให้อาหาร หรือเอาเหรียญ Milestone มาซื้อของเล่นแต่งห้องได้เลย!',
    bodyEn:
      'All your companion cats hang out here with their linked goal shown underneath. Tap any cat to inspect stats, feed them, or spend Milestone coins on room toys!',
    tipTh: 'ซื้อของเล่นชิ้นใหม่แล้วดูเอฟเฟกต์ปิ๊งๆ ในห้องแมวได้เลยนะ',
    tipEn: 'Buy a new toy to see it sparkle right inside the living room!',
  },
];

interface ContextualTourOverlayProps {
  open: boolean;
  activeTab: TourTabKey;
  onSwitchTab: (tab: TourTabKey) => void;
  language?: AppLanguage;
  onFinish: () => void;
}

interface TargetRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export const ContextualTourOverlay: React.FC<ContextualTourOverlayProps> = ({
  open,
  activeTab,
  onSwitchTab,
  language = 'th',
  onFinish,
}) => {
  const isEn = language === 'en';
  const [stepIdx, setStepIdx] = useState(0);
  const [targetRect, setTargetRect] = useState<TargetRect | null>(null);

  const step = TOUR_STEPS[stepIdx] || TOUR_STEPS[0];

  // Reset step to 0 whenever opened fresh
  useEffect(() => {
    if (open) {
      setStepIdx(0);
    }
  }, [open]);

  // Switch app tab automatically to match the current contextual guide step
  useEffect(() => {
    if (!open) return;
    if (activeTab !== step.tab) {
      onSwitchTab(step.tab);
    }
  }, [open, step.tab, activeTab, onSwitchTab]);

  const measureTarget = useCallback(() => {
    if (!open) return;
    const el = document.querySelector(step.selector) as HTMLElement | null;
    if (!el) {
      setTargetRect(null);
      return;
    }
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) {
      setTargetRect(null);
      return;
    }
    setTargetRect({
      top: rect.top,
      left: rect.left,
      width: rect.width,
      height: rect.height,
    });
  }, [open, step.selector]);

  useLayoutEffect(() => {
    if (!open) return;

    // Wait briefly for tab content to mount, scroll smoothly into view, then measure
    const scrollTimer = window.setTimeout(() => {
      const el = document.querySelector(step.selector) as HTMLElement | null;
      if (el) {
        const rect = el.getBoundingClientRect();
        if (rect.top < 72 || rect.bottom > window.innerHeight - 240) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }
      measureTarget();
    }, 120);

    const settleTimer = window.setTimeout(measureTarget, 420);

    window.addEventListener('resize', measureTarget);
    window.addEventListener('scroll', measureTarget, true);

    return () => {
      window.clearTimeout(scrollTimer);
      window.clearTimeout(settleTimer);
      window.removeEventListener('resize', measureTarget);
      window.removeEventListener('scroll', measureTarget, true);
    };
  }, [open, step.selector, activeTab, measureTarget]);

  if (!open) return null;

  const isFirst = stepIdx === 0;
  const isLast = stepIdx === TOUR_STEPS.length - 1;

  // Compute safe popover card positioning anchored near targetRect
  const viewportW = typeof window !== 'undefined' ? window.innerWidth : 1024;
  const viewportH = typeof window !== 'undefined' ? window.innerHeight : 768;
  const cardWidth = Math.min(370, viewportW - 24);
  const estimatedCardH = 260;

  let cardStyle: React.CSSProperties;
  let arrowPosition: 'top' | 'bottom' | 'none' = 'none';

  if (targetRect) {
    const spaceBelow = viewportH - (targetRect.top + targetRect.height);
    const spaceAbove = targetRect.top;
    const placeBelow = spaceBelow >= estimatedCardH + 20 || spaceBelow >= spaceAbove;

    const rawLeft = targetRect.left + targetRect.width / 2 - cardWidth / 2;
    const clampedLeft = Math.max(12, Math.min(viewportW - cardWidth - 12, rawLeft));

    if (placeBelow) {
      const topPos = Math.min(viewportH - estimatedCardH - 16, targetRect.top + targetRect.height + 14);
      cardStyle = { top: Math.max(70, topPos), left: clampedLeft, width: cardWidth };
      arrowPosition = 'top';
    } else {
      const bottomOffset = Math.min(
        viewportH - estimatedCardH - 70,
        Math.max(16, viewportH - targetRect.top + 14)
      );
      cardStyle = { bottom: bottomOffset, left: clampedLeft, width: cardWidth };
      arrowPosition = 'bottom';
    }
  } else {
    cardStyle = {
      bottom: 84,
      left: Math.max(12, (viewportW - cardWidth) / 2),
      width: cardWidth,
    };
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? 'Interactive App Guide' : 'คู่มือแนะนำการใช้งานตามหน้าจอจริง'}
      className="fixed inset-0 z-[75] pointer-events-auto"
    >
      {/* Subtle backdrop — click anywhere outside to keep focus on spotlight */}
      <div className="fixed inset-0 bg-[#0B120E]/45 backdrop-blur-[1.5px]" onClick={onFinish} />

      {/* Live Element Highlight Spotlight Box */}
      {targetRect && (
        <div
          style={{
            top: Math.max(4, targetRect.top - 6),
            left: Math.max(4, targetRect.left - 6),
            width: Math.min(viewportW - 8, targetRect.width + 12),
            height: Math.min(viewportH - 8, targetRect.height + 12),
          }}
          className="fixed rounded-3xl border-2 border-[#7AC49D] ring-4 ring-[#2F6B4F]/35 pointer-events-none transition-all duration-300 z-[76]"
        />
      )}

      {/* Anchored Speech-Bubble Guide Card */}
      <div
        style={cardStyle}
        className="fixed z-[77] rounded-3xl border border-[#2F6B4F]/30 dark:border-[#7AC49D]/35 bg-[#FAF8F4] dark:bg-[#141F1A] shadow-2xl p-4 sm:p-5 space-y-3.5 transition-all duration-300"
      >
        {/* Subtle Pointer Caret */}
        {arrowPosition === 'top' && (
          <div className="absolute -top-2 left-1/2 -translate-x-1/2 w-4 h-4 rotate-45 bg-[#FAF8F4] dark:bg-[#141F1A] border-l border-t border-[#2F6B4F]/30 dark:border-[#7AC49D]/35" />
        )}
        {arrowPosition === 'bottom' && (
          <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-4 h-4 rotate-45 bg-[#FAF8F4] dark:bg-[#141F1A] border-r border-b border-[#2F6B4F]/30 dark:border-[#7AC49D]/35" />
        )}

        {/* Header with Saturday Sister Avatar & Step Progress */}
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={SISTER_AVATAR_URL}
              alt="Saturday Sister"
              className="w-10 h-10 rounded-2xl object-cover border border-[#2F6B4F]/25 shrink-0"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#2F6B4F] dark:text-[#7AC49D]">
                <Sparkles className="w-3 h-3 shrink-0" />
                <span>
                  {isEn
                    ? `Live Guide ${stepIdx + 1} / ${TOUR_STEPS.length}`
                    : `คู่มือแนะนำ ${stepIdx + 1} / ${TOUR_STEPS.length}`}
                </span>
              </div>
              <h3 className="text-sm font-bold text-[#1A2620] dark:text-[#EFF3F0] leading-snug">
                {isEn ? step.titleEn : step.titleTh}
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onFinish}
            className="w-8 h-8 rounded-xl flex items-center justify-center text-[#5E6B63] dark:text-[#98A69D] hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
            aria-label={isEn ? 'Close guide' : 'ปิดคู่มือ'}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Contextual Body Copy */}
        <p className="text-xs sm:text-[13px] text-[#324039] dark:text-[#CBD6CF] leading-relaxed">
          {isEn ? step.bodyEn : step.bodyTh}
        </p>

        {/* Practical Tip */}
        <div className="rounded-2xl bg-[#2F6B4F]/8 dark:bg-[#2F6B4F]/20 px-3 py-2 text-[11px] text-[#265740] dark:text-[#9BE0BA] leading-snug">
          💡 {isEn ? step.tipEn : step.tipTh}
        </div>

        {/* Step Dots + Navigation Controls */}
        <div className="flex items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-1.5">
            {TOUR_STEPS.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setStepIdx(idx)}
                aria-label={`Step ${idx + 1}`}
                className={`h-2 rounded-full transition-all ${
                  idx === stepIdx
                    ? 'w-5 bg-[#2F6B4F] dark:bg-[#7AC49D]'
                    : 'w-2 bg-black/15 dark:bg-white/20 hover:bg-black/30'
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onFinish}
              className="min-h-[38px] px-2.5 rounded-xl text-xs font-medium text-[#5E6B63] dark:text-[#98A69D] hover:bg-black/5 dark:hover:bg-white/5"
            >
              {isEn ? 'Skip' : 'ข้าม'}
            </button>
            {!isFirst && (
              <button
                type="button"
                onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                className="min-h-[38px] px-2.5 rounded-xl border border-black/10 dark:border-white/15 text-xs font-medium flex items-center gap-0.5 hover:bg-black/5"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>{isEn ? 'Back' : 'ก่อนหน้า'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (isLast) {
                  onFinish();
                } else {
                  setStepIdx((i) => Math.min(TOUR_STEPS.length - 1, i + 1));
                }
              }}
              className="min-h-[38px] px-3.5 rounded-xl bg-[#2F6B4F] text-white text-xs font-semibold hover:bg-[#25573F] flex items-center gap-1"
            >
              <span>
                {isLast
                  ? isEn
                    ? 'Start Using'
                    : 'เริ่มใช้งานเลย'
                  : isEn
                  ? 'Next'
                  : 'ถัดไป'}
              </span>
              {!isLast && <ChevronRight className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
