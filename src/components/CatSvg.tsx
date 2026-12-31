import React, { useEffect, useId, useState } from 'react';
import {
  CAT_CHUBBY_BODY_THRESHOLD,
  CAT_COATS,
  CAT_SLIM_BODY_THRESHOLD,
  SECRET_CAT_MAP,
  getCatAgeStageFromProgress,
} from '../data/dimensions';
import {
  getCatSpriteRemoteFallbackUrl,
  getCatSpriteUrl,
  type CatSpritePose,
} from '../data/githubAssets';
import type { CatCoat, CatStage, SecretCatId } from '../types/journal';

export type CatAnimState =
  | 'idle'
  | 'eating'
  | 'happy'
  | 'hungry'
  | 'sleeping'
  | 'sleepingCurled'
  | 'sleepingBellyUp'
  | 'scratching'
  | 'scratchingEar'
  | 'jumping'
  | 'grooming'
  | 'lickingBody'
  | 'walking'
  | 'playing';

interface CatSvgProps {
  coat: CatCoat;
  stage?: CatStage;
  animState?: CatAnimState;
  chubby?: boolean;
  /** Body condition score 0..100 (<30 slim sprite, 30..75 normal, >75 chubby sprite) */
  bodyScore?: number;
  /** Linked goal progress 0..100 (0-33% Kitten 70%, 34-79% Junior 85%, 80-100% Adult 100% + crown at 100%) */
  progressPercent?: number;
  /** Optional direct fullness (0..100) fallback when bodyScore is not passed */
  fullness?: number;
  /** Continuous plumpness (-0.5 thin .. 0 normal .. 1.5 very plump) */
  plumpness?: number;
  thin?: boolean;
  locked?: boolean;
  /** Optional Secret Cat archetype for bespoke golden-card secret breeds */
  secretId?: SecretCatId;
  /** Optional explicit sprite pose override (e.g. 'happy' during interactive toy play) */
  forcePose?: CatSpritePose;
  /** Unique seed (kept for prop compatibility across views) */
  variantSeed?: string;
  size?: number;
  /** When true, fills parent container's percentage height (h-full aspect-square) instead of fixed px */
  fillHeight?: boolean;
  className?: string;
}

function resolveCatSpritePose({
  animState,
  bodyScore,
  fullness,
  chubby,
  thin,
  isSecret,
}: {
  animState: CatAnimState;
  bodyScore?: number;
  fullness?: number;
  chubby?: boolean;
  thin?: boolean;
  isSecret?: boolean;
}): CatSpritePose {
  if (
    animState === 'sleeping' ||
    animState === 'sleepingCurled' ||
    animState === 'sleepingBellyUp'
  ) {
    return 'sleep';
  }

  if (!isSecret) {
    const isChubbyBody =
      typeof bodyScore === 'number'
        ? bodyScore > CAT_CHUBBY_BODY_THRESHOLD
        : Boolean(chubby) || (typeof fullness === 'number' && fullness >= 85);
    const isSlimBody =
      typeof bodyScore === 'number'
        ? bodyScore < CAT_SLIM_BODY_THRESHOLD
        : Boolean(thin) || (typeof fullness === 'number' && fullness <= 25) || animState === 'hungry';

    if (isChubbyBody) {
      return 'chubby';
    }
    if (isSlimBody) {
      return 'slim';
    }
  }

  if (
    animState === 'happy' ||
    animState === 'eating' ||
    animState === 'jumping' ||
    animState === 'playing'
  ) {
    return 'happy';
  }
  return 'idle';
}

