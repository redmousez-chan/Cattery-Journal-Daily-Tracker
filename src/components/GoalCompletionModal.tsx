import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Award,
  Calendar,
  CheckCircle2,
  Fish,
  RefreshCw,
  ShieldAlert,
  Trophy,
  X,
} from 'lucide-react';
import {
  DIMENSION_MAP,
  HALL_OF_FAME_MIN_FULLNESS,
  HALL_OF_FAME_MIN_PCT,
  formatLocalDateKey,
  getCatCareStatus,
  getHallOfFameEligibility,
} from '../data/dimensions';
import { resolveCatDisplayProfile } from '../utils/catDisplay';
import { getLogicalTodayDate, getLogicalTodayKey } from '../utils/logicalDate';
import type { AppLanguage, CompanionCat, DailyTrackerLog, Goal } from '../types/journal';
import { UnifiedCatAvatar } from './UnifiedCatAvatar';
import { buildGoalColorVars } from '../utils/goalAppearance';

interface GoalCompletionModalProps {
  goal: Goal | null;
  cat?: CompanionCat;
  goals?: Goal[];
  cats?: CompanionCat[];
  dailyLogs?: Record<string, DailyTrackerLog>;
  isRestDay?: boolean;
  language?: AppLanguage;
  onClose: () => void;
  onDismissForToday?: (goalId: string) => void;
  onRenewGoal: (
    goalId: string,
    opts: {
      addDays?: number;
      multiplier?: number;
      customTotalTarget?: number;
      customDailyTarget?: number;
      customTargetDate?: string;
    }
  ) => void;
  onConcludeGoal: (goalId: string) => void;
  onGoFeedCat?: () => void;
}

