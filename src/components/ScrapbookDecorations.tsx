import React, { useId } from 'react';

export type WashiColor = 'pink' | 'mint' | 'sky' | 'lavender' | 'honey' | 'kraft';
export type WashiVariant = 'plaid' | 'dots' | 'stripes' | 'pawprint' | 'hearts' | 'checkered';
export type ScrapbookDecorPack = 'handmade_full' | 'cat_doodles' | 'minimal_stationery';

const WASHI_PALETTE: Record<
  WashiColor,
  { base: string; stripeA: string; stripeB: string; border: string; ink: string }
> = {
  pink: {
    base: '#F7C6D6',
    stripeA: '#E595B0',
    stripeB: '#FFF2F6',
    border: '#D986A2',
    ink: '#A84E6F',
  },
  mint: {
    base: '#C8E6D2',
    stripeA: '#8BC4A0',
    stripeB: '#F1FBF4',
    border: '#78B58F',
    ink: '#377352',
  },
  sky: {
    base: '#C6E2F7',
    stripeA: '#8ABCE6',
    stripeB: '#F0F8FF',
    border: '#79AFDB',
    ink: '#3A74A8',
  },
  lavender: {
    base: '#DDD0F4',
    stripeA: '#B399E3',
    stripeB: '#F6F2FE',
    border: '#A488D6',
    ink: '#6B4E9E',
  },
  honey: {
    base: '#F7E3AE',
    stripeA: '#E5BD68',
    stripeB: '#FFF9E8',
    border: '#D6AA4F',
    ink: '#9E6E1F',
  },
  kraft: {
    base: '#E7D3B5',
    stripeA: '#C7A373',
    stripeB: '#FAF3E7',
    border: '#B8915E',
    ink: '#7D582E',
  },
};

interface WashiTapeProps {
  color?: WashiColor;
  variant?: WashiVariant;
  className?: string;
  width?: number;
  height?: number;
}

/**
 * Translucent hand-torn Washi Tape SVG (plaid, dots, stripes, pawprint, hearts, checkered)
 */
export const WashiTape: React.FC<WashiTapeProps> = ({
  color = 'mint',
  variant = 'plaid',
  className = '',
  width = 88,
  height = 24,
}) => {
  const uid = useId().replace(/:/g, '');
  const pal = WASHI_PALETTE[color];
  const patId = `washi-${variant}-${uid}`;
  const clipId = `washi-clip-${uid}`;

  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 120 32"
      fill="none"
      aria-hidden="true"
      className={`pointer-events-none select-none drop-shadow-[0_1px_1px_rgba(0,0,0,0.08)] ${className}`}
    >
      <defs>
        <clipPath id={clipId}>
          {/* Hand-torn serrated left and right tape edges */}
          <path d="M5 2 L115 2 L118 6 L114 11 L119 16 L114 21 L118 26 L114 30 L6 30 L2 25 L6 20 L2 15 L6 10 L2 5 Z" />
        </clipPath>
        {variant === 'plaid' && (
          <pattern id={patId} width="16" height="16" patternUnits="userSpaceOnUse">
            <rect width="16" height="16" fill={pal.base} fillOpacity="0.82" />
            <rect x="0" y="0" width="8" height="16" fill={pal.stripeA} fillOpacity="0.34" />
            <rect x="0" y="0" width="16" height="8" fill={pal.stripeA} fillOpacity="0.34" />
            <rect x="0" y="0" width="8" height="8" fill={pal.stripeB} fillOpacity="0.45" />
          </pattern>
        )}
        {variant === 'dots' && (
          <pattern id={patId} width="14" height="14" patternUnits="userSpaceOnUse">
            <rect width="14" height="14" fill={pal.base} fillOpacity="0.82" />
            <circle cx="4" cy="4" r="2" fill={pal.stripeB} fillOpacity="0.88" />
            <circle cx="11" cy="11" r="1.8" fill={pal.stripeA} fillOpacity="0.65" />
          </pattern>
        )}
        {variant === 'stripes' && (
          <pattern
            id={patId}
            width="12"
            height="12"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(35)"
          >
            <rect width="12" height="12" fill={pal.base} fillOpacity="0.82" />
            <rect x="0" y="0" width="5" height="12" fill={pal.stripeB} fillOpacity="0.6" />
            <rect x="6" y="0" width="2" height="12" fill={pal.stripeA} fillOpacity="0.45" />
          </pattern>
        )}
        {variant === 'checkered' && (
          <pattern id={patId} width="16" height="16" patternUnits="userSpaceOnUse">
            <rect width="16" height="16" fill={pal.stripeB} fillOpacity="0.84" />
            <rect x="0" y="0" width="8" height="8" fill={pal.base} fillOpacity="0.85" />
            <rect x="8" y="8" width="8" height="8" fill={pal.base} fillOpacity="0.85" />
          </pattern>
        )}
        {variant === 'hearts' && (
          <pattern id={patId} width="22" height="22" patternUnits="userSpaceOnUse">
            <rect width="22" height="22" fill={pal.base} fillOpacity="0.82" />
            <path
              d="M11 14.8 C11 14.8 6.5 11.8 6.5 8.8 C6.5 7.3 7.7 6.3 9 6.3 C10 6.3 10.7 6.9 11 7.6 C11.3 6.9 12 6.3 13 6.3 C14.3 6.3 15.5 7.3 15.5 8.8 C15.5 11.8 11 14.8 11 14.8 Z"
              fill={pal.stripeB}
              fillOpacity="0.82"
              stroke={pal.ink}
              strokeOpacity="0.32"
              strokeWidth="0.7"
            />
          </pattern>
        )}
        {variant === 'pawprint' && (
          <pattern id={patId} width="26" height="24" patternUnits="userSpaceOnUse">
            <rect width="26" height="24" fill={pal.base} fillOpacity="0.82" />
            <g fill={pal.ink} fillOpacity="0.42">
              <ellipse cx="13" cy="14.5" rx="3.4" ry="2.6" />
              <circle cx="9.2" cy="10.4" r="1.45" />
              <circle cx="12" cy="8.8" r="1.45" />
              <circle cx="14.8" cy="8.8" r="1.45" />
              <circle cx="17.2" cy="10.6" r="1.4" />
            </g>
          </pattern>
        )}
      </defs>
      <g clipPath={`url(#${clipId})`}>
        <rect x="0" y="0" width="120" height="32" fill={`url(#${patId})`} />
        <rect
          x="0"
          y="2"
          width="120"
          height="28"
          stroke={pal.border}
          strokeOpacity="0.28"
          strokeWidth="1"
        />
      </g>
    </svg>
  );
};

/**
 * Corner-mounted diagonal Washi Tape helper for neatly taping card corners
 */
export const CornerWashiTape: React.FC<{
  corner: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
  color?: WashiColor;
  variant?: WashiVariant;
  width?: number;
  height?: number;
  className?: string;
}> = ({
  corner,
  color = 'kraft',
  variant = 'plaid',
  width = 62,
  height = 17,
  className = '',
}) => {
  const posClass =
    corner === 'top-left'
      ? '-top-1.5 -left-3.5 -rotate-[34deg]'
      : corner === 'top-right'
      ? '-top-1.5 -right-3.5 rotate-[34deg]'
      : corner === 'bottom-left'
      ? '-bottom-1.5 -left-3.5 rotate-[34deg]'
      : '-bottom-1.5 -right-3.5 -rotate-[34deg]';

  return (
    <WashiTape
      color={color}
      variant={variant}
      width={width}
      height={height}
      className={`absolute z-20 ${posClass} ${className}`}
    />
  );
};

/**
 * Hand-crafted curved metallic / pastel wire Paper Clip SVG
 */
export const PaperClipSvg: React.FC<{
  color?: string;
  className?: string;
  size?: number;
}> = ({ color = '#8B7B6B', className = '', size = 34 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 36 44"
    fill="none"
    aria-hidden="true"
    className={`pointer-events-none select-none drop-shadow-[0_1px_1.5px_rgba(0,0,0,0.16)] ${className}`}
  >
    <path
      d="M12 13 V31 C12 36.5 24 36.5 24 31 V10 C24 5.5 14.5 5.5 14.5 10 V27.5 C14.5 30.8 20.5 30.8 20.5 27.5 V13"
      stroke={color}
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M12.6 13 V30.5 C12.6 35.4 23.4 35.4 23.4 30.5 V10.2"
      stroke="#FFFFFF"
      strokeOpacity="0.38"
      strokeWidth="0.9"
      strokeLinecap="round"
    />
  </svg>
);

/**
 * Adorable Cat-Silhouette Bent Wire Paper Clip SVG!
 * Looks like real brass/rose-gold stationery cat-head paperclips clipped onto card edges.
 */
export const CatPaperClipSvg: React.FC<{
  color?: string;
  className?: string;
  size?: number;
}> = ({ color = '#C48B3B', className = '', size = 38 }) => (
  <svg
    width={size}
    height={Math.round(size * 1.18)}
    viewBox="0 0 40 48"
    fill="none"
    aria-hidden="true"
    className={`pointer-events-none select-none drop-shadow-[0_1.5px_2px_rgba(0,0,0,0.18)] ${className}`}
  >
    {/* Continuous metallic wire forming cat ears + head outline + inner paperclip loop */}
    <path
      d="M11 26 V15 L12.5 6.5 L18 11.5 C19.3 11.1 20.7 11.1 22 11.5 L27.5 6.5 L29 15 V33 C29 39.5 13 39.5 13 33 V20 C13 15.8 25 15.8 25 20 V31.5 C25 34.8 17 34.8 17 31.5 V22.5"
      stroke={color}
      strokeWidth="2.35"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Subtle metallic glint */}
    <path
      d="M12.8 7.5 L17.6 11.8 M27.2 7.5 L28.4 14.8 V32.2"
      stroke="#FFFFFF"
      strokeOpacity="0.45"
      strokeWidth="0.9"
      strokeLinecap="round"
    />
  </svg>
);

