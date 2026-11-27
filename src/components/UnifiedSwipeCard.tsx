import React, { useEffect, useRef, useState } from 'react';
import { CalendarDays, Check, Clock, X } from 'lucide-react';
import type { AppLanguage } from '../types/journal';

export interface UnifiedSwipeCardProps {
  children: React.ReactNode;
  /** Swipe Right (➡️) = Snooze / Postpone to Tomorrow */
  onSnoozeTomorrow?: () => void;
  /** Swipe Left (⬅️) = Complete / Done (or Dismiss when completeVariant="dismiss") */
  onComplete?: () => void;
  language?: AppLanguage;
  snoozeLabel?: string;
  completeLabel?: string;
  snoozeIcon?: 'calendar' | 'clock';
  completeVariant?: 'complete' | 'dismiss';
  disabled?: boolean;
  roundedClass?: string;
  /** Allow starting swipe gestures even when touching inside a button element (e.g. full-row clickable items) */
  allowDragOnButtons?: boolean;
  /** Optional smooth slide-out & height-collapse exit before calling action */
  animateExit?: boolean;
  /** Override whether swipe-left (complete) should animate exit (useful when a partial log keeps the card mounted) */
  animateExitOnComplete?: boolean;
  className?: string;
}

const SWIPE_THRESHOLD = 88;
const LOCK_DISTANCE = 12;
const HORIZONTAL_RATIO = 1.45;
const MAX_DRAG_DISTANCE = 148;

function applyResistance(rawDx: number): number {
  const sign = rawDx < 0 ? -1 : 1;
  const abs = Math.abs(rawDx);
  if (abs <= 104) return rawDx;
  const extra = abs - 104;
  return sign * Math.min(MAX_DRAG_DISTANCE, 104 + extra * 0.35);
}

/**
 * Unified Swipe Gesture Container (App-Wide Standard):
 * - Swipe Right (➡️) = Snooze / Move to Tomorrow (Soft Amber/Orange + Calendar Icon)
 * - Swipe Left  (⬅️) = Complete / Done (Mint Green + Checkmark ✓)
 *
 * Includes strong vertical-scroll protection (12px deadzone + 1.45x horizontal ratio + touch-action: pan-y),
 * smooth height-collapse on exit (preventing blank white gaps), and automatic recovery if a card stays mounted.
 */
