import React from 'react';
import { Cookie, Crown, Fish, Heart, Utensils } from 'lucide-react';
import { CAT_TOY_META } from '../data/catToys';
import { FOOD_PORTIONS, type FeedPortionType } from '../hooks/useJournalStore';
import type { AppLanguage, CatToyType } from '../types/journal';

interface CatBodyShapeGaugeProps {
  bodyScore: number;
  bodyCondition: 'slim' | 'healthy' | 'chubby';
  bodyLabel: string;
  ageStageLabel: string;
  growthPct: number;
  hasCrown?: boolean;
  language: AppLanguage;
}

export const CatBodyShapeGauge: React.FC<CatBodyShapeGaugeProps> = ({
  bodyScore,
  bodyCondition,
  bodyLabel,
  ageStageLabel,
  growthPct,
  hasCrown = false,
  language,
}) => {
  const isEn = language === 'en';
  const clampedScore = Math.max(0, Math.min(100, Math.round(bodyScore)));
  return (
    <div className="rounded-xl bg-[#FAF8F4] dark:bg-white/[0.04] border border-black/6 dark:border-white/8 px-3 py-2 space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs">
        <span className="font-semibold text-[#1A2620] dark:text-white inline-flex flex-wrap items-baseline gap-1.5 min-w-0">
          <span>{isEn ? 'Body Shape' : 'รูปร่างน้องแมว'}</span>
          <span className="text-[11px] font-bold text-[#5E6B63] dark:text-[#98A69D] inline-flex items-baseline gap-1 whitespace-nowrap">
            <span className="font-mono-num">{clampedScore}/100</span>
            <span aria-hidden="true">·</span>
            <span>
              {ageStageLabel} (<span className="font-mono-num">{Math.round(growthPct)}%</span>)
              {hasCrown ? ' 👑' : ''}
            </span>
          </span>
        </span>
        <span
          className={`px-2 py-0.5 rounded-md text-[10px] font-bold whitespace-nowrap shrink-0 ${
            bodyCondition === 'slim'
              ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
              : bodyCondition === 'chubby'
              ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
              : 'bg-[#2F6B4F]/15 text-[#2F6B4F] dark:text-[#7AC49D]'
          }`}
        >
          {bodyLabel}
        </span>
      </div>
      <div
        className="relative py-1.5"
        role="meter"
        aria-label={isEn ? 'Cat body shape gauge' : 'แถบรูปร่างน้องแมว'}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={clampedScore}
      >
        <div className="h-2.5 w-full rounded-full bg-[linear-gradient(90deg,#E05A5A_0%,#EA9B4C_24%,#41A16D_34%,#2F855A_52%,#41A16D_70%,#EA9B4C_80%,#E05A5A_100%)] shadow-inner" />
        <div
          className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-white dark:bg-[#101714] border-2 shadow-sm flex items-center justify-center transition-all duration-300 ${
            bodyCondition === 'slim'
              ? 'border-rose-500'
              : bodyCondition === 'chubby'
              ? 'border-amber-500'
              : 'border-[#2F6B4F] dark:border-[#7AC49D]'
          }`}
          style={{ left: `${Math.max(3, Math.min(97, clampedScore))}%` }}
          aria-hidden="true"
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              bodyCondition === 'slim'
                ? 'bg-rose-500'
                : bodyCondition === 'chubby'
                ? 'bg-amber-500'
                : 'bg-[#2F6B4F] dark:bg-[#7AC49D]'
            }`}
          />
        </div>
      </div>
    </div>
  );
};

interface CatCareActionBarProps {
  catName: string;
  availableFood: number;
  isSharedTreats?: boolean;
  isChubby?: boolean;
  toyType?: CatToyType;
  disabled?: boolean;
  language: AppLanguage;
  onFeedPortion: (portion: FeedPortionType) => void;
  onPet: () => void;
  onPlay?: () => void;
}

const PORTION_BUTTONS = [
  {
    key: 'snack' as FeedPortionType,
    icon: Cookie,
    tint: 'text-amber-700 dark:text-amber-300',
  },
  {
    key: 'treat' as FeedPortionType,
    icon: Fish,
    tint: 'text-[#C26D27] dark:text-[#F0B45A]',
  },
  {
    key: 'meal' as FeedPortionType,
    icon: Utensils,
    tint: 'text-[#2F6B4F] dark:text-[#7AC49D]',
  },
  {
    key: 'feast' as FeedPortionType,
    icon: Crown,
    tint: 'text-[#9A6012] dark:text-[#F4C462]',
  },
] as const;

