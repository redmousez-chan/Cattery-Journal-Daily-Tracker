import React, { useEffect, useRef, useState } from 'react';
import {
  SISTER_IMAGES,
  getCatSpriteUrl,
  preloadCatteryAssets,
  subscribeAssetPreloadProgress,
  type AssetPreloadProgress,
} from '../data/githubAssets';
import type { AppLanguage } from '../types/journal';

interface AppSplashScreenProps {
  language?: AppLanguage;
  /** Signals Firebase Auth / app boot readiness; guarded by a strict 3-second hard failsafe */
  ready?: boolean;
}

const GINGER_HAPPY_URL = getCatSpriteUrl({ coat: 'ginger', pose: 'happy' });
const HARD_FAILSAFE_MS = 3000;
const FADE_DURATION_MS = 320;

export const AppSplashScreen: React.FC<AppSplashScreenProps> = ({
  language = 'th',
  ready = true,
}) => {
  const isEn = language === 'en';
  const [progress, setProgress] = useState<AssetPreloadProgress>({
    loaded: 0,
    total: 1,
    scenesLoaded: 0,
    scenesTotal: 5,
    done: false,
  });
  const [assetsDone, setAssetsDone] = useState(false);
  const [fadingOut, setFadingOut] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const mountedAtRef = useRef<number>(Date.now());
  const startedFadeRef = useRef<boolean>(false);

  // 1. Track asset preloading safely + enforce a hard 3-second maximum ceiling on Splash Screen
  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | null = null;
    let hardFadeTimer: number | null = null;
    let hardDismissTimer: number | null = null;

    const forceUnlockNow = () => {
      if (!active) return;
      setAssetsDone(true);
      if (!startedFadeRef.current) {
        startedFadeRef.current = true;
        setFadingOut(true);
      }
      hardDismissTimer = window.setTimeout(() => {
        if (active) setDismissed(true);
      }, FADE_DURATION_MS);
    };

    // Absolute 3-second failsafe: never let Capacitor WebView / Firebase / network keep splash open > 3s
    hardFadeTimer = window.setTimeout(
      forceUnlockNow,
      Math.max(400, HARD_FAILSAFE_MS - FADE_DURATION_MS)
    );

    try {
      unsubscribe = subscribeAssetPreloadProgress((next) => {
        if (active) setProgress(next);
      });
    } catch {
      // ignore subscription error
    }

    try {
      void preloadCatteryAssets()
        .catch(() => {
          // ignore asset preload failure
        })
        .finally(() => {
          if (active) setAssetsDone(true);
        });
    } catch {
      setAssetsDone(true);
    }

    return () => {
      active = false;
      try {
        unsubscribe?.();
      } catch {
        // ignore cleanup error
      }
      if (hardFadeTimer) window.clearTimeout(hardFadeTimer);
      if (hardDismissTimer) window.clearTimeout(hardDismissTimer);
    };
  }, []);

  // 2. Dismiss smoothly as soon as both core assets and Firebase Auth check are ready
  useEffect(() => {
    if (dismissed || !assetsDone || !ready || startedFadeRef.current) return;

    let active = true;
    const minDisplayMs = 450;
    const elapsed = Date.now() - mountedAtRef.current;
    const waitMs = Math.max(0, minDisplayMs - elapsed);
    let hideTimer: number | null = null;

    const fadeTimer = window.setTimeout(() => {
      if (!active || startedFadeRef.current) return;
      startedFadeRef.current = true;
      setFadingOut(true);
      hideTimer = window.setTimeout(() => {
        if (active) setDismissed(true);
      }, FADE_DURATION_MS);
    }, waitMs);

    return () => {
      active = false;
      window.clearTimeout(fadeTimer);
      if (hideTimer) window.clearTimeout(hideTimer);
    };
  }, [assetsDone, ready, dismissed]);

  if (dismissed) return null;

  const rawPct =
    progress.done
      ? 100
      : progress.total > 0
      ? Math.round((progress.loaded / progress.total) * 100)
      : 12;
  const displayPct = Math.min(100, Math.max(12, rawPct));

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={
        isEn
          ? 'Opening the Cattery and preparing your journal'
          : 'กำลังเปิดประตูบ้านแมวและเตรียมสมุดบันทึก'
      }
      data-no-safe-top="true"
      className={`fixed inset-0 z-[120] flex flex-col items-center justify-center px-6 bg-[#FDFBF7] dark:bg-[#131B16] text-[#1A2620] dark:text-[#EDF2EE] transition-opacity duration-350 select-none ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div className="flex flex-col items-center max-w-xs w-full text-center space-y-4">
        {/* Watercolor Sister + Ginger Cat Pair with Gentle Synchronized Bounce */}
        <div className="relative flex items-end justify-center gap-2 pt-2">
          <div className="splash-gentle-bounce">
            <img
              src={SISTER_IMAGES.happy}
              alt=""
              width={116}
              height={116}
              loading="eager"
              decoding="async"
              referrerPolicy="no-referrer"
              className="w-[108px] h-[108px] sm:w-[118px] sm:h-[118px] object-contain drop-shadow-[0_6px_12px_rgba(47,107,79,0.12)]"
            />
          </div>
          <div
            className="splash-gentle-bounce"
            style={{ animationDelay: '240ms' }}
          >
            <img
              src={GINGER_HAPPY_URL}
              alt=""
              width={106}
              height={106}
              loading="eager"
              decoding="async"
              referrerPolicy="no-referrer"
              className="w-[98px] h-[98px] sm:w-[108px] sm:h-[108px] object-contain drop-shadow-[0_6px_12px_rgba(181,114,26,0.14)]"
            />
          </div>
        </div>

        {/* Brand Title & Localized Warm Welcome Caption */}
        <div className="space-y-1">
          <h1 className="font-display text-lg sm:text-xl font-semibold tracking-tight text-[#2F6B4F] dark:text-[#8DD3AE]">
            Cattery Journal
          </h1>
          <p className="text-xs sm:text-sm font-medium text-[#4E5C54] dark:text-[#A8B7AE] leading-relaxed">
            {isEn
              ? 'Opening the Cattery & preparing your journal...'
              : 'กำลังเปิดประตูบ้านแมวและเตรียมสมุดบันทึก...'}
          </p>
        </div>

        {/* Soft Pastel Progress Bar */}
        <div className="w-full max-w-[240px] space-y-1.5 pt-1">
          <div className="h-2.5 w-full rounded-full bg-[#EFE9DD] dark:bg-white/10 overflow-hidden p-0.5 shadow-inner">
            <div
              style={{ width: `${displayPct}%` }}
              className="h-full rounded-full bg-gradient-to-r from-[#F4B8C8] via-[#F6D693] to-[#94D8B4] transition-[width] duration-300 ease-out"
            />
          </div>
          <div className="text-[10px] font-mono-num text-[#7B8880] dark:text-[#8B9B91]">
            {displayPct}%
          </div>
        </div>
      </div>
    </div>
  );
};
