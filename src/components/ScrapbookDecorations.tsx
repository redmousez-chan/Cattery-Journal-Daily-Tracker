import React, { useId } from 'react';

export type WashiColor = 'pink' | 'mint' | 'sky' | 'lavender' | 'honey' | 'kraft';

const WASHI_PALETTE: Record<
  WashiColor,
  { base: string; stripeA: string; stripeB: string; border: string }
> = {
  pink: {
    base: '#F7C6D6',
    stripeA: '#E595B0',
    stripeB: '#FFF2F6',
    border: '#D986A2',
  },
  mint: {
    base: '#C8E6D2',
    stripeA: '#8BC4A0',
    stripeB: '#F1FBF4',
    border: '#78B58F',
  },
  sky: {
    base: '#C6E2F7',
    stripeA: '#8ABCE6',
    stripeB: '#F0F8FF',
    border: '#79AFDB',
  },
  lavender: {
    base: '#DDD0F4',
    stripeA: '#B399E3',
    stripeB: '#F6F2FE',
    border: '#A488D6',
  },
  honey: {
    base: '#F7E3AE',
    stripeA: '#E5BD68',
    stripeB: '#FFF9E8',
    border: '#D6AA4F',
  },
  kraft: {
    base: '#E7D3B5',
    stripeA: '#C7A373',
    stripeB: '#FAF3E7',
    border: '#B8915E',
  },
};

interface WashiTapeProps {
  color?: WashiColor;
  variant?: 'plaid' | 'dots' | 'stripes';
  className?: string;
  width?: number;
  height?: number;
}

/**
 * Translucent hand-torn plaid / gingham / polka-dot Washi Tape SVG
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
            <circle cx="4" cy="4" r="2" fill={pal.stripeB} fillOpacity="0.85" />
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
export const DoodleFlower: React.FC<{ className?: string; petalColor?: string; centerColor?: string }> = ({
  className = '',
  petalColor = '#E087A6',
  centerColor = '#F3C65D',
}) => (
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
      <path
        d="M38.5 31.5 L41.5 31.5 L40 33.4 Z"
        fill="#E5869C"
      />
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
      <ellipse cx="24" cy="43" rx="6.5" ry="4.5" fill={variant === 'tuxedo' ? '#FFFFFF' : fur} stroke={stroke} strokeWidth="2" />
      <ellipse cx="56" cy="43" rx="6.5" ry="4.5" fill={variant === 'tuxedo' ? '#FFFFFF' : fur} stroke={stroke} strokeWidth="2" />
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
 * HTML5 Canvas 2D Helpers (so exported PNG faithfully preserves every doodle,
 * translucent plaid washi tape, paperclip, torn edge & peeking cat!)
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
