import React, { useState } from 'react';
import {
  BarChart3,
  Cat,
  Check,
  Crown,
  Home,
  Loader2,
  RotateCcw,
  Sparkles,
  Target,
  X,
} from 'lucide-react';
import type { AppLanguage } from '../types/journal';
import {
  FREE_MAX_GOALS,
  FREE_MAX_STARTER_CATS,
  PRO_PRICE_THB,
  PRO_PRICE_USD,
  type ProPaywallReason,
} from '../services/proEntitlement';

interface CatteryProModalProps {
  isOpen: boolean;
  reason: ProPaywallReason;
  isPro: boolean;
  language: AppLanguage;
  onClose: () => void;
  onPurchasePro: () => Promise<boolean>;
  onRestorePro: () => Promise<{ restored: boolean; messageTh: string; messageEn: string }>;
}

interface ReasonCopy {
  titleTh: string;
  titleEn: string;
  descTh: string;
  descEn: string;
}

const REASON_COPY: Record<ProPaywallReason, ReasonCopy> = {
  goals: {
    titleTh: `สร้างเป้าหมายเกิน ${FREE_MAX_GOALS} รายการด้วย Cattery Pro`,
    titleEn: `Go beyond ${FREE_MAX_GOALS} goals with Cattery Pro`,
    descTh: `เวอร์ชันฟรีดูแลได้สูงสุด ${FREE_MAX_GOALS} เป้าหมาย อัปเกรดครั้งเดียวเพื่อสร้างเป้าหมายได้ไม่จำกัดครบทั้ง 6 ด้านของชีวิต`,
    descEn: `Free includes up to ${FREE_MAX_GOALS} active goals. Upgrade once to create unlimited goals across all 6 life dimensions.`,
  },
  rooms: {
    titleTh: 'ปลดล็อกบ้านแมวครบทั้ง 4 ห้อง',
    titleEn: 'Unlock all 4 Cat House rooms',
    descTh: 'เวอร์ชันฟรีเปิดให้ตกแต่งห้องนั่งเล่นได้เต็มที่ อัปเกรด Cattery Pro เพื่อเปิดห้องนอน สวนส่วนตัว และห้องทำงานให้น้องแมววิ่งเล่น',
    descEn: 'Free includes the Living Room. Upgrade to Cattery Pro to open the Bedroom, Private Garden, and Study Room for your cats.',
  },
  cats: {
    titleTh: 'สะสมน้องแมวไม่จำกัด & น้องแมวลับทุกตัว',
    titleEn: 'Collect unlimited cats & all Secret Cats',
    descTh: `เวอร์ชันฟรีเลี้ยงน้องแมวเริ่มต้นได้สูงสุด ${FREE_MAX_STARTER_CATS} ตัว อัปเกรดครั้งเดียวเพื่อสะสมน้องแมวได้ไม่จำกัดและปลดล็อกน้องแมวลับหายากครบทุกสายพันธุ์`,
    descEn: `Free includes up to ${FREE_MAX_STARTER_CATS} starter cats. Upgrade once for unlimited companions and all rare Secret Cats.`,
  },
  insights: {
    titleTh: 'ดูรายงานเชิงลึก 30 วัน / รายปี & กราฟสมดุลชีวิต 6 ด้าน',
    titleEn: 'Unlock 30-day / yearly analytics & 6-dimension balance',
    descTh: 'เจาะลึกพัฒนาการย้อนหลังทุกช่วงเวลา พร้อมกราฟสมดุลชีวิต 6 ด้าน และการส่งออกรายงานเป็นไฟล์ PDF / CSV',
    descEn: 'Explore 30-day, monthly, and all-time trends alongside the 6-dimension life balance radar and PDF / CSV export.',
  },
  export: {
    titleTh: 'ส่งออกรายงาน PDF และ CSV แบบไม่จำกัด',
    titleEn: 'Export reports to PDF & CSV',
    descTh: 'บันทึกสถิติรายเดือนและข้อมูลสุขภาพเป็นไฟล์ CSV (Excel) หรือพิมพ์สรุปรายงาน PDF เก็บไว้ดูย้อนหลังหรือนำไปพบแพทย์ได้ทันที',
    descEn: 'Export your journal history and health summaries to CSV (Excel) or print-ready PDF reports anytime.',
  },
  general: {
    titleTh: 'ปลดล็อกศักยภาพเต็มรูปแบบของ Cattery Journal',
    titleEn: 'Unlock the full Cattery Journal experience',
    descTh: 'จ่ายครั้งเดียว ใช้ได้ตลอดชีพ ไม่มีค่าบริการรายเดือน พร้อมดูแลทั้งเป้าหมาย ชีวิตประจำวัน และบ้านแมวอบอุ่นของคุณ',
    descEn: 'One-time purchase for lifetime access with zero recurring fees across goals, deep analytics, and your complete Cat House.',
  },
};

