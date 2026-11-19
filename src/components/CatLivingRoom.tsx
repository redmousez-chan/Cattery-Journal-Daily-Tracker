import React, { useMemo, useState } from 'react';
import { Fish, Heart, Target, Utensils, X } from 'lucide-react';
import {
  CAT_COATS,
  DIMENSION_MAP,
  getCatStageInfo,
  isCatChubby,
} from '../data/dimensions';
import { FOOD_PORTIONS, type FeedPortionType } from '../hooks/useJournalStore';
import type { AppLanguage, CompanionCat, Goal } from '../types/journal';
import { CatSvg, type CatAnimState } from './CatSvg';

interface CatLivingRoomProps {
  cats: CompanionCat[];
  goals?: Goal[];
  selectedCatId: string;
  onSelectCat: (catId: string) => void;
  onPetCat?: (catId: string) => void;
  onFeedCat?: (catId: string, portion: FeedPortionType) => void;
  onNavigateGoals?: () => void;
  pettedCatId?: string | null;
  placedItems?: string[];
  sparkleItemId?: string | null;
  language?: AppLanguage;
}

type LivingRoomPose = {
  activity: CatAnimState;
  labelTh: string;
  labelEn: string;
  xPercent: number;
  bottomPx: number;
  roam?: boolean;
};

const LIVING_ROOM_POSES: LivingRoomPose[] = [
  {
    activity: 'scratching',
    labelTh: 'ขูดเล็บเล่น',
    labelEn: 'Scratching',
    xPercent: 18,
    bottomPx: 46,
  },
  {
    activity: 'sleeping',
    labelTh: 'งีบหลับสบาย',
    labelEn: 'Napping',
    xPercent: 40,
    bottomPx: 88,
  },
  {
    activity: 'grooming',
    labelTh: 'เลียขนทำความสะอาด',
    labelEn: 'Grooming',
    xPercent: 60,
    bottomPx: 32,
  },
  {
    activity: 'walking',
    labelTh: 'เดินเล่นทั่วห้อง',
    labelEn: 'Wandering',
    xPercent: 48,
    bottomPx: 14,
    roam: true,
  },
  {
    activity: 'playing',
    labelTh: 'เล่นของเล่น',
    labelEn: 'Playing',
    xPercent: 80,
    bottomPx: 36,
  },
];

// Coordinates in viewBox="0 0 800 320" for newly purchased toy "ปิ๊งๆ" sparkle overlay
const ITEM_SPARKLE_COORDS: Record<string, { x: number; y: number }> = {
  warm_lamp: { x: 175, y: 108 },
  cat_tree: { x: 612, y: 122 },
  catnip_pot: { x: 412, y: 112 },
  water_fountain: { x: 464, y: 210 },
  plush_bed: { x: 387, y: 252 },
  cat_tunnel: { x: 554, y: 244 },
  cardboard_fort: { x: 161, y: 238 },
  ball_track: { x: 288, y: 266 },
};