/**
 * Cute Pastel Mini Binder / Bulldog Clip SVG for clipping journal sheets & goal cards
 */
export const MiniBinderClipSvg: React.FC<{
  color?: string;
  accentColor?: string;
  className?: string;
  size?: number;
}> = ({ color = '#E3A2B6', accentColor = '#C97F97', className = '', size = 32 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 38 38"
    fill="none"
    aria-hidden="true"
    className={`pointer-events-none select-none drop-shadow-[0_1.5px_2px_rgba(0,0,0,0.16)] ${className}`}
  >
    {/* Wire handles */}
    <path
      d="M15 16 C12 9 14 4 19 4 C24 4 26 9 23 16"
      stroke="#8A827A"
      strokeWidth="1.9"
      strokeLinecap="round"
      fill="none"
    />
    <path
      d="M17 16 C15.5 11 16.5 7 19 7 C21.5 7 22.5 11 21 16"
      stroke="#B2ABA3"
      strokeWidth="1.3"
      strokeLinecap="round"
      fill="none"
    />
    {/* Trapezoid clip body */}
    <path
      d="M10 15.5 H28 L31 30.5 C31.2 31.8 30.2 33 28.8 33 H9.2 C7.8 33 6.8 31.8 7 30.5 Z"
      fill={color}
      stroke={accentColor}
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
    {/* Metallic folded grip bar at bottom */}
    <rect x="8.5" y="29" width="21" height="3.6" rx="1.8" fill={accentColor} fillOpacity="0.45" />
    {/* Cute tiny white highlight */}
    <path d="M12.5 19 H25.5" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="1.4" strokeLinecap="round" />
  </svg>
);

/**
 * Handmade Matte Pastel Pushpin / Thumbtack SVG (for sticky-note card corners)
 */
export const ScrapbookPinSvg: React.FC<{
  color?: string;
  rimColor?: string;
  className?: string;
  size?: number;
}> = ({ color = '#E98CA8', rimColor = '#C45B7B', className = '', size = 24 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 28 28"
    fill="none"
    aria-hidden="true"
    className={`pointer-events-none select-none ${className}`}
  >
    {/* Ground shadow */}
    <ellipse cx="16" cy="18" rx="7.5" ry="5.2" fill="#000000" fillOpacity="0.16" />
    {/* Pin needle hint */}
    <path d="M14 15 L17.5 21" stroke="#7A7269" strokeWidth="1.6" strokeLinecap="round" />
    {/* Outer cap */}
    <circle cx="13.5" cy="12.5" r="8" fill={color} stroke={rimColor} strokeWidth="1.5" />
    {/* Inner bevel & shine */}
    <circle cx="13.5" cy="12.5" r="5.2" fill="#FFFFFF" fillOpacity="0.18" />
    <ellipse cx="10.8" cy="9.8" rx="2.3" ry="1.4" transform="rotate(-30 10.8 9.8)" fill="#FFFFFF" fillOpacity="0.62" />
  </svg>
);

/**
 * Crisp jagged torn-paper horizontal edge overlay
 */
export const TornEdgeSvg: React.FC<{
  position: 'top' | 'bottom';
  fillClassName?: string;
  strokeClassName?: string;
}> = ({
  position,
  fillClassName = 'fill-[#FFFDF7] dark:fill-[#1B241F]',
  strokeClassName = 'stroke-[#DFD3BE] dark:stroke-white/12',
}) => {
  const path =
    position === 'top'
      ? 'M0 10 L10 3 L20 9 L31 2 L42 8 L53 3 L65 9 L76 2 L88 8 L100 3 L112 9 L124 2 L136 8 L148 3 L160 9 L172 2 L184 8 L196 3 L208 9 L220 2 L232 8 L244 3 L256 9 L268 2 L280 8 L292 3 L304 9 L316 2 L328 8 L340 3 L352 9 L364 2 L376 8 L388 3 L400 10 L400 12 L0 12 Z'
      : 'M0 0 L400 0 L400 2 L388 9 L376 4 L364 10 L352 3 L340 9 L328 4 L316 10 L304 3 L292 9 L280 4 L268 10 L256 3 L244 9 L232 4 L220 10 L208 3 L196 9 L184 4 L172 10 L160 3 L148 9 L136 4 L124 10 L112 3 L100 9 L88 4 L76 10 L65 3 L53 9 L42 4 L31 10 L20 3 L10 9 L0 2 Z';

  const linePath =
    position === 'top'
      ? 'M0 10 L10 3 L20 9 L31 2 L42 8 L53 3 L65 9 L76 2 L88 8 L100 3 L112 9 L124 2 L136 8 L148 3 L160 9 L172 2 L184 8 L196 3 L208 9 L220 2 L232 8 L244 3 L256 9 L268 2 L280 8 L292 3 L304 9 L316 2 L328 8 L340 3 L352 9 L364 2 L376 8 L388 3 L400 10'
      : 'M400 2 L388 9 L376 4 L364 10 L352 3 L340 9 L328 4 L316 10 L304 3 L292 9 L280 4 L268 10 L256 3 L244 9 L232 4 L220 10 L208 3 L196 9 L184 4 L172 10 L160 3 L148 9 L136 4 L124 10 L112 3 L100 9 L88 4 L76 10 L65 3 L53 9 L42 4 L31 10 L20 3 L10 9 L0 2';

  return (
    <svg
      viewBox="0 0 400 12"
      preserveAspectRatio="none"
      aria-hidden="true"
      className={`pointer-events-none select-none block w-full h-[10px] ${
        position === 'top' ? '-mb-[1px]' : '-mt-[1px]'
      }`}
    >
      <path d={path} className={fillClassName} />
      <path d={linePath} fill="none" strokeWidth="1.2" className={strokeClassName} />
    </svg>
  );
};

/**
 * Hand-drawn twinkling stars doodle
 */
export const DoodleStars: React.FC<{ className?: string; color?: string }> = ({
  className = '',
  color = '#D99B38',
}) => (
  <svg
    width="36"
    height="32"
    viewBox="0 0 36 32"
    fill="none"
    aria-hidden="true"
    className={`pointer-events-none select-none ${className}`}
  >
    <path
      d="M14 3 C14.5 9.5 16.5 11.5 23 12 C16.5 12.5 14.5 14.5 14 21 C13.5 14.5 11.5 12.5 5 12 C11.5 11.5 13.5 9.5 14 3 Z"
      stroke={color}
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill={color}
      fillOpacity="0.18"
    />
    <path
      d="M27 17 C27.3 20.5 28.5 21.7 32 22 C28.5 22.3 27.3 23.5 27 27 C26.7 23.5 25.5 22.3 22 22 C25.5 21.7 26.7 20.5 27 17 Z"
      stroke={color}
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill={color}
      fillOpacity="0.22"
    />
    <circle cx="7" cy="24" r="1.4" fill={color} fillOpacity="0.6" />
  </svg>
);

/**
 * Hand-drawn botanical leaf sprig doodle
 */
export const DoodleLeaf: React.FC<{ className?: string; color?: string }> = ({
  className = '',
  color = '#4E8C69',
}) => (
  <svg
    width="38"
    height="32"
    viewBox="0 0 38 32"
    fill="none"
    aria-hidden="true"
    className={`pointer-events-none select-none ${className}`}
  >
    <path
      d="M5 27 C12 20 20 13 31 5"
      stroke={color}
      strokeWidth="1.6"
      strokeLinecap="round"
    />
    <path
      d="M13 19 C9 13 12 8 18 9 C18 14 16 17 13 19 Z"
      stroke={color}
      strokeWidth="1.5"
      fill={color}
      fillOpacity="0.2"
      strokeLinejoin="round"
    />
    <path
      d="M19 14 C23 19 29 19 31 13 C26 11 22 12 19 14 Z"
      stroke={color}
      strokeWidth="1.5"
      fill={color}
      fillOpacity="0.18"
      strokeLinejoin="round"
    />
    <path
      d="M25 9 C24 4 28 2 33 4 C32 8 29 9 25 9 Z"
      stroke={color}
      strokeWidth="1.4"
      fill={color}
      fillOpacity="0.22"
      strokeLinejoin="round"
    />
  </svg>
);

/**
 * Hand-drawn cute little daisy flower doodle
 */
export const DoodleFlower: React.FC<{
  className?: string;
  petalColor?: string;
  centerColor?: string;
}> = ({ className = '', petalColor = '#E087A6', centerColor = '#F3C65D' }) => (
  <svg
    width="32"
    height="32"
    viewBox="0 0 34 34"
    fill="none"
    aria-hidden="true"
    className={`pointer-events-none select-none ${className}`}
  >
    <g stroke={petalColor} strokeWidth="1.5" fill={petalColor} fillOpacity="0.22">
      <ellipse cx="17" cy="8" rx="3.4" ry="5.2" />
      <ellipse cx="17" cy="26" rx="3.4" ry="5.2" />
      <ellipse cx="8" cy="17" rx="5.2" ry="3.4" />
      <ellipse cx="26" cy="17" rx="5.2" ry="3.4" />
      <ellipse cx="10.7" cy="10.7" rx="3.2" ry="4.6" transform="rotate(-45 10.7 10.7)" />
      <ellipse cx="23.3" cy="23.3" rx="3.2" ry="4.6" transform="rotate(-45 23.3 23.3)" />
      <ellipse cx="23.3" cy="10.7" rx="3.2" ry="4.6" transform="rotate(45 23.3 10.7)" />
      <ellipse cx="10.7" cy="23.3" rx="3.2" ry="4.6" transform="rotate(45 10.7 23.3)" />
    </g>
    <circle cx="17" cy="17" r="4.2" fill={centerColor} stroke="#C9942A" strokeWidth="1.3" />
  </svg>
);

/* ============================================================================
 * HAND-DRAWN CAT DOODLE LINE-ART SET (ลายเส้น Doodle น้องแมวสไตล์ Bullet Journal)
 * ========================================================================== */

/**
 * Hand-sketched curled-up sleeping kitty doodle with floating "zZ"
 * Ideal for the bottom-right corner of Sleep & Dream cards.
 */
export const DoodleSleepingCat: React.FC<{
  className?: string;
  inkColor?: string;
  size?: number;
}> = ({ className = '', inkColor = '#6A5B9E', size = 56 }) => (
  <svg
    width={size}
    height={Math.round(size * 0.72)}
    viewBox="0 0 64 46"
    fill="none"
    aria-hidden="true"
    className={`pointer-events-none select-none ${className}`}
  >
    {/* Floating hand-drawn zZ */}
    <path
      d="M44 10 H50 L44.5 16 H50.5"
      stroke={inkColor}
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeOpacity="0.78"
    />
    <path
      d="M53 5 H57.5 L53.5 9.5 H58"
      stroke={inkColor}
      strokeWidth="1.3"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeOpacity="0.58"
    />
    {/* Curled body loaf */}
    <path
      d="M13 35 C9 26 16 17 29 17 C41 17 49 23 49 32 C49 37 44 39 34 39 H19 C15 39 14 37 13 35 Z"
      fill={inkColor}
      fillOpacity="0.08"
      stroke={inkColor}
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Tail curled gently around front */}
    <path
      d="M47 34 C53 33 56 37 51 40 C46 42 36 41 31 39.5"
      stroke={inkColor}
      strokeWidth="1.8"
      strokeLinecap="round"
    />
    {/* Head & pointy ears resting on paws */}
    <path
      d="M13 31 C11 26 13 21 17 20 L16.5 13.5 L22 17.5 C24.5 17 27 17.5 29 18.8 L33 14.2 L33.5 21 C36 23 36.5 28 33 32"
      fill={inkColor}
      fillOpacity="0.06"
      stroke={inkColor}
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Peaceful closed eyes */}
    <path d="M18.5 26 Q20.5 28 22.5 26" stroke={inkColor} strokeWidth="1.5" strokeLinecap="round" />
    <path d="M26.5 26 Q28.5 28 30.5 26" stroke={inkColor} strokeWidth="1.5" strokeLinecap="round" />
    {/* Soft blush cheeks */}
    <ellipse cx="16.8" cy="28.5" rx="2" ry="1.2" fill="#F29BB2" fillOpacity="0.65" />
    <ellipse cx="32.2" cy="28.5" rx="2" ry="1.2" fill="#F29BB2" fillOpacity="0.65" />
    {/* Tiny tucked paw */}
    <ellipse
      cx="24.5"
      cy="34.5"
      rx="4.2"
      ry="2.5"
      fill="#FFFFFF"
      fillOpacity="0.4"
      stroke={inkColor}
      strokeWidth="1.5"
    />
  </svg>
);

