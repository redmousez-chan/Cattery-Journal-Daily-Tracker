import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Bell,
  Calendar,
  CalendarCheck2,
  CheckCircle2,
  CloudSun,
  Fish,
  Mail,
  Moon,
  Search,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Sunset,
  TrendingUp,
} from 'lucide-react';
import {
  CAT_COATS,
  DIMENSIONS,
  DIMENSION_MAP,
  MOOD_META,
  formatLocalDateKey,
  getCatStageInfo,
  getThaiFullDate,
  isCatChubby,
} from '../data/dimensions';
import { getT } from '../data/i18n';
import { SATURDAY_SISTER_CARDS } from '../data/tarotDeckData';
import type { FeedPortionType } from '../hooks/useJournalStore';
import type {
  AppState,
  DailyTrackerLog,
  DashboardWidgetId,
  Goal,
  LifeDimension,
} from '../types/journal';
import { CatSvg } from './CatSvg';
import { MilestonesSection } from './MilestonesSection';
import { WeeklyInsightsModule } from './WeeklyInsightsModule';
import { detectCurrentTimePeriod, type TimePeriod } from './TimeAssistantModal';

export type DashboardPeriod = 'day' | 'week' | 'month' | 'year';

interface DashboardViewProps {
  state: AppState;
  onOpenTimeAssistant: (period?: TimePeriod, morningTab?: 'focus' | 'dream' | 'tarot' | 'colors') => void;
  onOpenOnboarding: (dimension?: LifeDimension) => void;
  onLogGoalProgress: (goalId: string, amount: number) => void;
  onFeedCat: (catId: string, portion: FeedPortionType) => void;
  onChallengeGoalUpgrade?: (goalId: string) => void;
  onDismissChubbyChallenge?: (catId: string) => void;
  onEditGoal?: (goal: Goal) => void;
  onUpdateDailyLog?: (patch: Partial<Omit<DailyTrackerLog, 'date' | 'goalProgress'>>) => void;
  onOpenSettings?: () => void;
  onNavigateTab: (tab: 'dashboard' | 'goals' | 'planner' | 'garden') => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  state,
  onOpenTimeAssistant,
  onOpenOnboarding,
  onLogGoalProgress,
  onFeedCat,
  onChallengeGoalUpgrade,
  onDismissChubbyChallenge,
  onEditGoal,
  onUpdateDailyLog,
  onOpenSettings,
  onNavigateTab,
}) => {
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [eatingCatId, setEatingCatId] = useState<string | null>(null);
  const [dashPeriod, setDashPeriod] = useState<DashboardPeriod>('week');
  const [customInputs, setCustomInputs] = useState<Record<string, string>>({});
  const [trackerToast, setTrackerToast] = useState('');

  const t = getT(state.language);
  const isEn = state.language === 'en';

  const DASHBOARD_PERIODS: { id: DashboardPeriod; label: string }[] = [
    { id: 'day', label: t.periodDay },
    { id: 'week', label: t.periodWeek },
    { id: 'month', label: t.periodMonth },
    { id: 'year', label: t.periodYear },
  ];

  const todayKey = formatLocalDateKey();
  const todayLog = state.dailyLogs[todayKey] || {
    date: todayKey,
    goalProgress: {},
    moodTags: [],
    focusDimensions: [],
  };

  const currentPeriod = detectCurrentTimePeriod();
  const PeriodIcon =
    currentPeriod === 'morning'
      ? Sun
      : currentPeriod === 'midday'
      ? CloudSun
      : currentPeriod === 'evening'
      ? Sunset
      : currentPeriod === 'weekend'
      ? CalendarCheck2
      : Moon;

  const greetingHeading = isEn
    ? currentPeriod === 'morning'
      ? `Good Morning · ${new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}`
      : currentPeriod === 'midday'
      ? 'Ready to capture quick ideas or expenses?'
      : currentPeriod === 'evening'
      ? 'Evening review — any unfinished tasks today?'
      : currentPeriod === 'weekend'
      ? 'Happy Weekend! Any special plans today?'
      : 'How are you feeling tonight before sleep?'
    : currentPeriod === 'morning'
    ? `สวัสดีตอนเช้า วันนี้${getThaiFullDate()}`
    : currentPeriod === 'midday'
    ? 'สวัสดีอีกครั้ง พร้อมจดไอเดียหรือบันทึกค่าใช้จ่ายไหม'
    : currentPeriod === 'evening'
    ? 'สรุปงานในวันนี้ มีงานที่ยังไม่เสร็จไหม'
    : currentPeriod === 'weekend'
    ? 'สวัสดีวันหยุดสุดสัปดาห์! วันนี้มีแผนทำอะไรเป็นพิเศษไหม?'
    : 'วันนี้คุณรู้สึกยังไง มีเรื่องอยากเล่าก่อนนอนไหม';

  const periodKeys = useMemo(() => {
    const now = new Date();
    const keys: string[] = [];
    if (dashPeriod === 'day') {
      keys.push(todayKey);
    } else if (dashPeriod === 'week') {
      for (let i = 6; i >= 0; i--) {
        const d = new Date(now);
        d.setDate(d.getDate() - i);
        keys.push(formatLocalDateKey(d));
      }
    } else if (dashPeriod === 'month') {
      const daysInMonth = now.getDate();
      for (let day = 1; day <= daysInMonth; day++) {
        const d = new Date(now.getFullYear(), now.getMonth(), day);
        keys.push(formatLocalDateKey(d));
      }
    } else {
      const yearPrefix = todayKey.slice(0, 4);
      Object.keys(state.dailyLogs)
        .filter((k) => k.startsWith(yearPrefix))
        .sort()
        .forEach((k) => keys.push(k));
      if (!keys.includes(todayKey)) keys.push(todayKey);
    }
    return keys;
  }, [dashPeriod, todayKey, state.dailyLogs]);

  const isDateInPeriod = useMemo(() => {
    const keySet = new Set(periodKeys);
    const monthPrefix = todayKey.slice(0, 7);
    const yearPrefix = todayKey.slice(0, 4);
    return (dateStr: string) => {
      if (dashPeriod === 'day' || dashPeriod === 'week') return keySet.has(dateStr);
      if (dashPeriod === 'month') return dateStr.startsWith(monthPrefix);
      return dateStr.startsWith(yearPrefix);
    };
  }, [dashPeriod, periodKeys, todayKey]);

  const periodLabel =
    DASHBOARD_PERIODS.find((p) => p.id === dashPeriod)?.label || t.periodWeek;

  // Only show dimensions that already have goals created
  const activeDimensionStats = useMemo(() => {
    return DIMENSIONS.map((dim) => {
      const dimGoals = state.goals.filter((g) => g.dimension === dim.id);
      if (dimGoals.length === 0) return null;

      const dimCats = state.cats.filter((c) => c.dimension === dim.id);
      const avgGoalPct = Math.round(
        dimGoals.reduce((acc, g) => {
          if (dashPeriod === 'year') {
            return acc + Math.min(100, (g.currentProgress / Math.max(1, g.totalTarget)) * 100);
          }
          const sumLogged = Object.entries(state.dailyLogs).reduce((sum, [dateStr, log]) => {
            if (!isDateInPeriod(dateStr)) return sum;
            return sum + (log.goalProgress?.[g.id] || 0);
          }, 0);
          const target =
            dashPeriod === 'day'
              ? Math.max(1, g.dailyTarget)
              : dashPeriod === 'week'
              ? Math.max(1, g.weeklyTarget || g.dailyTarget * 7)
              : Math.max(1, g.monthlyTarget || g.dailyTarget * 30);
          return acc + Math.min(100, (sumLogged / target) * 100);
        }, 0) / dimGoals.length
      );

      return {
        dim,
        goalCount: dimGoals.length,
        catCount: dimCats.length,
        progressPct: avgGoalPct,
      };
    }).filter((item): item is NonNullable<typeof item> => item !== null);
  }, [state.goals, state.cats, state.dailyLogs, dashPeriod, isDateInPeriod]);

  // Mood Tracker Color Overview across selected period
  const moodOverview = useMemo(() => {
    const counts: Record<1 | 2 | 3 | 4 | 5, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    const entries: { date: string; score?: 1 | 2 | 3 | 4 | 5 }[] = [];

    if (dashPeriod === 'year') {
      const yearPrefix = todayKey.slice(0, 4);
      Object.entries(state.dailyLogs)
        .filter(([k]) => k.startsWith(yearPrefix))
        .sort(([a], [b]) => a.localeCompare(b))
        .forEach(([date, log]) => {
          if (log.moodScore) counts[log.moodScore] += 1;
          entries.push({ date, score: log.moodScore });
        });
    } else {
      periodKeys.forEach((date) => {
        const log = state.dailyLogs[date];
        if (log?.moodScore) counts[log.moodScore] += 1;
        entries.push({ date, score: log?.moodScore });
      });
    }

    const totalLogged = counts[5] + counts[4] + counts[3] + counts[2] + counts[1];
    const weightedSum =
      counts[5] * 5 + counts[4] * 4 + counts[3] * 3 + counts[2] * 2 + counts[1] * 1;
    const avgScore = totalLogged > 0 ? Number((weightedSum / totalLogged).toFixed(1)) : null;

    let dominantScore: 1 | 2 | 3 | 4 | 5 | null = null;
    let maxCount = 0;
    for (const s of [5, 4, 3, 2, 1] as const) {
      if (counts[s] > maxCount) {
        maxCount = counts[s];
        dominantScore = s;
      }
    }

    return { counts, entries, totalLogged, avgScore, dominantScore };
  }, [state.dailyLogs, dashPeriod, periodKeys, todayKey]);

  const financeSummary = useMemo(() => {
    const periodTx = state.transactions.filter((t) => isDateInPeriod(t.date));
    const income = periodTx
      .filter((t) => t.type === 'income')
      .reduce((s, t) => s + t.amount, 0);
    const expense = periodTx
      .filter((t) => t.type === 'expense')
      .reduce((s, t) => s + t.amount, 0);
    const saving = periodTx
      .filter((t) => t.type === 'saving')
      .reduce((s, t) => s + t.amount, 0);
    return { income, expense, saving };
  }, [state.transactions, isDateInPeriod]);

  const todayEvents = useMemo(
    () => state.calendarEvents.filter((e) => e.date === todayKey),
    [state.calendarEvents, todayKey]
  );

  const todayOpenTasks = useMemo(
    () =>
      state.bujoEntries.filter(
        (e) => e.date === todayKey && (e.type === 'task' || e.type === 'priority') && e.status === 'open'
      ),
    [state.bujoEntries, todayKey]
  );

  const activeReminders = useMemo(
    () =>
      [...state.bujoEntries]
        .filter((e) => e.reminderEnabled && e.status !== 'canceled' && e.status !== 'done')
        .sort((a, b) => (a.reminderDate || a.date).localeCompare(b.reminderDate || b.date)),
    [state.bujoEntries]
  );

  const featuredCat = useMemo(() => {
    const unlocked = state.cats.filter((c) => c.unlocked);
    if (unlocked.length === 0) return null;
    // Prefer an unlocked cat that has its own food to feed, otherwise the hungriest
    const withFood = unlocked.filter((c) => (c.foodUnits ?? 0) >= 12);
    const pool = withFood.length > 0 ? withFood : unlocked;
    return [...pool].sort((a, b) => a.fullness - b.fullness)[0];
  }, [state.cats]);

  const chubbyCatsPrompt = useMemo(
    () =>
      state.cats.filter(
        (c) => isCatChubby(c) && c.challengeDismissedAt !== todayKey
      ),
    [state.cats, todayKey]
  );

  const todayTarotCard = useMemo(() => {
    if (!todayLog.tarotDraw) return null;
    return SATURDAY_SISTER_CARDS[todayLog.tarotDraw.cardId] || null;
  }, [todayLog.tarotDraw]);

  const formatMoney = (val: number) =>
    state.privacy.hideFinancialAmounts
      ? '•••'
      : isEn
      ? `${val.toLocaleString('en-US')} THB`
      : `${val.toLocaleString('th-TH')} บาท`;

  const handleQuickFeed = () => {
    const catFood = featuredCat?.foodUnits ?? 0;
    if (!featuredCat || catFood < 12) {
      onNavigateTab('garden');
      return;
    }
    const portion: FeedPortionType = catFood >= 25 ? 'treat' : 'snack';
    onFeedCat(featuredCat.id, portion);
    setEatingCatId(featuredCat.id);
    setTimeout(() => setEatingCatId(null), 1800);
  };

  const handleTrackerLog = (goalId: string, unit: string, dailyTarget: number, amount: number) => {
    if (!amount || amount <= 0) return;
    const prevToday = todayLog.goalProgress[goalId] || 0;
    const nextToday = prevToday + amount;
    const target = Math.max(1, dailyTarget);
    const prevFood = Math.min(100, Math.round((prevToday / target) * 100)) + (prevToday >= target ? 25 : 0);
    const nextFood = Math.min(100, Math.round((nextToday / target) * 100)) + (nextToday >= target ? 25 : 0);
    const gained = Math.max(0, nextFood - prevFood);
    onLogGoalProgress(goalId, amount);
    setTrackerToast(
      nextToday >= target
        ? `บันทึก +${amount.toLocaleString('th-TH')} ${unit} · ครบเป้าวันนี้! ได้อาหารแมว +${gained} หน่วย`
        : `บันทึก +${amount.toLocaleString('th-TH')} ${unit} (${Math.min(100, Math.round((nextToday / target) * 100))}%) · ได้อาหารแมว +${gained} หน่วย (รองท้อง)`
    );
    setTimeout(() => setTrackerToast(''), 4200);
  };

  const renderWidget = (widgetId: DashboardWidgetId): React.ReactNode => {
    switch (widgetId) {
      case 'dimensions':
        return (
          <section key="dimensions" className="lg:col-span-12 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold">
                {t.activeDimensionsTitle} ({activeDimensionStats.length} · {periodLabel})
              </h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onNavigateTab('goals')}
                  className="text-xs font-medium text-[#2F6B4F] dark:text-[#7AC49D] flex items-center gap-1 min-h-[36px] px-2"
                >
                  <span>{t.viewAll}</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {activeDimensionStats.length === 0 ? (
              <div className="bg-white dark:bg-[#17211C] border border-dashed border-black/15 dark:border-white/15 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-sm text-[#5E6B63] dark:text-[#98A69D]">
                  {isEn
                    ? 'No goals created yet. Add your first goal to unlock summary charts and a companion cat.'
                    : 'ยังไม่มีเป้าหมายที่ตั้งไว้ เริ่มตั้งเป้าหมายแรกเพื่อแสดงผลสรุปและรับน้องแมวคู่ใจ'}
                </p>
                <button
                  type="button"
                  onClick={() => onOpenOnboarding()}
                  className="min-h-[44px] px-4 rounded-xl bg-[#2F6B4F] text-white text-xs font-medium shrink-0"
                >
                  + {t.addGoalBtn}
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {activeDimensionStats.map(({ dim, goalCount, catCount, progressPct }) => {
                  const radius = 17;
                  const circumference = 2 * Math.PI * radius;
                  const dashOffset = circumference - (progressPct / 100) * circumference;

                  return (
                    <div
                      key={dim.id}
                      className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-2xl px-4 py-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: dim.accentHex }}
                          />
                          <h3 className="text-sm font-semibold truncate">{dim.labelTh}</h3>
                        </div>
                        <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] mt-0.5 truncate">
                          {goalCount} เป้าหมาย · แมว {catCount} ตัว ·{' '}
                          {state.cats.some((c) => c.dimension === dim.id && c.unlocked)
                            ? CAT_COATS[dim.defaultCatCoat].nameTh
                            : 'รอปลดล็อคแมว'}
                        </p>
                      </div>

                      <div className="relative w-11 h-11 shrink-0 flex items-center justify-center">
                        <svg className="w-11 h-11 -rotate-90" viewBox="0 0 42 42">
                          <circle
                            cx="21"
                            cy="21"
                            r={radius}
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="3.5"
                            className="text-black/8 dark:text-white/10"
                          />
                          <circle
                            cx="21"
                            cy="21"
                            r={radius}
                            fill="none"
                            stroke={dim.accentHex}
                            strokeWidth="3.5"
                            strokeLinecap="round"
                            strokeDasharray={circumference}
                            strokeDashoffset={dashOffset}
                          />
                        </svg>
                        <span className="absolute text-[10px] font-mono-num font-semibold">
                          {progressPct}%
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        );

      case 'mood':
        return (
          <section
            key="mood"
            className="lg:col-span-4 bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-4 flex flex-col justify-between gap-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold">
                  {t.moodColorTitle} ({periodLabel})
                </h2>
                <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                  {moodOverview.totalLogged > 0
                    ? `${moodOverview.totalLogged} วัน · เฉลี่ย ${moodOverview.avgScore}/5`
                    : 'แตะสีด้านล่างเพื่อบันทึกอารมณ์วันนี้'}
                </p>
              </div>
              {moodOverview.dominantScore && (
                <div className="flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10">
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: MOOD_META[moodOverview.dominantScore].colorHex }}
                  />
                  <span>{MOOD_META[moodOverview.dominantScore].shortTh}</span>
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="h-3 w-full rounded-full overflow-hidden flex bg-black/6 dark:bg-white/10">
                {moodOverview.totalLogged > 0 ? (
                  ([5, 4, 3, 2, 1] as const).map((score) => {
                    const cnt = moodOverview.counts[score];
                    if (cnt === 0) return null;
                    const widthPct = (cnt / moodOverview.totalLogged) * 100;
                    return (
                      <div
                        key={score}
                        style={{
                          width: `${widthPct}%`,
                          backgroundColor: MOOD_META[score].colorHex,
                        }}
                        title={`${MOOD_META[score].labelTh}: ${cnt} วัน`}
                      />
                    );
                  })
                ) : (
                  <div className="w-full h-full bg-black/5 dark:bg-white/5" />
                )}
              </div>

              <div className="flex flex-wrap gap-1.5 pt-1">
                {moodOverview.entries.slice(-14).map((item) => {
                  const meta = item.score ? MOOD_META[item.score] : null;
                  return (
                    <div
                      key={item.date}
                      title={`${item.date}: ${meta ? meta.labelTh : 'ยังไม่ได้บันทึก'}`}
                      className="w-5 h-5 rounded-md border border-black/10 dark:border-white/10 flex items-center justify-center text-[9px] font-mono-num"
                      style={{
                        backgroundColor: meta ? meta.colorHex : 'transparent',
                        color: meta ? '#FFFFFF' : undefined,
                      }}
                    >
                      {Number(item.date.slice(-2))}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="pt-2 border-t border-black/6 dark:border-white/8 space-y-2">
              <div className="grid grid-cols-5 gap-1.5">
                {([5, 4, 3, 2, 1] as const).map((score) => {
                  const meta = MOOD_META[score];
                  const isTodaySelected = todayLog.moodScore === score;
                  return (
                    <button
                      key={score}
                      type="button"
                      onClick={() =>
                        onUpdateDailyLog
                          ? onUpdateDailyLog({ moodScore: score })
                          : onOpenTimeAssistant('night')
                      }
                      className={`min-h-[38px] rounded-xl border flex flex-col items-center justify-center gap-0.5 transition-all ${
                        isTodaySelected
                          ? 'border-[#1A2620] dark:border-white ring-1 ring-[#1A2620] dark:ring-white'
                          : 'border-black/8 dark:border-white/10 hover:border-black/25'
                      }`}
                      title={`บันทึกอารมณ์วันนี้: ${meta.labelTh}`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full"
                        style={{ backgroundColor: meta.colorHex }}
                      />
                      <span className="text-[10px] leading-none truncate max-w-full px-0.5">
                        {meta.shortTh}
                      </span>
                    </button>
                  );
                })}
              </div>
              <div className="flex items-center justify-between text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                <span>
                  นอน: {todayLog.sleepHours ?? 7.2} ชม. ({todayLog.sleepQuality || 'ดี'})
                </span>
                <button
                  type="button"
                  onClick={() => onOpenTimeAssistant('night')}
                  className="text-[#2F6B4F] dark:text-[#7AC49D] font-medium"
                >
                  บันทึกละเอียด
                </button>
              </div>
            </div>
          </section>
        );

      case 'dailyTrackers':
        return (
          <section
            key="dailyTrackers"
            className="lg:col-span-5 bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-4 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold">{t.dailyTrackerTitle}</h2>
                <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                  {isEn
                    ? 'Enter exact progress or tap quick add'
                    : 'กรอกตัวเลขตามจริงหรือแตะเพิ่มด่วนเพื่อรับอาหารแมว'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('goals')}
                className="text-xs font-medium text-[#2F6B4F] dark:text-[#7AC49D] flex items-center gap-1 min-h-[36px] px-2 shrink-0"
              >
                <span>{t.viewAll}</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {trackerToast && (
              <div className="rounded-xl bg-[#2F6B4F]/10 px-3 py-2 text-[11px] font-medium text-[#2F6B4F] dark:text-[#7AC49D]">
                {trackerToast}
              </div>
            )}

            <div className="divide-y divide-black/6 dark:divide-white/8">
              {state.goals.slice(0, 3).map((goal) => {
                const todayVal = todayLog.goalProgress[goal.id] || 0;
                const dailyPct = Math.min(
                  100,
                  Math.round((todayVal / Math.max(1, goal.dailyTarget)) * 100)
                );
                const quickStep =
                  goal.dailyTarget >= 1000
                    ? 1000
                    : goal.dailyTarget >= 100
                    ? 100
                    : 1;
                const dim = DIMENSION_MAP[goal.dimension];
                const linkedCat = state.cats.find((c) => c.goalId === goal.id);
                const isCatUnlocked = linkedCat ? linkedCat.unlocked : goal.currentProgress > 0;

                return (
                  <div key={goal.id} className="py-2.5 first:pt-0 last:pb-0 space-y-2">
                    <div className="flex items-center justify-between gap-2.5">
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] truncate">
                          {dim.labelTh} ·{' '}
                          {isCatUnlocked ? CAT_COATS[goal.catCoat].nameTh : 'แมวปริศนา'}
                        </div>
                        <div className="text-xs sm:text-sm font-semibold truncate">{goal.title}</div>
                        <div className="text-[11px] font-mono-num text-[#5E6B63] dark:text-[#98A69D]">
                          {todayVal.toLocaleString('th-TH')} /{' '}
                          {goal.dailyTarget.toLocaleString('th-TH')} {goal.unit} ({dailyPct}%)
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          handleTrackerLog(goal.id, goal.unit, goal.dailyTarget, quickStep)
                        }
                        className="min-h-[36px] px-2.5 rounded-xl bg-[#2F6B4F] text-white text-xs font-medium hover:bg-[#25573F] shrink-0 whitespace-nowrap"
                      >
                        +{quickStep.toLocaleString('th-TH')}
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min={1}
                        step="any"
                        value={customInputs[goal.id] || ''}
                        onChange={(e) =>
                          setCustomInputs((prev) => ({ ...prev, [goal.id]: e.target.value }))
                        }
                        placeholder={`ระบุ${goal.unit} เช่น 265`}
                        className="flex-1 min-w-0 h-8 rounded-lg border border-black/10 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-2.5 text-xs font-mono-num"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const v = Number(customInputs[goal.id]);
                          if (!v || v <= 0) return;
                          handleTrackerLog(goal.id, goal.unit, goal.dailyTarget, v);
                          setCustomInputs((prev) => ({ ...prev, [goal.id]: '' }));
                        }}
                        className="h-8 px-2.5 rounded-lg bg-[#1A2620] dark:bg-[#EDF2EE] text-white dark:text-[#101714] text-[11px] font-medium shrink-0"
                      >
                        บันทึก
                      </button>
                    </div>

                    <div className="h-1.5 w-full rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${dailyPct}%`,
                          backgroundColor: dim.accentHex,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        );

      case 'cats': {
        const totalCats = state.cats.length;
        const catSize = totalCats > 6 ? 40 : totalCats > 3 ? 48 : 58;
        const featuredCatFood = featuredCat?.foodUnits ?? 0;
        return (
          <section
            key="cats"
            className="lg:col-span-3 bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-4 flex flex-col justify-between gap-3"
          >
            <div>
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold">
                  {t.catHouseTitle} ({totalCats})
                </h2>
                <span className="text-xs font-mono-num text-[#C26D27] font-semibold flex items-center gap-1">
                  <Fish className="w-3.5 h-3.5" />
                  <span>{state.foodUnits}</span>
                </span>
              </div>
              <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] truncate">
                {featuredCat
                  ? `${featuredCat.name} · อาหาร ${featuredCatFood} (${featuredCat.fullness}%)`
                  : 'ตั้งเป้าหมายเพื่อรับน้องแมว'}
              </p>
            </div>

            <div className="rounded-2xl bujo-dots bg-[#FAF6EC] dark:bg-[#111A15] border border-black/6 dark:border-white/8 p-2 flex flex-wrap items-center justify-center gap-x-2 gap-y-2 min-h-[108px]">
              {state.cats.map((cat) => {
                const stage = getCatStageInfo(cat.xp).stage;
                const chubby = isCatChubby(cat);
                const anim =
                  eatingCatId === cat.id
                    ? 'eating'
                    : cat.fullness < 35
                    ? 'hungry'
                    : 'idle';
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => onNavigateTab('garden')}
                    title={
                      cat.unlocked
                        ? `${cat.name} · อาหารเฉพาะตัว ${cat.foodUnits ?? 0} หน่วย`
                        : 'รอเริ่มเป้าเพื่อปลดล็อค'
                    }
                    className="flex flex-col items-center hover:scale-105 transition-transform focus:outline-none"
                  >
                    <CatSvg
                      coat={cat.coat}
                      stage={stage}
                      animState={anim}
                      chubby={chubby}
                      locked={!cat.unlocked}
                      size={catSize}
                    />
                    <span className="text-[10px] font-medium truncate max-w-[60px]">
                      {cat.unlocked ? cat.name : 'รอปลดล็อค'}
                    </span>
                    {cat.unlocked && (
                      <span className="text-[9px] font-mono-num text-[#C26D27]">
                        {chubby ? 'อ้วน · ' : ''}
                        {cat.foodUnits ?? 0} หน่วย
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-2">
              {featuredCat && (
                <button
                  type="button"
                  onClick={handleQuickFeed}
                  className="min-h-[38px] px-2.5 rounded-xl bg-[#2F6B4F] text-white text-xs font-medium hover:bg-[#25573F] truncate"
                >
                  {featuredCatFood >= 12
                    ? `ป้อน ${featuredCat.name}`
                    : t.collectFoodBtn}
                </button>
              )}
              <button
                type="button"
                onClick={() => onNavigateTab('garden')}
                className={`min-h-[38px] px-2.5 rounded-xl border border-black/12 dark:border-white/15 text-xs font-medium hover:bg-black/5 dark:hover:bg-white/5 ${
                  !featuredCat ? 'col-span-2' : ''
                }`}
              >
                {t.enterCatHouseBtn}
              </button>
            </div>
          </section>
        );
      }

      case 'finance':
        return (
          <div
            key="finance"
            className="lg:col-span-3 bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-4 space-y-2.5"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">
                {t.financeTitle} ({periodLabel})
              </h3>
              <button
                type="button"
                onClick={() => onNavigateTab('planner')}
                className="text-xs text-[#2F6B4F] dark:text-[#7AC49D] font-medium"
              >
                {t.addFinanceBtn}
              </button>
            </div>
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-[#5E6B63] dark:text-[#98A69D]">{t.savingLabel}</span>
                <span className="font-mono-num font-semibold text-purple-700 dark:text-purple-300">
                  {formatMoney(financeSummary.saving)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#5E6B63] dark:text-[#98A69D]">{t.expenseLabel}</span>
                <span className="font-mono-num font-medium">{formatMoney(financeSummary.expense)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#5E6B63] dark:text-[#98A69D]">{t.incomeLabel}</span>
                <span className="font-mono-num font-medium">{formatMoney(financeSummary.income)}</span>
              </div>
            </div>
          </div>
        );

      case 'reminders':
        return (
          <div
            key="reminders"
            className="lg:col-span-3 bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-4 space-y-2.5"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold flex items-center gap-1.5">
                <Bell className="w-3.5 h-3.5 text-[#2F6B4F]" />
                <span>
                  {t.remindersTitle} ({activeReminders.length})
                </span>
              </h3>
              <button
                type="button"
                onClick={() => onNavigateTab('planner')}
                className="text-xs text-[#2F6B4F] dark:text-[#7AC49D] font-medium"
              >
                {t.manageNotesBtn}
              </button>
            </div>
            <div className="space-y-1.5 text-xs">
              {activeReminders.length === 0 ? (
                <p className="text-[#5E6B63] dark:text-[#98A69D]">
                  {isEn ? 'No scheduled note reminders' : 'ยังไม่มีโน้ตที่เปิดแจ้งเตือน'}
                </p>
              ) : (
                activeReminders.slice(0, 3).map((item) => (
                  <div key={item.id} className="flex items-center justify-between gap-2">
                    <span className="truncate">{item.content}</span>
                    <span className="font-mono-num text-[11px] text-[#C26D27] shrink-0">
                      {(item.reminderDate || item.date).slice(5)} {item.reminderTime || '09:00'}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        );

      case 'calendarEmail':
        return (
          <div
            key="calendarEmail"
            className="lg:col-span-3 bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-4 space-y-2.5"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">{t.calendarEmailTitle}</h3>
              <button
                type="button"
                onClick={() => onNavigateTab('planner')}
                className="text-xs text-[#2F6B4F] dark:text-[#7AC49D] font-medium"
              >
                {t.syncBtn}
              </button>
            </div>
            <div className="space-y-1.5 text-xs">
              <div className="flex items-center gap-2">
                <Calendar className="w-3.5 h-3.5 text-[#2F6B4F] shrink-0" />
                <span className="truncate">วันนี้มี {todayEvents.length} กิจกรรม</span>
              </div>
              <div className="flex items-center gap-2">
                <Mail className="w-3.5 h-3.5 text-[#2F6B4F] shrink-0" />
                <span className="truncate">
                  {state.emailAccounts.length > 0
                    ? `เชื่อม ${state.emailAccounts.length} บัญชี (${state.emailAccounts
                        .map((a) => (a.role === 'work' ? 'งาน' : 'ส่วนตัว'))
                        .join(' / ')})`
                    : 'ยังไม่เชื่อมบัญชีอีเมล'}
                </span>
              </div>
              {todayOpenTasks[0] && (
                <div className="flex items-center gap-2 text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{todayOpenTasks[0].content}</span>
                </div>
              )}
            </div>
          </div>
        );

      case 'tarot':
        return (
          <div
            key="tarot"
            className="lg:col-span-3 bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-4 flex flex-col justify-between gap-2.5"
          >
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">{t.tarotTitle}</h3>
                <span className="text-[11px] text-[#2F6B4F] dark:text-[#7AC49D] font-medium">
                  78 ใบ
                </span>
              </div>
              {todayTarotCard ? (
                <div>
                  <div className="text-xs font-display font-semibold">{todayTarotCard.n}</div>
                  <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] line-clamp-2">
                    {todayTarotCard.generalTh}
                  </p>
                </div>
              ) : (
                <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                  เปิดไพ่ Saturday Sister วันละใบเพื่อรับกำลังใจ
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onOpenTimeAssistant('morning', 'tarot')}
              className="min-h-[36px] w-full rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/10 dark:border-white/10 text-xs font-medium hover:border-[#2F6B4F]"
            >
              {todayTarotCard ? 'อ่านคำทำนายเต็ม' : 'เปิดไพ่ 78 ใบวันนี้'}
            </button>
          </div>
        );

      case 'milestones':
        return (
          <div key="milestones" className="lg:col-span-12">
            <MilestonesSection state={state} />
          </div>
        );

      case 'weeklyInsights':
        return (
          <div key="weeklyInsights" className="lg:col-span-12">
            <WeeklyInsightsModule
              state={state}
              onNavigateTab={onNavigateTab}
              onOpenOnboarding={onOpenOnboarding}
            />
          </div>
        );
    }
  };

  const visibleWidgets = state.dashboardConfig.filter((w) => w.visible);

  return (
    <div className="space-y-4">
      {/* Compact Top Assistant Hero + Global Dashboard Period Selector */}
      <section className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3.5">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-2xl overflow-hidden border border-black/10 dark:border-white/15 shrink-0 bg-[#EFECE3]">
              {!avatarFailed ? (
                <img
                  src="/src/assets/images/assistant_avatar_1795014591683.jpg"
                  alt="ผู้ช่วยส่วนตัว BloomNote"
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-[#2F6B4F]">
                  <PeriodIcon className="w-5 h-5" />
                </div>
              )}
            </div>
            <div className="min-w-0 space-y-0.5">
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                <PeriodIcon className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D]" />
                <span>{isEn ? 'Personal Assistant' : 'ผู้ช่วยตามช่วงเวลา'}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num text-[#C26D27] font-medium">
                  อาหารแมว {state.foodUnits.toLocaleString('th-TH')}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num">{state.points.toLocaleString('th-TH')} แต้ม</span>
              </div>
              <h1 className="text-lg sm:text-xl font-semibold text-balance leading-snug truncate">
                {greetingHeading}
              </h1>
              <p className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
                วันนี้ {todayOpenTasks.length} งานค้าง · {todayEvents.length} กิจกรรม · แจ้งเตือนโน้ต{' '}
                {activeReminders.length} รายการ
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onOpenTimeAssistant(currentPeriod)}
              className="min-h-[44px] px-4 rounded-xl bg-[#2F6B4F] text-white text-xs sm:text-sm font-medium hover:bg-[#25573F] transition-colors whitespace-nowrap"
            >
              {t.talkToAssistant}
            </button>
            <button
              type="button"
              onClick={() => onOpenTimeAssistant('morning', 'tarot')}
              className="min-h-[44px] px-3.5 rounded-xl border border-black/12 dark:border-white/15 text-xs sm:text-sm font-medium hover:bg-black/5 dark:hover:bg-white/5 whitespace-nowrap flex items-center gap-1.5"
            >
              <Sparkles className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D]" />
              <span>{t.dailyTarot}</span>
            </button>
          </div>
        </div>

        {/* Period Switcher + Quick Notion Search & Layout Customize */}
        <div className="pt-3 border-t border-black/6 dark:border-white/8 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 overflow-x-auto">
            <span className="text-xs font-medium text-[#5E6B63] dark:text-[#98A69D] whitespace-nowrap">
              {t.summaryPeriodLabel}
            </span>
            <div className="inline-flex rounded-xl bg-[#FAF8F4] dark:bg-white/5 p-1 border border-black/8 dark:border-white/10">
              {DASHBOARD_PERIODS.map((p) => {
                const active = dashPeriod === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setDashPeriod(p.id)}
                    className={`min-h-[34px] px-3 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                      active
                        ? 'bg-[#2F6B4F] text-white'
                        : 'text-[#5E6B63] dark:text-[#98A69D] hover:text-[#1A2620] dark:hover:text-white'
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => onNavigateTab('planner')}
              className="min-h-[36px] px-3 rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 text-xs font-medium text-[#5E6B63] dark:text-[#98A69D] hover:text-[#1A2620] dark:hover:text-white flex items-center gap-1.5 whitespace-nowrap"
            >
              <Search className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D]" />
              <span>{t.searchNotesShortcut}</span>
            </button>
            {onOpenSettings && (
              <button
                type="button"
                onClick={onOpenSettings}
                className="min-h-[36px] px-3 rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 text-xs font-medium text-[#5E6B63] dark:text-[#98A69D] hover:text-[#1A2620] dark:hover:text-white flex items-center gap-1.5 whitespace-nowrap"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D]" />
                <span>{isEn ? 'Customize' : 'จัดลำดับหน้า'}</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Assistant Challenge Prompt when any cat is chubby/overfed */}
      {chubbyCatsPrompt.length > 0 && (
        <section
          aria-label="ผู้ช่วยแนะนำปรับความท้าทายเป้าหมาย"
          className="rounded-3xl bg-[#FFF6E9] dark:bg-[#262015] border border-[#D9822B]/35 p-4 space-y-2.5"
        >
          {chubbyCatsPrompt.map((cat) => {
            const linkedGoal = state.goals.find((g) => g.id === cat.goalId);
            return (
              <div
                key={cat.id}
                className="flex flex-col md:flex-row md:items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-2xl bg-[#D9822B]/15 text-[#C26D27] flex items-center justify-center shrink-0">
                    <TrendingUp className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold text-[#C26D27]">
                      คำถามจากผู้ช่วย · {cat.name} เริ่มอ้วนตุ้ยนุ้ยแล้ว!
                    </div>
                    <p className="text-xs sm:text-sm font-medium mt-0.5 leading-snug">
                      เป้าหมาย{' '}
                      <strong>&ldquo;{linkedGoal?.title || cat.goalTitle}&rdquo;</strong>{' '}
                      ให้รางวัลเยอะจนน้องอ้วนเลย อยากปรับเป้าหมายให้ท้าทายขึ้นอีกหน่อยไหม?
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {linkedGoal && onChallengeGoalUpgrade && (
                    <button
                      type="button"
                      onClick={() => onChallengeGoalUpgrade(linkedGoal.id)}
                      className="min-h-[36px] px-3 rounded-xl bg-[#2F6B4F] text-white text-xs font-medium hover:bg-[#25573F]"
                    >
                      ท้าทายเพิ่ม +25%
                    </button>
                  )}
                  {linkedGoal && onEditGoal && (
                    <button
                      type="button"
                      onClick={() => onEditGoal(linkedGoal)}
                      className="min-h-[36px] px-3 rounded-xl bg-white dark:bg-[#17211C] border border-black/12 dark:border-white/15 text-xs font-medium"
                    >
                      ปรับเป้าเอง
                    </button>
                  )}
                  {onDismissChubbyChallenge && (
                    <button
                      type="button"
                      onClick={() => onDismissChubbyChallenge(cat.id)}
                      className="min-h-[36px] px-2.5 rounded-xl text-xs text-[#5E6B63] dark:text-[#98A69D] hover:bg-black/5 dark:hover:bg-white/5"
                    >
                      ข้ามวันนี้
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* Ordered & Visibility-Controlled Dashboard Widgets */}
      {visibleWidgets.length === 0 ? (
        <div className="bg-white dark:bg-[#17211C] border border-dashed border-black/15 dark:border-white/15 rounded-3xl p-8 text-center space-y-3">
          <p className="text-sm text-[#5E6B63] dark:text-[#98A69D]">
            {isEn
              ? 'All dashboard sections are currently hidden.'
              : 'คุณได้ซ่อนมุมมองทั้งหมดบนหน้า Dashboard ไว้'}
          </p>
          {onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="min-h-[42px] px-4 rounded-xl bg-[#2F6B4F] text-white text-xs font-medium"
            >
              {isEn ? 'Customize Dashboard' : 'เปิดมุมมองหน้า Dashboard'}
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          {visibleWidgets.map((w) => renderWidget(w.id))}
        </div>
      )}
    </div>
  );
};
