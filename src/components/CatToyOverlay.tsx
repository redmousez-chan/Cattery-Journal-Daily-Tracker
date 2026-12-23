import React from 'react';
import type { CatToyType } from '../types/journal';

interface CatToyOverlayProps {
  toyType: CatToyType;
  /** Normalized 0..100 X coordinate inside the playfield */
  xPct: number;
  /** Normalized 0..100 Y coordinate inside the playfield */
  yPct: number;
  /** Dynamic tilt angle (degrees) for feather wand swing / fish wiggle */
  tiltDeg: number;
  /** Cumulative roll angle (degrees) for rolling yarn ball */
  rollDeg: number;
  /** Incrementing tick on playful catches/chomps for micro-bounce */
  bounceTick: number;
}

export const CatToyOverlay: React.FC<CatToyOverlayProps> = ({
  toyType,
  xPct,
  yPct,
  tiltDeg,
  rollDeg,
  bounceTick,
}) => {
  if (toyType === 'wand') {
    const clampedY = Math.max(12, Math.min(68, yPct));
    const clampedX = Math.max(8, Math.min(92, xPct));
    return (
      <div className="pointer-events-none absolute inset-0 z-30 overflow-visible">
        {/* Flexible wand rod & string from top-right to feather tip */}
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full overflow-visible"
          aria-hidden="true"
        >
          <path
            d={`M 98 2 Q ${(98 + clampedX) * 0.52} ${Math.max(4, clampedY * 0.45)} ${clampedX} ${clampedY}`}
            fill="none"
            stroke="#8B5E3C"
            strokeWidth="1.35"
            strokeLinecap="round"
            opacity="0.72"
          />
        </svg>
        {/* Swinging feather plume tip */}
        <div
          style={{
            left: `${clampedX}%`,
            top: `${clampedY}%`,
            transform: `translate(-50%, -25%) rotate(${Math.max(-34, Math.min(34, tiltDeg))}deg)`,
          }}
          className="absolute transition-transform duration-75 ease-out origin-top drop-shadow-sm"
        >
          <svg width="38" height="40" viewBox="0 0 38 40" aria-hidden="true">
            {/* Bell charm */}
            <circle cx="19" cy="6" r="3.4" fill="#F5C451" stroke="#B67A12" strokeWidth="1.1" />
            {/* Side emerald plume */}
            <path
              d="M18 9 C10 15, 7 25, 11 33 C15 28, 17 20, 19 11 Z"
              fill="#42A67A"
              opacity="0.92"
            />
            {/* Side coral plume */}
            <path
              d="M20 9 C28 15, 31 25, 27 33 C23 28, 21 20, 19 11 Z"
              fill="#F07167"
              opacity="0.92"
            />
            {/* Center warm gold plume */}
            <path
              d="M19 8 C14 18, 15 30, 19 37 C23 30, 24 18, 19 8 Z"
              fill="#F7B267"
            />
            <path d="M19 9 L19 34" stroke="#FFF6E5" strokeWidth="1.2" strokeLinecap="round" opacity="0.75" />
          </svg>
        </div>
      </div>
    );
  }

  if (toyType === 'laser') {
    const clampedX = Math.max(6, Math.min(94, xPct));
    const clampedY = Math.max(18, Math.min(90, yPct));
    return (
      <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
        {/* Subtle laser beam hint */}
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full"
          aria-hidden="true"
        >
          <line
            x1="50"
            y1="0"
            x2={clampedX}
            y2={clampedY}
            stroke="rgba(239, 68, 68, 0.22)"
            strokeWidth="0.9"
            strokeDasharray="2 2"
          />
        </svg>
        {/* Glowing pulsing red laser dot */}
        <div
          style={{
            left: `${clampedX}%`,
            top: `${clampedY}%`,
            transform: 'translate(-50%, -50%)',
          }}
          className="absolute flex items-center justify-center"
        >
          <span className="absolute w-9 h-9 rounded-full bg-red-500/25 blur-[4px] animate-ping" />
          <span className="absolute w-6 h-6 rounded-full bg-red-500/40 blur-[2px]" />
          <span className="relative w-3.5 h-3.5 rounded-full bg-[#FF2A2A] ring-2 ring-white/80 shadow-[0_0_12px_3px_rgba(239,68,68,0.85)]" />
        </div>
      </div>
    );
  }

  if (toyType === 'yarn') {
    const clampedX = Math.max(10, Math.min(90, xPct));
    // Yarn ball rolls along the floor track
    return (
      <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
        {/* Trailing loose yarn thread on the floor */}
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full"
          aria-hidden="true"
        >
          <path
            d={`M ${Math.max(4, clampedX - 18)} 88 Q ${Math.max(4, clampedX - 9)} 80 ${clampedX} 86`}
            fill="none"
            stroke="#D95D67"
            strokeWidth="1.6"
            strokeLinecap="round"
            opacity="0.65"
          />
        </svg>
        <div
          style={{
            left: `${clampedX}%`,
            bottom: '10px',
            transform: `translateX(-50%) rotate(${rollDeg}deg)`,
          }}
          className="absolute w-9 h-9 transition-transform duration-75 ease-out drop-shadow-sm"
        >
          <svg width="36" height="36" viewBox="0 0 36 36" aria-hidden="true">
            <circle cx="18" cy="18" r="15" fill="#E06C75" stroke="#B64954" strokeWidth="1.6" />
            <path d="M7 14 C13 10, 23 11, 29 17" fill="none" stroke="#F8D2D6" strokeWidth="1.6" strokeLinecap="round" opacity="0.85" />
            <path d="M6 20 C14 16, 22 18, 30 23" fill="none" stroke="#B64954" strokeWidth="1.5" strokeLinecap="round" opacity="0.7" />
            <path d="M12 6 C18 14, 19 22, 14 31" fill="none" stroke="#F8D2D6" strokeWidth="1.6" strokeLinecap="round" opacity="0.85" />
            <path d="M21 5 C24 13, 22 23, 18 32" fill="none" stroke="#B64954" strokeWidth="1.4" strokeLinecap="round" opacity="0.65" />
            <circle cx="13" cy="12" r="2.2" fill="#FFFFFF" opacity="0.35" />
          </svg>
        </div>
      </div>
    );
  }

  // 'fish' — bouncy plush mackerel
  const clampedX = Math.max(10, Math.min(90, xPct));
  const clampedY = Math.max(16, Math.min(76, yPct));
  const wiggleDeg = Math.max(-22, Math.min(22, tiltDeg * 0.8)) + (bounceTick % 2 === 0 ? 5 : -5);
  return (
    <div className="pointer-events-none absolute inset-0 z-30 overflow-visible">
      <div
        style={{
          left: `${clampedX}%`,
          top: `${clampedY}%`,
          transform: `translate(-50%, -50%) rotate(${wiggleDeg}deg)`,
        }}
        className="absolute toy-fish-bounce transition-transform duration-75 ease-out drop-shadow-md"
      >
        <svg width="46" height="30" viewBox="0 0 46 30" aria-hidden="true">
          {/* Tail fin */}
          <path d="M35 15 L44 7 L42 15 L44 23 Z" fill="#5D92B1" stroke="#36627D" strokeWidth="1.2" strokeLinejoin="round" />
          {/* Plump mackerel body */}
          <ellipse cx="20" cy="15" rx="17" ry="10.5" fill="#77B3D4" stroke="#36627D" strokeWidth="1.4" />
          {/* Soft cream belly */}
          <path d="M6 17 C12 24, 28 24, 34 17 C27 20, 13 20, 6 17 Z" fill="#F6F4EC" />
          {/* Cute mackerel stripes */}
          <path d="M16 6.5 L15 11.5 M21 5.8 L20 11.5 M26 6.5 L25 11.5" stroke="#2F5973" strokeWidth="1.5" strokeLinecap="round" opacity="0.7" />
          {/* Little fin */}
          <path d="M18 16 C21 15, 23 18, 19 20 Z" fill="#5D92B1" />
          {/* Stitched plush eye + rosy cheek */}
          <circle cx="10.5" cy="13.5" r="1.8" fill="#1F2B33" />
          <circle cx="9.9" cy="12.9" r="0.6" fill="#FFFFFF" />
          <ellipse cx="13.2" cy="16.2" rx="1.8" ry="1" fill="#F29CB0" opacity="0.85" />
        </svg>
      </div>
    </div>
  );
};
