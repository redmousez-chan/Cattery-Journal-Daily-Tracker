import React from 'react';
import { Check } from 'lucide-react';
import { SUB_EMOTION_GROUPS } from '../data/dimensions';
import type { AppLanguage } from '../types/journal';

interface SubEmotionPickerProps {
  moodScore?: 1 | 2 | 3 | 4 | 5;
  selected: string[];
  isOpen?: boolean;
  language?: AppLanguage;
  maxSelection?: number;
  compact?: boolean;
  onChange: (next: string[]) => void;
  onSkip: () => void;
  onDone: () => void;
}

export const SubEmotionPicker: React.FC<SubEmotionPickerProps> = ({
  moodScore,
  selected,
  isOpen = true,
  language = 'th',
  maxSelection = 3,
  compact = false,
  onChange,
  onSkip,
  onDone,
}) => {
  if (!moodScore || !isOpen) return null;

  const isEn = language === 'en';
  const group = SUB_EMOTION_GROUPS[moodScore];
  if (!group) return null;

  const validOptionIds = new Set(group.options.map((o) => o.id));
  const activeSelected = selected.filter((id) => validOptionIds.has(id));

  const handleToggle = (optionId: string) => {
    if (activeSelected.includes(optionId)) {
      onChange(activeSelected.filter((id) => id !== optionId));
      return;
    }
    if (activeSelected.length >= maxSelection) {
      // Replace the oldest selection gently so user never gets stuck
      onChange([...activeSelected.slice(1), optionId]);
      return;
    }
    onChange([...activeSelected, optionId]);
  };

  return (
    <div
      className={`rounded-2xl border transition-all duration-300 ease-out animate-in fade-in slide-in-from-top-1 ${
        group.panelBgClass
      } ${group.panelBorderClass} ${compact ? 'p-3 space-y-2.5' : 'p-3.5 space-y-3'}`}
    >
      <div className="flex items-start justify-between gap-2">
        <p
          className={`${
            compact ? 'text-xs' : 'text-xs sm:text-sm'
          } font-medium leading-relaxed text-[#1A2620] dark:text-[#EDF2EE]`}
        >
          {isEn ? group.promptEn : group.promptTh}
        </p>
        <span className="text-[10px] font-mono-num text-[#5E6B63] dark:text-[#98A69D] whitespace-nowrap shrink-0 mt-0.5">
          {activeSelected.length}/{maxSelection}
        </span>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {group.options.map((opt) => {
          const isPicked = activeSelected.includes(opt.id);
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => handleToggle(opt.id)}
              className={`min-h-[34px] px-3 rounded-xl border text-xs font-medium inline-flex items-center gap-1 transition-all active:scale-[0.97] ${
                isPicked ? group.chipActiveClass : group.chipIdleClass
              }`}
            >
              {isPicked && <Check className="w-3 h-3 shrink-0" />}
              <span>{isEn ? opt.en : opt.th}</span>
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-end gap-2 pt-0.5">
        <button
          type="button"
          onClick={onSkip}
          className="min-h-[34px] px-3 rounded-xl text-xs font-medium text-[#5E6B63] dark:text-[#98A69D] hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
        >
          {isEn ? 'Skip' : 'ข้าม'}
        </button>
        <button
          type="button"
          onClick={onDone}
          className="min-h-[34px] px-3.5 rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs font-semibold transition-colors"
        >
          {isEn ? 'Done' : 'เสร็จสิ้น'}
        </button>
      </div>
    </div>
  );
};
