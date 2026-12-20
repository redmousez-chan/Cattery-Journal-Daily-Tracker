import React, { useState } from 'react';
import {
  BarChart3,
  BookMarked,
  BookOpen,
  CalendarClock,
  Cat,
  CheckSquare,
  ChevronRight,
  FolderKanban,
  Heart,
  HeartPulse,
  HelpCircle,
  MessageCircleHeart,
  Palette,
  Search,
  Settings,
  ShoppingCart,
  SlidersHorizontal,
  Smile,
  Sparkles,
  Target,
  Wallet,
} from 'lucide-react';
import { PageTipBanner } from './PageTipBanner';
import type { FamilyCheerSenderInput } from './FamilyMemberStatusWidgets';
import {
  buildFamilyWarmHugPayload,
  countMembersRestingToday,
  getApprovedFamilyMembersStatus,
  type ResolvedFamilyMemberStatus,
} from '../utils/familyMemberStatus';
import type { AppLanguage, FamilyRoom } from '../types/journal';

export interface MoreHubViewProps {
  language: AppLanguage;
  familyRoom?: FamilyRoom | null;
  currentFamilyUid?: string;
  todayKey?: string;
  onOpenFamilySpace?: () => void;
  onSendFamilyCheer?: (input: FamilyCheerSenderInput) => Promise<void> | void;
  onOpenSearch: () => void;
  onOpenDiary: () => void;
  onOpenShoppingList: () => void;
  onOpenTodoList: () => void;
  onOpenAppointments: () => void;
  onOpenCollections: () => void;
  onOpenFinance: () => void;
  onOpenMood: () => void;
  onOpenHealth: () => void;
  onOpenTarot: () => void;
  onOpenLuckyColors: () => void;
  onOpenSister: () => void;
  onOpenGoals: () => void;
  onOpenStats: () => void;
  onOpenCatHouse: () => void;
  onOpenCatBreeds: () => void;
  onOpenSettings: () => void;
  onOpenPageTipsGuide?: () => void;
  onCustomizeHome?: () => void;
}

interface FeatureTile {
  id: string;
  labelTh: string;
  labelEn: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  iconBoxClass: string;
  onClick: () => void;
}

interface FeatureSection {
  id: string;
  titleTh: string;
  titleEn: string;
  items: FeatureTile[];
}

