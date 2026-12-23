import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, RotateCcw, X } from 'lucide-react';
import { getSisterAvatarUrl } from '../data/githubAssets';
import { PAGE_TIPS_LIST, resetAllPageTips } from '../utils/pageTips';
import type { AppLanguage } from '../types/journal';

interface PageTipsWalkthroughModalProps {
  isOpen: boolean;
  onClose: () => void;
  language: AppLanguage;
  onResetTipsDone?: () => void;
}

const SWIPE_THRESHOLD_PX = 50;

export const PageTipsWalkthroughModal: React.FC<PageTipsWalkthroughModalProps> = ({
  isOpen,
  onClose,
  language,
  onResetTipsDone,
}) => {
  const isEn = language === 'en';
  const totalSteps = PAGE_TIPS_LIST.length;

  const [stepIndex, setStepIndex] = useState(0);
  const [slideDirection, setSlideDirection] = useState<'next' | 'prev' | null>(null);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (isOpen) {
      setStepIndex(0);
      setSlideDirection(null);
      setAvatarFailed(false);
      touchStartRef.current = null;
    }
  }, [isOpen]);

  useEffect(() => {
    setAvatarFailed(false);
  }, [stepIndex]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight') {
        setSlideDirection('next');
        setStepIndex((prev) => Math.min(totalSteps - 1, prev + 1));
      } else if (e.key === 'ArrowLeft') {
        setSlideDirection('prev');
        setStepIndex((prev) => Math.max(0, prev - 1));
      }
    };
    const handleCloseTopmost = (e: Event) => {
      if (e.defaultPrevented) return;
      e.preventDefault();
      onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('cattery:close-topmost-modal', handleCloseTopmost);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('cattery:close-topmost-modal', handleCloseTopmost);
    };
  }, [isOpen, onClose, totalSteps]);

  if (!isOpen) return null;

  const currentTip = PAGE_TIPS_LIST[stepIndex] || PAGE_TIPS_LIST[0];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === totalSteps - 1;
  const progressPct = Math.round(((stepIndex + 1) / totalSteps) * 100);

  const goToStep = (targetIdx: number) => {
    const clamped = Math.max(0, Math.min(totalSteps - 1, targetIdx));
    if (clamped === stepIndex) return;
    setSlideDirection(clamped > stepIndex ? 'next' : 'prev');
    setStepIndex(clamped);
  };

  const handleNext = () => {
    if (isLast) {
      onClose();
      return;
    }
    goToStep(stepIndex + 1);
  };

  const handlePrev = () => {
    goToStep(stepIndex - 1);
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1) {
      touchStartRef.current = null;
      return;
    }
    const touch = e.touches[0];
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start || e.changedTouches.length === 0) return;

    const touch = e.changedTouches[0];
    const deltaX = touch.clientX - start.x;
    const deltaY = touch.clientY - start.y;

    if (Math.abs(deltaX) > SWIPE_THRESHOLD_PX && Math.abs(deltaX) > Math.abs(deltaY)) {
      if (deltaX < 0) {
        // Swipe left → next page (clamped at totalSteps)
        goToStep(stepIndex + 1);
      } else {
        // Swipe right → previous page (clamped at page 1)
        goToStep(stepIndex - 1);
      }
    }
  };

  const handleTouchCancel = () => {
    touchStartRef.current = null;
  };

  const handleResetTips = () => {
    resetAllPageTips();
    onResetTipsDone?.();
  };

  const slideAnimClass =
    slideDirection === 'next'
      ? 'guide-slide-in-right'
      : slideDirection === 'prev'
      ? 'guide-slide-in-left'
      : '';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="page-tips-walkthrough-title"
      className="fixed inset-0 z-[120] bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg max-h-[90dvh] flex flex-col rounded-3xl bg-[#FAF8F4] dark:bg-[#131C18] border border-black/10 dark:border-white/15 shadow-2xl overflow-hidden">
        {/* Sticky Header */}
        <div className="shrink-0 px-3.5 sm:px-5 pt-4 pb-3 border-b border-black/8 dark:border-white/10 bg-white dark:bg-[#17211C] space-y-2.5">
          <div
            data-no-elderly-wrap="true"
            className="flex items-center justify-between gap-2 min-w-0"
          >
            <div className="min-w-0 flex-1">
              <h2
                id="page-tips-walkthrough-title"
                className="text-base sm:text-lg font-bold text-[#1A2620] dark:text-[#EDF2EE] leading-snug whitespace-normal break-words"
              >
                {isEn ? 'Page-by-Page Guide' : 'แนะนำการใช้งาน'}
              </h2>
              <div className="text-xs text-[#5E6B63] dark:text-[#98A69D] font-mono-num tabular-nums">
                {isEn
                  ? `Page ${stepIndex + 1} / ${totalSteps}`
                  : `หน้าที่ ${stepIndex + 1} / ${totalSteps}`}
              </div>
            </div>

            <button
              type="button"
              data-elderly-compact="true"
              onClick={onClose}
              aria-label={isEn ? 'Close guide' : 'ปิดหน้าต่างแนะนำการใช้งาน'}
              className="min-h-[44px] min-w-[44px] rounded-2xl border border-black/10 dark:border-white/12 bg-[#FAF8F4] dark:bg-white/5 text-[#324039] dark:text-[#D5DFD8] hover:border-[#2F6B4F] flex items-center justify-center shrink-0 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Slim Progress Track */}
          <div className="w-full h-1.5 rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-[#2F6B4F] dark:bg-[#7AC49D] transition-all duration-200 ease-out"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* Scrollable Body (touch-pan-y preserves vertical scroll while enabling horizontal swipe) */}
        <div
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          onTouchCancel={handleTouchCancel}
          className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain touch-pan-y px-3.5 sm:px-5 py-4 sm:py-5 space-y-4"
        >
          {/* Animated Slide Content */}
          <div key={currentTip.id} className={`space-y-4 ${slideAnimClass}`}>
            {/* Page Header */}
            <div className="flex items-center gap-3 min-w-0">
              <div
                aria-hidden="true"
                className="w-12 h-12 rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/12 flex items-center justify-center text-2xl shrink-0 shadow-2xs"
              >
                {currentTip.emoji}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold text-[#2F6B4F] dark:text-[#7AC49D] tabular-nums">
                  {stepIndex + 1} / {totalSteps}
                </div>
                <h3 className="text-lg sm:text-xl font-bold text-[#1A2620] dark:text-white leading-snug whitespace-normal break-words">
                  {isEn ? currentTip.pageNameEn : currentTip.pageNameTh}
                </h3>
              </div>
            </div>

            {/* Big Sister Guidance Card */}
            <div className="rounded-3xl bg-[#FFF8F2] dark:bg-[#231B16] border border-[#ECCFB9]/85 dark:border-[#C27848]/35 p-4 sm:p-5 space-y-3">
              <div className="flex items-center gap-3 min-w-0">
                {avatarFailed ? (
                  <div
                    aria-hidden="true"
                    className="w-12 h-12 rounded-2xl bg-[#F5E0CE] dark:bg-[#3A291F] text-[#9C4E26] dark:text-[#F4B891] border border-black/10 flex items-center justify-center text-xl shrink-0"
                  >
                    {currentTip.emoji}
                  </div>
                ) : (
                  <img
                    src={getSisterAvatarUrl({ pose: currentTip.pose })}
                    alt={isEn ? 'Daily Sister' : 'พี่สาวประจำวัน'}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarFailed(true)}
                    className="w-12 h-12 rounded-2xl object-cover border border-black/10 dark:border-white/15 shrink-0"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-bold text-[#9C4E26] dark:text-[#F4B891] leading-snug whitespace-normal break-words">
                    {isEn ? currentTip.titleEn : currentTip.titleTh}
                  </div>
                </div>
              </div>

              <p className="text-sm sm:text-base text-[#24302A] dark:text-[#E4ECE7] leading-relaxed whitespace-normal break-words">
                {isEn ? currentTip.bodyEn : currentTip.bodyTh}
              </p>
            </div>
          </div>

          {/* Interactive Step Jump Dots */}
          <div
            role="tablist"
            aria-label={isEn ? 'Choose a page guide' : 'เลือกหน้าที่ต้องการดูคำแนะนำ'}
            className="flex flex-wrap items-center justify-center gap-1.5 pt-1"
          >
            {PAGE_TIPS_LIST.map((item, idx) => {
              const active = idx === stepIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  data-elderly-compact="true"
                  data-senior-keep-size="true"
                  aria-selected={active}
                  aria-label={`${idx + 1}. ${isEn ? item.pageNameEn : item.pageNameTh}`}
                  onClick={() => goToStep(idx)}
                  className={`min-h-[38px] min-w-[38px] px-2.5 py-1 rounded-xl text-[13px] font-semibold tabular-nums transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#2F6B4F] text-white shadow-xs'
                      : 'bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/12 text-[#425249] dark:text-[#C5D1CA] hover:border-[#2F6B4F]'
                  }`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>

          {/* Optional Reset Tips Shortcut */}
          <div className="pt-1 flex justify-center">
            <button
              type="button"
              onClick={handleResetTips}
              className="min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-medium text-[#5E6B63] dark:text-[#A3B1A8] hover:text-[#2F6B4F] dark:hover:text-[#7AC49D] hover:bg-black/5 dark:hover:bg-white/5 inline-flex items-center justify-center gap-1.5 whitespace-normal text-center transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              <span>
                {isEn
                  ? 'Show first-time page tips again'
                  : 'รีเซ็ตให้การ์ดคำแนะนำกลับมาแสดงครั้งแรกใหม่'}
              </span>
            </button>
          </div>
        </div>

        {/* Sticky Footer — Always Accessible Even in 132% Senior Mode */}
        <div className="shrink-0 px-3.5 sm:px-5 py-3 border-t border-black/8 dark:border-white/10 bg-white dark:bg-[#17211C]">
          <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
            <button
              type="button"
              onClick={handlePrev}
              disabled={isFirst}
              className={`min-h-[48px] min-w-[108px] max-w-full flex-1 sm:flex-none px-3 sm:px-4 py-2 rounded-2xl border text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
                isFirst
                  ? 'border-black/8 dark:border-white/10 text-[#9AA69E] dark:text-[#5E6C64] bg-[#FAF8F4] dark:bg-white/[0.03] cursor-not-allowed'
                  : 'border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-white/6 text-[#1A2620] dark:text-[#EDF2EE] hover:border-[#2F6B4F] cursor-pointer'
              }`}
            >
              <ArrowLeft className="w-4 h-4 shrink-0" />
              <span>{isEn ? 'Back' : 'ย้อนกลับ'}</span>
            </button>

            <button
              type="button"
              onClick={handleNext}
              className="flex-1 min-w-[116px] max-w-full min-h-[48px] px-4 py-2 rounded-2xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 shadow-sm transition-colors cursor-pointer"
            >
              {isLast ? (
                <>
                  <Check className="w-4 h-4 shrink-0" />
                  <span>{isEn ? 'Done' : 'เสร็จสิ้น'}</span>
                </>
              ) : (
                <>
                  <span>{isEn ? 'Next' : 'ถัดไป'}</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
