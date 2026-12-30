import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckSquare,
  ChevronRight,
  Folder,
  Hash,
  Search,
  ShoppingCart,
  Target,
  Wallet,
  X,
} from 'lucide-react';
import {
  AUSPICIOUS_COLORS_BY_DAY,
  DIMENSION_MAP,
  getFolderLabel,
  getTagLabel,
  sortGoalsByPriorityAndDimension,
} from '../data/dimensions';
import { getLogicalTodayDate } from '../utils/logicalDate';
import { getArticleDisplaySummary } from '../utils/richTextHtml';
import type { AppState, DashboardWidgetId, Goal } from '../types/journal';
import type { PlannerLaunchTarget } from './DashboardView';
import type { TimePeriod } from './TimeAssistantModal';

interface GlobalSearchModalProps {
  isOpen: boolean;
  state: AppState;
  onClose: () => void;
  onOpenTimeAssistant: (
    period?: TimePeriod,
    morningTab?: 'focus' | 'dream' | 'tarot' | 'colors'
  ) => void;
  onOpenTarotDirect: () => void;
  onOpenLuckyColorsDirect?: () => void;
  onOpenHistoryInsights?: (topic?: 'all' | 'activity') => void;
  onOpenFamilySpace?: () => void;
  onOpenMoodModal: () => void;
  onSelectGoalDetail: (goal: Goal) => void;
  onOpenSettings: () => void;
  onNavigateTab: (tab: 'dashboard' | 'goals' | 'planner' | 'garden') => void;
  onOpenPlannerTarget: (target: PlannerLaunchTarget) => void;
}

