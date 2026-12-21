import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bell,
  BellOff,
  Fish,
  Minus,
  Pencil,
  Share2,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import {
  CAT_COATS,
  DIMENSION_MAP,
  HORIZON_META,
  getCatBodyScore,
  getCatCareStatus,
  getCatPlumpness,
  getCatStageInfo,
  getGentleSisterCheckinFeedback,
  getGoalMiniAmount,
  getGoalProgressPercent,
  isCatChubby,
} from '../data/dimensions';
import { getLogicalTodayKey } from '../utils/logicalDate';
import type { AppLanguage, CompanionCat, Goal } from '../types/journal';
import { formatGoalReminderSummary, isDailySingleCheckGoal } from '../utils/goalPeriod';
import { CatSvg } from './CatSvg';

interface GoalDetailModalProps {
  goal: Goal | null;
  cat?: CompanionCat;
  todayLogged: number;
  language?: AppLanguage;
  onLogGoalProgress: (goalId: string, amount: number) => void;
  onScaleGoalTarget?: (goalId: string, mode: 'up' | 'down' | 'mini_today') => void;
  onEditGoal: (goal: Goal) => void;
  onShareGoal?: (goal: Goal, cat: CompanionCat) => void;
  onOpenGoalCompletion?: (goalId: string) => void;
  onNavigateGoals: () => void;
  onActionToast?: (title: string, detail?: string) => void;
  onClose: () => void;
}