export const CatteryProModal: React.FC<CatteryProModalProps> = ({
  isOpen,
  reason,
  isPro,
  language,
  onClose,
  onPurchasePro,
  onRestorePro,
}) => {
  const isEn = language === 'en';
  const [busyAction, setBusyAction] = useState<'purchase' | 'restore' | null>(null);
  const [statusFeedback, setStatusFeedback] = useState<{
    kind: 'success' | 'info';
    text: string;
  } | null>(null);

  if (!isOpen) return null;

  const copy = REASON_COPY[reason] || REASON_COPY.general;

  const benefits = [
    {
      id: 'goals',
      icon: Target,
      titleTh: 'สร้างเป้าหมายได้ไม่จำกัด',
      titleEn: 'Unlimited personal goals',
      subTh: `เวอร์ชันฟรี ${FREE_MAX_GOALS} เป้าหมาย • Pro ไม่จำกัดจำนวน`,
      subEn: `Free: ${FREE_MAX_GOALS} goals • Pro: Unlimited`,
      highlight: reason === 'goals',
    },
    {
      id: 'rooms',
      icon: Home,
      titleTh: 'เปิดครบทั้ง 4 ห้องในบ้านแมว',
      titleEn: 'All 4 Cat House rooms unlocked',
      subTh: 'ห้องนั่งเล่น + ห้องนอน + สวนส่วนตัว + ห้องทำงาน',
      subEn: 'Living Room + Bedroom + Private Garden + Study Room',
      highlight: reason === 'rooms',
    },
    {
      id: 'cats',
      icon: Cat,
      titleTh: 'เลี้ยงน้องแมวไม่จำกัด & น้องแมวลับทุกตัว',
      titleEn: 'Unlimited cats & all Secret Cats',
      subTh: `ปลดล็อกเกิน ${FREE_MAX_STARTER_CATS} ตัวแรก พร้อมสะสมน้องแมวลับหายากทุกสายพันธุ์`,
      subEn: `Beyond the first ${FREE_MAX_STARTER_CATS} cats, plus every rare Secret Cat`,
      highlight: reason === 'cats',
    },
    {
      id: 'insights',
      icon: BarChart3,
      titleTh: 'สถิติเชิงลึก 30 วัน/รายปี, สมดุลชีวิต 6 ด้าน & PDF/CSV',
      titleEn: '30-day / all-time reports, 6-dimension balance & PDF/CSV',
      subTh: 'ดูแนวโน้มระยะยาวและส่งออกรายงาน PDF / CSV ได้ทุกเมื่อ',
      subEn: 'Full history trends, life balance radar, and PDF / CSV export',
      highlight: reason === 'insights' || reason === 'export',
    },
  ];

  const handlePurchase = async () => {
    if (busyAction) return;
    setBusyAction('purchase');
    setStatusFeedback(null);
    try {
      const ok = await onPurchasePro();
      if (ok) {
        setStatusFeedback({
          kind: 'success',
          text: isEn
            ? 'Welcome to Cattery Pro! All features are now permanently unlocked.'
            : 'ยินดีต้อนรับสู่ Cattery Pro! ปลดล็อกทุกฟีเจอร์ถาวรเรียบร้อยแล้วค่ะ',
        });
        window.setTimeout(() => {
          onClose();
        }, 700);
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleRestore = async () => {
    if (busyAction) return;
    setBusyAction('restore');
    setStatusFeedback(null);
    try {
      const res = await onRestorePro();
      setStatusFeedback({
        kind: res.restored ? 'success' : 'info',
        text: isEn ? res.messageEn : res.messageTh,
      });
      if (res.restored) {
        window.setTimeout(() => {
          onClose();
        }, 900);
      }
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Cattery Pro"
      className="fixed inset-0 z-[95] pt-safe-modal bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#FAF8F4] dark:bg-[#131B17] border border-black/10 dark:border-white/15 shadow-2xl overflow-hidden text-[#1A2620] dark:text-[#EDF2EE]"
      >
        {/* Header */}
        <div className="px-5 pt-5 pb-4 bg-[#2F6B4F] dark:bg-[#1E4634] text-white shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-[#F2C078]/20 border border-[#F2C078]/40 flex items-center justify-center shrink-0 text-[#F2C078]">
                <Crown className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold tracking-wide text-[#CFE8D8]">
                  CATTERY PRO
                </p>
                <h2 className="text-lg font-bold leading-snug break-words">
                  {isPro
                    ? isEn
                      ? 'Cattery Pro Active'
                      : 'คุณเป็นสมาชิก Cattery Pro แล้ว'
                    : isEn
                    ? copy.titleEn
                    : copy.titleTh}
                </h2>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={isEn ? 'Close' : 'ปิดหน้าต่าง'}
              className="w-10 h-10 rounded-xl bg-white/12 hover:bg-white/20 text-white flex items-center justify-center shrink-0 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-white/90">
            {isPro
              ? isEn
                ? 'Thank you for supporting Cattery Journal. Every Pro feature is permanently unlocked on your account.'
                : 'ขอบคุณที่สนับสนุน Cattery Journal ค่ะ ฟีเจอร์ระดับ Pro ทั้งหมดเปิดใช้งานแบบถาวรแล้ว'
              : isEn
              ? copy.descEn
              : copy.descTh}
          </p>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {/* Benefits List */}
          <div className="space-y-2.5">
            {benefits.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.id}
                  className={`p-3.5 rounded-2xl border flex items-start gap-3 transition-colors ${
                    item.highlight
                      ? 'bg-[#FFF9ED] dark:bg-[#2B2314] border-[#C98827]/45'
                      : 'bg-white dark:bg-[#19241E] border-black/8 dark:border-white/10'
                  }`}
                >
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                      item.highlight
                        ? 'bg-[#B87318]/15 text-[#9A5E0F] dark:text-[#F2C078]'
                        : 'bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D]'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-[#1A2620] dark:text-[#EDF2EE] leading-snug">
                      {isEn ? item.titleEn : item.titleTh}
                    </p>
                    <p className="text-xs text-[#54635B] dark:text-[#A3B2A9] mt-0.5 leading-relaxed">
                      {isEn ? item.subEn : item.subTh}
                    </p>
                  </div>
                  <Check className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0 mt-1" />
                </div>
              );
            })}
          </div>

          {/* One-Time Pricing Card */}
          {!isPro && (
            <div className="p-4 rounded-2xl bg-white dark:bg-[#19241E] border border-[#2F6B4F]/25 dark:border-[#7AC49D]/30 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-[#1A2620] dark:text-[#EDF2EE]">
                  {isEn ? 'One-Time Lifetime Unlock' : 'จ่ายครั้งเดียว ปลดล็อกถาวร'}
                </p>
                <p className="text-xs text-[#54635B] dark:text-[#A3B2A9] mt-0.5">
                  {isEn
                    ? 'No monthly subscription • Pay once via Google Play'
                    : 'ไม่มีค่ารายเดือน • ชำระครั้งเดียวผ่าน Google Play'}
                </p>
              </div>
              <div className="text-right">
                <p className="text-2xl font-extrabold font-mono-num tabular-nums text-[#2F6B4F] dark:text-[#7AC49D] leading-none">
                  {isEn ? PRO_PRICE_USD : PRO_PRICE_THB}
                </p>
                <p className="text-xs text-[#54635B] dark:text-[#A3B2A9] mt-1">
                  {isEn ? 'Lifetime' : 'ตลอดชีพ'}
                </p>
              </div>
            </div>
          )}

          {statusFeedback && (
            <div
              role="status"
              className={`p-3 rounded-xl text-sm font-medium ${
                statusFeedback.kind === 'success'
                  ? 'bg-[#E6F4EC] dark:bg-[#193326] text-[#1D5238] dark:text-[#9CE0B9] border border-[#2F6B4F]/25'
                  : 'bg-[#F5F1E8] dark:bg-white/8 text-[#3A4740] dark:text-[#D5DFD9] border border-black/10 dark:border-white/12'
              }`}
            >
              {statusFeedback.text}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-4 border-t border-black/8 dark:border-white/10 bg-white dark:bg-[#16201B] shrink-0 space-y-2.5">
          {!isPro ? (
            <>
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={handlePurchase}
                className="w-full min-h-[48px] px-4 py-3 rounded-2xl bg-[#2F6B4F] hover:bg-[#24543D] active:scale-[0.99] text-white font-bold text-base flex items-center justify-center gap-2 shadow-sm transition-all disabled:opacity-60"
              >
                {busyAction === 'purchase' ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <Sparkles className="w-5 h-5" />
                )}
                <span>
                  {isEn
                    ? `Unlock Cattery Pro Forever (${PRO_PRICE_USD})`
                    : `ปลดล็อก Cattery Pro ถาวร (${PRO_PRICE_THB})`}
                </span>
              </button>

              <button
                type="button"
                disabled={busyAction !== null}
                onClick={handleRestore}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-transparent hover:bg-black/5 dark:hover:bg-white/6 text-[#3E4E45] dark:text-[#C5D1CA] font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
              >
                {busyAction === 'restore' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <RotateCcw className="w-4 h-4" />
                )}
                <span>{isEn ? 'Restore Purchases' : 'กู้คืนการซื้อ (Restore Purchases)'}</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="w-full min-h-[48px] px-4 py-3 rounded-2xl bg-[#2F6B4F] hover:bg-[#24543D] text-white font-bold text-base transition-colors"
            >
              {isEn ? 'Continue Using Cattery Pro' : 'ใช้งาน Cattery Pro ต่อ'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
