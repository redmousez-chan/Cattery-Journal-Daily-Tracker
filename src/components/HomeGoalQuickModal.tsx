import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowRight,
  Check,
  Clock3,
  Lock,
  RefreshCw,
  RotateCcw,
  Send,
  X,
} from 'lucide-react';
import type { ProPaywallReason } from '../services/proEntitlement';
import { DIMENSION_MAP, getGoalProgressPercent } from '../data/dimensions';
import type {
  AppLanguage,
  CompanionCat,
  DailyTrackerLog,
  FamilyRoom,
  FamilySharedGoal,
  Goal,
  HealthConnectData,
} from '../types/journal';
import {
  formatHealthSyncTimestamp,
  inferHealthConnectMetricForGoal,
} from '../services/weatherAndHealth';
import {
  formatFamilyGoalProgressLabel,
  formatGoalFrequencyTarget,
  formatPersonalGoalProgressLabel,
  getFamilyGoalPeriodStatus,
  getGoalDisplayUnit,
  getGoalQuickActionDisplay,
  getGoalTodayDisplayProgress,
  getSmartGoalStep,
  isDailySingleCheckDoneToday,
} from '../utils/goalPeriod';
import { isDemoHealthSourceLabel } from '../utils/journalMetrics';
import { UnifiedCatAvatar } from './UnifiedCatAvatar';
import { FamilyStackedProgressBar } from './FamilyStackedProgressBar';
import { extractContributionAmount } from '../utils/familyMemberColors';

export type HomeGoalModalTarget =
  | { kind: 'personal'; goalId: string }
  | { kind: 'family'; goalId: string };

interface HomeGoalQuickModalProps {
  target: HomeGoalModalTarget | null;
  goals: Goal[];
  cats: CompanionCat[];
  dailyLogs: Record<string, DailyTrackerLog>;
  todayKey: string;
  language: AppLanguage;
  snoozedGoalsUntil?: Record<string, string>;
  healthData?: HealthConnectData;
  isPro?: boolean;
  onRequestPro?: (reason: ProPaywallReason) => void;
  onClose: () => void;
  onLogGoalProgress: (goal: Goal, amount: number) => void;
  onSnoozeGoalToday?: (goalId: string) => void;
  onUnsnoozeGoalToday?: (goalId: string) => void;
  onEditGoal?: (goalId: string) => void;
  onFocusCat?: (catId: string) => void;
  onToggleHealthConnectAutoSync?: (goalId: string, enabled: boolean) => void;
  onSyncHealthConnectGoal?: (goalId: string) => void;
  // Family goal support
  familyRoom?: FamilyRoom | null;
  currentFamilyUid?: string;
  currentUserName?: string;
  onLogFamilyGoalProgress?: (fg: FamilySharedGoal, delta: number) => void;
  onSendFamilyCheer?: (input: {
    emoji: string;
    message: string;
    toUid?: string;
    toName?: string;
    goalTitle?: string;
  }) => Promise<void>;
  onFocusFamilyPark?: (goalId: string) => void;
  onActionToast?: (title: string, detail?: string) => void;
}

const FAMILY_CHEER_PRESETS_TH = [
  { emoji: '🐾', text: 'สู้ๆ นะ เยี่ยมมากเลย!' },
  { emoji: '💛', text: 'เก่งมาก ทำด้วยกันต่อนะ!' },
  { emoji: '🎉', text: 'ใกล้ครบเป้าแล้ว ลุย!' },
];

const FAMILY_CHEER_PRESETS_EN = [
  { emoji: '🐾', text: 'Way to go! Keep it up!' },
  { emoji: '💛', text: 'Awesome teamwork!' },
  { emoji: '🎉', text: 'Almost there, let us go!' },
];