export const UnifiedSwipeCard: React.FC<UnifiedSwipeCardProps> = ({
  children,
  onSnoozeTomorrow,
  onComplete,
  language = 'th',
  snoozeLabel,
  completeLabel,
  snoozeIcon = 'calendar',
  completeVariant = 'complete',
  disabled = false,
  roundedClass = 'rounded-2xl',
  allowDragOnButtons = false,
  animateExit = false,
  animateExitOnComplete,
  className = '',
}) => {
  const isEn = language === 'en';
  const [offsetX, setOffsetX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [exitDirection, setExitDirection] = useState<'left' | 'right' | null>(null);

  const offsetXRef = useRef(0);
  const thresholdCrossedRef = useRef(false);
  const cooldownUntilRef = useRef(0);
  const suppressClickRef = useRef(false);
  const exitActionTimerRef = useRef<number | null>(null);
  const exitRecoverTimerRef = useRef<number | null>(null);
  const suppressClickTimerRef = useRef<number | null>(null);
  const gestureRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    locked: 'h' | 'v' | null;
  } | null>(null);

  const hasRightAction = Boolean(onSnoozeTomorrow);
  const hasLeftAction = Boolean(onComplete);
  const shouldAnimateLeftExit =
    typeof animateExitOnComplete === 'boolean' ? animateExitOnComplete : animateExit;

  const setSwipeOffset = (value: number) => {
    offsetXRef.current = value;
    setOffsetX(value);
  };

  useEffect(() => {
    return () => {
      if (exitActionTimerRef.current) window.clearTimeout(exitActionTimerRef.current);
      if (exitRecoverTimerRef.current) window.clearTimeout(exitRecoverTimerRef.current);
      if (suppressClickTimerRef.current) window.clearTimeout(suppressClickTimerRef.current);
    };
  }, []);

  const triggerAnimatedExit = (direction: 'left' | 'right', action: () => void) => {
    if (exitActionTimerRef.current) window.clearTimeout(exitActionTimerRef.current);
    if (exitRecoverTimerRef.current) window.clearTimeout(exitRecoverTimerRef.current);

    setExitDirection(direction);
    setSwipeOffset(direction === 'right' ? 260 : -260);

    exitActionTimerRef.current = window.setTimeout(() => {
      exitActionTimerRef.current = null;
      action();
    }, 175);

    // Safety fallback: if parent keeps this card mounted (e.g., partial progress),
    // restore visibility cleanly so no blank empty space ever lingers.
    exitRecoverTimerRef.current = window.setTimeout(() => {
      exitRecoverTimerRef.current = null;
      setExitDirection(null);
      setSwipeOffset(0);
    }, 420);
  };

  const releaseCaptureSafely = (el: HTMLDivElement, pointerId: number) => {
    try {
      if (el.hasPointerCapture?.(pointerId)) {
        el.releasePointerCapture(pointerId);
      }
    } catch {
      // Ignore on browsers without pointer capture
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || exitDirection || (!hasRightAction && !hasLeftAction)) return;
    if (Date.now() < cooldownUntilRef.current) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;

    const target = e.target as HTMLElement | null;
    const interactiveSelector = allowDragOnButtons
      ? 'input, textarea, select, a, [data-no-swipe="true"]'
      : 'input, textarea, select, button, a, [data-no-swipe="true"]';
    if (target?.closest(interactiveSelector)) return;

    thresholdCrossedRef.current = false;
    gestureRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      locked: null,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = gestureRef.current;
    if (!g || g.pointerId !== e.pointerId) return;

    const dx = e.clientX - g.startX;
    const dy = e.clientY - g.startY;

    if (!g.locked) {
      if (Math.hypot(dx, dy) < LOCK_DISTANCE) return;
      if (Math.abs(dx) > Math.abs(dy) * HORIZONTAL_RATIO) {
        g.locked = 'h';
        setDragging(true);
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Ignore on unsupported devices
        }
      } else {
        g.locked = 'v';
        return;
      }
    }

    if (g.locked === 'h') {
      let nextDx = dx;
      if (!hasLeftAction && nextDx < 0) nextDx = 0;
      if (!hasRightAction && nextDx > 0) nextDx = 0;
      const resisted = applyResistance(nextDx);
      setSwipeOffset(resisted);

      const crossedNow = Math.abs(resisted) >= SWIPE_THRESHOLD;
      if (crossedNow && !thresholdCrossedRef.current) {
        thresholdCrossedRef.current = true;
        try {
          if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
            navigator.vibrate(12);
          }
        } catch {
          // Ignore vibration errors
        }
      } else if (!crossedNow && thresholdCrossedRef.current) {
        thresholdCrossedRef.current = false;
      }
    }
  };

  const handlePointerCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = gestureRef.current;
    if (!g || g.pointerId !== e.pointerId) return;
    releaseCaptureSafely(e.currentTarget, e.pointerId);
    gestureRef.current = null;
    thresholdCrossedRef.current = false;
    setDragging(false);
    setSwipeOffset(0);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = gestureRef.current;
    if (!g || g.pointerId !== e.pointerId) return;

    const wasHorizontal = g.locked === 'h';
    const finalOffset = offsetXRef.current;
    releaseCaptureSafely(e.currentTarget, e.pointerId);
    gestureRef.current = null;
    thresholdCrossedRef.current = false;
    setDragging(false);

    if (!wasHorizontal) {
      setSwipeOffset(0);
      return;
    }

    if (Math.abs(finalOffset) > 10) {
      suppressClickRef.current = true;
      if (suppressClickTimerRef.current) window.clearTimeout(suppressClickTimerRef.current);
      suppressClickTimerRef.current = window.setTimeout(() => {
        suppressClickRef.current = false;
        suppressClickTimerRef.current = null;
      }, 260);
    }

    // Swipe Right (➡️) = Snooze / Move to Tomorrow
    if (finalOffset >= SWIPE_THRESHOLD && onSnoozeTomorrow) {
      cooldownUntilRef.current = Date.now() + 380;
      if (animateExit) {
        triggerAnimatedExit('right', onSnoozeTomorrow);
      } else {
        setSwipeOffset(0);
        onSnoozeTomorrow();
      }
      return;
    }

    // Swipe Left (⬅️) = Complete / Done
    if (finalOffset <= -SWIPE_THRESHOLD && onComplete) {
      cooldownUntilRef.current = Date.now() + 380;
      if (shouldAnimateLeftExit) {
        triggerAnimatedExit('left', onComplete);
      } else {
        setSwipeOffset(0);
        onComplete();
      }
      return;
    }

    setSwipeOffset(0);
  };

  const showRightSnooze = offsetX > 6 && hasRightAction;
  const showLeftComplete = offsetX < -6 && hasLeftAction;
  const progress = Math.min(1, Math.abs(offsetX) / SWIPE_THRESHOLD);
  const reachedThreshold = Math.abs(offsetX) >= SWIPE_THRESHOLD;

  const resolvedSnoozeLabel = snoozeLabel || (isEn ? 'Tomorrow ➡️' : 'เลื่อนไปพรุ่งนี้ ➡️');
  const resolvedCompleteLabel = completeLabel || (isEn ? '⬅️ Done' : '⬅️ ทำเสร็จแล้ว');

  return (
    <div
      className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
        exitDirection
          ? 'grid-rows-[0fr] opacity-0 pointer-events-none'
          : 'grid-rows-[1fr] opacity-100'
      } ${className}`}
    >
      <div className="min-h-0 overflow-hidden">
        <div
          className={`relative overflow-hidden ${roundedClass}`}
          style={{ touchAction: 'pan-y' }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerCancel}
          onClickCapture={(e) => {
            if (suppressClickRef.current) {
              e.preventDefault();
              e.stopPropagation();
              suppressClickRef.current = false;
            }
          }}
        >
          {/* Dynamic Background Feedback Strip */}
          {(showRightSnooze || showLeftComplete) && (
            <div
              aria-hidden="true"
              className={`absolute inset-0 flex items-center px-4 text-xs font-semibold select-none pointer-events-none transition-colors duration-150 ${
                showRightSnooze
                  ? reachedThreshold
                    ? 'justify-start bg-[#F6D399] dark:bg-[#523814] text-[#7D4109] dark:text-[#FFE0AE]'
                    : 'justify-start bg-[#FCECD2] dark:bg-[#3B2A14] text-[#9A5512] dark:text-[#F6C586]'
                  : completeVariant === 'dismiss'
                  ? reachedThreshold
                    ? 'justify-end bg-slate-200 dark:bg-slate-700/90 text-slate-800 dark:text-slate-100'
                    : 'justify-end bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300'
                  : reachedThreshold
                  ? 'justify-end bg-[#B7EBD0] dark:bg-[#194A32] text-[#124B30] dark:text-[#AEF5CF]'
                  : 'justify-end bg-[#D7F3E3] dark:bg-[#163626] text-[#1D5E3F] dark:text-[#86E0B3]'
              }`}
            >
              {showRightSnooze ? (
                <span
                  className="inline-flex items-center gap-1.5 transition-transform duration-150"
                  style={{
                    opacity: Math.max(0.35, progress),
                    transform: `scale(${reachedThreshold ? 1.05 : 0.92 + progress * 0.08})`,
                  }}
                >
                  {snoozeIcon === 'clock' ? (
                    <Clock className="w-4 h-4 shrink-0" />
                  ) : (
                    <CalendarDays className="w-4 h-4 shrink-0" />
                  )}
                  <span className="whitespace-nowrap">{resolvedSnoozeLabel}</span>
                </span>
              ) : (
                <span
                  className="inline-flex items-center gap-1.5 transition-transform duration-150"
                  style={{
                    opacity: Math.max(0.35, progress),
                    transform: `scale(${reachedThreshold ? 1.05 : 0.92 + progress * 0.08})`,
                  }}
                >
                  <span className="whitespace-nowrap">{resolvedCompleteLabel}</span>
                  <span className="w-5 h-5 rounded-full bg-current/15 flex items-center justify-center shrink-0">
                    {completeVariant === 'dismiss' ? (
                      <X className="w-3.5 h-3.5 stroke-[2.5]" />
                    ) : (
                      <Check className="w-3.5 h-3.5 stroke-[2.75]" />
                    )}
                  </span>
                </span>
              )}
            </div>
          )}

          {/* Draggable Foreground Content */}
          <div
            className={dragging ? '' : 'transition-transform duration-200 ease-out'}
            style={{
              transform: offsetX !== 0 ? `translate3d(${offsetX}px, 0, 0)` : undefined,
            }}
          >
            {children}
          </div>
        </div>
      </div>
    </div>
  );
};
