import React from 'react';
import { getCatStageInfo, isCatChubby } from '../data/dimensions';
import type { CompanionCat } from '../types/journal';
import { CatSvg, type CatAnimState } from './CatSvg';

interface CatLivingRoomProps {
  cats: CompanionCat[];
  selectedCatId: string;
  onSelectCat: (catId: string) => void;
  pettedCatId?: string | null;
}

type LivingRoomPose = {
  activity: CatAnimState;
  labelTh: string;
  xPercent: number;
  bottomPx: number;
  roam?: boolean;
};

const LIVING_ROOM_POSES: LivingRoomPose[] = [
  {
    activity: 'scratching',
    labelTh: 'ขูดเล็บเล่น',
    xPercent: 18,
    bottomPx: 46,
  },
  {
    activity: 'sleeping',
    labelTh: 'งีบหลับสบาย',
    xPercent: 40,
    bottomPx: 88,
  },
  {
    activity: 'grooming',
    labelTh: 'เลียขนทำความสะอาด',
    xPercent: 60,
    bottomPx: 32,
  },
  {
    activity: 'walking',
    labelTh: 'เดินเล่นทั่วห้อง',
    xPercent: 48,
    bottomPx: 14,
    roam: true,
  },
  {
    activity: 'playing',
    labelTh: 'เล่นของเล่น',
    xPercent: 80,
    bottomPx: 36,
  },
];

