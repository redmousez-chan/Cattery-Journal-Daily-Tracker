import { Capacitor } from '@capacitor/core';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary';
import { preloadCatteryAssets } from './data/githubAssets';
import { initNativeStatusBarOnLaunch } from './services/nativeStatusBar';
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
try {
  void preloadCatteryAssets().catch(() => {});
} catch {
  // ignore preload errors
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

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary variant="page">
    <App />
  </ErrorBoundary>
);
