import React from 'react';
import { Sparkles, X } from 'lucide-react';
import { getThaiFullDate } from '../data/dimensions';
import { getLogicalTodayDate } from '../utils/logicalDate';
import type { ProPaywallReason } from '../services/proEntitlement';
import type { AppLanguage, TarotDraw } from '../types/journal';
import { SaturdaySisterTarot } from './SaturdaySisterTarot';

interface TarotModalProps {
  isOpen: boolean;
  tarotDraw?: TarotDraw;
  dateKey: string;
  language?: AppLanguage;
  isPro?: boolean;
  onRequestPro?: (reason: ProPaywallReason) => void;
  onSaveTarotDraw: (draw: TarotDraw) => void;
  onAddTarotNote?: (noteContent: string, cardName: string) => void;
  onClose: () => void;
}

export const TarotModal: React.FC<TarotModalProps> = ({
  isOpen,
  tarotDraw,
  dateKey,
  language = 'th',
  isPro = false,
  onRequestPro,
  onSaveTarotDraw,
  onAddTarotNote,
  onClose,
}) => {
  if (!isOpen) return null;

  const isEn = language === 'en';

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tarot-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-white dark:bg-[#17211C] rounded-t-3xl sm:rounded-3xl border border-black/8 dark:border-white/10 max-h-[92dvh] flex flex-col overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden w-10 h-1.5 bg-black/15 dark:bg-white/20 rounded-full mx-auto mt-3" />

        <div
          data-no-elderly-wrap="true"
          className="px-5 pt-4 pb-3 border-b border-black/8 dark:border-white/10 flex items-center justify-between gap-3 min-w-0"
        >
          <div
            data-no-elderly-wrap="true"
            className="flex-1 flex items-center gap-2.5 min-w-0"
          >
            <div className="w-9 h-9 rounded-2xl bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D] flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <h2
                id="tarot-modal-title"
                className="text-base font-semibold leading-snug whitespace-normal break-words"
              >
                {isEn ? 'Daily Tarot' : 'ไพ่ทาโรต์ประจำวัน'}
              </h2>
              <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] truncate">
                {getThaiFullDate(getLogicalTodayDate(), language)}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close daily tarot' : 'ปิดหน้าต่างไพ่ประจำวัน'}
            className="min-h-[42px] min-w-[42px] rounded-xl flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto overscroll-contain flex-1 pb-safe">
          <SaturdaySisterTarot
            tarotDraw={tarotDraw}
            dateKey={dateKey}
            language={language}
            isPro={isPro}
            onRequestPro={onRequestPro}
            onSaveTarotDraw={onSaveTarotDraw}
            onAddTarotNote={onAddTarotNote}
          />
        </div>
      </div>
    </div>
  );
};
