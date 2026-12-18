import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronRight } from 'lucide-react';
import { CatSvg } from './CatSvg';
import type {
  AppLanguage,
  CatCoat,
  CompanionCat,
  FamilySharedGoal,
  Goal,
} from '../types/journal';

export interface TodayGoalDeckItem {
  key: string;
  kind: 'personal' | 'family';
  id: string;
  title: string;
  subtitle?: string;
  unit: string;
  logged: number;
  target: number;
  stepAmount: number;
  isCompleteAfterOneStep: boolean;
  catCoat?: CatCoat;
  catSecretId?: CompanionCat['secretId'];
  catFullness?: number;
  catName?: string;
  catLocked?: boolean;
  dimensionEmoji: string;
  periodLabel: string;
  rawGoal?: Goal;
  rawFamilyGoal?: FamilySharedGoal;
}

interface TodayGoalsDeckProps {
  items: TodayGoalDeckItem[];
  language: AppLanguage;
  risingHearts?: { id: number; goalId: string }[];
  onQuickLog: (item: TodayGoalDeckItem) => void;
  onOpenDetail: (item: TodayGoalDeckItem) => void;
}

interface CompletingCardState {
  item: TodayGoalDeckItem;
  positionLabel: string;
  exiting: boolean;
}

export const TodayGoalsDeck: React.FC<TodayGoalsDeckProps> = ({
  items,
  language,
  risingHearts = [],
  onQuickLog,
  onOpenDetail,
}) => {
  const isEn = language === 'en';
  const locale = isEn ? 'en-US' : 'th-TH';

  // Circular queue order of pending item keys
  const [queueOrder, setQueueOrder] = useState<string[]>(() => items.map((i) => i.key));
  const [dragX, setDragX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [slidePhase, setSlidePhase] = useState<'idle' | 'sliding-left' | 'sliding-right'>('idle');
  const [stepPulseKey, setStepPulseKey] = useState<string | null>(null);
  const [completingState, setCompletingState] = useState<CompletingCardState | null>(null);

  const swipeRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startX: number;
    startY: number;
    lastDx: number;
    lockedAxis: null | 'x' | 'y';
  }>({
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    lastDx: 0,
    lockedAxis: null,
  });

  const suppressClickUntilRef = useRef<number>(0);
  const timersRef = useRef<number[]>([]);

  const scheduleTimer = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      fn();
    }, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((t) => window.clearTimeout(t));
      timersRef.current = [];
    };
  }, []);

  // Sync queueOrder whenever items list changes while preserving circular rotation
  const itemsKeySig = useMemo(() => items.map((i) => i.key).join('|'), [items]);
  useEffect(() => {
    const validKeys = new Set(items.map((i) => i.key));
    setQueueOrder((prev) => {
      const kept = prev.filter((k) => validKeys.has(k));
      const keptSet = new Set(kept);
      const added = items.map((i) => i.key).filter((k) => !keptSet.has(k));
      const next = [...kept, ...added];
      if (next.length === prev.length && next.every((k, idx) => k === prev[idx])) {
        return prev;
      }
      return next;
    });
  }, [items, itemsKeySig]);

  // Synchronously reconcile ordered items so there is never an empty frame
  const orderedItems = useMemo(() => {
    const map = new Map(items.map((item) => [item.key, item]));
    const result: TodayGoalDeckItem[] = [];
    const seen = new Set<string>();

    for (const key of queueOrder) {
      const found = map.get(key);
      if (found) {
        result.push(found);
        seen.add(key);
      }
    }
    for (const item of items) {
      if (!seen.has(item.key)) {
        result.push(item);
      }
    }
    return result;
  }, [items, queueOrder]);

  const activeItem = completingState ? completingState.item : orderedItems[0] || null;

  const peekItem = useMemo(() => {
    if (!activeItem) return null;
    if (completingState) {
      return orderedItems.find((i) => i.key !== completingState.item.key) || null;
    }
    return orderedItems.length > 1 ? orderedItems[1] : null;
  }, [activeItem, completingState, orderedItems]);

  const canRotate = !completingState && orderedItems.length > 1;

  const positionLabel = useMemo(() => {
    if (completingState) return completingState.positionLabel;
    if (!activeItem) return '';
    const total = orderedItems.length;
    const baseIdx = items.findIndex((i) => i.key === activeItem.key);
    const ordinal = baseIdx >= 0 ? baseIdx + 1 : 1;
    return isEn ? `${ordinal} of ${total}` : `ข้อที่ ${ordinal} จาก ${total}`;
  }, [activeItem, completingState, isEn, items, orderedItems.length]);

  const latestItemsRef = useRef(items);
  latestItemsRef.current = items;

  const advanceNext = useCallback(() => {
    if (!canRotate || slidePhase !== 'idle') return;
    setIsDragging(false);
    setDragX(0);
    setSlidePhase('sliding-left');
    scheduleTimer(() => {
      setQueueOrder((prev) => {
        const latest = latestItemsRef.current;
        const validKeys = new Set(latest.map((i) => i.key));
        const kept = prev.filter((k) => validKeys.has(k));
        const keptSet = new Set(kept);
        const current = [...kept, ...latest.map((i) => i.key).filter((k) => !keptSet.has(k))];
        if (current.length <= 1) return current;
        return [...current.slice(1), current[0]];
      });
      setSlidePhase('idle');
    }, 185);
  }, [canRotate, scheduleTimer, slidePhase]);

  const advancePrev = useCallback(() => {
    if (!canRotate || slidePhase !== 'idle') return;
    setIsDragging(false);
    setDragX(0);
    setSlidePhase('sliding-right');
    scheduleTimer(() => {
      setQueueOrder((prev) => {
        const latest = latestItemsRef.current;
        const validKeys = new Set(latest.map((i) => i.key));
        const kept = prev.filter((k) => validKeys.has(k));
        const keptSet = new Set(kept);
        const current = [...kept, ...latest.map((i) => i.key).filter((k) => !keptSet.has(k))];
        if (current.length <= 1) return current;
        return [current[current.length - 1], ...current.slice(0, -1)];
      });
      setSlidePhase('idle');
    }, 185);
  }, [canRotate, scheduleTimer, slidePhase]);

  const handleTapQuickLog = useCallback(
    (item: TodayGoalDeckItem) => {
      if (completingState || slidePhase !== 'idle') return;

      if (item.isCompleteAfterOneStep) {
        const frozenPos = positionLabel;
        setCompletingState({
          item: {
            ...item,
            logged: Math.min(item.target, item.logged + item.stepAmount),
          },
          positionLabel: frozenPos,
          exiting: false,
        });
        onQuickLog(item);

        scheduleTimer(() => {
          setCompletingState((prev) => (prev ? { ...prev, exiting: true } : null));
        }, 270);
        scheduleTimer(() => {
          setCompletingState(null);
        }, 450);
      } else {
        setStepPulseKey(item.key);
        onQuickLog(item);
        scheduleTimer(() => {
          setStepPulseKey((prev) => (prev === item.key ? null : prev));
        }, 220);
      }
    },
    [completingState, onQuickLog, positionLabel, scheduleTimer, slidePhase]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (completingState || slidePhase !== 'idle') return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const targetEl = e.target as HTMLElement | null;
    if (targetEl?.closest('[data-no-swipe="true"]')) return;

    swipeRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastDx: 0,
      lockedAxis: null,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = swipeRef.current;
    if (!s.active || s.pointerId !== e.pointerId) return;

    const dx = e.clientX - s.startX;
    const dy = e.clientY - s.startY;

    if (!s.lockedAxis) {
      if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.15) {
        s.lockedAxis = 'x';
        setIsDragging(true);
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // ignore capture error
        }
      } else if (Math.abs(dy) > 10) {
        s.lockedAxis = 'y';
        return;
      } else {
        return;
      }
    }

    if (s.lockedAxis === 'x') {
      s.lastDx = dx;
      const clamped = canRotate
        ? Math.max(-180, Math.min(180, dx))
        : Math.max(-28, Math.min(28, dx * 0.22));
      setDragX(clamped);
    }
  };

  const finishPointerGesture = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = swipeRef.current;
    if (!s.active || s.pointerId !== e.pointerId) return;

    const axis = s.lockedAxis;
    const finalDx = s.lastDx;

    swipeRef.current = {
      active: false,
      pointerId: null,
      startX: 0,
      startY: 0,
      lastDx: 0,
      lockedAxis: null,
    };

    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore release error
    }

    if (axis === 'x') {
      suppressClickUntilRef.current = Date.now() + 260;
      if (canRotate && finalDx <= -48) {
        advanceNext();
      } else if (canRotate && finalDx >= 48) {
        advancePrev();
      } else {
        setIsDragging(false);
        setDragX(0);
      }
    } else {
      setIsDragging(false);
      setDragX(0);
    }
  };

  if (!activeItem) return null;

  const isCompleting = Boolean(completingState);
  const isExitingComplete = Boolean(completingState?.exiting);
  const isPulsing = stepPulseKey === activeItem.key;
  const cardHearts = risingHearts.filter((h) => h.goalId === activeItem.id);

  // Compute compositor-only transform & opacity for smooth 60fps swipe/exit
  let cardTransform = 'translate3d(0px, 0px, 0px)';
  let cardOpacity = 1;
  if (isExitingComplete) {
    cardTransform = 'translate3d(-32px, -8px, 0px) scale(0.97)';
    cardOpacity = 0;
  } else if (slidePhase === 'sliding-left') {
    cardTransform = 'translate3d(-106%, 0px, 0px) rotate(-2deg)';
    cardOpacity = 0;
  } else if (slidePhase === 'sliding-right') {
    cardTransform = 'translate3d(106%, 0px, 0px) rotate(2deg)';
    cardOpacity = 0;
  } else if (dragX !== 0) {
    const rot = (dragX / 180) * 2.2;
    cardTransform = `translate3d(${dragX}px, 0px, 0px) rotate(${rot.toFixed(2)}deg)`;
    cardOpacity = Math.max(0.72, 1 - Math.abs(dragX) / 420);
  }

  // Peek card gently scales forward as user swipes left or triggers next
  const peekProgress =
    slidePhase === 'sliding-left' || isExitingComplete
      ? 1
      : dragX < 0
      ? Math.min(1, Math.abs(dragX) / 140)
      : 0;
  const peekScale = 0.955 + peekProgress * 0.045;
  const peekOpacity = 0.68 + peekProgress * 0.32;
  const peekShiftX = (1 - peekProgress) * 6;

  const stepLabel = `+${activeItem.stepAmount.toLocaleString(locale)}`;
  const stepFontClass =
    stepLabel.length >= 5
      ? 'text-[12px]'
      : stepLabel.length === 4
      ? 'text-[14px]'
      : 'text-[17px]';

  return (
    <div className="space-y-1.5">
      {/* Deck viewport with right-edge peek space when 2+ goals are queued */}
      <div className={`relative overflow-hidden ${peekItem ? 'pr-5 sm:pr-6' : ''}`}>
        {/* Next Card Peek Edge (Visible on the right behind the main card) */}
        {peekItem && (
          <div
            aria-hidden="true"
            style={{
              transform: `translate3d(${peekShiftX.toFixed(1)}px, 0px, 0px) scale(${peekScale.toFixed(3)})`,
              opacity: peekOpacity,
            }}
            className="pointer-events-none select-none absolute inset-y-1.5 left-5 sm:left-6 right-0 z-0 rounded-2xl bg-[#EFEAE0] dark:bg-[#141E19] border border-black/10 dark:border-white/12 shadow-2xs transition-all duration-200 ease-out flex items-center justify-end pr-2.5 overflow-hidden"
          >
            <div className="opacity-45 shrink-0" data-senior-keep-size="true">
              {peekItem.catCoat ? (
                <CatSvg
                  coat={peekItem.catCoat}
                  secretId={peekItem.catSecretId}
                  fullness={peekItem.catFullness ?? 80}
                  locked={peekItem.catLocked}
                  size={44}
                />
              ) : (
                <span className="text-2xl">{peekItem.dimensionEmoji}</span>
              )}
            </div>
          </div>
        )}

        {/* Active Front Card */}
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishPointerGesture}
          onPointerCancel={finishPointerGesture}
          style={{
            transform: cardTransform,
            opacity: cardOpacity,
            transition: isDragging
              ? 'none'
              : 'transform 190ms cubic-bezier(0.16, 1, 0.3, 1), opacity 180ms ease-out, background-color 180ms ease-out, border-color 180ms ease-out',
          }}
          className={`relative z-10 rounded-2xl border p-3.5 sm:p-4 touch-pan-y select-none shadow-xs ${
            isCompleting
              ? 'bg-[#E9F7EE] dark:bg-[#13291E] border-[#2F6B4F]/50'
              : 'bg-[#FAF8F4] dark:bg-[#111915] border-black/10 dark:border-white/12'
          }`}
        >
          {/* Floating Hearts on Quick Log */}
          {cardHearts.map((h) => (
            <span
              key={h.id}
              aria-hidden="true"
              className="habit-heart-rise pointer-events-none absolute right-20 bottom-12 z-40 text-xl select-none drop-shadow-sm"
            >
              ❤️
            </span>
          ))}

          {/* Row 1 (Top): Goal Category/Period on left · Queue Position (ข้อที่ X จาก Y) + Small Cat on right */}
          <div className="flex items-center justify-between gap-2 mb-2">
            <span
              className={`text-[13px] font-semibold leading-snug whitespace-nowrap ${
                isCompleting
                  ? 'text-[#2F6B4F] dark:text-[#7AC49D]'
                  : 'text-[#5E6B63] dark:text-[#98A69D]'
              }`}
            >
              {isCompleting
                ? isEn
                  ? 'Completed for today ✓'
                  : 'ทำครบตามเป้าแล้ว ✓'
                : activeItem.periodLabel}
            </span>

            <div className="flex items-center gap-2 shrink-0">
              <span className="text-[13px] font-bold tabular-nums leading-none text-[#2F6B4F] dark:text-[#7AC49D] whitespace-nowrap">
                {positionLabel}
              </span>
              <div
                data-senior-keep-size="true"
                className="w-9 h-9 shrink-0 flex items-center justify-center"
              >
                {activeItem.catCoat ? (
                  <CatSvg
                    coat={activeItem.catCoat}
                    secretId={activeItem.catSecretId}
                    fullness={activeItem.catFullness ?? 80}
                    locked={activeItem.catLocked}
                    size={36}
                    className="drop-shadow-2xs"
                  />
                ) : (
                  <span className="text-xl leading-none" aria-hidden="true">
                    {activeItem.dimensionEmoji}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Row 2 (Middle): Full-Width Goal Title (100% width, zero crowding) -> Tap opens Detail Modal */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => {
              if (Date.now() < suppressClickUntilRef.current) return;
              if (isCompleting) return;
              onOpenDetail(activeItem);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                if (!isCompleting) onOpenDetail(activeItem);
              }
            }}
            className="w-full text-left cursor-pointer rounded-xl py-1 focus-visible:outline-2 focus-visible:outline-[var(--accent)] space-y-0.5"
          >
            <div className="w-full text-[19px] sm:text-[21px] font-bold text-[#1A1A1A] dark:text-[#EDF2EE] leading-snug break-words">
              {activeItem.title}
            </div>
            {activeItem.subtitle && (
              <div className="w-full text-[13px] font-medium text-[#5E6B63] dark:text-[#98A69D] leading-snug break-words">
                {activeItem.subtitle}
              </div>
            )}
          </div>

          {/* Row 3 (Bottom): Progress Stats on left · Circular +1 & Next › buttons on bottom-right */}
          <div className="flex items-center justify-between gap-3 pt-2.5 mt-1.5 border-t border-black/6 dark:border-white/8">
            <button
              type="button"
              onClick={() => {
                if (Date.now() < suppressClickUntilRef.current) return;
                if (isCompleting) return;
                onOpenDetail(activeItem);
              }}
              className="min-w-0 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--accent)] rounded-lg"
            >
              <div className="text-[15px] sm:text-[16px] font-mono-num tabular-nums font-bold text-[#46564E] dark:text-[#B0C0B6] leading-snug whitespace-nowrap">
                {activeItem.logged.toLocaleString(locale)}/
                {activeItem.target.toLocaleString(locale)} {activeItem.unit}
              </div>
            </button>

            <div className="flex items-center gap-2 shrink-0">
              {/* Circular +1 Check-in Button */}
              <button
                type="button"
                data-no-swipe="true"
                onClick={() => handleTapQuickLog(activeItem)}
                aria-label={
                  isEn
                    ? `Log ${stepLabel} for ${activeItem.title}`
                    : `บันทึก ${stepLabel} สำหรับ ${activeItem.title}`
                }
                className={`w-12 h-12 sm:w-13 sm:h-13 rounded-full shrink-0 flex items-center justify-center font-bold tabular-nums shadow-xs transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${
                  isCompleting
                    ? 'bg-emerald-600 text-white scale-110 ring-4 ring-emerald-500/25'
                    : isPulsing
                    ? 'bg-[var(--accent)] text-white scale-105 ring-4 ring-[var(--accent)]/25'
                    : 'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white active:scale-95'
                } ${stepFontClass}`}
              >
                {isCompleting ? (
                  <Check className="w-6 h-6" strokeWidth={3} />
                ) : (
                  <span>{stepLabel}</span>
                )}
              </button>

              {/* Next › Button to move current card to back of circular queue */}
              {orderedItems.length > 1 && (
                <button
                  type="button"
                  data-no-swipe="true"
                  onClick={advanceNext}
                  aria-label={isEn ? 'Next pending goal' : 'เลื่อนไปเป้าหมายถัดไป'}
                  title={isEn ? 'Next goal' : 'เป้าหมายถัดไป'}
                  className="min-h-[48px] px-3 rounded-xl bg-white dark:bg-white/6 border border-black/10 dark:border-white/12 hover:border-[var(--accent)] text-[#324039] dark:text-[#D5E0D9] hover:text-[var(--accent)] dark:hover:text-[var(--accent-dark-text)] text-[14px] font-bold inline-flex items-center justify-center gap-1 whitespace-nowrap shrink-0 active:scale-95 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
                >
                  <span className="whitespace-nowrap">{isEn ? 'Next' : 'ถัดไป'}</span>
                  <ChevronRight className="w-5 h-5 shrink-0" strokeWidth={2.4} />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Quiet Helper Line */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[13px] font-medium text-[#5E6B63] dark:text-[#98A69D]">
        <span>
          {orderedItems.length > 1
            ? isEn
              ? 'Swipe left or tap › for next · Tap title for details'
              : 'ปัดซ้ายหรือกด › ดูข้อถัดไป · แตะชื่อเพื่อดูรายละเอียด'
            : isEn
            ? 'Last pending goal today · Tap title for details'
            : 'เหลือเป้าหมายสุดท้ายของวันนี้ · แตะชื่อเพื่อดูรายละเอียด'}
        </span>
      </div>
    </div>
  );
};
