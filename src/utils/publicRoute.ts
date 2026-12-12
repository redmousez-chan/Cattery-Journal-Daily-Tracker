import { Capacitor } from '@capacitor/core';

export const PUBLIC_NAVIGATE_EVENT = 'cattery:public-navigate';

export function isPrivacyPolicyPath(pathname: string): boolean {
  const clean = (pathname || '/').replace(/\/+$/, '').toLowerCase();
  return (
    clean === '/privacy' ||
    clean === '/privacy-policy' ||
    clean === '/privacypolicy' ||
    clean.endsWith('/privacy') ||
    clean.endsWith('/privacypolicy') ||
    clean.endsWith('/privacy-policy')
  );
}

export function navigateToPublicRoute(path: string, initialLang?: 'th' | 'en'): void {
  if (typeof window === 'undefined') return;
  const isNativeOrFile =
    Capacitor.isNativePlatform() || window.location.protocol === 'file:';
  if (!isNativeOrFile) {
    try {
      if (window.location.pathname !== path) {
        window.history.pushState({ fromApp: true }, '', path);
      }
    } catch {
      // Fallback if pushState is restricted in a sandboxed environment
    }
  }
  window.dispatchEvent(
    new CustomEvent(PUBLIC_NAVIGATE_EVENT, {
      detail: { path, lang: initialLang },
    })
  );
}
