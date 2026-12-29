import React from 'react';
import {
  BarChart3,
  BookMarked,
  BookOpen,
  CalendarClock,
  Cat,
  CheckSquare,
  Flower2,
  FolderKanban,
  HeartPulse,
  HelpCircle,
  Home,
  MessageCircleHeart,
  Palette,
  Search,
  Settings,
  ShoppingCart,
  SlidersHorizontal,
  Smile,
  Sparkles,
  Target,
  Timer,
  Wallet,
} from 'lucide-react';
import { PageTipBanner } from './PageTipBanner';
import type { FamilyCheerSenderInput } from './FamilyMemberStatusWidgets';
import { countMembersRestingToday } from '../utils/familyMemberStatus';
import { getLogicalTodayKey } from '../utils/logicalDate';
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
  onOpenPeriod?: () => void;
  showPeriodTile?: boolean;
  onOpenHealth: () => void;
  onOpenTarot: () => void;
  onOpenLuckyColors: () => void;
  onOpenSister: () => void;
  onOpenGoals: () => void;
  onOpenFocus?: () => void;
  onOpenStats: () => void;
  onOpenCatHouse: () => void;
  onOpenCatBreeds: () => void;
  onOpenSettings: () => void;
  onOpenPageTipsGuide?: () => void;
  onCustomizeHome?: () => void;
}

type MorePastelTone =
  | 'diary'
  | 'amber'
  | 'mint'
  | 'sky'
  | 'goals'
  | 'finance'
  | 'mood'
  | 'health'
  | 'indigo'
  | 'cream'
  | 'stone';

