import { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PrivacyPolicyPage } from './components/PrivacyPolicyPage';
import { preloadCatteryAssets } from './data/githubAssets';
import { initNativeStatusBarOnLaunch } from './services/nativeStatusBar';
import {
  PUBLIC_NAVIGATE_EVENT,
  isPrivacyPolicyPath,
  navigateToPublicRoute,
} from './utils/publicRoute';
import type { AppLanguage } from './types/journal';
import './index.css';

function isNativeCapacitorApp(): boolean {
  try {
    return Boolean(Capacitor.isNativePlatform());
  } catch {
    return false;
  }
}

const isNativeApp = isNativeCapacitorApp();

if (isNativeApp) {
  initNativeStatusBarOnLaunch();
}

// Warm browser image cache safely without ever blocking native WebView startup
if (typeof window === 'undefined' || !isPrivacyPolicyPath(window.location.pathname)) {
  try {
    void preloadCatteryAssets().catch(() => {});
  } catch {
    // ignore preload errors
  }
}

// Disable PWA Service Worker inside Capacitor Native App (Android/iOS) so it never collides
// with Capacitor's http://localhost asset loader. Also clean up any stale SW from prior builds.
if (isNativeApp) {
  try {
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker
        .getRegistrations()
        .then((regs) => Promise.all(regs.map((r) => r.unregister())))
        .catch(() => {});
    }
  } catch {
    // ignore native WebView serviceWorker cleanup errors
  }
} else if (import.meta.env.PROD) {
  try {
    registerSW({
      immediate: true,
      onRegisteredSW(_swUrl, registration) {
        if (registration) {
          registration.update().catch(() => {
            // ignore offline update check failures
          });
        }
      },
    });
  } catch {
    // ignore SW registration errors
  }
}

function RootRouter() {
  const [pathname, setPathname] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.pathname : '/'
  );
  const [routeLang, setRouteLang] = useState<AppLanguage | undefined>(undefined);
  const [hasMountedApp, setHasMountedApp] = useState<boolean>(() =>
    typeof window !== 'undefined' ? !isPrivacyPolicyPath(window.location.pathname) : true
  );

  useEffect(() => {
    const syncFromLocation = () => {
      const nextPath = window.location.pathname || '/';
      setPathname(nextPath);
      if (!isPrivacyPolicyPath(nextPath)) {
        setHasMountedApp(true);
      }
    };

    const handlePublicNavigate = (e: Event) => {
      const detail = (e as CustomEvent<{ path?: string; lang?: AppLanguage }>).detail;
      const nextPath = detail?.path || window.location.pathname || '/';
      if (detail?.lang === 'th' || detail?.lang === 'en') {
        setRouteLang(detail.lang);
      }
      setPathname(nextPath);
      if (!isPrivacyPolicyPath(nextPath)) {
        setHasMountedApp(true);
      }
    };

    window.addEventListener('popstate', syncFromLocation);
    window.addEventListener(PUBLIC_NAVIGATE_EVENT, handlePublicNavigate);
    return () => {
      window.removeEventListener('popstate', syncFromLocation);
      window.removeEventListener(PUBLIC_NAVIGATE_EVENT, handlePublicNavigate);
    };
  }, []);

  const showingPrivacy = isPrivacyPolicyPath(pathname);

  return (
    <>
      {hasMountedApp && (
        <div className={showingPrivacy ? 'hidden' : undefined}>
          <App />
        </div>
      )}
      {showingPrivacy && (
        <PrivacyPolicyPage
          initialLanguage={routeLang}
          onBack={() => navigateToPublicRoute('/')}
        />
      )}
    </>
  );
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary variant="page">
    <RootRouter />
  </ErrorBoundary>
);
