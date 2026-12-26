import React, { useEffect, useState } from 'react';
import { Download, Smartphone, WifiOff, X, Check } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';
import type { AppLanguage } from '../types/journal';

interface PWAInstallButtonProps {
  language?: AppLanguage;
  compact?: boolean;
  alwaysShowGuide?: boolean;
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  language = 'th',
  compact = false,
  alwaysShowGuide = false,
  className = '',
}) => {
  const { canInstallNative, canInstall, isInstalled, isIOS, promptInstall } = usePWAInstall();
  const [showManualGuide, setShowManualGuide] = useState(false);
  const isEn = language === 'en';

  useEffect(() => {
    if (!showManualGuide) return;
    const handleCloseTopmost = (e: Event) => {
      if (e.defaultPrevented) return;
      e.preventDefault();
      setShowManualGuide(false);
    };
    window.addEventListener('cattery:close-topmost-modal', handleCloseTopmost);
    return () => window.removeEventListener('cattery:close-topmost-modal', handleCloseTopmost);
  }, [showManualGuide]);

  if (isInstalled && !alwaysShowGuide) return null;
  if (!canInstall && !alwaysShowGuide) return null;

  const handleClick = async () => {
    if (canInstallNative) {
      const outcome = await promptInstall();
      if (outcome === 'unavailable') {
        setShowManualGuide(true);
      }
      return;
    }
    setShowManualGuide(true);
  };

  if (isInstalled && alwaysShowGuide) {
    return (
      <div className="inline-flex items-center gap-2 rounded-xl border border-[#2F6B4F]/25 bg-[#EAF3EE] dark:bg-[#193024] px-3.5 py-2 text-xs font-semibold text-[#2F6B4F] dark:text-[#86CEA6]">
        <Check className="w-4 h-4" />
        {isEn ? 'App Installed on This Device' : 'ติดตั้งแอปลงอุปกรณ์นี้เรียบร้อยแล้ว'}
      </div>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`inline-flex items-center justify-center gap-1.5 rounded-xl font-semibold transition-colors cursor-pointer shrink-0 ${
          compact
            ? 'h-9 px-2.5 text-xs whitespace-nowrap border border-[#2F6B4F]/30 bg-[#EAF3EE] dark:bg-[#193024] text-[#2F6B4F] dark:text-[#8AD0AA] hover:bg-[#DCECE4]'
            : 'min-h-[44px] px-4 py-2.5 text-xs bg-[#2F6B4F] text-white hover:bg-[#25573F]'
        } ${className}`}
        title={isEn ? 'Install App on Phone / Desktop' : 'ติดตั้งแอปลงมือถือ / คอมพิวเตอร์'}
      >
        {compact ? <Download className="w-3.5 h-3.5 shrink-0" /> : <Smartphone className="w-4 h-4 shrink-0" />}
        <span>
          {compact
            ? isEn
              ? 'Install'
              : 'ติดตั้งแอป'
            : isEn
            ? 'Install App on Home Screen'
            : 'ติดตั้งแอปลงหน้าจอมือถือ (เหมือนแอปจริง)'}
        </span>
      </button>

      {showManualGuide && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 overflow-y-auto"
          onClick={() => setShowManualGuide(false)}
        >
          <div
            className="my-auto w-full max-w-sm max-h-[85dvh] overflow-y-auto overscroll-contain pb-safe rounded-2xl border border-[#E5E0D5] dark:border-[#24322B] bg-[#FAF8F4] dark:bg-[#111A16] p-5 shadow-2xl space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-1 min-w-0">
                <Smartphone className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                <h3 className="text-sm font-bold text-[#1A2620] dark:text-[#EFF3F0] break-words">
                  {isEn ? 'Install Cattery Journal' : 'วิธีติดตั้ง Cattery Journal ลงมือถือ'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowManualGuide(false)}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-[#78887F] hover:bg-[#F2EFE8] dark:hover:bg-[#1A2620] shrink-0"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="list-decimal list-inside space-y-2 text-xs text-[#44524B] dark:text-[#BAC8C0] leading-relaxed">
                <li>
                  {isEn
                    ? 'Open this app in Safari on your iPhone/iPad.'
                    : 'เปิดลิงก์แอปนี้ในเบราว์เซอร์ Safari'}
                </li>
                <li>
                  {isEn
                    ? 'Tap the Share button (square with up arrow) at the bottom.'
                    : 'แตะปุ่ม แชร์ (Share) ที่แถบด้านล่างหน้าจอ'}
                </li>
                <li>
                  {isEn
                    ? 'Select "Add to Home Screen" and tap "Add".'
                    : 'เลือก "เพิ่มไปยังหน้าจอโฮม" (Add to Home Screen) แล้วแตะ "เพิ่ม"'}
                </li>
              </ol>
            ) : (
              <ol className="list-decimal list-inside space-y-2 text-xs text-[#44524B] dark:text-[#BAC8C0] leading-relaxed">
                <li>
                  {isEn
                    ? 'Open the Shared App URL in Chrome on Android.'
                    : 'เปิดลิงก์แอป (Shared App URL) ใน Chrome บนมือถือ Android'}
                </li>
                <li>
                  {isEn
                    ? 'Tap the 3-dot menu (⋮) in the top right corner.'
                    : 'แตะเมนู 3 จุด (⋮) มุมขวาบนของ Chrome'}
                </li>
                <li>
                  {isEn
                    ? 'Tap "Install app" or "Add to Home screen" to run full-screen offline.'
                    : 'เลือก "ติดตั้งแอป" (Install app) เพื่อเปิดใช้งานเต็มจอแบบออฟไลน์ได้ทันที'}
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowManualGuide(false)}
              className="w-full min-h-[42px] rounded-xl bg-[#2F6B4F] text-white text-xs font-semibold hover:bg-[#25573F]"
            >
              {isEn ? 'Got it' : 'เข้าใจแล้ว'}
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC<{
  language?: AppLanguage;
  hasPendingCloudSync?: boolean;
}> = ({ language = 'th', hasPendingCloudSync = false }) => {
  const isOnline = useOnlineStatus();
  const [justReconnected, setJustReconnected] = React.useState(false);
  const wasOfflineRef = React.useRef(false);

  React.useEffect(() => {
    if (!isOnline) {
      wasOfflineRef.current = true;
      setJustReconnected(false);
    } else if (wasOfflineRef.current) {
      wasOfflineRef.current = false;
      setJustReconnected(true);
      const timer = window.setTimeout(() => setJustReconnected(false), 3800);
      return () => window.clearTimeout(timer);
    }
  }, [isOnline]);

  const isEn = language === 'en';

  if (!isOnline) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="fixed bottom-20 lg:bottom-4 left-1/2 -translate-x-1/2 z-[65] flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-950/90 text-amber-100 px-3.5 py-2 text-xs font-medium shadow-lg backdrop-blur-md max-w-[92vw]"
      >
        <WifiOff className="w-3.5 h-3.5 shrink-0 text-amber-300" />
        <span className="truncate">
          {isEn
            ? 'Offline mode — Saved locally & will sync when back online'
            : 'โหมดออฟไลน์ — บันทึกในเครื่องตามปกติ และจะซิงก์เมื่อกลับมาออนไลน์'}
        </span>
      </div>
    );
  }

  if (justReconnected) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="fixed bottom-20 lg:bottom-4 left-1/2 -translate-x-1/2 z-[65] flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-[#1B4230]/95 text-emerald-50 px-3.5 py-2 text-xs font-medium shadow-lg backdrop-blur-md max-w-[92vw]"
      >
        <Check className="w-3.5 h-3.5 shrink-0 text-emerald-300" />
        <span className="truncate">
          {hasPendingCloudSync
            ? isEn
              ? 'Back online — Syncing your journal to Cloud...'
              : 'กลับมาออนไลน์แล้ว — กำลังซิงก์ข้อมูลขึ้น Cloud...'
            : isEn
            ? 'Back online — Ready to sync'
            : 'กลับมาออนไลน์แล้ว — พร้อมใช้งานและซิงก์ข้อมูล'}
        </span>
      </div>
    );
  }

  return null;
};
