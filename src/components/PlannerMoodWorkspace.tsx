import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Droplets,
  Eye,
  EyeOff,
  Flower2,
  Heart,
  NotebookPen,
  Pencil,
  Plus,
  Settings2,
  Smile,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  ACTIVITY_CATEGORY_LIST,
  ACTIVITY_CATEGORY_META,
  ACTIVITY_EMOJI_CHOICES,
  MOOD_META,
  SUB_EMOTION_GROUPS,
  formatLocalDateKey,
  formatSubEmotionLabel,
  getAllActivityItems,
  getThaiFullDate,
} from '../data/dimensions';
import { getSisterAvatarUrl } from '../data/githubAssets';
import { SubEmotionPicker } from './SubEmotionPicker';
import { getLogicalTodayKey } from '../utils/logicalDate';
import {
  DEFAULT_PERIOD_SETTINGS,
  PERIOD_FLOW_META,
  PERIOD_SYMPTOM_OPTIONS,
  addDaysToDateKey,
  computePeriodPredictions,
  formatShortThaiOrEnDate,
  getCyclePhaseLabel,
  getPeriodAssistantAlert,
} from '../utils/periodTracker';
import type {
  ActivityCategory,
  AppLanguage,
  CustomActivityItem,
  DailyTrackerLog,
  PeriodCycleEntry,
  PeriodFlowLevel,
  PeriodTrackerSettings,
} from '../types/journal';

const PERIOD_PRIVACY_STORAGE_KEY = 'cattery_mood_hide_period_v1';

interface PlannerMoodWorkspaceProps {
  mode?: 'mood' | 'period';
  dailyLogs: Record<string, DailyTrackerLog>;
  customActivities: CustomActivityItem[];
  selectedDate: string;
  language: AppLanguage;
  periodSettings?: PeriodTrackerSettings;
  periodLogs?: PeriodCycleEntry[];
  onUpdatePeriodSettings?: (patch: Partial<PeriodTrackerSettings>) => void;
  onAddPeriodCycle?: (entry: Omit<PeriodCycleEntry, 'id' | 'createdAt'>) => void;
  onUpdatePeriodCycle?: (
    id: string,
    patch: Partial<Omit<PeriodCycleEntry, 'id' | 'createdAt'>>
  ) => void;
  onDeletePeriodCycle?: (id: string) => void;
  onSelectDate: (dateKey: string) => void;
  onUpdateDailyLog: (
    dateKey: string,
    patch: Partial<Omit<DailyTrackerLog, 'date' | 'goalProgress'>>
  ) => void;
  onAddCustomActivity?: (item: {
    labelTh: string;
    emoji: string;
    category: ActivityCategory;
  }) => void;
  onDeleteCustomActivity?: (id: string) => void;
  onActionToast?: (title: string, detail?: string) => void;
}

