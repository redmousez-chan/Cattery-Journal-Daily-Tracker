import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { getSisterAvatarUrl } from '../data/githubAssets';
import {
  PAGE_TIPS_MAP,
  PAGE_TIPS_RESET_EVENT,
  hasSeenPageTip,
  markPageTipSeen,
  type PageTipId,
  type PageTipTone,
} from '../utils/pageTips';
import type { AppLanguage } from '../types/journal';

interface PageTipBannerProps {
  tipId: PageTipId;
  language: AppLanguage;
  className?: string;
}

const TONE_STYLES: Record<
  PageTipTone,
  { container: string; title: string; fallbackBg: string }
> = {
  warm: {
    container:
      'bg-[#FFF8F2] dark:bg-[#231B16] border-[#ECCFB9]/85 dark:border-[#C27848]/35',
    title: 'text-[#9C4E26] dark:text-[#F4B891]',
    fallbackBg: 'bg-[#F5E0CE] dark:bg-[#3A291F] text-[#9C4E26] dark:text-[#F4B891]',
  },
  sage: {
    container:
      'bg-[#F3FAF6] dark:bg-[#14231B] border-[#BFE0CD]/85 dark:border-[#4A8D6B]/35',
    title: 'text-[#23593E] dark:text-[#8CD4AE]',
    fallbackBg: 'bg-[#DCEFE4] dark:bg-[#1E3A2B] text-[#23593E] dark:text-[#8CD4AE]',
  },
  amber: {
    container:
      'bg-[#FFFBF0] dark:bg-[#241E12] border-[#EED7A1]/85 dark:border-[#B68934]/35',
    title: 'text-[#8C5A0B] dark:text-[#F1CE79]',
    fallbackBg: 'bg-[#F7E9C4] dark:bg-[#382E18] text-[#8C5A0B] dark:text-[#F1CE79]',
  },
  rose: {
    container:
      'bg-[#FFF5F8] dark:bg-[#24161D] border-[#F0C4D4]/80 dark:border-[#C4557A]/35',
    title: 'text-[#A83E62] dark:text-[#F29CB9]',
    fallbackBg: 'bg-[#F7D7E3] dark:bg-[#3B202C] text-[#A83E62] dark:text-[#F29CB9]',
  },
  indigo: {
    container:
      'bg-[#F8F5FD] dark:bg-[#1D1826] border-[#D3C1EC]/75 dark:border-[#7C5BA6]/35',
    title: 'text-[#6A4596] dark:text-[#CBAEF2]',
    fallbackBg: 'bg-[#E6DAF7] dark:bg-[#2D233D] text-[#6A4596] dark:text-[#CBAEF2]',
  },
  teal: {
    container:
      'bg-[#F2FAFA] dark:bg-[#132223] border-[#B9E2E2]/85 dark:border-[#3E8B8B]/35',
    title: 'text-[#1B6666] dark:text-[#82D6D6]',
    fallbackBg: 'bg-[#D7EFEF] dark:bg-[#1B3536] text-[#1B6666] dark:text-[#82D6D6]',
  },
};

