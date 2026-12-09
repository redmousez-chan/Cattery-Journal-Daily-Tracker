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
  Heart,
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

interface PlannerMoodWorkspaceProps {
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
  const todayKey = getLogicalTodayKey();
  const periodEnabled = periodSettings?.enabled !== false;
  const selectedDateObj = useMemo(() => new Date(`${selectedDate}T00:00:00`), [selectedDate]);
  const monthKey = selectedDate.slice(0, 7);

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

  // Slide-up Bottom Sheet state for logging mood & period without cluttering main stats/calendar
  const [showCheckinSheet, setShowCheckinSheet] = useState(false);
  const [checkinSheetTab, setCheckinSheetTab] = useState<'mood' | 'period'>('mood');
  const [subEmotionOpen, setSubEmotionOpen] = useState(false);

  // Period quick check-in & settings drawer state
  const [periodSettingsOpen, setPeriodSettingsOpen] = useState(false);
  const [periodHistoryOpen, setPeriodHistoryOpen] = useState(false);
  const [selectedFlow, setSelectedFlow] = useState<PeriodFlowLevel>('medium');
  const [setupBannerDismissed, setSetupBannerDismissed] = useState(false);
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
    if (!showCheckinSheet && !periodSettingsOpen && !periodHistoryOpen) return;
    const handleCloseTopmost = (e: Event) => {
      if (e.defaultPrevented) return;
      if (showCheckinSheet) {
        setShowCheckinSheet(false);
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
  }, [showCheckinSheet, periodSettingsOpen, periodHistoryOpen]);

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

