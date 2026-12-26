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
  type ProPurchaseResult,
} from '../services/proEntitlement';

interface CatteryProModalProps {
  isOpen: boolean;
  reason: ProPaywallReason;
  isPro: boolean;
  language: AppLanguage;
  onClose: () => void;
  onPurchasePro: () => Promise<ProPurchaseResult>;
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
    titleTh: 'ปลดล็อกแผนภูมิและกราฟวิเคราะห์ครบทุกมิติ',
    titleEn: 'Unlock all charts, trends & 6-dimension balance graphs',
    descTh: 'เวอร์ชันฟรีดูประวัติแบบรายการได้ไม่จำกัด อัปเกรด Cattery Pro เพื่อปลดล็อกกราฟแท่ง กราฟเส้น กราฟสมดุล 6 มิติ และการส่งออก PDF / CSV',
    descEn: 'Free includes full history in List View. Upgrade once to Cattery Pro to unlock all bar/line charts, 6-dimension radar graphs, and PDF / CSV export.',
  },
  export: {
    titleTh: 'ส่งออกรายงาน PDF และ CSV แบบไม่จำกัด',
    titleEn: 'Export reports to PDF & CSV',
    descTh: 'บันทึกสถิติรายเดือนและข้อมูลสุขภาพเป็นไฟล์ CSV (Excel) หรือพิมพ์สรุปรายงาน PDF เก็บไว้ดูย้อนหลังหรือนำไปพบแพทย์ได้ทันที',
    descEn: 'Export your journal history and health summaries to CSV (Excel) or print-ready PDF reports anytime.',
  },
  tarot: {
    titleTh: 'เปิดไพ่ทาโรต์ประจำวันได้ไม่จำกัดครั้ง',
    titleEn: 'Unlimited Daily Tarot draws with Cattery Pro',
    descTh: 'เวอร์ชันฟรีเปิดไพ่ได้วันละ 1 ครั้ง อัปเกรด Cattery Pro เพื่อสุ่มเปิดไพ่เพิ่มเติมและรับคำแนะนำจากพี่สาวได้ไม่จำกัดในทุกวัน',
    descEn: 'Free includes 1 Daily Tarot draw per day. Upgrade to Cattery Pro to draw again anytime you need extra guidance.',
  },
  diary: {
    titleTh: 'ปลดล็อกรูปแบบสมุดไดอารี่ครบทุกเทมเพลต',
    titleEn: 'Unlock all Journal Scrapbook templates',
    descTh: 'เวอร์ชันฟรีใช้งานรูปแบบมาตรฐานได้ 1 แบบ อัปเกรด Cattery Pro เพื่อสลับใช้งานเทมเพลตสแครปบุ๊คครบทั้ง 5 สไตล์',
    descEn: 'Free includes 1 standard journal template. Upgrade to Cattery Pro to unlock all 5 scrapbook layouts.',
  },
  achievements: {
    titleTh: 'ปลดล็อกและสะสมเหรียญรางวัลทั้งหมด',
    titleEn: 'Unlock & collect all Achievement Badges',
    descTh: 'อัปเกรด Cattery Pro เพื่อปลดล็อกสิทธิ์สะสมเหรียญความสำเร็จ รับเหรียญรางวัล และนำไปแลกของแต่งบ้านแมวในร้านค้าได้ครบทุกชิ้น',
    descEn: 'Upgrade to Cattery Pro to earn Achievement Badges, collect reward coins, and spend them in the Cat Shop.',
  },
  shop: {
    titleTh: 'ปลดล็อกร้านค้า & ของแต่งบ้านแมว',
    titleEn: 'Unlock the Cat Shop & Home Decor',
    descTh: 'อัปเกรด Cattery Pro เพื่อเข้าใช้งานร้านค้า เลือกซื้อของเล่นและเฟอร์นิเจอร์ตกแต่งห้องนั่งเล่น ห้องนอน สวน และห้องทำงานให้น้องแมว',
    descEn: 'Upgrade to Cattery Pro to access the Cat Shop and decorate every room with toys, beds, and cozy furniture.',
  },
  sync: {
    titleTh: 'ปลดล็อก Cloud Sync, อีเมล และ Health Connect',
    titleEn: 'Unlock Cloud Sync, Email & Health Connect',
    descTh: 'เวอร์ชันฟรีสำรองไฟล์เก็บในเครื่อง (Local File) ได้ฟรี อัปเกรด Cattery Pro เพื่อเปิดใช้งานซิงก์ข้ามเครื่องผ่าน Cloud, เชื่อมต่อบัญชีอีเมล และ Health Connect',
    descEn: 'Free includes Local File Backup on your device. Upgrade to Cattery Pro for Cloud Sync across devices, Email/Calendar sync, and Health Connect.',
  },
  general: {
    titleTh: 'ปลดล็อกศักยภาพเต็มรูปแบบของ Cattery Journal',
    titleEn: 'Unlock the full Cattery Journal experience',
    descTh: 'จ่ายครั้งเดียว ใช้ได้ตลอดชีพ ไม่มีค่าบริการรายเดือน พร้อมรับของขวัญแมวคริสตัลและปลดล็อกทุกฟีเจอร์',
    descEn: 'One-time purchase for lifetime access with zero recurring fees, plus the exclusive Crystal Cat gift.',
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
      subTh: `เวอร์ชันฟรีสูงสุด ${FREE_MAX_GOALS} เป้าหมาย • Pro ไม่จำกัดจำนวน`,
      subEn: `Free: up to ${FREE_MAX_GOALS} goals • Pro: Unlimited`,
      highlight: reason === 'goals',
    },
    {
      id: 'rooms',
      icon: Home,
      titleTh: 'เปิดครบทุกห้องในบ้านแมว + ร้านค้า & เหรียญรางวัล',
      titleEn: 'All Cat House rooms, Cat Shop & Achievements',
      subTh: 'เปิดห้องนอน สวนส่วนตัว ห้องทำงาน ร้านค้าของแต่งบ้าน และปลดล็อกสะสมเหรียญรางวัล',
      subEn: 'Bedroom, Garden, Study Room, full Cat Shop, and collectible Achievement Badges',
      highlight: reason === 'rooms' || reason === 'shop' || reason === 'achievements',
    },
    {
      id: 'cats',
      icon: Cat,
      titleTh: 'รับแมวคริสตัลทันที + เลี้ยงแมวและแมวลับไม่จำกัด',
      titleEn: 'Instant Crystal Cat gift + unlimited cats & Secret Cats',
      subTh: `รับของขวัญแมวคริสตัลทันที พร้อมเปิดไพ่ทาโรต์ไม่จำกัดและเทมเพลตไดอารี่ครบทุกแบบ`,
      subEn: `Receive Crystal Cat immediately, plus unlimited Daily Tarot draws and all Journal templates`,
      highlight: reason === 'cats' || reason === 'tarot' || reason === 'diary',
    },
    {
      id: 'insights',
      icon: BarChart3,
      titleTh: 'แผนภูมิและกราฟทุกชนิด, Cloud Sync & Health Connect',
      titleEn: 'All Charts & Graphs, Cloud Sync, Email & Health Connect',
      subTh: 'ปลดล็อกกราฟแท่ง/เส้น/สมดุล 6 มิติ, ส่งออก PDF/CSV, ซิงก์คลาวด์, อีเมล และ Health Connect',
      subEn: 'Bar/Line/6-Dim Radar charts, PDF/CSV export, Cloud Sync, Gmail/Calendar & Health Connect',
      highlight: reason === 'insights' || reason === 'export' || reason === 'sync',
    },
  ];

  const handlePurchase = async () => {
    if (busyAction) return;
    setBusyAction('purchase');
    setStatusFeedback(null);
    try {
      const res = await onPurchasePro();
      if (res.success) {
        setStatusFeedback({
          kind: 'success',
          text: isEn
            ? 'Welcome to Cattery Pro! All features are now permanently unlocked.'
            : 'ยินดีต้อนรับสู่ Cattery Pro! ปลดล็อกทุกฟีเจอร์ถาวรเรียบร้อยแล้วค่ะ',
        });
        window.setTimeout(() => {
          onClose();
        }, 700);
      } else {
        setStatusFeedback({
          kind: 'info',
          text: isEn
            ? res.messageEn ||
              'Please complete your Cattery Pro purchase through the Cattery Journal app on Google Play Store.'
            : res.messageTh ||
              'กรุณาดำเนินการสั่งซื้อ Cattery Pro ผ่านแอป Cattery Journal บน Google Play Store เท่านั้นค่ะ',
        });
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
        className="w-full sm:max-w-lg max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#FAF8F4] dark:bg-[#131B17] border border-black/10 dark:border-white/15 shadow-2xl overflow-hidden text-[#1A2620] dark:text-[#EDF2EE]"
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
        <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-4 space-y-4">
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
        <div className="px-5 py-4 border-t border-black/8 dark:border-white/10 bg-white dark:bg-[#16201B] shrink-0 space-y-2.5 pb-safe">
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
                <span>{isEn ? 'Restore Purchases' : 'กู้คืนการซื้อ'}</span>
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