export const PageTipBanner: React.FC<PageTipBannerProps> = ({
  tipId,
  language,
  className = '',
}) => {
  const isEn = language === 'en';
  const tip = PAGE_TIPS_MAP[tipId];
  const tone = TONE_STYLES[tip.tone];

  const [dismissed, setDismissed] = useState<boolean>(() => hasSeenPageTip(tipId));
  const [dragX, setDragX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const pointerRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    locked: 'h' | 'v' | null;
  } | null>(null);

  useEffect(() => {
    setDismissed(hasSeenPageTip(tipId));
    setDragX(0);
    setDragging(false);
  }, [tipId]);

  useEffect(() => {
    const handleReset = () => {
      setDismissed(hasSeenPageTip(tipId));
      setDragX(0);
      setDragging(false);
    };
    window.addEventListener(PAGE_TIPS_RESET_EVENT, handleReset);
    return () => window.removeEventListener(PAGE_TIPS_RESET_EVENT, handleReset);
  }, [tipId]);

  const handleDismiss = () => {
    markPageTipSeen(tipId);
    setDragX(0);
    setDragging(false);
    setDismissed(true);
  };

  if (dismissed) return null;

  return (
    <div
      data-minimal-hide="true"
      className={`relative overflow-hidden rounded-3xl ${className}`}
      style={{ touchAction: 'pan-y' }}
      onPointerDown={(e) => {
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        const target = e.target as HTMLElement | null;
        if (target?.closest('button, a, input')) return;
        pointerRef.current = {
          pointerId: e.pointerId,
          startX: e.clientX,
          startY: e.clientY,
          locked: null,
        };
      }}
      onPointerMove={(e) => {
        const g = pointerRef.current;
        if (!g || g.pointerId !== e.pointerId) return;
        const dx = e.clientX - g.startX;
        const dy = e.clientY - g.startY;
        if (!g.locked) {
          if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
          if (Math.abs(dx) > Math.abs(dy) * 1.2) {
            g.locked = 'h';
            setDragging(true);
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // ignore
            }
          } else {
            g.locked = 'v';
            return;
          }
        }
        if (g.locked === 'h') {
          setDragX(Math.max(-160, Math.min(160, dx)));
        }
      }}
      onPointerUp={(e) => {
        const g = pointerRef.current;
        if (!g || g.pointerId !== e.pointerId) return;
        pointerRef.current = null;
        setDragging(false);
        if (Math.abs(dragX) >= 64) {
          handleDismiss();
        } else {
          setDragX(0);
        }
      }}
      onPointerCancel={() => {
        pointerRef.current = null;
        setDragging(false);
        setDragX(0);
      }}
    >
      <section
        role="region"
        aria-label={isEn ? tip.titleEn : tip.titleTh}
        className={`rounded-3xl border p-3.5 sm:p-4 flex items-start gap-3 ${
          dragging ? '' : 'transition-all duration-200 ease-out'
        } ${tone.container}`}
        style={{
          transform: dragX !== 0 ? `translateX(${dragX}px)` : undefined,
          opacity: Math.max(0.35, 1 - Math.abs(dragX) / 180),
        }}
      >
        {avatarFailed ? (
          <div
            aria-hidden="true"
            className={`w-11 h-11 rounded-2xl border border-black/10 dark:border-white/12 flex items-center justify-center text-xl shrink-0 ${tone.fallbackBg}`}
          >
            {tip.emoji}
          </div>
        ) : (
          <img
            src={getSisterAvatarUrl({ pose: tip.pose })}
            alt={isEn ? 'Daily Sister tip' : 'คำแนะนำจากพี่สาว'}
            referrerPolicy="no-referrer"
            onError={() => setAvatarFailed(true)}
            className="w-11 h-11 rounded-2xl object-cover border border-black/10 dark:border-white/15 shrink-0"
          />
        )}

        <div className="min-w-0 flex-1 space-y-1">
          <div
            data-no-elderly-wrap="true"
            className="flex items-start justify-between gap-2 min-w-0"
          >
            <div className="min-w-0 flex-1">
              <span
                className={`block text-xs sm:text-sm font-semibold leading-snug whitespace-normal break-words ${tone.title}`}
              >
                {isEn ? tip.titleEn : tip.titleTh}
              </span>
            </div>
            <button
              type="button"
              onClick={handleDismiss}
              aria-label={isEn ? 'Dismiss tip' : 'ปิดคำแนะนำ'}
              title={isEn ? 'Dismiss' : 'ปิดคำแนะนำนี้'}
              className="min-h-[40px] min-w-[40px] -mt-1.5 -mr-1.5 rounded-xl flex items-center justify-center text-[#5E6B63] dark:text-[#A3B1A8] hover:bg-black/8 dark:hover:bg-white/10 shrink-0 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <p className="text-xs sm:text-sm text-[#2D3A33] dark:text-[#DCE5DF] leading-relaxed whitespace-normal break-words">
            {isEn ? tip.bodyEn : tip.bodyTh}
          </p>

          <div
            data-senior-keep-size="true"
            className="text-[11px] leading-tight text-[#5E6B63] dark:text-[#98A69D] opacity-60 pt-0.5 whitespace-nowrap"
          >
            {isEn ? 'Swipe or tap × to dismiss' : 'ปัดหรือแตะ × เพื่อปิด'}
          </div>
        </div>
      </section>
    </div>
  );
};
