import React, { useId } from 'react';
import { CAT_COATS } from '../data/dimensions';
import type { CatCoat, CatStage } from '../types/journal';

export type CatAnimState =
  | 'idle'
  | 'eating'
  | 'happy'
  | 'hungry'
  | 'sleeping'
  | 'scratching'
  | 'grooming'
  | 'walking'
  | 'playing';

interface CatSvgProps {
  coat: CatCoat;
  stage?: CatStage;
  animState?: CatAnimState;
  chubby?: boolean;
  locked?: boolean;
  size?: number;
  className?: string;
}

export const CatSvg: React.FC<CatSvgProps> = ({
  coat,
  stage = 2,
  animState = 'idle',
  chubby = false,
  locked = false,
  size = 120,
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const meta = CAT_COATS[coat];
  const ink = '#332924';

  if (locked) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 120 120"
        fill="none"
        className={`select-none overflow-hidden shrink-0 ${className}`}
        aria-label="น้องแมวปริศนา (ยังไม่ปลดล็อค)"
      >
        <ellipse
          cx="60"
          cy="107"
          rx="23"
          ry="5"
          fill="currentColor"
          className="text-black/10 dark:text-white/10"
        />
        <g className="cat-anim-breathe">
          {/* Mystery silhouette tail */}
          <path
            d="M80 92 C95 92, 103 76, 97 65 C93 58, 86 62, 89 69 C92 75, 88 83, 79 84 Z"
            fill="#CBD2CE"
            className="dark:fill-[#2B3731]"
            stroke="#7B8780"
            strokeWidth="2"
            strokeDasharray="4 3"
          />
          {/* Silhouette body */}
          <ellipse
            cx="60"
            cy="84"
            rx="24"
            ry="20"
            fill="#D9DFDC"
            className="dark:fill-[#26322C]"
            stroke="#7B8780"
            strokeWidth="2.2"
            strokeDasharray="4 3"
          />
          {/* Silhouette ears */}
          <path
            d="M38 45 L36 22 Q36 18 41 21 L53 33 Z"
            fill="#D9DFDC"
            className="dark:fill-[#26322C]"
            stroke="#7B8780"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M82 45 L84 22 Q84 18 79 21 L67 33 Z"
            fill="#D9DFDC"
            className="dark:fill-[#26322C]"
            stroke="#7B8780"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {/* Silhouette head */}
          <ellipse
            cx="60"
            cy="53"
            rx="25"
            ry="21.5"
            fill="#E3E8E5"
            className="dark:fill-[#2D3A33]"
            stroke="#7B8780"
            strokeWidth="2.2"
            strokeDasharray="4 3"
          />
          {/* Mystery Question Mark */}
          <text
            x="60"
            y="60"
            textAnchor="middle"
            fontSize="24"
            fontWeight="700"
            fill="#5E6B63"
            className="dark:fill-[#9BB0A4]"
          >
            ?
          </text>
          {/* Subtle Sparkles */}
          <circle cx="24" cy="36" r="2.2" fill="#D19A15" opacity="0.7" />
          <circle cx="96" cy="30" r="1.8" fill="#2F6B4F" opacity="0.7" />
          <circle cx="94" cy="44" r="1.4" fill="#D19A15" opacity="0.55" />
        </g>
      </svg>
    );
  }

  // Visual growth scaling from tiny kitten (stage 1) to strong adult champion (stage 4)
  const stageScale = stage === 1 ? 0.8 : stage === 2 ? 0.91 : stage === 3 ? 0.99 : 1.03;
  const stageTranslateY = stage === 1 ? 14 : stage === 2 ? 7 : stage === 3 ? 1 : -1;

  const isEating = animState === 'eating';
  const isHappy = animState === 'happy';
  const isHungry = animState === 'hungry';
  const isSleeping = animState === 'sleeping';
  const isScratching = animState === 'scratching';
  const isGrooming = animState === 'grooming';
  const isWalking = animState === 'walking';
  const isPlaying = animState === 'playing';

  const bodyRx = chubby ? 32 : 26;
  const bodyRy = chubby ? 25 : 22;
  const bodyCy = chubby ? 82 : 83;

  const eyeColor = coat === 'siamese' ? '#3B82C4' : '#2C2523';
  const innerEarColor =
    coat === 'tuxedo'
      ? '#E9A4B2'
      : coat === 'siamese'
      ? '#4A382E'
      : '#F4AEBA';

  const pawFill =
    coat === 'tuxedo'
      ? '#FFFFFF'
      : coat === 'siamese'
      ? meta.patchHex
      : meta.baseHex;

  const bodyAnimClass = isEating
    ? 'cat-anim-eat'
    : isWalking
    ? 'cat-anim-walk'
    : isPlaying
    ? 'cat-anim-play'
    : 'cat-anim-breathe';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      className={`select-none overflow-hidden shrink-0 ${className}`}
      aria-label={`${meta.nameTh} ระยะที่ ${stage}${chubby ? ' (ตุ้ยนุ้ย)' : ''}`}
    >
      <defs>
        <clipPath id={`body-clip-${uid}`}>
          <ellipse cx="60" cy={bodyCy} rx={bodyRx} ry={bodyRy} />
        </clipPath>
        <clipPath id={`head-clip-${uid}`}>
          <ellipse cx="60" cy="52" rx={chubby ? 28.5 : 27} ry={chubby ? 23.5 : 23} />
        </clipPath>
      </defs>

      {/* Soft ground shadow */}
      <ellipse
        cx="60"
        cy="107"
        rx={chubby ? 33 : stage === 1 ? 22 : 29}
        ry="5.5"
        fill="currentColor"
        className="text-black/10 dark:text-white/10"
      />

      {/* Stage 4 Champion aura */}
      {stage === 4 && (
        <circle
          cx="60"
          cy="60"
          r="47"
          fill={meta.collarHex}
          opacity="0.08"
        />
      )}

      <g
        transform={`translate(0 ${stageTranslateY}) scale(${stageScale})`}
        style={{ transformOrigin: '60px 106px' }}
      >
        <g className={bodyAnimClass}>
          {/* Swaying Tail */}
          <g className={isSleeping ? '' : 'cat-anim-tail'}>
            <path
              d={
                isSleeping
                  ? 'M82 95 C96 97, 102 91, 95 85 C89 81, 84 88, 79 90 Z'
                  : 'M82 92 C98 92, 108 74, 100 62 C95 55, 87 60, 91 68 C94 74, 90 83, 80 84 Z'
              }
              fill={
                coat === 'calico'
                  ? meta.patch2Hex
                  : coat === 'siamese'
                  ? meta.patchHex
                  : meta.baseHex
              }
              stroke={ink}
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            {coat === 'ginger' && !isSleeping && (
              <path
                d="M95 66 C99 66, 101 69, 98 73"
                stroke={meta.patchHex}
                strokeWidth="3"
                strokeLinecap="round"
              />
            )}
            {coat === 'tuxedo' && !isSleeping && (
              <circle cx="96" cy="64" r="4" fill="#FFFFFF" stroke={ink} strokeWidth="1.5" />
            )}
          </g>

          {/* Torso / Body */}
          <ellipse
            cx="60"
            cy={bodyCy}
            rx={bodyRx}
            ry={bodyRy}
            fill={meta.baseHex}
            stroke={ink}
            strokeWidth="2.5"
          />

          {/* Coat Body Patterns inside Body Clip */}
          <g clipPath={`url(#body-clip-${uid})`}>
            {coat === 'calico' && (
              <>
                <circle cx="40" cy="78" r="15" fill={meta.patchHex} />
                <circle cx="79" cy="86" r="14" fill={meta.patch2Hex} />
                <ellipse cx="60" cy="91" rx={chubby ? 17 : 13} ry="13" fill="#FFFFFF" />
              </>
            )}
            {coat === 'ginger' && (
              <>
                <ellipse cx="60" cy="90" rx={chubby ? 18 : 14} ry="14" fill={meta.patch2Hex} />
                <path d="M33 74 Q45 77 49 74" stroke={meta.patchHex} strokeWidth="3.5" strokeLinecap="round" />
                <path d="M31 83 Q43 86 47 83" stroke={meta.patchHex} strokeWidth="3.5" strokeLinecap="round" />
                <path d="M87 74 Q75 77 71 74" stroke={meta.patchHex} strokeWidth="3.5" strokeLinecap="round" />
                <path d="M89 83 Q77 86 73 83" stroke={meta.patchHex} strokeWidth="3.5" strokeLinecap="round" />
              </>
            )}
            {coat === 'tuxedo' && (
              <path d="M45 64 Q60 98 75 64 L73 105 L47 105 Z" fill="#FFFFFF" />
            )}
            {coat === 'siamese' && (
              <ellipse cx="60" cy="87" rx={chubby ? 19 : 15} ry="13" fill="#F9EFE0" opacity="0.85" />
            )}
            {coat === 'grey_blue' && (
              <ellipse cx="60" cy="89" rx={chubby ? 18 : 14} ry="14" fill={meta.patch2Hex} />
            )}
            {coat === 'white_cream' && (
              <ellipse cx="60" cy="89" rx={chubby ? 18 : 14} ry="13" fill="#FFFFFF" />
            )}
          </g>

          {/* Subtle cute round chubby belly curve */}
          {chubby && (
            <path
              d="M47 91 Q60 97 73 91"
              stroke={ink}
              strokeWidth="1.5"
              strokeLinecap="round"
              opacity="0.28"
              fill="none"
            />
          )}

          {/* Re-stroke body cleanly */}
          <ellipse
            cx="60"
            cy={bodyCy}
            rx={bodyRx}
            ry={bodyRy}
            fill="none"
            stroke={ink}
            strokeWidth="2.5"
          />

          {/* Stage 2+ Collar / Scarf */}
          {stage >= 2 && (
            <g>
              <path
                d="M40 66 Q60 74 80 66 Q80 71 60 77 Q40 71 40 66 Z"
                fill={meta.collarHex}
                stroke={ink}
                strokeWidth="2"
                strokeLinejoin="round"
              />
              {stage >= 3 && (
                <g>
                  <circle cx="60" cy="76.5" r="4.8" fill="#F5C84B" stroke={ink} strokeWidth="1.8" />
                  <circle cx="60" cy="77.2" r="1.1" fill={ink} />
                </g>
              )}
            </g>
          )}

          {/* Paws (adapted per activity) */}
          {isScratching ? (
            <g>
              {/* Raised swiping left paw */}
              <g className="cat-anim-scratch">
                <ellipse
                  cx="36"
                  cy="73"
                  rx="6.8"
                  ry="4.8"
                  transform="rotate(-24 36 73)"
                  fill={pawFill}
                  stroke={ink}
                  strokeWidth="2.2"
                />
                {/* Tiny playful claw marks */}
                <path
                  d="M25 65 L21 69 M26 70 L22 74 M28 75 L24 79"
                  stroke="#C26D27"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
              </g>
              {/* Grounded right paw */}
              <ellipse
                cx="72"
                cy="101"
                rx="6.5"
                ry="4.5"
                fill={pawFill}
                stroke={ink}
                strokeWidth="2.2"
              />
            </g>
          ) : isGrooming ? (
            <g>
              {/* Left paw grounded */}
              <ellipse
                cx="48"
                cy="101"
                rx="6.5"
                ry="4.5"
                fill={pawFill}
                stroke={ink}
                strokeWidth="2.2"
              />
              {/* Right paw lifted up near face for grooming */}
              <g className="cat-anim-groom">
                <ellipse
                  cx="73"
                  cy="67"
                  rx="6.2"
                  ry="4.8"
                  transform="rotate(-28 73 67)"
                  fill={pawFill}
                  stroke={ink}
                  strokeWidth="2.2"
                />
              </g>
            </g>
          ) : isWalking ? (
            <g>
              {/* Alternating stride paws */}
              <ellipse
                cx="44"
                cy="99"
                rx="6.5"
                ry="4.5"
                transform="rotate(-12 44 99)"
                fill={pawFill}
                stroke={ink}
                strokeWidth="2.2"
              />
              <ellipse
                cx="75"
                cy="102"
                rx="6.5"
                ry="4.5"
                transform="rotate(10 75 102)"
                fill={pawFill}
                stroke={ink}
                strokeWidth="2.2"
              />
            </g>
          ) : isPlaying ? (
            <g>
              {/* Playful batted left paw */}
              <ellipse
                cx="41"
                cy="95"
                rx="6.5"
                ry="4.5"
                transform="rotate(-18 41 95)"
                fill={pawFill}
                stroke={ink}
                strokeWidth="2.2"
              />
              <ellipse
                cx="72"
                cy="101"
                rx="6.5"
                ry="4.5"
                fill={pawFill}
                stroke={ink}
                strokeWidth="2.2"
              />
              {/* Little colorful toy ball beside paw */}
              <g>
                <circle cx="25" cy="98" r="6.5" fill="#E66983" stroke={ink} strokeWidth="1.8" />
                <path d="M21 95 Q25 99 29 95" stroke="#FFFDF8" strokeWidth="1.4" fill="none" />
              </g>
            </g>
          ) : (
            <g>
              {/* Default sitting front paws */}
              <ellipse
                cx="49"
                cy="101"
                rx="6.5"
                ry="4.5"
                fill={pawFill}
                stroke={ink}
                strokeWidth="2.2"
              />
              <ellipse
                cx="71"
                cy="101"
                rx="6.5"
                ry="4.5"
                fill={pawFill}
                stroke={ink}
                strokeWidth="2.2"
              />
            </g>
          )}

          {/* Head Group */}
          <g className={isSleeping ? '' : isGrooming ? 'cat-anim-groom' : 'cat-anim-head'}>
            {/* Left Ear */}
            <g className={isSleeping ? '' : 'cat-anim-ear'}>
              <path
                d="M36 42 L34 19 Q34 15 39 18 L52 31 Z"
                fill={
                  coat === 'calico'
                    ? meta.patchHex
                    : coat === 'siamese'
                    ? meta.patchHex
                    : meta.baseHex
                }
                stroke={ink}
                strokeWidth="2.5"
                strokeLinejoin="round"
              />
              <path d="M39 36 L38 23 L48 31 Z" fill={innerEarColor} />
            </g>

            {/* Right Ear */}
            <g className={isSleeping ? '' : 'cat-anim-ear'} style={{ animationDelay: '0.6s' }}>
              <path
                d="M84 42 L86 19 Q86 15 81 18 L68 31 Z"
                fill={
                  coat === 'calico'
                    ? meta.patch2Hex
                    : coat === 'siamese'
                    ? meta.patchHex
                    : meta.baseHex
                }
                stroke={ink}
                strokeWidth="2.5"
                strokeLinejoin="round"
              />
              <path d="M81 36 L82 23 L72 31 Z" fill={innerEarColor} />
            </g>

            {/* Head Base */}
            <ellipse
              cx="60"
              cy="51"
              rx={chubby ? 28.5 : 27}
              ry={chubby ? 23.5 : 23}
              fill={meta.baseHex}
              stroke={ink}
              strokeWidth="2.5"
            />

            {/* Head Coat Patterns */}
            <g clipPath={`url(#head-clip-${uid})`}>
              {coat === 'calico' && (
                <>
                  <circle cx="40" cy="36" r="15" fill={meta.patchHex} />
                  <circle cx="79" cy="37" r="14" fill={meta.patch2Hex} />
                </>
              )}
              {coat === 'ginger' && (
                <>
                  <path
                    d="M53 33 L56 41 L60 35 L64 41 L67 33"
                    fill="none"
                    stroke={meta.patchHex}
                    strokeWidth="2.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <ellipse cx="60" cy="59" rx="12" ry="8" fill={meta.patch2Hex} />
                  <path d="M35 49 H42 M36 54 H42" stroke={meta.patchHex} strokeWidth="2.4" strokeLinecap="round" />
                  <path d="M85 49 H78 M84 54 H78" stroke={meta.patchHex} strokeWidth="2.4" strokeLinecap="round" />
                </>
              )}
              {coat === 'tuxedo' && (
                <path d="M44 74 Q50 52 60 50 Q70 52 76 74 Z" fill="#FFFFFF" />
              )}
              {coat === 'siamese' && (
                <ellipse cx="60" cy="53" rx="16" ry="12" fill={meta.patchHex} />
              )}
              {coat === 'grey_blue' && (
                <ellipse cx="60" cy="59" rx="11" ry="7.5" fill={meta.patch2Hex} />
              )}
            </g>

            {/* Re-stroke Head */}
            <ellipse
              cx="60"
              cy="51"
              rx={chubby ? 28.5 : 27}
              ry={chubby ? 23.5 : 23}
              fill="none"
              stroke={ink}
              strokeWidth="2.5"
            />

            {/* Stage 4 Tiny Golden Crown */}
            {stage === 4 && (
              <path
                d="M50 28 L49 17 L55 22 L60 15 L65 22 L71 17 L70 28 Z"
                fill="#F6C84C"
                stroke={ink}
                strokeWidth="2"
                strokeLinejoin="round"
              />
            )}

            {/* Eyes */}
            {isSleeping ? (
              <g>
                <path
                  d="M44 50 Q49 54 54 50"
                  stroke={coat === 'tuxedo' || coat === 'siamese' ? '#FFFDF8' : ink}
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  fill="none"
                />
                <path
                  d="M66 50 Q71 54 76 50"
                  stroke={coat === 'tuxedo' || coat === 'siamese' ? '#FFFDF8' : ink}
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  fill="none"
                />
              </g>
            ) : isEating || isHappy || isGrooming ? (
              <g>
                <path
                  d="M44 50 Q49 44 54 50"
                  stroke={coat === 'tuxedo' || coat === 'siamese' ? '#FFFDF8' : ink}
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  fill="none"
                />
                <path
                  d="M66 50 Q71 44 76 50"
                  stroke={coat === 'tuxedo' || coat === 'siamese' ? '#FFFDF8' : ink}
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  fill="none"
                />
              </g>
            ) : (
              <g className="cat-anim-blink">
                {/* Left Eye */}
                <circle
                  cx="49"
                  cy="49"
                  r={stage === 1 ? 5.2 : 4.5}
                  fill={coat === 'white_cream' ? '#D68928' : eyeColor}
                />
                <circle cx="47.5" cy="47.4" r="1.8" fill="#FFFFFF" />
                {isHungry && <circle cx="50.5" cy="50.5" r="1" fill="#FFFFFF" />}

                {/* Right Eye */}
                <circle
                  cx="71"
                  cy="49"
                  r={stage === 1 ? 5.2 : 4.5}
                  fill={coat === 'white_cream' ? '#4C93B0' : eyeColor}
                />
                <circle cx="69.5" cy="47.4" r="1.8" fill="#FFFFFF" />
                {isHungry && <circle cx="72.5" cy="50.5" r="1" fill="#FFFFFF" />}
              </g>
            )}

            {/* Rosy Cheeks (extra rosy if chubby) */}
            <ellipse
              cx="40.5"
              cy="55.5"
              rx={chubby ? 5.4 : 4.2}
              ry={chubby ? 3.2 : 2.5}
              fill="#F68EA1"
              opacity={chubby ? 0.8 : 0.65}
            />
            <ellipse
              cx="79.5"
              cy="55.5"
              rx={chubby ? 5.4 : 4.2}
              ry={chubby ? 3.2 : 2.5}
              fill="#F68EA1"
              opacity={chubby ? 0.8 : 0.65}
            />

            {/* Nose */}
            <path d="M57.5 54 H62.5 L60 57 Z" fill="#EE8799" stroke={ink} strokeWidth="1.2" strokeLinejoin="round" />

            {/* Mouth */}
            {isEating ? (
              <ellipse cx="60" cy="60.5" rx="3.4" ry="2.8" fill="#E66C80" stroke={ink} strokeWidth="1.6" />
            ) : isGrooming ? (
              <>
                <path
                  d="M54.5 59 Q57.2 62 60 58.8 Q62.8 62 65.5 59"
                  stroke={ink}
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  fill="none"
                />
                {/* Cute pink tongue licking paw */}
                <path
                  d="M62 60 Q65 65 67 61"
                  fill="#F37B92"
                  stroke={ink}
                  strokeWidth="1.2"
                />
              </>
            ) : (
              <path
                d="M54.5 59 Q57.2 62 60 58.8 Q62.8 62 65.5 59"
                stroke={coat === 'tuxedo' && !isEating ? '#332924' : ink}
                strokeWidth="1.8"
                strokeLinecap="round"
                fill="none"
              />
            )}

            {/* Whiskers */}
            <g stroke={ink} strokeWidth="1.4" strokeLinecap="round" opacity="0.65">
              <line x1="29" y1="51" x2="38" y2="53" />
              <line x1="28" y1="56" x2="38" y2="56" />
              <line x1="91" y1="51" x2="82" y2="53" />
              <line x1="92" y1="56" x2="82" y2="56" />
            </g>
          </g>
        </g>

        {/* Eating Food Bowl */}
        {isEating && (
          <g transform="translate(60, 102)">
            <path
              d="M-14 0 H14 L17 9 H-17 Z"
              fill={meta.collarHex}
              stroke={ink}
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <ellipse cx="0" cy="0" rx="13" ry="3.2" fill="#F4C776" stroke={ink} strokeWidth="1.6" />
          </g>
        )}
      </g>

      {/* Sleeping Zzz bubble */}
      {isSleeping && (
        <g className="cat-anim-zzz">
          <text x="86" y="34" fontSize="13" fontWeight="700" fill="#5E6B63">
            z
          </text>
          <text x="95" y="23" fontSize="16" fontWeight="700" fill="#2F6B4F">
            Z
          </text>
        </g>
      )}

      {/* Floating Hearts when happy/petted/eating/playing */}
      {(isHappy || isEating || isPlaying) && (
        <g className="cat-anim-heart">
          <path
            d="M95 30 C95 26 90 25 89 29 C88 25 83 26 83 30 C83 35 89 39 89 39 C89 39 95 35 95 30 Z"
            fill="#E66983"
          />
          <path
            d="M28 24 C28 21 24 20 23 23 C22 20 18 21 18 24 C18 28 23 31 23 31 C23 31 28 28 28 24 Z"
            fill="#F494A6"
          />
        </g>
      )}

      {/* Hungry Thought Bubble when hungry */}
      {isHungry && (
        <g transform="translate(86, 12)">
          <circle cx="0" cy="18" r="2.5" fill="#FFFDF8" stroke={ink} strokeWidth="1.5" />
          <rect x="3" y="0" width="24" height="16" rx="8" fill="#FFFDF8" stroke={ink} strokeWidth="1.6" />
          <path d="M10 8 C13 5 17 5 20 8 C17 11 13 11 10 8 Z M20 8 L23 5 V11 Z" fill="#EC8F47" />
        </g>
      )}
    </svg>
  );
};
