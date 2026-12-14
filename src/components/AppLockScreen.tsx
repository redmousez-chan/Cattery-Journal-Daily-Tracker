import React, { useCallback, useEffect, useState } from 'react';
import {
  Lock,
  Delete,
  ShieldCheck,
  Fingerprint,
  ScanFace,
  Unlock,
} from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { isValidFourDigitPin, readStoredAppPin } from '../services/appPinStorage';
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
  expectedPin?: string;
  onUnlock: () => void;
  onBypassBiometric?: () => void;
}

/**
 * Standalone full-screen App Lock view (4-digit PIN Numpad + optional companion Biometrics).
 * Strictly calls all React Hooks unconditionally at the top of the component.
 */
export const AppLockScreen: React.FC<AppLockScreenProps> = ({
  language = 'th',
  biometricEnabled = false,
  biometricCredentialId,
  pinEnabled = false,
  expectedPin,
  onUnlock,
  onBypassBiometric,
}) => {
  const isEn = language === 'en';
  const isNativePlatform = Capacitor.isNativePlatform();
  const resolvedExpectedPin = isValidFourDigitPin(expectedPin)
    ? expectedPin
    : readStoredAppPin();
  const effectiveCredentialId =
    biometricCredentialId || (isNativePlatform ? NATIVE_BIOMETRIC_CREDENTIAL_ID : '');
  const hasBiometric = Boolean(biometricEnabled && effectiveCredentialId);
  const hasPin = Boolean(pinEnabled && resolvedExpectedPin.length === 4);

  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [verifyingBiometric, setVerifyingBiometric] = useState(false);
  const [checkingEnv, setCheckingEnv] = useState(hasBiometric);
  const [biometricSupported, setBiometricSupported] = useState<boolean>(false);
  const [biometricFailed, setBiometricFailed] = useState(false);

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

  const handleDigit = (digit: string) => {
    if (!resolvedExpectedPin || pin.length >= 4) return;
    const next = pin + digit;
    setPin(next);
    setError('');

    if (next.length === 4) {
      if (next === resolvedExpectedPin) {
        onUnlock();
        return;
      }
      setError(
        isEn
          ? 'Incorrect 4-digit PIN. Please try again.'
          : 'รหัส PIN 4 หลักไม่ถูกต้อง กรุณาลองใหม่'
      );
      window.setTimeout(() => {
        setPin('');
      }, 360);
    }
  };

  const handleTemporaryBypass = () => {
    onBypassBiometric?.();
    onUnlock();
  };

  return (
    <div className="min-h-screen bg-[#FAF8F4] dark:bg-[#101714] text-[#1A2620] dark:text-[#EDF2EE] flex flex-col items-center justify-center p-5 sm:p-6 pt-safe-modal">
      <div className="w-full max-w-sm bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-6 sm:p-8 text-center shadow-sm">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-[#2F6B4F]/10 text-[#2F6B4F] dark:text-[#7AC49D] flex items-center justify-center mb-4">
          {hasPin ? <Lock className="w-6 h-6" /> : <ScanFace className="w-7 h-7" />}
        </div>

        <h1 className="text-lg sm:text-xl font-semibold mb-1.5 leading-snug text-balance">
          {isEn ? 'Personal Journal Locked' : 'สมุดบันทึกส่วนตัวถูกล็อกอยู่'}
        </h1>
        <p className="text-sm text-[#5E6B63] dark:text-[#98A69D] mb-5 leading-relaxed text-balance max-w-[280px] mx-auto">
          {hasPin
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

        {error && (
          <p className="text-xs text-rose-600 dark:text-rose-400 bg-rose-500/8 border border-rose-500/20 rounded-xl px-3 py-2 mb-4 leading-relaxed text-balance">
            {error}
          </p>
        )}

        {hasPin ? (
          <>
            {/* 4-Digit PIN Indicator Dots */}
            <div className="flex items-center justify-center gap-4 mb-6 h-8" aria-label="PIN input status">
              {[0, 1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className={`w-4 h-4 rounded-full transition-all duration-150 ${
                    idx < pin.length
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
                  onClick={() => handleDigit(d)}
                  className="h-15 sm:h-16 min-w-[64px] rounded-2xl bg-[#FAF8F4] dark:bg-white/[0.06] border border-black/6 dark:border-white/8 hover:bg-[#2F6B4F]/10 active:bg-[#2F6B4F]/20 text-2xl font-mono-num font-semibold transition-all active:scale-95 select-none"
                >
                  {d}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setPin('');
                  setError('');
                }}
                className="h-15 sm:h-16 rounded-2xl text-xs sm:text-sm font-medium text-[#5E6B63] dark:text-[#98A69D] hover:bg-black/5 dark:hover:bg-white/5 active:scale-95 transition-all"
              >
                {isEn ? 'Clear' : 'ล้าง'}
              </button>
              <button
                type="button"
                onClick={() => handleDigit('0')}
                className="h-15 sm:h-16 rounded-2xl bg-[#FAF8F4] dark:bg-white/[0.06] border border-black/6 dark:border-white/8 hover:bg-[#2F6B4F]/10 active:bg-[#2F6B4F]/20 text-2xl font-mono-num font-semibold transition-all active:scale-95 select-none"
              >
                0
              </button>
              <button
                type="button"
                onClick={() => {
                  setPin((p) => p.slice(0, -1));
                  setError('');
                }}
                aria-label={isEn ? 'Delete digit' : 'ลบรหัส'}
                className="h-15 sm:h-16 rounded-2xl flex items-center justify-center text-[#5E6B63] dark:text-[#98A69D] hover:bg-black/5 dark:hover:bg-white/5 active:scale-95 transition-all"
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
                  className="w-full min-h-[48px] px-5 rounded-2xl border border-[#2F6B4F]/35 bg-[#2F6B4F]/8 hover:bg-[#2F6B4F]/14 text-[#2F6B4F] dark:text-[#7AC49D] text-sm font-semibold flex items-center justify-center gap-2 whitespace-nowrap transition-colors disabled:opacity-60 cursor-pointer"
                >
                  <Fingerprint className="w-4.5 h-4.5 shrink-0" />
                  <span className="whitespace-nowrap">
                    {verifyingBiometric
                      ? isEn
                        ? 'Waiting for verification...'
                        : 'กำลังรอการสแกนจากอุปกรณ์...'
                      : isEn
                      ? 'Unlock with Fingerprint / Face'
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
                className="w-full min-h-[52px] px-5 rounded-2xl bg-[#2F6B4F] text-white text-sm font-medium hover:bg-[#25573F] transition-colors flex items-center justify-center gap-2 whitespace-nowrap disabled:opacity-60 cursor-pointer"
              >
                <Fingerprint className="w-5 h-5 shrink-0" />
                <span className="whitespace-nowrap">
                  {verifyingBiometric
                    ? isEn
                      ? 'Waiting for verification...'
                      : 'กำลังรอการสแกนจากอุปกรณ์...'
                    : isEn
                    ? 'Unlock with Fingerprint / Face'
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
              ? 'Lock personal journal with a 4-digit PIN'
              : 'ล็อกสมุดบันทึกส่วนตัวด้วยรหัส PIN 4 หลัก'}
          </span>
        </div>
      </div>
    </div>
  );
};
