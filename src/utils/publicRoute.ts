export const PUBLIC_NAVIGATE_EVENT = 'cattery:public-navigate';

export function isPrivacyPolicyPath(pathname: string): boolean {
  const clean = (pathname || '/').replace(/\/+$/, '').toLowerCase();
  return clean === '/privacy' || clean === '/privacy-policy';
}

export function navigateToPublicRoute(path: string, initialLang?: 'th' | 'en'): void {
  if (typeof window === 'undefined') return;
  try {
    if (window.location.pathname !== path) {
      window.history.pushState({ fromApp: true }, '', path);
    }
  } catch {
    // Fallback if pushState is restricted in a sandboxed environment
  }
  window.dispatchEvent(
    new CustomEvent(PUBLIC_NAVIGATE_EVENT, {
      detail: { path, lang: initialLang },
    })
  );
}
