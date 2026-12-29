import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { PAGE_TIPS_RESET_EVENT } from '../utils/pageTips';
import type { AppLanguage } from '../types/journal';

export const DISMISSIBLE_HINT_PREFIX = 'cattery_hint_';

export interface DismissibleHintProps {
  /** Unique localStorage key per hint location (e.g. 'cattery_hint_goals_swipe') */
  storageKey: string;
  /** Short, single-line usage hint text */
  text: string;
  /** Optional UI language (falls back to document.documentElement.lang) */
  language?: AppLanguage;
  /** Accessible label for the dismiss button */
  dismissLabel?: string;
  /** Optional extra classes for the outer flex row */
  className?: string;
  /** Optional override for muted text color on tinted surfaces */
  textClassName?: string;
}

function isHintDismissed(storageKey: string): boolean {
  try {
    return window.localStorage.getItem(storageKey) === '1';
  } catch {
    return false;
  }
}

export const DismissibleHint: React.FC<DismissibleHintProps> = ({
  storageKey,
  text,
  language,
  dismissLabel,
  className = '',
  textClassName = 'text-[#5E6B63]/85 dark:text-[#98A69D]/85',
}) => {
  const isEn =
    language !== undefined
      ? language === 'en'
      : typeof document !== 'undefined' && document.documentElement.lang === 'en';
  const resolvedDismissLabel = dismissLabel ?? (isEn ? 'Dismiss tip' : 'ปิดคำแนะนำ');
  const [dismissed, setDismissed] = useState<boolean>(() => isHintDismissed(storageKey));

  useEffect(() => {
    setDismissed(isHintDismissed(storageKey));
  }, [storageKey]);

  useEffect(() => {
    const handleReset = () => {
      setDismissed(isHintDismissed(storageKey));
    };
    window.addEventListener(PAGE_TIPS_RESET_EVENT, handleReset);
    return () => window.removeEventListener(PAGE_TIPS_RESET_EVENT, handleReset);
  }, [storageKey]);

  if (dismissed || !text) return null;

  const handleDismiss = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    try {
      window.localStorage.setItem(storageKey, '1');
    } catch {
      // ignore storage errors
    }
    setDismissed(true);
  };

  return (
    <div
      data-minimal-hide="true"
      data-no-elderly-wrap="true"
      className={`flex items-center justify-between gap-2 min-w-0 text-[11px] leading-tight ${textClassName} ${className}`}
    >
      <span className="min-w-0 flex-1 whitespace-nowrap truncate">{text}</span>
      <button
        type="button"
        onClick={handleDismiss}
        aria-label={resolvedDismissLabel}
        title={resolvedDismissLabel}
        className="shrink-0 w-5 h-5 -mr-0.5 rounded-full flex items-center justify-center opacity-70 hover:opacity-100 hover:bg-black/6 dark:hover:bg-white/10 transition-colors cursor-pointer"
      >
        <X className="w-3 h-3" strokeWidth={2.25} />
      </button>
    </div>
  );
};
