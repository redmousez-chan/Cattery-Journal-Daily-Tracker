import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Lock,
  Delete,
  ShieldCheck,
  Fingerprint,
  ScanFace,
  KeyRound,
  Unlock,
} from 'lucide-react';
import { hashPin } from '../services/privacyCrypto';
import {
  getBiometricEnvironmentStatus,
  verifyDeviceBiometric,
} from '../services/biometricLock';

interface PinLockScreenProps {
  biometricEnabled?: boolean;
  biometricCredentialId?: string;
  pinEnabled?: boolean;
  expectedHash?: string;
  onUnlock: () => void;
  onBypassBiometric?: () => void;
}

export const PinLockScreen: React.FC<PinLockScreenProps> = ({
  biometricEnabled = false,
  biometricCredentialId,
  pinEnabled = false,
  expectedHash,
  onUnlock,
  onBypassBiometric,
}) => {
  const hasBiometric = Boolean(biometricEnabled && biometricCredentialId);
  const hasPin = Boolean(pinEnabled && expectedHash);

  const [mode, setMode] = useState<'biometric' | 'pin'>(
    hasBiometric ? 'biometric' : 'pin'
  );
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [checkingEnv, setCheckingEnv] = useState(hasBiometric);
  const [biometricSupported, setBiometricSupported] = useState<boolean>(hasBiometric);
  const [isRestrictedEnv, setIsRestrictedEnv] = useState(false);
  const [biometricFailed, setBiometricFailed] = useState(false);

  // Prevent infinite auto-trigger loop on mobile browsers / Standalone PWA / WebView
  const hasAutoPromptedRef = useRef(false);

  const handleBiometricUnlock = useCallback(async () => {
    if (!biometricCredentialId) return;
    setVerifying(true);
    setError('');
    try {
      const ok = await verifyDeviceBiometric(biometricCredentialId);
      if (ok) {
        onUnlock();
      } else {
        setBiometricFailed(true);
        setError('ไม่สามารถยืนยันตัวตนด้วยอุปกรณ์ได้ กรุณาใช้รหัส PIN หรือข้ามการล็อกชั่วคราว');
      }
    } catch (err: unknown) {
      setBiometricFailed(true);
      const message =
        err instanceof Error && err.message
          ? err.message
          : 'ไม่สามารถยืนยันตัวตนด้วยอุปกรณ์ได้ กรุณาใช้รหัส PIN หรือข้ามการล็อกชั่วคราว';
      setError(message);
    } finally {
      setVerifying(false);
    }
  }, [biometricCredentialId, onUnlock]);

  // Verify WebAuthn platform authenticator support BEFORE prompting to avoid lock loops
  useEffect(() => {
    if (!hasBiometric) {
      setCheckingEnv(false);
      return;
    }

    let cancelled = false;
    const inspectEnvironment = async () => {
      const status = await getBiometricEnvironmentStatus();
      if (cancelled) return;

      const restricted = status.inWebView || status.inAppBrowser || status.isStandalone;
      setBiometricSupported(status.supported);
      setIsRestrictedEnv(restricted);
      setCheckingEnv(false);

      // Unsupported browser / WebView / In-App Browser -> never trap user in WebAuthn loop
      if (!status.supported) {
        if (hasPin) {
          setMode('pin');
          setError(
            'อุปกรณ์หรือโหมดแอปนี้ไม่รองรับการสแกนลายนิ้วมือ/ใบหน้า เปลี่ยนเป็นกรอกรหัส PIN แทนค่ะ'
          );
        } else {
          // No PIN configured and WebAuthn unsupported -> auto-bypass lock safely
          onBypassBiometric?.();
          onUnlock();
        }
        return;
      }

      // In Standalone PWA / mobile web, wait for manual button tap instead of auto-looping,
      // or trigger at most ONCE in normal browser mode.
      if (!status.isStandalone && !hasAutoPromptedRef.current && mode === 'biometric') {
        hasAutoPromptedRef.current = true;
        void handleBiometricUnlock();
      }
    };

    void inspectEnvironment();
    return () => {
      cancelled = true;
    };
  }, [hasBiometric, hasPin, mode, handleBiometricUnlock, onBypassBiometric, onUnlock]);

  const handleDigit = async (digit: string) => {
    if (!expectedHash || pin.length >= 6) return;
    const next = pin + digit;
    setPin(next);
    setError('');

    if (next.length >= 4) {
      try {
        const hashed = await hashPin(next);
        if (hashed === expectedHash) {
          onUnlock();
        } else if (next.length === 6) {
          setError('รหัส PIN ไม่ถูกต้อง กรุณาลองใหม่');
          setTimeout(() => setPin(''), 300);
        }
      } catch {
        setError('เบราว์เซอร์นี้ไม่รองรับการเข้ารหัส PIN กรุณากดข้ามการล็อกชั่วคราว');
      }
    }
  };

  const handlePinSubmit = async () => {
    if (!expectedHash) return;
    if (pin.length < 4) {
      setError('กรุณาใส่รหัสอย่างน้อย 4 หลัก');
      return;
    }
    try {
      const hashed = await hashPin(pin);
      if (hashed === expectedHash) {
        onUnlock();
      } else {
        setError('รหัส PIN ไม่ถูกต้อง');
        setPin('');
      }
    } catch {
      setError('เบราว์เซอร์นี้ไม่รองรับการเข้ารหัส PIN กรุณากดข้ามการล็อกชั่วคราว');
    }
  };

  const handleTemporaryBypass = () => {
    onBypassBiometric?.();
    onUnlock();
  };

  const isMobileDevice =
    typeof navigator !== 'undefined' &&
    /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');

  const showBypassOption =
    mode === 'biometric' &&
    (!biometricSupported || isRestrictedEnv || isMobileDevice || biometricFailed || !hasPin);

  return (
    <div className="min-h-screen bg-[#FAF8F4] dark:bg-[#101714] text-[#1A2620] dark:text-[#EDF2EE] flex flex-col items-center justify-center p-6">
      <div className="w-full max-w-sm bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-7 sm:p-8 text-center shadow-sm">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-[#2F6B4F]/10 text-[#2F6B4F] dark:text-[#7AC49D] flex items-center justify-center mb-4">
          {mode === 'biometric' ? (
            <ScanFace className="w-7 h-7" />
          ) : (
            <Lock className="w-6 h-6" />
          )}
        </div>
        <h1 className="text-xl font-semibold mb-1">สมุดบันทึกส่วนตัวถูกล็อกอยู่</h1>
        <p className="text-sm text-[#5E6B63] dark:text-[#98A69D] mb-5 leading-relaxed">
          {mode === 'biometric'
            ? checkingEnv
              ? 'กำลังตรวจสอบความพร้อมของระบบยืนยันตัวตนบนอุปกรณ์...'
              : 'ปลดล็อกด้วยใบหน้า ลายนิ้วมือ หรือเลือกใช้รหัส PIN ในแอป'
            : 'กรุณาใส่รหัส PIN ในแอปเพื่อเข้าถึงสมุดบันทึก'}
        </p>

        {error && (
          <p className="text-xs text-rose-600 dark:text-rose-400 bg-rose-500/8 border border-rose-500/20 rounded-xl px-3 py-2 mb-4 leading-relaxed">
            {error}
          </p>
        )}

        {mode === 'biometric' && hasBiometric ? (
          <div className="space-y-2.5">
            {biometricSupported && (
              <button
                type="button"
                disabled={verifying || checkingEnv}
                onClick={() => void handleBiometricUnlock()}
                className="w-full min-h-[52px] px-4 rounded-2xl bg-[#2F6B4F] text-white text-sm font-medium hover:bg-[#25573F] transition-colors flex items-center justify-center gap-2.5 disabled:opacity-60"
              >
                <Fingerprint className="w-5 h-5 shrink-0" />
                <span>
                  {verifying
                    ? 'กำลังรอการยืนยันจากอุปกรณ์...'
                    : 'ปลดล็อกด้วยใบหน้า / ลายนิ้วมือ'}
                </span>
              </button>
            )}

            {hasPin && (
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setMode('pin');
                }}
                className="w-full min-h-[46px] px-4 rounded-xl border border-[#2F6B4F]/35 bg-[#2F6B4F]/8 text-[#2F6B4F] dark:text-[#7AC49D] text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-[#2F6B4F]/14 transition-colors"
              >
                <KeyRound className="w-4 h-4 shrink-0" />
                <span>ปลดล็อกด้วยรหัส PIN ในแอป</span>
              </button>
            )}

            {showBypassOption && (
              <button
                type="button"
                onClick={handleTemporaryBypass}
                className="w-full min-h-[44px] px-4 rounded-xl border border-black/12 dark:border-white/15 text-[#5E6B63] dark:text-[#98A69D] hover:text-[#1A2620] dark:hover:text-white hover:border-[#2F6B4F]/40 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors"
              >
                <Unlock className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {hasPin
                    ? 'ข้ามการล็อกชั่วคราว (เข้าแอปเลย)'
                    : 'ข้ามการล็อกชั่วคราว / เข้าแอปโดยไม่สแกน'}
                </span>
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="flex items-center justify-center gap-3 mb-4 h-8">
              {[0, 1, 2, 3, 4, 5].map((idx) => (
                <div
                  key={idx}
                  className={`w-3.5 h-3.5 rounded-full transition-colors ${
                    idx < pin.length
                      ? 'bg-[#2F6B4F] dark:bg-[#7AC49D]'
                      : 'bg-black/10 dark:bg-white/15'
                  }`}
                />
              ))}
            </div>

            <div className="grid grid-cols-3 gap-3 max-w-[240px] mx-auto mb-5">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => void handleDigit(d)}
                  className="h-12 min-w-[44px] rounded-2xl bg-[#FAF8F4] dark:bg-white/5 hover:bg-[#2F6B4F]/10 text-lg font-mono-num font-medium transition-colors active:scale-95"
                >
                  {d}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setPin('')}
                className="h-12 rounded-2xl text-xs font-medium text-[#5E6B63] dark:text-[#98A69D] hover:bg-black/5 dark:hover:bg-white/5"
              >
                ล้าง
              </button>
              <button
                type="button"
                onClick={() => void handleDigit('0')}
                className="h-12 rounded-2xl bg-[#FAF8F4] dark:bg-white/5 hover:bg-[#2F6B4F]/10 text-lg font-mono-num font-medium transition-colors active:scale-95"
              >
                0
              </button>
              <button
                type="button"
                onClick={() => setPin((p) => p.slice(0, -1))}
                aria-label="ลบรหัส"
                className="h-12 rounded-2xl flex items-center justify-center text-[#5E6B63] dark:text-[#98A69D] hover:bg-black/5 dark:hover:bg-white/5"
              >
                <Delete className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => void handlePinSubmit()}
                className="w-full h-11 rounded-xl bg-[#2F6B4F] text-white text-sm font-medium hover:bg-[#25573F] transition-colors"
              >
                ปลดล็อกสมุดบันทึก
              </button>

              {hasBiometric && biometricSupported && (
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setMode('biometric');
                  }}
                  className="w-full min-h-[42px] rounded-xl border border-black/12 dark:border-white/15 text-xs font-medium flex items-center justify-center gap-1.5"
                >
                  <Fingerprint className="w-4 h-4" />
                  <span>กลับไปใช้สแกนใบหน้า / ลายนิ้วมือ</span>
                </button>
              )}

              {(!hasPin || (typeof crypto === 'undefined' || !crypto.subtle)) && (
                <button
                  type="button"
                  onClick={handleTemporaryBypass}
                  className="w-full min-h-[42px] rounded-xl border border-black/12 dark:border-white/15 text-xs font-medium text-[#5E6B63] dark:text-[#98A69D] flex items-center justify-center gap-1.5"
                >
                  <Unlock className="w-3.5 h-3.5" />
                  <span>ข้ามการล็อกชั่วคราว</span>
                </button>
              )}
            </div>
          </>
        )}

        <div className="mt-5 flex items-center justify-center gap-1.5 text-xs text-[#5E6B63] dark:text-[#98A69D]">
          <ShieldCheck className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D]" />
          <span>ข้อมูลทั้งหมดเก็บอย่างปลอดภัยบนอุปกรณ์ของคุณ</span>
        </div>
      </div>
    </div>
  );
};
