import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Bell,
  BellOff,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  Lock,
  Minus,
  PenLine,
  Plus,
  ShieldCheck,
  Sparkles,
  Sprout,
  X,
} from 'lucide-react';
import { MAX_FAMILY_GOALS, type ProPaywallReason } from '../services/proEntitlement';
import {
  DIMENSIONS,
  DIMENSION_MAP,
  FAMILY_SAMPLE_GOALS,
  HORIZON_META,
  NEGATIVE_HABIT_PRESETS,
  SAMPLE_GOALS_BY_DIMENSION,
  SISTER_AVATAR_URL,
  formatLocalDateKey,
  getCatCoatMeta,
  pickDiverseCatCoat,
  pickUniqueCatName,
  type FamilySampleGoalTemplate,
  type NegativeHabitPreset,
  type SampleGoalTemplate,
} from '../data/dimensions';
import type {
  AppLanguage,
  BudgetSettings,
  CatCoat,
  FamilyGoalFrequency,
  Goal,
  GoalFrequency,
  GoalHorizon,
  GoalReminderPeriod,
  GoalTrackingMode,
  LifeDimension,
} from '../types/journal';
import {
  GOAL_REMINDER_PERIOD_OPTIONS,
  getGoalTargetSpec,
  inferReminderPeriodFromTime,
} from '../utils/goalPeriod';
import { getLogicalTodayDate } from '../utils/logicalDate';
import {
  inferHealthConnectMetricForGoal,
  isHealthConnectMetricCompatibleWithUnit,
  isHourGoalUnit,
  isMinuteGoalUnit,
  isStepGoalUnit,
  type HealthGoalMetric,
} from '../services/weatherAndHealth';
import {
  DEFAULT_ICON_BY_DIMENSION,
  GOAL_ACCENT_PALETTE,
  GOAL_ICON_PRESETS,
  hexToRgba,
  resolveGoalAccentColor,
  resolveGoalIcon,
  suggestGoalAppearance,
} from '../utils/goalAppearance';
import { CatSvg } from './CatSvg';

interface OnboardingModalProps {
  isOpen: boolean;
  language?: AppLanguage;
  initialDimension?: LifeDimension;
  initialTemplate?: SampleGoalTemplate | null;
  isFirstTime?: boolean;
  editingGoal?: Goal | null;
  editingCatName?: string;
  editingCatUnlocked?: boolean;
  budgetSettings?: BudgetSettings;
  hasFamilyRoom?: boolean;
  defaultFamilyShared?: boolean;
  existingCatNames?: string[];
  existingCatCoats?: CatCoat[];
  existingGoals?: Goal[];
  existingFamilyGoals?: { id: string; title: string; catCoat?: CatCoat }[];
  bindToCat?: { id: string; name: string; coat: CatCoat; dimension: LifeDimension } | null;
  onSyncBudgetFromGoal?: (patch: Partial<BudgetSettings>) => void;
  onClose: () => void;
  onSaveGoal: (
    goal: Omit<Goal, 'id' | 'createdAt' | 'currentProgress'> & { catName?: string }
  ) => void;
  onUpdateGoal?: (
    goalId: string,
    patch: Partial<Omit<Goal, 'id' | 'createdAt'>> & { catName?: string }
  ) => void;
  isPro?: boolean;
  onRequestPro?: (reason: ProPaywallReason) => void;
}

const getDefaultTargetDate = (daysAhead = 30) => {
  const d = getLogicalTodayDate();
  d.setDate(d.getDate() + daysAhead);
  return formatLocalDateKey(d);
};

const PERIODIC_FREQUENCY_OPTIONS: {
  id: FamilyGoalFrequency;
  labelTh: string;
  labelEn: string;
  resetTh: string;
  resetEn: string;
}[] = [
  {
    id: 'daily',
    labelTh: 'ต่อวัน',
    labelEn: 'Per day',
    resetTh: 'ระบบจะรีเซ็ตยอดเริ่มต้นใหม่ทุกวันตามเวลาตัดรอบวันใหม่',
    resetEn: 'resets daily according to your Logical Day start time',
  },
  {
    id: 'weekly',
    labelTh: 'ต่อสัปดาห์',
    labelEn: 'Per week',
    resetTh: 'ระบบจะรีเซ็ตยอดเริ่มต้นใหม่ทุกเช้าวันจันทร์',
    resetEn: 'resets every Monday morning',
  },
  {
    id: 'monthly',
    labelTh: 'ต่อเดือน',
    labelEn: 'Per month',
    resetTh: 'ระบบจะรีเซ็ตยอดเริ่มต้นใหม่ทุกวันที่ 1 ของเดือน',
    resetEn: 'resets on the 1st of every month',
  },
];

const normalizeGoalTitleForDupCheck = (raw: string | undefined | null): string =>
  (raw || '').trim().toLowerCase().replace(/\s+/g, ' ');

function inferTemplateTrackingSetup(
  tpl: SampleGoalTemplate,
  mode: 'mini' | 'full' = 'full'
): {
  trackingMode: GoalTrackingMode;
  periodicFreq: FamilyGoalFrequency;
  periodTarget: number;
  totalTarget: number;
} {
  const mainDaily = Math.max(1, tpl.dailyTarget || Math.ceil(tpl.totalTarget / 30));
  const isMoneyCumulative =
    (tpl.unit === 'บาท' || tpl.unit === 'THB' || tpl.unit === '฿') && tpl.totalTarget >= 1000;
  if (isMoneyCumulative) {
    const targetVal =
      mode === 'mini' ? Math.max(500, Math.round(tpl.totalTarget * 0.35)) : tpl.totalTarget;
    return {
      trackingMode: 'cumulative',
      periodicFreq: 'daily',
      periodTarget:
        mode === 'mini' ? Math.max(1, tpl.miniHabitTarget || 100) : Math.max(1, tpl.dailyTarget || 100),
      totalTarget: targetVal,
    };
  }
  if (tpl.frequency === 'monthly') {
    const pTarget =
      mode === 'mini' ? Math.max(1, tpl.miniHabitTarget) : Math.max(1, Math.round(tpl.totalTarget));
    return {
      trackingMode: 'periodic',
      periodicFreq: 'monthly',
      periodTarget: pTarget,
      totalTarget: pTarget,
    };
  }
  if (tpl.frequency === 'weekly_once' || tpl.frequency === 'custom_weekly') {
    const pTarget =
      tpl.frequency === 'custom_weekly'
        ? Math.max(
            1,
            tpl.daysPerWeek *
              (mode === 'mini'
                ? Math.max(1, tpl.miniHabitTarget)
                : Math.max(1, tpl.dailyTarget || Math.round(tpl.totalTarget / Math.max(1, tpl.daysPerWeek * 4))))
          )
        : mode === 'mini'
        ? Math.max(1, tpl.miniHabitTarget)
        : Math.max(1, tpl.dailyTarget || Math.ceil(tpl.totalTarget / 4));
    return {
      trackingMode: 'periodic',
      periodicFreq: 'weekly',
      periodTarget: pTarget,
      totalTarget: mode === 'full' && tpl.totalTarget > 0 ? tpl.totalTarget : pTarget * 4,
    };
  }
  // Daily periodic goals (e.g., 10 mins/day, 8 glasses/day, 6,000 steps/day)
  // Always use the main dailyTarget unless the user explicitly switches to Gentle Start in Advanced options
  const dailyVal = mode === 'mini' ? Math.max(1, tpl.miniHabitTarget) : mainDaily;
  return {
    trackingMode: 'periodic',
    periodicFreq: 'daily',
    periodTarget: dailyVal,
    totalTarget: dailyVal * 30,
  };
}

/**
 * Clean user-typed or default unit strings so duplicated slash units
 * (e.g. "ครั้ง/ครั้ง", "วัน/วัน", "times/times") never appear.
 */
function sanitizeGoalUnit(rawUnit: string, isEn: boolean): string {
  const trimmed = rawUnit.trim().replace(/\s+/g, ' ');
  if (!trimmed) return isEn ? 'times' : 'ครั้ง';
  // Collapse exact duplicated slash units like "ครั้ง/ครั้ง" or "วัน/วัน"
  const dupMatch = trimmed.match(/^(.+?)\s*\/\s*(.+)$/);
  if (dupMatch) {
    const left = dupMatch[1].trim();
    const right = dupMatch[2].trim();
    if (left.toLowerCase() === right.toLowerCase()) {
      return left;
    }
  }
  return trimmed;
}

/**
 * Format goal target + unit + cycle naturally (e.g. "30 วัน", "8 แก้ว/วัน", "ทุกวัน")
 * avoiding awkward combinations like "30 ครั้ง/ครั้ง" or "30 วัน/วัน".
 */
