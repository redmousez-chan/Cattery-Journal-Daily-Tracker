import React, { useCallback, useEffect, useState } from 'react';
import {
  Lock,
  Delete,
  ShieldCheck,
  Fingerprint,
  ScanFace,
  Clock,
  KeyRound,
} from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import {
  MAX_PIN_FAILED_ATTEMPTS,
  isValidPinHash,
  readPinRateLimitState,
  readStoredAppPinHash,
  recordPinFailedAttempt,
  resetPinRateLimit,
  verifyAppPin,
  type PinRateLimitState,
} from '../services/appPinStorage';
import {
  NATIVE_BIOMETRIC_CREDENTIAL_ID,
  getBiometricEnvironmentStatus,
  verifyDeviceBiometric,
} from '../services/biometricLock';

import type { AppLanguage } from '../types/journal';

export interface AppLockScreenProps {
  language?: AppLanguage;
  biometricEnabled?: boolean;
  biometricCredentialId?: string;
  pinEnabled?: boolean;
  expectedPinHash?: string;
  onUnlock: () => void;
}

/**
 * Standalone full-screen App Lock view (Biometric verification + 4-digit SHA-256 PIN Numpad
 * with 5-attempt/60s rate limiting). Strictly fail-closed: never provides any unauthenticated
 * bypass or skip button.
 */
