/**
 * Simple, zero-dependency 4-digit App PIN storage helper.
 * Uses plain string in localStorage (`cattery_app_pin`) without crypto.subtle
 * so it works reliably on every mobile browser, PWA, and WebView.
 */
export const APP_PIN_STORAGE_KEY = 'cattery_app_pin';

export function sanitizeFourDigitPin(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\D/g, '').slice(0, 4);
}

export function isValidFourDigitPin(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}$/.test(value);
}

export function readStoredAppPin(): string {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return '';
    const raw = window.localStorage.getItem(APP_PIN_STORAGE_KEY);
    return isValidFourDigitPin(raw) ? raw : '';
  } catch {
    return '';
  }
}

export function writeStoredAppPin(pin: string): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const clean = sanitizeFourDigitPin(pin);
    if (clean.length === 4) {
      window.localStorage.setItem(APP_PIN_STORAGE_KEY, clean);
    } else {
      window.localStorage.removeItem(APP_PIN_STORAGE_KEY);
    }
  } catch {
    // ignore storage quota/privacy mode errors
  }
}

export function clearStoredAppPin(): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.removeItem(APP_PIN_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}
