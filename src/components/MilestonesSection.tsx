import React, { useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  Cat,
  CheckCircle2,
  Compass,
  Crown,
  Flame,
  Heart,
  Lock,
  Sparkles,
  Trophy,
  Utensils,
} from 'lucide-react';
import type { AppState } from '../types/journal';
import {
  computeMilestones,
  formatMilestoneProgress,
  type MilestoneItem,
} from '../utils/milestones';

interface MilestonesSectionProps {
  state: AppState;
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

export const MilestonesSection: React.FC<MilestonesSectionProps> = ({ state }) => {
  const [filter, setFilter] = useState<MilestoneFilter>('all');
  const isEn = state.language === 'en';

  const summary = useMemo(() => computeMilestones(state), [state]);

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
            <div className="min-w-0">
              <h3 className="text-sm font-semibold truncate">{title}</h3>
              <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] line-clamp-2 leading-snug">
                {desc}
              </p>
            </div>
            <div className="shrink-0 flex items-center gap-1 text-[11px] font-medium">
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
            <div className="flex items-center justify-between text-[11px] font-mono-num text-[#5E6B63] dark:text-[#98A69D]">
              <span>{progressLabel}</span>
              <span>
                {item.earned
                  ? isEn
                    ? 'Unlocked'
                    : 'ปลดล็อคแล้ว'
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
      className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-4 sm:p-5 space-y-4"
    >
      {/* Header + Segmented Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 id="milestones-heading" className="text-base sm:text-lg font-semibold">
            {isEn ? 'Milestones & Achievements' : 'Milestones & เหรียญความสำเร็จ'}
          </h2>
          <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] font-mono-num mt-0.5">
            {isEn
              ? `Earned ${summary.earnedCount}/${summary.items.length} badges · Current streak ${summary.currentStreak}d · Best ${summary.bestStreak}d`
              : `ปลดล็อคแล้ว ${summary.earnedCount}/${summary.items.length} เหรียญ · ต่อเนื่องปัจจุบัน ${summary.currentStreak} วัน · สูงสุด ${summary.bestStreak} วัน`}
          </p>
        </div>

        {/* Interactive Filter Tabs */}
        <div
          role="tablist"
          aria-label={isEn ? 'Filter milestones' : 'กรองเหรียญความสำเร็จ'}
          className="inline-flex p-1 rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 self-start sm:self-auto"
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
                  : `ปลดล็อคแล้ว (${summary.earnedCount})`,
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
                className={`min-h-[34px] px-3 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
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

      {/* Earned vs Locked Badges Lists */}
      {filter === 'all' && (
        <div className="space-y-5">
          {/* Earned Section */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs font-semibold text-[#2F6B4F] dark:text-[#7AC49D]">
              <span>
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
              <div className="flex items-center justify-between text-xs font-semibold text-[#5E6B63] dark:text-[#98A69D]">
                <span>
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
