import React, { useEffect, useRef, useState } from 'react';

export interface FocusWheelColumnProps {
  values: number[];
  value: number;
  onChange: (nextVal: number) => void;
  label: string;
  padZero?: boolean;
  ariaLabel?: string;
}

const ITEM_HEIGHT = 38;
const WHEEL_HEIGHT = 152;
const SPACER_HEIGHT = (WHEEL_HEIGHT - ITEM_HEIGHT) / 2; // 57px top & bottom so index 0 and last index center cleanly

export const FocusWheelColumn: React.FC<FocusWheelColumnProps> = ({
  values,
  value,
  onChange,
  label,
  padZero = true,
  ariaLabel,
}) => {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const isUserScrollingRef = useRef(false);
  const settleTimerRef = useRef<number | null>(null);
  const hasMountedRef = useRef(false);

  const selectedIndex = Math.max(0, values.indexOf(value));
  const [visualIndex, setVisualIndex] = useState<number>(selectedIndex);

  // Sync external prop changes (e.g. goal auto-select) to wheel scroll position
  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const idx = Math.max(0, values.indexOf(value));
    const targetTop = idx * ITEM_HEIGHT;

    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      el.scrollTop = targetTop;
      setVisualIndex(idx);
      return;
    }

    if (isUserScrollingRef.current) return;

    setVisualIndex(idx);
    if (Math.abs(el.scrollTop - targetTop) > 2) {
      el.scrollTo({ top: targetTop, behavior: 'smooth' });
    }
  }, [value, values]);

  useEffect(() => {
    return () => {
      if (settleTimerRef.current !== null) {
        window.clearTimeout(settleTimerRef.current);
      }
    };
  }, []);

  const handleScroll = () => {
    const el = scrollerRef.current;
    if (!el) return;
    isUserScrollingRef.current = true;

    const rawIdx = Math.round(el.scrollTop / ITEM_HEIGHT);
    const clampedIdx = Math.max(0, Math.min(values.length - 1, rawIdx));
    if (clampedIdx !== visualIndex) {
      setVisualIndex(clampedIdx);
      const nextVal = values[clampedIdx];
      if (nextVal !== value) {
        onChange(nextVal);
      }
    }

    if (settleTimerRef.current !== null) {
      window.clearTimeout(settleTimerRef.current);
    }
    settleTimerRef.current = window.setTimeout(() => {
      isUserScrollingRef.current = false;
      const finalEl = scrollerRef.current;
      if (!finalEl) return;
      const finalIdx = Math.max(
        0,
        Math.min(values.length - 1, Math.round(finalEl.scrollTop / ITEM_HEIGHT))
      );
      setVisualIndex(finalIdx);
      const finalVal = values[finalIdx];
      if (finalVal !== value) {
        onChange(finalVal);
      }
    }, 130);
  };

  const handleItemClick = (idx: number) => {
    const el = scrollerRef.current;
    const nextVal = values[idx];
    setVisualIndex(idx);
    if (nextVal !== value) {
      onChange(nextVal);
    }
    if (el) {
      el.scrollTo({ top: idx * ITEM_HEIGHT, behavior: 'smooth' });
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      handleItemClick(Math.max(0, visualIndex - 1));
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      handleItemClick(Math.min(values.length - 1, visualIndex + 1));
    }
  };

  return (
    <div className="flex flex-col items-center min-w-0 flex-1">
      <span className="text-[11px] font-semibold text-[#5E6B63] dark:text-[#9EB0A5] mb-1.5 whitespace-nowrap">
        {label}
      </span>

      <div
        className="relative w-full overflow-hidden rounded-2xl select-none"
        style={{ height: WHEEL_HEIGHT }}
      >
        {/* Center Highlight Bar */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-1 z-0 rounded-xl bg-[#2F6B4F]/10 dark:bg-emerald-400/14 border border-[#2F6B4F]/22 dark:border-emerald-400/30"
          style={{ top: SPACER_HEIGHT, height: ITEM_HEIGHT }}
        />

        {/* Scrollable Snap Column */}
        <div
          ref={scrollerRef}
          tabIndex={0}
          role="listbox"
          aria-label={ariaLabel || label}
          onScroll={handleScroll}
          onKeyDown={handleKeyDown}
          className="focus-wheel-col relative z-10 h-full overflow-y-auto overscroll-contain focus:outline-none"
        >
          <div style={{ height: SPACER_HEIGHT }} aria-hidden="true" />
          {values.map((itemVal, idx) => {
            const dist = Math.abs(idx - visualIndex);
            const isCenter = dist === 0;
            const formatted = padZero ? String(itemVal).padStart(2, '0') : String(itemVal);
            return (
              <button
                key={itemVal}
                type="button"
                role="option"
                aria-selected={isCenter}
                onClick={() => handleItemClick(idx)}
                style={{ height: ITEM_HEIGHT }}
                className={`focus-wheel-item w-full flex items-center justify-center tabular-nums transition-all duration-150 ${
                  isCenter
                    ? 'text-[24px] font-bold text-[#1A2620] dark:text-[#F0F4F1] scale-100'
                    : dist === 1
                    ? 'text-[17px] font-semibold text-[#5E6B63]/65 dark:text-[#96A89D]/70 scale-95'
                    : 'text-[14px] font-medium text-[#5E6B63]/35 dark:text-[#96A89D]/35 scale-90'
                }`}
              >
                {formatted}
              </button>
            );
          })}
          <div style={{ height: SPACER_HEIGHT }} aria-hidden="true" />
        </div>

        {/* Soft Top & Bottom Fade Masks */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-11 z-20 bg-gradient-to-b from-white via-white/80 to-transparent dark:from-[#181E1B] dark:via-[#181E1B]/80 dark:to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-11 z-20 bg-gradient-to-t from-white via-white/80 to-transparent dark:from-[#181E1B] dark:via-[#181E1B]/80 dark:to-transparent"
        />
      </div>
    </div>
  );
};
