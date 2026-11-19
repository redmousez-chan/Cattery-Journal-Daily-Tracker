import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Pencil, Plus, Share2, Target, Trash2 } from 'lucide-react';
import {
  CAT_COATS,
  DIMENSIONS,
  DIMENSION_MAP,
  HORIZON_META,
  formatLocalDateKey,
  getCatStageInfo,
  getGentleSisterCheckinFeedback,
  sortGoalsByPriorityAndDimension,
} from '../data/dimensions';
import { getT } from '../data/i18n';
import type {
  AppLanguage,
  CompanionCat,
  DailyTrackerLog,
  Goal,
  GoalHorizon,
  LifeDimension,
} from '../types/journal';
import { CatSvg } from './CatSvg';

interface GoalsViewProps {
  goals: Goal[];
  cats: CompanionCat[];
  dailyLogs: Record<string, DailyTrackerLog>;
  language?: AppLanguage;
  onOpenOnboarding: (dimension?: LifeDimension) => void;
  onEditGoal: (goal: Goal) => void;
  onDeleteGoal: (goalId: string) => void;
  onLogGoalProgress: (goalId: string, amount: number) => void;
  onScaleGoalTarget?: (goalId: string, mode: 'up' | 'down' | 'mini_today') => void;
  onShareGoal?: (goal: Goal, cat: CompanionCat) => void;
  onActionToast?: (title: string, detail?: string) => void;
}