export const CatLivingRoom: React.FC<CatLivingRoomProps> = ({
  cats,
  selectedCatId,
  onSelectCat,
  pettedCatId,
}) => {
  const unlockedCats = cats.filter((c) => c.unlocked);
  const lockedCats = cats.filter((c) => !c.unlocked);

  const catCount = cats.length;
  const spriteSize = catCount > 7 ? 58 : catCount > 4 ? 68 : 78;

  const getPoseForUnlocked = (idx: number): LivingRoomPose => {
    if (idx < LIVING_ROOM_POSES.length) return LIVING_ROOM_POSES[idx];
    const base = LIVING_ROOM_POSES[idx % LIVING_ROOM_POSES.length];
    const offset = ((idx - LIVING_ROOM_POSES.length) % 4) * 14 - 18;
    return {
      ...base,
      xPercent: Math.min(88, Math.max(12, base.xPercent + offset)),
      bottomPx: base.bottomPx + (idx % 2 === 0 ? 18 : -8),
    };
  };

  return (
    <section
      aria-label="ห้องนั่งเล่นรวมน้องแมว"
      className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-4 sm:p-5 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base sm:text-lg font-semibold">
            ห้องนั่งเล่นรวมแก๊งเหมียว ({cats.length} ตัว)
          </h2>
          <p className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
            น้องแมวทุกตัวกำลังใช้ชีวิตอยู่ในห้องนั่งเล่น — แตะที่ตัวน้องเพื่อเลือกดูแลหรือลูบหัวได้เลย
          </p>
        </div>
        <div className="flex items-center gap-3 text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
          <span>ปลดล็อคแล้ว {unlockedCats.length}</span>
          {lockedCats.length > 0 && <span>· รอปลดล็อค {lockedCats.length}</span>}
        </div>
      </div>

      {/* Cozy Illustrated Living Room Scene */}
      <div className="relative w-full h-[270px] sm:h-[310px] rounded-3xl overflow-hidden border border-black/8 dark:border-white/10 bg-[#FBF4E4] dark:bg-[#18221D] select-none">
        {/* Background Living Room Illustration (SVG backdrop) */}
        <svg
          viewBox="0 0 800 320"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          {/* Warm Wall */}
          <rect x="0" y="0" width="800" height="205" fill="#F8EFE0" className="dark:fill-[#1A2620]" />
          {/* Subtle Wallpaper Wainscoting */}
          <rect x="0" y="155" width="800" height="50" fill="#EFE4CE" className="dark:fill-[#15201B]" />
          <line x1="0" y1="155" x2="800" y2="155" stroke="#DFD1B5" className="dark:stroke-[#26362E]" strokeWidth="2" />

          {/* Sunlit Window */}
          <g transform="translate(275, 22)">
            <rect x="0" y="0" width="150" height="106" rx="8" fill="#D8ECFA" className="dark:fill-[#223440]" stroke="#B69977" strokeWidth="4" />
            {/* Soft clouds / sky */}
            <circle cx="42" cy="36" r="14" fill="#FFFFFF" opacity="0.7" className="dark:opacity-15" />
            <circle cx="56" cy="38" r="11" fill="#FFFFFF" opacity="0.7" className="dark:opacity-15" />
            <line x1="75" y1="0" x2="75" y2="106" stroke="#B69977" strokeWidth="3.5" />
            <line x1="0" y1="53" x2="150" y2="53" stroke="#B69977" strokeWidth="3.5" />
            {/* Curtain accents */}
            <path d="M-6 -2 H24 Q14 55 22 108 H-6 Z" fill="#E8D2B5" opacity="0.75" className="dark:fill-[#2A3A32]" />
            <path d="M156 -2 H126 Q136 55 128 108 H156 Z" fill="#E8D2B5" opacity="0.75" className="dark:fill-[#2A3A32]" />
          </g>

          {/* Warm Diagonal Sunlight Beam */}
          <polygon
            points="275,128 425,128 525,320 220,320"
            fill="#FFF7D6"
            opacity="0.34"
            className="dark:opacity-[0.06]"
          />

          {/* Potted Indoor Plant (Monstera) */}
          <g transform="translate(650, 92)">
            <path d="M12 68 Q-8 42 8 28 Q26 42 20 68" fill="#498863" />
            <path d="M22 68 Q18 32 36 24 Q46 44 30 68" fill="#2F6B4F" />
            <path d="M28 68 Q48 40 56 54 Q46 72 28 68" fill="#5FA380" />
            <polygon points="8,68 42,68 37,104 13,104" fill="#C97C5D" stroke="#6E4735" strokeWidth="2" />
            <rect x="5" y="64" width="40" height="7" rx="3" fill="#D88E70" stroke="#6E4735" strokeWidth="1.8" />
          </g>

          {/* Framed Cat Art on Wall */}
          <g transform="translate(510, 38)">
            <rect x="0" y="0" width="56" height="44" rx="5" fill="#FFFDF8" className="dark:fill-[#223029]" stroke="#A88968" strokeWidth="3" />
            <circle cx="28" cy="24" r="10" fill="#F4A656" opacity="0.55" />
            <path d="M21 18 L19 10 L25 14 M35 18 L37 10 L31 14" stroke="#6E5746" strokeWidth="1.8" fill="none" />
          </g>

          {/* Wooden Floorboards */}
          <rect x="0" y="205" width="800" height="115" fill="#E6CFAF" className="dark:fill-[#231E18]" />
          <g stroke="#D3B894" className="dark:stroke-[#2F2820]" strokeWidth="1.5">
            <line x1="0" y1="232" x2="800" y2="232" />
            <line x1="0" y1="262" x2="800" y2="262" />
            <line x1="0" y1="292" x2="800" y2="292" />
          </g>

          {/* Cozy Woven Rug in the Center */}
          <ellipse
            cx="470"
            cy="258"
            rx="165"
            ry="38"
            fill="#F4E9D7"
            className="dark:fill-[#2B3730]"
            stroke="#C7A987"
            strokeWidth="3"
            strokeDasharray="8 4"
          />

          {/* Cozy Sofa + Cushion (Left-Center) */}
          <g transform="translate(210, 126)">
            {/* Backrest */}
            <rect x="8" y="0" width="184" height="58" rx="16" fill="#6F8F7D" className="dark:fill-[#2D4739]" stroke="#3C5447" strokeWidth="2.5" />
            {/* Seat Cushions */}
            <rect x="14" y="42" width="84" height="28" rx="8" fill="#82A491" className="dark:fill-[#385746]" stroke="#3C5447" strokeWidth="2" />
            <rect x="102" y="42" width="84" height="28" rx="8" fill="#82A491" className="dark:fill-[#385746]" stroke="#3C5447" strokeWidth="2" />
            {/* Armrests */}
            <rect x="0" y="28" width="22" height="52" rx="9" fill="#5D7D6B" className="dark:fill-[#263C30]" stroke="#3C5447" strokeWidth="2.5" />
            <rect x="178" y="28" width="22" height="52" rx="9" fill="#5D7D6B" className="dark:fill-[#263C30]" stroke="#3C5447" strokeWidth="2.5" />
            {/* Sofa legs */}
            <rect x="16" y="78" width="8" height="12" rx="2" fill="#7D583B" />
            <rect x="176" y="78" width="8" height="12" rx="2" fill="#7D583B" />
            {/* Warm Throw Pillow */}
            <rect x="140" y="16" width="32" height="28" rx="8" transform="rotate(-8 140 16)" fill="#EAB676" stroke="#7D583B" strokeWidth="1.8" />
          </g>

          {/* Tall Sisal Scratching Post (Far Left) */}
          <g transform="translate(46, 128)">
            <rect x="4" y="88" width="76" height="14" rx="5" fill="#9E734E" stroke="#5E4028" strokeWidth="2" />
            {/* Sisal rope column */}
            <rect x="33" y="22" width="18" height="68" fill="#DFC394" stroke="#5E4028" strokeWidth="2" />
            <g stroke="#B8965E" strokeWidth="1.6">
              <line x1="34" y1="32" x2="50" y2="34" />
              <line x1="34" y1="42" x2="50" y2="44" />
              <line x1="34" y1="52" x2="50" y2="54" />
              <line x1="34" y1="62" x2="50" y2="64" />
              <line x1="34" y1="72" x2="50" y2="74" />
            </g>
            {/* Top plush perch */}
            <rect x="18" y="12" width="48" height="13" rx="6" fill="#C48F65" stroke="#5E4028" strokeWidth="2" />
            {/* Dangling pompom toy */}
            <line x1="60" y1="25" x2="64" y2="42" stroke="#5E4028" strokeWidth="1.5" />
            <circle cx="64" cy="45" r="4.5" fill="#E66983" stroke="#5E4028" strokeWidth="1.4" />
          </g>

          {/* Cozy Cardboard Box & Feather Wand (Right Toy Corner) */}
          <g transform="translate(650, 210)">
            {/* Feather wand toy */}
            <path d="M55 48 Q75 18 96 10" stroke="#7D583B" strokeWidth="2.5" fill="none" />
            <path d="M96 10 Q108 4 114 14 Q102 18 96 10" fill="#DF7C9A" />
            {/* Yarn ball */}
            <circle cx="18" cy="54" r="10" fill="#5D9BD1" stroke="#332924" strokeWidth="1.8" />
            <path d="M12 50 Q18 55 24 50 M13 57 Q19 52 24 58" stroke="#FFFDF8" strokeWidth="1.4" fill="none" />
          </g>
        </svg>

        {/* Render ALL Owned Cats in Living Room with Distinct Postures */}
        {unlockedCats.map((cat, idx) => {
          const pose = getPoseForUnlocked(idx);
          const stage = getCatStageInfo(cat.xp).stage;
          const chubby = isCatChubby(cat);
          const isSelected = cat.id === selectedCatId;
          const isPetted = pettedCatId === cat.id;
          const activePose: CatAnimState = isPetted ? 'happy' : pose.activity;

          return (
            <div
              key={cat.id}
              style={{
                left: `${pose.xPercent}%`,
                bottom: `${pose.bottomPx}px`,
                transform: 'translateX(-50%)',
                zIndex: Math.round(350 - pose.bottomPx),
              }}
              className="absolute"
            >
              <div className={pose.roam && !isPetted ? 'cat-roam-x' : ''}>
                <button
                  type="button"
                  onClick={() => onSelectCat(cat.id)}
                  title={`${cat.name} (${pose.labelTh}) — แตะเพื่อเลือกดูแล`}
                  className={`group flex flex-col items-center focus:outline-none transition-transform hover:scale-105 active:scale-95 ${
                    isSelected ? 'drop-shadow-md' : ''
                  }`}
                >
                  <CatSvg
                    coat={cat.coat}
                    stage={stage}
                    animState={activePose}
                    chubby={chubby}
                    size={spriteSize}
                  />
                  <span
                    className={`-mt-1 px-2 py-0.5 rounded-lg text-[10px] font-medium whitespace-nowrap border transition-colors ${
                      isSelected
                        ? 'bg-[#2F6B4F] text-white border-[#2F6B4F]'
                        : 'bg-white/90 dark:bg-[#17211C]/90 text-[#1A2620] dark:text-white border-black/10 dark:border-white/15'
                    }`}
                  >
                    {cat.name}
                    {chubby ? ' · อ้วนตุ้ย' : ''}
                  </span>
                  <span className="text-[9px] text-[#5E6B63] dark:text-[#C5D1CA] bg-white/70 dark:bg-[#101714]/70 px-1.5 rounded mt-0.5 whitespace-nowrap">
                    {pose.labelTh}
                  </span>
                </button>
              </div>
            </div>
          );
        })}

        {/* Locked Mystery Cats peeking curiously at bottom-right */}
        {lockedCats.map((cat, idx) => (
          <div
            key={cat.id}
            style={{
              right: `${6 + idx * 11}%`,
              bottom: '16px',
              zIndex: 25,
            }}
            className="absolute"
          >
            <button
              type="button"
              onClick={() => onSelectCat(cat.id)}
              title="น้องแมวปริศนา (รอปลดล็อค)"
              className="flex flex-col items-center focus:outline-none opacity-85 hover:opacity-100"
            >
              <CatSvg coat={cat.coat} stage={1} locked size={Math.max(52, spriteSize - 10)} />
              <span className="-mt-1 px-2 py-0.5 rounded-lg text-[10px] font-medium bg-white/85 dark:bg-[#17211C]/85 border border-black/10 dark:border-white/15 whitespace-nowrap">
                แมวปริศนา
              </span>
            </button>
          </div>
        ))}

        {cats.length === 0 && (
          <div className="absolute inset-0 flex items-center justify-center text-xs text-[#5E6B63] dark:text-[#98A69D]">
            ยังไม่มีน้องแมวในห้องนั่งเล่น ลองตั้งเป้าหมายแรกเพื่อรับน้องแมวมาอยู่ด้วยกันนะ
          </div>
        )}
      </div>
    </section>
  );
};