function formatGoalTargetSummary(params: {
  amount: number;
  rawUnit: string;
  trackingMode: GoalTrackingMode;
  periodicFreq: FamilyGoalFrequency;
  isEn: boolean;
  numLocale: string;
  style?: 'slash' | 'word';
}): string {
  const { amount, rawUnit, trackingMode, periodicFreq, isEn, numLocale, style = 'slash' } = params;
  const cleanUnit = sanitizeGoalUnit(rawUnit, isEn);
  const formattedAmt = Math.max(1, Number(amount) || 1).toLocaleString(numLocale);

  if (trackingMode === 'cumulative') {
    return isEn ? `Total ${formattedAmt} ${cleanUnit}` : `รวม ${formattedAmt} ${cleanUnit}`;
  }

  // If unit already carries a cycle suffix (e.g. "ครั้ง/วัน", "times/day"), don't duplicate it
  if (cleanUnit.includes('/')) {
    return `${formattedAmt} ${cleanUnit}`;
  }

  const lower = cleanUnit.toLowerCase();
  const isDayUnit = cleanUnit === 'วัน' || lower === 'day' || lower === 'days';
  const isNightUnit = cleanUnit === 'คืน' || lower === 'night' || lower === 'nights';
  const isWeekUnit = cleanUnit === 'สัปดาห์' || lower === 'week' || lower === 'weeks';
  const isMonthUnit = cleanUnit === 'เดือน' || lower === 'month' || lower === 'months';

  if (periodicFreq === 'daily' && (isDayUnit || isNightUnit)) {
    if (amount === 1) {
      return isNightUnit
        ? isEn
          ? 'Every night'
          : 'ทุกคืน'
        : isEn
        ? 'Every day'
        : 'ทุกวัน';
    }
    return `${formattedAmt} ${cleanUnit}`;
  }
  if (periodicFreq === 'weekly' && isWeekUnit) {
    return `${formattedAmt} ${cleanUnit}`;
  }
  if (periodicFreq === 'monthly' && isMonthUnit) {
    return `${formattedAmt} ${cleanUnit}`;
  }

  if (style === 'word') {
    const freqWord =
      periodicFreq === 'weekly'
        ? isEn
          ? 'per week'
          : 'ต่อสัปดาห์'
        : periodicFreq === 'monthly'
        ? isEn
          ? 'per month'
          : 'ต่อเดือน'
        : isEn
        ? 'per day'
        : 'ต่อวัน';
    return `${formattedAmt} ${cleanUnit} ${freqWord}`;
  }

  const freqSlash =
    periodicFreq === 'weekly'
      ? isEn
        ? '/week'
        : '/สัปดาห์'
      : periodicFreq === 'monthly'
      ? isEn
        ? '/month'
        : '/เดือน'
      : isEn
      ? '/day'
      : '/วัน';
  return `${formattedAmt} ${cleanUnit}${freqSlash}`;
}

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  isOpen,
  language = 'th',
  initialDimension,
  initialTemplate = null,
  isFirstTime = false,
  editingGoal = null,
  editingCatName = '',
  editingCatUnlocked = false,
  budgetSettings,
  hasFamilyRoom = false,
  defaultFamilyShared = false,
  existingCatNames = [],
  existingCatCoats = [],
  existingGoals = [],
  existingFamilyGoals = [],
  bindToCat = null,
  onSyncBudgetFromGoal,
  onClose,
  onSaveGoal,
  onUpdateGoal,
  isPro = false,
  onRequestPro,
}) => {
  const isEn = language === 'en';
  const numLocale = isEn ? 'en-US' : 'th-TH';
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [isFamilyShared, setIsFamilyShared] = useState<boolean>(defaultFamilyShared);
  const [habitMode, setHabitMode] = useState<'positive' | 'negative'>('positive');
  const [selectedNegPresetId, setSelectedNegPresetId] = useState<string>(NEGATIVE_HABIT_PRESETS[0].id);
  const [habitTrigger, setHabitTrigger] = useState('');
  const [habitReplacement, setHabitReplacement] = useState('');
  const [startMode, setStartMode] = useState<'mini' | 'full'>('full');
  const [isCustomGoal, setIsCustomGoal] = useState(false);
  const [vision, setVision] = useState('');
  const [dimension, setDimension] = useState<LifeDimension>(initialDimension || 'physical');
  const [horizon, setHorizon] = useState<GoalHorizon>('month');
  const [title, setTitle] = useState('');
  const [targetDate, setTargetDate] = useState(() => getDefaultTargetDate(30));
  const [actionPlanTitle, setActionPlanTitle] = useState('');
  const [miniHabitLabel, setMiniHabitLabel] = useState('');
  const [miniHabitTarget, setMiniHabitTarget] = useState<number>(1);
  const [trackingMode, setTrackingMode] = useState<GoalTrackingMode>('periodic');
  const [periodicFreq, setPeriodicFreq] = useState<FamilyGoalFrequency>('daily');
  const [periodTarget, setPeriodTarget] = useState<number>(1);
  const [totalTarget, setTotalTarget] = useState<number>(30);
  const [unit, setUnit] = useState(() => (language === 'en' ? 'times' : 'ครั้ง'));
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null);
  const [reminderDisabled, setReminderDisabled] = useState<boolean>(false);
  const [reminderPeriods, setReminderPeriods] = useState<GoalReminderPeriod[]>(['evening']);
  const [useExactReminderTime, setUseExactReminderTime] = useState<boolean>(false);
  const [reminderTime, setReminderTime] = useState<string>('20:00');
  const [enableBudgetWithGoal, setEnableBudgetWithGoal] = useState<boolean>(false);
  const [budgetMonthlyInput, setBudgetMonthlyInput] = useState<string>(
    budgetSettings?.monthlyLimit ? String(budgetSettings.monthlyLimit) : '15000'
  );
  const [budgetWeeklyInput, setBudgetWeeklyInput] = useState<string>(
    budgetSettings?.weeklyLimit ? String(budgetSettings.weeklyLimit) : '3500'
  );
  const [budgetDailyInput, setBudgetDailyInput] = useState<string>(
    budgetSettings?.dailyLimit ? String(budgetSettings.dailyLimit) : '500'
  );
  const [catCoat, setCatCoat] = useState<CatCoat>(
    DIMENSION_MAP[initialDimension || 'physical'].defaultCatCoat
  );
  const [catName, setCatName] = useState('');
  const [accentColor, setAccentColor] = useState<string>(
    DIMENSION_MAP[initialDimension || 'physical'].accentHex
  );
  const [goalIcon, setGoalIcon] = useState<string>(
    DEFAULT_ICON_BY_DIMENSION[initialDimension || 'physical']
  );
  const [autoSuggestedTag, setAutoSuggestedTag] = useState<boolean>(false);
  const userPickedColorRef = useRef(false);
  const userPickedIconRef = useRef(false);
  const [healthConnectAutoSync, setHealthConnectAutoSync] = useState<boolean>(false);
  const [healthConnectMetric, setHealthConnectMetric] = useState<HealthGoalMetric>('workout');
  const [advancedOpen, setAdvancedOpen] = useState<boolean>(false);
  const originalEditingTitleRef = useRef<string>('');
  const [subtitleEditedByUser, setSubtitleEditedByUser] = useState<boolean>(false);
  const [subtitleClearedByUser, setSubtitleClearedByUser] = useState<boolean>(false);
  const hasSubmittedRef = useRef(false);
  const existingNamesRef = useRef(existingCatNames);
  const existingCoatsRef = useRef(existingCatCoats);
  const existingGoalsRef = useRef(existingGoals);
  const existingFamilyGoalsRef = useRef(existingFamilyGoals);
  existingNamesRef.current = existingCatNames;
  existingCoatsRef.current = existingCatCoats;
  existingGoalsRef.current = existingGoals;
  existingFamilyGoalsRef.current = existingFamilyGoals;

  const existingGoalTitleSet = useMemo(() => {
    const set = new Set<string>();
    const list = isFamilyShared
      ? existingFamilyGoals
      : existingGoals.filter((g) => !g.trackingEnded && g.id !== editingGoal?.id);
    list.forEach((g) => {
      const norm = normalizeGoalTitleForDupCheck(g.title);
      if (norm) set.add(norm);
    });
    return set;
  }, [existingGoals, existingFamilyGoals, isFamilyShared, editingGoal?.id]);

  const isSampleAlreadyAdded = (tpl: SampleGoalTemplate): boolean => {
    if (editingGoal) return false;
    const thNorm = normalizeGoalTitleForDupCheck(tpl.title);
    const enNorm = normalizeGoalTitleForDupCheck(tpl.titleEn);
    return (Boolean(thNorm) && existingGoalTitleSet.has(thNorm)) || (Boolean(enNorm) && existingGoalTitleSet.has(enNorm));
  };

  const isNegPresetAlreadyAdded = (preset: NegativeHabitPreset): boolean => {
    if (editingGoal) return false;
    const thNorm = normalizeGoalTitleForDupCheck(preset.titleTh);
    const enNorm = normalizeGoalTitleForDupCheck(preset.titleEn);
    return (Boolean(thNorm) && existingGoalTitleSet.has(thNorm)) || (Boolean(enNorm) && existingGoalTitleSet.has(enNorm));
  };

  // Reset cleanly whenever opening for a new goal OR populate when editing an existing goal
  useEffect(() => {
    if (!isOpen) return;
    hasSubmittedRef.current = false;
    setAdvancedOpen(false);
    if (editingGoal) {
      setStep(2);
      setIsFamilyShared(Boolean(editingGoal.isFamilyShared || editingGoal.linkedFamilyGoalId));
      setHabitMode(editingGoal.isNegativeHabit ? 'negative' : 'positive');
      setHabitTrigger(editingGoal.habitTrigger || '');
      setHabitReplacement(editingGoal.habitReplacement || '');
      setStartMode('full');
      setIsCustomGoal(true);
      setVision(editingGoal.vision || '');
      setDimension(editingGoal.dimension);
      setHorizon(editingGoal.horizon);
      setTitle(editingGoal.title);
      originalEditingTitleRef.current = editingGoal.title.trim();
      setSubtitleEditedByUser(false);
      setSubtitleClearedByUser(false);
      setTargetDate(editingGoal.targetDate);
      setActionPlanTitle(editingGoal.actionPlanTitle);
      setMiniHabitLabel(editingGoal.miniHabitLabel || '');
      setMiniHabitTarget(editingGoal.miniHabitTarget || Math.max(1, Math.round(editingGoal.dailyTarget * 0.25)));
      setTotalTarget(editingGoal.totalTarget);
      setUnit(editingGoal.unit);
      const mode: GoalTrackingMode = editingGoal.trackingMode === 'cumulative' ? 'cumulative' : 'periodic';
      setTrackingMode(mode);
      const editFreq: FamilyGoalFrequency =
        editingGoal.frequency === 'monthly'
          ? 'monthly'
          : editingGoal.frequency === 'weekly_once' || editingGoal.frequency === 'custom_weekly'
          ? 'weekly'
          : 'daily';
      setPeriodicFreq(editFreq);
      const resolvedPeriodTarget =
        editingGoal.periodTarget ??
        (editFreq === 'monthly'
          ? editingGoal.monthlyTarget ?? editingGoal.dailyTarget
          : editFreq === 'weekly'
          ? editingGoal.weeklyTarget ?? editingGoal.dailyTarget
          : editingGoal.dailyTarget);
      setPeriodTarget(Math.max(1, resolvedPeriodTarget || 1));
      const isDisabled = Boolean(editingGoal.reminderDisabled);
      setReminderDisabled(isDisabled);
      if (isDisabled) {
        setReminderPeriods([]);
        setUseExactReminderTime(false);
        setReminderTime('20:00');
      } else {
        const inferred = inferReminderPeriodFromTime(editingGoal.reminderTime);
        const initialPeriods: GoalReminderPeriod[] =
          Array.isArray(editingGoal.reminderPeriods) && editingGoal.reminderPeriods.length > 0
            ? editingGoal.reminderPeriods
            : inferred
            ? [inferred]
            : ['evening'];
        setReminderPeriods(initialPeriods);
        setUseExactReminderTime(Boolean(editingGoal.reminderTime));
        setReminderTime(editingGoal.reminderTime || '20:00');
      }
      setCatCoat(editingGoal.catCoat);
      setCatName(editingCatName === 'น้องแมวปริศนา' ? '' : editingCatName);
      setAccentColor(resolveGoalAccentColor(editingGoal));
      setGoalIcon(resolveGoalIcon(editingGoal));
      setAutoSuggestedTag(false);
      userPickedColorRef.current = Boolean(
        editingGoal.accentColor &&
          editingGoal.accentColor !== DIMENSION_MAP[editingGoal.dimension]?.accentHex
      );
      userPickedIconRef.current = Boolean(
        editingGoal.icon && editingGoal.icon !== DEFAULT_ICON_BY_DIMENSION[editingGoal.dimension]
      );
      const inferredEditMetric = inferHealthConnectMetricForGoal(editingGoal);
      setHealthConnectAutoSync(
        Boolean(
          editingGoal.healthConnectAutoSync &&
            inferredEditMetric &&
            isHealthConnectMetricCompatibleWithUnit(inferredEditMetric, editingGoal.unit)
        )
      );
      setHealthConnectMetric(inferredEditMetric || 'workout');
    } else {
      originalEditingTitleRef.current = '';
      setSubtitleEditedByUser(false);
      setSubtitleClearedByUser(false);
      const isFirstEver = isFirstTime || existingCoatsRef.current.length === 0;
      const dim = bindToCat?.dimension || initialTemplate?.dimension || initialDimension || 'physical';
      const activeDupSet = new Set<string>();
      const sourceList = defaultFamilyShared
        ? existingFamilyGoalsRef.current
        : existingGoalsRef.current.filter((g) => !g.trackingEnded);
      sourceList.forEach((g) => {
        const norm = normalizeGoalTitleForDupCheck(g.title);
        if (norm) activeDupSet.add(norm);
      });
      const dimSamples = defaultFamilyShared
        ? [
            ...FAMILY_SAMPLE_GOALS.filter((g) => g.dimension === dim),
            ...FAMILY_SAMPLE_GOALS.filter((g) => g.dimension !== dim),
          ].slice(0, 4)
        : SAMPLE_GOALS_BY_DIMENSION[dim] || [];
      const firstAvailableSample =
        initialTemplate ||
        dimSamples.find(
          (s) =>
            !activeDupSet.has(normalizeGoalTitleForDupCheck(s.title)) &&
            !activeDupSet.has(normalizeGoalTitleForDupCheck(s.titleEn))
        ) ||
        null;
      const canDefaultFamily =
        Boolean(defaultFamilyShared) &&
        Boolean(isPro) &&
        existingFamilyGoalsRef.current.length < MAX_FAMILY_GOALS;
      setStep(initialTemplate ? 2 : 1);
      setIsFamilyShared(canDefaultFamily);
      setHabitMode('positive');
      setSelectedNegPresetId(NEGATIVE_HABIT_PRESETS[0].id);
      setHabitTrigger('');
      setHabitReplacement('');
      setStartMode('full');
      setIsCustomGoal(!firstAvailableSample);
      setDimension(dim);
      const coatAvoidPool = canDefaultFamily
        ? existingFamilyGoalsRef.current
            .map((g) => g.catCoat)
            .filter((c): c is CatCoat => Boolean(c))
        : existingCoatsRef.current;
      setCatCoat(
        bindToCat?.coat
          ? bindToCat.coat
          : isFirstEver && !canDefaultFamily
          ? DIMENSION_MAP[dim].defaultCatCoat
          : pickDiverseCatCoat(dim, coatAvoidPool)
      );
      setVision(
        firstAvailableSample
          ? isEn
            ? firstAvailableSample.visionEn || firstAvailableSample.vision || ''
            : firstAvailableSample.vision || ''
          : ''
      );
      setHorizon(firstAvailableSample?.horizon || 'month');
      setTitle(
        firstAvailableSample
          ? isEn
            ? firstAvailableSample.titleEn || firstAvailableSample.title || ''
            : firstAvailableSample.title || ''
          : ''
      );
      setSelectedTemplateId(firstAvailableSample?.id || null);
      setTargetDate(getDefaultTargetDate(30));
      setActionPlanTitle(
        firstAvailableSample
          ? isEn
            ? firstAvailableSample.miniHabitLabelEn || firstAvailableSample.miniHabitLabel || ''
            : firstAvailableSample.miniHabitLabel || ''
          : ''
      );
      setMiniHabitLabel(
        firstAvailableSample
          ? isEn
            ? firstAvailableSample.miniHabitLabelEn || firstAvailableSample.miniHabitLabel || ''
            : firstAvailableSample.miniHabitLabel || ''
          : ''
      );
      setMiniHabitTarget(firstAvailableSample?.miniHabitTarget || 1);
      if (firstAvailableSample) {
        const setup = inferTemplateTrackingSetup(firstAvailableSample, 'full');
        setTrackingMode(setup.trackingMode);
        setPeriodicFreq(setup.periodicFreq);
        setPeriodTarget(setup.periodTarget);
        setTotalTarget(setup.totalTarget);
      } else {
        setTrackingMode('periodic');
        setPeriodicFreq('daily');
        setPeriodTarget(1);
        setTotalTarget(30);
      }
      setUnit(
        firstAvailableSample
          ? isEn
            ? firstAvailableSample.unitEn || firstAvailableSample.unit || 'times'
            : firstAvailableSample.unit || 'ครั้ง'
          : isEn
          ? 'times'
          : 'ครั้ง'
      );
      const suggestedTime = firstAvailableSample?.suggestedReminderTime || '20:00';
      const inferredPeriod = inferReminderPeriodFromTime(suggestedTime) || 'evening';
      setReminderDisabled(false);
      setReminderPeriods([inferredPeriod]);
      setUseExactReminderTime(false);
      setReminderTime(suggestedTime);
      setCatName(
        bindToCat?.name
          ? bindToCat.name
          : isFirstEver
          ? isEn
            ? 'Kaitun'
            : 'ไข่ตุ๋น'
          : pickUniqueCatName(existingNamesRef.current, language)
      );
      const inferredSampleMetric = firstAvailableSample
        ? inferHealthConnectMetricForGoal({
            dimension: firstAvailableSample.dimension,
            title: isEn
              ? firstAvailableSample.titleEn || firstAvailableSample.title
              : firstAvailableSample.title,
            unit: isEn
              ? firstAvailableSample.unitEn || firstAvailableSample.unit
              : firstAvailableSample.unit,
            actionPlanTitle: isEn
              ? firstAvailableSample.actionPlanTitleEn || firstAvailableSample.actionPlanTitle
              : firstAvailableSample.actionPlanTitle,
          })
        : null;
      const initialSampleTitle = firstAvailableSample
        ? isEn
          ? firstAvailableSample.titleEn || firstAvailableSample.title || ''
          : firstAvailableSample.title || ''
        : '';
      const initialSuggestion = suggestGoalAppearance(initialSampleTitle);
      setAccentColor(initialSuggestion?.accentColor || DIMENSION_MAP[dim].accentHex);
      setGoalIcon(initialSuggestion?.icon || DEFAULT_ICON_BY_DIMENSION[dim]);
      setAutoSuggestedTag(Boolean(initialSuggestion));
      userPickedColorRef.current = false;
      userPickedIconRef.current = false;
      setHealthConnectAutoSync(
        Boolean(
          inferredSampleMetric &&
            isHealthConnectMetricCompatibleWithUnit(
              inferredSampleMetric,
              firstAvailableSample
                ? isEn
                  ? firstAvailableSample.unitEn || firstAvailableSample.unit
                  : firstAvailableSample.unit
                : ''
            )
        )
      );
      setHealthConnectMetric(inferredSampleMetric || 'workout');
    }
  }, [isOpen, initialDimension, initialTemplate, editingGoal, editingCatName, defaultFamilyShared, language, isFirstTime, isEn, bindToCat]);

  const samplesForDim = useMemo(() => {
    if (isFamilyShared) {
      // Put templates matching the selected dimension first, followed by other popular family co-op ideas
      const matched = FAMILY_SAMPLE_GOALS.filter((g) => g.dimension === dimension);
      const others = FAMILY_SAMPLE_GOALS.filter((g) => g.dimension !== dimension);
      return [...matched, ...others].slice(0, 4);
    }
    return SAMPLE_GOALS_BY_DIMENSION[dimension] || [];
  }, [dimension, isFamilyShared]);

  const daysUntilTarget = useMemo(() => {
    const now = getLogicalTodayDate();
    const target = new Date(`${targetDate}T00:00:00`);
    const diff = Math.ceil((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    return Math.max(1, Number.isNaN(diff) ? 30 : diff);
  }, [targetDate]);

  const breakdown = useMemo(() => {
    const safeTotal = Math.max(1, Number(totalTarget) || 1);
    const safePeriod = Math.max(1, Number(periodTarget) || 1);
    const weeksUntilTarget = Math.max(1, Math.ceil(daysUntilTarget / 7));
    const monthsUntilTarget = Math.max(1, Math.ceil(daysUntilTarget / 30));

    if (trackingMode === 'cumulative') {
      const daily = Math.max(1, Math.ceil(safeTotal / daysUntilTarget));
      const weekly = Math.min(safeTotal, Math.ceil(safeTotal / weeksUntilTarget));
      const monthly = Math.min(safeTotal, Math.ceil(safeTotal / monthsUntilTarget));
      return {
        effectiveTotal: safeTotal,
        perSession: daily,
        weekly,
        monthly,
        sessionLabel: isEn ? 'Suggested pace/day' : 'เฉลี่ยต่อวัน',
      };
    }

    if (periodicFreq === 'weekly') {
      const effectiveTotal = Math.max(safePeriod, safePeriod * weeksUntilTarget);
      const monthly = safePeriod * 4;
      return {
        effectiveTotal,
        perSession: safePeriod,
        weekly: safePeriod,
        monthly,
        sessionLabel: isEn ? 'Per week' : 'ต่อสัปดาห์',
      };
    }

    if (periodicFreq === 'monthly') {
      const effectiveTotal = Math.max(safePeriod, safePeriod * monthsUntilTarget);
      return {
        effectiveTotal,
        perSession: safePeriod,
        weekly: Math.max(1, Math.ceil(safePeriod / 4)),
        monthly: safePeriod,
        sessionLabel: isEn ? 'Per month' : 'ต่อเดือน',
      };
    }

    // periodicFreq === 'daily'
    // Guard against day/night units (e.g. "30 วัน") being multiplied 30 * 30 = 900 days
    const isDayOrNightUnit = /^(วัน|days?|คืน|nights?)$/i.test(unit.trim());
    if (isDayOrNightUnit) {
      const effectiveTotal = safePeriod > 1 ? safePeriod : Math.max(1, daysUntilTarget);
      return {
        effectiveTotal,
        perSession: 1,
        weekly: Math.min(7, effectiveTotal),
        monthly: Math.min(30, effectiveTotal),
        sessionLabel: isEn ? 'Per day' : 'ต่อวัน',
      };
    }

    const effectiveTotal = Math.max(safePeriod, safePeriod * daysUntilTarget);
    return {
      effectiveTotal,
      perSession: safePeriod,
      weekly: safePeriod * 7,
      monthly: safePeriod * 30,
      sessionLabel: isEn ? 'Per day' : 'ต่อวัน',
    };
  }, [trackingMode, periodicFreq, periodTarget, totalTarget, daysUntilTarget, unit, isEn]);

  if (!isOpen) return null;

  const isEditing = Boolean(editingGoal);

  const applySampleTemplate = (tpl: SampleGoalTemplate, mode: 'mini' | 'full' = 'full') => {
    const locTitle = isEn ? tpl.titleEn || tpl.title : tpl.title;
    const locVision = isEn ? tpl.visionEn || tpl.vision : tpl.vision;
    const locUnit = isEn ? tpl.unitEn || tpl.unit : tpl.unit;
    const locMini = isEn ? tpl.miniHabitLabelEn || tpl.miniHabitLabel : tpl.miniHabitLabel;
    const locAction = isEn ? tpl.actionPlanTitleEn || tpl.actionPlanTitle : tpl.actionPlanTitle;

    setIsCustomGoal(false);
    setStartMode(mode);
    setSelectedTemplateId(tpl.id);
    setDimension(tpl.dimension);
    if (!isEditing) {
      const isFirstEver = isFirstTime || existingCoatsRef.current.length === 0;
      const coatAvoidPool = isFamilyShared
        ? existingFamilyGoalsRef.current
            .map((g) => g.catCoat)
            .filter((c): c is CatCoat => Boolean(c))
        : existingCoatsRef.current;
      setCatCoat(
        isFirstEver && !isFamilyShared
          ? DIMENSION_MAP[tpl.dimension].defaultCatCoat
          : pickDiverseCatCoat(tpl.dimension, coatAvoidPool)
      );
    }
    setTitle(locTitle);
    setVision(locVision);
    setHorizon(tpl.horizon);
    setUnit(locUnit);
    setMiniHabitLabel(locMini);
    setMiniHabitTarget(tpl.miniHabitTarget);
    setReminderTime(tpl.suggestedReminderTime);
    setTargetDate(getDefaultTargetDate(30));

    const setup = inferTemplateTrackingSetup(tpl, mode);
    setTrackingMode(setup.trackingMode);
    setPeriodicFreq(setup.periodicFreq);
    setPeriodTarget(setup.periodTarget);
    setTotalTarget(setup.totalTarget);

    const inferredMetric = inferHealthConnectMetricForGoal({
      dimension: tpl.dimension,
      title: locTitle,
      unit: locUnit,
      actionPlanTitle: locAction,
    });
    setHealthConnectAutoSync(
      Boolean(inferredMetric && isHealthConnectMetricCompatibleWithUnit(inferredMetric, locUnit))
    );
    if (inferredMetric) setHealthConnectMetric(inferredMetric);

    // Keep starter tip / hint in the optional tip box without overwriting the main target numbers
    setActionPlanTitle(locMini || locAction);

    const tplSuggestion = suggestGoalAppearance(locTitle);
    if (!userPickedColorRef.current) {
      setAccentColor(tplSuggestion?.accentColor || DIMENSION_MAP[tpl.dimension].accentHex);
    }
    if (!userPickedIconRef.current) {
      setGoalIcon(tplSuggestion?.icon || DEFAULT_ICON_BY_DIMENSION[tpl.dimension]);
    }
    setAutoSuggestedTag(Boolean(tplSuggestion && (!userPickedColorRef.current || !userPickedIconRef.current)));
  };

  const handleUnitChange = (nextUnit: string) => {
    setUnit(nextUnit);
    if (dimension !== 'physical') return;
    if (isStepGoalUnit(nextUnit)) {
      setHealthConnectMetric('steps');
      return;
    }
    if (isMinuteGoalUnit(nextUnit)) {
      setHealthConnectMetric('workout');
      return;
    }
    if (isHourGoalUnit(nextUnit) && /นอน|sleep/i.test(title)) {
      setHealthConnectMetric('sleep');
      return;
    }
    if (healthConnectAutoSync && !isHealthConnectMetricCompatibleWithUnit(healthConnectMetric, nextUnit)) {
      const nextInferred = inferHealthConnectMetricForGoal({
        dimension,
        title,
        unit: nextUnit,
        actionPlanTitle,
      });
      if (nextInferred && isHealthConnectMetricCompatibleWithUnit(nextInferred, nextUnit)) {
        setHealthConnectMetric(nextInferred);
      } else {
        setHealthConnectAutoSync(false);
      }
    }
  };

  const handleTitleChange = (nextTitle: string) => {
    setTitle(nextTitle);
    const suggestion = suggestGoalAppearance(nextTitle);
    if (suggestion) {
      let applied = false;
      if (!userPickedIconRef.current) {
        setGoalIcon(suggestion.icon);
        applied = true;
      }
      if (!userPickedColorRef.current) {
        setAccentColor(suggestion.accentColor);
        applied = true;
      }
      if (applied) {
        setAutoSuggestedTag(true);
      }
    }
  };

  const applyNegativePreset = (preset: NegativeHabitPreset) => {
    const defaultTrigger = isEn ? preset.defaultTriggersEn[0] : preset.defaultTriggersTh[0];
    const defaultReplacement = isEn
      ? preset.defaultReplacementsEn[0]
      : preset.defaultReplacementsTh[0];
    setSelectedNegPresetId(preset.id);
    setIsCustomGoal(false);
    setDimension(preset.dimension);
    setCatCoat(DIMENSION_MAP[preset.dimension].defaultCatCoat);
    setTitle(isEn ? preset.titleEn : preset.titleTh);
    setHabitTrigger(defaultTrigger);
    setHabitReplacement(defaultReplacement);
    setActionPlanTitle(defaultReplacement);
    setMiniHabitLabel(isEn ? preset.miniHabitEn : preset.miniHabitTh);
    setMiniHabitTarget(1);
    setUnit(isEn ? preset.unitEn : preset.unitTh);
    setTrackingMode('periodic');
    setPeriodicFreq('daily');
    setPeriodTarget(1);
    setTotalTarget(preset.totalDays);
    setHorizon('month');
    setTargetDate(getDefaultTargetDate(preset.totalDays));
    setReminderTime(preset.reminderTime);
    setVision(
      isEn
        ? `Trigger: ${defaultTrigger} → Replace with: ${defaultReplacement}`
        : `ตัวกระตุ้น: ${defaultTrigger} → เปลี่ยนมาทำ: ${defaultReplacement}`
    );
  };

  const handleSwitchHabitMode = (nextMode: 'positive' | 'negative') => {
    setHabitMode(nextMode);
    if (nextMode === 'negative') {
      const firstAvailNeg =
        NEGATIVE_HABIT_PRESETS.find((p) => p.id === selectedNegPresetId && !isNegPresetAlreadyAdded(p)) ||
        NEGATIVE_HABIT_PRESETS.find((p) => !isNegPresetAlreadyAdded(p));
      if (firstAvailNeg) {
        applyNegativePreset(firstAvailNeg);
      } else {
        setIsCustomGoal(true);
        setTitle('');
      }
    } else {
      const list = SAMPLE_GOALS_BY_DIMENSION[dimension] || [];
      const firstAvail = list.find((s) => !isSampleAlreadyAdded(s));
      if (firstAvail) {
        applySampleTemplate(firstAvail, 'full');
      } else {
        handleSelectCustomGoal();
      }
    }
  };

  const handleSelectCustomGoal = () => {
    const matchedSample = samplesForDim.some(
      (s) => s.id === selectedTemplateId || s.title === title || s.titleEn === title
    );
    setIsCustomGoal(true);
    setSelectedTemplateId(null);
    if (matchedSample || !isCustomGoal) {
      setTitle('');
      setVision('');
      setActionPlanTitle('');
      setMiniHabitLabel('');
      setUnit(isEn ? 'times' : 'ครั้ง');
      setTrackingMode('periodic');
      setPeriodicFreq('weekly');
      setPeriodTarget(3);
      setTotalTarget(30);
      setMiniHabitTarget(1);
      setTargetDate(getDefaultTargetDate(30));
    }
  };

  const handleDimensionPick = (dim: LifeDimension) => {
    setDimension(dim);
    if (!isEditing) {
      const isFirstEver = isFirstTime || existingCoatsRef.current.length === 0;
      const coatAvoidPool = isFamilyShared
        ? existingFamilyGoalsRef.current
            .map((g) => g.catCoat)
            .filter((c): c is CatCoat => Boolean(c))
        : existingCoatsRef.current;
      setCatCoat(
        isFirstEver && !isFamilyShared
          ? DIMENSION_MAP[dim].defaultCatCoat
          : pickDiverseCatCoat(dim, coatAvoidPool)
      );
    }
    if (!isEditing && !isCustomGoal) {
      const dimList = isFamilyShared
        ? [
            ...FAMILY_SAMPLE_GOALS.filter((g) => g.dimension === dim),
            ...FAMILY_SAMPLE_GOALS.filter((g) => g.dimension !== dim),
          ].slice(0, 4)
        : SAMPLE_GOALS_BY_DIMENSION[dim] || [];
      const firstAvail = dimList.find((s) => !isSampleAlreadyAdded(s));
      if (firstAvail) {
        applySampleTemplate(firstAvail, 'full');
      } else {
        setIsCustomGoal(true);
        setSelectedTemplateId(null);
        setTitle('');
      }
    }
  };

  const handleRollNewCatName = () => {
    setCatName(pickUniqueCatName([...existingNamesRef.current, catName], language));
  };

  const handleModeSwitch = (nextMode: 'mini' | 'full') => {
    setStartMode(nextMode);
    const matched = samplesForDim.find(
      (s) => s.id === selectedTemplateId || s.title === title || s.titleEn === title
    );
    if (matched) {
      applySampleTemplate(matched, nextMode);
    } else if (trackingMode === 'cumulative') {
      if (nextMode === 'mini') {
        setTotalTarget((prev) => Math.max(1, Math.round(prev * 0.4)));
      } else {
        setTotalTarget((prev) => Math.max(prev + 5, Math.round(prev * 1.8)));
      }
    } else if (nextMode === 'mini') {
      setPeriodTarget((prev) => Math.max(1, Math.round(prev * 0.5)));
    } else {
      setPeriodTarget((prev) => Math.max(prev + 1, Math.round(prev * 1.5)));
    }
  };

  const handleAdjustTotal = (direction: 'down' | 'up') => {
    if (trackingMode === 'periodic') {
      const isSingleUnit = unit.trim() === 'แก้ว' || unit.trim().toLowerCase() === 'glasses';
      setPeriodTarget((prev) => {
        const safe = Math.max(1, Number(prev) || 1);
        if (isSingleUnit || safe <= 30) {
          return direction === 'up' ? safe + 1 : Math.max(1, safe - 1);
        }
        if (direction === 'up') return Math.ceil(safe * 1.2);
        return Math.max(1, Math.floor(safe * 0.8));
      });
      return;
    }
    setTotalTarget((prev) => {
      const safe = Math.max(1, Number(prev) || 1);
      if (direction === 'up') return Math.max(safe + 1, Math.ceil(safe * 1.2));
      return Math.max(1, Math.min(safe - 1, Math.floor(safe * 0.8)));
    });
  };

  const handleHorizonPick = (h: GoalHorizon) => {
    setHorizon(h);
    const d = getLogicalTodayDate();
    if (h === 'day') d.setDate(d.getDate() + 1);
    else if (h === 'week') d.setDate(d.getDate() + 7);
    else if (h === 'month') d.setMonth(d.getMonth() + 1);
    else if (h === 'year') d.setFullYear(d.getFullYear() + 1);
    else d.setFullYear(d.getFullYear() + 3);
    setTargetDate(formatLocalDateKey(d));
  };

  const handleSubmit = () => {
    if (hasSubmittedRef.current) return;
    hasSubmittedRef.current = true;
    const cleanUnit = sanitizeGoalUnit(unit, isEn);
    const cleanTitle =
      title.trim() ||
      vision.trim() ||
      (isEn
        ? `${DIMENSION_MAP[dimension].labelEn} Goal`
        : `เป้าหมายด้าน${DIMENSION_MAP[dimension].labelTh}`);

    const isDayOrNightUnit = /^(วัน|days?|คืน|nights?)$/i.test(cleanUnit.trim());
    const safePeriodTarget =
      trackingMode === 'periodic' && periodicFreq === 'daily' && isDayOrNightUnit
        ? 1
        : Math.max(1, Number(periodTarget) || 1);
    const safeCumulativeTotal = Math.max(1, Number(totalTarget) || 1);
    const mappedFrequency: GoalFrequency =
      trackingMode === 'cumulative'
        ? 'daily'
        : periodicFreq === 'weekly'
        ? 'weekly_once'
        : periodicFreq === 'monthly'
        ? 'monthly'
        : 'daily';

    const formattedTargetWord = formatGoalTargetSummary({
      amount: trackingMode === 'cumulative' ? safeCumulativeTotal : safePeriodTarget,
      rawUnit: cleanUnit,
      trackingMode,
      periodicFreq,
      isEn,
      numLocale,
      style: 'word',
    });
    const freqSentence =
      trackingMode === 'cumulative'
        ? isEn
          ? `Accumulate ${safeCumulativeTotal.toLocaleString('en-US')} ${cleanUnit} in total`
          : `สะสมรวมให้ครบ ${safeCumulativeTotal.toLocaleString('th-TH')} ${cleanUnit}`
        : isEn
        ? formattedTargetWord
        : `ทำ ${formattedTargetWord}`;

    const titleRenamedWhileEditing =
      Boolean(editingGoal) &&
      originalEditingTitleRef.current.length > 0 &&
      cleanTitle.toLowerCase() !== originalEditingTitleRef.current.toLowerCase();
    const prevEditSpec = editingGoal ? getGoalTargetSpec(editingGoal) : null;
    const nextEditAmount =
      trackingMode === 'cumulative' ? safeCumulativeTotal : safePeriodTarget;
    const nextEditPeriodKind =
      trackingMode === 'cumulative'
        ? 'cumulative'
        : periodicFreq === 'weekly'
        ? 'week'
        : periodicFreq === 'monthly'
        ? 'month'
        : 'day';
    const targetOrFreqChangedWhileEditing =
      Boolean(editingGoal && prevEditSpec) &&
      (prevEditSpec!.targetAmount !== nextEditAmount ||
        prevEditSpec!.periodKind !== nextEditPeriodKind ||
        prevEditSpec!.trackingMode !== trackingMode ||
        (editingGoal!.unit || '').trim() !== cleanUnit);
    const shouldDropStaleSubtitle =
      subtitleClearedByUser ||
      ((titleRenamedWhileEditing || targetOrFreqChangedWhileEditing) && !subtitleEditedByUser);
    const effectiveActionInput = shouldDropStaleSubtitle ? '' : actionPlanTitle.trim();
    const cleanAction = effectiveActionInput || freqSentence;
    const computedMiniTarget = Math.max(
      1,
      Math.min(breakdown.perSession, miniHabitTarget || Math.round(breakdown.perSession * 0.25))
    );

    const computedVision =
      habitMode === 'negative' && (habitTrigger.trim() || habitReplacement.trim())
        ? isEn
          ? `${habitTrigger.trim() ? `Trigger: ${habitTrigger.trim()}` : ''}${
              habitTrigger.trim() && habitReplacement.trim() ? ' → ' : ''
            }${habitReplacement.trim() ? `Replace with: ${habitReplacement.trim()}` : ''}`
          : `${habitTrigger.trim() ? `ตัวกระตุ้น: ${habitTrigger.trim()}` : ''}${
              habitTrigger.trim() && habitReplacement.trim() ? ' → ' : ''
            }${habitReplacement.trim() ? `เปลี่ยนมาทำ: ${habitReplacement.trim()}` : ''}`
        : vision.trim() || undefined;

    const validatedHealthMetric =
      dimension === 'physical' &&
      healthConnectAutoSync &&
      isHealthConnectMetricCompatibleWithUnit(healthConnectMetric, cleanUnit)
        ? healthConnectMetric
        : undefined;

    const payload = {
      title: cleanTitle,
      vision: computedVision,
      dimension,
      horizon,
      targetDate,
      actionPlanTitle: cleanAction,
      unit: cleanUnit,
      trackingMode,
      periodTarget: trackingMode === 'periodic' ? safePeriodTarget : undefined,
      totalTarget: breakdown.effectiveTotal,
      frequency: mappedFrequency,
      daysPerWeek: undefined,
      yearlyTarget: horizon === 'year' || horizon === 'life' ? breakdown.effectiveTotal : undefined,
      monthlyTarget: breakdown.monthly,
      weeklyTarget: breakdown.weekly,
      dailyTarget: breakdown.perSession,
      catCoat,
      catName: catName.trim() || undefined,
      reminderDisabled,
      reminderPeriods: reminderDisabled ? [] : reminderPeriods,
      reminderTime:
        reminderDisabled || !useExactReminderTime ? undefined : reminderTime || undefined,
      miniHabitLabel: (() => {
        if (shouldDropStaleSubtitle) return '';
        const custom = miniHabitLabel.trim();
        if (custom) return custom;
        if (!effectiveActionInput) return '';
        const qtyPart = `${computedMiniTarget.toLocaleString(numLocale)} ${cleanUnit}`.trim();
        return effectiveActionInput.toLowerCase().includes(qtyPart.toLowerCase())
          ? effectiveActionInput
          : `${effectiveActionInput} ${qtyPart}`;
      })(),
      miniHabitTarget: computedMiniTarget,
      isNegativeHabit: habitMode === 'negative' ? true : undefined,
      habitTrigger: habitMode === 'negative' ? habitTrigger.trim() || undefined : undefined,
      habitReplacement: habitMode === 'negative' ? habitReplacement.trim() || undefined : undefined,
      isFamilyShared: isFamilyShared ? true : undefined,
      healthConnectAutoSync: Boolean(validatedHealthMetric),
      healthConnectMetric: validatedHealthMetric,
      accentColor,
      icon: goalIcon,
      rewardUnitLabel: isEn
        ? `Complete ${formattedTargetWord} to earn treats for your companion cat`
        : `ทำครบ ${formattedTargetWord} รับอาหารให้น้องแมวคู่ใจ`,
    };

    if (dimension === 'finance' && enableBudgetWithGoal && onSyncBudgetFromGoal) {
      const mVal = Number(budgetMonthlyInput);
      const wVal = Number(budgetWeeklyInput);
      const dVal = Number(budgetDailyInput);
      onSyncBudgetFromGoal({
        enabled: true,
        monthlyLimit: Number.isFinite(mVal) && mVal > 0 ? mVal : undefined,
        weeklyLimit: Number.isFinite(wVal) && wVal > 0 ? wVal : undefined,
        dailyLimit: Number.isFinite(dVal) && dVal > 0 ? dVal : undefined,
      });
    }

    if (editingGoal && onUpdateGoal) {
      onUpdateGoal(editingGoal.id, payload);
    } else {
      onSaveGoal(payload);
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
    >
      <div className="w-full max-w-lg bg-white dark:bg-[#17211C] rounded-t-3xl sm:rounded-3xl border border-black/8 dark:border-white/10 max-h-[92dvh] flex flex-col overflow-hidden">
        <div className="sm:hidden w-10 h-1.5 bg-black/15 dark:bg-white/20 rounded-full mx-auto mt-3" />

        {/* Header */}
        <div className="px-5 sm:px-6 pt-4 pb-3 border-b border-black/8 dark:border-white/10 flex items-center justify-between gap-3">
          <div className="flex-1 flex items-center gap-3 min-w-0">
            <img
              src={SISTER_AVATAR_URL}
              alt={isEn ? 'Saturday Sister Assistant' : 'พี่สาวผู้ช่วย Saturday Sister'}
              className="w-10 h-10 rounded-full object-cover border border-black/10 shrink-0"
            />
            <div className="flex-1 min-w-0">
              <div className="text-xs text-[#5E6B63] dark:text-[#98A69D] leading-snug">
                {isEn
                  ? `Step ${step} of 3 • ${isEditing ? 'Adjust at your own pace' : "Let's start gently"}`
                  : `ขั้นตอนที่ ${step} จาก 3 • ${isEditing ? 'ปรับเป้าหมายให้พอดีกับตัวเอง' : 'ค่อยๆ เริ่มไปด้วยกันนะ'}`}
              </div>
              <h2 id="onboarding-title" className="text-base font-semibold leading-snug">
                {isEditing
                  ? isEn
                    ? 'Edit Goal'
                    : 'ปรับระดับเป้าหมาย'
                  : isFirstTime
                  ? isEn
                    ? 'Your Gentle First Step'
                    : 'ก้าวแรกแบบสบายๆ กับ Cattery Journal'
                  : isEn
                  ? 'Create a New Goal'
                  : 'สร้างเป้าหมายใหม่แบบไม่กดดัน'}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close modal' : 'ปิดหน้าต่าง'}
            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto overscroll-contain space-y-5 flex-1">
          {/* Persistent Clear Family Co-op Mode Indicator Banner (Steps 1-3) */}
          {!isEditing && isFamilyShared && (
            <div className="rounded-2xl bg-gradient-to-r from-[#FFF7E6] to-[#F1FAF4] dark:from-[#261F13] dark:to-[#16241C] border-2 border-amber-400/60 px-3.5 py-2.5 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-bold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                  <span>🏠</span>
                  <span>
                    {isEn
                      ? 'Creating a Shared Goal'
                      : 'กำลังสร้าง "เป้าหมายร่วมกับครอบครัว"'}
                  </span>
                </div>
                <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] mt-0.5 leading-snug">
                  {hasFamilyRoom
                    ? isEn
                      ? 'Synced directly to your Shared Goals & Cat Park — not duplicated as a personal goal.'
                      : 'จะบันทึกเข้าแท็บ "เป้าหมายร่วมครอบครัว" และเชื่อมกับสวนแมวส่วนกลางทันที'
                    : isEn
                    ? 'A Family Space will be created automatically so everyone can track & cheer together.'
                    : 'ระบบจะเปิดบ้านครอบครัวให้อัตโนมัติเพื่อให้ช่วยกันอัปเดตและส่งกำลังใจได้ทันที'}
                </p>
              </div>
              {step > 1 && (
                <button
                  type="button"
                  onClick={() => setIsFamilyShared(false)}
                  className="text-[10px] font-semibold px-2 py-1 rounded-lg bg-white/80 dark:bg-white/10 border border-black/10 dark:border-white/15 text-[#5E6B63] dark:text-[#C5D1CA] hover:text-[#1A2620] whitespace-nowrap shrink-0"
                >
                  {isEn ? 'Switch to Personal' : 'เปลี่ยนเป็นส่วนตัว'}
                </button>
              )}
            </div>
          )}

          {/* STEP 1: Build a Positive Goal OR Break a Negative Habit with Guided Questions */}
          {step === 1 && (
            <div className="space-y-4">
              {/* Personal vs Family Co-op Goal Type Selector */}
              {!isEditing && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold text-[#5E6B63] dark:text-[#98A69D]">
                    {isEn ? 'Goal Type' : 'ประเภทเป้าหมาย'}
                  </div>
                  <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10">
                    <button
                      type="button"
                      onClick={() => setIsFamilyShared(false)}
                      className={`min-h-[44px] px-2 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 text-center leading-snug whitespace-normal break-words transition-colors cursor-pointer ${
                        !isFamilyShared
                          ? 'bg-white dark:bg-[#1E2B24] text-[#1A2620] dark:text-white shadow-sm border border-black/8 dark:border-white/10'
                          : 'text-[#5E6B63] dark:text-[#98A69D]'
                      }`}
                    >
                      <span aria-hidden="true" className="shrink-0">👤</span>
                      <span>{isEn ? 'Personal' : 'ส่วนตัว'}</span>
                    </button>
                    {(() => {
                      const familyQuotaFull = existingFamilyGoals.length >= MAX_FAMILY_GOALS;
                      return (
                        <button
                          type="button"
                          onClick={() => {
                            if (!isPro) {
                              onRequestPro?.('family');
                              return;
                            }
                            if (familyQuotaFull) return;
                            setIsFamilyShared(true);
                          }}
                          disabled={Boolean(isPro && familyQuotaFull)}
                          className={`min-h-[44px] px-2 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 text-center leading-snug whitespace-normal break-words transition-colors ${
                            isFamilyShared
                              ? 'bg-amber-600 text-white shadow-sm cursor-pointer'
                              : isPro && familyQuotaFull
                              ? 'text-[#5E6B63]/60 dark:text-[#98A69D]/60 opacity-65 cursor-not-allowed'
                              : 'text-[#5E6B63] dark:text-[#98A69D] cursor-pointer'
                          }`}
                        >
                          <span aria-hidden="true" className="shrink-0">🏠</span>
                          <span>
                            {isEn ? 'Family Space' : 'ส่วนรวม (บ้าน)'}
                          </span>
                          {!isPro && (
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-md bg-amber-500 text-white shrink-0">
                              PRO
                            </span>
                          )}
                          {isPro && familyQuotaFull && (
                            <span className="text-[10px] font-mono-num shrink-0">
                              ({MAX_FAMILY_GOALS}/{MAX_FAMILY_GOALS})
                            </span>
                          )}
                        </button>
                      );
                    })()}
                  </div>
                  {existingFamilyGoals.length >= MAX_FAMILY_GOALS ? (
                    <p className="text-[11px] text-amber-800 dark:text-amber-200 bg-amber-50/85 dark:bg-amber-950/30 border border-amber-400/40 rounded-xl px-3 py-2 leading-relaxed">
                      {isEn
                        ? `Quota reached (${MAX_FAMILY_GOALS}/${MAX_FAMILY_GOALS} goals) — renew a completed goal or create more in Personal Goals!`
                        : `ครบโควตา ${MAX_FAMILY_GOALS} เป้าหมายแล้ว — กดต่ออายุเป้าหมายเดิม หรือสร้างเป้าหมายส่วนตัวเพิ่มได้นะ`}
                    </p>
                  ) : (
                    isFamilyShared && (
                      <div className="rounded-xl bg-[#FFF9ED] dark:bg-[#211C13] border border-amber-400/35 px-3 py-2 text-[11px] text-[#5E6B63] dark:text-[#C5D1CA] leading-relaxed space-y-1">
                        <p>
                          {isEn
                            ? `Each Family Space has up to ${MAX_FAMILY_GOALS} shared goals total (including completed ones), regardless of how many Pro members are in the room. Once completed, tap Renew Goal to keep going together — and invited members can join and check in for free!`
                            : `แต่ละห้องครอบครัวมีเป้าหมายร่วมกันได้สูงสุด ${MAX_FAMILY_GOALS} ข้อ (นับรวมที่ทำจบแล้ว) ไม่ว่าในห้องจะมีสมาชิก Pro กี่คนก็ตาม เมื่อทำจบแล้วสามารถกด ต่ออายุเป้าหมายเดิม เพื่อลุยต่อด้วยกันได้ — ส่วนสมาชิกที่ถูกชวนเข้าร่วมและเช็กอินได้ฟรีเลย!`}
                        </p>
                        <p className="text-[10px] opacity-85">
                          {isEn
                            ? '🐾 Note: Family goal cat breeds can duplicate your personal cats.'
                            : '🐾 หมายเหตุ: สายพันธุ์น้องแมวประจำเป้าหมายครอบครัวสามารถซ้ำกับน้องแมวส่วนตัวได้นะ'}
                        </p>
                      </div>
                    )
                  )}
                </div>
              )}

              {/* Positive Goal vs Break Negative Habit Mode Switch */}
              {!isEditing && (
                <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10">
                  <button
                    type="button"
                    onClick={() => handleSwitchHabitMode('positive')}
                    className={`min-h-[44px] px-2.5 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 text-center leading-snug whitespace-normal break-words transition-colors cursor-pointer ${
                      habitMode === 'positive'
                        ? 'bg-[#2F6B4F] text-white'
                        : 'text-[#5E6B63] dark:text-[#98A69D]'
                    }`}
                  >
                    <Sprout className="w-3.5 h-3.5 shrink-0" />
                    <span>{isEn ? 'Build New Habit' : 'สร้างเป้าหมายใหม่'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSwitchHabitMode('negative')}
                    className={`min-h-[44px] px-2.5 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 text-center leading-snug whitespace-normal break-words transition-colors cursor-pointer ${
                      habitMode === 'negative'
                        ? 'bg-amber-600 text-white'
                        : 'text-[#5E6B63] dark:text-[#98A69D]'
                    }`}
                  >
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                    <span>{isEn ? 'Break Negative Habit' : 'ปรับปรุงนิสัยด้านลบ'}</span>
                  </button>
                </div>
              )}

              <div className="p-4 rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/6 dark:border-white/10">
                <p className="text-sm leading-relaxed">
                  {isEditing
                    ? isEn
                      ? '“Want to tweak what you’re focusing on or adjust the details? Take your time.”'
                      : '“อยากปรับเปลี่ยนเรื่องที่ดูแลหรือเพิ่มรายละเอียดตรงไหน บอกพี่ได้เลยนะ”'
                    : habitMode === 'negative'
                    ? isEn
                      ? '“Changing an old habit doesn’t require forcing yourself overnight. Let’s walk through 3 gentle questions together so you know what triggers it and what kind alternative to reach for.”'
                      : '“การลดนิสัยที่ทำติดมานานไม่ต้องหักดิบนะ ลองค่อยๆ ตอบคำถามชี้นำ 3 ข้อนี้กับพี่ก่อน จะได้รู้ทันตัวกระตุ้นและมีทางเลือกเบาๆ ไว้ทำแทน”'
                    : isEn
                    ? '“Which part of life would you like to care for a little more lately? Pick just one area first so it feels light.”'
                    : '“ช่วงนี้อยากลองดูแลเรื่องไหนในชีวิตให้ดีขึ้นสักนิดไหม? เลือกมาแค่เรื่องเดียวก่อนนะ จะได้ไม่เหนื่อยเกินไป”'}
                </p>
              </div>

              {habitMode === 'negative' ? (
                (() => {
                  const activeNegPreset =
                    NEGATIVE_HABIT_PRESETS.find((p) => p.id === selectedNegPresetId) ||
                    NEGATIVE_HABIT_PRESETS[0];
                  const triggers = isEn
                    ? activeNegPreset.defaultTriggersEn
                    : activeNegPreset.defaultTriggersTh;
                  const replacements = isEn
                    ? activeNegPreset.defaultReplacementsEn
                    : activeNegPreset.defaultReplacementsTh;

                  return (
                    <div className="space-y-4">
                      {/* Guiding Question 1 */}
                      <div className="space-y-2">
                        <label className="block text-xs font-semibold text-amber-800 dark:text-amber-300">
                          {isEn
                            ? '1. Which habit would you like to gently reduce or quit?'
                            : 'คำถามที่ 1 · นิสัยด้านลบไหนที่ช่วงนี้อยากค่อยๆ ลดหรือเลิก?'}
                        </label>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {NEGATIVE_HABIT_PRESETS.map((preset) => {
                            const alreadyExists = isNegPresetAlreadyAdded(preset);
                            const active = !alreadyExists && !isCustomGoal && selectedNegPresetId === preset.id;
                            return (
                              <button
                                key={preset.id}
                                type="button"
                                disabled={alreadyExists}
                                onClick={() => {
                                  if (alreadyExists) return;
                                  applyNegativePreset(preset);
                                }}
                                className={`min-h-[46px] px-3 py-2 rounded-2xl border text-left flex items-center justify-between gap-2 transition-colors ${
                                  alreadyExists
                                    ? 'bg-black/[0.03] dark:bg-white/[0.03] border-black/8 dark:border-white/10 opacity-55 cursor-not-allowed'
                                    : active
                                    ? 'bg-amber-600/12 border-amber-600 text-[#1A2620] dark:text-white cursor-pointer'
                                    : 'bg-[#FAF8F4] dark:bg-white/5 border-black/8 dark:border-white/10 hover:border-amber-500/50 cursor-pointer'
                                }`}
                              >
                                <span className="flex items-center gap-2 min-w-0">
                                  <span className="text-base shrink-0">{preset.emoji}</span>
                                  <span className="text-xs font-medium leading-snug break-words">
                                    {isEn ? preset.titleEn : preset.titleTh}
                                  </span>
                                </span>
                                {alreadyExists && (
                                  <span className="px-2 py-0.5 rounded-md bg-black/8 dark:bg-white/10 text-[10px] font-semibold text-[#5E6B63] dark:text-[#A4B3AA] whitespace-nowrap shrink-0">
                                    {isEn ? 'Already added' : 'มีเป้าหมายนี้แล้ว'}
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                        <input
                          type="text"
                          value={title}
                          onChange={(e) => {
                            setIsCustomGoal(true);
                            setTitle(e.target.value);
                          }}
                          placeholder={
                            isEn
                              ? 'Or type your own habit to break (e.g. No sugary tea after lunch)...'
                              : 'หรือพิมพ์นิสัยที่อยากปรับเองได้เลย (เช่น งดชานมไข่มุกช่วงบ่าย)...'
                          }
                          className="w-full min-h-[42px] rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                        />
                      </div>

                      {/* Guiding Question 2: Trigger */}
                      <div className="space-y-2">
                        <label className="block text-xs font-semibold text-amber-800 dark:text-amber-300">
                          {isEn
                            ? '2. What usually triggers this habit? (Know the moment)'
                            : 'คำถามที่ 2 · ปกติอะไรคือตัวกระตุ้น (Trigger) ที่ทำให้เผลอทำบ่อยที่สุด?'}
                        </label>
                        <div className="flex flex-wrap gap-1.5">
                          {triggers.map((tr) => {
                            const active = habitTrigger === tr;
                            return (
                              <button
                                key={tr}
                                type="button"
                                onClick={() => setHabitTrigger(tr)}
                                className={`min-h-[32px] px-2.5 py-1 rounded-xl text-[11px] border text-left transition-colors ${
                                  active
                                    ? 'bg-amber-600 text-white border-amber-600'
                                    : 'bg-[#FAF8F4] dark:bg-white/5 border-black/10 dark:border-white/12'
                                }`}
                              >
                                {tr}
                              </button>
                            );
                          })}
                        </div>
                        <input
                          type="text"
                          value={habitTrigger}
                          onChange={(e) => setHabitTrigger(e.target.value)}
                          placeholder={
                            isEn
                              ? 'When does the urge happen? (e.g. stressed at 3 PM, bored in bed)...'
                              : 'พิมพ์ตัวกระตุ้นของคุณ (เช่น เครียดช่วงบ่าย 3, เบื่อๆ ก่อนนอน)...'
                          }
                          className="w-full min-h-[40px] rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-3.5 text-xs focus:outline-none focus:ring-2 focus:ring-amber-500"
                        />
                      </div>

                      {/* Guiding Question 3: Replacement Action */}
                      <div className="space-y-2">
                        <label className="block text-xs font-semibold text-[#2F6B4F] dark:text-[#7AC49D]">
                          {isEn
                            ? '3. When that urge shows up, what kinder habit will you do instead?'
                            : 'คำถามที่ 3 · ถ้าเผลออยากทำขึ้นมา จะลองเปลี่ยนไปทำอะไรแทนดี?'}
                        </label>
                        <div className="flex flex-wrap gap-1.5">
                          {replacements.map((rep) => {
                            const active = habitReplacement === rep;
                            return (
                              <button
                                key={rep}
                                type="button"
                                onClick={() => {
                                  setHabitReplacement(rep);
                                  setActionPlanTitle(rep);
                                }}
                                className={`min-h-[32px] px-2.5 py-1 rounded-xl text-[11px] border text-left transition-colors ${
                                  active
                                    ? 'bg-[#2F6B4F] text-white border-[#2F6B4F]'
                                    : 'bg-[#FAF8F4] dark:bg-white/5 border-black/10 dark:border-white/12'
                                }`}
                              >
                                {rep}
                              </button>
                            );
                          })}
                        </div>
                        <input
                          type="text"
                          value={habitReplacement}
                          onChange={(e) => {
                            setHabitReplacement(e.target.value);
                            setActionPlanTitle(e.target.value);
                          }}
                          placeholder={
                            isEn
                              ? 'Your easy replacement plan (e.g. drink cold water or read 5 pages)...'
                              : 'สิ่งที่อยากทำแทน (เช่น ดื่มน้ำเย็นหรือวางมือถือไว้นอกเตียง)...'
                          }
                          className="w-full min-h-[40px] rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-3.5 text-xs focus:outline-none focus:ring-2 focus:ring-[#2F6B4F]"
                        />
                      </div>

                      {/* Summary preview of If-Then implementation plan */}
                      {(habitTrigger || habitReplacement) && (
                        <div className="rounded-2xl bg-[#2F6B4F]/8 dark:bg-[#2F6B4F]/15 border border-[#2F6B4F]/25 p-3 text-xs space-y-1">
                          <div className="font-semibold text-[#2F6B4F] dark:text-[#7AC49D]">
                            {isEn ? 'Your Gentle If-Then Plan' : 'แผนรับมือเบาๆ ของคุณ'}
                          </div>
                          <p className="text-[#1A2620] dark:text-[#EDF2EE] leading-relaxed">
                            {isEn ? 'When ' : 'ถ้าเกิด '}
                            <strong>{habitTrigger || '...'}</strong>
                            {isEn ? ' → I will ' : ' → ฉันจะลอง '}
                            <strong>{habitReplacement || '...'}</strong>
                          </p>
                        </div>
                      )}
                    </div>
                  );
                })()
              ) : (
                <>
                  <div>
                    <label className="block text-sm font-medium mb-2">
                      {isEn ? 'Choose 1 life area to focus on' : 'เลือก 1 เรื่องที่อยากค่อยๆ ดูแลก่อน'}
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {DIMENSIONS.map((d) => {
                        const active = dimension === d.id;
                        return (
                          <button
                            key={d.id}
                            type="button"
                            onClick={() => handleDimensionPick(d.id)}
                            className={`min-h-[56px] min-w-0 px-2.5 sm:px-3 py-2.5 rounded-2xl text-left border transition-colors cursor-pointer ${
                              active
                                ? 'bg-[#2F6B4F] text-white border-[#2F6B4F]'
                                : 'bg-[#FAF8F4] dark:bg-white/5 border-black/8 dark:border-white/10 hover:border-black/20'
                            }`}
                          >
                            <div
                              data-no-elderly-wrap="true"
                              className="flex items-start gap-1.5 min-w-0"
                            >
                              <span
                                className="w-2 h-2 rounded-full shrink-0 mt-1.5"
                                style={{ backgroundColor: active ? '#FFFFFF' : d.accentHex }}
                              />
                              <span className="text-sm font-semibold leading-snug whitespace-normal break-words min-w-0 flex-1">
                                {isEn ? d.labelEn : d.labelTh}
                              </span>
                            </div>
                            <div
                              className={`text-[11px] leading-snug whitespace-normal break-words mt-0.5 ${
                                active ? 'text-white/85' : 'text-[#5E6B63] dark:text-[#98A69D]'
                              }`}
                            >
                              {isEn ? d.descriptionEn : d.descriptionTh}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

              {/* Sample Goals & Action Plans for Selected Dimension or Family Co-op */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-[#2F6B4F] dark:text-[#7AC49D] flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>
                      {isFamilyShared
                        ? isEn
                          ? 'Recommended Shared Goals'
                          : 'ตัวอย่างเป้าหมายร่วมกันของครอบครัว'
                        : isEn
                        ? `Sample Goals · ${DIMENSION_MAP[dimension].labelEn}`
                        : `ตัวอย่างเป้าหมายและแผนปฏิบัติ ด้าน${DIMENSION_MAP[dimension].labelTh}`}
                    </span>
                  </label>
                  <span className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                    {isEn ? 'Tap to apply' : 'แตะเพื่อเลือกใช้ทันที'}
                  </span>
                </div>
                <div className="space-y-2">
                  {samplesForDim.map((tpl) => {
                    const famTpl = tpl as Partial<FamilySampleGoalTemplate>;
                    const displayTitle = isEn ? tpl.titleEn || tpl.title : tpl.title;
                    const displayMini = isEn
                      ? tpl.miniHabitLabelEn || tpl.miniHabitLabel
                      : tpl.miniHabitLabel;
                    const alreadyExists = isSampleAlreadyAdded(tpl);
                    const selected =
                      !alreadyExists &&
                      !isCustomGoal &&
                      (selectedTemplateId === tpl.id ||
                        title === tpl.title ||
                        title === tpl.titleEn);
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        disabled={alreadyExists}
                        onClick={() => {
                          if (alreadyExists) return;
                          if (isFamilyShared && tpl.dimension !== dimension) {
                            setDimension(tpl.dimension);
                          }
                          applySampleTemplate(tpl, 'full');
                        }}
                        className={`w-full text-left p-3.5 rounded-2xl border transition-colors ${
                          alreadyExists
                            ? 'bg-black/[0.03] dark:bg-white/[0.03] border-black/8 dark:border-white/10 opacity-55 cursor-not-allowed'
                            : selected
                            ? isFamilyShared
                              ? 'bg-amber-500/12 border-amber-500 cursor-pointer'
                              : 'bg-[#2F6B4F]/10 border-[#2F6B4F] cursor-pointer'
                            : 'bg-[#FAF8F4] dark:bg-white/5 border-black/8 dark:border-white/10 hover:border-[#2F6B4F]/50 cursor-pointer'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex-1 min-w-0 text-sm font-semibold leading-snug break-words flex items-center gap-1.5">
                            {famTpl.emoji && <span aria-hidden="true">{famTpl.emoji}</span>}
                            <span>{displayTitle}</span>
                          </div>
                          {alreadyExists ? (
                            <span className="px-2 py-0.5 rounded-md bg-black/8 dark:bg-white/12 text-[11px] font-semibold text-[#5E6B63] dark:text-[#A4B3AA] whitespace-nowrap shrink-0">
                              {isEn ? 'Already added' : 'มีเป้าหมายนี้แล้ว'}
                            </span>
                          ) : (
                            selected && (
                              <Check className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0 mt-0.5" />
                            )
                          )}
                        </div>
                        <div className="text-xs text-[#5E6B63] dark:text-[#98A69D] mt-1 leading-relaxed whitespace-normal break-words">
                          {isEn
                            ? `Starter tip: ${displayMini}`
                            : `เคล็ดลับเริ่มต้น: ${displayMini}`}
                        </div>
                      </button>
                    );
                  })}

                  {/* Explicit "Other / Custom Goal" option */}
                  <div
                    className={`rounded-2xl border transition-colors ${
                      isCustomGoal
                        ? 'bg-[#2F6B4F]/10 border-[#2F6B4F]'
                        : 'bg-[#FAF8F4] dark:bg-white/5 border-dashed border-black/20 dark:border-white/20 hover:border-[#2F6B4F]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={handleSelectCustomGoal}
                      className="w-full text-left p-3.5 flex items-start justify-between gap-2"
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-xl bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D] flex items-center justify-center shrink-0 mt-0.5">
                          <PenLine className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold leading-snug">
                            {isEn ? 'Other (Set your own goal)' : 'อื่นๆ (ตั้งเป้าหมายด้วยตัวเอง)'}
                          </div>
                          <div className="text-xs text-[#5E6B63] dark:text-[#98A69D] mt-0.5">
                            {isEn
                              ? 'Write your own goal title, unit, frequency, and action plan freely'
                              : 'กำหนดชื่อเป้าหมาย หน่วยนับ ความถี่ และแผนปฏิบัติเองได้อิสระ'}
                          </div>
                        </div>
                      </div>
                      {isCustomGoal && (
                        <Check className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0 mt-1" />
                      )}
                    </button>

                    {isCustomGoal && (
                      <div className="px-3.5 pb-3.5 pt-0.5">
                        <input
                          type="text"
                          value={title}
                          onChange={(e) => handleTitleChange(e.target.value)}
                          placeholder={
                            isFamilyShared
                              ? isEn
                                ? 'e.g. Save ฿50,000 for Japan trip, Exercise together 30 mins...'
                                : 'พิมพ์เป้าหมายร่วมครอบครัว เช่น ออกกำลังกายด้วยกัน 30 นาที, เก็บเงินเที่ยว 50,000 บาท...'
                              : isEn
                              ? 'Type your custom goal here (e.g. Learn Japanese 10 min/day)...'
                              : 'พิมพ์ชื่อเป้าหมายของคุณได้เลย (เช่น ฝึกภาษาญี่ปุ่นวันละ 10 นาที)...'
                          }
                          className="w-full min-h-[42px] rounded-xl border border-[#2F6B4F]/35 bg-white dark:bg-[#101714] px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#2F6B4F]"
                        />
                      </div>
                    )}
                  </div>
                </div>
              </div>
                </>
              )}
            </div>
          )}

          {/* STEP 2: Focused Primary Goal Title + Target Number/Unit/Frequency + Collapsible Advanced Options */}
          {step === 2 && (
            <div className="space-y-4">
              {/* Primary Focus 1: Goal Title */}
              <div>
                <label className="block text-xs font-semibold mb-1.5 text-[#1A2620] dark:text-[#EDF2EE]">
                  {isEn ? 'Goal Title' : 'ชื่อเป้าหมายของคุณ'}
                </label>
                <div className="flex items-center gap-2">
                  <span
                    className="w-11 h-11 rounded-2xl flex items-center justify-center text-xl shrink-0 border-2 border-dashed transition-colors"
                    style={{
                      backgroundColor: hexToRgba(accentColor, 0.14),
                      borderColor: hexToRgba(accentColor, 0.55),
                    }}
                    aria-hidden="true"
                  >
                    {goalIcon}
                  </span>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => handleTitleChange(e.target.value)}
                    placeholder={
                      isEn
                        ? 'e.g. Stay hydrated with 8 glasses of water daily'
                        : 'เช่น ดื่มน้ำให้สดชื่นครบวันละ 8 แก้ว'
                    }
                    className="flex-1 min-w-0 min-h-[46px] rounded-2xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-4 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#2F6B4F]"
                  />
                </div>
                {(() => {
                  const existingSub = (miniHabitLabel.trim() || actionPlanTitle.trim());
                  const hasTitleChanged =
                    isEditing &&
                    originalEditingTitleRef.current.length > 0 &&
                    title.trim().toLowerCase() !== originalEditingTitleRef.current.toLowerCase();
                  if (!isEditing || !existingSub || subtitleEditedByUser || subtitleClearedByUser) {
                    return null;
                  }
                  return (
                    <div
                      className={`mt-2 rounded-2xl border px-3 py-2.5 text-xs space-y-2 ${
                        hasTitleChanged
                          ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-300/70 dark:border-amber-500/35 text-amber-900 dark:text-amber-100'
                          : 'bg-[#FAF8F4] dark:bg-white/[0.04] border-black/8 dark:border-white/10 text-[#4A5750] dark:text-[#B8C6BE]'
                      }`}
                    >
                      <div className="leading-relaxed break-words">
                        <span className="font-semibold">
                          {hasTitleChanged
                            ? isEn
                              ? 'Previous subtitle may not match your new title: '
                              : 'ข้อความย่อยเดิมอาจไม่ตรงกับชื่อเป้าหมายใหม่: '
                            : isEn
                            ? 'Current subtitle / mini-habit: '
                            : 'ข้อความย่อย / ตัวช่วยเริ่มต้นเดิม: '}
                        </span>
                        <span>“{existingSub}”</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setActionPlanTitle('');
                            setMiniHabitLabel('');
                            setSubtitleClearedByUser(true);
                          }}
                          className="min-h-[32px] px-2.5 rounded-xl text-[11px] font-semibold bg-white dark:bg-[#101714] border border-black/12 dark:border-white/15 text-rose-700 dark:text-rose-300 hover:border-rose-400 cursor-pointer"
                        >
                          {isEn ? 'Clear old subtitle' : 'ล้างข้อความเดิม'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setActionPlanTitle(existingSub);
                            setAdvancedOpen(true);
                          }}
                          className="min-h-[32px] px-2.5 rounded-xl text-[11px] font-semibold bg-white dark:bg-[#101714] border border-black/12 dark:border-white/15 text-[#2F6B4F] dark:text-[#7AC49D] hover:border-[#2F6B4F] cursor-pointer"
                        >
                          {isEn ? 'Edit subtitle' : 'แก้ไขข้อความ'}
                        </button>
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Goal Accent Color & Emoji Icon Picker (with Smart Suggestion) */}
              <div className="rounded-2xl bg-[#FAF8F4] dark:bg-white/[0.04] border border-black/8 dark:border-white/10 p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#1A2620] dark:text-[#EDF2EE]">
                    {isEn ? 'Goal Color & Icon' : 'สีและไอคอนประจำเป้าหมาย'}
                  </span>
                  {autoSuggestedTag && (
                    <span
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold"
                      style={{
                        backgroundColor: hexToRgba(accentColor, 0.14),
                        color: accentColor,
                      }}
                    >
                      <Sparkles className="w-3 h-3 shrink-0" />
                      <span>{isEn ? 'Smart suggestion' : 'แนะนำอัตโนมัติ'}</span>
                    </span>
                  )}
                </div>

                {/* Color Swatches */}
                <div className="flex flex-wrap items-center gap-2">
                  {GOAL_ACCENT_PALETTE.map((swatch) => {
                    const active = accentColor.toLowerCase() === swatch.hex.toLowerCase();
                    return (
                      <button
                        key={swatch.id}
                        type="button"
                        onClick={() => {
                          userPickedColorRef.current = true;
                          setAccentColor(swatch.hex);
                          setAutoSuggestedTag(false);
                        }}
                        title={isEn ? swatch.labelEn : swatch.labelTh}
                        aria-label={isEn ? `Color ${swatch.labelEn}` : `สี${swatch.labelTh}`}
                        aria-pressed={active}
                        className={`w-7 h-7 rounded-full flex items-center justify-center transition-transform cursor-pointer ${
                          active
                            ? 'scale-110 ring-2 ring-offset-2 ring-black/35 dark:ring-white/60 dark:ring-offset-[#17211C]'
                            : 'hover:scale-105 opacity-85 hover:opacity-100'
                        }`}
                        style={{ backgroundColor: swatch.hex }}
                      >
                        {active && <Check className="w-3.5 h-3.5 text-white" strokeWidth={3} />}
                      </button>
                    );
                  })}
                </div>

                {/* Icon / Emoji Picker */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {GOAL_ICON_PRESETS.map((emoji) => {
                    const active = goalIcon === emoji;
                    return (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => {
                          userPickedIconRef.current = true;
                          setGoalIcon(emoji);
                          setAutoSuggestedTag(false);
                        }}
                        aria-label={isEn ? `Select icon ${emoji}` : `เลือกไอคอน ${emoji}`}
                        aria-pressed={active}
                        className={`w-9 h-9 rounded-xl text-base flex items-center justify-center border transition-all cursor-pointer ${
                          active
                            ? 'scale-105 shadow-2xs'
                            : 'bg-white dark:bg-[#17211C] border-black/8 dark:border-white/10 hover:border-black/25 dark:hover:border-white/25'
                        }`}
                        style={
                          active
                            ? {
                                backgroundColor: hexToRgba(accentColor, 0.16),
                                borderColor: accentColor,
                              }
                            : undefined
                        }
                      >
                        <span aria-hidden="true">{emoji}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Primary Focus 2: Target Number + Unit */}
              <div className="grid grid-cols-12 gap-2.5">
                <div className="col-span-7 min-w-0">
                  <label className="block text-xs font-semibold mb-1.5 text-[#1A2620] dark:text-[#EDF2EE]">
                    {trackingMode === 'cumulative'
                      ? isEn
                        ? 'Total Target'
                        : 'ตัวเลขเป้าหมายรวม'
                      : isEn
                      ? 'Target Amount'
                      : 'ตัวเลขเป้าหมาย'}
                  </label>
                  <div data-no-elderly-wrap="true" className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleAdjustTotal('down')}
                      aria-label={isEn ? 'Decrease target' : 'ลดเป้าหมายลง'}
                      className="min-h-[46px] min-w-[42px] rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-white/5 flex items-center justify-center hover:border-[#2F6B4F] shrink-0 cursor-pointer"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <input
                      type="number"
                      min={1}
                      value={trackingMode === 'cumulative' ? totalTarget : periodTarget}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        if (trackingMode === 'cumulative') setTotalTarget(val);
                        else setPeriodTarget(val);
                      }}
                      className="w-full min-w-0 min-h-[46px] rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-2.5 text-base font-bold font-mono-num text-center"
                    />
                    <button
                      type="button"
                      onClick={() => handleAdjustTotal('up')}
                      aria-label={isEn ? 'Increase target' : 'เพิ่มเป้าหมายขึ้น'}
                      className="min-h-[46px] min-w-[42px] rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-white/5 flex items-center justify-center hover:border-[#2F6B4F] shrink-0 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="col-span-5 min-w-0">
                  <label className="block text-xs font-semibold mb-1.5 text-[#1A2620] dark:text-[#EDF2EE]">
                    {isEn ? 'Unit' : 'หน่วย'}
                  </label>
                  <input
                    type="text"
                    value={unit}
                    onChange={(e) => handleUnitChange(e.target.value)}
                    placeholder={
                      trackingMode === 'cumulative'
                        ? isEn
                          ? 'THB / pages'
                          : 'บาท / หน้า'
                        : isEn
                        ? 'glasses / min'
                        : 'แก้ว / ครั้ง / นาที'
                    }
                    className="w-full min-w-0 min-h-[46px] rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-3 text-sm"
                  />
                </div>
              </div>

              {/* Primary Focus 3: Cycle Frequency (Periodic Mode) */}
              {trackingMode === 'periodic' && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#1A2620] dark:text-[#EDF2EE]">
                    {isEn ? 'Frequency' : 'รอบความถี่'}
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {PERIODIC_FREQUENCY_OPTIONS.map((opt) => {
                      const active = periodicFreq === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setPeriodicFreq(opt.id)}
                          className={`min-h-[44px] px-2 py-2 rounded-2xl border text-center text-xs font-semibold leading-snug whitespace-normal break-words transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#2F6B4F] text-white border-[#2F6B4F] shadow-xs'
                              : 'bg-[#FAF8F4] dark:bg-white/5 border-black/10 dark:border-white/12 hover:border-[#2F6B4F]/50'
                          }`}
                        >
                          {isEn ? opt.labelEn : opt.labelTh}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Compact Real-time Goal Summary (Main Goal Target Only) */}
              {(() => {
                const safeTotalVal = Math.max(1, Number(totalTarget) || 1);
                const safePeriodVal = Math.max(1, Number(periodTarget) || 1);
                const isDayUnit = /^(วัน|days?|คืน|nights?)$/i.test(unit.trim());
                const summaryAmount =
                  trackingMode === 'cumulative'
                    ? safeTotalVal
                    : periodicFreq === 'daily' && isDayUnit
                    ? 1
                    : safePeriodVal;
                const step2SummaryLabel = formatGoalTargetSummary({
                  amount: summaryAmount,
                  rawUnit: unit,
                  trackingMode,
                  periodicFreq,
                  isEn,
                  numLocale,
                  style: 'word',
                });
                const prevEditSpec = editingGoal ? getGoalTargetSpec(editingGoal) : null;
                const nextEditPeriodKind =
                  trackingMode === 'cumulative'
                    ? 'cumulative'
                    : periodicFreq === 'weekly'
                    ? 'week'
                    : periodicFreq === 'monthly'
                    ? 'month'
                    : 'day';
                const hasTargetOrFreqEdit =
                  Boolean(editingGoal && prevEditSpec) &&
                  (prevEditSpec!.targetAmount !== summaryAmount ||
                    prevEditSpec!.periodKind !== nextEditPeriodKind ||
                    prevEditSpec!.trackingMode !== trackingMode);
                return (
                  <div className="rounded-2xl bg-[#EEF6F0] dark:bg-[#14261C] border border-[#2F6B4F]/25 p-3.5 space-y-1.5">
                    <div className="text-xs sm:text-sm font-semibold text-[#1D543B] dark:text-[#86D1A9] leading-relaxed whitespace-normal break-words">
                      {trackingMode === 'cumulative'
                        ? isEn
                          ? `Goal: ${step2SummaryLabel}`
                          : `เป้าหมายหลัก: สะสม${step2SummaryLabel}`
                        : periodicFreq === 'daily' && isDayUnit && safePeriodVal > 1
                        ? isEn
                          ? `Goal: 1 ${unit.trim()}/day (${safePeriodVal.toLocaleString(numLocale)} ${unit.trim()} total)`
                          : `เป้าหมายหลัก: วันละ 1 ${unit.trim()} (รวมครบ ${safePeriodVal.toLocaleString(numLocale)} ${unit.trim()})`
                        : isEn
                        ? `Goal: ${step2SummaryLabel}`
                        : `เป้าหมายหลัก: ${step2SummaryLabel}`}
                    </div>
                    {hasTargetOrFreqEdit && (
                      <div className="text-[11px] text-[#2F6B4F] dark:text-[#86D1A9] leading-snug whitespace-normal break-words">
                        {isEn
                          ? 'Applies from today onward — past completed days stay preserved.'
                          : 'เริ่มใช้เป้าหมายใหม่ตั้งแต่วันนี้เป็นต้นไป สถิติวันที่ทำครบในอดีตจะยังคงอยู่เหมือนเดิม'}
                      </div>
                    )}
                    {trackingMode === 'periodic' && (periodicFreq === 'weekly' || periodicFreq === 'monthly') && (
                      <div className="text-[11px] text-[#2F6B4F]/90 dark:text-[#7AC49D]/90 leading-snug whitespace-normal break-words">
                        {isEn
                          ? periodicFreq === 'monthly'
                            ? 'Monthly goals earn extra cat food & Bond Point bonuses per check-in.'
                            : 'Weekly goals earn higher cat food & Bond Point bonuses per check-in.'
                          : periodicFreq === 'monthly'
                          ? 'เป้าหมายรายเดือนได้รับโบนัสอาหารแมวและแต้มความผูกพันต่อครั้งสูงเป็นพิเศษ'
                          : 'เป้าหมายรายสัปดาห์ได้รับโบนัสอาหารแมวและแต้มความผูกพันต่อครั้งสูงกว่าเป้าหมายรายวัน'}
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Collapsible Advanced Goal Customization Panel (Collapsed by Default) */}
              <div className="rounded-2xl border border-black/10 dark:border-white/12 bg-[#FAF8F4] dark:bg-white/[0.04] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setAdvancedOpen((prev) => !prev)}
                  aria-expanded={advancedOpen}
                  className="w-full min-h-[48px] px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-black/[0.03] dark:hover:bg-white/[0.04] transition-colors cursor-pointer"
                >
                  <div
                    data-no-elderly-wrap="true"
                    className="flex items-center gap-2 min-w-0 flex-1"
                  >
                    {advancedOpen ? (
                      <ChevronDown className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                    )}
                    <span className="text-xs sm:text-sm font-semibold text-[#1A2620] dark:text-[#EDF2EE] leading-snug whitespace-normal break-words">
                      {isEn ? 'Customize Goal Options' : 'ปรับแต่งเป้าหมายเพิ่มเติม'}
                    </span>
                  </div>
                  <span className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] shrink-0 whitespace-nowrap">
                    {trackingMode === 'cumulative'
                      ? isEn
                        ? 'Cumulative'
                        : 'สะสมยอด'
                      : isEn
                      ? HORIZON_META[horizon].shortEn
                      : HORIZON_META[horizon].shortTh}
                  </span>
                </button>

                {advancedOpen && (
                  <div className="px-4 pb-4 pt-2 border-t border-black/8 dark:border-white/10 space-y-4">
                    {/* Optional Mini-Habit / Reminder Cue (Not counted toward main goal total) */}
                    <div>
                      <label className="block text-xs font-semibold mb-1 text-[#1A2620] dark:text-[#EDF2EE] whitespace-normal break-words">
                        {isEn
                          ? 'Mini-Habit / Reminder Cue (not counted toward goal total)'
                          : 'ก้าวเล็กๆ / ตัวช่วยเตือนใจ (ไม่นับรวมในยอดเป้าหมาย)'}
                      </label>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={actionPlanTitle}
                          onChange={(e) => {
                            const val = e.target.value;
                            setActionPlanTitle(val);
                            setMiniHabitLabel(val);
                            setSubtitleEditedByUser(true);
                            setSubtitleClearedByUser(val.trim().length === 0);
                          }}
                          placeholder={
                            isEn
                              ? 'e.g. Keep a water bottle nearby or start with 1 gentle step'
                              : 'เช่น วางขวดน้ำไว้ใกล้ตัว หรือเริ่มทำเบาๆ แค่ 1 ก้าว'
                          }
                          className="flex-1 min-w-0 min-h-[44px] rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#2F6B4F]"
                        />
                        {actionPlanTitle.trim() && (
                          <button
                            type="button"
                            onClick={() => {
                              setActionPlanTitle('');
                              setMiniHabitLabel('');
                              setSubtitleEditedByUser(true);
                              setSubtitleClearedByUser(true);
                            }}
                            aria-label={isEn ? 'Clear reminder cue' : 'ล้างตัวช่วยเตือนใจ'}
                            title={isEn ? 'Clear reminder cue' : 'ล้างตัวช่วยเตือนใจ'}
                            className="min-h-[44px] min-w-[40px] rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] flex items-center justify-center text-[#5E6B63] hover:text-rose-600 shrink-0 cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                      <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] mt-1 leading-relaxed whitespace-normal break-words">
                        {isEn
                          ? 'Shown only as a gentle cue inside Goal Details and Reminder Notifications — never alters your main goal tracking.'
                          : 'แสดงเป็นคำแนะนำในหน้ารายละเอียดเป้าหมายและข้อความแจ้งเตือนเท่านั้น โดยไม่นับรวมหรือเปลี่ยนยอดเป้าหมายหลัก'}
                      </p>
                    </div>

                    {/* Dual Goal Tracking Style Selector: Cumulative Total vs Periodic Frequency */}
                    <div className="space-y-2">
                      <label className="block text-xs font-semibold text-[#1A2620] dark:text-[#EDF2EE]">
                        {isEn ? 'Goal Tracking Style' : 'รูปแบบการตั้งเป้า'}
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setTrackingMode('periodic')}
                          className={`min-h-[60px] p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                            trackingMode === 'periodic'
                              ? 'bg-[#2F6B4F] text-white border-[#2F6B4F] shadow-xs'
                              : 'bg-white dark:bg-[#101714] border-black/10 dark:border-white/12 hover:border-[#2F6B4F]/50'
                          }`}
                        >
                          <div className="text-xs font-semibold leading-snug whitespace-normal break-words">
                            🔄 {isEn ? 'Periodic (By Cycle)' : 'รายรอบตามความถี่'}
                          </div>
                          <div
                            className={`text-[11px] mt-0.5 leading-snug whitespace-normal break-words ${
                              trackingMode === 'periodic'
                                ? 'text-white/85'
                                : 'text-[#5E6B63] dark:text-[#98A69D]'
                            }`}
                          >
                            {isEn
                              ? '8 glasses/day, 3 times/week — resets each cycle'
                              : 'เช่น 8 แก้ว/วัน, 3 ครั้ง/สัปดาห์ รีเซ็ตทุกรอบ'}
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => setTrackingMode('cumulative')}
                          className={`min-h-[60px] p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                            trackingMode === 'cumulative'
                              ? 'bg-[#2F6B4F] text-white border-[#2F6B4F] shadow-xs'
                              : 'bg-white dark:bg-[#101714] border-black/10 dark:border-white/12 hover:border-[#2F6B4F]/50'
                          }`}
                        >
                          <div className="text-xs font-semibold leading-snug whitespace-normal break-words">
                            🎯 {isEn ? 'Cumulative (Total)' : 'สะสมยอดรวม'}
                          </div>
                          <div
                            className={`text-[11px] mt-0.5 leading-snug whitespace-normal break-words ${
                              trackingMode === 'cumulative'
                                ? 'text-white/85'
                                : 'text-[#5E6B63] dark:text-[#98A69D]'
                            }`}
                          >
                            {isEn
                              ? 'Save ฿50,000, read 300 pages until 100%'
                              : 'สะสมต่อเนื่องจนครบ เช่น เก็บเงิน 50,000 บาท'}
                          </div>
                        </button>
                      </div>
                    </div>

                    {/* Horizon & Target Date */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-xs font-semibold mb-1.5 text-[#1A2620] dark:text-[#EDF2EE]">
                          {isEn ? 'Tracking Timeframe' : 'ระยะเวลาติดตาม'}
                        </label>
                        <div className="flex flex-wrap gap-1.5">
                          {(['week', 'month', 'year'] as GoalHorizon[]).map((h) => (
                            <button
                              key={h}
                              type="button"
                              onClick={() => handleHorizonPick(h)}
                              className={`min-h-[40px] px-3 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                                horizon === h
                                  ? 'bg-[#1A2620] text-white dark:bg-[#EDF2EE] dark:text-[#101714]'
                                  : 'bg-white dark:bg-[#101714] border border-black/10 dark:border-white/12'
                              }`}
                            >
                              {isEn ? HORIZON_META[h].shortEn : HORIZON_META[h].shortTh}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1.5 text-[#1A2620] dark:text-[#EDF2EE]">
                          {isEn ? `Target Date (${daysUntilTarget}d)` : `ถึงวันที่ (${daysUntilTarget} วัน)`}
                        </label>
                        <input
                          type="date"
                          value={targetDate}
                          onChange={(e) => setTargetDate(e.target.value)}
                          className="w-full min-h-[40px] rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-3 text-xs font-mono-num"
                        />
                      </div>
                    </div>

                    {/* Optional Start Gentle vs Full Goal Scale & Quick Presets */}
                    {!isEditing && (
                      <div className="space-y-2.5 pt-2 border-t border-black/6 dark:border-white/8">
                        <label className="block text-xs font-semibold text-[#1A2620] dark:text-[#EDF2EE]">
                          {isEn ? 'Pace Level & Quick Presets' : 'ระดับความท้าทาย & ตัวอย่างลัด'}
                        </label>
                        <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-white dark:bg-[#101714] border border-black/8 dark:border-white/10">
                          <button
                            type="button"
                            onClick={() => handleModeSwitch('mini')}
                            className={`min-h-[40px] px-2.5 py-1.5 rounded-lg text-xs font-medium text-center leading-snug whitespace-normal break-words transition-colors cursor-pointer ${
                              startMode === 'mini'
                                ? 'bg-[#2F6B4F] text-white'
                                : 'text-[#5E6B63] dark:text-[#98A69D]'
                            }`}
                          >
                            {isEn ? 'Gentle Start' : 'เริ่มเบาๆ'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleModeSwitch('full')}
                            className={`min-h-[40px] px-2.5 py-1.5 rounded-lg text-xs font-medium text-center leading-snug whitespace-normal break-words transition-colors cursor-pointer ${
                              startMode === 'full'
                                ? 'bg-[#2F6B4F] text-white'
                                : 'text-[#5E6B63] dark:text-[#98A69D]'
                            }`}
                          >
                            {isEn ? 'Full Target' : 'เป้าเต็มรูปแบบ'}
                          </button>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          {samplesForDim.map((tpl) => {
                            const chipLabel = isEn ? tpl.titleEn || tpl.title : tpl.title;
                            const alreadyExists = isSampleAlreadyAdded(tpl);
                            const isChipActive = !alreadyExists && !isCustomGoal && selectedTemplateId === tpl.id;
                            return (
                              <button
                                key={tpl.id}
                                type="button"
                                disabled={alreadyExists}
                                onClick={() => {
                                  if (alreadyExists) return;
                                  applySampleTemplate(tpl, 'full');
                                }}
                                className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs text-left leading-snug whitespace-normal break-words border transition-colors ${
                                  alreadyExists
                                    ? 'bg-black/[0.03] dark:bg-white/[0.03] border-black/8 dark:border-white/10 opacity-50 cursor-not-allowed'
                                    : isChipActive
                                    ? 'bg-[#2F6B4F] text-white border-[#2F6B4F] cursor-pointer'
                                    : 'bg-white dark:bg-[#101714] border-black/10 dark:border-white/12 cursor-pointer'
                                }`}
                              >
                                {chipLabel}
                                {alreadyExists ? (isEn ? ' (Added)' : ' (มีแล้ว)') : ''}
                              </button>
                            );
                          })}
                          <button
                            type="button"
                            onClick={handleSelectCustomGoal}
                            className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs border transition-colors inline-flex items-center gap-1 cursor-pointer ${
                              isCustomGoal
                                ? 'bg-[#2F6B4F] text-white border-[#2F6B4F]'
                                : 'bg-white dark:bg-[#101714] border-dashed border-black/20 dark:border-white/20 hover:border-[#2F6B4F]'
                            }`}
                          >
                            <PenLine className="w-3 h-3 shrink-0" />
                            <span>{isEn ? 'Custom' : 'ตั้งเอง'}</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* STEP 3: Question 3 (Gentle Reminder Time + Companion Cat) */}
          {step === 3 && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/6 dark:border-white/10">
                <p className="text-sm leading-relaxed">
                  {isEn
                    ? '“What time would you like a gentle nudge? Pick whichever moment fits your day best.”'
                    : '“ให้แวะมาเตือนเบาๆ ตอนกี่โมงดี? เอาช่วงที่สะดวกที่สุดเลยนะ”'}
                </p>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-[#1A2620] dark:text-white flex items-center gap-1.5">
                    {reminderDisabled ? (
                      <BellOff className="w-3.5 h-3.5 text-[#5E6B63]" />
                    ) : (
                      <Bell className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D]" />
                    )}
                    <span>
                      {isEn
                        ? 'Reminders from Daily Sister'
                        : 'การแจ้งเตือนจากพี่สาวประจำวัน'}
                    </span>
                  </label>
                  <span className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                    {reminderDisabled
                      ? isEn
                        ? 'Muted'
                        : 'ปิดการแจ้งเตือน'
                      : isEn
                      ? `${reminderPeriods.length} selected`
                      : `เลือกแล้ว ${reminderPeriods.length} ช่วง`}
                  </span>
                </div>

                {/* Exclusive "No Reminder" chip + Multi-select Period chips */}
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setReminderDisabled(true);
                      setReminderPeriods([]);
                      setUseExactReminderTime(false);
                    }}
                    className={`min-h-[40px] px-3 rounded-xl text-xs font-medium border transition-colors inline-flex items-center gap-1.5 ${
                      reminderDisabled
                        ? 'bg-[#1A2620] text-white border-[#1A2620] dark:bg-[#EDF2EE] dark:text-[#101714] dark:border-[#EDF2EE]'
                        : 'bg-[#FAF8F4] dark:bg-white/5 border-black/10 dark:border-white/12 text-[#5E6B63] dark:text-[#98A69D] hover:border-black/25'
                    }`}
                  >
                    <span aria-hidden="true">🔕</span>
                    <span>{isEn ? 'Do not remind' : 'ไม่แจ้งเตือน'}</span>
                  </button>

                  {GOAL_REMINDER_PERIOD_OPTIONS.map((opt) => {
                    const active = !reminderDisabled && reminderPeriods.includes(opt.id);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setReminderDisabled(false);
                          setReminderPeriods((prev) => {
                            const exists = prev.includes(opt.id);
                            const next = exists
                              ? prev.filter((p) => p !== opt.id)
                              : [...prev, opt.id];
                            if (next.length === 0) {
                              setReminderDisabled(true);
                              setUseExactReminderTime(false);
                            }
                            return next;
                          });
                        }}
                        className={`min-h-[40px] px-3 rounded-xl text-xs font-medium border transition-colors inline-flex items-center gap-1.5 ${
                          active
                            ? 'bg-[#2F6B4F] text-white border-[#2F6B4F] shadow-xs'
                            : 'bg-[#FAF8F4] dark:bg-white/5 border-black/10 dark:border-white/12 text-[#1A2620] dark:text-[#EDF2EE] hover:border-[#2F6B4F]/60'
                        }`}
                      >
                        <span aria-hidden="true">{opt.emoji}</span>
                        <span>{isEn ? opt.labelEn : opt.labelTh}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Optional Specific Clock Time Picker when at least 1 period is active */}
                {!reminderDisabled && reminderPeriods.length > 0 && (() => {
                  const [rawH = '20', rawM = '00'] = (reminderTime || '20:00').split(':');
                  const safeH = String(Math.min(23, Math.max(0, Number(rawH) || 0))).padStart(2, '0');
                  const safeM = String(Math.min(59, Math.max(0, Number(rawM) || 0))).padStart(2, '0');
                  const minuteChoices = Array.from({ length: 12 }, (_, idx) =>
                    String(idx * 5).padStart(2, '0')
                  );
                  if (!minuteChoices.includes(safeM)) {
                    minuteChoices.push(safeM);
                    minuteChoices.sort();
                  }
                  return (
                    <div className="w-full max-w-full rounded-2xl border border-black/10 dark:border-white/12 bg-[#FAF8F4] dark:bg-white/5 p-3 space-y-2.5">
                      <label className="flex items-center justify-between gap-2 cursor-pointer">
                        <span className="text-xs font-medium text-[#1A2620] dark:text-[#EDF2EE] flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D]" />
                          <span>
                            {isEn
                              ? 'Also specify an exact clock time (optional)'
                              : 'ระบุเวลาแจ้งเตือนเฉพาะเจาะจงเพิ่มเติม (ไม่บังคับ)'}
                          </span>
                        </span>
                        <input
                          type="checkbox"
                          checked={useExactReminderTime}
                          onChange={(e) => setUseExactReminderTime(e.target.checked)}
                          className="w-4 h-4 accent-[#2F6B4F] shrink-0"
                        />
                      </label>

                      {useExactReminderTime && (
                        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 w-full">
                          <select
                            aria-label={isEn ? 'Reminder hour' : 'ชั่วโมงแจ้งเตือน'}
                            value={safeH}
                            onChange={(e) => setReminderTime(`${e.target.value}:${safeM}`)}
                            className="w-full min-w-0 min-h-[42px] rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-3 text-sm font-mono-num"
                          >
                            {Array.from({ length: 24 }, (_, h) => {
                              const val = String(h).padStart(2, '0');
                              return (
                                <option key={val} value={val}>
                                  {val} {isEn ? 'hr' : 'น.'}
                                </option>
                              );
                            })}
                          </select>
                          <span className="text-base font-bold font-mono-num text-[#5E6B63] dark:text-[#98A69D]">
                            :
                          </span>
                          <select
                            aria-label={isEn ? 'Reminder minute' : 'นาทีแจ้งเตือน'}
                            value={safeM}
                            onChange={(e) => setReminderTime(`${safeH}:${e.target.value}`)}
                            className="w-full min-w-0 min-h-[42px] rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-3 text-sm font-mono-num"
                          >
                            {minuteChoices.map((m) => (
                              <option key={m} value={m}>
                                {m} {isEn ? 'min' : 'นาที'}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {reminderDisabled && (
                  <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] leading-relaxed">
                    {isEn
                      ? 'Daily Sister will not pop up reminders for this goal. You can still log progress anytime from Home or Goals.'
                      : 'พี่สาวประจำวันจะไม่ส่งการแจ้งเตือนหรือทักทายสำหรับเป้าหมายนี้ คุณยังสามารถกดบันทึกเองได้ตลอดเวลา'}
                  </p>
                )}
              </div>

              {/* Optional Finance Budgeting Link */}
              {dimension === 'finance' && onSyncBudgetFromGoal && (
                <div className="rounded-2xl border border-[#7B4FA3]/30 bg-[#7B4FA3]/[0.06] dark:bg-[#7B4FA3]/15 p-3.5 space-y-3">
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={enableBudgetWithGoal}
                      onChange={(e) => setEnableBudgetWithGoal(e.target.checked)}
                      className="mt-1 w-4 h-4 accent-[#7B4FA3] shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-[#5B367D] dark:text-[#D5B5F5]">
                        {isEn
                          ? 'Also enable Spending Budget (Monthly / Weekly / Daily)'
                          : 'เปิดใช้การคุมงบประมาณ (รายเดือน / รายสัปดาห์ / รายวัน) ควบคู่กับเป้านี้'}
                      </div>
                      <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] mt-0.5 leading-relaxed">
                        {isEn
                          ? 'Optional: track your spending limits live inside Finance.'
                          : 'ไม่บังคับ — ช่วยติดตามยอดรายจ่ายเทียบกับงบที่ตั้งไว้ในหน้าบัญชีรับ-จ่ายอัตโนมัติ'}
                      </p>
                    </div>
                  </label>

                  {enableBudgetWithGoal && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <div>
                        <label className="block text-[11px] text-[#5E6B63] dark:text-[#98A69D] mb-1">
                          {isEn ? 'Monthly (฿)' : 'งบรายเดือน (฿)'}
                        </label>
                        <input
                          type="number"
                          min={0}
                          inputMode="numeric"
                          value={budgetMonthlyInput}
                          onChange={(e) => setBudgetMonthlyInput(e.target.value)}
                          placeholder="15000"
                          className="w-full min-h-[40px] rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-3 text-sm font-mono-num"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-[#5E6B63] dark:text-[#98A69D] mb-1">
                          {isEn ? 'Weekly (฿)' : 'งบรายสัปดาห์ (฿)'}
                        </label>
                        <input
                          type="number"
                          min={0}
                          inputMode="numeric"
                          value={budgetWeeklyInput}
                          onChange={(e) => setBudgetWeeklyInput(e.target.value)}
                          placeholder="3500"
                          className="w-full min-h-[40px] rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-3 text-sm font-mono-num"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-[#5E6B63] dark:text-[#98A69D] mb-1">
                          {isEn ? 'Daily (฿)' : 'งบรายวัน (฿)'}
                        </label>
                        <input
                          type="number"
                          min={0}
                          inputMode="numeric"
                          value={budgetDailyInput}
                          onChange={(e) => setBudgetDailyInput(e.target.value)}
                          placeholder="500"
                          className="w-full min-h-[40px] rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-3 text-sm font-mono-num"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Optional Health Connect Auto-Sync for Physical / Health Goals */}
              {dimension === 'physical' && (
                <div className="rounded-2xl border border-[#2F6B4F]/30 bg-[#F3FAF6] dark:bg-[#13221A] p-3.5 space-y-2.5">
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isPro && healthConnectAutoSync}
                      onChange={(e) => {
                        if (!isPro) {
                          onRequestPro?.('sync');
                          return;
                        }
                        setHealthConnectAutoSync(e.target.checked);
                      }}
                      className="mt-0.5 w-4 h-4 accent-[#2F6B4F] shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-[#1A2620] dark:text-[#EDF2EE] flex items-center gap-1.5 flex-wrap">
                        <Activity className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                        <span>
                          {isEn
                            ? 'Auto-sync from Health Connect'
                            : 'ดึงข้อมูลอัตโนมัติจาก Health Connect'}
                        </span>
                        {!isPro && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-amber-500/15 text-amber-800 dark:text-amber-300 text-[10px] font-semibold">
                            <Lock className="w-2.5 h-2.5 shrink-0" />
                            <span>Pro</span>
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] mt-0.5 leading-relaxed">
                        {isEn
                          ? 'Automatically update this goal bar from synced Health Connect steps, sleep, or workout minutes.'
                          : 'อัปเดตหลอดความคืบหน้าและให้รางวัลอัตโนมัติจากข้อมูล Health Connect (ก้าวเดิน, การนอน, ออกกำลังกาย)'}
                      </p>
                    </div>
                  </label>

                  {isPro && healthConnectAutoSync && (
                    <div className="space-y-1.5 pt-0.5">
                      <div className="flex flex-wrap gap-1.5">
                        {(
                          [
                            { id: 'steps' as const, emoji: '👟', labelTh: 'ก้าวเดิน (หน่วย ก้าว)', labelEn: 'Steps (steps unit)' },
                            { id: 'sleep' as const, emoji: '😴', labelTh: 'การนอน (ชม. / คืน)', labelEn: 'Sleep (hrs / nights)' },
                            { id: 'workout' as const, emoji: '🏃', labelTh: 'ออกกำลังกาย (นาที)', labelEn: 'Exercise (mins)' },
                          ] as const
                        ).map((opt) => {
                          const compatible = isHealthConnectMetricCompatibleWithUnit(opt.id, unit);
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              disabled={!compatible}
                              title={
                                compatible
                                  ? undefined
                                  : isEn
                                  ? `Not compatible with current unit "${unit}"`
                                  : `ไม่รองรับหน่วย "${unit}" (เพื่อป้องกันการซิงก์ข้ามหน่วย)`
                              }
                              onClick={() => {
                                if (!compatible) return;
                                setHealthConnectMetric(opt.id);
                              }}
                              className={`min-h-[34px] px-2.5 rounded-xl text-[11px] font-semibold border transition-colors ${
                                !compatible
                                  ? 'bg-black/[0.03] dark:bg-white/[0.03] border-black/8 dark:border-white/8 text-[#5E6B63]/55 dark:text-[#98A69D]/45 cursor-not-allowed'
                                  : healthConnectMetric === opt.id
                                  ? 'bg-[#2F6B4F] text-white border-[#2F6B4F] cursor-pointer'
                                  : 'bg-white dark:bg-[#101714] border-black/10 dark:border-white/12 text-[#1A2620] dark:text-[#EDF2EE] cursor-pointer'
                              }`}
                            >
                              {opt.emoji} {isEn ? opt.labelEn : opt.labelTh}
                            </button>
                          );
                        })}
                      </div>
                      {!isHealthConnectMetricCompatibleWithUnit(healthConnectMetric, unit) && (
                        <p className="text-[11px] text-amber-700 dark:text-amber-300 leading-snug">
                          {isEn
                            ? `Current unit "${unit}" does not match any Health Connect metric. Auto-sync will stay off to prevent wrong units.`
                            : `หน่วย "${unit}" ไม่ตรงกับข้อมูล Health Connect ที่เลือก ระบบจะไม่ซิงก์อัตโนมัติเพื่อกันค่าผิดหน่วย`}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Companion Cat Card: Unlocked Starter Cat for 1st Goal; Mystery Completion Reward for 2nd+ Goals */}
              {(() => {
                const isStarterFirstGoal =
                  !isEditing && (isFirstTime || existingCatCoats.length === 0);
                const previewCoat: CatCoat = isStarterFirstGoal
                  ? DIMENSION_MAP[dimension].defaultCatCoat
                  : catCoat;
                const previewMeta = getCatCoatMeta(previewCoat);
                const previewDim = DIMENSION_MAP[previewMeta.dimension];
                if ((isEditing && editingCatUnlocked) || isStarterFirstGoal) {
                  return (
                    <div className="rounded-3xl bujo-dots bg-[#FAF6EC] dark:bg-[#111A15] border border-[#2F6B4F]/30 dark:border-[#7AC49D]/25 p-4 space-y-3 overflow-hidden">
                      <div className="flex items-start gap-3.5">
                        <div className="flex flex-col items-center gap-1 shrink-0">
                          <CatSvg
                            coat={previewCoat}
                            animState="happy"
                            variantSeed={editingGoal?.id || previewCoat}
                            size={82}
                          />
                        </div>
                        <div className="space-y-2 min-w-0 flex-1">
                          <div>
                            {isStarterFirstGoal && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/15 text-[#2F6B4F] dark:text-[#7AC49D] text-[10px] font-bold mb-1 whitespace-normal leading-snug">
                                🐾{' '}
                                {isEn
                                  ? 'Waiting as Your Companion From Goal #1'
                                  : 'มารอเป็นเพื่อนตั้งแต่สร้างเป้าหมายแรก'}
                              </span>
                            )}
                            <h3 className="text-sm font-semibold text-[#1A2620] dark:text-white leading-snug whitespace-normal break-words">
                              {isStarterFirstGoal
                                ? isEn
                                  ? catName.trim()
                                    ? `Your First Companion: ${catName.trim()}`
                                    : 'Your First Companion'
                                  : catName.trim()
                                  ? `น้องแมวคู่ใจตัวแรก: ${catName.trim()}`
                                  : 'น้องแมวคู่ใจตัวแรก'
                                : isEn
                                ? 'Companion Cat for This Goal'
                                : 'น้องแมวคู่ใจประจำเป้าหมายนี้'}
                            </h3>
                            <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] mt-0.5">
                              {isEn
                                ? `${previewMeta.breedEn} · ${previewDim.labelEn}`
                                : `${previewMeta.breedTh} · มิติ${previewDim.labelTh}`}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={catName}
                              onChange={(e) => setCatName(e.target.value)}
                              maxLength={24}
                              placeholder={
                                isEn ? 'Enter cat nickname...' : 'ตั้งชื่อเล่นน้องแมว...'
                              }
                              className="flex-1 min-w-0 min-h-[38px] rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-3 text-xs"
                            />
                            <button
                              type="button"
                              onClick={handleRollNewCatName}
                              title={isEn ? 'Roll cute nickname' : 'สุ่มชื่อเล่นใหม่'}
                              aria-label={isEn ? 'Roll cute nickname' : 'สุ่มชื่อเล่นใหม่'}
                              className="min-h-[38px] px-2.5 rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] hover:border-[#2F6B4F] text-xs font-medium shrink-0"
                            >
                              🎲
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                }

                return (
                  <div className="rounded-3xl bujo-dots bg-[#FAF6EC] dark:bg-[#111A15] border border-dashed border-amber-500/45 dark:border-amber-400/30 p-4 space-y-3 overflow-hidden">
                    <div className="flex items-start gap-3.5">
                      <div className="w-[86px] h-[86px] rounded-2xl bg-[#1F2A25]/8 dark:bg-black/35 border border-black/10 dark:border-white/10 flex flex-col items-center justify-center shrink-0">
                        <CatSvg coat={catCoat} locked size={76} />
                      </div>
                      <div className="space-y-2 min-w-0 flex-1">
                        <div>
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#2F6B4F]/12 text-[#23593E] dark:text-[#86CEA6] text-[10px] font-bold mb-1">
                            🐾{' '}
                            {isFamilyShared
                              ? isEn
                                ? '1 Family Goal = 1 Family Park Cat'
                                : '1 เป้าหมายครอบครัว = 1 แมวสวนส่วนกลาง'
                              : isEn
                              ? '1 Goal = 1 Companion Cat'
                              : '1 เป้าหมาย = 1 น้องแมวคู่ใจ'}
                          </span>
                          <h3 className="text-sm font-semibold text-[#1A2620] dark:text-white">
                            {isFamilyShared
                              ? isEn
                                ? 'Family Companion Cat'
                                : 'น้องแมวคู่ใจประจำเป้าหมายครอบครัว'
                              : isEn
                              ? 'Companion Cat for This Goal'
                              : 'น้องแมวคู่ใจประจำเป้าหมายนี้'}
                          </h3>
                          <div className="text-[11px] font-medium text-[#2F6B4F] dark:text-[#7AC49D] mt-0.5">
                            {isFamilyShared
                              ? isEn
                                ? `Family Co-op · ${DIMENSION_MAP[dimension].labelEn}`
                                : `เป้าหมายร่วมครอบครัว · มิติ${DIMENSION_MAP[dimension].labelTh}`
                              : isEn
                              ? `${DIMENSION_MAP[dimension].labelEn} · Mystery Gift Box`
                              : `มิติ${DIMENSION_MAP[dimension].labelTh} · เปิดกล่องรับน้องแมวทันที`}
                          </div>
                        </div>
                        <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] leading-relaxed">
                          {isFamilyShared
                            ? isEn
                              ? 'When your family logs the first shared progress, this cat arrives in your Family Cat Park ✨'
                              : 'เมื่อครอบครัวเริ่มบันทึกความคืบหน้าร่วมกัน น้องแมวจะเปิดตัวในสวนแมวส่วนกลางทันที ✨'
                            : isEn
                            ? 'Save this goal to unbox and welcome its companion cat into your Cat House right away (deleting an unfinished goal removes its cat) ✨'
                            : 'สร้างเป้าหมายนี้แล้วเปิดกล่องรับน้องแมวคู่ใจเข้าบ้านทันที (หากลบเป้าที่ยังไม่จบ น้องจะออกตามไปด้วย) ✨'}
                        </p>
                        <div className="space-y-1 pt-0.5">
                          <label className="block text-[11px] font-medium text-[#5E6B63] dark:text-[#98A69D]">
                            {isEn
                              ? 'Name your companion cat (optional)'
                              : 'ตั้งชื่อเล่นให้น้องแมวล่วงหน้าได้นะ'}
                          </label>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={catName}
                              onChange={(e) => setCatName(e.target.value)}
                              maxLength={24}
                              placeholder={
                                isEn ? 'Cat nickname (e.g. Mochi)' : 'ชื่อเล่นน้องแมว (เช่น ถุงทอง, กะทิ, โมจิ)'
                              }
                              className="flex-1 min-w-0 min-h-[40px] rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-3 text-xs"
                            />
                            <button
                              type="button"
                              onClick={handleRollNewCatName}
                              title={isEn ? 'Roll cute nickname' : 'สุ่มชื่อเล่นใหม่'}
                              aria-label={isEn ? 'Roll cute nickname' : 'สุ่มชื่อเล่นใหม่'}
                              className="min-h-[40px] min-w-[40px] px-2.5 rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] hover:border-[#2F6B4F] text-sm font-medium shrink-0 flex items-center justify-center"
                            >
                              🎲
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {(() => {
                const summaryAmountLabel = formatGoalTargetSummary({
                  amount:
                    trackingMode === 'cumulative'
                      ? breakdown.effectiveTotal
                      : breakdown.perSession,
                  rawUnit: unit,
                  trackingMode,
                  periodicFreq,
                  isEn,
                  numLocale,
                  style: 'slash',
                });
                const selectedPeriodNames = GOAL_REMINDER_PERIOD_OPTIONS.filter((opt) =>
                  reminderPeriods.includes(opt.id)
                ).map((opt) => (isEn ? opt.labelEn : opt.labelTh));
                const reminderSummaryLabel = reminderDisabled
                  ? isEn
                    ? 'No reminder'
                    : 'ไม่แจ้งเตือน'
                  : useExactReminderTime && reminderTime
                  ? isEn
                    ? `Reminder ${reminderTime}`
                    : `เตือนเบาๆ ${reminderTime} น.`
                  : selectedPeriodNames.length > 0
                  ? isEn
                    ? `Reminder: ${selectedPeriodNames.join(', ')}`
                    : `เตือนช่วง${selectedPeriodNames.join(', ')}`
                  : isEn
                  ? 'No reminder'
                  : 'ไม่แจ้งเตือน';

                return (
                  <div
                    className={`p-3.5 rounded-2xl border text-sm space-y-1.5 ${
                      isFamilyShared && !isEditing
                        ? 'bg-[#FFFBF2] dark:bg-[#221C12] border-2 border-amber-400/55'
                        : 'bg-[#FAF8F4] dark:bg-white/5 border-black/8 dark:border-white/10'
                    }`}
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      {isFamilyShared && !isEditing && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-800 dark:text-amber-300 text-[10px] font-bold">
                          🏠 {isEn ? 'Shared Goal' : 'เป้าหมายร่วมครอบครัว'}
                        </span>
                      )}
                      <div className="font-semibold leading-snug whitespace-normal break-words">
                        {title ||
                          (isEn
                            ? `${DIMENSION_MAP[dimension].labelEn} Goal`
                            : `เป้าหมายด้าน${DIMENSION_MAP[dimension].labelTh}`)}
                      </div>
                    </div>
                    <div className="text-xs text-[#5E6B63] dark:text-[#98A69D] leading-relaxed whitespace-normal break-words">
                      {isEn ? DIMENSION_MAP[dimension].labelEn : DIMENSION_MAP[dimension].labelTh} ·{' '}
                      {summaryAmountLabel} · {reminderSummaryLabel}
                    </div>
                  </div>
                );
              })()}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-4 sm:px-6 border-t border-black/8 dark:border-white/10 flex flex-wrap items-center justify-between gap-2.5 shrink-0 pb-safe">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s - 1) as 1 | 2 | 3)}
              className="min-h-[44px] px-3.5 sm:px-4 rounded-xl border border-black/12 dark:border-white/15 text-sm font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" />
              <span>{isEn ? 'Back' : 'ย้อนกลับ'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-3.5 sm:px-4 rounded-xl text-sm text-[#5E6B63] dark:text-[#98A69D] whitespace-nowrap shrink-0"
            >
              {isEn ? 'Maybe later' : 'ไว้ทีหลังนะ'}
            </button>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2">
            {isEditing && step < 3 && (
              <button
                type="button"
                onClick={handleSubmit}
                className="min-h-[44px] px-3.5 sm:px-4 rounded-xl border border-[#2F6B4F] text-[#2F6B4F] dark:text-[#7AC49D] text-sm font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Check className="w-4 h-4 shrink-0" />
                <span>{isEn ? 'Save Now' : 'บันทึกเลย'}</span>
              </button>
            )}

            {step < 3 ? (
              <button
                type="button"
                onClick={() => setStep((s) => (s + 1) as 1 | 2 | 3)}
                className="min-h-[44px] px-4 sm:px-5 rounded-xl bg-[#2F6B4F] text-white text-sm font-medium flex items-center gap-1.5 hover:bg-[#25573F] transition-colors whitespace-nowrap shrink-0"
              >
                <span>{isEn ? 'Next' : 'ถัดไป'}</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSubmit}
                className={`min-h-[44px] px-4 sm:px-5 rounded-xl text-white text-sm font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                  isFamilyShared && !isEditing
                    ? 'bg-amber-600 hover:bg-amber-700'
                    : 'bg-[#2F6B4F] hover:bg-[#25573F]'
                }`}
              >
                <Check className="w-4 h-4 shrink-0" />
                <span>
                  {isEditing
                    ? isEn
                      ? 'Save Changes'
                      : 'บันทึกการแก้ไข'
                    : isFamilyShared
                    ? isEn
                      ? '🏠 Save Shared Goal'
                      : '🏠 สร้างเป้าหมายร่วมครอบครัว'
                    : isEn
                    ? 'Start First Step'
                    : 'เริ่มก้าวแรกกันเลย'}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