export const GoalDetailModal: React.FC<GoalDetailModalProps> = ({
  goal,
  cat,
  todayLogged,
  language = 'th',
  onLogGoalProgress,
  onScaleGoalTarget,
  onEditGoal,
  onShareGoal,
  onOpenGoalCompletion,
  onNavigateGoals,
  onActionToast,
  onClose,
}) => {
  const [customAmount, setCustomAmount] = useState('');
  const [feedback, setFeedback] = useState('');

  if (!goal) return null;

  const isEn = language === 'en';
  const locale = isEn ? 'en-US' : 'th-TH';
  const dim = DIMENSION_MAP[goal.dimension];
  const coatMeta = CAT_COATS[goal.catCoat];
  const isCatUnlocked = cat ? cat.unlocked : goal.currentProgress > 0;
  const stageInfo = cat ? getCatStageInfo(cat.xp) : null;
  const chubby = cat ? isCatChubby(cat) : false;

  const totalPct = Math.min(
    100,
    Math.round((goal.currentProgress / Math.max(1, goal.totalTarget)) * 100)
  );
  const dailyPct = Math.min(
    100,
    Math.round((todayLogged / Math.max(1, goal.dailyTarget)) * 100)
  );

  const freqLabel =
    goal.frequency === 'weekly_once'
      ? isEn
        ? 'Once a week'
        : 'สัปดาห์ละ 1 ครั้ง'
      : goal.frequency === 'custom_weekly'
      ? isEn
        ? `${goal.daysPerWeek || 3} days/week`
        : `${goal.daysPerWeek || 3} วัน/สัปดาห์`
      : goal.frequency === 'monthly'
      ? isEn
        ? 'Once a month'
        : 'เดือนละ 1 ครั้ง'
      : isEn
      ? 'Daily Target'
      : 'เป้ารายวัน';

  const todayKey = getLogicalTodayKey();
  const isMiniHabitToday = goal.miniHabitModeDate === todayKey;
  const miniAmount = getGoalMiniAmount(goal);
  const isLockedDoneToday = isDailySingleCheckGoal(goal) && todayLogged >= 1;

  const handleLog = (amount: number, usedMini = false) => {
    if (!Number.isFinite(amount) || amount === 0) return;

    if (amount > 0 && isLockedDoneToday) {
      const msg = isEn
        ? 'Completed today ✓ (Use -1 or a negative number to undo)'
        : 'บันทึกวันนี้แล้ว ✓ (กด -1 หรือกรอกค่าติดลบหากต้องการแก้ไข)';
      setFeedback(msg);
      onActionToast?.(isEn ? 'Completed today ✓' : 'บันทึกวันนี้แล้ว ✓', goal.title);
      setTimeout(() => setFeedback(''), 4000);
      return;
    }

    if (amount < 0) {
      if (todayLogged <= 0 && goal.currentProgress <= 0) return;
      onLogGoalProgress(goal.id, amount);
      const nextTotalPct = Math.min(
        100,
        Math.round((Math.max(0, goal.currentProgress + amount) / Math.max(1, goal.totalTarget)) * 100)
      );
      const detail = `${amount.toLocaleString(locale)} ${goal.unit} → ${nextTotalPct}%`;
      setFeedback(
        isEn ? `Adjusted progress (${detail})` : `ปรับลดความคืบหน้าแล้ว (${detail})`
      );
      onActionToast?.(
        isEn ? `Adjusted: ${goal.title}` : `ปรับลดยอด "${goal.title}" แล้ว`,
        detail
      );
      setTimeout(() => setFeedback(''), 4000);
      return;
    }

    const prevFood =
      Math.min(100, Math.round((todayLogged / Math.max(1, goal.dailyTarget)) * 100)) +
      (todayLogged >= goal.dailyTarget ? 25 : 0);
    const nextToday = todayLogged + amount;
    const nextFood =
      Math.min(100, Math.round((nextToday / Math.max(1, goal.dailyTarget)) * 100)) +
      (nextToday >= goal.dailyTarget ? 25 : 0);
    const earned = Math.max(0, nextFood - prevFood);
    const nextTotalPct = Math.min(
      100,
      Math.round(((goal.currentProgress + amount) / Math.max(1, goal.totalTarget)) * 100)
    );

    onLogGoalProgress(goal.id, amount);
    const sisterLine = isEn
      ? usedMini || isMiniHabitToday
        ? 'Even on a tired day, you still took a small step. Proud of you!'
        : 'Awesome work! Your goal progress just moved forward.'
      : getGentleSisterCheckinFeedback(usedMini || isMiniHabitToday);

    const detail = `+${amount.toLocaleString(locale)} ${goal.unit} → ${nextTotalPct}%${
      earned > 0
        ? isEn
          ? ` · +${earned} food for ${cat?.unlocked ? cat.name : coatMeta.nameEn}`
          : ` · ได้อาหารให้${cat?.unlocked ? cat.name : coatMeta.nameTh} +${earned} หน่วย`
        : ''
    }`;
    setFeedback(`${sisterLine} (${detail})`);
    onActionToast?.(
      isEn ? `Saved progress: ${goal.title}` : `บันทึกยอด "${goal.title}" แล้ว`,
      detail
    );
    setTimeout(() => setFeedback(''), 5000);
  };

  const handleSubmitCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(customAmount);
    if (!Number.isFinite(val) || val === 0) return;
    handleLog(val);
    setCustomAmount('');
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="goal-detail-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white dark:bg-[#17211C] rounded-t-3xl sm:rounded-3xl border border-black/8 dark:border-white/10 max-h-[92vh] flex flex-col overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden w-10 h-1.5 bg-black/15 dark:bg-white/20 rounded-full mx-auto mt-3" />

        {/* Header — 2-row mobile-safe structure so 3 action buttons never squeeze long titles */}
        <div className="px-5 pt-4 pb-3 border-b border-black/8 dark:border-white/10 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex-1 min-w-0 text-xs text-[#5E6B63] dark:text-[#98A69D] flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
              <span className="font-semibold whitespace-nowrap" style={{ color: dim.accentHex }}>
                {isEn ? dim.labelEn : dim.labelTh}
              </span>
              <span aria-hidden="true">·</span>
              <span className="whitespace-nowrap">{isEn ? HORIZON_META[goal.horizon].shortEn : HORIZON_META[goal.horizon].shortTh}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num whitespace-nowrap">
                {isEn ? `Due ${goal.targetDate}` : `เป้า ${goal.targetDate}`}
              </span>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {onShareGoal && isCatUnlocked && cat && (
                <button
                  type="button"
                  onClick={() => onShareGoal(goal, cat)}
                  aria-label={isEn ? 'Share milestone' : 'แชร์ความสำเร็จ'}
                  title={isEn ? 'Share milestone' : 'แชร์ความสำเร็จ'}
                  className="min-h-[38px] min-w-[38px] rounded-xl border border-black/10 dark:border-white/15 flex items-center justify-center text-[#2F6B4F] dark:text-[#7AC49D] hover:border-[#2F6B4F] shrink-0"
                >
                  <Share2 className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEditGoal(goal);
                }}
                aria-label={isEn ? 'Edit goal' : 'แก้ไขเป้าหมาย'}
                title={isEn ? 'Edit goal' : 'แก้ไขเป้าหมาย'}
                className="min-h-[38px] min-w-[38px] rounded-xl border border-black/10 dark:border-white/15 flex items-center justify-center text-[#5E6B63] hover:text-[#1A2620] dark:hover:text-white shrink-0"
              >
                <Pencil className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label={isEn ? 'Close goal details' : 'ปิดรายละเอียดเป้าหมาย'}
                className="min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="min-w-0 space-y-0.5">
            <h2 id="goal-detail-title" className="text-lg font-semibold leading-snug break-words">
              {goal.title}
            </h2>
            <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] inline-flex items-center gap-1 pt-0.5">
              {goal.reminderDisabled ? (
                <BellOff className="w-3 h-3 shrink-0" />
              ) : (
                <Bell className="w-3 h-3 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
              )}
              <span className="break-words">{formatGoalReminderSummary(goal, isEn)}</span>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          {feedback && (
            <div className="rounded-2xl bg-[#2F6B4F]/10 border border-[#2F6B4F]/20 px-3.5 py-2.5 text-xs font-medium text-[#2F6B4F] dark:text-[#7AC49D]">
              {feedback}
            </div>
          )}

          {/* Companion Cat + Vision Card */}
          <div className="rounded-2xl bujo-dots bg-[#FAF6EC] dark:bg-[#111A15] border border-black/8 dark:border-white/10 p-3.5 flex items-center gap-3.5 overflow-hidden">
            <div className="shrink-0">
              {(() => {
                const care = cat ? getCatCareStatus(cat, todayKey) : null;
                if (care?.isRunaway) {
                  return (
                    <div className="w-[66px] h-[66px] rounded-2xl bg-rose-500/12 border border-dashed border-rose-500/40 flex flex-col items-center justify-center">
                      <span className="text-2xl">🐾</span>
                      <span className="text-[10px] font-semibold text-rose-600 dark:text-rose-300">
                        {isEn ? 'Away' : 'หนีไป'}
                      </span>
                    </div>
                  );
                }
                return (
                  <CatSvg
                    coat={cat?.coat || goal.catCoat}
                    stage={stageInfo ? stageInfo.stage : 1}
                    chubby={chubby}
                    bodyScore={cat ? getCatBodyScore(cat) : undefined}
                    progressPercent={
                      isCatUnlocked && !cat?.isSecret ? getGoalProgressPercent(goal) : undefined
                    }
                    plumpness={cat ? getCatPlumpness(cat, Boolean(care?.isThin)) : 0}
                    thin={care?.isThin}
                    fullness={cat?.fullness}
                    secretId={cat?.secretId}
                    animState={care?.isThin ? 'hungry' : 'idle'}
                    locked={!isCatUnlocked}
                    variantSeed={cat?.id || goal.id}
                    size={66}
                  />
                );
              })()}
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex-1 min-w-0 text-sm font-semibold leading-snug break-words">
                  {isCatUnlocked
                    ? cat?.name || (isEn ? coatMeta.defaultNameEn : coatMeta.defaultNameTh)
                    : isEn
                    ? 'Mystery Cat (Pending Reveal)'
                    : 'น้องแมวปริศนา (รอเปิดตัว)'}
                </span>
                {isCatUnlocked && cat && (
                  <span className="text-xs font-mono-num font-semibold text-[#C26D27] flex items-center gap-1 shrink-0 whitespace-nowrap">
                    <Fish className="w-3.5 h-3.5 shrink-0" />
                    <span>{cat.foodUnits ?? 0}</span>
                  </span>
                )}
              </div>
              <p className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
                {cat?.isRunaway
                  ? isEn
                    ? `${cat.name} wandered off because this goal was quiet for too long. Log any progress below to bring ${cat.name} home!`
                    : `${cat.name} ผอมและหนีเที่ยวเพราะเป้าหมายนี้ว่างเว้นไปนาน เพียงบันทึกความคืบหน้าด้านล่าง น้องจะรีบวิ่งกลับบ้านทันที!`
                  : isCatUnlocked
                  ? isEn
                    ? `Rewards from this goal exclusively feed ${cat?.name || coatMeta.nameEn}.`
                    : `รางวัลจากเป้าหมายนี้จะเก็บเป็นอาหารเฉพาะของ ${cat?.name || coatMeta.nameTh} เท่านั้น`
                  : isEn
                  ? 'Log your first progress on this goal to reveal your mystery cat!'
                  : 'บันทึกความคืบหน้าของเป้าหมายนี้ครั้งแรกเพื่อเปิดตัวน้องแมวกันเถอะ!'}
              </p>
              {goal.vision && (
                <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] pt-0.5">
                  {isEn ? 'Inspiration: ' : 'แรงบันดาลใจ: '}
                  {goal.vision}
                </p>
              )}
              {goal.isNegativeHabit && (goal.habitTrigger || goal.habitReplacement) && (
                <div className="pt-1 text-[11px] space-y-0.5">
                  {goal.habitTrigger && (
                    <p className="text-[#5E6B63] dark:text-[#98A69D]">
                      <strong className="text-[#1A2620] dark:text-white">
                        {isEn ? 'Trigger: ' : 'ตัวกระตุ้น: '}
                      </strong>
                      {goal.habitTrigger}
                    </p>
                  )}
                  {goal.habitReplacement && (
                    <p className="text-[#2F6B4F] dark:text-[#7AC49D]">
                      <strong>{isEn ? 'Replacement: ' : 'ทำแทนด้วย: '}</strong>
                      {goal.habitReplacement}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Overall Progress */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#5E6B63] dark:text-[#98A69D]">
                {isEn ? 'Cumulative Progress' : 'ความคืบหน้าสะสมทั้งหมด'}
              </span>
              <span className="font-mono-num font-semibold">
                {goal.currentProgress.toLocaleString(locale)} /{' '}
                {goal.totalTarget.toLocaleString(locale)} {goal.unit} ({totalPct}%)
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{ width: `${totalPct}%`, backgroundColor: dim.accentHex }}
              />
            </div>
          </div>

          {/* Action Plan Cascade */}
          <div className="grid grid-cols-3 gap-2 text-center bg-[#FAF8F4] dark:bg-white/5 rounded-2xl p-3 border border-black/6 dark:border-white/8">
            <div>
              <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                {isEn ? 'Monthly' : 'รายเดือน'}
              </div>
              <div className="text-sm font-mono-num font-semibold">
                {(goal.monthlyTarget ?? goal.totalTarget).toLocaleString(locale)}
              </div>
              <div className="text-[10px] text-[#5E6B63] dark:text-[#98A69D]">{goal.unit}</div>
            </div>
            <div>
              <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                {isEn ? 'Weekly' : 'รายสัปดาห์'}
              </div>
              <div className="text-sm font-mono-num font-semibold">
                {(goal.weeklyTarget ?? goal.dailyTarget * 7).toLocaleString(locale)}
              </div>
              <div className="text-[10px] text-[#5E6B63] dark:text-[#98A69D]">{goal.unit}</div>
            </div>
            <div>
              <div className="text-[11px] text-[#2F6B4F] dark:text-[#7AC49D] font-medium">
                {freqLabel}
              </div>
              <div className="text-sm font-mono-num font-semibold text-[#2F6B4F] dark:text-[#7AC49D]">
                {goal.dailyTarget.toLocaleString(locale)}
              </div>
              <div className="text-[10px] text-[#2F6B4F] dark:text-[#7AC49D]">{goal.unit}</div>
            </div>
          </div>

          {/* Log Progress Section — Direct Numeric Input Primary */}
          <div className="rounded-2xl border border-black/10 dark:border-white/12 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-sm font-semibold">{goal.actionPlanTitle}</span>
                  {isLockedDoneToday && (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#2F6B4F]/15 text-[#2F6B4F] dark:text-[#7AC49D] text-[11px] font-semibold whitespace-nowrap">
                      {isEn ? 'Completed today ✓' : 'บันทึกวันนี้แล้ว ✓'}
                    </span>
                  )}
                </div>
                <div className="text-xs font-mono-num text-[#5E6B63] dark:text-[#98A69D]">
                  {isEn ? 'Today: ' : 'วันนี้: '}
                  {todayLogged.toLocaleString(locale)} /{' '}
                  {goal.dailyTarget.toLocaleString(locale)} {goal.unit} ({dailyPct}%)
                </div>
              </div>
              <span className="text-sm font-mono-num font-semibold text-[#2F6B4F] dark:text-[#7AC49D]">
                {dailyPct}%
              </span>
            </div>

            <div className="h-2 w-full rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{ width: `${dailyPct}%`, backgroundColor: dim.accentHex }}
              />
            </div>

            {isLockedDoneToday && (
              <div className="px-3 py-2 rounded-xl bg-[#2F6B4F]/10 dark:bg-[#2F6B4F]/20 border border-[#2F6B4F]/25 text-xs text-[#23543D] dark:text-[#98D9B6]">
                {isEn
                  ? '✓ Completed today — tap -1 or enter a negative number if you need to undo.'
                  : '✓ บันทึกวันนี้แล้ว — กด -1 หรือกรอกค่าติดลบหากต้องการยกเลิกหรือแก้ไขยอด'}
              </div>
            )}

            {(() => {
              const parsedVal = Number(customAmount);
              const canSubmit =
                Boolean(customAmount.trim()) &&
                Number.isFinite(parsedVal) &&
                parsedVal !== 0 &&
                !(isLockedDoneToday && parsedVal > 0);
              const canUndoOne = todayLogged > 0 || goal.currentProgress > 0;
              return (
                <form onSubmit={handleSubmitCustom} className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={!canUndoOne}
                    onClick={() => handleLog(-1)}
                    aria-label={isEn ? 'Subtract 1 (undo)' : 'ลดยอด 1 (-1)'}
                    title={isEn ? 'Undo (-1)' : 'ลดยอด 1 กรณีกดผิด (-1)'}
                    className="min-h-[44px] px-3 rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-white/6 hover:bg-rose-50 dark:hover:bg-rose-500/15 hover:border-rose-300 dark:hover:border-rose-500/40 text-[#5E6B63] dark:text-[#BAC7BF] hover:text-rose-700 dark:hover:text-rose-300 disabled:opacity-40 text-xs sm:text-sm font-mono-num font-bold inline-flex items-center gap-0.5 shrink-0 transition-colors"
                  >
                    <Minus className="w-3.5 h-3.5 shrink-0" />
                    <span>1</span>
                  </button>
                  <input
                    type="number"
                    step="any"
                    value={customAmount}
                    onChange={(e) => setCustomAmount(e.target.value)}
                    placeholder={
                      isLockedDoneToday
                        ? isEn
                          ? 'Type -1 to undo'
                          : 'กรอก -1 เพื่อลดยอด'
                        : isEn
                        ? `Type number (${goal.unit}) e.g. ${goal.dailyTarget} or -1`
                        : `กรอกตัวเลข (${goal.unit}) เช่น ${goal.dailyTarget} หรือ -1`
                    }
                    className="flex-1 min-w-0 min-h-[44px] rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-3 text-xs sm:text-sm font-mono-num"
                  />
                  <button
                    type="submit"
                    disabled={!canSubmit}
                    className="min-h-[44px] px-4 rounded-xl bg-[#2F6B4F] text-white text-xs sm:text-sm font-medium shrink-0 hover:bg-[#25573F] disabled:opacity-45"
                  >
                    {isEn ? 'Save' : 'บันทึกยอด'}
                  </button>
                </form>
              );
            })()}

            {!isMiniHabitToday && todayLogged === 0 && miniAmount < goal.dailyTarget && (
              <button
                type="button"
                onClick={() => {
                  onScaleGoalTarget?.(goal.id, 'mini_today');
                  handleLog(miniAmount, true);
                }}
                className="w-full min-h-[38px] px-3 rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-dashed border-[#2F6B4F]/40 text-xs font-medium text-[#2F6B4F] dark:text-[#7AC49D] flex items-center justify-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>
                  {isEn
                    ? `Low energy today? Do Mini-Habit (${miniAmount.toLocaleString(locale)} ${goal.unit})`
                    : `วันนี้เหนื่อย เอาแค่ Mini-Habit (${miniAmount.toLocaleString(locale)} ${goal.unit}) พอ`}
                </span>
              </button>
            )}

            {/* Flexible Progressive Goal Scaling Up / Down */}
            {onScaleGoalTarget && (
              <div className="pt-2.5 border-t border-black/6 dark:border-white/8 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] flex items-center gap-1">
                  {goal.reminderTime && (
                    <>
                      <Bell className="w-3 h-3" />
                      <span>
                        {isEn ? `Nudge ${goal.reminderTime} · ` : `เตือนเบาๆ ${goal.reminderTime} น. · `}
                      </span>
                    </>
                  )}
                  <span>{isEn ? 'Adjust pace:' : 'ปรับระดับเป้าให้สบายใจ:'}</span>
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onScaleGoalTarget(goal.id, 'down');
                      setFeedback(
                        isEn
                          ? 'Target lowered gently so it feels lighter!'
                          : 'ปรับลดเป้าลงให้เบาขึ้นแล้วนะ ค่อยๆ ไปแบบไม่เหนื่อยเกินไป'
                      );
                    }}
                    className="min-h-[32px] px-2.5 rounded-lg border border-black/12 dark:border-white/15 text-[11px] font-medium inline-flex items-center gap-1 hover:bg-black/5 dark:hover:bg-white/5"
                  >
                    <ArrowDown className="w-3 h-3" />
                    <span>{isEn ? 'Easier' : 'ลดเป้าลง'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onScaleGoalTarget(goal.id, 'up');
                      setFeedback(
                        isEn
                          ? 'Leveled up your target slightly — nice!'
                          : 'ขยับเป้าเพิ่มขึ้นอีกนิดแล้วนะ เก่งมากเลย!'
                      );
                    }}
                    className="min-h-[32px] px-2.5 rounded-lg border border-[#2F6B4F]/35 text-[#2F6B4F] dark:text-[#7AC49D] text-[11px] font-medium inline-flex items-center gap-1 hover:bg-[#2F6B4F]/10"
                  >
                    <ArrowUp className="w-3 h-3" />
                    <span>{isEn ? 'Step Up' : 'ขยับเพิ่มอีกนิด'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            {onOpenGoalCompletion && (
              <button
                type="button"
                onClick={() => {
                  const id = goal.id;
                  onClose();
                  onOpenGoalCompletion(id);
                }}
                className="flex-1 min-h-[42px] px-3 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-400/50 text-amber-800 dark:text-amber-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-amber-100/80"
              >
                <Trophy className="w-3.5 h-3.5" />
                <span>
                  {isEn ? 'Renew / End & Hall of Fame' : 'ต่ออายุ / จบเป้าเข้าหอเกียรติยศ'}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onClose();
                onNavigateGoals();
              }}
              className="flex-1 min-h-[42px] px-3 rounded-xl text-xs font-medium text-[#2F6B4F] dark:text-[#7AC49D] hover:bg-[#2F6B4F]/8"
            >
              {isEn ? 'View All Goals →' : 'ดูหน้าเป้าหมายทั้งหมด →'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
