import React, { useEffect, useState } from 'react';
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

export const PageTipsWalkthroughModal: React.FC<PageTipsWalkthroughModalProps> = ({
  isOpen,
  onClose,
  language,
  onResetTipsDone,
}) => {
  const isEn = language === 'en';
  const totalSteps = PAGE_TIPS_LIST.length;

  const [stepIndex, setStepIndex] = useState(0);
  const [avatarFailed, setAvatarFailed] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setStepIndex(0);
      setAvatarFailed(false);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight') {
        setStepIndex((prev) => Math.min(totalSteps - 1, prev + 1));
      } else if (e.key === 'ArrowLeft') {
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

  const handleNext = () => {
    if (isLast) {
      onClose();
      return;
    }
    setStepIndex((prev) => Math.min(totalSteps - 1, prev + 1));
  };

  const handlePrev = () => {
    setStepIndex((prev) => Math.max(0, prev - 1));
  };

  const handleResetTips = () => {
    resetAllPageTips();
    onResetTipsDone?.();
  };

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
        <div className="shrink-0 px-4 sm:px-5 pt-4 pb-3 border-b border-black/8 dark:border-white/10 bg-white dark:bg-[#17211C] space-y-2.5">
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

        {/* Scrollable Body */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 sm:px-5 py-4 sm:py-5 space-y-4">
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
                  aria-selected={active}
                  aria-label={`${idx + 1}. ${isEn ? item.pageNameEn : item.pageNameTh}`}
                  onClick={() => setStepIndex(idx)}
                  className={`min-h-[36px] min-w-[36px] px-2.5 rounded-xl text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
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

        {/* Sticky Footer — Always Accessible Even in 22px Senior Mode */}
        <div className="shrink-0 px-4 sm:px-5 py-3.5 border-t border-black/8 dark:border-white/10 bg-white dark:bg-[#17211C]">
          <div
            data-no-elderly-wrap="true"
            className="flex items-center justify-between gap-2.5"
          >
            <button
              type="button"
              onClick={handlePrev}
              disabled={isFirst}
              className={`min-h-[48px] px-3.5 sm:px-4 py-2.5 rounded-2xl border text-sm font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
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
              className="flex-1 min-h-[48px] px-4 py-2.5 rounded-2xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 shadow-sm transition-colors whitespace-nowrap cursor-pointer"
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
