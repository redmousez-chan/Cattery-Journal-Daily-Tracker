import React, { useEffect, useMemo, useState } from 'react';
import { CalendarDays, Check, Droplets, Moon, Plus, Trash2, X } from 'lucide-react';
import {
  ACTIVITY_CATEGORY_LIST,
  ACTIVITY_CATEGORY_META,
  ACTIVITY_EMOJI_CHOICES,
  MOOD_META,
  SUB_EMOTION_GROUPS,
  formatSubEmotionLabel,
  getAllActivityItems,
  getThaiFullDate,
} from '../data/dimensions';
import { SubEmotionPicker } from './SubEmotionPicker';
import { getLogicalTodayDate, getLogicalTodayKey } from '../utils/logicalDate';
import {
  PERIOD_FLOW_META,
  PERIOD_SYMPTOM_OPTIONS,
  addDaysToDateKey,
  formatShortThaiOrEnDate,
} from '../utils/periodTracker';
import { resolveSleepMinutes } from '../services/weatherAndHealth';
import type {
  ActivityCategory,
  AppLanguage,
  CustomActivityItem,
  DailyTrackerLog,
  PeriodCycleEntry,
  PeriodFlowLevel,
} from '../types/journal';

interface MoodCheckinModalProps {
  isOpen: boolean;
  language?: AppLanguage;
  todayLog: DailyTrackerLog;
  customActivities?: CustomActivityItem[];
  periodEnabled?: boolean;
  periodLogs?: PeriodCycleEntry[];
  onAddPeriodCycle?: (entry: Omit<PeriodCycleEntry, 'id' | 'createdAt'>) => void;
  onUpdatePeriodCycle?: (
    id: string,
    patch: Partial<Omit<PeriodCycleEntry, 'id' | 'createdAt'>>
  ) => void;
  onOpenFullMoodPage?: () => void;
  onAddCustomActivity?: (item: Omit<CustomActivityItem, 'id'>) => CustomActivityItem | null;
  onDeleteCustomActivity?: (activityId: string) => void;
  onUpdateDailyLog: (patch: Partial<Omit<DailyTrackerLog, 'date' | 'goalProgress'>>) => void;
  onActionToast?: (title: string, detail?: string) => void;
  onClose: () => void;
}

