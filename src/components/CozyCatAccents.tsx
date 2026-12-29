import React from 'react';
import type { AppLanguage, CompanionCat, Goal } from '../types/journal';
import { UnifiedCatAvatar } from './UnifiedCatAvatar';
import { CatSvg } from './CatSvg';

interface PeekingEdgeCatProps {
  cat?: CompanionCat | null;
  goals?: Goal[];
  allCats?: CompanionCat[];
  language?: AppLanguage;
  /** Optional override for positioning (defaults to absolute -top-6 right-4 pointer-events-none). */
  className?: string;
  size?: number;
}

/**
 * Peeking Cat resting over the top rim of a notebook card.
 * Strictly pointer-events-none so it never blocks buttons, text, or close icons.
 */
export const PeekingEdgeCat: React.FC<PeekingEdgeCatProps> = ({
  cat,
  goals = [],
  allCats = [],
  language = 'th',
  className = 'absolute -top-6 right-4',
  size = 54,
}) => {
  return (
    <div
      aria-hidden="true"
      data-minimal-hide="true"
      className={`${className} pointer-events-none select-none z-10 flex flex-col items-center`}
    >
      {/* Subtle peeking window so the lower body tucks cleanly behind the card top edge */}
      <div
        className="relative overflow-hidden flex items-start justify-center"
        style={{ width: size, height: Math.round(size * 0.56) }}
      >
        {cat ? (
          <UnifiedCatAvatar
            cat={cat}
            goals={goals}
            allCats={allCats}
            animState="idle"
            size={size}
            language={language}
            reserveCrownSpace={false}
            className="drop-shadow-xs translate-y-[2px]"
          />
        ) : (
          <CatSvg
            coat="calico"
            animState="idle"
            size={size}
            className="drop-shadow-xs translate-y-[2px]"
          />
        )}
      </div>
      {/* Tiny soft paws perched right along the top border */}
      <div className="-mt-[3px] flex items-center gap-3.5">
        <span className="w-2.5 h-1.5 rounded-full bg-[#F5E7D6] dark:bg-[#3A352E] border border-black/15 dark:border-white/15 shadow-2xs" />
        <span className="w-2.5 h-1.5 rounded-full bg-[#F5E7D6] dark:bg-[#3A352E] border border-black/15 dark:border-white/15 shadow-2xs" />
      </div>
    </div>
  );
};

interface SleepingCatEmptyStateProps {
  cat?: CompanionCat | null;
  goals?: Goal[];
  allCats?: CompanionCat[];
  language?: AppLanguage;
  title?: string;
  subtitle?: string;
  action?: React.ReactNode;
  compact?: boolean;
  className?: string;
}

/**
 * Cozy curled sleeping cat with floating CSS-only zZz for empty states & quiet moments.
 */
export const SleepingCatEmptyState: React.FC<SleepingCatEmptyStateProps> = ({
  cat,
  goals = [],
  allCats = [],
  language = 'th',
  title,
  subtitle,
  action,
  compact = false,
  className = '',
}) => {
  const isEn = language === 'en';
  const resolvedTitle =
    title ??
    (isEn
      ? "Nothing on today's page yet — take it easy~"
      : 'วันนี้ยังไม่มีรายการ พักผ่อนให้สบายใจนะ~');

  return (
    <div
      className={`rounded-2xl bg-[#FAF8F4] dark:bg-white/[0.03] border border-dashed border-[#C7D6CC] dark:border-white/15 ${
        compact ? 'px-3.5 py-3' : 'px-4 py-4'
      } flex flex-col sm:flex-row items-center justify-between gap-3 ${className}`}
    >
      <div className="flex items-center gap-3 min-w-0 flex-1 w-full sm:w-auto">
        {/* Curled sleeping cat on a soft sage-cream cushion + floating zZz */}
        <div
          aria-hidden="true"
          className={`relative shrink-0 flex flex-col items-center justify-end overflow-visible ${
            compact ? 'w-14 h-12' : 'w-16 h-14'
          }`}
        >
          <div className="absolute bottom-0.5 inset-x-1 h-3.5 rounded-full bg-[#DCECE2] dark:bg-[#1D3327] border border-[#2F6B4F]/15 dark:border-[#7AC49D]/20" />
          <div className="pointer-events-none absolute -top-1 right-0 flex items-end gap-0.5 select-none font-bold text-[#2F6B4F] dark:text-[#86CEA6]">
            <span className="text-[10px] cat-anim-zzz">z</span>
            <span
              className="text-xs cat-anim-zzz"
              style={{ animationDelay: '0.45s' }}
            >
              Z
            </span>
            <span
              className="text-[9px] cat-anim-zzz"
              style={{ animationDelay: '0.9s' }}
            >
              z
            </span>
          </div>
          {cat ? (
            <UnifiedCatAvatar
              cat={cat}
              goals={goals}
              allCats={allCats}
              animState="sleepingCurled"
              size={compact ? 50 : 58}
              language={language}
              reserveCrownSpace={false}
              className="relative z-10"
            />
          ) : (
            <CatSvg
              coat="ginger"
              animState="sleepingCurled"
              size={compact ? 50 : 58}
              className="relative z-10"
            />
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-0.5 text-left">
          <p className="text-xs sm:text-[13px] font-semibold text-[#2B3A32] dark:text-[#E5ECE8] leading-snug break-words">
            {resolvedTitle}
          </p>
          {subtitle && (
            <p className="text-[11px] sm:text-xs text-[#5E6B63] dark:text-[#98A69D] leading-relaxed break-words">
              {subtitle}
            </p>
          )}
        </div>
      </div>

      {action && <div className="shrink-0 self-end sm:self-center">{action}</div>}
    </div>
  );
};
