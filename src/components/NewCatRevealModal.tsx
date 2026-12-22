import React, { useEffect, useState } from 'react';
import { Fish, Share2, Sparkles, X } from 'lucide-react';
import {
  DIMENSION_MAP,
  SECRET_CAT_MAP,
  getCanonicalCatDimension,
  getCatCoatMeta,
} from '../data/dimensions';
import type { AppLanguage, CatCoat, LifeDimension, SecretCatId } from '../types/journal';
import { CatSvg } from './CatSvg';

export interface NewCatRevealTarget {
  id: string;
  name: string;
  coat: CatCoat;
  secretId?: SecretCatId;
  dimension: LifeDimension;
  goalTitle?: string;
  isFamilyPark?: boolean;
}

interface NewCatRevealModalProps {
  cat: NewCatRevealTarget | null;
  language?: AppLanguage;
  fishBonus?: number;
  onClose: () => void;
  onGoFeed: () => void;
  onShare?: () => void;
}

export const NewCatRevealModal: React.FC<NewCatRevealModalProps> = ({
  cat,
  language = 'th',
  fishBonus,
  onClose,
  onGoFeed,
  onShare,
}) => {
  const isEn = language === 'en';
  const [phase, setPhase] = useState<'sealed' | 'revealed'>('sealed');

  useEffect(() => {
    if (!cat) return;
    setPhase('sealed');
    const timer = window.setTimeout(() => {
      setPhase('revealed');
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [cat?.id]);

  if (!cat) return null;

  const coatMeta = getCatCoatMeta(cat.coat);
  const secretMeta = cat.secretId ? SECRET_CAT_MAP[cat.secretId] : undefined;
  const dimMeta = DIMENSION_MAP[getCanonicalCatDimension(cat)];
  const resolvedGoalTitle = cat.goalTitle?.trim() || '';

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cat-reveal-title"
    >
      <div className="relative w-full max-w-sm bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/15 rounded-3xl p-6 text-center space-y-4 shadow-2xl overflow-hidden">
        {/* Close button */}
        <button
          type="button"
          onClick={onClose}
          aria-label={isEn ? 'Close' : 'ปิดหน้าต่าง'}
          className="absolute top-3.5 right-3.5 w-9 h-9 rounded-xl flex items-center justify-center text-[#5E6B63] dark:text-[#98A69D] hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Top Kicker */}
        <div className="inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-[#2F6B4F] dark:text-[#7AC49D]">
          <Sparkles className="w-3.5 h-3.5 shrink-0" />
          <span>
            {phase === 'sealed'
              ? isEn
                ? 'First Check-in Complete!'
                : 'บันทึกครั้งแรกสำเร็จแล้ว!'
              : cat.isFamilyPark
              ? isEn
                ? 'New Family Park Cat Revealed!'
                : 'เปิดตัวน้องแมวประจำเป้าหมายครอบครัวแล้ว!'
              : isEn
              ? 'New Companion Cat Revealed!'
              : 'เปิดตัวน้องแมวตัวใหม่แล้ว!'}
          </span>
        </div>

        {/* Interactive Unboxing / Reveal Stage */}
        <div className="relative rounded-2xl overflow-hidden bujo-dots bg-[#FAF6EC] dark:bg-[#111A15] border border-black/8 dark:border-white/10 min-h-[196px] flex flex-col items-center justify-center p-5">
          {phase === 'sealed' ? (
            <button
              type="button"
              onClick={() => setPhase('revealed')}
              className="group flex flex-col items-center justify-center gap-2.5 focus:outline-none cursor-pointer"
              aria-label={isEn ? 'Open mystery box now' : 'เปิดกล่องปริศนาเลย'}
            >
              <div className="mystery-box-wiggle relative flex items-center justify-center">
                {/* Tactile Cattery Adoption Mystery Box SVG */}
                <svg
                  width="124"
                  height="118"
                  viewBox="0 0 124 118"
                  fill="none"
                  aria-hidden="true"
                >
                  <ellipse cx="62" cy="108" rx="40" ry="7" fill="rgba(26,38,32,0.14)" />
                  {/* Box base */}
                  <rect
                    x="22"
                    y="48"
                    width="80"
                    height="56"
                    rx="12"
                    fill="#D9A86C"
                    stroke="#8E5F2D"
                    strokeWidth="2.5"
                  />
                  {/* Vertical ribbon */}
                  <rect x="54" y="48" width="16" height="56" fill="#2F6B4F" />
                  {/* Box lid */}
                  <rect
                    x="16"
                    y="32"
                    width="92"
                    height="22"
                    rx="8"
                    fill="#E5B981"
                    stroke="#8E5F2D"
                    strokeWidth="2.5"
                  />
                  <rect x="54" y="32" width="16" height="22" fill="#3B8260" />
                  {/* Cute bow loops */}
                  <path
                    d="M62 32 C50 18, 34 22, 42 32 Z"
                    fill="#2F6B4F"
                    stroke="#1F4D37"
                    strokeWidth="2"
                  />
                  <path
                    d="M62 32 C74 18, 90 22, 82 32 Z"
                    fill="#2F6B4F"
                    stroke="#1F4D37"
                    strokeWidth="2"
                  />
                  <circle cx="62" cy="31" r="5" fill="#F2C14E" stroke="#8E5F2D" strokeWidth="1.8" />
                  {/* Mystery badge */}
                  <circle
                    cx="62"
                    cy="76"
                    r="16"
                    fill="#25302B"
                    stroke="#F6E6B4"
                    strokeWidth="2.2"
                  />
                  <text
                    x="62"
                    y="83"
                    textAnchor="middle"
                    fontSize="20"
                    fontWeight="800"
                    fill="#F6E6B4"
                  >
                    ?
                  </text>
                  {/* Anticipation sparkles */}
                  <path
                    d="M14 20 L16 24.5 L20.5 26.5 L16 28.5 L14 33 L12 28.5 L7.5 26.5 L12 24.5 Z"
                    fill="#E5B23E"
                  />
                  <path
                    d="M110 16 L111.5 19.5 L115 21 L111.5 22.5 L110 26 L108.5 22.5 L105 21 L108.5 19.5 Z"
                    fill="#2F6B4F"
                  />
                </svg>
              </div>
              <span className="text-xs font-medium text-[#2F6B4F] dark:text-[#7AC49D]">
                {isEn ? 'Tap the box to open now' : 'แตะที่กล่องเพื่อเปิดเลย'}
              </span>
            </button>
          ) : (
            <>
              {/* Celebration pulse ring + floating sparkles */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute w-36 h-36 rounded-full border-2 border-amber-400/70 reveal-ring-pulse"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-4 left-6 text-lg sparkle-burst"
              >
                ✨
              </span>
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-5 right-7 text-base sparkle-burst"
                style={{ animationDelay: '0.12s' }}
              >
                🎉
              </span>
              <span
                aria-hidden="true"
                className="pointer-events-none absolute bottom-5 left-9 text-sm sparkle-burst"
                style={{ animationDelay: '0.2s' }}
              >
                💛
              </span>
              <span
                aria-hidden="true"
                className="pointer-events-none absolute bottom-6 right-9 text-base sparkle-burst"
                style={{ animationDelay: '0.26s' }}
              >
                ✨
              </span>

              <div className="cat-reveal-pop relative z-10 overflow-visible">
                <CatSvg
                  coat={cat.coat}
                  secretId={cat.secretId}
                  stage={secretMeta ? 4 : 1}
                  progressPercent={secretMeta ? undefined : 0}
                  animState="happy"
                  variantSeed={cat.id}
                  size={146}
                />
              </div>
            </>
          )}
        </div>

        {/* Cat Details */}
        {phase === 'sealed' ? (
          <div className="space-y-2 py-1">
            {resolvedGoalTitle ? (
              <>
                <div className="flex justify-center">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#2F6B4F]/10 dark:bg-[#7AC49D]/15 text-[11px] font-semibold text-[#23593E] dark:text-[#8CD4AE]">
                    <span aria-hidden="true">🎯</span>
                    <span>{isEn ? 'Unlocked from goal' : 'ปลดล็อกจากเป้าหมาย'}</span>
                  </span>
                </div>
                <h3
                  id="cat-reveal-title"
                  className="text-lg sm:text-xl font-bold text-[#1A2620] dark:text-white leading-snug line-clamp-2 break-words text-balance px-1"
                >
                  {resolvedGoalTitle}
                </h3>
              </>
            ) : (
              <h3
                id="cat-reveal-title"
                className="text-lg sm:text-xl font-bold text-[#1A2620] dark:text-white leading-snug"
              >
                {isEn
                  ? `${dimMeta.labelEn} Companion Cat`
                  : `น้องแมวสายมิติ${dimMeta.labelTh}`}
              </h3>
            )}
            <p className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
              {isEn
                ? `${dimMeta.labelEn} · Let's see which cat is waiting for you`
                : `มิติ${dimMeta.labelTh} · มาดูกันว่าน้องแมวตัวไหนมารออยู่`}
            </p>
          </div>
        ) : (
          <div className="space-y-2 cat-reveal-pop">
            <div className="space-y-1">
              <h3
                id="cat-reveal-title"
                className="text-xl font-bold text-[#1A2620] dark:text-white text-balance"
              >
                {isEn ? `Welcome ${cat.name}!` : `ยินดีต้อนรับ "${cat.name}"!`}
              </h3>
              <p className="text-xs font-semibold text-[#2F6B4F] dark:text-[#7AC49D]">
                {secretMeta
                  ? isEn
                    ? `✨ Special · ${secretMeta.breedEn}`
                    : `✨ สายพันธุ์พิเศษ · ${secretMeta.breedTh}`
                  : isEn
                  ? `${coatMeta.breedEn} · ${dimMeta.labelEn}`
                  : `${coatMeta.breedTh} · มิติ${dimMeta.labelTh}`}
              </p>
              {resolvedGoalTitle && (
                <div className="flex justify-center pt-0.5">
                  <span className="inline-flex items-center gap-1 max-w-full px-2.5 py-0.5 rounded-2xl bg-[#FAF8F4] dark:bg-white/[0.06] border border-black/10 dark:border-white/12 text-[11px] font-semibold text-[#3C4B42] dark:text-[#C5D1CA] text-left">
                    <span aria-hidden="true" className="shrink-0">🎯</span>
                    <span className="line-clamp-2 break-words">{resolvedGoalTitle}</span>
                  </span>
                </div>
              )}
            </div>

            <div className="rounded-2xl bg-[#FAF8F4] dark:bg-white/[0.04] border border-black/8 dark:border-white/10 px-3.5 py-2.5 text-xs text-[#425249] dark:text-[#C5D1CA] leading-relaxed">
              {isEn ? coatMeta.taglineEn : coatMeta.taglineTh}
            </div>

            {cat.isFamilyPark ? (
              <div className="space-y-1.5">
                {typeof fishBonus === 'number' && fishBonus > 0 && (
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/14 border border-amber-500/25 text-xs font-bold text-[#A55A18] dark:text-[#F4C47C]">
                    <span aria-hidden="true">🐟</span>
                    <span>
                      {isEn
                        ? `+Earned ${fishBonus} fish`
                        : `+ได้รับปลา ${fishBonus} ตัว`}
                    </span>
                  </div>
                )}
                <p className="text-xs text-[#C26D27] dark:text-[#F0B46C] font-medium">
                  {isEn
                    ? 'Arrived in your Public Family Cat Park! Go say hi & give treats.'
                    : 'เข้ามาวิ่งเล่นในสวนแมวส่วนกลางแล้วค่ะ ไปทักทายและให้ขนมกันนะคะ'}
                </p>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-center gap-1.5 pt-0.5">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/14 border border-amber-500/25 text-xs font-bold text-[#A55A18] dark:text-[#F4C47C]">
                  <span aria-hidden="true">🐟</span>
                  <span>
                    {isEn
                      ? `+Earned ${typeof fishBonus === 'number' && fishBonus > 0 ? fishBonus : 30} fish`
                      : `+ได้รับปลา ${typeof fishBonus === 'number' && fishBonus > 0 ? fishBonus : 30} ตัว`}
                  </span>
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D] text-xs font-semibold">
                  {isEn ? '+35 pts' : '+35 แต้ม'}
                </span>
              </div>
            )}
          </div>
        )}

        {/* Footer Actions */}
        {phase === 'revealed' && (
          <div className="flex items-center gap-2 pt-1">
            {onShare && (
              <button
                type="button"
                onClick={onShare}
                aria-label={isEn ? 'Share new cat' : 'แชร์น้องแมวตัวใหม่'}
                title={isEn ? 'Share new cat' : 'แชร์น้องแมวตัวใหม่'}
                className="min-h-[44px] min-w-[44px] rounded-xl border border-black/12 dark:border-white/15 flex items-center justify-center hover:border-[#2F6B4F] transition-colors shrink-0"
              >
                <Share2 className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D]" />
              </button>
            )}
            <button
              type="button"
              onClick={onGoFeed}
              className="flex-1 min-h-[44px] px-4 rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 shadow-sm whitespace-nowrap"
            >
              <Fish className="w-4 h-4 shrink-0" />
              <span>{isEn ? 'Go Feed Cat' : 'ไปให้ขนมแมว'}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