export const MoodCheckinModal: React.FC<MoodCheckinModalProps> = ({
  isOpen,
  language = 'th',
  todayLog,
  customActivities = [],
  periodEnabled = true,
  periodLogs = [],
  onAddPeriodCycle,
  onUpdatePeriodCycle,
  onOpenFullMoodPage,
  onAddCustomActivity,
  onDeleteCustomActivity,
  onUpdateDailyLog,
  onActionToast,
  onClose,
}) => {
  const isEn = language === 'en';
  const todayKey = getLogicalTodayKey();
  const canLogPeriod = Boolean(periodEnabled && (onAddPeriodCycle || onUpdatePeriodCycle));
  const [activeTab, setActiveTab] = useState<'mood' | 'period'>('mood');

  const [selectedMood, setSelectedMood] = useState<1 | 2 | 3 | 4 | 5 | undefined>(
    todayLog.moodScore
  );
  const [selectedSubEmotions, setSelectedSubEmotions] = useState<string[]>(
    todayLog.subEmotions || []
  );
  const [showSubPicker, setShowSubPicker] = useState(false);
  const [selectedActivities, setSelectedActivities] = useState<string[]>(
    todayLog.activities || []
  );
  const [reason, setReason] = useState(todayLog.moodReason || '');
  const initialSleepMins = resolveSleepMinutes(todayLog);
  const [sleepHrsDraft, setSleepHrsDraft] = useState(
    initialSleepMins != null ? String(Math.floor(initialSleepMins / 60)) : ''
  );
  const [sleepMinsDraft, setSleepMinsDraft] = useState(
    initialSleepMins != null ? String(initialSleepMins % 60) : ''
  );

  // Quick period logging state
  const matchingTodayCycle = useMemo(() => {
    for (let i = periodLogs.length - 1; i >= 0; i--) {
      const c = periodLogs[i];
      const effectiveEnd = c.endDate || addDaysToDateKey(c.startDate, 4);
      if (todayKey >= c.startDate && todayKey <= effectiveEnd) {
        return c;
      }
    }
    return null;
  }, [periodLogs, todayKey]);

  const [selectedFlow, setSelectedFlow] = useState<PeriodFlowLevel>('medium');
  const [selectedSymptoms, setSelectedSymptoms] = useState<string[]>([]);
  const [periodNote, setPeriodNote] = useState('');

  // Inline custom activity creator state
  const [showAddActivity, setShowAddActivity] = useState(false);
  const [newActLabel, setNewActLabel] = useState('');
  const [newActEmoji, setNewActEmoji] = useState('✨');
  const [newActCategory, setNewActCategory] = useState<ActivityCategory>('routine');

  const todayLogRef = React.useRef(todayLog);
  todayLogRef.current = todayLog;
  const matchingTodayCycleRef = React.useRef(matchingTodayCycle);
  matchingTodayCycleRef.current = matchingTodayCycle;

  const initialSleepMinsRef = React.useRef<number | null>(initialSleepMins);

  useEffect(() => {
    if (!isOpen) return;
    const log = todayLogRef.current;
    const cycle = matchingTodayCycleRef.current;
    setActiveTab('mood');
    setSelectedMood(log.moodScore);
    setSelectedSubEmotions(log.subEmotions || []);
    setShowSubPicker(false);
    setSelectedActivities(log.activities || []);
    setReason(log.moodReason || '');
    const mins = resolveSleepMinutes(log);
    initialSleepMinsRef.current = mins;
    setSleepHrsDraft(mins != null ? String(Math.floor(mins / 60)) : '');
    setSleepMinsDraft(mins != null ? String(mins % 60) : '');
    setShowAddActivity(false);
    setNewActLabel('');
    setNewActEmoji('✨');
    setNewActCategory('routine');
    setSelectedFlow(cycle?.flow || 'medium');
    setSelectedSymptoms(cycle?.symptoms || []);
    setPeriodNote(cycle?.note || '');
  }, [isOpen, todayKey]);

  if (!isOpen) return null;

  const handleSavePeriodQuick = () => {
    if (matchingTodayCycle && onUpdatePeriodCycle) {
      onUpdatePeriodCycle(matchingTodayCycle.id, {
        flow: selectedFlow,
        symptoms: selectedSymptoms,
        note: periodNote.trim() || undefined,
      });
      onActionToast?.(
        isEn ? 'Period & symptoms updated' : 'อัปเดตบันทึกรอบเดือนและอาการแล้ว',
        formatShortThaiOrEnDate(todayKey, language)
      );
      onClose();
      return;
    }
    if (onAddPeriodCycle) {
      onAddPeriodCycle({
        startDate: todayKey,
        flow: selectedFlow,
        symptoms: selectedSymptoms,
        note: periodNote.trim() || undefined,
      });
      onActionToast?.(
        isEn ? 'Period start logged' : 'บันทึกวันเริ่มรอบเดือนวันนี้แล้ว',
        formatShortThaiOrEnDate(todayKey, language)
      );
      onClose();
    }
  };

  const allActivities = getAllActivityItems(customActivities);
  const customIdSet = new Set(customActivities.map((c) => c.id));

  const toggleActivity = (id: string) => {
    setSelectedActivities((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleCreateCustomActivity = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onAddCustomActivity || !newActLabel.trim()) return;
    const created = onAddCustomActivity({
      emoji: newActEmoji,
      labelTh: newActLabel.trim(),
      category: newActCategory,
    });
    if (created) {
      setSelectedActivities((prev) => [...prev, created.id]);
      onActionToast?.(
        isEn ? `Added activity "${newActLabel.trim()}"` : `เพิ่มกิจกรรม "${newActLabel.trim()}" แล้ว`
      );
      setNewActLabel('');
      setShowAddActivity(false);
    }
  };

  const handleSave = () => {
    const hasSleepDraft = sleepHrsDraft.trim() !== '' || sleepMinsDraft.trim() !== '';
    const parsedHrs = sleepHrsDraft.trim() !== '' ? Number(sleepHrsDraft) : 0;
    const parsedMins = sleepMinsDraft.trim() !== '' ? Number(sleepMinsDraft) : 0;
    const computedTotalMins =
      hasSleepDraft && Number.isFinite(parsedHrs) && Number.isFinite(parsedMins)
        ? Math.min(1440, Math.max(0, Math.round(parsedHrs) * 60 + Math.round(parsedMins)))
        : null;
    const sleepWasEdited =
      computedTotalMins != null &&
      computedTotalMins > 0 &&
      computedTotalMins !== initialSleepMinsRef.current;
    onUpdateDailyLog({
      moodScore: selectedMood,
      subEmotions: selectedSubEmotions,
      activities: selectedActivities,
      moodReason: reason.trim(),
      ...(sleepWasEdited && computedTotalMins != null
        ? {
            sleepMinutes: computedTotalMins,
            sleepHours: computedTotalMins / 60,
            sleepDataSource: 'manual',
            sleepSource: isEn ? 'Manual' : 'กรอกเอง',
            healthDataSource: 'manual',
            sleepQuality:
              computedTotalMins >= 450
                ? 'ดีมาก'
                : computedTotalMins >= 390
                ? 'ดี'
                : 'พักผ่อนน้อย',
          }
        : {}),
    });
    const moodText = selectedMood
      ? `${MOOD_META[selectedMood].emoji} ${
          isEn ? MOOD_META[selectedMood].shortEn : MOOD_META[selectedMood].shortTh
        }`
      : '';
    onActionToast?.(
      isEn ? 'Mood & activities saved' : 'บันทึกอารมณ์และกิจกรรมวันนี้แล้ว',
      isEn
        ? `${moodText ? `${moodText} · ` : ''}${selectedActivities.length} activities updated in overview`
        : `${moodText ? `${moodText} · ` : ''}${selectedActivities.length} กิจกรรม อัปเดตในหน้าภาพรวมแล้ว`
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mood-checkin-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white dark:bg-[#17211C] rounded-t-3xl sm:rounded-3xl border border-black/8 dark:border-white/10 max-h-[92dvh] flex flex-col overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden w-10 h-1.5 bg-black/15 dark:bg-white/20 rounded-full mx-auto mt-3" />

        <div className="px-5 pt-4 pb-3 border-b border-black/8 dark:border-white/10 flex items-center justify-between gap-3">
          <div className="flex-1 min-w-0">
            <h2 id="mood-checkin-title" className="text-base font-semibold leading-snug break-words">
              {canLogPeriod
                ? isEn
                  ? 'Mood & Cycle Check-in'
                  : 'บันทึกอารมณ์ / รอบเดือน'
                : isEn
                ? "Log Today's Mood & Activities"
                : 'บันทึกอารมณ์ & กิจกรรมวันนี้'}
            </h2>
            <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] leading-snug break-words mt-0.5">
              {getThaiFullDate(getLogicalTodayDate(), language)}
            </p>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {onOpenFullMoodPage && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenFullMoodPage();
                }}
                className="min-h-[36px] px-2.5 rounded-xl border border-black/10 dark:border-white/12 text-[11px] font-medium text-[#2F6B4F] dark:text-[#7AC49D] hover:bg-black/5 dark:hover:bg-white/10 inline-flex items-center gap-1 whitespace-nowrap"
              >
                <CalendarDays className="w-3.5 h-3.5" />
                <span>{isEn ? 'Calendar' : 'ปฏิทิน'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label={isEn ? 'Close mood check-in' : 'ปิดหน้าต่างบันทึกอารมณ์'}
              className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-5 overflow-y-auto overscroll-contain space-y-5 flex-1 pb-safe">
          {canLogPeriod && (
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 text-xs">
              <button
                type="button"
                onClick={() => setActiveTab('mood')}
                className={`min-h-[38px] rounded-xl font-semibold transition-colors ${
                  activeTab === 'mood'
                    ? 'bg-[#2F6B4F] text-white'
                    : 'text-[#5E6B63] dark:text-[#98A69D]'
                }`}
              >
                {isEn ? 'Mood & Activities' : 'บันทึกอารมณ์'}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('period')}
                className={`min-h-[38px] rounded-xl font-semibold transition-colors ${
                  activeTab === 'period'
                    ? 'bg-[#C4557A] text-white'
                    : 'text-[#5E6B63] dark:text-[#98A69D]'
                }`}
              >
                {isEn ? 'Period & Symptoms' : 'รอบเดือน / อาการ'}
              </button>
            </div>
          )}

          {activeTab === 'period' && canLogPeriod ? (
            <div className="space-y-4">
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

              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-[#5E6B63] dark:text-[#98A69D]">
                  {isEn ? 'Physical Symptoms / PMS' : 'อาการทางกาย / PMS'}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {PERIOD_SYMPTOM_OPTIONS.map((sym) => {
                    const active = selectedSymptoms.includes(sym.id);
                    return (
                      <button
                        key={sym.id}
                        type="button"
                        onClick={() =>
                          setSelectedSymptoms((prev) =>
                            prev.includes(sym.id)
                              ? prev.filter((s) => s !== sym.id)
                              : [...prev, sym.id]
                          )
                        }
                        className={`min-h-[36px] px-2.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1 transition-colors ${
                          active
                            ? 'border-[#C4557A] bg-[#C4557A]/14 text-[#9E3558] dark:text-[#F5A8C2]'
                            : 'border-black/10 dark:border-white/12 bg-[#FAF8F4] dark:bg-white/5'
                        }`}
                      >
                        <span aria-hidden="true">{sym.emoji}</span>
                        <span>{isEn ? sym.en : sym.th}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <input
                type="text"
                value={periodNote}
                onChange={(e) => setPeriodNote(e.target.value)}
                placeholder={
                  isEn
                    ? 'Optional symptom note (e.g. warm tea, rest)...'
                    : 'บันทึกอาการเพิ่มเติม เช่น ดื่มน้ำอุ่น ประคบร้อน พักผ่อน...'
                }
                className="w-full min-h-[42px] rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-3 text-sm"
              />

              <button
                type="button"
                onClick={handleSavePeriodQuick}
                className="w-full min-h-[46px] rounded-2xl bg-[#C4557A] hover:bg-[#AA4366] text-white text-sm font-semibold flex items-center justify-center gap-1.5"
              >
                <Droplets className="w-4 h-4" />
                <span>
                  {matchingTodayCycle
                    ? isEn
                      ? 'Save Period & Symptoms'
                      : 'บันทึกอาการรอบเดือนวันนี้'
                    : isEn
                    ? 'Mark Period Start Today'
                    : 'บันทึกวันเริ่มรอบเดือนวันนี้'}
                </span>
              </button>
            </div>
          ) : (
            <>
          {/* Daylio-style Emoji Mood Picker with Chart-Matched Colored Frame */}
          <div className="space-y-2.5">
            <label className="block text-sm font-medium">
              {isEn
                ? 'How are you feeling today? Pick your mood color'
                : 'วันนี้เป็นยังไงบ้าง ลองเลือกสีอารมณ์ดูนะ'}
            </label>
            <div className="grid grid-cols-5 gap-1">
              {([5, 4, 3, 2, 1] as const).map((score) => {
                const meta = MOOD_META[score];
                const active = selectedMood === score;
                return (
                  <button
                    key={score}
                    type="button"
                    onClick={() => {
                      const validIds = new Set(
                        SUB_EMOTION_GROUPS[score].options.map((o) => o.id)
                      );
                      setSelectedSubEmotions((prev) => prev.filter((id) => validIds.has(id)));
                      setSelectedMood(score);
                      setShowSubPicker(true);
                    }}
                    className={`min-h-[74px] rounded-2xl border px-0.5 py-2 flex flex-col items-center justify-center gap-1.5 transition-all ${
                      active
                        ? 'bg-[#FAF8F4] dark:bg-white/10 scale-[1.03]'
                        : 'border-black/10 dark:border-white/10 hover:border-black/25'
                    }`}
                    style={
                      active
                        ? {
                            borderColor: meta.colorHex,
                            boxShadow: `0 0 0 2px ${meta.colorHex}33`,
                          }
                        : undefined
                    }
                  >
                    <span
                      className="w-10 h-10 rounded-full flex items-center justify-center text-xl border-2"
                      style={{
                        borderColor: meta.colorHex,
                        backgroundColor: `${meta.colorHex}24`,
                      }}
                      aria-hidden="true"
                    >
                      {meta.emoji}
                    </span>
                    <span className="text-[11px] font-medium leading-tight text-center whitespace-nowrap">
                      {isEn ? meta.shortEn : meta.shortTh}
                    </span>
                  </button>
                );
              })}
            </div>
            {selectedMood && showSubPicker && (
              <SubEmotionPicker
                moodScore={selectedMood}
                selected={selectedSubEmotions}
                language={language}
                compact
                onChange={setSelectedSubEmotions}
                onSkip={() => setShowSubPicker(false)}
                onDone={() => setShowSubPicker(false)}
              />
            )}
            {selectedMood && !showSubPicker && (
              <div className="flex items-center justify-between gap-2 text-xs text-[#5E6B63] dark:text-[#98A69D]">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-5 h-5 rounded-full flex items-center justify-center text-xs border-2 shrink-0"
                    style={{
                      borderColor: MOOD_META[selectedMood].colorHex,
                      backgroundColor: `${MOOD_META[selectedMood].colorHex}22`,
                    }}
                  >
                    {MOOD_META[selectedMood].emoji}
                  </span>
                  <span className="truncate">
                    {isEn ? MOOD_META[selectedMood].shortEn : MOOD_META[selectedMood].shortTh}
                    {selectedSubEmotions.length > 0 &&
                      ` • ${selectedSubEmotions
                        .map((id) => formatSubEmotionLabel(id, language))
                        .join(', ')}`}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowSubPicker(true)}
                  className="text-[11px] font-semibold text-[#2F6B4F] dark:text-[#7AC49D] hover:underline shrink-0"
                >
                  {selectedSubEmotions.length > 0
                    ? isEn
                      ? 'Edit'
                      : 'แก้ไข'
                    : isEn
                    ? '+ Detail'
                    : '+ ระบุย่อย'}
                </button>
              </div>
            )}
          </div>

          {/* Topic-Colored Daily Activities Grid + Custom Activity Creator */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-sm font-medium">
                {isEn
                  ? `What did you do today? (${selectedActivities.length})`
                  : `วันนี้ทำกิจกรรมอะไรบ้าง? (${selectedActivities.length})`}
              </label>
              {onAddCustomActivity && (
                <button
                  type="button"
                  onClick={() => setShowAddActivity((v) => !v)}
                  className="text-xs font-medium text-[#2F6B4F] dark:text-[#7AC49D] inline-flex items-center gap-1 hover:underline"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>
                    {showAddActivity
                      ? isEn
                        ? 'Hide form'
                        : 'ซ่อนฟอร์ม'
                      : isEn
                      ? 'Add custom'
                      : 'เพิ่มกิจกรรมเอง'}
                  </span>
                </button>
              )}
            </div>

            {showAddActivity && onAddCustomActivity && (
              <form
                onSubmit={handleCreateCustomActivity}
                className="rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/10 dark:border-white/12 p-3.5 space-y-3"
              >
                <div className="text-xs font-semibold">
                  {isEn ? 'Create Custom Activity' : 'สร้างกิจกรรมประจำวันใหม่'}
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className="w-10 h-10 rounded-xl flex items-center justify-center text-xl border-2 shrink-0"
                    style={{
                      borderColor: ACTIVITY_CATEGORY_META[newActCategory].colorHex,
                      backgroundColor: `${ACTIVITY_CATEGORY_META[newActCategory].colorHex}20`,
                    }}
                  >
                    {newActEmoji}
                  </span>
                  <input
                    type="text"
                    value={newActLabel}
                    onChange={(e) => setNewActLabel(e.target.value)}
                    placeholder={
                      isEn
                        ? 'e.g., Drink 8 glasses, Water plants, Yoga'
                        : 'เช่น ดื่มน้ำ 8 แก้ว, รดน้ำต้นไม้, ฝึกโยคะ'
                    }
                    maxLength={24}
                    className="flex-1 min-w-0 min-h-[40px] rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-3 text-sm"
                  />
                </div>

                {/* Emoji Picker Grid */}
                <div className="space-y-1">
                  <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                    {isEn ? 'Pick a cute emoji' : 'เลือกอีโมจิน่ารักๆ'}
                  </div>
                  <div className="grid grid-cols-8 gap-1">
                    {ACTIVITY_EMOJI_CHOICES.map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => setNewActEmoji(em)}
                        className={`h-8 rounded-lg flex items-center justify-center text-base transition-colors ${
                          newActEmoji === em
                            ? 'bg-[#2F6B4F] ring-1 ring-[#2F6B4F]'
                            : 'bg-white dark:bg-[#17211C] hover:bg-black/5 dark:hover:bg-white/10'
                        }`}
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Topic / Color Category Selector */}
                <div className="space-y-1">
                  <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                    {isEn ? 'Pick a color topic' : 'เลือกหมวดสีตามหัวข้อที่เกี่ยวข้อง'}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {ACTIVITY_CATEGORY_LIST.map((cat) => {
                      const active = newActCategory === cat.id;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setNewActCategory(cat.id)}
                          className="min-h-[30px] px-2.5 rounded-lg text-[11px] font-medium border flex items-center gap-1.5 transition-colors"
                          style={{
                            borderColor: active ? cat.colorHex : `${cat.colorHex}55`,
                            backgroundColor: active ? cat.colorHex : `${cat.colorHex}14`,
                            color: active ? '#FFFFFF' : cat.colorHex,
                          }}
                        >
                          <span
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: active ? '#FFFFFF' : cat.colorHex }}
                          />
                          <span>{isEn ? cat.labelEn : cat.labelTh}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddActivity(false)}
                    className="min-h-[34px] px-3 rounded-xl text-xs text-[#5E6B63]"
                  >
                    {isEn ? 'Cancel' : 'ยกเลิก'}
                  </button>
                  <button
                    type="submit"
                    disabled={!newActLabel.trim()}
                    className="min-h-[34px] px-4 rounded-xl bg-[#2F6B4F] text-white text-xs font-medium disabled:opacity-45"
                  >
                    {isEn ? 'Add Activity' : 'เพิ่มกิจกรรม'}
                  </button>
                </div>
              </form>
            )}

            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
              {allActivities.map((act) => {
                const active = selectedActivities.includes(act.id);
                const catMeta = ACTIVITY_CATEGORY_META[act.category] || ACTIVITY_CATEGORY_META.routine;
                const isCustom = customIdSet.has(act.id);
                const actLabel = isEn ? act.labelEn || act.labelTh : act.labelTh;
                return (
                  <div key={act.id} className="relative group">
                    <button
                      type="button"
                      onClick={() => toggleActivity(act.id)}
                      className="w-full min-h-[58px] rounded-2xl border px-2 py-2 flex flex-col items-center justify-center gap-1 transition-all"
                      style={{
                        borderColor: active ? catMeta.colorHex : `${catMeta.colorHex}45`,
                        backgroundColor: active ? `${catMeta.colorHex}22` : `${catMeta.colorHex}0C`,
                        boxShadow: active ? `0 0 0 1.5px ${catMeta.colorHex}66` : undefined,
                      }}
                    >
                      <span className="text-lg leading-none" aria-hidden="true">
                        {act.emoji}
                      </span>
                      <span
                        className="text-[11px] font-medium leading-tight truncate max-w-full"
                        style={{ color: active ? catMeta.colorHex : undefined }}
                      >
                        {actLabel}
                      </span>
                      <span
                        className="w-3 h-0.5 rounded-full"
                        style={{ backgroundColor: catMeta.colorHex }}
                        aria-hidden="true"
                      />
                    </button>
                    {isCustom && onDeleteCustomActivity && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedActivities((prev) => prev.filter((x) => x !== act.id));
                          onDeleteCustomActivity(act.id);
                        }}
                        aria-label={isEn ? `Delete ${actLabel}` : `ลบกิจกรรม ${actLabel}`}
                        className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-white dark:bg-[#17211C] border border-black/15 dark:border-white/20 flex items-center justify-center text-rose-500 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity"
                      >
                        <Trash2 className="w-2.5 h-2.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Sleep & Short Note */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1 flex items-center gap-1 text-[#5E6B63] dark:text-[#98A69D]">
                <Moon className="w-3.5 h-3.5" />
                <span>{isEn ? 'Sleep Duration' : 'เวลานอน'}</span>
              </label>
              <div className="flex items-center gap-1.5">
                <div className="relative flex-1">
                  <input
                    type="number"
                    step="1"
                    min="0"
                    max="24"
                    inputMode="numeric"
                    placeholder="7"
                    aria-label={isEn ? 'Sleep hours' : 'ชั่วโมงนอน'}
                    value={sleepHrsDraft}
                    onChange={(e) => setSleepHrsDraft(e.target.value)}
                    className="w-full min-h-[42px] rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] pl-2.5 pr-8 text-sm font-mono-num"
                  />
                  <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                    {isEn ? 'h' : 'ชม.'}
                  </span>
                </div>
                <div className="relative flex-1">
                  <input
                    type="number"
                    step="1"
                    min="0"
                    max="59"
                    inputMode="numeric"
                    placeholder="30"
                    aria-label={isEn ? 'Sleep minutes' : 'นาทีที่นอน'}
                    value={sleepMinsDraft}
                    onChange={(e) => setSleepMinsDraft(e.target.value)}
                    className="w-full min-h-[42px] rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] pl-2.5 pr-7 text-sm font-mono-num"
                  />
                  <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                    {isEn ? 'm' : 'น.'}
                  </span>
                </div>
              </div>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium mb-1 text-[#5E6B63] dark:text-[#98A69D]">
                {isEn ? 'Short note about today' : 'บันทึกสั้นๆ เกี่ยวกับความรู้สึกวันนี้'}
              </label>
              <input
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={
                  isEn
                    ? 'e.g., Took a nice walk and had iced coffee...'
                    : 'เช่น วันนี้ได้เดินเล่นและจิบกาแฟสบายใจมาก...'
                }
                className="w-full min-h-[42px] rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-3 text-sm"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={handleSave}
            className="w-full min-h-[46px] rounded-2xl bg-[#2F6B4F] text-white text-sm font-medium hover:bg-[#25573F] flex items-center justify-center gap-1.5"
          >
            <Check className="w-4 h-4" />
            <span>{isEn ? 'Save Mood & Activities' : 'บันทึกอารมณ์และกิจกรรมวันนี้'}</span>
          </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