export const CatCareActionBar: React.FC<CatCareActionBarProps> = ({
  catName,
  availableFood,
  isSharedTreats = false,
  isChubby = false,
  toyType = 'wand',
  disabled = false,
  language,
  onFeedPortion,
  onPet,
  onPlay,
}) => {
  const isEn = language === 'en';
  const toyMeta = CAT_TOY_META[toyType] || CAT_TOY_META.wand;

  return (
    <div className="space-y-1.5">
      <div
        role="group"
        data-cat-care-feed-grid="true"
        aria-label={isEn ? 'Feed snacks, meals, or pet cat' : 'ปุ่มให้อาหารและลูบหัวน้องแมว'}
        className="grid grid-cols-5 gap-1.5 rounded-2xl"
      >
        {PORTION_BUTTONS.map(({ key, icon: Icon, tint }) => {
          const portion = FOOD_PORTIONS[key];
          const affordable = availableFood >= portion.cost;
          const label = isEn ? portion.labelEn : portion.labelTh;
          return (
            <button
              key={key}
              type="button"
              disabled={disabled}
              data-elderly-compact="true"
              data-cat-care-feed-btn="true"
              onClick={() => onFeedPortion(key)}
              aria-label={`${label} (+${portion.cost})`}
              title={
                isSharedTreats
                  ? `${label} (-${portion.cost} ${isEn ? 'shared treats' : 'ขนมส่วนกลาง'} · +${portion.xpGain} ${isEn ? 'Bond' : 'แต้มความผูกพัน'})`
                  : `${label} (-${portion.cost} ${isEn ? 'food' : 'ปลา'} · ${isEn ? 'Fullness' : 'อิ่ม'} +${portion.fullnessGain}%)`
              }
              className={`min-h-[42px] px-1 py-1 rounded-xl border flex flex-col items-center justify-center gap-0.5 transition-all active:scale-95 cursor-pointer disabled:cursor-not-allowed ${
                affordable && !disabled
                  ? 'bg-white/95 dark:bg-[#17211C]/95 border-black/10 dark:border-white/15 hover:border-[#2F6B4F] shadow-2xs'
                  : 'bg-white/50 dark:bg-[#17211C]/40 border-black/8 dark:border-white/8 opacity-45'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${tint}`} />
              <span
                data-senior-keep-size="true"
                className="text-[10px] font-mono-num font-bold leading-none text-[#1A2620] dark:text-[#EDF2EE]"
              >
                +{portion.cost}
              </span>
            </button>
          );
        })}

        <button
          type="button"
          disabled={disabled}
          data-elderly-compact="true"
          data-cat-care-feed-btn="true"
          onClick={onPet}
          aria-label={isEn ? `Pet ${catName}` : `ลูบหัว ${catName}`}
          title={isEn ? `Pet ${catName} (+8 Happiness)` : `ลูบหัว ${catName} (+8 ความสุข)`}
          className="min-h-[42px] px-1 py-1 rounded-xl bg-[#C44D6D] hover:bg-[#AD3E5C] disabled:opacity-50 text-white shadow-2xs flex items-center justify-center transition-all active:scale-95 cursor-pointer"
        >
          <Heart className="w-4 h-4 fill-current" />
        </button>
      </div>

      {onPlay && (
        <button
          type="button"
          disabled={disabled}
          data-elderly-compact="true"
          data-cat-care-play-btn="true"
          onClick={onPlay}
          className={`w-full min-h-[42px] px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-all active:scale-[0.99] cursor-pointer disabled:opacity-50 whitespace-nowrap ${
            isChubby
              ? 'bg-[#2F6B4F] hover:bg-[#25573F] text-white shadow-xs'
              : 'bg-white/95 dark:bg-[#17211C]/95 border border-[#2F6B4F]/30 text-[#2F6B4F] dark:text-[#7AC49D] hover:border-[#2F6B4F]'
          }`}
        >
          <span aria-hidden="true" className="text-sm leading-none shrink-0">
            {toyMeta.emoji}
          </span>
          <span data-senior-keep-size="true">
            {isEn
              ? isChubby
                ? toyMeta.buttonChubbyEn
                : toyMeta.buttonEn
              : isChubby
              ? toyMeta.buttonChubbyTh
              : toyMeta.buttonTh}
          </span>
        </button>
      )}
    </div>
  );
};