/**
 * Minimalist hand-drawn Cat Face Line-Art Doodle with whiskers & tiny sparkle
 */
export const DoodleCatFaceSketch: React.FC<{
  className?: string;
  inkColor?: string;
  size?: number;
}> = ({ className = '', inkColor = '#5E5045', size = 40 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 46 46"
    fill="none"
    aria-hidden="true"
    className={`pointer-events-none select-none ${className}`}
  >
    {/* Hand-sketched cat head + ears */}
    <path
      d="M11 20 L9 9 L18 14 C21 13.2 25 13.2 28 14 L37 9 L35 20 C37.5 23.5 37.5 31 33 34.5 C28.5 37.8 17.5 37.8 13 34.5 C8.5 31 8.5 23.5 11 20 Z"
      fill={inkColor}
      fillOpacity="0.06"
      stroke={inkColor}
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Eyes */}
    <circle cx="18" cy="24" r="1.6" fill={inkColor} />
    <circle cx="28" cy="24" r="1.6" fill={inkColor} />
    {/* Blush */}
    <ellipse cx="14.2" cy="27.2" rx="2.3" ry="1.3" fill="#F29BB2" fillOpacity="0.62" />
    <ellipse cx="31.8" cy="27.2" rx="2.3" ry="1.3" fill="#F29BB2" fillOpacity="0.62" />
    {/* Nose + cute w mouth */}
    <path
      d="M21.7 26.2 L24.3 26.2 L23 27.6 Z"
      fill={inkColor}
      fillOpacity="0.7"
    />
    <path
      d="M20 29.2 Q21.5 31 23 28.8 Q24.5 31 26 29.2"
      stroke={inkColor}
      strokeWidth="1.45"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Sketchy whiskers */}
    <g stroke={inkColor} strokeOpacity="0.68" strokeWidth="1.3" strokeLinecap="round">
      <path d="M4.5 24 L10.5 25" />
      <path d="M5 28.5 L10.5 28" />
      <path d="M41.5 24 L35.5 25" />
      <path d="M41 28.5 L35.5 28" />
    </g>
    {/* Tiny sparkle above ear */}
    <path
      d="M39 7 V11 M37 9 H41"
      stroke={inkColor}
      strokeOpacity="0.6"
      strokeWidth="1.2"
      strokeLinecap="round"
    />
  </svg>
);

/**
 * Playful hand-drawn Cat & Yarn Ball Doodle (great for Mood / Reflection card corners)
 */
export const DoodleCatWithYarn: React.FC<{
  className?: string;
  inkColor?: string;
  yarnColor?: string;
  size?: number;
}> = ({ className = '', inkColor = '#9C4868', yarnColor = '#E888A8', size = 54 }) => (
  <svg
    width={size}
    height={Math.round(size * 0.74)}
    viewBox="0 0 64 48"
    fill="none"
    aria-hidden="true"
    className={`pointer-events-none select-none ${className}`}
  >
    {/* Yarn ball */}
    <circle
      cx="14"
      cy="34"
      r="7.5"
      fill={yarnColor}
      fillOpacity="0.22"
      stroke={yarnColor}
      strokeWidth="1.6"
    />
    <path
      d="M9 31 C13 29 17 31 20 35 M8.5 36 C12 37 16 35 19.5 31 M11 27.5 C13 31 13 36 11 40"
      stroke={yarnColor}
      strokeWidth="1.2"
      strokeLinecap="round"
    />
    {/* Curving yarn string */}
    <path
      d="M6.5 37 C2 39 3 44 10 44 C18 44 21 41 27 42"
      stroke={yarnColor}
      strokeWidth="1.35"
      strokeLinecap="round"
    />
    {/* Tiny heart above kitty */}
    <path
      d="M44 10.5 C44 10.5 40.5 8.2 40.5 6 C40.5 4.8 41.4 4 42.5 4 C43.2 4 43.8 4.4 44 5 C44.2 4.4 44.8 4 45.5 4 C46.6 4 47.5 4.8 47.5 6 C47.5 8.2 44 10.5 44 10.5 Z"
      fill={yarnColor}
      fillOpacity="0.55"
    />
    {/* Sitting kitty line-art */}
    <path
      d="M34 21 L32.5 13 L39 17 C41.5 16.5 44 16.5 46.5 17 L52 13 L51 21 C54 24 55 31 54 39 H32 C31.5 33 32 25 34 21 Z"
      fill={inkColor}
      fillOpacity="0.06"
      stroke={inkColor}
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Kitty tail curving up on the right */}
    <path
      d="M54 37 C60 35 61 27 57 24"
      stroke={inkColor}
      strokeWidth="1.75"
      strokeLinecap="round"
    />
    {/* Paw reaching playfully toward yarn */}
    <path
      d="M32 33 C28 33 25 32 23 33.5 C22 34.5 23.5 36.5 26 36.5 H32"
      fill="#FFFFFF"
      fillOpacity="0.45"
      stroke={inkColor}
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Happy eyes & smile */}
    <path d="M37.5 24 Q39 22.3 40.5 24" stroke={inkColor} strokeWidth="1.5" strokeLinecap="round" />
    <path d="M45 24 Q46.5 22.3 48 24" stroke={inkColor} strokeWidth="1.5" strokeLinecap="round" />
    <path
      d="M41.2 26.8 Q42.8 28.4 44.4 26.8"
      stroke={inkColor}
      strokeWidth="1.4"
      strokeLinecap="round"
    />
  </svg>
);

/**
 * Hand-sketched Cat Paw Prints Trail Doodle (great for Goals & Journal Sheet corners)
 */