export const GoalCompletionModal: React.FC<GoalCompletionModalProps> = ({
  goal,
  cat,
  goals,
  cats,
  dailyLogs,
  isRestDay,
  language = 'th',
  onClose,
  onDismissForToday,
  onRenewGoal,
  onConcludeGoal,
  onGoFeedCat,
}) => {
  const isEn = language === 'en';
  const locale = isEn ? 'en-US' : 'th-TH';
  const todayKey = getLogicalTodayKey();

  const [extendDays, setExtendDays] = useState<number>(30);
  const [nextTotal, setNextTotal] = useState<number>(100);
  const [nextDaily, setNextDaily] = useState<number>(1);
  const [showRenewPanel, setShowRenewPanel] = useState(false);

  useEffect(() => {
    if (!goal) return;
    const defaultDays = goal.horizon === 'week' ? 7 : goal.horizon === 'year' ? 365 : 30;
    const baseTotal = Math.max(goal.totalTarget, goal.currentProgress);
    setExtendDays(defaultDays);
    setNextTotal(Math.max(baseTotal + Math.max(1, goal.dailyTarget), Math.ceil(baseTotal * 1.25)));
    setNextDaily(Math.max(goal.dailyTarget + 1, Math.ceil(goal.dailyTarget * 1.25)));
    setShowRenewPanel(false);
  }, [goal]);

  if (!goal) return null;

  const careOptions = {
    isRestDay: isRestDay ?? Boolean(dailyLogs?.[todayKey]?.restDay),
    dailyLogs,
  };
  const eligibility = getHallOfFameEligibility(goal, cat, todayKey, careOptions);
  const care = cat ? getCatCareStatus(cat, todayKey, careOptions) : null;
  const catProfile = resolveCatDisplayProfile({
    cat,
    fallbackGoal: goal,
    goals,
    allCats: cats,
    isEn,
    isThinCare: care?.isThin,
    isRunaway: care?.isRunaway,
  });
  const dim = DIMENSION_MAP[goal.dimension];
  const reached100 = goal.totalTarget > 0 && goal.currentProgress >= goal.totalTarget;

  const previewTargetDate = (() => {
    const d = getLogicalTodayDate();
    d.setDate(d.getDate() + extendDays);
    return formatLocalDateKey(d);
  })();

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="goal-completion-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/15 rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[92dvh] flex flex-col overflow-hidden">
        <div className="sm:hidden w-10 h-1.5 bg-black/15 dark:bg-white/20 rounded-full mx-auto mt-3" />

        {/* Header */}
        <div className="px-5 pt-4 pb-3 border-b border-black/8 dark:border-white/10 flex items-center justify-between gap-3">
          <div className="flex-1 flex items-center gap-2.5 min-w-0">
            <div
              className={`w-9 h-9 rounded-2xl flex items-center justify-center shrink-0 ${
                eligibility.eligible
                  ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300'
                  : 'bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D]'
              }`}
            >
              {eligibility.eligible ? <Trophy className="w-5 h-5" /> : <Award className="w-5 h-5" />}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-[11px] font-semibold text-[#2F6B4F] dark:text-[#7AC49D] leading-snug break-words">
                {reached100
                  ? isEn
                    ? 'Goal Target Reached!'
                    : 'บรรลุเป้าหมายครบแล้ว!'
                  : isEn
                  ? 'Goal Tracking Review'
                  : 'สรุปผลการติดตามเป้าหมาย'}
              </div>
              <h2 id="goal-completion-title" className="text-base font-semibold leading-snug break-words">
                {goal.title}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close' : 'ปิดหน้าต่าง'}
            className="min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto overscroll-contain space-y-4 flex-1 pb-safe">
          {/* Cat + Goal Summary Card */}
          <div className="rounded-2xl bujo-dots bg-[#FAF6EC] dark:bg-[#111A15] border border-black/8 dark:border-white/10 p-4 flex items-center gap-4">
            <div className="shrink-0">
              {care?.isRunaway ? (
                <div className="w-[74px] h-[74px] rounded-2xl bg-rose-500/12 border border-dashed border-rose-500/40 flex flex-col items-center justify-center">
                  <span className="text-2xl">🐾</span>
                  <span className="text-[10px] font-semibold text-rose-600 dark:text-rose-300">
                    {isEn ? 'Away' : 'หนีเที่ยว'}
                  </span>
                </div>
              ) : (
                <UnifiedCatAvatar
                  profile={catProfile}
                  animState={eligibility.eligible ? 'happy' : care?.isThin ? 'hungry' : 'idle'}
                  size={74}
                  language={language}
                />
              )}
            </div>
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex-1 min-w-0 text-sm font-bold leading-snug break-words">
                  {cat?.unlocked ? cat.name : isEn ? 'Mystery Cat' : 'น้องแมวปริศนา'}
                </span>
                <span
                  className="goal-accent-chip text-[11px] font-semibold px-2 py-0.5 rounded-lg whitespace-nowrap shrink-0"
                  style={buildGoalColorVars(dim.accentHex) as React.CSSProperties}
                >
                  {isEn ? dim.labelEn : dim.labelTh}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs font-mono-num">
                <span className="text-[#5E6B63] dark:text-[#98A69D]">
                  {goal.currentProgress.toLocaleString(locale)} /{' '}
                  {goal.totalTarget.toLocaleString(locale)} {goal.unit}
                </span>
                <span
                  className={`font-bold ${
                    eligibility.meetsProgress
                      ? 'text-[#2F6B4F] dark:text-[#7AC49D]'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {eligibility.progressPct}%
                </span>
              </div>
              <div className="h-2 rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${eligibility.progressPct}%`,
                    backgroundColor: eligibility.meetsProgress ? '#2F6B4F' : '#D95B5B',
                  }}
                />
              </div>
              <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] flex items-center justify-between">
                <span>
                  {isEn ? 'Cat Fullness' : 'ความอิ่มของน้อง'}:{' '}
                  <strong
                    className={`font-mono-num ${
                      !eligibility.isHungryOrRunaway
                        ? 'text-[#2F6B4F] dark:text-[#7AC49D]'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {cat?.unlocked ? `${cat.fullness}%` : '0%'}
                  </strong>
                </span>
                <span className="font-mono-num">
                  {isEn ? 'Due' : 'กำหนด'} {goal.targetDate}
                </span>
              </div>
            </div>
          </div>

          {/* Hall of Fame Eligibility Box */}
          {eligibility.eligible ? (
            <div className="rounded-2xl bg-amber-50/90 dark:bg-amber-950/30 border border-amber-300/60 dark:border-amber-700/40 p-3.5 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-bold text-amber-800 dark:text-amber-200">
                <CheckCircle2 className="w-4 h-4 text-amber-600 dark:text-amber-300 shrink-0" />
                <span>
                  {isEn
                    ? 'Qualified for Hall of Fame Honor!'
                    : 'ผ่านเกณฑ์รับเกียรติเข้าคลัง Hall of Fame แล้ว!'}
                </span>
              </div>
              <p className="text-xs text-amber-900/85 dark:text-amber-100/80 leading-relaxed">
                {isEn
                  ? `You achieved ${eligibility.progressPct}% (≥${HALL_OF_FAME_MIN_PCT}%) and ${cat?.name} is well-fed (${cat?.fullness}%). Choose whether to renew & level up this goal, or graduate ${cat?.name} into the Hall of Fame.`
                  : `คุณทำเป้าหมายได้ ${eligibility.progressPct}% (ผ่านเกณฑ์ ${HALL_OF_FAME_MIN_PCT}%) และดูแล ${cat?.name} ให้อิ่มสบาย (${cat?.fullness}%) เลือกได้เลยว่าจะต่ออายุและเพิ่มเป้าหมายต่อ หรือจบการติดตามเพื่อเก็บน้องเข้าคลังเกียรติยศ`}
              </p>
            </div>
          ) : (
            <div className="rounded-2xl bg-rose-50/90 dark:bg-rose-950/30 border border-rose-300/60 dark:border-rose-800/50 p-3.5 space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-rose-700 dark:text-rose-300">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>
                  {isEn
                    ? 'Not Yet Eligible for Hall of Fame'
                    : 'น้องแมวยังไม่ได้รับเกียรติเข้าคลัง Hall of Fame'}
                </span>
              </div>
              <ul className="space-y-1 text-xs text-rose-800/90 dark:text-rose-200/90">
                {(isEn ? eligibility.reasonsEn : eligibility.reasonsTh).map((reason) => (
                  <li key={reason} className="flex items-start gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>{reason}</span>
                  </li>
                ))}
              </ul>
              <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                {isEn
                  ? `Rule: Cats must reach at least ${HALL_OF_FAME_MIN_PCT}% goal progress and have ≥${HALL_OF_FAME_MIN_FULLNESS}% fullness (not hungry/runaway) to earn a Hall of Fame trophy.`
                  : `กติกา Hall of Fame: เป้าหมายต้องทำได้ตั้งแต่ ${HALL_OF_FAME_MIN_PCT}% ขึ้นไป และน้องแมวต้องไม่หิว (ความอิ่มอย่างน้อย ${HALL_OF_FAME_MIN_FULLNESS}%)`}
              </p>
              {eligibility.meetsProgress && eligibility.isHungryOrRunaway && onGoFeedCat && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onGoFeedCat();
                  }}
                  className="mt-1 min-h-[36px] px-3 rounded-xl bg-amber-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-amber-700"
                >
                  <Fish className="w-3.5 h-3.5" />
                  <span>
                    {isEn ? 'Go Feed Cat First' : 'ไปป้อนอาหารให้น้องอิ่มก่อนเข้าคลัง'}
                  </span>
                </button>
              )}
            </div>
          )}

          {/* Option 1: Renew & Level Up Goal */}
          <div className="rounded-2xl border border-[#2F6B4F]/30 bg-[#2F6B4F]/[0.04] dark:bg-[#2F6B4F]/10 p-4 space-y-3">
            <div className="flex flex-wrap sm:flex-nowrap items-start justify-between gap-2.5">
              <div className="flex-1 min-w-[180px]">
                <div className="text-sm font-semibold flex items-center gap-1.5 text-[#1A2620] dark:text-white break-words">
                  <RefreshCw className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                  <span>
                    {isEn ? 'Option 1: Renew & Level Up Goal' : 'ทางเลือกที่ 1: ต่ออายุและเพิ่มเป้าหมาย'}
                  </span>
                </div>
                <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] mt-0.5 break-words">
                  {isEn
                    ? 'Extend the deadline, raise your target gently, and keep tracking with your cat.'
                    : 'ขยายเวลาเป้าหมาย ปรับเป้าให้ท้าทายขึ้น และดูแลน้องแมวต่อในห้องนั่งเล่น'}
                </p>
              </div>
              {!showRenewPanel && (
                <button
                  type="button"
                  onClick={() => setShowRenewPanel(true)}
                  className="min-h-[36px] px-3 rounded-xl bg-[#2F6B4F] text-white text-xs font-semibold shrink-0 whitespace-nowrap hover:bg-[#25573F] flex items-center gap-1"
                >
                  <span>{isEn ? 'Configure' : 'ต่ออายุ'}</span>
                  <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                </button>
              )}
            </div>

            {showRenewPanel && (
              <div className="space-y-3 pt-2 border-t border-black/8 dark:border-white/10">
                <div className="space-y-1.5">
                  <span className="text-[11px] font-medium text-[#5E6B63] dark:text-[#98A69D] flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    <span>
                      {isEn
                        ? `Extend duration (new due date: ${previewTargetDate})`
                        : `ขยายระยะเวลาเพิ่ม (ครบกำหนดใหม่: ${previewTargetDate})`}
                    </span>
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { days: 7, th: '+7 วัน', en: '+7 days' },
                      { days: 30, th: '+30 วัน', en: '+30 days' },
                      { days: 60, th: '+60 วัน', en: '+60 days' },
                      { days: 90, th: '+90 วัน', en: '+90 days' },
                    ].map((opt) => (
                      <button
                        key={opt.days}
                        type="button"
                        onClick={() => setExtendDays(opt.days)}
                        className={`min-h-[32px] px-3 rounded-xl text-xs font-medium border ${
                          extendDays === opt.days
                            ? 'bg-[#2F6B4F] text-white border-[#2F6B4F]'
                            : 'bg-white dark:bg-[#17211C] border-black/10 dark:border-white/12'
                        }`}
                      >
                        {isEn ? opt.en : opt.th}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] text-[#5E6B63] dark:text-[#98A69D] mb-1">
                      {isEn ? `New Total Target (${goal.unit})` : `เป้าหมายรวมใหม่ (${goal.unit})`}
                    </label>
                    <input
                      type="number"
                      min={goal.currentProgress + 1}
                      value={nextTotal}
                      onChange={(e) => setNextTotal(Number(e.target.value))}
                      className="w-full min-h-[40px] rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-3 text-sm font-mono-num"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#5E6B63] dark:text-[#98A69D] mb-1">
                      {isEn ? `New Daily Target (${goal.unit})` : `เป้ารายวันใหม่ (${goal.unit})`}
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={nextDaily}
                      onChange={(e) => setNextDaily(Number(e.target.value))}
                      className="w-full min-h-[40px] rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-3 text-sm font-mono-num"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onRenewGoal(goal.id, {
                      addDays: extendDays,
                      customTotalTarget: Math.max(goal.currentProgress + 1, Number(nextTotal) || 1),
                      customDailyTarget: Math.max(1, Number(nextDaily) || 1),
                      customTargetDate: previewTargetDate,
                    });
                    onClose();
                  }}
                  className="w-full min-h-[44px] rounded-xl bg-[#2F6B4F] text-white text-sm font-semibold hover:bg-[#25573F] transition-colors flex items-center justify-center gap-1.5"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>
                    {isEn ? 'Confirm Renewal & Keep Tracking' : 'ยืนยันต่ออายุและเพิ่มเป้าหมาย (+30 แต้ม)'}
                  </span>
                </button>
              </div>
            )}
          </div>

          {/* Option 2: Conclude Tracking & Archive */}
          <div
            className={`rounded-2xl border p-4 space-y-2.5 ${
              eligibility.eligible
                ? 'border-amber-400/55 bg-amber-50/50 dark:bg-amber-950/20'
                : 'border-black/10 dark:border-white/12 bg-[#FAF8F4] dark:bg-white/[0.03]'
            }`}
          >
            <div>
              <div className="text-sm font-semibold flex items-center gap-1.5">
                <Trophy
                  className={`w-4 h-4 ${
                    eligibility.eligible ? 'text-amber-600 dark:text-amber-300' : 'text-[#5E6B63]'
                  }`}
                />
                <span>
                  {eligibility.eligible
                    ? isEn
                      ? 'Option 2: End Tracking & Induct into Hall of Fame'
                      : 'ทางเลือกที่ 2: จบเป้าหมายและเก็บน้องเข้า Hall of Fame'
                    : isEn
                    ? 'Option 2: End Tracking (No Hall of Fame Honor)'
                    : 'ทางเลือกที่ 2: สิ้นสุดการติดตาม (ไม่ได้เข้า Hall of Fame)'}
                </span>
              </div>
              <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] mt-0.5 leading-relaxed">
                {eligibility.eligible
                  ? isEn
                    ? `Stops daily tracking for this goal and honors ${cat?.name} forever in your Hall of Fame (+50 pts).`
                    : `สิ้นสุดการติดตามรายวันของเป้าหมายนี้ และเชิดชู ${cat?.name} ไว้ในคลัง Hall of Fame ตลอดไป (+50 แต้ม)`
                  : isEn
                  ? 'Ends tracking for this goal. Because the cat is hungry or below 70%, it will not receive Hall of Fame honor.'
                  : 'สิ้นสุดการติดตามเป้าหมายนี้ แต่น้องแมวจะไม่ได้รับเกียรติให้เข้าคลัง Hall of Fame เนื่องจากยังไม่ผ่านเกณฑ์'}
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                onConcludeGoal(goal.id);
                onClose();
              }}
              className={`w-full min-h-[44px] rounded-xl text-sm font-semibold transition-colors flex items-center justify-center gap-1.5 ${
                eligibility.eligible
                  ? 'bg-amber-600 hover:bg-amber-700 text-white'
                  : 'bg-white dark:bg-[#17211C] border border-black/15 dark:border-white/20 text-[#1A2620] dark:text-white hover:border-rose-400'
              }`}
            >
              <Trophy className="w-4 h-4" />
              <span>
                {eligibility.eligible
                  ? isEn
                    ? `Graduate ${cat?.name || 'Cat'} to Hall of Fame`
                    : `จบการติดตามและเก็บ ${cat?.name || 'น้องแมว'} เข้าคลัง`
                  : isEn
                  ? 'End Tracking Without Hall of Fame'
                  : 'จบการติดตาม (ไม่เข้า Hall of Fame)'}
              </span>
            </button>
          </div>
        </div>

        {/* Footer */}
        {onDismissForToday && (
          <div className="px-5 py-3 border-t border-black/8 dark:border-white/10 flex items-center justify-between gap-2 text-xs shrink-0 pb-safe">
            <span className="text-[#5E6B63] dark:text-[#98A69D]">
              {isEn ? 'Need more time to decide?' : 'ยังไม่แน่ใจตอนนี้?'}
            </span>
            <button
              type="button"
              onClick={() => {
                onDismissForToday(goal.id);
                onClose();
              }}
              className="min-h-[34px] px-3 rounded-xl border border-black/10 dark:border-white/15 font-medium hover:border-[#2F6B4F]"
            >
              {isEn ? 'Remind me tomorrow' : 'ไว้ตัดสินใจพรุ่งนี้'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