export const HomeGoalQuickModal: React.FC<HomeGoalQuickModalProps> = ({
  target,
  goals,
  cats,
  dailyLogs,
  todayKey,
  language,
  snoozedGoalsUntil,
  healthData,
  isPro,
  onRequestPro,
  onClose,
  onLogGoalProgress,
  onSnoozeGoalToday,
  onUnsnoozeGoalToday,
  onEditGoal,
  onFocusCat,
  onToggleHealthConnectAutoSync,
  onSyncHealthConnectGoal,
  familyRoom,
  currentFamilyUid,
  onLogFamilyGoalProgress,
  onSendFamilyCheer,
  onFocusFamilyPark,
  onActionToast,
}) => {
  const isEn = language === 'en';
  const numLocale = isEn ? 'en-US' : 'th-TH';

  const [customAmount, setCustomAmount] = useState('');
  const [busy, setBusy] = useState(false);

  // Reset input whenever target changes
  useEffect(() => {
    setCustomAmount('');
    setBusy(false);
  }, [target?.kind, target?.goalId]);

  // Escape & Android back gesture dismissal
  useEffect(() => {
    if (!target) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    const onCloseTopmost = (e: Event) => {
      if (e.defaultPrevented) return;
      e.preventDefault();
      onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('cattery:close-topmost-modal', onCloseTopmost);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('cattery:close-topmost-modal', onCloseTopmost);
    };
  }, [target, onClose]);

  const personalGoal = useMemo(() => {
    if (!target || target.kind !== 'personal') return null;
    return goals.find((g) => g.id === target.goalId) ?? null;
  }, [target, goals]);

  const familyGoal = useMemo(() => {
    if (!target || target.kind !== 'family' || !familyRoom) return null;
    return familyRoom.sharedGoals.find((fg) => fg.id === target.goalId) ?? null;
  }, [target, familyRoom]);

  if (!target) return null;
  if (target.kind === 'personal' && !personalGoal) return null;
  if (target.kind === 'family' && (!familyGoal || !familyRoom)) return null;

  // =========================================================================
  // PERSONAL GOAL FLOATING SHEET
  // =========================================================================
  if (target.kind === 'personal' && personalGoal) {
    const goal = personalGoal;
    const linkedCat =
      cats.find((c) => !c.archivedRetired && !c.inHallOfFame && c.goalId === goal.id) ||
      cats.find((c) => c.goalId === goal.id);
    const dimMeta = DIMENSION_MAP[goal.dimension];
    const todayDisplay = getGoalTodayDisplayProgress(goal, dailyLogs, todayKey);
    const status = todayDisplay.periodStatus;
    const isCumulative = todayDisplay.isCumulative;
    const periodTarget = todayDisplay.target;
    const periodLogged = todayDisplay.logged;
    const periodPct = todayDisplay.pct;
    const quickStep = getSmartGoalStep(goal.unit, periodTarget);
    const isLockedDoneToday = isDailySingleCheckDoneToday(goal, dailyLogs, todayKey);
    const isSnoozed = snoozedGoalsUntil?.[goal.id] === todayKey;
    const unitLabel = getGoalDisplayUnit(goal);
    const periodProgressReadout = formatPersonalGoalProgressLabel(
      goal,
      dailyLogs,
      todayKey,
      isEn,
      { spacedSlash: true }
    );
    const quickAction = getGoalQuickActionDisplay(
      {
        target: periodTarget,
        step: quickStep,
        isDone: todayDisplay.isDone,
        isLockedDoneToday,
        unit: unitLabel,
        goalTitle: goal.title,
      },
      isEn
    );

    const totalTarget = Math.max(1, goal.totalTarget || 1);
    const totalLogged = Math.max(0, goal.currentProgress || 0);
    const totalPct = getGoalProgressPercent(goal);

    const periodLabel =
      isCumulative || status.periodKind === 'day'
        ? isEn
          ? 'Today'
          : 'ความคืบหน้าวันนี้'
        : isEn
        ? todayDisplay.labelEn
        : todayDisplay.labelTh;

    const canDecrease = periodLogged > 0 || totalLogged > 0;

    const hcMetric = inferHealthConnectMetricForGoal(goal);
    const exactTodayHcRecord = healthData?.recordsByDate?.[todayKey];
    const hcUpdatedAt =
      dailyLogs[todayKey]?.healthConnectUpdatedAt ||
      exactTodayHcRecord?.updatedAt ||
      healthData?.lastSyncedAt;
    const isDemoHealth =
      exactTodayHcRecord?.sourceOrigin === 'demo' ||
      isDemoHealthSourceLabel(exactTodayHcRecord?.source) ||
      isDemoHealthSourceLabel(healthData?.primarySource) ||
      isDemoHealthSourceLabel(dailyLogs[todayKey]?.healthConnectSource) ||
      dailyLogs[todayKey]?.healthDataSource === 'demo';
    const isHealthSynced = Boolean(
      !isDemoHealth &&
        goal.healthConnectAutoSync &&
        hcMetric &&
        (exactTodayHcRecord || dailyLogs[todayKey]?.healthConnectSource)
    );
    const freqTargetSummary = formatGoalFrequencyTarget(goal, isEn, { prefix: 'target' });
    const hcAutoSyncEnabled = Boolean(goal.healthConnectAutoSync);

    const handleCustomSubmit = (e: React.FormEvent) => {
      e.preventDefault();
      const parsed = Number(customAmount);
      if (!Number.isFinite(parsed) || parsed === 0) return;
      if (parsed > 0 && isLockedDoneToday) {
        onActionToast?.(
          isEn ? 'Already completed today ✓' : 'บันทึกวันนี้แล้ว ✓',
          isEn ? 'Daily single-check goals count once per day.' : 'เป้าหมายรายวันนี้บันทึกครบสำหรับวันนี้แล้วค่ะ'
        );
        return;
      }
      onLogGoalProgress(goal, parsed);
      setCustomAmount('');
    };

    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={goal.title}
        className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4"
        onClick={onClose}
      >
        <div
          className="w-full max-w-md max-h-[88dvh] overflow-y-auto overscroll-contain rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/15 shadow-2xl p-5 sm:p-6 pb-safe space-y-5"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Mobile grab handle */}
          <div className="sm:hidden flex justify-center -mt-2 mb-1">
            <div className="w-10 h-1.5 rounded-full bg-black/15 dark:bg-white/20" />
          </div>

          {/* Header: Cat Avatar + Goal Title + Close X */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0 flex-1">
              {linkedCat && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onFocusCat?.(linkedCat.id);
                  }}
                  title={isEn ? `View ${linkedCat.name}` : `ดูน้อง${linkedCat.name}`}
                  className="w-14 h-14 p-1 rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/12 flex items-end justify-center overflow-visible shrink-0 hover:scale-105 active:scale-95 transition-transform"
                >
                  <UnifiedCatAvatar
                    cat={linkedCat}
                    fallbackGoal={goal}
                    goals={goals}
                    allCats={cats}
                    animState={status.isComplete ? 'happy' : 'idle'}
                    size={46}
                    language={language}
                  />
                </button>
              )}
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[14px] font-semibold text-[#5E6B63] dark:text-[#A4B3AA]">
                    {dimMeta ? (isEn ? dimMeta.labelEn : dimMeta.labelTh) : ''}
                  </span>
                  <span className="text-[#5E6B63]/50 dark:text-[#A4B3AA]/50" aria-hidden="true">·</span>
                  <span className="text-[13px] font-mono-num font-semibold text-[#2F6B4F] dark:text-[#7AC49D]">
                    {freqTargetSummary}
                  </span>
                  {isLockedDoneToday && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#2F6B4F]/15 text-[#2F6B4F] dark:text-[#7AC49D] text-[13px] font-bold">
                      <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                      <span>{isEn ? 'Completed today' : 'บันทึกวันนี้แล้ว ✓'}</span>
                    </span>
                  )}
                </div>
                <h3 className="text-[22px] font-bold text-[#1A1A1A] dark:text-white leading-snug break-words">
                  {goal.title}
                </h3>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label={isEn ? 'Close' : 'ปิดหน้าต่าง'}
              className="w-11 h-11 rounded-full bg-[#F2EFE9] dark:bg-white/10 hover:bg-[#E7E2D8] dark:hover:bg-white/15 text-[#1A1A1A] dark:text-white flex items-center justify-center shrink-0 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Progress Summary Box */}
          <div className="rounded-2xl bg-[#FAF8F4] dark:bg-[#111915] border border-black/8 dark:border-white/10 p-4 space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-[16px] font-semibold text-[#4B5A52] dark:text-[#B8C6BE]">
                {periodLabel}
              </span>
              <span className="text-[18px] sm:text-[20px] font-mono-num font-bold text-[#1A1A1A] dark:text-white tabular-nums break-words text-right">
                {periodProgressReadout}
              </span>
            </div>

            <div className="h-3 w-full rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
              <div
                style={{ width: `${periodPct}%` }}
                className="h-full rounded-full bg-[var(--accent)] transition-all duration-300"
              />
            </div>

            <div className="flex items-center justify-between gap-2 text-[15px] text-[#5E6B63] dark:text-[#98A69D]">
              <span>{isEn ? 'Overall goal' : 'ยอดสะสมทั้งหมด'}</span>
              <span className="font-mono-num font-semibold text-[#1A1A1A] dark:text-[#EDF2EE] tabular-nums">
                {totalLogged.toLocaleString(numLocale)} / {totalTarget.toLocaleString(numLocale)} {unitLabel} ({totalPct}%)
              </span>
            </div>
          </div>

          {/* Primary check / +step button (dominant flex-1) with compact subtle -step undo button on left */}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={!canDecrease}
              onClick={() => onLogGoalProgress(goal, -quickStep)}
              aria-label={
                isEn
                  ? `Decrease by ${quickStep.toLocaleString(numLocale)} ${unitLabel}`
                  : `ลดจำนวน ${quickStep.toLocaleString(numLocale)} ${unitLabel}`
              }
              title={isEn ? 'Undo / decrease' : 'ลดจำนวนกรณีกดเกิน'}
              className="w-auto shrink-0 min-h-[54px] px-4 rounded-2xl bg-stone-100 hover:bg-stone-200/80 dark:bg-white/8 dark:hover:bg-white/14 text-stone-600 dark:text-stone-300 border border-stone-200 dark:border-white/15 text-[15px] font-mono-num font-semibold inline-flex items-center justify-center transition-colors disabled:opacity-40 disabled:cursor-not-allowed active:scale-[0.98]"
            >
              -{quickStep.toLocaleString(numLocale)}
            </button>

            <button
              type="button"
              disabled={isLockedDoneToday}
              aria-label={quickAction.ariaActionLabel}
              onClick={() => onLogGoalProgress(goal, quickStep)}
              className={`flex-1 min-h-[54px] px-5 rounded-2xl text-[18px] font-bold inline-flex items-center justify-center gap-2 transition-colors active:scale-[0.98] ${
                isLockedDoneToday
                  ? 'bg-[#E8F4ED] dark:bg-[#1A3024] text-[#2F6B4F] dark:text-[#7AC49D] border border-[#2F6B4F]/30 cursor-default'
                  : 'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white shadow-sm'
              }`}
            >
              {quickAction.showCheckIcon ? (
                <>
                  <Check className="w-5 h-5 stroke-[2.5] shrink-0" />
                  <span className="text-[16px]">{quickAction.wideButtonLabel}</span>
                </>
              ) : (
                <span className="font-mono-num">
                  {quickAction.stepLabel}
                </span>
              )}
            </button>
          </div>

          {/* Custom Numeric Input + Save */}
          <form onSubmit={handleCustomSubmit} className="space-y-2">
            <label
              htmlFor="home-goal-custom-amount"
              className="block text-[15px] font-semibold text-[#4B5A52] dark:text-[#B8C6BE]"
            >
              {isEn
                ? `Enter amount (${goal.unit})`
                : `กรอกจำนวน (${goal.unit})`}
            </label>
            <div className="flex items-center gap-2.5">
              <input
                id="home-goal-custom-amount"
                type="number"
                inputMode="decimal"
                step="any"
                value={customAmount}
                onChange={(e) => setCustomAmount(e.target.value)}
                placeholder={isEn ? `Enter amount (${goal.unit})` : `กรอกจำนวน (${goal.unit})`}
                className="flex-1 min-w-0 min-h-[52px] px-4 rounded-2xl bg-[#FAF8F4] dark:bg-[#111915] border border-black/15 dark:border-white/15 text-[18px] font-mono-num font-semibold text-[#1A1A1A] dark:text-white placeholder:text-[#7A877F] focus:outline-none focus:border-[var(--accent)]"
              />
              <button
                type="submit"
                disabled={!customAmount.trim() || Number(customAmount) === 0}
                className="min-h-[52px] px-5 rounded-2xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-40 text-white text-[16px] font-bold whitespace-nowrap shrink-0 transition-colors active:scale-[0.98]"
              >
                {isEn ? 'Save' : 'บันทึก'}
              </button>
            </div>
          </form>

          {/* Health Connect Auto-Sync Box (shown when goal supports Health Connect) */}
          {hcMetric && (onToggleHealthConnectAutoSync || onSyncHealthConnectGoal) && (
            <div className="rounded-2xl bg-[#EEF7F1] dark:bg-[#12221A] border border-[#2F6B4F]/22 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Activity className="w-5 h-5 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[16px] font-bold text-[#1A1A1A] dark:text-white leading-snug">
                      {isEn ? 'Health Connect Sync' : 'ซิงก์อัตโนมัติ Health Connect'}
                    </div>
                    {isHealthSynced && hcUpdatedAt && (
                      <div className="text-[14px] text-[#4B5A52] dark:text-[#A4B3AA]">
                        {formatHealthSyncTimestamp(hcUpdatedAt, isEn)}
                      </div>
                    )}
                  </div>
                </div>

                {onToggleHealthConnectAutoSync && (
                  <button
                    type="button"
                    onClick={() => {
                      if (!isPro && !hcAutoSyncEnabled) {
                        onRequestPro?.('sync');
                        return;
                      }
                      onToggleHealthConnectAutoSync(goal.id, !hcAutoSyncEnabled);
                    }}
                    className={`min-h-[40px] px-3.5 rounded-xl text-[14px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                      hcAutoSyncEnabled
                        ? 'bg-[#2F6B4F] text-white'
                        : 'bg-white dark:bg-[#17211C] border border-black/15 dark:border-white/15 text-[#1A1A1A] dark:text-white'
                    }`}
                  >
                    {!isPro && !hcAutoSyncEnabled && <Lock className="w-3.5 h-3.5 shrink-0" />}
                    <span>
                      {hcAutoSyncEnabled
                        ? isEn
                          ? 'Auto: ON'
                          : 'เปิดอยู่'
                        : isEn
                        ? 'Auto: OFF'
                        : 'เปิดซิงก์'}
                    </span>
                  </button>
                )}
              </div>

              {onSyncHealthConnectGoal && (
                <button
                  type="button"
                  onClick={() => onSyncHealthConnectGoal(goal.id)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-white dark:bg-[#17211C] border border-[#2F6B4F]/25 text-[#2F6B4F] dark:text-[#7AC49D] text-[15px] font-semibold inline-flex items-center justify-center gap-2 hover:bg-[#FAF8F4] dark:hover:bg-white/5 transition-colors"
                >
                  <RefreshCw className="w-4 h-4 shrink-0" />
                  <span>{isEn ? 'Sync now' : 'ดึงข้อมูลล่าสุดตอนนี้'}</span>
                </button>
              )}
            </div>
          )}

          {/* Footer: Snooze to Tomorrow + Edit Goal Link */}
          <div className="pt-2 border-t border-black/8 dark:border-white/10 space-y-3">
            {isSnoozed
              ? onUnsnoozeGoalToday && (
                  <button
                    type="button"
                    onClick={() => {
                      onUnsnoozeGoalToday(goal.id);
                      onClose();
                    }}
                    className="w-full min-h-[48px] px-4 rounded-2xl bg-[#FAF8F4] dark:bg-[#111915] border border-black/12 dark:border-white/15 text-[#1A1A1A] dark:text-white text-[16px] font-semibold inline-flex items-center justify-center gap-2 hover:border-[var(--accent)] transition-colors"
                  >
                    <RotateCcw className="w-4 h-4 shrink-0" />
                    <span>{isEn ? 'Bring back to today' : 'ดึงกลับมาทำวันนี้'}</span>
                  </button>
                )
              : onSnoozeGoalToday &&
                !status.isComplete && (
                  <button
                    type="button"
                    onClick={() => {
                      onSnoozeGoalToday(goal.id);
                      onClose();
                    }}
                    className="w-full min-h-[48px] px-4 rounded-2xl bg-[#FAF8F4] dark:bg-[#111915] border border-black/12 dark:border-white/15 text-[#4B5A52] dark:text-[#C5D1CA] text-[16px] font-semibold inline-flex items-center justify-center gap-2 hover:border-amber-500/50 hover:text-amber-800 dark:hover:text-amber-300 transition-colors"
                  >
                    <Clock3 className="w-4 h-4 shrink-0" />
                    <span>{isEn ? 'Snooze to tomorrow' : 'เลื่อนไปพรุ่งนี้'}</span>
                  </button>
                )}

            {onEditGoal && (
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onEditGoal(goal.id);
                  }}
                  className="min-h-[40px] px-3 text-[15px] font-semibold text-[var(--accent)] dark:text-[var(--accent-dark-text)] hover:underline inline-flex items-center gap-1.5"
                >
                  <span>{isEn ? 'Edit this goal' : 'แก้ไขเป้าหมายนี้'}</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // FAMILY CO-OP GOAL FLOATING SHEET
  // =========================================================================
  if (target.kind === 'family' && familyGoal && familyRoom) {
    const fg = familyGoal;
    const status = getFamilyGoalPeriodStatus(fg, todayKey);
    const isCumulative = status.trackingMode === 'cumulative';
    const totalTarget = Math.max(1, Number(fg.targetTotal) || 1);
    const totalLogged = Math.max(0, Number(fg.currentTotal) || 0);
    const dashTarget = isCumulative
      ? Math.max(1, fg.dailyStepHint && fg.dailyStepHint > 0 ? fg.dailyStepHint : Math.round(totalTarget / 30))
      : Math.max(1, Number(status.periodTarget) || 1);
    const step = getSmartGoalStep(fg.unit, dashTarget);
    const famUnit = getGoalDisplayUnit(fg);
    const famPeriodReadout = formatFamilyGoalProgressLabel(fg, todayKey, isEn, {
      spacedSlash: true,
    });
    const famQuickAction = getGoalQuickActionDisplay(
      {
        target: dashTarget,
        step,
        isDone: status.isComplete,
        unit: famUnit,
        goalTitle: fg.title,
      },
      isEn
    );
    const isSnoozed = snoozedGoalsUntil?.[`family:${fg.id}`] === todayKey;
    const todayTeamLogged = Math.max(0, Number(fg.periodLogs?.[todayKey]) || 0);
    const myTotalContrib = currentFamilyUid
      ? extractContributionAmount(fg.contributions?.[currentFamilyUid])
      : 0;
    const cheers = isEn ? FAMILY_CHEER_PRESETS_EN : FAMILY_CHEER_PRESETS_TH;

    const handleSendCheer = async (emoji: string, text: string) => {
      if (!onSendFamilyCheer || busy) return;
      setBusy(true);
      try {
        await onSendFamilyCheer({
          emoji,
          message: text,
          goalTitle: fg.title,
        });
        onActionToast?.(
          isEn ? 'Sent family cheer!' : 'ส่งกำลังใจให้ครอบครัวแล้ว!',
          `${emoji} ${text}`
        );
      } finally {
        setBusy(false);
      }
    };

    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={fg.title}
        className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4"
        onClick={onClose}
      >
        <div
          className="w-full max-w-md max-h-[88dvh] overflow-y-auto overscroll-contain rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/15 shadow-2xl p-5 sm:p-6 pb-safe space-y-5"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="sm:hidden flex justify-center -mt-2 mb-1">
            <div className="w-10 h-1.5 rounded-full bg-black/15 dark:bg-white/20" />
          </div>

          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1 space-y-1">
              <div className="text-[14px] font-semibold text-amber-800 dark:text-amber-300">
                🏠 {isEn ? `Family Co-op · ${familyRoom.roomName}` : `เป้าหมายร่วมครอบครัว · ${familyRoom.roomName}`}
              </div>
              <h3 className="text-[22px] font-bold text-[#1A1A1A] dark:text-white leading-snug break-words">
                {fg.title}
              </h3>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label={isEn ? 'Close' : 'ปิดหน้าต่าง'}
              className="w-11 h-11 rounded-full bg-[#F2EFE9] dark:bg-white/10 hover:bg-[#E7E2D8] dark:hover:bg-white/15 text-[#1A1A1A] dark:text-white flex items-center justify-center shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Progress Summary */}
          <div className="rounded-2xl bg-[#FAF8F4] dark:bg-[#111915] border border-black/8 dark:border-white/10 p-4 space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-[16px] font-semibold text-[#4B5A52] dark:text-[#B8C6BE]">
                {isCumulative
                  ? isEn
                    ? 'Team progress'
                    : 'ยอดสะสมร่วมกัน'
                  : isEn
                  ? status.periodLabelEn
                  : status.periodLabelTh}
              </span>
              <span className="text-[18px] sm:text-[20px] font-mono-num font-bold text-[#1A1A1A] dark:text-white tabular-nums break-words text-right">
                {isCumulative
                  ? `${totalLogged.toLocaleString(numLocale)} / ${totalTarget.toLocaleString(numLocale)} ${famUnit}`
                  : famPeriodReadout}
              </span>
            </div>
            <FamilyStackedProgressBar
              goal={fg}
              familyRoom={familyRoom}
              isEn={isEn}
              heightClass="h-3"
              showLegend
            />
            <div className="text-[15px] text-[#5E6B63] dark:text-[#98A69D]">
              {isEn
                ? `Today: ${todayTeamLogged.toLocaleString(numLocale)} ${famUnit} · Your total: ${myTotalContrib.toLocaleString(numLocale)} ${famUnit}`
                : `วันนี้: ${todayTeamLogged.toLocaleString(numLocale)} ${famUnit} · ส่วนของคุณรวม: ${myTotalContrib.toLocaleString(numLocale)} ${famUnit}`}
            </div>
          </div>

          {/* Compact subtle -step on left + dominant flex-1 check/+step on right */}
          {onLogFamilyGoalProgress && (
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                disabled={totalLogged <= 0}
                onClick={() => onLogFamilyGoalProgress(fg, -step)}
                aria-label={
                  isEn
                    ? `Decrease by ${step.toLocaleString(numLocale)} ${famUnit}`
                    : `ลดจำนวน ${step.toLocaleString(numLocale)} ${famUnit}`
                }
                title={isEn ? 'Undo / decrease' : 'ลดจำนวนกรณีกดเกิน'}
                className="w-auto shrink-0 min-h-[54px] px-4 rounded-2xl bg-stone-100 hover:bg-stone-200/80 dark:bg-white/8 dark:hover:bg-white/14 text-stone-600 dark:text-stone-300 border border-stone-200 dark:border-white/15 text-[15px] font-mono-num font-semibold inline-flex items-center justify-center transition-colors disabled:opacity-40 disabled:cursor-not-allowed active:scale-[0.98]"
              >
                -{step.toLocaleString(numLocale)}
              </button>

              <button
                type="button"
                aria-label={famQuickAction.ariaActionLabel}
                onClick={() => onLogFamilyGoalProgress(fg, step)}
                className="flex-1 min-h-[54px] px-5 rounded-2xl bg-amber-600 hover:bg-amber-700 text-white text-[18px] font-bold inline-flex items-center justify-center gap-2 shadow-sm transition-colors active:scale-[0.98]"
              >
                {famQuickAction.showCheckIcon ? (
                  <>
                    <Check className="w-5 h-5 stroke-[2.5] shrink-0" />
                    <span className="text-[16px]">{famQuickAction.wideButtonLabel}</span>
                  </>
                ) : (
                  <span className="font-mono-num">{famQuickAction.stepLabel}</span>
                )}
              </button>
            </div>
          )}

          {/* Quick Cheers */}
          {onSendFamilyCheer && (
            <div className="space-y-2">
              <div className="text-[15px] font-semibold text-[#4B5A52] dark:text-[#B8C6BE]">
                {isEn ? 'Send quick cheer' : 'ส่งกำลังใจให้สมาชิก'}
              </div>
              <div className="flex flex-wrap gap-2">
                {cheers.map((c) => (
                  <button
                    key={c.text}
                    type="button"
                    disabled={busy}
                    onClick={() => void handleSendCheer(c.emoji, c.text)}
                    className="min-h-[42px] px-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-500/25 text-[14px] font-semibold text-amber-900 dark:text-amber-200 inline-flex items-center gap-1.5 hover:bg-amber-100 dark:hover:bg-amber-900/40 transition-colors"
                  >
                    <span>{c.emoji}</span>
                    <span>{c.text}</span>
                    <Send className="w-3.5 h-3.5 opacity-70" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Footer: Snooze + Park link */}
          <div className="pt-2 border-t border-black/8 dark:border-white/10 space-y-3">
            {isSnoozed
              ? onUnsnoozeGoalToday && (
                  <button
                    type="button"
                    onClick={() => {
                      onUnsnoozeGoalToday(`family:${fg.id}`);
                      onClose();
                    }}
                    className="w-full min-h-[48px] px-4 rounded-2xl bg-[#FAF8F4] dark:bg-[#111915] border border-black/12 dark:border-white/15 text-[#1A1A1A] dark:text-white text-[16px] font-semibold inline-flex items-center justify-center gap-2"
                  >
                    <RotateCcw className="w-4 h-4 shrink-0" />
                    <span>{isEn ? 'Bring back to today' : 'ดึงกลับมาทำวันนี้'}</span>
                  </button>
                )
              : onSnoozeGoalToday && (
                  <button
                    type="button"
                    onClick={() => {
                      onSnoozeGoalToday(`family:${fg.id}`);
                      onClose();
                    }}
                    className="w-full min-h-[48px] px-4 rounded-2xl bg-[#FAF8F4] dark:bg-[#111915] border border-black/12 dark:border-white/15 text-[#4B5A52] dark:text-[#C5D1CA] text-[16px] font-semibold inline-flex items-center justify-center gap-2"
                  >
                    <Clock3 className="w-4 h-4 shrink-0" />
                    <span>{isEn ? 'Snooze to tomorrow' : 'เลื่อนไปพรุ่งนี้'}</span>
                  </button>
                )}

            {onFocusFamilyPark && (
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onFocusFamilyPark(fg.id);
                  }}
                  className="min-h-[40px] px-3 text-[15px] font-semibold text-amber-800 dark:text-amber-300 hover:underline inline-flex items-center gap-1.5"
                >
                  <span>{isEn ? 'View family cat mascot' : 'ดูน้องแมวประจำบ้าน'}</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return null;
};
