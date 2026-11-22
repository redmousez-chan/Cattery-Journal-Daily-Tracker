import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Award,
  BarChart3,
  Check,
  CheckCircle2,
  MoreVertical,
  Pencil,
  Plus,
  RotateCcw,
  Share2,
  Target,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import {
  CAT_COATS,
  DEFAULT_GOALS_SECTIONS,
  DIMENSIONS,
  DIMENSION_MAP,
  HORIZON_META,
  formatLocalDateKey,
  getCatCareStatus,
  getCatPlumpness,
  getCatStageInfo,
  getGentleSisterCheckinFeedback,
  getGoalMiniAmount,
  isGoalReadyForCompletionDecision,
  sortGoalsByPriorityAndDimension,
} from '../data/dimensions';
import { getT } from '../data/i18n';
import type {
  AppLanguage,
  AppState,
  CompanionCat,
  DailyTrackerLog,
  Goal,
  GoalHorizon,
  GoalsSectionConfig,
  GoalsSectionId,
  LifeDimension,
} from '../types/journal';
import { CatSvg } from './CatSvg';
import { WeeklyInsightsModule } from './WeeklyInsightsModule';
import { MilestonesSection } from './MilestonesSection';

interface GoalsViewProps {
  state?: AppState;
  goals: Goal[];
  cats: CompanionCat[];
  dailyLogs: Record<string, DailyTrackerLog>;
  goalsConfig?: GoalsSectionConfig[];
  focusedGoalId?: string | null;
  onClearFocusedGoal?: () => void;
  language?: AppLanguage;
  onNavigateTab?: (tab: 'dashboard' | 'goals' | 'planner' | 'garden') => void;
  onOpenOnboarding: (dimension?: LifeDimension) => void;
  onEditGoal: (goal: Goal) => void;
  onDeleteGoal: (goalId: string) => void;
  onLogGoalProgress: (goalId: string, amount: number) => void;
  onScaleGoalTarget?: (goalId: string, mode: 'up' | 'down' | 'mini_today') => void;
  onShareGoal?: (goal: Goal, cat: CompanionCat) => void;
  onOpenGoalCompletion?: (goalId: string) => void;
  onDismissGoalCompletionAlert?: (goalId: string, permanent?: boolean) => void;
  onActionToast?: (title: string, detail?: string) => void;
}

function getQuickGoalStep(goal: Goal): number {
  const unit = goal.unit.trim().toLowerCase();
  if (/ml|มล/.test(unit)) {
    return Math.max(200, Math.min(250, Math.round(goal.dailyTarget / 8) || 250));
  }
  if (/ก้าว|step/.test(unit)) {
    return Math.max(500, Math.round(goal.dailyTarget / 10 / 100) * 100 || 500);
  }
  if (/บาท|thb|฿/.test(unit)) {
    return Math.max(20, Math.round(goal.dailyTarget / 2));
  }
  if (/นาที|min/.test(unit)) {
    return Math.max(5, Math.min(15, Math.round(goal.dailyTarget / 2) || 10));
  }
  return Math.max(1, getGoalMiniAmount(goal));
}

