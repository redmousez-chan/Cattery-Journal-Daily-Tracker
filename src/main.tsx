import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary';
import './index.css';

// Register Service Worker in production builds with immediate update checks for PWA/APK
if (import.meta.env.PROD) {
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
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary variant="page">
    <App />
  </ErrorBoundary>
);
