import { hashPin as legacyHashPin, sha256HexSync } from './privacyCrypto';

/**
 * Hardened 4-digit App PIN storage & rate-limiting helper.
 *
 * Security design:
 * 1. Never stores plaintext 4-digit PINs in localStorage or app state.
 * 2. Stores a salted SHA-256 digest (`sha256$<32-hex-salt>$<64-hex-digest>`)
 *    computed via Web Crypto API (`crypto.subtle.digest('SHA-256', ...)`),
 *    with a pure-JS RFC 6234 SHA-256 fallback only when `crypto.subtle` is unavailable.
 * 3. Automatically migrates & deletes any legacy plaintext `cattery_app_pin` entry.
 * 4. Enforces brute-force rate limiting: 5 consecutive wrong attempts lock PIN
 *    entry for 60 seconds (persisted in localStorage across page reloads).
 */
export const APP_PIN_HASH_STORAGE_KEY = 'cattery_app_pin_hash_v2';
export const LEGACY_APP_PIN_STORAGE_KEY = 'cattery_app_pin';
export const APP_PIN_RATELIMIT_STORAGE_KEY = 'cattery_app_pin_ratelimit_v1';
export const APP_LAST_ACTIVE_STORAGE_KEY = 'cattery_last_active';

export const DEFAULT_AUTO_LOCK_MINUTES = 1;
export const AUTO_LOCK_MINUTE_OPTIONS = [0, 1, 5, 15] as const;

export const MAX_PIN_FAILED_ATTEMPTS = 5;
export const PIN_LOCKOUT_DURATION_MS = 60_000;

const SALTED_SHA256_REGEX = /^sha256\$[0-9a-f]{32}\$[0-9a-f]{64}$/;
const LEGACY_SHA256_REGEX = /^[0-9a-f]{64}$/;

export interface PinRateLimitState {
  failedAttempts: number;
  lockedUntil: number;
  remainingLockSeconds: number;
  isLocked: boolean;
  remainingAttempts: number;
}

export function sanitizeFourDigitPin(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\D/g, '').slice(0, 4);
}

export function isValidFourDigitPin(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}$/.test(value);
}

export function isValidPinHash(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    (SALTED_SHA256_REGEX.test(value) || LEGACY_SHA256_REGEX.test(value))
  );
}

function generateSaltHex(byteLength = 16): string {
  const bytes = new Uint8Array(byteLength);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < byteLength; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function computeSha256Hex(payload: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle && typeof crypto.subtle.digest === 'function') {
    const data = new TextEncoder().encode(payload);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return sha256HexSync(payload);
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * Hashes a 4-digit PIN using Web Crypto API SHA-256 + 16-byte cryptographic random salt.
 */
export async function hashAppPin(pin: string): Promise<string> {
  const clean = sanitizeFourDigitPin(pin);
  if (!isValidFourDigitPin(clean)) {
    throw new Error('PIN must be exactly 4 numeric digits.');
  }
  const saltHex = generateSaltHex(16);
  const digestHex = await computeSha256Hex(`cattery-pin-v2:${saltHex}:${clean}`);
  return `sha256$${saltHex}$${digestHex}`;
}

/**
 * Synchronous salted SHA-256 helper used solely for immediate boot-time migration
 * of any legacy plaintext PIN so plaintext is scrubbed before first render.
 */
export function hashAppPinSync(pin: string): string {
  const clean = sanitizeFourDigitPin(pin);
  if (!isValidFourDigitPin(clean)) return '';
  const saltHex = generateSaltHex(16);
  const digestHex = sha256HexSync(`cattery-pin-v2:${saltHex}:${clean}`);
  return `sha256$${saltHex}$${digestHex}`;
}

/**
 * Verifies a user-entered 4-digit PIN against a stored SHA-256 hash using
 * constant-time comparison. Supports both salted v2 hashes and legacy unsalted hashes.
 */
export async function verifyAppPin(inputPin: string, storedHash: string): Promise<boolean> {
  const clean = sanitizeFourDigitPin(inputPin);
  if (!isValidFourDigitPin(clean) || !isValidPinHash(storedHash)) {
    return false;
  }

  if (SALTED_SHA256_REGEX.test(storedHash)) {
    const parts = storedHash.split('$');
    const saltHex = parts[1];
    const expectedDigest = parts[2];
    const computedDigest = await computeSha256Hex(`cattery-pin-v2:${saltHex}:${clean}`);
    return constantTimeEqual(computedDigest, expectedDigest);
  }

  if (LEGACY_SHA256_REGEX.test(storedHash)) {
    const computedLegacy = await legacyHashPin(clean);
    return constantTimeEqual(computedLegacy, storedHash);
  }

  return false;
}

/**
 * Reads the stored SHA-256 PIN hash from localStorage.
 * If a legacy plaintext `cattery_app_pin` is found, it is immediately migrated to a
 * salted SHA-256 hash and the plaintext key is deleted.
 */
export function readStoredAppPinHash(): string {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return '';
    const storedHash = window.localStorage.getItem(APP_PIN_HASH_STORAGE_KEY);
    if (isValidPinHash(storedHash)) {
      if (window.localStorage.getItem(LEGACY_APP_PIN_STORAGE_KEY) !== null) {
        window.localStorage.removeItem(LEGACY_APP_PIN_STORAGE_KEY);
      }
      return storedHash;
    }

    // One-time transparent migration from legacy plaintext key
    const legacyPlain = window.localStorage.getItem(LEGACY_APP_PIN_STORAGE_KEY);
    if (isValidFourDigitPin(legacyPlain)) {
      const migratedHash = hashAppPinSync(legacyPlain);
      if (isValidPinHash(migratedHash)) {
        window.localStorage.setItem(APP_PIN_HASH_STORAGE_KEY, migratedHash);
      }
      window.localStorage.removeItem(LEGACY_APP_PIN_STORAGE_KEY);
      return migratedHash;
    }

    if (legacyPlain !== null) {
      window.localStorage.removeItem(LEGACY_APP_PIN_STORAGE_KEY);
    }
    return '';
  } catch {
    return '';
  }
}

export function writeStoredAppPinHash(pinHash: string): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.removeItem(LEGACY_APP_PIN_STORAGE_KEY);
    if (isValidPinHash(pinHash)) {
      window.localStorage.setItem(APP_PIN_HASH_STORAGE_KEY, pinHash);
    } else {
      window.localStorage.removeItem(APP_PIN_HASH_STORAGE_KEY);
    }
  } catch {
    // ignore storage quota/privacy mode errors
  }
}

