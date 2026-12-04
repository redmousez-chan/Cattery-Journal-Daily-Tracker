import React, { useId, useState } from 'react';
import { CAT_COATS, SECRET_CAT_MAP } from '../data/dimensions';
import { getCatSpriteUrl, type CatSpritePose } from '../data/githubAssets';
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
  /** Optional direct fullness (0..100) for automatic chubby (>=85) / slim (<=25) sprite selection */
  fullness?: number;
  /** Continuous plumpness (-0.5 thin .. 0 normal .. 1.5 very plump) */
  plumpness?: number;
  thin?: boolean;
  locked?: boolean;
  /** Optional Secret Cat archetype for bespoke golden-card secret breeds */
  secretId?: SecretCatId;
  /** Unique seed (kept for prop compatibility across views) */
  variantSeed?: string;
  size?: number;
  /** When true, fills parent container's percentage height (h-full aspect-square) instead of fixed px */
  fillHeight?: boolean;
  className?: string;
}

function resolveCatSpritePose({
  animState,
  fullness,
  chubby,
  thin,
}: {
  animState: CatAnimState;
  fullness?: number;
  chubby?: boolean;
  thin?: boolean;
}): CatSpritePose {
  if (
    animState === 'sleeping' ||
    animState === 'sleepingCurled' ||
    animState === 'sleepingBellyUp'
  ) {
    return 'sleep';
  }
  if (
    animState === 'happy' ||
    animState === 'eating' ||
    animState === 'jumping' ||
    animState === 'playing'
  ) {
    return 'happy';
  }
  if ((typeof fullness === 'number' && fullness >= 85) || chubby) {
    return 'chubby';
  }
  if ((typeof fullness === 'number' && fullness <= 25) || thin || animState === 'hungry') {
    return 'slim';
  }
  return 'idle';
}

export const CatSvg: React.FC<CatSvgProps> = ({
  coat,
  animState = 'idle',
  chubby = false,
  fullness,
  thin = false,
  locked = false,
  secretId,
  size = 120,
  fillHeight = false,
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const [fallbackToIdle, setFallbackToIdle] = useState(false);

  const safeCoat: CatCoat = coat in CAT_COATS ? coat : 'calico';
  const coatMeta = CAT_COATS[safeCoat];
  const secretMeta = secretId ? SECRET_CAT_MAP[secretId] : undefined;

  // Mystery silhouette for locked Secret Cats
  if (locked && secretId) {
    return (
      <svg
        width={fillHeight ? undefined : size}
        height={fillHeight ? undefined : size}
        viewBox="0 0 120 120"
        fill="none"
        className={`select-none overflow-hidden shrink-0 ${
          fillHeight ? 'h-full w-auto aspect-square' : ''
        } ${className}`}
        aria-label="แมวซีเคร็ตปริศนา (ยังไม่ปลดล็อก)"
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
          fillHeight ? 'h-full w-auto aspect-square' : ''
        } ${className}`}
        aria-label="น้องแมวปริศนา (รอเปิดตัว)"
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

  const pose = fallbackToIdle
    ? 'idle'
    : resolveCatSpritePose({ animState, fullness, chubby, thin });

  const spriteUrl = getCatSpriteUrl({
    coat: safeCoat,
    secretId,
    pose,
  });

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

  const altText = secretMeta ? secretMeta.breedTh : coatMeta.breedTh;

  return (
    <div
      style={fillHeight ? undefined : { width: size, height: size }}
      className={`relative inline-flex items-end justify-center select-none shrink-0 ${
        fillHeight ? 'h-full aspect-square' : ''
      } ${motionClass} ${className}`}
    >
      <img
        src={spriteUrl}
        alt={altText}
        loading={fillHeight ? 'eager' : 'lazy'}
        decoding="async"
        draggable={false}
        referrerPolicy="no-referrer"
        onError={() => {
          if (!fallbackToIdle && pose !== 'idle') {
            setFallbackToIdle(true);
          }
        }}
        className="w-full h-full object-contain object-bottom pointer-events-none select-none drop-shadow-[0_2px_3px_rgba(0,0,0,0.14)]"
      />
    </div>
  );
};