export const AppLockScreen: React.FC<AppLockScreenProps> = ({
  language = 'th',
  biometricEnabled = false,
  biometricCredentialId,
  pinEnabled = false,
  expectedPinHash,
  onUnlock,
}) => {
  const isEn = language === 'en';
  const isNativePlatform = Capacitor.isNativePlatform();
  const resolvedExpectedPinHash = isValidPinHash(expectedPinHash)
    ? expectedPinHash
    : readStoredAppPinHash();
  const effectiveCredentialId =
    biometricCredentialId || (isNativePlatform ? NATIVE_BIOMETRIC_CREDENTIAL_ID : '');
  const hasBiometric = Boolean(biometricEnabled && effectiveCredentialId);
  const hasPin = Boolean(pinEnabled && isValidPinHash(resolvedExpectedPinHash));

  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [verifyingPin, setVerifyingPin] = useState(false);
  const [rateLimit, setRateLimit] = useState<PinRateLimitState>(() => readPinRateLimitState());
  const [verifyingBiometric, setVerifyingBiometric] = useState(false);
  const [checkingEnv, setCheckingEnv] = useState(hasBiometric);
  const [biometricSupported, setBiometricSupported] = useState<boolean>(false);
  // When both Biometric and PIN exist, default to Biometric screen with secondary "Unlock with PIN" button.
  // Users can freely toggle between Biometric and PIN numpad; when Biometric is unavailable, fall back to PIN.
  const [preferredMethod, setPreferredMethod] = useState<'biometric' | 'pin'>(() =>
    hasBiometric ? 'biometric' : 'pin'
  );

  // Live 60-second lockout countdown ticker (persisted in localStorage so reloads cannot bypass)
  useEffect(() => {
    if (!rateLimit.isLocked) return;
    const timerId = window.setInterval(() => {
      const next = readPinRateLimitState(Date.now());
      setRateLimit(next);
      if (!next.isLocked) {
        setError('');
        setPin('');
      }
    }, 500);
    return () => {
      window.clearInterval(timerId);
    };
  }, [rateLimit.isLocked]);

  // Check native BiometricAuth.checkBiometry() or WebAuthn availability on mount (strictly fail-closed)
  useEffect(() => {
    if (!hasBiometric) {
      setCheckingEnv(false);
      setBiometricSupported(false);
      setPreferredMethod('pin');
      return;
    }

    let cancelled = false;
    const inspectEnvironment = async () => {
      try {
        const status = await getBiometricEnvironmentStatus();
        if (cancelled) return;

        const supported = Boolean(status?.supported);
        setBiometricSupported(supported);
        setCheckingEnv(false);
        if (!supported && hasPin) {
          setPreferredMethod('pin');
        }
      } catch {
        if (cancelled) return;
        setBiometricSupported(false);
        setCheckingEnv(false);
        if (hasPin) {
          setPreferredMethod('pin');
        }
      }
    };

    void inspectEnvironment();
    return () => {
      cancelled = true;
    };
  }, [hasBiometric, hasPin]);

  const handleBiometricUnlock = useCallback(async () => {
    if (!effectiveCredentialId || verifyingBiometric) return;
    setVerifyingBiometric(true);
    setError('');
    try {
      const ok = await verifyDeviceBiometric(effectiveCredentialId, language);
      if (ok) {
        resetPinRateLimit();
        onUnlock();
      } else {
        setError(
          hasPin
            ? isEn
              ? 'Biometric verification failed. Try again or unlock with your 4-digit PIN.'
              : 'สแกนลายนิ้วมือ / ใบหน้าไม่สำเร็จ กรุณาลองใหม่หรือปลดล็อกด้วยรหัส PIN 4 หลัก'
            : isEn
            ? 'Biometric verification failed. Please try scanning again.'
            : 'ไม่สามารถยืนยันตัวตนด้วยลายนิ้วมือ / ใบหน้าได้ กรุณาลองสแกนใหม่อีกครั้ง'
        );
      }
    } catch {
      setError(
        hasPin
          ? isEn
            ? 'Biometric verification was canceled. Try again or unlock with your 4-digit PIN.'
            : 'ยกเลิกหรือสแกนไม่ผ่าน กรุณาลองใหม่หรือเลือกปลดล็อกด้วยรหัส PIN 4 หลัก'
          : isEn
          ? 'Biometric verification was canceled or failed. Please try scanning again.'
          : 'ยกเลิกหรือสแกนไม่ผ่าน กรุณาลองสแกนใหม่อีกครั้งเพื่อยืนยันตัวตน'
      );
    } finally {
      setVerifyingBiometric(false);
    }
  }, [effectiveCredentialId, verifyingBiometric, hasPin, isEn, onUnlock]);

  const handleDigit = useCallback(
    async (digit: string) => {
      const latestLimit = readPinRateLimitState(Date.now());
      if (latestLimit.isLocked) {
        setRateLimit(latestLimit);
        return;
      }
      if (!resolvedExpectedPinHash || verifyingPin || pin.length >= 4) return;

      const next = pin + digit;
      setPin(next);
      setError('');

      if (next.length === 4) {
        setVerifyingPin(true);
        try {
          const matched = await verifyAppPin(next, resolvedExpectedPinHash);
          if (matched) {
            resetPinRateLimit();
            setRateLimit(readPinRateLimitState(Date.now()));
            onUnlock();
            return;
          }

          const updatedLimit = recordPinFailedAttempt(Date.now());
          setRateLimit(updatedLimit);

          if (updatedLimit.isLocked) {
            setError(
              isEn
                ? `Too many failed attempts (${MAX_PIN_FAILED_ATTEMPTS}/${MAX_PIN_FAILED_ATTEMPTS}). Locked for ${updatedLimit.remainingLockSeconds}s.`
                : `กรอกรหัสผิดครบ ${MAX_PIN_FAILED_ATTEMPTS} ครั้ง ระบบล็อกชั่วคราว กรุณารออีก ${updatedLimit.remainingLockSeconds} วินาที`
            );
          } else {
            setError(
              isEn
                ? `Incorrect 4-digit PIN. ${updatedLimit.remainingAttempts} attempt(s) remaining.`
                : `รหัส PIN 4 หลักไม่ถูกต้อง (เหลือโอกาสอีก ${updatedLimit.remainingAttempts} ครั้ง)`
            );
          }
          window.setTimeout(() => {
            setPin('');
          }, 340);
        } finally {
          setVerifyingPin(false);
        }
      }
    },
    [resolvedExpectedPinHash, verifyingPin, pin, onUnlock, isEn]
  );

  const isLockedOut = rateLimit.isLocked;
  const showingPinPad = hasPin && (preferredMethod === 'pin' || !hasBiometric || (!checkingEnv && !biometricSupported));

  return (
    <div className="min-h-screen bg-[#FAF8F4] dark:bg-[#101714] text-[#1A2620] dark:text-[#EDF2EE] flex flex-col items-center justify-center p-5 sm:p-6 pt-safe-modal">
      <div className="w-full max-w-sm bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-6 sm:p-8 text-center shadow-sm">
        <div
          className={`w-14 h-14 mx-auto rounded-2xl flex items-center justify-center mb-4 ${
            isLockedOut && showingPinPad
              ? 'bg-rose-500/12 text-rose-600 dark:text-rose-400'
              : 'bg-[#2F6B4F]/10 text-[#2F6B4F] dark:text-[#7AC49D]'
          }`}
        >
          {isLockedOut && showingPinPad ? (
            <Clock className="w-6 h-6" />
          ) : showingPinPad ? (
            <Lock className="w-6 h-6" />
          ) : (
            <ScanFace className="w-7 h-7" />
          )}
        </div>

        <h1 className="text-lg sm:text-xl font-semibold mb-1.5 leading-snug text-balance">
          {isLockedOut && showingPinPad
            ? isEn
              ? 'PIN Temporarily Locked'
              : 'ล็อกชั่วคราว'
            : isEn
            ? 'App Locked'
            : 'แอปถูกล็อก'}
        </h1>
        <p className="text-sm text-[#5E6B63] dark:text-[#98A69D] mb-6 leading-relaxed text-balance">
          {isLockedOut && showingPinPad
            ? isEn
              ? `Too many incorrect attempts. Please wait ${rateLimit.remainingLockSeconds}s before trying again.`
              : `กรอกรหัสผิดติดต่อกัน ${MAX_PIN_FAILED_ATTEMPTS} ครั้ง กรุณารออีก ${rateLimit.remainingLockSeconds} วินาที`
            : showingPinPad
            ? isEn
              ? 'Enter your 4-digit PIN to access the app'
              : 'กรุณากรอกรหัส PIN 4 หลักเพื่อเข้าใช้งาน'
            : checkingEnv
            ? isEn
              ? 'Checking device biometric sensor...'
              : 'กำลังตรวจสอบระบบสแกนของอุปกรณ์...'
            : isEn
            ? 'Verify with fingerprint or face to unlock the app'
            : 'ยืนยันตัวตนด้วยลายนิ้วมือหรือใบหน้าเพื่อเข้าใช้งาน'}
        </p>

        {isLockedOut && showingPinPad ? (
          <div
            role="alert"
            aria-live="polite"
            className="rounded-2xl bg-rose-500/10 border border-rose-500/25 px-4 py-3.5 mb-5 text-rose-700 dark:text-rose-300 space-y-1"
          >
            <div className="text-2xl font-mono-num font-bold leading-none">
              {rateLimit.remainingLockSeconds}s
            </div>
            <div className="text-xs leading-relaxed">
              {isEn
                ? 'Please wait until the countdown ends'
                : 'ระบบจะปลดล็อกให้กรอกรหัสใหม่เมื่อครบเวลา'}
            </div>
          </div>
        ) : (
          error && (
            <p
              role="alert"
              className="text-xs text-rose-600 dark:text-rose-400 bg-rose-500/8 border border-rose-500/20 rounded-xl px-3.5 py-2.5 mb-5 leading-relaxed text-balance"
            >
              {error}
            </p>
          )
        )}

        {showingPinPad ? (
          <>
            {/* 4-Digit PIN Indicator Dots */}
            <div className="flex items-center justify-center gap-4 mb-6 h-8" aria-label="PIN input status">
              {[0, 1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className={`w-4 h-4 rounded-full transition-all duration-150 ${
                    isLockedOut
                      ? 'bg-rose-400/35'
                      : idx < pin.length
                      ? 'bg-[#2F6B4F] dark:bg-[#7AC49D] scale-110'
                      : 'bg-black/12 dark:bg-white/15'
                  }`}
                />
              ))}
            </div>

            {/* Large Finger-Friendly Numpad */}
            <div className="grid grid-cols-3 gap-3.5 max-w-[276px] mx-auto mb-5">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
                <button
                  key={d}
                  type="button"
                  data-elderly-compact="true"
                  disabled={isLockedOut || verifyingPin}
                  onClick={() => void handleDigit(d)}
                  className="h-15 sm:h-16 min-w-[64px] rounded-2xl bg-[#FAF8F4] dark:bg-white/[0.06] border border-black/6 dark:border-white/8 hover:bg-[#2F6B4F]/10 active:bg-[#2F6B4F]/20 text-2xl font-mono-num font-semibold transition-all active:scale-95 select-none disabled:opacity-40 disabled:pointer-events-none"
                >
                  {d}
                </button>
              ))}
              <button
                type="button"
                data-elderly-compact="true"
                disabled={isLockedOut || verifyingPin}
                onClick={() => {
                  setPin('');
                  setError('');
                }}
                className="h-15 sm:h-16 rounded-2xl text-xs sm:text-sm font-medium text-[#5E6B63] dark:text-[#98A69D] hover:bg-black/5 dark:hover:bg-white/5 active:scale-95 transition-all disabled:opacity-40 disabled:pointer-events-none"
              >
                {isEn ? 'Clear' : 'ล้าง'}
              </button>
              <button
                type="button"
                data-elderly-compact="true"
                disabled={isLockedOut || verifyingPin}
                onClick={() => void handleDigit('0')}
                className="h-15 sm:h-16 rounded-2xl bg-[#FAF8F4] dark:bg-white/[0.06] border border-black/6 dark:border-white/8 hover:bg-[#2F6B4F]/10 active:bg-[#2F6B4F]/20 text-2xl font-mono-num font-semibold transition-all active:scale-95 select-none disabled:opacity-40 disabled:pointer-events-none"
              >
                0
              </button>
              <button
                type="button"
                data-elderly-compact="true"
                disabled={isLockedOut || verifyingPin}
                onClick={() => {
                  setPin((p) => p.slice(0, -1));
                  setError('');
                }}
                aria-label={isEn ? 'Delete digit' : 'ลบรหัส'}
                className="h-15 sm:h-16 rounded-2xl flex items-center justify-center text-[#5E6B63] dark:text-[#98A69D] hover:bg-black/5 dark:hover:bg-white/5 active:scale-95 transition-all disabled:opacity-40 disabled:pointer-events-none"
              >
                <Delete className="w-6 h-6" />
              </button>
            </div>

            {/* Companion Biometric Button below Numpad when supported */}
            {hasBiometric && biometricSupported && (
              <div className="pt-1">
                <button
                  type="button"
                  data-no-elderly-wrap="true"
                  disabled={verifyingBiometric}
                  onClick={() => void handleBiometricUnlock()}
                  className="w-full min-h-[50px] px-5 py-3 rounded-2xl border border-[#2F6B4F]/35 bg-[#2F6B4F]/8 hover:bg-[#2F6B4F]/14 text-[#2F6B4F] dark:text-[#7AC49D] text-sm font-semibold inline-flex items-center justify-center gap-2.5 text-center leading-snug transition-colors disabled:opacity-60 cursor-pointer"
                >
                  <Fingerprint className="w-5 h-5 shrink-0" />
                  <span className="leading-snug">
                    {verifyingBiometric
                      ? isEn
                        ? 'Verifying...'
                        : 'กำลังสแกน...'
                      : isEn
                      ? 'Biometric Unlock'
                      : 'สแกนปลดล็อก'}
                  </span>
                </button>
              </div>
            )}
          </>
        ) : (
          /* Primary Biometric Unlock View (with secondary "Unlock with PIN" if PIN exists; ZERO skip/bypass) */
          <div className="space-y-3">
            {!checkingEnv && !biometricSupported && (
              <div
                role="alert"
                className="rounded-2xl bg-amber-500/10 border border-amber-500/25 px-4 py-3 text-xs text-amber-800 dark:text-amber-200 leading-relaxed text-balance"
              >
                {isEn
                  ? 'Biometric sensor is currently unavailable on this browser or device. Please verify using your enrolled biometric device.'
                  : 'ไม่พบเซ็นเซอร์สแกนลายนิ้วมือ / ใบหน้าในเบราว์เซอร์หรืออุปกรณ์นี้ กรุณาตรวจสอบการตั้งค่าอุปกรณ์แล้วลองสแกนใหม่อีกครั้ง'}
              </div>
            )}

            <button
              type="button"
              data-no-elderly-wrap="true"
              disabled={verifyingBiometric || checkingEnv}
              onClick={() => void handleBiometricUnlock()}
              className="w-full min-h-[52px] px-5 py-3.5 rounded-2xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-sm font-semibold inline-flex items-center justify-center gap-2.5 shadow-xs text-center leading-snug transition-colors disabled:opacity-60 cursor-pointer"
            >
              <Fingerprint className="w-5 h-5 shrink-0" />
              <span className="leading-snug">
                {checkingEnv
                  ? isEn
                    ? 'Checking sensor...'
                    : 'กำลังตรวจสอบเซ็นเซอร์...'
                  : verifyingBiometric
                  ? isEn
                    ? 'Verifying...'
                    : 'กำลังสแกน...'
                  : isEn
                  ? 'Biometric Unlock'
                  : 'สแกนปลดล็อก'}
              </span>
            </button>

            {hasPin && (
              <button
                type="button"
                data-no-elderly-wrap="true"
                onClick={() => {
                  setError('');
                  setPreferredMethod('pin');
                }}
                className="w-full min-h-[48px] px-5 py-3 rounded-2xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-white/[0.04] hover:bg-black/5 dark:hover:bg-white/10 text-[#1A2620] dark:text-[#EDF2EE] text-sm font-medium inline-flex items-center justify-center gap-2.5 text-center leading-snug transition-colors cursor-pointer"
              >
                <KeyRound className="w-4 h-4 shrink-0 text-[#2F6B4F] dark:text-[#7AC49D]" />
                <span className="leading-snug">
                  {isEn ? 'Unlock with PIN' : 'ปลดล็อกด้วย PIN'}
                </span>
              </button>
            )}
          </div>
        )}

        <div className="mt-6 flex items-start justify-center gap-2 text-xs leading-relaxed text-balance text-[#5E6B63] dark:text-[#98A69D]">
          <ShieldCheck className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0 mt-0.5" />
          <span>
            {hasPin
              ? isEn
                ? 'Protected by SHA-256 PIN lock & 5-attempt lockout'
                : 'ปกป้องด้วยรหัส PIN แบบเข้ารหัส SHA-256 และล็อกอัตโนมัติเมื่อกรอกผิด 5 ครั้ง'
              : isEn
              ? 'Biometric verification required — set a backup 4-digit PIN right after unlocking'
              : 'ต้องยืนยันตัวตนก่อนเข้าใช้งาน — ระบบจะพาไปตั้งรหัส PIN สำรองทันทีหลังสแกนผ่าน'}
          </span>
        </div>
      </div>
    </div>
  );
};