/**
 * Hashes and saves a new 4-digit PIN using Web Crypto API SHA-256 + random salt.
 */
export async function saveStoredAppPin(pin: string): Promise<string> {
  const pinHash = await hashAppPin(pin);
  writeStoredAppPinHash(pinHash);
  resetPinRateLimit();
  return pinHash;
}

export function clearStoredAppPin(): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.removeItem(APP_PIN_HASH_STORAGE_KEY);
    window.localStorage.removeItem(LEGACY_APP_PIN_STORAGE_KEY);
    window.localStorage.removeItem(APP_PIN_RATELIMIT_STORAGE_KEY);
    window.localStorage.removeItem(APP_LAST_ACTIVE_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

export function normalizeAutoLockMinutes(value: unknown): number {
  const num = Number(value);
  if (Number.isFinite(num) && num >= 0 && num <= 120) {
    return Math.floor(num);
  }
  return DEFAULT_AUTO_LOCK_MINUTES;
}

export function readLastActiveTimestamp(): number | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(APP_LAST_ACTIVE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed <= 0) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function writeLastActiveTimestamp(ts: number = Date.now()): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    if (!Number.isFinite(ts) || ts <= 0) return;
    window.localStorage.setItem(APP_LAST_ACTIVE_STORAGE_KEY, String(Math.floor(ts)));
  } catch {
    // ignore storage quota/privacy mode errors
  }
}