interface SearchCardShortcut {
  id: string;
  title: string;
  subtitle: string;
  keywords: string[];
  widgetId?: DashboardWidgetId;
  action: () => void;
}

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({
  isOpen,
  state,
  onClose,
  onOpenTimeAssistant,
  onOpenTarotDirect,
  onOpenLuckyColorsDirect,
  onOpenHistoryInsights,
  onOpenFamilySpace,
  onOpenMoodModal,
  onSelectGoalDetail,
  onOpenSettings,
  onNavigateTab,
  onOpenPlannerTarget,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);
  const isEn = state.language === 'en';
  const auspicious = AUSPICIOUS_COLORS_BY_DAY[getLogicalTodayDate(state.customDayStart).getDay()];

  useEffect(() => {
    if (!isOpen) return;
    const focusTimer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 40);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  const orderedGoals = useMemo(
    () => sortGoalsByPriorityAndDimension(state.goals),
    [state.goals]
  );

  const cardShortcuts: SearchCardShortcut[] = useMemo(() => {
    const items: SearchCardShortcut[] = [
      {
        id: 'card-tarot',
        title: isEn ? 'Tarot & Crystals' : 'ไพ่ทาโรต์ & หิน',
        subtitle: isEn
          ? 'Draw your daily Saturday Sister tarot card right away'
          : 'เปิดไพ่ประจำวันและหินคู่ใจได้ทันที',
        keywords: ['ไพ่', 'ไพ่ประจำวัน', 'ทาโรต์', 'หิน', 'tarot', 'crystal', 'ดูดวง', 'saturday', 'card'],
        action: () => onOpenTarotDirect(),
      },
      {
        id: 'card-colors',
        title: isEn
          ? `Lucky Colors · ${auspicious.dayNameEn}`
          : `สีประจำวัน · ${auspicious.dayNameTh}`,
        subtitle: isEn
          ? 'Maha Thaksa: health, authority, fortune, wealth, patronage & avoid'
          : 'หลักมหาทักษา: สุขภาพ อำนาจ โชคลาภ การเงิน อุปถัมภ์ และสีควรเลี่ยง',
        keywords: ['สี', 'สีประจำวัน', 'สีมงคล', 'มหาทักษา', 'color', 'lucky', 'เสื้อ'],
        action: () =>
          onOpenLuckyColorsDirect
            ? onOpenLuckyColorsDirect()
            : onOpenTimeAssistant('morning', 'colors'),
      },
      {
        id: 'card-weather',
        title: isEn ? "Today's Weather" : 'อากาศวันนี้',
        subtitle: isEn
          ? 'Temperature, sky condition, humidity, and wind'
          : 'อุณหภูมิ สภาพอากาศ ความชื้น และลม',
        keywords: ['อากาศ', 'สภาพอากาศ', 'ฝน', 'แดด', 'weather', 'อุณหภูมิ', 'พี่สาว', 'sister'],
        action: () => onOpenTimeAssistant('morning'),
      },
      {
        id: 'card-mood',
        title: isEn ? 'Mood & Daily Activities' : 'อารมณ์ & กิจกรรมประจำวัน',
        subtitle: isEn
          ? 'View mood calendar, log daily feeling and activities'
          : 'ดูปฏิทินอารมณ์ บันทึกความรู้สึกและกิจกรรมประจำวัน',
        keywords: ['อารมณ์', 'mood', 'กิจกรรม', 'emoji', 'ความรู้สึก', 'นอน', 'activity'],
        widgetId: 'quickCheckin',
        action: () => onOpenPlannerTarget({ horizon: 'mood' }),
      },
      ...(state.periodSettings?.enabled !== false
        ? [
            {
              id: 'card-period',
              title: isEn ? 'Cycle' : 'รอบเดือน',
              subtitle: isEn
                ? 'Log period, physical symptoms, and ovulation forecast'
                : 'บันทึกรอบเดือน อาการทางกาย และพยากรณ์วันตกไข่',
              keywords: ['รอบเดือน', 'ประจำเดือน', 'วันตกไข่', 'ไข่ตก', 'period', 'cycle', 'ovulation', 'pms'],
              action: () => onOpenPlannerTarget({ horizon: 'period' }),
            },
          ]
        : []),
      {
        id: 'card-notes-lib',
        title: isEn ? 'Journal' : 'สมุดไดอารี่',
        subtitle: isEn
          ? 'Daily journal, timeline, notes, pins, and past history'
          : 'บันทึกประจำวัน ไทม์ไลน์ โน้ตย้อนหลัง และแท็กทั้งหมด',
        keywords: ['ไดอารี่', 'สมุดไดอารี่', 'สมุดบันทึก', 'โน้ต', 'โฟลเดอร์', 'diary', 'notes', 'journal'],
        action: () => onOpenPlannerTarget({ horizon: 'day' }),
      },
      {
        id: 'card-appointments',
        title: isEn ? 'Appointments' : 'นัดหมาย',
        subtitle: isEn
          ? 'Personal appointments, recurring reminders, calendar & family events'
          : 'นัดหมายส่วนตัว กิจวัตรเตือนซ้ำ ปฏิทิน และนัดหมายครอบครัว',
        keywords: ['นัดหมาย', 'แจ้งเตือน', 'ปฏิทิน', 'เตือนซ้ำ', 'appointment', 'reminder', 'calendar'],
        action: () => onOpenPlannerTarget({ horizon: 'appointments' }),
      },
      {
        id: 'card-todo',
        title: 'To-Do List',
        subtitle: isEn
          ? 'Unified checklist synced with Journal tasks & project folders'
          : 'เช็กลิสต์สิ่งที่ต้องทำ ซิงก์กับงานค้างวันนี้และโฟลเดอร์โปรเจกต์',
        keywords: ['todo', 'to-do', 'to do', 'checklist', 'สิ่งที่ต้องทำ', 'งานที่ค้าง', 'โปรเจกต์'],
        action: () => onOpenPlannerTarget({ horizon: 'notes', folder: 'todo' }),
      },
      {
        id: 'card-shopping',
        title: isEn ? 'Shopping List' : 'ช้อปปิ้งลิสต์',
        subtitle: isEn
          ? 'Personal & shared household essentials synced with Finance'
          : 'ของใช้ประจำวัน ส่วนตัว & ส่วนกลางครอบครัว ซิงก์การเงินอัตโนมัติ',
        keywords: ['ซื้อของ', 'ช้อปปิ้ง', 'ช้อปปิ้งลิสต์', 'shopping', 'list', 'ของใช้', 'ตลาด', 'ของกิน'],
        action: () => onOpenPlannerTarget({ horizon: 'notes', folder: 'shopping' }),
      },
      {
        id: 'card-collection',
        title: isEn ? 'Collections' : 'คลังของสะสม',
        subtitle: isEn
          ? 'All collection folders, collectibles, reviews, and Wishlist'
          : 'ศูนย์รวมคลังของสะสมทุกโฟลเดอร์ รีวิว และลิสต์ของอยากได้',
        keywords: [
          'คลังข้อมูล',
          'คลังของสะสม',
          'ของสะสม',
          'คอลเลกชัน',
          'ลิสต์ของอยากได้',
          'อยากได้',
          'wishlist',
          'โฟลเดอร์',
          'vault',
          'collection',
          'หนังสือ',
          'คาเฟ่',
          'รีวิว',
        ],
        action: () => onOpenPlannerTarget({ horizon: 'notes', folder: '__hub__' }),
      },
      {
        id: 'card-cats',
        title:
          state.cats.filter((c) => !c.inHallOfFame).length > 10
            ? isEn
              ? 'Cat House & Garden'
              : 'บ้านแมว & สวนแมว'
            : isEn
            ? 'Cat House'
            : 'บ้านแมว',
        subtitle: isEn
          ? 'Visit all your cats, feed them, and decorate with toys'
          : 'ดูน้องแมวทุกตัว ให้อาหาร และตกแต่งของเล่นในห้อง',
        keywords:
          state.cats.filter((c) => !c.inHallOfFame).length > 10
            ? ['แมว', 'บ้านแมว', 'สวนแมว', 'อาหารแมว', 'cat', 'cat house', 'ห้องนั่งเล่น', 'toy', 'ของเล่น']
            : ['แมว', 'บ้านแมว', 'อาหารแมว', 'cat', 'cat house', 'ห้องนั่งเล่น', 'toy', 'ของเล่น'],
        widgetId: 'catteryMini',
        action: () => onNavigateTab('garden'),
      },
      ...(onOpenFamilySpace
        ? [
            {
              id: 'card-family',
              title: isEn ? 'Family' : 'ครอบครัว',
              subtitle: isEn
                ? 'Family member status, send hugs, and shared home space'
                : 'ดูสถานะสมาชิกในบ้าน ส่งกอดส่งกำลังใจ และพื้นที่ครอบครัว',
              keywords: ['ครอบครัว', 'สมาชิก', 'ส่งกอด', 'ส่งกำลังใจ', 'บ้านร่วมกัน', 'family', 'hug', 'home'],
              action: () => onOpenFamilySpace(),
            },
          ]
        : []),
      {
        id: 'card-goals',
        title: isEn ? 'Goals & Action Plans' : 'เป้าหมาย & แผนปฏิบัติ',
        subtitle: isEn
          ? 'Manage goals across dimensions and log daily progress'
          : 'จัดการเป้าหมายทุกมิติและบันทึกความคืบหน้า',
        keywords: ['เป้าหมาย', 'goal', 'progress', 'tracker', 'มิติ'],
        widgetId: 'quickHabits',
        action: () => onNavigateTab('goals'),
      },
      {
        id: 'card-finance',
        title: isEn ? 'Finance' : 'การเงิน',
        subtitle: isEn
          ? 'Income, expenses, savings, budget & synced shopping/vault expenses'
          : 'รายรับ-รายจ่าย เงินออม งบประมาณ และรายจ่ายพ่วงที่ซิงก์อัตโนมัติ',
        keywords: ['การเงิน', 'เงิน', 'ออมเงิน', 'งบประมาณ', 'รายจ่าย', 'รายรับ', 'finance', 'money', 'ledger', 'budget'],
        widgetId: 'quickCheckin',
        action: () => onOpenPlannerTarget({ horizon: 'finance' }),
      },
      {
        id: 'card-health',
        title: isEn ? 'Health' : 'สุขภาพ',
        subtitle: isEn
          ? 'Daily steps, sleep tracking, and Health Connect trends'
          : 'ก้าวเดิน การนอน และสถิติสุขภาพประจำวัน (Health Connect)',
        keywords: ['สุขภาพ', 'ก้าวเดิน', 'การนอน', 'นอนหลับ', 'เดิน', 'health', 'steps', 'sleep', 'activity'],
        action: () =>
          onOpenHistoryInsights ? onOpenHistoryInsights('activity') : onNavigateTab('goals'),
      },
      {
        id: 'card-weekly',
        title: isEn ? 'Insights' : 'สถิติภาพรวม',
        subtitle: isEn
          ? 'Mood, habits, finance trends & 6 life dimensions balance'
          : 'สรุปแนวโน้มอารมณ์ กิจวัตร การเงิน และสมดุล 6 มิติชีวิต',
        keywords: ['weekly', 'insights', 'กราฟ', 'สรุปสัปดาห์', 'สถิติ', 'สถิติภาพรวม', 'radar'],
        action: () =>
          onOpenHistoryInsights ? onOpenHistoryInsights('all') : onNavigateTab('goals'),
      },
      {
        id: 'card-milestones',
        title: isEn ? 'Milestones & Reward Coins' : 'ความสำเร็จ & เหรียญรางวัล',
        subtitle: isEn
          ? 'Earned badges and reward coins for cat room toys (in Goals)'
          : 'ความสำเร็จสะสมและเหรียญรางวัลสำหรับซื้อของเล่นแมว (อยู่ในหน้าเป้าหมาย)',
        keywords: ['milestone', 'เหรียญ', 'รางวัล', 'ความสำเร็จ', 'streak', 'coin'],
        action: () => onNavigateTab('goals'),
      },
      {
        id: 'card-settings',
        title: isEn
          ? 'Settings · Language · Theme · Layout'
          : 'ตั้งค่า · ภาษา · ธีมสี · ซ่อน/แสดงการ์ด',
        subtitle: isEn
          ? 'Switch language, accent color, export data, and app lock'
          : 'เลือกภาษา ธีมสี ส่งออกข้อมูล และล็อกความเป็นส่วนตัว',
        keywords: ['ตั้งค่า', 'settings', 'ธีม', 'ภาษา', 'export', 'ซ่อนการ์ด', 'ตัวอักษร', 'font', 'size'],
        action: () => onOpenSettings(),
      },
    ];
    void onOpenMoodModal;
    return items;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auspicious.dayNameTh, auspicious.dayNameEn, searchQuery, isEn, state.cats, state.periodSettings?.enabled, onOpenLuckyColorsDirect, onOpenHistoryInsights, onOpenFamilySpace]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const matchedCards = q
      ? cardShortcuts.filter(
          (c) =>
            c.title.toLowerCase().includes(q) ||
            c.subtitle.toLowerCase().includes(q) ||
            c.keywords.some((k) => k.toLowerCase().includes(q))
        )
      : cardShortcuts.slice(0, 6);

    const matchedGoals = q
      ? orderedGoals.filter(
          (g) =>
            g.title.toLowerCase().includes(q) ||
            DIMENSION_MAP[g.dimension].labelTh.toLowerCase().includes(q) ||
            DIMENSION_MAP[g.dimension].labelEn.toLowerCase().includes(q) ||
            g.actionPlanTitle.toLowerCase().includes(q)
        )
      : [];

    const allFolders = Array.from(
      new Set([
        ...state.customFolders,
        ...Object.keys(state.folderDatabases || {}),
        ...state.bujoEntries.map((e) => e.folder || 'หน้าหลัก'),
      ])
    );
    const matchedFolders = q
      ? allFolders.filter(
          (f) =>
            f.toLowerCase().includes(q) ||
            getFolderLabel(f, 'en').toLowerCase().includes(q)
        )
      : allFolders.slice(0, 10);

    const tagCountMap = new Map<string, number>();
    for (const entry of state.bujoEntries) {
      for (const tg of entry.tags || []) {
        const clean = tg.trim().replace(/^#/, '');
        if (!clean) continue;
        tagCountMap.set(clean, (tagCountMap.get(clean) || 0) + 1);
      }
    }
    for (const td of state.todoList || []) {
      for (const tg of td.tags || []) {
        const clean = tg.trim().replace(/^#/, '');
        if (!clean) continue;
        tagCountMap.set(clean, (tagCountMap.get(clean) || 0) + 1);
      }
    }
    for (const customTag of state.customTags || []) {
      const clean = customTag.trim().replace(/^#/, '');
      if (clean && !tagCountMap.has(clean)) {
        tagCountMap.set(clean, 0);
      }
    }
    const allSavedTags = Array.from(tagCountMap.entries())
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag, 'th'));

    const matchedTags = q
      ? allSavedTags.filter(({ tag }) => {
          const cleanQ = q.replace(/^#/, '');
          return (
            tag.toLowerCase().includes(cleanQ) ||
            getTagLabel(tag, 'en').toLowerCase().includes(cleanQ)
          );
        })
      : allSavedTags.slice(0, 18);

    const matchedNotes = [...state.bujoEntries]
      .filter((e) => {
        if (!q) return true;
        const cleanQ = q.replace(/^#/, '');
        const tagHit = (e.tags || []).some(
          (tg) =>
            tg.toLowerCase().includes(cleanQ) ||
            getTagLabel(tg, 'en').toLowerCase().includes(cleanQ) ||
            `#${tg.toLowerCase()}`.includes(q)
        );
        const customPropsHit = Object.values(e.customProps || {}).some((v) =>
          String(v ?? '').toLowerCase().includes(q)
        );
        const folderName = e.folder || 'หน้าหลัก';
        return (
          e.content.toLowerCase().includes(q) ||
          e.topic.toLowerCase().includes(q) ||
          folderName.toLowerCase().includes(q) ||
          getFolderLabel(folderName, 'en').toLowerCase().includes(q) ||
          (e.expenseCategory || '').toLowerCase().includes(q) ||
          e.date.includes(q) ||
          tagHit ||
          customPropsHit
        );
      })
      .sort((a, b) => {
        if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
        return b.date.localeCompare(a.date);
      })
      .slice(0, q ? 16 : 6);

    const matchedTodos = q
      ? [...(state.todoList || [])]
          .filter((td) => {
            const cleanQ = q.replace(/^#/, '');
            const tagHit = (td.tags || []).some(
              (tg) =>
                tg.toLowerCase().includes(cleanQ) ||
                getTagLabel(tg, 'en').toLowerCase().includes(cleanQ) ||
                `#${tg.toLowerCase()}`.includes(q)
            );
            return (
              td.title.toLowerCase().includes(q) ||
              (td.dueDate || '').includes(q) ||
              tagHit
            );
          })
          .slice(0, 8)
      : [];

    const matchedShopping = q
      ? [...(state.shoppingList || [])]
          .filter((item) => {
            const hay = `${item.name} ${item.quantity || ''} ${item.category || ''} ${item.estimatedPrice ?? ''}`.toLowerCase();
            return hay.includes(q);
          })
          .slice(0, 8)
      : [];

    const matchedTransactions = q
      ? [...state.transactions]
          .filter((tx) => {
            const typeText =
              tx.type === 'income'
                ? 'รายรับ income'
                : tx.type === 'saving'
                ? 'เงินออม ออม saving'
                : 'รายจ่าย expense';
            const hay = `${tx.note || ''} ${tx.category || ''} ${tx.date} ${tx.amount} ${typeText}`.toLowerCase();
            return hay.includes(q);
          })
          .sort((a, b) => b.date.localeCompare(a.date))
          .slice(0, 8)
      : [];

    return {
      matchedCards,
      matchedGoals,
      matchedFolders,
      matchedTags,
      matchedNotes,
      matchedTodos,
      matchedShopping,
      matchedTransactions,
    };
  }, [
    searchQuery,
    cardShortcuts,
    orderedGoals,
    state.customFolders,
    state.folderDatabases,
    state.customTags,
    state.bujoEntries,
    state.todoList,
    state.shoppingList,
    state.transactions,
  ]);

  if (!isOpen) return null;

  return (
    <div
      data-no-safe-top="true"
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-start justify-center p-3 sm:p-6 pt-[max(calc(env(safe-area-inset-top,0px)+1.5rem),3rem)] sm:pt-16"
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? 'Global Search' : 'ค้นหาในแอป'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/15 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[82dvh]">
        {/* Search Input Header (40+ Legible 17px Input) */}
        <div className="flex items-center gap-2.5 px-4 py-3.5 border-b border-black/8 dark:border-white/10">
          <Search className="w-5 h-5 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
          <input
            ref={inputRef}
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              isEn
                ? 'Search diary, notes, #tags, shopping, or expenses...'
                : 'ค้นหาไดอารี่, โน้ต, #แท็ก, ช้อปปิ้ง, การเงิน...'
            }
            className="flex-1 min-w-0 bg-transparent text-[17px] text-[#1A1A1A] dark:text-white py-1.5 focus:outline-none placeholder:text-[#5E6B63]/80 dark:placeholder:text-[#A6B4AB]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                inputRef.current?.focus();
              }}
              aria-label={isEn ? 'Clear search' : 'ล้างคำค้นหา'}
              className="w-9 h-9 rounded-xl flex items-center justify-center text-[#5E6B63] hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close search' : 'ปิดหน้าต่างค้นหา'}
            className="min-h-[40px] px-3.5 rounded-xl border border-black/12 dark:border-white/15 text-[15px] font-semibold text-[#1A1A1A] dark:text-[#EDF2EE] hover:border-[#2F6B4F] shrink-0"
          >
            {isEn ? 'Close' : 'ปิด'}
          </button>
        </div>

        {/* Results */}
        <div className="p-4 overflow-y-auto overscroll-contain flex-1 space-y-5 pb-safe">
          {/* Saved #Tags Quick Filter Strip */}
          {searchResults.matchedTags.length > 0 && (
            <div className="space-y-2">
              <div className="text-[14px] font-bold text-[#1A1A1A] dark:text-[#EDF2EE] px-1 inline-flex items-center gap-1.5">
                <Hash className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D]" />
                <span>{isEn ? 'Saved Tags (#)' : 'แท็กที่เคยบันทึก (#)'}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {searchResults.matchedTags.map(({ tag, count }) => {
                  const tagToken = `#${tag}`;
                  const isActive =
                    searchQuery.trim().toLowerCase() === tagToken.toLowerCase();
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => {
                        setSearchQuery(isActive ? '' : tagToken);
                        inputRef.current?.focus();
                      }}
                      className={`min-h-[38px] px-3 rounded-xl text-[14px] font-semibold inline-flex items-center gap-1 border transition-colors ${
                        isActive
                          ? 'bg-[#2F6B4F] text-white border-[#2F6B4F]'
                          : 'bg-[#EEF7F1] dark:bg-[#13241B] text-[#1F563C] dark:text-[#9CD9B8] border-[#2F6B4F]/20 hover:border-[#2F6B4F]'
                      }`}
                    >
                      <span>#{getTagLabel(tag, state.language)}</span>
                      {count > 0 && (
                        <span className="text-[12px] font-mono-num opacity-80">
                          ({count})
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Quick Cards & Windows */}
          {searchResults.matchedCards.length > 0 && (
            <div className="space-y-2">
              <div className="text-[14px] font-bold text-[#5E6B63] dark:text-[#A4B3AA] px-1">
                {isEn ? 'Quick Shortcuts' : 'ทางลัดฟีเจอร์'}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {searchResults.matchedCards.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onClose();
                      item.action();
                    }}
                    className="flex items-center justify-between gap-2 px-3.5 py-3 rounded-2xl bg-[#FAF8F4] dark:bg-white/5 hover:border-[#2F6B4F] border border-black/8 dark:border-white/10 text-left transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-[15px] font-bold text-[#1A1A1A] dark:text-white leading-snug break-words">
                        {item.title}
                      </div>
                      <div className="text-[13px] text-[#5E6B63] dark:text-[#98A69D] leading-snug break-words">
                        {item.subtitle}
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Matching Goals */}
          {searchResults.matchedGoals.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold text-[#5E6B63] dark:text-[#98A69D] px-1">
                {isEn
                  ? `Goals (${searchResults.matchedGoals.length})`
                  : `เป้าหมาย (${searchResults.matchedGoals.length})`}
              </div>
              <div className="space-y-1">
                {searchResults.matchedGoals.map((goal) => (
                  <button
                    key={goal.id}
                    type="button"
                    onClick={() => {
                      onClose();
                      onSelectGoalDetail(goal);
                    }}
                    className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl hover:bg-[#FAF8F4] dark:hover:bg-white/5 text-left"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Target
                        className="w-3.5 h-3.5 shrink-0"
                        style={{ color: DIMENSION_MAP[goal.dimension].accentHex }}
                      />
                      <span className="text-xs font-medium leading-snug break-words">{goal.title}</span>
                    </div>
                    <span className="text-[11px] font-mono-num text-[#5E6B63] shrink-0">
                      {isEn
                        ? DIMENSION_MAP[goal.dimension].labelEn
                        : DIMENSION_MAP[goal.dimension].labelTh}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Matching Folders */}
          {searchResults.matchedFolders.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold text-[#5E6B63] dark:text-[#98A69D] px-1">
                {isEn ? 'Note Folders' : 'โฟลเดอร์โน้ต'}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {searchResults.matchedFolders.map((folder) => {
                  const count = state.bujoEntries.filter(
                    (e) => (e.folder || 'หน้าหลัก') === folder
                  ).length;
                  return (
                    <button
                      key={folder}
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenPlannerTarget({ horizon: 'notes', folder });
                      }}
                      className="min-h-[34px] px-3 rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 hover:border-[#2F6B4F] text-xs font-medium flex items-center gap-1.5"
                    >
                      <Folder className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D]" />
                      <span>{getFolderLabel(folder, state.language)}</span>
                      <span className="text-[10px] font-mono-num text-[#5E6B63]">({count})</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Matching Notes & Diary Entries */}
          <div className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <span className="text-[14px] font-bold text-[#1A1A1A] dark:text-[#EDF2EE]">
                {searchQuery.trim()
                  ? isEn
                    ? `Matching Journal & Notes (${searchResults.matchedNotes.length})`
                    : `ไดอารี่และบันทึกที่ตรงกัน (${searchResults.matchedNotes.length})`
                  : isEn
                  ? 'Recent Notes & Journal'
                  : 'บันทึกล่าสุด'}
              </span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenPlannerTarget({ horizon: 'notes', searchQuery });
                }}
                className="text-[14px] font-semibold text-[#2F6B4F] dark:text-[#7AC49D] hover:underline"
              >
                {isEn ? 'View all →' : 'ดูทั้งหมด →'}
              </button>
            </div>
            {searchResults.matchedNotes.length === 0 ? (
              <p className="text-[15px] text-[#5E6B63] dark:text-[#98A69D] px-2 py-2">
                {isEn
                  ? `No notes matching "${searchQuery}"`
                  : `ไม่พบบันทึกที่ตรงกับ "${searchQuery}"`}
              </p>
            ) : (
              <div className="divide-y divide-black/6 dark:divide-white/8">
                {searchResults.matchedNotes.map((entry) => {
                  const articleSummary = getArticleDisplaySummary(entry);
                  return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenPlannerTarget({
                        horizon: 'notes',
                        searchQuery:
                          searchQuery.trim() ||
                          (articleSummary.title || entry.content).slice(0, 18),
                        folder: entry.folder || 'หน้าหลัก',
                      });
                    }}
                    className="w-full py-2.5 px-2.5 flex items-center justify-between gap-2 hover:bg-[#FAF8F4] dark:hover:bg-white/5 rounded-xl text-left"
                  >
                    <div className="min-w-0">
                      {articleSummary.isArticle ? (
                        <>
                          <div className="text-[15px] font-bold text-[#1A1A1A] dark:text-white leading-snug break-words">
                            📖 {articleSummary.title || (isEn ? 'Article' : 'บทความ')}
                          </div>
                          {articleSummary.previewText && (
                            <div className="text-[13px] text-[#4B5850] dark:text-[#BCC8C0] leading-snug line-clamp-2 break-words mt-0.5">
                              {articleSummary.previewText}
                            </div>
                          )}
                        </>
                      ) : (
                        <div className="text-[15px] font-semibold text-[#1A1A1A] dark:text-white leading-snug break-words">
                          {entry.content}
                        </div>
                      )}
                      <div className="text-[13px] text-[#5E6B63] dark:text-[#98A69D] leading-snug break-words">
                        {entry.date} · {getFolderLabel(entry.folder || 'หน้าหลัก', state.language)}
                        {entry.tags && entry.tags.length > 0 && (
                          <span className="text-[#2F6B4F] dark:text-[#7AC49D] font-medium">
                            {' · '}
                            {entry.tags.map((tg) => `#${getTagLabel(tg, state.language)}`).join(' ')}
                          </span>
                        )}
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#5E6B63] shrink-0" />
                  </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Matching Shopping List Items */}
          {searchResults.matchedShopping.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between px-1">
                <span className="text-[14px] font-bold text-amber-800 dark:text-amber-300 inline-flex items-center gap-1.5">
                  <ShoppingCart className="w-4 h-4" />
                  <span>
                    {isEn
                      ? `Shopping List (${searchResults.matchedShopping.length})`
                      : `ช้อปปิ้งลิสต์ (${searchResults.matchedShopping.length})`}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenPlannerTarget({ horizon: 'notes', folder: 'shopping' });
                  }}
                  className="text-[14px] font-semibold text-amber-800 dark:text-amber-300 hover:underline"
                >
                  {isEn ? 'Open list →' : 'เปิดช้อปปิ้งลิสต์ →'}
                </button>
              </div>
              <div className="divide-y divide-black/6 dark:divide-white/8">
                {searchResults.matchedShopping.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenPlannerTarget({ horizon: 'notes', folder: 'shopping' });
                    }}
                    className="w-full py-2.5 px-2.5 flex items-center justify-between gap-2 hover:bg-[#FAF8F4] dark:hover:bg-white/5 rounded-xl text-left"
                  >
                    <div className="min-w-0">
                      <div
                        className={`text-[15px] font-semibold leading-snug break-words ${
                          item.checked
                            ? 'line-through text-[#5E6B63] dark:text-[#98A69D]'
                            : 'text-[#1A1A1A] dark:text-white'
                        }`}
                      >
                        {item.name}
                      </div>
                      {item.quantity && (
                        <div className="text-[13px] text-[#5E6B63] dark:text-[#98A69D]">
                          {item.quantity}
                        </div>
                      )}
                    </div>
                    {typeof item.estimatedPrice === 'number' && item.estimatedPrice > 0 && (
                      <span className="text-[14px] font-mono-num font-semibold text-amber-800 dark:text-amber-300 shrink-0">
                        ฿{item.estimatedPrice.toLocaleString(isEn ? 'en-US' : 'th-TH')}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Matching To-Do List Items */}
          {searchResults.matchedTodos.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between px-1">
                <span className="text-[14px] font-bold text-[#2F6B4F] dark:text-[#7AC49D] inline-flex items-center gap-1.5">
                  <CheckSquare className="w-4 h-4" />
                  <span>
                    {isEn
                      ? `To-Do List (${searchResults.matchedTodos.length})`
                      : `To-Do List (${searchResults.matchedTodos.length})`}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenPlannerTarget({ horizon: 'notes', folder: 'todo' });
                  }}
                  className="text-[14px] font-semibold text-[#2F6B4F] dark:text-[#7AC49D] hover:underline"
                >
                  {isEn ? 'Open To-Do →' : 'เปิด To-Do List →'}
                </button>
              </div>
              <div className="divide-y divide-black/6 dark:divide-white/8">
                {searchResults.matchedTodos.map((td) => (
                  <button
                    key={td.id}
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenPlannerTarget({ horizon: 'notes', folder: 'todo' });
                    }}
                    className="w-full py-2.5 px-2.5 flex items-center justify-between gap-2 hover:bg-[#FAF8F4] dark:hover:bg-white/5 rounded-xl text-left"
                  >
                    <div className="min-w-0">
                      <div
                        className={`text-[15px] font-semibold leading-snug break-words ${
                          td.done
                            ? 'line-through text-[#5E6B63] dark:text-[#98A69D]'
                            : 'text-[#1A1A1A] dark:text-white'
                        }`}
                      >
                        {td.title}
                      </div>
                      {(td.dueDate || (td.tags && td.tags.length > 0)) && (
                        <div className="text-[13px] text-[#5E6B63] dark:text-[#98A69D] leading-snug break-words">
                          {td.dueDate || ''}
                          {td.tags && td.tags.length > 0 && (
                            <span className="text-[#2F6B4F] dark:text-[#7AC49D]">
                              {td.dueDate ? ' · ' : ''}
                              {td.tags.map((tg) => `#${getTagLabel(tg, state.language)}`).join(' ')}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#5E6B63] shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Matching Income & Expense Transactions */}
          {searchResults.matchedTransactions.length > 0 && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between px-1">
                <span className="text-[11px] font-semibold text-[#8E4A7D] dark:text-[#DFA0CE] inline-flex items-center gap-1">
                  <Wallet className="w-3.5 h-3.5" />
                  <span>
                    {isEn
                      ? `Income & Expenses (${searchResults.matchedTransactions.length})`
                      : `รายรับ-รายจ่ายที่ตรงกัน (${searchResults.matchedTransactions.length})`}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenPlannerTarget({ horizon: 'finance' });
                  }}
                  className="text-[11px] font-medium text-[#8E4A7D] dark:text-[#DFA0CE] hover:underline"
                >
                  {isEn ? 'Open finance →' : 'เปิดหน้าการเงิน →'}
                </button>
              </div>
              <div className="divide-y divide-black/6 dark:divide-white/8">
                {searchResults.matchedTransactions.map((tx) => {
                  const isIncome = tx.type === 'income';
                  const isSaving = tx.type === 'saving';
                  const sign = isIncome ? '+' : isSaving ? '★ ' : '-';
                  return (
                    <button
                      key={tx.id}
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenPlannerTarget({ horizon: 'finance' });
                      }}
                      className="w-full py-2 px-2 flex items-center justify-between gap-2 hover:bg-[#FAF8F4] dark:hover:bg-white/5 rounded-xl text-left"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-medium leading-snug break-words">
                          {tx.note || tx.category}
                        </div>
                        <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] font-mono-num leading-snug break-words">
                          {tx.date} · {tx.category}
                        </div>
                      </div>
                      <span
                        className={`text-xs font-mono-num font-semibold shrink-0 ${
                          isIncome
                            ? 'text-[#2F6B4F] dark:text-[#7AC49D]'
                            : isSaving
                            ? 'text-[#2C6E9B] dark:text-[#7FBCE4]'
                            : 'text-[#8E4A7D] dark:text-[#DFA0CE]'
                        }`}
                      >
                        {sign}฿
                        {state.privacy.hideFinancialAmounts
                          ? '••••'
                          : tx.amount.toLocaleString(isEn ? 'en-US' : 'th-TH')}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