export const DoodleCatPawPrints: React.FC<{
  className?: string;
  color?: string;
  size?: number;
}> = ({ className = '', color = '#B07B3C', size = 56 }) => (
  <svg
    width={size}
    height={Math.round(size * 0.56)}
    viewBox="0 0 68 38"
    fill="none"
    aria-hidden="true"
    className={`pointer-events-none select-none ${className}`}
  >
    {/* Paw 1 (bottom-left) */}
    <g transform="translate(10 24) rotate(-22)" fill={color} fillOpacity="0.45">
      <ellipse cx="0" cy="2" rx="4.2" ry="3.2" />
      <circle cx="-4.3" cy="-2.2" r="1.6" />
      <circle cx="-1.5" cy="-4" r="1.6" />
      <circle cx="1.8" cy="-4" r="1.6" />
      <circle cx="4.4" cy="-2.1" r="1.55" />
    </g>
    {/* Paw 2 (middle) */}
    <g transform="translate(33 17) rotate(-14)" fill={color} fillOpacity="0.58">
      <ellipse cx="0" cy="2" rx="4.4" ry="3.3" />
      <circle cx="-4.4" cy="-2.2" r="1.65" />
      <circle cx="-1.5" cy="-4.1" r="1.65" />
      <circle cx="1.8" cy="-4.1" r="1.65" />
      <circle cx="4.5" cy="-2.1" r="1.6" />
    </g>
    {/* Paw 3 (top-right) */}
    <g transform="translate(55 11) rotate(-8)" fill={color} fillOpacity="0.72">
      <ellipse cx="0" cy="2" rx="4" ry="3" />
      <circle cx="-4" cy="-2" r="1.5" />
      <circle cx="-1.3" cy="-3.8" r="1.5" />
      <circle cx="1.7" cy="-3.8" r="1.5" />
      <circle cx="4.2" cy="-2" r="1.45" />
    </g>
  </svg>
);

/**
 * Handmade Rubber Ink Cat Postage Stamp SVG (charming stamp accent for diary header / corners)
 */