export function clearLastActiveTimestamp(): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.removeItem(APP_LAST_ACTIVE_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

/**
 * Returns true if the elapsed time since `lastActiveMs` meets or exceeds the configured
 * auto-lock timeout. Strictly fail-closed when timestamp is absent or clock rolled back.
 */
export function shouldAutoLockFromTimestamp(
  lastActiveMs: number | null,
  autoLockMinutes: number,
  now: number = Date.now()
): boolean {
  if (lastActiveMs === null || !Number.isFinite(lastActiveMs)) return true;
  const safeMinutes = normalizeAutoLockMinutes(autoLockMinutes);
  if (safeMinutes <= 0) return true;
  if (now < lastActiveMs) return true;
  return now - lastActiveMs >= safeMinutes * 60_000;
}

const DEFAULT_AUTOLOCK_SUPPRESS_MS = 45_000;
const MAX_AUTOLOCK_SUPPRESS_MS = 60_000;
let autoLockSuppressedUntil = 0;
let autoLockSuppressTimer: ReturnType<typeof setTimeout> | null = null;

/**
 * Temporarily pauses auto-lock (e.g., while a system file picker or OAuth sign-in
 * popup/native sheet is open) with an automatic safety expiration timeout so it can never stick.
 */
export function suppressAutoLockTemporarily(durationMs: number = DEFAULT_AUTOLOCK_SUPPRESS_MS): void {
  const safeMs = Math.max(
    1_000,
    Math.min(MAX_AUTOLOCK_SUPPRESS_MS, Number.isFinite(durationMs) ? Math.floor(durationMs) : DEFAULT_AUTOLOCK_SUPPRESS_MS)
  );
  const nextUntil = Date.now() + safeMs;
  if (nextUntil > autoLockSuppressedUntil) {
    autoLockSuppressedUntil = nextUntil;
  }
  if (autoLockSuppressTimer !== null) {
    clearTimeout(autoLockSuppressTimer);
  }
  autoLockSuppressTimer = setTimeout(() => {
    autoLockSuppressedUntil = 0;
    autoLockSuppressTimer = null;
  }, Math.max(1_000, autoLockSuppressedUntil - Date.now()));
}

export function clearAutoLockSuppression(): void {
  autoLockSuppressedUntil = 0;
  if (autoLockSuppressTimer !== null) {
    clearTimeout(autoLockSuppressTimer);
    autoLockSuppressTimer = null;
  }
}

export function isAutoLockSuppressed(now: number = Date.now()): boolean {
  if (autoLockSuppressedUntil <= 0) return false;
  if (now >= autoLockSuppressedUntil) {
    clearAutoLockSuppression();
    return false;
  }
  return true;
}

/**
 * Reads persisted PIN rate-limiting state (5 wrong attempts -> 60s lockout).
 * Automatically clears expired lockouts.
 */
export function readPinRateLimitState(now = Date.now()): PinRateLimitState {
  const defaultState: PinRateLimitState = {
    failedAttempts: 0,
    lockedUntil: 0,
    remainingLockSeconds: 0,
    isLocked: false,
    remainingAttempts: MAX_PIN_FAILED_ATTEMPTS,
  };
  try {
    if (typeof window === 'undefined' || !window.localStorage) return defaultState;
    const raw = window.localStorage.getItem(APP_PIN_RATELIMIT_STORAGE_KEY);
    if (!raw) return defaultState;
    const parsed = JSON.parse(raw) as { failedAttempts?: unknown; lockedUntil?: unknown };
    let failedAttempts = Number.isFinite(Number(parsed?.failedAttempts))
      ? Math.max(0, Math.min(MAX_PIN_FAILED_ATTEMPTS, Math.floor(Number(parsed.failedAttempts))))
      : 0;
    let lockedUntil = Number.isFinite(Number(parsed?.lockedUntil))
      ? Math.max(0, Math.floor(Number(parsed.lockedUntil)))
      : 0;

    // Guard against far-future clock skew
    if (lockedUntil > now + PIN_LOCKOUT_DURATION_MS * 2) {
      lockedUntil = now + PIN_LOCKOUT_DURATION_MS;
    }

    if (lockedUntil > 0 && now >= lockedUntil) {
      window.localStorage.removeItem(APP_PIN_RATELIMIT_STORAGE_KEY);
      return defaultState;
    }

    if (lockedUntil > now) {
      const remainingLockSeconds = Math.max(1, Math.ceil((lockedUntil - now) / 1000));
      return {
        failedAttempts: MAX_PIN_FAILED_ATTEMPTS,
        lockedUntil,
        remainingLockSeconds,
        isLocked: true,
        remainingAttempts: 0,
      };
    }

    if (failedAttempts >= MAX_PIN_FAILED_ATTEMPTS) {
      failedAttempts = MAX_PIN_FAILED_ATTEMPTS - 1;
    }

    return {
      failedAttempts,
      lockedUntil: 0,
      remainingLockSeconds: 0,
      isLocked: false,
      remainingAttempts: Math.max(0, MAX_PIN_FAILED_ATTEMPTS - failedAttempts),
    };
  } catch {
    return defaultState;
  }
}

export function recordPinFailedAttempt(now = Date.now()): PinRateLimitState {
  const current = readPinRateLimitState(now);
  if (current.isLocked) return current;

  const nextAttempts = Math.min(MAX_PIN_FAILED_ATTEMPTS, current.failedAttempts + 1);
  const shouldLock = nextAttempts >= MAX_PIN_FAILED_ATTEMPTS;
  const lockedUntil = shouldLock ? now + PIN_LOCKOUT_DURATION_MS : 0;

  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(
        APP_PIN_RATELIMIT_STORAGE_KEY,
        JSON.stringify({
          failedAttempts: nextAttempts,
          lockedUntil,
        })
      );
    }
  } catch {
    // ignore storage errors
  }

  return {
    failedAttempts: nextAttempts,
    lockedUntil,
    remainingLockSeconds: shouldLock ? Math.ceil(PIN_LOCKOUT_DURATION_MS / 1000) : 0,
    isLocked: shouldLock,
    remainingAttempts: Math.max(0, MAX_PIN_FAILED_ATTEMPTS - nextAttempts),
  };
}

export function resetPinRateLimit(): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.removeItem(APP_PIN_RATELIMIT_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}