  // Build quick sets for small colored dots on the calendar
  const periodCalendarDots = useMemo(() => {
    const loggedDays = new Set<string>();
    const predictedPeriodDays = new Set<string>();
    const fertileDays = new Set<string>();
    const ovulationDays = new Set<string>();

    if (!periodEnabled) {
      return { loggedDays, predictedPeriodDays, fertileDays, ovulationDays };
    }

    const dur = periodSummary.averagePeriodLength || 5;
    periodLogs.forEach((entry) => {
      const endKey = entry.endDate || addDaysToDateKey(entry.startDate, dur - 1);
      let cursor = entry.startDate;
      let guard = 0;
      while (cursor <= endKey && guard < 14) {
        loggedDays.add(cursor);
        cursor = addDaysToDateKey(cursor, 1);
        guard += 1;
      }
    });

    // Forecast next 2 cycles so future months also display dots cleanly
    if (periodSummary.hasData && periodSummary.latestCycle) {
      const cycleLen = periodSummary.averageCycleLength || 28;
      for (let cycleIdx = 1; cycleIdx <= 3; cycleIdx++) {
        const predStart = addDaysToDateKey(periodSummary.latestCycle.startDate, cycleLen * cycleIdx);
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

    return { loggedDays, predictedPeriodDays, fertileDays, ovulationDays };
  }, [periodEnabled, periodLogs, periodSummary]);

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
  };

  // Show top alert ONLY on strict reminder days (5d/3d/1d/0d period or exact 1-day ovulation) or initial setup, never permanently
  const sisterCycleMessage = useMemo(() => {
    if (!periodEnabled) return null;
    if (periodAlert && periodSettings?.assistantDismissedDate !== todayKey) {
      return {
        kind: 'alert' as const,
        title: isEn ? periodAlert.titleEn : periodAlert.titleTh,
        body: isEn ? periodAlert.messageEn : periodAlert.messageTh,
        tone: periodAlert.accentTone,
      };
    }
    if (!periodSummary.hasData && !setupBannerDismissed) {
      return {
        kind: 'setup' as const,
        title: isEn
          ? 'Track your cycle alongside your mood'
          : 'พี่สาวช่วยดูแลทั้งอารมณ์และรอบเดือนให้ในหน้าเดียว',
        body: isEn
          ? 'Log your latest period start date below to calculate cycle predictions and receive concise 5/3/1-day and ovulation reminders.'
          : 'ลองบันทึกวันแรกของรอบเดือนล่าสุดไว้ด้านล่างนะ พี่สาวจะช่วยคำนวณวันตกไข่และเตือนล่วงหน้า 5 / 3 / 1 วันให้แบบพอดีๆ',
        tone: 'rose' as const,
      };
    }
    return null;
  }, [periodEnabled, periodAlert, periodSettings?.assistantDismissedDate, periodSummary.hasData, setupBannerDismissed, isEn, todayKey]);

  const handleDismissCycleBanner = () => {
    setAlertDragX(0);
    setAlertDragging(false);
    if (sisterCycleMessage?.kind === 'setup') {
      setSetupBannerDismissed(true);
      return;
    }
    onUpdatePeriodSettings?.({ assistantDismissedDate: todayKey });
    onActionToast?.(
      isEn ? 'Reminder dismissed for today' : 'ปิดการแจ้งเตือนสำหรับวันนี้แล้ว'
    );
  };

  const weekdayLabels = isEn
    ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
    : ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'];

  return (
    <div className="space-y-5">
      {/* Swipe-to-Dismiss Period / Ovulation Reminder Banner (Never permanently stuck on screen) */}
      {periodEnabled && sisterCycleMessage && (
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
              alt="Saturday Sister"
              className="w-11 h-11 rounded-2xl object-cover border border-black/10 shrink-0"
            />
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-start justify-between gap-2">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
                  <span
                    className={`text-xs sm:text-sm font-semibold ${
                      sisterCycleMessage.tone === 'purple'
                        ? 'text-[#6A4596] dark:text-[#CBAEF2]'
                        : 'text-[#A83E62] dark:text-[#F29CB9]'
                    }`}
                  >
                    {sisterCycleMessage.title}
                  </span>
                  {periodSummary.hasData && (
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
                  className="min-h-[32px] min-w-[32px] -mt-1 -mr-1 rounded-xl flex items-center justify-center text-[#5E6B63] dark:text-[#98A69D] hover:bg-black/8 dark:hover:bg-white/10 shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs sm:text-sm text-[#324039] dark:text-[#D5DFD8] leading-relaxed">
                {sisterCycleMessage.body}
              </p>
              <div className="text-[10px] text-[#5E6B63]/80 dark:text-[#98A69D]/80 pt-0.5">
                {isEn ? 'Swipe left/right or tap ✕ to dismiss' : 'ปัดซ้าย-ขวา หรือแตะ ✕ เพื่อปิดการแจ้งเตือน'}
              </div>
            </div>
          </section>
        </div>
      )}

      {/* Compact Overview Header with Date Stepper & '+ บันทึกรายการ' Bottom Sheet CTA */}
      <section className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-[#FFF8F1] dark:bg-[#231B15] border border-[#E6C5A4]/75 dark:border-[#C26D27]/30 text-[#C26D27] dark:text-[#F0AF75] flex items-center justify-center shrink-0">
              <Smile className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-semibold truncate">
                {periodEnabled
                  ? isEn
                    ? 'Mood & Cycle Overview'
                    : 'อารมณ์ & รอบเดือน'
                  : isEn
                  ? 'Mood Overview'
                  : 'ภาพรวมอารมณ์ประจำวัน'}
              </h2>
              <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] truncate">
                {getThaiFullDate(selectedDateObj, language)}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                onClick={() => shiftDate(-1)}
                aria-label={isEn ? 'Previous day' : 'วันก่อนหน้า'}
                className="w-9 h-9 rounded-xl border border-black/10 dark:border-white/12 flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              {selectedDate !== todayKey && (
                <button
                  type="button"
                  onClick={() => onSelectDate(todayKey)}
                  className="h-9 px-2.5 rounded-xl border border-[#2F6B4F]/35 text-[#2F6B4F] dark:text-[#7AC49D] text-xs font-medium"
                >
                  {isEn ? 'Today' : 'วันนี้'}
                </button>
              )}
              <button
                type="button"
                onClick={() => shiftDate(1)}
                aria-label={isEn ? 'Next day' : 'วันถัดไป'}
                className="w-9 h-9 rounded-xl border border-black/10 dark:border-white/12 flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setCheckinSheetTab('mood');
                setShowCheckinSheet(true);
              }}
              className="min-h-[40px] px-4 rounded-xl bg-[#2F6B4F] text-white text-xs sm:text-sm font-semibold hover:bg-[#25573F] inline-flex items-center gap-1.5 shadow-xs"
            >
              <Plus className="w-4 h-4" />
              <span>{isEn ? 'Log Entry' : 'บันทึกรายการ'}</span>
            </button>
          </div>
        </div>

