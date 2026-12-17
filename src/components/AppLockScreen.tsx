import React, { useCallback, useEffect, useState } from 'react';
import {
  Lock,
  Delete,
  ShieldCheck,
  Fingerprint,
  ScanFace,
  Unlock,
  Clock,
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
  onBypassBiometric?: () => void;
}

/**
 * Standalone full-screen App Lock view (4-digit SHA-256 PIN Numpad + 5-attempt/60s rate limit
 * + optional companion Biometrics).
 * Strictly calls all React Hooks unconditionally at the top of the component.
 */
export const AppLockScreen: React.FC<AppLockScreenProps> = ({
  language = 'th',
  biometricEnabled = false,
  biometricCredentialId,
  pinEnabled = false,
  expectedPinHash,
  onUnlock,
  onBypassBiometric,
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
  const [biometricFailed, setBiometricFailed] = useState(false);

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

  // Check native BiometricAuth.checkBiometry() or WebAuthn availability on mount
  useEffect(() => {
    if (!hasBiometric) {
      setCheckingEnv(false);
      setBiometricSupported(false);
      return;
    }

    let cancelled = false;
    const inspectEnvironment = async () => {
      try {
        const status = await getBiometricEnvironmentStatus();
        if (cancelled) return;

        setBiometricSupported(Boolean(status?.supported));
        setCheckingEnv(false);

        // If ONLY biometric is enabled (no PIN) and device/browser doesn't support biometrics, never trap user
        if (!status?.supported && !hasPin) {
          onBypassBiometric?.();
          onUnlock();
        }
      } catch {
        if (cancelled) return;
        setBiometricSupported(false);
        setCheckingEnv(false);
        if (!hasPin) {
          onBypassBiometric?.();
          onUnlock();
        }
      }
    };

    void inspectEnvironment();
    return () => {
      cancelled = true;
    };
  }, [hasBiometric, hasPin, onBypassBiometric, onUnlock]);

  const handleBiometricUnlock = useCallback(async () => {
    if (!effectiveCredentialId || verifyingBiometric) return;
    setVerifyingBiometric(true);
    setError('');
    try {
      const ok = await verifyDeviceBiometric(effectiveCredentialId);
      if (ok) {
        resetPinRateLimit();
        onUnlock();
      } else {
        setBiometricFailed(true);
        setError(
          hasPin
            ? isEn
              ? 'Biometric verification failed. Enter your 4-digit PIN above.'
              : 'สแกนลายนิ้วมือ / ใบหน้าไม่สำเร็จ กรุณากรอกรหัส PIN 4 หลักด้านบนได้เลย'
            : isEn
            ? 'Device verification failed. Please tap Skip Lock Temporarily.'
            : 'ไม่สามารถยืนยันตัวตนด้วยอุปกรณ์ได้ กรุณากดข้ามการล็อกชั่วคราว'
        );
      }
    } catch {
      setBiometricFailed(true);
      setError(
        hasPin
          ? isEn
            ? 'Verification canceled — enter your 4-digit PIN above to unlock.'
            : 'ยกเลิกหรือสแกนไม่ผ่าน — สามารถพิมพ์รหัส PIN 4 หลักด้านบนเพื่อเข้าแอปได้ทันที'
          : isEn
          ? 'Device verification failed. Please tap Skip Lock Temporarily.'
          : 'ไม่สามารถยืนยันตัวตนด้วยอุปกรณ์ได้ กรุณากดข้ามการล็อกชั่วคราว'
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

  const handleTemporaryBypass = () => {
    onBypassBiometric?.();
    onUnlock();
  };

  const isLockedOut = rateLimit.isLocked;

  return (
    <div className="min-h-screen bg-[#FAF8F4] dark:bg-[#101714] text-[#1A2620] dark:text-[#EDF2EE] flex flex-col items-center justify-center p-5 sm:p-6 pt-safe-modal">
      <div className="w-full max-w-sm bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-6 sm:p-8 text-center shadow-sm">
        <div
          className={`w-14 h-14 mx-auto rounded-2xl flex items-center justify-center mb-4 ${
            isLockedOut
              ? 'bg-rose-500/12 text-rose-600 dark:text-rose-400'
              : 'bg-[#2F6B4F]/10 text-[#2F6B4F] dark:text-[#7AC49D]'
          }`}
        >
          {isLockedOut ? (
            <Clock className="w-6 h-6" />
          ) : hasPin ? (
            <Lock className="w-6 h-6" />
          ) : (
            <ScanFace className="w-7 h-7" />
          )}
        </div>

        <h1 className="text-lg sm:text-xl font-semibold mb-1.5 leading-snug text-balance">
          {isLockedOut
            ? isEn
              ? 'PIN Input Temporarily Locked'
              : 'ล็อกการกรอกรหัสชั่วคราว'
            : isEn
            ? 'Personal Journal Locked'
            : 'สมุดบันทึกส่วนตัวถูกล็อกอยู่'}
        </h1>
        <p className="text-sm text-[#5E6B63] dark:text-[#98A69D] mb-5 leading-relaxed text-balance max-w-[280px] mx-auto">
          {isLockedOut
            ? isEn
              ? `Too many incorrect attempts. Please wait ${rateLimit.remainingLockSeconds}s before trying again.`
              : `กรอกรหัสผิดติดต่อกัน ${MAX_PIN_FAILED_ATTEMPTS} ครั้ง กรุณารออีก ${rateLimit.remainingLockSeconds} วินาที`
            : hasPin
            ? isEn
              ? 'Enter your 4-digit PIN to access your journal'
              : 'กรุณากรอกรหัส PIN 4 หลักเพื่อเข้าใช้งาน'
            : checkingEnv
            ? isEn
              ? 'Checking device biometric sensor...'
              : 'กำลังตรวจสอบระบบสแกนของอุปกรณ์...'
            : isEn
            ? 'Unlock with fingerprint or face to access your journal'
            : 'ปลดล็อกด้วยลายนิ้วมือหรือใบหน้าเพื่อเข้าใช้งาน'}
        </p>

        {isLockedOut ? (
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
              className="text-xs text-rose-600 dark:text-rose-400 bg-rose-500/8 border border-rose-500/20 rounded-xl px-3 py-2 mb-4 leading-relaxed text-balance"
            >
              {error}
            </p>
          )
        )}

        {hasPin ? (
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
                  disabled={isLockedOut || verifyingPin}
                  onClick={() => void handleDigit(d)}
                  className="h-15 sm:h-16 min-w-[64px] rounded-2xl bg-[#FAF8F4] dark:bg-white/[0.06] border border-black/6 dark:border-white/8 hover:bg-[#2F6B4F]/10 active:bg-[#2F6B4F]/20 text-2xl font-mono-num font-semibold transition-all active:scale-95 select-none disabled:opacity-40 disabled:pointer-events-none"
                >
                  {d}
                </button>
              ))}
              <button
                type="button"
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
                disabled={isLockedOut || verifyingPin}
                onClick={() => void handleDigit('0')}
                className="h-15 sm:h-16 rounded-2xl bg-[#FAF8F4] dark:bg-white/[0.06] border border-black/6 dark:border-white/8 hover:bg-[#2F6B4F]/10 active:bg-[#2F6B4F]/20 text-2xl font-mono-num font-semibold transition-all active:scale-95 select-none disabled:opacity-40 disabled:pointer-events-none"
              >
                0
              </button>
              <button
                type="button"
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

            {/* Optional Companion Biometric Button (shown below Numpad ONLY when device & browser support it) */}
            {hasBiometric && biometricSupported && (
              <div className="pt-1">
                <button
                  type="button"
                  disabled={verifyingBiometric}
                  onClick={() => void handleBiometricUnlock()}
                  className="w-full min-h-[48px] px-4 rounded-2xl border border-[#2F6B4F]/35 bg-[#2F6B4F]/8 hover:bg-[#2F6B4F]/14 text-[#2F6B4F] dark:text-[#7AC49D] text-sm font-semibold flex items-center justify-center gap-2 whitespace-nowrap transition-colors disabled:opacity-60 cursor-pointer"
                >
                  <Fingerprint className="w-4 h-4 shrink-0" />
                  <span className="whitespace-nowrap">
                    {verifyingBiometric
                      ? isEn
                        ? 'Verifying...'
                        : 'กำลังรอการสแกน...'
                      : isEn
                      ? 'Unlock with Biometrics'
                      : 'ปลดล็อกด้วยลายนิ้วมือ / ใบหน้า'}
                  </span>
                </button>
              </div>
            )}
          </>
        ) : (
          /* Fallback when legacy biometric-only lock is active without PIN */
          <div className="space-y-3">
            {biometricSupported && (
              <button
                type="button"
                disabled={verifyingBiometric || checkingEnv}
                onClick={() => void handleBiometricUnlock()}
                className="w-full min-h-[50px] px-4 rounded-2xl bg-[#2F6B4F] text-white text-sm font-medium hover:bg-[#25573F] transition-colors flex items-center justify-center gap-2 whitespace-nowrap disabled:opacity-60 cursor-pointer"
              >
                <Fingerprint className="w-4 h-4 shrink-0" />
                <span className="whitespace-nowrap">
                  {verifyingBiometric
                    ? isEn
                      ? 'Verifying...'
                      : 'กำลังรอการสแกน...'
                    : isEn
                    ? 'Unlock with Biometrics'
                    : 'ปลดล็อกด้วยลายนิ้วมือ / ใบหน้า'}
                </span>
              </button>
            )}

            {(!biometricSupported || biometricFailed || !checkingEnv) && (
              <button
                type="button"
                onClick={handleTemporaryBypass}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-black/12 dark:border-white/15 text-[#5E6B63] dark:text-[#98A69D] hover:text-[#1A2620] dark:hover:text-white text-xs font-medium flex items-center justify-center transition-colors cursor-pointer"
              >
                <span className="inline-flex items-start justify-center gap-1.5 max-w-[260px] mx-auto leading-relaxed text-balance">
                  <Unlock className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>
                    {isEn
                      ? 'Skip Lock Temporarily (Set 4-digit PIN in Settings)'
                      : 'ข้ามการล็อกชั่วคราว (ตั้ง PIN 4 หลักในหน้าตั้งค่า)'}
                  </span>
                </span>
              </button>
            )}
          </div>
        )}

        <div className="mt-5 max-w-[260px] mx-auto flex items-start justify-center gap-1.5 text-xs leading-relaxed text-balance text-[#5E6B63] dark:text-[#98A69D]">
          <ShieldCheck className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0 mt-0.5" />
          <span>
            {isEn
              ? 'Protected by SHA-256 PIN lock & 5-attempt lockout'
              : 'ปกป้องด้วยรหัส PIN แบบเข้ารหัส SHA-256 และล็อกอัตโนมัติเมื่อกรอกผิด 5 ครั้ง'}
          </span>
        </div>
      </div>
    </div>
  );
};
