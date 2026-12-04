import React, { useEffect, useState } from 'react';
import { ArrowLeft, Delete, KeyRound, ShieldCheck, X } from 'lucide-react';
import { hashPin } from '../services/privacyCrypto';

interface PinSetupModalProps {
  isOpen: boolean;
  isChanging?: boolean;
  isEn?: boolean;
  onClose: () => void;
  onConfirmHash: (pinHash: string) => void;
}

/**
 * 100% standalone 2-step 4-digit PIN Numpad setup dialog.
 * Never imports or calls any WebAuthn / Biometric / navigator.credentials APIs.
 */
export const PinSetupModal: React.FC<PinSetupModalProps> = ({
  isOpen,
  isChanging = false,
  isEn = false,
  onClose,
  onConfirmHash,
}) => {
  const [step, setStep] = useState<'enter' | 'confirm'>('enter');
  const [firstPin, setFirstPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setStep('enter');
    setFirstPin('');
    setConfirmPin('');
    setError('');
    setSaving(false);
  }, [isOpen]);

  if (!isOpen) return null;

  const activeValue = step === 'enter' ? firstPin : confirmPin;

  const handleDigitPress = async (digit: string) => {
    if (saving) return;
    setError('');

    if (step === 'enter') {
      if (firstPin.length >= 4) return;
      const next = firstPin + digit;
      setFirstPin(next);
      if (next.length === 4) {
        window.setTimeout(() => {
          setStep('confirm');
          setConfirmPin('');
        }, 120);
      }
      return;
    }

    if (confirmPin.length >= 4) return;
    const nextConfirm = confirmPin + digit;
    setConfirmPin(nextConfirm);

    if (nextConfirm.length === 4) {
      if (nextConfirm !== firstPin) {
        setError(
          isEn
            ? 'PIN codes do not match. Please enter your 4-digit PIN again.'
            : 'รหัส PIN ทั้ง 2 ครั้งไม่ตรงกัน กรุณากดยืนยันรหัส 4 หลักใหม่อีกครั้ง'
        );
        window.setTimeout(() => {
          setConfirmPin('');
        }, 380);
        return;
      }

      setSaving(true);
      try {
        const hashed = await hashPin(nextConfirm);
        onConfirmHash(hashed);
        onClose();
      } catch {
        setError(
          isEn
            ? 'Could not save PIN right now. Please try again.'
            : 'ไม่สามารถบันทึกรหัส PIN ได้ชั่วคราว กรุณาลองใหม่อีกครั้ง'
        );
        setConfirmPin('');
      } finally {
        setSaving(false);
      }
    }
  };

  const handleClear = () => {
    if (saving) return;
    setError('');
    if (step === 'enter') {
      setFirstPin('');
    } else {
      setConfirmPin('');
    }
  };

  const handleBackspace = () => {
    if (saving) return;
    setError('');
    if (step === 'enter') {
      setFirstPin((p) => p.slice(0, -1));
    } else {
      setConfirmPin((p) => p.slice(0, -1));
    }
  };

  const handleBackToFirstStep = () => {
    if (saving) return;
    setStep('enter');
    setFirstPin('');
    setConfirmPin('');
    setError('');
  };

  return (
    <div
      className="fixed inset-0 z-[120] bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? 'Set 4-Digit App PIN' : 'ตั้งรหัส PIN 4 หลัก'}
    >
      <div className="w-full max-w-sm bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/15 rounded-3xl p-6 sm:p-7 text-center shadow-2xl relative">
        <button
          type="button"
          onClick={onClose}
          disabled={saving}
          aria-label={isEn ? 'Close' : 'ปิดหน้าต่าง'}
          className="absolute top-4 right-4 w-9 h-9 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 text-[#5E6B63] dark:text-[#98A69D] flex items-center justify-center transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        {step === 'confirm' && (
          <button
            type="button"
            onClick={handleBackToFirstStep}
            disabled={saving}
            aria-label={isEn ? 'Back' : 'ย้อนกลับ'}
            className="absolute top-4 left-4 w-9 h-9 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 text-[#5E6B63] dark:text-[#98A69D] flex items-center justify-center transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
        )}

        <div className="w-12 h-12 mx-auto rounded-2xl bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D] flex items-center justify-center mb-3.5">
          <KeyRound className="w-6 h-6" />
        </div>

        <div className="text-[11px] font-semibold uppercase tracking-wider text-[#2F6B4F] dark:text-[#7AC49D] mb-1">
          {step === 'enter'
            ? isEn
              ? 'Step 1 of 2'
              : 'ขั้นตอนที่ 1 / 2'
            : isEn
            ? 'Step 2 of 2'
            : 'ขั้นตอนที่ 2 / 2'}
        </div>

        <h3 className="text-lg font-semibold text-[#1A2620] dark:text-white mb-1">
          {step === 'enter'
            ? isChanging
              ? isEn
                ? 'Enter New 4-Digit PIN'
                : 'ตั้งรหัส PIN 4 หลักใหม่'
              : isEn
              ? 'Set 4-Digit App PIN'
              : 'ตั้งรหัส PIN 4 หลัก'
            : isEn
            ? 'Confirm Your 4-Digit PIN'
            : 'ยืนยันรหัส PIN 4 หลักอีกครั้ง'}
        </h3>

        <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] mb-5 leading-relaxed">
          {step === 'enter'
            ? isEn
              ? 'Tap 4 digits to lock your journal on phones & tablets.'
              : 'กดตัวเลข 4 หลักที่ต้องการใช้สำหรับปลดล็อกสมุดบันทึก'
            : isEn
            ? 'Enter the same 4 digits again to confirm and save.'
            : 'กดรหัส 4 หลักเดิมซ้ำอีกครั้งเพื่อยืนยันและเปิดใช้งานทันที'}
        </p>

        {error && (
          <p className="text-xs text-rose-600 dark:text-rose-400 bg-rose-500/8 border border-rose-500/20 rounded-xl px-3 py-2 mb-4 leading-relaxed">
            {error}
          </p>
        )}

        {/* 4 PIN indicator dots */}
        <div className="flex items-center justify-center gap-4 mb-6 h-7" aria-label="PIN digits">
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className={`w-4 h-4 rounded-full transition-all duration-150 ${
                idx < activeValue.length
                  ? 'bg-[#2F6B4F] dark:bg-[#7AC49D] scale-110'
                  : 'bg-black/12 dark:bg-white/15'
              }`}
            />
          ))}
        </div>

        {/* Large tactile Numpad */}
        <div className="grid grid-cols-3 gap-3 max-w-[264px] mx-auto mb-4">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
            <button
              key={digit}
              type="button"
              disabled={saving}
              onClick={() => void handleDigitPress(digit)}
              className="h-14 sm:h-15 min-w-[60px] rounded-2xl bg-[#FAF8F4] dark:bg-white/[0.06] border border-black/6 dark:border-white/10 hover:bg-[#2F6B4F]/10 active:bg-[#2F6B4F]/20 text-2xl font-mono-num font-semibold text-[#1A2620] dark:text-white transition-all active:scale-95 select-none disabled:opacity-50"
            >
              {digit}
            </button>
          ))}
          <button
            type="button"
            disabled={saving}
            onClick={handleClear}
            className="h-14 sm:h-15 rounded-2xl text-xs sm:text-sm font-medium text-[#5E6B63] dark:text-[#98A69D] hover:bg-black/5 dark:hover:bg-white/5 active:scale-95 transition-all"
          >
            {isEn ? 'Clear' : 'ล้าง'}
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleDigitPress('0')}
            className="h-14 sm:h-15 rounded-2xl bg-[#FAF8F4] dark:bg-white/[0.06] border border-black/6 dark:border-white/10 hover:bg-[#2F6B4F]/10 active:bg-[#2F6B4F]/20 text-2xl font-mono-num font-semibold text-[#1A2620] dark:text-white transition-all active:scale-95 select-none disabled:opacity-50"
          >
            0
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleBackspace}
            aria-label={isEn ? 'Delete digit' : 'ลบตัวเลข'}
            className="h-14 sm:h-15 rounded-2xl flex items-center justify-center text-[#5E6B63] dark:text-[#98A69D] hover:bg-black/5 dark:hover:bg-white/5 active:scale-95 transition-all"
          >
            <Delete className="w-6 h-6" />
          </button>
        </div>

        <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
          <ShieldCheck className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
          <span>
            {saving
              ? isEn
                ? 'Encrypting & saving PIN...'
                : 'กำลังเข้ารหัสและบันทึก PIN...'
              : isEn
              ? 'Stored securely as an encrypted SHA-256 hash'
              : 'บันทึกแบบเข้ารหัสปลอดภัยทั้งในเครื่องและคลาวด์'}
          </span>
        </div>
      </div>
    </div>
  );
};