export const MoreHubView: React.FC<MoreHubViewProps> = ({
  language,
  familyRoom = null,
  currentFamilyUid = '',
  todayKey = '',
  onOpenFamilySpace,
  onSendFamilyCheer,
  onOpenSearch,
  onOpenDiary,
  onOpenShoppingList,
  onOpenTodoList,
  onOpenAppointments,
  onOpenCollections,
  onOpenFinance,
  onOpenMood,
  onOpenHealth,
  onOpenTarot,
  onOpenLuckyColors,
  onOpenSister,
  onOpenGoals,
  onOpenStats,
  onOpenCatHouse,
  onOpenCatBreeds,
  onOpenSettings,
  onOpenPageTipsGuide,
  onCustomizeHome,
}) => {
  const isEn = language === 'en';
  const [sentCheerMap, setSentCheerMap] = useState<Record<string, boolean>>({});
  const effectiveTodayKey = todayKey || new Date().toISOString().slice(0, 10);
  const familyMembersStatus = getApprovedFamilyMembersStatus(
    familyRoom,
    effectiveTodayKey,
    currentFamilyUid,
    language
  );
  const familyRestingCount = countMembersRestingToday(familyRoom, effectiveTodayKey);

  const handleQuickFamilyCheer = async (
    e: React.MouseEvent,
    status: ResolvedFamilyMemberStatus
  ) => {
    e.stopPropagation();
    if (!onSendFamilyCheer) return;
    const payload = buildFamilyWarmHugPayload(status, language);
    await onSendFamilyCheer(payload);
    setSentCheerMap((prev) => ({ ...prev, [status.member.uid]: true }));
    window.setTimeout(() => {
      setSentCheerMap((prev) => ({ ...prev, [status.member.uid]: false }));
    }, 2800);
  };

  const sections: FeatureSection[] = [
    {
      id: 'journal-daily',
      titleTh: 'บันทึก & ลิสต์ประจำวัน',
      titleEn: 'Journal & Daily Lists',
      items: [
        {
          id: 'diary',
          labelTh: 'สมุดไดอารี่',
          labelEn: 'Diary',
          icon: BookOpen,
          iconBoxClass:
            'bg-[#EAF4EE] text-[#2F6B4F] dark:bg-[#193024] dark:text-[#7AC49D]',
          onClick: onOpenDiary,
        },
        {
          id: 'shopping',
          labelTh: 'ช้อปปิ้งลิสต์',
          labelEn: 'Shopping List',
          icon: ShoppingCart,
          iconBoxClass:
            'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300',
          onClick: onOpenShoppingList,
        },
        {
          id: 'todo',
          labelTh: 'To-Do List',
          labelEn: 'To-Do List',
          icon: CheckSquare,
          iconBoxClass:
            'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300',
          onClick: onOpenTodoList,
        },
        {
          id: 'appointments',
          labelTh: 'นัดหมาย',
          labelEn: 'Appointments',
          icon: CalendarClock,
          iconBoxClass:
            'bg-sky-50 text-sky-700 dark:bg-sky-950/50 dark:text-sky-300',
          onClick: onOpenAppointments,
        },
        {
          id: 'collections',
          labelTh: 'คลังของสะสม',
          labelEn: 'Collections',
          icon: FolderKanban,
          iconBoxClass:
            'bg-teal-50 text-teal-700 dark:bg-teal-950/50 dark:text-teal-300',
          onClick: onOpenCollections,
        },
        {
          id: 'finance',
          labelTh: 'การเงิน & รายงาน',
          labelEn: 'Finance',
          icon: Wallet,
          iconBoxClass:
            'bg-[#F7EDF4] text-[#8E4A7D] dark:bg-[#2C1A28] dark:text-[#E2A8D3]',
          onClick: onOpenFinance,
        },
        {
          id: 'mood',
          labelTh: 'อารมณ์ & รอบเดือน',
          labelEn: 'Mood & Cycle',
          icon: Smile,
          iconBoxClass:
            'bg-[#FFF1EA] text-[#C26D27] dark:bg-[#2E1E14] dark:text-[#F0B47A]',
          onClick: onOpenMood,
        },
        {
          id: 'health',
          labelTh: 'สุขภาพ',
          labelEn: 'Health',
          icon: HeartPulse,
          iconBoxClass:
            'bg-rose-50 text-rose-600 dark:bg-rose-950/45 dark:text-rose-300',
          onClick: onOpenHealth,
        },
      ],
    },
    {
      id: 'mind-fortune',
      titleTh: 'พลังใจ & ดวงประจำวัน',
      titleEn: 'Mind & Daily Fortune',
      items: [
        {
          id: 'tarot',
          labelTh: 'ไพ่ทาโรต์ & หินสี',
          labelEn: 'Tarot & Crystals',
          icon: Sparkles,
          iconBoxClass:
            'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300',
          onClick: onOpenTarot,
        },
        {
          id: 'lucky-colors',
          labelTh: 'สีประจำวัน',
          labelEn: 'Lucky Colors',
          icon: Palette,
          iconBoxClass:
            'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300',
          onClick: onOpenLuckyColors,
        },
        {
          id: 'sister',
          labelTh: 'คุยกับพี่สาว',
          labelEn: 'Daily Sister',
          icon: MessageCircleHeart,
          iconBoxClass:
            'bg-[#FFF3E8] text-[#B85D38] dark:bg-[#2F1E18] dark:text-[#F2B397]',
          onClick: onOpenSister,
        },
      ],
    },
    {
      id: 'goals-cattery',
      titleTh: 'เป้าหมาย & บ้านแมว',
      titleEn: 'Goals & Cattery',
      items: [
        {
          id: 'goals',
          labelTh: 'เป้าหมาย',
          labelEn: 'Goals',
          icon: Target,
          iconBoxClass:
            'bg-[#EAF4EE] text-[#2F6B4F] dark:bg-[#193024] dark:text-[#7AC49D]',
          onClick: onOpenGoals,
        },
        {
          id: 'stats',
          labelTh: 'สถิติภาพรวม',
          labelEn: 'Overview Stats',
          icon: BarChart3,
          iconBoxClass:
            'bg-sky-50 text-sky-700 dark:bg-sky-950/50 dark:text-sky-300',
          onClick: onOpenStats,
        },
        {
          id: 'cat-house',
          labelTh: 'บ้านแมว',
          labelEn: 'Cat House',
          icon: Cat,
          iconBoxClass:
            'bg-[#F9EFE4] text-[#9A5A2B] dark:bg-[#2B1F16] dark:text-[#E8B88A]',
          onClick: onOpenCatHouse,
        },
        {
          id: 'cat-breeds',
          labelTh: 'สายพันธุ์แมว',
          labelEn: 'Cat Breeds',
          icon: BookMarked,
          iconBoxClass:
            'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300',
          onClick: onOpenCatBreeds,
        },
        {
          id: 'settings',
          labelTh: 'ตั้งค่า',
          labelEn: 'Settings',
          icon: Settings,
          iconBoxClass:
            'bg-stone-100 text-stone-700 dark:bg-white/10 dark:text-stone-200',
          onClick: onOpenSettings,
        },
        ...(onOpenPageTipsGuide
          ? [
              {
                id: 'page-tips-guide',
                labelTh: 'แนะนำการใช้งาน',
                labelEn: 'App Guide',
                icon: HelpCircle,
                iconBoxClass:
                  'bg-[#EAF4EE] text-[#2F6B4F] dark:bg-[#193024] dark:text-[#7AC49D]',
                onClick: onOpenPageTipsGuide,
              },
            ]
          : []),
      ],
    },
  ];

  return (
    <div className="space-y-6 pb-6">
      {/* First-Time Contextual Tip Banner (More) */}
      <PageTipBanner tipId="more" language={language} />

      {/* Page Title & Customize Home */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-[22px] sm:text-[24px] font-bold tracking-tight text-[#1A1A1A] dark:text-white">
          {isEn ? 'More (All Features)' : 'เพิ่มเติม (เมนูทั้งหมด)'}
        </h1>

        {onCustomizeHome && (
          <button
            type="button"
            onClick={onCustomizeHome}
            className="min-h-[44px] px-3.5 rounded-2xl bg-white dark:bg-[#17211C] border border-black/12 dark:border-white/15 hover:border-[#2F6B4F] text-[15px] font-semibold text-[#1A1A1A] dark:text-[#EDF2EE] inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
          >
            <SlidersHorizontal className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
            <span>{isEn ? 'Customize Home' : 'จัดหน้าจอ'}</span>
          </button>
        )}
      </div>

      {/* Prominent Top Search Bar for Notes, #Tags, and History */}
      <button
        type="button"
        onClick={onOpenSearch}
        className="w-full min-h-[58px] px-4 py-3.5 rounded-2xl bg-white dark:bg-[#17211C] border-2 border-[#2F6B4F]/25 dark:border-[#7AC49D]/30 hover:border-[#2F6B4F] dark:hover:border-[#7AC49D] shadow-2xs flex items-center gap-3 text-left transition-all active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F6B4F]"
      >
        <span className="w-10 h-10 rounded-xl bg-[#EAF4EE] dark:bg-[#193024] text-[#2F6B4F] dark:text-[#7AC49D] flex items-center justify-center shrink-0">
          <Search className="w-5 h-5" strokeWidth={2.2} />
        </span>
        <span className="text-[17px] sm:text-[18px] font-semibold text-[#1A1A1A] dark:text-[#EDF2EE] leading-snug break-words">
          {isEn
            ? 'Search notes, #tags & past records'
            : 'ค้นหาบันทึก, แท็ก (#) และข้อมูลย้อนหลัง'}
        </span>
      </button>

      {/* Family (ครอบครัว) Compact Status Card & Settings Entry */}
      {onOpenFamilySpace && (
        <section className="rounded-2xl bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/12 shadow-2xs overflow-hidden">
          <button
            type="button"
            onClick={onOpenFamilySpace}
            className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-black/[0.015] dark:hover:bg-white/[0.025] transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <span className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/45 text-xl flex items-center justify-center shrink-0">
                🏡
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <h2 className="text-[16px] sm:text-[17px] font-bold text-[#1A1A1A] dark:text-white leading-snug">
                    {isEn ? 'Family' : 'ครอบครัว'}
                  </h2>
                  {familyRoom && (
                    <span className="text-[11px] font-mono-num font-semibold px-2 py-0.5 rounded-md bg-[#EAF4EE] dark:bg-[#193024] text-[#2F6B4F] dark:text-[#7AC49D] whitespace-nowrap">
                      {familyMembersStatus.length} {isEn ? 'members' : 'คน'}
                    </span>
                  )}
                  {familyRestingCount > 0 && (
                    <span className="text-[11px] font-mono-num font-semibold px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 whitespace-nowrap">
                      🍃 {familyRestingCount}
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] truncate mt-0.5">
                  {familyRoom
                    ? familyRoom.roomName
                    : isEn
                    ? 'Set up Family Space to share moods, Rest Days & warm hugs'
                    : 'ตั้งค่าพื้นที่ครอบครัว เพื่อแชร์อารมณ์ วันพักใจ และส่งกำลังใจให้กัน'}
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#2F6B4F] dark:text-[#7AC49D] whitespace-nowrap shrink-0">
              <span>{isEn ? 'Family Space' : 'พื้นที่ครอบครัว'}</span>
              <ChevronRight className="w-4 h-4 shrink-0" />
            </span>
          </button>

          {familyRoom && familyMembersStatus.length > 0 && (
            <div className="border-t border-black/6 dark:border-white/8 divide-y divide-black/5 dark:divide-white/6">
              {familyMembersStatus.map((status) => {
                const { member, isSelf, canShowMood, moodEmoji, moodShortLabel, isRestingToday } =
                  status;
                const wasSent = Boolean(sentCheerMap[member.uid]);
                return (
                  <div
                    key={member.uid}
                    onClick={onOpenFamilySpace}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onOpenFamilySpace();
                      }
                    }}
                    className={`px-4 py-2.5 flex items-center justify-between gap-2.5 cursor-pointer transition-colors ${
                      isRestingToday
                        ? 'bg-emerald-50/45 dark:bg-emerald-950/15 hover:bg-emerald-50/80 dark:hover:bg-emerald-950/25'
                        : 'hover:bg-black/[0.015] dark:hover:bg-white/[0.02]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <span className="w-8 h-8 rounded-xl bg-[#FAF8F4] dark:bg-[#101714] border border-black/8 dark:border-white/10 text-base flex items-center justify-center shrink-0">
                        {member.avatarEmoji || '🐱'}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="text-xs sm:text-sm font-semibold text-[#1A2620] dark:text-[#EDF2EE] truncate">
                            {member.displayName}
                          </span>
                          {isSelf && (
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0">
                              {isEn ? 'You' : 'คุณ'}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                          {isRestingToday && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 font-semibold whitespace-nowrap">
                              🍃 {isEn ? 'Rest Day' : 'พักใจ'}
                            </span>
                          )}
                          {canShowMood && (moodEmoji || moodShortLabel) && (
                            <span className="inline-flex items-center gap-1 whitespace-nowrap">
                              {moodEmoji && <span>{moodEmoji}</span>}
                              {moodShortLabel && <span>{moodShortLabel}</span>}
                            </span>
                          )}
                          {!isRestingToday && !canShowMood && (
                            <span className="opacity-70">
                              {member.privacy?.shareMood
                                ? isEn
                                  ? 'No check-in today'
                                  : 'ยังไม่เช็กอินวันนี้'
                                : isEn
                                ? 'Private'
                                : 'ส่วนตัว'}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {onSendFamilyCheer && (
                      <button
                        type="button"
                        onClick={(e) => void handleQuickFamilyCheer(e, status)}
                        className={`min-h-[34px] px-2.5 rounded-xl text-[11px] font-semibold inline-flex items-center justify-center gap-1 whitespace-nowrap shrink-0 transition-all active:scale-[0.97] cursor-pointer ${
                          wasSent
                            ? 'bg-[#2F6B4F]/15 text-[#2F6B4F] dark:text-[#86CFA9] border border-[#2F6B4F]/30'
                            : 'bg-white dark:bg-[#101714] border border-rose-400/35 text-rose-600 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/35'
                        }`}
                      >
                        <Heart className="w-3 h-3 shrink-0" />
                        <span>
                          {wasSent
                            ? isEn
                              ? 'Sent ✓'
                              : 'ส่งแล้ว ✓'
                            : isSelf
                            ? isEn
                              ? 'Cheer'
                              : 'ส่งกำลังใจ'
                            : isEn
                            ? 'Send Hug'
                            : 'ส่งกอด'}
                        </span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Uniform 3-Column Feature Sections */}
      {sections.map((section) => (
        <section key={section.id} className="space-y-3">
          <h2 className="text-[18px] sm:text-[20px] font-bold text-[#1A1A1A] dark:text-white px-0.5">
            {isEn ? section.titleEn : section.titleTh}
          </h2>

          <div data-senior-grid-cols="2" className="grid grid-cols-3 gap-1.5 sm:gap-3.5">
            {section.items.map((item) => {
              const Icon = item.icon;
              const labelText = isEn ? item.labelEn : item.labelTh;
              const isSingleWord = !labelText.includes(' ') && labelText.length <= 13;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.onClick}
                  className="group min-h-[120px] sm:min-h-[138px] min-w-0 rounded-2xl bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/12 hover:border-[#2F6B4F] dark:hover:border-[#7AC49D] hover:shadow-sm active:scale-[0.98] px-1.5 py-3 sm:px-2.5 sm:py-4 flex flex-col items-center justify-center gap-2 text-center transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F6B4F]"
                >
                  <span
                    className={`w-12 h-12 sm:w-14 sm:h-14 rounded-2xl flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105 ${item.iconBoxClass}`}
                  >
                    <Icon className="w-6 h-6 sm:w-7 sm:h-7" strokeWidth={2} />
                  </span>
                  <span
                    data-more-tile-label="true"
                    data-more-single-word={isSingleWord ? 'true' : 'false'}
                    className={`text-[13px] min-[390px]:text-[14px] sm:text-[16.5px] font-bold leading-snug tracking-tight text-[#1A1A1A] dark:text-[#EDF2EE] max-w-full ${
                      isSingleWord ? 'whitespace-nowrap' : 'whitespace-normal break-words'
                    }`}
                  >
                    {labelText}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
};
