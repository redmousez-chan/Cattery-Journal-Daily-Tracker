import {
  MOOD_META,
  formatLocalDateKey,
} from '../data/dimensions';
import { isActivePersonalGoal } from './goalPeriod';
import { doesEntryOccurOnDate, isEntryDoneOnDate } from './recurrence';
import {
  getEffectiveDailyHealthMetrics,
  getEffectiveDailyWaterGlasses,
} from './journalMetrics';
import { formatSleepDuration, resolveSleepMinutes } from '../services/weatherAndHealth';
import type {
  AppLanguage,
  BuJoEntry,
  CompanionCat,
  DailyTrackerLog,
  Goal,
  HealthConnectData,
  LifeDimension,
} from '../types/journal';

export interface TopWeeklyGoalSummary {
  goalId: string;
  title: string;
  dimension: LifeDimension;
  weeklyDelta: number;
  unit: string;
  daysLogged: number;
  completionRatio: number;
}

export interface DominantMoodSummary {
  score: 1 | 2 | 3 | 4 | 5;
  emoji: string;
  labelTh: string;
  labelEn: string;
  count: number;
}

export interface ProDeepHealthTrends {
  minSleepMinutes: number | null;
  maxSleepMinutes: number | null;
  minSleepHours: number | null;
  maxSleepHours: number | null;
  healthySleepNights: number;
  shortSleepNights: number;
  totalWeeklySteps: number;
  totalWorkoutMinutes: number;
  bestStepsDayLabel: string | null;
  bestStepsCount: number;
  stepsTrend: 'up' | 'steady' | 'down' | null;
  wellRestedAvgMood: number | null;
  shortSleepAvgMood: number | null;
  deepTipTh: string;
  deepTipEn: string;
}

export interface WeekendWeeklySummaryData {
  weekDates: string[]; // 7 YYYY-MM-DD strings, Mon -> Sun
  weekRangeLabelTh: string;
  weekRangeLabelEn: string;
  activeDaysCount: number;
  totalEntriesCount: number;
  completedTasksCount: number;
  topGoal: TopWeeklyGoalSummary | null;
  goalsProgressedCount: number;
  catFeedingsCount: number;
  dominantMood: DominantMoodSummary | null;
  moodDaysCount: number;
  lowMoodDaysCount: number;
  happyMoodDaysCount: number;
  averageMoodScore: number | null;
  avgSleepMinutes: number | null;
  avgSleepHours: number | null;
  sleepDaysCount: number;
  avgDailySteps: number | null;
  stepsDaysCount: number;
  narrativeTone: 'rest_care' | 'celebrate' | 'steady' | 'gentle_return' | 'fresh_start';
  headlineTh: string;
  headlineEn: string;
  messageTh: string;
  messageEn: string;
  encouragementTh: string;
  encouragementEn: string;
  proHealthTrends: ProDeepHealthTrends;
}

const THAI_SHORT_MONTHS = [
  'ม.ค.',
  'ก.พ.',
  'มี.ค.',
  'เม.ย.',
  'พ.ค.',
  'มิ.ย.',
  'ก.ค.',
  'ส.ค.',
  'ก.ย.',
  'ต.ค.',
  'พ.ย.',
  'ธ.ค.',
];

const EN_SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const THAI_SHORT_WEEKDAYS = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];
const EN_SHORT_WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function formatShortDate(d: Date, isEn: boolean): string {
  const wd = isEn ? EN_SHORT_WEEKDAYS[d.getDay()] : THAI_SHORT_WEEKDAYS[d.getDay()];
  const month = isEn ? EN_SHORT_MONTHS[d.getMonth()] : THAI_SHORT_MONTHS[d.getMonth()];
  return isEn ? `${wd} ${month} ${d.getDate()}` : `${wd} ${d.getDate()} ${month}`;
}

function getMondayToSundayDates(referenceDate: Date): Date[] {
  const dow = referenceDate.getDay(); // 0=Sun, 1=Mon ... 6=Sat
  const diffToMonday = dow === 0 ? 6 : dow - 1;
  const monday = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate() - diffToMonday
  );
  const days: Date[] = [];
  for (let i = 0; i < 7; i += 1) {
    days.push(new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i));
  }
  return days;
}