export const GoalsView: React.FC<GoalsViewProps> = ({
  state,
  goals,
  cats,
  dailyLogs,
  goalsConfig,
  focusedGoalId,
  onClearFocusedGoal,
  language = 'th',
  onNavigateTab,
  onOpenOnboarding,
  onEditGoal,
  onDeleteGoal,
  onLogGoalProgress,
  onScaleGoalTarget,
  onShareGoal,
  onOpenGoalCompletion,
  onDismissGoalCompletionAlert,
  onActionToast,
}) => {
  const isEn = language === 'en';
  const locale = isEn ? 'en-US' : 'th-TH';
  const t = getT(language);
  const [subTab, setSubTab] = useState<'goals' | 'insights' | 'milestones'>('goals');
  const [horizonFilter, setHorizonFilter] = useState<GoalHorizon | 'all'>('all');
  const [dimensionFilter, setDimensionFilter] = useState<LifeDimension | 'all'>('all');
  const [customAmounts, setCustomAmounts] = useState<Record<string, string>>({});
  const [openMenuGoalId, setOpenMenuGoalId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [logFeedback, setLogFeedback] = useState<string>('');
  const [highlightedGoalId, setHighlightedGoalId] = useState<string | null>(null);

  // Close 3-dot card action menu when clicking outside or pressing Escape
  useEffect(() => {
    if (!openMenuGoalId) return;
    const handleOutsideClick = () => setOpenMenuGoalId(null);
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenuGoalId(null);
    };
    window.addEventListener('click', handleOutsideClick);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('click', handleOutsideClick);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [openMenuGoalId]);

  useEffect(() => {
    if (!focusedGoalId) return;
    setSubTab('goals');
    setHorizonFilter('all');
    setDimensionFilter('all');
    setHighlightedGoalId(focusedGoalId);

    const scrollTimer = window.setTimeout(() => {
      const cardEl = document.getElementById(`goal-card-${focusedGoalId}`);
      if (cardEl) {
        cardEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      const inputEl = document.getElementById(
        `goal-input-${focusedGoalId}`
      ) as HTMLInputElement | null;
      if (inputEl) {
        inputEl.focus({ preventScroll: true });
      }
    }, 90);

    const clearTimer = window.setTimeout(() => {
      setHighlightedGoalId((prev) => (prev === focusedGoalId ? null : prev));
      onClearFocusedGoal?.();
    }, 4500);

    return () => {
      window.clearTimeout(scrollTimer);
      window.clearTimeout(clearTimer);
    };
  }, [focusedGoalId, onClearFocusedGoal]);

  const effectiveSections = useMemo(
    () => (goalsConfig && goalsConfig.length > 0 ? goalsConfig : DEFAULT_GOALS_SECTIONS),
    [goalsConfig]
  );

  const todayKey = formatLocalDateKey();
  const todayLog = dailyLogs[todayKey];

  const activeGoals = useMemo(() => goals.filter((g) => !g.trackingEnded), [goals]);
  const endedGoals = useMemo(() => goals.filter((g) => g.trackingEnded), [goals]);

  const renewalPromptGoals = useMemo(
    () =>
      activeGoals.filter((g) => {
        if (g.completionAlertPermanentlyDismissed) return false;
        if (!isGoalReadyForCompletionDecision(g, todayKey)) return false;
        if (dimensionFilter !== 'all' && g.dimension !== dimensionFilter) return false;
        if (horizonFilter !== 'all' && g.horizon !== horizonFilter) return false;
        return true;
      }),
    [activeGoals, todayKey, dimensionFilter, horizonFilter]
  );

  const filteredEndedGoals = useMemo(
    () =>
      endedGoals.filter((g) => {
        if (g.completionAlertPermanentlyDismissed) return false;
        if (dimensionFilter !== 'all' && g.dimension !== dimensionFilter) return false;
        return true;
      }),
    [endedGoals, dimensionFilter]
  );

  const filteredGoals = useMemo(() => {
    return sortGoalsByPriorityAndDimension(activeGoals).filter((g) => {
      if (horizonFilter !== 'all' && g.horizon !== horizonFilter) return false;
      if (dimensionFilter !== 'all' && g.dimension !== dimensionFilter) return false;
      return true;
    });
  }, [activeGoals, horizonFilter, dimensionFilter]);

  const handleLogWithFeedback = (goal: Goal, amount: number) => {
    if (!amount || amount <= 0) return;
    const prevToday = todayLog?.goalProgress?.[goal.id] || 0;
    const nextToday = prevToday + amount;
    const target = Math.max(1, goal.dailyTarget);
    const prevFood = Math.min(100, Math.round((prevToday / target) * 100)) + (prevToday >= target ? 25 : 0);
    const nextFood = Math.min(100, Math.round((nextToday / target) * 100)) + (nextToday >= target ? 25 : 0);
    const earnedFood = Math.max(0, nextFood - prevFood);
    const nextTotalPct = Math.min(
      100,
      Math.round(((goal.currentProgress + amount) / Math.max(1, goal.totalTarget)) * 100)
    );
    const isMini = goal.miniHabitModeDate === todayKey;

    onLogGoalProgress(goal.id, amount);

    const sisterMsg = isEn
      ? isMini
        ? 'Even on a low-energy day, you showed up! Proud of you.'
        : 'Well done! Every small step counts.'
      : getGentleSisterCheckinFeedback(isMini);

    const detail = `+${amount.toLocaleString(locale)} ${goal.unit} → ${nextTotalPct}%${
      earnedFood > 0 ? (isEn ? ` · Cat Food +${earnedFood}` : ` · ได้อาหารแมว +${earnedFood} หน่วย`) : ''
    }`;
    setLogFeedback(`${sisterMsg} (${detail})`);
    onActionToast?.(
      isEn ? `Logged progress: ${goal.title}` : `บันทึกความคืบหน้า "${goal.title}" แล้ว`,
      detail
    );
    setTimeout(() => setLogFeedback(''), 5000);
  };

  const handleSubmitCustom = (goal: Goal, e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(customAmounts[goal.id]);
    if (!val || val <= 0) return;
    handleLogWithFeedback(goal, val);
    setCustomAmounts((prev) => ({ ...prev, [goal.id]: '' }));
  };

  const renderSection = (sectionId: GoalsSectionId) => {
    switch (sectionId) {
      case 'horizonFilter':
        return (
          <div key="horizonFilter" className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setHorizonFilter('all')}
              className={`min-h-[42px] px-4 rounded-xl text-sm font-medium whitespace-nowrap shrink-0 ${
                horizonFilter === 'all'
                  ? 'bg-[#1A2620] text-white dark:bg-[#EDF2EE] dark:text-[#101714]'
                  : 'bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10'
              }`}
            >
              {isEn ? `All Horizons (${activeGoals.length})` : `ทุกระยะเวลา (${activeGoals.length})`}
            </button>
            {(['life', 'year', 'month', 'week', 'day'] as GoalHorizon[]).map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => setHorizonFilter(h)}
                className={`min-h-[42px] px-3.5 rounded-xl text-sm font-medium whitespace-nowrap shrink-0 ${
                  horizonFilter === h
                    ? 'bg-[#1A2620] text-white dark:bg-[#EDF2EE] dark:text-[#101714]'
                    : 'bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10'
                }`}
              >
                {isEn ? HORIZON_META[h].shortEn : HORIZON_META[h].shortTh}
              </button>
            ))}
          </div>
        );

      case 'dimensionFilter':
        return (
          <div key="dimensionFilter" className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setDimensionFilter('all')}
              className={`min-h-[40px] px-3.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 ${
                dimensionFilter === 'all'
                  ? 'bg-[#2F6B4F] text-white'
                  : 'bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 text-[#5E6B63] dark:text-[#98A69D]'
              }`}
            >
              {isEn ? 'All Dimensions' : 'ทุกมิติ'}
            </button>
            {DIMENSIONS.map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => setDimensionFilter(d.id)}
                className={`min-h-[40px] px-3.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 ${
                  dimensionFilter === d.id
                    ? 'bg-[#2F6B4F] text-white'
                    : 'bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 text-[#5E6B63] dark:text-[#98A69D]'
                }`}
              >
                {isEn ? d.labelEn : d.labelTh}
              </button>
            ))}
          </div>
        );

      case 'activeGoals':
        return (
          <div key="activeGoals" className="space-y-3.5">
            {/* Ended/Achieved Goal Renewal Prompt Cards — scoped to their own dimension category and permanently dismissible */}
            {renewalPromptGoals.length > 0 && (
              <div className="space-y-2.5">
                {renewalPromptGoals.map((goal) => {
                  const dim = DIMENSION_MAP[goal.dimension];
                  const linkedCat = cats.find((c) => c.goalId === goal.id);
                  const pct = Math.min(
                    100,
                    Math.round((goal.currentProgress / Math.max(1, goal.totalTarget)) * 100)
                  );
                  const isReached100 = pct >= 100;
                  return (
                    <div
                      key={`renewal-prompt-${goal.id}`}
                      role="status"
                      className="rounded-2xl bg-gradient-to-r from-[#FFF9E8] to-[#FDF2D4] dark:from-[#262013] dark:to-[#1F1A10] border border-amber-400/50 p-4 flex flex-col gap-3 shadow-sm"
                    >
                      <div className="flex items-start justify-between gap-2.5 w-full">
                        <div className="flex items-start gap-2.5 min-w-0 flex-1">
                          <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0 mt-0.5">
                            <Trophy className="w-4 h-4" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5 mb-1">
                              <span
                                className="inline-flex items-center px-2 py-0.5 rounded-lg text-[10px] font-semibold"
                                style={{
                                  color: dim.accentHex,
                                  backgroundColor: `${dim.accentHex}1F`,
                                }}
                              >
                                {isEn ? dim.labelEn : dim.labelTh}
                              </span>
                            </div>
                            <div className="text-xs sm:text-sm font-semibold text-amber-900 dark:text-amber-200 leading-snug break-words">
                              {isReached100
                                ? isEn
                                  ? `Goal Achieved (${pct}%): "${goal.title}"`
                                  : `บรรลุเป้าหมายแล้ว (${pct}%): "${goal.title}"`
                                : isEn
                                ? `Goal Period Ended (${pct}%): "${goal.title}"`
                                : `ถึงกำหนดสิ้นสุดเป้าหมาย (${pct}%): "${goal.title}"`}
                            </div>
                            <p className="text-xs text-amber-900/85 dark:text-amber-200/85 mt-1 leading-relaxed break-words">
                              {isEn
                                ? `Choose whether to renew & level up this goal, or conclude tracking and archive ${linkedCat?.name || 'your cat'} to the Hall of Fame.`
                                : `เลือกได้ว่าจะต่ออายุและเพิ่มระดับเป้าหมาย หรือจบการติดตามเพื่อเก็บ ${linkedCat?.name || 'น้องแมว'} เข้าหอเกียรติยศ Hall of Fame`}
                            </p>
                          </div>
                        </div>
                        {onDismissGoalCompletionAlert && (
                          <button
                            type="button"
                            onClick={() => {
                              onDismissGoalCompletionAlert(goal.id, true);
                              onActionToast?.(
                                isEn ? 'Renewal card hidden' : 'ปิดการ์ดถามต่ออายุถาวรแล้ว',
                                goal.title
                              );
                            }}
                            aria-label={isEn ? 'Dismiss permanently' : 'ปิดทิ้ง ไม่ต้องแสดงอีก'}
                            title={isEn ? 'Dismiss permanently' : 'ปิดทิ้ง ไม่ต้องแสดงอีก'}
                            className="min-h-[34px] min-w-[34px] rounded-xl text-amber-900/70 dark:text-amber-200/70 hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-center shrink-0 -mt-1 -mr-1"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {onOpenGoalCompletion && (
                          <button
                            type="button"
                            onClick={() => onOpenGoalCompletion(goal.id)}
                            className="min-h-[38px] px-4 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition-colors"
                          >
                            {isEn ? 'Renew / Hall of Fame' : 'เลือกต่ออายุ / เก็บเข้าคลัง'}
                          </button>
                        )}
                        {onDismissGoalCompletionAlert && (
                          <button
                            type="button"
                            onClick={() => {
                              onDismissGoalCompletionAlert(goal.id, true);
                              onActionToast?.(
                                isEn ? 'Renewal card hidden' : 'ปิดการ์ดถามต่ออายุถาวรแล้ว',
                                goal.title
                              );
                            }}
                            className="min-h-[38px] px-3.5 rounded-xl bg-white/80 dark:bg-white/10 border border-amber-500/30 text-amber-900 dark:text-amber-200 hover:bg-white dark:hover:bg-white/15 text-xs font-medium transition-colors"
                          >
                            {isEn ? "Don't show again" : 'ปิดทิ้ง ไม่แสดงอีก'}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {filteredGoals.length === 0 ? (
              <div className="bg-white dark:bg-[#17211C] border border-dashed border-black/15 dark:border-white/15 rounded-3xl p-10 text-center space-y-3">
                <Target className="w-8 h-8 text-[#5E6B63] mx-auto" />
                <h3 className="text-base font-semibold">
                  {isEn ? 'No goals in this filter yet' : 'ยังไม่มีเป้าหมายในหมวดที่เลือก'}
                </h3>
                <p className="text-sm text-[#5E6B63] dark:text-[#98A69D]">
                  {isEn
                    ? 'Create a gentle goal with your own pace and action plan below.'
                    : 'ให้ผู้ช่วยพาคุณตั้งเป้าหมายและย่อยเป็น Action Plan ตามความถี่ที่ต้องการได้เลย'}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
            {filteredGoals.map((goal) => {
              const dim = DIMENSION_MAP[goal.dimension];
              const coatMeta = CAT_COATS[goal.catCoat];
              const linkedCat = cats.find((c) => c.goalId === goal.id);
              const isCatUnlocked = linkedCat ? linkedCat.unlocked : goal.currentProgress > 0;
              const catStage = linkedCat ? getCatStageInfo(linkedCat.xp) : null;
              const care = linkedCat ? getCatCareStatus(linkedCat, todayKey) : null;
              const plumpness = linkedCat ? getCatPlumpness(linkedCat, care?.isThin) : 0;
              const totalPct = Math.min(
                100,
                Math.round((goal.currentProgress / Math.max(1, goal.totalTarget)) * 100)
              );
              const todayVal = todayLog?.goalProgress?.[goal.id] || 0;
              const weeklyTargetVal = goal.weeklyTarget ?? goal.dailyTarget * 7;
              const quickStep = getQuickGoalStep(goal);
              const isHighlighted = highlightedGoalId === goal.id;
              const isMenuOpen = openMenuGoalId === goal.id;

              const freqShortLabel =
                goal.frequency === 'weekly_once'
                  ? isEn
                    ? 'Session'
                    : 'ต่อครั้ง'
                  : goal.frequency === 'custom_weekly'
                  ? isEn
                    ? 'Session'
                    : 'ต่อครั้ง'
                  : goal.frequency === 'monthly'
                  ? isEn
                    ? 'Monthly'
                    : 'รายเดือน'
                  : isEn
                  ? 'Daily'
                  : 'เป้ารายวัน';

              const todayDone = todayVal >= Math.max(1, goal.dailyTarget);
              const todayLoggedPartial = todayVal > 0 && !todayDone;

              return (
                <article
                  key={goal.id}
                  id={`goal-card-${goal.id}`}
                  className={`relative rounded-3xl p-4 space-y-3 scroll-mt-24 transition-all ${
                    isHighlighted
                      ? 'bg-white dark:bg-[#17211C] border-2 border-[#2F6B4F] ring-4 ring-[#2F6B4F]/20 shadow-lg'
                      : todayDone
                      ? 'bg-[#F5FBF7] dark:bg-[#15241C] border border-[#2F6B4F]/35'
                      : 'bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10'
                  }`}
                >
                  {isHighlighted && (
                    <div className="rounded-xl bg-[#2F6B4F]/10 border border-[#2F6B4F]/25 px-3 py-1.5 text-xs font-semibold text-[#2F6B4F] dark:text-[#7AC49D] flex items-center gap-1.5">
                      <Target className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {!isCatUnlocked
                          ? isEn
                            ? 'Selected cat goal — log progress below to unlock!'
                            : 'เป้าหมายของน้องแมวที่คุณเลือก — กรอกยอดด้านล่างเพื่อปลดล็อคได้เลย!'
                          : isEn
                          ? 'Selected cat goal — log progress below!'
                          : 'เป้าหมายของน้องแมวที่คุณเลือก — กรอกความคืบหน้าด้านล่างได้เลย!'}
                      </span>
                    </div>
                  )}

                  {/* 1. HEADER: Balanced 2-row micro-header so long titles always span full card width */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                        <span
                          className="inline-flex items-center px-2 py-0.5 rounded-lg text-[11px] font-semibold whitespace-nowrap"
                          style={{
                            color: dim.accentHex,
                            backgroundColor: `${dim.accentHex}18`,
                          }}
                        >
                          {isEn ? dim.labelEn : dim.labelTh}
                        </span>
                        <span className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] whitespace-nowrap">
                          · {isEn ? HORIZON_META[goal.horizon].shortEn : HORIZON_META[goal.horizon].shortTh}
                        </span>
                        {todayDone && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2F6B4F] dark:text-[#7AC49D] whitespace-nowrap">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            <span>{isEn ? 'Done today' : 'ทำครบวันนี้แล้ว'}</span>
                          </span>
                        )}
                        {todayLoggedPartial && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#2F6B4F] dark:text-[#7AC49D] whitespace-nowrap">
                            <Check className="w-3 h-3 shrink-0" />
                            <span>{isEn ? 'Logged today' : 'บันทึกวันนี้แล้ว'}</span>
                          </span>
                        )}
                      </div>

                      {/* Right cluster: Compact Cat Avatar + Level & 3-Dot Action Menu */}
                      <div className="flex items-center gap-1.5 shrink-0">
                        <div
                          title={
                            isCatUnlocked && linkedCat
                              ? `${linkedCat.name} · Lv.${catStage?.stage || 1}`
                              : isEn
                              ? 'Mystery Cat — Log progress to unlock'
                              : 'แมวปริศนา — บันทึกครั้งแรกเพื่อปลดล็อค'
                          }
                          className="flex items-center gap-1.5 px-2 py-1 rounded-xl bg-[#FAF8F4] dark:bg-white/[0.05] border border-black/8 dark:border-white/10"
                        >
                          {care?.isRunaway ? (
                            <div className="w-7 h-7 rounded-lg bg-rose-500/12 border border-dashed border-rose-500/40 flex items-center justify-center text-sm">
                              🐾
                            </div>
                          ) : (
                            <CatSvg
                              coat={goal.catCoat}
                              stage={catStage ? catStage.stage : 1}
                              locked={!isCatUnlocked}
                              thin={care?.isThin}
                              plumpness={plumpness}
                              animState={care?.isThin ? 'hungry' : 'idle'}
                              variantSeed={linkedCat?.id || goal.id}
                              size={30}
                            />
                          )}
                          <div className="pr-0.5 text-left leading-tight">
                            <div
                              className={`text-[11px] font-semibold max-w-[64px] truncate ${
                                care?.isRunaway
                                  ? 'text-rose-600 dark:text-rose-300'
                                  : care?.isWarningBeforeRunaway
                                  ? 'text-amber-700 dark:text-amber-300'
                                  : 'text-[#1A2620] dark:text-[#EDF2EE]'
                              }`}
                            >
                              {care?.isRunaway
                                ? isEn
                                  ? 'Away'
                                  : 'หนีเที่ยว'
                                : isCatUnlocked
                                ? linkedCat
                                  ? linkedCat.name
                                  : isEn
                                  ? coatMeta.nameEn
                                  : coatMeta.nameTh
                                : isEn
                                ? 'Locked'
                                : 'รอปลดล็อค'}
                            </div>
                            <div className="text-[10px] font-mono-num font-semibold text-[#2F6B4F] dark:text-[#7AC49D]">
                              {isCatUnlocked ? `Lv.${catStage?.stage || 1}` : 'Lv.0'}
                            </div>
                          </div>
                        </div>

                        {/* 3-Dot Overflow Menu Button */}
                        <div className="relative" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => setOpenMenuGoalId((prev) => (prev === goal.id ? null : goal.id))}
                            aria-label={isEn ? 'Goal options' : 'เมนูจัดการเป้าหมาย'}
                            aria-expanded={isMenuOpen}
                            aria-haspopup="menu"
                            className="w-8 h-8 rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/10 dark:border-white/12 flex items-center justify-center text-[#5E6B63] dark:text-[#98A69D] hover:text-[#1A2620] dark:hover:text-white hover:border-black/20 transition-colors"
                          >
                            <MoreVertical className="w-4 h-4" />
                          </button>

                        {isMenuOpen && (
                          <div
                            role="menu"
                            className="absolute right-0 top-10 z-30 w-48 rounded-2xl bg-white dark:bg-[#1C2822] border border-black/10 dark:border-white/15 shadow-xl py-1.5 text-xs"
                          >
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setOpenMenuGoalId(null);
                                onEditGoal(goal);
                              }}
                              className="w-full px-3.5 py-2.5 text-left flex items-center gap-2.5 text-[#1A2620] dark:text-[#EDF2EE] hover:bg-black/5 dark:hover:bg-white/8"
                            >
                              <Pencil className="w-3.5 h-3.5 text-[#5E6B63]" />
                              <span>{isEn ? 'Edit goal' : 'แก้ไขเป้าหมาย'}</span>
                            </button>

                            {onShareGoal && isCatUnlocked && (
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setOpenMenuGoalId(null);
                                  onShareGoal(
                                    goal,
                                    linkedCat || {
                                      id: `cat-${goal.id}`,
                                      name: isEn ? coatMeta.defaultNameEn : coatMeta.defaultNameTh,
                                      coat: goal.catCoat,
                                      dimension: goal.dimension,
                                      goalId: goal.id,
                                      goalTitle: goal.title,
                                      unlocked: true,
                                      xp: totalPct * 2,
                                      fullness: 80,
                                      happiness: 90,
                                      mealsEaten: 1,
                                      foodUnits: 0,
                                      createdAt: goal.createdAt,
                                    }
                                  );
                                }}
                                className="w-full px-3.5 py-2.5 text-left flex items-center gap-2.5 text-[#2F6B4F] dark:text-[#7AC49D] hover:bg-black/5 dark:hover:bg-white/8"
                              >
                                <Share2 className="w-3.5 h-3.5" />
                                <span>{t.shareGoalBtn}</span>
                              </button>
                            )}

                            {onOpenGoalCompletion && (
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setOpenMenuGoalId(null);
                                  onOpenGoalCompletion(goal.id);
                                }}
                                className="w-full px-3.5 py-2.5 text-left flex items-center gap-2.5 text-amber-700 dark:text-amber-300 hover:bg-black/5 dark:hover:bg-white/8"
                              >
                                <Trophy className="w-3.5 h-3.5" />
                                <span>
                                  {isEn ? 'Renew / Hall of Fame' : 'ต่ออายุ / จบเป้าหมาย'}
                                </span>
                              </button>
                            )}

                            {onScaleGoalTarget && (
                              <>
                                <div className="my-1 border-t border-black/6 dark:border-white/10" />
                                <button
                                  type="button"
                                  role="menuitem"
                                  onClick={() => {
                                    setOpenMenuGoalId(null);
                                    onScaleGoalTarget(goal.id, 'down');
                                    const msg = isEn
                                      ? 'Lowered target gently — keep a comfortable pace!'
                                      : 'ลดเป้าลงให้เบาขึ้นแล้วนะ ค่อยๆ ไปแบบไม่เหนื่อยเกินไป';
                                    setLogFeedback(msg);
                                    onActionToast?.(
                                      isEn ? 'Target adjusted down' : 'ปรับลดเป้าลงแล้ว',
                                      goal.title
                                    );
                                    setTimeout(() => setLogFeedback(''), 4000);
                                  }}
                                  className="w-full px-3.5 py-2 text-left flex items-center gap-2.5 text-[#5E6B63] dark:text-[#C5D1CA] hover:bg-black/5 dark:hover:bg-white/8"
                                >
                                  <ArrowDown className="w-3.5 h-3.5" />
                                  <span>{isEn ? 'Make target easier' : 'ปรับเป้าให้เบาลง'}</span>
                                </button>
                                <button
                                  type="button"
                                  role="menuitem"
                                  onClick={() => {
                                    setOpenMenuGoalId(null);
                                    onScaleGoalTarget(goal.id, 'up');
                                    const msg = isEn
                                      ? 'Leveled up target slightly — great momentum!'
                                      : 'ขยับเป้าเพิ่มขึ้นอีกนิดแล้วนะ เก่งมากเลย!';
                                    setLogFeedback(msg);
                                    onActionToast?.(
                                      isEn ? 'Target leveled up' : 'ขยับเป้าเพิ่มขึ้นแล้ว',
                                      goal.title
                                    );
                                    setTimeout(() => setLogFeedback(''), 4000);
                                  }}
                                  className="w-full px-3.5 py-2 text-left flex items-center gap-2.5 text-[#2F6B4F] dark:text-[#7AC49D] hover:bg-black/5 dark:hover:bg-white/8"
                                >
                                  <ArrowUp className="w-3.5 h-3.5" />
                                  <span>{isEn ? 'Step up target' : 'ขยับเป้าเพิ่มขึ้น'}</span>
                                </button>
                              </>
                            )}

                            <div className="my-1 border-t border-black/6 dark:border-white/10" />
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setOpenMenuGoalId(null);
                                setConfirmDeleteId((prev) => (prev === goal.id ? null : goal.id));
                              }}
                              className="w-full px-3.5 py-2.5 text-left flex items-center gap-2.5 text-rose-600 dark:text-rose-400 hover:bg-rose-500/8"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>{isEn ? 'Delete goal' : 'ลบเป้าหมาย'}</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                    </div>

                    {/* Full-width balanced goal title — never squeezed by right cluster */}
                    <h2 className="text-base sm:text-[17px] font-bold text-[#1A2620] dark:text-[#EDF2EE] leading-snug break-words">
                      {goal.title}
                    </h2>
                  </div>

                  {/* Inline Delete Confirmation (only when Delete chosen from 3-dot menu) */}
                  {confirmDeleteId === goal.id && (
                    <div className="rounded-2xl bg-rose-500/10 border border-rose-500/25 px-3 py-2.5 flex items-center justify-between gap-2 text-xs">
                      <span className="text-rose-700 dark:text-rose-300 font-medium">
                        {isEn ? 'Delete this goal?' : 'ต้องการลบเป้าหมายนี้ใช่ไหม?'}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="min-h-[32px] px-2.5 rounded-lg bg-white dark:bg-[#17211C] border border-black/10"
                        >
                          {isEn ? 'Cancel' : 'ยกเลิก'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteGoal(goal.id);
                            setConfirmDeleteId(null);
                            onActionToast?.(
                              isEn ? 'Goal deleted' : 'ลบเป้าหมายแล้ว',
                              goal.title
                            );
                          }}
                          className="min-h-[32px] px-2.5 rounded-lg bg-rose-600 text-white font-medium"
                        >
                          {isEn ? 'Delete' : 'ยืนยันลบ'}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* 2. PROGRESS SUMMARY: Progress Bar + Total/Pct + Single-Line Daily & Weekly Text */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono-num font-semibold text-[#1A2620] dark:text-[#EDF2EE]">
                        {goal.currentProgress.toLocaleString(locale)} /{' '}
                        {goal.totalTarget.toLocaleString(locale)} {goal.unit}
                      </span>
                      <span
                        className="font-mono-num font-bold shrink-0"
                        style={{ color: dim.accentHex }}
                      >
                        • {totalPct}%
                      </span>
                    </div>

                    <div className="h-2.5 w-full rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{ width: `${totalPct}%`, backgroundColor: dim.accentHex }}
                      />
                    </div>

                    <div className="text-xs text-[#5E6B63] dark:text-[#98A69D] font-mono-num leading-snug break-words">
                      {freqShortLabel}: {todayVal.toLocaleString(locale)} /{' '}
                      {goal.dailyTarget.toLocaleString(locale)} {goal.unit}
                      {' • '}
                      {isEn ? 'Weekly' : 'รายสัปดาห์'}: {weeklyTargetVal.toLocaleString(locale)}{' '}
                      {goal.unit}
                      {!isCatUnlocked && (
                        <span className="ml-1.5 text-[#2F6B4F] dark:text-[#7AC49D] font-sans font-medium">
                          · {isEn ? 'Log to unlock cat' : 'บันทึกครั้งแรกปลดล็อคแมว'}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* 3. COMPACT HYBRID INPUT BAR: 1 Quick-Add Preset Button + Decimal Input + Dark Green Save */}
                  <form
                    onSubmit={(e) => handleSubmitCustom(goal, e)}
                    className="flex items-center gap-1.5 sm:gap-2 pt-0.5"
                  >
                    <button
                      type="button"
                      onClick={() => handleLogWithFeedback(goal, quickStep)}
                      title={
                        isEn
                          ? `Quick add +${quickStep.toLocaleString(locale)} ${goal.unit}`
                          : `บวกด่วน +${quickStep.toLocaleString(locale)} ${goal.unit}`
                      }
                      className="min-h-[42px] px-3 rounded-xl bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D] hover:bg-[#2F6B4F]/20 text-xs sm:text-sm font-mono-num font-semibold whitespace-nowrap shrink-0 transition-colors"
                    >
                      +{quickStep.toLocaleString(locale)}
                    </button>

                    <input
                      id={`goal-input-${goal.id}`}
                      type="number"
                      inputMode="decimal"
                      min={0.1}
                      step="any"
                      value={customAmounts[goal.id] || ''}
                      onChange={(e) =>
                        setCustomAmounts((prev) => ({ ...prev, [goal.id]: e.target.value }))
                      }
                      aria-label={
                        isEn
                          ? `Enter amount for ${goal.title} in ${goal.unit}`
                          : `ระบุตัวเลขสำหรับ ${goal.title} (${goal.unit})`
                      }
                      placeholder={
                        isEn
                          ? `Amount (${goal.unit})`
                          : `ระบุตัวเลข (${goal.unit})`
                      }
                      className="flex-1 min-w-0 min-h-[42px] rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-3 text-sm font-mono-num text-[#1A2620] dark:text-white focus:outline-none focus:border-[#2F6B4F]"
                    />

                    <button
                      type="submit"
                      className="min-h-[42px] px-3.5 sm:px-4 rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors"
                    >
                      <Check className="w-3.5 h-3.5 shrink-0" />
                      <span>{isEn ? 'Save' : 'บันทึก'}</span>
                    </button>
                  </form>
                </article>
              );
            })}
              </div>
            )}
          </div>
        );

      case 'endedArchive':
        if (filteredEndedGoals.length === 0) return null;
        return (
          <section
            key="endedArchive"
            className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-4 sm:p-5 space-y-3"
          >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm sm:text-base font-semibold flex items-center gap-2">
                <Trophy className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                <span>
                  {isEn
                    ? `Ended Goals Archive (${filteredEndedGoals.length})`
                    : `คลังเป้าหมายที่สิ้นสุดการติดตาม (${filteredEndedGoals.length})`}
                </span>
              </h2>
              <p className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
                {isEn
                  ? 'Goals that finished tracking in this category. Renew anytime or dismiss permanently.'
                  : 'เป้าหมายที่จบการติดตามแล้วในหมวดนี้ สามารถกดต่ออายุเพื่อกลับมาทำต่อ หรือปิดทิ้งไม่ให้แสดงอีกได้'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredEndedGoals.map((goal) => {
              const dim = DIMENSION_MAP[goal.dimension];
              const pct = Math.min(
                100,
                Math.round((goal.currentProgress / Math.max(1, goal.totalTarget)) * 100)
              );
              const isHof = goal.completionOutcome === 'hall_of_fame';
              return (
                <div
                  key={goal.id}
                  className={`rounded-2xl border p-3.5 flex items-center justify-between gap-3 ${
                    isHof
                      ? 'bg-[#FFFDF5] dark:bg-[#231D12] border-amber-400/45'
                      : 'bg-[#FAF8F4] dark:bg-white/[0.04] border-black/8 dark:border-white/10'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span className="font-medium" style={{ color: dim.accentHex }}>
                        {isEn ? dim.labelEn : dim.labelTh}
                      </span>
                      <span>·</span>
                      <span
                        className={`font-semibold ${
                          isHof
                            ? 'text-amber-700 dark:text-amber-300'
                            : 'text-[#5E6B63] dark:text-[#98A69D]'
                        }`}
                      >
                        {isHof
                          ? isEn
                            ? '🏆 Hall of Fame'
                            : '🏆 เข้าหอเกียรติยศ'
                          : isEn
                          ? 'Ended (Not Hall of Fame)'
                          : 'จบเป้า (ไม่เข้าเกณฑ์คลัง)'}
                      </span>
                    </div>
                    <div className="text-sm font-semibold truncate mt-0.5">{goal.title}</div>
                    <div className="text-[11px] font-mono-num text-[#5E6B63] dark:text-[#98A69D]">
                      {pct}% · {goal.completedAt || goal.targetDate}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {onOpenGoalCompletion && (
                      <button
                        type="button"
                        onClick={() => onOpenGoalCompletion(goal.id)}
                        className="min-h-[36px] px-3 rounded-xl bg-white dark:bg-[#17211C] border border-black/12 dark:border-white/15 hover:border-[#2F6B4F] text-xs font-medium inline-flex items-center gap-1.5 shrink-0"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>{isEn ? 'Renew' : 'ต่ออายุ'}</span>
                      </button>
                    )}
                    {onDismissGoalCompletionAlert && (
                      <button
                        type="button"
                        onClick={() => {
                          onDismissGoalCompletionAlert(goal.id, true);
                          onActionToast?.(
                            isEn ? 'Ended goal card dismissed' : 'ปิดการ์ดเป้าหมายที่สิ้นสุดแล้ว',
                            goal.title
                          );
                        }}
                        aria-label={isEn ? 'Hide permanently' : 'ปิดทิ้ง ไม่ต้องแสดงอีก'}
                        title={isEn ? 'Hide permanently' : 'ปิดทิ้ง ไม่ต้องแสดงอีก'}
                        className="min-h-[36px] min-w-[36px] rounded-xl bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/15 text-[#5E6B63] hover:text-rose-600 hover:border-rose-400/50 flex items-center justify-center shrink-0 transition-colors"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
        );

      case 'addGoalCta':
        return (
          <div
            key="addGoalCta"
            className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div>
              <h3 className="text-sm font-semibold">
                {isEn ? 'Want to add another goal?' : 'ต้องการตั้งเป้าหมายเพิ่มเติมไหม?'}
              </h3>
              <p className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
                {isEn
                  ? 'Create a new goal with your preferred schedule and adopt a new companion cat.'
                  : 'สร้างเป้าหมายใหม่พร้อมกำหนดความถี่เองและรับน้องแมวตัวใหม่'}
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                onOpenOnboarding(dimensionFilter === 'all' ? undefined : dimensionFilter)
              }
              className="min-h-[46px] px-5 rounded-xl bg-[#2F6B4F] text-white text-sm font-medium flex items-center justify-center gap-2 hover:bg-[#25573F] shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>{t.goalsCreateBtn}</span>
            </button>
          </div>
        );
    }
  };

  return (
    <div className="space-y-5">
      {/* Header + Segmented View Switcher (Goals / Weekly & Radar Analytics / Milestones) */}
      <div
        data-tour="goals-section"
        className="flex flex-col sm:flex-row sm:items-end justify-between gap-3"
      >
        <div>
          <h1 className="text-2xl font-semibold">{t.goalsPageTitle}</h1>
          <p className="text-sm text-[#5E6B63] dark:text-[#98A69D] mt-0.5">
            {subTab === 'goals'
              ? isEn
                ? 'Type your actual numbers directly to update progress and earn food for each companion cat.'
                : 'กรอกตัวเลขความคืบหน้าที่ทำได้จริงลงช่องได้เลย เพื่ออัปเดตเป้าและรับอาหารเฉพาะแมวของเป้านั้น'
              : subTab === 'insights'
              ? isEn
                ? 'Weekly trends, mood vs. goal progress, and your 6-dimension life balance radar.'
                : 'กราฟแนวโน้มรายสัปดาห์ คะแนนอารมณ์ และ Radar Chart สมดุล 6 มิติชีวิต'
              : isEn
              ? 'Long-term milestone badges and reward coins for cat room toys.'
              : 'เหรียญความสำเร็จระยะยาวและเหรียญรางวัลสำหรับซื้อของเล่นให้น้องแมว'}
          </p>
        </div>

        {state && (
          <div
            role="tablist"
            aria-label={isEn ? 'Goals sections' : 'มุมมองหน้าเป้าหมาย'}
            className="w-full sm:w-auto max-w-full overflow-x-auto no-scrollbar flex items-center gap-1 p-1 rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10"
          >
            {(
              [
                {
                  id: 'goals' as const,
                  label: isEn ? 'My Goals' : 'เป้าหมาย',
                  icon: Target,
                },
                {
                  id: 'insights' as const,
                  label: isEn ? 'Charts & Radar' : 'กราฟ & สมดุล',
                  icon: BarChart3,
                },
                {
                  id: 'milestones' as const,
                  label: isEn ? 'Milestones' : 'เหรียญรางวัล',
                  icon: Award,
                },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = subTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSubTab(tab.id)}
                  className={`flex-1 sm:flex-none justify-center min-h-[38px] px-2.5 sm:px-3.5 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'bg-[#2F6B4F] text-white'
                      : 'text-[#5E6B63] dark:text-[#98A69D] hover:text-[#1A2620] dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {logFeedback && (
        <div className="p-3.5 rounded-2xl bg-[#2F6B4F]/10 border border-[#2F6B4F]/20 text-xs sm:text-sm font-medium text-[#2F6B4F] dark:text-[#7AC49D]">
          {logFeedback}
        </div>
      )}

      {subTab === 'goals' && (
        <div className="space-y-6">
          {effectiveSections
            .filter((s) => s.visible || (s.id === 'activeGoals' && Boolean(highlightedGoalId)))
            .map((s) => renderSection(s.id))}
        </div>
      )}

      {subTab === 'insights' && state && (
        <WeeklyInsightsModule
          state={state}
          onNavigateTab={(tab) => onNavigateTab?.(tab)}
          onOpenOnboarding={onOpenOnboarding}
        />
      )}

      {subTab === 'milestones' && state && (
        <MilestonesSection
          state={state}
          onNavigateCatShop={onNavigateTab ? () => onNavigateTab('garden') : undefined}
        />
      )}
    </div>
  );
};
