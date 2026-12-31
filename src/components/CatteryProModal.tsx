import React, { useEffect, useState } from 'react';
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
  FREE_MAX_COLLECTIONS,
  FREE_MAX_COLLECTION_ITEMS,
  FREE_MAX_GOALS,
  FREE_MAX_STARTER_CATS,
  PRO_PRICE_THB,
  PRO_PRICE_USD,
  PRO_REGULAR_PRICE_THB,
  PRO_REGULAR_PRICE_USD,
  fetchProProductPrice,
  type ProPaywallReason,
  type ProProductPriceInfo,
  type ProPurchaseResult,
} from '../services/proEntitlement';

interface CatteryProModalProps {
  isOpen: boolean;
  reason: ProPaywallReason;
  isPro: boolean;
  availableCoins?: number;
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
    descTh: `เวอร์ชันฟรีดูแลได้สูงสุด ${FREE_MAX_GOALS} เป้าหมาย (นับรวมเป้าหมายที่จบแล้ว / Hall of Fame) อัปเกรดครั้งเดียวเพื่อสร้างเป้าหมายได้ไม่จำกัดครบทั้ง 6 ด้านของชีวิต`,
    descEn: `Free includes up to ${FREE_MAX_GOALS} personal goals total (including completed / Hall of Fame goals). Upgrade once to create unlimited goals across all 6 life dimensions.`,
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
    titleTh: 'ปลดล็อกคำทำนายเจาะลึก 4 ด้าน & เปิดไพ่ไม่จำกัด',
    titleEn: 'Unlock 4 Deep-Dive Readings & Unlimited Tarot',
    descTh: 'เวอร์ชันฟรีเปิดไพ่ได้วันละ 1 ใบพร้อมความหมายรวม แนวทางวันนี้ และหินคริสตัล อัปเกรด Cattery Pro เพื่ออ่านคำทำนายเจาะลึกครบ 4 ด้าน (การงาน การเงิน ความรัก สุขภาพ) และสุ่มไพ่ได้ไม่จำกัด',
    descEn: 'Free includes 1 Daily Tarot draw with general meaning, daily guidance, and crystal tip. Upgrade to Cattery Pro for full Work, Money, Love & Health readings plus unlimited redraws.',
  },
  diary: {
    titleTh: 'ปลดล็อกรูปแบบสมุดไดอารี่ครบทุกเทมเพลต',
    titleEn: 'Unlock all Journal Scrapbook templates',
    descTh: 'เวอร์ชันฟรีใช้งานรูปแบบมาตรฐานและบันทึก PNG รายวันได้ฟรี อัปเกรด Cattery Pro เพื่อใช้เทมเพลตครบทุกแบบและส่งออก PDF เลือกช่วงเวลาได้',
    descEn: 'Free includes the standard template and daily PNG export. Upgrade to Cattery Pro for all scrapbook templates and multi-day PDF export.',
  },
  collections: {
    titleTh: 'สร้าง Collection และเพิ่มรายการได้ไม่จำกัด',
    titleEn: 'Create unlimited Collections & items',
    descTh: `เวอร์ชันฟรีสร้าง Collection เพิ่มได้สูงสุด ${FREE_MAX_COLLECTIONS} ชุด (ชุดละไม่เกิน ${FREE_MAX_COLLECTION_ITEMS} รายการ) อัปเกรด Cattery Pro เพื่อจัดเก็บได้ไม่จำกัด`,
    descEn: `Free includes up to ${FREE_MAX_COLLECTIONS} custom Collections (max ${FREE_MAX_COLLECTION_ITEMS} items each). Upgrade to Cattery Pro for unlimited Collections and items.`,
  },
  focus: {
    titleTh: 'พาน้องแมวมานอนเป็นเพื่อนระหว่างโฟกัส',
    titleEn: 'Focus alongside a sleeping companion cat',
    descTh: 'อัปเกรด Cattery Pro เพื่อปลดล็อกน้องแมวนอนหลับพร้อมแสงเรืองหายใจ มินิเกมสุ่มน้องแมว และโหมดวางมือถือ (ขยับแล้วแมวตื่น)',
    descEn: 'Upgrade to Cattery Pro for the breathing sleeping companion cat, warm bedside glow, cat shuffle mini-game, and Phone-Down mode.',
  },
  themes: {
    titleTh: 'ปลดล็อกธีมสมุดโน้ตพาสเทลและธีมพิเศษ',
    titleEn: 'Unlock Pastel Stationery & special themes',
    descTh: 'เวอร์ชันฟรีใช้ธีมคลาสสิกและโทนสีทั้งหมดได้ฟรี อัปเกรด Cattery Pro เพื่อปลดล็อกธีมสมุดโน้ตพาสเทลและธีมพิเศษในอนาคต',
    descEn: 'Free includes the Classic theme and all color palettes. Upgrade to Cattery Pro for Pastel Stationery and future special themes.',
  },
  family: {
    titleTh: 'สร้างพื้นที่ครอบครัว & เป้าหมายร่วมกันด้วย Cattery Pro',
    titleEn: 'Host a Family Space & create shared goals with Pro',
    descTh: 'โฮสต์จ่ายคนเดียว! อัปเกรด Pro เพื่อสร้างห้องครอบครัวและตั้งเป้าหมายร่วมกันได้สูงสุด 5 ข้อ แล้วชวนสมาชิกสายฟรีเข้าร่วมเช็กอินด้วยรหัสเชิญได้ทันที',
    descEn: 'Host-Pays: upgrade to Pro to create a Family Space and up to 5 shared goals, then invite Free members to join and check in together with an invite code.',
  },
  achievements: {
    titleTh: 'ปลดล็อกร้านค้าเพื่อใช้เหรียญรางวัลแต่งบ้านแมว',
    titleEn: 'Spend your earned coins in the Cat Shop',
    descTh: 'คุณสะสมเหรียญความสำเร็จได้ตลอด อัปเกรด Cattery Pro เพื่อนำเหรียญที่สะสมไว้ไปซื้อของเล่นและเฟอร์นิเจอร์แต่งบ้านแมวได้ทันที',
    descEn: 'Keep earning coins from every milestone. Upgrade to Cattery Pro to spend your accumulated coins in the Cat Shop.',
  },
  shop: {
    titleTh: 'ปลดล็อกร้านค้า & ของแต่งบ้านแมว',
    titleEn: 'Unlock the Cat Shop & Home Decor',
    descTh: 'อัปเกรด Cattery Pro เพื่อนำเหรียญที่สะสมไว้มาซื้อของเล่นและเฟอร์นิเจอร์ตกแต่งห้องนั่งเล่น ห้องนอน สวน และห้องทำงานให้น้องแมว',
    descEn: 'Upgrade to Cattery Pro to spend your accumulated coins on toys, beds, and cozy furniture for every room.',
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
  availableCoins = 0,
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

  const [storePrice, setStorePrice] = useState<ProProductPriceInfo | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setStatusFeedback(null);
    setBusyAction(null);
    if (isPro) return;
    let cancelled = false;
    fetchProProductPrice().then((info) => {
      if (!cancelled) {
        setStorePrice(info);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [isOpen, reason, isPro]);

  if (!isOpen) return null;

  const displayPrice = storePrice?.formattedPrice || (isEn ? PRO_PRICE_USD : PRO_PRICE_THB);
  const regularPrice = storePrice?.fromStore
    ? null
    : isEn
    ? PRO_REGULAR_PRICE_USD
    : PRO_REGULAR_PRICE_THB;

  const baseCopy = REASON_COPY[reason] || REASON_COPY.general;
  const copy =
    !isPro && (reason === 'shop' || reason === 'achievements')
      ? {
          ...baseCopy,
          descTh: `คุณมีเหรียญสะสมแล้ว ${availableCoins.toLocaleString('th-TH')} เหรียญ — อัปเกรด Pro เพื่อเริ่มแต่งบ้านแมวและแลกของเล่นให้น้องแมวได้เลย`,
          descEn: `You've earned ${availableCoins.toLocaleString('en-US')} coins — upgrade to Pro to start decorating your Cat House right away.`,
        }
      : baseCopy;

  const benefits = [
    {
      id: 'goals',
      icon: Target,
      titleTh: 'เป้าหมาย & Collection ไม่จำกัด + พื้นที่ครอบครัว',
      titleEn: 'Unlimited Goals & Collections + Family Space Host',
      subTh: `สร้างเป้าหมายส่วนตัวและ Collection ไม่จำกัด + สร้างบ้านครอบครัวและเป้าหมายร่วมกันได้สูงสุด 5 ข้อ`,
      subEn: `Unlimited personal goals & Collections + host a Family Space with up to 5 shared goals`,
      highlight: reason === 'goals' || reason === 'collections' || reason === 'family',
    },
    {
      id: 'rooms',
      icon: Home,
      titleTh: 'บ้านแมวครบ 4 ห้อง + ร้านค้าแต่งบ้าน + โฟกัสกับน้องแมว',
      titleEn: 'All 4 Cat Rooms, Cat Shop & Focus Companion Cat',
      subTh: 'เปิดห้องนอน สวน ห้องทำงาน ร้านค้าของแต่งบ้าน และพาน้องแมวมานอนหลับข้างๆ ระหว่างโฟกัส',
      subEn: 'Bedroom, Garden, Study Room, Cat Shop decor, and sleeping companion cat during Focus Timer',
      highlight: reason === 'rooms' || reason === 'shop' || reason === 'achievements' || reason === 'focus',
    },
    {
      id: 'cats',
      icon: Cat,
      titleTh: 'แมวคริสตัล + แมวลับทุกตัว + ธีมสมุดโน้ตพาสเทล',
      titleEn: 'Crystal Cat + Secret Cats + Pastel Stationery Theme',
      subTh: `รับแมวคริสตัลทันที เลี้ยงแมวไม่จำกัด เปิดไพ่ไม่จำกัด ธีมพาสเทล และเทมเพลตไดอารี่ครบทุกแบบ`,
      subEn: `Instant Crystal Cat gift, unlimited cats, unlimited Tarot, Pastel theme & all scrapbook layouts`,
      highlight: reason === 'cats' || reason === 'tarot' || reason === 'diary' || reason === 'themes',
    },
    {
      id: 'insights',
      icon: BarChart3,
      titleTh: 'กราฟวิเคราะห์ครบทุกมิติ, ส่งออก PDF/CSV & Cloud Sync',
      titleEn: 'All Charts, PDF/CSV Export, Cloud Sync & Health Connect',
      subTh: 'ปลดล็อกกราฟแท่ง/เส้น/สมดุล 6 มิติ, ส่งออกไดอารี่ PDF, ซิงก์คลาวด์, อีเมล และ Health Connect',
      subEn: 'Bar/Line/6-Dim Radar charts, Diary PDF export, Cloud Sync, Gmail/Calendar & Health Connect',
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
              'The payment system is coming soon. Thank you for your interest in Cattery Pro!'
            : res.messageTh || 'ระบบชำระเงินกำลังจะเปิดให้บริการเร็วๆ นี้ค่ะ',
        });
      }
    } catch {
      setStatusFeedback({
        kind: 'info',
        text: isEn
          ? 'The payment system is coming soon. Thank you for your interest in Cattery Pro!'
          : 'ระบบชำระเงินกำลังจะเปิดให้บริการเร็วๆ นี้ค่ะ',
      });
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
    } catch {
      setStatusFeedback({
        kind: 'info',
        text: isEn
          ? 'Payment and purchase restoration will be available soon.'
          : 'ระบบชำระเงินและการกู้คืนสิทธิ์กำลังจะเปิดให้บริการเร็วๆ นี้ค่ะ',
      });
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
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-bold text-[#1A2620] dark:text-[#EDF2EE]">
                    {isEn ? 'One-Time Lifetime Unlock' : 'จ่ายครั้งเดียว ปลดล็อกถาวร'}
                  </p>
                  {regularPrice && (
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#FFF3D6] dark:bg-[#3A2D14] text-[#9A5E0F] dark:text-[#F2C078] border border-[#C98827]/30">
                      {isEn ? 'Launch Offer' : 'โปรเปิดตัว'}
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#54635B] dark:text-[#A3B2A9] mt-0.5">
                  {isEn
                    ? 'No monthly subscription • Pay once via Google Play'
                    : 'ไม่มีค่ารายเดือน • ชำระครั้งเดียวผ่าน Google Play'}
                </p>
              </div>
              <div className="text-right">
                <div className="flex items-baseline justify-end gap-1.5">
                  {regularPrice && (
                    <span className="text-sm font-semibold font-mono-num tabular-nums line-through text-[#8A9890] dark:text-[#7D8D84]">
                      {regularPrice}
                    </span>
                  )}
                  <p className="text-2xl font-extrabold font-mono-num tabular-nums text-[#2F6B4F] dark:text-[#7AC49D] leading-none">
                    {displayPrice}
                  </p>
                </div>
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
                    ? `Unlock Cattery Pro Forever (${displayPrice})`
                    : `ปลดล็อก Cattery Pro ถาวร (${displayPrice})`}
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
