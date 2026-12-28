import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Coins,
  Fish,
  History,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import type { AppLanguage, RewardLogItem } from '../types/journal';
import { SISTER_AVATAR_URL } from '../data/dimensions';

export type RewardHistoryFilter = 'all' | 'coins' | 'treats';

interface RewardHistoryModalProps {
  isOpen: boolean;
  history: RewardLogItem[];
  availableCoins: number;
  sharedTreats: number;
  personalCatTreats?: number;
  todayKey: string;
  yesterdayKey: string;
  language: AppLanguage;
  initialFilter?: RewardHistoryFilter;
  onClose: () => void;
}

const formatGroupDateLabel = (
  dateKey: string,
  todayKey: string,
  yesterdayKey: string,
  isEn: boolean
): string => {
  if (dateKey === todayKey) return isEn ? 'Today' : 'วันนี้';
  if (dateKey === yesterdayKey) return isEn ? 'Yesterday' : 'เมื่อวาน';
  const parts = dateKey.split('-').map(Number);
  if (parts.length === 3 && parts.every((n) => Number.isFinite(n))) {
    const dt = new Date(parts[0], parts[1] - 1, parts[2], 12, 0, 0);
    if (!Number.isNaN(dt.getTime())) {
      return dt.toLocaleDateString(isEn ? 'en-US' : 'th-TH', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
    }
  }
  return dateKey;
};

const formatEntryTime = (timestamp: string, isEn: boolean): string => {
  const dt = new Date(timestamp);
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toLocaleTimeString(isEn ? 'en-US' : 'th-TH', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
};

export const RewardHistoryModal: React.FC<RewardHistoryModalProps> = ({
  isOpen,
  history,
  availableCoins,
  sharedTreats,
  personalCatTreats = 0,
  todayKey,
  yesterdayKey,
  language,
  initialFilter = 'all',
  onClose,
}) => {
  const [filter, setFilter] = useState<RewardHistoryFilter>(initialFilter);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const isEn = language === 'en';
  const locale = isEn ? 'en-US' : 'th-TH';
  const totalTreatsBalance = Math.max(0, sharedTreats) + Math.max(0, personalCatTreats);

  const todaySummary = useMemo(() => {
    let coinsEarned = 0;
    let coinsSpent = 0;
    let treatsEarned = 0;
    let treatsSpent = 0;
    for (const item of history) {
      if (item.dateKey !== todayKey) continue;
      if (item.assetType === 'coins') {
        if (item.amount > 0) coinsEarned += item.amount;
        else coinsSpent += Math.abs(item.amount);
      } else {
        if (item.amount > 0) treatsEarned += item.amount;
        else treatsSpent += Math.abs(item.amount);
      }
    }
    return { coinsEarned, coinsSpent, treatsEarned, treatsSpent };
  }, [history, todayKey]);

  const filteredItems = useMemo(() => {
    const sorted = [...history].sort((a, b) => {
      const diff = Date.parse(b.timestamp) - Date.parse(a.timestamp);
      return Number.isFinite(diff) && diff !== 0 ? diff : b.dateKey.localeCompare(a.dateKey);
    });
    if (filter === 'coins') {
      return sorted.filter((i) => i.assetType === 'coins');
    }
    if (filter === 'treats') {
      return sorted.filter((i) => i.assetType === 'treats' || i.assetType === 'family_treats');
    }
    return sorted;
  }, [history, filter]);

  const groupedByDate = useMemo(() => {
    const groups: Array<{ dateKey: string; label: string; items: RewardLogItem[] }> = [];
    const map = new Map<string, RewardLogItem[]>();
    for (const item of filteredItems) {
      const list = map.get(item.dateKey);
      if (list) {
        list.push(item);
      } else {
        const nextList = [item];
        map.set(item.dateKey, nextList);
        groups.push({
          dateKey: item.dateKey,
          label: formatGroupDateLabel(item.dateKey, todayKey, yesterdayKey, isEn),
          items: nextList,
        });
      }
    }
    return groups;
  }, [filteredItems, todayKey, yesterdayKey, isEn]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[85] bg-black/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reward-history-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-lg max-h-[88dvh] flex flex-col overflow-hidden bg-[#FAF8F4] dark:bg-[#171E1A] border border-[#E5E0D5] dark:border-[#2A3730] rounded-t-3xl sm:rounded-3xl shadow-2xl">
        {/* Sticky Header */}
        <div className="shrink-0 px-4 sm:px-5 pt-3.5 pb-3 bg-white/95 dark:bg-[#1D2722] border-b border-[#E8E3D8] dark:border-[#2A3730] space-y-2.5">
          <div className="w-10 h-1.5 rounded-full bg-black/15 dark:bg-white/20 mx-auto sm:hidden" />
          <div data-no-elderly-wrap="true" className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent-dark-text)] flex items-center justify-center shrink-0">
                <History className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h2
                  id="reward-history-modal-title"
                  className="text-sm sm:text-base font-bold text-[#1A2620] dark:text-[#EDF2EE] truncate"
                >
                  {isEn ? 'Coin & Treat History' : 'ประวัติเหรียญและขนมแมว'}
                </h2>
                <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] truncate">
                  {isEn
                    ? 'Coins & treats earned and spent'
                    : 'รายการได้รับและใช้เหรียญ/ขนม'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={isEn ? 'Close history' : 'ปิดหน้าต่างประวัติ'}
              className="min-h-[36px] min-w-[36px] rounded-xl text-[#5E6B63] dark:text-[#98A69D] hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-center shrink-0 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-5 pb-safe space-y-3.5">
          {/* Compact Today Summary + Current Balance Card */}
          <div className="rounded-2xl bg-white dark:bg-[#1D2722] border border-[#E7E2D8] dark:border-[#2B3931] p-3.5 space-y-2.5">
            <div data-senior-stack="true" className="grid grid-cols-2 gap-2.5">
              {/* Coins Balance & Today Delta */}
              <div className="rounded-xl bg-[#FFF9EC] dark:bg-[#2A2315] border border-[#EBD6A7] dark:border-[#493A1E] p-2.5 space-y-1">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#9A6012] dark:text-[#F0B45A]">
                  <Coins className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{isEn ? 'Reward Coins' : 'เหรียญคงเหลือ'}</span>
                </div>
                <div className="text-lg font-bold font-mono-num text-[#6F4307] dark:text-[#FCE1A6] leading-tight">
                  {availableCoins.toLocaleString(locale)}
                </div>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] sm:text-[11px] font-mono-num">
                  <span className="text-[#226B46] dark:text-[#7AD4A3] font-semibold">
                    {isEn ? 'Earned' : 'วันนี้ได้'} +{todaySummary.coinsEarned.toLocaleString(locale)}
                  </span>
                  <span className="text-[#C2591A] dark:text-[#F2A66B] font-semibold">
                    {isEn ? 'Spent' : 'ใช้ไป'} -{todaySummary.coinsSpent.toLocaleString(locale)}
                  </span>
                </div>
              </div>

              {/* Cat Treats Balance & Today Delta */}
              <div className="rounded-xl bg-[#F2F9F4] dark:bg-[#182920] border border-[#CCE2D4] dark:border-[#2B4837] p-2.5 space-y-1">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#23593E] dark:text-[#86CEA6]">
                  <Fish className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{isEn ? 'Cat Treats' : 'ขนมแมวคงเหลือ'}</span>
                </div>
                <div className="text-lg font-bold font-mono-num text-[#1A4630] dark:text-[#D5F4E2] leading-tight">
                  {totalTreatsBalance.toLocaleString(locale)}
                </div>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] sm:text-[11px] font-mono-num">
                  <span className="text-[#226B46] dark:text-[#7AD4A3] font-semibold">
                    {isEn ? 'Earned' : 'วันนี้ได้'} +{todaySummary.treatsEarned.toLocaleString(locale)}
                  </span>
                  <span className="text-[#C2591A] dark:text-[#F2A66B] font-semibold">
                    {isEn ? 'Used' : 'ใช้ไป'} -{todaySummary.treatsSpent.toLocaleString(locale)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Single-row Compact Filter Tabs */}
          <div
            role="tablist"
            data-senior-hscroll="true"
            aria-label={isEn ? 'Filter reward history' : 'กรองประวัติรายการ'}
            className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-white dark:bg-[#1D2722] border border-[#E7E2D8] dark:border-[#2B3931]"
          >
            {(
              [
                { id: 'all' as const, labelTh: 'ทั้งหมด', labelEn: 'All' },
                { id: 'coins' as const, labelTh: 'เหรียญ', labelEn: 'Coins' },
                { id: 'treats' as const, labelTh: 'ขนมแมว', labelEn: 'Cat Treats' },
              ] as const
            ).map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  data-elderly-compact="true"
                  aria-selected={active}
                  onClick={() => setFilter(tab.id)}
                  className={`min-h-[36px] px-2.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-[#2F6B4F] text-white shadow-xs'
                      : 'text-[#526058] dark:text-[#9AA8A0] hover:bg-black/[0.04] dark:hover:bg-white/[0.06]'
                  }`}
                >
                  {isEn ? tab.labelEn : tab.labelTh}
                </button>
              );
            })}
          </div>

          {/* Grouped Ledger List or Warm Sister Empty State */}
          {groupedByDate.length === 0 ? (
            <div className="rounded-2xl bg-white dark:bg-[#1D2722] border border-[#E7E2D8] dark:border-[#2B3931] px-5 py-8 text-center space-y-3">
              <div className="w-14 h-14 mx-auto rounded-full overflow-hidden border-2 border-[#CFE2D6] dark:border-[#2F4A3B] bg-[#EEF7F1] dark:bg-[#1B2F24] flex items-center justify-center shadow-xs">
                {!avatarFailed ? (
                  <img
                    src={SISTER_AVATAR_URL}
                    alt=""
                    className="w-full h-full object-cover"
                    onError={() => setAvatarFailed(true)}
                  />
                ) : (
                  <Sparkles className="w-6 h-6 text-[#2F6B4F] dark:text-[#86CEA6]" />
                )}
              </div>
              <p className="text-xs sm:text-sm text-[#2A3931] dark:text-[#DCE6E0] leading-relaxed max-w-xs mx-auto">
                {isEn
                  ? 'No history in this category yet. Try checking in or completing a goal today to earn your first reward!'
                  : 'ยังไม่มีประวัติรายการในหมวดนี้ค่ะ ลองเช็กอินหรือทำเป้าหมายวันนี้เพื่อรับเหรียญแรกกันนะ'}
              </p>
            </div>
          ) : (
            <div className="space-y-3.5">
              {groupedByDate.map((group) => (
                <div key={group.dateKey} className="space-y-1.5">
                  <div className="px-1 text-[11px] font-bold text-[#5E6B63] dark:text-[#96A59C] flex items-center justify-between">
                    <span>{group.label}</span>
                    <span className="font-mono-num opacity-80">
                      {group.items.length} {isEn ? 'items' : 'รายการ'}
                    </span>
                  </div>
                  <div className="rounded-2xl bg-white dark:bg-[#1D2722] border border-[#E7E2D8] dark:border-[#2B3931] divide-y divide-[#EFECE4] dark:divide-[#27342D] overflow-hidden">
                    {group.items.map((item) => {
                      const isPositive = item.amount > 0;
                      const isCoins = item.assetType === 'coins';
                      const isFamily = item.assetType === 'family_treats';
                      const timeStr = formatEntryTime(item.timestamp, isEn);
                      const unitLabel = isCoins
                        ? isEn
                          ? 'coins'
                          : 'เหรียญ'
                        : isEn
                        ? 'treats'
                        : 'ขนม';

                      return (
                        <div
                          key={item.id}
                          className="px-3.5 py-2.5 flex items-center justify-between gap-2.5"
                        >
                          <div className="flex items-center gap-2.5 min-w-0 flex-1">
                            <div
                              className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                                isPositive
                                  ? 'bg-[#EAF6EE] dark:bg-[#1B3326] text-[#226B46] dark:text-[#7CD6A5]'
                                  : 'bg-[#FFF3E8] dark:bg-[#312319] text-[#C2591A] dark:text-[#F4A261]'
                              }`}
                            >
                              {isCoins ? (
                                <Coins className="w-4 h-4" />
                              ) : isFamily ? (
                                <Users className="w-4 h-4" />
                              ) : isPositive ? (
                                <ArrowDownLeft className="w-4 h-4" />
                              ) : (
                                <ArrowUpRight className="w-4 h-4" />
                              )}
                            </div>

                            <div className="min-w-0 flex-1">
                              <div className="text-xs sm:text-[13px] font-semibold text-[#1A2620] dark:text-[#EDF2EE] break-words leading-snug">
                                {isEn ? item.reasonEn || item.reason : item.reason}
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5 text-[10px] sm:text-[11px] text-[#6B7670] dark:text-[#93A299] mt-0.5">
                                {timeStr && <span className="font-mono-num">{timeStr}</span>}
                                <span>·</span>
                                <span>
                                  {isCoins
                                    ? isEn
                                      ? 'Coins'
                                      : 'เหรียญรางวัล'
                                    : isFamily
                                    ? isEn
                                      ? 'Family Treats'
                                      : 'ขนมครอบครัว'
                                    : isEn
                                    ? 'Cat Treats'
                                    : 'ขนมแมว'}
                                </span>
                              </div>
                            </div>
                          </div>

                          <div
                            className={`text-xs sm:text-sm font-bold font-mono-num whitespace-nowrap shrink-0 px-2 py-1 rounded-lg ${
                              isPositive
                                ? 'text-[#1F6B46] dark:text-[#7CD6A5] bg-[#EAF6EE]/80 dark:bg-[#1B3326]/80'
                                : 'text-[#C2591A] dark:text-[#F4A261] bg-[#FFF3E8]/90 dark:bg-[#312319]/90'
                            }`}
                          >
                            {isPositive ? `+${item.amount.toLocaleString(locale)}` : item.amount.toLocaleString(locale)}{' '}
                            <span className="text-[10px] font-semibold opacity-90">{unitLabel}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
