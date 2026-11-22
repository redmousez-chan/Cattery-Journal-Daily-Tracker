import React, { useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  Cat,
  CheckCircle2,
  Coins,
  Compass,
  Crown,
  Flame,
  Heart,
  Lock,
  Medal,
  ShoppingBag,
  Sparkles,
  Star,
  Trophy,
  Utensils,
} from 'lucide-react';
import { CAT_ROOM_SHOP_MAP } from '../data/dimensions';
import type { AppState } from '../types/journal';
import {
  computeMilestones,
  formatMilestoneProgress,
  type MilestoneItem,
} from '../utils/milestones';

interface MilestonesSectionProps {
  state: AppState;
  onNavigateCatShop?: () => void;
}

type MilestoneFilter = 'all' | 'earned' | 'locked';

const BadgeEmblem: React.FC<{ item: MilestoneItem }> = ({ item }) => {
  const iconProps = {
    className: 'w-5 h-5',
    strokeWidth: 2,
  };

  const renderIcon = () => {
    switch (item.iconKey) {
      case 'spark':
        return <Sparkles {...iconProps} />;
      case 'flame':
        return <Flame {...iconProps} />;
      case 'century':
        return <Medal {...iconProps} />;
      case 'cat_first':
        return <Cat {...iconProps} />;
      case 'cat_ten':
        return <Crown {...iconProps} />;
      case 'cat_champ':
        return <Award {...iconProps} />;
      case 'cat_chef':
        return <Utensils {...iconProps} />;
      case 'goal_done':
        return <Trophy {...iconProps} />;
      case 'hof_star':
        return <Star {...iconProps} />;
      case 'six_dims':
        return <Compass {...iconProps} />;
      case 'journal_15':
        return <BookOpen {...iconProps} />;
      case 'mood_7':
        return <Heart {...iconProps} />;
    }
  };

  return (
    <div
      className={`relative w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 transition-transform ${
        item.earned
          ? 'text-white shadow-sm'
          : 'bg-black/[0.04] dark:bg-white/[0.06] text-[#5E6B63] dark:text-[#98A69D] border border-dashed border-black/15 dark:border-white/20'
      }`}
      style={
        item.earned
          ? {
              background: `linear-gradient(135deg, ${item.accentHex}, ${item.accentHex}CC)`,
            }
          : undefined
      }
      aria-hidden="true"
    >
      {renderIcon()}
      {!item.earned && (
        <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-lg bg-white dark:bg-[#17211C] border border-black/12 dark:border-white/15 flex items-center justify-center text-[#5E6B63] dark:text-[#98A69D]">
          <Lock className="w-2.5 h-2.5" />
        </span>
      )}
    </div>
  );
};

export const MilestonesSection: React.FC<MilestonesSectionProps> = ({
  state,
  onNavigateCatShop,
}) => {
  const [filter, setFilter] = useState<MilestoneFilter>('all');
  const isEn = state.language === 'en';

  const summary = useMemo(() => computeMilestones(state), [state]);

  const spentCoins = useMemo(
    () =>
      (state.ownedCatRoomItems || []).reduce(
        (sum, id) => sum + (CAT_ROOM_SHOP_MAP[id]?.priceCoins || 0),
        0
      ),
    [state.ownedCatRoomItems]
  );
  const availableCoins = Math.max(0, summary.totalCoinsEarned - spentCoins);

  const earnedItems = useMemo(
    () => summary.items.filter((i) => i.earned),
    [summary.items]
  );
  const lockedItems = useMemo(
    () => summary.items.filter((i) => !i.earned),
    [summary.items]
  );

  const renderBadgeRow = (item: MilestoneItem) => {
    const title = isEn ? item.titleEn : item.titleTh;
    const desc = isEn ? item.descEn : item.descTh;
    const progressLabel = formatMilestoneProgress(item, state.language);

    return (
      <div
        key={item.id}
        className={`p-3.5 rounded-2xl border flex items-start gap-3.5 transition-colors ${
          item.earned
            ? 'bg-[#FAF8F4] dark:bg-white/[0.04] border-black/10 dark:border-white/12'
            : 'bg-transparent border-black/8 dark:border-white/10 opacity-90'
        }`}
      >
        <BadgeEmblem item={item} />

        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <h3 className="text-sm font-semibold leading-snug break-words line-clamp-2">{title}</h3>
              <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] line-clamp-2 leading-snug break-words">
                {desc}
              </p>
            </div>
            <div className="shrink-0 flex flex-col items-end gap-0.5 text-[11px] font-medium">
              {item.earned ? (
                <span className="flex items-center gap-1 text-[#2F6B4F] dark:text-[#7AC49D] whitespace-nowrap">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Earned' : 'สำเร็จแล้ว'}</span>
                </span>
              ) : (
                <span className="font-mono-num text-[#5E6B63] dark:text-[#98A69D] whitespace-nowrap">
                  {item.pct}%
                </span>
              )}
              <span className="inline-flex items-center gap-0.5 text-[10px] font-mono-num text-[#B5721A] dark:text-[#F0B45A] whitespace-nowrap">
                <Coins className="w-3 h-3" />
                <span>+{item.coinReward}</span>
              </span>
            </div>
          </div>

          {/* Progress Bar + Tabular Metric */}
          <div className="space-y-1">
            <div className="h-1.5 w-full rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${item.pct}%`,
                  backgroundColor: item.earned ? item.accentHex : '#8B9A90',
                }}
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[11px] font-mono-num text-[#5E6B63] dark:text-[#98A69D]">
              <span>{progressLabel}</span>
              <span>
                {item.earned
                  ? isEn
                    ? `Received +${item.coinReward} coins`
                    : `รับแล้ว +${item.coinReward} เหรียญ`
                  : isEn
                  ? `${Math.max(0, item.target - item.current)} left`
                  : `อีก ${(Math.max(0, item.target - item.current)).toLocaleString('th-TH')} ${item.unitTh}`}
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <section
      aria-labelledby="milestones-heading"
      className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-4 sm:p-5 space-y-4 overflow-hidden"
    >
      {/* Header + Coins Wallet + Segmented Filter */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 min-w-0">
        <div className="min-w-0">
          <h2 id="milestones-heading" className="text-base sm:text-lg font-semibold leading-snug break-words">
            {isEn ? 'Milestones & Reward Coins' : 'Milestones & เหรียญแลกของเล่นแมว'}
          </h2>
          <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] font-mono-num mt-0.5 break-words">
            {isEn
              ? `Earned ${summary.earnedCount}/${summary.items.length} · Streak ${summary.currentStreak}d · Available ${availableCoins} coins`
              : `ปลดล็อค ${summary.earnedCount}/${summary.items.length} เหรียญ · ต่อเนื่อง ${summary.currentStreak} วัน · ใช้ซื้อของได้ ${availableCoins.toLocaleString('th-TH')} เหรียญ`}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2 w-full lg:w-auto min-w-0">
          {onNavigateCatShop && (
            <button
              type="button"
              onClick={onNavigateCatShop}
              className="min-h-[36px] px-3 rounded-xl bg-[#FFF6E6] dark:bg-[#2B2314] border border-[#D99B38]/35 text-[#9A6012] dark:text-[#F0B45A] text-xs font-medium inline-flex items-center justify-center sm:justify-start gap-1.5 hover:bg-[#FCEBD0] dark:hover:bg-[#352B19] transition-colors self-start"
            >
              <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
              <span className="font-mono-num">{availableCoins.toLocaleString('th-TH')}</span>
              <span>{isEn ? 'Cat Shop →' : 'ซื้อของแต่งห้องแมว →'}</span>
            </button>
          )}

          {/* Interactive Filter Tabs */}
          <div
            role="tablist"
            aria-label={isEn ? 'Filter milestones' : 'กรองเหรียญความสำเร็จ'}
            className="flex w-full sm:w-auto max-w-full overflow-x-auto no-scrollbar p-1 rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10"
          >
            {(
              [
                {
                  id: 'all' as MilestoneFilter,
                  label: isEn
                    ? `All (${summary.items.length})`
                    : `ทั้งหมด (${summary.items.length})`,
                },
                {
                  id: 'earned' as MilestoneFilter,
                  label: isEn
                    ? `Earned (${summary.earnedCount})`
                    : `ได้แล้ว (${summary.earnedCount})`,
                },
                {
                  id: 'locked' as MilestoneFilter,
                  label: isEn
                    ? `Locked (${summary.lockedCount})`
                    : `ยังไม่ปลดล็อค (${summary.lockedCount})`,
                },
              ] as const
            ).map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(tab.id)}
                  className={`min-h-[34px] px-2.5 sm:px-3 rounded-lg text-[11px] sm:text-xs font-medium whitespace-nowrap flex-1 sm:flex-initial text-center transition-colors ${
                    active
                      ? 'bg-[#2F6B4F] text-white'
                      : 'text-[#5E6B63] dark:text-[#98A69D] hover:text-[#1A2620] dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Earned vs Locked Badges Lists */}
      {filter === 'all' && (
        <div className="space-y-5">
          {/* Earned Section */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#2F6B4F] dark:text-[#7AC49D] min-w-0">
              <span className="min-w-0 break-words">
                {isEn
                  ? `Earned Badges (${earnedItems.length})`
                  : `เหรียญที่ได้รับแล้ว (${earnedItems.length})`}
              </span>
            </div>
            {earnedItems.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-black/12 dark:border-white/15 p-5 text-center text-xs text-[#5E6B63] dark:text-[#98A69D]">
                {isEn
                  ? 'No badges earned yet. Log progress or journal today to unlock your first badge!'
                  : 'ยังไม่มีเหรียญที่ปลดล็อค เริ่มบันทึกความคืบหน้าหรือจดบันทึกวันนี้เพื่อรับเหรียญแรก!'}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {earnedItems.map(renderBadgeRow)}
              </div>
            )}
          </div>

          {/* Locked Section */}
          {lockedItems.length > 0 && (
            <div className="space-y-2.5 pt-3 border-t border-black/6 dark:border-white/8">
              <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#5E6B63] dark:text-[#98A69D] min-w-0">
                <span className="min-w-0 break-words">
                  {isEn
                    ? `Locked Badges & Next Goals (${lockedItems.length})`
                    : `เหรียญที่รอปลดล็อค (${lockedItems.length})`}
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {lockedItems.map(renderBadgeRow)}
              </div>
            </div>
          )}
        </div>
      )}

      {filter === 'earned' && (
        earnedItems.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-black/12 dark:border-white/15 p-6 text-center text-xs text-[#5E6B63] dark:text-[#98A69D]">
            {isEn
              ? 'No badges unlocked yet. Keep your daily streak going!'
              : 'ยังไม่มีเหรียญที่ได้รับ ลองบันทึกเป้าหมายหรืออารมณ์วันนี้เพื่อปลดล็อคเหรียญแรก'}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {earnedItems.map(renderBadgeRow)}
          </div>
        )
      )}

      {filter === 'locked' && (
        lockedItems.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#2F6B4F]/30 p-6 text-center text-xs font-medium text-[#2F6B4F] dark:text-[#7AC49D]">
            {isEn
              ? 'Congratulations! You have unlocked every milestone badge!'
              : 'สุดยอด! คุณปลดล็อคเหรียญความสำเร็จครบทุกใบแล้ว!'}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {lockedItems.map(renderBadgeRow)}
          </div>
        )
      )}
    </section>
  );
};
