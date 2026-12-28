import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  Check,
  CheckCircle2,
  Leaf,
  Plus,
  Sparkles,
  Target,
  X,
} from 'lucide-react';
import type { AppLanguage, DailyTrackerLog, Goal } from '../types/journal';
import { DIMENSION_MAP, MOOD_LEVELS, MOOD_META } from '../data/dimensions';
import {
  getSmartGoalStep,
  isDailySingleCheckGoal,
  resolveGoalTrackingMode,
} from '../utils/goalPeriod';

interface YesterdayCatchupModalProps {
  dateKey: string;
  yesterdayLog: DailyTrackerLog;
  goals: Goal[];
  language: AppLanguage;
  onUpdateYesterdayMood: (score: 1 | 2 | 3 | 4 | 5) => void;
  onToggleYesterdayRestDay: (enabled: boolean) => void;
  onLogYesterdayGoal: (goalId: string, amount: number) => void;
  onOpenYesterdayDiary: (dateKey: string) => void;
  onClose: () => void;
}

const formatDisplayDate = (dateKey: string, isEn: boolean): string => {
  const parts = dateKey.split('-').map(Number);
  const dateObj =
    parts.length === 3 && parts.every((n) => Number.isFinite(n))
      ? new Date(parts[0], parts[1] - 1, parts[2], 12, 0, 0)
      : new Date(`${dateKey}T12:00:00`);
  if (Number.isNaN(dateObj.getTime())) return dateKey;
  if (isEn) {
    return dateObj.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });
  }
  return dateObj.toLocaleDateString('th-TH', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
};

const formatCompactNumber = (value: number): string => {
  if (!Number.isFinite(value)) return '0';
  return Number.isInteger(value) ? value.toLocaleString() : value.toFixed(1);
};