interface FeatureTile {
  id: string;
  labelTh: string;
  labelEn: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  iconBoxClass: string;
  pastelTone: MorePastelTone;
  badgeText?: string;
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
  todayKey = '',
  onOpenFamilySpace,
  onOpenSearch,
  onOpenDiary,
  onOpenShoppingList,
  onOpenTodoList,
  onOpenAppointments,
  onOpenCollections,
  onOpenFinance,
  onOpenMood,
  onOpenPeriod,
  showPeriodTile = true,
  onOpenHealth,
  onOpenTarot,
  onOpenLuckyColors,
  onOpenSister,
  onOpenGoals,
  onOpenFocus,
  onOpenStats,
  onOpenCatHouse,
  onOpenCatBreeds,
  onOpenSettings,
  onOpenPageTipsGuide,
  onCustomizeHome,
}) => {
  const isEn = language === 'en';
  const effectiveTodayKey = todayKey || getLogicalTodayKey();
  const familyRestingCount = countMembersRestingToday(familyRoom, effectiveTodayKey);

  const sections: FeatureSection[] = [
    {
      id: 'journal-daily',
      titleTh: 'บันทึก & ลิสต์ประจำวัน',
      titleEn: 'Journal & Daily Lists',
      items: [
        {
          id: 'diary',
          labelTh: 'สมุดไดอารี่',
          labelEn: 'Journal',
          icon: BookOpen,
          iconBoxClass:
            'bg-[#EAF4EE] text-[#2F6B4F] dark:bg-[#193024] dark:text-[#7AC49D]',
          pastelTone: 'diary',
          onClick: onOpenDiary,
        },
        {
          id: 'shopping',
          labelTh: 'ช้อปปิ้งลิสต์',
          labelEn: 'Shopping List',
          icon: ShoppingCart,
          iconBoxClass:
            'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300',
          pastelTone: 'amber',
          onClick: onOpenShoppingList,
        },
        {
          id: 'todo',
          labelTh: 'To-Do List',
          labelEn: 'To-Do List',
          icon: CheckSquare,
          iconBoxClass:
            'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300',
          pastelTone: 'mint',
          onClick: onOpenTodoList,
        },
        {
          id: 'appointments',
          labelTh: 'นัดหมาย',
          labelEn: 'Appointments',
          icon: CalendarClock,
          iconBoxClass:
            'bg-sky-50 text-sky-700 dark:bg-sky-950/50 dark:text-sky-300',
          pastelTone: 'sky',
          onClick: onOpenAppointments,
        },
        {
          id: 'collections',
          labelTh: 'คลังของสะสม',
          labelEn: 'Collections',
          icon: FolderKanban,
          iconBoxClass:
            'bg-teal-50 text-teal-700 dark:bg-teal-950/50 dark:text-teal-300',
          pastelTone: 'goals',
          onClick: onOpenCollections,
        },
        {
          id: 'finance',
          labelTh: 'การเงิน',
          labelEn: 'Finance',
          icon: Wallet,
          iconBoxClass:
            'bg-[#F7EDF4] text-[#8E4A7D] dark:bg-[#2C1A28] dark:text-[#E2A8D3]',
          pastelTone: 'finance',
          onClick: onOpenFinance,
        },
        {
          id: 'mood',
          labelTh: 'อารมณ์',
          labelEn: 'Mood',
          icon: Smile,
          iconBoxClass:
            'bg-[#FFF1EA] text-[#C26D27] dark:bg-[#2E1E14] dark:text-[#F0B47A]',
          pastelTone: 'mood',
          onClick: onOpenMood,
        },
        ...(showPeriodTile && onOpenPeriod
          ? [
              {
                id: 'period',
                labelTh: 'รอบเดือน',
                labelEn: 'Cycle',
                icon: Flower2,
                iconBoxClass:
                  'bg-[#FFF0F5] text-[#C4557A] dark:bg-[#2A1820] dark:text-[#F095B4]',
                pastelTone: 'health' as MorePastelTone,
                onClick: onOpenPeriod,
              },
            ]
          : []),
        {
          id: 'health',
          labelTh: 'สุขภาพ',
          labelEn: 'Health',
          icon: HeartPulse,
          iconBoxClass:
            'bg-rose-50 text-rose-600 dark:bg-rose-950/45 dark:text-rose-300',
          pastelTone: 'health',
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
          labelTh: 'ไพ่ทาโรต์ & หิน',
          labelEn: 'Tarot & Crystals',
          icon: Sparkles,
          iconBoxClass:
            'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300',
          pastelTone: 'indigo',
          onClick: onOpenTarot,
        },
        {
          id: 'lucky-colors',
          labelTh: 'สีประจำวัน',
          labelEn: 'Lucky Colors',
          icon: Palette,
          iconBoxClass:
            'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300',
          pastelTone: 'amber',
          onClick: onOpenLuckyColors,
        },
        {
          id: 'sister',
          labelTh: 'คุยกับพี่สาว',
          labelEn: 'Daily Sister',
          icon: MessageCircleHeart,
          iconBoxClass:
            'bg-[#FFF3E8] text-[#B85D38] dark:bg-[#2F1E18] dark:text-[#F2B397]',
          pastelTone: 'mood',
          onClick: onOpenSister,
        },
      ],
    },
    {
      id: 'goals-cattery',
      titleTh: 'เป้าหมาย & บ้านแมว',
      titleEn: 'Goals & Cat House',
      items: [
        {
          id: 'goals',
          labelTh: 'เป้าหมาย',
          labelEn: 'Goals',
          icon: Target,
          iconBoxClass:
            'bg-[#EAF4EE] text-[#2F6B4F] dark:bg-[#193024] dark:text-[#7AC49D]',
          pastelTone: 'goals',
          onClick: onOpenGoals,
        },
        ...(onOpenFocus
          ? [
              {
                id: 'focus-timer',
                labelTh: 'โฟกัส / จับเวลา',
                labelEn: 'Focus Timer',
                icon: Timer,
                iconBoxClass:
                  'bg-[#EAF4EE] text-[#2F6B4F] dark:bg-[#193024] dark:text-[#7AC49D]',
                pastelTone: 'mint' as MorePastelTone,
                onClick: onOpenFocus,
              },
            ]
          : []),
        {
          id: 'stats',
          labelTh: 'สถิติภาพรวม',
          labelEn: 'Insights',
          icon: BarChart3,
          iconBoxClass:
            'bg-sky-50 text-sky-700 dark:bg-sky-950/50 dark:text-sky-300',
          pastelTone: 'sky',
          onClick: onOpenStats,
        },
        {
          id: 'cat-house',
          labelTh: 'บ้านแมว',
          labelEn: 'Cat House',
          icon: Cat,
          iconBoxClass:
            'bg-[#F9EFE4] text-[#9A5A2B] dark:bg-[#2B1F16] dark:text-[#E8B88A]',
          pastelTone: 'cream',
          onClick: onOpenCatHouse,
        },
        ...(onOpenFamilySpace
          ? [
              {
                id: 'family',
                labelTh: 'ครอบครัว',
                labelEn: 'Family',
                icon: Home,
                iconBoxClass:
                  'bg-rose-50 text-rose-600 dark:bg-rose-950/45 dark:text-rose-300',
                pastelTone: 'health' as MorePastelTone,
                badgeText: familyRestingCount > 0 ? `🍃 ${familyRestingCount}` : undefined,
                onClick: onOpenFamilySpace,
              },
            ]
          : []),
        {
          id: 'cat-breeds',
          labelTh: 'สายพันธุ์แมว',
          labelEn: 'Cat Breeds',
          icon: BookMarked,
          iconBoxClass:
            'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300',
          pastelTone: 'finance',
          onClick: onOpenCatBreeds,
        },
        {
          id: 'settings',
          labelTh: 'ตั้งค่า',
          labelEn: 'Settings',
          icon: Settings,
          iconBoxClass:
            'bg-stone-100 text-stone-700 dark:bg-white/10 dark:text-stone-200',
          pastelTone: 'stone',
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
                pastelTone: 'mint' as MorePastelTone,
                onClick: onOpenPageTipsGuide,
              },
            ]
          : []),
      ],
    },
  ];

  return (
    <div className="space-y-6 pb-24">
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
            data-more-pastel-btn="true"
            onClick={onCustomizeHome}
            className="min-h-[44px] px-3.5 rounded-2xl bg-white dark:bg-[#17211C] border border-black/12 dark:border-white/15 hover:border-[#2F6B4F] text-[15px] font-semibold text-[#1A1A1A] dark:text-[#EDF2EE] inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
          >
            <SlidersHorizontal className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
            <span>{isEn ? 'Manage Home' : 'จัดการหน้าหลัก'}</span>
          </button>
        )}
      </div>

      {/* Prominent Top Search Bar for Notes, #Tags, and History */}
      <button
        type="button"
        data-more-pastel-search="true"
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
                  data-more-pastel={item.pastelTone}
                  onClick={item.onClick}
                  className="group min-h-[120px] sm:min-h-[138px] min-w-0 rounded-2xl bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/12 hover:border-[#2F6B4F] dark:hover:border-[#7AC49D] hover:shadow-sm active:scale-[0.98] px-1.5 py-3 sm:px-2.5 sm:py-4 flex flex-col items-center justify-center gap-2 text-center transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F6B4F]"
                >
                  <span
                    data-more-icon-box="true"
                    className={`relative w-12 h-12 sm:w-14 sm:h-14 rounded-2xl flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105 ${item.iconBoxClass}`}
                  >
                    <Icon className="w-6 h-6 sm:w-7 sm:h-7" strokeWidth={2} />
                    {item.badgeText && (
                      <span className="absolute -top-1.5 -right-2 px-1.5 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold leading-none shadow-xs whitespace-nowrap">
                        {item.badgeText}
                      </span>
                    )}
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