export const PlannerMoodWorkspace: React.FC<PlannerMoodWorkspaceProps> = ({
  mode = 'mood',
  dailyLogs,
  customActivities,
  selectedDate,
  language,
  periodSettings = DEFAULT_PERIOD_SETTINGS,
  periodLogs = [],
  onUpdatePeriodSettings,
  onAddPeriodCycle,
  onUpdatePeriodCycle,
  onDeletePeriodCycle,
  onSelectDate,
  onUpdateDailyLog,
  onAddCustomActivity,
  onDeleteCustomActivity,
  onActionToast,
}) => {
  const isEn = language === 'en';
  const isPeriodMode = mode === 'period';
  const isMoodMode = !isPeriodMode;
  const todayKey = getLogicalTodayKey();
  const periodEnabled = periodSettings?.enabled !== false;
  const selectedDateObj = useMemo(() => new Date(`${selectedDate}T00:00:00`), [selectedDate]);
  const monthKey = selectedDate.slice(0, 7);

  // Privacy mode: temporarily hide period indicators & details in public
  const [hidePeriodPrivacy, setHidePeriodPrivacy] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(PERIOD_PRIVACY_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const togglePeriodPrivacy = () => {
    const next = !hidePeriodPrivacy;
    setHidePeriodPrivacy(next);
    try {
      window.localStorage.setItem(PERIOD_PRIVACY_STORAGE_KEY, String(next));
    } catch {
      // ignore storage errors
    }
    onActionToast?.(
      next
        ? isEn
          ? 'Privacy Mode ON — Period markers hidden'
          : 'เปิดโหมดความเป็นส่วนตัว — ซ่อนสัญลักษณ์รอบเดือนแล้ว'
        : isEn
        ? 'Privacy Mode OFF — Period markers visible'
        : 'ปิดโหมดความเป็นส่วนตัว — แสดงข้อมูลรอบเดือนตามปกติ'
    );
  };

  const showPeriodVisuals = periodEnabled && !hidePeriodPrivacy;

  const dayLog: DailyTrackerLog = dailyLogs[selectedDate] || {
    date: selectedDate,
    goalProgress: {},
    moodTags: [],
    focusDimensions: [],
  };

  const [moodNote, setMoodNote] = useState(dayLog.moodReason || '');
  const [addingActivity, setAddingActivity] = useState(false);
  const [newActLabel, setNewActLabel] = useState('');
  const [newActEmoji, setNewActEmoji] = useState('✨');
  const [newActCategory, setNewActCategory] = useState<ActivityCategory>('leisure');

  // Two distinct dedicated bottom sheets: Mood vs Period/Symptoms
  const [showMoodSheet, setShowMoodSheet] = useState(false);
  const [showPeriodSheet, setShowPeriodSheet] = useState(false);
  const [subEmotionOpen, setSubEmotionOpen] = useState(false);

  // Period quick check-in & settings drawer state
  const [periodSettingsOpen, setPeriodSettingsOpen] = useState(false);
  const [periodHistoryOpen, setPeriodHistoryOpen] = useState(false);
  const [selectedFlow, setSelectedFlow] = useState<PeriodFlowLevel>('medium');
  const [alertDragX, setAlertDragX] = useState(0);
  const [alertDragging, setAlertDragging] = useState(false);
  const alertPointerRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    locked: 'h' | 'v' | null;
  } | null>(null);
  const [selectedSymptoms, setSelectedSymptoms] = useState<string[]>([]);
  const [periodNote, setPeriodNote] = useState('');

  useEffect(() => {
    setMoodNote(dailyLogs[selectedDate]?.moodReason || '');
  }, [selectedDate, dailyLogs]);

  // Support Android System Back Gesture & Escape for Mood & Period bottom sheets
  useEffect(() => {
    if (!showMoodSheet && !showPeriodSheet && !periodSettingsOpen && !periodHistoryOpen) return;
    const handleCloseTopmost = (e: Event) => {
      if (e.defaultPrevented) return;
      if (showPeriodSheet) {
        setShowPeriodSheet(false);
        e.preventDefault();
        return;
      }
      if (showMoodSheet) {
        setShowMoodSheet(false);
        e.preventDefault();
        return;
      }
      if (periodSettingsOpen) {
        setPeriodSettingsOpen(false);
        e.preventDefault();
        return;
      }
      if (periodHistoryOpen) {
        setPeriodHistoryOpen(false);
        e.preventDefault();
      }
    };
    window.addEventListener('cattery:close-topmost-modal', handleCloseTopmost);
    return () => window.removeEventListener('cattery:close-topmost-modal', handleCloseTopmost);
  }, [showMoodSheet, showPeriodSheet, periodSettingsOpen, periodHistoryOpen]);

  const allActivities = useMemo(
    () => getAllActivityItems(customActivities),
    [customActivities]
  );

  // Period predictions & day-level lookup map
  const periodSummary = useMemo(
    () => computePeriodPredictions(periodLogs, periodSettings, todayKey),
    [periodLogs, periodSettings, todayKey]
  );

  const periodAlert = useMemo(
    () => getPeriodAssistantAlert(periodLogs, periodSettings, todayKey, language),
    [periodLogs, periodSettings, todayKey, language]
  );

  // Find if selectedDate belongs to a logged cycle (either within start..end or start..start+avgPeriod-1)
  const matchingCycleForSelectedDate = useMemo(() => {
    const fallbackDur = periodSummary.averagePeriodLength || 5;
    for (let i = periodLogs.length - 1; i >= 0; i--) {
      const c = periodLogs[i];
      const effectiveEnd = c.endDate || addDaysToDateKey(c.startDate, fallbackDur - 1);
      if (selectedDate >= c.startDate && selectedDate <= effectiveEnd) {
        return c;
      }
    }
    return null;
  }, [periodLogs, selectedDate, periodSummary.averagePeriodLength]);

  useEffect(() => {
    if (matchingCycleForSelectedDate) {
      setSelectedFlow(matchingCycleForSelectedDate.flow || 'medium');
      setSelectedSymptoms(matchingCycleForSelectedDate.symptoms || []);
      setPeriodNote(matchingCycleForSelectedDate.note || '');
    } else {
      setSelectedFlow('medium');
      setSelectedSymptoms([]);
      setPeriodNote('');
    }
  }, [matchingCycleForSelectedDate, selectedDate]);

  // Build quick sets for small corner badge dots on the calendar
  const periodCalendarDots = useMemo(() => {
    const loggedDays = new Set<string>();
    const symptomDays = new Set<string>();
    const predictedPeriodDays = new Set<string>();
    const fertileDays = new Set<string>();
    const ovulationDays = new Set<string>();

    if (!showPeriodVisuals) {
      return { loggedDays, symptomDays, predictedPeriodDays, fertileDays, ovulationDays };
    }

    const dur = periodSummary.averagePeriodLength || 5;
    periodLogs.forEach((entry) => {
      const endKey = entry.endDate || addDaysToDateKey(entry.startDate, dur - 1);
      const hasSymptoms = Boolean(entry.symptoms && entry.symptoms.length > 0);
      let cursor = entry.startDate;
      let guard = 0;
      while (cursor <= endKey && guard < 14) {
        loggedDays.add(cursor);
        if (hasSymptoms) symptomDays.add(cursor);
        cursor = addDaysToDateKey(cursor, 1);
        guard += 1;
      }
    });

    // Forecast next 3 cycles so future months also display badge dots cleanly
    if (periodSummary.hasData && periodSummary.latestCycle) {
      const cycleLen = periodSummary.averageCycleLength || 28;
      for (let cycleIdx = 1; cycleIdx <= 3; cycleIdx++) {
        const predStart = addDaysToDateKey(
          periodSummary.latestCycle.startDate,
          cycleLen * cycleIdx
        );
        for (let d = 0; d < dur; d++) {
          predictedPeriodDays.add(addDaysToDateKey(predStart, d));
        }
        const ovul = addDaysToDateKey(predStart, -14);
        ovulationDays.add(ovul);
        for (let f = -5; f <= 1; f++) {
          const fKey = addDaysToDateKey(ovul, f);
          if (fKey !== ovul) fertileDays.add(fKey);
        }
      }
    }

    return { loggedDays, symptomDays, predictedPeriodDays, fertileDays, ovulationDays };
  }, [showPeriodVisuals, periodLogs, periodSummary]);

  const shiftDate = (days: number) => {
    const d = new Date(selectedDateObj);
    d.setDate(d.getDate() + days);
    onSelectDate(formatLocalDateKey(d));
  };

  const shiftMonth = (delta: number) => {
    const d = new Date(selectedDateObj.getFullYear(), selectedDateObj.getMonth() + delta, 1);
    onSelectDate(formatLocalDateKey(d));
  };

  const monthLabel = useMemo(
    () =>
      selectedDateObj.toLocaleDateString(isEn ? 'en-US' : 'th-TH', {
        month: 'long',
        year: 'numeric',
      }),
    [selectedDateObj, isEn]
  );

  const monthGrid = useMemo(() => {
    const y = selectedDateObj.getFullYear();
    const m = selectedDateObj.getMonth();
    const firstDay = new Date(y, m, 1).getDay();
    const daysInMonth = new Date(y, m + 1, 0).getDate();
    const cells: { key: string; day: number }[] = [];
    for (let i = 0; i < firstDay; i++) cells.push({ key: `pad-${i}`, day: 0 });
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({
        key: `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
        day: d,
      });
    }
    return cells;
  }, [selectedDateObj]);

  const monthStats = useMemo(() => {
    const counts: Record<1 | 2 | 3 | 4 | 5, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    let totalScore = 0;
    let loggedDays = 0;
    const happyActCount = new Map<string, number>();

    Object.entries(dailyLogs).forEach(([dKey, log]) => {
      if (!dKey.startsWith(monthKey)) return;
      if (log.moodScore) {
        counts[log.moodScore] = (counts[log.moodScore] || 0) + 1;
        totalScore += log.moodScore;
        loggedDays += 1;
        if (log.moodScore >= 4) {
          (log.activities || []).forEach((aId) => {
            happyActCount.set(aId, (happyActCount.get(aId) || 0) + 1);
          });
        }
      }
    });

    const topHappyActivities = Array.from(happyActCount.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([id, count]) => ({
        act: allActivities.find((a) => a.id === id),
        count,
      }))
      .filter((x) => Boolean(x.act));

    return {
      counts,
      loggedDays,
      avgScore: loggedDays > 0 ? totalScore / loggedDays : null,
      topHappyActivities,
    };
  }, [dailyLogs, monthKey, allActivities]);

  const handleSaveNote = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateDailyLog(selectedDate, { moodReason: moodNote.trim() });
    onActionToast?.(
      isEn ? 'Mood note saved' : 'บันทึกความรู้สึกเรียบร้อยแล้ว',
      selectedDate
    );
    setShowMoodSheet(false);
  };

  const handleToggleSymptom = (symId: string) => {
    const next = selectedSymptoms.includes(symId)
      ? selectedSymptoms.filter((s) => s !== symId)
      : [...selectedSymptoms, symId];
    setSelectedSymptoms(next);
    if (matchingCycleForSelectedDate && onUpdatePeriodCycle) {
      onUpdatePeriodCycle(matchingCycleForSelectedDate.id, { symptoms: next });
    }
  };

  const handleSavePeriodForSelectedDate = () => {
    if (matchingCycleForSelectedDate && onUpdatePeriodCycle) {
      onUpdatePeriodCycle(matchingCycleForSelectedDate.id, {
        flow: selectedFlow,
        symptoms: selectedSymptoms,
        note: periodNote.trim() || undefined,
      });
      onActionToast?.(
        isEn ? 'Period & symptoms updated' : 'อัปเดตบันทึกประจำเดือนและอาการแล้ว',
        formatShortThaiOrEnDate(selectedDate, language)
      );
      setShowPeriodSheet(false);
      return;
    }
    if (onAddPeriodCycle) {
      onAddPeriodCycle({
        startDate: selectedDate,
        flow: selectedFlow,
        symptoms: selectedSymptoms,
        note: periodNote.trim() || undefined,
      });
      onActionToast?.(
        isEn ? 'Period start logged' : 'บันทึกวันเริ่มรอบเดือนแล้ว',
        formatShortThaiOrEnDate(selectedDate, language)
      );
      setShowPeriodSheet(false);
    }
  };

  const handleMarkPeriodEndedOnSelectedDate = () => {
    if (!matchingCycleForSelectedDate || !onUpdatePeriodCycle) return;
    onUpdatePeriodCycle(matchingCycleForSelectedDate.id, {
      endDate: selectedDate,
      flow: selectedFlow,
      symptoms: selectedSymptoms,
      note: periodNote.trim() || undefined,
    });
    onActionToast?.(
      isEn ? 'Period end date saved' : 'บันทึกวันสิ้นสุดรอบเดือนแล้ว',
      `${formatShortThaiOrEnDate(matchingCycleForSelectedDate.startDate, language)} – ${formatShortThaiOrEnDate(selectedDate, language)}`
    );
    setShowPeriodSheet(false);
  };

  // Show top alert ONLY on strict reminder days — first-time setup tip is rendered at the top of PlannerView via PageTipBanner('mood')
  const sisterCycleMessage = useMemo(() => {
    if (!showPeriodVisuals) return null;
    if (periodAlert && periodSettings?.assistantDismissedDate !== todayKey) {
      return {
        kind: 'alert' as const,
        title: isEn ? periodAlert.titleEn : periodAlert.titleTh,
        body: isEn ? periodAlert.messageEn : periodAlert.messageTh,
        tone: periodAlert.accentTone,
      };
    }
    return null;
  }, [
    showPeriodVisuals,
    periodAlert,
    periodSettings?.assistantDismissedDate,
    isEn,
    todayKey,
  ]);

  const handleDismissCycleBanner = () => {
    setAlertDragX(0);
    setAlertDragging(false);
    onUpdatePeriodSettings?.({ assistantDismissedDate: todayKey });
    onActionToast?.(
      isEn ? 'Reminder dismissed for today' : 'ปิดการแจ้งเตือนสำหรับวันนี้แล้ว'
    );
  };

  const weekdayLabels = isEn
    ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
    : ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'];

  // Selected date rich metadata for the detail card directly under the calendar
  const selectedDayActivities = useMemo(() => {
    const ids = dayLog.activities || [];
    return ids
      .map((id) => allActivities.find((a) => a.id === id))
      .filter((a): a is NonNullable<typeof a> => Boolean(a));
  }, [dayLog.activities, allActivities]);

  const selectedDaySymptoms = useMemo(() => {
    const ids = matchingCycleForSelectedDate?.symptoms || [];
    return ids
      .map((id) => PERIOD_SYMPTOM_OPTIONS.find((s) => s.id === id))
      .filter((s): s is NonNullable<typeof s> => Boolean(s));
  }, [matchingCycleForSelectedDate?.symptoms]);

  const selectedDateIsPredictedPeriod =
    showPeriodVisuals &&
    !matchingCycleForSelectedDate &&
    periodCalendarDots.predictedPeriodDays.has(selectedDate);
  const selectedDateIsOvulation =
    showPeriodVisuals && periodCalendarDots.ovulationDays.has(selectedDate);
  const selectedDateIsFertile =
    showPeriodVisuals &&
    !selectedDateIsOvulation &&
    periodCalendarDots.fertileDays.has(selectedDate);

  return (
    <div className="space-y-5">
      {/* Swipe-to-Dismiss Period / Ovulation Reminder Banner (Period Mode only, hidden in Privacy Mode) */}
      {isPeriodMode && showPeriodVisuals && sisterCycleMessage && (
        <div
          className="relative overflow-hidden rounded-3xl"
          style={{ touchAction: 'pan-y' }}
          onPointerDown={(e) => {
            if (e.button !== 0 && e.pointerType === 'mouse') return;
            const target = e.target as HTMLElement | null;
            if (target?.closest('button, a, input')) return;
            alertPointerRef.current = {
              pointerId: e.pointerId,
              startX: e.clientX,
              startY: e.clientY,
              locked: null,
            };
          }}
          onPointerMove={(e) => {
            const g = alertPointerRef.current;
            if (!g || g.pointerId !== e.pointerId) return;
            const dx = e.clientX - g.startX;
            const dy = e.clientY - g.startY;
            if (!g.locked) {
              if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
              if (Math.abs(dx) > Math.abs(dy) * 1.2) {
                g.locked = 'h';
                setAlertDragging(true);
                try {
                  e.currentTarget.setPointerCapture(e.pointerId);
                } catch {
                  // ignore
                }
              } else {
                g.locked = 'v';
                return;
              }
            }
            if (g.locked === 'h') {
              setAlertDragX(Math.max(-160, Math.min(160, dx)));
            }
          }}
          onPointerUp={(e) => {
            const g = alertPointerRef.current;
            if (!g || g.pointerId !== e.pointerId) return;
            alertPointerRef.current = null;
            setAlertDragging(false);
            if (Math.abs(alertDragX) >= 64) {
              handleDismissCycleBanner();
            } else {
              setAlertDragX(0);
            }
          }}
          onPointerCancel={() => {
            alertPointerRef.current = null;
            setAlertDragging(false);
            setAlertDragX(0);
          }}
        >
          <section
            className={`rounded-3xl border p-4 sm:p-5 flex items-start gap-3.5 ${
              alertDragging ? '' : 'transition-all duration-200 ease-out'
            } ${
              sisterCycleMessage.tone === 'purple'
                ? 'bg-[#F8F5FD] dark:bg-[#1D1826] border-[#D3C1EC]/70 dark:border-[#7C5BA6]/35'
                : 'bg-[#FFF5F8] dark:bg-[#24161D] border-[#F0C4D4]/75 dark:border-[#C4557A]/35'
            }`}
            style={{
              transform: alertDragX !== 0 ? `translateX(${alertDragX}px)` : undefined,
              opacity: Math.max(0.35, 1 - Math.abs(alertDragX) / 180),
            }}
          >
            <img
              src={getSisterAvatarUrl({ pose: 'comfort' })}
              alt="Daily Sister"
              className="w-11 h-11 rounded-2xl object-cover border border-black/10 shrink-0"
            />
            <div className="min-w-0 flex-1 space-y-1">
              <div
                data-no-elderly-wrap="true"
                className="flex items-start justify-between gap-2 min-w-0"
              >
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0 flex-1">
                  <span
                    className={`text-xs sm:text-sm font-semibold leading-snug whitespace-normal break-words ${
                      sisterCycleMessage.tone === 'purple'
                        ? 'text-[#6A4596] dark:text-[#CBAEF2]'
                        : 'text-[#A83E62] dark:text-[#F29CB9]'
                    }`}
                  >
                    {sisterCycleMessage.title}
                  </span>
                  {periodSummary.hasData && sisterCycleMessage.kind === 'alert' && (
                    <span className="text-[11px] font-mono-num text-[#5E6B63] dark:text-[#98A69D]">
                      · {getCyclePhaseLabel(periodSummary.currentPhase, isEn)}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleDismissCycleBanner}
                  aria-label={isEn ? 'Dismiss reminder' : 'ปิดการแจ้งเตือน'}
                  title={isEn ? 'Dismiss for today' : 'ปิดสำหรับวันนี้'}
                  className="min-h-[40px] min-w-[40px] -mt-1.5 -mr-1.5 rounded-xl flex items-center justify-center text-[#5E6B63] dark:text-[#98A69D] hover:bg-black/8 dark:hover:bg-white/10 shrink-0 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs sm:text-sm text-[#324039] dark:text-[#D5DFD8] leading-relaxed whitespace-normal break-words">
                {sisterCycleMessage.body}
              </p>
              <div
                data-senior-keep-size="true"
                className="text-[11px] leading-tight text-[#5E6B63] dark:text-[#98A69D] opacity-60 pt-0.5 whitespace-nowrap"
              >
                {isEn ? 'Swipe or tap × to dismiss' : 'ปัดหรือแตะ × เพื่อปิด'}
              </div>
            </div>
          </section>
        </div>
      )}

      {/* Header: 2-Row flex-col Layout (Row 1: Title + optional Privacy Eye, Row 2: Full Date + < [Today] >) + Single Focused Primary Action */}
      <section className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col gap-3">
          {/* Row 1: Icon + Full-Width Title (+ Privacy Toggle Eye Button on Period screen) */}
          <div className="flex items-center justify-between gap-3">
            <div
              data-no-elderly-wrap="true"
              className="flex items-center gap-2.5 min-w-0 flex-1"
            >
              {isPeriodMode ? (
                <div className="w-10 h-10 rounded-2xl bg-[#FFF0F5] dark:bg-[#2A1820] border border-[#F0C4D4]/75 dark:border-[#C4557A]/35 text-[#C4557A] dark:text-[#F095B4] flex items-center justify-center shrink-0">
                  <Flower2 className="w-5 h-5" />
                </div>
              ) : (
                <div className="w-10 h-10 rounded-2xl bg-[#FFF8F1] dark:bg-[#231B15] border border-[#E6C5A4]/75 dark:border-[#C26D27]/30 text-[#C26D27] dark:text-[#F0AF75] flex items-center justify-center shrink-0">
                  <Smile className="w-5 h-5" />
                </div>
              )}
              <h2 className="text-base sm:text-lg font-semibold whitespace-normal break-words leading-snug min-w-0 flex-1">
                {isPeriodMode
                  ? isEn
                    ? 'Cycle & Symptoms'
                    : 'รอบเดือน & อาการ'
                  : isEn
                  ? "Today's Mood"
                  : 'อารมณ์วันนี้'}
              </h2>
            </div>

            {/* Privacy Mode Button (Eye Icon) aligned right — Period screen only */}
            {isPeriodMode && (
              <button
                type="button"
                onClick={togglePeriodPrivacy}
                aria-pressed={hidePeriodPrivacy}
                aria-label={
                  hidePeriodPrivacy
                    ? isEn
                      ? 'Show period information'
                      : 'แสดงข้อมูลรอบเดือน'
                    : isEn
                    ? 'Hide period information (Privacy Mode)'
                    : 'โหมดความเป็นส่วนตัว (ซ่อนข้อมูลรอบเดือน)'
                }
                title={
                  hidePeriodPrivacy
                    ? isEn
                      ? 'Privacy Mode active — tap to show period info'
                      : 'กำลังซ่อนข้อมูลรอบเดือน — แตะเพื่อแสดง'
                    : isEn
                    ? 'Privacy Mode — hide period markers on calendar'
                    : 'โหมดความเป็นส่วนตัว (ซ่อนข้อมูลรอบเดือน)'
                }
                className={`min-h-[38px] px-2.5 sm:px-3 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 transition-colors shrink-0 whitespace-nowrap ${
                  hidePeriodPrivacy
                    ? 'bg-[#1A2620] text-white border-[#1A2620] dark:bg-[#EDF2EE] dark:text-[#101714] dark:border-[#EDF2EE]'
                    : 'border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-white/5 text-[#425249] dark:text-[#C5D1CA] hover:border-black/25'
                }`}
              >
                {hidePeriodPrivacy ? (
                  <EyeOff className="w-4 h-4 shrink-0" />
                ) : (
                  <Eye className="w-4 h-4 shrink-0" />
                )}
                <span className="hidden sm:inline">
                  {hidePeriodPrivacy
                    ? isEn
                      ? 'Period Hidden'
                      : 'ซ่อนรอบเดือนอยู่'
                    : isEn
                    ? 'Privacy'
                    : 'ซ่อนรอบเดือน'}
                </span>
              </button>
            )}
          </div>

          {/* Row 2: Selected Full Date + Date Navigation Controls < [Today] > */}
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs sm:text-sm font-medium text-[#5E6B63] dark:text-[#98A69D] whitespace-normal break-words leading-snug min-w-0 flex-1">
              {getThaiFullDate(selectedDateObj, language)}
            </p>

            <div data-no-elderly-wrap="true" className="inline-flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => shiftDate(-1)}
                aria-label={isEn ? 'Previous day' : 'วันก่อนหน้า'}
                className="w-9 h-9 rounded-xl border border-black/10 dark:border-white/12 flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
              >
                <ChevronLeft className="w-4 h-4 shrink-0" />
              </button>
              {selectedDate !== todayKey && (
                <button
                  type="button"
                  onClick={() => onSelectDate(todayKey)}
                  className="h-9 px-2.5 rounded-xl border border-[#2F6B4F]/35 text-[#2F6B4F] dark:text-[#7AC49D] text-xs font-medium whitespace-nowrap shrink-0"
                >
                  {isEn ? 'Today' : 'วันนี้'}
                </button>
              )}
              <button
                type="button"
                onClick={() => shiftDate(1)}
                aria-label={isEn ? 'Next day' : 'วันถัดไป'}
                className="w-9 h-9 rounded-xl border border-black/10 dark:border-white/12 flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
              >
                <ChevronRight className="w-4 h-4 shrink-0" />
              </button>
            </div>
          </div>
        </div>

        {/* Single Prominent Primary Action Button */}
        {isMoodMode ? (
          <button
            type="button"
            onClick={() => setShowMoodSheet(true)}
            className="w-full min-h-[48px] px-4 rounded-2xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-xs transition-colors active:scale-[0.99]"
          >
            {dayLog.moodScore ? (
              <>
                <Pencil className="w-4 h-4 shrink-0" />
                <span>{isEn ? 'Edit Mood' : 'แก้อารมณ์'}</span>
              </>
            ) : (
              <>
                <Plus className="w-4 h-4 shrink-0" />
                <span>{isEn ? 'Log Mood' : 'บันทึกอารมณ์'}</span>
              </>
            )}
          </button>
        ) : (
          (onAddPeriodCycle || onUpdatePeriodCycle) && (
            <button
              type="button"
              onClick={() => setShowPeriodSheet(true)}
              className="w-full min-h-[48px] px-4 rounded-2xl bg-[#C4557A] hover:bg-[#AA4366] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-xs transition-colors active:scale-[0.99]"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>{isEn ? 'Log Period / Symptoms' : 'บันทึกรอบเดือน / อาการ'}</span>
            </button>
          )
        )}
      </section>

      {/* Main Content: Calendar + Selected Day Detail Card (Left) & Dedicated Summary/Forecast (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 space-y-4">
          {/* Dedicated Monthly Calendar (Mood-only OR Period-only) */}
          <section className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-4 sm:p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">{monthLabel}</h3>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => shiftMonth(-1)}
                  aria-label={isEn ? 'Previous month' : 'เดือนก่อนหน้า'}
                  className="w-8 h-8 rounded-xl border border-black/10 dark:border-white/12 flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => shiftMonth(1)}
                  aria-label={isEn ? 'Next month' : 'เดือนถัดไป'}
                  className="w-8 h-8 rounded-xl border border-black/10 dark:border-white/12 flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
              {weekdayLabels.map((w) => (
                <div key={w} className="py-1 font-medium">
                  {w}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
              {monthGrid.map((cell) => {
                if (cell.day === 0) return <div key={cell.key} />;
                const log = dailyLogs[cell.key];
                const moodMeta = isMoodMode && log?.moodScore ? MOOD_META[log.moodScore] : null;
                const isSelected = cell.key === selectedDate;
                const isToday = cell.key === todayKey;

                const isLoggedPeriod =
                  isPeriodMode && showPeriodVisuals && periodCalendarDots.loggedDays.has(cell.key);
                const hasPeriodSymptoms =
                  isPeriodMode && showPeriodVisuals && periodCalendarDots.symptomDays.has(cell.key);
                const isPredPeriod =
                  isPeriodMode &&
                  showPeriodVisuals &&
                  !isLoggedPeriod &&
                  periodCalendarDots.predictedPeriodDays.has(cell.key);
                const isOvul =
                  isPeriodMode && showPeriodVisuals && periodCalendarDots.ovulationDays.has(cell.key);
                const isFertile =
                  isPeriodMode &&
                  showPeriodVisuals &&
                  !isOvul &&
                  !isLoggedPeriod &&
                  periodCalendarDots.fertileDays.has(cell.key);

                const tooltipParts = [cell.key];
                if (moodMeta) tooltipParts.push(isEn ? moodMeta.labelEn : moodMeta.labelTh);
                if (isLoggedPeriod) tooltipParts.push(isEn ? 'Period / Symptoms' : 'รอบเดือน / อาการ');
                else if (isPredPeriod)
                  tooltipParts.push(isEn ? 'Predicted period' : 'คาดว่ามีรอบเดือน');
                if (isOvul) tooltipParts.push(isEn ? 'Ovulation' : 'วันตกไข่');
                else if (isFertile) tooltipParts.push(isEn ? 'Fertile window' : 'ช่วงไข่ตก');

                const periodDiscClass = isLoggedPeriod
                  ? 'bg-[#C4557A]/22 border-[1.5px] border-[#C4557A] text-[#9E3558] dark:text-[#F5A8C2] font-semibold'
                  : isPredPeriod
                  ? 'border-[1.5px] border-dashed border-[#C4557A]/80 bg-[#FCE0EA]/60 dark:bg-[#5E283B]/45 text-[#9E3558] dark:text-[#F5A8C2] font-medium'
                  : isOvul
                  ? 'bg-[#7C5BA6]/22 border-[1.5px] border-[#7C5BA6] text-[#5B3B85] dark:text-[#D5BDF5] font-semibold'
                  : isFertile
                  ? 'bg-[#A584D6]/14 border border-[#A584D6]/60 text-[#5B3B85] dark:text-[#D5BDF5] font-medium'
                  : isToday
                  ? 'border-[1.5px] border-[#C4557A] text-[#C4557A] dark:text-[#F4A2BF] font-semibold'
                  : 'border border-transparent text-[#324039] dark:text-[#D5DFD8]';

                return (
                  <button
                    key={cell.key}
                    type="button"
                    onClick={() => onSelectDate(cell.key)}
                    title={tooltipParts.join(' · ')}
                    className={`relative min-h-[48px] rounded-2xl flex items-center justify-center transition-all ${
                      isSelected
                        ? 'bg-[#FAF8F4] dark:bg-white/10 ring-2 ring-[#1A2620] dark:ring-[#EDF2EE]'
                        : 'hover:bg-black/[0.03] dark:hover:bg-white/[0.04]'
                    }`}
                  >
                    {isMoodMode ? (
                      <span
                        style={
                          moodMeta
                            ? {
                                backgroundColor: `${moodMeta.colorHex}33`,
                                borderColor: moodMeta.colorHex,
                              }
                            : undefined
                        }
                        className={`w-9 h-9 rounded-full flex items-center justify-center font-mono-num text-xs transition-transform ${
                          moodMeta
                            ? 'border-[1.5px] font-semibold text-[#1A2620] dark:text-[#EDF2EE]'
                            : isToday
                            ? 'border-[1.5px] border-[#2F6B4F] text-[#2F6B4F] dark:text-[#7AC49D] font-semibold'
                            : 'border border-transparent text-[#324039] dark:text-[#D5DFD8]'
                        }`}
                      >
                        {cell.day}
                      </span>
                    ) : (
                      <>
                        <span
                          className={`w-9 h-9 rounded-full flex items-center justify-center font-mono-num text-xs transition-transform ${periodDiscClass}`}
                        >
                          {cell.day}
                        </span>
                        {hasPeriodSymptoms && (
                          <span
                            aria-hidden="true"
                            className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#C4557A] ring-2 ring-white dark:ring-[#17211C]"
                          />
                        )}
                      </>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Clean Legend */}
            <div className="pt-2.5 border-t border-black/6 dark:border-white/8 flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
              {isMoodMode ? (
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3.5 h-3.5 rounded-full bg-[#2F6B4F]/25 border border-[#2F6B4F]" />
                  {isEn ? 'Circle color = Mood level' : 'สีวงกลม = ระดับอารมณ์'}
                </span>
              ) : showPeriodVisuals ? (
                <>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-full bg-[#C4557A]/25 border border-[#C4557A]" />
                    {isEn ? 'Period' : 'มีรอบเดือน'}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-full border border-dashed border-[#C4557A] bg-[#FCE0EA] dark:bg-[#5E283B]" />
                    {isEn ? 'Predicted' : 'คาดการณ์รอบถัดไป'}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-full bg-[#7C5BA6]/25 border border-[#7C5BA6]" />
                    {isEn ? 'Ovulation' : 'วันตกไข่'}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-full bg-[#A584D6]/20 border border-[#A584D6]" />
                    {isEn ? 'Fertile window' : 'ช่วงไข่ตก'}
                  </span>
                </>
              ) : (
                <span className="inline-flex items-center gap-1 text-[#5E6B63] dark:text-[#98A69D]">
                  <EyeOff className="w-3 h-3" />
                  {isEn ? 'Period markers hidden (Privacy Mode)' : 'ซ่อนข้อมูลรอบเดือนชั่วคราวในโหมดส่วนตัว'}
                </span>
              )}
            </div>
          </section>

          {/* Immediate Selected-Date Detail Summary Card Right Below Calendar */}
          <section
            aria-live="polite"
            className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-4 sm:p-5 space-y-3.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-black/6 dark:border-white/8">
              <div className="min-w-0">
                <div className="text-[11px] font-medium text-[#5E6B63] dark:text-[#98A69D]">
                  {isPeriodMode
                    ? isEn
                      ? 'Cycle Details for Selected Day'
                      : 'รายละเอียดรอบเดือนประจำวัน'
                    : isEn
                    ? 'Mood Details for Selected Day'
                    : 'สรุปอารมณ์ประจำวัน'}
                </div>
                <h3 className="text-sm sm:text-base font-semibold leading-snug break-words">
                  {getThaiFullDate(selectedDateObj, language)}
                </h3>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {isMoodMode ? (
                  <button
                    type="button"
                    onClick={() => setShowMoodSheet(true)}
                    className="min-h-[34px] px-3 rounded-xl bg-[#2F6B4F]/10 text-[#2F6B4F] dark:text-[#7AC49D] text-xs font-semibold hover:bg-[#2F6B4F]/18 transition-colors"
                  >
                    {dayLog.moodScore
                      ? isEn
                        ? 'Edit Mood'
                        : 'แก้อารมณ์'
                      : isEn
                      ? '+ Log Mood'
                      : '+ บันทึกอารมณ์'}
                  </button>
                ) : (
                  (onAddPeriodCycle || onUpdatePeriodCycle) && (
                    <button
                      type="button"
                      onClick={() => setShowPeriodSheet(true)}
                      className="min-h-[34px] px-3 rounded-xl bg-[#C4557A]/10 text-[#A83E62] dark:text-[#F4A2BF] text-xs font-semibold hover:bg-[#C4557A]/18 transition-colors"
                    >
                      {matchingCycleForSelectedDate
                        ? isEn
                          ? 'Edit Period'
                          : 'แก้รอบเดือน'
                        : isEn
                        ? '+ Log Period'
                        : '+ บันทึกรอบเดือน'}
                    </button>
                  )
                )}
              </div>
            </div>

            {isMoodMode ? (
              <>
                {/* 1. Mood & Activities Row */}
                <div className="space-y-2">
                  <div className="text-xs font-medium text-[#5E6B63] dark:text-[#98A69D]">
                    {isEn ? 'Mood & Activities' : 'อารมณ์และกิจกรรม'}
                  </div>
                  {dayLog.moodScore ? (
                    <div className="flex items-start gap-3">
                      <span
                        className="w-10 h-10 rounded-full flex items-center justify-center text-xl shrink-0 border-2"
                        style={{
                          backgroundColor: `${MOOD_META[dayLog.moodScore].colorHex}26`,
                          borderColor: MOOD_META[dayLog.moodScore].colorHex,
                        }}
                        aria-hidden="true"
                      >
                        {MOOD_META[dayLog.moodScore].emoji}
                      </span>
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
                          <span
                            className="font-semibold"
                            style={{ color: MOOD_META[dayLog.moodScore].colorHex }}
                          >
                            {isEn
                              ? MOOD_META[dayLog.moodScore].labelEn
                              : MOOD_META[dayLog.moodScore].labelTh}
                          </span>
                          {(dayLog.subEmotions || []).length > 0 && (
                            <span className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
                              ·{' '}
                              {(dayLog.subEmotions || [])
                                .map((id) => formatSubEmotionLabel(id, language))
                                .join(', ')}
                            </span>
                          )}
                        </div>
                        {selectedDayActivities.length > 0 && (
                          <div className="text-xs text-[#324039] dark:text-[#C5D1CA] flex flex-wrap gap-x-2.5 gap-y-1">
                            {selectedDayActivities.map((act) => (
                              <span key={act.id} className="inline-flex items-center gap-1">
                                <span aria-hidden="true">{act.emoji}</span>
                                <span>{isEn ? act.labelEn || act.labelTh : act.labelTh}</span>
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
                      {isEn
                        ? 'No mood logged for this day yet.'
                        : 'ยังไม่ได้บันทึกอารมณ์ของวันนี้ แตะ "+ บันทึกอารมณ์" เพื่อเช็กอินได้เลย'}
                    </p>
                  )}
                </div>

                {/* 2. Mood Reflection Note Row */}
                <div className="pt-3 border-t border-black/6 dark:border-white/8 space-y-1">
                  <div className="text-xs font-medium text-[#5E6B63] dark:text-[#98A69D] flex items-center gap-1.5">
                    <NotebookPen className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D]" />
                    <span>{isEn ? 'Daily Note' : 'โน้ตความรู้สึก'}</span>
                  </div>
                  {dayLog.moodReason ? (
                    <p className="text-xs sm:text-sm text-[#1A2620] dark:text-[#E8ECE9] leading-relaxed whitespace-pre-wrap">
                      {dayLog.moodReason}
                    </p>
                  ) : (
                    <p className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
                      {isEn ? 'No reflection note written for this day.' : 'ยังไม่มีโน้ตบันทึกในวันนี้'}
                    </p>
                  )}
                </div>
              </>
            ) : (
              /* Period & Physical Symptoms Row */
              <div className="space-y-1.5">
                <div className="text-xs font-medium text-[#5E6B63] dark:text-[#98A69D] flex items-center gap-1.5">
                  <Droplets className="w-3.5 h-3.5 text-[#C4557A]" />
                  <span>{isEn ? 'Cycle & Physical Symptoms' : 'รอบเดือนและอาการทางกาย'}</span>
                </div>
                {hidePeriodPrivacy ? (
                  <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] flex items-center gap-1.5">
                    <EyeOff className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {isEn
                        ? 'Hidden temporarily while Privacy Mode is on.'
                        : 'ซ่อนข้อมูลรอบเดือนชั่วคราวในโหมดความเป็นส่วนตัว'}
                    </span>
                  </p>
                ) : matchingCycleForSelectedDate ? (
                  <div className="space-y-1.5 text-xs">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[#A83E62] dark:text-[#F4A2BF] font-medium">
                      <span>
                        {isEn
                          ? `Period active (started ${formatShortThaiOrEnDate(matchingCycleForSelectedDate.startDate, language)})`
                          : `ช่วงมีรอบเดือน (เริ่ม ${formatShortThaiOrEnDate(matchingCycleForSelectedDate.startDate, language)})`}
                      </span>
                      {matchingCycleForSelectedDate.flow && (
                        <span className="text-[#5E6B63] dark:text-[#98A69D] font-normal">
                          · {isEn ? 'Flow:' : 'ปริมาณ:'}{' '}
                          {isEn
                            ? PERIOD_FLOW_META[matchingCycleForSelectedDate.flow].en
                            : PERIOD_FLOW_META[matchingCycleForSelectedDate.flow].th}
                        </span>
                      )}
                    </div>
                    {selectedDaySymptoms.length > 0 && (
                      <div className="text-[#324039] dark:text-[#C5D1CA] flex flex-wrap gap-x-2.5 gap-y-1">
                        {selectedDaySymptoms.map((sym) => (
                          <span key={sym.id} className="inline-flex items-center gap-1">
                            <span aria-hidden="true">{sym.emoji}</span>
                            <span>{isEn ? sym.en : sym.th}</span>
                          </span>
                        ))}
                      </div>
                    )}
                    {matchingCycleForSelectedDate.note && (
                      <p className="text-[#5E6B63] dark:text-[#98A69D] leading-relaxed">
                        “{matchingCycleForSelectedDate.note}”
                      </p>
                    )}
                  </div>
                ) : selectedDateIsPredictedPeriod ||
                  selectedDateIsOvulation ||
                  selectedDateIsFertile ? (
                  <p className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
                    {selectedDateIsPredictedPeriod
                      ? isEn
                        ? 'Predicted period window based on your past cycles.'
                        : 'คาดการณ์ว่าเป็นช่วงมีรอบเดือนจากสถิติรอบที่ผ่านมา'
                      : selectedDateIsOvulation
                      ? isEn
                        ? 'Estimated ovulation day.'
                        : 'คาดการณ์ว่าเป็นวันตกไข่'
                      : isEn
                      ? 'Estimated fertile window.'
                      : 'คาดการณ์ว่าเป็นช่วงวันไข่ตก'}
                  </p>
                ) : (
                  <p className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
                    {isEn
                      ? 'No period or physical symptoms logged on this day.'
                      : 'ไม่มีบันทึกรอบเดือนหรืออาการทางกายในวันนี้'}
                  </p>
                )}
              </div>
            )}
          </section>
        </div>

        {/* Right Column: Monthly Mood Summary (Mood Mode) OR Cycle Forecast & History (Period Mode) */}
        <div className="lg:col-span-5 space-y-5">
          {isMoodMode ? (
            <section className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                <h3 className="text-sm font-semibold flex items-center gap-1.5 min-w-0">
                  <Heart className="w-4 h-4 text-[#C44D6D] shrink-0" />
                  <span className="whitespace-normal break-words leading-snug">
                    {isEn ? 'Monthly Mood Summary' : 'สรุปอารมณ์ประจำเดือน'}
                  </span>
                </h3>
                <span className="text-xs font-mono-num text-[#5E6B63] dark:text-[#98A69D] whitespace-nowrap">
                  {monthStats.loggedDays} {isEn ? 'days' : 'วัน'}
                  {monthStats.avgScore !== null && ` · ${monthStats.avgScore.toFixed(1)}/5`}
                </span>
              </div>

              <div className="space-y-2.5">
                {([5, 4, 3, 2, 1] as const).map((score) => {
                  const meta = MOOD_META[score];
                  const count = monthStats.counts[score];
                  const pct =
                    monthStats.loggedDays > 0
                      ? Math.round((count / monthStats.loggedDays) * 100)
                      : 0;
                  return (
                    <div
                      key={score}
                      data-no-elderly-wrap="true"
                      className="flex items-center gap-2.5 text-xs"
                    >
                      <span className="min-w-[7.25rem] sm:min-w-[7.5rem] shrink-0 whitespace-nowrap leading-snug">
                        {meta.emoji} {isEn ? meta.shortEn : meta.shortTh}
                      </span>
                      <div className="flex-1 min-w-[44px] h-2 rounded-full bg-black/6 dark:bg-white/10 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: meta.colorHex,
                          }}
                        />
                      </div>
                      <span className="w-8 shrink-0 text-right font-mono-num text-[#5E6B63] dark:text-[#98A69D]">
                        {count}
                      </span>
                    </div>
                  );
                })}
              </div>

              {monthStats.topHappyActivities.length > 0 && (
                <div className="pt-3 border-t border-black/6 dark:border-white/8 space-y-2">
                  <div className="text-xs font-medium text-[#2F6B4F] dark:text-[#7AC49D] flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>
                      {isEn
                        ? 'Activities on your happiest days'
                        : 'กิจกรรมที่มักทำในวันที่อารมณ์ดี'}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-x-3 gap-y-1.5 text-xs text-[#324039] dark:text-[#C5D1CA]">
                    {monthStats.topHappyActivities.map(({ act, count }) =>
                      act ? (
                        <span key={act.id} className="inline-flex items-center gap-1">
                          <span>{act.emoji}</span>
                          <span>{isEn ? act.labelEn || act.labelTh : act.labelTh}</span>
                          <span className="font-mono-num text-[#5E6B63] dark:text-[#98A69D]">
                            ({count})
                          </span>
                        </span>
                      ) : null
                    )}
                  </div>
                </div>
              )}
            </section>
          ) : (
            <section className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold flex items-center gap-1.5 min-w-0">
                  <Sparkles className="w-4 h-4 text-[#C4557A] shrink-0" />
                  <span className="whitespace-normal break-words leading-snug">
                    {isEn ? 'Cycle & Ovulation Forecast' : 'การพยากรณ์วันตกไข่ & รอบถัดไป'}
                  </span>
                </h3>
                {showPeriodVisuals && periodSummary.hasData && periodSummary.currentCycleDay && (
                  <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[#FFF0F5] dark:bg-[#2A1820] text-[#A83E62] dark:text-[#F4A2BF] whitespace-nowrap">
                    {isEn
                      ? `Day ${periodSummary.currentCycleDay}`
                      : `วันที่ ${periodSummary.currentCycleDay} ของรอบ`}
                  </span>
                )}
              </div>

              {hidePeriodPrivacy ? (
                <div className="rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 p-4 text-center space-y-2.5">
                  <EyeOff className="w-5 h-5 mx-auto text-[#5E6B63] dark:text-[#98A69D]" />
                  <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] leading-relaxed">
                    {isEn
                      ? 'Cycle predictions are hidden while Privacy Mode is enabled.'
                      : 'ซ่อนข้อมูลการพยากรณ์ชั่วคราวในโหมดความเป็นส่วนตัว'}
                  </p>
                  <button
                    type="button"
                    onClick={togglePeriodPrivacy}
                    className="min-h-[36px] px-3.5 rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#17211C] text-xs font-semibold hover:border-[#C4557A]"
                  >
                    {isEn ? 'Show Forecast' : 'แสดงข้อมูลรอบเดือน'}
                  </button>
                </div>
              ) : !periodSummary.hasData ? (
                <div className="rounded-2xl bg-[#FFF8FA] dark:bg-[#24161D] border border-[#F0C4D4]/65 dark:border-[#C4557A]/30 p-4 space-y-2.5">
                  <p className="text-xs sm:text-sm text-[#324039] dark:text-[#D5DFD8] leading-relaxed">
                    {isEn
                      ? 'Log the start date of your latest period to unlock automatic next-cycle and ovulation forecasts.'
                      : 'บันทึกวันแรกของรอบเดือนล่าสุด เพื่อให้ระบบช่วยคำนวณวันตกไข่ ช่วงไข่ตก และรอบเดือนถัดไปให้อัตโนมัติ'}
                  </p>
                  {(onAddPeriodCycle || onUpdatePeriodCycle) && (
                    <button
                      type="button"
                      onClick={() => setShowPeriodSheet(true)}
                      className="min-h-[38px] px-3.5 rounded-xl bg-[#C4557A] hover:bg-[#AA4366] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{isEn ? 'Log Latest Period' : 'บันทึกวันเริ่มรอบเดือนล่าสุด'}</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  {/* Current Phase Label */}
                  <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/6 dark:border-white/8 text-xs">
                    <span className="text-[#5E6B63] dark:text-[#98A69D]">
                      {isEn ? 'Current phase' : 'ช่วงปัจจุบัน'}
                    </span>
                    <span className="font-semibold text-[#1A2620] dark:text-[#EDF2EE]">
                      {getCyclePhaseLabel(periodSummary.currentPhase, isEn)}
                    </span>
                  </div>

                  {/* Next Period Prediction */}
                  {periodSummary.nextPeriodStart && (
                    <div className="rounded-2xl bg-[#FFF5F8] dark:bg-[#24161D] border border-[#F0C4D4]/75 dark:border-[#C4557A]/35 p-3.5 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#A83E62] dark:text-[#F4A2BF] flex items-center gap-1.5">
                          <Droplets className="w-3.5 h-3.5 shrink-0" />
                          <span>{isEn ? 'Next Period' : 'รอบเดือนถัดไป (คาดการณ์)'}</span>
                        </span>
                        {periodSummary.daysUntilNextPeriod !== null && (
                          <span className="text-[11px] font-semibold font-mono-num text-[#A83E62] dark:text-[#F4A2BF] whitespace-nowrap">
                            {periodSummary.isCurrentlyOnPeriod
                              ? isEn
                                ? 'Active now'
                                : 'กำลังมีรอบเดือน'
                              : periodSummary.daysUntilNextPeriod === 0
                              ? isEn
                                ? 'Expected today'
                                : 'คาดว่ามาวันนี้'
                              : periodSummary.daysUntilNextPeriod > 0
                              ? isEn
                                ? `In ${periodSummary.daysUntilNextPeriod}d`
                                : `อีก ${periodSummary.daysUntilNextPeriod} วัน`
                              : isEn
                              ? `${Math.abs(periodSummary.daysUntilNextPeriod)}d late`
                              : `เลยกำหนด ${Math.abs(periodSummary.daysUntilNextPeriod)} วัน`}
                          </span>
                        )}
                      </div>
                      <div className="text-sm font-semibold font-mono-num text-[#1A2620] dark:text-[#EDF2EE]">
                        {formatShortThaiOrEnDate(periodSummary.nextPeriodStart, language)}
                        {periodSummary.nextPeriodEnd
                          ? ` – ${formatShortThaiOrEnDate(periodSummary.nextPeriodEnd, language)}`
                          : ''}
                      </div>
                    </div>
                  )}

                  {/* Ovulation & Fertile Window Prediction */}
                  {periodSummary.ovulationDate && (
                    <div className="rounded-2xl bg-[#F8F5FD] dark:bg-[#1D1826] border border-[#D3C1EC]/75 dark:border-[#7C5BA6]/35 p-3.5 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#6A4596] dark:text-[#CBAEF2] flex items-center gap-1.5">
                          <Flower2 className="w-3.5 h-3.5 shrink-0" />
                          <span>{isEn ? 'Ovulation Day' : 'วันตกไข่ (คาดการณ์)'}</span>
                        </span>
                        {periodSummary.daysUntilOvulation !== null && (
                          <span className="text-[11px] font-semibold font-mono-num text-[#6A4596] dark:text-[#CBAEF2] whitespace-nowrap">
                            {periodSummary.isOvulationDay
                              ? isEn
                                ? 'Today'
                                : 'วันนี้'
                              : periodSummary.daysUntilOvulation > 0
                              ? isEn
                                ? `In ${periodSummary.daysUntilOvulation}d`
                                : `อีก ${periodSummary.daysUntilOvulation} วัน`
                              : isEn
                              ? `${Math.abs(periodSummary.daysUntilOvulation)}d ago`
                              : `ผ่านมา ${Math.abs(periodSummary.daysUntilOvulation)} วัน`}
                          </span>
                        )}
                      </div>
                      <div className="text-sm font-semibold font-mono-num text-[#1A2620] dark:text-[#EDF2EE]">
                        {formatShortThaiOrEnDate(periodSummary.ovulationDate, language)}
                      </div>
                      {periodSummary.fertileWindowStart && periodSummary.fertileWindowEnd && (
                        <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                          {isEn ? 'Fertile window:' : 'ช่วงไข่ตก:'}{' '}
                          <span className="font-mono-num font-medium">
                            {formatShortThaiOrEnDate(periodSummary.fertileWindowStart, language)} –{' '}
                            {formatShortThaiOrEnDate(periodSummary.fertileWindowEnd, language)}
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Average Cycle Stats */}
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/6 dark:border-white/8 p-3">
                      <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                        {isEn ? 'Avg. Cycle' : 'ความยาวรอบเฉลี่ย'}
                      </div>
                      <div className="text-sm font-semibold font-mono-num mt-0.5">
                        {periodSummary.averageCycleLength} {isEn ? 'days' : 'วัน'}
                      </div>
                    </div>
                    <div className="rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/6 dark:border-white/8 p-3">
                      <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                        {isEn ? 'Avg. Period' : 'จำนวนวันมีรอบเดือน'}
                      </div>
                      <div className="text-sm font-semibold font-mono-num mt-0.5">
                        {periodSummary.averagePeriodLength} {isEn ? 'days' : 'วัน'}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Direct History & Settings Utility Buttons */}
              <div className="pt-2 border-t border-black/6 dark:border-white/8 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setPeriodHistoryOpen((v) => !v);
                    setPeriodSettingsOpen(false);
                  }}
                  className="flex-1 min-h-[38px] px-3 rounded-xl border border-black/10 dark:border-white/15 text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:border-[#C4557A] transition-colors"
                >
                  <CalendarDays className="w-3.5 h-3.5 text-[#C4557A] shrink-0" />
                  <span>
                    {isEn
                      ? `History (${periodLogs.length})`
                      : `ประวัติรอบเดือน (${periodLogs.length})`}
                  </span>
                </button>
                {onUpdatePeriodSettings && (
                  <button
                    type="button"
                    onClick={() => {
                      setPeriodSettingsOpen((v) => !v);
                      setPeriodHistoryOpen(false);
                    }}
                    className="flex-1 min-h-[38px] px-3 rounded-xl border border-black/10 dark:border-white/15 text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:border-[#C4557A] transition-colors"
                  >
                    <Settings2 className="w-3.5 h-3.5 text-[#5E6B63] dark:text-[#98A69D] shrink-0" />
                    <span>{isEn ? 'Cycle Settings' : 'ตั้งค่ารอบเดือน'}</span>
                  </button>
                )}
              </div>

              {/* Inline Cycle Settings Drawer inside Period Page */}
              {periodSettingsOpen && onUpdatePeriodSettings && !showPeriodSheet && (
                <div className="rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 p-3.5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold flex items-center gap-1.5">
                      <Bell className="w-3.5 h-3.5 text-[#C4557A]" />
                      {isEn ? 'Forecast & Reminder Settings' : 'ตั้งค่าการคำนวณ & แจ้งเตือน'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setPeriodSettingsOpen(false)}
                      className="text-xs text-[#5E6B63]"
                    >
                      <ChevronUp className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div>
                      <label className="block text-[11px] text-[#5E6B63] dark:text-[#98A69D] mb-1">
                        {isEn ? 'Cycle length (days)' : 'ความยาวรอบ (วัน)'}
                      </label>
                      <input
                        type="number"
                        min={20}
                        max={45}
                        value={periodSettings.defaultCycleLength}
                        onChange={(e) =>
                          onUpdatePeriodSettings({
                            defaultCycleLength: Math.min(
                              45,
                              Math.max(20, Number(e.target.value) || 28)
                            ),
                          })
                        }
                        className="w-full min-h-[38px] rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-3 text-sm font-mono-num"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#5E6B63] dark:text-[#98A69D] mb-1">
                        {isEn ? 'Period days' : 'วันมีประจำเดือน'}
                      </label>
                      <input
                        type="number"
                        min={2}
                        max={10}
                        value={periodSettings.defaultPeriodLength}
                        onChange={(e) =>
                          onUpdatePeriodSettings({
                            defaultPeriodLength: Math.min(
                              10,
                              Math.max(2, Number(e.target.value) || 5)
                            ),
                          })
                        }
                        className="w-full min-h-[38px] rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-3 text-sm font-mono-num"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#5E6B63] dark:text-[#98A69D] mb-1">
                        {isEn ? 'Alert before (d)' : 'เตือนล่วงหน้า (วัน)'}
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={7}
                        value={periodSettings.remindPeriodDaysBefore}
                        onChange={(e) =>
                          onUpdatePeriodSettings({
                            remindPeriodDaysBefore: Math.min(
                              7,
                              Math.max(1, Number(e.target.value) || 3)
                            ),
                          })
                        }
                        className="w-full min-h-[38px] rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-3 text-sm font-mono-num"
                      />
                    </div>
                  </div>
                  <label className="flex items-center gap-2 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={periodSettings.remindOvulation}
                      onChange={(e) =>
                        onUpdatePeriodSettings({ remindOvulation: e.target.checked })
                      }
                      className="w-4 h-4 accent-[#7C5BA6]"
                    />
                    <span>
                      {isEn
                        ? 'Notify on fertile window & ovulation day'
                        : 'แจ้งเตือนช่วงวันตกไข่และวันไข่ตกคาดการณ์'}
                    </span>
                  </label>
                </div>
              )}

              {/* Inline Cycle History Drawer inside Period Page */}
              {periodHistoryOpen && !showPeriodSheet && (
                <div className="rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 p-3.5 space-y-2">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span>{isEn ? 'Past Cycles' : 'ประวัติรอบเดือนย้อนหลัง'}</span>
                    <button
                      type="button"
                      onClick={() => setPeriodHistoryOpen(false)}
                      className="text-[#5E6B63]"
                    >
                      <ChevronDown className="w-4 h-4 rotate-180" />
                    </button>
                  </div>
                  {periodSummary.history.length === 0 ? (
                    <p className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
                      {isEn ? 'No cycles recorded yet.' : 'ยังไม่มีประวัติการบันทึกรอบเดือน'}
                    </p>
                  ) : (
                    <div className="space-y-1.5 max-h-56 overflow-y-auto">
                      {periodSummary.history.map((item) => (
                        <div
                          key={item.entry.id}
                          className="p-2.5 rounded-xl bg-white dark:bg-[#141D18] border border-black/6 dark:border-white/8 flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="font-semibold font-mono-num">
                              {formatShortThaiOrEnDate(item.entry.startDate, language)}
                              {item.entry.endDate
                                ? ` – ${formatShortThaiOrEnDate(item.entry.endDate, language)}`
                                : ''}{' '}
                              <span className="font-normal text-[#5E6B63] dark:text-[#98A69D]">
                                ({item.durationDays} {isEn ? 'd' : 'วัน'})
                              </span>
                            </div>
                            <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] leading-snug break-words">
                              {item.intervalFromPrev
                                ? isEn
                                  ? `Cycle: ${item.intervalFromPrev}d`
                                  : `ระยะห่างรอบ: ${item.intervalFromPrev} วัน`
                                : isEn
                                ? 'Baseline cycle'
                                : 'รอบอ้างอิงเริ่มต้น'}
                              {item.entry.symptoms && item.entry.symptoms.length > 0
                                ? ` · ${item.entry.symptoms.length} ${isEn ? 'symptoms' : 'อาการ'}`
                                : ''}
                            </div>
                          </div>
                          {onDeletePeriodCycle && (
                            <button
                              type="button"
                              onClick={() => onDeletePeriodCycle(item.entry.id)}
                              aria-label={isEn ? 'Delete cycle entry' : 'ลบบันทึกรอบเดือนนี้'}
                              className="p-1.5 rounded-lg text-[#5E6B63] hover:text-rose-600 hover:bg-rose-500/10 shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </section>
          )}
        </div>
      </div>

      {/* DEDICATED MODAL 1: Quick Mood Check-in Sheet */}
      {showMoodSheet && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setShowMoodSheet(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl bg-white dark:bg-[#17211C] rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 pb-safe border border-black/10 dark:border-white/10 shadow-xl space-y-4 max-h-[90dvh] overflow-y-auto overscroll-contain"
          >
            <div className="w-10 h-1 rounded-full bg-black/15 dark:bg-white/20 mx-auto sm:hidden" />
            <div className="flex items-center justify-between gap-2">
              <div className="flex-1 min-w-0">
                <h3 className="text-base font-semibold leading-snug break-words">
                  {isEn ? 'Log Daily Mood' : 'บันทึกอารมณ์ประจำวัน'}
                </h3>
                <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] leading-snug break-words">
                  {getThaiFullDate(selectedDateObj, language)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowMoodSheet(false)}
                aria-label={isEn ? 'Close' : 'ปิด'}
                className="w-9 h-9 rounded-xl flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4">
              {/* 5-Level Mood Selector */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#5E6B63] dark:text-[#98A69D]">
                    {isEn ? 'How did you feel?' : 'วันนี้รู้สึกอย่างไรบ้าง?'}
                  </span>
                  {dayLog.moodScore && (
                    <span
                      className="text-xs font-semibold leading-snug break-words text-right"
                      style={{ color: MOOD_META[dayLog.moodScore].colorHex }}
                    >
                      {MOOD_META[dayLog.moodScore].emoji}{' '}
                      {isEn
                        ? MOOD_META[dayLog.moodScore].shortEn
                        : MOOD_META[dayLog.moodScore].shortTh}
                      {(dayLog.subEmotions || []).length > 0 &&
                        ` • ${(dayLog.subEmotions || [])
                          .map((id) => formatSubEmotionLabel(id, language))
                          .join(', ')}`}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-5 gap-1">
                  {([5, 4, 3, 2, 1] as const).map((score) => {
                    const meta = MOOD_META[score];
                    const selected = dayLog.moodScore === score;
                    return (
                      <button
                        key={score}
                        type="button"
                        onClick={() => {
                          const validIds = new Set(
                            SUB_EMOTION_GROUPS[score].options.map((o) => o.id)
                          );
                          const preserved = (dayLog.subEmotions || []).filter((id) =>
                            validIds.has(id)
                          );
                          onUpdateDailyLog(selectedDate, {
                            moodScore: score,
                            subEmotions: preserved,
                          });
                          setSubEmotionOpen(true);
                          onActionToast?.(
                            isEn
                              ? `Mood saved: ${meta.emoji} ${meta.shortEn}`
                              : `บันทึกอารมณ์แล้ว: ${meta.emoji} ${meta.shortTh}`
                          );
                        }}
                        title={isEn ? meta.labelEn : meta.labelTh}
                        className={`min-h-[68px] px-0.5 rounded-2xl border-2 flex flex-col items-center justify-center gap-1 transition-all ${
                          selected
                            ? 'shadow-sm'
                            : 'border-black/10 dark:border-white/10 hover:border-black/25 bg-[#FAF8F4]/70 dark:bg-white/5'
                        }`}
                        style={
                          selected
                            ? {
                                borderColor: meta.colorHex,
                                backgroundColor: `${meta.colorHex}1C`,
                              }
                            : undefined
                        }
                      >
                        <span className="text-2xl leading-none" aria-hidden="true">
                          {meta.emoji}
                        </span>
                        <span className="text-[11px] font-medium leading-tight text-center whitespace-nowrap">
                          {isEn ? meta.shortEn : meta.shortTh}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {dayLog.moodScore && subEmotionOpen && (
                  <SubEmotionPicker
                    moodScore={dayLog.moodScore}
                    selected={dayLog.subEmotions || []}
                    language={language}
                    compact
                    onChange={(next) =>
                      onUpdateDailyLog(selectedDate, { subEmotions: next })
                    }
                    onSkip={() => setSubEmotionOpen(false)}
                    onDone={() => setSubEmotionOpen(false)}
                  />
                )}
                {dayLog.moodScore && !subEmotionOpen && (
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                    <span className="leading-snug break-words">
                      {(dayLog.subEmotions || []).length > 0
                        ? (dayLog.subEmotions || [])
                            .map((id) => formatSubEmotionLabel(id, language))
                            .join(' · ')
                        : isEn
                        ? 'Want to pinpoint the feeling?'
                        : 'ระบุความรู้สึกย่อยเพิ่มเติมได้นะ'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSubEmotionOpen(true)}
                      className="font-semibold text-[#2F6B4F] dark:text-[#7AC49D] hover:underline shrink-0"
                    >
                      {(dayLog.subEmotions || []).length > 0
                        ? isEn
                          ? 'Edit details'
                          : 'แก้ไขความรู้สึกย่อย'
                        : isEn
                        ? '+ Add nuance'
                        : '+ ระบุเพิ่ม'}
                    </button>
                  </div>
                )}
              </div>

              {/* Daily Activities Picker */}
              <div className="space-y-2.5 pt-3 border-t border-black/6 dark:border-white/8">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#5E6B63] dark:text-[#98A69D]">
                    {isEn ? 'Activities & Moments' : 'กิจกรรมที่ทำวันนี้'}
                  </span>
                  {onAddCustomActivity && (
                    <button
                      type="button"
                      onClick={() => setAddingActivity((v) => !v)}
                      className="text-xs font-medium text-[#2F6B4F] dark:text-[#7AC49D] hover:underline"
                    >
                      {addingActivity
                        ? isEn
                          ? 'Close'
                          : 'ปิด'
                        : isEn
                        ? '+ Custom Activity'
                        : '+ เพิ่มกิจกรรมเอง'}
                    </button>
                  )}
                </div>

                {addingActivity && onAddCustomActivity && (
                  <div className="p-3 rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/10 dark:border-white/12 space-y-2.5">
                    <div className="flex gap-1.5">
                      <span className="w-10 h-10 rounded-xl bg-white dark:bg-[#101714] border border-black/10 flex items-center justify-center text-base shrink-0">
                        {newActEmoji}
                      </span>
                      <input
                        type="text"
                        value={newActLabel}
                        onChange={(e) => setNewActLabel(e.target.value)}
                        placeholder={
                          isEn
                            ? 'Activity name...'
                            : 'ชื่อกิจกรรม เช่น เล่นกับแมว, ทำกับข้าว...'
                        }
                        className="flex-1 min-w-0 h-10 rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-3 text-xs"
                      />
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {ACTIVITY_EMOJI_CHOICES.slice(0, 14).map((em) => (
                        <button
                          key={em}
                          type="button"
                          onClick={() => setNewActEmoji(em)}
                          className={`w-8 h-8 rounded-lg text-sm flex items-center justify-center border ${
                            newActEmoji === em
                              ? 'border-[#2F6B4F] bg-[#2F6B4F]/15'
                              : 'border-transparent'
                          }`}
                        >
                          {em}
                        </button>
                      ))}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {ACTIVITY_CATEGORY_LIST.map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setNewActCategory(cat.id)}
                          className="h-7 px-2.5 rounded-lg text-[11px] font-medium border"
                          style={
                            newActCategory === cat.id
                              ? {
                                  borderColor: cat.colorHex,
                                  backgroundColor: `${cat.colorHex}24`,
                                  color: cat.colorHex,
                                }
                              : { borderColor: 'rgba(128,128,128,0.2)' }
                          }
                        >
                          {isEn ? cat.labelEn : cat.labelTh}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (!newActLabel.trim()) return;
                        onAddCustomActivity({
                          labelTh: newActLabel.trim(),
                          emoji: newActEmoji,
                          category: newActCategory,
                        });
                        setNewActLabel('');
                        setAddingActivity(false);
                        onActionToast?.(isEn ? 'Activity added' : 'เพิ่มกิจกรรมใหม่แล้ว');
                      }}
                      className="w-full min-h-[38px] rounded-xl bg-[#2F6B4F] text-white text-xs font-medium flex items-center justify-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{isEn ? 'Save Activity' : 'บันทึกกิจกรรมนี้'}</span>
                    </button>
                  </div>
                )}

                <div className="flex flex-wrap gap-1.5">
                  {allActivities.map((act) => {
                    const currentActs = dayLog.activities || [];
                    const active = currentActs.includes(act.id);
                    const catMeta = ACTIVITY_CATEGORY_META[act.category];
                    const isCustom = customActivities.some((c) => c.id === act.id);
                    const actLabel = isEn ? act.labelEn || act.labelTh : act.labelTh;
                    return (
                      <div key={act.id} className="inline-flex items-center">
                        <button
                          type="button"
                          onClick={() => {
                            const next = active
                              ? currentActs.filter((id) => id !== act.id)
                              : [...currentActs, act.id];
                            onUpdateDailyLog(selectedDate, { activities: next });
                          }}
                          className={`min-h-[34px] px-2.5 border text-xs font-medium inline-flex items-center gap-1 transition-all ${
                            isCustom && onDeleteCustomActivity
                              ? 'rounded-l-xl border-r-0'
                              : 'rounded-xl'
                          }`}
                          style={
                            active
                              ? {
                                  backgroundColor: `${catMeta.colorHex}24`,
                                  borderColor: catMeta.colorHex,
                                  color: catMeta.colorHex,
                                }
                              : {
                                  backgroundColor: `${catMeta.colorHex}0A`,
                                  borderColor: `${catMeta.colorHex}30`,
                                }
                          }
                        >
                          <span aria-hidden="true">{act.emoji}</span>
                          <span>{actLabel}</span>
                        </button>
                        {isCustom && onDeleteCustomActivity && (
                          <button
                            type="button"
                            onClick={() => onDeleteCustomActivity(act.id)}
                            aria-label={`Delete ${actLabel}`}
                            className="min-h-[34px] px-1.5 rounded-r-xl border text-xs hover:bg-rose-500/15 hover:text-rose-600"
                            style={{
                              backgroundColor: `${catMeta.colorHex}0A`,
                              borderColor: `${catMeta.colorHex}30`,
                            }}
                          >
                            ×
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Mood Reflection Note */}
              <form
                onSubmit={handleSaveNote}
                className="space-y-2 pt-3 border-t border-black/6 dark:border-white/8"
              >
                <label
                  htmlFor="mood-reflection-note"
                  className="text-xs font-semibold text-[#5E6B63] dark:text-[#98A69D] block"
                >
                  {isEn ? 'Mood Note / Daily Reflection' : 'บันทึกความรู้สึกสั้นๆ ของวันนี้'}
                </label>
                <textarea
                  id="mood-reflection-note"
                  rows={3}
                  value={moodNote}
                  onChange={(e) => setMoodNote(e.target.value)}
                  placeholder={
                    isEn
                      ? 'What made you smile or feel tired today?...'
                      : 'วันนี้มีเรื่องอะไรที่ทำให้ยิ้มได้ หรือรู้สึกเหนื่อยใจเป็นพิเศษไหม...'
                  }
                  className="w-full rounded-2xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#2F6B4F]"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="submit"
                    className="min-h-[42px] px-4 rounded-xl bg-[#2F6B4F] text-white text-xs font-semibold hover:bg-[#25573F] inline-flex items-center gap-1.5"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Save & Close' : 'บันทึกและปิด'}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* DEDICATED MODAL 2: Period & Physical Symptoms Sheet */}
      {showPeriodSheet && periodEnabled && (onAddPeriodCycle || onUpdatePeriodCycle) && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setShowPeriodSheet(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl bg-white dark:bg-[#17211C] rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 pb-safe border border-black/10 dark:border-white/10 shadow-xl space-y-4 max-h-[90dvh] overflow-y-auto overscroll-contain"
          >
            <div className="w-10 h-1 rounded-full bg-black/15 dark:bg-white/20 mx-auto sm:hidden" />

            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-10 h-10 rounded-2xl bg-[#FFF0F5] dark:bg-[#2A1820] text-[#C4557A] dark:text-[#F095B4] flex items-center justify-center shrink-0">
                  <Droplets className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base font-semibold leading-snug break-words">
                    {isEn ? 'Period & Physical Symptoms' : 'บันทึกรอบเดือน / อาการทางกาย'}
                  </h3>
                  <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] leading-snug break-words">
                    {matchingCycleForSelectedDate
                      ? isEn
                        ? `Logged cycle started ${formatShortThaiOrEnDate(matchingCycleForSelectedDate.startDate, language)}`
                        : `อยู่ในรอบที่เริ่มวันที่ ${formatShortThaiOrEnDate(matchingCycleForSelectedDate.startDate, language)}`
                      : getThaiFullDate(selectedDateObj, language)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowPeriodSheet(false)}
                aria-label={isEn ? 'Close' : 'ปิด'}
                className="w-9 h-9 rounded-xl flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* History & Cycle Settings quick utility buttons */}
            <div className="flex items-center justify-end gap-1.5">
              <button
                type="button"
                onClick={() => setPeriodHistoryOpen((v) => !v)}
                className="min-h-[34px] px-2.5 rounded-xl border border-black/10 dark:border-white/15 text-xs font-medium inline-flex items-center gap-1"
              >
                <CalendarDays className="w-3.5 h-3.5 text-[#C4557A]" />
                <span>
                  {isEn ? `History (${periodLogs.length})` : `ประวัติ (${periodLogs.length})`}
                </span>
              </button>
              {onUpdatePeriodSettings && (
                <button
                  type="button"
                  onClick={() => setPeriodSettingsOpen((v) => !v)}
                  aria-label={isEn ? 'Cycle settings' : 'ตั้งค่าความยาวรอบเดือน'}
                  className="min-h-[34px] px-2.5 rounded-xl border border-black/10 dark:border-white/15 text-xs font-medium inline-flex items-center gap-1 hover:border-[#C4557A]"
                >
                  <Settings2 className="w-3.5 h-3.5 text-[#5E6B63] dark:text-[#98A69D]" />
                  <span>{isEn ? 'Settings' : 'ตั้งค่ารอบ'}</span>
                </button>
              )}
            </div>

            {/* Flow Level Selector */}
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-[#5E6B63] dark:text-[#98A69D]">
                {isEn ? 'Flow Level' : 'ปริมาณประจำเดือน'}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(Object.keys(PERIOD_FLOW_META) as PeriodFlowLevel[]).map((lvl) => {
                  const meta = PERIOD_FLOW_META[lvl];
                  const active = selectedFlow === lvl;
                  return (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setSelectedFlow(lvl)}
                      className={`min-h-[40px] px-2.5 rounded-xl border text-xs font-medium flex items-center justify-center gap-1.5 transition-colors ${
                        active
                          ? 'border-[#C4557A] bg-[#C4557A]/12 text-[#9E3558] dark:text-[#F5A8C2]'
                          : 'border-black/10 dark:border-white/12 bg-[#FAF8F4] dark:bg-white/5'
                      }`}
                    >
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: meta.colorHex }}
                      />
                      <span>{isEn ? meta.en : meta.th}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Period Symptoms Selector */}
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-[#5E6B63] dark:text-[#98A69D]">
                {isEn ? 'Symptoms & Physical Feelings' : 'อาการในช่วงมีรอบเดือน / PMS'}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {PERIOD_SYMPTOM_OPTIONS.map((sym) => {
                  const active = selectedSymptoms.includes(sym.id);
                  return (
                    <button
                      key={sym.id}
                      type="button"
                      onClick={() => handleToggleSymptom(sym.id)}
                      className={`min-h-[36px] px-2.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1 transition-colors ${
                        active
                          ? 'border-[#C4557A] bg-[#C4557A]/14 text-[#9E3558] dark:text-[#F5A8C2]'
                          : 'border-black/10 dark:border-white/12 bg-[#FAF8F4] dark:bg-white/5 hover:border-[#C4557A]/50'
                      }`}
                    >
                      <span aria-hidden="true">{sym.emoji}</span>
                      <span>{isEn ? sym.en : sym.th}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Optional symptom note + Primary Actions */}
            <div className="space-y-2.5">
              <input
                type="text"
                value={periodNote}
                onChange={(e) => setPeriodNote(e.target.value)}
                placeholder={
                  isEn
                    ? 'Optional symptom note (e.g. took warm tea, heating pad)...'
                    : 'บันทึกเพิ่มเติมเกี่ยวกับอาการวันนี้ เช่น ดื่มน้ำอุ่น ประคบร้อน พักผ่อน...'
                }
                className="w-full min-h-[42px] rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-3 text-xs sm:text-sm"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleSavePeriodForSelectedDate}
                  className="flex-1 min-h-[44px] px-4 rounded-xl bg-[#C4557A] hover:bg-[#AA4366] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5"
                >
                  <Droplets className="w-4 h-4" />
                  <span>
                    {matchingCycleForSelectedDate
                      ? isEn
                        ? 'Save Cycle Symptoms'
                        : 'บันทึกอาการรอบเดือน'
                      : isEn
                      ? 'Mark Period Start on This Date'
                      : 'บันทึกวันเริ่มรอบเดือนวันนี้'}
                  </span>
                </button>

                {matchingCycleForSelectedDate &&
                  selectedDate >= matchingCycleForSelectedDate.startDate && (
                    <button
                      type="button"
                      onClick={handleMarkPeriodEndedOnSelectedDate}
                      className="min-h-[44px] px-3.5 rounded-xl border border-[#C4557A]/40 text-[#9E3558] dark:text-[#F5A8C2] text-xs font-semibold hover:bg-[#C4557A]/10"
                    >
                      {isEn ? 'Mark Period Ended' : 'บันทึกวันหมดประจำเดือน'}
                    </button>
                  )}
              </div>
            </div>

            {/* Collapsible Cycle Prediction Settings */}
            {periodSettingsOpen && onUpdatePeriodSettings && (
              <div className="rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold flex items-center gap-1.5">
                    <Bell className="w-3.5 h-3.5 text-[#C4557A]" />
                    {isEn ? 'Forecast & Reminder Settings' : 'ตั้งค่าการคำนวณ & แจ้งเตือน'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPeriodSettingsOpen(false)}
                    className="text-xs text-[#5E6B63]"
                  >
                    <ChevronUp className="w-4 h-4" />
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[11px] text-[#5E6B63] dark:text-[#98A69D] mb-1">
                      {isEn ? 'Cycle length (days)' : 'ความยาวรอบเฉลี่ย (วัน)'}
                    </label>
                    <input
                      type="number"
                      min={20}
                      max={45}
                      value={periodSettings.defaultCycleLength}
                      onChange={(e) =>
                        onUpdatePeriodSettings({
                          defaultCycleLength: Math.min(
                            45,
                            Math.max(20, Number(e.target.value) || 28)
                          ),
                        })
                      }
                      className="w-full min-h-[38px] rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-3 text-sm font-mono-num"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#5E6B63] dark:text-[#98A69D] mb-1">
                      {isEn ? 'Period duration (days)' : 'จำนวนวันที่มีประจำเดือน'}
                    </label>
                    <input
                      type="number"
                      min={2}
                      max={10}
                      value={periodSettings.defaultPeriodLength}
                      onChange={(e) =>
                        onUpdatePeriodSettings({
                          defaultPeriodLength: Math.min(
                            10,
                            Math.max(2, Number(e.target.value) || 5)
                          ),
                        })
                      }
                      className="w-full min-h-[38px] rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-3 text-sm font-mono-num"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#5E6B63] dark:text-[#98A69D] mb-1">
                      {isEn ? 'Alert days before' : 'เตือนล่วงหน้า (วัน)'}
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={7}
                      value={periodSettings.remindPeriodDaysBefore}
                      onChange={(e) =>
                        onUpdatePeriodSettings({
                          remindPeriodDaysBefore: Math.min(
                            7,
                            Math.max(1, Number(e.target.value) || 3)
                          ),
                        })
                      }
                      className="w-full min-h-[38px] rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-3 text-sm font-mono-num"
                    />
                  </div>
                </div>
                <label className="flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={periodSettings.remindOvulation}
                    onChange={(e) =>
                      onUpdatePeriodSettings({ remindOvulation: e.target.checked })
                    }
                    className="w-4 h-4 accent-[#7C5BA6]"
                  />
                  <span>
                    {isEn
                      ? 'Notify on fertile window & ovulation day'
                      : 'แจ้งเตือนช่วงวันตกไข่และวันไข่ตกคาดการณ์'}
                  </span>
                </label>
              </div>
            )}

            {/* Collapsible Cycle History */}
            {periodHistoryOpen && (
              <div className="rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 p-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span>{isEn ? 'Past Cycles' : 'ประวัติรอบเดือนย้อนหลัง'}</span>
                  <button
                    type="button"
                    onClick={() => setPeriodHistoryOpen(false)}
                    className="text-[#5E6B63]"
                  >
                    <ChevronDown className="w-4 h-4 rotate-180" />
                  </button>
                </div>
                {periodSummary.history.length === 0 ? (
                  <p className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
                    {isEn ? 'No cycles recorded yet.' : 'ยังไม่มีประวัติการบันทึกรอบเดือน'}
                  </p>
                ) : (
                  <div className="space-y-1.5 max-h-56 overflow-y-auto">
                    {periodSummary.history.map((item) => (
                      <div
                        key={item.entry.id}
                        className="p-2.5 rounded-xl bg-white dark:bg-[#141D18] border border-black/6 dark:border-white/8 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold font-mono-num">
                            {formatShortThaiOrEnDate(item.entry.startDate, language)}
                            {item.entry.endDate
                              ? ` – ${formatShortThaiOrEnDate(item.entry.endDate, language)}`
                              : ''}{' '}
                            <span className="font-normal text-[#5E6B63] dark:text-[#98A69D]">
                              ({item.durationDays} {isEn ? 'd' : 'วัน'})
                            </span>
                          </div>
                          <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] leading-snug break-words">
                            {item.intervalFromPrev
                              ? isEn
                                ? `Cycle: ${item.intervalFromPrev}d`
                                : `ระยะห่างรอบ: ${item.intervalFromPrev} วัน`
                              : isEn
                              ? 'Baseline cycle'
                              : 'รอบอ้างอิงเริ่มต้น'}
                            {item.entry.symptoms && item.entry.symptoms.length > 0
                              ? ` · ${item.entry.symptoms.length} ${isEn ? 'symptoms' : 'อาการ'}`
                              : ''}
                          </div>
                        </div>
                        {onDeletePeriodCycle && (
                          <button
                            type="button"
                            onClick={() => onDeletePeriodCycle(item.entry.id)}
                            aria-label={isEn ? 'Delete cycle entry' : 'ลบบันทึกรอบเดือนนี้'}
                            className="p-1.5 rounded-lg text-[#5E6B63] hover:text-rose-600 hover:bg-rose-500/10 shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