        {/* Selected Date Compact Summary Strip (Quick glance without opening sheet) */}
        <div className="rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/6 dark:border-white/8 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            {dayLog.moodScore ? (
              <span
                className="inline-flex flex-wrap items-center gap-1.5 font-semibold"
                style={{ color: MOOD_META[dayLog.moodScore].colorHex }}
              >
                <span className="text-base">{MOOD_META[dayLog.moodScore].emoji}</span>
                <span>
                  {isEn
                    ? MOOD_META[dayLog.moodScore].shortEn
                    : MOOD_META[dayLog.moodScore].shortTh}
                </span>
                {(dayLog.subEmotions || []).length > 0 && (
                  <span className="font-normal text-[#5E6B63] dark:text-[#98A69D]">
                    • {(dayLog.subEmotions || [])
                      .map((id) => formatSubEmotionLabel(id, language))
                      .join(', ')}
                  </span>
                )}
              </span>
            ) : (
              <span className="text-[#5E6B63] dark:text-[#98A69D]">
                {isEn ? 'No mood logged for this day yet' : 'ยังไม่ได้บันทึกอารมณ์ของวันนี้'}
              </span>
            )}
            {(dayLog.activities || []).length > 0 && (
              <span className="text-[#5E6B63] dark:text-[#98A69D]">
                · {(dayLog.activities || []).length} {isEn ? 'activities' : 'กิจกรรม'}
              </span>
            )}
            {periodEnabled && matchingCycleForSelectedDate && (
              <span className="inline-flex items-center gap-1 text-[#C4557A] dark:text-[#F095B4] font-medium">
                · <Droplets className="w-3.5 h-3.5" />
                {isEn ? 'Period logged' : 'มีรอบเดือน'}
              </span>
            )}
            {dayLog.moodReason && (
              <span className="text-[#5E6B63] dark:text-[#98A69D] truncate max-w-[260px]">
                · “{dayLog.moodReason}”
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setCheckinSheetTab('mood');
                setShowCheckinSheet(true);
              }}
              className="text-[#2F6B4F] dark:text-[#7AC49D] font-medium hover:underline"
            >
              {dayLog.moodScore
                ? isEn
                  ? 'Edit Mood'
                  : 'แก้ไขอารมณ์'
                : isEn
                ? '+ Log Mood'
                : '+ เช็กอินอารมณ์'}
            </button>
            {periodEnabled && (onAddPeriodCycle || onUpdatePeriodCycle) && (
              <button
                type="button"
                onClick={() => {
                  setCheckinSheetTab('period');
                  setShowCheckinSheet(true);
                }}
                className="text-[#C4557A] dark:text-[#F095B4] font-medium hover:underline"
              >
                {isEn ? 'Log Period' : '+ รอบเดือน'}
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Main Content: Calendar & Monthly Stats Immediately Visible */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 space-y-5">
          {/* Monthly Mood + Cycle Dot Calendar */}
          <section className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-4 sm:p-5 space-y-3">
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

            <div className="grid grid-cols-7 gap-1">
              {monthGrid.map((cell) => {
                if (cell.day === 0) return <div key={cell.key} />;
                const log = dailyLogs[cell.key];
                const moodMeta = log?.moodScore ? MOOD_META[log.moodScore] : null;
                const isSelected = cell.key === selectedDate;
                const isToday = cell.key === todayKey;

                const isLoggedPeriod = periodCalendarDots.loggedDays.has(cell.key);
                const isPredPeriod =
                  !isLoggedPeriod && periodCalendarDots.predictedPeriodDays.has(cell.key);
                const isOvul = periodCalendarDots.ovulationDays.has(cell.key);
                const isFertile = !isOvul && periodCalendarDots.fertileDays.has(cell.key);

                const tooltipParts = [cell.key];
                if (moodMeta) tooltipParts.push(isEn ? moodMeta.labelEn : moodMeta.labelTh);
                if (isLoggedPeriod) tooltipParts.push(isEn ? 'Period' : 'ประจำเดือน');
                else if (isPredPeriod) tooltipParts.push(isEn ? 'Predicted period' : 'คาดว่ามีประจำเดือน');
                if (isOvul) tooltipParts.push(isEn ? 'Ovulation' : 'วันตกไข่');
                else if (isFertile) tooltipParts.push(isEn ? 'Fertile window' : 'ช่วงตกไข่');

                return (
                  <button
                    key={cell.key}
                    type="button"
                    onClick={() => onSelectDate(cell.key)}
                    title={tooltipParts.join(' · ')}
                    style={
                      moodMeta
                        ? {
                            backgroundColor: `${moodMeta.colorHex}2E`,
                            borderColor: isSelected
                              ? undefined
                              : `${moodMeta.colorHex}75`,
                          }
                        : undefined
                    }
                    className={`min-h-[48px] rounded-xl flex flex-col items-center justify-center gap-0.5 text-[11px] transition-all border ${
                      isSelected
                        ? 'border-[#1A2620] dark:border-[#EDF2EE] ring-2 ring-[#1A2620]/30 dark:ring-[#EDF2EE]/40 font-semibold'
                        : isToday
                        ? 'border-[#2F6B4F]/65 font-semibold'
                        : moodMeta
                        ? 'hover:brightness-95'
                        : 'border-black/6 dark:border-white/8 hover:border-black/20'
                    }`}
                  >
                    <span className="font-mono-num text-[11px] leading-none font-medium">
                      {cell.day}
                    </span>

                    <div className="flex items-center justify-center gap-1 min-h-[10px]">
                      {isLoggedPeriod && (
                        <span
                          className="w-2 h-2 rounded-full bg-[#C4557A] ring-1 ring-white/80 dark:ring-black/40"
                          aria-hidden="true"
                        />
                      )}
                      {isPredPeriod && (
                        <span
                          className="w-2 h-2 rounded-full border-[1.5px] border-[#C4557A] bg-[#FCE0EA] dark:bg-[#5E283B]"
                          aria-hidden="true"
                        />
                      )}
                      {isOvul && (
                        <span
                          className="w-2 h-2 rounded-full bg-[#7C5BA6] ring-1 ring-white/80 dark:ring-black/40"
                          aria-hidden="true"
                        />
                      )}
                      {isFertile && (
                        <span
                          className="w-1.5 h-1.5 rounded-full bg-[#A584D6]"
                          aria-hidden="true"
                        />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="pt-2 border-t border-black/6 dark:border-white/8 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3.5 h-3.5 rounded-md bg-[#2F6B4F]/25 border border-[#2F6B4F]/60" />
                {isEn ? 'Shaded cell = Mood' : 'ระบายสีช่อง = อารมณ์'}
              </span>
              {periodEnabled && (
                <>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-[#C4557A]" />
                    {isEn ? 'Period dot' : 'จุดประจำเดือน'}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full border border-[#C4557A] bg-[#FCE0EA] dark:bg-[#5E283B]" />
                    {isEn ? 'Predicted' : 'พยากรณ์รอบถัดไป'}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-[#7C5BA6]" />
                    {isEn ? 'Ovulation' : 'วันตกไข่'}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#A584D6]" />
                    {isEn ? 'Fertile' : 'ช่วงไข่ตก'}
                  </span>
                </>
              )}
            </div>
          </section>
        </div>

        {/* Right Column: Monthly Mood Summary & Happy Activities */}
        <div className="lg:col-span-5 space-y-5">
          <section className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold flex items-center gap-1.5">
                <Heart className="w-4 h-4 text-[#C44D6D]" />
                <span>{isEn ? 'Monthly Mood Summary' : 'สรุปอารมณ์ประจำเดือน'}</span>
              </h3>
              <span className="text-xs font-mono-num text-[#5E6B63] dark:text-[#98A69D]">
                {monthStats.loggedDays} {isEn ? 'days' : 'วัน'}
                {monthStats.avgScore !== null && ` · ${monthStats.avgScore.toFixed(1)}/5`}
              </span>
            </div>

            <div className="space-y-2">
              {([5, 4, 3, 2, 1] as const).map((score) => {
                const meta = MOOD_META[score];
                const count = monthStats.counts[score];
                const pct =
                  monthStats.loggedDays > 0
                    ? Math.round((count / monthStats.loggedDays) * 100)
                    : 0;
                return (
                  <div key={score} className="flex items-center gap-2 text-xs">
                    <span className="w-20 shrink-0 truncate">
                      {meta.emoji} {isEn ? meta.shortEn : meta.shortTh}
                    </span>
                    <div className="flex-1 h-2 rounded-full bg-black/6 dark:bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: meta.colorHex,
                        }}
                      />
                    </div>
                    <span className="w-10 text-right font-mono-num text-[#5E6B63] dark:text-[#98A69D]">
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
        </div>
      </div>

      {/* Slide-Up Bottom Sheet for Detailed Mood, Activities & Period Logging */}
      {showCheckinSheet && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setShowCheckinSheet(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl bg-white dark:bg-[#17211C] rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 border border-black/10 dark:border-white/10 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="w-10 h-1 rounded-full bg-black/15 dark:bg-white/20 mx-auto sm:hidden" />
            <div className="flex items-center justify-between gap-2">
              <div className="flex-1 min-w-0">
                <h3 className="text-base font-semibold truncate">
                  {periodEnabled
                    ? isEn
                      ? 'Log Mood & Cycle'
                      : 'บันทึกอารมณ์ & รอบเดือน'
                    : isEn
                    ? 'Log Daily Mood'
                    : 'บันทึกอารมณ์ประจำวัน'}
                </h3>
                <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] truncate">
                  {getThaiFullDate(selectedDateObj, language)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCheckinSheet(false)}
                aria-label={isEn ? 'Close' : 'ปิด'}
                className="w-9 h-9 rounded-xl flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {periodEnabled && (onAddPeriodCycle || onUpdatePeriodCycle) && (
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 text-xs">
                <button
                  type="button"
                  onClick={() => setCheckinSheetTab('mood')}
                  className={`min-h-[38px] rounded-xl font-semibold transition-colors ${
                    checkinSheetTab === 'mood'
                      ? 'bg-[#2F6B4F] text-white'
                      : 'text-[#5E6B63] dark:text-[#98A69D]'
                  }`}
                >
                  {isEn ? 'Mood & Activities' : 'อารมณ์ & กิจกรรม'}
                </button>
                <button
                  type="button"
                  onClick={() => setCheckinSheetTab('period')}
                  className={`min-h-[38px] rounded-xl font-semibold transition-colors ${
                    checkinSheetTab === 'period'
                      ? 'bg-[#C4557A] text-white'
                      : 'text-[#5E6B63] dark:text-[#98A69D]'
                  }`}
                >
                  {isEn ? 'Period & Symptoms' : 'รอบเดือน & อาการ'}
                </button>
              </div>
            )}

            {checkinSheetTab === 'mood' && (
              <div className="space-y-4">

            {/* 5-Level Mood Selector */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#5E6B63] dark:text-[#98A69D]">
                  {isEn ? 'How did you feel?' : 'วันนี้รู้สึกอย่างไรบ้าง?'}
                </span>
                {dayLog.moodScore && (
                  <span
                    className="text-xs font-semibold truncate max-w-[60%]"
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

              <div className="grid grid-cols-5 gap-2">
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
                      className={`min-h-[68px] rounded-2xl border-2 flex flex-col items-center justify-center gap-1 transition-all ${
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
                      <span className="text-[11px] font-medium leading-none truncate max-w-full px-1">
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
                  <span className="truncate">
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
                        isEn ? 'Activity name...' : 'ชื่อกิจกรรม เช่น เล่นกับแมว, ทำกับข้าว...'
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
                  onClick={() => setShowCheckinSheet(false)}
                  className="min-h-[42px] px-4 rounded-xl bg-[#2F6B4F] text-white text-xs font-semibold hover:bg-[#25573F] inline-flex items-center gap-1.5"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Save & Close' : 'บันทึกและปิด'}</span>
                </button>
              </div>
            </form>
              </div>
            )}

            {/* Period & Symptom Logger Tab inside Bottom Sheet */}
            {checkinSheetTab === 'period' && periodEnabled && (onAddPeriodCycle || onUpdatePeriodCycle) && (
              <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-2xl bg-[#FFF0F5] dark:bg-[#2A1820] text-[#C4557A] dark:text-[#F095B4] flex items-center justify-center shrink-0">
                    <Droplets className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold">
                      {isEn
                        ? `Cycle & Symptoms · ${formatShortThaiOrEnDate(selectedDate, language)}`
                        : `บันทึกรอบเดือน & อาการ · ${formatShortThaiOrEnDate(selectedDate, language)}`}
                    </h3>
                    <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                      {matchingCycleForSelectedDate
                        ? isEn
                          ? `Logged cycle started ${formatShortThaiOrEnDate(matchingCycleForSelectedDate.startDate, language)}`
                          : `อยู่ในรอบที่เริ่มวันที่ ${formatShortThaiOrEnDate(matchingCycleForSelectedDate.startDate, language)}`
                        : isEn
                        ? 'Tap below to mark period start or log cycle symptoms for this date'
                        : 'แตะบันทึกวันเริ่มรอบเดือน ปริมาณ หรืออาการในช่วงมีรอบเดือนสำหรับวันนี้'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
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
                      className="min-h-[34px] min-w-[34px] rounded-xl border border-black/10 dark:border-white/15 flex items-center justify-center hover:border-[#C4557A]"
                    >
                      <Settings2 className="w-3.5 h-3.5 text-[#5E6B63] dark:text-[#98A69D]" />
                    </button>
                  )}
                </div>
              </div>

              {/* Flow Level Selector */}
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold text-[#5E6B63] dark:text-[#98A69D]">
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
                        className={`min-h-[38px] px-2.5 rounded-xl border text-xs font-medium flex items-center justify-center gap-1.5 transition-colors ${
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
                <div className="text-[11px] font-semibold text-[#5E6B63] dark:text-[#98A69D]">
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
                        className={`min-h-[34px] px-2.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1 transition-colors ${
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
                  className="w-full min-h-[40px] rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-3 text-xs sm:text-sm"
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleSavePeriodForSelectedDate}
                    className="flex-1 min-h-[42px] px-4 rounded-xl bg-[#C4557A] hover:bg-[#AA4366] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5"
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
                        className="min-h-[42px] px-3.5 rounded-xl border border-[#C4557A]/40 text-[#9E3558] dark:text-[#F5A8C2] text-xs font-semibold hover:bg-[#C4557A]/10"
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
                            defaultCycleLength: Math.min(45, Math.max(20, Number(e.target.value) || 28)),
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
                            defaultPeriodLength: Math.min(10, Math.max(2, Number(e.target.value) || 5)),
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
                            remindPeriodDaysBefore: Math.min(7, Math.max(1, Number(e.target.value) || 3)),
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
                  <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                    {isEn
                      ? 'Tip: You can hide Period Tracker anytime in Settings → Journal Page Management.'
                      : 'หมายเหตุ: สามารถปิดซ่อนฟังก์ชันรอบเดือนได้ที่เมนูตั้งค่า → จัดการหน้าสมุดบันทึก'}
                  </p>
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
                            <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] truncate">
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
            )}
          </div>
        </div>
      )}
    </div>
  );
};