function hasMeaningfulDailyLog(
  log?: DailyTrackerLog,
  effectiveWaterGlasses?: number
): boolean {
  if (!log) return (effectiveWaterGlasses ?? 0) > 0;
  if (log.moodScore) return true;
  if (resolveSleepMinutes(log) !== null) return true;
  if (log.bedtimeStory && log.bedtimeStory.trim().length > 0) return true;
  if (log.moodReason && log.moodReason.trim().length > 0) return true;
  if (log.activities && log.activities.length > 0) return true;
  if ((effectiveWaterGlasses ?? log.waterGlasses ?? 0) > 0) return true;
  if (log.tarotDraw) return true;
  if (typeof log.catFeedings === 'number' && log.catFeedings > 0) return true;
  if (log.noSpendingDay || log.restDay) return true;
  if (log.goalProgress && Object.values(log.goalProgress).some((v) => Number(v) > 0)) return true;
  return false;
}

/**
 * Pure on-device 7-day (Monday–Sunday) calculation for P'Sao's Weekend Weekly Summary.
 * Never transmits any raw health data to Cloud.
 */
export function computeWeekendWeeklySummary(params: {
  referenceDate: Date;
  dailyLogs: Record<string, DailyTrackerLog>;
  allEntries: BuJoEntry[];
  goals: Goal[];
  cats?: CompanionCat[];
  healthData?: HealthConnectData;
  language?: AppLanguage;
}): WeekendWeeklySummaryData {
  const { referenceDate, dailyLogs, allEntries, goals, cats = [], healthData } = params;

  const weekDateObjs = getMondayToSundayDates(referenceDate);
  const weekDates = weekDateObjs.map((d) => formatLocalDateKey(d));
  const weekDateSet = new Set(weekDates);
  const weekRangeLabelTh = `${formatShortDate(weekDateObjs[0], false)} – ${formatShortDate(
    weekDateObjs[6],
    false
  )}`;
  const weekRangeLabelEn = `${formatShortDate(weekDateObjs[0], true)} – ${formatShortDate(
    weekDateObjs[6],
    true
  )}`;

  // 1. Entries & journaling consistency (supports recurring tasks via doesEntryOccurOnDate & isEntryDoneOnDate)
  const entriesByDate = new Map<string, BuJoEntry[]>();
  let totalEntriesCount = 0;
  let completedTasksCount = 0;
  for (const dk of weekDates) {
    const dayList: BuJoEntry[] = [];
    for (const entry of allEntries) {
      if (entry.status === 'canceled') continue;
      if (!doesEntryOccurOnDate(entry, dk)) continue;
      dayList.push(entry);
      totalEntriesCount += 1;
      if ((entry.type === 'task' || entry.type === 'priority') && isEntryDoneOnDate(entry, dk)) {
        completedTasksCount += 1;
      }
    }
    if (dayList.length > 0) {
      entriesByDate.set(dk, dayList);
    }
  }

  let activeDaysCount = 0;
  let dailyCatFeedingsSum = 0;

  // Mood accumulators
  const moodCounts = new Map<1 | 2 | 3 | 4 | 5, { count: number; lastIdx: number }>();
  let moodSum = 0;
  let moodDaysCount = 0;
  let lowMoodDaysCount = 0;
  let happyMoodDaysCount = 0;

  // Sleep & Steps accumulators (strictly on-device)
  const sleepMinuteValues: number[] = [];
  let healthySleepNights = 0;
  let shortSleepNights = 0;
  let wellRestedMoodSum = 0;
  let wellRestedMoodN = 0;
  let shortSleepMoodSum = 0;
  let shortSleepMoodN = 0;

  const stepsByDayIdx: Array<{ idx: number; dateObj: Date; steps: number }> = [];
  let totalWorkoutMinutes = 0;

  weekDates.forEach((dk, idx) => {
    const log = dailyLogs[dk];
    const health = getEffectiveDailyHealthMetrics(dk, dailyLogs, healthData, goals);
    const effectiveWater = getEffectiveDailyWaterGlasses(dk, dailyLogs, goals);
    const dayEntries = entriesByDate.get(dk) || [];

    if (dayEntries.length > 0 || hasMeaningfulDailyLog(log, effectiveWater)) {
      activeDaysCount += 1;
    }

    if (log && typeof log.catFeedings === 'number' && log.catFeedings > 0) {
      dailyCatFeedingsSum += log.catFeedings;
    }

    // Mood
    const mood = log?.moodScore;
    if (mood && mood >= 1 && mood <= 5) {
      const prev = moodCounts.get(mood) || { count: 0, lastIdx: -1 };
      moodCounts.set(mood, { count: prev.count + 1, lastIdx: idx });
      moodSum += mood;
      moodDaysCount += 1;
      if (mood <= 2) lowMoodDaysCount += 1;
      if (mood >= 4) happyMoodDaysCount += 1;
    }

    // Sleep (Single Source of Truth: Health Connect -> DailyTrackerLog fallback)
    const rawSleepMinutes = health.sleepMinutes;
    if (rawSleepMinutes !== null && rawSleepMinutes <= 1440) {
      sleepMinuteValues.push(rawSleepMinutes);
      if (rawSleepMinutes >= 420) {
        healthySleepNights += 1;
        if (mood) {
          wellRestedMoodSum += mood;
          wellRestedMoodN += 1;
        }
      } else if (rawSleepMinutes < 360) {
        shortSleepNights += 1;
        if (mood) {
          shortSleepMoodSum += mood;
          shortSleepMoodN += 1;
        }
      }
    }

    // Steps (strictly on-device, unified via getEffectiveDailyHealthMetrics)
    const rawSteps = health.stepsOrZero;
    if (rawSteps > 0) {
      stepsByDayIdx.push({ idx, dateObj: weekDateObjs[idx], steps: rawSteps });
    }

    // Workout minutes (strictly on-device, unified via getEffectiveDailyHealthMetrics)
    const rawWorkout = health.workoutMinutesOrZero;
    if (rawWorkout > 0) {
      totalWorkoutMinutes += rawWorkout;
    }
  });

  // Cat feedings: combine exact daily feed counter with graceful fallback for cats fed this week
  const catsFedThisWeekFallback = cats.filter(
    (c) => c.unlocked && c.lastFedAt && weekDateSet.has(c.lastFedAt)
  ).length;
  const catFeedingsCount = Math.max(dailyCatFeedingsSum, catsFedThisWeekFallback);

  // Top progressing goal this week (active personal goals only, matching WeeklyInsightsModule)
  let topGoal: TopWeeklyGoalSummary | null = null;
  let goalsProgressedCount = 0;

  for (const goal of goals.filter(isActivePersonalGoal)) {
    let weeklyDelta = 0;
    let daysLogged = 0;
    for (const dk of weekDates) {
      const val = Number(dailyLogs[dk]?.goalProgress?.[goal.id] || 0);
      if (val > 0) {
        weeklyDelta += val;
        daysLogged += 1;
      }
    }
    if (weeklyDelta <= 0) continue;
    goalsProgressedCount += 1;

    const expectedWeeklyTarget =
      goal.weeklyTarget && goal.weeklyTarget > 0
        ? goal.weeklyTarget
        : goal.trackingMode === 'periodic' && goal.frequency === 'weekly_once'
        ? Math.max(1, goal.periodTarget || goal.dailyTarget || 1)
        : Math.max(1, (goal.dailyTarget || 1) * (goal.daysPerWeek || 7));

    const completionRatio = weeklyDelta / expectedWeeklyTarget;
    const candidate: TopWeeklyGoalSummary = {
      goalId: goal.id,
      title: goal.title,
      dimension: goal.dimension,
      weeklyDelta: Math.round(weeklyDelta * 100) / 100,
      unit: goal.unit,
      daysLogged,
      completionRatio,
    };

    if (
      !topGoal ||
      candidate.completionRatio > topGoal.completionRatio + 0.01 ||
      (Math.abs(candidate.completionRatio - topGoal.completionRatio) <= 0.01 &&
        (candidate.daysLogged > topGoal.daysLogged ||
          (candidate.daysLogged === topGoal.daysLogged &&
            candidate.weeklyDelta > topGoal.weeklyDelta)))
    ) {
      topGoal = candidate;
    }
  }

  // Dominant mood
  let dominantMood: DominantMoodSummary | null = null;
  let bestMoodCount = 0;
  let bestMoodLastIdx = -1;
  moodCounts.forEach((info, score) => {
    if (
      info.count > bestMoodCount ||
      (info.count === bestMoodCount && info.lastIdx > bestMoodLastIdx)
    ) {
      bestMoodCount = info.count;
      bestMoodLastIdx = info.lastIdx;
      const meta = MOOD_META[score];
      dominantMood = {
        score,
        emoji: meta.emoji,
        labelTh: meta.labelTh,
        labelEn: meta.labelEn,
        count: info.count,
      };
    }
  });

  const averageMoodScore =
    moodDaysCount > 0 ? Math.round((moodSum / moodDaysCount) * 10) / 10 : null;

  // Sleep summary (exact integer minutes)
  const sleepDaysCount = sleepMinuteValues.length;
  const avgSleepMinutes =
    sleepDaysCount > 0
      ? Math.round(sleepMinuteValues.reduce((a, b) => a + b, 0) / sleepDaysCount)
      : null;
  const minSleepMinutes =
    sleepDaysCount > 0 ? Math.min(...sleepMinuteValues) : null;
  const maxSleepMinutes =
    sleepDaysCount > 0 ? Math.max(...sleepMinuteValues) : null;
  const avgSleepHours = avgSleepMinutes !== null ? avgSleepMinutes / 60 : null;
  const minSleepHours = minSleepMinutes !== null ? minSleepMinutes / 60 : null;
  const maxSleepHours = maxSleepMinutes !== null ? maxSleepMinutes / 60 : null;

  // Steps summary
  const stepsDaysCount = stepsByDayIdx.length;
  const totalWeeklySteps = stepsByDayIdx.reduce((sum, item) => sum + item.steps, 0);
  const avgDailySteps =
    stepsDaysCount > 0 ? Math.round(totalWeeklySteps / stepsDaysCount) : null;

  let bestStepsDayLabel: string | null = null;
  let bestStepsCount = 0;
  for (const item of stepsByDayIdx) {
    if (item.steps > bestStepsCount) {
      bestStepsCount = item.steps;
      bestStepsDayLabel = THAI_SHORT_WEEKDAYS[item.dateObj.getDay()];
    }
  }

  // Steps early vs late week trend
  const earlySteps = stepsByDayIdx.filter((d) => d.idx <= 2);
  const lateSteps = stepsByDayIdx.filter((d) => d.idx >= 3);
  let stepsTrend: 'up' | 'steady' | 'down' | null = null;
  if (earlySteps.length > 0 && lateSteps.length > 0) {
    const earlyAvg = earlySteps.reduce((s, d) => s + d.steps, 0) / earlySteps.length;
    const lateAvg = lateSteps.reduce((s, d) => s + d.steps, 0) / lateSteps.length;
    if (lateAvg >= earlyAvg * 1.1) stepsTrend = 'up';
    else if (lateAvg <= earlyAvg * 0.9) stepsTrend = 'down';
    else stepsTrend = 'steady';
  }

  const wellRestedAvgMood =
    wellRestedMoodN > 0 ? Math.round((wellRestedMoodSum / wellRestedMoodN) * 10) / 10 : null;
  const shortSleepAvgMood =
    shortSleepMoodN > 0 ? Math.round((shortSleepMoodSum / shortSleepMoodN) * 10) / 10 : null;

  // Dynamic Pro deep health tip
  let deepTipTh =
    'บันทึกชั่วโมงนอนและก้าวเดินอย่างน้อย 3 วันต่อสัปดาห์ เพื่อให้พี่สาววิเคราะห์แนวโน้มการพักผ่อนและพลังกายให้ละเอียดยิ่งขึ้นนะคะ';
  let deepTipEn =
    'Log sleep or steps on at least 3 days a week so I can spot your deeper rest and energy patterns.';

  if (wellRestedAvgMood !== null && shortSleepAvgMood !== null && wellRestedAvgMood > shortSleepAvgMood) {
    deepTipTh = `คืนที่นอน 7 ชม.+ คะแนนอารมณ์เฉลี่ยอยู่ที่ ${wellRestedAvgMood}/5 เทียบกับ ${shortSleepAvgMood}/5 ในคืนที่นอนน้อย — การนอนให้พอช่วยฮีลใจเธอได้จริง ๆ ค่ะ`;
    deepTipEn = `On nights with 7h+ sleep, your average mood was ${wellRestedAvgMood}/5 vs ${shortSleepAvgMood}/5 on short nights — good rest genuinely lifts your mood.`;
  } else if (avgSleepMinutes !== null && avgSleepMinutes < 360) {
    const minSleepTh = minSleepMinutes !== null ? formatSleepDuration(minSleepMinutes, false) : '';
    const minSleepEn = minSleepMinutes !== null ? formatSleepDuration(minSleepMinutes, true) : '';
    deepTipTh = `สัปดาห์นี้มีคืนที่นอนน้อยกว่า 6 ชม. ถึง ${shortSleepNights} คืน (ต่ำสุด ${minSleepTh}) ลองวางมือถือเร็วขึ้น 30 นาทีคืนนี้เพื่อให้ร่างกายได้ซ่อมแซมเต็มที่นะ`;
    deepTipEn = `You had ${shortSleepNights} short night(s) under 6h this week (lowest ${minSleepEn}). Try winding down 30 minutes earlier tonight to recharge.`;
  } else if (stepsTrend === 'up' && avgDailySteps !== null) {
    deepTipTh = `ช่วงปลายสัปดาห์ก้าวเดินขยับเพิ่มขึ้นสวยมาก (เฉลี่ย ${avgDailySteps.toLocaleString('th-TH')} ก้าว/วัน) รักษาจังหวะการขยับร่างกายแบบนี้ต่อได้เลยค่ะ`;
    deepTipEn = `Your step momentum climbed in the second half of the week (avg ${avgDailySteps.toLocaleString('en-US')}/day) — wonderful energy!`;
  } else if (stepsTrend === 'down' && avgDailySteps !== null) {
    deepTipTh = `ช่วงปลายสัปดาห์ก้าวเดินลดลงเล็กน้อย อาจเพราะร่างกายเริ่มล้า วันหยุดนี้ลองเดินเล่นเบา ๆ รับแดดอ่อน ๆ สัก 15 นาทีก็เพียงพอแล้วค่ะ`;
    deepTipEn = `Your steps dipped slightly late this week — likely a sign you need gentle recovery. A light 15-minute stroll this weekend is plenty.`;
  } else if (avgSleepMinutes !== null && avgSleepMinutes >= 420) {
    deepTipTh = `สัปดาห์นี้ดูแลเวลานอนได้ดีมาก เฉลี่ย ${formatSleepDuration(avgSleepMinutes, false)}/คืน (${healthySleepNights} คืนที่นอนครบ 7 ชม.+) เป็นฐานพลังใจที่แข็งแรงมากค่ะ`;
    deepTipEn = `Great sleep rhythm this week at ${formatSleepDuration(avgSleepMinutes, true)}/night (${healthySleepNights} nights at 7h+) — a strong foundation for your mind and body.`;
  }

  // 3. Dynamic Warm Older-Sister Narrative
  const isSleepDeprived = avgSleepMinutes !== null && avgSleepMinutes < 360;
  const isMoodStrained =
    lowMoodDaysCount >= 2 || (dominantMood !== null && (dominantMood as DominantMoodSummary).score <= 2);
  const isHighAchieving =
    activeDaysCount >= 5 ||
    goalsProgressedCount >= 3 ||
    (topGoal !== null && topGoal.completionRatio >= 0.7);

  let narrativeTone: WeekendWeeklySummaryData['narrativeTone'] = 'steady';
  let headlineTh = '';
  let headlineEn = '';
  let messageTh = '';
  let messageEn = '';
  let encouragementTh = '';
  let encouragementEn = '';

  const topGoalSnippetTh = topGoal
    ? ` โดยเฉพาะเป้าหมาย “${topGoal.title}” ที่เธอเดินหน้าไปได้ถึง +${topGoal.weeklyDelta.toLocaleString('th-TH')} ${topGoal.unit}`
    : '';
  const topGoalSnippetEn = topGoal
    ? `, especially “${topGoal.title}” (+${topGoal.weeklyDelta.toLocaleString('en-US')} ${topGoal.unit})`
    : '';
  const catSnippetTh =
    catFeedingsCount > 0
      ? ` แถมยังแวะดูแลให้อาหารน้องแมวไปตั้ง ${catFeedingsCount} ครั้ง น้อง ๆ อิ่มใจกันหมดเลย 🐾`
      : '';
  const catSnippetEn =
    catFeedingsCount > 0
      ? ` Plus, you lovingly fed your cats ${catFeedingsCount} time${catFeedingsCount > 1 ? 's' : ''} this week 🐾`
      : '';

  if (activeDaysCount === 0 && totalEntriesCount === 0 && !topGoal) {
    narrativeTone = 'fresh_start';
    headlineTh = 'วันหยุดนี้มาเริ่มเบา ๆ ไปด้วยกันนะคะ ☀️';
    headlineEn = 'A cozy weekend for a fresh gentle start ☀️';
    messageTh =
      'สัปดาห์ที่ผ่านมาอาจจะยุ่งจนยังไม่ได้แวะมาจดบันทึกก็ไม่เป็นไรเลยค่ะ พี่สาวไม่เคยเร่งนะ วันหยุดนี้ลองพักหายใจลึก ๆ แล้วจดเรื่องเล็ก ๆ ที่อยากทำหรือความรู้สึกของวันนี้สักบรรทัดก็พอแล้ว';
    messageEn =
      'It is completely okay if this past week got too busy to log. Take a slow breath this weekend and jot down just one gentle thought or tiny intention whenever you feel ready.';
    encouragementTh = 'เริ่มจากก้าวเล็กที่สุดที่ใจไหว สัปดาห์หน้าพี่สาวกับน้องแมวอยู่ข้าง ๆ เสมอค่ะ';
    encouragementEn = 'Start with the smallest step that feels kind — your cats and I are right here.';
  } else if (isSleepDeprived || isMoodStrained) {
    narrativeTone = 'rest_care';
    headlineTh = 'สัปดาห์นี้เธอเหนื่อยมากเลยใช่ไหม พักให้เต็มที่นะ 🫂';
    headlineEn = 'You carried a lot this week — please rest gently 🫂';

    const careReasonsTh: string[] = [];
    const careReasonsEn: string[] = [];
    if (isSleepDeprived && avgSleepMinutes !== null) {
      careReasonsTh.push(`นอนเฉลี่ยเพียง ${formatSleepDuration(avgSleepMinutes, false)}/คืน`);
      careReasonsEn.push(`averaged only ${formatSleepDuration(avgSleepMinutes, true)} of sleep`);
    }
    if (isMoodStrained) {
      careReasonsTh.push(
        lowMoodDaysCount >= 2
          ? `มีวันที่รู้สึกเหนื่อยล้าหรือหนักใจถึง ${lowMoodDaysCount} วัน`
          : 'อารมณ์ช่วงนี้ดูค่อนข้างเหนื่อยล้า'
      );
      careReasonsEn.push(
        lowMoodDaysCount >= 2
          ? `had ${lowMoodDaysCount} draining days`
          : 'felt quite drained lately'
      );
    }

    messageTh = `พี่สาวเห็นว่าสัปดาห์นี้เธอ${careReasonsTh.join(' และ ')} แต่เธอก็ยังผ่านมันมาได้จนถึงวันหยุด แถมยังแวะเข้ามาดูแลตัวเองตั้ง ${activeDaysCount} วัน${topGoalSnippetTh} เก่งมากแล้วจริง ๆ นะคะ`;
    messageEn = `I noticed you ${careReasonsEn.join(' and ')} this week, yet you still made it here and showed up on ${activeDaysCount} day${activeDaysCount > 1 ? 's' : ''}${topGoalSnippetEn}. That takes quiet strength.`;
    encouragementTh =
      'เสาร์-อาทิตย์นี้พี่สาวอนุญาตให้วางเรื่องงานไว้ก่อน นอนตื่นสาย ดื่มของอุ่น ๆ และชาร์จพลังให้เต็มที่ก่อนเริ่มสัปดาห์ใหม่นะ 💛';
    encouragementEn =
      'This weekend, put the pressure down — sleep in, sip something warm, and let yourself fully recharge before Monday 💛';
  } else if (isHighAchieving) {
    narrativeTone = 'celebrate';
    headlineTh = 'ภูมิใจในตัวเธอมาก สัปดาห์นี้ทำได้ยอดเยี่ยมเลย! ✨';
    headlineEn = 'So proud of your steady momentum this week! ✨';
    messageTh = `สัปดาห์นี้เธอสม่ำเสมอมาก เข้ามาจดบันทึกถึง ${activeDaysCount}/7 วัน${topGoalSnippetTh}${catSnippetTh}`;
    messageEn = `You showed remarkable consistency this week — checking in ${activeDaysCount}/7 days${topGoalSnippetEn}.${catSnippetEn}`;
    encouragementTh =
      avgSleepMinutes !== null && avgSleepMinutes >= 420
        ? `พักผ่อนก็เยี่ยม (เฉลี่ย ${formatSleepDuration(avgSleepMinutes, false)}/คืน) วันหยุดนี้ให้รางวัลตัวเองแบบสบายใจได้เลยนะคะ`
        : 'เธอทุ่มเทมาตลอดทั้งสัปดาห์แล้ว อย่าลืมให้รางวัลตัวเองด้วยการพักผ่อนชิล ๆ ในวันหยุดนี้นะคะ';
    encouragementEn =
      avgSleepMinutes !== null && avgSleepMinutes >= 420
        ? `With solid rest (${formatSleepDuration(avgSleepMinutes, true)}/night avg), you earned a joyful, guilt-free weekend reward!`
        : 'You gave so much steady effort all week — treat yourself to real relaxation this weekend!';
  } else if (activeDaysCount >= 3) {
    narrativeTone = 'steady';
    headlineTh = 'ค่อย ๆ เดินอย่างมั่นคง สัปดาห์นี้กำลังไปได้สวยค่ะ 🌿';
    headlineEn = 'Steady, gentle steps — your week is moving well 🌿';
    messageTh = `เธอแวะเข้ามาดูแลตัวเองและจดบันทึก ${activeDaysCount}/7 วันในสัปดาห์นี้${topGoalSnippetTh}${catSnippetTh}`;
    messageEn = `You checked in and cared for yourself on ${activeDaysCount}/7 days this week${topGoalSnippetEn}.${catSnippetEn}`;
    encouragementTh =
      'ความสม่ำเสมอแบบไม่กดดันคือพลังที่ยั่งยืนที่สุด วันหยุดนี้ลองเลือกโฟกัสเล็ก ๆ 1–2 อย่างสำหรับสัปดาห์หน้ากันนะคะ';
    encouragementEn =
      'Gentle consistency lasts longest. Use this weekend to pick 1–2 calm intentions for next week.';
  } else {
    narrativeTone = 'gentle_return';
    headlineTh = 'ดีใจที่แวะมาพักใจด้วยกันในวันหยุดนี้นะคะ ☁️';
    headlineEn = 'So glad you dropped by this weekend ☁️';
    messageTh = `แค่เธอแวะเข้ามาบันทึก ${activeDaysCount} วันในสัปดาห์นี้${topGoalSnippetTh} ก็ถือว่าเริ่มต้นได้ดีมากแล้วค่ะ ไม่ต้องสมบูรณ์แบบทุกวันก็ได้นะ`;
    messageEn = `Even showing up on ${activeDaysCount} day${activeDaysCount > 1 ? 's' : ''} this week${topGoalSnippetEn} already counts. Progress never needs to be perfect.`;
    encouragementTh =
      'สุดสัปดาห์นี้พักให้สบายใจ แล้วค่อย ๆ วางแผนแบบเบาสบายสำหรับสัปดาห์หน้าไปพร้อมพี่สาวนะ';
    encouragementEn =
      'Rest easily this weekend, then map out a light, kind plan for next week whenever you are ready.';
  }

  return {
    weekDates,
    weekRangeLabelTh,
    weekRangeLabelEn,
    activeDaysCount,
    totalEntriesCount,
    completedTasksCount,
    topGoal,
    goalsProgressedCount,
    catFeedingsCount,
    dominantMood,
    moodDaysCount,
    lowMoodDaysCount,
    happyMoodDaysCount,
    averageMoodScore,
    avgSleepMinutes,
    avgSleepHours,
    sleepDaysCount,
    avgDailySteps,
    stepsDaysCount,
    narrativeTone,
    headlineTh,
    headlineEn,
    messageTh,
    messageEn,
    encouragementTh,
    encouragementEn,
    proHealthTrends: {
      minSleepMinutes,
      maxSleepMinutes,
      minSleepHours,
      maxSleepHours,
      healthySleepNights,
      shortSleepNights,
      totalWeeklySteps,
      totalWorkoutMinutes,
      bestStepsDayLabel,
      bestStepsCount,
      stepsTrend,
      wellRestedAvgMood,
      shortSleepAvgMood,
      deepTipTh,
      deepTipEn,
    },
  };
}