export const CatSvg: React.FC<CatSvgProps> = ({
  coat,
  stage,
  animState = 'idle',
  chubby = false,
  bodyScore,
  progressPercent,
  fullness,
  thin = false,
  locked = false,
  secretId,
  forcePose,
  size = 120,
  fillHeight = false,
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  // 0 = local sprite for resolved pose, 1 = remote GitHub fallback for same pose, 2 = local idle sprite, 3 = remote idle sprite
  const [fallbackStep, setFallbackStep] = useState<0 | 1 | 2 | 3>(0);

  const safeCoat: CatCoat = coat in CAT_COATS ? coat : 'calico';
  const coatMeta = CAT_COATS[safeCoat];
  const secretMeta = secretId ? SECRET_CAT_MAP[secretId] : undefined;
  const isEn =
    typeof document !== 'undefined' && document.documentElement.lang === 'en';

  const targetPose =
    forcePose ??
    resolveCatSpritePose({
      animState,
    bodyScore,
    fullness,
    chubby,
    thin,
    isSecret: Boolean(secretId),
  });

  useEffect(() => {
    setFallbackStep(0);
  }, [safeCoat, secretId, targetPose]);

  // Mystery silhouette for locked Secret Cats
  if (locked && secretId) {
    return (
      <svg
        width={fillHeight ? undefined : size}
        height={fillHeight ? undefined : size}
        viewBox="0 0 120 120"
        fill="none"
        className={`select-none overflow-hidden shrink-0 ${
          fillHeight ? 'w-full h-full aspect-square' : ''
        } ${className}`}
        aria-label={isEn ? 'Mystery secret cat (locked)' : 'แมวซีเคร็ตปริศนา (ยังไม่ปลดล็อก)'}
      >
        <defs>
          <radialGradient id={`secret-lock-glow-${uid}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#E6B84C" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#1B212C" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="60" cy="60" r="52" fill={`url(#secret-lock-glow-${uid})`} />
        <ellipse cx="60" cy="108" rx="25" ry="5" fill="#0F141A" opacity="0.22" />
        <g className="cat-anim-breathe">
          <path
            d="M80 92 C96 92, 105 76, 98 64 C94 57, 87 62, 90 69 C92 75, 88 83, 79 84 Z"
            fill="#1D222D"
            stroke="#59637A"
            strokeWidth="1.8"
          />
          <ellipse cx="60" cy="84" rx="24.5" ry="20.5" fill="#1A1F29" stroke="#59637A" strokeWidth="2" />
          <path
            d="M36 45 L34 20 Q34 16 39 19 L53 33 Z"
            fill="#1A1F29"
            stroke="#59637A"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M84 45 L86 20 Q86 16 81 19 L67 33 Z"
            fill="#1A1F29"
            stroke="#59637A"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <ellipse cx="60" cy="53" rx="26" ry="22" fill="#212735" stroke="#6B7591" strokeWidth="2" />
          <text
            x="60"
            y="62"
            textAnchor="middle"
            fontSize="26"
            fontWeight="800"
            fill="#F3CA62"
          >
            ?
          </text>
          <path
            d="M23 29 L24.8 33.2 L29 35 L24.8 36.8 L23 41 L21.2 36.8 L17 35 L21.2 33.2 Z"
            fill="#F3CA62"
            opacity="0.88"
          />
          <path
            d="M97 24 L98.4 27.6 L102 29 L98.4 30.4 L97 34 L95.6 30.4 L92 29 L95.6 27.6 Z"
            fill="#B794F6"
            opacity="0.85"
          />
        </g>
      </svg>
    );
  }

  // Mystery silhouette for locked normal cats (progress === 0 / pending reveal)
  if (locked) {
    return (
      <svg
        width={fillHeight ? undefined : size}
        height={fillHeight ? undefined : size}
        viewBox="0 0 120 120"
        fill="none"
        className={`select-none overflow-hidden shrink-0 ${
          fillHeight ? 'w-full h-full aspect-square' : ''
        } ${className}`}
        aria-label={isEn ? 'Mystery cat (awaiting reveal)' : 'น้องแมวปริศนา (รอเปิดตัว)'}
      >
        <ellipse
          cx="60"
          cy="108"
          rx="23"
          ry="5"
          fill="currentColor"
          className="text-black/18 dark:text-black/45"
        />
        <g className="cat-anim-breathe">
          <path
            d="M80 92 C95 92, 103 76, 97 65 C93 58, 86 62, 89 69 C92 75, 88 83, 79 84 Z"
            fill="#25302B"
            className="dark:fill-[#1A241F]"
            stroke="#46584E"
            strokeWidth="2"
            strokeDasharray="4 3"
          />
          <ellipse
            cx="60"
            cy="84"
            rx="24"
            ry="20"
            fill="#2A3630"
            className="dark:fill-[#1E2924]"
            stroke="#46584E"
            strokeWidth="2.2"
          />
          <path
            d="M37 45 L35 21 Q35 17 40 20 L53 33 Z"
            fill="#2A3630"
            className="dark:fill-[#1E2924]"
            stroke="#46584E"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M83 45 L85 21 Q85 17 80 20 L67 33 Z"
            fill="#2A3630"
            className="dark:fill-[#1E2924]"
            stroke="#46584E"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <ellipse
            cx="60"
            cy="53"
            rx="25"
            ry="21"
            fill="#32413A"
            className="dark:fill-[#25332C]"
            stroke="#566B60"
            strokeWidth="2.2"
          />
          <text
            x="60"
            y="62"
            textAnchor="middle"
            fontSize="26"
            fontWeight="800"
            fill="#F6E6B4"
          >
            ?
          </text>
        </g>
      </svg>
    );
  }

  const spriteUrl =
    fallbackStep === 0
      ? getCatSpriteUrl({ coat: safeCoat, secretId, pose: targetPose })
      : fallbackStep === 1
      ? getCatSpriteRemoteFallbackUrl({ coat: safeCoat, secretId, pose: targetPose })
      : fallbackStep === 2
      ? getCatSpriteUrl({ coat: safeCoat, secretId, pose: 'idle' })
      : getCatSpriteRemoteFallbackUrl({ coat: safeCoat, secretId, pose: 'idle' });

  const effectiveProgressPercent =
    typeof progressPercent === 'number'
      ? progressPercent
      : typeof stage === 'number'
      ? stage <= 1
        ? 15
        : stage === 2
        ? 55
        : 90
      : undefined;

  const ageStage =
    typeof effectiveProgressPercent === 'number'
      ? getCatAgeStageFromProgress(effectiveProgressPercent)
      : null;
  const ageScale = ageStage ? ageStage.scale : 1;
  const showCompletionCrown = Boolean(ageStage?.hasCrown);

  const motionClass =
    animState === 'eating'
      ? 'cat-anim-eat'
      : animState === 'jumping'
      ? 'cat-anim-jump'
      : animState === 'walking'
      ? 'cat-anim-walk'
      : animState === 'playing'
      ? 'cat-anim-play'
      : animState === 'sleeping' ||
        animState === 'sleepingCurled' ||
        animState === 'sleepingBellyUp'
      ? 'cat-anim-breathe'
      : '';

  const altText = secretMeta
    ? isEn
      ? secretMeta.breedEn
      : secretMeta.breedTh
    : isEn
    ? coatMeta.breedEn
    : coatMeta.breedTh;
  const crownFontSize = fillHeight ? 'text-sm sm:text-base' : size >= 100 ? 'text-xl' : size >= 60 ? 'text-sm' : 'text-[10px]';

  return (
    <div
      style={fillHeight ? undefined : { width: size, height: size }}
      className={`relative inline-flex items-end justify-center select-none shrink-0 aspect-square ${
        fillHeight ? 'w-full h-full' : ''
      } ${motionClass} ${className}`}
    >
      <div
        style={
          ageScale !== 1
            ? {
                transform: `scale(${ageScale})`,
                transformOrigin: 'bottom center',
              }
            : undefined
        }
        className="relative w-full h-full flex items-end justify-center transition-transform duration-300"
      >
        {showCompletionCrown && (
          <span
            aria-label={isEn ? '100% Goal Completed' : 'เป้าหมายสำเร็จ 100%'}
            title={
              isEn
                ? '100% Goal Completed — Adult Cat'
                : 'เป้าหมายสำเร็จ 100% — วัยแมวโตเต็มวัย'
            }
            className={`pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2 z-20 leading-none drop-shadow-[0_2px_4px_rgba(180,120,0,0.45)] ${crownFontSize}`}
          >
            👑
          </span>
        )}
        <img
          src={spriteUrl}
          alt={altText}
          loading="eager"
          decoding="auto"
          draggable={false}
          referrerPolicy="no-referrer"
          onError={() => {
            if (fallbackStep === 0) {
              setFallbackStep(1);
            } else if (fallbackStep === 1 && targetPose !== 'idle') {
              setFallbackStep(2);
            } else if (fallbackStep === 2 && targetPose !== 'idle') {
              setFallbackStep(3);
            }
          }}
          className="w-full h-full max-w-full max-h-full object-contain object-bottom pointer-events-none select-none drop-shadow-[0_2px_3px_rgba(0,0,0,0.14)]"
        />
      </div>
    </div>
  );
};