export const DoodleCatStickerStamp: React.FC<{
  className?: string;
  color?: string;
  label?: string;
  size?: number;
}> = ({ className = '', color = '#B86A54', label = 'PURR DAY', size = 56 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 64 64"
    fill="none"
    aria-hidden="true"
    className={`pointer-events-none select-none ${className}`}
  >
    {/* Outer ink ring */}
    <circle
      cx="32"
      cy="32"
      r="28.5"
      stroke={color}
      strokeWidth="1.7"
      strokeDasharray="4 2.5"
      strokeOpacity="0.72"
    />
    <circle
      cx="32"
      cy="32"
      r="24.2"
      stroke={color}
      strokeWidth="1.15"
      strokeOpacity="0.55"
    />
    {/* Mini cat head inside stamp */}
    <path
      d="M23 27 L21.5 18.5 L28 22.5 C30.5 21.8 33.5 21.8 36 22.5 L42.5 18.5 L41 27 C43 29.8 42.5 34.5 39 36.8 C35.5 39 28.5 39 25 36.8 C21.5 34.5 21 29.8 23 27 Z"
      stroke={color}
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill={color}
      fillOpacity="0.1"
    />
    <circle cx="28.5" cy="29.5" r="1.2" fill={color} />
    <circle cx="35.5" cy="29.5" r="1.2" fill={color} />
    <path
      d="M30.2 32.5 Q32 34 33.8 32.5"
      stroke={color}
      strokeWidth="1.3"
      strokeLinecap="round"
    />
    {/* Stamp ink text along bottom */}
    <text
      x="32"
      y="48.5"
      textAnchor="middle"
      fill={color}
      fillOpacity="0.82"
      fontSize="7.4"
      fontWeight="700"
      letterSpacing="1.2"
      fontFamily="ui-monospace, SFMono-Regular, monospace"
    >
      {label}
    </text>
  </svg>
);

/**
 * Cute cartoon cat peeking over the top edge of a scrapbook paper card!
 */
export const PeekingCatDoodle: React.FC<{
  variant?: 'ginger' | 'calico' | 'tuxedo';
  className?: string;
  size?: number;
}> = ({ variant = 'ginger', className = '', size = 56 }) => {
  const fur =
    variant === 'tuxedo' ? '#3B4248' : variant === 'calico' ? '#FFF8EF' : '#F4B878';
  const stroke = variant === 'tuxedo' ? '#23282C' : '#6A4D38';
  const earInner = variant === 'tuxedo' ? '#F3A8B8' : '#F7B5C2';

  return (
    <svg
      width={size}
      height={Math.round(size * 0.62)}
      viewBox="0 0 80 50"
      fill="none"
      aria-hidden="true"
      className={`pointer-events-none select-none ${className}`}
    >
      {/* Left & Right pointy ears */}
      <path
        d="M18 24 L14 6 L31 15 Z"
        fill={variant === 'calico' ? '#E9A25B' : fur}
        stroke={stroke}
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path d="M18.5 20 L17 11 L26 16 Z" fill={earInner} />
      <path
        d="M62 24 L66 6 L49 15 Z"
        fill={variant === 'calico' ? '#49423E' : fur}
        stroke={stroke}
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path d="M61.5 20 L63 11 L54 16 Z" fill={earInner} />

      {/* Cute rounded head peeking up */}
      <path
        d="M14 42 C14 21 24 13 40 13 C56 13 66 21 66 42 Z"
        fill={fur}
        stroke={stroke}
        strokeWidth="2.2"
        strokeLinejoin="round"
      />

      {/* Forehead tabby stripes for ginger / spot for calico */}
      {variant === 'ginger' && (
        <g stroke="#C97F3B" strokeWidth="1.8" strokeLinecap="round">
          <path d="M36 15 V20" />
          <path d="M40 14 V21" />
          <path d="M44 15 V20" />
        </g>
      )}
      {variant === 'calico' && (
        <path
          d="M46 14 C56 15 62 21 63 29 C55 28 49 23 46 14 Z"
          fill="#E9A25B"
          fillOpacity="0.85"
        />
      )}

      {/* Happy curved eyes */}
      <path
        d="M27 29 Q30 25.5 33 29"
        stroke={variant === 'tuxedo' ? '#FFFFFF' : stroke}
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <path
        d="M47 29 Q50 25.5 53 29"
        stroke={variant === 'tuxedo' ? '#FFFFFF' : stroke}
        strokeWidth="2.1"
        strokeLinecap="round"
      />

      {/* Rosy cheeks */}
      <ellipse cx="23.5" cy="33" rx="3.4" ry="2" fill="#F49CAE" fillOpacity="0.7" />
      <ellipse cx="56.5" cy="33" rx="3.4" ry="2" fill="#F49CAE" fillOpacity="0.7" />

      {/* Tiny nose & cat smile */}
      <path d="M38.5 31.5 L41.5 31.5 L40 33.4 Z" fill="#E5869C" />
      <path
        d="M36.5 35 Q38.3 37 40 34.5 Q41.7 37 43.5 35"
        stroke={variant === 'tuxedo' ? '#FFFFFF' : stroke}
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Whiskers */}
      <g stroke={stroke} strokeOpacity="0.55" strokeWidth="1.3" strokeLinecap="round">
        <path d="M8 30 L17 31" />
        <path d="M9 35 L17 34.5" />
        <path d="M72 30 L63 31" />
        <path d="M71 35 L63 34.5" />
      </g>

      {/* Two little paws gripping the paper edge */}
      <ellipse
        cx="24"
        cy="43"
        rx="6.5"
        ry="4.5"
        fill={variant === 'tuxedo' ? '#FFFFFF' : fur}
        stroke={stroke}
        strokeWidth="2"
      />
      <ellipse
        cx="56"
        cy="43"
        rx="6.5"
        ry="4.5"
        fill={variant === 'tuxedo' ? '#FFFFFF' : fur}
        stroke={stroke}
        strokeWidth="2"
      />
      <path d="M22.5 41.5 V45 M25.5 41.5 V45" stroke={stroke} strokeWidth="1.2" strokeLinecap="round" />
      <path d="M54.5 41.5 V45 M57.5 41.5 V45" stroke={stroke} strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
};

/**
 * Notebook binder holes strip along left edge (for Ruled Notebook template)
 */
export const BinderHolesStrip: React.FC<{ count?: number }> = ({ count = 10 }) => (
  <div
    aria-hidden="true"
    className="hidden sm:flex flex-col justify-between py-6 absolute left-2.5 top-4 bottom-4 pointer-events-none select-none z-10"
  >
    {Array.from({ length: count }).map((_, idx) => (
      <div
        key={idx}
        className="w-3.5 h-3.5 rounded-full bg-[#ECE5D8] dark:bg-[#0F1612] border border-black/15 dark:border-white/15 shadow-[inset_0_1px_2px_rgba(0,0,0,0.18)]"
      />
    ))}
  </div>
);

/* ============================================================================
 * MOOD-SYNCED SCRAPBOOK SVG DOODLES (4 Mood Themes: Sunny, Calm, Night Rest, Rainy Hug)
 * ========================================================================== */

/** Smiling Pastel Sun Doodle (Sunny Theme) */
export const DoodleSun: React.FC<{
  className?: string;
  color?: string;
  size?: number;
}> = ({ className = '', color = '#E7A23A', size = 44 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 48 48"
    fill="none"
    aria-hidden="true"
    className={`pointer-events-none select-none ${className}`}
  >
    <g stroke={color} strokeWidth="1.8" strokeLinecap="round">
      <path d="M24 4 V9" />
      <path d="M24 39 V44" />
      <path d="M4 24 H9" />
      <path d="M39 24 H44" />
      <path d="M9.8 9.8 L13.4 13.4" />
      <path d="M34.6 34.6 L38.2 38.2" />
      <path d="M38.2 9.8 L34.6 13.4" />
      <path d="M13.4 34.6 L9.8 38.2" />
    </g>
    <circle
      cx="24"
      cy="24"
      r="11"
      fill="#FDE79B"
      fillOpacity="0.82"
      stroke={color}
      strokeWidth="1.8"
    />
    <path d="M20 22.8 Q21 21.5 22 22.8" stroke="#9B6318" strokeWidth="1.4" strokeLinecap="round" />
    <path d="M26 22.8 Q27 21.5 28 22.8" stroke="#9B6318" strokeWidth="1.4" strokeLinecap="round" />
    <path d="M21.8 26.2 Q24 28.2 26.2 26.2" stroke="#9B6318" strokeWidth="1.4" strokeLinecap="round" />
    <ellipse cx="18.3" cy="25.2" rx="1.6" ry="1" fill="#F59B8C" fillOpacity="0.72" />
    <ellipse cx="29.7" cy="25.2" rx="1.6" ry="1" fill="#F59B8C" fillOpacity="0.72" />
  </svg>
);

/** Cheerful Kitty with Raised Paw & Sparkles (Sunny Theme) */
export const DoodleCheerfulCat: React.FC<{
  className?: string;
  inkColor?: string;
  accentColor?: string;
  size?: number;
}> = ({ className = '', inkColor = '#B56B2A', accentColor = '#F3A871', size = 54 }) => (
  <svg
    width={size}
    height={Math.round(size * 0.86)}
    viewBox="0 0 64 56"
    fill="none"
    aria-hidden="true"
    className={`pointer-events-none select-none ${className}`}
  >
    {/* Tiny sparkles */}
    <path d="M10 12 V17 M7.5 14.5 H12.5" stroke={accentColor} strokeWidth="1.5" strokeLinecap="round" />
    <path d="M54 10 V14 M52 12 H56" stroke="#62B58D" strokeWidth="1.5" strokeLinecap="round" />
    {/* Happy kitty body + ears */}
    <path
      d="M21 25 L19 13 L28 18 C31 17.2 34 17.2 37 18 L46 13 L44 25 C48 29 48 39 44 46 H21 C17 39 17 29 21 25 Z"
      fill="#FFF4DF"
      stroke={inkColor}
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Raised cheering left paw */}
    <path
      d="M19 35 C13 33 11 27 14.5 24.5 C17 23 19.5 26 20.5 30"
      fill="#FFF4DF"
      stroke={inkColor}
      strokeWidth="1.75"
      strokeLinecap="round"
    />
    {/* Tail wagging joyfully */}
    <path
      d="M45 42 C53 40 56 32 51 27"
      stroke={inkColor}
      strokeWidth="1.8"
      strokeLinecap="round"
    />
    {/* Smiling crescent eyes */}
    <path d="M26 28 Q28 25.5 30 28" stroke={inkColor} strokeWidth="1.6" strokeLinecap="round" />
    <path d="M35 28 Q37 25.5 39 28" stroke={inkColor} strokeWidth="1.6" strokeLinecap="round" />
    <ellipse cx="23.5" cy="31" rx="2.4" ry="1.4" fill="#F59B8C" fillOpacity="0.72" />
    <ellipse cx="41.5" cy="31" rx="2.4" ry="1.4" fill="#F59B8C" fillOpacity="0.72" />
    <path d="M30.5 31.2 Q32.5 34 34.5 31.2" stroke={inkColor} strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

/** Cozy Steaming Coffee / Tea Mug Doodle (Calm Theme) */
export const DoodleWarmCoffee: React.FC<{
  className?: string;
  inkColor?: string;
  size?: number;
}> = ({ className = '', inkColor = '#8C6239', size = 44 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 48 48"
    fill="none"
    aria-hidden="true"
    className={`pointer-events-none select-none ${className}`}
  >
    {/* Warm steam curls */}
    <path d="M18 15 C16.5 12 19.5 10 18 7" stroke={inkColor} strokeOpacity="0.65" strokeWidth="1.5" strokeLinecap="round" />
    <path d="M24 14 C22.5 11 25.5 9 24 6" stroke={inkColor} strokeOpacity="0.65" strokeWidth="1.5" strokeLinecap="round" />
    <path d="M30 15 C28.5 12 31.5 10 30 7" stroke={inkColor} strokeOpacity="0.65" strokeWidth="1.5" strokeLinecap="round" />
    {/* Mug handle */}
    <path
      d="M35 22 C41 22 41 33 34 33"
      stroke={inkColor}
      strokeWidth="1.8"
      strokeLinecap="round"
    />
    {/* Mug body */}
    <path
      d="M12 19 H35 V32 C35 37 31 40 23.5 40 C16 40 12 37 12 32 Z"
      fill="#F5E5CE"
      stroke={inkColor}
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
    {/* Cozy tiny leaf/heart emblem on cup */}
    <path
      d="M23.5 32 C23.5 32 19.8 29.4 19.8 27 C19.8 25.7 20.8 24.8 22 24.8 C22.7 24.8 23.2 25.2 23.5 25.8 C23.8 25.2 24.3 24.8 25 24.8 C26.2 24.8 27.2 25.7 27.2 27 C27.2 29.4 23.5 32 23.5 32 Z"
      fill="#7AA887"
      fillOpacity="0.6"
    />
    {/* Saucer line */}
    <path d="M9 41.5 H38" stroke={inkColor} strokeOpacity="0.55" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

/** Soft Fluffy Cloud Doodle (Calm Theme) */
export const DoodleSoftCloud: React.FC<{
  className?: string;
  color?: string;
  size?: number;
}> = ({ className = '', color = '#8CA894', size = 46 }) => (
  <svg
    width={size}
    height={Math.round(size * 0.66)}
    viewBox="0 0 54 36"
    fill="none"
    aria-hidden="true"
    className={`pointer-events-none select-none ${className}`}
  >
    <path
      d="M14 29 H41 C46 29 49 25.5 49 21.5 C49 17.5 45.8 14.5 41.8 14.5 C40.5 9.2 35.8 6 30.2 6 C25.2 6 21 9 19.4 13.4 C18.5 13 17.5 12.8 16.4 12.8 C11.4 12.8 7.5 16.5 7.5 21.2 C7.5 25.5 10.4 29 14 29 Z"
      fill="#FFFFFF"
      fillOpacity="0.82"
      stroke={color}
      strokeWidth="1.7"
      strokeLinejoin="round"
    />
  </svg>
);

/** Dreamy Crescent Moon & Tiny Hanging Star Doodle (Night Rest Theme) */
export const DoodleCrescentMoon: React.FC<{
  className?: string;
  color?: string;
  size?: number;
}> = ({ className = '', color = '#846BB3', size = 44 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 48 48"
    fill="none"
    aria-hidden="true"
    className={`pointer-events-none select-none ${className}`}
  >
    <path
      d="M29.5 8.5 C21 9.5 14.5 16.8 14.5 25.6 C14.5 34.8 22 41.8 31.2 41.8 C34.8 41.8 38.2 40.6 40.8 38.5 C32.5 39.2 25.2 32.8 25.2 24.4 C25.2 17.8 28.8 12.2 33.8 9.2 C32.4 8.7 31 8.4 29.5 8.5 Z"
      fill="#EDE2FA"
      stroke={color}
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
    <path d="M35 16 V22" stroke={color} strokeOpacity="0.55" strokeWidth="1.2" strokeDasharray="2 2" />
    <path
      d="M35 22 L36.3 25 L39.5 25.4 L37 27.5 L37.7 30.6 L35 28.9 L32.3 30.6 L33 27.5 L30.5 25.4 L33.7 25 Z"
      fill="#F6D587"
      stroke="#C99B3B"
      strokeWidth="1.1"
      strokeLinejoin="round"
    />
  </svg>
);

/** Cozy Folded Quilt / Blanket Doodle (Night Rest Theme) */
export const DoodleCozyBlanket: React.FC<{
  className?: string;
  color?: string;
  size?: number;
}> = ({ className = '', color = '#8C74BC', size = 46 }) => (
  <svg
    width={size}
    height={Math.round(size * 0.72)}
    viewBox="0 0 54 38"
    fill="none"
    aria-hidden="true"
    className={`pointer-events-none select-none ${className}`}
  >
    <rect
      x="6"
      y="8"
      width="42"
      height="22"
      rx="6"
      fill="#EFE7FA"
      stroke={color}
      strokeWidth="1.7"
    />
    <path d="M12 14 H42" stroke={color} strokeOpacity="0.45" strokeWidth="1.2" strokeDasharray="4 3" />
    <path d="M12 24 H42" stroke={color} strokeOpacity="0.45" strokeWidth="1.2" strokeDasharray="4 3" />
    <path d="M27 8 V30" stroke={color} strokeOpacity="0.35" strokeWidth="1.2" strokeDasharray="3 3" />
    {/* Soft blanket tassels */}
    <g stroke={color} strokeOpacity="0.7" strokeWidth="1.4" strokeLinecap="round">
      <path d="M11 30 V34" />
      <path d="M19 30 V34" />
      <path d="M27 30 V34" />
      <path d="M35 30 V34" />
      <path d="M43 30 V34" />
    </g>
  </svg>
);

/** Gentle Pastel Rain Cloud with Soft Drops Doodle (Rainy Hug Theme) */
export const DoodleRainCloud: React.FC<{
  className?: string;
  color?: string;
  size?: number;
}> = ({ className = '', color = '#5D92BD', size = 48 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 52 50"
    fill="none"
    aria-hidden="true"
    className={`pointer-events-none select-none ${className}`}
  >
    <path
      d="M14 27 H39 C43.5 27 46.5 24 46.5 20 C46.5 16.2 43.6 13.4 39.8 13.4 C38.6 8.5 34.2 5.5 29 5.5 C24.2 5.5 20.4 8.3 18.8 12.4 C17.9 12 17 11.8 16 11.8 C11.4 11.8 7.8 15.2 7.8 19.6 C7.8 23.8 10.6 27 14 27 Z"
      fill="#E3F1FC"
      stroke={color}
      strokeWidth="1.75"
      strokeLinejoin="round"
    />
    {/* Delicate rain drops */}
    <g stroke={color} strokeWidth="1.6" strokeLinecap="round">
      <path d="M17 32 L15 37" />
      <path d="M26 32 L24 38.5" />
      <path d="M35 32 L33 37" />
      <path d="M21 40 L19.5 44" strokeOpacity="0.65" />
      <path d="M30.5 40 L29 44" strokeOpacity="0.65" />
    </g>
  </svg>
);

/** Cute Mini Pastel Umbrella Doodle (Rainy Hug Theme) */
export const DoodleUmbrella: React.FC<{
  className?: string;
  canopyColor?: string;
  inkColor?: string;
  size?: number;
}> = ({ className = '', canopyColor = '#E7A8BC', inkColor = '#9B5870', size = 42 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 46 46"
    fill="none"
    aria-hidden="true"
    className={`pointer-events-none select-none ${className}`}
  >
    <path
      d="M7 24 C8 13 15 8 23 8 C31 8 38 13 39 24 C36 22 33 22 31 24 C28 22 25.5 22 23 24 C20.5 22 18 22 15 24 C13 22 10 22 7 24 Z"
      fill={canopyColor}
      fillOpacity="0.45"
      stroke={inkColor}
      strokeWidth="1.7"
      strokeLinejoin="round"
    />
    <path d="M23 5 V8" stroke={inkColor} strokeWidth="1.7" strokeLinecap="round" />
    <path d="M23 23 V36 C23 39.5 18.5 39.5 18.5 36.5" stroke={inkColor} strokeWidth="1.75" strokeLinecap="round" />
  </svg>
);

/** Hopeful Sprout Catching Raindrops Doodle (Rainy Hug Theme) */
export const DoodleSprout: React.FC<{
  className?: string;
  color?: string;
  size?: number;
}> = ({ className = '', color = '#4F8F6B', size = 40 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 44 44"
    fill="none"
    aria-hidden="true"
    className={`pointer-events-none select-none ${className}`}
  >
    {/* Ground arc */}
    <path d="M10 36 Q22 33 34 36" stroke="#8C7B6E" strokeOpacity="0.6" strokeWidth="1.6" strokeLinecap="round" />
    {/* Stem */}
    <path d="M22 35 V21" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
    {/* Left & right tender leaves */}
    <path
      d="M22 23 C14 23 11 16 14 12 C19 12 22 16 22 23 Z"
      fill={color}
      fillOpacity="0.26"
      stroke={color}
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
    <path
      d="M22 21 C30 21 33 14 30 10 C25 10 22 14 22 21 Z"
      fill={color}
      fillOpacity="0.2"
      stroke={color}
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
    {/* Tiny raindrop blessing */}
    <path
      d="M22 5.5 C22 5.5 24.5 9 24.5 10.6 C24.5 12 23.4 13 22 13 C20.6 13 19.5 12 19.5 10.6 C19.5 9 22 5.5 22 5.5 Z"
      fill="#8AC1EC"
      fillOpacity="0.65"
      stroke="#5D92BD"
      strokeWidth="1.1"
    />
  </svg>
);

/** Gentle Comforting Cat Nuzzling with Warm Heart Doodle (Rainy Hug Theme) */
export const DoodleComfortCat: React.FC<{
  className?: string;
  inkColor?: string;
  heartColor?: string;
  size?: number;
}> = ({ className = '', inkColor = '#567899', heartColor = '#D985A2', size = 54 }) => (
  <svg
    width={size}
    height={Math.round(size * 0.82)}
    viewBox="0 0 64 52"
    fill="none"
    aria-hidden="true"
    className={`pointer-events-none select-none ${className}`}
  >
    {/* Warm floating heart */}
    <path
      d="M32 13.5 C32 13.5 26 9.6 26 6.2 C26 4.4 27.4 3.2 29 3.2 C30.3 3.2 31.4 3.9 32 5 C32.6 3.9 33.7 3.2 35 3.2 C36.6 3.2 38 4.4 38 6.2 C38 9.6 32 13.5 32 13.5 Z"
      fill={heartColor}
      fillOpacity="0.58"
      stroke={heartColor}
      strokeWidth="1.2"
    />
    {/* Cozy seated cat leaning softly */}
    <path
      d="M20 24 L18.5 15 L26.5 19.2 C29.5 18.5 33.5 18.5 36.5 19.2 L44.5 15 L43 24 C46.5 28 47 37 44 45 H20 C17 37 17.5 28 20 24 Z"
      fill="#F3F8FD"
      stroke={inkColor}
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
    {/* Gentle closed comforting eyes */}
    <path d="M25 28 Q27 30 29 28" stroke={inkColor} strokeWidth="1.5" strokeLinecap="round" />
    <path d="M35 28 Q37 30 39 28" stroke={inkColor} strokeWidth="1.5" strokeLinecap="round" />
    <ellipse cx="22.8" cy="30.5" rx="2.3" ry="1.3" fill={heartColor} fillOpacity="0.6" />
    <ellipse cx="41.2" cy="30.5" rx="2.3" ry="1.3" fill={heartColor} fillOpacity="0.6" />
    <path d="M30 31.2 Q32 33 34 31.2" stroke={inkColor} strokeWidth="1.4" strokeLinecap="round" />
    {/* Soft curled tail */}
    <path d="M44 42 C51 42 54 37 51 33" stroke={inkColor} strokeWidth="1.75" strokeLinecap="round" />
  </svg>
);

/* ============================================================================
 * HTML5 Canvas 2D Helpers (so exported PNG faithfully preserves every doodle,
 * translucent washi tape, cat paperclip, binder clip, pushpin, stamp & cat art!)
 * ========================================================================== */

export function drawPlaidWashiTapeOnCanvas(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  angleRad: number,
  color: WashiColor = 'mint'
) {
  const pal = WASHI_PALETTE[color];
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angleRad);

  const hw = w / 2;
  const hh = h / 2;

  // Torn serrated edges path
  ctx.beginPath();
  ctx.moveTo(-hw + 5, -hh);
  ctx.lineTo(hw - 5, -hh);
  const teeth = 5;
  for (let i = 0; i < teeth; i++) {
    const ty = -hh + ((i + 0.5) * h) / teeth;
    const ny = -hh + ((i + 1) * h) / teeth;
    ctx.lineTo(hw, ty);
    ctx.lineTo(hw - 5, ny);
  }
  ctx.lineTo(-hw + 5, hh);
  for (let i = teeth - 1; i >= 0; i--) {
    const ty = -hh + ((i + 0.5) * h) / teeth;
    const ny = -hh + (i * h) / teeth;
    ctx.lineTo(-hw, ty);
    ctx.lineTo(-hw + 5, ny);
  }
  ctx.closePath();

  ctx.save();
  ctx.clip();

  // Translucent base
  ctx.globalAlpha = 0.82;
  ctx.fillStyle = pal.base;
  ctx.fillRect(-hw, -hh, w, h);

  // Plaid gingham stripes
  ctx.globalAlpha = 0.34;
  ctx.fillStyle = pal.stripeA;
  for (let x = -hw; x < hw; x += 18) {
    ctx.fillRect(x, -hh, 9, h);
  }
  for (let y = -hh; y < hh; y += 18) {
    ctx.fillRect(-hw, y, w, 9);
  }

  ctx.globalAlpha = 0.4;
  ctx.fillStyle = pal.stripeB;
  for (let x = -hw; x < hw; x += 18) {
    for (let y = -hh; y < hh; y += 18) {
      ctx.fillRect(x, y, 9, 9);
    }
  }

  ctx.restore();

  ctx.globalAlpha = 0.25;
  ctx.strokeStyle = pal.border;
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.restore();
}

export function drawPaperClipOnCanvas(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angleRad = 0.14,
  color = '#8B7B6B'
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angleRad);
  ctx.strokeStyle = color;
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-7, -8);
  ctx.lineTo(-7, 16);
  ctx.bezierCurveTo(-7, 24, 9, 24, 9, 16);
  ctx.lineTo(9, -12);
  ctx.bezierCurveTo(9, -19, -4, -19, -4, -12);
  ctx.lineTo(-4, 11);
  ctx.bezierCurveTo(-4, 16, 4.5, 16, 4.5, 11);
  ctx.lineTo(4.5, -8);
  ctx.stroke();
  ctx.restore();
}

export function drawCatPaperClipOnCanvas(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angleRad = 0.14,
  color = '#C48B3B'
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angleRad);
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-10, 4);
  ctx.lineTo(-10, -8);
  ctx.lineTo(-8, -19);
  ctx.lineTo(-2, -13);
  ctx.lineTo(2, -13);
  ctx.lineTo(8, -19);
  ctx.lineTo(10, -8);
  ctx.lineTo(10, 14);
  ctx.bezierCurveTo(10, 22, -8, 22, -8, 14);
  ctx.lineTo(-8, -2);
  ctx.bezierCurveTo(-8, -7, 5, -7, 5, -2);
  ctx.lineTo(5, 11);
  ctx.bezierCurveTo(5, 15, -3.5, 15, -3.5, 11);
  ctx.lineTo(-3.5, 1);
  ctx.stroke();
  ctx.restore();
}

export function drawMiniBinderClipOnCanvas(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angleRad = -0.06,
  color = '#E3A2B6',
  accentColor = '#C97F97'
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angleRad);
  // Wire handle
  ctx.strokeStyle = '#8A827A';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-5, -2);
  ctx.bezierCurveTo(-9, -12, -6, -18, 0, -18);
  ctx.bezierCurveTo(6, -18, 9, -12, 5, -2);
  ctx.stroke();

  // Body trapezoid
  ctx.fillStyle = color;
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-11, -2);
  ctx.lineTo(11, -2);
  ctx.lineTo(14, 16);
  ctx.lineTo(-14, 16);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawPushPinOnCanvas(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color = '#E98CA8',
  rimColor = '#C45B7B'
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.beginPath();
  ctx.ellipse(3, 5, 9.5, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = color;
  ctx.strokeStyle = rimColor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.beginPath();
  ctx.ellipse(-3.5, -3.5, 3, 1.8, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawSleepingCatDoodleOnCanvas(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale = 1,
  inkColor = '#6A5B9E'
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.strokeStyle = inkColor;
  ctx.fillStyle = `${inkColor}18`;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Body
  ctx.beginPath();
  ctx.moveTo(-22, 8);
  ctx.bezierCurveTo(-25, -4, -14, -12, 0, -12);
  ctx.bezierCurveTo(14, -12, 22, -5, 22, 5);
  ctx.bezierCurveTo(22, 11, 14, 13, 0, 13);
  ctx.lineTo(-16, 13);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Ears & head outline
  ctx.beginPath();
  ctx.moveTo(-18, -6);
  ctx.lineTo(-19, -16);
  ctx.lineTo(-11, -10);
  ctx.moveTo(-3, -10);
  ctx.lineTo(3, -16);
  ctx.lineTo(4, -6);
  ctx.stroke();

  // Closed eyes
  ctx.beginPath();
  ctx.moveTo(-15, -1);
  ctx.quadraticCurveTo(-12.5, 2, -10, -1);
  ctx.moveTo(-6, -1);
  ctx.quadraticCurveTo(-3.5, 2, -1, -1);
  ctx.stroke();

  // Tail
  ctx.beginPath();
  ctx.moveTo(20, 7);
  ctx.bezierCurveTo(28, 7, 29, 13, 21, 15);
  ctx.stroke();

  // Tiny Z
  ctx.font = '700 11px ui-monospace, monospace';
  ctx.fillStyle = inkColor;
  ctx.fillText('zZ', 13, -14);
  ctx.restore();
}

export function drawCatFaceDoodleOnCanvas(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale = 1,
  inkColor = '#5E5045'
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.strokeStyle = inkColor;
  ctx.fillStyle = `${inkColor}12`;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.beginPath();
  ctx.moveTo(-13, -3);
  ctx.lineTo(-15, -15);
  ctx.lineTo(-5, -9);
  ctx.quadraticCurveTo(0, -10.5, 5, -9);
  ctx.lineTo(15, -15);
  ctx.lineTo(13, -3);
  ctx.bezierCurveTo(16, 2, 15, 10, 10, 13);
  ctx.bezierCurveTo(5, 16, -5, 16, -10, 13);
  ctx.bezierCurveTo(-15, 10, -16, 2, -13, -3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = inkColor;
  ctx.beginPath();
  ctx.arc(-5.5, 1, 1.8, 0, Math.PI * 2);
  ctx.arc(5.5, 1, 1.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(242, 155, 178, 0.65)';
  ctx.beginPath();
  ctx.ellipse(-9.5, 4.5, 2.5, 1.4, 0, 0, Math.PI * 2);
  ctx.ellipse(9.5, 4.5, 2.5, 1.4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Whiskers
  ctx.strokeStyle = `${inkColor}AA`;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-20, 1);
  ctx.lineTo(-13, 2);
  ctx.moveTo(-19, 6);
  ctx.lineTo(-13, 5.5);
  ctx.moveTo(20, 1);
  ctx.lineTo(13, 2);
  ctx.moveTo(19, 6);
  ctx.lineTo(13, 5.5);
  ctx.stroke();
  ctx.restore();
}

export function drawCatPawPrintsOnCanvas(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color = '#B07B3C'
) {
  const drawSinglePaw = (px: number, py: number, rot: number, alpha: number) => {
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(rot);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(0, 2.5, 5, 3.8, 0, 0, Math.PI * 2);
    ctx.fill();
    const toes: [number, number][] = [
      [-5.2, -2.6],
      [-1.8, -4.8],
      [2.1, -4.8],
      [5.3, -2.5],
    ];
    toes.forEach(([tx, ty]) => {
      ctx.beginPath();
      ctx.arc(tx, ty, 1.9, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  };

  drawSinglePaw(x - 24, y + 7, -0.36, 0.42);
  drawSinglePaw(x, y, -0.22, 0.56);
  drawSinglePaw(x + 24, y - 7, -0.12, 0.7);
}

export function drawCatStampOnCanvas(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  color = '#B86A54',
  label = 'PURR DAY'
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(0.14);

  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.72;
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 3]);
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.stroke();

  ctx.setLineDash([]);
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(0, 0, 29, 0, Math.PI * 2);
  ctx.stroke();

  // Mini cat head
  ctx.beginPath();
  ctx.moveTo(-10, -4);
  ctx.lineTo(-12, -14);
  ctx.lineTo(-4, -9);
  ctx.quadraticCurveTo(0, -10.5, 4, -9);
  ctx.lineTo(12, -14);
  ctx.lineTo(10, -4);
  ctx.bezierCurveTo(13, 1, 12, 6, 8, 9);
  ctx.bezierCurveTo(4, 11.5, -4, 11.5, -8, 9);
  ctx.bezierCurveTo(-12, 6, -13, 1, -10, -4);
  ctx.closePath();
  ctx.fillStyle = `${color}1C`;
  ctx.fill();
  ctx.lineWidth = 1.8;
  ctx.stroke();

  ctx.fillStyle = color;
  ctx.font = '700 9px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(label, 0, 21);

  ctx.restore();
}

export function drawTornCardPathOnCanvas(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  tornTop = true,
  tornBottom = true
) {
  const step = 16;
  ctx.beginPath();
  ctx.moveTo(x, y + (tornTop ? 5 : 0));

  if (tornTop) {
    for (let px = x; px < x + w; px += step) {
      const mid = Math.min(px + step / 2, x + w);
      const end = Math.min(px + step, x + w);
      ctx.lineTo(mid, y);
      ctx.lineTo(end, y + 6);
    }
  } else {
    ctx.lineTo(x + w, y);
  }

  ctx.lineTo(x + w, y + h - (tornBottom ? 5 : 0));

  if (tornBottom) {
    for (let px = x + w; px > x; px -= step) {
      const mid = Math.max(px - step / 2, x);
      const end = Math.max(px - step, x);
      ctx.lineTo(mid, y + h);
      ctx.lineTo(end, y + h - 6);
    }
  } else {
    ctx.lineTo(x, y + h);
  }

  ctx.closePath();
}

export function drawDoodleStarOnCanvas(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  color = '#D99B38'
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = color;
  ctx.fillStyle = `${color}33`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.quadraticCurveTo(r * 0.15, -r * 0.15, r, 0);
  ctx.quadraticCurveTo(r * 0.15, r * 0.15, 0, r);
  ctx.quadraticCurveTo(-r * 0.15, r * 0.15, -r, 0);
  ctx.quadraticCurveTo(-r * 0.15, -r * 0.15, 0, -r);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawDoodleFlowerOnCanvas(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale = 1,
  petalColor = '#E087A6'
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.fillStyle = `${petalColor}3D`;
  ctx.strokeStyle = petalColor;
  ctx.lineWidth = 1.8;
  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 3);
    ctx.beginPath();
    ctx.ellipse(0, -10, 4.5, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = '#F3C65D';
  ctx.strokeStyle = '#C9942A';
  ctx.beginPath();
  ctx.arc(0, 0, 5.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawPeekingCatOnCanvas(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale = 1,
  variant: 'ginger' | 'calico' = 'ginger'
) {
  const fur = variant === 'calico' ? '#FFF8EF' : '#F4B878';
  const stroke = '#6A4D38';
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Ears
  ctx.fillStyle = variant === 'calico' ? '#E9A25B' : fur;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 2.4;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-22, -6);
  ctx.lineTo(-26, -24);
  ctx.lineTo(-9, -15);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = variant === 'calico' ? '#49423E' : fur;
  ctx.beginPath();
  ctx.moveTo(22, -6);
  ctx.lineTo(26, -24);
  ctx.lineTo(9, -15);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Head dome
  ctx.fillStyle = fur;
  ctx.beginPath();
  ctx.moveTo(-26, 12);
  ctx.bezierCurveTo(-26, -9, -16, -17, 0, -17);
  ctx.bezierCurveTo(16, -17, 26, -9, 26, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Happy eyes
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-13, -1);
  ctx.quadraticCurveTo(-10, -5, -7, -1);
  ctx.moveTo(7, -1);
  ctx.quadraticCurveTo(10, -5, 13, -1);
  ctx.stroke();

  // Cheeks
  ctx.fillStyle = 'rgba(244, 156, 174, 0.72)';
  ctx.beginPath();
  ctx.ellipse(-16.5, 3, 3.6, 2.1, 0, 0, Math.PI * 2);
  ctx.ellipse(16.5, 3, 3.6, 2.1, 0, 0, Math.PI * 2);
  ctx.fill();

  // Nose & mouth
  ctx.fillStyle = '#E5869C';
  ctx.beginPath();
  ctx.moveTo(-1.8, 1.5);
  ctx.lineTo(1.8, 1.5);
  ctx.lineTo(0, 3.6);
  ctx.closePath();
  ctx.fill();

  // Paws resting on paper edge
  ctx.fillStyle = fur;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(-16, 13, 6.8, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(16, 13, 6.8, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

export function drawDoodleSunOnCanvas(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale = 1,
  color = '#E7A23A'
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.1;
  ctx.lineCap = 'round';
  for (let i = 0; i < 8; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 4);
    ctx.beginPath();
    ctx.moveTo(0, -15);
    ctx.lineTo(0, -21);
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = '#FDE79B';
  ctx.beginPath();
  ctx.arc(0, 0, 11.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = '#9B6318';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-4.5, -1.5);
  ctx.quadraticCurveTo(-3.2, -3.5, -2, -1.5);
  ctx.moveTo(2, -1.5);
  ctx.quadraticCurveTo(3.2, -3.5, 4.5, -1.5);
  ctx.moveTo(-2.5, 2.5);
  ctx.quadraticCurveTo(0, 5, 2.5, 2.5);
  ctx.stroke();
  ctx.restore();
}

export function drawDoodleLeafOnCanvas(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale = 1,
  color = '#4E8C69'
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.strokeStyle = color;
  ctx.fillStyle = `${color}36`;
  ctx.lineWidth = 1.9;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.beginPath();
  ctx.moveTo(-14, 12);
  ctx.quadraticCurveTo(0, 0, 14, -12);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-5, 4);
  ctx.quadraticCurveTo(-11, -3, -2, -7);
  ctx.quadraticCurveTo(0, 0, -5, 4);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(2, -1);
  ctx.quadraticCurveTo(9, 4, 13, -3);
  ctx.quadraticCurveTo(7, -6, 2, -1);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawDoodleCoffeeOnCanvas(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale = 1,
  inkColor = '#8C6239'
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.strokeStyle = inkColor;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Steam lines
  ctx.globalAlpha = 0.65;
  [-6, 0, 6].forEach((sx) => {
    ctx.beginPath();
    ctx.moveTo(sx, -11);
    ctx.bezierCurveTo(sx - 2.5, -14, sx + 2.5, -17, sx, -20);
    ctx.stroke();
  });
  ctx.globalAlpha = 1;

  // Handle
  ctx.beginPath();
  ctx.moveTo(11, -4);
  ctx.bezierCurveTo(18, -4, 18, 9, 10, 9);
  ctx.stroke();

  // Cup body
  ctx.fillStyle = '#F5E5CE';
  ctx.beginPath();
  ctx.moveTo(-12, -7);
  ctx.lineTo(11, -7);
  ctx.lineTo(11, 7);
  ctx.bezierCurveTo(11, 13, 6, 16, -0.5, 16);
  ctx.bezierCurveTo(-7, 16, -12, 13, -12, 7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Saucer
  ctx.beginPath();
  ctx.moveTo(-15, 18);
  ctx.lineTo(14, 18);
  ctx.stroke();
  ctx.restore();
}

export function drawDoodleCloudOnCanvas(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale = 1,
  color = '#8CA894'
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-14, 10);
  ctx.lineTo(14, 10);
  ctx.bezierCurveTo(21, 10, 23, 2, 17, -2);
  ctx.bezierCurveTo(16, -10, 6, -13, 0, -7);
  ctx.bezierCurveTo(-5, -12, -16, -9, -16, -1);
  ctx.bezierCurveTo(-22, 1, -21, 10, -14, 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawDoodleMoonOnCanvas(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale = 1,
  color = '#846BB3'
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#EDE2FA';
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.arc(0, 0, 15, 0.35 * Math.PI, 1.65 * Math.PI, false);
  ctx.quadraticCurveTo(-2, 0, 6.8, 13.4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  drawDoodleStarOnCanvas(ctx, 13, 3, 6.5, '#D9A43A');
  ctx.restore();
}

export function drawDoodleBlanketOnCanvas(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale = 1,
  color = '#8C74BC'
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#EFE7FA';
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-13, -9);
  ctx.lineTo(13, -9);
  ctx.quadraticCurveTo(18, -9, 18, -4);
  ctx.lineTo(18, 4);
  ctx.quadraticCurveTo(18, 9, 13, 9);
  ctx.lineTo(-13, 9);
  ctx.quadraticCurveTo(-18, 9, -18, 4);
  ctx.lineTo(-18, -4);
  ctx.quadraticCurveTo(-18, -9, -13, -9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = `${color}88`;
  ctx.lineWidth = 1.2;
  ctx.setLineDash([3, 3]);
  ctx.beginPath();
  ctx.moveTo(-13, -3);
  ctx.lineTo(13, -3);
  ctx.moveTo(-13, 3);
  ctx.lineTo(13, 3);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.strokeStyle = `${color}AA`;
  ctx.lineWidth = 1.4;
  [-12, -4, 4, 12].forEach((tx) => {
    ctx.beginPath();
    ctx.moveTo(tx, 9);
    ctx.lineTo(tx, 13);
    ctx.stroke();
  });
  ctx.restore();
}

export function drawDoodleRainCloudOnCanvas(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale = 1,
  color = '#5D92BD'
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#E3F1FC';
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-14, 4);
  ctx.lineTo(14, 4);
  ctx.bezierCurveTo(21, 4, 23, -4, 17, -8);
  ctx.bezierCurveTo(16, -16, 6, -18, 0, -13);
  ctx.bezierCurveTo(-5, -17, -16, -14, -16, -6);
  ctx.bezierCurveTo(-22, -4, -21, 4, -14, 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.lineCap = 'round';
  ctx.lineWidth = 1.8;
  [
    [-9, 9, -11, 16],
    [0, 10, -2, 18],
    [9, 9, 7, 16],
  ].forEach(([x1, y1, x2, y2]) => {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  });
  ctx.restore();
}

export function drawDoodleUmbrellaOnCanvas(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale = 1,
  canopyColor = '#E7A8BC',
  inkColor = '#9B5870'
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.fillStyle = `${canopyColor}78`;
  ctx.strokeStyle = inkColor;
  ctx.lineWidth = 1.9;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.beginPath();
  ctx.arc(0, 2, 16, Math.PI, 0, false);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(0, -17);
  ctx.lineTo(0, -14);
  ctx.moveTo(0, 2);
  ctx.lineTo(0, 14);
  ctx.arc(-3, 14, 3, 0, Math.PI, false);
  ctx.stroke();
  ctx.restore();
}

export function drawDoodleSproutOnCanvas(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale = 1,
  color = '#4F8F6B'
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.strokeStyle = color;
  ctx.fillStyle = `${color}40`;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.beginPath();
  ctx.moveTo(0, 14);
  ctx.lineTo(0, -2);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(0, 1);
  ctx.bezierCurveTo(-11, 1, -13, -8, -8, -12);
  ctx.bezierCurveTo(-2, -12, 0, -6, 0, 1);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(0, -1);
  ctx.bezierCurveTo(11, -1, 13, -10, 8, -14);
  ctx.bezierCurveTo(2, -14, 0, -8, 0, -1);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawCheerfulCatDoodleOnCanvas(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale = 1,
  inkColor = '#B56B2A'
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#FFF4DF';
  ctx.strokeStyle = inkColor;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Body & head
  ctx.beginPath();
  ctx.moveTo(-12, -2);
  ctx.lineTo(-14, -15);
  ctx.lineTo(-4, -9);
  ctx.quadraticCurveTo(0, -10.5, 4, -9);
  ctx.lineTo(14, -15);
  ctx.lineTo(12, -2);
  ctx.bezierCurveTo(16, 3, 16, 13, 12, 18);
  ctx.lineTo(-12, 18);
  ctx.bezierCurveTo(-16, 13, -16, 3, -12, -2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Happy arc eyes & smile
  ctx.beginPath();
  ctx.moveTo(-7, 2);
  ctx.quadraticCurveTo(-5, -1, -3, 2);
  ctx.moveTo(3, 2);
  ctx.quadraticCurveTo(5, -1, 7, 2);
  ctx.moveTo(-2, 6);
  ctx.quadraticCurveTo(0, 9, 2, 6);
  ctx.stroke();

  // Rosy cheeks
  ctx.fillStyle = 'rgba(245, 155, 140, 0.72)';
  ctx.beginPath();
  ctx.ellipse(-9, 5, 2.5, 1.4, 0, 0, Math.PI * 2);
  ctx.ellipse(9, 5, 2.5, 1.4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Wagging tail
  ctx.strokeStyle = inkColor;
  ctx.beginPath();
  ctx.moveTo(13, 14);
  ctx.bezierCurveTo(21, 12, 23, 4, 18, -1);
  ctx.stroke();
  ctx.restore();
}

export function drawComfortCatDoodleOnCanvas(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale = 1,
  inkColor = '#567899',
  heartColor = '#D985A2'
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Floating heart above kitty
  ctx.fillStyle = `${heartColor}95`;
  ctx.beginPath();
  ctx.moveTo(0, -14);
  ctx.bezierCurveTo(-7, -18, -7, -25, -2.5, -25);
  ctx.bezierCurveTo(-0.8, -25, 0, -23.5, 0, -22.5);
  ctx.bezierCurveTo(0, -23.5, 0.8, -25, 2.5, -25);
  ctx.bezierCurveTo(7, -25, 7, -18, 0, -14);
  ctx.fill();

  ctx.fillStyle = '#F3F8FD';
  ctx.strokeStyle = inkColor;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.beginPath();
  ctx.moveTo(-12, -2);
  ctx.lineTo(-14, -12);
  ctx.lineTo(-5, -7);
  ctx.quadraticCurveTo(0, -8.5, 5, -7);
  ctx.lineTo(14, -12);
  ctx.lineTo(12, -2);
  ctx.bezierCurveTo(16, 3, 16, 12, 12, 17);
  ctx.lineTo(-12, 17);
  ctx.bezierCurveTo(-16, 12, -16, 3, -12, -2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Soft closed eyes
  ctx.beginPath();
  ctx.moveTo(-7, 2);
  ctx.quadraticCurveTo(-5, 4.5, -3, 2);
  ctx.moveTo(3, 2);
  ctx.quadraticCurveTo(5, 4.5, 7, 2);
  ctx.stroke();
  ctx.restore();
}