export const YesterdayCatchupModal: React.FC<YesterdayCatchupModalProps> = ({
  dateKey,
  yesterdayLog,
  goals,
  language,
  onUpdateYesterdayMood,
  onToggleYesterdayRestDay,
  onLogYesterdayGoal,
  onOpenYesterdayDiary,
  onClose,
}) => {
  const isEn = language === 'en';
  const [customInputs, setCustomInputs] = useState<Record<string, string>>({});
  const [recentSavedGoalId, setRecentSavedGoalId] = useState<string | null>(null);

  const formattedDate = useMemo(() => formatDisplayDate(dateKey, isEn), [dateKey, isEn]);

  const activeGoals = useMemo(
    () =>
      goals
        .filter((g) => !g.trackingEnded)
        .sort((a, b) => {
          const aDone = (yesterdayLog.goalProgress?.[a.id] || 0) > 0 ? 1 : 0;
          const bDone = (yesterdayLog.goalProgress?.[b.id] || 0) > 0 ? 1 : 0;
          if (aDone !== bDone) return aDone - bDone;
          return 0;
        }),
    [goals, yesterdayLog.goalProgress]
  );

  const loggedGoalsCount = useMemo(
    () =>
      activeGoals.filter((g) => (yesterdayLog.goalProgress?.[g.id] || 0) > 0).length,
    [activeGoals, yesterdayLog.goalProgress]
  );

  const hasMood = typeof yesterdayLog.moodScore === 'number';
  const isRestDay = Boolean(yesterdayLog.restDay);
  const hasAnySavedData = hasMood || isRestDay || loggedGoalsCount > 0;

  const triggerGoalSavedFeedback = (goalId: string) => {
    setRecentSavedGoalId(goalId);
    window.setTimeout(() => {
      setRecentSavedGoalId((prev) => (prev === goalId ? null : prev));
    }, 1800);
  };

  const handleQuickLogGoal = (goal: Goal, amount: number) => {
    if (!Number.isFinite(amount) || amount <= 0) return;
    onLogYesterdayGoal(goal.id, amount);
    triggerGoalSavedFeedback(goal.id);
  };

  const handleSubmitCustomAmount = (goal: Goal) => {
    const raw = (customInputs[goal.id] || '').trim();
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed <= 0) return;
    onLogYesterdayGoal(goal.id, parsed);
    setCustomInputs((prev) => ({ ...prev, [goal.id]: '' }));
    triggerGoalSavedFeedback(goal.id);
  };

  const summaryParts: string[] = [];
  if (hasMood && yesterdayLog.moodScore) {
    const m = MOOD_META[yesterdayLog.moodScore];
    summaryParts.push(`${m.emoji} ${isEn ? m.shortEn : m.shortTh}`);
  }
  if (isRestDay) {
    summaryParts.push(isEn ? 'Rest Day' : 'วันพักใจ');
  }
  if (loggedGoalsCount > 0) {
    summaryParts.push(
      isEn
        ? `${loggedGoalsCount} goal${loggedGoalsCount > 1 ? 's' : ''}`
        : `${loggedGoalsCount} เป้าหมาย`
    );
  }

  return (
    <div
      className="fixed inset-0 z-[80] bg-black/55 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="yesterday-catchup-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="my-auto w-full max-w-[480px] max-h-[90dvh] flex flex-col overflow-hidden rounded-3xl bg-[#FAF8F4] dark:bg-[#171E1A] border border-[#E5E0D5] dark:border-[#2C3A33] shadow-2xl">
        {/* Compact 1-row Header */}
        <div className="shrink-0 px-4 py-3 bg-[#FFFFFF]/90 dark:bg-[#1D2722] border-b border-[#E8E3D8] dark:border-[#2A3730] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-[#E8F3EC] dark:bg-[#1E3629] text-[#2F6B4F] dark:text-[#86CEA6] flex items-center justify-center shrink-0">
              <CalendarDays className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2
                id="yesterday-catchup-title"
                className="text-sm sm:text-base font-bold text-[#1A2620] dark:text-[#EDF2EE] truncate"
              >
                {isEn ? 'Log Yesterday' : 'จดบันทึกย้อนหลังเมื่อวาน'}
              </h2>
              <p className="text-[11px] font-medium text-[#2F6B4F] dark:text-[#86CEA6] truncate">
                {isEn
                  ? `Saved to ${formattedDate} only`
                  : `บันทึกเฉพาะวันที่ ${formattedDate} (ไม่กระทบข้อมูลวันนี้)`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close' : 'ปิด'}
            className="min-h-[36px] min-w-[36px] rounded-xl text-[#5E6B63] dark:text-[#98A69D] hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-center shrink-0 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 space-y-3.5">
          {/* Section 1: Mood Check-in (1-5) OR Rest Day */}
          <section className="rounded-2xl bg-white dark:bg-[#1D2722] border border-[#E7E2D8] dark:border-[#2B3931] p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <Sparkles className="w-4 h-4 text-[#2F6B4F] dark:text-[#86CEA6] shrink-0" />
                <h3 className="text-xs sm:text-sm font-bold text-[#1A2620] dark:text-[#EDF2EE]">
                  {isEn ? "Yesterday's Mood or Rest Day" : 'อารมณ์เมื่อวาน หรือ วันพักใจ'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onToggleYesterdayRestDay(!isRestDay)}
                className={`min-h-[34px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 border transition-all whitespace-nowrap ${
                  isRestDay
                    ? 'bg-[#2F6B4F] text-white border-[#2F6B4F] shadow-sm'
                    : 'bg-[#F4F8F5] dark:bg-[#18261E] text-[#23593E] dark:text-[#86CEA6] border-[#CFE3D6] dark:border-[#2F4A3B] hover:bg-[#E7F3EC] dark:hover:bg-[#1F3328]'
                }`}
              >
                <Leaf className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {isRestDay
                    ? isEn
                      ? 'Rest Day Saved ✓'
                      : 'วันพักใจแล้ว ✓'
                    : isEn
                    ? 'Mark Rest Day'
                    : 'ตั้งเป็นวันพักใจ'}
                </span>
              </button>
            </div>

            <div className="grid grid-cols-5 gap-1">
              {MOOD_LEVELS.map((meta) => {
                const score = meta.score;
                const isSelected = yesterdayLog.moodScore === score;
                return (
                  <button
                    key={score}
                    type="button"
                    onClick={() => onUpdateYesterdayMood(score)}
                    className={`min-h-[60px] px-0.5 py-2 rounded-xl border-2 flex flex-col items-center justify-center gap-1 transition-all active:scale-[0.97] ${
                      isSelected
                        ? 'shadow-sm'
                        : 'bg-[#FAF8F4] dark:bg-[#17201B] border-[#E8E3D9] dark:border-[#2C3932] hover:border-[#2F6B4F]/40'
                    }`}
                    style={
                      isSelected
                        ? {
                            borderColor: meta.colorHex,
                            backgroundColor: meta.bgTintHex,
                          }
                        : undefined
                    }
                  >
                    <span className="text-lg leading-none" aria-hidden="true">
                      {meta.emoji}
                    </span>
                    <span className="text-[11px] font-semibold text-[#23322A] dark:text-[#DDE7E0] leading-tight text-center whitespace-nowrap">
                      {isEn ? meta.labelEn : meta.labelTh}
                    </span>
                  </button>
                );
              })}
            </div>

            {isRestDay && (
              <p className="text-[11px] text-[#2F6B4F] dark:text-[#86CEA6] bg-[#EEF7F1] dark:bg-[#1B2F24] rounded-xl px-3 py-2 leading-relaxed">
                {isEn
                  ? '🌿 Yesterday is protected as a Rest Day — your Self-Care Streak and cats stay safe.'
                  : '🌿 ตั้งเมื่อวานเป็นวันพักใจแล้ว ระบบช่วยรักษา Streak และความอิ่มให้น้องแมวเรียบร้อยค่ะ'}
              </p>
            )}
          </section>

          {/* Section 2: Goals / Habits Backfill for Yesterday */}
          <section className="rounded-2xl bg-white dark:bg-[#1D2722] border border-[#E7E2D8] dark:border-[#2B3931] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <Target className="w-4 h-4 text-[#2F6B4F] dark:text-[#86CEA6] shrink-0" />
                <h3 className="text-xs sm:text-sm font-bold text-[#1A2620] dark:text-[#EDF2EE]">
                  {isEn ? "Yesterday's Goals" : 'เช็กอินเป้าหมายของเมื่อวาน'}
                </h3>
              </div>
              {activeGoals.length > 0 && (
                <span className="text-[11px] font-semibold text-[#5E6B63] dark:text-[#98A69D] whitespace-nowrap">
                  {loggedGoalsCount}/{activeGoals.length}
                </span>
              )}
            </div>

            {activeGoals.length === 0 ? (
              <p className="text-xs text-[#6B756F] dark:text-[#95A39B] py-2">
                {isEn
                  ? 'No active goals yet. You can still save yesterday’s mood, Rest Day, or Diary.'
                  : 'ยังไม่มีเป้าหมายที่เปิดใช้งานอยู่ สามารถบันทึกอารมณ์ วันพักใจ หรือไดอารี่เมื่อวานได้เลยค่ะ'}
              </p>
            ) : (
              <div className="space-y-2">
                {activeGoals.map((goal) => {
                  const dim = DIMENSION_MAP[goal.dimension];
                  const loggedYesterday = yesterdayLog.goalProgress?.[goal.id] || 0;
                  const isSingleCheck = isDailySingleCheckGoal(goal);
                  const trackingMode = resolveGoalTrackingMode(goal);
                  const dailyTarget = Math.max(
                    1,
                    Number(
                      trackingMode === 'periodic' && (goal.frequency || 'daily') === 'daily'
                        ? goal.periodTarget ?? goal.dailyTarget
                        : goal.dailyTarget
                    ) || 1
                  );
                  const quickStep = getSmartGoalStep(goal.unit, dailyTarget);
                  const isSingleDone = isSingleCheck && loggedYesterday >= 1;
                  const isDailyTargetMet = !isSingleCheck && loggedYesterday >= dailyTarget;
                  const justSaved = recentSavedGoalId === goal.id;
                  const customVal = customInputs[goal.id] ?? '';

                  return (
                    <div
                      key={goal.id}
                      className={`rounded-xl border p-2.5 transition-colors ${
                        isSingleDone || isDailyTargetMet
                          ? 'bg-[#F2F9F4] dark:bg-[#192B21] border-[#CBE4D4] dark:border-[#2C4B39]'
                          : 'bg-[#FAF8F4] dark:bg-[#17201B] border-[#EAE4D9] dark:border-[#2B3831]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2 min-w-0 flex-1">
                          <span
                            className="w-2.5 h-2.5 rounded-full mt-1.5 shrink-0"
                            style={{ backgroundColor: dim?.accentHex || '#2F6B4F' }}
                            aria-hidden="true"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="text-xs sm:text-[13px] font-semibold text-[#1A2620] dark:text-[#EDF2EE] break-words">
                              {goal.title}
                            </div>
                            <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                              <span>
                                {isSingleCheck
                                  ? isSingleDone
                                    ? isEn
                                      ? 'Checked in for yesterday'
                                      : 'เช็กอินเมื่อวานแล้ว'
                                    : isEn
                                    ? 'Not checked in yet'
                                    : 'ยังไม่ได้เช็กอินเมื่อวาน'
                                  : `${formatCompactNumber(loggedYesterday)} / ${formatCompactNumber(
                                      dailyTarget
                                    )} ${goal.unit || (isEn ? 'times' : 'ครั้ง')}`}
                              </span>
                              {justSaved && (
                                <span className="text-[#2F6B4F] dark:text-[#86CEA6] font-semibold">
                                  • {isEn ? 'Saved ✓' : 'บันทึกแล้ว ✓'}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {isSingleCheck ? (
                          isSingleDone ? (
                            <span className="min-h-[34px] px-2.5 rounded-xl bg-[#2F6B4F]/15 dark:bg-[#86CEA6]/15 text-[#23593E] dark:text-[#86CEA6] text-xs font-semibold inline-flex items-center gap-1 shrink-0 whitespace-nowrap">
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                              <span>{isEn ? 'Done' : 'เสร็จแล้ว'}</span>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleQuickLogGoal(goal, 1)}
                              className="min-h-[36px] px-3 rounded-xl bg-[#2F6B4F] hover:bg-[#24563E] text-white text-xs font-semibold inline-flex items-center gap-1 shrink-0 whitespace-nowrap transition-colors active:scale-[0.97]"
                            >
                              <Check className="w-3.5 h-3.5 shrink-0" />
                              <span>{isEn ? 'Check in' : 'เช็กอิน'}</span>
                            </button>
                          )
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleQuickLogGoal(goal, quickStep)}
                            className={`min-h-[34px] px-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1 shrink-0 whitespace-nowrap transition-colors active:scale-[0.97] ${
                              isDailyTargetMet
                                ? 'bg-[#E6F2EA] dark:bg-[#213B2D] text-[#23593E] dark:text-[#86CEA6] hover:bg-[#D7EBDE]'
                                : 'bg-[#2F6B4F] hover:bg-[#24563E] text-white'
                            }`}
                          >
                            <Plus className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              {formatCompactNumber(quickStep)} {goal.unit || ''}
                            </span>
                          </button>
                        )}
                      </div>

                      {!isSingleCheck && (
                        <div className="mt-2 pt-2 border-t border-[#EAE4D9]/70 dark:border-[#2B3831]/70 flex items-center gap-2">
                          <input
                            type="number"
                            inputMode="decimal"
                            min="0"
                            step="any"
                            value={customVal}
                            onChange={(e) =>
                              setCustomInputs((prev) => ({
                                ...prev,
                                [goal.id]: e.target.value,
                              }))
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleSubmitCustomAmount(goal);
                              }
                            }}
                            placeholder={
                              isEn
                                ? `Add ${goal.unit || 'amount'}...`
                                : `ระบุจำนวนเพิ่ม (${goal.unit || 'หน่วย'})`
                            }
                            className="flex-1 min-w-0 min-h-[34px] px-2.5 rounded-lg bg-white dark:bg-[#141C18] border border-[#DFD9CE] dark:border-[#2F3E36] text-xs text-[#1A2620] dark:text-[#EDF2EE] placeholder:text-[#8A948E] focus:outline-none focus:ring-2 focus:ring-[#2F6B4F]/35"
                          />
                          <button
                            type="button"
                            disabled={!customVal.trim() || Number(customVal) <= 0}
                            onClick={() => handleSubmitCustomAmount(goal)}
                            className="min-h-[34px] px-3 rounded-lg bg-[#EBF4EE] dark:bg-[#20362A] text-[#23593E] dark:text-[#86CEA6] disabled:opacity-45 hover:bg-[#DCECE1] dark:hover:bg-[#284535] text-xs font-semibold whitespace-nowrap transition-colors"
                          >
                            {isEn ? 'Add' : 'บันทึก'}
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Section 3: Shortcut to Yesterday's Diary */}
          <button
            type="button"
            onClick={() => onOpenYesterdayDiary(dateKey)}
            className="w-full text-left rounded-2xl bg-[#F4F8F5] dark:bg-[#192820] hover:bg-[#EAF4ED] dark:hover:bg-[#1E3127] border border-[#CFE2D6] dark:border-[#2D4738] p-3.5 flex items-center justify-between gap-3 transition-colors active:scale-[0.99]"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-white dark:bg-[#14201A] border border-[#D8E7DD] dark:border-[#2B4335] text-[#2F6B4F] dark:text-[#86CEA6] flex items-center justify-center shrink-0">
                <BookOpen className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-bold text-[#1F4E37] dark:text-[#96D9B4]">
                  {isEn ? "Write Yesterday's Diary →" : 'ไปเขียนไดอารี่เมื่อวาน →'}
                </div>
                <p className="text-[11px] text-[#56695E] dark:text-[#93A89C] break-words">
                  {isEn
                    ? `Open the Diary page for ${formattedDate}`
                    : `เปิดหน้าไดอารี่ของวันที่ ${formattedDate} เพื่อจดบันทึกเพิ่มเติม`}
                </p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-[#2F6B4F] dark:text-[#86CEA6] shrink-0" />
          </button>
        </div>

        {/* Compact Sticky Footer */}
        <div className="shrink-0 px-4 py-3 pb-safe bg-white/95 dark:bg-[#1D2722] border-t border-[#E8E3D8] dark:border-[#2A3730] flex items-center justify-between gap-3">
          <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] min-w-0 truncate">
            {hasAnySavedData
              ? isEn
                ? `Saved: ${summaryParts.join(' · ')}`
                : `บันทึกแล้ว: ${summaryParts.join(' · ')}`
              : isEn
              ? 'Changes save instantly to yesterday'
              : 'แตะเลือกเพื่อบันทึกให้เมื่อวานได้ทันที'}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-5 rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors active:scale-[0.98]"
          >
            {isEn ? 'Done' : 'เสร็จสิ้น'}
          </button>
        </div>
      </div>
    </div>
  );
};
