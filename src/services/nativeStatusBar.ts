import { Capacitor } from '@capacitor/core';
import { isScheduledDarkTime, readStoredThemeSchedule } from '../utils/themeSchedule';

const LIGHT_STATUS_BAR_COLOR = '#F6F4EE';
const DARK_STATUS_BAR_COLOR = '#101714';
const DEFAULT_NATIVE_SAFE_TOP_PX = 24;

export function isCapacitorNativeApp(): boolean {
  try {
    return Boolean(Capacitor.isNativePlatform());
  } catch {
    return false;
  }
}

export function applyNativePlatformClasses(): void {
  if (typeof document === 'undefined' || !isCapacitorNativeApp()) return;
  const root = document.documentElement;
  root.classList.add('native-capacitor');
  try {
    const platform = Capacitor.getPlatform();
    if (platform === 'android') {
      root.classList.add('native-android');
    } else if (platform === 'ios') {
      root.classList.add('native-ios');
    }
  } catch {
    // ignore platform detection errors
  }
  if (!root.style.getPropertyValue('--native-status-bar-height')) {
    root.style.setProperty('--native-status-bar-height', `${DEFAULT_NATIVE_SAFE_TOP_PX}px`);
  }
}

export async function configureNativeStatusBar(theme: 'light' | 'dark' = 'light'): Promise<void> {
  if (!isCapacitorNativeApp()) return;
  applyNativePlatformClasses();

  const backgroundColor = theme === 'dark' ? DARK_STATUS_BAR_COLOR : LIGHT_STATUS_BAR_COLOR;

  try {
    const { StatusBar, Style } = await import('@capacitor/status-bar');
    await StatusBar.setOverlaysWebView({ overlay: false }).catch(() => {});
    await StatusBar.setBackgroundColor({ color: backgroundColor }).catch(() => {});
    await StatusBar.setStyle({
      style: theme === 'dark' ? Style.Dark : Style.Light,
    }).catch(() => {});

    // On Android 15+ (mandatory edge-to-edge), OS may ignore setOverlaysWebView(false).
    // Read actual status bar height so CSS safe-area inset always clears notches/punch-holes.
    const info = await StatusBar.getInfo().catch(() => null);
    if (typeof document !== 'undefined' && info && typeof info.height === 'number' && info.height > 0) {
      const safePx = info.overlays
        ? Math.min(Math.max(DEFAULT_NATIVE_SAFE_TOP_PX, Math.ceil(info.height)), 64)
        : DEFAULT_NATIVE_SAFE_TOP_PX;
      document.documentElement.style.setProperty('--native-status-bar-height', `${safePx}px`);
    }
  } catch {
    // Gracefully ignore when StatusBar plugin is unavailable
  }
}

export function resolveEffectiveTheme(
  theme?: string,
  themeScheduleStart?: string,
  themeScheduleEnd?: string
): 'light' | 'dark' {
  if (theme === 'dark') return 'dark';
  if (theme === 'scheduled') {
    return isScheduledDarkTime(themeScheduleStart, themeScheduleEnd) ? 'dark' : 'light';
  }
  if (theme === 'system') {
    if (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches
    ) {
      return 'dark';
    }
    return 'light';
  }
  return 'light';
}

export function initNativeStatusBarOnLaunch(): void {
  if (!isCapacitorNativeApp()) return;
  applyNativePlatformClasses();

  // Detect persisted theme early so launch StatusBar color matches user preference immediately
  let initialTheme: 'light' | 'dark' = 'light';
  try {
    const storedSchedule = readStoredThemeSchedule();
    const raw = localStorage.getItem('calm-bujo-cat-state-v1');
    if (raw) {
      const parsed = JSON.parse(raw) as {
        theme?: string;
        themeScheduleStart?: string;
        themeScheduleEnd?: string;
      };
      initialTheme = resolveEffectiveTheme(
        parsed?.theme,
        parsed?.themeScheduleStart || storedSchedule.themeScheduleStart,
        parsed?.themeScheduleEnd || storedSchedule.themeScheduleEnd
      );
    }
  } catch {
    // ignore storage read errors
  }

  void configureNativeStatusBar(initialTheme);
}
