import React, { useEffect, useMemo, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import {
  Activity,
  BarChart3,
  BookOpen,
  Calendar,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Crown,
  Download,
  Droplets,
  FileText,
  Footprints,
  Hash,
  HeartPulse,
  LineChart as LineChartIcon,
  Lock,
  Moon,
  PenLine,
  Printer,
  RefreshCw,
  Search,
  Star,
  Target,
  Utensils,
  Wallet,
  X,
} from 'lucide-react';
import type { ProPaywallReason } from '../services/proEntitlement';
import { formatMoodDisplay, getMoodLabel } from '../data/moodConfig';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { AppState, BuJoEntry, FamilyRoom, FamilySharedGoal, Goal } from '../types/journal';
import { DIMENSION_MAP, formatLocalDateKey, getFinanceCategoryLabel, getTagLabel } from '../data/dimensions';
import { getLogicalTodayDate, getLogicalTodayKey } from '../utils/logicalDate';
import type { NativeHealthConnectSyncResult } from '../services/healthConnectService';
import {
  HEALTH_DIARY_NOTE_TAG,
  formatSleepDuration,
  inferHealthConnectMetricForGoal,
  isHealthConnectMetricCompatibleWithUnit,
} from '../services/weatherAndHealth';
import {
  formatFamilyGoalProgressLabel,
  formatGoalFrequencyTarget,
  formatPersonalGoalProgressLabel,
  getFamilyGoalPeriodStatus,
  getGoalDisplayUnit,
  getGoalTargetSpec,
  isActivePersonalGoal,
  isGoalDayCompletedHistorically,
  resolveGoalTargetForDate,
  sortFamilyGoalsByPriority,
  sortGoalsByPriority,
} from '../utils/goalPeriod';
import {
  buildGoalHeatmapDays,
  buildPersonalGoalWeeklyHeatmap,
  resolveGoalAccentColor,
} from '../utils/goalAppearance';
import {
  buildFamilyGoalHeatmapDays,
  buildFamilyGoalWeeklyHeatmap,
  buildFamilyHeatmapCellBackground,
  formatFamilyHeatmapCellTooltip,
  isFamilyGoalDayCompletedHistorically,
} from '../utils/familyMemberColors';
import { GoalHeatmapGrid } from './GoalHeatmapGrid';
import { FamilyStackedProgressBar } from './FamilyStackedProgressBar';
import {
  formatHealthSourceLabel,
  getEffectiveDailyHealthMetrics,
  getEffectiveDailyWaterGlasses,
  isDemoHealthSourceLabel,
  summarizeTransactions,
} from '../utils/journalMetrics';
import { isDemoModeStored } from '../data/demoSeedData';

type MealPeriod = NonNullable<BuJoEntry['mealPeriod']>;

export type InsightsTopicId = 'bp' | 'diet' | 'activity' | 'sleep' | 'finance' | 'all';
export type InsightsRangeId = '7d' | '30d' | 'month' | 'all' | 'custom';
export type InsightsSourceGroup = 'tags' | 'goals' | 'presets';
export type InsightsDisplayMode = 'report' | 'chart' | 'calendar';

interface PinnedSelection {
  group: InsightsSourceGroup;
  key: string;
  mode?: InsightsDisplayMode;
}

const PINNED_SELECTION_STORAGE_KEY = 'cattery_custom_insights_pinned_v2';

interface HistoryInsightsModalProps {
  isOpen: boolean;
  onClose: () => void;
  state: AppState;
  familyRoom?: FamilyRoom | null;
  initialTopic?: InsightsTopicId;
  initialCategory?: InsightsSourceGroup;
  initialGoalId?: string;
  initialViewMode?: InsightsDisplayMode;
  onSyncNativeHealthConnect?: (
    requestPermissions?: boolean
  ) => Promise<NativeHealthConnectSyncResult | null>;
  nativeHealthSyncBusy?: boolean;
  isAndroidNativeHealthConnect?: boolean;
  isPro?: boolean;
  onRequestPro?: (reason: ProPaywallReason) => void;
  onOpenManualHealthEntry?: (dateKey?: string) => void;
  onSaveHealthToDiary?: (dateKey: string) => {
    saved: boolean;
    updated: boolean;
    summaryText?: string;
  };
  onActionToast?: (title: string, detail?: string) => void;
}

interface ParsedBpReading {
  id: string;
  date: string;
  time?: string;
  systolic: number;
  diastolic: number;
  pulse?: number;
  source: string;
  note?: string;
}

interface ExtractedEntryMetric {
  kind: 'currency' | 'bp' | 'number' | 'none';
  value?: number;
  systolic?: number;
  diastolic?: number;
  pulse?: number;
  displayLabel?: string;
}

function loadPinnedSelection(): PinnedSelection | null {
  try {
    const raw = window.localStorage.getItem(PINNED_SELECTION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PinnedSelection;
    if (
      parsed &&
      (parsed.group === 'tags' || parsed.group === 'goals' || parsed.group === 'presets') &&
      typeof parsed.key === 'string' &&
      parsed.key.length > 0
    ) {
      return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function savePinnedSelection(sel: PinnedSelection | null) {
  try {
    if (sel) {
      window.localStorage.setItem(PINNED_SELECTION_STORAGE_KEY, JSON.stringify(sel));
    } else {
      window.localStorage.removeItem(PINNED_SELECTION_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

function parseDateKey(dateKey: string): Date {
  const parts = dateKey.split('-').map(Number);
  if (parts.length === 3 && !parts.some((n) => Number.isNaN(n))) {
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }
  return new Date();
}

function buildDateRangeKeys(startKey: string, endKey: string): string[] {
  const start = parseDateKey(startKey);
  const end = parseDateKey(endKey);
  if (start > end) return [];
  const keys: string[] = [];
  const cursor = new Date(start);
  let guard = 0;
  while (cursor <= end && guard < 730) {
    keys.push(formatLocalDateKey(cursor));
    cursor.setDate(cursor.getDate() + 1);
    guard += 1;
  }
  return keys;
}

function formatShortDate(dateKey: string, isEn: boolean): string {
  const d = parseDateKey(dateKey);
  return d.toLocaleDateString(isEn ? 'en-US' : 'th-TH', {
    day: 'numeric',
    month: 'short',
  });
}

function formatAxisDate(dateKey: string, isEn: boolean): string {
  const d = parseDateKey(dateKey);
  return d.toLocaleDateString(isEn ? 'en-US' : 'th-TH', {
    day: 'numeric',
    month: 'numeric',
  });
}

function parseBloodPressureString(
  raw?: string
): { systolic: number; diastolic: number } | null {
  if (!raw) return null;
  const match = raw.match(/(\d{2,3})\s*\/\s*(\d{2,3})/);
  if (!match) return null;
  const systolic = Number(match[1]);
  const diastolic = Number(match[2]);
  if (systolic < 60 || systolic > 260 || diastolic < 30 || diastolic > 180) return null;
  return { systolic, diastolic };
}

function parsePulseFromText(text: string): number | undefined {
  const patterns = [
    /(?:ชีพจร|pulse|hr|heart\s*rate|อัตราการเต้นหัวใจ)\s*[:=@-]?\s*(\d{2,3})/i,
    /(\d{2,3})\s*(?:bpm|ครั้ง\/นาที|ครั้งต่อนาที)/i,
  ];
  for (const re of patterns) {
    const m = text.match(re);
    if (m) {
      const val = Number(m[1]);
      if (val >= 35 && val <= 220) return val;
    }
  }
  return undefined;
}

function extractEntryMetric(entry: BuJoEntry, locale: string, hideAmounts: boolean): ExtractedEntryMetric {
  // 1. Blood pressure reading (e.g. 120/80)
  const bp = parseBloodPressureString(entry.content);
  if (bp && /ความดัน|ชีพจร|blood\s*pressure|\bbp\b|mmhg|\bbpm\b|\d{2,3}\s*\/\s*\d{2,3}/i.test(`${entry.content} ${(entry.tags || []).join(' ')} ${entry.topic || ''}`)) {
    const pulse = parsePulseFromText(entry.content);
    return {
      kind: 'bp',
      value: bp.systolic,
      systolic: bp.systolic,
      diastolic: bp.diastolic,
      pulse,
      displayLabel: `${bp.systolic}/${bp.diastolic} mmHg${pulse ? ` · ${pulse} bpm` : ''}`,
    };
  }

  // 2. Explicit expenseAmount or inline currency (฿200, 200 บาท)
  if (entry.expenseAmount && entry.expenseAmount > 0) {
    return {
      kind: 'currency',
      value: entry.expenseAmount,
      displayLabel: hideAmounts ? '฿•••' : `฿${entry.expenseAmount.toLocaleString(locale)}`,
    };
  }
  const currencyMatch =
    entry.content.match(/฿\s*([\d,]+(?:\.\d+)?)/i) ||
    entry.content.match(/([\d,]+(?:\.\d+)?)\s*(?:บาท|บ\.|thb)/i);
  if (currencyMatch) {
    const num = Number(currencyMatch[1].replace(/,/g, ''));
    if (Number.isFinite(num) && num > 0) {
      return {
        kind: 'currency',
        value: num,
        displayLabel: hideAmounts ? '฿•••' : `฿${num.toLocaleString(locale)}`,
      };
    }
  }

  // 3. Generic numeric measurement (e.g. 45 นาที, 62.5 กก., 5 กม., 8 แก้ว)
  const unitNumMatch = entry.content.match(
    /(\d+(?:\.\d+)?)\s*(นาที|ชม\.?|ชั่วโมง|ก้าว|แก้ว|กม\.?|km|กก\.?|kg|kcal|แคล|ครั้ง|หน้า|min|hrs?|hours?|steps?)/i
  );
  if (unitNumMatch) {
    const num = Number(unitNumMatch[1]);
    if (Number.isFinite(num) && num > 0) {
      return {
        kind: 'number',
        value: num,
        displayLabel: `${num.toLocaleString(locale)} ${unitNumMatch[2]}`,
      };
    }
  }

  return { kind: 'none' };
}

function classifyBloodPressure(
  sys: number,
  dia: number,
  isEn: boolean
): { label: string; tone: string } {
  if (sys < 90 || dia < 60) {
    return { label: isEn ? 'Low' : 'ค่อนข้างต่ำ', tone: 'text-sky-700 dark:text-sky-300' };
  }
  if (sys < 120 && dia < 80) {
    return { label: isEn ? 'Normal' : 'ปกติ', tone: 'text-[#2F6B4F] dark:text-[#7AC49D]' };
  }
  if (sys < 130 && dia < 80) {
    return { label: isEn ? 'Elevated' : 'ค่อนข้างสูง', tone: 'text-amber-700 dark:text-amber-300' };
  }
  if (sys < 140 || dia < 90) {
    return { label: isEn ? 'Stage 1' : 'สูงระดับ 1', tone: 'text-orange-700 dark:text-orange-300' };
  }
  return { label: isEn ? 'Stage 2' : 'สูงระดับ 2', tone: 'text-rose-700 dark:text-rose-300' };
}

function collectNormalizedTagsFromEntry(entry: BuJoEntry): string[] {
  const out = new Set<string>();
  (entry.tags || []).forEach((t) => {
    const clean = t.trim().replace(/^#+/, '');
    if (clean) out.add(clean);
  });
  const inlineMatches = entry.content.match(/#([^\s#,，.。!！?？]+)/g);
  if (inlineMatches) {
    inlineMatches.forEach((raw) => {
      const clean = raw.replace(/^#+/, '').trim();
      if (clean) out.add(clean);
    });
  }
  return Array.from(out);
}

const MEAL_PERIOD_ORDER: (MealPeriod | 'other')[] = [
  'breakfast',
  'lunch',
  'dinner',
  'snack',
  'other',
];

function getMealPeriodLabel(period: MealPeriod | 'other', isEn: boolean): string {
  switch (period) {
    case 'breakfast':
      return isEn ? 'Breakfast' : 'มื้อเช้า';
    case 'lunch':
      return isEn ? 'Lunch' : 'มื้อกลางวัน';
    case 'dinner':
      return isEn ? 'Dinner' : 'มื้อเย็น';
    case 'snack':
      return isEn ? 'Snack' : 'ของว่าง';
    default:
      return isEn ? 'Meal' : 'อาหารอื่นๆ';
  }
}

function isMealEntry(entry: BuJoEntry): boolean {
  if (entry.type === 'meal' || entry.mealPeriod) return true;
  const combined = `${entry.topic || ''} ${entry.folder || ''} ${(entry.tags || []).join(' ')}`;
  return /อาหาร|มื้อ|คุมอาหาร|meal|food|diet|กิน/i.test(combined);
}

function isBpEntry(entry: BuJoEntry): boolean {
  const combined = `${entry.topic || ''} ${entry.content || ''} ${(entry.tags || []).join(' ')}`;
  if (!/ความดัน|ชีพจร|blood\s*pressure|\bbp\b|mmhg|\bbpm\b/i.test(combined)) {
    return false;
  }
  return Boolean(parseBloodPressureString(entry.content));
}

export const HistoryInsightsModal: React.FC<HistoryInsightsModalProps> = ({
  isOpen,
  onClose,
  state,
  familyRoom = null,
  initialTopic,
  initialCategory,
  initialGoalId,
  initialViewMode,
  onSyncNativeHealthConnect,
  nativeHealthSyncBusy = false,
  isAndroidNativeHealthConnect = false,
  isPro = false,
  onRequestPro,
  onOpenManualHealthEntry,
  onSaveHealthToDiary,
  onActionToast,
}) => {
  const isEn = state.language === 'en';
  const locale = isEn ? 'en-US' : 'th-TH';
  const hideAmounts = Boolean(state.privacy?.hideFinancialAmounts);
  const isHealthConnectEnabled = Boolean(state.healthData?.enabled);

  const todayKey = getLogicalTodayKey(state.customDayStart);
  const todayDate = useMemo(
    () => getLogicalTodayDate(state.customDayStart),
    [state.customDayStart]
  );

  // Dynamic lists of ALL recorded Tags & ALL Goals
  const allRecordedTags = useMemo(() => {
    const counts = new Map<string, number>();
    state.bujoEntries.forEach((entry) => {
      collectNormalizedTagsFromEntry(entry).forEach((tg) => {
        counts.set(tg, (counts.get(tg) || 0) + 1);
      });
    });
    return Array.from(counts.entries())
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
  }, [state.bujoEntries]);

  const orderedGoals = useMemo<Goal[]>(() => {
    const active = sortGoalsByPriority(
      state.goals.filter((g) => !g.trackingEnded),
      state.dailyLogs,
      todayKey
    );
    const ended = [...state.goals.filter((g) => Boolean(g.trackingEnded))].sort((a, b) =>
      a.title.localeCompare(b.title)
    );
    return [...active, ...ended];
  }, [state.goals, state.dailyLogs, todayKey]);

  const orderedFamilyGoals = useMemo<FamilySharedGoal[]>(() => {
    return sortFamilyGoalsByPriority(familyRoom?.sharedGoals || [], todayKey);
  }, [familyRoom?.sharedGoals, todayKey]);

  const allGoalPickerItems = useMemo(
    () => [
      ...orderedGoals.map((goal) => ({
        key: goal.id,
        kind: 'personal' as const,
        title: goal.title,
        dimension: goal.dimension,
        goal,
      })),
      ...orderedFamilyGoals.map((familyGoal) => ({
        key: `family:${familyGoal.id}`,
        kind: 'family' as const,
        title: familyGoal.title,
        dimension: familyGoal.dimension,
        familyGoal,
      })),
    ],
    [orderedGoals, orderedFamilyGoals]
  );

  const [pinnedSelection, setPinnedSelection] = useState<PinnedSelection | null>(() =>
    loadPinnedSelection()
  );
  const [sourceGroup, setSourceGroup] = useState<InsightsSourceGroup>(() => {
    if (initialCategory) return initialCategory;
    if (initialGoalId) return 'goals';
    if (initialTopic) return 'presets';
    const saved = loadPinnedSelection();
    if (saved) return saved.group;
    return allRecordedTags.length > 0 ? 'tags' : allGoalPickerItems.length > 0 ? 'goals' : 'presets';
  });
  const [selectedTag, setSelectedTag] = useState<string>(() => allRecordedTags[0]?.tag || '');
  const [selectedGoalId, setSelectedGoalId] = useState<string>(
    () => initialGoalId || allGoalPickerItems[0]?.key || ''
  );
  const [activePreset, setActivePreset] = useState<InsightsTopicId>(
    () => initialTopic || 'activity'
  );
  const [displayMode, setDisplayMode] = useState<InsightsDisplayMode>(
    () => initialViewMode || 'report'
  );
  const [goalHeatmapRange, setGoalHeatmapRange] = useState<14 | 28>(14);
  const [chartStyle, setChartStyle] = useState<'bar' | 'line'>('bar');
  const [topicSearch, setTopicSearch] = useState('');

  const [rangeId, setRangeId] = useState<InsightsRangeId>('30d');
  const [customStart, setCustomStart] = useState<string>(() => {
    const d = new Date(todayDate);
    d.setDate(d.getDate() - 13);
    return formatLocalDateKey(d);
  });
  const [customEnd, setCustomEnd] = useState<string>(todayKey);
  const [activityMetric, setActivityMetric] = useState<'steps' | 'workout'>('steps');
  const [allSearch, setAllSearch] = useState('');
  const [allTypeFilter, setAllTypeFilter] = useState<string>('all');

  // Calendar View month state + selected calendar date preview
  const [calendarMonth, setCalendarMonth] = useState<{ year: number; month: number }>(() => ({
    year: todayDate.getFullYear(),
    month: todayDate.getMonth(),
  }));
  const [selectedCalendarDate, setSelectedCalendarDate] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const saved = loadPinnedSelection();
    setPinnedSelection(saved);
    setSelectedCalendarDate(null);
    setTopicSearch('');
    setCalendarMonth({ year: todayDate.getFullYear(), month: todayDate.getMonth() });

    if (initialCategory === 'goals' || initialGoalId) {
      setSourceGroup('goals');
      if (initialGoalId && orderedGoals.some((g) => g.id === initialGoalId)) {
        setSelectedGoalId(initialGoalId);
      } else if (orderedGoals.length > 0) {
        setSelectedGoalId(orderedGoals[0].id);
      }
      setDisplayMode(initialViewMode || 'calendar');
      return;
    }

    if (initialTopic) {
      setSourceGroup('presets');
      setActivePreset(initialTopic);
      setDisplayMode(initialViewMode || 'report');
      return;
    }

    if (initialCategory) {
      setSourceGroup(initialCategory);
      setDisplayMode(initialViewMode || 'report');
      return;
    }

    if (saved) {
      setSourceGroup(saved.group);
      if (saved.group === 'tags') setSelectedTag(saved.key);
      else if (saved.group === 'goals') setSelectedGoalId(saved.key);
      else setActivePreset(saved.key as InsightsTopicId);
      setDisplayMode(saved.mode || 'report');
    } else if (allRecordedTags.length > 0) {
      setSourceGroup('tags');
      setSelectedTag((prev) => prev || allRecordedTags[0].tag);
      setDisplayMode('report');
    } else if (orderedGoals.length > 0) {
      setSourceGroup('goals');
      setSelectedGoalId((prev) => prev || orderedGoals[0].id);
      setDisplayMode('report');
    } else {
      setDisplayMode('report');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialTopic, initialCategory, initialGoalId, initialViewMode, todayDate]);

  // Smoothly scroll the highlighted goal pill into view when deep-linked into Goals tab
  useEffect(() => {
    if (!isOpen || sourceGroup !== 'goals' || !selectedGoalId) return;
    const timer = window.setTimeout(() => {
      const pills = document.querySelectorAll<HTMLButtonElement>('[data-insights-goal-pill]');
      const pill = Array.from(pills).find(
        (el) => el.getAttribute('data-insights-goal-pill') === selectedGoalId
      );
      pill?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }, 60);
    return () => window.clearTimeout(timer);
  }, [isOpen, sourceGroup, selectedGoalId]);

  // Keep selectedTag / selectedGoalId valid if data changes
  useEffect(() => {
    if (
      sourceGroup === 'tags' &&
      allRecordedTags.length > 0 &&
      !allRecordedTags.some((t) => t.tag === selectedTag)
    ) {
      setSelectedTag(allRecordedTags[0].tag);
    }
  }, [sourceGroup, allRecordedTags, selectedTag]);

  useEffect(() => {
    if (
      sourceGroup === 'goals' &&
      allGoalPickerItems.length > 0 &&
      !allGoalPickerItems.some((item) => item.key === selectedGoalId)
    ) {
      setSelectedGoalId(allGoalPickerItems[0].key);
    }
  }, [sourceGroup, allGoalPickerItems, selectedGoalId]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const earliestDataKey = useMemo(() => {
    const candidates: string[] = [todayKey];
    state.bujoEntries.forEach((e) => {
      if (e.date) candidates.push(e.date);
    });
    state.transactions.forEach((tx) => {
      if (tx.date) candidates.push(tx.date);
    });
    Object.keys(state.dailyLogs).forEach((dk) => candidates.push(dk));
    candidates.sort();
    return candidates[0] || todayKey;
  }, [state.bujoEntries, state.transactions, state.dailyLogs, todayKey]);

  const { startKey, endKey, dateKeys } = useMemo(() => {
    let start = todayKey;
    let end = todayKey;
    if (rangeId === '7d') {
      const d = new Date(todayDate);
      d.setDate(d.getDate() - 6);
      start = formatLocalDateKey(d);
    } else if (rangeId === '30d') {
      const d = new Date(todayDate);
      d.setDate(d.getDate() - 29);
      start = formatLocalDateKey(d);
    } else if (rangeId === 'month') {
      const d = new Date(todayDate.getFullYear(), todayDate.getMonth(), 1);
      start = formatLocalDateKey(d);
    } else if (rangeId === 'all') {
      start = earliestDataKey;
    } else {
      start = customStart <= customEnd ? customStart : customEnd;
      end = customStart <= customEnd ? customEnd : customStart;
    }
    return {
      startKey: start,
      endKey: end,
      dateKeys: buildDateRangeKeys(start, end),
    };
  }, [rangeId, customStart, customEnd, todayDate, todayKey, earliestDataKey]);

  const filteredTagList = useMemo(() => {
    const q = topicSearch.trim().toLowerCase();
    if (!q) return allRecordedTags;
    return allRecordedTags.filter(
      (item) =>
        item.tag.toLowerCase().includes(q) ||
        getTagLabel(item.tag, state.language).toLowerCase().includes(q)
    );
  }, [allRecordedTags, topicSearch, state.language]);

  const filteredGoalList = useMemo(() => {
    const q = topicSearch.trim().toLowerCase();
    if (!q) return allGoalPickerItems;
    return allGoalPickerItems.filter((item) => item.title.toLowerCase().includes(q));
  }, [allGoalPickerItems, topicSearch]);

  const selectedGoal = useMemo(
    () => orderedGoals.find((g) => g.id === selectedGoalId) || null,
    [orderedGoals, selectedGoalId]
  );

  const selectedFamilyGoal = useMemo(() => {
    if (!selectedGoalId.startsWith('family:')) return null;
    const rawId = selectedGoalId.slice('family:'.length);
    return orderedFamilyGoals.find((fg) => fg.id === rawId) || null;
  }, [orderedFamilyGoals, selectedGoalId]);

  // ============================================================================
  // DYNAMIC TAG DATA (Supports Report + Chart + Calendar View)
  // ============================================================================
  const tagAnalytics = useMemo(() => {
    if (!selectedTag) {
      return {
        allEntriesForTag: [] as BuJoEntry[],
        entriesInRange: [] as Array<{ entry: BuJoEntry; metric: ExtractedEntryMetric }>,
        datesSet: new Set<string>(),
        entriesByDate: new Map<string, Array<{ entry: BuJoEntry; metric: ExtractedEntryMetric }>>(),
        dominantKind: 'none' as 'currency' | 'bp' | 'number' | 'none',
        totalCount: 0,
        activeDaysCount: 0,
        numericSum: 0,
        numericAvg: 0,
        avgSys: 0,
        avgDia: 0,
        chartSeries: [] as Array<{
          date: string;
          axisLabel: string;
          value: number;
          systolic?: number;
          diastolic?: number;
          count: number;
        }>,
      };
    }

    const allEntriesForTag = state.bujoEntries
      .filter((e) => collectNormalizedTagsFromEntry(e).includes(selectedTag))
      .sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return (b.time || '').localeCompare(a.time || '');
      });

    const allWithMetrics = allEntriesForTag.map((entry) => ({
      entry,
      metric: extractEntryMetric(entry, locale, hideAmounts),
    }));

    const entriesByDate = new Map<string, Array<{ entry: BuJoEntry; metric: ExtractedEntryMetric }>>();
    const datesSet = new Set<string>();
    allWithMetrics.forEach((item) => {
      datesSet.add(item.entry.date);
      const bucket = entriesByDate.get(item.entry.date) || [];
      bucket.push(item);
      entriesByDate.set(item.entry.date, bucket);
    });

    const entriesInRange = allWithMetrics.filter(
      (item) => item.entry.date >= startKey && item.entry.date <= endKey
    );

    const bpItems = entriesInRange.filter((i) => i.metric.kind === 'bp');
    const currencyItems = entriesInRange.filter((i) => i.metric.kind === 'currency');
    const numberItems = entriesInRange.filter((i) => i.metric.kind === 'number');

    const dominantKind: 'currency' | 'bp' | 'number' | 'none' =
      bpItems.length > 0 && bpItems.length >= currencyItems.length
        ? 'bp'
        : currencyItems.length > 0
        ? 'currency'
        : numberItems.length > 0
        ? 'number'
        : 'none';

    const activeDaysInRange = new Set(entriesInRange.map((i) => i.entry.date));

    const numericValues =
      dominantKind === 'currency'
        ? currencyItems.map((i) => i.metric.value || 0)
        : dominantKind === 'number'
        ? numberItems.map((i) => i.metric.value || 0)
        : [];
    const numericSum = numericValues.reduce((s, v) => s + v, 0);
    const numericAvg =
      numericValues.length > 0 ? Math.round((numericSum / numericValues.length) * 10) / 10 : 0;

    const avgSys =
      bpItems.length > 0
        ? Math.round(bpItems.reduce((s, i) => s + (i.metric.systolic || 0), 0) / bpItems.length)
        : 0;
    const avgDia =
      bpItems.length > 0
        ? Math.round(bpItems.reduce((s, i) => s + (i.metric.diastolic || 0), 0) / bpItems.length)
        : 0;

    // Build chart series: for 'all' range with many dates, compress to recorded dates only; else plot every dateKey
    const chartDateKeys =
      dateKeys.length > 62
        ? Array.from(activeDaysInRange).sort()
        : dateKeys;

    const chartSeries = chartDateKeys.map((dk) => {
      const dayItems = (entriesByDate.get(dk) || []).filter(
        (i) => i.entry.date >= startKey && i.entry.date <= endKey
      );
      if (dominantKind === 'bp') {
        const dayBp = dayItems.filter((i) => i.metric.kind === 'bp');
        const sys =
          dayBp.length > 0
            ? Math.round(dayBp.reduce((s, i) => s + (i.metric.systolic || 0), 0) / dayBp.length)
            : undefined;
        const dia =
          dayBp.length > 0
            ? Math.round(dayBp.reduce((s, i) => s + (i.metric.diastolic || 0), 0) / dayBp.length)
            : undefined;
        return {
          date: dk,
          axisLabel: formatAxisDate(dk, isEn),
          value: sys || 0,
          systolic: sys,
          diastolic: dia,
          count: dayItems.length,
        };
      }
      if (dominantKind === 'currency') {
        const sum = dayItems
          .filter((i) => i.metric.kind === 'currency')
          .reduce((s, i) => s + (i.metric.value || 0), 0);
        return {
          date: dk,
          axisLabel: formatAxisDate(dk, isEn),
          value: Math.round(sum),
          count: dayItems.length,
        };
      }
      if (dominantKind === 'number') {
        const sum = dayItems
          .filter((i) => i.metric.kind === 'number')
          .reduce((s, i) => s + (i.metric.value || 0), 0);
        return {
          date: dk,
          axisLabel: formatAxisDate(dk, isEn),
          value: Math.round(sum * 10) / 10,
          count: dayItems.length,
        };
      }
      return {
        date: dk,
        axisLabel: formatAxisDate(dk, isEn),
        value: dayItems.length,
        count: dayItems.length,
      };
    });

    return {
      allEntriesForTag,
      entriesInRange,
      datesSet,
      entriesByDate,
      dominantKind,
      totalCount: entriesInRange.length,
      activeDaysCount: activeDaysInRange.size,
      numericSum,
      numericAvg,
      avgSys,
      avgDia,
      chartSeries,
    };
  }, [selectedTag, state.bujoEntries, startKey, endKey, dateKeys, locale, hideAmounts, isEn]);

  // ============================================================================
  // DYNAMIC GOAL DATA (Supports Report + Chart + Calendar View)
  // ============================================================================
  const goalAnalytics = useMemo(() => {
    if (!selectedGoal) {
      return {
        isDailyPeriodic: true,
        isWeeklyPeriodic: false,
        targetPerDay: 1,
        targetSummaryText: '',
        currentPeriodProgressText: '',
        unitLabel: 'ครั้ง',
        activeDaysInRange: dateKeys.length,
        allDaysMap: new Map<string, number>(),
        rowsInRange: [] as Array<{ date: string; amount: number; dayTarget: number; metTarget: boolean }>,
        totalLogged: 0,
        avgPerLoggedDay: 0,
        loggedDaysCount: 0,
        hitDaysCount: 0,
        chartSeries: [] as Array<{
          date: string;
          axisLabel: string;
          amount: number;
          metTarget: boolean;
        }>,
      };
    }

    const targetSpec = getGoalTargetSpec(selectedGoal);
    const isDailyPeriodic = targetSpec.periodKind === 'day';
    const targetPerDay = isDailyPeriodic ? Math.max(1, targetSpec.targetAmount) : 1;
    const targetSummaryText = formatGoalFrequencyTarget(selectedGoal, isEn, { prefix: 'none' });
    const currentPeriodProgressText = formatPersonalGoalProgressLabel(
      selectedGoal,
      state.dailyLogs,
      todayKey,
      isEn
    );
    const unitLabel = getGoalDisplayUnit(selectedGoal);

    const allDaysMap = new Map<string, number>();
    Object.entries(state.dailyLogs).forEach(([dk, log]) => {
      const val = log?.goalProgress?.[selectedGoal.id] || 0;
      if (val > 0) allDaysMap.set(dk, val);
    });

    // Exclude out-of-range days (before goal start / after goal end) from completion denominator
    const extractDateKey = (raw?: string | null): string | null => {
      if (!raw || typeof raw !== 'string') return null;
      const m = raw.trim().match(/^(\d{4}-\d{2}-\d{2})/);
      return m ? m[1] : null;
    };
    const rawStartKey =
      extractDateKey(selectedGoal.createdAt) || extractDateKey(selectedGoal.createdAtIso);
    const startDateKey = rawStartKey && rawStartKey > todayKey ? todayKey : rawStartKey;
    const targetDateKey = extractDateKey(selectedGoal.targetDate);
    const completedDateKey = selectedGoal.trackingEnded
      ? extractDateKey(selectedGoal.completedAt)
      : null;
    const endDateKey =
      completedDateKey && targetDateKey
        ? completedDateKey < targetDateKey
          ? completedDateKey
          : targetDateKey
        : completedDateKey || targetDateKey;

    const activeDaysInRange = dateKeys.filter((dk) => {
      if ((allDaysMap.get(dk) || 0) > 0) return true;
      if (startDateKey && dk < startDateKey) return false;
      if (endDateKey && dk > endDateKey) return false;
      return true;
    }).length;

    const rowsInRange = Array.from(allDaysMap.entries())
      .filter(([dk]) => dk >= startKey && dk <= endKey)
      .map(([date, amount]) => {
        const resolved = resolveGoalTargetForDate(selectedGoal, state.dailyLogs, date, todayKey);
        return {
          date,
          amount,
          dayTarget: resolved.dailyTarget,
          metTarget: isGoalDayCompletedHistorically(
            selectedGoal,
            state.dailyLogs,
            date,
            todayKey,
            amount
          ),
        };
      })
      .sort((a, b) => b.date.localeCompare(a.date));

    const totalLogged = rowsInRange.reduce((s, r) => s + r.amount, 0);
    const loggedDaysCount = rowsInRange.length;
    const hitDaysCount = rowsInRange.filter((r) => r.metTarget).length;
    const avgPerLoggedDay =
      loggedDaysCount > 0 ? Math.round((totalLogged / loggedDaysCount) * 10) / 10 : 0;

    const chartDateKeys =
      dateKeys.length > 62
        ? rowsInRange.map((r) => r.date).sort()
        : dateKeys;

    const chartSeries = chartDateKeys.map((dk) => {
      const amount = allDaysMap.get(dk) || 0;
      return {
        date: dk,
        axisLabel: formatAxisDate(dk, isEn),
        amount,
        metTarget:
          amount > 0 &&
          isGoalDayCompletedHistorically(selectedGoal, state.dailyLogs, dk, todayKey, amount),
      };
    });

    return {
      isDailyPeriodic,
      isWeeklyPeriodic: targetSpec.periodKind === 'week',
      targetPerDay,
      targetSummaryText,
      currentPeriodProgressText,
      unitLabel,
      activeDaysInRange,
      allDaysMap,
      rowsInRange,
      totalLogged,
      avgPerLoggedDay,
      loggedDaysCount,
      hitDaysCount,
      chartSeries,
    };
  }, [selectedGoal, state.dailyLogs, startKey, endKey, dateKeys, todayKey, isEn]);

  const familyGoalAnalytics = useMemo(() => {
    if (!selectedFamilyGoal) return null;
    const famStatus = getFamilyGoalPeriodStatus(selectedFamilyGoal, todayKey);
    const isDailyPeriodic =
      selectedFamilyGoal.trackingMode === 'periodic' && selectedFamilyGoal.frequency === 'daily';
    const targetPerDay = isDailyPeriodic
      ? Math.max(1, Number(selectedFamilyGoal.periodTarget ?? selectedFamilyGoal.dailyStepHint) || 1)
      : Math.max(1, Number(selectedFamilyGoal.dailyStepHint) || 1);
    const unitLabel = getGoalDisplayUnit(selectedFamilyGoal);
    const currentPeriodProgressText = formatFamilyGoalProgressLabel(
      selectedFamilyGoal,
      todayKey,
      isEn
    );
    const targetSummaryText = isEn ? famStatus.frequencyBadgeEn : famStatus.frequencyBadgeTh;
    const isWeeklyPeriodic = famStatus.periodKind === 'week';
    const heatmap = buildFamilyGoalHeatmapDays(
      selectedFamilyGoal,
      familyRoom,
      todayKey,
      goalHeatmapRange,
      { isEn, dailyLogs: state.dailyLogs }
    );
    const weeklyHeatmap = isWeeklyPeriodic
      ? buildFamilyGoalWeeklyHeatmap(selectedFamilyGoal, familyRoom, todayKey, goalHeatmapRange, {
          isEn,
          dailyLogs: state.dailyLogs,
        })
      : null;
    const heatmap28 =
      goalHeatmapRange === 28
        ? heatmap
        : buildFamilyGoalHeatmapDays(selectedFamilyGoal, familyRoom, todayKey, 28, {
            isEn,
            dailyLogs: state.dailyLogs,
          });

    // Map all logged daily entries (from periodLogs + memberPeriodContributions)
    const allDaysMap = new Map<string, number>();
    const isoRe = /^\d{4}-\d{2}-\d{2}$/;
    Object.entries(selectedFamilyGoal.periodLogs || {}).forEach(([k, val]) => {
      if (isoRe.test(k) && Number(val) > 0) {
        allDaysMap.set(k, Number(val));
      }
    });
    Object.entries(selectedFamilyGoal.memberPeriodContributions || {}).forEach(([k, memberMap]) => {
      if (!isoRe.test(k) || !memberMap) return;
      const sum = Object.values(memberMap).reduce((acc, v) => acc + (Number(v) || 0), 0);
      if (sum > (allDaysMap.get(k) || 0)) {
        allDaysMap.set(k, sum);
      }
    });
    heatmap28.days.forEach((cell) => {
      if (cell.logged > (allDaysMap.get(cell.dateKey) || 0)) {
        allDaysMap.set(cell.dateKey, cell.logged);
      }
    });

    const cellByDate = new Map(heatmap28.days.map((c) => [c.dateKey, c]));

    const startDateKey = (selectedFamilyGoal.createdAt || '').slice(0, 10) || null;
    const endDateKey = (selectedFamilyGoal.targetDate || '').slice(0, 10) || null;
    const activeDaysInRange = dateKeys.filter((dk) => {
      if ((allDaysMap.get(dk) || 0) > 0) return true;
      if (startDateKey && dk < startDateKey) return false;
      if (endDateKey && dk > endDateKey) return false;
      return true;
    }).length;

    const rowsInRange = Array.from(allDaysMap.entries())
      .filter(([dk]) => dk >= startKey && dk <= endKey)
      .map(([date, amount]) => ({
        date,
        amount,
        metTarget: isFamilyGoalDayCompletedHistorically(
          selectedFamilyGoal,
          date,
          todayKey,
          amount
        ),
        contributors: cellByDate.get(date)?.contributors || [],
      }))
      .sort((a, b) => b.date.localeCompare(a.date));

    const totalLogged = rowsInRange.reduce((s, r) => s + r.amount, 0);
    const loggedDaysCount = rowsInRange.length;
    const hitDaysCount = rowsInRange.filter((r) => r.metTarget).length;
    const avgPerLoggedDay =
      loggedDaysCount > 0 ? Math.round((totalLogged / loggedDaysCount) * 10) / 10 : 0;

    const chartDateKeys =
      dateKeys.length > 62 ? rowsInRange.map((r) => r.date).sort() : dateKeys;
    const chartSeries = chartDateKeys.map((dk) => {
      const amount = allDaysMap.get(dk) || 0;
      return {
        date: dk,
        axisLabel: formatAxisDate(dk, isEn),
        amount,
        metTarget:
          amount > 0 &&
          isFamilyGoalDayCompletedHistorically(selectedFamilyGoal, dk, todayKey, amount),
      };
    });

    return {
      isDailyPeriodic,
      isWeeklyPeriodic,
      targetPerDay,
      unitLabel,
      currentPeriodProgressText,
      targetSummaryText,
      heatmap,
      weeklyHeatmap,
      cellByDate,
      allDaysMap,
      activeDaysInRange,
      rowsInRange,
      totalLogged,
      loggedDaysCount,
      hitDaysCount,
      avgPerLoggedDay,
      chartSeries,
    };
  }, [
    selectedFamilyGoal,
    familyRoom,
    state.dailyLogs,
    todayKey,
    goalHeatmapRange,
    startKey,
    endKey,
    dateKeys,
    isEn,
  ]);

  // ============================================================================
  // PRESET HEALTH & FINANCE DATA (BP, Diet, Steps, Sleep, Finance, All)
  // ============================================================================
  const { stepsTarget, workoutTarget, sleepTarget, waterTarget } = useMemo(() => {
    const activeGoals = state.goals.filter(isActivePersonalGoal);

    const resolveSleepHoursTarget = (): number => {
      const sleepGoals = activeGoals.filter(
        (g) =>
          inferHealthConnectMetricForGoal(g) === 'sleep' &&
          isHealthConnectMetricCompatibleWithUnit('sleep', g.unit)
      );
      for (const g of sleepGoals) {
        const unitStr = (g.unit || '').trim();
        const isHourUnit = /(ชั่วโมง|ชม\.?|\bhrs?\b|\bhours?\b)/i.test(unitStr);
        const isDailyGoal =
          g.trackingMode !== 'cumulative' && (!g.frequency || g.frequency === 'daily');
        if (isHourUnit && isDailyGoal) {
          const val = Number(g.periodTarget ?? g.dailyTarget);
          if (Number.isFinite(val) && val >= 4 && val <= 14) {
            return val;
          }
        }
        // If the goal tracks sessions/days/times (e.g. "นอนให้ครบ 7 ชั่วโมง" 4 ครั้ง/สัปดาห์),
        // extract the explicit hour threshold from title/actionPlanTitle rather than misusing 4 times/week as 4 hours!
        const textHay = `${g.title || ''} ${g.actionPlanTitle || ''}`;
        const hourMatch = textHay.match(/(\d+(?:\.\d+)?)\s*(?:ชั่วโมง|ชม\.?|hrs?|hours?)/i);
        if (hourMatch) {
          const parsedHrs = Number(hourMatch[1]);
          if (Number.isFinite(parsedHrs) && parsedHrs >= 4 && parsedHrs <= 14) {
            return parsedHrs;
          }
        }
      }
      return 7;
    };

    const resolveStepsTarget = (): number => {
      const match = activeGoals.find(
        (g) =>
          inferHealthConnectMetricForGoal(g) === 'steps' &&
          isHealthConnectMetricCompatibleWithUnit('steps', g.unit)
      );
      if (!match) return 6000;
      const isDailyGoal =
        match.trackingMode !== 'cumulative' && (!match.frequency || match.frequency === 'daily');
      if (isDailyGoal && /(ก้าว|\bsteps?\b)/i.test(match.unit || '')) {
        const val = Number(match.periodTarget ?? match.dailyTarget);
        if (Number.isFinite(val) && val >= 500) return val;
      }
      const stepMatch = `${match.title || ''} ${match.actionPlanTitle || ''}`
        .replace(/,/g, '')
        .match(/(\d{3,6})\s*(?:ก้าว|steps?)/i);
      if (stepMatch) {
        const parsed = Number(stepMatch[1]);
        if (Number.isFinite(parsed) && parsed >= 500) return parsed;
      }
      return 6000;
    };

    const resolveWorkoutTarget = (): number => {
      const match = activeGoals.find(
        (g) =>
          inferHealthConnectMetricForGoal(g) === 'workout' &&
          isHealthConnectMetricCompatibleWithUnit('workout', g.unit)
      );
      if (!match) return 30;
      const unitStr = (match.unit || '').trim();
      const isDailyGoal =
        match.trackingMode !== 'cumulative' && (!match.frequency || match.frequency === 'daily');
      if (isDailyGoal && /(นาที|\bmins?\b|\bminutes?\b)/i.test(unitStr)) {
        const val = Number(match.periodTarget ?? match.dailyTarget);
        if (Number.isFinite(val) && val >= 5 && val <= 360) return val;
      }
      if (isDailyGoal && /(ชั่วโมง|ชม\.?|\bhrs?\b|\bhours?\b)/i.test(unitStr)) {
        const val = Number(match.periodTarget ?? match.dailyTarget);
        if (Number.isFinite(val) && val > 0 && val <= 6) return Math.round(val * 60);
      }
      const minMatch = `${match.title || ''} ${match.actionPlanTitle || ''}`.match(
        /(\d+(?:\.\d+)?)\s*(?:นาที|mins?|minutes?)/i
      );
      if (minMatch) {
        const parsed = Number(minMatch[1]);
        if (Number.isFinite(parsed) && parsed >= 5 && parsed <= 360) return Math.round(parsed);
      }
      return 30;
    };

    const waterGoal = activeGoals.find(
      (g) =>
        /น้ำ|ดื่ม|water|hydrat/i.test(`${g.title} ${g.unit} ${g.dimension}`) &&
        /แก้ว|glass|cup/i.test(g.unit || '')
    );
    const waterVal =
      waterGoal && (!waterGoal.frequency || waterGoal.frequency === 'daily')
        ? waterGoal.periodTarget || waterGoal.dailyTarget
        : 0;
    return {
      stepsTarget: resolveStepsTarget(),
      workoutTarget: resolveWorkoutTarget(),
      sleepTarget: resolveSleepHoursTarget(),
      waterTarget: waterVal > 0 ? waterVal : 8,
    };
  }, [state.goals]);

  const bpReadings = useMemo<ParsedBpReading[]>(() => {
    const list: ParsedBpReading[] = [];
    const seenDaySource = new Set<string>();
    dateKeys.forEach((dk) => {
      const hdRec = state.healthData?.recordsByDate?.[dk];
      const dLog = state.dailyLogs[dk];
      const rawBp = hdRec?.bloodPressure || dLog?.googleFitBloodPressure;
      const parsed = parseBloodPressureString(rawBp);
      const pulse = hdRec?.heartRateBpm || dLog?.googleFitHeartRateBpm;
      if (parsed) {
        const isDemoBp =
          hdRec?.sourceOrigin === 'demo' ||
          dLog?.healthDataSource === 'demo' ||
          isDemoHealthSourceLabel(hdRec?.source) ||
          isDemoHealthSourceLabel(state.healthData?.primarySource);
        if (isDemoBp && !isDemoModeStored()) return;
        const key = `${dk}:${parsed.systolic}/${parsed.diastolic}`;
        seenDaySource.add(key);
        list.push({
          id: `health-${dk}`,
          date: dk,
          systolic: parsed.systolic,
          diastolic: parsed.diastolic,
          pulse,
          source: isDemoBp
            ? isEn
              ? 'Demo Data'
              : 'ข้อมูลจำลอง'
            : hdRec?.bloodPressure
            ? 'Health Connect'
            : isEn
            ? 'Daily Log'
            : 'บันทึกรายวัน',
        });
      }
    });
    state.bujoEntries.forEach((entry) => {
      if (entry.date < startKey || entry.date > endKey) return;
      if (!isBpEntry(entry)) return;
      const parsed = parseBloodPressureString(entry.content);
      if (!parsed) return;
      const key = `${entry.date}:${parsed.systolic}/${parsed.diastolic}`;
      if (seenDaySource.has(key)) return;
      seenDaySource.add(key);
      list.push({
        id: entry.id,
        date: entry.date,
        time: entry.time,
        systolic: parsed.systolic,
        diastolic: parsed.diastolic,
        pulse: parsePulseFromText(entry.content),
        source: entry.topic || (isEn ? 'Journal' : 'สมุดบันทึก'),
        note: entry.content,
      });
    });
    return list.sort((a, b) =>
      a.date !== b.date ? a.date.localeCompare(b.date) : (a.time || '').localeCompare(b.time || '')
    );
  }, [dateKeys, startKey, endKey, state.healthData, state.dailyLogs, state.bujoEntries, isEn]);

  const bpStats = useMemo(() => {
    if (bpReadings.length === 0) return null;
    const avgSys = Math.round(bpReadings.reduce((s, r) => s + r.systolic, 0) / bpReadings.length);
    const avgDia = Math.round(bpReadings.reduce((s, r) => s + r.diastolic, 0) / bpReadings.length);
    const maxSys = Math.max(...bpReadings.map((r) => r.systolic));
    const maxDia = Math.max(...bpReadings.map((r) => r.diastolic));
    const pulseList = bpReadings.filter((r) => typeof r.pulse === 'number') as Array<
      ParsedBpReading & { pulse: number }
    >;
    const avgPulse =
      pulseList.length > 0
        ? Math.round(pulseList.reduce((s, r) => s + r.pulse, 0) / pulseList.length)
        : null;
    return { avgSys, avgDia, maxSys, maxDia, avgPulse };
  }, [bpReadings]);

  const dietDays = useMemo(() => {
    const mealsByDate = new Map<string, BuJoEntry[]>();
    state.bujoEntries.forEach((entry) => {
      if (entry.date < startKey || entry.date > endKey) return;
      if (!isMealEntry(entry)) return;
      const arr = mealsByDate.get(entry.date) || [];
      arr.push(entry);
      mealsByDate.set(entry.date, arr);
    });
    return dateKeys.map((dk) => {
      const waterGlasses = getEffectiveDailyWaterGlasses(dk, state.dailyLogs, state.goals);
      const meals = (mealsByDate.get(dk) || []).sort((a, b) =>
        (a.time || '').localeCompare(b.time || '')
      );
      const groupedMeals: Record<MealPeriod | 'other', BuJoEntry[]> = {
        breakfast: [],
        lunch: [],
        dinner: [],
        snack: [],
        other: [],
      };
      meals.forEach((m) => {
        const key: MealPeriod | 'other' = m.mealPeriod || 'other';
        groupedMeals[key].push(m);
      });
      const metWater = waterGlasses >= waterTarget;
      const hasMeals = meals.length > 0;
      const consistencyLevel: 0 | 1 | 2 | 3 =
        metWater && hasMeals
          ? 3
          : (hasMeals && waterGlasses > 0) || metWater
          ? 2
          : hasMeals || waterGlasses > 0
          ? 1
          : 0;
      return { date: dk, waterGlasses, meals, groupedMeals, consistencyLevel };
    });
  }, [dateKeys, startKey, endKey, state.bujoEntries, state.dailyLogs, state.goals, waterTarget]);

  const dietStats = useMemo(() => {
    const loggedDays = dietDays.filter((d) => d.consistencyLevel > 0);
    const totalMeals = dietDays.reduce((s, d) => s + d.meals.length, 0);
    const waterDays = dietDays.filter((d) => d.waterGlasses > 0);
    const avgWater =
      waterDays.length > 0
        ? Math.round((waterDays.reduce((s, d) => s + d.waterGlasses, 0) / waterDays.length) * 10) /
          10
        : 0;
    return { loggedDays: loggedDays.length, totalMeals, avgWater };
  }, [dietDays]);

  const activityDays = useMemo(() => {
    return dateKeys.map((dk) => {
      const metrics = getEffectiveDailyHealthMetrics(
        dk,
        state.dailyLogs,
        state.healthData,
        state.goals
      );
      const steps = metrics.stepsOrZero;
      const workoutMinutes = metrics.workoutMinutesOrZero;
      return {
        date: dk,
        axisLabel: formatAxisDate(dk, isEn),
        steps,
        workoutMinutes,
        metSteps: steps >= stepsTarget && steps > 0,
        metWorkout: workoutMinutes >= workoutTarget && workoutMinutes > 0,
      };
    });
  }, [dateKeys, state.healthData, state.dailyLogs, state.goals, isEn, stepsTarget, workoutTarget]);

  const activityStats = useMemo(() => {
    const stepsLogged = activityDays.filter((d) => d.steps > 0);
    const workoutLogged = activityDays.filter((d) => d.workoutMinutes > 0);
    const totalSteps = activityDays.reduce((s, d) => s + d.steps, 0);
    const avgSteps = stepsLogged.length > 0 ? Math.round(totalSteps / stepsLogged.length) : 0;
    const bestSteps = Math.max(0, ...activityDays.map((d) => d.steps));
    const hitStepsDays = activityDays.filter((d) => d.metSteps).length;
    const totalWorkout = activityDays.reduce((s, d) => s + d.workoutMinutes, 0);
    const avgWorkout =
      workoutLogged.length > 0 ? Math.round(totalWorkout / workoutLogged.length) : 0;
    const bestWorkout = Math.max(0, ...activityDays.map((d) => d.workoutMinutes));
    const hitWorkoutDays = activityDays.filter((d) => d.metWorkout).length;
    return {
      stepsLoggedCount: stepsLogged.length,
      avgSteps,
      bestSteps,
      hitStepsDays,
      workoutLoggedCount: workoutLogged.length,
      avgWorkout,
      bestWorkout,
      hitWorkoutDays,
    };
  }, [activityDays]);

  const sleepDays = useMemo(() => {
    const targetMinutes = Math.round(sleepTarget * 60);
    return dateKeys.map((dk) => {
      const metrics = getEffectiveDailyHealthMetrics(
        dk,
        state.dailyLogs,
        state.healthData,
        state.goals
      );
      const sleepMinutes = metrics.sleepMinutesOrZero;
      const sleepHours = metrics.sleepHoursOrZero;
      return {
        date: dk,
        axisLabel: formatAxisDate(dk, isEn),
        sleepMinutes,
        sleepHours,
        metTarget: sleepMinutes >= targetMinutes && sleepMinutes > 0,
      };
    });
  }, [dateKeys, state.healthData, state.dailyLogs, state.goals, isEn, sleepTarget]);

  const sleepStats = useMemo(() => {
    const logged = sleepDays.filter((d) => d.sleepMinutes > 0);
    const avgMinutes =
      logged.length > 0
        ? Math.round(logged.reduce((s, d) => s + d.sleepMinutes, 0) / logged.length)
        : 0;
    const bestMinutes = Math.max(0, ...sleepDays.map((d) => d.sleepMinutes));
    const hitNights = sleepDays.filter((d) => d.metTarget).length;
    return { loggedCount: logged.length, avgMinutes, bestMinutes, hitNights };
  }, [sleepDays]);

  const savedHealthDiaryDates = useMemo(() => {
    const dates = new Set<string>();
    state.bujoEntries.forEach((e) => {
      if (
        e.type === 'note' &&
        (e.tags?.includes(HEALTH_DIARY_NOTE_TAG) ||
          e.content.startsWith('บันทึกสุขภาพ:') ||
          e.content.startsWith('Health Summary:'))
      ) {
        dates.add(e.date);
      }
    });
    return dates;
  }, [state.bujoEntries]);

  const healthDailyCards = useMemo(() => {
    return [...dateKeys]
      .reverse()
      .map((dk) => {
        const metrics = getEffectiveDailyHealthMetrics(
          dk,
          state.dailyLogs,
          state.healthData,
          state.goals
        );
        const steps = metrics.stepsOrZero;
        const sleepMinutes = metrics.sleepMinutesOrZero;
        const workoutMinutes = metrics.workoutMinutesOrZero;
        if (steps <= 0 && sleepMinutes <= 0 && workoutMinutes <= 0) return null;
        return {
          date: dk,
          axisLabel: formatAxisDate(dk, isEn),
          steps,
          sleepMinutes,
          workoutMinutes,
          overallSource: metrics.overallSource,
          sleepSource: metrics.sleepSource,
          stepsSource: metrics.stepsSource,
          workoutSource: metrics.workoutSource,
          savedToDiary: savedHealthDiaryDates.has(dk),
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [dateKeys, state.healthData, state.dailyLogs, state.goals, isEn, savedHealthDiaryDates]);

  const financeData = useMemo(() => {
    const inRange = state.transactions.filter(
      (tx) => tx.date >= startKey && tx.date <= endKey
    );
    const summary = summarizeTransactions(inRange);
    const byDateMap = new Map<string, { income: number; expense: number }>();
    const catMap = new Map<string, number>();

    inRange.forEach((tx) => {
      const amt = Number(tx.amount);
      const safeAmt = Number.isFinite(amt) && amt > 0 ? amt : 0;
      const bucket = byDateMap.get(tx.date) || { income: 0, expense: 0 };
      if (tx.type === 'income') {
        bucket.income += safeAmt;
      } else if (tx.type === 'expense') {
        bucket.expense += safeAmt;
        const cat = getFinanceCategoryLabel(tx.category || 'อื่นๆ', state.language);
        catMap.set(cat, (catMap.get(cat) || 0) + safeAmt);
      }
      byDateMap.set(tx.date, bucket);
    });

    const chartKeys =
      dateKeys.length > 62 ? Array.from(byDateMap.keys()).sort() : dateKeys;

    const dailySeries = chartKeys.map((dk) => {
      const b = byDateMap.get(dk) || { income: 0, expense: 0 };
      return {
        date: dk,
        axisLabel: formatAxisDate(dk, isEn),
        income: Math.round(b.income),
        expense: Math.round(b.expense),
      };
    });

    const categories = Array.from(catMap.entries())
      .map(([category, amount]) => ({
        category,
        amount,
        pct: summary.expense > 0 ? Math.round((amount / summary.expense) * 100) : 0,
      }))
      .sort((a, b) => b.amount - a.amount);

    const avgDailyExpense =
      dateKeys.length > 0 ? Math.round(summary.expense / dateKeys.length) : 0;

    return {
      txCount: summary.totalCount,
      expenseCount: summary.expenseCount,
      totalIncome: summary.income,
      totalExpense: summary.expense,
      totalSaving: summary.saving,
      netBalance: summary.net,
      avgDailyExpense,
      dailySeries,
      categories,
    };
  }, [state.transactions, startKey, endKey, dateKeys, isEn]);

  const allEntriesFiltered = useMemo(() => {
    const q = allSearch.trim().toLowerCase();
    return state.bujoEntries
      .filter((e) => {
        if (e.date < startKey || e.date > endKey) return false;
        if (allTypeFilter !== 'all' && e.type !== allTypeFilter) return false;
        if (!q) return true;
        return (
          e.content.toLowerCase().includes(q) ||
          (e.topic || '').toLowerCase().includes(q) ||
          (e.folder || '').toLowerCase().includes(q) ||
          (e.tags || []).some((t) => t.toLowerCase().includes(q))
        );
      })
      .sort((a, b) =>
        a.date !== b.date ? b.date.localeCompare(a.date) : (b.time || '').localeCompare(a.time || '')
      );
  }, [state.bujoEntries, startKey, endKey, allTypeFilter, allSearch]);

  // Monthly calendar matrix for Display Mode 3 (Calendar View)
  const calendarGridCells = useMemo(() => {
    const firstOfMonth = new Date(calendarMonth.year, calendarMonth.month, 1);
    const startWeekday = firstOfMonth.getDay(); // 0 = Sun
    const daysInMonth = new Date(calendarMonth.year, calendarMonth.month + 1, 0).getDate();
    const cells: Array<{ dateKey: string | null; dayNum?: number }> = [];
    for (let i = 0; i < startWeekday; i += 1) {
      cells.push({ dateKey: null });
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      const dt = new Date(calendarMonth.year, calendarMonth.month, d);
      cells.push({ dateKey: formatLocalDateKey(dt), dayNum: d });
    }
    return cells;
  }, [calendarMonth]);

  if (!isOpen) return null;

  const currentSelectionKey =
    sourceGroup === 'tags'
      ? selectedTag
      : sourceGroup === 'goals'
      ? selectedGoalId
      : activePreset;

  const isCurrentPinned = Boolean(
    pinnedSelection &&
      pinnedSelection.group === sourceGroup &&
      pinnedSelection.key === currentSelectionKey
  );

  const getCurrentTopicLabel = (): string => {
    if (sourceGroup === 'tags') return selectedTag ? getTagLabel(selectedTag, state.language) : (isEn ? 'Tag' : 'แท็ก');
    if (sourceGroup === 'goals') {
      if (selectedFamilyGoal) return `🏠 ${selectedFamilyGoal.title}`;
      const g = (state.goals || []).find((x) => x.id === selectedGoalId);
      return g?.title || (isEn ? 'Goal' : 'เป้าหมาย');
    }
    const found = presetTopics.find((t) => t.id === activePreset);
    return found ? (isEn ? found.labelEn : found.labelTh) : (isEn ? 'Reports' : 'รายงาน');
  };

  const togglePinCurrent = () => {
    if (!currentSelectionKey) return;
    const topicLabel = getCurrentTopicLabel();
    if (isCurrentPinned) {
      setPinnedSelection(null);
      savePinnedSelection(null);
      onActionToast?.(
        isEn ? 'Unpinned default report' : 'ยกเลิกการปักหมุดหน้าแรกแล้ว',
        isEn ? 'Reports will open with the default view next time.' : 'ครั้งหน้าที่เปิดหน้ารายงานจะแสดงค่าเริ่มต้น'
      );
    } else {
      const next: PinnedSelection = {
        group: sourceGroup,
        key: currentSelectionKey,
        mode: displayMode,
      };
      setPinnedSelection(next);
      savePinnedSelection(next);
      onActionToast?.(
        isEn ? `⭐ Pinned "${topicLabel}" as default` : `⭐ ปักหมุด "${topicLabel}" เป็นหน้าแรกแล้ว`,
        isEn
          ? 'This report will open automatically next time.'
          : 'ครั้งหน้าที่เปิดหน้ารายงานจะแสดงหัวข้อนี้ให้อัตโนมัติ'
      );
    }
  };

  const handleExportReportCsv = async () => {
    if (!isPro) {
      onRequestPro?.('export');
      return;
    }
    try {
      const txByDate = new Map<string, { income: number; expense: number }>();
      for (const tx of state.transactions || []) {
        const cur = txByDate.get(tx.date) || { income: 0, expense: 0 };
        if (tx.type === 'income') cur.income += tx.amount;
        else if (tx.type === 'expense') cur.expense += tx.amount;
        txByDate.set(tx.date, cur);
      }

      const rows = [
        [
          'Date',
          'Steps',
          'WorkoutMinutes',
          'SleepDuration',
          'SleepMinutes',
          'MoodScore',
          'Income',
          'Expense',
          'EntriesCount',
        ],
        ...dateKeys.map((dk) => {
          const log = state.dailyLogs[dk];
          const health = getEffectiveDailyHealthMetrics(
            dk,
            state.dailyLogs,
            state.healthData,
            state.goals
          );
          const entryCount = (state.bujoEntries || []).filter((e) => e.date === dk).length;
          const fin = txByDate.get(dk);
          return [
            dk,
            String(health.steps ?? ''),
            String(health.workoutMinutes ?? ''),
            health.sleepMinutes !== null ? formatSleepDuration(health.sleepMinutes, isEn) : '',
            String(health.sleepMinutes ?? ''),
            log?.moodScore ? getMoodLabel(log.moodScore, state.language) : '',
            String(fin?.income ?? 0),
            String(fin?.expense ?? 0),
            String(entryCount),
          ];
        }),
      ];
      const csv = '\uFEFF' + rows.map((r) => r.join(',')).join('\n');
      const fileName = `cattery-insights-${startKey}-to-${endKey}.csv`;

      if (Capacitor.isNativePlatform()) {
        const cachePath = `exports/${fileName}`;
        const writeRes = await Filesystem.writeFile({
          path: cachePath,
          data: csv,
          directory: Directory.Cache,
          encoding: Encoding.UTF8,
          recursive: true,
        });
        let fileUri = writeRes.uri;
        try {
          const uriRes = await Filesystem.getUri({
            path: cachePath,
            directory: Directory.Cache,
          });
          if (uriRes?.uri) fileUri = uriRes.uri;
        } catch {
          // fall back to writeRes.uri
        }
        await Share.share({
          title: isEn ? 'Cattery Journal Insights (CSV)' : 'รายงานสถิติย้อนหลัง (CSV)',
          text: isEn
            ? `Report ${startKey} to ${endKey}`
            : `รายงานสถิติช่วง ${startKey} ถึง ${endKey}`,
          url: fileUri,
          dialogTitle: isEn ? 'Save or Share CSV Report' : 'บันทึกหรือแชร์ไฟล์ CSV',
        });
        onActionToast?.(
          isEn ? 'CSV Report Ready' : 'สร้างไฟล์รายงาน CSV แล้ว',
          fileName
        );
        return;
      }

      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      onActionToast?.(
        isEn ? 'Downloaded CSV Report' : 'ดาวน์โหลดไฟล์ CSV เรียบร้อยแล้ว',
        fileName
      );
    } catch (err) {
      console.error('[HistoryInsights] CSV export failed:', err);
      onActionToast?.(
        isEn ? 'Could not export CSV' : 'ส่งออกไฟล์ CSV ไม่สำเร็จ',
        isEn ? 'Please try again.' : 'กรุณาลองใหม่อีกครั้ง'
      );
    }
  };

  const handlePrintOrSharePdfReport = async () => {
    if (!isPro) {
      onRequestPro?.('export');
      return;
    }
    const topicTitle = getCurrentTopicLabel();
    const rangeLabel = `${startKey} – ${endKey} (${dateKeys.length} ${isEn ? 'days' : 'วัน'})`;
    const totalEntriesInRange = (state.bujoEntries || []).filter(
      (e) => e.date >= startKey && e.date <= endKey
    ).length;
    const rangeFinance = summarizeTransactions(
      (state.transactions || []).filter((t) => t.date >= startKey && t.date <= endKey)
    );
    const totalIncome = rangeFinance.income;
    const totalExpense = rangeFinance.expense;
    const totalSaving = rangeFinance.saving;

    if (Capacitor.isNativePlatform()) {
      try {
        const escapeHtml = (str: string) =>
          str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        const tableRows = dateKeys
          .slice(-60)
          .map((dk) => {
            const log = state.dailyLogs[dk];
            const health = getEffectiveDailyHealthMetrics(
              dk,
              state.dailyLogs,
              state.healthData,
              state.goals
            );
            const cnt = (state.bujoEntries || []).filter((e) => e.date === dk).length;
            const sleepCell =
              health.sleepMinutes !== null
                ? escapeHtml(formatSleepDuration(health.sleepMinutes, isEn))
                : '-';
            return `<tr><td>${escapeHtml(dk)}</td><td>${health.steps ?? '-'}</td><td>${sleepCell}</td><td>${escapeHtml(log?.moodScore ? formatMoodDisplay(log.moodScore, state.language) : '-')}</td><td>${cnt}</td></tr>`;
          })
          .join('');
        const htmlDoc = `<!DOCTYPE html><html lang="${isEn ? 'en' : 'th'}"><head><meta charset="utf-8"/><title>Cattery Journal Report</title><style>body{font-family:sans-serif;padding:24px;color:#1a2620;}h1{font-size:20px;margin:0 0 4px;}p{color:#5e6b63;margin:0 0 16px;font-size:13px;}.cards{display:flex;gap:12px;margin-bottom:16px;flex-wrap:wrap;}.card{border:1px solid #d7dfd9;border-radius:10px;padding:10px 14px;min-width:120px;}table{width:100%;border-collapse:collapse;font-size:12px;}th,td{border:1px solid #e2e7e3;padding:6px 8px;text-align:left;}th{background:#f2f6f3;}</style></head><body><h1>Cattery Journal — ${escapeHtml(topicTitle)}</h1><p>${escapeHtml(rangeLabel)}</p><div class="cards"><div class="card"><b>${isEn ? 'Entries' : 'บันทึก'}</b><div>${totalEntriesInRange}</div></div><div class="card"><b>${isEn ? 'Income' : 'รายรับ'}</b><div>฿${Math.round(totalIncome).toLocaleString(locale)}</div></div><div class="card"><b>${isEn ? 'Expense' : 'รายจ่าย'}</b><div>฿${Math.round(totalExpense).toLocaleString(locale)}</div></div><div class="card"><b>${isEn ? 'Saving' : 'เงินออม'}</b><div>฿${Math.round(totalSaving).toLocaleString(locale)}</div></div></div><table><thead><tr><th>${isEn ? 'Date' : 'วันที่'}</th><th>${isEn ? 'Steps' : 'ก้าวเดิน'}</th><th>${isEn ? 'Sleep' : 'การนอน'}</th><th>${isEn ? 'Mood' : 'อารมณ์'}</th><th>${isEn ? 'Entries' : 'บันทึก'}</th></tr></thead><tbody>${tableRows}</tbody></table></body></html>`;
        const fileName = `cattery-report-${startKey}-to-${endKey}.html`;
        const cachePath = `exports/${fileName}`;
        const writeRes = await Filesystem.writeFile({
          path: cachePath,
          data: htmlDoc,
          directory: Directory.Cache,
          encoding: Encoding.UTF8,
          recursive: true,
        });
        let fileUri = writeRes.uri;
        try {
          const uriRes = await Filesystem.getUri({
            path: cachePath,
            directory: Directory.Cache,
          });
          if (uriRes?.uri) fileUri = uriRes.uri;
        } catch {
          // fall back
        }
        await Share.share({
          title: isEn ? `Cattery Report: ${topicTitle}` : `รายงานสรุป: ${topicTitle}`,
          text: isEn
            ? `Cattery Journal Report (${rangeLabel}) · Entries: ${totalEntriesInRange}`
            : `รายงาน Cattery Journal (${rangeLabel}) · บันทึก ${totalEntriesInRange} รายการ`,
          url: fileUri,
          dialogTitle: isEn ? 'Print or Share Report' : 'พิมพ์หรือแชร์รายงาน PDF/HTML',
        });
        onActionToast?.(
          isEn ? 'Report Ready to Print / Share' : 'สร้างรายงานสำหรับพิมพ์ / แชร์แล้ว',
          isEn ? 'Choose Print or Save as PDF in the share sheet.' : 'เลือกพิมพ์หรือบันทึกเป็น PDF จากเมนูแชร์ได้เลย'
        );
      } catch (err) {
        console.error('[HistoryInsights] Mobile print/share failed:', err);
        onActionToast?.(
          isEn ? 'Could not share printable report' : 'ไม่สามารถสร้างรายงานสำหรับพิมพ์ได้',
          isEn ? 'Please try again.' : 'กรุณาลองใหม่อีกครั้ง'
        );
      }
      return;
    }

    try {
      window.print();
      onActionToast?.(
        isEn ? 'Print / Save PDF Opened' : 'เปิดหน้าต่างพิมพ์ / บันทึก PDF แล้ว',
        rangeLabel
      );
    } catch {
      onActionToast?.(
        isEn ? 'Print not supported in this browser' : 'เบราว์เซอร์นี้ไม่รองรับการพิมพ์โดยตรง',
        isEn ? 'Try exporting CSV instead.' : 'ลองใช้ปุ่มดาวน์โหลด CSV แทนได้ค่ะ'
      );
    }
  };

  const formatMoney = (val: number) =>
    hideAmounts ? '฿•••' : `฿${Math.round(val).toLocaleString(locale)}`;

  const presetTopics: Array<{
    id: InsightsTopicId;
    labelTh: string;
    labelEn: string;
    icon: React.FC<{ className?: string }>;
  }> = [
    { id: 'bp', labelTh: 'ความดัน & ชีพจร', labelEn: 'BP & Pulse', icon: HeartPulse },
    { id: 'diet', labelTh: 'คุมอาหาร & ดื่มน้ำ', labelEn: 'Diet & Water', icon: Utensils },
    { id: 'activity', labelTh: 'ก้าวเดิน & ออกกำลังกาย', labelEn: 'Steps & Workout', icon: Footprints },
    { id: 'sleep', labelTh: 'การนอน', labelEn: 'Sleep', icon: Moon },
    { id: 'finance', labelTh: 'รายรับ-รายจ่าย', labelEn: 'Income & Expense', icon: Wallet },
    { id: 'all', labelTh: 'บันทึกทั้งหมด', labelEn: 'All Entries', icon: BookOpen },
  ];

  const ranges: Array<{ id: InsightsRangeId; labelTh: string; labelEn: string }> = [
    { id: '7d', labelTh: '7 วัน', labelEn: '7D' },
    { id: '30d', labelTh: '30 วัน', labelEn: '30D' },
    { id: 'month', labelTh: 'เดือนนี้', labelEn: 'Month' },
    { id: 'all', labelTh: 'ทั้งหมด', labelEn: 'All' },
    { id: 'custom', labelTh: 'กำหนดเอง', labelEn: 'Custom' },
  ];

  const monthHeading = new Date(calendarMonth.year, calendarMonth.month, 1).toLocaleDateString(
    locale,
    { month: 'long', year: 'numeric' }
  );

  const weekdayLabels = isEn
    ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
    : ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'];

  const shiftMonth = (delta: number) => {
    setCalendarMonth((prev) => {
      const d = new Date(prev.year, prev.month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
    setSelectedCalendarDate(null);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? 'Custom Insights & Reports' : 'รายงานและสถิติย้อนหลัง'}
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-end sm:items-center justify-center sm:p-4 pt-safe-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        data-senior-scroll-modal="true"
        className="w-full sm:max-w-4xl h-[94dvh] sm:h-[90dvh] max-h-full sm:max-h-[880px] rounded-t-3xl sm:rounded-3xl bg-[#FAF8F4] dark:bg-[#101714] text-[#1A2620] dark:text-[#EDF2EE] border border-black/10 dark:border-white/12 shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Sticky Top Header & Filter Controls (Unstuck in Senior Mode so full chart space opens up) */}
        <div
          data-senior-unsticky="true"
          className="shrink-0 bg-white/95 dark:bg-[#151F1A]/95 backdrop-blur-md border-b border-black/8 dark:border-white/10"
        >
          {/* Two-Row Header: Row 1 (Icon + Title + Close X), Row 2 (Date Range + Tool Buttons) */}
          <div className="px-4 sm:px-6 pt-3.5 pb-2.5 flex flex-col gap-2">
            {/* Row 1: Graph Icon + Full Title + Close Button Only */}
            <div
              data-no-elderly-wrap="true"
              className="flex items-center justify-between gap-2.5 min-w-0"
            >
              <div
                data-no-elderly-wrap="true"
                className="flex items-center gap-2.5 flex-1 min-w-0"
              >
                <span className="w-9 h-9 rounded-xl bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D] flex items-center justify-center shrink-0">
                  <BarChart3 className="w-5 h-5" />
                </span>
                <h2 className="flex-1 min-w-0 text-[15px] sm:text-lg font-bold leading-snug text-[#1A2620] dark:text-[#EDF2EE]">
                  {isEn ? (
                    <span className="inline-block">Custom Insights</span>
                  ) : (
                    <>
                      <span className="inline-block">รายงานและ</span>
                      <span className="inline-block">สถิติย้อนหลัง</span>
                    </>
                  )}
                </h2>
              </div>

              <button
                type="button"
                data-elderly-compact="true"
                onClick={onClose}
                aria-label={isEn ? 'Close' : 'ปิดหน้าต่าง'}
                className="w-9 h-9 min-h-[36px] min-w-[36px] rounded-full border border-black/10 dark:border-white/15 bg-white dark:bg-[#1B2620] text-[#5E6B63] dark:text-[#98A69D] hover:text-[#1A2620] dark:hover:text-white flex items-center justify-center shrink-0 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Row 2: Date Range on Left + Compact Tool Buttons (CSV / PDF / Pin) on Right */}
            <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
              <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] font-mono-num leading-snug whitespace-nowrap">
                {rangeId === 'all'
                  ? isEn
                    ? `All history (${dateKeys.length} days)`
                    : `ย้อนหลังทั้งหมด (${dateKeys.length} วัน)`
                  : `${formatShortDate(startKey, isEn)} – ${formatShortDate(endKey, isEn)} · ${dateKeys.length} ${isEn ? 'days' : 'วัน'}`}
              </p>

              <div
                data-no-elderly-wrap="true"
                className="flex items-center gap-1.5 shrink-0 ml-auto"
              >
                <button
                  type="button"
                  data-elderly-compact="true"
                  onClick={() => void handleExportReportCsv()}
                  title={isEn ? 'Export CSV Report' : 'ส่งออกไฟล์ CSV'}
                  aria-label={isEn ? 'Export CSV Report' : 'ส่งออกไฟล์ CSV'}
                  className="w-9 h-9 md:w-auto md:px-3 rounded-full border border-black/10 dark:border-white/15 bg-white dark:bg-[#1B2620] text-[#324039] dark:text-[#C5D1CA] hover:border-[#2F6B4F] text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                >
                  {!isPro ? (
                    <Lock className="w-3.5 h-3.5 text-[#B87318] dark:text-[#F2C078] shrink-0" />
                  ) : (
                    <Download className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                  )}
                  <span className="hidden md:inline">CSV</span>
                </button>

                <button
                  type="button"
                  data-elderly-compact="true"
                  onClick={() => void handlePrintOrSharePdfReport()}
                  title={isEn ? 'Print / Share PDF Report' : 'พิมพ์ / แชร์รายงาน PDF'}
                  aria-label={isEn ? 'Print / Share PDF Report' : 'พิมพ์ / แชร์รายงาน PDF'}
                  className="w-9 h-9 md:w-auto md:px-3 rounded-full border border-black/10 dark:border-white/15 bg-white dark:bg-[#1B2620] text-[#324039] dark:text-[#C5D1CA] hover:border-[#2F6B4F] text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                >
                  {!isPro ? (
                    <Lock className="w-3.5 h-3.5 text-[#B87318] dark:text-[#F2C078] shrink-0" />
                  ) : (
                    <Printer className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                  )}
                  <span className="hidden md:inline">PDF</span>
                </button>

                <button
                  type="button"
                  data-elderly-compact="true"
                  onClick={togglePinCurrent}
                  aria-pressed={isCurrentPinned}
                  title={
                    isCurrentPinned
                      ? isEn
                        ? 'Unpin default view'
                        : 'เลิกปักหมุดหน้าแรก'
                      : isEn
                      ? 'Pin this topic as default'
                      : 'ปักหมุดหัวข้อนี้เป็นหน้าแรก'
                  }
                  aria-label={
                    isCurrentPinned
                      ? isEn
                        ? 'Unpin default view'
                        : 'ปักหมุดแล้ว (แตะเพื่อเลิกปักหมุด)'
                      : isEn
                      ? 'Pin this topic as default'
                      : 'ปักหมุดหัวข้อนี้เป็นหน้าแรก'
                  }
                  className={`w-9 h-9 sm:w-auto sm:px-3 rounded-full border text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                    isCurrentPinned
                      ? 'bg-amber-500/14 border-amber-500/45 text-amber-800 dark:text-amber-300'
                      : 'border-black/10 dark:border-white/15 bg-white dark:bg-[#1B2620] text-[#5E6B63] dark:text-[#98A69D] hover:border-amber-500/40'
                  }`}
                >
                  <Star
                    className={`w-3.5 h-3.5 shrink-0 ${
                      isCurrentPinned ? 'fill-amber-500 text-amber-500' : ''
                    }`}
                  />
                  <span className="hidden sm:inline">
                    {isCurrentPinned
                      ? isEn
                        ? 'Pinned'
                        : 'ปักหมุดแล้ว'
                      : isEn
                      ? 'Pin'
                      : 'ปักหมุด'}
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* Row 1: Source Group Switcher (Tags / Goals / Health & Finance Presets) */}
          <div className="px-4 sm:px-6 pb-2 flex flex-wrap items-center justify-between gap-2">
            <div
              data-senior-hscroll="true"
              className="flex items-center gap-1 overflow-x-auto no-scrollbar sm:inline-flex p-1 rounded-xl bg-[#F2EFE8] dark:bg-white/6 w-full sm:w-auto"
            >
              {(
                [
                  {
                    id: 'tags' as const,
                    labelTh: `แท็ก (${allRecordedTags.length})`,
                    labelEn: `Tags (${allRecordedTags.length})`,
                    icon: Hash,
                  },
                  {
                    id: 'goals' as const,
                    labelTh: `เป้าหมาย (${orderedGoals.length})`,
                    labelEn: `Goals (${orderedGoals.length})`,
                    icon: Target,
                  },
                  {
                    id: 'presets' as const,
                    labelTh: 'สุขภาพ & การเงิน',
                    labelEn: 'Health & Finance',
                    icon: Activity,
                  },
                ] as const
              ).map((grp) => {
                const Icon = grp.icon;
                const active = sourceGroup === grp.id;
                return (
                  <button
                    key={grp.id}
                    type="button"
                    onClick={() => {
                      setSourceGroup(grp.id);
                      setTopicSearch('');
                      setSelectedCalendarDate(null);
                    }}
                    className={`min-h-[34px] px-2.5 sm:px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1 whitespace-nowrap shrink-0 transition-colors ${
                      active
                        ? 'bg-white dark:bg-[#1E2B24] text-[#2F6B4F] dark:text-[#7AC49D] shadow-2xs'
                        : 'text-[#5E6B63] dark:text-[#98A69D] hover:text-[#1A2620] dark:hover:text-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{isEn ? grp.labelEn : grp.labelTh}</span>
                  </button>
                );
              })}
            </div>

            {/* Quick topic search when browsing Tags or Goals */}
            {(sourceGroup === 'tags' || sourceGroup === 'goals') && (
              <div className="relative flex-1 sm:flex-none sm:w-52">
                <Search className="w-3.5 h-3.5 text-[#5E6B63] absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={topicSearch}
                  onChange={(e) => setTopicSearch(e.target.value)}
                  placeholder={
                    sourceGroup === 'tags'
                      ? isEn
                        ? 'Find #tag...'
                        : 'ค้นหาแท็ก...'
                      : isEn
                      ? 'Find goal...'
                      : 'ค้นหาเป้าหมาย...'
                  }
                  className="w-full min-h-[34px] pl-8 pr-3 rounded-xl border border-black/10 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] text-xs"
                />
              </div>
            )}
          </div>

          {/* Row 2: Horizontally Scrollable Dynamic Topic Picker */}
          <div className="px-4 sm:px-6 pb-2">
            <div
              data-senior-hscroll="true"
              className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5"
            >
              {sourceGroup === 'tags' &&
                (filteredTagList.length === 0 ? (
                  <span className="text-xs text-[#5E6B63] dark:text-[#98A69D] py-1">
                    {isEn
                      ? 'No tags found yet. Add #tags to your journal entries to analyze them here.'
                      : 'ยังไม่มีแท็กที่บันทึกไว้ ลองติด #แท็ก ในสมุดบันทึกเพื่อดึงรายงานย้อนหลัง'}
                  </span>
                ) : (
                  filteredTagList.map(({ tag, count }) => {
                    const active = selectedTag === tag;
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => {
                          setSelectedTag(tag);
                          setSelectedCalendarDate(null);
                        }}
                        className={`min-h-[34px] px-3 rounded-xl text-[11px] sm:text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 border transition-colors ${
                          active
                            ? 'bg-[#2F6B4F] text-white border-[#2F6B4F] shadow-2xs'
                            : 'bg-[#FAF8F4] dark:bg-white/5 border-black/8 dark:border-white/10 text-[#324039] dark:text-[#C5D1CA] hover:border-[#2F6B4F]/40'
                        }`}
                      >
                        <span>#{getTagLabel(tag, state.language)}</span>
                        <span className="font-mono-num text-[10px] opacity-80">({count})</span>
                      </button>
                    );
                  })
                ))}

              {sourceGroup === 'goals' &&
                (filteredGoalList.length === 0 ? (
                  <span className="text-xs text-[#5E6B63] dark:text-[#98A69D] py-1">
                    {isEn ? 'No goals created yet.' : 'ยังไม่มีเป้าหมายที่สร้างไว้'}
                  </span>
                ) : (
                  filteredGoalList.map((item) => {
                    const active = selectedGoalId === item.key;
                    const isFamily = item.kind === 'family';
                    const dimMeta = DIMENSION_MAP[item.dimension];
                    return (
                      <button
                        key={item.key}
                        type="button"
                        data-insights-goal-pill={item.key}
                        onClick={() => {
                          setSelectedGoalId(item.key);
                          setSelectedCalendarDate(null);
                        }}
                        className={`min-h-[34px] px-3 rounded-xl text-[11px] sm:text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 border transition-colors ${
                          active
                            ? isFamily
                              ? 'bg-[#D27D2C] text-white border-[#D27D2C] shadow-2xs'
                              : 'bg-[#2F6B4F] text-white border-[#2F6B4F] shadow-2xs'
                            : 'bg-[#FAF8F4] dark:bg-white/5 border-black/8 dark:border-white/10 text-[#324039] dark:text-[#C5D1CA] hover:border-[#2F6B4F]/40'
                        }`}
                      >
                        {isFamily ? (
                          <span aria-hidden="true">🏠</span>
                        ) : (
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: active ? '#FFFFFF' : dimMeta?.accentHex || '#2F6B4F' }}
                          />
                        )}
                        <span>{item.title}</span>
                      </button>
                    );
                  })
                ))}

              {sourceGroup === 'presets' &&
                presetTopics.map((topic) => {
                  const Icon = topic.icon;
                  const active = activePreset === topic.id;
                  return (
                    <button
                      key={topic.id}
                      type="button"
                      onClick={() => setActivePreset(topic.id)}
                      className={`min-h-[34px] px-3 rounded-xl text-[11px] sm:text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 border transition-colors ${
                        active
                          ? 'bg-[#2F6B4F] text-white border-[#2F6B4F] shadow-2xs'
                          : 'bg-[#FAF8F4] dark:bg-white/5 border-black/8 dark:border-white/10 text-[#324039] dark:text-[#C5D1CA] hover:border-[#2F6B4F]/40'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span>{isEn ? topic.labelEn : topic.labelTh}</span>
                    </button>
                  );
                })}
            </div>
          </div>

          {/* Row 3: 3-Mode Display Switcher (for Tags & Goals) + Time Range Selector */}
          <div className="px-4 sm:px-6 pb-3 flex flex-wrap items-center justify-between gap-2">
            {/* 3 Display Modes for every dynamic Tag / Goal */}
            {(sourceGroup === 'tags' || sourceGroup === 'goals') && (
              <div
                role="tablist"
                data-senior-hscroll="true"
                aria-label={isEn ? 'Display format' : 'เลือกรูปแบบการแสดงผล'}
                className="grid grid-cols-3 sm:inline-flex items-center gap-1 p-1 rounded-xl bg-[#EEF5F0] dark:bg-[#14231B] border border-[#2F6B4F]/20 w-full sm:w-auto"
              >
                {(
                  [
                    { id: 'report' as const, labelTh: 'รายงานสรุป', labelEn: 'Report', icon: FileText },
                    { id: 'chart' as const, labelTh: 'กราฟเปรียบเทียบ', labelEn: 'Chart', icon: BarChart3 },
                    { id: 'calendar' as const, labelTh: 'ปฏิทิน', labelEn: 'Calendar', icon: CalendarDays },
                  ] as const
                ).map((mode) => {
                  const Icon = mode.icon;
                  const active = displayMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setDisplayMode(mode.id)}
                      className={`min-h-[34px] px-1.5 sm:px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1 whitespace-nowrap min-w-0 transition-colors ${
                        active
                          ? 'bg-[#2F6B4F] text-white shadow-2xs'
                          : 'text-[#324039] dark:text-[#C5D1CA] hover:text-[#2F6B4F]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0 hidden min-[370px]:inline-block" />
                      <span>{isEn ? mode.labelEn : mode.labelTh}</span>
                      {mode.id === 'chart' && !isPro && (
                        <Lock className="w-2.5 h-2.5 text-[#C98827] dark:text-[#F2C078] shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Time Range Picker — Free users can view all historical ranges in List/Log view */}
            <div
              data-senior-hscroll="true"
              className="grid grid-cols-5 sm:inline-flex items-center gap-1 p-1 rounded-xl bg-[#F2EFE8] dark:bg-white/6 w-full sm:w-auto"
            >
              {ranges.map((r) => {
                const active = rangeId === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setRangeId(r.id)}
                    className={`min-h-[32px] px-1.5 sm:px-2.5 rounded-lg text-[11px] font-semibold whitespace-nowrap inline-flex items-center justify-center gap-1 transition-colors ${
                      active
                        ? 'bg-white dark:bg-[#1E2B24] text-[#1A2620] dark:text-white shadow-2xs'
                        : 'text-[#5E6B63] dark:text-[#98A69D] hover:text-[#1A2620] dark:hover:text-white'
                    }`}
                  >
                    <span>{isEn ? r.labelEn : r.labelTh}</span>
                  </button>
                );
              })}
            </div>

            {rangeId === 'custom' && (
              <div className="flex items-center gap-1.5 w-full sm:w-auto text-xs">
                <Calendar className="w-3.5 h-3.5 text-[#5E6B63] shrink-0" />
                <input
                  type="date"
                  value={customStart}
                  max={todayKey}
                  onChange={(e) => setCustomStart(e.target.value)}
                  className="flex-1 sm:flex-none min-h-[34px] px-2.5 rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#17211C] text-xs font-mono-num"
                />
                <span className="text-[#5E6B63]">–</span>
                <input
                  type="date"
                  value={customEnd}
                  max={todayKey}
                  onChange={(e) => setCustomEnd(e.target.value)}
                  className="flex-1 sm:flex-none min-h-[34px] px-2.5 rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#17211C] text-xs font-mono-num"
                />
              </div>
            )}
          </div>
        </div>

        {/* Scrollable Content Area */}
        <div
          data-senior-scroll-body="true"
          className="relative flex-1 overflow-y-auto px-4 sm:px-6 py-4 space-y-4"
        >
          <div className="space-y-4">
          {/* ================================================================
              A. DYNAMIC TAG INSIGHTS (3 Switchable Display Modes)
          ================================================================ */}
          {sourceGroup === 'tags' && (
            !selectedTag ? (
              <div className="rounded-2xl bg-white dark:bg-[#17211C] border border-dashed border-black/15 dark:border-white/15 p-8 text-center space-y-2">
                <Hash className="w-8 h-8 text-[#2F6B4F] mx-auto opacity-75" />
                <h3 className="text-sm font-semibold">
                  {isEn ? 'Select a tag to view reports' : 'เลือกแท็กด้านบนเพื่อดูรายงานย้อนหลัง'}
                </h3>
                <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] max-w-md mx-auto">
                  {isEn
                    ? 'Add #tags like #bp, #doctor, or #nosugar to your journal entries to generate structured reports, charts, and calendars automatically.'
                    : 'ติดแท็กในสมุดบันทึก เช่น #ความดัน #หาหมอ #งดของหวาน เพื่อดึงมารวมเป็นรายงานสรุป กราฟ และปฏิทินติดตามได้ทันที'}
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Summary KPI Strip (Shared across modes) */}
                <div
                  data-senior-kpi-list="true"
                  className="grid grid-cols-2 sm:grid-cols-4 gap-2.5"
                >
                  <div className="rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-3.5">
                    <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                      {isEn ? 'Records in Range' : 'จำนวนบันทึกในช่วงนี้'}
                    </div>
                    <div className="mt-1 text-lg font-mono-num font-bold tabular-nums text-[#2F6B4F] dark:text-[#7AC49D]">
                      {tagAnalytics.totalCount}{' '}
                      <span className="text-xs font-normal text-[#5E6B63]">
                        {isEn ? 'items' : 'ครั้ง'}
                      </span>
                    </div>
                  </div>
                  <div className="rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-3.5">
                    <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                      {isEn ? 'Active Days' : 'จำนวนวันที่มีบันทึก'}
                    </div>
                    <div className="mt-1 text-lg font-mono-num font-bold tabular-nums">
                      {tagAnalytics.activeDaysCount}{' '}
                      <span className="text-xs font-normal text-[#5E6B63]">
                        {isEn ? 'days' : 'วัน'}
                      </span>
                    </div>
                  </div>
                  <div className="rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-3.5">
                    <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                      {tagAnalytics.dominantKind === 'bp'
                        ? isEn
                          ? 'Average BP'
                          : 'ความดันเฉลี่ย'
                        : tagAnalytics.dominantKind === 'currency'
                        ? isEn
                          ? 'Total Amount'
                          : 'ยอดเงินรวม'
                        : tagAnalytics.dominantKind === 'number'
                        ? isEn
                          ? 'Total Value'
                          : 'ผลรวมตัวเลข'
                        : isEn
                        ? 'All-Time Count'
                        : 'บันทึกสะสมทั้งหมด'}
                    </div>
                    <div className="mt-1 text-lg font-mono-num font-bold tabular-nums">
                      {tagAnalytics.dominantKind === 'bp'
                        ? `${tagAnalytics.avgSys}/${tagAnalytics.avgDia}`
                        : tagAnalytics.dominantKind === 'currency'
                        ? formatMoney(tagAnalytics.numericSum)
                        : tagAnalytics.dominantKind === 'number'
                        ? tagAnalytics.numericSum.toLocaleString(locale)
                        : tagAnalytics.allEntriesForTag.length}
                    </div>
                  </div>
                  <div className="rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-3.5">
                    <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                      {tagAnalytics.dominantKind === 'currency'
                        ? isEn
                          ? 'Avg / Entry'
                          : 'เฉลี่ยต่อรายการ'
                        : tagAnalytics.dominantKind === 'number'
                        ? isEn
                          ? 'Average'
                          : 'ค่าเฉลี่ย'
                        : isEn
                        ? 'Latest Entry'
                        : 'บันทึกล่าสุด'}
                    </div>
                    <div className="mt-1 text-sm sm:text-base font-mono-num font-bold tabular-nums break-words">
                      {tagAnalytics.dominantKind === 'currency'
                        ? formatMoney(tagAnalytics.numericAvg)
                        : tagAnalytics.dominantKind === 'number'
                        ? tagAnalytics.numericAvg.toLocaleString(locale)
                        : tagAnalytics.entriesInRange[0]
                        ? formatShortDate(tagAnalytics.entriesInRange[0].entry.date, isEn)
                        : '—'}
                    </div>
                  </div>
                </div>

                {/* MODE 1: Structured Report */}
                {displayMode === 'report' && (
                  <section className="rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 overflow-hidden">
                    <div className="px-4 py-3 border-b border-black/8 dark:border-white/10 flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-xs sm:text-sm font-bold leading-snug break-words">
                        {isEn ? 'Structured Report:' : 'รายงานสรุปหัวข้อ'}{' '}
                        <span className="text-[#2F6B4F] dark:text-[#7AC49D]">
                          #{getTagLabel(selectedTag, state.language)}
                        </span>
                      </h3>
                      <span className="text-[11px] font-mono-num text-[#5E6B63] dark:text-[#98A69D] whitespace-nowrap shrink-0">
                        {tagAnalytics.entriesInRange.length} {isEn ? 'entries' : 'รายการ'}
                      </span>
                    </div>

                    {tagAnalytics.entriesInRange.length === 0 ? (
                      <div className="p-8 text-center text-xs text-[#5E6B63] dark:text-[#98A69D]">
                        {isEn
                          ? 'No entries with this tag in the selected date range. Try switching to "All".'
                          : 'ไม่มีบันทึกในแท็กนี้ในช่วงเวลาที่เลือก ลองกดเลือกช่วงเวลา "ทั้งหมด"'}
                      </div>
                    ) : (
                      <div className="divide-y divide-black/6 dark:divide-white/8">
                        {tagAnalytics.entriesInRange.map(({ entry, metric }) => (
                          <div key={entry.id} className="px-4 py-3 space-y-1">
                            <div className="flex items-center justify-between gap-2 text-[11px]">
                              <span className="font-mono-num font-semibold text-[#5E6B63] dark:text-[#98A69D]">
                                {formatShortDate(entry.date, isEn)}
                                {entry.time ? ` · ${entry.time}` : ''}
                                {entry.folder ? ` · ${entry.folder}` : ''}
                              </span>
                              {metric.displayLabel && (
                                <span className="font-mono-num font-bold text-[#2F6B4F] dark:text-[#7AC49D] tabular-nums shrink-0">
                                  {metric.displayLabel}
                                </span>
                              )}
                            </div>
                            <p className="text-xs sm:text-sm text-[#1A2620] dark:text-[#EDF2EE] leading-relaxed break-words">
                              {entry.content}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                )}

                {/* MODE 2: Trend & Comparison Chart */}
                {displayMode === 'chart' && (
                  <section className="rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-xs sm:text-sm font-bold">
                          #{getTagLabel(selectedTag, state.language)} ·{' '}
                          {tagAnalytics.dominantKind === 'bp'
                            ? isEn
                              ? 'BP Trend (SYS / DIA)'
                              : 'กราฟเปรียบเทียบค่าความดัน'
                            : tagAnalytics.dominantKind === 'currency'
                            ? isEn
                              ? 'Daily Spending Comparison (฿)'
                              : 'กราฟเปรียบเทียบยอดเงินรายวัน (บาท)'
                            : tagAnalytics.dominantKind === 'number'
                            ? isEn
                              ? 'Daily Numeric Trend'
                              : 'กราฟเปรียบเทียบตัวเลขที่บันทึก'
                            : isEn
                            ? 'Daily Log Frequency'
                            : 'กราฟความถี่การบันทึกรายวัน'}
                        </h3>
                      </div>
                      <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-[#F2EFE8] dark:bg-white/6">
                        <button
                          type="button"
                          onClick={() => setChartStyle('bar')}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 ${
                            chartStyle === 'bar'
                              ? 'bg-white dark:bg-[#1E2B24] text-[#2F6B4F] dark:text-[#7AC49D] shadow-2xs'
                              : 'text-[#5E6B63]'
                          }`}
                        >
                          <BarChart3 className="w-3 h-3" />
                          <span>{isEn ? 'Bar' : 'แท่ง'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setChartStyle('line')}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 ${
                            chartStyle === 'line'
                              ? 'bg-white dark:bg-[#1E2B24] text-[#2F6B4F] dark:text-[#7AC49D] shadow-2xs'
                              : 'text-[#5E6B63]'
                          }`}
                        >
                          <LineChartIcon className="w-3 h-3" />
                          <span>{isEn ? 'Line' : 'เส้น'}</span>
                        </button>
                      </div>
                    </div>

                    {tagAnalytics.totalCount === 0 ? (
                      <div className="py-10 text-center text-xs text-[#5E6B63] dark:text-[#98A69D]">
                        {isEn
                          ? 'No data in this period to plot.'
                          : 'ไม่มีข้อมูลในช่วงเวลาที่เลือกสำหรับสร้างกราฟ'}
                      </div>
                    ) : (
                      <div className="relative">
                        <div
                          className={`h-60 w-full ${
                            !isPro ? 'blur-[6px] pointer-events-none select-none opacity-75' : ''
                          }`}
                        >
                        <ResponsiveContainer width="100%" height="100%">
                          {tagAnalytics.dominantKind === 'bp' ? (
                            <LineChart
                              data={tagAnalytics.chartSeries.filter((d) => d.systolic !== undefined)}
                              margin={{ top: 10, right: 12, left: -16, bottom: 0 }}
                            >
                              <CartesianGrid strokeDasharray="3 3" stroke="rgba(128,128,128,0.16)" />
                              <XAxis dataKey="axisLabel" tick={{ fontSize: 11 }} />
                              <YAxis domain={[50, 170]} tick={{ fontSize: 11 }} />
                              <ReferenceLine y={120} stroke="#C84B31" strokeDasharray="4 4" strokeOpacity={0.45} />
                              <ReferenceLine y={80} stroke="#25638B" strokeDasharray="4 4" strokeOpacity={0.45} />
                              <Tooltip
                                contentStyle={{ borderRadius: '12px', fontSize: '12px' }}
                                formatter={(value, name) => [
                                  `${Number(value ?? 0)} mmHg`,
                                  name === 'systolic'
                                    ? isEn
                                      ? 'Systolic'
                                      : 'ตัวบน (SYS)'
                                    : isEn
                                    ? 'Diastolic'
                                    : 'ตัวล่าง (DIA)',
                                ]}
                              />
                              <Line type="monotone" dataKey="systolic" stroke="#C84B31" strokeWidth={2.5} dot={{ r: 3.5 }} />
                              <Line type="monotone" dataKey="diastolic" stroke="#25638B" strokeWidth={2.5} dot={{ r: 3.5 }} />
                            </LineChart>
                          ) : chartStyle === 'line' ? (
                            <LineChart
                              data={tagAnalytics.chartSeries}
                              margin={{ top: 10, right: 12, left: -14, bottom: 0 }}
                            >
                              <CartesianGrid strokeDasharray="3 3" stroke="rgba(128,128,128,0.16)" />
                              <XAxis dataKey="axisLabel" tick={{ fontSize: 11 }} />
                              <YAxis tick={{ fontSize: 11 }} />
                              <Tooltip
                                contentStyle={{ borderRadius: '12px', fontSize: '12px' }}
                                formatter={(value) => {
                                  const num = Number(value ?? 0);
                                  return [
                                    tagAnalytics.dominantKind === 'currency'
                                      ? formatMoney(num)
                                      : num.toLocaleString(locale),
                                    `#${getTagLabel(selectedTag, state.language)}`,
                                  ];
                                }}
                              />
                              <Line
                                type="monotone"
                                dataKey="value"
                                stroke={tagAnalytics.dominantKind === 'currency' ? '#C84B31' : '#2F6B4F'}
                                strokeWidth={2.5}
                                dot={{ r: 3.5 }}
                              />
                            </LineChart>
                          ) : (
                            <BarChart
                              data={tagAnalytics.chartSeries}
                              margin={{ top: 10, right: 8, left: -14, bottom: 0 }}
                            >
                              <CartesianGrid strokeDasharray="3 3" stroke="rgba(128,128,128,0.16)" />
                              <XAxis dataKey="axisLabel" tick={{ fontSize: 11 }} />
                              <YAxis tick={{ fontSize: 11 }} />
                              <Tooltip
                                contentStyle={{ borderRadius: '12px', fontSize: '12px' }}
                                formatter={(value) => {
                                  const num = Number(value ?? 0);
                                  return [
                                    tagAnalytics.dominantKind === 'currency'
                                      ? formatMoney(num)
                                      : tagAnalytics.dominantKind === 'none'
                                      ? `${num} ${isEn ? 'entries' : 'ครั้ง'}`
                                      : num.toLocaleString(locale),
                                    `#${getTagLabel(selectedTag, state.language)}`,
                                  ];
                                }}
                              />
                              <Bar
                                dataKey="value"
                                fill={tagAnalytics.dominantKind === 'currency' ? '#C84B31' : '#2F6B4F'}
                                radius={[6, 6, 0, 0]}
                              />
                            </BarChart>
                          )}
                        </ResponsiveContainer>
                        </div>
                        {!isPro && (
                          <div className="absolute inset-0 z-10 flex items-center justify-center p-3">
                            <div className="rounded-2xl bg-[#FAF8F4]/95 dark:bg-[#15201B]/95 backdrop-blur-md border border-[#C98827]/45 shadow-lg px-4 py-3.5 text-center max-w-xs space-y-2">
                              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#9A5E0F] dark:text-[#F2C078]">
                                <Lock className="w-3.5 h-3.5 shrink-0" />
                                <span>{isEn ? 'Charts & Graphs · Pro' : 'แผนภูมิและกราฟ · Pro'}</span>
                              </div>
                              <p className="text-[11px] text-[#54635B] dark:text-[#A3B2A9] leading-relaxed">
                                {isEn
                                  ? 'List history is free. Upgrade to Cattery Pro to view interactive bar & line charts.'
                                  : 'ดูประวัติแบบรายการได้ฟรี อัปเกรด Cattery Pro เพื่อปลดล็อกกราฟแท่งและกราฟเส้นแนวโน้ม'}
                              </p>
                              <button
                                type="button"
                                onClick={() => onRequestPro?.('insights')}
                                className="min-h-[38px] px-4 rounded-xl bg-[#2F6B4F] hover:bg-[#24543D] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                              >
                                <Crown className="w-3.5 h-3.5 shrink-0" />
                                <span>{isEn ? 'Upgrade to Pro' : 'อัปเกรดเป็น Pro'}</span>
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </section>
                )}

                {/* MODE 3: Monthly Calendar View */}
                {displayMode === 'calendar' && (
                  <section className="rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => shiftMonth(-1)}
                        aria-label={isEn ? 'Previous month' : 'เดือนก่อนหน้า'}
                        className="min-h-[36px] min-w-[36px] rounded-xl border border-black/10 dark:border-white/12 flex items-center justify-center hover:border-[#2F6B4F]"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <div className="text-center">
                        <div className="text-sm font-bold">{monthHeading}</div>
                        <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                          #{getTagLabel(selectedTag, state.language)}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => shiftMonth(1)}
                        aria-label={isEn ? 'Next month' : 'เดือนถัดไป'}
                        className="min-h-[36px] min-w-[36px] rounded-xl border border-black/10 dark:border-white/12 flex items-center justify-center hover:border-[#2F6B4F]"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-[#5E6B63] dark:text-[#98A69D]">
                      {weekdayLabels.map((wd) => (
                        <div key={wd} className="py-1">
                          {wd}
                        </div>
                      ))}
                    </div>

                    <div className="grid grid-cols-7 gap-1.5">
                      {calendarGridCells.map((cell, idx) => {
                        if (!cell.dateKey) {
                          return <div key={`empty-${idx}`} className="aspect-square" />;
                        }
                        const items = tagAnalytics.entriesByDate.get(cell.dateKey) || [];
                        const hasEntry = items.length > 0;
                        const isSelected = selectedCalendarDate === cell.dateKey;
                        const isToday = cell.dateKey === todayKey;
                        return (
                          <button
                            key={cell.dateKey}
                            type="button"
                            onClick={() =>
                              setSelectedCalendarDate((prev) =>
                                prev === cell.dateKey ? null : cell.dateKey
                              )
                            }
                            className={`min-h-[46px] rounded-xl border flex flex-col items-center justify-center gap-0.5 transition-all ${
                              hasEntry
                                ? 'bg-[#2F6B4F] text-white border-[#2F6B4F] shadow-2xs'
                                : 'bg-[#FAF8F4] dark:bg-white/4 text-[#5E6B63] dark:text-[#8E9C94] border-black/6 dark:border-white/8'
                            } ${
                              isSelected
                                ? 'ring-2 ring-offset-1 ring-amber-500'
                                : isToday
                                ? 'ring-1 ring-[#2F6B4F]'
                                : ''
                            }`}
                          >
                            <span className="text-xs font-mono-num font-bold leading-none">
                              {cell.dayNum}
                            </span>
                            {hasEntry ? (
                              <span className="text-[10px] font-mono-num leading-none inline-flex items-center gap-0.5 opacity-95">
                                <Check className="w-2.5 h-2.5" />
                                {items.length > 1 ? items.length : ''}
                              </span>
                            ) : (
                              <span className="h-2.5" />
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {selectedCalendarDate && (
                      <div className="pt-2 border-t border-black/8 dark:border-white/10 space-y-2">
                        <div className="text-xs font-bold text-[#2F6B4F] dark:text-[#7AC49D]">
                          {formatShortDate(selectedCalendarDate, isEn)}
                        </div>
                        {(tagAnalytics.entriesByDate.get(selectedCalendarDate) || []).length === 0 ? (
                          <p className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
                            {isEn ? 'No entries recorded on this date.' : 'ไม่มีบันทึกในวันนี้'}
                          </p>
                        ) : (
                          <div className="space-y-1.5">
                            {(tagAnalytics.entriesByDate.get(selectedCalendarDate) || []).map(
                              ({ entry, metric }) => (
                                <div
                                  key={entry.id}
                                  className="rounded-xl bg-[#FAF8F4] dark:bg-white/5 px-3 py-2 text-xs flex items-start justify-between gap-2"
                                >
                                  <span className="break-words">{entry.content}</span>
                                  {metric.displayLabel && (
                                    <span className="font-mono-num font-bold text-[#2F6B4F] dark:text-[#7AC49D] shrink-0">
                                      {metric.displayLabel}
                                    </span>
                                  )}
                                </div>
                              )
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </section>
                )}
              </div>
            )
          )}

          {/* ================================================================
              B. DYNAMIC GOAL INSIGHTS (3 Switchable Display Modes)
          ================================================================ */}
          {sourceGroup === 'goals' && (
            selectedFamilyGoal && familyGoalAnalytics ? (
              <div className="space-y-4">
                {/* Family Summary KPI Strip */}
                <div
                  data-senior-kpi-list="true"
                  className="grid grid-cols-2 sm:grid-cols-4 gap-2.5"
                >
                  <div className="rounded-2xl bg-white dark:bg-[#17211C] border border-amber-500/20 p-3.5">
                    <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                      {isEn ? 'Days Completed' : 'วันที่ทำครบเป้า'}
                    </div>
                    <div className="mt-1 text-lg font-mono-num font-bold tabular-nums text-[#D27D2C] dark:text-[#F2B472]">
                      {familyGoalAnalytics.hitDaysCount}/{familyGoalAnalytics.activeDaysInRange}
                    </div>
                  </div>
                  <div className="rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-3.5">
                    <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                      {isEn ? 'Active Days' : 'วันที่ลงมือทำ'}
                    </div>
                    <div className="mt-1 text-lg font-mono-num font-bold tabular-nums">
                      {familyGoalAnalytics.loggedDaysCount}{' '}
                      <span className="text-xs font-normal text-[#5E6B63]">
                        {isEn ? 'days' : 'วัน'}
                      </span>
                    </div>
                  </div>
                  <div className="rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-3.5">
                    <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                      {isEn ? 'Total in Range' : 'ยอดสะสมช่วงนี้'}
                    </div>
                    <div className="mt-1 text-base sm:text-lg font-mono-num font-bold tabular-nums break-words">
                      <span className="whitespace-nowrap">
                        {familyGoalAnalytics.totalLogged.toLocaleString(locale)}{' '}
                        <span className="text-xs font-normal text-[#5E6B63]">
                          {familyGoalAnalytics.unitLabel}
                        </span>
                      </span>
                    </div>
                  </div>
                  <div className="rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-3.5">
                    <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                      {isEn ? 'Avg / Active Day' : 'เฉลี่ยต่อวันที่ทำ'}
                    </div>
                    <div className="mt-1 text-base sm:text-lg font-mono-num font-bold tabular-nums break-words">
                      <span className="whitespace-nowrap">
                        {familyGoalAnalytics.avgPerLoggedDay > 0
                          ? `${familyGoalAnalytics.avgPerLoggedDay.toLocaleString(locale)} ${familyGoalAnalytics.unitLabel}`
                          : '—'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Shared Member-Colored 14/28-Day (or Weekly Bar) Family Heatmap */}
                <section className="rounded-2xl bg-white dark:bg-[#17211C] border border-amber-500/22 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-bold flex items-center gap-1.5 flex-wrap">
                        <span>🏠 {selectedFamilyGoal.title}</span>
                        <span className="text-[11px] font-mono-num font-semibold text-[#D27D2C] dark:text-[#F2B472]">
                          {familyGoalAnalytics.weeklyHeatmap
                            ? `${familyGoalAnalytics.weeklyHeatmap.doneWeeks}/${familyGoalAnalytics.weeklyHeatmap.activeWeeks} ${
                                isEn ? 'wks' : 'สัปดาห์'
                              }`
                            : `${familyGoalAnalytics.heatmap.doneDays}/${familyGoalAnalytics.heatmap.activeDays} ${
                                isEn ? 'd' : 'วัน'
                              }`}
                        </span>
                      </div>
                      <div className="text-[11px] font-mono-num text-[#5E6B63] dark:text-[#98A69D]">
                        {familyGoalAnalytics.currentPeriodProgressText} · {familyGoalAnalytics.targetSummaryText}
                      </div>
                    </div>
                    <div
                      role="group"
                      className="inline-flex items-center p-0.5 rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/10 dark:border-white/12 shrink-0"
                    >
                      {([14, 28] as const).map((days) => (
                        <button
                          key={days}
                          type="button"
                          onClick={() => setGoalHeatmapRange(days)}
                          aria-pressed={goalHeatmapRange === days}
                          className={`min-h-[26px] px-2.5 rounded-lg text-[11px] font-mono-num font-semibold whitespace-nowrap transition-colors ${
                            goalHeatmapRange === days
                              ? 'bg-[#D27D2C] text-white'
                              : 'text-[#5E6B63] dark:text-[#98A69D]'
                          }`}
                        >
                          {days} {isEn ? 'd' : 'วัน'}
                        </button>
                      ))}
                    </div>
                  </div>
                  {familyGoalAnalytics.weeklyHeatmap ? (
                    <GoalHeatmapGrid
                      variant="family-weekly"
                      weeklyHeatmap={familyGoalAnalytics.weeklyHeatmap}
                      unit={familyGoalAnalytics.unitLabel}
                      rangeDays={goalHeatmapRange}
                      language={state.language}
                      showFooter
                      showMemberLegend
                    />
                  ) : (
                    <GoalHeatmapGrid
                      variant="family"
                      heatmap={familyGoalAnalytics.heatmap}
                      unit={familyGoalAnalytics.unitLabel}
                      rangeDays={goalHeatmapRange}
                      language={state.language}
                      showFooter
                      showMemberLegend
                    />
                  )}
                  {familyRoom && (
                    <div className="pt-2 border-t border-black/6 dark:border-white/8">
                      <FamilyStackedProgressBar
                        goal={selectedFamilyGoal}
                        familyRoom={familyRoom}
                        isEn={isEn}
                        heightClass="h-2"
                        showLegend
                      />
                    </div>
                  )}
                </section>

                {/* Family Report Mode */}
                {displayMode === 'report' && (
                  <section className="rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 overflow-hidden">
                    <div className="px-4 py-3 border-b border-black/8 dark:border-white/10 flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-xs sm:text-sm font-bold leading-snug break-words">
                        🏠 {selectedFamilyGoal.title}
                      </h3>
                      <span className="text-[11px] font-mono-num text-[#5E6B63] dark:text-[#98A69D]">
                        {familyGoalAnalytics.currentPeriodProgressText}
                      </span>
                    </div>
                    {familyGoalAnalytics.rowsInRange.length === 0 ? (
                      <div className="p-8 text-center text-xs text-[#5E6B63] dark:text-[#98A69D]">
                        {isEn
                          ? 'No family progress logged in this date range.'
                          : 'ยังไม่มีการบันทึกความคืบหน้าครอบครัวในช่วงเวลาที่เลือก'}
                      </div>
                    ) : (
                      <div className="divide-y divide-black/6 dark:divide-white/8">
                        {familyGoalAnalytics.rowsInRange.map((row) => (
                          <div
                            key={row.date}
                            className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                          >
                            <div className="flex flex-wrap items-center gap-2 min-w-0">
                              <span className="font-mono-num text-[#5E6B63] dark:text-[#98A69D]">
                                {formatShortDate(row.date, isEn)}
                              </span>
                              {row.contributors.map((c) => (
                                <span
                                  key={c.uid}
                                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-black/[0.04] dark:bg-white/[0.06] text-[11px]"
                                >
                                  <span
                                    data-family-member-dot="true"
                                    className="w-2 h-2 rounded-full shrink-0"
                                    style={
                                      {
                                        '--member-dot-light': c.colorHex,
                                        '--member-dot-dark': c.darkColorHex,
                                      } as React.CSSProperties
                                    }
                                  />
                                  <span>{c.name}</span>
                                </span>
                              ))}
                            </div>
                            <span className="font-mono-num font-bold tabular-nums">
                              {row.amount.toLocaleString(locale)} {familyGoalAnalytics.unitLabel}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                )}

                {/* Family Chart Mode */}
                {displayMode === 'chart' && (
                  <section className="rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-xs sm:text-sm font-bold">🏠 {selectedFamilyGoal.title}</h3>
                        <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] font-mono-num">
                          {familyGoalAnalytics.currentPeriodProgressText} · {familyGoalAnalytics.targetSummaryText}
                        </p>
                      </div>
                    </div>
                    {familyGoalAnalytics.loggedDaysCount === 0 ? (
                      <div className="py-10 text-center text-xs text-[#5E6B63] dark:text-[#98A69D]">
                        {isEn
                          ? 'No family progress logged in this range yet.'
                          : 'ยังไม่มีข้อมูลความคืบหน้าครอบครัวในช่วงเวลานี้'}
                      </div>
                    ) : (
                      <div className="h-56 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            data={familyGoalAnalytics.chartSeries}
                            margin={{ top: 10, right: 8, left: -14, bottom: 0 }}
                          >
                            <CartesianGrid strokeDasharray="3 3" stroke="rgba(128,128,128,0.16)" />
                            <XAxis dataKey="axisLabel" tick={{ fontSize: 11 }} />
                            <YAxis tick={{ fontSize: 11 }} />
                            <Tooltip
                              contentStyle={{ borderRadius: '12px', fontSize: '12px' }}
                              formatter={(value) => [
                                `${Number(value ?? 0).toLocaleString(locale)} ${familyGoalAnalytics.unitLabel}`,
                                selectedFamilyGoal.title,
                              ]}
                            />
                            <Bar dataKey="amount" radius={[6, 6, 0, 0]}>
                              {familyGoalAnalytics.chartSeries.map((entry) => (
                                <Cell
                                  key={entry.date}
                                  fill={entry.metTarget ? '#D27D2C' : '#E6C6A3'}
                                />
                              ))}
                            </Bar>
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    )}
                  </section>
                )}

                {/* Family Calendar Mode (Member-Colored Cells) */}
                {displayMode === 'calendar' && (
                  <section className="rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => shiftMonth(-1)}
                        aria-label={isEn ? 'Previous month' : 'เดือนก่อนหน้า'}
                        className="min-h-[36px] min-w-[36px] rounded-xl border border-black/10 dark:border-white/12 flex items-center justify-center hover:border-[#D27D2C]"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <div className="text-center">
                        <div className="text-sm font-bold">{monthHeading}</div>
                        <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] truncate max-w-[200px]">
                          🏠 {selectedFamilyGoal.title}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => shiftMonth(1)}
                        aria-label={isEn ? 'Next month' : 'เดือนถัดไป'}
                        className="min-h-[36px] min-w-[36px] rounded-xl border border-black/10 dark:border-white/12 flex items-center justify-center hover:border-[#D27D2C]"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-[#5E6B63] dark:text-[#98A69D]">
                      {weekdayLabels.map((wd) => (
                        <div key={wd} className="py-1">
                          {wd}
                        </div>
                      ))}
                    </div>

                    <div className="grid grid-cols-7 gap-1.5">
                      {calendarGridCells.map((cell, idx) => {
                        if (!cell.dateKey) {
                          return <div key={`empty-fg-${idx}`} className="aspect-square" />;
                        }
                        const amt = familyGoalAnalytics.allDaysMap.get(cell.dateKey) || 0;
                        const hmCell = familyGoalAnalytics.cellByDate.get(cell.dateKey);
                        const hasMemberColor = Boolean(
                          amt > 0 && hmCell && hmCell.contributors.length > 0
                        );
                        const lightBg = hasMemberColor
                          ? buildFamilyHeatmapCellBackground(hmCell!.contributors, {
                              isPartial: false,
                              isDark: false,
                            })
                          : undefined;
                        const darkBg = hasMemberColor
                          ? buildFamilyHeatmapCellBackground(hmCell!.contributors, {
                              isPartial: false,
                              isDark: true,
                            })
                          : undefined;
                        const isSelected = selectedCalendarDate === cell.dateKey;
                        const tip = hmCell
                          ? formatFamilyHeatmapCellTooltip(
                              hmCell,
                              familyGoalAnalytics.unitLabel,
                              isEn
                            )
                          : cell.dateKey;
                        return (
                          <button
                            key={cell.dateKey}
                            type="button"
                            title={tip}
                            data-family-hm-cell={hasMemberColor ? 'true' : undefined}
                            onClick={() =>
                              setSelectedCalendarDate((prev) =>
                                prev === cell.dateKey ? null : cell.dateKey
                              )
                            }
                            style={
                              hasMemberColor && lightBg && darkBg
                                ? ({
                                    '--hm-bg-light': lightBg,
                                    '--hm-bg-dark': darkBg,
                                  } as React.CSSProperties)
                                : undefined
                            }
                            className={`min-h-[46px] rounded-xl border flex flex-col items-center justify-center gap-0.5 transition-all ${
                              hasMemberColor
                                ? 'text-white border-transparent'
                                : amt > 0
                                ? 'bg-[#D27D2C] text-white border-[#D27D2C]'
                                : 'bg-[#FAF8F4] dark:bg-white/4 text-[#5E6B63] dark:text-[#8E9C94] border-black/6 dark:border-white/8'
                            } ${isSelected ? 'ring-2 ring-offset-1 ring-amber-500' : ''}`}
                          >
                            <span className="text-xs font-mono-num font-bold leading-none">
                              {cell.dayNum}
                            </span>
                            {amt > 0 ? <Check className="w-3 h-3" /> : <span className="h-3" />}
                          </button>
                        );
                      })}
                    </div>

                    {selectedCalendarDate && (
                      <div className="pt-2 border-t border-black/8 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[#D27D2C] dark:text-[#F2B472]">
                          {formatShortDate(selectedCalendarDate, isEn)}
                        </span>
                        <span className="font-mono-num font-bold">
                          {(familyGoalAnalytics.allDaysMap.get(selectedCalendarDate) || 0).toLocaleString(locale)}{' '}
                          {familyGoalAnalytics.unitLabel}
                          {familyGoalAnalytics.cellByDate.get(selectedCalendarDate)?.contributors.length
                            ? ` · ${familyGoalAnalytics.cellByDate
                                .get(selectedCalendarDate)!
                                .contributors.map((c) => c.name)
                                .join(', ')}`
                            : ''}
                        </span>
                      </div>
                    )}
                  </section>
                )}
              </div>
            ) : !selectedGoal ? (
              <div className="rounded-2xl bg-white dark:bg-[#17211C] border border-dashed border-black/15 dark:border-white/15 p-8 text-center text-xs text-[#5E6B63] dark:text-[#98A69D]">
                {isEn ? 'Select a goal above to inspect its history.' : 'เลือกเป้าหมายด้านบนเพื่อดูสถิติย้อนหลัง'}
              </div>
            ) : (
              <div className="space-y-4">
                {/* Summary KPI Strip */}
                <div
                  data-senior-kpi-list="true"
                  className="grid grid-cols-2 sm:grid-cols-4 gap-2.5"
                >
                  <div className="rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-3.5">
                    <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                      {isEn ? 'Days Completed' : 'วันที่ทำครบเป้า'}
                    </div>
                    <div className="mt-1 text-lg font-mono-num font-bold tabular-nums text-[#2F6B4F] dark:text-[#7AC49D]">
                      {goalAnalytics.hitDaysCount}/{goalAnalytics.activeDaysInRange}
                    </div>
                  </div>
                  <div className="rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-3.5">
                    <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                      {isEn ? 'Active Days' : 'วันที่ลงมือทำ'}
                    </div>
                    <div className="mt-1 text-lg font-mono-num font-bold tabular-nums">
                      {goalAnalytics.loggedDaysCount}{' '}
                      <span className="text-xs font-normal text-[#5E6B63]">
                        {isEn ? 'days' : 'วัน'}
                      </span>
                    </div>
                  </div>
                  <div className="rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-3.5">
                    <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                      {isEn ? 'Total in Range' : 'ยอดสะสมช่วงนี้'}
                    </div>
                    <div className="mt-1 text-base sm:text-lg font-mono-num font-bold tabular-nums break-words">
                      <span className="whitespace-nowrap">
                        {goalAnalytics.totalLogged.toLocaleString(locale)}{' '}
                        <span className="text-xs font-normal text-[#5E6B63]">{selectedGoal.unit}</span>
                      </span>
                    </div>
                  </div>
                  <div className="rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-3.5">
                    <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                      {isEn ? 'Avg / Active Day' : 'เฉลี่ยต่อวันที่ทำ'}
                    </div>
                    <div className="mt-1 text-base sm:text-lg font-mono-num font-bold tabular-nums break-words">
                      <span className="whitespace-nowrap">
                        {goalAnalytics.avgPerLoggedDay > 0
                          ? `${goalAnalytics.avgPerLoggedDay.toLocaleString(locale)} ${selectedGoal.unit}`
                          : '—'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Shared 14/28-Day (or Weekly Bar) Routine Heatmap for Personal Goal */}
                {(() => {
                  const isWeeklyGoal = goalAnalytics.isWeeklyPeriodic;
                  const personalWeeklyHm = isWeeklyGoal
                    ? buildPersonalGoalWeeklyHeatmap(
                        selectedGoal,
                        state.dailyLogs,
                        todayKey,
                        goalHeatmapRange
                      )
                    : null;
                  const personalHm = !isWeeklyGoal
                    ? buildGoalHeatmapDays(
                        selectedGoal,
                        state.dailyLogs,
                        todayKey,
                        goalHeatmapRange
                      )
                    : null;
                  const accentHex = resolveGoalAccentColor(selectedGoal);
                  return (
                    <section className="rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-4 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#1A2620] dark:text-[#EDF2EE]">
                            {isEn ? 'Routine Heatmap' : 'ตารางความสม่ำเสมอ'} ·{' '}
                            <span className="font-mono-num text-[#2F6B4F] dark:text-[#7AC49D]">
                              {personalWeeklyHm
                                ? `${personalWeeklyHm.doneWeeks}/${personalWeeklyHm.activeWeeks} ${
                                    isEn ? 'wks' : 'สัปดาห์'
                                  }`
                                : personalHm
                                ? `${personalHm.doneDays}/${personalHm.activeDays} ${
                                    isEn ? 'd' : 'วัน'
                                  }`
                                : ''}
                            </span>
                          </div>
                        </div>
                        <div
                          role="group"
                          className="inline-flex items-center p-0.5 rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/10 dark:border-white/12 shrink-0"
                        >
                          {([14, 28] as const).map((days) => (
                            <button
                              key={days}
                              type="button"
                              onClick={() => setGoalHeatmapRange(days)}
                              aria-pressed={goalHeatmapRange === days}
                              className={`min-h-[26px] px-2.5 rounded-lg text-[11px] font-mono-num font-semibold whitespace-nowrap transition-colors ${
                                goalHeatmapRange === days
                                  ? 'bg-[var(--accent)] text-white'
                                  : 'text-[#5E6B63] dark:text-[#98A69D]'
                              }`}
                            >
                              {days} {isEn ? 'd' : 'วัน'}
                            </button>
                          ))}
                        </div>
                      </div>
                      {personalWeeklyHm ? (
                        <GoalHeatmapGrid
                          variant="personal-weekly"
                          weeklyHeatmap={personalWeeklyHm}
                          accentHex={accentHex}
                          unit={goalAnalytics.unitLabel}
                          rangeDays={goalHeatmapRange}
                          language={state.language}
                          showFooter
                        />
                      ) : (
                        personalHm && (
                          <GoalHeatmapGrid
                            variant="personal"
                            heatmap={personalHm}
                            accentHex={accentHex}
                            rangeDays={goalHeatmapRange}
                            language={state.language}
                            showFooter
                          />
                        )
                      )}
                    </section>
                  );
                })()}

                {/* MODE 1: Structured Report for Goal */}
                {displayMode === 'report' && (
                  <section className="rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 overflow-hidden">
                    <div className="px-4 py-3 border-b border-black/8 dark:border-white/10 flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-xs sm:text-sm font-bold leading-snug break-words">
                        {selectedGoal.title}
                      </h3>
                      <span className="text-[11px] font-mono-num text-[#5E6B63] dark:text-[#98A69D] break-words">
                        {goalAnalytics.currentPeriodProgressText} · {isEn ? 'Target:' : 'เป้า:'}{' '}
                        {goalAnalytics.targetSummaryText}
                      </span>
                    </div>
                    {goalAnalytics.rowsInRange.length === 0 ? (
                      <div className="p-8 text-center text-xs text-[#5E6B63] dark:text-[#98A69D]">
                        {isEn
                          ? 'No progress logged for this goal in this date range.'
                          : 'ยังไม่มีการบันทึกความคืบหน้าของเป้าหมายนี้ในช่วงเวลาที่เลือก'}
                      </div>
                    ) : (
                      <div className="divide-y divide-black/6 dark:divide-white/8">
                        {goalAnalytics.rowsInRange.map((row) => (
                          <div
                            key={row.date}
                            className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs"
                          >
                            <span className="font-mono-num text-[#5E6B63] dark:text-[#98A69D]">
                              {formatShortDate(row.date, isEn)}
                            </span>
                            <div className="flex items-center gap-2.5">
                              <span className="font-mono-num font-bold tabular-nums">
                                {row.amount.toLocaleString(locale)} {selectedGoal.unit}
                              </span>
                              <span
                                className={`text-[11px] font-semibold ${
                                  row.metTarget
                                    ? 'text-[#2F6B4F] dark:text-[#7AC49D]'
                                    : 'text-[#5E6B63] dark:text-[#98A69D]'
                                }`}
                              >
                                {row.metTarget
                                  ? isEn
                                    ? '✓ Met'
                                    : '✓ ครบเป้า'
                                  : isEn
                                  ? 'In progress'
                                  : 'บางส่วน'}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                )}

                {/* MODE 2: Trend & Comparison Chart for Goal */}
                {displayMode === 'chart' && (
                  <section className="rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-xs sm:text-sm font-bold">{selectedGoal.title}</h3>
                        <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] font-mono-num">
                          {goalAnalytics.currentPeriodProgressText} · {isEn ? 'Target:' : 'เป้าหมาย:'}{' '}
                          {goalAnalytics.targetSummaryText}
                        </p>
                      </div>
                      <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-[#F2EFE8] dark:bg-white/6">
                        <button
                          type="button"
                          onClick={() => setChartStyle('bar')}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 ${
                            chartStyle === 'bar'
                              ? 'bg-white dark:bg-[#1E2B24] text-[#2F6B4F] dark:text-[#7AC49D] shadow-2xs'
                              : 'text-[#5E6B63]'
                          }`}
                        >
                          <BarChart3 className="w-3 h-3" />
                          <span>{isEn ? 'Bar' : 'แท่ง'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setChartStyle('line')}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 ${
                            chartStyle === 'line'
                              ? 'bg-white dark:bg-[#1E2B24] text-[#2F6B4F] dark:text-[#7AC49D] shadow-2xs'
                              : 'text-[#5E6B63]'
                          }`}
                        >
                          <LineChartIcon className="w-3 h-3" />
                          <span>{isEn ? 'Line' : 'เส้น'}</span>
                        </button>
                      </div>
                    </div>

                    {goalAnalytics.loggedDaysCount === 0 ? (
                      <div className="py-10 text-center text-xs text-[#5E6B63] dark:text-[#98A69D]">
                        {isEn
                          ? 'No goal progress logged in this range yet.'
                          : 'ยังไม่มีข้อมูลความคืบหน้าในช่วงเวลานี้'}
                      </div>
                    ) : (
                      <div className="relative">
                        <div
                          className={`h-60 w-full ${
                            !isPro ? 'blur-[6px] pointer-events-none select-none opacity-75' : ''
                          }`}
                        >
                        <ResponsiveContainer width="100%" height="100%">
                          {chartStyle === 'line' ? (
                            <LineChart
                              data={goalAnalytics.chartSeries}
                              margin={{ top: 10, right: 12, left: -14, bottom: 0 }}
                            >
                              <CartesianGrid strokeDasharray="3 3" stroke="rgba(128,128,128,0.16)" />
                              <XAxis dataKey="axisLabel" tick={{ fontSize: 11 }} />
                              <YAxis tick={{ fontSize: 11 }} />
                              {goalAnalytics.isDailyPeriodic && (
                                <ReferenceLine
                                  y={goalAnalytics.targetPerDay}
                                  stroke="#2F6B4F"
                                  strokeDasharray="4 4"
                                  strokeOpacity={0.7}
                                />
                              )}
                              <Tooltip
                                contentStyle={{ borderRadius: '12px', fontSize: '12px' }}
                                formatter={(value) => [
                                  `${Number(value ?? 0).toLocaleString(locale)} ${selectedGoal.unit}`,
                                  selectedGoal.title,
                                ]}
                              />
                              <Line
                                type="monotone"
                                dataKey="amount"
                                stroke="#2F6B4F"
                                strokeWidth={2.5}
                                dot={{ r: 3.5 }}
                              />
                            </LineChart>
                          ) : (
                            <BarChart
                              data={goalAnalytics.chartSeries}
                              margin={{ top: 10, right: 8, left: -14, bottom: 0 }}
                            >
                              <CartesianGrid strokeDasharray="3 3" stroke="rgba(128,128,128,0.16)" />
                              <XAxis dataKey="axisLabel" tick={{ fontSize: 11 }} />
                              <YAxis tick={{ fontSize: 11 }} />
                              {goalAnalytics.isDailyPeriodic && (
                                <ReferenceLine
                                  y={goalAnalytics.targetPerDay}
                                  stroke="#2F6B4F"
                                  strokeDasharray="4 4"
                                  strokeOpacity={0.7}
                                />
                              )}
                              <Tooltip
                                contentStyle={{ borderRadius: '12px', fontSize: '12px' }}
                                formatter={(value) => [
                                  `${Number(value ?? 0).toLocaleString(locale)} ${selectedGoal.unit}`,
                                  selectedGoal.title,
                                ]}
                              />
                              <Bar dataKey="amount" radius={[6, 6, 0, 0]}>
                                {goalAnalytics.chartSeries.map((entry) => (
                                  <Cell
                                    key={entry.date}
                                    fill={entry.metTarget ? '#2F6B4F' : '#B8C6BE'}
                                  />
                                ))}
                              </Bar>
                            </BarChart>
                          )}
                        </ResponsiveContainer>
                        </div>
                        {!isPro && (
                          <div className="absolute inset-0 z-10 flex items-center justify-center p-3">
                            <div className="rounded-2xl bg-[#FAF8F4]/95 dark:bg-[#15201B]/95 backdrop-blur-md border border-[#C98827]/45 shadow-lg px-4 py-3.5 text-center max-w-xs space-y-2">
                              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#9A5E0F] dark:text-[#F2C078]">
                                <Lock className="w-3.5 h-3.5 shrink-0" />
                                <span>{isEn ? 'Charts & Graphs · Pro' : 'แผนภูมิและกราฟ · Pro'}</span>
                              </div>
                              <p className="text-[11px] text-[#54635B] dark:text-[#A3B2A9] leading-relaxed">
                                {isEn
                                  ? 'Upgrade to Cattery Pro to unlock goal trend bar & line graphs.'
                                  : 'อัปเกรดเป็น Cattery Pro เพื่อปลดล็อกกราฟแนวโน้มเป้าหมายทั้งหมด'}
                              </p>
                              <button
                                type="button"
                                onClick={() => onRequestPro?.('insights')}
                                className="min-h-[38px] px-4 rounded-xl bg-[#2F6B4F] hover:bg-[#24543D] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                              >
                                <Crown className="w-3.5 h-3.5 shrink-0" />
                                <span>{isEn ? 'Upgrade to Pro' : 'อัปเกรดเป็น Pro'}</span>
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </section>
                )}

                {/* MODE 3: Monthly Calendar View for Goal */}
                {displayMode === 'calendar' && (
                  <section className="rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => shiftMonth(-1)}
                        aria-label={isEn ? 'Previous month' : 'เดือนก่อนหน้า'}
                        className="min-h-[36px] min-w-[36px] rounded-xl border border-black/10 dark:border-white/12 flex items-center justify-center hover:border-[#2F6B4F]"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <div className="text-center">
                        <div className="text-sm font-bold">{monthHeading}</div>
                        <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] truncate max-w-[200px]">
                          {selectedGoal.title}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => shiftMonth(1)}
                        aria-label={isEn ? 'Next month' : 'เดือนถัดไป'}
                        className="min-h-[36px] min-w-[36px] rounded-xl border border-black/10 dark:border-white/12 flex items-center justify-center hover:border-[#2F6B4F]"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex items-center justify-center gap-4 text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-sm bg-[#2F6B4F]" />
                        {isEn ? 'Completed Target' : 'ทำครบเป้า'}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-sm bg-[#A7D7BE] dark:bg-[#244E39]" />
                        {isEn ? 'Partial Progress' : 'ทำบางส่วน'}
                      </span>
                    </div>

                    <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-[#5E6B63] dark:text-[#98A69D]">
                      {weekdayLabels.map((wd) => (
                        <div key={wd} className="py-1">
                          {wd}
                        </div>
                      ))}
                    </div>

                    <div className="grid grid-cols-7 gap-1.5">
                      {calendarGridCells.map((cell, idx) => {
                        if (!cell.dateKey) {
                          return <div key={`empty-g-${idx}`} className="aspect-square" />;
                        }
                        const amt = goalAnalytics.allDaysMap.get(cell.dateKey) || 0;
                        const met =
                          amt > 0 &&
                          isGoalDayCompletedHistorically(
                            selectedGoal,
                            state.dailyLogs,
                            cell.dateKey,
                            todayKey,
                            amt
                          );
                        const partial = amt > 0 && !met;
                        const isSelected = selectedCalendarDate === cell.dateKey;
                        return (
                          <button
                            key={cell.dateKey}
                            type="button"
                            onClick={() =>
                              setSelectedCalendarDate((prev) =>
                                prev === cell.dateKey ? null : cell.dateKey
                              )
                            }
                            className={`min-h-[46px] rounded-xl border flex flex-col items-center justify-center gap-0.5 transition-all ${
                              met
                                ? 'bg-[#2F6B4F] text-white border-[#2F6B4F]'
                                : partial
                                ? 'bg-[#D6ECDF] dark:bg-[#1E3B2C] text-[#1A2620] dark:text-[#D9EFE2] border-[#2F6B4F]/30'
                                : 'bg-[#FAF8F4] dark:bg-white/4 text-[#5E6B63] dark:text-[#8E9C94] border-black/6 dark:border-white/8'
                            } ${isSelected ? 'ring-2 ring-offset-1 ring-amber-500' : ''}`}
                          >
                            <span className="text-xs font-mono-num font-bold leading-none">
                              {cell.dayNum}
                            </span>
                            {met ? (
                              <Check className="w-3 h-3" />
                            ) : partial ? (
                              <span className="text-[10px] font-mono-num leading-none">
                                {amt}
                              </span>
                            ) : (
                              <span className="h-3" />
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {selectedCalendarDate && (
                      <div className="pt-2 border-t border-black/8 dark:border-white/10 flex items-center justify-between text-xs">
                        <span className="font-semibold text-[#2F6B4F] dark:text-[#7AC49D]">
                          {formatShortDate(selectedCalendarDate, isEn)}
                        </span>
                        <span className="font-mono-num font-bold">
                          {(() => {
                            const amtOnDate = goalAnalytics.allDaysMap.get(selectedCalendarDate) || 0;
                            const resolvedOnDate = resolveGoalTargetForDate(
                              selectedGoal,
                              state.dailyLogs,
                              selectedCalendarDate,
                              todayKey
                            );
                            if (
                              selectedCalendarDate < todayKey &&
                              resolvedOnDate.isHistoricalSnapshot &&
                              resolvedOnDate.periodKind === 'day'
                            ) {
                              return `${amtOnDate.toLocaleString(locale)} / ${resolvedOnDate.dailyTarget.toLocaleString(locale)} ${goalAnalytics.unitLabel}`;
                            }
                            return goalAnalytics.isDailyPeriodic
                              ? formatPersonalGoalProgressLabel(
                                  selectedGoal,
                                  state.dailyLogs,
                                  selectedCalendarDate,
                                  isEn,
                                  { spacedSlash: true }
                                )
                              : `${amtOnDate.toLocaleString(locale)} ${goalAnalytics.unitLabel} · ${formatPersonalGoalProgressLabel(
                                  selectedGoal,
                                  state.dailyLogs,
                                  selectedCalendarDate,
                                  isEn
                                )}`;
                          })()}
                        </span>
                      </div>
                    )}
                  </section>
                )}
              </div>
            )
          )}

          {/* ================================================================
              C. BUILT-IN HEALTH & FINANCE PRESETS
          ================================================================ */}
          {sourceGroup === 'presets' && activePreset === 'bp' && (
            <div className="space-y-4">
              {bpReadings.length === 0 ? (
                <div className="rounded-2xl bg-white dark:bg-[#17211C] border border-dashed border-black/15 dark:border-white/15 p-8 text-center space-y-2">
                  <HeartPulse className="w-8 h-8 text-[#C84B31] mx-auto opacity-80" />
                  <h3 className="text-sm font-semibold">
                    {isEn
                      ? 'No blood pressure readings in this period'
                      : 'ยังไม่มีบันทึกความดันโลหิตในช่วงเวลานี้'}
                  </h3>
                  <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] max-w-md mx-auto">
                    {isEn
                      ? 'Jot a note like "BP 118/76 pulse 72" in your Journal to see trend charts and daily tables automatically.'
                      : 'จดบันทึกในสมุดบันทึก เช่น "ความดัน 118/76 ชีพจร 72" แล้วกราฟเส้นและตารางย้อนหลังจะแสดงให้อัตโนมัติ'}
                  </p>
                </div>
              ) : (
                <>
                  {bpStats && (
                    <div
                      data-senior-kpi-list="true"
                      className="grid grid-cols-2 sm:grid-cols-4 gap-2.5"
                    >
                      <div className="rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-3.5">
                        <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                          {isEn ? 'Average BP' : 'ความดันเฉลี่ย'}
                        </div>
                        <div className="mt-1 text-lg font-mono-num font-bold tabular-nums">
                          {bpStats.avgSys}/{bpStats.avgDia}
                        </div>
                      </div>
                      <div className="rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-3.5">
                        <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                          {isEn ? 'Peak' : 'สูงสุด'}
                        </div>
                        <div className="mt-1 text-lg font-mono-num font-bold tabular-nums text-[#C84B31] dark:text-[#F08A74]">
                          {bpStats.maxSys}/{bpStats.maxDia}
                        </div>
                      </div>
                      <div className="rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-3.5">
                        <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                          {isEn ? 'Avg Pulse' : 'ชีพจรเฉลี่ย'}
                        </div>
                        <div className="mt-1 text-lg font-mono-num font-bold tabular-nums">
                          {bpStats.avgPulse !== null ? `${bpStats.avgPulse} bpm` : '—'}
                        </div>
                      </div>
                      <div className="rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-3.5">
                        <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                          {isEn ? 'Readings' : 'จำนวนครั้ง'}
                        </div>
                        <div className="mt-1 text-lg font-mono-num font-bold tabular-nums">
                          {bpReadings.length}
                        </div>
                      </div>
                    </div>
                  )}

                  <section className="rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-4 space-y-3">
                    <h3 className="text-xs sm:text-sm font-bold flex items-center gap-1.5">
                      <span>{isEn ? 'Systolic & Diastolic Trend' : 'กราฟแนวโน้มความดันตัวบน / ตัวล่าง'}</span>
                      {!isPro && <Lock className="w-3.5 h-3.5 text-[#C98827] dark:text-[#F2C078] shrink-0" />}
                    </h3>
                    <div className="relative">
                      <div
                        className={`h-56 w-full ${
                          !isPro ? 'blur-[6px] pointer-events-none select-none opacity-75' : ''
                        }`}
                      >
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart
                            data={bpReadings.map((r) => ({ ...r, label: formatAxisDate(r.date, isEn) }))}
                            margin={{ top: 10, right: 12, left: -16, bottom: 0 }}
                          >
                            <CartesianGrid strokeDasharray="3 3" stroke="rgba(128,128,128,0.16)" />
                            <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                            <YAxis domain={[50, 170]} tick={{ fontSize: 11 }} />
                            <ReferenceLine y={120} stroke="#C84B31" strokeDasharray="4 4" strokeOpacity={0.45} />
                            <ReferenceLine y={80} stroke="#25638B" strokeDasharray="4 4" strokeOpacity={0.45} />
                            <Tooltip
                              contentStyle={{ borderRadius: '12px', fontSize: '12px' }}
                              formatter={(value, name) => [
                                `${Number(value ?? 0)} mmHg`,
                                name === 'systolic'
                                  ? isEn
                                    ? 'Systolic'
                                    : 'ตัวบน (SYS)'
                                  : isEn
                                  ? 'Diastolic'
                                  : 'ตัวล่าง (DIA)',
                              ]}
                            />
                            <Line type="monotone" dataKey="systolic" stroke="#C84B31" strokeWidth={2.5} dot={{ r: 3.5 }} />
                            <Line type="monotone" dataKey="diastolic" stroke="#25638B" strokeWidth={2.5} dot={{ r: 3.5 }} />
                          </LineChart>
                        </ResponsiveContainer>
                      </div>
                      {!isPro && (
                        <div className="absolute inset-0 z-10 flex items-center justify-center p-3">
                          <div className="rounded-2xl bg-[#FAF8F4]/95 dark:bg-[#15201B]/95 backdrop-blur-md border border-[#C98827]/45 shadow-lg px-4 py-3 text-center max-w-xs space-y-2">
                            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#9A5E0F] dark:text-[#F2C078]">
                              <Lock className="w-3.5 h-3.5 shrink-0" />
                              <span>{isEn ? 'Trend Graph · Pro' : 'กราฟแนวโน้ม · Pro'}</span>
                            </div>
                            <p className="text-[11px] text-[#54635B] dark:text-[#A3B2A9]">
                              {isEn
                                ? 'View the full reading log table below for free, or upgrade to unlock graphs.'
                                : 'ดูตารางประวัติความดันด้านล่างได้ฟรี อัปเกรด Pro เพื่อปลดล็อกกราฟ'}
                            </p>
                            <button
                              type="button"
                              onClick={() => onRequestPro?.('insights')}
                              className="min-h-[36px] px-4 rounded-xl bg-[#2F6B4F] hover:bg-[#24543D] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              <Crown className="w-3.5 h-3.5 shrink-0" />
                              <span>{isEn ? 'Upgrade to Pro' : 'อัปเกรดเป็น Pro'}</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </section>

                  <section className="rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-black/8 dark:border-white/10 text-[11px] text-[#5E6B63] dark:text-[#98A69D] bg-[#FAF8F4] dark:bg-white/4">
                            <th className="py-2.5 px-3 font-semibold">{isEn ? 'Date' : 'วันที่'}</th>
                            <th className="py-2.5 px-3 font-semibold text-right">SYS / DIA</th>
                            <th className="py-2.5 px-3 font-semibold text-right">{isEn ? 'Pulse' : 'ชีพจร'}</th>
                            <th className="py-2.5 px-3 font-semibold">{isEn ? 'Status' : 'เกณฑ์'}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-black/6 dark:divide-white/8">
                          {[...bpReadings].reverse().map((row) => {
                            const status = classifyBloodPressure(row.systolic, row.diastolic, isEn);
                            return (
                              <tr key={row.id}>
                                <td className="py-2.5 px-3 font-mono-num whitespace-nowrap">
                                  {formatShortDate(row.date, isEn)}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono-num font-bold tabular-nums">
                                  {row.systolic}/{row.diastolic}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono-num tabular-nums">
                                  {row.pulse ? `${row.pulse} bpm` : '—'}
                                </td>
                                <td className={`py-2.5 px-3 font-semibold ${status.tone}`}>
                                  {status.label}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </section>
                </>
              )}
            </div>
          )}

          {sourceGroup === 'presets' && activePreset === 'diet' && (
            <div className="space-y-4">
              <div
                data-senior-kpi-list="true"
                className="grid grid-cols-3 gap-2.5"
              >
                <div className="rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-3.5">
                  <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                    {isEn ? 'Consistent Days' : 'วันที่บันทึกต่อเนื่อง'}
                  </div>
                  <div className="mt-1 text-lg font-mono-num font-bold tabular-nums text-[#2F6B4F] dark:text-[#7AC49D]">
                    {dietStats.loggedDays}/{dateKeys.length}
                  </div>
                </div>
                <div className="rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-3.5">
                  <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                    {isEn ? 'Avg Water' : 'ดื่มน้ำเฉลี่ย'}
                  </div>
                  <div className="mt-1 text-lg font-mono-num font-bold tabular-nums text-sky-700 dark:text-sky-300">
                    {dietStats.avgWater > 0 ? `${dietStats.avgWater} ${isEn ? 'gl' : 'แก้ว'}` : '—'}
                  </div>
                </div>
                <div className="rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-3.5">
                  <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                    {isEn ? 'Meals Logged' : 'มื้ออาหาร'}
                  </div>
                  <div className="mt-1 text-lg font-mono-num font-bold tabular-nums">
                    {dietStats.totalMeals}
                  </div>
                </div>
              </div>

              <section className="rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-4 space-y-3">
                <h3 className="text-xs sm:text-sm font-bold">
                  {isEn ? 'Consistency Calendar' : 'ปฏิทินความสม่ำเสมอ (คุมอาหาร & ดื่มน้ำ)'}
                </h3>
                <div className="grid grid-cols-7 gap-1.5">
                  {dietDays.slice(-35).map((day) => {
                    const dayNum = parseDateKey(day.date).getDate();
                    const cellTone =
                      day.consistencyLevel === 3
                        ? 'bg-[#2F6B4F] text-white border-[#2F6B4F]'
                        : day.consistencyLevel === 2
                        ? 'bg-[#6DB28E] dark:bg-[#2F6B4F] text-white border-[#6DB28E]'
                        : day.consistencyLevel === 1
                        ? 'bg-[#D6ECDF] dark:bg-[#1E3B2C] text-[#1A2620] dark:text-[#D9EFE2] border-[#2F6B4F]/25'
                        : 'bg-[#F5F2EB] dark:bg-white/5 text-[#5E6B63] dark:text-[#7E8C84] border-black/6 dark:border-white/8';
                    return (
                      <div
                        key={day.date}
                        className={`rounded-xl border px-1.5 py-2 flex flex-col items-center justify-center gap-0.5 ${cellTone}`}
                      >
                        <span className="text-[11px] font-mono-num font-bold leading-none">
                          {dayNum}
                        </span>
                        <span className="text-[10px] font-mono-num opacity-85 leading-none">
                          {day.waterGlasses > 0 ? `💧${day.waterGlasses}` : day.meals.length > 0 ? `🍽${day.meals.length}` : '·'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </section>

              <section className="space-y-2.5">
                {[...dietDays]
                  .reverse()
                  .filter((d) => d.consistencyLevel > 0)
                  .slice(0, 30)
                  .map((day) => (
                    <div
                      key={day.date}
                      className="rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-3.5 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2 pb-2 border-b border-black/6 dark:border-white/8">
                        <span className="text-xs font-bold">{formatShortDate(day.date, isEn)}</span>
                        <span className="text-xs font-mono-num font-semibold text-sky-700 dark:text-sky-300 inline-flex items-center gap-1">
                          <Droplets className="w-3.5 h-3.5 shrink-0" />
                          {day.waterGlasses}/{waterTarget} {isEn ? 'glasses' : 'แก้ว'}
                        </span>
                      </div>
                      <div className="space-y-1.5">
                        {MEAL_PERIOD_ORDER.map((period) => {
                          const items = day.groupedMeals[period];
                          if (items.length === 0) return null;
                          return (
                            <div key={period} className="grid grid-cols-[76px_1fr] gap-2 text-xs">
                              <span className="text-[11px] font-semibold text-[#5E6B63] dark:text-[#98A69D]">
                                {getMealPeriodLabel(period, isEn)}
                              </span>
                              <div className="space-y-1">
                                {items.map((item) => (
                                  <div key={item.id}>{item.content}</div>
                                ))}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
              </section>
            </div>
          )}

          {sourceGroup === 'presets' && activePreset === 'activity' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10">
                  <button
                    type="button"
                    onClick={() => setActivityMetric('steps')}
                    className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold ${
                      activityMetric === 'steps' ? 'bg-[#2F6B4F] text-white' : 'text-[#5E6B63]'
                    }`}
                  >
                    {isEn ? 'Steps' : 'ก้าวเดิน'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActivityMetric('workout')}
                    className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold ${
                      activityMetric === 'workout' ? 'bg-[#2F6B4F] text-white' : 'text-[#5E6B63]'
                    }`}
                  >
                    {isEn ? 'Workouts (min)' : 'ออกกำลังกาย (นาที)'}
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {onOpenManualHealthEntry && (
                    <button
                      type="button"
                      onClick={() => onOpenManualHealthEntry(todayKey)}
                      className="min-h-[34px] px-3 rounded-xl border border-black/10 dark:border-white/15 bg-white dark:bg-[#17211C] text-xs font-semibold text-[#324039] dark:text-[#D1DDD6] hover:border-[#2F6B4F] hover:text-[#2F6B4F] dark:hover:text-[#7AC49D] inline-flex items-center gap-1.5 transition-colors"
                    >
                      <PenLine className="w-3.5 h-3.5 shrink-0" />
                      <span>{isEn ? 'Log Manually' : 'กรอกเอง'}</span>
                    </button>
                  )}
                  {isHealthConnectEnabled && onSyncNativeHealthConnect && (
                    <button
                      type="button"
                      disabled={nativeHealthSyncBusy}
                      onClick={() => {
                        if (!isPro) {
                          onRequestPro?.('sync');
                          return;
                        }
                        void onSyncNativeHealthConnect(true);
                      }}
                      className={`min-h-[34px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60 transition-colors ${
                        !isPro
                          ? 'border-[#D99B38]/45 bg-[#FFF6E6] dark:bg-[#2B2314] text-[#9A6012] dark:text-[#F0B45A] hover:bg-[#FCEFD2] dark:hover:bg-[#352B19]'
                          : 'border-[#2F6B4F]/35 bg-white dark:bg-[#17211C] text-[#2F6B4F] dark:text-[#7AC49D]'
                      }`}
                    >
                      {!isPro ? (
                        <Lock className="w-3.5 h-3.5 shrink-0" />
                      ) : (
                        <RefreshCw className={`w-3.5 h-3.5 ${nativeHealthSyncBusy ? 'animate-spin' : ''}`} />
                      )}
                      <span>
                        {!isPro
                          ? isEn
                            ? 'Sync Health Connect · Pro'
                            : 'ซิงก์ Health Connect · Pro'
                          : isAndroidNativeHealthConnect
                          ? isEn
                            ? 'Sync Health Connect'
                            : 'ซิงก์ Health Connect'
                          : isEn
                          ? 'Sync Health'
                          : 'ซิงก์สุขภาพ'}
                      </span>
                    </button>
                  )}
                </div>
              </div>

              <div
                data-senior-kpi-list="true"
                className="grid grid-cols-3 gap-2.5"
              >
                <div className="rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-3.5">
                  <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                    {isEn ? 'Daily Avg' : 'เฉลี่ยต่อวัน'}
                  </div>
                  <div className="mt-1 text-lg font-mono-num font-bold tabular-nums">
                    {activityMetric === 'steps'
                      ? activityStats.avgSteps > 0
                        ? activityStats.avgSteps.toLocaleString(locale)
                        : '—'
                      : activityStats.avgWorkout > 0
                      ? `${activityStats.avgWorkout} ${isEn ? 'm' : 'น.'}`
                      : '—'}
                  </div>
                </div>
                <div className="rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-3.5">
                  <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                    {isEn ? 'Hit Target' : 'ถึงเป้า'}
                  </div>
                  <div className="mt-1 text-lg font-mono-num font-bold tabular-nums text-[#2F6B4F] dark:text-[#7AC49D]">
                    {activityMetric === 'steps'
                      ? activityStats.hitStepsDays
                      : activityStats.hitWorkoutDays}
                    /{dateKeys.length}
                  </div>
                </div>
                <div className="rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-3.5">
                  <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                    {isEn ? 'Best Day' : 'สูงสุด'}
                  </div>
                  <div className="mt-1 text-lg font-mono-num font-bold tabular-nums">
                    {activityMetric === 'steps'
                      ? activityStats.bestSteps > 0
                        ? activityStats.bestSteps.toLocaleString(locale)
                        : '—'
                      : activityStats.bestWorkout > 0
                      ? `${activityStats.bestWorkout} ${isEn ? 'm' : 'น.'}`
                      : '—'}
                  </div>
                </div>
              </div>

              <section className="rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-4">
                {(activityMetric === 'steps'
                  ? activityStats.stepsLoggedCount
                  : activityStats.workoutLoggedCount) === 0 ? (
                  <div className="py-10 text-center text-xs text-[#5E6B63] dark:text-[#98A69D]">
                    {isEn ? 'No activity data in this range.' : 'ยังไม่มีข้อมูลก้าวเดินหรือการออกกำลังกายในช่วงนี้'}
                  </div>
                ) : (
                  <div className="relative">
                    <div
                      className={`h-60 w-full ${
                        !isPro ? 'blur-[6px] pointer-events-none select-none opacity-75' : ''
                      }`}
                    >
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={activityDays.slice(-31)} margin={{ top: 10, right: 8, left: -14, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="rgba(128,128,128,0.16)" />
                          <XAxis dataKey="axisLabel" tick={{ fontSize: 11 }} />
                          <YAxis tick={{ fontSize: 11 }} />
                          <ReferenceLine
                            y={activityMetric === 'steps' ? stepsTarget : workoutTarget}
                            stroke="#2F6B4F"
                            strokeDasharray="4 4"
                            strokeOpacity={0.7}
                          />
                          <Tooltip
                            contentStyle={{ borderRadius: '12px', fontSize: '12px' }}
                            formatter={(value) => {
                              const num = Number(value ?? 0);
                              return [
                                activityMetric === 'steps'
                                  ? `${num.toLocaleString(locale)} ${isEn ? 'steps' : 'ก้าว'}`
                                  : `${num} ${isEn ? 'min' : 'นาที'}`,
                                activityMetric === 'steps' ? (isEn ? 'Steps' : 'ก้าวเดิน') : isEn ? 'Workout' : 'ออกกำลังกาย',
                              ];
                            }}
                          />
                          <Bar dataKey={activityMetric === 'steps' ? 'steps' : 'workoutMinutes'} radius={[6, 6, 0, 0]}>
                            {activityDays.slice(-31).map((entry) => (
                              <Cell
                                key={entry.date}
                                fill={(activityMetric === 'steps' ? entry.metSteps : entry.metWorkout) ? '#2F6B4F' : '#B8C6BE'}
                              />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                    {!isPro && (
                      <div className="absolute inset-0 z-10 flex items-center justify-center p-3">
                        <div className="rounded-2xl bg-[#FAF8F4]/95 dark:bg-[#15201B]/95 backdrop-blur-md border border-[#C98827]/45 shadow-lg px-4 py-3 text-center max-w-xs space-y-2">
                          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#9A5E0F] dark:text-[#F2C078]">
                            <Lock className="w-3.5 h-3.5 shrink-0" />
                            <span>{isEn ? 'Activity Chart · Pro' : 'กราฟกิจกรรม · Pro'}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => onRequestPro?.('insights')}
                            className="min-h-[36px] px-4 rounded-xl bg-[#2F6B4F] hover:bg-[#24543D] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <Crown className="w-3.5 h-3.5 shrink-0" />
                            <span>{isEn ? 'Upgrade to Pro' : 'อัปเกรดเป็น Pro'}</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </section>

              {healthDailyCards.length > 0 && (
                <section className="rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs sm:text-sm font-bold flex items-center gap-1.5">
                      <Activity className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D]" />
                      <span>
                        {isEn
                          ? 'Daily Health Records (On-Device)'
                          : 'บันทึกสุขภาพรายวัน (เฉพาะในเครื่อง)'}
                      </span>
                    </h3>
                    <span className="text-[10px] text-[#536159] dark:text-[#A6B4AB]">
                      {isEn ? 'Tap to edit or save a summary to Journal' : 'กดแก้ไขหรือสรุปบันทึกลงไดอารี่'}
                    </span>
                  </div>
                  <div className="divide-y divide-black/6 dark:divide-white/8">
                    {healthDailyCards.slice(0, 14).map((item) => {
                      const srcLabel = formatHealthSourceLabel(item.overallSource, isEn);
                      return (
                      <div
                        key={`act-hc-${item.date}`}
                        className="py-2.5 first:pt-1 last:pb-0 flex flex-wrap items-center justify-between gap-2"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs font-semibold text-[#1A2620] dark:text-white">
                              {item.axisLabel}
                            </span>
                            {item.overallSource && srcLabel && (
                              <span
                                className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[9.5px] font-semibold leading-none ${
                                  item.overallSource === 'manual'
                                    ? 'bg-amber-500/12 text-amber-800 dark:text-amber-300 border border-amber-500/25'
                                    : item.overallSource === 'demo'
                                    ? 'bg-stone-500/10 text-stone-600 dark:text-stone-300 border border-stone-400/25'
                                    : item.overallSource === 'health_connect'
                                    ? 'bg-emerald-500/12 text-[#2F6B4F] dark:text-[#7AC49D] border border-emerald-500/25'
                                    : 'bg-sky-500/12 text-sky-800 dark:text-sky-300 border border-sky-500/25'
                                }`}
                              >
                                {item.overallSource === 'manual' ? (
                                  <PenLine className="w-2.5 h-2.5 shrink-0" />
                                ) : item.overallSource === 'demo' ? null : (
                                  <RefreshCw className="w-2.5 h-2.5 shrink-0" />
                                )}
                                <span>{srcLabel}</span>
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] font-mono-num text-[#536159] dark:text-[#A6B4AB] flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            {item.steps > 0 && (
                              <span>
                                👟 {item.steps.toLocaleString(locale)} {isEn ? 'steps' : 'ก้าว'}
                              </span>
                            )}
                            {item.sleepMinutes > 0 && (
                              <span>
                                😴 {formatSleepDuration(item.sleepMinutes, isEn)}
                              </span>
                            )}
                            {item.workoutMinutes > 0 && (
                              <span>
                                🏃 {item.workoutMinutes} {isEn ? 'm' : 'นาที'}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {onOpenManualHealthEntry && (
                            <button
                              type="button"
                              onClick={() => onOpenManualHealthEntry(item.date)}
                              aria-label={isEn ? 'Edit manually' : 'แก้ไขข้อมูลเอง'}
                              title={isEn ? 'Edit manually' : 'แก้ไขข้อมูลเอง'}
                              className="min-h-[32px] min-w-[32px] px-2 rounded-xl border border-black/10 dark:border-white/15 bg-[#FAF8F4] dark:bg-white/5 text-[#536159] dark:text-[#A6B4AB] hover:border-[#2F6B4F] hover:text-[#2F6B4F] dark:hover:text-[#7AC49D] inline-flex items-center justify-center transition-colors"
                            >
                              <PenLine className="w-3 h-3 shrink-0" />
                            </button>
                          )}
                          {onSaveHealthToDiary && (
                            <button
                              type="button"
                              onClick={() => onSaveHealthToDiary(item.date)}
                              className={`min-h-[32px] px-2.5 rounded-xl text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap transition-colors ${
                                item.savedToDiary
                                  ? 'bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D] border border-[#2F6B4F]/25 hover:bg-[#2F6B4F]/20'
                                  : 'bg-[#2F6B4F] hover:bg-[#24543D] text-white'
                              }`}
                            >
                              {item.savedToDiary ? (
                                <>
                                  <Check className="w-3 h-3 shrink-0" />
                                  <span>{isEn ? 'Saved · Update' : 'บันทึกแล้ว · อัปเดต'}</span>
                                </>
                              ) : (
                                <>
                                  <BookOpen className="w-3 h-3 shrink-0" />
                                  <span>{isEn ? 'Save to Journal' : 'บันทึกลงไดอารี่'}</span>
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      </div>
                      );
                    })}
                  </div>
                </section>
              )}
            </div>
          )}

          {sourceGroup === 'presets' && activePreset === 'sleep' && (
            <div className="space-y-4">
              {(onOpenManualHealthEntry || (isHealthConnectEnabled && onSyncNativeHealthConnect)) && (
                <div className="flex flex-wrap items-center justify-end gap-1.5">
                  {onOpenManualHealthEntry && (
                    <button
                      type="button"
                      onClick={() => onOpenManualHealthEntry(todayKey)}
                      className="min-h-[34px] px-3 rounded-xl border border-black/10 dark:border-white/15 bg-white dark:bg-[#17211C] text-xs font-semibold text-[#324039] dark:text-[#D1DDD6] hover:border-[#2F6B4F] hover:text-[#2F6B4F] dark:hover:text-[#7AC49D] inline-flex items-center gap-1.5 transition-colors"
                    >
                      <PenLine className="w-3.5 h-3.5 shrink-0" />
                      <span>{isEn ? 'Log Sleep Manually' : 'กรอกเวลานอนเอง'}</span>
                    </button>
                  )}
                  {isHealthConnectEnabled && onSyncNativeHealthConnect && (
                    <button
                      type="button"
                      disabled={nativeHealthSyncBusy}
                      onClick={() => {
                        if (!isPro) {
                          onRequestPro?.('sync');
                          return;
                        }
                        void onSyncNativeHealthConnect(true);
                      }}
                      className={`min-h-[34px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60 transition-colors ${
                        !isPro
                          ? 'border-[#D99B38]/45 bg-[#FFF6E6] dark:bg-[#2B2314] text-[#9A6012] dark:text-[#F0B45A] hover:bg-[#FCEFD2] dark:hover:bg-[#352B19]'
                          : 'border-[#2F6B4F]/35 bg-white dark:bg-[#17211C] text-[#2F6B4F] dark:text-[#7AC49D]'
                      }`}
                    >
                      {!isPro ? (
                        <Lock className="w-3.5 h-3.5 shrink-0" />
                      ) : (
                        <RefreshCw className={`w-3.5 h-3.5 ${nativeHealthSyncBusy ? 'animate-spin' : ''}`} />
                      )}
                      <span>
                        {!isPro
                          ? isEn
                            ? 'Sync Health Connect · Pro'
                            : 'ซิงก์ Health Connect · Pro'
                          : isEn
                          ? 'Sync Health Connect'
                          : 'ซิงก์ Health Connect'}
                      </span>
                    </button>
                  )}
                </div>
              )}
              <div
                data-senior-kpi-list="true"
                className="grid grid-cols-3 gap-2.5"
              >
                <div className="rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-3.5">
                  <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                    {isEn ? 'Avg Sleep' : 'นอนเฉลี่ย'}
                  </div>
                  <div className="mt-1 text-base sm:text-lg font-mono-num font-bold tabular-nums">
                    {sleepStats.avgMinutes > 0
                      ? formatSleepDuration(sleepStats.avgMinutes, isEn)
                      : '—'}
                  </div>
                </div>
                <div className="rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-3.5">
                  <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                    {isEn ? `Hit ${sleepTarget}h+` : `ครบ ${sleepTarget} ชม.+`}
                  </div>
                  <div className="mt-1 text-lg font-mono-num font-bold tabular-nums text-[#2F6B4F] dark:text-[#7AC49D]">
                    {sleepStats.hitNights}/{dateKeys.length}
                  </div>
                </div>
                <div className="rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-3.5">
                  <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                    {isEn ? 'Best Night' : 'มากสุด'}
                  </div>
                  <div className="mt-1 text-base sm:text-lg font-mono-num font-bold tabular-nums">
                    {sleepStats.bestMinutes > 0
                      ? formatSleepDuration(sleepStats.bestMinutes, isEn)
                      : '—'}
                  </div>
                </div>
              </div>

              <section className="rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-4">
                {sleepStats.loggedCount === 0 ? (
                  <div className="py-10 text-center text-xs text-[#5E6B63] dark:text-[#98A69D]">
                    {isEn ? 'No sleep data in this range.' : 'ยังไม่มีข้อมูลการนอนหลับในช่วงเวลานี้'}
                  </div>
                ) : (
                  <div className="relative">
                    <div
                      className={`h-60 w-full ${
                        !isPro ? 'blur-[6px] pointer-events-none select-none opacity-75' : ''
                      }`}
                    >
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={sleepDays.slice(-31)} margin={{ top: 10, right: 8, left: -18, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="rgba(128,128,128,0.16)" />
                          <XAxis dataKey="axisLabel" tick={{ fontSize: 11 }} />
                          <YAxis domain={[0, 12]} tick={{ fontSize: 11 }} />
                          <ReferenceLine y={sleepTarget} stroke="#2F6B4F" strokeDasharray="4 4" strokeOpacity={0.7} />
                          <Tooltip
                            contentStyle={{ borderRadius: '12px', fontSize: '12px' }}
                            formatter={(value, _name, item) => {
                              const payloadMins = (
                                item as { payload?: { sleepMinutes?: number } } | undefined
                              )?.payload?.sleepMinutes;
                              const mins =
                                typeof payloadMins === 'number' && Number.isFinite(payloadMins)
                                  ? payloadMins
                                  : Math.round(Number(value ?? 0) * 60);
                              return [
                                mins > 0
                                  ? formatSleepDuration(mins, isEn)
                                  : isEn
                                  ? '0m'
                                  : '0 น.',
                                isEn ? 'Sleep' : 'การนอน',
                              ];
                            }}
                          />
                          <Bar dataKey="sleepHours" radius={[6, 6, 0, 0]}>
                            {sleepDays.slice(-31).map((entry) => (
                              <Cell key={entry.date} fill={entry.metTarget ? '#2F6B4F' : '#D4A373'} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                    {!isPro && (
                      <div className="absolute inset-0 z-10 flex items-center justify-center p-3">
                        <div className="rounded-2xl bg-[#FAF8F4]/95 dark:bg-[#15201B]/95 backdrop-blur-md border border-[#C98827]/45 shadow-lg px-4 py-3 text-center max-w-xs space-y-2">
                          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#9A5E0F] dark:text-[#F2C078]">
                            <Lock className="w-3.5 h-3.5 shrink-0" />
                            <span>{isEn ? 'Sleep Chart · Pro' : 'กราฟการนอน · Pro'}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => onRequestPro?.('insights')}
                            className="min-h-[36px] px-4 rounded-xl bg-[#2F6B4F] hover:bg-[#24543D] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <Crown className="w-3.5 h-3.5 shrink-0" />
                            <span>{isEn ? 'Upgrade to Pro' : 'อัปเกรดเป็น Pro'}</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </section>

              {healthDailyCards.filter((item) => item.sleepMinutes > 0).length > 0 && (
                <section className="rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs sm:text-sm font-bold flex items-center gap-1.5">
                      <Moon className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D]" />
                      <span>
                        {isEn
                          ? 'Daily Sleep & Health Records (On-Device)'
                          : 'บันทึกการนอนรายวัน (เฉพาะในเครื่อง)'}
                      </span>
                    </h3>
                  </div>
                  <div className="divide-y divide-black/6 dark:divide-white/8">
                    {healthDailyCards
                      .filter((item) => item.sleepMinutes > 0)
                      .slice(0, 14)
                      .map((item) => {
                        const sleepOrigin = item.sleepSource || item.overallSource;
                        const sleepSrcLabel = formatHealthSourceLabel(sleepOrigin, isEn);
                        return (
                        <div
                          key={`sleep-hc-${item.date}`}
                          className="py-2.5 first:pt-1 last:pb-0 flex flex-wrap items-center justify-between gap-2"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-xs font-semibold text-[#1A2620] dark:text-white">
                                {item.axisLabel}
                              </span>
                              {sleepOrigin && sleepSrcLabel && (
                                <span
                                  className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[9.5px] font-semibold leading-none ${
                                    sleepOrigin === 'manual'
                                      ? 'bg-amber-500/12 text-amber-800 dark:text-amber-300 border border-amber-500/25'
                                      : sleepOrigin === 'demo'
                                      ? 'bg-stone-500/10 text-stone-600 dark:text-stone-300 border border-stone-400/25'
                                      : 'bg-emerald-500/12 text-[#2F6B4F] dark:text-[#7AC49D] border border-emerald-500/25'
                                  }`}
                                >
                                  {sleepOrigin === 'manual' ? (
                                    <PenLine className="w-2.5 h-2.5 shrink-0" />
                                  ) : sleepOrigin === 'demo' ? null : (
                                    <RefreshCw className="w-2.5 h-2.5 shrink-0" />
                                  )}
                                  <span>{sleepSrcLabel}</span>
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] font-mono-num text-[#536159] dark:text-[#A6B4AB] flex flex-wrap items-center gap-x-2 gap-y-0.5">
                              <span>😴 {formatSleepDuration(item.sleepMinutes, isEn)}</span>
                              {item.steps > 0 && (
                                <span>
                                  👟 {item.steps.toLocaleString(locale)} {isEn ? 'steps' : 'ก้าว'}
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            {onOpenManualHealthEntry && (
                              <button
                                type="button"
                                onClick={() => onOpenManualHealthEntry(item.date)}
                                aria-label={isEn ? 'Edit sleep manually' : 'แก้ไขเวลานอนเอง'}
                                title={isEn ? 'Edit sleep manually' : 'แก้ไขเวลานอนเอง'}
                                className="min-h-[32px] min-w-[32px] px-2 rounded-xl border border-black/10 dark:border-white/15 bg-[#FAF8F4] dark:bg-white/5 text-[#536159] dark:text-[#A6B4AB] hover:border-[#2F6B4F] hover:text-[#2F6B4F] dark:hover:text-[#7AC49D] inline-flex items-center justify-center transition-colors"
                              >
                                <PenLine className="w-3 h-3 shrink-0" />
                              </button>
                            )}
                            {onSaveHealthToDiary && (
                              <button
                                type="button"
                                onClick={() => onSaveHealthToDiary(item.date)}
                                className={`min-h-[32px] px-2.5 rounded-xl text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap transition-colors ${
                                  item.savedToDiary
                                    ? 'bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D] border border-[#2F6B4F]/25 hover:bg-[#2F6B4F]/20'
                                    : 'bg-[#2F6B4F] hover:bg-[#24543D] text-white'
                                }`}
                              >
                                {item.savedToDiary ? (
                                  <>
                                    <Check className="w-3 h-3 shrink-0" />
                                    <span>{isEn ? 'Saved · Update' : 'บันทึกแล้ว · อัปเดต'}</span>
                                  </>
                                ) : (
                                  <>
                                    <BookOpen className="w-3 h-3 shrink-0" />
                                    <span>{isEn ? 'Save to Journal' : 'บันทึกลงไดอารี่'}</span>
                                  </>
                                )}
                              </button>
                            )}
                          </div>
                        </div>
                        );
                      })}
                  </div>
                </section>
              )}
            </div>
          )}

          {sourceGroup === 'presets' && activePreset === 'finance' && (
            <div className="space-y-4">
              <div
                data-senior-kpi-list="true"
                className="grid grid-cols-3 gap-2.5"
              >
                <div className="rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-3.5">
                  <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                    {isEn ? 'Expense' : 'รายจ่ายรวม'}
                  </div>
                  <div className="mt-1 text-base sm:text-lg font-mono-num font-bold tabular-nums text-[#C84B31] dark:text-[#F08A74]">
                    {formatMoney(financeData.totalExpense)}
                  </div>
                </div>
                <div className="rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-3.5">
                  <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                    {isEn ? 'Income' : 'รายรับรวม'}
                  </div>
                  <div className="mt-1 text-base sm:text-lg font-mono-num font-bold tabular-nums text-[#2F6B4F] dark:text-[#7AC49D]">
                    {formatMoney(financeData.totalIncome)}
                  </div>
                </div>
                <div className="rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-3.5">
                  <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                    {isEn ? 'Avg / Day' : 'จ่ายเฉลี่ย/วัน'}
                  </div>
                  <div className="mt-1 text-base sm:text-lg font-mono-num font-bold tabular-nums">
                    {formatMoney(financeData.avgDailyExpense)}
                  </div>
                </div>
              </div>

              {financeData.txCount > 0 && (
                <>
                  <section className="rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-4">
                    <div className="relative">
                      <div
                        className={`h-56 w-full ${
                          !isPro ? 'blur-[6px] pointer-events-none select-none opacity-75' : ''
                        }`}
                      >
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={financeData.dailySeries.slice(-31)} margin={{ top: 10, right: 8, left: -12, bottom: 0 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="rgba(128,128,128,0.16)" />
                            <XAxis dataKey="axisLabel" tick={{ fontSize: 11 }} />
                            <YAxis tick={{ fontSize: 11 }} />
                            <Tooltip
                              contentStyle={{ borderRadius: '12px', fontSize: '12px' }}
                              formatter={(value, name) => [
                                formatMoney(Number(value ?? 0)),
                                name === 'income' ? (isEn ? 'Income' : 'รายรับ') : isEn ? 'Expense' : 'รายจ่าย',
                              ]}
                            />
                            <Bar dataKey="income" fill="#2F6B4F" radius={[5, 5, 0, 0]} />
                            <Bar dataKey="expense" fill="#C84B31" radius={[5, 5, 0, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                      {!isPro && (
                        <div className="absolute inset-0 z-10 flex items-center justify-center p-3">
                          <div className="rounded-2xl bg-[#FAF8F4]/95 dark:bg-[#15201B]/95 backdrop-blur-md border border-[#C98827]/45 shadow-lg px-4 py-3 text-center max-w-xs space-y-2">
                            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#9A5E0F] dark:text-[#F2C078]">
                              <Lock className="w-3.5 h-3.5 shrink-0" />
                              <span>{isEn ? 'Finance Chart · Pro' : 'กราฟการเงิน · Pro'}</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => onRequestPro?.('insights')}
                              className="min-h-[36px] px-4 rounded-xl bg-[#2F6B4F] hover:bg-[#24543D] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              <Crown className="w-3.5 h-3.5 shrink-0" />
                              <span>{isEn ? 'Upgrade to Pro' : 'อัปเกรดเป็น Pro'}</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </section>

                  {financeData.categories.length > 0 && (
                    <section className="rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-4 space-y-2.5">
                      <h3 className="text-xs sm:text-sm font-bold">
                        {isEn ? 'Spending by Category' : 'สัดส่วนรายจ่ายตามหมวดหมู่'}
                      </h3>
                      {financeData.categories.map((cat) => (
                        <div key={cat.category} className="space-y-1">
                          <div className="flex items-start justify-between gap-2 text-xs">
                            <span className="font-medium leading-snug break-words min-w-0">
                              {getFinanceCategoryLabel(cat.category, state.language)}
                            </span>
                            <span className="font-mono-num tabular-nums whitespace-nowrap shrink-0 text-[#5E6B63] dark:text-[#98A69D]">
                              <strong className="text-[#1A2620] dark:text-white mr-1.5">
                                {formatMoney(cat.amount)}
                              </strong>
                              {cat.pct}%
                            </span>
                          </div>
                          <div className="h-2 rounded-full bg-black/6 dark:bg-white/10 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[#C84B31]/80 dark:bg-[#E07A5F]"
                              style={{ width: `${Math.max(3, cat.pct)}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </section>
                  )}
                </>
              )}
            </div>
          )}

          {sourceGroup === 'presets' && activePreset === 'all' && (
            <div className="space-y-3.5">
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#5E6B63] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={allSearch}
                    onChange={(e) => setAllSearch(e.target.value)}
                    placeholder={isEn ? 'Search entries, topics, tags...' : 'ค้นหาบันทึก หัวข้อ หรือแท็ก...'}
                    className="w-full min-h-[40px] pl-9 pr-3 rounded-xl border border-black/10 dark:border-white/15 bg-white dark:bg-[#17211C] text-xs sm:text-sm"
                  />
                </div>
                <div
                  data-senior-hscroll="true"
                  className="flex items-center gap-1 overflow-x-auto no-scrollbar"
                >
                  {(
                    [
                      { id: 'all', th: 'ทั้งหมด', en: 'All' },
                      { id: 'task', th: 'งาน', en: 'Tasks' },
                      { id: 'note', th: 'บันทึก', en: 'Notes' },
                      { id: 'meal', th: 'อาหาร', en: 'Meals' },
                      { id: 'event', th: 'นัดหมาย', en: 'Events' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setAllTypeFilter(f.id)}
                      className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap border ${
                        allTypeFilter === f.id
                          ? 'bg-[#2F6B4F] text-white border-[#2F6B4F]'
                          : 'bg-white dark:bg-[#17211C] border-black/10 dark:border-white/12 text-[#5E6B63]'
                      }`}
                    >
                      {isEn ? f.en : f.th}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 divide-y divide-black/6 dark:divide-white/8">
                {allEntriesFiltered.length === 0 ? (
                  <div className="p-8 text-center text-xs text-[#5E6B63] dark:text-[#98A69D]">
                    {isEn ? 'No journal entries matched.' : 'ไม่พบบันทึกในช่วงเวลาหรือคำค้นหานี้'}
                  </div>
                ) : (
                  allEntriesFiltered.map((entry) => (
                    <div key={entry.id} className="px-4 py-3 space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                        <span className="font-mono-num">
                          {formatShortDate(entry.date, isEn)}
                          {entry.time ? ` · ${entry.time}` : ''}
                          {entry.folder ? ` · ${entry.folder}` : ''}
                        </span>
                        {entry.tags && entry.tags.length > 0 && (
                          <span className="text-[#2F6B4F] dark:text-[#7AC49D] break-words">
                            {entry.tags.map((t) => `#${t}`).join(' ')}
                          </span>
                        )}
                      </div>
                      <p className="text-xs sm:text-sm break-words leading-relaxed">{entry.content}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
          </div>
        </div>
      </div>
    </div>
  );
};