export const GoalsView: React.FC<GoalsViewProps> = ({
  goals,
  cats,
  dailyLogs,
  language = 'th',
  onOpenOnboarding,
  onEditGoal,
  onDeleteGoal,
  onLogGoalProgress,
  onScaleGoalTarget,
  onShareGoal,
  onActionToast,
}) => {
  const isEn = language === 'en';
  const locale = isEn ? 'en-US' : 'th-TH';
  const t = getT(language);
  const [horizonFilter, setHorizonFilter] = useState<GoalHorizon | 'all'>('all');
  const [dimensionFilter, setDimensionFilter] = useState<LifeDimension | 'all'>('all');
  const [customAmounts, setCustomAmounts] = useState<Record<string, string>>({});
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [logFeedback, setLogFeedback] = useState<string>('');

  const todayKey = formatLocalDateKey();
  const todayLog = dailyLogs[todayKey];

  const filteredGoals = useMemo(() => {
    return sortGoalsByPriorityAndDimension(goals).filter((g) => {
      if (horizonFilter !== 'all' && g.horizon !== horizonFilter) return false;
      if (dimensionFilter !== 'all' && g.dimension !== dimensionFilter) return false;
      return true;
    });
  }, [goals, horizonFilter, dimensionFilter]);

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

  return (
    <div className="space-y-6">
      {/* Header */}
      <div data-tour="goals-section">
        <h1 className="text-2xl font-semibold">{t.goalsPageTitle}</h1>
        <p className="text-sm text-[#5E6B63] dark:text-[#98A69D] mt-0.5">
          {isEn
            ? 'Type your actual numbers directly to update progress and earn food for each companion cat.'
            : 'กรอกตัวเลขความคืบหน้าที่ทำได้จริงลงช่องได้เลย เพื่ออัปเดตเป้าและรับอาหารเฉพาะแมวของเป้านั้น'}
        </p>
      </div>

      {logFeedback && (
        <div className="p-3.5 rounded-2xl bg-[#2F6B4F]/10 border border-[#2F6B4F]/20 text-xs sm:text-sm font-medium text-[#2F6B4F] dark:text-[#7AC49D]">
          {logFeedback}
        </div>
      )}

      {/* Horizon Filter Bar */}
      <div className="space-y-2">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setHorizonFilter('all')}
            className={`min-h-[42px] px-4 rounded-xl text-sm font-medium whitespace-nowrap shrink-0 ${
              horizonFilter === 'all'
                ? 'bg-[#1A2620] text-white dark:bg-[#EDF2EE] dark:text-[#101714]'
                : 'bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10'
            }`}
          >
            {isEn ? `All Horizons (${goals.length})` : `ทุกระยะเวลา (${goals.length})`}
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

        {/* Dimension Filter Bar */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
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
      </div>

      {/* Goal Cards */}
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
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {filteredGoals.map((goal) => {
            const dim = DIMENSION_MAP[goal.dimension];
            const coatMeta = CAT_COATS[goal.catCoat];
            const linkedCat = cats.find((c) => c.goalId === goal.id);
            const isCatUnlocked = linkedCat ? linkedCat.unlocked : goal.currentProgress > 0;
            const catStage = linkedCat ? getCatStageInfo(linkedCat.xp) : null;
            const totalPct = Math.min(
              100,
              Math.round((goal.currentProgress / Math.max(1, goal.totalTarget)) * 100)
            );
            const todayVal = todayLog?.goalProgress?.[goal.id] || 0;
            const dailyPct = Math.min(
              100,
              Math.round((todayVal / Math.max(1, goal.dailyTarget)) * 100)
            );

            const freqTargetTitle =
              goal.frequency === 'weekly_once'
                ? isEn
                  ? 'Per Session (1x/wk)'
                  : 'ต่อครั้ง (สัปดาห์ละ 1)'
                : goal.frequency === 'custom_weekly'
                ? isEn
                  ? `Per Session (${goal.daysPerWeek || 3}d/wk)`
                  : `ต่อครั้ง (${goal.daysPerWeek || 3} วัน/สัปดาห์)`
                : goal.frequency === 'monthly'
                ? isEn
                  ? 'Per Session (1x/mo)'
                  : 'ต่อครั้ง (เดือนละ 1)'
                : isEn
                ? 'Daily Target'
                : 'เป้ารายวัน';

            return (
              <article
                key={goal.id}
                className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-5 space-y-4 overflow-hidden"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="text-xs text-[#5E6B63] dark:text-[#98A69D] flex flex-wrap items-center gap-1.5">
                      <span className="font-medium" style={{ color: dim.accentHex }}>
                        {isEn ? dim.labelEn : dim.labelTh}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{isEn ? HORIZON_META[goal.horizon].shortEn : HORIZON_META[goal.horizon].shortTh}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-num">
                        {isEn ? `Due ${goal.targetDate}` : `เป้า ${goal.targetDate}`}
                      </span>
                    </div>
                    <h2 className="text-lg font-semibold mt-1">{goal.title}</h2>
                    {goal.vision && (
                      <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] mt-1">
                        {isEn ? 'Why: ' : 'แรงบันดาลใจ: '}
                        {goal.vision}
                      </p>
                    )}
                  </div>

                  {/* Top-right compact actions + Cat */}
                  <div className="shrink-0 flex flex-col items-end gap-1.5">
                    <div className="flex items-center gap-1">
                      {onShareGoal && isCatUnlocked && (
                        <button
                          type="button"
                          onClick={() =>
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
                            )
                          }
                          aria-label={t.shareGoalBtn}
                          title={t.shareGoalBtn}
                          className="min-h-[36px] min-w-[36px] rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/10 dark:border-white/12 flex items-center justify-center text-[#2F6B4F] dark:text-[#7AC49D] hover:border-[#2F6B4F]"
                        >
                          <Share2 className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onEditGoal(goal)}
                        aria-label={isEn ? 'Edit goal' : 'แก้ไขเป้าหมาย'}
                        title={isEn ? 'Edit goal' : 'แก้ไขเป้าหมาย'}
                        className="min-h-[36px] min-w-[36px] rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/10 dark:border-white/12 flex items-center justify-center text-[#5E6B63] hover:text-[#1A2620] dark:hover:text-white"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmDeleteId((prev) => (prev === goal.id ? null : goal.id))
                        }
                        aria-label={isEn ? 'Delete goal' : 'ลบเป้าหมาย'}
                        title={isEn ? 'Delete goal' : 'ลบเป้าหมาย'}
                        className="min-h-[36px] min-w-[36px] rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/10 dark:border-white/12 flex items-center justify-center text-[#5E6B63] hover:text-rose-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex flex-col items-center">
                      <CatSvg
                        coat={goal.catCoat}
                        stage={catStage ? catStage.stage : 1}
                        locked={!isCatUnlocked}
                        size={52}
                      />
                      <span className="text-[10px] text-[#5E6B63] dark:text-[#98A69D] text-center">
                        {isCatUnlocked
                          ? linkedCat
                            ? linkedCat.name
                            : isEn
                            ? coatMeta.nameEn
                            : coatMeta.nameTh
                          : isEn
                          ? 'Locked'
                          : 'รอปลดล็อค'}
                      </span>
                    </div>
                  </div>
                </div>

                {confirmDeleteId === goal.id && (
                  <div className="rounded-2xl bg-rose-500/10 border border-rose-500/25 p-3 flex items-center justify-between gap-2 text-xs">
                    <span className="text-rose-700 dark:text-rose-300 font-medium">
                      {isEn ? 'Delete this goal?' : 'ต้องการลบเป้าหมายนี้ใช่ไหม?'}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="min-h-[34px] px-3 rounded-lg bg-white dark:bg-[#17211C] border border-black/10"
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
                        className="min-h-[34px] px-3 rounded-lg bg-rose-600 text-white font-medium"
                      >
                        {isEn ? 'Delete' : 'ยืนยันลบ'}
                      </button>
                    </div>
                  </div>
                )}

                {!isCatUnlocked && (
                  <div className="rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-dashed border-black/12 dark:border-white/15 px-3 py-2 text-xs text-[#5E6B63] dark:text-[#98A69D]">
                    {isEn
                      ? 'Log your first progress below to unlock this goal’s mystery companion cat!'
                      : 'เป้าหมายนี้ยังไม่เริ่ม progress — บันทึกความคืบหน้าครั้งแรกเพื่อปลดล็อคน้องแมวตัวใหม่!'}
                  </div>
                )}

                {/* Overall Progress */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#5E6B63] dark:text-[#98A69D]">
                      {isEn ? 'Overall Progress' : 'ความคืบหน้ารวม'}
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

                {/* Action Plan Cascade (Month / Week / Session) */}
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
                      {freqTargetTitle}
                    </div>
                    <div className="text-sm font-mono-num font-semibold text-[#2F6B4F] dark:text-[#7AC49D]">
                      {goal.dailyTarget.toLocaleString(locale)}
                    </div>
                    <div className="text-[10px] text-[#2F6B4F] dark:text-[#7AC49D]">{goal.unit}</div>
                  </div>
                </div>

                {/* Daily Action Check-in — Direct Numeric Input Only (No +1000/+100/+1) */}
                <div className="pt-1 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5E6B63] dark:text-[#98A69D]">
                    <div className="min-w-0">
                      <div className="font-medium text-[#1A2620] dark:text-white">
                        {goal.actionPlanTitle}
                      </div>
                      <div className="font-mono-num mt-0.5">
                        {isEn ? 'Today: ' : 'วันนี้: '}
                        {todayVal.toLocaleString(locale)} /{' '}
                        {goal.dailyTarget.toLocaleString(locale)} {goal.unit} ({dailyPct}%)
                      </div>
                    </div>
                    <span className="text-xs font-mono-num font-semibold text-[#2F6B4F] dark:text-[#7AC49D]">
                      {dailyPct}%
                    </span>
                  </div>

                  {/* Direct numeric entry form */}
                  <form onSubmit={(e) => handleSubmitCustom(goal, e)} className="flex items-center gap-2">
                    <input
                      type="number"
                      min={0.1}
                      step="any"
                      value={customAmounts[goal.id] || ''}
                      onChange={(e) =>
                        setCustomAmounts((prev) => ({ ...prev, [goal.id]: e.target.value }))
                      }
                      placeholder={
                        isEn
                          ? `Enter amount (${goal.unit}) e.g. ${goal.dailyTarget}`
                          : `กรอกจำนวนที่ทำได้จริง (${goal.unit}) เช่น ${goal.dailyTarget}`
                      }
                      className="flex-1 min-w-0 min-h-[42px] rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-3 text-xs sm:text-sm font-mono-num"
                    />
                    <button
                      type="submit"
                      className="min-h-[42px] px-4 rounded-xl bg-[#2F6B4F] text-white text-xs sm:text-sm font-medium shrink-0 hover:bg-[#25573F]"
                    >
                      {isEn ? 'Save' : 'บันทึกยอด'}
                    </button>
                  </form>

                  {/* Quick Progressive Goal Scaling Up / Down */}
                  {onScaleGoalTarget && (
                    <div className="pt-2 border-t border-black/6 dark:border-white/8 flex items-center justify-between gap-2">
                      <span className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                        {isEn ? 'Adjust pace anytime:' : 'ปรับระดับเป้าได้ตามสบายใจ:'}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            onScaleGoalTarget(goal.id, 'down');
                            const msg = isEn
                              ? 'Lowered target gently — keep a comfortable pace!'
                              : 'ลดเป้าลงให้เบาขึ้นแล้วนะ ค่อยๆ ไปแบบไม่เหนื่อยเกินไป';
                            setLogFeedback(msg);
                            onActionToast?.(isEn ? 'Target adjusted down' : 'ปรับลดเป้าลงแล้ว', goal.title);
                            setTimeout(() => setLogFeedback(''), 4000);
                          }}
                          className="min-h-[30px] px-2.5 rounded-lg border border-black/10 dark:border-white/15 text-[11px] font-medium inline-flex items-center gap-1 hover:bg-black/5 dark:hover:bg-white/5"
                        >
                          <ArrowDown className="w-3 h-3" />
                          <span>{isEn ? 'Easier' : 'ลดลง'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onScaleGoalTarget(goal.id, 'up');
                            const msg = isEn
                              ? 'Leveled up target slightly — great momentum!'
                              : 'ขยับเป้าเพิ่มขึ้นอีกนิดแล้วนะ เก่งมากเลย!';
                            setLogFeedback(msg);
                            onActionToast?.(isEn ? 'Target leveled up' : 'ขยับเป้าเพิ่มขึ้นแล้ว', goal.title);
                            setTimeout(() => setLogFeedback(''), 4000);
                          }}
                          className="min-h-[30px] px-2.5 rounded-lg border border-[#2F6B4F]/35 text-[#2F6B4F] dark:text-[#7AC49D] text-[11px] font-medium inline-flex items-center gap-1 hover:bg-[#2F6B4F]/10"
                        >
                          <ArrowUp className="w-3 h-3" />
                          <span>{isEn ? 'Step Up' : 'ขยับเพิ่ม'}</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Add Goal section placed cleanly at the BOTTOM after reports/goals */}
      <div className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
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
    </div>
  );
};