export const CatLivingRoom: React.FC<CatLivingRoomProps> = ({
  cats,
  goals = [],
  selectedCatId,
  onSelectCat,
  onPetCat,
  onFeedCat,
  onNavigateGoals,
  pettedCatId,
  placedItems = [],
  sparkleItemId = null,
  language = 'th',
}) => {
  const isEn = language === 'en';
  const locale = isEn ? 'en-US' : 'th-TH';
  const [inspectedCatId, setInspectedCatId] = useState<string | null>(null);
  const [popoverNote, setPopoverNote] = useState<string>('');

  const hasItem = (id: string) => placedItems.includes(id);
  const unlockedCats = cats.filter((c) => c.unlocked);
  const lockedCats = cats.filter((c) => !c.unlocked);

  const inspectedCat = useMemo(
    () => (inspectedCatId ? cats.find((c) => c.id === inspectedCatId) || null : null),
    [cats, inspectedCatId]
  );

  const inspectedGoal = useMemo(
    () => (inspectedCat ? goals.find((g) => g.id === inspectedCat.goalId) || null : null),
    [inspectedCat, goals]
  );

  const catCount = cats.length;
  const spriteSize = catCount > 7 ? 56 : catCount > 4 ? 66 : 76;

  const getGoalBadgeText = (cat: CompanionCat) => {
    const linked = goals.find((g) => g.id === cat.goalId);
    const dim = DIMENSION_MAP[cat.dimension];
    const rawTitle = linked?.title || cat.goalTitle || (isEn ? dim.labelEn : dim.labelTh);
    const shortened = rawTitle.length > 16 ? `${rawTitle.slice(0, 15)}…` : rawTitle;
    return {
      dimColor: dim.accentHex,
      dimLabel: isEn ? dim.labelEn : dim.labelTh,
      shortGoal: shortened,
      fullGoal: rawTitle,
    };
  };

  const handleCatTap = (cat: CompanionCat) => {
    onSelectCat(cat.id);
    setInspectedCatId(cat.id);
    setPopoverNote('');
  };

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

  const sparklePos = sparkleItemId ? ITEM_SPARKLE_COORDS[sparkleItemId] : null;

  return (
    <section
      aria-label={isEn ? 'Cat Living Room' : 'ห้องนั่งเล่นรวมน้องแมว'}
      className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-4 sm:p-5 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base sm:text-lg font-semibold">
            {isEn
              ? `Cozy Cat Living Room (${cats.length})`
              : `ห้องนั่งเล่นรวมแก๊งเหมียว (${cats.length} ตัว)`}
          </h2>
          <p className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
            {isEn
              ? 'Each cat represents one of your goals — tap any cat to view their profile, goal progress, and feed them.'
              : 'ใต้ตัวน้องแมวจะบอกว่าดูแลเป้าหมายเรื่องไหน — จิ้มที่ตัวน้องแมวเพื่อดูข้อมูลและดูแลได้ทันที'}
          </p>
        </div>
        <div className="flex items-center gap-3 text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
          <span>
            {isEn ? `Unlocked ${unlockedCats.length}` : `ปลดล็อคแล้ว ${unlockedCats.length}`}
          </span>
          {lockedCats.length > 0 && (
            <span>
              · {isEn ? `Mystery ${lockedCats.length}` : `รอปลดล็อค ${lockedCats.length}`}
            </span>
          )}
        </div>
      </div>

      {/* Cozy Illustrated Living Room Scene — isolate + z-0 keeps all cats strictly inside this stacking context */}
      <div className="relative isolate z-0 w-full h-[270px] sm:h-[310px] rounded-3xl overflow-hidden border border-black/8 dark:border-white/10 bg-[#FBF4E4] dark:bg-[#18221D] select-none">
        {/* Background Living Room Illustration (SVG backdrop) */}
        <svg
          viewBox="0 0 800 320"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 w-full h-full pointer-events-none z-0"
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
            <circle cx="42" cy="36" r="14" fill="#FFFFFF" opacity="0.7" className="dark:opacity-15" />
            <circle cx="56" cy="38" r="11" fill="#FFFFFF" opacity="0.7" className="dark:opacity-15" />
            <line x1="75" y1="0" x2="75" y2="106" stroke="#B69977" strokeWidth="3.5" />
            <line x1="0" y1="53" x2="150" y2="53" stroke="#B69977" strokeWidth="3.5" />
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
            <rect x="8" y="0" width="184" height="58" rx="16" fill="#6F8F7D" className="dark:fill-[#2D4739]" stroke="#3C5447" strokeWidth="2.5" />
            <rect x="14" y="42" width="84" height="28" rx="8" fill="#82A491" className="dark:fill-[#385746]" stroke="#3C5447" strokeWidth="2" />
            <rect x="102" y="42" width="84" height="28" rx="8" fill="#82A491" className="dark:fill-[#385746]" stroke="#3C5447" strokeWidth="2" />
            <rect x="0" y="28" width="22" height="52" rx="9" fill="#5D7D6B" className="dark:fill-[#263C30]" stroke="#3C5447" strokeWidth="2.5" />
            <rect x="178" y="28" width="22" height="52" rx="9" fill="#5D7D6B" className="dark:fill-[#263C30]" stroke="#3C5447" strokeWidth="2.5" />
            <rect x="16" y="78" width="8" height="12" rx="2" fill="#7D583B" />
            <rect x="176" y="78" width="8" height="12" rx="2" fill="#7D583B" />
            <rect x="140" y="16" width="32" height="28" rx="8" transform="rotate(-8 140 16)" fill="#EAB676" stroke="#7D583B" strokeWidth="1.8" />
          </g>

          {/* Tall Sisal Scratching Post (Far Left) */}
          <g transform="translate(46, 128)">
            <rect x="4" y="88" width="76" height="14" rx="5" fill="#9E734E" stroke="#5E4028" strokeWidth="2" />
            <rect x="33" y="22" width="18" height="68" fill="#DFC394" stroke="#5E4028" strokeWidth="2" />
            <g stroke="#B8965E" strokeWidth="1.6">
              <line x1="34" y1="32" x2="50" y2="34" />
              <line x1="34" y1="42" x2="50" y2="44" />
              <line x1="34" y1="52" x2="50" y2="54" />
              <line x1="34" y1="62" x2="50" y2="64" />
              <line x1="34" y1="72" x2="50" y2="74" />
            </g>
            <rect x="18" y="12" width="48" height="13" rx="6" fill="#C48F65" stroke="#5E4028" strokeWidth="2" />
            <line x1="60" y1="25" x2="64" y2="42" stroke="#5E4028" strokeWidth="1.5" />
            <circle cx="64" cy="45" r="4.5" fill="#E66983" stroke="#5E4028" strokeWidth="1.4" />
          </g>

          {/* Feather Wand & Yarn Ball (Right Toy Corner) */}
          <g transform="translate(650, 210)">
            <path d="M55 48 Q75 18 96 10" stroke="#7D583B" strokeWidth="2.5" fill="none" />
            <path d="M96 10 Q108 4 114 14 Q102 18 96 10" fill="#DF7C9A" />
            <circle cx="18" cy="54" r="10" fill="#5D9BD1" stroke="#332924" strokeWidth="1.8" />
            <path d="M12 50 Q18 55 24 50 M13 57 Q19 52 24 58" stroke="#FFFDF8" strokeWidth="1.4" fill="none" />
          </g>

          {/* === UNLOCKABLE MILESTONE SHOP DECOR & TOYS === */}
          {hasItem('warm_lamp') && (
            <g transform="translate(155, 72)">
              <circle cx="20" cy="24" r="46" fill="#FFE08A" opacity="0.28" className="dark:opacity-20" />
              <line x1="20" y1="36" x2="20" y2="140" stroke="#7D5A3B" strokeWidth="4" />
              <ellipse cx="20" cy="142" rx="18" ry="5" fill="#7D5A3B" />
              <polygon points="4,36 36,36 30,8 10,8" fill="#F7D488" stroke="#8C6239" strokeWidth="2" />
            </g>
          )}

          {hasItem('cat_tree') && (
            <g transform="translate(566, 62)">
              <rect x="8" y="138" width="84" height="12" rx="5" fill="#A67C52" stroke="#5E4028" strokeWidth="2" />
              <rect x="24" y="84" width="12" height="56" fill="#DFC394" stroke="#5E4028" strokeWidth="1.8" />
              <rect x="64" y="42" width="12" height="98" fill="#DFC394" stroke="#5E4028" strokeWidth="1.8" />
              <rect x="12" y="74" width="44" height="32" rx="6" fill="#C99A70" stroke="#5E4028" strokeWidth="2" />
              <circle cx="34" cy="92" r="10" fill="#5E4028" />
              <rect x="44" y="34" width="52" height="12" rx="6" fill="#E9C79B" stroke="#5E4028" strokeWidth="2" />
              <path d="M48 46 Q70 60 92 46" fill="#F6E5CC" stroke="#5E4028" strokeWidth="1.6" />
            </g>
          )}

          {hasItem('catnip_pot') && (
            <g transform="translate(394, 92)">
              <path d="M10 28 Q2 10 14 4 Q22 14 16 28" fill="#5FA380" />
              <path d="M16 28 Q16 6 28 8 Q32 18 22 28" fill="#2F6B4F" />
              <path d="M22 28 Q34 12 38 22 Q32 30 22 28" fill="#7AC49D" />
              <polygon points="6,28 32,28 28,44 10,44" fill="#D5865E" stroke="#6E4735" strokeWidth="1.8" />
            </g>
          )}

          {hasItem('water_fountain') && (
            <g transform="translate(442, 198)">
              <ellipse cx="22" cy="24" rx="22" ry="9" fill="#82BCE0" stroke="#35699E" strokeWidth="2" />
              <rect x="2" y="12" width="40" height="12" rx="6" fill="#EBF6FC" stroke="#35699E" strokeWidth="2" />
              <path d="M22 12 Q22 0 16 4 M22 12 Q22 0 28 4" stroke="#5AA7DA" strokeWidth="2.2" fill="none" strokeLinecap="round" />
            </g>
          )}

          {hasItem('plush_bed') && (
            <g transform="translate(345, 232)">
              <ellipse cx="42" cy="24" rx="42" ry="18" fill="#F8E7CE" stroke="#C59D73" strokeWidth="2.2" />
              <ellipse cx="42" cy="22" rx="28" ry="11" fill="#FFF7EB" stroke="#DFC09C" strokeWidth="1.6" />
            </g>
          )}

          {hasItem('cat_tunnel') && (
            <g transform="translate(500, 224)">
              <rect x="14" y="6" width="84" height="36" rx="18" fill="#E998A9" stroke="#8C4859" strokeWidth="2" />
              <ellipse cx="18" cy="24" rx="11" ry="18" fill="#63323F" stroke="#8C4859" strokeWidth="2" />
              <ellipse cx="94" cy="24" rx="11" ry="18" fill="#F4B6C2" stroke="#8C4859" strokeWidth="2" />
              <circle cx="54" cy="14" r="5" fill="#F6D07C" />
            </g>
          )}

          {hasItem('cardboard_fort') && (
            <g transform="translate(128, 212)">
              <rect x="0" y="14" width="66" height="42" rx="4" fill="#D4A673" stroke="#7A5632" strokeWidth="2" />
              <polygon points="0,14 14,2 52,2 66,14" fill="#C49460" stroke="#7A5632" strokeWidth="2" />
              <path d="M20 56 V36 Q33 24 46 36 V56 Z" fill="#5A3E24" />
            </g>
          )}

          {hasItem('ball_track') && (
            <g transform="translate(262, 248)">
              <ellipse cx="26" cy="28" rx="26" ry="9" fill="#64A586" stroke="#2F6B4F" strokeWidth="1.8" />
              <ellipse cx="26" cy="19" rx="20" ry="7" fill="#7AC49D" stroke="#2F6B4F" strokeWidth="1.8" />
              <ellipse cx="26" cy="11" rx="14" ry="5" fill="#A5DFBE" stroke="#2F6B4F" strokeWidth="1.8" />
              <circle cx="14" cy="27" r="4" fill="#F4A656" />
              <circle cx="36" cy="18" r="3.6" fill="#E66983" />
              <circle cx="24" cy="10" r="3.2" fill="#F6D07C" />
            </g>
          )}
        </svg>

        {/* Render ALL Owned Cats in Living Room with Clamped Local z-index (1..18) */}
        {unlockedCats.map((cat, idx) => {
          const pose = getPoseForUnlocked(idx);
          const stage = getCatStageInfo(cat.xp).stage;
          const chubby = isCatChubby(cat);
          const isSelected = cat.id === selectedCatId || cat.id === inspectedCatId;
          const isPetted = pettedCatId === cat.id;
          const activePose: CatAnimState = isPetted ? 'happy' : pose.activity;
          const localZ = Math.max(1, Math.min(18, Math.round((260 - pose.bottomPx) / 14)));
          const goalMeta = getGoalBadgeText(cat);

          return (
            <div
              key={cat.id}
              style={{
                left: `${pose.xPercent}%`,
                bottom: `${pose.bottomPx}px`,
                transform: 'translateX(-50%)',
                zIndex: localZ,
              }}
              className="absolute"
            >
              <div className={pose.roam && !isPetted ? 'cat-roam-x' : ''}>
                <button
                  type="button"
                  onClick={() => handleCatTap(cat)}
                  title={`${cat.name} · ${goalMeta.fullGoal} (${isEn ? pose.labelEn : pose.labelTh})`}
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
                    className={`-mt-1 px-2 py-0.5 rounded-lg text-[10px] font-semibold whitespace-nowrap border transition-colors ${
                      isSelected
                        ? 'bg-[#2F6B4F] text-white border-[#2F6B4F]'
                        : 'bg-white/95 dark:bg-[#17211C]/95 text-[#1A2620] dark:text-white border-black/10 dark:border-white/15'
                    }`}
                  >
                    {cat.name}
                    {chubby ? (isEn ? ' · Chubby' : ' · อ้วนตุ้ย') : ''}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[9px] font-medium text-[#2A3730] dark:text-[#D9E3DD] bg-white/90 dark:bg-[#101714]/90 border border-black/8 dark:border-white/10 px-1.5 py-0.5 rounded mt-0.5 max-w-[132px] truncate">
                    <span
                      className="w-1.5 h-1.5 rounded-full shrink-0"
                      style={{ backgroundColor: goalMeta.dimColor }}
                    />
                    <span className="truncate">{goalMeta.shortGoal}</span>
                  </span>
                </button>
              </div>
            </div>
          );
        })}

        {/* Locked Mystery Cats peeking curiously at bottom-right */}
        {lockedCats.map((cat, idx) => {
          const goalMeta = getGoalBadgeText(cat);
          return (
            <div
              key={cat.id}
              style={{
                right: `${6 + idx * 12}%`,
                bottom: '14px',
                zIndex: 5,
              }}
              className="absolute"
            >
              <button
                type="button"
                onClick={() => handleCatTap(cat)}
                title={`${isEn ? 'Mystery Cat' : 'น้องแมวปริศนา'} · ${goalMeta.fullGoal}`}
                className="flex flex-col items-center focus:outline-none opacity-90 hover:opacity-100 transition-transform hover:scale-105"
              >
                <CatSvg coat={cat.coat} stage={1} locked size={Math.max(48, spriteSize - 10)} />
                <span className="-mt-1 px-2 py-0.5 rounded-lg text-[10px] font-semibold bg-white/90 dark:bg-[#17211C]/90 border border-black/10 dark:border-white/15 whitespace-nowrap">
                  {isEn ? 'Mystery Cat' : 'แมวปริศนา'}
                </span>
                <span className="inline-flex items-center gap-1 text-[9px] text-[#5E6B63] dark:text-[#C5D1CA] bg-white/85 dark:bg-[#101714]/85 px-1.5 py-0.5 rounded mt-0.5 max-w-[120px] truncate">
                  <span
                    className="w-1.5 h-1.5 rounded-full shrink-0"
                    style={{ backgroundColor: goalMeta.dimColor }}
                  />
                  <span className="truncate">{goalMeta.shortGoal}</span>
                </span>
              </button>
            </div>
          );
        })}

        {/* Golden "ปิ๊งๆ" Sparkle Effect Overlay when a new toy is bought/placed */}
        {sparklePos && (
          <svg
            key={sparkleItemId}
            viewBox="0 0 800 320"
            preserveAspectRatio="xMidYMid slice"
            className="absolute inset-0 w-full h-full pointer-events-none z-20"
            aria-hidden="true"
          >
            <g transform={`translate(${sparklePos.x}, ${sparklePos.y})`} className="toy-sparkle-pop">
              {/* Soft golden halo ring */}
              <circle cx="0" cy="0" r="46" fill="#FFE89E" opacity="0.4" />
              <circle
                cx="0"
                cy="0"
                r="52"
                fill="none"
                stroke="#F5B82E"
                strokeWidth="2.5"
                strokeDasharray="6 6"
                opacity="0.85"
              />
              {/* 4-point main sparkle stars ("ปิ๊งๆ") */}
              <g className="toy-sparkle-twinkle" transform="translate(-32, -26)">
                <path
                  d="M0 -15 L3.5 -3.5 L15 0 L3.5 3.5 L0 15 L-3.5 3.5 L-15 0 L-3.5 -3.5 Z"
                  fill="#FFF8D6"
                  stroke="#E59D1A"
                  strokeWidth="1.4"
                />
              </g>
              <g className="toy-sparkle-twinkle" transform="translate(34, -22)">
                <path
                  d="M0 -12 L2.8 -2.8 L12 0 L2.8 2.8 L0 12 L-2.8 2.8 L-12 0 L-2.8 -2.8 Z"
                  fill="#FFE37A"
                  stroke="#D9822B"
                  strokeWidth="1.2"
                />
              </g>
              <g className="toy-sparkle-twinkle" transform="translate(26, 26)">
                <path
                  d="M0 -10 L2.4 -2.4 L10 0 L2.4 2.4 L0 10 L-2.4 2.4 L-10 0 L-2.4 -2.4 Z"
                  fill="#FFF8D6"
                  stroke="#E59D1A"
                  strokeWidth="1.2"
                />
              </g>
              <g className="toy-sparkle-twinkle" transform="translate(-28, 22)">
                <path
                  d="M0 -9 L2 -2 L9 0 L2 2 L0 9 L-2 2 L-9 0 L-2 -2 Z"
                  fill="#FFE37A"
                  stroke="#D9822B"
                  strokeWidth="1.1"
                />
              </g>
              {/* Floating sparkle text label */}
              <rect
                x="-46"
                y="-64"
                width="92"
                height="24"
                rx="12"
                fill="#2F6B4F"
                stroke="#FFF8D6"
                strokeWidth="1.8"
              />
              <text
                x="0"
                y="-48"
                textAnchor="middle"
                fontSize="11.5"
                fontWeight="700"
                fill="#FFFFFF"
              >
                {isEn ? '✨ New Toy!' : '✨ ปิ๊งๆ ของใหม่!'}
              </text>
            </g>
          </svg>
        )}

        {cats.length === 0 && (
          <div className="absolute inset-0 flex items-center justify-center text-xs text-[#5E6B63] dark:text-[#98A69D] z-10 px-4 text-center">
            {isEn
              ? 'No cats in the living room yet. Set your first goal to adopt a companion cat!'
              : 'ยังไม่มีน้องแมวในห้องนั่งเล่น ลองตั้งเป้าหมายแรกเพื่อรับน้องแมวมาอยู่ด้วยกันนะ'}
          </div>
        )}
      </div>

      {/* Interactive Cat Info Popover Card — Appears Immediately When Tapping Any Cat in Living Room */}
      {inspectedCat && (() => {
        const coatMeta = CAT_COATS[inspectedCat.coat];
        const dimMeta = DIMENSION_MAP[inspectedCat.dimension];
        const stageInfo = getCatStageInfo(inspectedCat.xp);
        const chubby = isCatChubby(inspectedCat);
        const goalPct = inspectedGoal
          ? Math.min(100, Math.round((inspectedGoal.currentProgress / Math.max(1, inspectedGoal.totalTarget)) * 100))
          : 0;
        const catFood = inspectedCat.foodUnits ?? 0;
        const snackCost = FOOD_PORTIONS.snack.cost;

        return (
          <div
            role="region"
            aria-label={isEn ? 'Selected Cat Profile' : 'ข้อมูลน้องแมวที่เลือก'}
            className="rounded-2xl border border-[#2F6B4F]/30 dark:border-[#7AC49D]/30 bg-[#FAF8F4] dark:bg-[#111915] p-4 shadow-sm space-y-3"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-14 h-14 rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 flex items-center justify-center shrink-0">
                  <CatSvg
                    coat={inspectedCat.coat}
                    stage={stageInfo.stage}
                    chubby={chubby}
                    locked={!inspectedCat.unlocked}
                    size={50}
                  />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h3 className="text-sm font-bold text-[#1A2620] dark:text-white">
                      {inspectedCat.unlocked
                        ? inspectedCat.name
                        : isEn
                        ? 'Mystery Cat (Locked)'
                        : 'น้องแมวปริศนา (รอปลดล็อค)'}
                    </h3>
                    {chubby && (
                      <span className="text-[11px] font-semibold text-[#C26D27]">
                        · {isEn ? 'Chubby' : 'อ้วนตุ้ยนุ้ย'}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] flex flex-wrap items-center gap-1.5 mt-0.5">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: dimMeta.accentHex }}
                    />
                    <span>{isEn ? dimMeta.labelEn : dimMeta.labelTh}</span>
                    <span>·</span>
                    <span>
                      {inspectedCat.unlocked
                        ? `${isEn ? coatMeta.breedEn : coatMeta.breedTh} (${isEn ? stageInfo.labelEn : stageInfo.labelTh})`
                        : isEn
                        ? 'Log 1st progress to reveal'
                        : 'บันทึกความคืบหน้าครั้งแรกเพื่อปลดล็อค'}
                    </span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setInspectedCatId(null)}
                aria-label={isEn ? 'Close cat info' : 'ปิดข้อมูลน้องแมว'}
                className="w-8 h-8 rounded-xl flex items-center justify-center text-[#5E6B63] dark:text-[#98A69D] hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Linked Goal Card */}
            <div className="rounded-xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-3 space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#1A2620] dark:text-white truncate flex items-center gap-1.5">
                  <Target className="w-3.5 h-3.5 shrink-0" style={{ color: dimMeta.accentHex }} />
                  <span className="truncate">
                    {isEn ? 'Goal: ' : 'เป้าหมายของน้อง: '}
                    {inspectedGoal?.title || inspectedCat.goalTitle}
                  </span>
                </span>
                {inspectedGoal && (
                  <span className="font-mono-num text-[11px] font-semibold text-[#2F6B4F] dark:text-[#7AC49D] shrink-0">
                    {goalPct}%
                  </span>
                )}
              </div>
              {inspectedGoal && (
                <>
                  <div className="h-1.5 rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${goalPct}%`, backgroundColor: dimMeta.accentHex }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-[#5E6B63] dark:text-[#98A69D] font-mono-num">
                    <span>
                      {inspectedGoal.currentProgress.toLocaleString(locale)} /{' '}
                      {inspectedGoal.totalTarget.toLocaleString(locale)} {inspectedGoal.unit}
                    </span>
                    <span>
                      {isEn
                        ? `Daily: ${inspectedGoal.dailyTarget.toLocaleString(locale)} ${inspectedGoal.unit}`
                        : `เป้ารายวัน ${inspectedGoal.dailyTarget.toLocaleString(locale)} ${inspectedGoal.unit}`}
                    </span>
                  </div>
                </>
              )}
            </div>

            {/* Stats & Quick Actions */}
            {inspectedCat.unlocked ? (
              <>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-xl bg-white dark:bg-[#17211C] border border-black/6 dark:border-white/10 py-2 px-2">
                    <div className="text-[10px] text-[#5E6B63] dark:text-[#98A69D]">
                      {isEn ? 'Growth XP' : 'พลังเติบโต'}
                    </div>
                    <div className="text-xs font-mono-num font-semibold text-[#2F6B4F] dark:text-[#7AC49D]">
                      {inspectedCat.xp} XP
                    </div>
                  </div>
                  <div className="rounded-xl bg-white dark:bg-[#17211C] border border-black/6 dark:border-white/10 py-2 px-2">
                    <div className="text-[10px] text-[#5E6B63] dark:text-[#98A69D]">
                      {isEn ? 'Fullness' : 'ความอิ่ม'}
                    </div>
                    <div className="text-xs font-mono-num font-semibold text-[#C26D27]">
                      {inspectedCat.fullness}%
                    </div>
                  </div>
                  <div className="rounded-xl bg-white dark:bg-[#17211C] border border-black/6 dark:border-white/10 py-2 px-2">
                    <div className="text-[10px] text-[#5E6B63] dark:text-[#98A69D]">
                      {isEn ? 'Cat Food' : 'อาหารเฉพาะตัว'}
                    </div>
                    <div className="text-xs font-mono-num font-semibold text-[#1A2620] dark:text-white inline-flex items-center gap-1">
                      <Fish className="w-3 h-3 text-[#C26D27]" />
                      <span>{catFood.toLocaleString(locale)}</span>
                    </div>
                  </div>
                </div>

                {popoverNote && (
                  <div className="text-xs font-medium text-[#2F6B4F] dark:text-[#86CEA6] bg-[#2F6B4F]/10 rounded-xl px-3 py-1.5">
                    {popoverNote}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  {onPetCat && (
                    <button
                      type="button"
                      onClick={() => {
                        onPetCat(inspectedCat.id);
                        setPopoverNote(
                          isEn
                            ? `Purr~ ${inspectedCat.name} loved that! (+8 Happiness)`
                            : `เมี้ยว~ ${inspectedCat.name} ชอบมาก! (+8 ความสุข)`
                        );
                      }}
                      className="min-h-[38px] px-3 rounded-xl bg-[#2F6B4F] text-white text-xs font-medium hover:bg-[#25573F] inline-flex items-center gap-1.5"
                    >
                      <Heart className="w-3.5 h-3.5" />
                      <span>{isEn ? 'Pet' : 'ลูบหัว'}</span>
                    </button>
                  )}
                  {onFeedCat && (
                    <button
                      type="button"
                      disabled={catFood < snackCost}
                      onClick={() => {
                        onFeedCat(inspectedCat.id, 'snack');
                        setPopoverNote(
                          isEn
                            ? `Fed snack to ${inspectedCat.name}! (+${FOOD_PORTIONS.snack.xpGain} XP)`
                            : `ให้ขนมกรุบกรอบกับ ${inspectedCat.name} แล้ว! (+${FOOD_PORTIONS.snack.xpGain} XP)`
                        );
                      }}
                      className={`min-h-[38px] px-3 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                        catFood >= snackCost
                          ? 'bg-white dark:bg-[#17211C] border-black/12 dark:border-white/15 hover:border-[#2F6B4F]'
                          : 'opacity-45 border-black/8 cursor-not-allowed'
                      }`}
                    >
                      <Utensils className="w-3.5 h-3.5 text-[#C26D27]" />
                      <span>
                        {isEn ? `Quick Snack (-${snackCost})` : `ให้ขนมด่วน (-${snackCost})`}
                      </span>
                    </button>
                  )}
                  {onNavigateGoals && (
                    <button
                      type="button"
                      onClick={onNavigateGoals}
                      className="min-h-[38px] px-3 rounded-xl text-xs font-semibold text-[#2F6B4F] dark:text-[#7AC49D] hover:bg-[#2F6B4F]/10 ml-auto"
                    >
                      {isEn ? 'Go to Goal →' : 'ไปบันทึกเป้าหมาย →'}
                    </button>
                  )}
                </div>
              </>
            ) : (
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
                  {isEn
                    ? 'Log your first progress on this goal to unlock this mystery cat!'
                    : 'เริ่มบันทึกความคืบหน้าครั้งแรกของเป้าหมายนี้เพื่อปลดล็อคน้องแมวตัวนี้เลย'}
                </p>
                {onNavigateGoals && (
                  <button
                    type="button"
                    onClick={onNavigateGoals}
                    className="min-h-[38px] px-3.5 rounded-xl bg-[#2F6B4F] text-white text-xs font-medium shrink-0"
                  >
                    {isEn ? 'Unlock Now' : 'ไปปลดล็อค'}
                  </button>
                )}
              </div>
            )}
          </div>
        );
      })()}
    </section>
  );
};
